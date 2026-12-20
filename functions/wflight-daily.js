const {accRef, accFlushPatch, accDeleteKind} = require("./account/acc-io");
/* 희망의 등대 · 등대의 빛 일일 리셋(KST).
   · 계정: c/wfu (수령일 ymd). 지급 시 서버가 오늘로 찍음.
   · 인덱스: flagIndex/wflight/{ymd}/{uid}=1
     TODO(2026-12-21 삭제): 옛 wflightdaily 병행 비움 — 옛 칸이 비면 legacy GET/patch·규칙 제거.
   · 자정: 오늘이 아닌 날짜 칸 → 해당 uid 의 c/wfu=null · 인덱스 삭제.
   · tally/wflight/day 로 같은 날 재실행 no-op.
   · 스케줄: rfReset → runWfLightDailyReset.
   · 규칙: flagIndex/wflight .write:false · c/wfu .write:false */
const CHUNK = 80;
const {ymdKst} = require("./dlv-rf");
const {KIND, flagIndexPath, flagIndexRef, legacyRef, LEGACY_ROOT} = require("./flag-index");

async function flushPatch(db, patch) {
  const keys = Object.keys(patch);
  for (let i = 0; i < keys.length; i += CHUNK) {
    const part = {};
    keys.slice(i, i + CHUNK).forEach(k => { part[k] = patch[k]; });
    await accFlushPatch(db, part);
  }
}

function collectFromSnap(snap, rootPath, today, patch) {
  let n = 0;
  if (!snap || !snap.exists()) return n;
  snap.forEach(dayNode => {
    const d = dayNode.key;
    if (!d || d === today) return;
    dayNode.forEach(uidNode => {
      const uid = uidNode.key;
      if (!uid) return;
      patch["accounts/" + uid + "/c/wfu"] = null;
      patch[rootPath + "/" + d + "/" + uid] = null;
      n++;
    });
  });
  return n;
}

async function resetFromIndex(db, today) {
  const patch = {};
  let n = 0;
  n += collectFromSnap(await flagIndexRef(db, KIND.wflight).get(), flagIndexPath(KIND.wflight), today, patch);
  /* TODO(2026-12-21 삭제): 옛 wflightdaily 병행 — 비면 이 줄 제거. */
  const leg = legacyRef(db, KIND.wflight);
  if (leg) n += collectFromSnap(await leg.get(), LEGACY_ROOT.wflight, today, patch);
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
