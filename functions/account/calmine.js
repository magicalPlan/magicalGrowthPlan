/* 칼로웰 채굴 아르바이트 · 일일 플래그 증가 + 요새 철광석 지급.
   · 요청: calmine/go/{uid}/{reqId} = { ts }  (미니게임 통과 검증은 이후 추가)
   · 하루 3회(KST): c/cmN · c/cmD. 날짜가 다르면 서버가 0으로 취급.
   · 지급: c/inv/m_ore += 4~6 · c/stats/mats
   · 인덱스: flagIndex/calmine/{day}/{uid}=cmN (자정 리셋용)
   · 자정: rfReset → runCalmineDailyReset
   · 클라 PATCH 로 c/cmN·c/cmD 금지(규칙 + calmineStripPatch)
   · RTDB 규칙: scripts/calmine-rules-fragment.txt */
"use strict";
const {accRef, accFlushPatch, accDeleteKind} = require("./acc-io");

const {ServerValue} = require("firebase-admin/database");
const {accountExists} = require("./write");
const {ymdKst} = require("../dlv-rf");

/* data/act/calmine.js 와 동일. */
const CALOWELL_MINE_DAY_MAX = 3;
const CALOWELL_MINE_ORE_MIN = 4;
const CALOWELL_MINE_ORE_MAX = 6;

function calmineKey(reqId) {
  return String(reqId || "").replace(/[^a-zA-Z0-9_]/g, "").slice(0, 64);
}

function readN(v) {
  return Math.max(0, Math.floor(Number(v) || 0));
}

function rollOre() {
  const a = Math.min(CALOWELL_MINE_ORE_MIN, CALOWELL_MINE_ORE_MAX);
  const b = Math.max(CALOWELL_MINE_ORE_MIN, CALOWELL_MINE_ORE_MAX);
  return a + Math.floor(Math.random() * (b - a + 1));
}

/* 미니게임 본문 검증 자리. 지금은 플래그·지급만 연결한다.
   이후 play 세션·점수 확인을 여기(또는 앞단)에 붙이면 된다. */
function verifyCalminePass(payload) {
  if (!payload || typeof payload !== "object") return {ok: 0, why: "bad"};
  if (typeof payload.ts !== "number" || !(payload.ts > 0)) return {ok: 0, why: "bad"};
  return {ok: 1};
}

async function applyCalminePass(db, uid, reqId, payload) {
  uid = String(uid || "");
  const rk = calmineKey(reqId);
  if (!uid || !rk) return {ok: 0, why: "bad"};
  if (!(await accountExists(db, uid))) return {ok: 0, why: "acc"};

  const gate = verifyCalminePass(payload);
  if (!gate.ok) return {ok: 0, why: gate.why || "bad"};

  const root = accRef(db, "accounts/" + uid);
  const lock = await root.child("calminepay/" + rk).transaction(v => {
    if (v != null && v !== 0) return;
    return 1;
  });
  if (!lock.committed) return {ok: 1, why: "dup"};

  const unlock = async () => {
    try { await root.child("calminepay/" + rk).set(null); } catch (e) { /* */ }
  };

  const now = Date.now();
  const day = ymdKst(now);
  let cmN = 0, cmD = "";
  try {
    const [nSn, dSn] = await Promise.all([
      root.child("c/cmN").get(),
      root.child("c/cmD").get()
    ]);
    cmD = String(dSn.val() || "");
    cmN = cmD === day ? readN(nSn.val()) : 0;
  } catch (e) {
    await unlock();
    return {ok: 0, why: "err"};
  }

  if (cmN >= CALOWELL_MINE_DAY_MAX) {
    await unlock();
    return {ok: 0, why: "cap", cmN, cmD: day, max: CALOWELL_MINE_DAY_MAX};
  }

  const cmNext = cmN + 1;
  const ore = rollOre();
  const accTs = now;
  const bump = {
    ts: accTs,
    sid: "calmine",
    "c/cmN": cmNext,
    "c/cmD": day,
    "c/inv/m_ore": ServerValue.increment(ore),
    "c/stats/mats": ServerValue.increment(ore)
  };

  try {
    await root.update(bump);
  } catch (e) {
    await unlock();
    return {ok: 0, why: "err"};
  }
  try {
    await db.ref("flagIndex/calmine/" + day + "/" + uid).set(cmNext);
  } catch (e) { /* ignore */ }

  await unlock();
  return {
    ok: 1,
    accTs,
    day,
    cmN: cmNext,
    cmD: day,
    ore,
    max: CALOWELL_MINE_DAY_MAX
  };
}

module.exports = {
  applyCalminePass,
  verifyCalminePass,
  calmineKey,
  CALOWELL_MINE_DAY_MAX,
  CALOWELL_MINE_ORE_MIN,
  CALOWELL_MINE_ORE_MAX
};
