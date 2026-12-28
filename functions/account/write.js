const {accRef, accPayTxn, accTxn} = require("./acc-io");
/* 서버 → Firestore accounts/{uid} 지급.
   마치 pay: 경제·재료·단서·절망·전 fx·부적/깃발/지도/스킬 소모·펫 XP·알·레벨·타락·알림을
   계정 문서와 영수증(pays/{uid}/xpay/{key})에 트랜잭션 한 번으로 쓴다. */
const {ServerValue} = require("firebase-admin/database");
const {xpAt, lvOf} = require("./xp");
const {clpAt} = require("./drops");
const {todayStr, PET_XP_CAP, petXpCap, ensureShared, loadFacKeys, marchStartDz} = require("./boost");

/* 타락 상수. data/game.js · js/corruption.js 와 맞춘다. */
const FALL_GOLD = 0.1;
const WITCH_N = 3;
const WITCH_WIN = 7 * 86400000;
const WITCH_HP = 3;

async function accountExists(db, uid) {
  const root = accRef(db, "accounts/" + uid);
  const ex = await root.child("c/ex").get();
  if (ex.exists()) return true;
  const n = await root.child("c/n").get();
  return n.exists();
}

function accDocExists(doc) {
  const c = doc && doc.c;
  return !!(c && typeof c === "object" && (c.ex != null || c.n != null));
}

function objOf(v) {
  return v && typeof v === "object" ? v : {};
}

/* 부적·깃발·지도 1개 소모. 남은 개수가 있으면 arm 유지(클라 useItem 과 동일). */
function consumeGear(bump, c, id) {
  const cur = Math.max(0, Number(objOf(c.inv)[id]) || 0);
  bump["c/inv/" + id] = ServerValue.increment(-1);
  if (cur <= 1) bump["c/arm/" + id] = null;
}

/* grantKey: 출정 1회 고유 키(예 x{s}_{i}_{endAt}). 있으면 xpay/{key}=1 영수증을
   보상과 같은 트랜잭션에 넣어, apply 성공·pay.ok 실패 후 재시도해도 이중 지급되지 않는다. */
function xpayKey(grantKey) {
  const k = String(grantKey || "").replace(/[^a-zA-Z0-9_]/g, "").slice(0, 64);
  return k || "";
}

/* 알림함 c/nt 앞에 한 줄. 매지컬 마치 보상 알림은 서버만 넣는다(클라 note("march") 금지).
   RTDB 배열이 객체로 굳은 경우도 맞춘다. 길이는 클라 NT_MAX(60)에 맞춤. */
function normalizeNt(cur) {
  if (Array.isArray(cur)) return cur.filter(n => n && typeof n === "object");
  if (cur && typeof cur === "object") {
    return Object.keys(cur).sort((a, b) => Number(a) - Number(b) || String(a).localeCompare(String(b)))
      .map(k => cur[k]).filter(n => n && typeof n === "object");
  }
  return [];
}
function marchLog(where, info) {
  const row = Object.assign({where}, info || {});
  try {
    require("firebase-functions").logger.debug("march-pay", row);
  } catch (e) {
    console.log("march-pay", row);
  }
}
function marchErr(e) {
  return String(e && e.message || e || "").slice(0, 240);
}
/* 알림 한 줄을 앞에 넣은 새 목록. 문구가 비었거나 같은 id 가 있으면 null.
   grantKey 가 있으면 id 로 한 번만 넣는다(병렬 grantMarchCore 이중 알림 방지). */
