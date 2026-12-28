const {accBatch, accRef} = require("./account/acc-io");
/* 희망의 등대 · 등대의 빛 일일 리셋(KST).
   · 계정: c/wfu (수령일 ymd). 지급 시 서버가 오늘로 찍음.
   · 인덱스: flagIndex/wflight/{ymd}/{uid}=1
   · 자정: 오늘이 아닌 날짜 칸의 인덱스를 지운다.
     c/wfu 는 오늘 날짜가 아닐 때만 비운다. 자정 직후 이미 받은 사람의 오늘 수령 표시는 남긴다.
   · tally/wflight/day 로 같은 날 재실행 no-op.
   · 스케줄: rfReset → runWfLightDailyReset.
   · 규칙: flagIndex/wflight .write:false · c/wfu .write:false */
const {ymdKst} = require("./dlv-rf");
const {KIND, flagIndexPath, flagIndexRef} = require("./flag-index");

const CLEAR_PAR = 8;

function collectOld(snap, rootPath, today) {
  const uids = [];
  const seen = {};
  const paths = {};
  if (!snap || !snap.exists()) return {uids, paths};
  snap.forEach(dayNode => {
    const d = dayNode.key;
    if (!d || d === today) return;
    dayNode.forEach(uidNode => {
      const uid = uidNode.key;
      if (!uid) return;
      if (!seen[uid]) {
        seen[uid] = 1;
        uids.push(uid);
        paths[uid] = [];
      }
      paths[uid].push(rootPath + "/" + d + "/" + uid);
    });
  });
  return {uids, paths};
}

/* 오늘 이미 받은 계정은 그대로 둔다. 비웠거나 이미 비어 있으면 true. */
async function clearWfuUnlessToday(db, uid, today) {
  const tx = await accRef(db, "accounts/" + uid).child("c/wfu").transaction(cur => {
    const v = String(cur || "");
    if (!v || v === today) return;
    return null;
  });
  const left = tx && tx.snapshot ? tx.snapshot.val() : null;
  return !left || String(left) === today;
}

async function clearStaleWfu(db, uids, today) {
  const failed = [];
  let next = 0;
  async function worker() {
    while (next < uids.length) {
      const uid = uids[next++];
      try {
        const ok = await clearWfuUnlessToday(db, uid, today);
        if (!ok) failed.push(uid);
      } catch (e) {
        failed.push(uid);
        console.warn("wflight reset", uid, e && e.message || e);
      }
    }
  }
  await Promise.all(Array.from({length: Math.min(CLEAR_PAR, uids.length)}, worker));
  return failed;
}

async function resetFromIndex(db, today, batch) {
  const rootPath = flagIndexPath(KIND.wflight);
  const old = collectOld(await flagIndexRef(db, KIND.wflight).get(), rootPath, today);
  const failed = await clearStaleWfu(db, old.uids, today);
  const bad = {};
  failed.forEach(uid => { bad[uid] = 1; });
  const patch = {};
  let n = 0;
  old.uids.forEach(uid => {
    if (bad[uid]) return;
    old.paths[uid].forEach(p => { patch[p] = null; });
    n++;
  });
  batch.add(patch);
  if (failed.length) throw new Error("wflight reset " + failed.length);
  return n;
}

/* opts.batch: rfReset 이 넘기는 공용 묶음(acc-io accBatch). 없으면 여기서 바로 쓴다.
   c/wfu 는 묶음에 넣지 않고, 오늘 값인지 트랜잭션으로 확인한 뒤 비운다.
   묶음의 늦은 쓰기가 방금 받은 오늘 수령 표시를 지우지 않게 하기 위함이다. */
async function runWfLightDailyReset(db, opts) {
  const now = Date.now();
  const day = ymdKst(now);
  const done = String((await db.ref("tally/wflight/day").get()).val() || "");
  if (done === day) return 0;
  const own = !(opts && opts.batch);
  const batch = own ? accBatch() : opts.batch;
  const n = await resetFromIndex(db, day, batch);
  batch.after(() => db.ref("tally/wflight/day").set(day));
  if (own) await batch.flush(db);
  return n;
}

module.exports = {runWfLightDailyReset};
