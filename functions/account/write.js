const {accRef, accFlushPatch, accDeleteKind} = require("./acc-io");
/* 서버 → accounts/{uid} 작은 경로 PATCH.
   통째 트랜잭션 금지. 토벌·지급으로 느는 칸만 ServerValue.increment / 소수 필드 update.
   마치 pay: 경제·재료·단서·절망·전 fx·부적/깃발/지도/스킬 소모·펫 XP·알.
   절망·petXp 는 opts.c(loadMarchBoost 슬라이스) 재사용 — 참가자당 c 이중 GET·pets 전체 GET 피함. */
const {ServerValue} = require("firebase-admin/database");
const {xpAt, lvOf} = require("./xp");
const {clpAt} = require("./drops");
const {todayStr, PET_XP_CAP, petXpCap, resolveMarchStartDz} = require("./boost");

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

/* 부적·깃발·지도 1개 소모. 남은 개수가 있으면 arm 유지(클라 useItem 과 동일). */
async function consumeGear(bump, root, id) {
  const cur = Math.max(0, Number((await root.child("c/inv/" + id).get()).val()) || 0);
  bump["c/inv/" + id] = ServerValue.increment(-1);
  if (cur <= 1) bump["c/arm/" + id] = null;
}

/* grantKey: 출정 1회 고유 키(예 x{s}_{i}_{endAt}). 있으면 accounts/{uid}/xpay/{key}=1 을
   보상 increment 와 같은 update 에 넣어, apply 성공·pay.ok 실패 후 재시도해도 이중 지급되지 않는다. */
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
/* grantKey 가 있으면 id 로 한 번만 넣는다(병렬 grantMarchCore 이중 알림 방지). */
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
async function pushMarchNote(root, text, grantKey, idPrefix) {
  const t = String(text || "").slice(0, 160);
  if (!t) return;
  const prefix = idPrefix || "march:";
  const id = grantKey ? (prefix + String(grantKey).replace(/[^a-zA-Z0-9_]/g, "").slice(0, 64)) : "";
  const entry = {k: "march", t, u: "", ts: Date.now(), r: false};
  if (id) entry.id = id;
  const tx = await root.child("c/nt").transaction(cur => {
    const list = normalizeNt(cur);
    if (id && list.some(n => n && n.id === id)) return;
    return [entry].concat(list).slice(0, 60);
  });
  return !!(tx && tx.committed);
}
/* 지급이 이미 끝난 재시도에서도 보상 알림만은 다시 넣는다. 같은 id 는 한 줄만 남는다. */
async function ensureMarchNote(db, uid, grantKey, noteText) {
  if (!uid || !noteText) return false;
  if (!(await accountExists(db, uid))) return false;
  const root = accRef(db, "accounts/" + uid);
  const gk = xpayKey(grantKey);
  try {
    const wrote = await pushMarchNote(root, noteText, gk);
    if (wrote) await root.update({ts: Date.now(), sid: "xpay"});
    return true;
  } catch (e) {
    marchLog("note-retry", {uid, grantKey: gk, err: marchErr(e)});
    return false;
  }
}
/* 계정 지급이 끝나지 않았을 때 알림함에 한 줄. 같은 출정은 id 로 한 번만 남긴다. */
async function pushMarchFailNote(db, uid, grantKey, why) {
  if (!uid) return;
  try {
    if (!(await accountExists(db, uid))) {
      marchLog("fail-note-skip", {uid, grantKey, why: "no-account"});
      return;
    }
    const root = accRef(db, "accounts/" + uid);
    const gk = xpayKey(grantKey);
    const text = "출정 보상 정산이 끝나지 않았다. " + String(why || "서버 지급 실패").slice(0, 80);
    const wrote = await pushMarchNote(root, text, gk, "marchfail:");
    if (wrote) await root.update({ts: Date.now(), sid: "xpay"});
  } catch (e) {
    marchLog("fail-note", {uid, grantKey, err: marchErr(e)});
  }
}

/* 절망도 100·미타락이면 대가·c/fall·raid·players.fl 반영.
   마치 applyMarchPay 가 dz 만 100 으로 두고 fallen 을 안 부르던 구멍을 막는다.
   이미 c/fall 이 있으면 no-op(클라 fallCheck 와 이중 손실 방지). */
