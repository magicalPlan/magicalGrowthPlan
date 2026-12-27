/* 협회 가입 · 휴면 탈퇴(맨 아래 applyGuildLeave) — 서버 권위.
   · 요청: guild/go/{uid}/{reqId} = { g, ts }
   · Firestore 트랜잭션 하나로 같이 쓴다.
       accounts/{uid}.c.guild = 협회 id (비어 있을 때만)
       meta/guilds.{협회 id} += 1   (협회별 인원 수, 클라는 이 문서 하나만 읽는다)
       guildm/{협회 id}/u/{uid} = { n, at }   (회원 명부)
   · 이미 소속: why=have, g=소속 협회. 그 협회 명부가 비어 있으면(옛 클라 기록) 명부·인원 수를 이때 채운다.
   · 모르는 협회: why=bad
   · 협회 채팅 권한 RTDB gmem/{g}/{uid} 는 트리거(functions/guild.js)가 ok·have 모두에서 다시 쓴다.
   · 클라 PATCH 로 c/guild 금지: Firestore accountServerKeys · js/guild/guild.js guildStripPatch */
"use strict";

const {FieldValue} = require("firebase-admin/firestore");
const {fs} = require("../fs-meta");

/* data/guild/list.js GUILDS 의 id 와 같게 둔다. */
const GUILD_IDS = ["magical", "boqian", "suwol", "teradrop", "obscuritas"];

async function applyGuildJoin(uid, gid) {
  uid = String(uid || "");
  gid = String(gid || "");
  if (!uid || GUILD_IDS.indexOf(gid) < 0) return {ok: 0, why: "bad"};

  const db = fs();
  const accRef = db.doc("accounts/" + uid);
  const cntRef = db.doc("meta/guilds");
  const memOf = g => db.doc("guildm/" + g + "/u/" + uid);
  const now = Date.now();

  return db.runTransaction(async tx => {
    const sn = await tx.get(accRef);
    const doc = sn.exists ? (sn.data() || {}) : null;
    const c = doc && doc.c && typeof doc.c === "object" ? doc.c : null;
    if (!c) return {ok: 0, why: "acc"};
    const n = String(c.n || "").replace(/👑/g, "").slice(0, 20);

    if (c.guild) {
      const have = String(c.guild);
      if (GUILD_IDS.indexOf(have) < 0) return {ok: 0, why: "have", g: ""};
      const m = await tx.get(memOf(have));
      if (!m.exists) {
        tx.set(cntRef, {[have]: FieldValue.increment(1)}, {merge: true});
        tx.set(memOf(have), {n, at: now});
      }
      return {ok: 0, why: "have", g: have};
    }

    tx.update(accRef, {"c.guild": gid, ts: now, sid: "guild"});
    tx.set(cntRef, {[gid]: FieldValue.increment(1)}, {merge: true});
    tx.set(memOf(gid), {n, at: now});
    return {ok: 1, g: gid, accTs: now};
  });
}

/* 휴면 탈퇴. functions/dormant.js 가 c.dm=1 을 쓴 뒤에 부른다.
   · 트랜잭션 하나로 c.guild 를 지우고, 명부에 있던 사람이면 명부를 지우면서 인원 수를 1 내린다.
   · 같은 트랜잭션에서 activity.la(서버 시각)를 다시 읽는다. cutoff 뒤에 접속했거나(back) 휴면이 풀렸으면(awake)
     아무것도 하지 않는다.
   · 두 번 불러도 인원 수는 한 번만 준다. 채팅 권한 RTDB gmem 은 부른 쪽이 g 를 받아 지운다. */
async function applyGuildLeave(uid, cutoff) {
  uid = String(uid || "");
  if (!uid) return {ok: 0, why: "bad"};
  const db = fs();
  const accRef = db.doc("accounts/" + uid);
  const now = Date.now();
  return db.runTransaction(async tx => {
    const act = await tx.get(db.doc("activity/" + uid));
    const la = act.exists ? (act.data() || {}).la : null;
    if (la != null && !(typeof la.toMillis === "function" && la.toMillis() <= cutoff)) return {ok: 0, why: "back"};
    const sn = await tx.get(accRef);
    const doc = sn.exists ? (sn.data() || {}) : null;
    const c = doc && doc.c && typeof doc.c === "object" ? doc.c : null;
    if (!c) return {ok: 0, why: "acc"};
    if (Number(c.dm) !== 1) return {ok: 0, why: "awake"};
    if (!c.guild) return {ok: 0, why: "none"};
    const g = String(c.guild);
    const known = GUILD_IDS.indexOf(g) >= 0;
    const memRef = known ? db.doc("guildm/" + g + "/u/" + uid) : null;
    const m = memRef ? await tx.get(memRef) : null;
    tx.update(accRef, {"c.guild": FieldValue.delete(), ts: now, sid: "guild"});
    if (m && m.exists) {
      tx.delete(memRef);
      tx.set(db.doc("meta/guilds"), {[g]: FieldValue.increment(-1)}, {merge: true});
    }
    return {ok: 1, g: known ? g : ""};
  });
}

module.exports = {applyGuildJoin, applyGuildLeave, GUILD_IDS};
