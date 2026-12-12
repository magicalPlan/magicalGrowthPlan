/* 마을 시설 일일 이용 플래그 리셋.
   · 저장: accounts/{uid}/c/flags/flag/{facKey}=1  (spring·forge·… · d/u 없음)
   · 인덱스: fudaily/{ymd}/{uid}/{facKey}=1 (이용 성공 시 서버가 기록)
   · 자정: 오늘이 아닌 날짜 칸만 읽어 해당 flag 키를 null · 인덱스 삭제.
     옛 c/fu({d,u}) 도 같이 비운다.
   · tally/fu/day 로 같은 날 재실행 no-op.
   · 스케줄: functions/rf-reset.js · rfReset → runFuDailyReset.
   · RTDB 규칙: scripts/fu-rules-fragment.txt */
const CHUNK = 80;
const {ymdKst} = require("./dlv-rf");

/* data/game.js FAC_KEY 와 동일. 리셋·검증에 쓴다. */
const FAC_FLAG_KEYS = {
  spring: 1, forge: 1, drill: 1, tower: 1,
  market: 1, chapel: 1, library: 1, workshop: 1
};

async function flushPatch(db, patch) {
  const keys = Object.keys(patch);
  for (let i = 0; i < keys.length; i += CHUNK) {
    const part = {};
    keys.slice(i, i + CHUNK).forEach(k => { part[k] = patch[k]; });
    await db.ref().update(part);
  }
}

async function resetFromIndex(db, today) {
  const snap = await db.ref("fudaily").get();
  if (!snap.exists()) return 0;
  const patch = {};
  let n = 0;
  snap.forEach(dayNode => {
    const d = dayNode.key;
    if (!d || d === today) return;
    dayNode.forEach(uidNode => {
      const uid = uidNode.key;
      if (!uid) return;
      /* 옛 통짜 fu 제거. */
      patch["accounts/" + uid + "/c/fu"] = null;
      uidNode.forEach(keyNode => {
        const k = keyNode.key;
        if (!k || !FAC_FLAG_KEYS[k]) return;
        patch["accounts/" + uid + "/c/flags/flag/" + k] = null;
        patch["fudaily/" + d + "/" + uid + "/" + k] = null;
        n++;
      });
      /* 키 없이 uid 칸만 있으면 인덱스만 지움. */
      patch["fudaily/" + d + "/" + uid] = null;
    });
  });
  if (Object.keys(patch).length) await flushPatch(db, patch);
  return n;
}

async function runFuDailyReset(db) {
  const now = Date.now();
  const day = ymdKst(now);
  const done = String((await db.ref("tally/fu/day").get()).val() || "");
  if (done === day) return 0;
  const n = await resetFromIndex(db, day);
  await db.ref("tally/fu/day").set(day);
  return n;
}

module.exports = {runFuDailyReset, FAC_FLAG_KEYS};
