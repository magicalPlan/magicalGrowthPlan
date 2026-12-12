/* 등록자 미러(players/who) 서버 맞춤.
   players·who: Firestore 본선. RTDB players/who 패치는 삭제 예정 — 클라 캐시 교체 뒤 FS 전용으로 정리할 것.
   1) POST /rosterMirrorSync  Authorization: Bearer <idToken> (admins/{uid} 만)
      body(JSON): { mode?: "sync"|"rst", uids?: string[] }
      · accounts/{uid}/c 를 읽어 공개 칸을 Admin SDK multi-path update.
      · 계정/이름 없고 players·who 만 있으면 고아 삭제(duel/roster 포함).
      · on/la/dm/im 은 유지.
   2) RTDB watch (호출 자체를 줄임)
      · 예전: c/{field} 와일드카드 → gd·dz·inv 등도 Function 호출만 발생(early return도 과금).
      · 지금: lv,g,a,t,pet 만 개별 경로(이름·칭호·마을·골드·절망·가방·rn·b·wp·wl 은 호출 없음).
        필드 Watch 는 c 전체가 아니라 카드 슬라이스+동반 펫 1행만 읽음.
        무기·각인·영구 b 전투력은 클라 pubSync/whoPut 이 pw 로 보정.
      · rosterMirrorPetsWatch: c/pets/{idx}/xp 만. 동반(c/pet) 펫 레벨 문턱일 때만
        mirrorPw 칸만 읽어 players.pet·players.pw·who.pw PATCH (c 전체 get 없음).
        pettr·다른 펫 간식은 조기 return(또는 xp 경로가 아니라 호출 없음).
      · rosterMirrorCreateWatch: onValueCreated(c) — 최초 생성만.
      · n·v·ti 는 클라 pubSync/whoPut. 서버 미러는 g·lv·a·t·pet(+동반 xp) 중심.
   부하:
      · 레벨·등급·속성·특성·함께하기 → 필드 Watch 1회 + 카드 슬라이스(c 전체 아님) + players/who.
      · 동반 펫 레벨업 → PetsWatch: pet+행 + mirrorPw 슬라이스만. 비동반·xp만은 return.
      · 골드·절망·가방·이름·마을·칭호만 → 미러 Function 호출 없음.
   배포: firebase deploy --only functions:rosterMirrorSync,functions:rosterMirrorWatch,functions:rosterMirrorWatchG,functions:rosterMirrorWatchA,functions:rosterMirrorWatchT,functions:rosterMirrorWatchPet,functions:rosterMirrorPetsWatch,functions:rosterMirrorCreateWatch */
"use strict";

const {onRequest} = require("firebase-functions/v2/https");
const {onValueWritten, onValueCreated} = require("firebase-functions/v2/database");
const {getAuth} = require("firebase-admin/auth");
const {traitIs, traitFx} = require("./account/char-traits");

/* 목록 신원·레벨에 필요한 c 직하위만. pets 는 별도 트리거.
   rn·b·wp·wl·dz·n·ti·v·gd·inv 등은 경로에 없음 → 호출 자체 없음(pw 는 클라 보정). */
const MIRROR_FIELDS = ["lv", "g", "a", "t", "pet"];
const RTDB_WATCH = {
  instance: "magical-growth-default-rtdb",
  region: "asia-southeast1",
  timeoutSeconds: 30,
  memory: "256MiB"
};

const CHUNK = 80;
const UID_RE = /^[A-Za-z0-9]{8,128}$/;
const GL = "EDCBAS";
/* WP[i][3] 기본 전투력만. data/game.js WP 와 맞춘다. */
const WP_BASE = [8, 6, 10, 8, 6, 8, 8];
/* PET_LV 문턱: data/pets.js 와 동일 (0,20,50,90,…). */
const PET_LV = (() => {
  const a = [0];
  for (let i = 0; i < 14; i++) a.push(a[i] + 10 * (i + 2));
  return a;
})();
const PET_LV_DEF = 5;
const PET_LV_HARD = 15;

async function flushPatch(db, patch) {
  const keys = Object.keys(patch);
  for (let i = 0; i < keys.length; i += CHUNK) {
    const part = {};
    keys.slice(i, i + CHUNK).forEach(k => { part[k] = patch[k]; });
    await db.ref().update(part);
  }
}

