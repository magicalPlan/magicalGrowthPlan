const {accRef, accFlushPatch, accDeleteKind} = require("./account/acc-io");
/* 칼로웰 채굴 아르바이트 일일 통과 횟수 리셋.
   · 계정: c/cmN(오늘 통과 횟수) · c/cmD(날짜 ymd KST)
     → 서버만 씀(applyCalminePass 증가 · 여기 리셋). 클라·클라이언트 SDK 쓰기 금지.
   · 인덱스: flagIndex/calmine/{ymd}/{uid} = cmN (통과 성공 시 서버가 기록, 리셋 대상 목록)
     TODO(2026-12-21 삭제): 옛 cmdaily 병행 비움 — 옛 칸이 비면 legacy GET/patch·규칙 제거.
   · 자정: 오늘이 아닌 날짜 칸만 읽어 해당 uid 의 cmN=0 · cmD=오늘, 인덱스 삭제.
   · 오늘 이미 통과한 사람(flagIndex/calmine/오늘)은 건드리지 않는다.
   · tally/calmine/day 로 같은 날 재실행 no-op.
   · 스케줄: functions/rf-reset.js · rfReset → runCalmineDailyReset.
   · RTDB 규칙: scripts/calmine-rules-fragment.txt
     (accounts/$uid/c/cmN·cmD · flagIndex/calmine 모두 ".write": false) */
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
      patch["accounts/" + uid + "/c/cmN"] = 0;
      patch["accounts/" + uid + "/c/cmD"] = today;
      patch[rootPath + "/" + d + "/" + uid] = null;
      n++;
    });
  });
  return n;
}

async function resetFromIndex(db, today) {
  const patch = {};
  let n = 0;
  n += collectFromSnap(await flagIndexRef(db, KIND.calmine).get(), flagIndexPath(KIND.calmine), today, patch);
  /* TODO(2026-12-21 삭제): 옛 cmdaily 병행 — 비면 이 줄 제거. */
  const leg = legacyRef(db, KIND.calmine);
  if (leg) n += collectFromSnap(await leg.get(), LEGACY_ROOT.calmine, today, patch);
  if (Object.keys(patch).length) await flushPatch(db, patch);
  return n;
}

async function runCalmineDailyReset(db) {
  const now = Date.now();
  const day = ymdKst(now);
  const done = String((await db.ref("tally/calmine/day").get()).val() || "");
  if (done === day) return 0;
  const n = await resetFromIndex(db, day);
  await db.ref("tally/calmine/day").set(day);
  return n;
}

module.exports = {runCalmineDailyReset};
