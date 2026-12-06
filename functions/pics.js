/* 프로필 사진 Storage + Firestore pics/{uid} 정리.
   Storage: pics/{uid}/hi|md .jpg|.webp
   Firestore: pics/{uid} = { hi, md, ts } */
"use strict";

const {getStorage} = require("firebase-admin/storage");
const {fs} = require("./fs-meta");

/* 프로젝트 id 기준. Firestore DB id(magical-growthplan) 와 무관. */
const BUCKET = process.env.FB_STORAGE_BUCKET || "magical-growth.firebasestorage.app";

function bucket() {
  try {
    return getStorage().bucket(BUCKET);
  } catch (e) {
    return getStorage().bucket();
  }
}

async function clearUserPics(uid) {
  if (!uid) return false;
  const b = bucket();
  const names = [
    "pics/" + uid + "/hi.jpg",
    "pics/" + uid + "/hi.webp",
    "pics/" + uid + "/md.jpg",
    "pics/" + uid + "/md.webp"
  ];
  await Promise.all(names.map(async name => {
    try { await b.file(name).delete({ignoreNotFound: true}); } catch (e) { /* */ }
  }));
  try { await fs().doc("pics/" + uid).delete(); } catch (e) { /* */ }
  return true;
}

module.exports = {clearUserPics, BUCKET};
