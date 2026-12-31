/* 협회 가입 · 탈퇴 — 서버 권위.
   · 가입 요청: guild/go/{uid}/{reqId} = { g, ts }
   · 탈퇴 요청: guild/out/{uid}/{reqId} = { ts }
   · Firestore 트랜잭션 하나로 같이 쓴다.
       accounts/{uid}.c.guild = 협회 id (비어 있을 때만 가입, 탈퇴 때 삭제)
       accounts/{uid}.c.gq = 직접 탈퇴한 시즌의 회귀 번호(meta/rst.id, 선포 전이면 0)
       meta/guilds.{협회 id} += 1 / -= 1   (협회별 인원 수, 클라는 이 문서 하나만 읽는다)
       guildm/{협회 id}/u/{uid} = { n, at }   (회원 명부)
   · 이미 소속: why=have, g=소속 협회. 그 협회 명부가 비어 있으면(옛 클라 기록) 명부·인원 수를 이때 채운다.
   · 모르는 협회: why=bad
   · 인원 균형: 가입 직전 meta/guilds 를 읽는다. 가장 적은 협회보다 GUILD_GAP(10)명 이상 많은 협회는 why=gap.
     그런 협회가 둘 이상이면 해당하는 협회를 모두 막는다. 판정은 이 트랜잭션 안에서만 한다.
   · 직접 탈퇴는 시즌(meta/rst.id)마다 한 번. c.gq 가 있고 지금 번호와 같으면 why=used. 칸이 없는 것과 0 은 다르다.
     비교는 c.rsv 가 아니라 meta/rst.id. 휴면·회원 탈퇴는 c.gq 를 쓰지 않는다.
   · 협회 채팅 권한 RTDB gmem/{g}/{uid} 는 트리거(functions/guild.js)가 가입 ok·have 에서 쓰고, 탈퇴에서 지운다.
   · 클라 PATCH 로 c/guild · c/gq 금지: Firestore accountServerKeys · js/guild/guild.js guildStripPatch
   · 휴면 탈퇴 applyGuildLeave · 직접 탈퇴 applyGuildQuit · 회원 탈퇴 applyGuildWipe 는 명부가 있을 때만 인원 수를 내린다.
   · c.gq 는 회귀해도 남긴다(RST_KEEP). 규칙·함수 guildOut 을 사이트보다 먼저 배포한다. */
"use strict";

const {FieldValue} = require("firebase-admin/firestore");
const {fs} = require("../fs-meta");

/* data/guild/list.js GUILDS 의 id 와 같게 둔다. */
const GUILD_IDS = ["magical", "boqian", "suwol", "teradrop", "obscuritas"];
/* 가장 적은 협회보다 이만큼 이상 많으면 그 협회 가입을 막는다. */
const GUILD_GAP = 10;

function guildCountOf(cnt, id) {
  return Math.max(0, Math.floor(Number(cnt && cnt[id]) || 0));
}

/* 신청한 협회가 최소 인원보다 GUILD_GAP 이상 많으면 true. */
function guildJoinBlocked(cnt, gid) {
  let min = guildCountOf(cnt, GUILD_IDS[0]);
  for (let i = 1; i < GUILD_IDS.length; i++) {
    min = Math.min(min, guildCountOf(cnt, GUILD_IDS[i]));
  }
  return guildCountOf(cnt, gid) - min >= GUILD_GAP;
}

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
    const cntSn = await tx.get(cntRef);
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

    const cnt = cntSn.exists ? (cntSn.data() || {}) : {};
    if (guildJoinBlocked(cnt, gid)) return {ok: 0, why: "gap"};

    tx.update(accRef, {"c.guild": gid, ts: now, sid: "guild"});
    tx.set(cntRef, {[gid]: FieldValue.increment(1)}, {merge: true});
    tx.set(memOf(gid), {n, at: now});
    return {ok: 1, g: gid, accTs: now};
  });
}

/* 시즌 회귀 번호. 선포(meta/rst)가 없으면 0. 캐릭터 c.rsv 는 시즌 번호와 따로 오를 수 있어 쓰지 않는다. */
function guildRstId(sn) {
  if (!sn || !sn.exists) return 0;
  const id = Math.floor(Number((sn.data() || {}).id) || 0);
  return id > 0 ? id : 0;
}

/* c.gq 가 있으면(0 포함) 그 시즌에 이미 직접 탈퇴했다. 칸이 없으면 아직이다. */
function guildQuitUsed(c, seasonId) {
  if (!c || !Object.prototype.hasOwnProperty.call(c, "gq")) return false;
  return Math.floor(Number(c.gq) || 0) === seasonId;
}