async function applyFallIfNeeded(db, uid) {
  const root = accRef(db, "accounts/" + uid);
  const dz = Math.max(0, Math.min(100, Number((await root.child("c/dz").get()).val()) || 0));
  if (dz < 100) return false;
  const fallCur = (await root.child("c/fall").get()).val();
  if (fallCur) return false;

  const now = Date.now();
  const fallTRaw = (await root.child("c/fallT").get()).val();
  const fallT0 = Array.isArray(fallTRaw)
    ? fallTRaw.map(t => Number(t) || 0).filter(t => t > 0)
    : (fallTRaw && typeof fallTRaw === "object"
      ? Object.keys(fallTRaw).map(k => Number(fallTRaw[k]) || 0).filter(t => t > 0)
      : []);
  const recent = fallT0.filter(t => now - t < WITCH_WIN);
  const fallT = recent.concat(now).slice(-10);
  const witch = fallT.length >= WITCH_N;

  const ex0 = Math.max(0, Number((await root.child("c/ex").get()).val()) || 0);
  const lv0 = lvOf(ex0);
  const ex1 = xpAt(Math.max(1, lv0 - 1));
  const ex = Math.min(ex0, ex1);
  const lv = lvOf(ex);
  const gd0 = Math.max(0, Number((await root.child("c/gd").get()).val()) || 0);
  const gl = Math.floor(gd0 * FALL_GOLD * (witch ? 2 : 1));
  const gd = Math.max(0, gd0 - gl);

  let p = 0;
  try {
    const {fs} = require("../fs-meta");
    const sn = await fs().doc("players/" + uid).get();
    p = Math.max(0, Number(sn.exists ? (sn.data() || {}).pw : 0) || 0);
  } catch (e) { /* 0 */ }
  const mx = (300 + p * 12) * (witch ? WITCH_HP : 1);
  const rid = now;
  const fall = {rid, mx, sd: 0, st: 0};
  if (witch) fall.w = 1;

  const bump = {
    "c/dz": 100,
    "c/ex": ex,
    "c/lv": lv,
    "c/gd": gd,
    "c/fall": fall,
    "c/fallT": fallT,
    "c/edge": null,
    "c/stats/falls": ServerValue.increment(1),
    "prog/ex": ex,
    "prog/lv": lv,
    ts: now,
    sid: "xpay"
  };
  if (witch) bump["c/stats/witch"] = ServerValue.increment(1);
  await root.update(bump);

  try {
    const n = String((await root.child("c/n").get()).val() || "").slice(0, 20);
    const v = Number((await root.child("c/v").get()).val());
    const g = String((await root.child("c/g").get()).val() || "");
    const aRaw = (await root.child("c/a").get()).val();
    const a = Array.isArray(aRaw) ? aRaw.join(" · ") : String(aRaw || "");
    await db.ref("raid/" + uid).set({
      u: uid, rid, mx, sd: 0, w: witch ? 1 : 0,
      v: Number.isFinite(v) ? v : 0, n, g, a, ts: now
    });
  } catch (e) { /* 계정 fall 은 이미 반영. raid 는 클라 putRaid 가 보완 */ }
  try { const {playersFsMerge} = require("../fs-meta"); await playersFsMerge(uid, {fl: 1}); } catch (e) { /* 공개 fl 실패해도 타락은 유지 */ }

  try {
    const loss = "타락의 대가로 경험치 " + (ex0 - ex) + ", 골드 " + gl + "을(를) 잃었다."
      + (lv < lv0 ? " 레벨이 " + lv + "(으)로 떨어졌다." : "");
    const head = witch
      ? "절망을 견디지 못하고 절망의 마인이 되었다. 모든 마법소녀가 나를 막으러 올 것이다."
      : "절망도가 100에 닿아 타락했다. 친구들이 맞서 주기를 기다리자.";
    await root.child("c/nt").transaction(cur => {
      const list = normalizeNt(cur);
      const mk = (t) => ({k: "fall", t: String(t).slice(0, 160), u: "", ts: Date.now(), r: false});
      return [mk(loss), mk(head)].concat(list).slice(0, 60);
    });
    await root.update({ts: Date.now(), sid: "xpay"});
  } catch (e) { /* 알림만 실패 */ }
  return true;
}