function withMarchNote(cur, text, grantKey, idPrefix) {
  const t = String(text || "").slice(0, 160);
  if (!t) return null;
  const prefix = idPrefix || "march:";
  const id = grantKey ? (prefix + String(grantKey).replace(/[^a-zA-Z0-9_]/g, "").slice(0, 64)) : "";
  const entry = {k: "march", t, u: "", ts: Date.now(), r: false};
  if (id) entry.id = id;
  const list = normalizeNt(cur);
  if (id && list.some(n => n && n.id === id)) return null;
  return [entry].concat(list).slice(0, 60);
}
function notePatch(c, text, grantKey, idPrefix) {
  const next = withMarchNote(c.nt, text, grantKey, idPrefix);
  return next ? {"c/nt": next, ts: Date.now(), sid: "xpay"} : null;
}
/* 알림과 ts 를 트랜잭션 한 번에 쓴다. 계정이 없으면 false. */
async function pushMarchNote(uid, text, grantKey, idPrefix) {
  const r = await accTxn(uid, doc => {
    if (!accDocExists(doc)) return {ok: false};
    return {ok: true, patch: notePatch(doc.c, text, grantKey, idPrefix)};
  });
  return !!(r && r.ok);
}
/* 지급이 이미 끝난 재시도에서도 보상 알림만은 다시 넣는다. 같은 id 는 한 줄만 남는다. */
async function ensureMarchNote(db, uid, grantKey, noteText) {
  if (!uid || !noteText) return false;
  const gk = xpayKey(grantKey);
  try {
    return await pushMarchNote(uid, noteText, gk);
  } catch (e) {
    marchLog("note-retry", {uid, grantKey: gk, err: marchErr(e)});
    return false;
  }
}
/* 계정 지급이 끝나지 않았을 때 알림함에 한 줄. 같은 출정은 id 로 한 번만 남긴다. */
async function pushMarchFailNote(db, uid, grantKey, why) {
  if (!uid) return;
  try {
    const text = "출정 보상 정산이 끝나지 않았다. " + String(why || "서버 지급 실패").slice(0, 80);
    if (!(await pushMarchNote(uid, text, xpayKey(grantKey), "marchfail:"))) {
      marchLog("fail-note-skip", {uid, grantKey, why: "no-account"});
    }
  } catch (e) {
    marchLog("fail-note", {uid, grantKey, err: marchErr(e)});
  }
}

function needsFall(c, dz) {
  return dz >= 100 && !c.fall;
}

/* 타락 레이드 체력에 쓰는 공개 전투력. */
async function playerPw(uid) {
  try {
    const {fs} = require("../fs-meta");
    const sn = await fs().doc("players/" + uid).get();
    return Math.max(0, Number(sn.exists ? (sn.data() || {}).pw : 0) || 0);
  } catch (e) { return 0; }
}

/* 타락 대가·c/fall·알림 패치. ex0·gd0 은 이번 보상을 더한 뒤의 값. */
function fallPlan(c, ex0, gd0, pw, now) {
  const fallTRaw = c.fallT;
  const fallT0 = Array.isArray(fallTRaw)
    ? fallTRaw.map(t => Number(t) || 0).filter(t => t > 0)
    : (fallTRaw && typeof fallTRaw === "object"
      ? Object.keys(fallTRaw).map(k => Number(fallTRaw[k]) || 0).filter(t => t > 0)
      : []);
  const recent = fallT0.filter(t => now - t < WITCH_WIN);
  const fallT = recent.concat(now).slice(-10);
  const witch = fallT.length >= WITCH_N;

  ex0 = Math.max(0, Number(ex0) || 0);
  const lv0 = lvOf(ex0);
  const ex1 = xpAt(Math.max(1, lv0 - 1));
  const ex = Math.min(ex0, ex1);
  const lv = lvOf(ex);
  gd0 = Math.max(0, Number(gd0) || 0);
  const gl = Math.floor(gd0 * FALL_GOLD * (witch ? 2 : 1));
  const gd = Math.max(0, gd0 - gl);

  const mx = (300 + pw * 12) * (witch ? WITCH_HP : 1);
  const rid = now;
  const fall = {rid, mx, sd: 0, st: 0};
  if (witch) fall.w = 1;

  const loss = "타락의 대가로 경험치 " + (ex0 - ex) + ", 골드 " + gl + "을(를) 잃었다."
    + (lv < lv0 ? " 레벨이 " + lv + "(으)로 떨어졌다." : "");
  const head = witch
    ? "절망을 견디지 못하고 절망의 마인이 되었다. 모든 마법소녀가 나를 막으러 올 것이다."
    : "절망도가 100에 닿아 타락했다. 친구들이 맞서 주기를 기다리자.";
  const mk = (t) => ({k: "fall", t: String(t).slice(0, 160), u: "", ts: now, r: false});

  const patch = {
    "c/dz": 100,
    "c/ex": ex,
    "c/lv": lv,
    "c/gd": gd,
    "c/fall": fall,
    "c/fallT": fallT,
    "c/edge": null,
    "c/stats/falls": ServerValue.increment(1),
    "c/nt": [mk(loss), mk(head)].concat(normalizeNt(c.nt)).slice(0, 60),
    "prog/ex": ex,
    "prog/lv": lv,
    ts: now,
    sid: "xpay"
  };
  if (witch) patch["c/stats/witch"] = ServerValue.increment(1);

  const v = Number(c.v == null ? null : c.v);
  const aRaw = c.a;
  const raid = {
    rid, mx, sd: 0, w: witch ? 1 : 0,
    v: Number.isFinite(v) ? v : 0,
    n: String(c.n || "").slice(0, 20),
    g: String(c.g || ""),
    a: Array.isArray(aRaw) ? aRaw.join(" · ") : String(aRaw || ""),
    ts: now
  };
  return {patch, raid};
}

