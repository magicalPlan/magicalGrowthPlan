/* 마을 시설 이용 플래그 RTDB 트리거.
   · fac/go/{uid}/{reqId} = { k, ts }
   · 서버: 일일 flag 미사용 확인 → flags/flag/{k}=1 · facUses · fudaily
   · done.accTs = 계정 ts. 클라는 워터마크 sync.
   · 배포: firebase deploy --only functions:facGo,functions:rfReset
   · RTDB 규칙: scripts/fu-rules-fragment.txt (fac/go 쓰기 + flag 클라 금지) */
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
      await db.ref("fac/go/" + uid + "/" + reqId).set({
        done: 1,
        ok: res.ok ? 1 : 0,
        why: res.why || "",
        k: res.k || "",
        accTs: Number(res.accTs) || 0,
        ts: Date.now()
      });
    } catch (e2) { /* ignore */ }
  });
}

module.exports = {createFacGo};
