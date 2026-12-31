/* 협회 가입·탈퇴 RTDB 트리거.
   · guild/go/{uid}/{reqId} = { g, ts }
   · guild/out/{uid}/{reqId} = { ts }
   · 서버: account/guild-join.js applyGuildJoin · applyGuildQuit
     (계정 c.guild · 인원 수 · 회원 명부)
   · 가장 적은 협회보다 10명 이상 많은 협회는 why=gap 으로 가입을 막는다.
   · 직접 탈퇴는 시즌 회귀 번호(meta/rst.id)마다 한 번. 이미 나갔으면 why=used, 소속·채팅 권한은 그대로.
   · 가입 뒤 RTDB gmem/{협회}/{uid}=1, 탈퇴 뒤 gmem 삭제와 공개 카드 gu 비우기.
   · done.accTs = 계정 ts. 클라는 워터마크 sync.
   · 배포: firebase deploy --only functions:guildGo,functions:guildOut
   · 규칙: scripts/guild-rules-fragment.txt */
"use strict";

const {onValueWritten} = require("firebase-functions/v2/database");
const {applyGuildJoin, applyGuildQuit, GUILD_IDS} = require("./account/guild-join");

const RTDB = {
  instance: "magical-growth-default-rtdb",
  region: "asia-southeast1",
  timeoutSeconds: 30,
  memory: "256MiB"
};

async function clearGuildCard(uid) {
  try {
    const {playersFsMerge} = require("./fs-meta");
    await playersFsMerge(uid, {gu: null});
  } catch (e) { /* */ }
}

/* 채팅 권한은 gmem/{협회}/{uid} 한 칸만 지운다. gmem 전체나 협회 칸을 통째로 지우지 않는다. */
async function dropGmem(db, uid, g) {
  const ids = g && GUILD_IDS.indexOf(g) >= 0 ? [g] : GUILD_IDS;
  let last = null;
  for (let n = 0; n < 3; n++) {
    try {
      for (let i = 0; i < ids.length; i++) await db.ref("gmem/" + ids[i] + "/" + uid).remove();
      return;
    } catch (e) { last = e; }
  }
  throw last || new Error("gmem");
}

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

function createGuildOut(getDatabase) {
  return onValueWritten({
    ref: "/guild/out/{uid}/{reqId}",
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
      res = await applyGuildQuit(uid);
    } catch (e) {
      res = {ok: 0, why: "err"};
    }
    let gmemOk = true;
    if (res.ok || res.why === "none") {
      try { await dropGmem(db, uid, res.ok ? res.g : ""); }
      catch (e) { gmemOk = false; }
    }
    if (gmemOk && (res.ok || res.why === "none")) await clearGuildCard(uid);
    try {
      await db.ref("guild/out/" + uid + "/" + reqId).set({
        done: 1,
        ok: gmemOk && (res.ok || res.why === "none") ? 1 : 0,
        why: gmemOk ? (res.why || "") : "err",
        g: res.g || "",
        accTs: Number(res.accTs) || 0,
        ts: Date.now()
      });
    } catch (e2) { /* ignore */ }
  });
}

module.exports = {createGuildGo, createGuildOut};