/* 계정 타락이 커밋된 뒤 공개 raid·players.fl 반영. */
async function publishFall(db, uid, raid) {
  try {
    await db.ref("raid/" + uid).set(Object.assign({u: uid}, raid));
  } catch (e) { /* 계정 fall 은 이미 반영. raid 는 클라 putRaid 가 보완 */ }
  try { const {playersFsMerge} = require("../fs-meta"); await playersFsMerge(uid, {fl: 1}); } catch (e) { /* 공개 fl 실패해도 타락은 유지 */ }
}

/* 절망도 100·미타락이면 대가·c/fall·raid·players.fl 반영.
   이미 c/fall 이 있으면 no-op(클라 fallCheck 와 이중 손실 방지). */
async function applyFallIfNeeded(db, uid) {
  const root = accRef(db, "accounts/" + uid);
  const c0 = objOf((await root.child("c").get()).val());
  const dzOf = c => Math.max(0, Math.min(100, Number(c.dz) || 0));
  if (!needsFall(c0, dzOf(c0))) return false;
  const pw = await playerPw(uid);
  const now = Date.now();
  const r = await accTxn(uid, doc => {
    const c = objOf(doc && doc.c);
    if (!needsFall(c, dzOf(c))) return null;
    return fallPlan(c, c.ex, c.gd, pw, now);
  });
  if (!r) return false;
  await publishFall(db, uid, r.raid);
  return true;
}

/* RTDB pets 배열·객체 모두 {key,q} 목록으로. */
function petsEntries(raw) {
  if (Array.isArray(raw)) {
    return raw.map((q, i) => ({key: String(i), q}))
      .filter(x => x.q && typeof x.q === "object");
  }
  if (raw && typeof raw === "object") {
    return Object.keys(raw).map(k => ({key: k, q: raw[k]}))
      .filter(x => x.q && typeof x.q === "object");
  }
  return [];
}
/* 동반 펫 칸 키·행. */
function companionPetEntry(c) {
  const petId = String(c.pet || "");
  if (!petId) return null;
  return petsEntries(c.pets).find(x => String(x.q.id || "") === petId) || null;
}

