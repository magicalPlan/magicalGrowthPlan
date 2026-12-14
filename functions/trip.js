/* 장기 토벌·단서 탐색 RTDB 트리거.
   · lh/go|{clue}/go/{uid}/{reqId} = { k, ts } → 출발 스탬프(c/lh|c/clue)
   · lh/take|clue/take/{uid}/{reqId} = { early?, ts } → 정산·지급
   · 출발·정산 원자성·멱등은 account/trip.js (칸 transaction · *pay/{sd}).
   · done.accTs = 계정 ts. 클라는 워터마크 sync.
   배포: firebase deploy --only functions:lhStart,functions:lhClaim,functions:clueStart,functions:clueClaim
   RTDB 규칙: lh/go·lh/take·clue/go·clue/take 는 auth.uid==uid 쓰기. */
"use strict";

const {onValueWritten} = require("firebase-functions/v2/database");
const {
  applyLhStart, applyClueStart,
  applyLhClaim, applyClueClaim
} = require("./account/trip");

const RTDB = {
  instance: "magical-growth-default-rtdb",
  region: "asia-southeast1",
  timeoutSeconds: 60,
  memory: "256MiB"
};

function writeStartDone(db, path, res) {
  return db.ref(path).set({
    done: 1,
    ok: res.ok ? 1 : 0,
    why: res.why || "",
    run: res.run || null,
    nm: res.nm || "",
    hr: res.hr || 0,
    waitMs: res.waitMs || 0,
    accTs: Number(res.accTs) || 0,
    ts: Date.now()
  });
}

function writeClaimDone(db, path, res) {
  return db.ref(path).set({
    done: 1,
    ok: res.ok ? 1 : 0,
    why: res.why || "",
    early: res.early ? 1 : 0,
    doneTrip: res.done ? 1 : 0,
    success: res.success ? 1 : 0,
    k: res.k || "",
    nm: res.nm || "",
    sd: res.sd || "",
    g: res.g || 0,
    ex: res.ex || 0,
    dz: res.dz || 0,
    mm: res.mm || 0,
    clp: res.clp || 0,
    inv: res.inv || null,
    found: res.found || null,
    head: res.head || "",
    rw: res.rw || "",
    lines: res.lines || null,
    guard: res.guard || 0,
    accTs: Number(res.accTs) || 0,
    ts: Date.now()
  });
}

function createLhStart(getDatabase) {
  return onValueWritten({
    ref: "/lh/go/{uid}/{reqId}",
    ...RTDB
  }, async event => {
    if (!event.data.after.exists()) return;
    const after = event.data.after.val() || {};
    if (after.done) return;
    const uid = String(event.params.uid || "");
    const reqId = String(event.params.reqId || "");
    if (!uid || !reqId) return;
    const db = getDatabase();
    let res = {ok: 0, why: "err"};
    try {
      res = await applyLhStart(db, uid, after);
    } catch (e) {
      res = {ok: 0, why: "err"};
    }
    try {
      await writeStartDone(db, "lh/go/" + uid + "/" + reqId, res);
    } catch (e2) { /* ignore */ }
  });
}

function createClueStart(getDatabase) {
  return onValueWritten({
    ref: "/clue/go/{uid}/{reqId}",
    ...RTDB
  }, async event => {
    if (!event.data.after.exists()) return;
    const after = event.data.after.val() || {};
    if (after.done) return;
    const uid = String(event.params.uid || "");
    const reqId = String(event.params.reqId || "");
    if (!uid || !reqId) return;
    const db = getDatabase();
    let res = {ok: 0, why: "err"};
    try {
      res = await applyClueStart(db, uid, after);
    } catch (e) {
      res = {ok: 0, why: "err"};
    }
    try {
      await writeStartDone(db, "clue/go/" + uid + "/" + reqId, res);
    } catch (e2) { /* ignore */ }
  });
}

function createLhClaim(getDatabase) {
  return onValueWritten({
    ref: "/lh/take/{uid}/{reqId}",
    ...RTDB
  }, async event => {
    if (!event.data.after.exists()) return;
    const after = event.data.after.val() || {};
    if (after.done) return;
    const uid = String(event.params.uid || "");
    const reqId = String(event.params.reqId || "");
    if (!uid || !reqId) return;
    const db = getDatabase();
    let res = {ok: 0, why: "err"};
    try {
      res = await applyLhClaim(db, uid, after);
    } catch (e) {
      res = {ok: 0, why: "err"};
    }
    try {
      await writeClaimDone(db, "lh/take/" + uid + "/" + reqId, res);
    } catch (e2) { /* ignore */ }
  });
}

function createClueClaim(getDatabase) {
  return onValueWritten({
    ref: "/clue/take/{uid}/{reqId}",
    ...RTDB
  }, async event => {
    if (!event.data.after.exists()) return;
    const after = event.data.after.val() || {};
    if (after.done) return;
    const uid = String(event.params.uid || "");
    const reqId = String(event.params.reqId || "");
    if (!uid || !reqId) return;
    const db = getDatabase();
    let res = {ok: 0, why: "err"};
    try {
      res = await applyClueClaim(db, uid, after);
    } catch (e) {
      res = {ok: 0, why: "err"};
    }
    try {
      await writeClaimDone(db, "clue/take/" + uid + "/" + reqId, res);
    } catch (e2) { /* ignore */ }
  });
}

module.exports = {createLhStart, createClueStart, createLhClaim, createClueClaim};
