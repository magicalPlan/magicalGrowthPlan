/* 클라라의 무도회 최고 점수 확정.
   · Firestore ranking/minigame/clara/{uid} = { n, s, ts }
   · 새 점수가 기존 최고보다 높을 때만 쓴다. 난이도 만점이 달라도 원점수를 그대로 둔다.
   · 숫자: js/act/mini/clara.js · data/act/mini/clara.js 의 노트 수 × perfect(1000) 과 맞춘다. */
"use strict";

const {fs} = require("../fs-meta");

const DOC = "ranking/minigame/clara";
/* 보표를 고치면 여기 상한도 같이 고친다. */
const CAP = {easy: 73000, normal: 118000, hard: 165000};

async function applyClaraRank(uid, body) {
  uid = String(uid || "");
  const d = String((body && body.d) || "");
  const cap = CAP[d];
  if (!uid || !cap) return {ok: 0, why: "bad"};
  const s = Math.floor(Number(body && body.s) || 0);
  if (s < 1 || s > cap || s % 100 !== 0) return {ok: 0, why: "score"};
  const n = String((body && body.n) || "").replace(/\s+/g, " ").trim().slice(0, 20);
  if (!n) return {ok: 0, why: "name"};

  const ref = fs().doc(DOC + "/" + uid);
  let best = s, improved = 0;
  await fs().runTransaction(async tx => {
    const snap = await tx.get(ref);
    const prev = snap.exists ? Math.max(0, Math.floor(Number((snap.data() || {}).s) || 0)) : 0;
    if (s > prev) {
      improved = 1;
      best = s;
      tx.set(ref, {n, s, ts: Date.now()});
    } else {
      improved = 0;
      best = prev;
    }
  });
  return {ok: 1, why: improved ? "ok" : "same", s: best, best: improved};
}

module.exports = {applyClaraRank};
