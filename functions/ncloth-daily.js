/* 밤하늘천(ncloth) 일일 제작 횟수 리셋.
   · 계정: c/ncN(오늘 만든 횟수) · c/ncD(날짜 ymd KST)
     → 서버만 씀(craftGo 증가 · 여기 리셋). 클라·클라이언트 SDK 쓰기 금지.
   · 인덱스: ncdaily/{ymd}/{uid} = ncN (제작 성공 시 서버가 기록, 리셋 대상 목록)
   · 자정: 오늘이 아닌 날짜 칸만 읽어 해당 uid 의 ncN=0 · ncD=오늘, 인덱스 삭제.
   · 오늘 이미 만든 사람(ncdaily/오늘)은 건드리지 않는다.
   · tally/ncloth/day 로 같은 날 재실행 no-op.
   · 스케줄: functions/rf-reset.js · rfReset → runNclothDailyReset.
   · RTDB 규칙: scripts/ncloth-rules-fragment.txt
     (accounts/$uid/c/ncN·ncD · ncdaily 모두 ".write": false) */
const CHUNK = 80;
const {ymdKst} = require("./dlv-rf");

async function flushPatch(db, patch) {
  const keys = Object.keys(patch);
  for (let i = 0; i < keys.length; i += CHUNK) {
    const part = {};
    keys.slice(i, i + CHUNK).forEach(k => { part[k] = patch[k]; });
    await db.ref().update(part);
  }
}

async function resetFromIndex(db, today) {
  const snap = await db.ref("ncdaily").get();
  if (!snap.exists()) return 0;
  const patch = {};
  let n = 0;
  snap.forEach(dayNode => {
    const d = dayNode.key;
    if (!d || d === today) return;
    dayNode.forEach(uidNode => {
      const uid = uidNode.key;
      if (!uid) return;
      patch["accounts/" + uid + "/c/ncN"] = 0;
      patch["accounts/" + uid + "/c/ncD"] = today;
      patch["ncdaily/" + d + "/" + uid] = null;
      n++;
    });
  });
  if (Object.keys(patch).length) await flushPatch(db, patch);
  return n;
}

async function runNclothDailyReset(db) {
  const now = Date.now();
  const day = ymdKst(now);
  const done = String((await db.ref("tally/ncloth/day").get()).val() || "");
  if (done === day) return 0;
  const n = await resetFromIndex(db, day);
  await db.ref("tally/ncloth/day").set(day);
  return n;
}

module.exports = {runNclothDailyReset};