/* 소속·명부·인원 수. 호출 전에 계정 문서를 읽은 뒤, 명부 읽기는 쓰기보다 먼저 한다.
   명부에 있던 사람만 명부를 지우고 인원 수를 1 내린다. 두 번 불러도 인원 수는 한 번만 준다.
   extra 는 직접 탈퇴의 c.gq 처럼, 같은 계정 쓰기에 같이 넣을 칸. */
async function dropGuild(tx, db, accRef, uid, c, now, extra) {
  const g = String(c.guild || "");
  const known = GUILD_IDS.indexOf(g) >= 0;
  const memRef = known ? db.doc("guildm/" + g + "/u/" + uid) : null;
  const m = memRef ? await tx.get(memRef) : null;
  const patch = {"c.guild": FieldValue.delete(), ts: now, sid: "guild"};
  if (extra) Object.keys(extra).forEach(k => { patch[k] = extra[k]; });
  tx.update(accRef, patch);
  if (m && m.exists) {
    tx.delete(memRef);
    tx.set(db.doc("meta/guilds"), {[g]: FieldValue.increment(-1)}, {merge: true});
  }
  return known ? g : "";
}

/* 휴면 탈퇴. functions/dormant.js 가 c.dm=1 을 쓴 뒤에 부른다.
   · 같은 트랜잭션에서 activity.la(서버 시각)를 다시 읽는다. cutoff 뒤에 접속했거나(back) 휴면이 풀렸으면(awake)
     아무것도 하지 않는다.
   · 채팅 권한 RTDB gmem 은 부른 쪽이 g 를 받아 지운다. */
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
    const g = await dropGuild(tx, db, accRef, uid, c, now);
    return {ok: 1, g: g, accTs: now};
  });
}

/* 직접 탈퇴. 소속이 없으면 why=none. 이번 시즌에 이미 나갔으면 why=used, 소속은 그대로. */
async function applyGuildQuit(uid) {
  uid = String(uid || "");
  if (!uid) return {ok: 0, why: "bad"};
  const db = fs();
  const accRef = db.doc("accounts/" + uid);
  const rstRef = db.doc("meta/rst");
  const now = Date.now();
  return db.runTransaction(async tx => {
    const sn = await tx.get(accRef);
    const rstSn = await tx.get(rstRef);
    const doc = sn.exists ? (sn.data() || {}) : null;
    const c = doc && doc.c && typeof doc.c === "object" ? doc.c : null;
    if (!c) return {ok: 0, why: "acc"};
    if (!c.guild) return {ok: 0, why: "none"};
    const seasonId = guildRstId(rstSn);
    if (guildQuitUsed(c, seasonId)) return {ok: 0, why: "used", g: String(c.guild)};
    const g = await dropGuild(tx, db, accRef, uid, c, now, {"c.gq": seasonId});
    return {ok: 1, g: g, accTs: now};
  });
}

/* 회원 탈퇴. 계정이 남아 있으면 소속을 지우고, 다섯 협회 명부에 남은 칸이 있으면 지운 뒤 그 협회 인원 수를 내린다.
   계정이 이미 없어도 명부만 정리한다. 채팅 권한 gmem 은 부른 쪽이 지운다. */
async function applyGuildWipe(uid) {
  uid = String(uid || "");
  if (!uid) return {ok: 0, why: "bad"};
  const db = fs();
  const accRef = db.doc("accounts/" + uid);
  const now = Date.now();
  return db.runTransaction(async tx => {
    const sn = await tx.get(accRef);
    const memSn = [];
    for (let i = 0; i < GUILD_IDS.length; i++) {
      memSn.push(await tx.get(db.doc("guildm/" + GUILD_IDS[i] + "/u/" + uid)));
    }
    const doc = sn.exists ? (sn.data() || {}) : null;
    const c = doc && doc.c && typeof doc.c === "object" ? doc.c : null;
    const dec = {};
    for (let i = 0; i < GUILD_IDS.length; i++) {
      if (!memSn[i].exists) continue;
      tx.delete(memSn[i].ref);
      dec[GUILD_IDS[i]] = FieldValue.increment(-1);
    }
    if (Object.keys(dec).length) tx.set(db.doc("meta/guilds"), dec, {merge: true});
    if (c && c.guild) tx.update(accRef, {"c.guild": FieldValue.delete(), ts: now, sid: "guild"});
    return {ok: 1};
  });
}

module.exports = {applyGuildJoin, applyGuildLeave, applyGuildQuit, applyGuildWipe, GUILD_IDS};
