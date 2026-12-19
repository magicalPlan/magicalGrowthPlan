/* 마을 시설 일일 이용 — 서버 권위.
   · 요청: fac/go/{uid}/{reqId} = { k, ts }
   · 하루 1회: c/flags/flag/{k} 트랜잭션으로 선점(동시 go 레이스 차단)
   · 공통: facUses++ · flagIndex/fu/{day}/{uid}/{k}=1 · 옛 c/fu 제거
   · spring: 절망 -(4+2*lv) · gainDzMod · dzFloor
   · forge: c/wtmp={day,v} 오늘 무기 전투력 +(3*lv) (당일 누적)
   · drill: 경험 +(10+5*lv) · gainExMod · c/ex·c/lv
   · market: inv g1(lv<3)|g2(lv≥3) +1 · dex/it
   · chapel: c/rsb=1 (다음 공명 강화)
   · library: c/tcb=max(기존,2+lv) (다음 재계약 시험)
   · workshop: inv charm +1 · dex/it
   · tower: 골드 +(20+15*lv)
   · 지진 중 거부 · vfac/{v}/{k} 단계
   · 클라 strip: facStripPatch · 규칙 flag/{k} .write:false */
"use strict";
const {accRef, accFlushPatch, accDeleteKind} = require("./acc-io");

const {ServerValue} = require("firebase-admin/database");
const {accountExists} = require("./write");
const {ymdKst} = require("../dlv-rf");
const {FAC_FLAG_KEYS} = require("../fu-daily");
const {lvOf} = require("./xp");
const {
  facLvFromRec,
  gainDzMod,
  gainExMod,
  dzFloorOf,
  disSlot,
  disInfo,
  disMine
} = require("./boost");

/* data/game.js FAC_USE 와 동일. */
function springDzBase(lv) {
  const l = Math.max(0, Math.floor(Number(lv) || 0));
  return 4 + 2 * l;
}
function forgePwAdd(lv) {
  const l = Math.max(0, Math.floor(Number(lv) || 0));
  return 3 * l;
}
function drillExBase(lv) {
  const l = Math.max(0, Math.floor(Number(lv) || 0));
  return 10 + 5 * l;
}
/* data/game.js FAC_USE market: lv≥3 → g2 별빛 쿠키, 아니면 g1 작은 꽃다발. */
function marketItemId(lv) {
  return Math.max(0, Math.floor(Number(lv) || 0)) >= 3 ? "g2" : "g1";
}
const MARKET_NM = {g1: "작은 꽃다발", g2: "별빛 쿠키"};

function libraryTcb(lv) {
  return 2 + Math.max(0, Math.floor(Number(lv) || 0));
}
function towerGdAdd(lv) {
  const l = Math.max(0, Math.floor(Number(lv) || 0));
  return 20 + 15 * l;
}

const SERVER_FX = {
  spring: 1, forge: 1, drill: 1, tower: 1,
  market: 1, chapel: 1, library: 1, workshop: 1
};

function facReqKey(reqId) {
  return String(reqId || "").replace(/[^a-zA-Z0-9_]/g, "").slice(0, 64);
}

function facKeyOf(k) {
  k = String(k || "").trim();
  return FAC_FLAG_KEYS[k] ? k : "";
}

async function facVillageLv(db, village, k) {
  const v = String(village || "");
  if (v !== "A" && v !== "B" && v !== "C" && v !== "D") return 0;
  if (!FAC_FLAG_KEYS[k]) return 0;
  try {
    const sn = await db.ref("vfac/" + v + "/" + k).get();
    return facLvFromRec(sn.exists() ? sn.val() : null);
  } catch (e) {
    return 0;
  }
}

async function villageQuake(db, village, now) {
  const v = String(village || "");
  if (!v) return false;
  try {
    const x = disInfo(disSlot(now));
    if (!x) return false;
    const sn = await db.ref("tally/dr/" + x.id).get();
    const p = sn.exists() ? sn.val() : null;
    const ptsMap = {};
    if (p && p.pts != null) ptsMap[x.id] = Math.max(0, Number(p.pts) || 0);
    return disMine(now, v, ptsMap) === "quake";
  } catch (e) {
    return false;
  }
}

