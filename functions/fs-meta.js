/* Firestore meta·mail·elogin 공통.
   · meta/admins 원본. Auth custom claim admin. RTDB admins 미러 없음.
   · mail/{id}={e}, elogin/{key}={id} */
"use strict";

const {getFirestore} = require("firebase-admin/firestore");

/* 서울(asia-northeast3) named DB. 클라 FB_FS_DB 와 동일. */
const FS_DB = "magical-growthplan";

const DUMMY_SUF = "@magic-growth.local";
const mailDummy = e => typeof e === "string" && e.toLowerCase().endsWith(DUMMY_SUF);
const mailKey = em => String(em || "").toLowerCase().replace(/\./g, ",");
const okId = s => /^[A-Za-z0-9_]{3,20}$/.test(String(s || "")) ? String(s).toLowerCase() : "";

function fs() {
  return getFirestore(undefined, FS_DB);
}

function adminTruthy(v) {
  return v === true || v === 1 || v === "1" || v === "true";
}

/**
 * 운영자 여부. Firestore meta/admins 만 본다.
 * @param {string} uid
 * @param {import("firebase-admin/database").Database} [_rtdb] 하위 호환(무시)
 * TODO(2026-12-21 삭제): _rtdb 인자. 운영자 여부는 Firestore meta/admins 만 본다.
 */
async function isAdminUid(uid, _rtdb) {
  if (!uid) return false;
  try {
    const sn = await fs().doc("meta/admins").get();
    if (!sn.exists) return false;
    const d = sn.data() || {};
    if (!Object.prototype.hasOwnProperty.call(d, uid)) return false;
    return adminTruthy(d[uid]);
  } catch (e) {
    console.warn("isAdminUid Firestore", uid, e && e.message || e);
    return false;
  }
}

async function adminsMap() {
  try {
    const sn = await fs().doc("meta/admins").get();
    return sn.exists ? (sn.data() || {}) : {};
  } catch (e) {
    return {};
  }
}

/* 컬렉션 문서 id 목록(고아 정리·동기화 대상).
   accounts 는 본문 n 이 c 안에 있어 ts 만 투영한다. who·players 는 n. */
async function fsColIds(col) {
  const out = [];
  const name = String(col || "");
  const field = name === "accounts" ? "ts" : "n";
  const sn = await fs().collection(name).select(field).get();
  sn.forEach(d => { if (d && d.id) out.push(d.id); });
  return out;
}

/* 등록자 슬림 명부 Firestore who/{uid} (본선).
   n 이 오면 nl(소문자)을 함께 심어 접두어 검색에 쓴다. */
function whoClean(data) {
  const o = {};
  Object.keys(data || {}).forEach(k => {
    if (data[k] !== undefined) o[k] = data[k];
  });
  if (o.n != null && o.nl === undefined) {
    o.n = String(o.n).slice(0, 20);
    o.nl = o.n.toLowerCase();
  }
  return o;
}
async function whoFsMerge(uid, data) {
  uid = String(uid || "");
  if (!uid) return;
  const body = whoClean(data);
  if (!Object.keys(body).length) return;
  await fs().doc("who/" + uid).set(body, {merge: true});
}
async function whoFsDelete(uid) {
  uid = String(uid || "");
  if (!uid) return;
  try { await fs().doc("who/" + uid).delete(); } catch (e) { /* */ }
}

/* 공개 카드 Firestore players/{uid} (본선).
   회귀 마커(meta/rst · rstu · rr)는 카드와 별도 — 카드 merge 시 skip. */
const PLAYERS_SKIP = {rst: 1, rstu: 1, rr: 1};
function playersClean(data) {
  const o = {};
  Object.keys(data || {}).forEach(k => {
    if (PLAYERS_SKIP[k]) return;
    if (data[k] !== undefined) o[k] = data[k];
  });
  if (o.n != null) o.n = String(o.n).slice(0, 20);
  if (o.pw != null) o.pw = Math.max(0, Number(o.pw) || 0);
  if (o.lv != null) o.lv = Math.max(1, Number(o.lv) || 1);
  return o;
}
async function playersFsMerge(uid, data) {
  uid = String(uid || "");
  if (!uid) return;
  const body = playersClean(data);
  if (!Object.keys(body).length) return;
  await fs().doc("players/" + uid).set(body, {merge: true});
}
async function playersFsDelete(uid) {
  uid = String(uid || "");
  if (!uid) return;
  try { await fs().doc("players/" + uid).delete(); } catch (e) { /* */ }
}

/* 회귀 적용 워터마크 rr/{uid}={id}. 옛 탭 stale PATCH 방지. Admin SDK 전용 쓰기. */
async function rrFsSet(uid, rstId) {
  uid = String(uid || "");
  const id = Math.floor(Number(rstId) || 0);
  if (!uid || !(id > 0)) return;
  await fs().doc("rr/" + uid).set({id}, {merge: true});
}

module.exports = {
  fs,
  FS_DB,
  fsColIds,
  isAdminUid,
  adminsMap,
  whoFsMerge,
  whoFsDelete,
  playersFsMerge,
  playersFsDelete,
  rrFsSet,
  mailDummy,
  mailKey,
  okId,
  DUMMY_SUF
};
