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

async function isAdminUid(uid) {
  if (!uid) return false;
  try {
    const sn = await fs().doc("meta/admins").get();
    if (!sn.exists) return false;
    const d = sn.data() || {};
    return d[uid] == true || d[uid] === 1;
  } catch (e) {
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

module.exports = {
  fs,
  FS_DB,
  isAdminUid,
  adminsMap,
  mailDummy,
  mailKey,
  okId,
  DUMMY_SUF
};
