/* 장기 토벌(lh)·단서 탐색(clue) 서버 출발·정산.
   · 출발: lh/go|{clue}/go/{uid}/{reqId} = { k, ts } → c/lh|c/clue 스탬프
     자기 칸 transaction + 상대 칸 재확인(lh↔clue 동시 출발 레이스 방지).
   · 정산: lh/take|clue/take/{uid}/{reqId} = { early?, ts }
   · 멱등: 영수증 pays/{uid}/lhpay|cluepay/{sd} 확인 · 진행 칸 확인 · 지급 · 진행 칸 삭제 · 영수증 기록을
     Firestore 트랜잭션 한 번(accPayTxn)에 쓴다. 실패하면 아무것도 안 써져 그대로 재시도할 수 있다.
   · 클라는 c/lh·c/clue·보상 가산 금지. done → accTs sync. */
"use strict";
const {accRef, accPayTxn} = require("./acc-io");

const {ServerValue} = require("firebase-admin/database");
const {accountExists, addClueTally, applyFallIfNeeded} = require("./write");
const {lvOf} = require("./xp");
const {
  LHM, LH_FAILDZ, LH_EARLY, LH_EV,
  CLUEM, CLUE_FAIL_DZ, CLUE_EARLY, CLUE_DROP, CLP_DROP,
  CLUE_LOG, CLUE_EXTRA, PET_DROP_LH
} = require("./trip-table");
const {rollMats, clpAt, seedHash, rng} = require("./drops");
const {
  petCur, petEff, gainDzMod, gainExMod,
  resolveMarchStartDz, GUN_EGG
} = require("./boost");
const {traitIs, traitFx} = require("./char-traits");
const {eggWindow} = require("./event-seasons");
const hs32 = seedHash;

const GL = "EDCBAS";
const WP_BASE = [8, 6, 10, 8, 6, 8, 8];

