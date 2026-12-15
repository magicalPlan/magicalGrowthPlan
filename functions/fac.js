/* 마을 시설 이용 RTDB 트리거.
   · fac/go/{uid}/{reqId} = { k, ts }
   · 서버: flag/{k} 선점 · facUses · flagIndex/fu
   · 전 시설 효과 서버 지급(done.serverFx)
   · done.accTs = 계정 ts. 클라는 워터마크 sync.
   · 배포: firebase deploy --only functions:facGo,functions:rfReset
   · RTDB 규칙: scripts/fu-rules-fragment.txt */
"use strict";

const {onValueWritten} = require("firebase-functions/v2/database");
const {applyFacUse} = require("./account/fac-use");

const RTDB = {
  instance: "magical-growth-default-rtdb",
  region: "asia-southeast1",
  timeoutSeconds: 30,
  memory: "256MiB"
};

function createFacGo(getDatabase) {
  return onValueWritten({
    ref: "/fac/go/{uid}/{reqId}",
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
      res = await applyFacUse(db, uid, reqId, after);
    } catch (e) {
      res = {ok: 0, why: "err"};
    }
    try {
      const done = {
        done: 1,
        ok: res.ok ? 1 : 0,
        why: res.why || "",
        k: res.k || "",
        accTs: Number(res.accTs) || 0,
        ts: Date.now()
      };
      if (res.lv != null) done.lv = Math.max(0, Math.floor(Number(res.lv) || 0));
      if (res.serverFx) {
        done.serverFx = 1;
        if (res.day) done.day = String(res.day);
        if (res.dz != null) done.dz = Math.max(0, Math.min(100, Number(res.dz) || 0));
        if (res.dzDrop != null) done.dzDrop = Math.max(0, Math.floor(Number(res.dzDrop) || 0));
        if (res.wtmpAdd != null) done.wtmpAdd = Math.max(0, Math.floor(Number(res.wtmpAdd) || 0));
        if (res.wtmpV != null) done.wtmpV = Math.max(0, Math.floor(Number(res.wtmpV) || 0));
        if (res.exAdd != null) done.exAdd = Math.max(0, Math.floor(Number(res.exAdd) || 0));
        if (res.ex != null) done.ex = Math.max(0, Math.floor(Number(res.ex) || 0));
        if (res.charLv != null) done.charLv = Math.max(1, Math.floor(Number(res.charLv) || 1));
        if (res.itemId) done.itemId = String(res.itemId).slice(0, 16);
        if (res.itemNm) done.itemNm = String(res.itemNm).slice(0, 40);
        if (res.rsb) done.rsb = 1;
        if (res.tcb != null) done.tcb = Math.max(0, Math.floor(Number(res.tcb) || 0));
        if (res.gdAdd != null) done.gdAdd = Math.max(0, Math.floor(Number(res.gdAdd) || 0));
      }
      await db.ref("fac/go/" + uid + "/" + reqId).set(done);
    } catch (e2) { /* ignore */ }
  });
}

module.exports = {createFacGo};