/* pay 필드 → 계정(매지컬 마치 서버 지급의 최종 쓰기). Firestore 트랜잭션 한 번.
   · 절망: 미저장 자연 회복(dzT)을 먼저 반영한 뒤 pay.dz 를 더한다(0~100). increment 금지·클라 gain 병행 금지.
   · 절망이 100이 되면 타락 대가도 같은 쓰기에 넣는다. settle(serverPay) 는 gain 을 안 하므로 타락 판정은 서버만.
   · 클라: settle(serverPay) 는 절망을 올리지 않는다. xpay sync 는 서버 절망을 그대로 쓴다(dDz 로 회복 재차감 금지).
   · grantKey: xpay/{key}=1 영수증과 보상을 같은 트랜잭션에 넣어 재시도·이중 호출에도 한 번만.
   · sid:"xpay": 클라 accSync 가 '다른 기기' 토스트를 생략하고 서버본을 받게 한다.
   · noteText: c/nt 에 march 알림. 이미 지급된 재시도에서는 빠진 알림만 채운다.
   · opts.c / opts.cache: loadMarchBoost 슬라이스·출정 공용 캐시. 트랜잭션 전에 마을 시설·전투력을 미리 읽는 데 쓴다. */
async function applyMarchPay(db, uid, pay, grantKey, noteText, opts) {
  if (!pay || !uid) return false;
  const cHint = opts && opts.c && typeof opts.c === "object" ? opts.c : null;
  const sharedCache = opts && opts.cache && typeof opts.cache === "object" ? opts.cache : {};
  const gk = xpayKey(grantKey);
  const now = Date.now();

  const dzAdd = Math.round(Number(pay.dz) || 0);
  const seatDz = pay.seatDz != null && isFinite(Number(pay.seatDz)) ? Number(pay.seatDz) : null;
  const tc = Math.max(0, Math.floor(Number(pay.tc) || 0));
  const day = String(pay.day || todayStr()).slice(0, 12);
  const sk = Array.isArray(pay.sk) ? pay.sk.filter(id => id && String(id).indexOf("/") < 0) : [];
  const petXp = Math.max(0, Math.floor(Number(pay.petXp) || 0));
  const inv = pay.inv && typeof pay.inv === "object" ? pay.inv : {};
  const season = pay.clp > 0 ? clpAt(now) : null;

  /* 계정 밖 읽기는 트랜잭션 전에 끝낸다. */
  let shared = null;
  const facTried = new Set();
  const loadFac = async village => {
    facTried.add(village);
    await loadFacKeys(db, shared, village);
  };
  if (dzAdd) {
    try {
      shared = await ensureShared(db, sharedCache, now);
      if (cHint) await loadFac(cHint.v || "");
    } catch (e) { shared = null; }
  }
  let pw = null;
  if (cHint && !cHint.fall && (Number(cHint.dz) || 0) + Math.max(0, dzAdd) >= 100) pw = await playerPw(uid);

  const decide = (doc, paid) => {
    if (!accDocExists(doc)) return {ok: false};
    const c = doc.c;
    if (gk && paid) {
      /* 보상은 이미 들어갔다. 알림만 빠졌으면 다시 넣는다. */
      return {ok: true, patch: notePatch(c, noteText, gk)};
    }
    const st = objOf(c.stats);
    const bump = {ts: now, sid: "xpay"};
    let any = false;
    if (gk) bump["xpay/" + gk] = 1;
    if (pay.g > 0) { bump["c/gd"] = ServerValue.increment(pay.g); any = true; }
    if (pay.ex > 0) { bump["c/ex"] = ServerValue.increment(pay.ex); any = true; }
    if (pay.cl > 0) { bump["c/cl"] = ServerValue.increment(pay.cl); any = true; }
    let matN = 0;
    Object.keys(inv).forEach(id => {
      const n = Math.max(0, Math.floor(Number(inv[id]) || 0));
      if (!n || String(id).indexOf("/") >= 0) return;
      bump["c/inv/" + id] = ServerValue.increment(n);
      if (id !== "mana" && id !== "g1" && id !== "charm" && id !== "flag" && id !== "map") matN += n;
      any = true;
    });
    if (matN > 0) bump["c/stats/mats"] = ServerValue.increment(matN);
    const clp0 = objOf(c.clp);
    let meN = Math.max(0, Number(clp0.n) || 0);
    if (season) {
      if (clp0.id !== season.id) {
        bump["c/clp"] = {id: season.id, n: pay.clp, got: {}};
        meN = Math.max(0, Number(pay.clp) || 0);
      } else {
        bump["c/clp/n"] = ServerValue.increment(pay.clp);
        meN = Math.max(0, (Number(clp0.n) || 0) + Number(pay.clp));
      }
      any = true;
    }
    if (pay.egg > 0) { bump["c/eggs"] = ServerValue.increment(pay.egg); any = true; }
    if (pay.eggEv > 0) { bump["c/eggsEv"] = ServerValue.increment(pay.eggEv); any = true; }
    if (pay.eggEv2 > 0) { bump["c/eggsEv2"] = ServerValue.increment(pay.eggEv2); any = true; }
    if (pay.eggEv3 > 0) { bump["c/eggsEv3"] = ServerValue.increment(pay.eggEv3); any = true; }

    /* 절망: 미저장 자연 회복을 먼저 반영한 뒤 pay.dz 를 더한다(절대값).
       탭 숨김 중 saveCloud 가 막혀 서버 절망만 높을 때, 옛 curDz+pay 로 100·타락 하던 구멍을 막는다.
       seatDz(참가 좌석)는 상한. 클라 xpay sync 는 dDz 로 회복을 다시 빼지 않는다. */
    const curDz = Math.max(0, Math.min(100, Number(c.dz) || 0));
    let nextDz = curDz;
    if (dzAdd) {
      let base = curDz;
      let dzT = null;
      if (shared) {
        const village = c.v || "";
        if (village && !facTried.has(village)) return {needFac: village};
        try {
          const start = marchStartDz(curDz, c, seatDz, now, shared);
          base = Math.max(0, Math.min(100, Number(start.dz) || 0));
          if (start.ticks > 0) dzT = Number(start.dzT) || null;
        } catch (e) { base = curDz; }
      }
      nextDz = Math.max(0, Math.min(100, base + dzAdd));
      bump["c/dz"] = nextDz;
      if (dzT != null) bump["c/dzT"] = dzT;
      if (nextDz > base && nextDz > Math.max(0, Number(st.maxDespair) || 0)) bump["c/stats/maxDespair"] = nextDz;
      any = true;
    }
    if (tc > 0) {
      const curTc = Math.max(0, Number(c.tcb) || 0);
      if (tc > curTc) { bump["c/tcb"] = tc; any = true; }
    }
    if (pay.charm) { consumeGear(bump, c, "charm"); any = true; }
    if (pay.flag) { consumeGear(bump, c, "flag"); any = true; }
    if (pay.map) { consumeGear(bump, c, "map"); any = true; }
    if (pay.rb) { bump["c/rsb"] = 1; any = true; }
    /* 요새 무기고(wa): 대장간 등 기존 임시 강화를 덮지 않고, 같은 날이면 v+1. */
    if (pay.wa && day) {
      const cur = c.wtmp;
      const base = cur && typeof cur === "object" && String(cur.day || "") === day
        ? Math.max(0, Number(cur.v) || 0) : 0;
      bump["c/wtmp"] = {day, v: base + 1};
      any = true;
    }

    if (sk.length) {
      const sk0 = objOf(c.sk);
      const used = String(sk0.day || "") === day ? Math.max(0, Number(sk0.used) || 0) : 0;
      bump["c/sk/day"] = day;
      bump["c/sk/used"] = used + sk.length;
      sk.forEach(id => { bump["c/sk/arm/" + id] = null; });
      any = true;
    }

    if (petXp > 0) {
      const hit = companionPetEntry(c);
      if (hit && hit.q) {
        const cap = typeof petXpCap === "function" ? petXpCap(hit.q) : PET_XP_CAP;
        bump["c/pets/" + hit.key + "/xp"] = Math.min(cap, (Number(hit.q.xp) || 0) + petXp);
        any = true;
      }
    }

    if (!any) return {ok: false};

    /* 만렙: 경험은 increment 그대로 두고, lv 만 lvOf(LV_MAX 상한)로 맞춤. 넘친 경험 정리 없음. */
    const exNow = (Number(c.ex) || 0) + (pay.ex > 0 ? Number(pay.ex) : 0);
    const gdNow = (Number(c.gd) || 0) + (pay.g > 0 ? Number(pay.g) : 0);
    if (pay.ex > 0) {
      const lv = lvOf(Math.max(0, exNow));
      bump["c/lv"] = lv;
      bump["prog/lv"] = lv;
    }

    /* dz 가 이번 pay 로 100에 닿았거나 이미 100인데 fall 이 없으면 타락.
       dzAdd 가 0이어도 고아(dz=100·무 fall)면 고친다. 클라도 fallCheck. */
    let raid = null;
    if (needsFall(c, nextDz)) {
      if (pw == null) return {needPw: true};
      try {
        const plan = fallPlan(c, exNow, gdNow, pw, now);
        Object.assign(bump, plan.patch);
        raid = plan.raid;
      } catch (e) { /* 보상은 유지. 클라도 fallCheck */ }
    }

    if (pay.clp > 0 && meN > Math.max(0, Number(st.clpN) || 0)) bump["c/stats/clpN"] = meN;

    const nt = withMarchNote(bump["c/nt"] || c.nt, noteText, gk);
    if (nt) bump["c/nt"] = nt;

    return {ok: true, paid: true, patch: bump, raid, clue: {n: c.n, clp: meN}};
  };

  const run = async () => {
    if (!gk) return accTxn(uid, decide);
    let last = null;
    try {
      return await accPayTxn(uid, "xpay", gk, (doc, paid) => (last = decide(doc, paid)));
    } catch (e) {
      if (!last || !last.ok || last.paid) throw e;
      marchLog("note-after-paid", {uid, grantKey: gk, err: marchErr(e)});
      return {ok: true};
    }
  };
  let r = await run();
  /* 미리 읽은 값과 실제 계정이 달랐을 때만 모자란 값을 채우고 다시 돈다. */
  for (let i = 0; i < 3 && r && (r.needFac || r.needPw); i++) {
    if (r.needFac) await loadFac(r.needFac);
    if (r.needPw) pw = await playerPw(uid);
    r = await run();
  }
  if (r && (r.needFac || r.needPw)) throw new Error("march-pay prefetch");
  if (!r || !r.ok) return false;
  if (!r.paid) return true;

  if (r.raid) await publishFall(db, uid, r.raid);
  if (pay.clp > 0) {
    try { await addClueTally(db, uid, pay.clp, r.clue); } catch (e) { /* 계정 조각은 이미 반영 */ }
  }
  return true;
}

