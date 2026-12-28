/* 희망의 등대 · 등대의 빛 — 서버 권위 지급.
   · 요청: wflight/go/{uid}/{reqId} = { ts }
   · 하루 1회(KST): c/wfu 트랜잭션으로 오늘 날짜를 먼저 확보(동시 요청 레이스 차단)
   · 조건: wfl>=4 · 비타락 · wfu≠오늘
   · 지급: 절망↓ · 마력석 · 연속일 통계 · flagIndex/wflight/{day}/{uid}
   · 자정: rfReset → runWfLightDailyReset. 오늘 이미 받은 c/wfu 는 그대로 둔다
   · 클라 PATCH 로 c/wfu 금지(규칙 + facStripPatch) */
"use strict";
const {accRef, accFlushPatch, accDeleteKind} = require("./acc-io");

const {ServerValue} = require("firebase-admin/database");
const {accountExists} = require("./write");
const {ymdKst} = require("../dlv-rf");
const {gainDzMod, dzFloorOf} = require("./boost");

/* data/game.js WF_LIGHT 와 동일. */
const WF_LIGHT = {dz: 15, m: 1};
const WF_NEED_LV = 4;

function lightKey(reqId) {
  return String(reqId || "").replace(/[^a-zA-Z0-9_]/g, "").slice(0, 64);
}

function yestKst(now) {
  return ymdKst(Number(now) - 86400000);
}

async function applyWfLight(db, uid, reqId) {
  uid = String(uid || "");
  const rk = lightKey(reqId);
  if (!uid || !rk) return {ok: 0, why: "bad"};
  if (!(await accountExists(db, uid))) return {ok: 0, why: "acc"};

  const root = accRef(db, "accounts/" + uid);
  /* 같은 reqId 재진입만 막음. 하루 1회는 아래 c/wfu 트랜잭션. */
  const lock = await root.child("wflightpay/" + rk).transaction(v => {
    if (v != null && v !== 0) return;
    return 1;
  });
  if (!lock.committed) return {ok: 1, why: "dup"};

  const unlock = async () => {
    try { await root.child("wflightpay/" + rk).set(null); } catch (e) { /* */ }
  };

  const now = Date.now();
  const day = ymdKst(now);
  let c = null;
  try {
    const sn = await root.child("c").get();
    c = sn.exists() ? sn.val() : null;
  } catch (e) {
    await unlock();
    return {ok: 0, why: "err"};
  }
  if (!c || typeof c !== "object") {
    await unlock();
    return {ok: 0, why: "acc"};
  }
  if (c.fall) {
    await unlock();
    return {ok: 0, why: "fall"};
  }
  const wfl = Math.max(0, Math.floor(Number(c.wfl) || 0));
  if (wfl < WF_NEED_LV) {
    await unlock();
    return {ok: 0, why: "lv", wfl};
  }
  if (String(c.wfu || "") === day) {
    await unlock();
    return {ok: 0, why: "used"};
  }

  /* KST 하루 잠금: 오늘 날짜를 원자적으로 찍는다. 동시 go 는 하나만 committed. */
  const prevWfu = c.wfu == null ? null : String(c.wfu);
  let claimed = false;
  try {
    const tx = await root.child("c/wfu").transaction(cur => {
      if (String(cur || "") === day) return;
      return day;
    });
    claimed = !!(tx && tx.committed);
  } catch (e) {
    await unlock();
    return {ok: 0, why: "err"};
  }
  if (!claimed) {
    await unlock();
    return {ok: 0, why: "used"};
  }

  const revertWfu = async () => {
    try { await root.child("c/wfu").set(prevWfu); } catch (e) { /* */ }
  };

  const floor = dzFloorOf(c, now);
  let dz = Math.max(floor, Math.min(100, Number(c.dz) || 0));
  const dDz = gainDzMod(-WF_LIGHT.dz, null, c, {wfl});
  const dzBefore = dz;
  dz = Math.max(floor, Math.min(100, dz + dDz));
  const dzDrop = Math.max(0, dzBefore - dz);

  const stats = c.stats && typeof c.stats === "object" ? c.stats : {};
  const prev = String(stats.wfLightDay || "");
  const yest = yestKst(now);
  const streak = (prev === yest ? Math.max(0, Math.floor(Number(stats.wfLightStreak) || 0)) : 0) + 1;
  const streakMax = Math.max(Math.max(0, Math.floor(Number(stats.wfLightMax) || 0)), streak);

  const accTs = now;
  const bump = {
    ts: accTs,
    sid: "wflight",
    "c/dz": dz,
    "c/inv/mana": ServerValue.increment(WF_LIGHT.m),
    "c/stats/wfLightDay": day,
    "c/stats/wfLightStreak": streak,
    "c/stats/wfLightMax": streakMax
  };
  if (dzBefore > 0 && dz === 0) bump["c/stats/reachedZero"] = true;

  try {
    await root.update(bump);
  } catch (e) {
    await revertWfu();
    await unlock();
    return {ok: 0, why: "err"};
  }
  try {
    await db.ref("flagIndex/wflight/" + day + "/" + uid).set(1);
  } catch (e) { /* ignore */ }

  await unlock();
  return {
    ok: 1,
    accTs,
    day,
    dz,
    dzDrop,
    mana: WF_LIGHT.m,
    streak,
    streakMax
  };
}

module.exports = {applyWfLight, WF_LIGHT, WF_NEED_LV, lightKey};
