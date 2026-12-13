/* 칼로웰 채굴 아르바이트 RTDB 트리거.
   · calmine/go/{uid}/{reqId} = { ts }
   · 서버: 일일 횟수(cmN)<3 확인 → cmN++ · 요새 철광석 4~6개
   · done.accTs = 계정 ts. 클라는 워터마크 sync.
   · 배포: firebase deploy --only functions:calmineGo,functions:rfReset
   · RTDB 규칙: scripts/calmine-rules-fragment.txt */
"use strict";

const {onValueWritten} = require("firebase-functions/v2/database");
const {applyCalminePass} = require("./account/calmine");

const RTDB = {
  instance: "magical-growth-default-rtdb",
  region: "asia-southeast1",
  timeoutSeconds: 30,
  memory: "256MiB"
};

function createCalmineGo(getDatabase) {
  return onValueWritten({
    ref: "/calmine/go/{uid}/{reqId}",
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
      res = await applyCalminePass(db, uid, reqId, after);
    } catch (e) {
      res = {ok: 0, why: "err"};
    }
    try {
      await db.ref("calmine/go/" + uid + "/" + reqId).set({
        done: 1,
        ok: res.ok ? 1 : 0,
        why: res.why || "",
        day: res.day || "",
        cmN: res.cmN != null ? res.cmN : null,
        cmD: res.cmD || "",
        ore: res.ore || 0,
        max: res.max || 0,
        accTs: Number(res.accTs) || 0,
        ts: Date.now()
      });
    } catch (e2) { /* ignore */ }
  });
}

module.exports = {createCalmineGo};