/* 단서 전역 합계(tally/clue/{시즌}).
   n=ServerValue.increment, top=child("top") transaction. 문서 통째 RMW 금지.
   옛 tally/dr/{id} 우회로에는 쓰지 않는다(클라 clpMigrateAlt 가 읽을 수만).
   known: {n, clp} 를 넘기면 계정을 다시 읽지 않는다. */
async function addClueTally(db, uid, n, known) {
  n = Math.max(0, Math.floor(Number(n) || 0));
  if (!n) return;
  const season = clpAt(Date.now());
  if (!season) return;
  if (!known) {
    const root = accRef(db, "accounts/" + uid);
    known = {n: (await root.child("c/n").get()).val(), clp: (await root.child("c/clp/n").get()).val()};
  }
  const nm = String(known.n || "").slice(0, 20);
  const meN = Math.max(0, Number(known.clp) || 0);
  const primary = db.ref("tally/clue/" + season.id);
  await primary.update({n: ServerValue.increment(n)});
  await primary.child("top").transaction(cur => {
    const top = (Array.isArray(cur) ? cur : []).filter(t => t && t.u !== uid);
    top.push({u: uid, n: nm, pt: meN});
    return top.sort((a, x) => x.pt - a.pt).slice(0, 5);
  });
}

module.exports = {accountExists, applyMarchPay, applyFallIfNeeded, addClueTally, ensureMarchNote, pushMarchFailNote};
