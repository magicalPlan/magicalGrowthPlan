/* 회원 탈퇴 일괄 정리.
   POST /accountLeave  Authorization: Bearer <idToken>
   body(JSON, 선택): { id: "로그인아이디" }  — Firestore mail/{id}·elogin 정리용
   · Admin SDK 로 RTDB 관련 칸 + Firestore mail·elogin 을 지운 뒤 Auth deleteUser.
   · 필수: 친구(상대 fr·fq·fo·fmsg·res), 이메일(mail·elogin), 협회 명부·인원 수·채팅 권한(gmem).
   · 남김: 게시판/chat 본문, 진행 중 대련 xb, 마을 기여(vfac·vfactop·guard) — 탈퇴 비용 대비 영향 작아 생략.
   배포: firebase deploy --only functions:accountLeave */
"use strict";
const {accRef, accFlushPatch, accDeleteKind} = require("./account/acc-io");

const {onRequest} = require("firebase-functions/v2/https");
const {getAuth} = require("firebase-admin/auth");
const {fs, mailDummy, mailKey, okId, DUMMY_SUF} = require("./fs-meta");
const {clearUserPics} = require("./pics");
const {applyGuildWipe, GUILD_IDS} = require("./account/guild-join");

const CHUNK = 80;

async function flushPatch(db, patch) {
  const keys = Object.keys(patch);
  for (let i = 0; i < keys.length; i += CHUNK) {
    const part = {};
    keys.slice(i, i + CHUNK).forEach(k => { part[k] = patch[k]; });
    await accFlushPatch(db, part);
  }
}

async function delPath(db, path) {
  try {
    if (String(path || "").indexOf("accounts/") === 0 && String(path).split("/").length === 2) {
      await accRef(db, path).set(null);
      return true;
    }
    await db.ref(path).set(null);
    return true;
  } catch (e) { return false; }
}

function takePeers(bag, o) {
  Object.keys(o || {}).forEach(u => { if (u) bag[u] = 1; });
}

/* 상대 친구·신청·공명 칸과 내게 온/보낸 fmsg 한 줄 제거. */
async function clearFriends(db, uid, c) {
  const peers = {};
  takePeers(peers, c && c.fr);
  takePeers(peers, c && c.fq);
  takePeers(peers, c && c.fo);
  const patch = {};
  Object.keys(peers).forEach(peer => {
    if (!peer || peer === uid) return;
    patch["accounts/" + peer + "/c/fr/" + uid] = null;
    patch["accounts/" + peer + "/c/fq/" + uid] = null;
    patch["accounts/" + peer + "/c/fo/" + uid] = null;
    patch["fmsg/" + peer + "/" + uid] = null;
    patch["res/" + peer + "/" + uid] = null;
  });
  if (Object.keys(patch).length) await flushPatch(db, patch);
  /* 내 쪽 우편함은 wipe 본문에서 fmsg/{uid}·res/{uid} 통째 삭제 */
}

/* xa·구인·1:1 목록만. 진행 중 xb·게시글(chat)·마을 기여는 건드리지 않는다. */
async function clearRooms(db, uid) {
  await delPath(db, "rooms/xa" + uid);
  await delPath(db, "rooms/xr/" + uid);
  await delPath(db, "rooms/xd" + uid);
}

/* 협회 명부·인원 수·채팅 권한. 계정 문서를 지우기 전에 끝낸다. 실패하면 계정을 남겨 다시 시도한다. */
async function clearGuild(db, uid) {
  await applyGuildWipe(uid);
  for (let i = 0; i < GUILD_IDS.length; i++) {
    await db.ref("gmem/" + GUILD_IDS[i] + "/" + uid).remove();
  }
  try { await db.ref("guild/go/" + uid).remove(); } catch (e) { /* */ }
  try { await db.ref("guild/out/" + uid).remove(); } catch (e) { /* */ }
}

async function clearMail(idHint, authEmail) {
  const fire = fs();
  let id = okId(idHint);
  const email = String(authEmail || "").toLowerCase();
  if (!id && email && mailDummy(email)) id = okId(email.slice(0, -DUMMY_SUF.length));
  if (!id && email && !mailDummy(email)) {
    try {
      const sn = await fire.doc("elogin/" + mailKey(email)).get();
      const v = sn.exists ? sn.data() : null;
      id = okId(v && v.id);
    } catch (e) { /* ignore */ }
  }
  let linked = "";
  if (id) {
    try {
      const sn = await fire.doc("mail/" + id).get();
      const v = sn.exists ? sn.data() : null;
      if (v && typeof v.e === "string") linked = v.e;
    } catch (e) { /* ignore */ }
    try { await fire.doc("mail/" + id).delete(); } catch (e) { /* ignore */ }
  }
  const emails = [];
  if (linked && !mailDummy(linked)) emails.push(linked.toLowerCase());
  if (email && !mailDummy(email) && emails.indexOf(email) < 0) emails.push(email);
  for (const em of emails) {
    try { await fire.doc("elogin/" + mailKey(em)).delete(); } catch (e) { /* ignore */ }
  }
}

/**
 * @param {import("firebase-admin/database").Database} db
 * @param {string} uid
 * @param {{id?: string, email?: string}} opt
 */
