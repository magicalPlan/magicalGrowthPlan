/* 마을 시설 일일 이용 플래그 — 서버 권위.
   · 요청: fac/go/{uid}/{reqId} = { k, ts }
   · 성공: c/flags/flag/{k}=1 · stats/facUses++ · fudaily/{day}/{uid}/{k}=1
   · 효과(절망·골드·가방 등)는 클라 FAC_USE 가 이어서 반영(플래그만 서버).
   · 클라 PATCH 로 flag/{k}·c/fu 를 쓰지 않는다(strip + 규칙). */
"use strict";

const {ServerValue} = require("firebase-admin/database");
const {accountExists} = require("./write");
const {ymdKst} = require("../dlv-rf");
const {FAC_FLAG_KEYS} = require("../fu-daily");

function facReqKey(reqId) {
  return String(reqId || "").replace(/[^a-zA-Z0-9_]/g, "").slice(0, 64);
}

function facKeyOf(k) {
  k = String(k || "").trim();
  return FAC_FLAG_KEYS[k] ? k : "";
}

async function applyFacUse(db, uid, reqId, body) {
  uid = String(uid || "");
  const rk = facReqKey(reqId);
  const k = facKeyOf(body && body.k);
  if (!uid || !rk || !k) return {ok: 0, why: "bad"};
  if (!(await accountExists(db, uid))) return {ok: 0, why: "acc"};

  const root = db.ref("accounts/" + uid);
  const lock = await root.child("facpay/" + rk).transaction(v => {
    if (v != null && v !== 0) return;
    return 1;
  });
  if (!lock.committed) return {ok: 1, why: "dup", k};

  const unlock = async () => {
    try { await root.child("facpay/" + rk).set(null); } catch (e) { /* */ }
  };

  const day = ymdKst(Date.now());
  let on = 0;
  try {
    const sn = await root.child("c/flags/flag/" + k).get();
    on = sn.exists() && sn.val() != null ? 1 : 0;
  } catch (e) {
    await unlock();
    return {ok: 0, why: "err", k};
  }
  if (on) {
    await unlock();
    return {ok: 0, why: "used", k};
  }

  const accTs = Date.now();
  const bump = {
    ts: accTs,
    sid: "fac",
    ["c/flags/flag/" + k]: 1,
    "c/stats/facUses": ServerValue.increment(1),
    /* 옛 {d,u} 구조 제거(부분 키만 쓰는 플래그로 이전). */
    "c/fu": null
  };

  try {
    await root.update(bump);
  } catch (e) {
    await unlock();
    return {ok: 0, why: "err", k};
  }
  try {
    await db.ref("fudaily/" + day + "/" + uid + "/" + k).set(1);
  } catch (e) { /* ignore */ }

  return {ok: 1, k, accTs};
}

module.exports = {applyFacUse, facReqKey, facKeyOf, FAC_FLAG_KEYS};