/* pay 필드 → 계정(매지컬 마치 서버 지급의 최종 쓰기).
   · 절망: 미저장 자연 회복(dzT)을 먼저 반영한 뒤 pay.dz 를 더한다(0~100). increment 금지·클라 gain 병행 금지.
   · 절망이 100이 되면 applyFallIfNeeded 로 타락(대가·raid). settle(serverPay) 는 gain 을 안 하므로 타락 판정은 서버만.
   · 클라: settle(serverPay) 는 절망을 올리지 않는다. xpay sync 는 서버 절망을 그대로 쓴다(dDz 로 회복 재차감 금지).
   · grantKey: accounts/{uid}/xpay/{key}=1 과 보상을 같은 update 에 넣어 재시도·이중 호출에도 한 번만.
   · sid:"xpay": 클라 accSync 가 '다른 기기' 토스트를 생략하고 서버본을 받게 한다.
   · noteText: 지급 성공 시에만 c/nt 에 march 알림(이미 xpay 된 재시도에서는 넣지 않음).
   · opts.c / opts.cache: loadMarchBoost 슬라이스·출정 공용 캐시. 있으면 절망·petXp 가 c 재 GET 안 함. */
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
/* 동반 펫 칸 키·행. cHint.pets 우선(정산 시 loadMarchBoost.c). 없으면 pet id 후 pets 폴백 GET. */
async function companionPetEntry(root, cHint) {
  let petId = cHint && cHint.pet != null ? String(cHint.pet || "") : "";
  if (!petId) {
    try { petId = String((await root.child("c/pet").get()).val() || ""); } catch (e) { petId = ""; }
  }
  if (!petId) return null;
  if (cHint && cHint.pets != null) {
    const hit = petsEntries(cHint.pets).find(x => String(x.q.id || "") === petId);
    if (hit) return hit;
  }
  /* 폴백: pets 트리 GET. grantMarchCore 정상 경로에서는 cHint 로 거의 안 탄다. */
  try {
    const sn = await root.child("c/pets").get();
    if (!sn.exists()) return null;
    return petsEntries(sn.val()).find(x => String(x.q.id || "") === petId) || null;
  } catch (e) {
    return null;
  }
}
async function applyMarchPay(db, uid, pay, grantKey, noteText, opts) {
  if (!pay || !(await accountExists(db, uid))) return false;
  const root = accRef(db, "accounts/" + uid);
  const cHint = opts && opts.c && typeof opts.c === "object" ? opts.c : null;
  const sharedCache = opts && opts.cache && typeof opts.cache === "object" ? opts.cache : null;
  const gk = xpayKey(grantKey);
  if (gk) {
    const had = await root.child("xpay/" + gk).get();
    if (had.exists() && had.val()) {
      /* 보상은 이미 들어갔다. 첫 시도에서 알림만 빠졌으면 여기서 다시 넣는다. */
      if (noteText) {
        try {
          const wrote = await pushMarchNote(root, noteText, gk);
          if (wrote) await root.update({ts: Date.now(), sid: "xpay"});
        } catch (e) {
          marchLog("note-after-paid", {uid, grantKey: gk, err: marchErr(e)});
        }
      }
      return true;
    }
  }
  const bump = {ts: Date.now(), sid: "xpay"};
  let any = false;
  if (gk) bump["xpay/" + gk] = 1;
  if (pay.g > 0) { bump["c/gd"] = ServerValue.increment(pay.g); any = true; }
  if (pay.ex > 0) { bump["c/ex"] = ServerValue.increment(pay.ex); any = true; }
  if (pay.cl > 0) { bump["c/cl"] = ServerValue.increment(pay.cl); any = true; }
  const inv = pay.inv && typeof pay.inv === "object" ? pay.inv : {};
  let matN = 0;
  Object.keys(inv).forEach(id => {
    const n = Math.max(0, Math.floor(Number(inv[id]) || 0));
    if (!n || String(id).indexOf("/") >= 0) return;
    bump["c/inv/" + id] = ServerValue.increment(n);
    if (id !== "mana" && id !== "g1" && id !== "charm" && id !== "flag" && id !== "map") matN += n;
    any = true;
  });
  if (matN > 0) bump["c/stats/mats"] = ServerValue.increment(matN);
  if (pay.clp > 0) {
    const season = clpAt(Date.now());
    if (season) {
      const idSnap = await root.child("c/clp/id").get();
      if (idSnap.val() !== season.id) {
        bump["c/clp"] = {id: season.id, n: pay.clp, got: {}};
      } else {
        bump["c/clp/n"] = ServerValue.increment(pay.clp);
      }
      any = true;
    }
  }
  if (pay.egg > 0) { bump["c/eggs"] = ServerValue.increment(pay.egg); any = true; }
  if (pay.eggEv > 0) { bump["c/eggsEv"] = ServerValue.increment(pay.eggEv); any = true; }
  if (pay.eggEv2 > 0) { bump["c/eggsEv2"] = ServerValue.increment(pay.eggEv2); any = true; }
  if (pay.eggEv3 > 0) { bump["c/eggsEv3"] = ServerValue.increment(pay.eggEv3); any = true; }

  /* 절망: 미저장 자연 회복을 먼저 반영한 뒤 pay.dz 를 더한다(절대값).
     탭 숨김 중 saveCloud 가 막혀 서버 절망만 높을 때, 옛 curDz+pay 로 100·타락 하던 구멍을 막는다.
     seatDz(참가 좌석)는 상한. 클라 xpay sync 는 dDz 로 회복을 다시 빼지 않는다. */
  const dzAdd = Math.round(Number(pay.dz) || 0);
  const tc = Math.max(0, Math.floor(Number(pay.tc) || 0));
  const day = String(pay.day || todayStr()).slice(0, 12);
  const sk = Array.isArray(pay.sk) ? pay.sk.filter(id => id && String(id).indexOf("/") < 0) : [];

  if (dzAdd) {
    /* curDz 만 신선 GET(지급 직전 서버 절망). heal 메타(dzT·healOff·펫·마을)는 cHint 재사용. */
    const curDz = Math.max(0, Math.min(100, Number((await root.child("c/dz").get()).val()) || 0));
    let base = curDz;
    let dzT = null;
    try {
      const seatDz = pay.seatDz != null && isFinite(Number(pay.seatDz)) ? Number(pay.seatDz) : null;
      const start = await resolveMarchStartDz(db, uid, curDz, seatDz, Date.now(), sharedCache, cHint);
      base = Math.max(0, Math.min(100, Number(start.dz) || 0));
      if (start.ticks > 0) dzT = Number(start.dzT) || null;
    } catch (e) { base = curDz; }
    const next = Math.max(0, Math.min(100, base + dzAdd));
    bump["c/dz"] = next;
    if (dzT != null) bump["c/dzT"] = dzT;
    if (next > base) {
      const st = Math.max(0, Number((await root.child("c/stats/maxDespair").get()).val()) || 0);
      if (next > st) bump["c/stats/maxDespair"] = next;
    }
    any = true;
  }
  if (tc > 0) {
    const curTc = Math.max(0, Number((await root.child("c/tcb").get()).val()) || 0);
    if (tc > curTc) { bump["c/tcb"] = tc; any = true; }
  }
  if (pay.charm) { await consumeGear(bump, root, "charm"); any = true; }
  if (pay.flag) { await consumeGear(bump, root, "flag"); any = true; }
  if (pay.map) { await consumeGear(bump, root, "map"); any = true; }
  if (pay.rb) { bump["c/rsb"] = 1; any = true; }
  /* 요새 무기고(wa): 대장간 등 기존 임시 강화를 덮지 않고, 같은 날이면 v+1. */
  if (pay.wa && day) {
    const cur = (await root.child("c/wtmp").get()).val();
    const base = cur && typeof cur === "object" && String(cur.day || "") === day
      ? Math.max(0, Number(cur.v) || 0) : 0;
    bump["c/wtmp"] = {day, v: base + 1};
    any = true;
  }

  if (sk.length) {
    const skDay = String((await root.child("c/sk/day").get()).val() || "");
    let used = 0;
    if (skDay === day) used = Math.max(0, Number((await root.child("c/sk/used").get()).val()) || 0);
    bump["c/sk/day"] = day;
    bump["c/sk/used"] = used + sk.length;
    sk.forEach(id => { bump["c/sk/arm/" + id] = null; });
    any = true;
  }

  /* 동반 펫 XP: c/pets 전체 GET 금지. cHint(동반 id+pets)에서 1행만 쓰거나, 폴백 시 companionPetEntry. */
  const petXp = Math.max(0, Math.floor(Number(pay.petXp) || 0));
  if (petXp > 0) {
    const hit = await companionPetEntry(root, cHint);
    if (hit && hit.q) {
      const cap = typeof petXpCap === "function" ? petXpCap(hit.q) : PET_XP_CAP;
      const xp = Math.min(cap, (Number(hit.q.xp) || 0) + petXp);
      bump["c/pets/" + hit.key + "/xp"] = xp;
      any = true;
    }
  }

  if (!any) return false;
  await root.update(bump);

  /* 만렙: 경험은 increment 그대로 두고, lv 만 lvOf(LV_MAX 상한)로 맞춤. 넘친 경험 정리 없음. */
  if (pay.ex > 0) {
    const exSnap = await root.child("c/ex").get();
    const ex = Math.max(0, Number(exSnap.val()) || 0);
    const lv = lvOf(ex);
    await root.update({"c/lv": lv, "prog/lv": lv, ts: Date.now(), sid: "xpay"});
  }

  /* dz 가 이번 pay 로 100에 닿았거나 이미 100인데 fall 이 없으면 타락.
     dzAdd 가 0이어도 고아(dz=100·무 fall)면 고친다. 클라도 fallCheck. */
  try {
    const nextDz = Math.max(0, Math.min(100, Number((await root.child("c/dz").get()).val()) || 0));
    if (nextDz >= 100) await applyFallIfNeeded(db, uid);
  } catch (e) { /* 보상은 유지. 클라도 fallCheck */ }

  if (pay.clp > 0) {
    try {
      const meN = Math.max(0, Number((await root.child("c/clp/n").get()).val()) || 0);
      const st = Math.max(0, Number((await root.child("c/stats/clpN").get()).val()) || 0);
      if (meN > st) await root.update({"c/stats/clpN": meN, ts: Date.now(), sid: "xpay"});
      await addClueTally(db, uid, pay.clp);
    } catch (e) { /* 계정 조각은 이미 반영 */ }
  }

  if (noteText) {
    try {
      const wrote = await pushMarchNote(root, noteText, gk);
      if (wrote) await root.update({ts: Date.now(), sid: "xpay"});
    } catch (e) {
      /* 보상은 이미 반영. 알림만 실패해도 지급은 유지하고, 다음 재시도에서 알림을 다시 넣는다. */
      marchLog("note", {uid, grantKey: gk, err: marchErr(e)});
    }
  }
  return true;
}