function okUid(u) {
  return UID_RE.test(String(u || "")) ? String(u) : "";
}

function asAttrs(raw) {
  if (Array.isArray(raw)) return raw.filter(Boolean);
  if (raw && typeof raw === "object") {
    return Object.keys(raw)
      .sort((a, b) => Number(a) - Number(b) || String(a).localeCompare(String(b)))
      .map(k => raw[k])
      .filter(Boolean);
  }
  return [];
}

/* 목록용 슬림 전투력. 정밀값은 본인 접속 pubSync 가 보정. */
function mirrorPw(c) {
  if (!c || typeof c !== "object") return 0;
  const lv = Math.max(1, Number(c.lv) || 1);
  /* 등급 전투력은 S(GL 마지막) 칸까지. 시험 반복으로도 S 이상 gi×8 은 안 오른다. */
  const gi = Math.min(Math.max(0, GL.indexOf(String(c.g || "E"))), Math.max(0, GL.length - 1));
  const b = Math.max(0, Number(c.b) || 0);
  const dz = Math.max(0, Number(c.dz) || 0);
  /* 특성 평탄만. 천재·폭주 %는 아래 비율 곱. js/common/formula.js 와 맞춤. */
  let tpw = 0;
  if (traitIs(c, "latebloom")) tpw = lv < 100 ? -15 : Math.floor(lv / 5);
  const wp = Number(c.wp);
  let wpn = 0;
  if (Number.isInteger(wp) && wp >= 0 && wp < WP_BASE.length) {
    const wl = (c.wl && Number(c.wl["w" + wp])) || 0;
    wpn = WP_BASE[wp] + Math.max(0, wl) * (wp === 0 ? 3 : 1);
  }
  const attrs = asAttrs(c.a);
  const fire = attrs.indexOf("불") >= 0 ? 6 : 0;
  const rnPow = c.rn ? Math.min(5, Math.max(0, Number(c.rn.pow) || 0)) : 0;
  /* 사역마 전투력(종 평탄만. 사역마 pwp·특성 비율은 목록용이라 생략). */
  let petPw = 0;
  try {
    const q = petOf(c);
    if (q) {
      const L = petLvSlim(q);
      const sp = String(q.sp || "");
      if (sp === "fox" || sp === "dragon") petPw = 3 * L;
      else if (sp === "hope") petPw = 2 * L;
    }
  } catch (e) { /* ignore */ }
  const flat = tpw + 10 + gi * 8 + lv * 3 + b + wpn + fire + rnPow * 4 + petPw;
  /* 천재·폭주·어둠(절망≥50 +5%). 클라 pw() 와 동일(사역마 pwp는 미러에서 안 더함). */
  const fx = traitFx(c);
  let pct = 0;
  if (traitIs(c, "genius")) pct += fx.pwPct || 0;
  if (traitIs(c, "berserk") && dz >= (fx.pwPctDz || 60)) pct += fx.pwPct || 0;
  if (attrs.indexOf("어둠") >= 0 && dz >= 50) pct += 0.05;
  return Math.max(0, pct ? Math.round(flat * (1 + pct)) : flat);
}

/* RTDB 배열이 객체로 굳은 경우도 맞춤. */
function asPets(raw) {
  if (Array.isArray(raw)) return raw.filter(q => q && typeof q === "object");
  if (raw && typeof raw === "object") {
    return Object.keys(raw)
      .sort((a, b) => Number(a) - Number(b) || String(a).localeCompare(String(b)))
      .map(k => raw[k])
      .filter(q => q && typeof q === "object");
  }
  return [];
}

function petOf(c) {
  if (!c || !c.pet) return null;
  const pets = asPets(c.pets);
  return pets.find(q => q && q.id === c.pet) || null;
}

function mirrorDirtySig(c) {
  if (!c || typeof c !== "object") return "";
  const body = Object.assign({}, c, {pets: asPets(c.pets)});
  const pl = buildPlayers(body, "sync", 0);
  return JSON.stringify({
    n: pl.n, g: pl.g, t: pl.t, a: pl.a, v: pl.v, lv: pl.lv,
    pw: pl.pw, ti: pl.ti, pet: pl.pet, rv: pl.rv
  });
}