function tripSeed() {
  return String(Math.floor(Math.random() * 1e9));
}
/* 정산 가능한 진행 칸인지. 시드·코스가 없는 조각은 진행 중으로 치지 않는다. */
function tripRunOk(isLh, v) {
  if (!v || typeof v !== "object") return false;
  const k = String(v.k || "");
  const t0 = Number(v.t0) || 0;
  const t1 = Number(v.t1) || 0;
  return !!(k && String(v.sd || "") && t1 > t0 && (isLh ? LHM[k] : CLUEM[k]));
}
function tripDurMs(hr, c) {
  const mul = traitIs(c, "focus") ? (traitFx(c).tripMul || 0.95) : 1;
  return Math.max(1, Math.round((Number(hr) || 0) * 3600000 * mul));
}
/* 출발 시 스탬프용 전투력. formula.js pw() 와 맞춤(등대 WF·캔디·무기 일일 임시 제외). */
function tripPw(c) {
  if (!c || typeof c !== "object") return 0;
  const lv = Math.max(1, Number(c.lv) || 1);
  const gi = Math.min(Math.max(0, GL.indexOf(String(c.g || "E"))), Math.max(0, GL.length - 1));
  const b = Math.max(0, Number(c.b) || 0);
  const dz = Math.max(0, Math.min(100, Number(c.dz) || 0));
  let tpw = 0;
  if (traitIs(c, "latebloom")) tpw = lv < 100 ? -15 : Math.floor(lv / 5);
  const wp = Number(c.wp);
  let wpn = 0;
  if (Number.isInteger(wp) && wp >= 0 && wp < WP_BASE.length) {
    const wl = (c.wl && Number(c.wl["w" + wp])) || 0;
    wpn = WP_BASE[wp] + Math.max(0, wl) * (wp === 0 ? 3 : 1);
  }
  const attrs = Array.isArray(c.a) ? c.a : [];
  const fire = attrs.indexOf("불") >= 0 ? 6 : 0;
  const rnPow = c.rn ? Math.min(5, Math.max(0, Number(c.rn.pow) || 0)) : 0;
  const q = petCur(c);
  const petFlat = petEff(q, "pw", c) || 0;
  const flat = tpw + 10 + gi * 8 + lv * 3 + b + wpn + fire + rnPow * 4 + petFlat;
  const fx = traitFx(c);
  let pct = petEff(q, "pwp", c) || 0;
  if (traitIs(c, "genius")) pct += fx.pwPct || 0;
  if (traitIs(c, "berserk") && dz >= (fx.pwPctDz || 60)) pct += fx.pwPct || 0;
  if (attrs.indexOf("어둠") >= 0 && dz >= 50) pct += 0.05;
  return Math.max(0, pct ? Math.round(flat * (1 + pct)) : flat);
}
async function loadStartSlice(root) {
  const keys = ["v", "t", "a", "g", "b", "dz", "fall", "rn", "wp", "wl", "pet", "pets", "peq", "lv", "mj", "lh", "clue"];
  const sn = await Promise.all(keys.map(k => root.child("c/" + k).get()));
  const c = {};
  keys.forEach((k, i) => { if (sn[i].exists()) c[k] = sn[i].val(); });
  return c;
}
async function applyTripStart(db, uid, kind, body) {
  const isLh = kind === "lh";
  const tripPath = isLh ? "c/lh" : "c/clue";
  const otherPath = isLh ? "c/clue" : "c/lh";
  const sid = isLh ? "lh" : "clue";
  const k = String((body && body.k) || "");
  const row = isLh ? LHM[k] : CLUEM[k];
  if (!uid || !k || !row) return {ok: 0, why: "bad"};
  if (!(await accountExists(db, uid))) return {ok: 0, why: "acc"};

  const root = accRef(db, "accounts/" + uid);
  const c = await loadStartSlice(root);
  if (c.fall) return {ok: 0, why: "fall"};
  const mj = c.mj && typeof c.mj === "object" ? c.mj : null;
  if (mj && Date.now() < (Number(mj.T0) || 0)) return {ok: 0, why: "mj"};
  if (tripRunOk(isLh, c[isLh ? "lh" : "clue"])) return {ok: 0, why: "busy"};
  if (tripRunOk(!isLh, c[isLh ? "clue" : "lh"])) return {ok: 0, why: "other"};

  const hrFull = isLh ? Number(row[2]) || 0 : Number(row.hr) || 0;
  if (!(hrFull > 0)) return {ok: 0, why: "bad"};
  const now = Date.now();
  const dur = tripDurMs(hrFull, c);
  const sd = tripSeed();
  const pwv = tripPw(c);
  const run = {k, t0: now, t1: now + dur, pw: pwv, sd};
  const nm = isLh ? row[1] : (row.nm || k);

  /* 자기 칸 transaction 으로 busy 원자 확보. 상대 칸(lh↔clue)은 확보 후 재확인,
     겹치면 방금 쓴 시드만 되돌린다(다기기 동시 출발 → 둘 다 남는 레이스 방지). */
  const slot = await root.child(tripPath).transaction(cur => {
    if (tripRunOk(isLh, cur)) return;
    return run;
  });
  if (!slot.committed) return {ok: 0, why: "busy"};

  try {
    const other = (await root.child(otherPath).get()).val();
    if (tripRunOk(!isLh, other)) {
      await root.child(tripPath).transaction(cur => {
        if (cur && typeof cur === "object" && String(cur.sd || "") === sd) return null;
        return;
      }).catch(() => {});
      return {ok: 0, why: "other"};
    }
    await root.update({ts: now, sid});
  } catch (e) {
    await root.child(tripPath).transaction(cur => {
      if (cur && typeof cur === "object" && String(cur.sd || "") === sd) return null;
      return;
    }).catch(() => {});
    return {ok: 0, why: "err"};
  }
  return {ok: 1, run, nm, hr: hrFull, waitMs: dur, accTs: now};
}
async function applyLhStart(db, uid, body) {
  return applyTripStart(db, uid, "lh", body);
}
async function applyClueStart(db, uid, body) {
  return applyTripStart(db, uid, "clue", body);
}

function readN(v) {
  const n = Math.floor(Number(v));
  return Number.isFinite(n) ? Math.max(0, n) : 0;
}

