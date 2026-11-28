/* 마을 경쟁 합계(guardt).
   · 권위: guard/{주}/{마을}/{uid} = {u,n,pt}. 클라만 쓴다.
   · 뷰: guardt/{주}/{마을} = {tot,n}. Admin SDK 만 쓴다(클라는 읽기만).
   · onWrite: pt 증감분만 guardt 에 반영.
   · 매일 00:05 Asia/Seoul: 이번·지난 주를 guard 합으로 맞춘다.
   · 운영자 POST /guardSync: 수동 재집계 (공지 탭 버튼).
   배포: firebase deploy --only functions:guardTally,functions:guardTallyReconcile,functions:guardSync
   규칙: scripts/guardt-rules-fragment.txt (클라 .write false). */
const {onValueWritten} = require("firebase-functions/v2/database");
const {onSchedule} = require("firebase-functions/v2/scheduler");
const {onRequest} = require("firebase-functions/v2/https");
const {getAuth} = require("firebase-admin/auth");
const {ServerValue} = require("firebase-admin/database");

const VILS = ["A", "B", "C", "D"];
const PT_MAX = 1000;

function clampPt(n) {
  n = Math.floor(Number(n) || 0);
  if (!isFinite(n) || n < 0) return 0;
  return Math.min(PT_MAX, n);
}

/* KST 기준 ymd · 주 키(월요일). 클라 js/common/time.js ymd + guard.js wkKey 와 맞춤. */
function kstShift(ms) {
  return new Date(Number(ms) + 9 * 3600000);
}
function ymdKst(ms) {
  const d = kstShift(ms);
  return d.getUTCFullYear() + "-" + String(d.getUTCMonth() + 1).padStart(2, "0") + "-" + String(d.getUTCDate()).padStart(2, "0");
}
function wkKeyKst(off, ms) {
  off = Number(off) || 0;
  const d = kstShift(ms == null ? Date.now() : ms);
  const mon = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - mon - 7 * off);
  return d.getUTCFullYear() + "-" + String(d.getUTCMonth() + 1).padStart(2, "0") + "-" + String(d.getUTCDate()).padStart(2, "0");
}

function sumVillage(snap) {
  let tot = 0, n = 0;
  if (!snap || !snap.exists()) return {tot: 0, n: 0};
  snap.forEach(child => {
    const v = child.val();
    if (!v || typeof v !== "object") return;
    const pt = clampPt(v.pt);
    if (pt > 0) {
      tot += pt;
      n++;
    }
  });
  return {tot, n};
}

async function applyDelta(db, wk, v, deltaTot, deltaN) {
  if (!(deltaTot || deltaN)) return;
  const body = {};
  if (deltaTot) body.tot = ServerValue.increment(deltaTot);
  if (deltaN) body.n = ServerValue.increment(deltaN);
  await db.ref("guardt/" + wk + "/" + v).update(body);
}

/* 한 주 맞춤. 반환: {fixed, villages:{A:{tot,n,was,ok}}} */
async function reconcileWeek(db, wk) {
  let fixed = 0;
  const villages = {};
  for (const v of VILS) {
    try {
      const snap = await db.ref("guard/" + wk + "/" + v).get();
      const want = sumVillage(snap);
      const curSn = await db.ref("guardt/" + wk + "/" + v).get();
      const cur = curSn.exists() ? curSn.val() || {} : null;
      const wasTot = Math.max(0, Number(cur && cur.tot) || 0);
      const wasN = Math.max(0, Number(cur && cur.n) || 0);
      const changed = wasTot !== want.tot || wasN !== want.n;
      if (changed) {
        await db.ref("guardt/" + wk + "/" + v).set({tot: want.tot, n: want.n});
        fixed++;
      }
      villages[v] = {tot: want.tot, n: want.n, was: wasTot, wasN, changed: changed ? 1 : 0, ok: 1};
    } catch (e) {
      villages[v] = {tot: 0, n: 0, ok: 0, why: String(e && e.message || e)};
    }
  }
  return {fixed, villages};
}

