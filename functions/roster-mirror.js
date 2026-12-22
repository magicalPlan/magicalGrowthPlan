/* 등록자 미러(players/who) 서버 맞춤 — Firestore 전용.
   1) POST /rosterMirrorSync  Authorization: Bearer <idToken> (admins/{uid} 만)
      body(JSON): { mode?: "sync"|"rst", uids?: string[] }
      · accounts/{uid}/c 를 읽어 FS players·who merge.
      · 계정/이름 없으면 FS players·who 삭제 + RTDB duel/roster 삭제.
      · on/la/dm/im 은 클라·휴면 경로가 유지(미러는 g·lv·a·t·pet·pw 등).
   2) 자동 미러 없음. 옛 RTDB accounts 감시(rosterMirrorWatch·WatchG/A/T/Pet·PetsWatch·CreateWatch)는
      계정 본선이 Firestore 로 옮겨 반응하지 않게 되어 지웠다. 콘솔에서도 삭제한다.
   accounts/c 이관: ROSTER_MIRROR_PAUSE=true → sync no-op.
   계정 읽기는 Firestore accounts. RTDB accounts 는 보지 않는다.
   클라 ROSTER_PUB_PAUSE 와 같이 켠다. 이관 후 false 로 되돌리고 재배포.
   배포: firebase deploy --only functions:rosterMirrorSync */
"use strict";

const {onRequest} = require("firebase-functions/v2/https");
const {getAuth} = require("firebase-admin/auth");
const {traitIs, traitFx} = require("./account/char-traits");
const {accRef} = require("./account/acc-io");
const {petCur, petEff, todayStr, wfPack, wfLvFrom} = require("./account/boost");

/* accounts/c 이관 중 true. false 로 바꾸면 수동 sync 재개.
   서버 몫 칸(g·lv·a·t·pet)을 평소에 누가 채울지 정한 뒤 클라 ROSTER_PUB_PAUSE 와 같이 푼다. */
const ROSTER_MIRROR_PAUSE = true;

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

/* 클라 js/common/formula.js pw() 와 같은 전투력.
   평탄: 10 + 대기만성 + 등급×8 + 레벨×3 + b + 무기·강화·오늘 wtmp + 오늘 pwtmp
         + 불 6 + 힘의 각인×4 + 등대 5단계 WF_PW + 사역마 petEff(pw).
   비율: petEff(pwp) + 천재 + 폭주 + 어둠. 한 번만 곱하고 반올림.
   사역마 단계는 petEffLv(최대 10). 특성·장비는 boost.petEff.
   날짜는 서버 KST todayStr. 등대는 _wfLv(합계가 있으면 실시간, 없으면 c.wfl). */
const WF_PW = 10;
const DARK_PW_PCT = 0.05;
const RN_MAX = 5;
function mirrorPw(c) {
  if (!c || typeof c !== "object") return 0;
  const body = Object.assign({}, c, {pets: asPets(c.pets), a: asAttrs(c.a)});
  const day = todayStr();
  const lv = body.lv || 1;
  const giRaw = GL.indexOf(String(body.g || "E"));
  const gi = giRaw < 0 ? 0 : Math.min(giRaw, Math.max(0, GL.length - 1));
  const b = Number(body.b) || 0;
  const dz = Number(body.dz) || 0;
  let tpw = 0;
  if (traitIs(body, "latebloom")) tpw = lv < 100 ? -15 : Math.floor(lv / 5);
  const wp = body.wp;
  let wpn = 0;
  if (wp >= 0 && WP_BASE[wp] != null) {
    const wl = (body.wl && body.wl["w" + wp]) || 0;
    const tmp = body.wtmp && body.wtmp.day === day ? (Number(body.wtmp.v) || 1) : 0;
    wpn = WP_BASE[wp] + wl * (wp === 0 ? 3 : 1) + tmp;
  }
  const candy = body.pwtmp && body.pwtmp.day === day ? Math.max(0, Number(body.pwtmp.v) || 0) : 0;
  const attrs = body.a;
  const fire = attrs.indexOf("불") >= 0 ? 6 : 0;
  const rnPow = body.rn ? Math.min(RN_MAX, Math.max(0, Number(body.rn.pow) || 0)) : 0;
  const wf = body._wfLv != null ? (Number(body._wfLv) || 0) : Math.max(0, Number(body.wfl) || 0);
  const wfPw = wf >= 5 ? WF_PW : 0;
  const q = petCur(body);
  const petPw = petEff(q, "pw", body);
  const flat = tpw + 10 + gi * 8 + lv * 3 + b + wpn + candy + fire + rnPow * 4 + wfPw + petPw;
  const fx = traitFx(body);
  let pct = petEff(q, "pwp", body);
  if (traitIs(body, "genius")) pct += fx.pwPct || 0;
  if (traitIs(body, "berserk") && dz >= (fx.pwPctDz || 60)) pct += fx.pwPct || 0;
  if (attrs.indexOf("어둠") >= 0 && dz >= 50) pct += DARK_PW_PCT;
  return pct ? Math.round(flat * (1 + pct)) : flat;
}

