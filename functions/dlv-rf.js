/* 납품 카드 갱신 횟수 일일 리셋(본문).
   · who 명부를 키 순으로 배치해 accounts/{uid}/c/dlv/rf=0, rfD=오늘(KST).
   · 같은 날 두 번 돌지 않게 tally/dlv/rfDay 가 오늘이면 no-op.
   · 스케줄 진입점은 functions/rf-reset.js · rfReset → runDlvRfDailyReset. */
const BATCH = 200;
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
    await db.ref().update(part);
  }
}

/* who 한 배치: 각 uid 의 갱신 횟수만 0으로. s(슬롯)는 건드리지 않는다. */
async function resetBatch(db, day, cursor) {
  let q = db.ref("who").orderByKey().limitToFirst(BATCH);
  if (cursor) q = db.ref("who").orderByKey().startAfter(cursor).limitToFirst(BATCH);
  const snap = await q.get();
  const patch = {};
  let n = 0, last = cursor || "";
  snap.forEach(child => {
    n++;
    last = child.key;
    const uid = child.key;
    if (!uid) return;
    patch["accounts/" + uid + "/c/dlv/rf"] = 0;
    patch["accounts/" + uid + "/c/dlv/rfD"] = day;
  });
  if (Object.keys(patch).length) await flushPatch(db, patch);
  return {n, last, patched: Object.keys(patch).length / 2};
}

async function resetAllWho(db, day) {
  let cursor = null, total = 0;
  for (;;) {
    const {n, last, patched} = await resetBatch(db, day, cursor);
    total += patched;
    if (n < BATCH) break;
    cursor = last;
  }
  await db.ref("tally/dlv/rfDay").set(day);
  return total;
}

async function runDlvRfDailyReset(db) {
  const now = Date.now();
  const day = ymdKst(now);
  const done = String((await db.ref("tally/dlv/rfDay").get()).val() || "");
  if (done === day) return 0;
  return resetAllWho(db, day);
}

module.exports = {runDlvRfDailyReset, ymdKst, BATCH};
