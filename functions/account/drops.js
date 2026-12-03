/* 출정 재료·단서 굴림. 인수인계: data/event/HANDOFF.md
   MAT_DROP·MAT_VIL ↔ data/craft.js.
   단서 시즌 일정: data/event/seasons.js → (predeploy) event-seasons.js.
   시드: 출정·uid 고정. EVENT_FORCE 없음. */
const {CLP_SEASONS, CLP, clpAt} = require("./event-seasons");

/* MAT_DROP ↔ data/craft.js.
   id 칸이 배열이면 성공 시 균등 1개(납품 d_* 포함). x_fail 의 m_ash·m_shard 는 단일 유지. */
const MAT_DROP = {
  x_ok: [[["m_shard", "d_leather"], [1, 3], 1], [["m_shard", "d_leather"], [1, 3], .4], [["m_herb", "d_syrup"], [1, 3], .2], [["m_ore", "d_metal"], [1, 3], .2]],
  x_hi: [[["m_shard", "d_leather"], [1, 3], .6], [["m_dew", "d_thread"], [1, 3], .15]],
  x_ab: [[["m_dew", "d_thread"], [1, 3], .6], [["m_ash", "d_glitter"], [1, 3], 1], ["m_abyss", [1, 3], .1]],
  x_fail: [["m_ash", 1, 1], ["m_shard", 1, .3]],
  /* 삼림 ★~★★★ 60% · 해안 ★★~★★★ 60% · 골짜기 ★★★ 30% (data/craft.js MAT_DROP 과 동일) */
  x_s1: [["m_forest", [1, 3], .6]],
  x_s2: [["m_forest", [1, 3], .6], ["m_coast", [1, 3], .6]],
  x_s3: [["m_forest", [1, 3], .6], ["m_coast", [1, 3], .6], ["m_valley", [1, 3], .3]]
};
const MAT_VIL = {B: "m_herb", D: "m_ash"};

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

/* 정기 출정 재료. tables: x_ok/x_hi/x_ab/x_s1·2·3 또는 x_fail.
   pAdj: 확률에 더하는 값(총 장착 시 −GUN_ITM). 클라 matGain 의 gunItm 과 맞춤.
   pMul: 확률 배수(바람의 길잡이 2). 상한 1.
   id 배열 줄: 성공 시 균등 픽 후 개수(마치 그룹은 [1,3]). */
function rollMats(tables, village, rand, pAdj, pMul) {
  const got = {};
  const adj = Number(pAdj) || 0;
  const mul = Number(pMul) > 0 ? Number(pMul) : 1;
  (tables || []).filter(Boolean).forEach(k => {
    (MAT_DROP[k] || []).forEach(([id, n, p]) => {
      if (rand() < Math.max(0, Math.min(1, (p + adj) * mul))) {
        const pick = matPick(id, rand);
        if (pick) got[pick] = (got[pick] || 0) + rollQty(n, rand);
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

/* MAT_DROP 에 한 번이라도 나오는 재료 id(중복 없음, 그룹 flatten). 수집가 무작위 풀. */
function matPool() {
  const ids = [];
  Object.keys(MAT_DROP).forEach(k => {
    (MAT_DROP[k] || []).forEach(row => {
      matRowIds(row).forEach(id => {
        if (id && ids.indexOf(id) < 0) ids.push(id);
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

module.exports = {MAT_DROP, MAT_VIL, CLP, CLP_SEASONS, clpAt, seedHash, rng, rollQty, matPick, matRowIds, rollMats, rollClp, marchDropTables, matPool, pickMat};