/* mirrorPw·petMirror 에 필요한 c 직하위만. 가방·골드·pets 전체 등은 제외. */
const MIRROR_PW_FIELDS = ["lv", "g", "b", "dz", "t", "wp", "wl", "a", "rn"];
/* buildPlayers/buildWho 카드용. MIRROR_PW_FIELDS 와 합쳐 필드 Watch 슬라이스. */
const MIRROR_CARD_FIELDS = ["n", "v", "ti", "cl", "rsv", "pet"];
const MIRROR_CARD_SLICE = Array.from(new Set(MIRROR_PW_FIELDS.concat(MIRROR_CARD_FIELDS)));

function dbUrlOf(db) {
  try {
    return String((db && db.app && db.app.options && db.app.options.databaseURL) || "").replace(/\/+$/, "");
  } catch (e) {
    return "";
  }
}

async function readMirrorFields(db, uid, fields) {
  const base = "accounts/" + uid + "/c/";
  const list = fields || [];
  const sns = await Promise.all(list.map(f => db.ref(base + f).get()));
  const c = {};
  list.forEach((f, i) => {
    if (sns[i].exists()) c[f] = sns[i].val();
  });
  return c;
}

async function readMirrorPwSlice(db, uid) {
  return readMirrorFields(db, uid, MIRROR_PW_FIELDS);
}

/* 동반 펫 1행만. shallow 로 키 → id 조회 → 해당 행. 실패 시 pets 노드 fallback. */
async function findTogetherPetRow(db, uid, petId) {
  const want = String(petId || "");
  if (!want) return null;
  const base = "accounts/" + uid + "/c/pets";
  let keys = [];
  try {
    const url = dbUrlOf(db);
    const token = await accessToken();
    if (url) keys = await shallowKeys(url, base, token);
  } catch (e) {
    keys = [];
  }
  if (keys.length) {
    let hit = "";
    try {
      const idSns = await Promise.all(keys.map(k => db.ref(base + "/" + k + "/id").get()));
      for (let i = 0; i < keys.length; i++) {
        if (String(idSns[i].exists() ? idSns[i].val() || "" : "") === want) {
          hit = keys[i];
          break;
        }
      }
    } catch (e) {
      hit = "";
    }
    if (hit !== "") {
      try {
        const rowSn = await db.ref(base + "/" + hit).get();
        return rowSn.exists() ? rowSn.val() : null;
      } catch (e) {
        return null;
      }
    }
  }
  try {
    const sn = await db.ref(base).get();
    if (!sn.exists()) return null;
    return asPets(sn.val()).find(q => q && String(q.id || "") === want) || null;
  } catch (e) {
    return null;
  }
}

/* 필드 Watch용: 카드·전투력 칸 + 동반 펫 1행. inv·dex·fr·pets 전체 없음. */
async function readMirrorCardSlice(db, uid) {
  const c = await readMirrorFields(db, uid, MIRROR_CARD_SLICE);
  const together = String(c.pet || "");
  let row = null;
  if (together) row = await findTogetherPetRow(db, uid, together);
  c.pet = together;
  c.pets = row && typeof row === "object" ? [row] : [];
  c.a = asAttrs(c.a);
  return c;
}

function patchPlayersWho(db, id, c, mode) {
  const ts = Date.now();
  const pl = buildPlayers(c, mode || "sync", ts);
  const wh = buildWho(c, mode || "sync", pl);
  const patch = {};
  Object.keys(pl).forEach(k => { patch["players/" + id + "/" + k] = pl[k]; });
  Object.keys(wh).forEach(k => { patch["who/" + id + "/" + k] = wh[k]; });
  return db.ref().update(patch).then(async () => {
    try {
      const {whoFsMerge, playersFsMerge} = require("./fs-meta");
      await playersFsMerge(id, pl);
      await whoFsMerge(id, wh);
    } catch (e) { /* FS 실패해도 RTDB 는 유지 */ }
  });
}

