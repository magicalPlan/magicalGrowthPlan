/* 알림 전용 벨.
   · 개인: ntin/{uid}/{id} = { k, t, u, ts }. 클라는 받아 note 한 뒤 칸을 지운다.
   · 공지 공유: ntin/_pub/{id} 동일 스키마. O(1) 쓰기, 클라는 지우지 않는다.
   Admin SDK 로만 쓴다. 게시판·공명·선물·공지 벨이 여기를 공유한다. */
"use strict";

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
  const root = db.ref("accounts/" + uid);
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

/** 공지 등 전원 공유 벨. accountExists 없이 ntin/_pub 에 1회. */
async function pushNtinPub(db, id, entry) {
  if (!id) return false;
  const body = ntinBody(entry);
  if (!body) return false;
  await db.ref("ntin/_pub/" + ntinId(id)).set(body);
  return true;
}

module.exports = {pushNtin, pushNtinPub, accountExists, TEXT_MAX};