async function applyFacUse(db, uid, reqId, body) {
  uid = String(uid || "");
  const rk = facReqKey(reqId);
  const k = facKeyOf(body && body.k);
  if (!uid || !rk || !k) return {ok: 0, why: "bad"};
  if (!(await accountExists(db, uid))) return {ok: 0, why: "acc"};

  const root = accRef(db, "accounts/" + uid);
  const lock = await root.child("facpay/" + rk).transaction(v => {
    if (v != null && v !== 0) return;
    return 1;
  });
  if (!lock.committed) return {ok: 1, why: "dup", k};

  const unlock = async () => {
    try { await root.child("facpay/" + rk).set(null); } catch (e) { /* */ }
  };

  const now = Date.now();
  const day = ymdKst(now);
  const payFx = !!SERVER_FX[k];

  let c = null;
  try {
    const sn = await root.child("c").get();
    c = sn.exists() ? sn.val() : null;
  } catch (e) {
    await unlock();
    return {ok: 0, why: "err", k};
  }
  if (!c || typeof c !== "object") {
    await unlock();
    return {ok: 0, why: "acc", k};
  }

  const flags = c.flags && typeof c.flags === "object" ? c.flags : {};
  const flagBag = flags.flag && typeof flags.flag === "object" ? flags.flag : {};
  if (flagBag[k] != null) {
    await unlock();
    return {ok: 0, why: "used", k};
  }

  let lv = 0;
  let dz = null;
  let dzDrop = 0;
  let dzBefore = 0;
  let wtmpAdd = 0;
  let wtmpV = 0;
  let wtmp = null;
  let exAdd = 0;
  let exAfter = null;
  let charLv = null;
  let itemId = "";
  let itemNm = "";
  let setRsb = false;
  let tcbVal = null;
  let gdAdd = 0;

  if (payFx) {
    const village = String(c.v || "");
    if (await villageQuake(db, village, now)) {
      await unlock();
      return {ok: 0, why: "quake", k};
    }
    lv = await facVillageLv(db, village, k);
    if (lv < 1) {
      await unlock();
      return {ok: 0, why: "lv", k, lv};
    }
    if (k === "spring") {
      const floor = dzFloorOf(c, now);
      dzBefore = Math.max(floor, Math.min(100, Number(c.dz) || 0));
      const dDz = gainDzMod(-springDzBase(lv), null, c, {});
      dz = Math.max(floor, Math.min(100, dzBefore + dDz));
      dzDrop = Math.max(0, dzBefore - dz);
    } else if (k === "forge") {
      wtmpAdd = forgePwAdd(lv);
      const cur = c.wtmp && typeof c.wtmp === "object" ? c.wtmp : null;
      const base = cur && String(cur.day || "") === day ? Math.max(0, Number(cur.v) || 0) : 0;
      wtmpV = base + wtmpAdd;
      wtmp = {day, v: wtmpV};
    } else if (k === "drill") {
      exAdd = gainExMod(drillExBase(lv), null, c, now);
      const ex0 = Math.max(0, Number(c.ex) || 0);
      exAfter = ex0 + Math.max(0, exAdd);
      charLv = lvOf(exAfter);
    } else if (k === "tower") {
      gdAdd = towerGdAdd(lv);
    } else if (k === "market") {
      itemId = marketItemId(lv);
      itemNm = MARKET_NM[itemId] || itemId;
    } else if (k === "chapel") {
      setRsb = true;
    } else if (k === "library") {
      tcbVal = Math.max(Math.max(0, Number(c.tcb) || 0), libraryTcb(lv));
    } else if (k === "workshop") {
      itemId = "charm";
      itemNm = "결계 부적";
    }
  }

  let claimed = false;
  try {
    const tx = await root.child("c/flags/flag/" + k).transaction(cur => {
      if (cur != null && cur !== 0) return;
      return 1;
    });
    claimed = !!(tx && tx.committed);
  } catch (e) {
    await unlock();
    return {ok: 0, why: "err", k};
  }
  if (!claimed) {
    await unlock();
    return {ok: 0, why: "used", k};
  }

  const revertFlag = async () => {
    try { await root.child("c/flags/flag/" + k).set(null); } catch (e) { /* */ }
  };

  const accTs = now;
  const bump = {
    ts: accTs,
    sid: "fac",
    "c/stats/facUses": ServerValue.increment(1),
    "c/fu": null
  };
  if (k === "spring" && dz != null) {
    bump["c/dz"] = dz;
    if (dzBefore > 0 && dz === 0) bump["c/stats/reachedZero"] = true;
  }
  if (k === "forge" && wtmp) {
    bump["c/wtmp"] = wtmp;
  }
  if (k === "drill" && exAfter != null) {
    bump["c/ex"] = exAfter;
    bump["c/lv"] = charLv;
    bump["prog/ex"] = exAfter;
    bump["prog/lv"] = charLv;
    if (!(Number(c.xv) >= 3)) bump["c/xv"] = 3;
  }
  if ((k === "market" || k === "workshop") && itemId) {
    bump["c/inv/" + itemId] = ServerValue.increment(1);
    const dex = c.dex && typeof c.dex === "object" ? c.dex : {};
    const dit = dex.it && typeof dex.it === "object" ? dex.it : {};
    if (!(Number(dit[itemId]) >= 1)) bump["c/dex/it/" + itemId] = 1;
  }
  if (k === "chapel" && setRsb) {
    bump["c/rsb"] = 1;
  }
  if (k === "library" && tcbVal != null) {
    bump["c/tcb"] = tcbVal;
  }
  if (k === "tower" && gdAdd > 0) {
    bump["c/gd"] = ServerValue.increment(gdAdd);
  }

  try {
    await root.update(bump);
  } catch (e) {
    await revertFlag();
    await unlock();
    return {ok: 0, why: "err", k};
  }
  try {
    await db.ref("flagIndex/fu/" + day + "/" + uid + "/" + k).set(1);
  } catch (e) { /* ignore */ }

  await unlock();
  const out = {ok: 1, k, accTs, lv};
  if (payFx) {
    out.serverFx = 1;
    out.day = day;
    if (k === "spring") {
      out.dz = dz;
      out.dzDrop = dzDrop;
    }
    if (k === "forge") {
      out.wtmpAdd = wtmpAdd;
      out.wtmpV = wtmpV;
    }
    if (k === "drill") {
      out.exAdd = exAdd;
      out.ex = exAfter;
      out.charLv = charLv;
    }
    if (k === "market" || k === "workshop") {
      out.itemId = itemId;
      out.itemNm = itemNm;
    }
    if (k === "chapel") {
      out.rsb = 1;
    }
    if (k === "library") {
      out.tcb = tcbVal;
    }
    if (k === "tower") {
      out.gdAdd = gdAdd;
    }
  }
  return out;
}

module.exports = {
  applyFacUse,
  facReqKey,
  facKeyOf,
  FAC_FLAG_KEYS,
  springDzBase,
  forgePwAdd,
  drillExBase,
  marketItemId,
  libraryTcb,
  towerGdAdd
};