/* 필드 Watch: 카드 슬라이스만 읽어 players/who PATCH. */
async function applyRosterMirrorCard(db, uid) {
  const id = okUid(uid);
  if (!id) return {ok: 0, why: "uid"};
  let c = null;
  try {
    c = await readMirrorCardSlice(db, id);
  } catch (e) {
    return {ok: 0, why: "read"};
  }
  if (!c || typeof c !== "object" || !c.n) return {ok: 0, why: "empty"};
  try {
    await patchPlayersWho(db, id, c, "sync");
  } catch (e) {
    return {ok: 0, why: "write"};
  }
  return {ok: 1};
}

/* 동반 펫 레벨업: pet 요약 + 슬림 pw 만. c 전체·이름·마을 등은 안 건드림. */
async function applyRosterMirrorPetLevel(db, uid, together, row) {
  const id = okUid(uid);
  if (!id || !together || !row || typeof row !== "object") return {ok: 0, why: "uid"};
  let slice = null;
  try {
    slice = await readMirrorPwSlice(db, id);
  } catch (e) {
    return {ok: 0, why: "read"};
  }
  const c = Object.assign({}, slice, {
    pet: together,
    pets: [row],
    a: asAttrs(slice.a)
  });
  const pet = petMirror(c);
  const pw = mirrorPw(c);
  const patch = {
    ["players/" + id + "/pet"]: pet,
    ["players/" + id + "/pw"]: pw,
    ["who/" + id + "/pw"]: pw
  };
  try {
    await db.ref().update(patch);
  } catch (e) {
    return {ok: 0, why: "write"};
  }
  try {
    const {whoFsMerge, playersFsMerge} = require("./fs-meta");
    await playersFsMerge(id, {pet, pw});
    await whoFsMerge(id, {pw});
  } catch (e) { /* */ }
  return {ok: 1};
}

/* 한 UID 미러 갱신(수동 sync·최초 생성). on/la/dm/im 은 경로 PATCH 로 건드리지 않음.
   평시 필드 Watch 는 applyRosterMirrorCard(부분 읽기) 를 쓴다. */
async function applyRosterMirrorUid(db, uid) {
  const id = okUid(uid);
  if (!id) return {ok: 0, why: "uid"};
  let c = null;
  try {
    const sn = await db.ref("accounts/" + id + "/c").get();
    c = sn.exists() ? sn.val() : null;
  } catch (e) {
    return {ok: 0, why: "read"};
  }
  if (!c || typeof c !== "object" || !c.n) return {ok: 0, why: "empty"};
  c = Object.assign({}, c, {pets: asPets(c.pets), a: asAttrs(c.a)});
  try {
    await patchPlayersWho(db, id, c, "sync");
  } catch (e) {
    return {ok: 0, why: "write"};
  }
  return {ok: 1};
}

function petLvSlim(q) {
  if (!q) return 0;
  const lm = Math.floor(Number(q.lm));
  const cap = Math.min(PET_LV_HARD, Math.max(PET_LV_DEF, Number.isFinite(lm) ? lm : PET_LV_DEF));
  const xp = Math.max(0, Number(q.xp) || 0);
  let n = 0;
  for (let i = 0; i < PET_LV.length; i++) if (xp >= PET_LV[i]) n = i + 1;
  return Math.min(cap, n);
}

function petMirror(c) {
  const q = petOf(c);
  if (!q) return null;
  return {
    s: String(q.sp || "").slice(0, 24),
    n: String(q.nm || "").slice(0, 10),
    l: Math.max(1, petLvSlim(q) || 1)
  };
}

function attrsTxt(c) {
  return asAttrs(c && c.a).join(" · ");
}

function buildPlayers(c, mode, ts) {
  const n = String(c.n || "").slice(0, 20);
  const body = {
    n,
    s: null,
    g: String(c.g || "").slice(0, 2),
    t: String(c.t || "").slice(0, 40),
    a: attrsTxt(c).slice(0, 80),
    v: String(c.v || "").slice(0, 24),
    lv: Math.max(1, Number(c.lv) || 1),
    cl: Math.max(0, Number(c.cl) || 0),
    pw: mirrorPw(c),
    ti: String(c.ti || "").slice(0, 40),
    tn: "",
    pet: petMirror(c),
    rv: Math.max(0, Number(c.rsv) || 0),
    ts
  };
  if (mode === "rst") {
    body.cl = 0;
    body.dz = 0;
    body.wp = "없음";
    body.du = {w: 0, l: 0};
    body.fl = null;
    body.db = null;
    body.dr = null;
    body.ev = null;
    body.fc = null;
    body.wf = null;
    body.ex = Math.max(0, Number(c.ex) || 0);
    body.hf = c.healOff ? 1 : 0;
  }
  return body;
}

