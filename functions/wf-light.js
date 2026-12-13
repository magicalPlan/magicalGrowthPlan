/* 희망의 등대 · 등대의 빛 RTDB 트리거.
   · wflight/go/{uid}/{reqId} = { ts }
   · 서버: 일일 미수령·단계 확인 → 절망↓·마력석·wfu 지급
   · done.accTs = 계정 ts. 클라는 워터마크 sync.
   · 배포: firebase deploy --only functions:wfLightGo
   · RTDB 규칙: scripts/fu-rules-fragment.txt (wflight/go · c/wfu .write:false) */
"use strict";

const {onValueWritten} = require("firebase-functions/v2/database");
const {applyWfLight} = require("./account/wf-light");

const RTDB = {
  instance: "magical-growth-default-rtdb",
  region: "asia-southeast1",
  timeoutSeconds: 30,
  memory: "256MiB"
};

function createWfLightGo(getDatabase) {
  return onValueWritten({
    ref: "/wflight/go/{uid}/{reqId}",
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
      res = await applyWfLight(db, uid, reqId);
    } catch (e) {
      res = {ok: 0, why: "err"};
    }
    try {
      await db.ref("wflight/go/" + uid + "/" + reqId).set({
        done: 1,
        ok: res.ok ? 1 : 0,
        why: res.why || "",
        day: res.day || "",
        dz: res.dz != null ? res.dz : null,
        dzDrop: res.dzDrop != null ? res.dzDrop : 0,
        mana: res.mana || 0,
        streak: res.streak || 0,
        /* 칭호(wf_light7·14·28)용 최고 연속일. 클라 거울·checkTitles 가 이걸 본다. */
        streakMax: res.streakMax != null ? res.streakMax : (res.streak || 0),
        accTs: Number(res.accTs) || 0,
        ts: Date.now()
      });
    } catch (e2) { /* ignore */ }
  });
}

module.exports = {createWfLightGo};
