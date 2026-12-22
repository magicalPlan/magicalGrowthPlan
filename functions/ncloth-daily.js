const {accBatch} = require("./account/acc-io");
/* 밤하늘천(ncloth) 일일 제작 횟수 리셋.
   · 계정: c/ncN(오늘 만든 횟수) · c/ncD(날짜 ymd KST)
     → 서버만 씀(craftGo 증가 · 여기 리셋). 클라·클라이언트 SDK 쓰기 금지.
   · 인덱스: flagIndex/ncloth/{ymd}/{uid} = ncN (제작 성공 시 서버가 기록, 리셋 대상 목록)
     TODO(2026-12-21 삭제): 옛 ncdaily 병행 비움 — 옛 칸이 비면 legacy GET/patch·규칙 제거.
   · 자정: 오늘이 아닌 날짜 칸만 읽어 해당 uid 의 ncN=0 · ncD=오늘, 인덱스 삭제.
   · 오늘 이미 만든 사람(flagIndex/ncloth/오늘)은 건드리지 않는다.
   · tally/ncloth/day 로 같은 날 재실행 no-op.
   · 스케줄: functions/rf-reset.js · rfReset → runNclothDailyReset.
   · RTDB 규칙: scripts/ncloth-rules-fragment.txt
     (accounts/$uid/c/ncN·ncD · flagIndex/ncloth 모두 ".write": false) */
const {ymdKst} = require("./dlv-rf");
const {KIND, flagIndexPath, flagIndexRef, legacyRef, LEGACY_ROOT} = require("./flag-index");

function collectFromSnap(snap, rootPath, today, patch) {
  let n = 0;
  if (!snap || !snap.exists()) return n;
  snap.forEach(dayNode => {
    const d = dayNode.key;
    if (!d || d === today) return;
    dayNode.forEach(uidNode => {
      const uid = uidNode.key;
      if (!uid) return;
      patch["accounts/" + uid + "/c/ncN"] = 0;
      patch["accounts/" + uid + "/c/ncD"] = today;
      patch[rootPath + "/" + d + "/" + uid] = null;
      n++;
    });
  });
  return n;
}

async function resetFromIndex(db, today, batch) {
  const patch = {};
  let n = 0;
  n += collectFromSnap(await flagIndexRef(db, KIND.ncloth).get(), flagIndexPath(KIND.ncloth), today, patch);
  /* TODO(2026-12-21 삭제): 옛 ncdaily 병행 — 비면 이 줄 제거. */
  const leg = legacyRef(db, KIND.ncloth);
  if (leg) n += collectFromSnap(await leg.get(), LEGACY_ROOT.ncloth, today, patch);
  batch.add(patch);
  return n;
}

/* opts.batch: rfReset 이 넘기는 공용 묶음(acc-io accBatch). 없으면 여기서 바로 쓴다. */
async function runNclothDailyReset(db, opts) {
  const now = Date.now();
  const day = ymdKst(now);
  const done = String((await db.ref("tally/ncloth/day").get()).val() || "");
  if (done === day) return 0;
  const own = !(opts && opts.batch);
  const batch = own ? accBatch() : opts.batch;
  const n = await resetFromIndex(db, day, batch);
  batch.after(() => db.ref("tally/ncloth/day").set(day));
  if (own) await batch.flush(db);
  return n;
}

module.exports = {runNclothDailyReset};
