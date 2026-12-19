/* 알림 전용 개인 벨.
   · ntin/{uid}/{id} = { k, t, u, ts }. 클라는 live 로 받아 note 한 뒤 칸을 지운다.
   · 공유 공지 벨은 FS notice tip 1문서 + C.nts(클라 5분 폴링). 옛 ntin/_pub·pushNtinPub 폐기.
   Admin SDK 로만 쓴다. 게시판·공명·선물·친구·1:1 벨이 여기를 공유한다. */
"use strict";
const {accRef, accFlushPatch, accDeleteKind} = require("./account/acc-io");

const TEXT_MAX = 160;

function ntinBody(entry) {
  const body = {
    k: String(entry.k || "").slice(0, 20),
    t: String(entry.t || "").slice(0, TEXT_MAX),
    u: String(entry.u || "").slice(0, 80),
    ts: Number(entry.ts) || Date.now()
  };
  if (!body.k || !body.t) return null;
  return body;
}

function ntinId(id) {
  return String(id).replace(/[\/.#$\[\]]/g, "").slice(0, 80);
}

async function accountExists(db, uid) {
  const root = accRef(db, "accounts/" + uid);
  if ((await root.child("c/n").get()).exists()) return true;
  return (await root.child("c/ex").get()).exists();
}

async function pushNtin(db, uid, id, entry) {
  if (!uid || !id) return false;
  const body = ntinBody(entry);
  if (!body || !(await accountExists(db, uid))) return false;
  await db.ref("ntin/" + uid + "/" + ntinId(id)).set(body);
  return true;
}

module.exports = {pushNtin, accountExists, TEXT_MAX};