function buildWho(c, mode, playersBody) {
  const n = String(playersBody.n || "").slice(0, 20);
  const body = {
    n,
    nl: n.toLowerCase(),
    g: String(c.g || "").slice(0, 2),
    a: String(playersBody.a || "").slice(0, 40),
    v: String(c.v || "").slice(0, 24),
    lv: playersBody.lv,
    pw: playersBody.pw,
    ti: playersBody.ti,
    tn: playersBody.tn,
    rv: playersBody.rv
  };
  if (mode === "rst") {
    body.dz = 0;
    body.fl = null;
    body.db = null;
    body.du = {w: 0, l: 0};
  }
  return body;
}

async function accessToken() {
  try {
    const admin = require("firebase-admin");
    const cred = admin.app().options.credential;
    if (cred && typeof cred.getAccessToken === "function") {
      const t = await cred.getAccessToken();
      return t && t.access_token ? t.access_token : "";
    }
  } catch (e) { /* ignore */ }
  return "";
}

/* REST shallow 로 키만 모은다(계정 본문 다운로드 방지). */
async function shallowKeys(dbUrl, path, token) {
  const base = String(dbUrl || "").replace(/\/+$/, "");
  if (!base) return [];
  const url = base + "/" + path + ".json?shallow=true" +
    (token ? "&access_token=" + encodeURIComponent(token) : "");
  const r = await fetch(url);
  if (!r.ok) throw new Error("shallow_" + path + "_" + r.status);
  const j = await r.json();
  return Object.keys(j || {}).filter(okUid);
}

async function collectUids(db, hint) {
  const bag = {};
  if (Array.isArray(hint) && hint.length) {
    hint.forEach(u => { const id = okUid(u); if (id) bag[id] = 1; });
    return Object.keys(bag);
  }
  const dbUrl = (db && db.app && db.app.options && db.app.options.databaseURL) ||
    "https://magical-growth-default-rtdb.asia-southeast1.firebasedatabase.app";
  const token = await accessToken();
  for (const path of ["accounts", "players", "who"]) {
    try {
      (await shallowKeys(dbUrl, path, token)).forEach(u => { bag[u] = 1; });
    } catch (e) { /* 한 경로 실패해도 나머지 진행 */ }
  }
  return Object.keys(bag);
}

/**
 * @param {() => import("firebase-admin/database").Database} getDatabase
 */
