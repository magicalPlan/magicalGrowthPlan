/* 휴면 계정 스윕 (하루 1회).
   · la: Firestore activity/{uid}.la (허브 진입 때 갱신). 시각은 서버가 적는다. 기기 시계는 쓰지 않는다.
     기기 시계로 적힌 옛 숫자 la 는 판정 전에 서버의 마지막 저장 시각으로 바꾼다(fixDeviceLa).
   · 처리 도중 다시 접속한 사람은 뺀다(la 를 다시 읽는다).
   · DM_MS(60일)보다 오래된 la → dm=1.
   · FS who/players dm·im 해제 + RTDB accounts c/dm · 옛 wboss 사진 칸 삭제.
   · 협회 자동 탈퇴: 소속 c.guild · 인원 수 · 명부 · 협회 채팅 권한(gmem) · 공개 카드 gu.
     실패하면 activity.la 를 남겨 다음 날 다시 처리한다. 돌아온 사람은 직접 다시 가입한다.
   · 휴면 후 activity.la 삭제(같은 명단을 매일 다시 읽지 않음).
   · 재접속 시 클라가 activity.la 갱신·dm 해제·공개 사진 재업로드.
   · accounts 전체 스캔 없음. */
"use strict";
const {accRef, accFlushPatch, accDeleteKind} = require("./account/acc-io");

const {onSchedule} = require("firebase-functions/v2/scheduler");
const {FieldValue, Timestamp} = require("firebase-admin/firestore");
const {clearUserPics} = require("./pics");
const {fs} = require("./fs-meta");
const {applyGuildLeave} = require("./account/guild-join");

const DM_MS = 60 * 24 * 60 * 60 * 1000;
const BATCH = 200;
const LEGACY = 1000;
const CHUNK = 80;

function markPatch(patch, uid, now) {
  /* 공개본(im)은 FS playersFsMerge. 계정 c/img(Storage URL)는 재접속 복구용으로 둔다. */
  /* TODO(2026-12-21 삭제): 옛 RTDB 사진 칸. 캐시·옛 탭이 빠지면 wboss/pic·picm 비우기를 걷어낸다. */
  patch["wboss/pic/" + uid] = null;
  patch["wboss/picm/" + uid] = null;
  patch["accounts/" + uid + "/c/dm"] = 1;
}
async function markWhoFs(uid, now) {
  try {
    const {whoFsMerge, playersFsMerge} = require("./fs-meta");
    await whoFsMerge(uid, {dm: 1, dmAt: now});
    await playersFsMerge(uid, {dm: 1, im: null, gu: null});
  } catch (e) { /* */ }
}

async function flushPatch(db, patch) {
  const keys = Object.keys(patch);
  for (let i = 0; i < keys.length; i += CHUNK) {
    const part = {};
    keys.slice(i, i + CHUNK).forEach(k => { part[k] = patch[k]; });
    await accFlushPatch(db, part);
  }
}

/* 휴면 완료 표시. 명단을 읽은 뒤 그 사람이 다시 접속해 문서가 바뀌었으면(at 불일치) 쓰지 않는다. */
async function markActivityDormant(uid, now, at) {
  await fs().doc("activity/" + uid).update({dm: 1, dmAt: now, la: FieldValue.delete()}, {lastUpdateTime: at});
}

/* 기기 시계로 적힌 옛 la(숫자)를 Firestore 가 남긴 마지막 저장 시각으로 바꾼다. 하루 LEGACY 명씩, 다 바뀌면 할 일이 없다.
   숫자 비교 쿼리는 숫자 칸만 잡으므로 이미 서버 시각인 문서는 읽지 않는다. */
async function fixDeviceLa() {
  const snap = await fs().collection("activity")
    .where("la", ">=", 0)
    .orderBy("la", "asc")
    .limit(LEGACY)
    .get();
  for (let i = 0; i < snap.docs.length; i += 20) {
    await Promise.all(snap.docs.slice(i, i + 20).map(doc =>
      fs().doc("activity/" + doc.id).update({la: doc.updateTime}, {lastUpdateTime: doc.updateTime})
        .catch(e => console.warn("dormant la", doc.id, e && e.message || e))));
  }
}

/* 협회 탈퇴. "done" 끝났거나 할 일 없음 · "back" 그 사이 다시 접속함 · "retry" 내일 다시. */
async function leaveGuild(db, uid, cutoff) {
  try {
    const r = await applyGuildLeave(uid, cutoff);
    if (r.why === "back" || r.why === "awake") return "back";
    if (r.ok && r.g) {
      try { await db.ref("gmem/" + r.g + "/" + uid).remove(); }
      catch (e) { console.warn("dormant gmem", r.g, uid, e && e.message || e); }
    }
    return "done";
  } catch (e) {
    console.warn("dormant guild", uid, e && e.message || e);
    return "retry";
  }
}

async function sweepByLa(db, cutoff, now) {
  const snap = await fs().collection("activity")
    .where("la", "<=", Timestamp.fromMillis(cutoff))
    .orderBy("la", "asc")
    .limit(BATCH)
    .get();
  const patch = {};
  const picked = [];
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
    picked.push({uid, at: doc.updateTime});
  }
  if (Object.keys(patch).length) await flushPatch(db, patch);
  for (const {uid, at} of picked) {
    const left = await leaveGuild(db, uid, cutoff);
    if (left === "back") {
      /* 처리 도중 돌아온 사람. 방금 붙인 휴면 표시만 되돌리고 나머지는 건드리지 않는다. */
      try { await accFlushPatch(db, {["accounts/" + uid + "/c/dm"]: 0}); }
      catch (e) { console.warn("dormant undo", uid, e && e.message || e); }
      continue;
    }
    try { await markWhoFs(uid, now); } catch (e) { /* */ }
    if (left === "done") {
      try { await markActivityDormant(uid, now, at); }
      catch (e) { console.warn("dormant mark", uid, e && e.message || e); }
    }
    try { await clearUserPics(uid); } catch (e) { /* */ }
    marked++;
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
    await fixDeviceLa();
    await sweepByLa(db, cutoff, now);
  });
}

module.exports = {createDormantSweep, DM_MS, BATCH};