/* 단서 전역 합계(tally/clue/{시즌}).
   n=ServerValue.increment, top=child("top") transaction. 문서 통째 RMW 금지.
   옛 tally/dr/{id} 우회로에는 쓰지 않는다(클라 clpMigrateAlt 가 읽을 수만). */
async function addClueTally(db, uid, n) {
  n = Math.max(0, Math.floor(Number(n) || 0));
  if (!n) return;
  const season = clpAt(Date.now());
  if (!season) return;
  const root = accRef(db, "accounts/" + uid);
  const nameSnap = await root.child("c/n").get();
  const nm = String(nameSnap.val() || "").slice(0, 20);
  const meSnap = await root.child("c/clp/n").get();
  const meN = Math.max(0, Number(meSnap.val()) || 0);
  const primary = db.ref("tally/clue/" + season.id);
  await primary.update({n: ServerValue.increment(n)});
  await primary.child("top").transaction(cur => {
    const top = (Array.isArray(cur) ? cur : []).filter(t => t && t.u !== uid);
    top.push({u: uid, n: nm, pt: meN});
    return top.sort((a, x) => x.pt - a.pt).slice(0, 5);
  });
}

module.exports = {accountExists, applyMarchPay, applyFallIfNeeded, addClueTally, ensureMarchNote, pushMarchFailNote};