function createRosterMirrorSync(getDatabase) {
  return onRequest({
    region: "asia-southeast1",
    cors: true,
    timeoutSeconds: 300,
    memory: "512MiB"
  }, async (req, res) => {
    if (req.method === "OPTIONS") {
      res.status(204).send("");
      return;
    }
    if (req.method !== "POST") {
      res.status(405).json({ok: 0, why: "method"});
      return;
    }
    const hdr = String(req.get("Authorization") || "");
    const m = hdr.match(/^Bearer\s+(.+)$/i);
    if (!m) {
      res.status(401).json({ok: 0, why: "auth"});
      return;
    }
    let decoded;
    try {
      decoded = await getAuth().verifyIdToken(m[1]);
    } catch (e) {
      res.status(401).json({ok: 0, why: "token"});
      return;
    }
    const uid = String(decoded.uid || "");
    if (!uid) {
      res.status(401).json({ok: 0, why: "uid"});
      return;
    }

    const db = getDatabase();
    try {
      const {isAdminUid} = require("./fs-meta");
      if (!(await isAdminUid(uid))) {
        res.status(403).json({ok: 0, why: "admin"});
        return;
      }
    } catch (e) {
      res.status(403).json({ok: 0, why: "admin"});
      return;
    }

    const body = req.body && typeof req.body === "object" ? req.body : {};
    const mode = body.mode === "rst" ? "rst" : "sync";
    const hint = Array.isArray(body.uids) ? body.uids : null;

    let ids;
    try {
      ids = await collectUids(db, hint);
    } catch (e) {
      res.status(500).json({ok: 0, why: "list", msg: String(e && e.message || e)});
      return;
    }

    const ts = Date.now();
    let synced = 0, gone = 0, readFail = 0, writeFail = 0;
    const patch = {};
    /* flush 전에 쌓인 인원. 쓰기 성공 후에만 synced/gone 에 반영한다. */
    let pendSync = 0, pendGone = 0;
    const flushNow = async () => {
      if (!Object.keys(patch).length) return;
      const snap = Object.assign({}, patch);
      Object.keys(patch).forEach(k => { delete patch[k]; });
      const ps = pendSync, pg = pendGone;
      pendSync = 0;
      pendGone = 0;
      try {
        await flushPatch(db, snap);
        synced += ps;
        gone += pg;
      } catch (e) {
        writeFail += ps + pg;
        const err = new Error(String(e && e.message || e));
        err.code = "write";
        err.pending = ps + pg;
        throw err;
      }
    };
    const flushIfBig = async () => {
      if (Object.keys(patch).length >= CHUNK) await flushNow();
    };

    for (const id of ids) {
      let c = null;
      try {
        const sn = await db.ref("accounts/" + id + "/c").get();
        c = sn.exists() ? sn.val() : null;
      } catch (e) {
        readFail++;
        continue;
      }
      try {
        if (!c || typeof c !== "object" || !c.n) {
          patch["players/" + id] = null;
          patch["who/" + id] = null;
          patch["duel/roster/" + id] = null;
          pendGone++;
          try {
            const {whoFsDelete, playersFsDelete} = require("./fs-meta");
            await playersFsDelete(id);
            await whoFsDelete(id);
          } catch (e2) { /* */ }
          await flushIfBig();
          continue;
        }
        const pl = buildPlayers(c, mode, ts);
        const wh = buildWho(c, mode, pl);
        Object.keys(pl).forEach(k => { patch["players/" + id + "/" + k] = pl[k]; });
        Object.keys(wh).forEach(k => { patch["who/" + id + "/" + k] = wh[k]; });
        try {
          const {whoFsMerge, playersFsMerge} = require("./fs-meta");
          await playersFsMerge(id, pl);
          await whoFsMerge(id, wh);
        } catch (e2) { /* */ }
        pendSync++;
        await flushIfBig();
      } catch (e) {
        if (e && e.code === "write") {
          res.status(500).json({
            ok: 0,
            why: "write",
            msg: String(e.message || e),
            mode,
            total: ids.length,
            synced,
            gone,
            readFail,
            writeFail,
            fail: readFail + writeFail
          });
          return;
        }
        writeFail++;
      }
    }

    try {
      await flushNow();
    } catch (e) {
      res.status(500).json({
        ok: 0,
        why: "write",
        msg: String(e && e.message || e),
        mode,
        total: ids.length,
        synced,
        gone,
        readFail,
        writeFail,
        fail: readFail + writeFail
      });
      return;
    }

    const fail = readFail + writeFail;
    res.status(fail ? 207 : 200).json({
      ok: fail ? 0 : 1,
      why: fail ? (writeFail ? "write" : "read") : undefined,
      mode,
      total: ids.length,
      synced,
      gone,
      readFail,
      writeFail,
      fail
    });
  });
}

/**
 * accounts/{uid}/c/{field} 개별 경로. 와일드카드가 아니라 골드·절망도·가방 PATCH 로는 호출되지 않는다.
 * c 전체가 아니라 카드 슬라이스만 읽어 players/who 를 맞춘다.
 * @param {() => import("firebase-admin/database").Database} getDatabase
 * @param {string} field
 */
function createRosterMirrorFieldWatch(getDatabase, field) {
  return onValueWritten({
    ref: "/accounts/{uid}/c/" + field,
    ...RTDB_WATCH
  }, async event => {
    const before = event.data.before.exists() ? event.data.before.val() : null;
    const after = event.data.after.exists() ? event.data.after.val() : null;
    if (JSON.stringify(before) === JSON.stringify(after)) return;
    await applyRosterMirrorCard(getDatabase(), event.params.uid);
  });
}

/**
 * 하위 호환 export 이름: rosterMirrorWatch = c/lv (출정 정산 등 가장 경로).
 * @param {() => import("firebase-admin/database").Database} getDatabase
 */
