/* 협회 가입 RTDB 트리거.
   · guild/go/{uid}/{reqId} = { g, ts }
   · 서버: account/guild-join.js applyGuildJoin (계정 c.guild · 인원 수 · 회원 명부)
   · 가장 적은 협회보다 10명 이상 많은 협회는 why=gap 으로 가입을 막는다.
   · 이어서 RTDB gmem/{협회}/{uid}=1 (협회 채팅 gchat/{협회} 읽기·쓰기 권한)
   · done.accTs = 계정 ts. 클라는 워터마크 sync.
   · 배포: firebase deploy --only functions:guildGo
   · 규칙: scripts/guild-rules-fragment.txt */
"use strict";

const {onValueWritten} = require("firebase-functions/v2/database");
const {applyGuildJoin} = require("./account/guild-join");

const RTDB = {
  instance: "magical-growth-default-rtdb",
  region: "asia-southeast1",
  timeoutSeconds: 30,
  memory: "256MiB"
};

function createGuildGo(getDatabase) {
  return onValueWritten({
    ref: "/guild/go/{uid}/{reqId}",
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
      res = await applyGuildJoin(uid, after.g);
    } catch (e) {
      res = {ok: 0, why: "err"};
    }
    /* 협회 채팅 권한. RTDB 규칙은 Firestore 를 못 읽으므로 여기 표시를 둔다.
       have 에서도 다시 쓰므로, 지난번 쓰기가 실패했어도 클라가 같은 요청을 다시 보내면 맞춰진다. */
    if (res.g && (res.ok || res.why === "have")) {
      try { await db.ref("gmem/" + res.g + "/" + uid).set(1); } catch (e) { /* */ }
    }
    try {
      await db.ref("guild/go/" + uid + "/" + reqId).set({
        done: 1,
        ok: res.ok ? 1 : 0,
        why: res.why || "",
        g: res.g || "",
        accTs: Number(res.accTs) || 0,
        ts: Date.now()
      });
    } catch (e2) { /* ignore */ }
  });
}

module.exports = {createGuildGo};