function parseOffs(body) {
  const raw = body && body.off;
  if (Array.isArray(raw) && raw.length) {
    return raw.map(x => Math.max(0, Math.min(8, Math.floor(Number(x) || 0)))).filter((x, i, a) => a.indexOf(x) === i).slice(0, 4);
  }
  if (raw != null && raw !== "") return [Math.max(0, Math.min(8, Math.floor(Number(raw) || 0)))];
  return [0, 1];
}

/* POST /guardSync  Authorization: Bearer <idToken> (admins 만)
   body: { off?: number|number[] }  기본 [0,1]=이번·지난 주 */
function createGuardSync(getDatabase) {
  return onRequest({
    region: "asia-southeast1",
    cors: true,
    timeoutSeconds: 120,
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
    const db = getDatabase();
    try {
      const adm = await db.ref("admins/" + adminUid).get();
      if (!adm.exists() || adm.val() == null) {
        res.status(403).json({ok: 0, why: "admin"});
        return;
      }
    } catch (e) {
      res.status(403).json({ok: 0, why: "admin"});
      return;
    }

    const body = req.body && typeof req.body === "object" ? req.body : {};
    const offs = parseOffs(body);
    const now = Date.now();
    const weeks = [];
    let fail = 0;
    for (const off of offs) {
      const wk = wkKeyKst(off, now);
      try {
        const r = await reconcileWeek(db, wk);
        const bad = VILS.some(v => !(r.villages[v] && r.villages[v].ok));
        if (bad) fail++;
        weeks.push({wk, off, fixed: r.fixed, villages: r.villages});
      } catch (e) {
        fail++;
        weeks.push({wk, off, fixed: 0, villages: {}, why: String(e && e.message || e)});
      }
    }
    const bad = fail > 0;
    res.status(bad ? 207 : 200).json({
      ok: bad ? 0 : 1,
      why: bad ? "partial" : undefined,
      weeks
    });
  });
}

function createGuardTally(getDatabase) {
  return onValueWritten({
    ref: "/guard/{wk}/{v}/{uid}",
    instance: "magical-growth-default-rtdb",
    region: "asia-southeast1",
    timeoutSeconds: 30,
    memory: "256MiB"
  }, async event => {
    const wk = String(event.params.wk || "");
    const v = String(event.params.v || "");
    const uid = String(event.params.uid || "");
    if (!wk || !uid || VILS.indexOf(v) < 0) return;

    const before = event.data.before.exists() ? event.data.before.val() || {} : null;
    const after = event.data.after.exists() ? event.data.after.val() || {} : null;
    const bPt = before && typeof before === "object" ? clampPt(before.pt) : 0;
    const aPt = after && typeof after === "object" ? clampPt(after.pt) : 0;
    const deltaTot = aPt - bPt;
    let deltaN = 0;
    if (bPt <= 0 && aPt > 0) deltaN = 1;
    else if (bPt > 0 && aPt <= 0) deltaN = -1;
    if (!deltaTot && !deltaN) return;

    await applyDelta(getDatabase(), wk, v, deltaTot, deltaN);
  });
}

/* 자정 직후: 이번 주·지난 주 guardt 를 guard 합과 비교, 다르면 덮어씀. */
function createGuardTallyReconcile(getDatabase) {
  return onSchedule({
    schedule: "every day 00:05",
    timeZone: "Asia/Seoul",
    region: "asia-southeast1",
    timeoutSeconds: 120,
    memory: "256MiB"
  }, async () => {
    const db = getDatabase();
    const now = Date.now();
    const weeks = [wkKeyKst(0, now), wkKeyKst(1, now)];
    for (const wk of weeks) await reconcileWeek(db, wk);
  });
}

module.exports = {
  createGuardTally,
  createGuardTallyReconcile,
  createGuardSync,
  sumVillage,
  wkKeyKst,
  ymdKst,
  clampPt,
  reconcileWeek
};