function lhPctRange(st) {
  const s = Math.max(1, Number(st) || 1);
  const lo = 95 - 5 * (s - 1);
  const hi = 100 - 5 * (s - 1);
  return [lo, hi];
}
function lhRollPct(st, rand) {
  const [lo, hi] = lhPctRange(st);
  return lo + Math.floor(rand() * (hi - lo + 1));
}
function lhChance(pwv, req, pe) {
  const p = Number(pe) || 0;
  const cap = p > 0 ? 1 : 0.95;
  const base = Number(req) > 0 ? pwv / req * 0.85 : cap;
  return Math.max(0.3, Math.min(cap, base + p));
}

function normalizeNt(cur) {
  if (Array.isArray(cur)) return cur.filter(n => n && typeof n === "object");
  if (cur && typeof cur === "object") {
    return Object.keys(cur).sort((a, b) => Number(a) - Number(b) || String(a).localeCompare(String(b)))
      .map(k => cur[k]).filter(n => n && typeof n === "object");
  }
  return [];
}
/* grantKey=sd → id {kind}:claim:{sd}. 같은 출정 재시도 시 알림 한 번만. 클라는 note 안 씀(팝업만). */
async function pushTripNote(root, text, kind, grantKey) {
  const t = String(text || "").slice(0, 160);
  if (!t) return;
  const prefix = kind === "lh" ? "lh" : kind === "clue" ? "clue" : "";
  const id = prefix && grantKey
    ? (prefix + ":claim:" + String(grantKey).replace(/[^a-zA-Z0-9_]/g, "").slice(0, 64))
    : "";
  const entry = {k: "quest", t, u: "", ts: Date.now(), r: false};
  if (id) entry.id = id;
  await root.child("c/nt").transaction(cur => {
    const list = normalizeNt(cur);
    if (id && list.some(n => n && n.id === id)) return;
    return [entry].concat(list).slice(0, 60);
  });
}

function markGot(bump, mapPath, sd) {
  bump["c/" + mapPath + "/" + sd] = 1;
}

function gunEggOf(c) {
  if (!c || Number(c.wp) !== 1) return 0;
  const wi = Number(c.wp);
  const wl = c.wl && typeof c.wl === "object" ? c.wl : {};
  const wu = Math.max(0, Number(wl["w" + wi]) || 0);
  return wu * GUN_EGG;
}

function rollEggs(rand, c) {
  const luck = traitIs(c, "luck") ? (traitFx(c).eggP || 0) : 0;
  const p = Math.min(1, PET_DROP_LH + luck + gunEggOf(c));
  const out = {egg: 0, eggEv: 0, eggEv2: 0, eggEv3: 0, lines: []};
  if (rand() < p) { out.egg = 1; out.lines.push("🥚 사역마의 알을 주웠다!"); }
  const now = Date.now();
  const ev = eggWindow("eggsEv");
  const ev2 = eggWindow("eggsEv2");
  const ev3 = eggWindow("eggsEv3");
  if (ev.to > now && now >= ev.from && rand() < p) {
    out.eggEv = 1;
    out.lines.push("이벤트 알을 주웠다!");
  }
  if (ev2.to > now && now >= ev2.from && rand() < p) {
    out.eggEv2 = 1;
    out.lines.push("이벤트 알을 주웠다!");
  }
  if (ev3.to > now && now >= ev3.from && rand() < p) {
    out.eggEv3 = 1;
    out.lines.push("이벤트 알을 주웠다!");
  }
  return out;
}

