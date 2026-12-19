const {accRef, accFlushPatch, accDeleteKind} = require("./account/acc-io");
/* 납품 카드 갱신 횟수 일일 리셋(본문).
   · 인덱스: dlvrf/{ymd}/{uid} (클라가 갱신 성공 시 기록).
   · 자정: 오늘이 아닌 날짜 칸만 읽어 해당 uid 의 c/dlv/rf=0 · rfD=오늘, 인덱스 삭제.
   · 오늘 이미 갱신한 사람(dlvrf/오늘)은 건드리지 않는다.
   · tally/dlv/rfDay 로 같은 날 재실행 no-op.
   · 스케줄: functions/rf-reset.js · rfReset → runDlvRfDailyReset.
   규칙 조각(콘솔에 추가):
     "dlvrf": { ".read": false, ".write": false,
       "$day": { "$uid": {
         ".write": "auth != null && auth.uid === $uid && (!newData.exists() || newData.isNumber())"
       } } } } */
const CHUNK = 80;

function ymdKst(ms) {
  const d = new Date(Number(ms) + 9 * 3600000);
  return d.getUTCFullYear() + "-" + String(d.getUTCMonth() + 1).padStart(2, "0") + "-" + String(d.getUTCDate()).padStart(2, "0");
}

async function flushPatch(db, patch) {
  const keys = Object.keys(patch);
  for (let i = 0; i < keys.length; i += CHUNK) {
    const part = {};
    keys.slice(i, i + CHUNK).forEach(k => { part[k] = patch[k]; });
    await accFlushPatch(db, part);
  }
}

/* 오늘 이외 dlvrf/{day}/{uid} → 계정 rf 리셋 + 인덱스 삭제. */
async function resetFromIndex(db, today) {
  const snap = await db.ref("dlvrf").get();
  if (!snap.exists()) return 0;
  const patch = {};
  let n = 0;
  snap.forEach(dayNode => {
    const d = dayNode.key;
    if (!d || d === today) return;
    dayNode.forEach(uidNode => {
      const uid = uidNode.key;
      if (!uid) return;
      patch["accounts/" + uid + "/c/dlv/rf"] = 0;
      patch["accounts/" + uid + "/c/dlv/rfD"] = today;
      patch["dlvrf/" + d + "/" + uid] = null;
      n++;
    });
  });
  if (Object.keys(patch).length) await flushPatch(db, patch);
  return n;
}

async function runDlvRfDailyReset(db) {
  const now = Date.now();
  const day = ymdKst(now);
  const done = String((await db.ref("tally/dlv/rfDay").get()).val() || "");
  if (done === day) return 0;
  const n = await resetFromIndex(db, day);
  await db.ref("tally/dlv/rfDay").set(day);
  return n;
}

module.exports = {runDlvRfDailyReset, ymdKst};
