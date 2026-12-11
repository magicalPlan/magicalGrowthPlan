/* 사역마 장비 분해 RTDB 트리거.
   · peqdm/go/{uid}/{reqId} = { eqId, ts }
   · 서버: 장비 삭제·착용 해제·밤하늘천 굴림·지급 → 이 칸에 done
   · 배포: firebase deploy --only functions:peqDm
   · RTDB 규칙: peqdm/go 는 auth.uid==uid 쓰기 허용(scripts/peqdm-rules-fragment.txt). */
"use strict";

const {onValueWritten} = require("firebase-functions/v2/database");
const {applyPeqDm} = require("./account/peq-dm");

const RTDB = {
  instance: "magical-growth-default-rtdb",
  region: "asia-southeast1",
  timeoutSeconds: 30,
  memory: "256MiB"
};

function createPeqDm(getDatabase) {
  return onValueWritten({
    ref: "/peqdm/go/{uid}/{reqId}",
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
      res = await applyPeqDm(db, uid, reqId, after);
    } catch (e) {
      res = {ok: 0, why: "err"};
    }
    try {
      await db.ref("peqdm/go/" + uid + "/" + reqId).set({
        done: 1,
        ok: res.ok ? 1 : 0,
        why: res.why || "",
        eqId: res.eqId || String(after.eqId || ""),
        bc: res.bc || "",
        out: res.out || "ncloth",
        n: res.n || 0,
        en: res.en || 0,
        accTs: Number(res.accTs) || 0,
        ts: Date.now()
      });
    } catch (e2) { /* ignore */ }
  });
}

module.exports = {createPeqDm};
