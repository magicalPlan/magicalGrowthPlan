const {accBatch} = require("./account/acc-io");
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
function ymdKst(ms) {
  const d = new Date(Number(ms) + 9 * 3600000);
  return d.getUTCFullYear() + "-" + String(d.getUTCMonth() + 1).padStart(2, "0") + "-" + String(d.getUTCDate()).padStart(2, "0");
}

/* 오늘 이외 dlvrf/{day}/{uid} → 계정 rf 리셋 + 인덱스 삭제. 패치는 batch 에 담기만 한다. */
async function resetFromIndex(db, today, batch) {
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
  batch.add(patch);
  return n;
}

/* opts.batch: rfReset 이 넘기는 공용 묶음(acc-io accBatch). 없으면 여기서 바로 쓴다. */
async function runDlvRfDailyReset(db, opts) {
  const now = Date.now();
  const day = ymdKst(now);
  const done = String((await db.ref("tally/dlv/rfDay").get()).val() || "");
  if (done === day) return 0;
  const own = !(opts && opts.batch);
  const batch = own ? accBatch() : opts.batch;
  const n = await resetFromIndex(db, day, batch);
  batch.after(() => db.ref("tally/dlv/rfDay").set(day));
  if (own) await batch.flush(db);
  return n;
}

module.exports = {runDlvRfDailyReset, ymdKst};
