const {accRef, accFlushPatch, accDeleteKind} = require("./account/acc-io");
/* 마을 시설 일일 이용 플래그 리셋.
   · 저장: accounts/{uid}/c/flags/flag/{facKey}=1  (spring·forge·… · d/u 없음)
   · 인덱스: flagIndex/fu/{ymd}/{uid}/{facKey}=1 (이용 성공 시 서버가 기록)
     TODO(2026-12-21 삭제): 옛 fudaily 병행 비움 — 옛 칸이 비면 legacy GET/patch·규칙 제거.
   · 자정: 오늘이 아닌 날짜 칸만 읽어 해당 flag 키를 null · 인덱스 삭제.
     옛 c/fu({d,u}) 도 같이 비운다. 계정 ts·sid 를 올려 클라 accSync 가 로컬 플래그를 지움.
   · tally/fu/day 로 같은 날 재실행 no-op.
   · 스케줄: functions/rf-reset.js · rfReset → runFuDailyReset.
   · 운영자 강제: POST fuForceReset (allDays) — 자정 배치 실패·전원 잠김 복구.
   · RTDB 규칙: scripts/fu-rules-fragment.txt
   배포: firebase deploy --only functions:rfReset,functions:fuForceReset */
const CHUNK = 80;
const {onRequest} = require("firebase-functions/v2/https");
const {getAuth} = require("firebase-admin/auth");
const {ymdKst} = require("./dlv-rf");
const {KIND, flagIndexPath, flagIndexRef, legacyRef, LEGACY_ROOT} = require("./flag-index");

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
    await accFlushPatch(db, part);
  }
}

/* rootPath: "flagIndex/fu" 또는 "fudaily". 종류 단위 GET 만. */
function collectFromSnap(snap, rootPath, today, allDays, now, patch, bumped) {
  let flags = 0;
  if (!snap || !snap.exists()) return flags;
  snap.forEach(dayNode => {
    const d = dayNode.key;
    if (!d || (!allDays && d === today)) return;
    dayNode.forEach(uidNode => {
      const uid = uidNode.key;
      if (!uid) return;
      patch["accounts/" + uid + "/c/fu"] = null;
      uidNode.forEach(keyNode => {
        const k = keyNode.key;
        if (!k || !FAC_FLAG_KEYS[k]) return;
        patch["accounts/" + uid + "/c/flags/flag/" + k] = null;
        flags++;
      });
      /* uid 칸 통째 삭제(자식 키와 같은 update 에 넣지 않음 — ancestor 충돌). */
      patch[rootPath + "/" + d + "/" + uid] = null;
      if (!bumped[uid]) {
        bumped[uid] = 1;
        patch["accounts/" + uid + "/ts"] = now;
        patch["accounts/" + uid + "/sid"] = "fuReset";
      }
    });
  });
  return flags;
}

/* opts.allDays: 오늘 칸까지 비움(운영자 강제 해제). 자정 배치는 false. */
async function resetFromIndex(db, today, opts) {
  const allDays = !!(opts && opts.allDays);
  const now = Number((opts && opts.now) || Date.now());
  const patch = {};
  const bumped = Object.create(null);
  let flags = 0;
  const primary = await flagIndexRef(db, KIND.fu).get();
  flags += collectFromSnap(primary, flagIndexPath(KIND.fu), today, allDays, now, patch, bumped);
  /* TODO(2026-12-21 삭제): 옛 fudaily 병행 — 비면 이 블록 제거. */
  const leg = legacyRef(db, KIND.fu);
  if (leg) {
    const old = await leg.get();
    flags += collectFromSnap(old, LEGACY_ROOT.fu, today, allDays, now, patch, bumped);
  }
  if (Object.keys(patch).length) await flushPatch(db, patch);
  return {flags, users: Object.keys(bumped).length};
}

/* opts.force: tally 게이트 무시. opts.allDays: 오늘 포함 전원 해제(운영자). */
async function runFuDailyReset(db, opts) {
  const force = !!(opts && opts.force);
  const allDays = !!(opts && opts.allDays);
  const now = Date.now();
  const day = ymdKst(now);
  if (!force) {
    const done = String((await db.ref("tally/fu/day").get()).val() || "");
    if (done === day) return {flags: 0, users: 0, day, skipped: 1};
  }
  const r = await resetFromIndex(db, day, {allDays, now});
  await db.ref("tally/fu/day").set(day);
  return {flags: r.flags, users: r.users, day, skipped: 0};
}

/* POST /fuForceReset  Authorization: Bearer <idToken> (admins 만)
   body 무시. flagIndex/fu(+옛 fudaily) 전 날짜 플래그 해제 + tally/fu/day=오늘. */
function createFuForceReset(getDatabase) {
  return onRequest({
    region: "asia-southeast1",
    cors: true,
    timeoutSeconds: 300,
    memory: "256MiB"
  }, async (req, res) => {
    if (req.method === "OPTIONS") {
      res.status(204).send("");
      return;
    }
    if (req.method !== "POST") {
      res.status(405).json({ok: 0, why: "method"});
      return;
    }
    const hdr = String(req.get("Authorization") || "");
    const m = hdr.match(/^Bearer\s+(.+)$/i);
    if (!m) {
      res.status(401).json({ok: 0, why: "auth"});
      return;
    }
    let decoded;
    try {
      decoded = await getAuth().verifyIdToken(m[1]);
    } catch (e) {
      res.status(401).json({ok: 0, why: "token"});
      return;
    }
    const adminUid = String(decoded.uid || "");
    if (!adminUid) {
      res.status(401).json({ok: 0, why: "uid"});
      return;
    }
    try {
      const {isAdminUid} = require("./fs-meta");
      if (!(await isAdminUid(adminUid))) {
        res.status(403).json({ok: 0, why: "admin"});
        return;
      }
    } catch (e) {
      res.status(403).json({ok: 0, why: "admin"});
      return;
    }

    try {
      const r = await runFuDailyReset(getDatabase(), {force: true, allDays: true});
      res.status(200).json({ok: 1, day: r.day, flags: r.flags, users: r.users});
    } catch (e) {
      res.status(500).json({ok: 0, why: String(e && e.message || e).slice(0, 160)});
    }
  });
}

module.exports = {runFuDailyReset, FAC_FLAG_KEYS, createFuForceReset};
