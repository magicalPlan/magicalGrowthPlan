/* 휴면 계정 스윕 (하루 1회).
   · la: Firestore activity/{uid}.la (클라 허브 진입 때 갱신). 쓰기 본선은 FS 한곳.
   · DM_MS(60일)보다 오래된 la → dm=1.
   · RTDB: who.dm / players.dm / accounts c/dm · 공개 사진 삭제.
    (RTDB who/players.dm 은 삭제 예정 — FS who + FS players 만 남기도록 정리할 것.)
   · 휴면 후 activity.la 삭제(같은 명단을 매일 다시 읽지 않음).
   · 재접속 시 클라가 activity.la 갱신·dm 해제·공개 사진 재업로드.
   · accounts 전체 스캔 없음. */
"use strict";

const {onSchedule} = require("firebase-functions/v2/scheduler");
const {FieldValue} = require("firebase-admin/firestore");
const {clearUserPics} = require("./pics");
const {fs} = require("./fs-meta");

const DM_MS = 60 * 24 * 60 * 60 * 1000;
const BATCH = 200;
const CHUNK = 80;

function markPatch(patch, uid, now) {
  patch["who/" + uid + "/dm"] = 1;
  patch["who/" + uid + "/dmAt"] = now;
  patch["players/" + uid + "/dm"] = 1;
  /* 공개본만 하드 삭제. 계정 c/img(Storage URL)는 재접속 복구용으로 둔다. */
  patch["players/" + uid + "/im"] = null;
  patch["wboss/pic/" + uid] = null;
  patch["wboss/picm/" + uid] = null;
  patch["accounts/" + uid + "/c/dm"] = 1;
}
async function markWhoFs(uid, now) {
  try {
    const {whoFsMerge, playersFsMerge} = require("./fs-meta");
    await whoFsMerge(uid, {dm: 1, dmAt: now});
    await playersFsMerge(uid, {dm: 1, im: null});
  } catch (e) { /* */ }
}

async function flushPatch(db, patch) {
  const keys = Object.keys(patch);
  for (let i = 0; i < keys.length; i += CHUNK) {
    const part = {};
    keys.slice(i, i + CHUNK).forEach(k => { part[k] = patch[k]; });
    await db.ref().update(part);
  }
}

async function markActivityDormant(uid, now) {
  const ref = fs().doc("activity/" + uid);
  await ref.set({dm: 1, dmAt: now}, {merge: true});
  try { await ref.update({la: FieldValue.delete()}); } catch (e) { /* */ }
}

async function sweepByLa(db, cutoff, now) {
  const snap = await fs().collection("activity")
    .where("la", "<=", cutoff)
    .orderBy("la", "asc")
    .limit(BATCH)
    .get();
  const patch = {};
  const picUids = [];
  let marked = 0, cleared = 0;
  for (const doc of snap.docs) {
    const uid = doc.id;
    const v = doc.data() || {};
    if (v.dm === 1) {
      try {
        await fs().doc("activity/" + uid).set({la: FieldValue.delete()}, {merge: true});
      } catch (e) { /* */ }
      cleared++;
      continue;
    }
    markPatch(patch, uid, now);
    picUids.push(uid);
    marked++;
  }
  if (Object.keys(patch).length) await flushPatch(db, patch);
  for (const uid of picUids) {
    try { await markWhoFs(uid, now); } catch (e) { /* */ }
    try { await markActivityDormant(uid, now); } catch (e) { /* */ }
    try { await clearUserPics(uid); } catch (e) { /* */ }
  }
  return {marked, cleared};
}

function createDormantSweep(getDatabase) {
  return onSchedule({
    schedule: "every day 04:10",
    timeZone: "Asia/Seoul",
    region: "asia-southeast1",
    timeoutSeconds: 300,
    memory: "256MiB"
  }, async () => {
    const db = getDatabase();
    const now = Date.now();
    const cutoff = now - DM_MS;
    await sweepByLa(db, cutoff, now);
  });
}

module.exports = {createDormantSweep, DM_MS, BATCH};
