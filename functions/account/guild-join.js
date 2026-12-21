/* 협회 가입 — 서버 권위.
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

module.exports = {applyGuildJoin, GUILD_IDS};
