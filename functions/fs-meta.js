/* Firestore meta·mail·elogin 공통.
   · meta/admins 원본, RTDB admins 는 미러.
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
 * 운영자 여부. Firestore meta/admins 우선, 실패·누락 시 RTDB admins 미러.
 * @param {string} uid
 * @param {import("firebase-admin/database").Database} [rtdb]
 */
async function isAdminUid(uid, rtdb) {
  if (!uid) return false;
  try {
    const sn = await fs().doc("meta/admins").get();
    if (sn.exists) {
      const d = sn.data() || {};
      if (Object.prototype.hasOwnProperty.call(d, uid)) return adminTruthy(d[uid]);
    }
  } catch (e) {
    console.warn("isAdminUid Firestore", uid, e && e.message || e);
  }
  try {
    const {getDatabase} = require("firebase-admin/database");
    const db = rtdb || getDatabase();
    const sn = await db.ref("admins/" + uid).get();
    if (!sn.exists()) return false;
    return adminTruthy(sn.val()) || sn.val() != null;
  } catch (e) {
    console.warn("isAdminUid RTDB", uid, e && e.message || e);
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

/* 컬렉션 문서 id 목록(고아 정리·동기화 대상). n 만 투영. */
async function fsColIds(col) {
  const out = [];
  const sn = await fs().collection(String(col || "")).select("n").get();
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
   시즌 rst/rstu/rr 마커는 RTDB players/{uid}/… 하위 경로에만 둠(카드 문서에 넣지 않음). */
const PLAYERS_SKIP = {rst: 1, rstu: 1};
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
  mailDummy,
  mailKey,
  okId,
  DUMMY_SUF
};