function createRosterMirrorWatch(getDatabase) {
  return createRosterMirrorFieldWatch(getDatabase, "lv");
}

/**
 * lv 외 전투력 입력 칸. index 에서 Object.assign 으로 exports 에 붙인다.
 * @param {() => import("firebase-admin/database").Database} getDatabase
 */
function createRosterMirrorWatches(getDatabase) {
  const names = {
    lv: "rosterMirrorWatch",
    g: "rosterMirrorWatchG",
    a: "rosterMirrorWatchA",
    t: "rosterMirrorWatchT",
    pet: "rosterMirrorWatchPet"
  };
  const out = {};
  MIRROR_FIELDS.forEach(f => {
    out[names[f] || ("rosterMirrorWatch_" + f)] = createRosterMirrorFieldWatch(getDatabase, f);
  });
  return out;
}

/**
 * accounts/{uid}/c 최초 생성만. onValueWritten(c) 는 자식(gd·dz·inv) 변경에도 호출되어
 * early return 만으로도 과금이 쌓이므로 onValueCreated 를 쓴다.
 * @param {() => import("firebase-admin/database").Database} getDatabase
 */
function createRosterMirrorCreateWatch(getDatabase) {
  return onValueCreated({
    ref: "/accounts/{uid}/c",
    ...RTDB_WATCH
  }, async event => {
    if (!event.data.exists()) return;
    await applyRosterMirrorUid(getDatabase(), event.params.uid);
  });
}

/**
 * accounts/{uid}/c/pets/{idx}/xp — 동반 펫 경험치만. 등록자란 pet 요약·슬림 pw 용.
 * 레벨 문턱이 바뀔 때만 mirrorPw 슬라이스 읽고 pet·pw PATCH (c 전체 get 없음).
 * tr(특성)·다른 인덱스 펫은 이 경로가 아니거나 together 불일치로 즉시 return.
 * @param {() => import("firebase-admin/database").Database} getDatabase
 */
function createRosterMirrorPetsWatch(getDatabase) {
  return onValueWritten({
    ref: "/accounts/{uid}/c/pets/{idx}/xp",
    ...RTDB_WATCH
  }, async event => {
    const uid = okUid(event.params.uid);
    if (!uid) return;
    const before = event.data.before.exists() ? event.data.before.val() : null;
    const after = event.data.after.exists() ? event.data.after.val() : null;
    if (JSON.stringify(before) === JSON.stringify(after)) return;
    const idx = String(event.params.idx || "");
    if (!idx) return;
    const db = getDatabase();
    let together = "";
    let row = null;
    try {
      const [petSn, rowSn] = await Promise.all([
        db.ref("accounts/" + uid + "/c/pet").get(),
        db.ref("accounts/" + uid + "/c/pets/" + idx).get()
      ]);
      together = String(petSn.exists() ? petSn.val() || "" : "");
      row = rowSn.exists() ? rowSn.val() : null;
    } catch (e) {
      return;
    }
    if (!together || !row || typeof row !== "object" || String(row.id || "") !== together) return;
    const row0 = Object.assign({}, row, {xp: Math.max(0, Number(before) || 0)});
    const row1 = Object.assign({}, row, {xp: Math.max(0, Number(after) || 0)});
    /* 목록 pet.l·슬림 petPw 는 레벨 문턱만. xp만 오르고 레벨 같으면 미러 생략. */
    if (petLvSlim(row0) === petLvSlim(row1)) return;
    await applyRosterMirrorPetLevel(db, uid, together, row1);
  });
}

module.exports = {
  createRosterMirrorSync,
  createRosterMirrorWatch,
  createRosterMirrorWatches,
  createRosterMirrorFieldWatch,
  createRosterMirrorPetsWatch,
  createRosterMirrorCreateWatch,
  applyRosterMirrorUid,
  applyRosterMirrorCard,
  applyRosterMirrorPetLevel,
  readMirrorPwSlice,
  readMirrorCardSlice,
  findTogetherPetRow,
  mirrorPw,
  buildPlayers,
  buildWho,
  collectUids,
  okUid,
  MIRROR_FIELDS,
  MIRROR_PW_FIELDS,
  MIRROR_CARD_FIELDS,
  MIRROR_CARD_SLICE
};
