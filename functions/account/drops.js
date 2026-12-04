/* 출정 재료·단서 굴림. 인수인계: data/event/HANDOFF.md
   MAT_DROP·PROD_MAT_DROP·MAT_VIL: data/craft.js → (predeploy) craft-table.js. 여기 하드코딩 금지.
   단서 시즌 일정: data/event/seasons.js → (predeploy) event-seasons.js.
   시드: 출정·uid 고정. EVENT_FORCE 없음. */
const {CLP_SEASONS, CLP, clpAt} = require("./event-seasons");
const {MAT_DROP, MAT_VIL, PROD_MAT_DROP} = require("./craft-table");

/* 납품 전용 생활 재료(d_*)만 굴림. 각 id 독립 확률 → 성공 시 +1.
   오브·총·바람(pMul)·펫 mat·수집가·MAT_VIL 보정 없음(공방 MAT_DROP·rollMats 와 격리).
   꿈의 이슬 등 m_* 는 여기 넣지 않는다 → rollMats. */
function rollProdMats(rand) {
  const got = {};
  const R = typeof rand === "function" ? rand : Math.random;
  (PROD_MAT_DROP || []).forEach(row => {
    const id = row && row[0], p = Number(row && row[1]);
    if (!id || String(id).indexOf("d_") !== 0) return;
    if (R() < Math.max(0, Math.min(1, isFinite(p) ? p : .5))) got[id] = (got[id] || 0) + 1;
  });
  return got;
}

function seedHash(str) {
  let h = 2166136261 >>> 0;
  const s = String(str || "");
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function rollQty(n, rand) {
  if (Array.isArray(n)) {
    const lo = Math.floor(Number(n[0]) || 1), hi = Math.floor(Number(n[1]) || lo);
    if (hi <= lo) return Math.max(0, lo);
    return lo + Math.floor(rand() * (hi - lo + 1));
  }
  return Math.max(0, Math.floor(Number(n) || 0));
}
/* 줄 id: 문자열 그대로, 배열이면 균등 1개(클라 matPick 과 맞춤). */
function matPick(id, rand) {
  if (!Array.isArray(id)) return id;
  const list = id.filter(Boolean);
  if (!list.length) return "";
  const r = typeof rand === "function" ? rand() : Math.random();
  return list[Math.floor(r * list.length)] || list[0];
}
/* 수집가·펫 mat 풀용: 그룹 배열을 개별 id 로 펼친다. */
function matRowIds(row) {
  if (!row || row[0] == null) return [];
  return Array.isArray(row[0]) ? row[0].filter(Boolean) : [row[0]];
}

/* 공방 재료(MAT_DROP). tables: x_ok/x_hi/x_ab/x_s1·2·3 또는 x_fail.
   pAdj: 총 −GUN_ITM · 오브 +ORB_ITM. 클라 matGain 과 맞춤.
   pMul: 바람의 길잡이 배수(상한 1에 clamp).
   납품 d_* 는 이 함수에 넣지 않는다(섞여 있어도 skip) → rollProdMats. */
function rollMats(tables, village, rand, pAdj, pMul) {
  const got = {};
  const adj = Number(pAdj) || 0;
  const mul = Number(pMul) > 0 ? Number(pMul) : 1;
  (tables || []).filter(Boolean).forEach(k => {
    (MAT_DROP[k] || []).forEach(([id, n, p]) => {
      if (rand() < Math.max(0, Math.min(1, (p + adj) * mul))) {
        const pick = matPick(id, rand);
        if (pick && String(pick).indexOf("d_") !== 0) got[pick] = (got[pick] || 0) + rollQty(n, rand);
      }
    });
  });
  const bonus = MAT_VIL[village];
  if (bonus && got[bonus]) got[bonus]++;
  return got;
}

function rollClp(ok, now, rand) {
  now = now || Date.now();
  const s = clpAt(now);
  if (!s) return 0;
  const p = ok ? s.drop.x_ok : s.drop.x_fail;
  return rand() < p ? 1 : 0;
}

/* 성공 시 성급 조각: 위험도 인덱스 d(1★·2★★·3★★★·4심연). rw와 무관.
   구 결과(d 없음)만 ab/rw로 추정한다. */
function marchDropTables(r) {
  if (!r) return [];
  if (!r.ok) return ["x_fail"];
  let d = Number(r.d);
  if (!(d >= 1 && d <= 4)) {
    if (r.ab) d = 4;
    else {
      const rw = Number(r.rw) || 1;
      d = rw >= 1.4 ? 3 : rw >= 1.2 ? 2 : 1;
    }
  }
  if (d >= 4) return ["x_ok", "x_hi", "x_ab"];
  if (d >= 3) return ["x_ok", "x_hi", "x_s3"];
  if (d >= 2) return ["x_ok", "x_s2"];
  return ["x_ok", "x_s1"];
}

/* 공방 MAT_DROP id(중복 없음, 그룹 flatten). 수집가 풀. 납품 d_* 제외. */
function matPool() {
  const ids = [];
  Object.keys(MAT_DROP || {}).forEach(k => {
    (MAT_DROP[k] || []).forEach(row => {
      matRowIds(row).forEach(id => {
        if (id && String(id).indexOf("d_") !== 0 && ids.indexOf(id) < 0) ids.push(id);
      });
    });
  });
  return ids;
}
/* 수집가: 풀에서 균등 1개. rand 는 0~1. */
function pickMat(rand) {
  const ids = matPool();
  if (!ids.length) return "";
  const r = typeof rand === "function" ? rand() : Math.random();
  return ids[Math.floor(r * ids.length)] || "";
}

module.exports = {MAT_DROP, MAT_VIL, PROD_MAT_DROP, CLP, CLP_SEASONS, clpAt, seedHash, rng, rollQty, matPick, matRowIds, rollMats, rollProdMats, rollClp, marchDropTables, matPool, pickMat};
