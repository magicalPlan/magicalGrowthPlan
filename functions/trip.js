/* 장기 토벌·단서 탐색 정산 RTDB 트리거.
   · lh/take/{uid}/{reqId} = { early?, ts } → applyLhClaim
   · clue/take/{uid}/{reqId} = { early?, ts } → applyClueClaim
   · done.accTs = 계정 ts. 클라는 워터마크 sync.
   배포: firebase deploy --only functions:lhClaim,functions:clueClaim
   RTDB 규칙: lh/take·clue/take 는 auth.uid==uid 쓰기. */
"use strict";

const {onValueWritten} = require("firebase-functions/v2/database");
const {applyLhClaim, applyClueClaim} = require("./account/trip");

const RTDB = {
  instance: "magical-growth-default-rtdb",
  region: "asia-southeast1",
  timeoutSeconds: 60,
  memory: "256MiB"
};

function writeDone(db, path, res, after) {
  const body = {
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
  };
  return db.ref(path).set(body);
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
      await writeDone(db, "lh/take/" + uid + "/" + reqId, res, after);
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
      await writeDone(db, "clue/take/" + uid + "/" + reqId, res, after);
    } catch (e2) { /* ignore */ }
  });
}

module.exports = {createLhClaim, createClueClaim};
