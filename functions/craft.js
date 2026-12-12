/* 공방 제작 RTDB 트리거.
   · craft/go/{uid}/{reqId} = { rid, k, ts }
   · 서버: 재고·골드·공방단계·시즌 판단 → 계정 update(ts·sid:"craft") → 이 칸에 done·결과
   · done.accTs = 계정에 쓴 ts. 클라는 이 값 이상이 보일 때까지 기다린 뒤 sync(강제 accSeen=0 상시 금지).
   · 배포: firebase deploy --only functions:craftGo
   · RTDB 규칙: craft/go 는 auth.uid==uid 쓰기 허용(scripts/craft-rules-fragment.txt).
     밤하늘천 카운터 c/ncN·c/ncD 클라 쓰기 금지는 scripts/ncloth-rules-fragment.txt. */
"use strict";

const {onValueWritten} = require("firebase-functions/v2/database");
const {applyCraft} = require("./account/craft");

const RTDB = {
  instance: "magical-growth-default-rtdb",
  region: "asia-southeast1",
  timeoutSeconds: 30,
  memory: "256MiB"
};

function createCraftGo(getDatabase) {
  return onValueWritten({
    ref: "/craft/go/{uid}/{reqId}",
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
      res = await applyCraft(db, uid, reqId, after);
    } catch (e) {
      res = {ok: 0, why: "err"};
    }
    try {
      await db.ref("craft/go/" + uid + "/" + reqId).set({
        done: 1,
        ok: res.ok ? 1 : 0,
        why: res.why || "",
        rid: res.rid || String(after.rid || ""),
        out: res.out || "",
        n: res.n || 0,
        k: res.k || 0,
        gold: res.gold || 0,
        extra: res.extra || 0,
        doje: res.doje || 0,
        season: res.season || 0,
        needWs: res.needWs || 0,
        ws: res.ws || 0,
        /* 계정 bump.ts. 없거나 0 이면 클라가 강제 sync 안전망. */
        accTs: Number(res.accTs) || 0,
        ts: Date.now()
      });
    } catch (e2) { /* ignore */ }
  });
}

module.exports = {createCraftGo};