function rollLhMats(rand, village, hrs, ok, c) {
  const tables = ok ? ["lh_hr"] : ["lh_fail"];
  const times = ok ? Math.max(0, Math.floor(Number(hrs) || 0)) : 1;
  const got = {};
  for (let i = 0; i < times; i++) {
    const one = rollMats(tables, village, rand, 0, 1);
    Object.keys(one).forEach(id => { got[id] = (got[id] || 0) + one[id]; });
  }
  const q = petCur(c);
  if (ok && times > 0 && q) {
    const pe = petEff(q, "lhmat", c) || 0;
    if (pe > 0) {
      const ids = Object.keys(got);
      /* 후보: lh_hr 표 id. got 이 비어도 표에서 뽑음. */
      const pool = [];
      try {
        const {MAT_DROP} = require("./craft-table");
        (MAT_DROP.lh_hr || []).forEach(row => {
          const id = row && row[0];
          if (id && String(id).indexOf("d_") !== 0 && pool.indexOf(id) < 0) pool.push(id);
        });
      } catch (e) { /* */ }
      const use = pool.length ? pool : ids;
      for (let i = 0; i < times; i++) {
        if (use.length && rand() < pe) {
          const id = use[Math.floor(rand() * use.length)];
          got[id] = (got[id] || 0) + 1;
        }
      }
    }
    const mp = petEff(q, "mat", c) || 0;
    if (mp > 0) {
      const ids = [];
      Object.keys(got).forEach(id => { if (ids.indexOf(id) < 0) ids.push(id); });
      if (!ids.length) {
        try {
          const {MAT_DROP} = require("./craft-table");
          tables.forEach(k => {
            (MAT_DROP[k] || []).forEach(row => {
              const id = row && row[0];
              if (id && String(id).indexOf("d_") !== 0 && ids.indexOf(id) < 0) ids.push(id);
            });
          });
        } catch (e) { /* */ }
      }
      if (ids.length && rand() < mp) {
        const id = ids[Math.floor(rand() * ids.length)];
        got[id] = (got[id] || 0) + 1;
      }
    }
  }
  return got;
}

function rollClpLh(rand, done, ok, hr) {
  const season = clpAt(Date.now());
  if (!season) return 0;
  const D = CLP_DROP;
  let n = 0;
  if (done && ok) for (let i = 0; i < (hr || 0); i++) if (rand() < D.lh) n++;
  return n;
}
function rollClpClue(rand, done, ok, hrs, hrMax, formClp) {
  const season = clpAt(Date.now());
  if (!season) return 0;
  const c = CLP_DROP.clue;
  const hr = Math.max(0, Number(hrs) || 0);
  if (formClp != null) {
    const full = Math.max(0, Number(formClp) || 0);
    const max = Math.max(1, Number(hrMax) || 1);
    if (done) return ok ? full : Math.round(full * (c.fail || 0.5));
    return Math.round(full * (hr / max) * (c.early || 0.5));
  }
  return 0;
}

/* 단서 탐색 로그 뽑는 횟수: 1시간 1 · 3시간 2 · 6시간 3 · 12시간 4. 중도 귀환은 1. */
function clueLogN(done, hr) {
  const h = Number(hr) || 0;
  if (!done) return 1;
  return h >= 12 ? 4 : h >= 6 ? 3 : h >= 3 ? 2 : 1;
}
/* 로그 문구를 cnt 번 뽑는다. 같은 문구가 또 뽑히면 버린다(다시 뽑지 않음).
   cnt 를 안 주면 장기 토벌 기본: 2 + min(4, 시간), 중도 철수 1. */
function pickFlavor(rand, log, done, hr, cnt) {
  const evs = [];
  const n = cnt != null ? cnt : (done ? 2 + Math.min(4, Math.floor(Number(hr) || 0)) : 1);
  const pool = Array.isArray(log) && log.length ? log : LH_EV;
  for (let i = 0; i < n && pool.length; i++) {
    const e = pool[Math.floor(rand() * pool.length)];
    if (evs.indexOf(e) < 0) evs.push(e);
  }
  return evs;
}
function pickClueExtra(rand, done, hr) {
  const found = [];
  if (!done) return found;
  CLUE_EXTRA.forEach(x => {
    if (hr >= x[4] && rand() < x[3]) found.push(x);
  });
  return found;
}

