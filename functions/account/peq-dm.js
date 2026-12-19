/* 사역마 장비 분해 — 서버 권위.
   · 요청: peqdm/go/{uid}/{reqId} = { eqId, ts }
   · 잠금 peqdmpay/{reqId} → 장비 삭제·착용 해제·밤하늘천 지급 한 update.
   · 밤하늘천: 60%→4 · 30%→5 · 10%→6 (클라 굴림 금지).
   · done.accTs = 계정 ts. */
"use strict";
const {accRef, accFlushPatch, accDeleteKind} = require("./acc-io");

const {ServerValue} = require("firebase-admin/database");
const {accountExists} = require("./write");

/* [[개수, 확률], …] 합=1. data/pet-eq.js PEQ_DM_NCLOTH 와 동일. */
const PEQ_DM_NCLOTH = [[4, .6], [5, .3], [6, .1]];

function dmKey(reqId) {
  return String(reqId || "").replace(/[^a-zA-Z0-9_]/g, "").slice(0, 64);
}

function rollNcloth(rand) {
  const R = typeof rand === "function" ? rand : Math.random;
  const roll = R();
  let acc = 0;
  for (let i = 0; i < PEQ_DM_NCLOTH.length; i++) {
    acc += PEQ_DM_NCLOTH[i][1];
    if (roll < acc) return PEQ_DM_NCLOTH[i][0];
  }
  return PEQ_DM_NCLOTH[0][0];
}

function petsArr(raw) {
  if (Array.isArray(raw)) return raw;
  if (raw && typeof raw === "object") {
    return Object.keys(raw)
      .sort((a, b) => Number(a) - Number(b) || String(a).localeCompare(String(b)))
      .map(k => raw[k]);
  }
  return [];
}

async function applyPeqDm(db, uid, reqId, body) {
  uid = String(uid || "");
  const gk = dmKey(reqId);
  const eqId = String(body && body.eqId || "").replace(/[\/.#$\[\]]/g, "").slice(0, 40);
  if (!uid || !gk || !eqId) return {ok: 0, why: "bad"};
  if (!(await accountExists(db, uid))) return {ok: 0, why: "acc"};

  const root = accRef(db, "accounts/" + uid);
  const lock = await root.child("peqdmpay/" + gk).transaction(v => {
    if (v != null && v !== 0) return;
    return 1;
  });
  if (!lock.committed) {
    return {ok: 1, why: "dup", eqId, n: 0, out: "ncloth"};
  }

  const unlock = async () => {
    try { await root.child("peqdmpay/" + gk).set(null); } catch (e) { /* ignore */ }
  };

  let inst = null;
  let petsRaw = null;
  try {
    const [eqSn, petsSn] = await Promise.all([
      root.child("c/peq/" + eqId).get(),
      root.child("c/pets").get()
    ]);
    inst = eqSn.exists() ? eqSn.val() : null;
    petsRaw = petsSn.exists() ? petsSn.val() : null;
  } catch (e) {
    await unlock();
    return {ok: 0, why: "err"};
  }

  if (!inst || typeof inst !== "object" || !String(inst.bc || "")) {
    await unlock();
    return {ok: 0, why: "gone"};
  }

  const n = rollNcloth();
  const accTs = Date.now();
  const bump = {
    ["c/peq/" + eqId]: null,
    ["c/inv/ncloth"]: ServerValue.increment(n),
    ["c/stats/peqDm"]: ServerValue.increment(1),
    ts: accTs,
    sid: "peqdm"
  };

  /* 착용 중이면 해당 펫 leaf 만 비운다(배열·객체 모두). */
  const pets = petsArr(petsRaw);
  if (Array.isArray(petsRaw)) {
    pets.forEach((q, i) => {
      if (q && String(q.eq || "") === eqId) bump["c/pets/" + i + "/eq"] = null;
    });
  } else if (petsRaw && typeof petsRaw === "object") {
    Object.keys(petsRaw).forEach(k => {
      const q = petsRaw[k];
      if (q && String(q.eq || "") === eqId) bump["c/pets/" + k + "/eq"] = null;
    });
  }

  try {
    await root.update(bump);
  } catch (e) {
    await unlock();
    return {ok: 0, why: "err"};
  }

  return {
    ok: 1,
    eqId,
    bc: String(inst.bc || ""),
    out: "ncloth",
    n,
    en: Math.max(0, Math.floor(Number(inst.en) || 0)),
    accTs
  };
}

module.exports = {applyPeqDm, rollNcloth, PEQ_DM_NCLOTH, dmKey};