async function loadWfPack(db) {
  if (!db) return null;
  try {
    const sn = await db.ref("tally/wf").get();
    return wfPack(sn.exists() ? sn.val() : null);
  } catch (e) {
    return null;
  }
}

/* 전투력 입력 모양을 맞추고, 등대 단계를 _wfLv 에 심는다. */
async function attachPwContext(db, c, pack) {
  const body = Object.assign({}, c && typeof c === "object" ? c : {}, {
    pets: asPets(c && c.pets),
    a: asAttrs(c && c.a)
  });
  const wf = pack !== undefined ? pack : await loadWfPack(db);
  body._wfLv = wfLvFrom(wf, body.wfl);
  return body;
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

async function patchPlayersWho(_db, id, c, mode) {
  const ts = Date.now();
  const pl = buildPlayers(c, mode || "sync", ts);
  const wh = buildWho(c, mode || "sync", pl);
  const {whoFsMerge, playersFsMerge} = require("./fs-meta");
  await playersFsMerge(id, pl);
  await whoFsMerge(id, wh);
}

/* 한 UID 미러 갱신. on/la/dm/im 은 경로 PATCH 로 건드리지 않음. */
async function applyRosterMirrorUid(db, uid) {
  const id = okUid(uid);
  if (!id) return {ok: 0, why: "uid"};
  let c = null;
  try {
    const sn = await accRef(db, "accounts/" + id + "/c").get();
    c = sn.exists() ? sn.val() : null;
  } catch (e) {
    return {ok: 0, why: "read"};
  }
  if (!c || typeof c !== "object" || !c.n) return {ok: 0, why: "empty"};
  c = await attachPwContext(db, c);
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

async function collectUids(db, hint) {
  const bag = {};
  if (Array.isArray(hint) && hint.length) {
    hint.forEach(u => { const id = okUid(u); if (id) bag[id] = 1; });
    return Object.keys(bag);
  }
  try {
    const {fsColIds} = require("./fs-meta");
    (await fsColIds("accounts")).forEach(u => { if (okUid(u)) bag[u] = 1; });
    (await fsColIds("players")).forEach(u => { if (okUid(u)) bag[u] = 1; });
    (await fsColIds("who")).forEach(u => { if (okUid(u)) bag[u] = 1; });
  } catch (e) { /* */ }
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
    if (ROSTER_MIRROR_PAUSE) {
      res.status(503).json({ok: 0, why: "paused"});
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
    /* RTDB 는 duel/roster 고아 삭제만. players/who 는 FS. */
    const patch = {};
    let pendGone = 0;
    const flushNow = async () => {
      if (!Object.keys(patch).length) return;
      const snap = Object.assign({}, patch);
      Object.keys(patch).forEach(k => { delete patch[k]; });
      const pg = pendGone;
      pendGone = 0;
      try {
        await flushPatch(db, snap);
        gone += pg;
      } catch (e) {
        writeFail += pg;
        const err = new Error(String(e && e.message || e));
        err.code = "write";
        err.pending = pg;
        throw err;
      }
    };
    const flushIfBig = async () => {
      if (Object.keys(patch).length >= CHUNK) await flushNow();
    };

    const wf = await loadWfPack(db);
    for (const id of ids) {
      let c = null;
      try {
        const sn = await accRef(db, "accounts/" + id + "/c").get();
        c = sn.exists() ? sn.val() : null;
      } catch (e) {
        readFail++;
        continue;
      }
      try {
        if (!c || typeof c !== "object" || !c.n) {
          try {
            const {whoFsDelete, playersFsDelete} = require("./fs-meta");
            await playersFsDelete(id);
            await whoFsDelete(id);
          } catch (e2) {
            writeFail++;
            continue;
          }
          patch["duel/roster/" + id] = null;
          pendGone++;
          await flushIfBig();
          continue;
        }
        c = await attachPwContext(db, c, wf);
        const pl = buildPlayers(c, mode, ts);
        const wh = buildWho(c, mode, pl);
        const {whoFsMerge, playersFsMerge} = require("./fs-meta");
        await playersFsMerge(id, pl);
        await whoFsMerge(id, wh);
        synced++;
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

module.exports = {
  createRosterMirrorSync,
  applyRosterMirrorUid,
  mirrorPw,
  attachPwContext,
  buildPlayers,
  buildWho,
  collectUids,
  okUid
};