async function loadCharSlice(root) {
  const keys = ["v", "t", "a", "dz", "dzT", "healOff", "fall", "scar", "rn", "wp", "wl", "pet", "pets", "peq", "n", "clp", "ex", "lv"];
  const sn = await Promise.all(keys.map(k => root.child("c/" + k).get()));
  const c = {};
  keys.forEach((k, i) => { if (sn[i].exists()) c[k] = sn[i].val(); });
  return c;
}

async function applyTripClaim(db, uid, kind, body) {
  const isLh = kind === "lh";
  const tripPath = isLh ? "c/lh" : "c/clue";
  const payPath = isLh ? "lhpay" : "cluepay";
  const gotMap = isLh ? "lhGot" : "clueGot";
  const sid = isLh ? "lh" : "clue";
  const seedPrefix = isLh ? "lh" : "clue";

  if (!uid) return {ok: 0, why: "bad"};
  if (!(await accountExists(db, uid))) return {ok: 0, why: "acc"};

  const root = accRef(db, "accounts/" + uid);
  const raw = (await root.child(tripPath).get()).val();
  if (!raw || typeof raw !== "object") return {ok: 0, why: "gone"};
  /* 정산할 수 없는 조각(시드·코스 없음, 표에서 빠진 코스)은 남겨 두면 출발·정산이 영영 막히므로 지운다. */
  if (!tripRunOk(isLh, raw)) {
    const at = Date.now();
    try {
      await root.child(tripPath).transaction(cur =>
        (cur && typeof cur === "object" && !tripRunOk(isLh, cur)) ? null : undefined);
      await root.update({ts: at, sid});
    } catch (e) { return {ok: 0, why: "err"}; }
    return {ok: 0, why: "gone", accTs: at};
  }

  const k = String(raw.k);
  const sd = String(raw.sd);
  const t0 = Number(raw.t0) || 0;
  const t1 = Number(raw.t1) || 0;
  const pwv = Math.max(0, Number(raw.pw) || 0);
  const row = isLh ? LHM[k] : CLUEM[k];

  const now = Date.now();
  const done = now >= t1;
  const wantEarly = !!(body && (body.early === 1 || body.early === true || body.early === "1"));
  if (!done && !wantEarly) return {ok: 0, why: "wait"};
  const early = !done;

  try {
    const c = await loadCharSlice(root);
    const peLh = petEff(petCur(c), "lh", c) || 0;
    const rand = rng(hs32(seedPrefix + sd));

    const hrFull = isLh ? Number(row[2]) || 0 : Number(row.hr) || 0;
    const req = isLh ? Number(row[3]) || 0 : Number(row.pw) || 0;
    const knobG = isLh ? Number(row[4]) || 0 : Number(row.g) || 0;
    const knobEx = isLh ? Number(row[5]) || 0 : Number(row.ex) || 0;
    const knobDz = isLh ? Number(row[6]) || 0 : Number(row.dz) || 0;
    const manaBase = isLh ? Number(row[7]) || 0 : Number(row.m) || 0;
    const st = isLh ? (Number(row[9]) || 1) : (Number(row.st) || 1);
    const nm = isLh ? row[1] : (row.nm || k);
    const failDz = isLh ? LH_FAILDZ : CLUE_FAIL_DZ;
    const earlyMul = isLh ? LH_EARLY : CLUE_EARLY;

    const hrs = done ? hrFull : Math.max(0, (now - t0) / 3600000);
    const ok = done && rand() < lhChance(pwv, req, peLh);
    const mul = done ? (ok ? 1 : 0.5) : earlyMul;

    const gd = Math.round(knobG * hrs * lhRollPct(st, rand) * 0.01 * mul);
    const exRaw = Math.round(knobEx * hrs * lhRollPct(st, rand) * 0.01 * mul);
    const dzRaw = Math.round(knobDz * (hrFull ? hrs / hrFull : 0) + (done && !ok ? failDz : 0));
    const mm = done && ok ? manaBase + (rand() < 0.3 ? 1 : 0) : 0;

    const seat = {t: c.t, a: c.a};
    const ex = gainExMod(exRaw, seat, c, now);
    const dz = gainDzMod(dzRaw, seat, c, {wfl: 0});

    const village = String(c.v || "");
    const inv = rollLhMats(rand, village, hrFull, !!(done && ok), c);
    if (mm > 0) inv.mana = (inv.mana || 0) + mm;

    const eggs = (done && ok) ? rollEggs(rand, c) : {egg: 0, eggEv: 0, eggEv2: 0, eggEv3: 0, lines: []};
    let clp = 0;
    if (isLh) clp = rollClpLh(rand, done, ok, hrFull);
    else clp = rollClpClue(rand, done, ok, hrs, hrFull, row.clp);

    const log = isLh ? LH_EV : CLUE_LOG;
    const evs = pickFlavor(rand, log, done, hrFull, isLh ? null : clueLogN(done, hrFull));
    const found = isLh ? [] : pickClueExtra(rand, done, hrFull);
    found.forEach(x => { inv[x[0]] = (inv[x[0]] || 0) + 1; });

    /* 절망: 미저장 회복 반영 후 가산(절대값). */
    const curDz = Math.max(0, Math.min(100, Number(c.dz) || 0));
    let baseDz = curDz;
    let dzT = null;
    try {
      const start = await resolveMarchStartDz(db, uid, curDz, null, now, null, c);
      baseDz = Math.max(0, Math.min(100, Number(start.dz) || 0));
      if (start.ticks > 0) dzT = Number(start.dzT) || null;
    } catch (e) { baseDz = curDz; }
    const nextDz = Math.max(0, Math.min(100, baseDz + dz));

    const bump = {
      [tripPath]: null,
      [payPath + "/" + sd]: 1,
      ts: now,
      sid
    };
    markGot(bump, gotMap, sd);

    if (gd > 0) bump["c/gd"] = ServerValue.increment(gd);
    if (ex > 0) bump["c/ex"] = ServerValue.increment(ex);
    bump["c/dz"] = nextDz;
    if (dzT != null) bump["c/dzT"] = dzT;

    let matN = 0;
    Object.keys(inv).forEach(id => {
      const n = Math.max(0, Math.floor(Number(inv[id]) || 0));
      if (!n || String(id).indexOf("/") >= 0) return;
      bump["c/inv/" + id] = ServerValue.increment(n);
      if (id !== "mana") matN += n;
    });
    if (matN > 0) bump["c/stats/mats"] = ServerValue.increment(matN);
    if (eggs.egg > 0) bump["c/eggs"] = ServerValue.increment(eggs.egg);
    if (eggs.eggEv > 0) bump["c/eggsEv"] = ServerValue.increment(eggs.eggEv);
    if (eggs.eggEv2 > 0) bump["c/eggsEv2"] = ServerValue.increment(eggs.eggEv2);
    if (eggs.eggEv3 > 0) bump["c/eggsEv3"] = ServerValue.increment(eggs.eggEv3);

    if (done) {
      if (isLh) {
        bump["c/stats/lhDone"] = ServerValue.increment(1);
        if (ok && k === "abyss") bump["c/stats/lhAbyss"] = 1;
      } else {
        bump["c/stats/clueDone"] = ServerValue.increment(1);
        if (found.length) bump["c/stats/clueFound"] = ServerValue.increment(found.length);
      }
    }

    const season = clp > 0 ? clpAt(now) : null;

    /* 영수증·진행 칸을 트랜잭션 안에서 다시 보고 판단한다(경합 시 재실행되므로 doc·pay 만 사용).
       영수증(또는 lhGot/clueGot)이 있으면 이미 지급된 출정: 칸만 지운다. */
    const r = await accPayTxn(uid, payPath, sd, (doc, pay) => {
      const dc = doc && doc.c && typeof doc.c === "object" ? doc.c : {};
      const cur = dc[isLh ? "lh" : "clue"];
      const same = !!(cur && typeof cur === "object" && String(cur.sd || "") === sd);
      const gotOne = !!(dc[gotMap] && typeof dc[gotMap] === "object" && dc[gotMap][sd]);
      if ((pay != null && pay !== 0) || gotOne) {
        return {st: "dup", patch: same ? {[tripPath]: null, ts: now, sid} : null};
      }
      if (!same) return {st: "dup"};

      const patch = Object.assign({}, bump);
      let dzv = nextDz;
      /* 계산 뒤 절망·회복 기준이 바뀌었으면(그사이 저장) 지금 값에 이번 가산분만 더한다. */
      if ((Number(dc.dz) || 0) !== (Number(c.dz) || 0) || (Number(dc.dzT) || 0) !== (Number(c.dzT) || 0)) {
        dzv = Math.max(0, Math.min(100, (Number(dc.dz) || 0) + dz));
        delete patch["c/dzT"];
      }
      patch["c/dz"] = dzv;
      const st0 = dc.stats && typeof dc.stats === "object" ? dc.stats : {};
      if (dz > 0 && dzv > (Number(st0.maxDespair) || 0)) patch["c/stats/maxDespair"] = dzv;
      if (ex > 0) {
        const exNow = Math.max(0, Number(dc.ex) || 0) + ex;
        const lv = lvOf(exNow);
        patch["c/lv"] = lv;
        patch["prog/lv"] = lv;
        patch["prog/ex"] = exNow;
      }
      if (season) {
        const cc = dc.clp && typeof dc.clp === "object" ? dc.clp : null;
        let meN = clp;
        if (!cc || cc.id !== season.id) patch["c/clp"] = {id: season.id, n: clp, got: {}};
        else {
          patch["c/clp/n"] = ServerValue.increment(clp);
          meN = (Number(cc.n) || 0) + clp;
        }
        if (meN > (Number(st0.clpN) || 0)) patch["c/stats/clpN"] = meN;
      }
      return {st: "ok", dz: dzv, patch};
    });
    if (!r || r.st !== "ok") return {ok: 1, why: "dup", early: early ? 1 : 0, accTs: now};

    try {
      if (r.dz >= 100) await applyFallIfNeeded(db, uid);
    } catch (e) { /* */ }

    if (season) {
      try { await addClueTally(db, uid, clp); } catch (e) { /* */ }
    }

    const head = early ? (isLh ? "중간에 철수했다." : "중간에 돌아왔다.")
      : (ok ? (isLh ? "토벌 성공!" : "탐색 성공!") : (isLh ? "토벌은 실패했지만 무사히 돌아왔다." : "단서는 놓쳤지만 무사히 돌아왔다."));
    const rw = "골드 +" + gd + ", 경험치 +" + ex + (mm ? ", 마력석 +" + mm : "") + ", 절망도 +" + dz;
    const lines = evs.map(e => "· " + e)
      .concat(found.map(x => "· 추가 조사 — " + x[1] + "\n  " + x[2]))
      .concat(eggs.lines.map(e => "· " + e));
    if (clp > 0) lines.push("· 단서 조각 +" + clp);
    const matIds = Object.keys(inv).filter(id => id !== "mana" && !(found.some(x => x[0] === id)));
    if (matIds.length) lines.push("· 재료: " + matIds.map(id => id + " +" + inv[id]).join(", "));

    const noteText = nm + ": " + head + " (" + rw + ")";
    try { await pushTripNote(root, noteText, kind, sd); } catch (e) { /* */ }

    const guardPts = Math.round(hrs * 3);

    return {
      ok: 1,
      early: early ? 1 : 0,
      done: done ? 1 : 0,
      success: ok ? 1 : 0,
      k, nm, sd,
      g: gd, ex, dz, mm, clp,
      inv, found: found.map(x => ({id: x[0], ti: x[1], ds: x[2]})),
      head, rw, lines, evs,
      guard: guardPts,
      hrs,
      accTs: now
    };
  } catch (e) {
    return {ok: 0, why: "err"};
  }
}

async function applyLhClaim(db, uid, body) {
  return applyTripClaim(db, uid, "lh", body);
}
async function applyClueClaim(db, uid, body) {
  return applyTripClaim(db, uid, "clue", body);
}

module.exports = {
  applyLhStart, applyClueStart, applyTripStart,
  applyLhClaim, applyClueClaim, applyTripClaim
};
