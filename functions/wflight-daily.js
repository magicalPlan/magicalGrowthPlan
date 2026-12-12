/* 희망의 등대 · 등대의 빛 일일 리셋(KST).
   · 계정: c/wfu (수령일 ymd). 지급 시 서버가 오늘로 찍음.
   · 인덱스: wflightdaily/{ymd}/{uid}=1
   · 자정: 오늘이 아닌 날짜 칸 → 해당 uid 의 c/wfu=null · 인덱스 삭제.
   · tally/wflight/day 로 같은 날 재실행 no-op.
   · 스케줄: rfReset → runWfLightDailyReset.
   · 규칙: wflightdaily .write:false · c/wfu .write:false */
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
  const snap = await db.ref("wflightdaily").get();
  if (!snap.exists()) return 0;
  const patch = {};
  let n = 0;
  snap.forEach(dayNode => {
    const d = dayNode.key;
    if (!d || d === today) return;
    dayNode.forEach(uidNode => {
      const uid = uidNode.key;
      if (!uid) return;
      patch["accounts/" + uid + "/c/wfu"] = null;
      patch["wflightdaily/" + d + "/" + uid] = null;
      n++;
    });
  });
  if (Object.keys(patch).length) await flushPatch(db, patch);
  return n;
}

async function runWfLightDailyReset(db) {
  const now = Date.now();
  const day = ymdKst(now);
  const done = String((await db.ref("tally/wflight/day").get()).val() || "");
  if (done === day) return 0;
  const n = await resetFromIndex(db, day);
  await db.ref("tally/wflight/day").set(day);
  return n;
}

module.exports = {runWfLightDailyReset};