async function wipeAccount(db, uid, opt) {
  const done = [], fail = [];
  const mark = (label, ok) => { (ok ? done : fail).push(label); };

  let c = null;
  try {
    const sn = await accRef(db, "accounts/" + uid + "/c").get();
    c = sn.exists() ? sn.val() : null;
  } catch (e) { c = null; }

  let guildOk = false;
  try {
    await clearGuild(db, uid);
    guildOk = true;
    mark("guild", true);
  } catch (e) { mark("guild", false); }

  /* 필수: 친구·이메일·협회 — 실패하면 Auth 삭제 전에 호출측에서 막는다. */
  try { await clearFriends(db, uid, c || {}); mark("friends", true); }
  catch (e) { mark("friends", false); }

  try {
    await clearMail(opt && opt.id, opt && opt.email);
    mark("mail", true);
  } catch (e) { mark("mail", false); }

  try {
    await clearUserPics(uid);
    mark("pics", true);
  } catch (e) { mark("pics", false); }

  try {
    await fs().doc("activity/" + uid).delete();
    mark("activity", true);
  } catch (e) { mark("activity", false); }

  try {
    const {playersFsDelete} = require("./fs-meta");
    await playersFsDelete(uid);
    mark("playersFs", true);
  } catch (e) { mark("playersFs", false); }
  try {
    const {whoFsDelete} = require("./fs-meta");
    await whoFsDelete(uid);
    mark("whoFs", true);
  } catch (e) { mark("whoFs", false); }
  try {
    await fs().doc("ranking/minigame/clara/" + uid).delete();
    mark("claraRank", true);
  } catch (e) { mark("claraRank", false); }

  const simple = [
    ["accounts/" + uid, "accounts"],
    ["duel/roster/" + uid, "duel/roster"],
    ["duel/q/" + uid, "duel/q"],
    ["duel/claim/" + uid, "duel/claim"],
    ["raid/" + uid, "raid"],
    ["raidhit/" + uid, "raidhit"],
    /* TODO(2026-12-21 삭제): 옛 RTDB 사진 칸. 본선은 Storage·FS pics. 캐시·옛 탭이 빠지면 이 두 줄을 걷어낸다. */
    ["wboss/pic/" + uid, "wboss/pic"],
    ["wboss/picm/" + uid, "wboss/picm"],
    ["wboss/clk/" + uid, "wboss/clk"],
    ["dm/" + uid, "dm"],
    ["dmn/" + uid, "dmn"],
    ["fmsg/" + uid, "fmsg"],
    ["res/" + uid, "res"],
    ["ginbox/" + uid, "ginbox"],
    ["pettr/" + uid, "pettr"],
    ["pex/go/" + uid, "pex/go"],
    ["pex/take/" + uid, "pex/take"],
    ["lh/go/" + uid, "lh/go"],
    ["lh/take/" + uid, "lh/take"],
    ["clue/go/" + uid, "clue/go"],
    ["clue/take/" + uid, "clue/take"],
    ["shady/go/" + uid, "shady/go"],
    ["craft/go/" + uid, "craft/go"],
    ["peqdm/go/" + uid, "peqdm/go"],
    ["event_minigame/flanders/rank/" + uid, "flanders/rank"],
    ["event_minigame/flanders/play/" + uid, "flanders/play"],
    ["event_minigame/flanders/go/" + uid, "flanders/go"]
  ];
  for (const [path, label] of simple) {
    if (label === "accounts" && !guildOk) { mark(label, false); continue; }
    mark(label, await delPath(db, path));
  }

  try { await clearRooms(db, uid); mark("rooms", true); }
  catch (e) { mark("rooms", false); }

  await delPath(db, "leave/" + uid);

  return {done, fail};
}

function createAccountLeave(getDatabase) {
  return onRequest({
    region: "asia-southeast1",
    cors: true,
    timeoutSeconds: 120,
    memory: "512MiB"
  }, async (req, res) => {
    if (req.method === "OPTIONS") {
      res.status(204).send("");
      return;
    }
    if (req.method !== "POST") {
      res.status(405).json({ok: 0, why: "method"});
      return;
    }
    const hdr = String(req.get("Authorization") || "");
    const m = hdr.match(/^Bearer\s+(.+)$/i);
    if (!m) {
      res.status(401).json({ok: 0, why: "auth"});
      return;
    }
    let decoded;
    try {
      decoded = await getAuth().verifyIdToken(m[1]);
    } catch (e) {
      res.status(401).json({ok: 0, why: "token"});
      return;
    }
    const uid = String(decoded.uid || "");
    if (!uid) {
      res.status(401).json({ok: 0, why: "uid"});
      return;
    }
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const id = okId(body.id) || okId(decoded.name);
    const email = String(decoded.email || body.email || "").toLowerCase();

    const db = getDatabase();
    let wipe;
    try {
      wipe = await wipeAccount(db, uid, {id, email});
    } catch (e) {
      res.status(500).json({ok: 0, why: "wipe", msg: String(e && e.message || e)});
      return;
    }

    const must = ["friends", "mail", "guild"];
    const mustFail = must.filter(k => wipe.fail.indexOf(k) >= 0);
    if (mustFail.length) {
      /* 필수 정리 실패 시 Auth 는 남겨 재시도 가능하게. */
      res.status(500).json({ok: 0, why: "must", fail: mustFail, done: wipe.done});
      return;
    }

    let authDel = true;
    try {
      await getAuth().deleteUser(uid);
    } catch (e) {
      authDel = false;
      if (e && e.code === "auth/user-not-found") authDel = true;
    }

    res.status(authDel ? 200 : 207).json({
      ok: authDel ? 1 : 0,
      auth: authDel ? 1 : 0,
      done: wipe.done,
      fail: wipe.fail
    });
  });
}

module.exports = {createAccountLeave, wipeAccount};
