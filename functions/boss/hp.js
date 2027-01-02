/* 보스·이벤트 보스 체력(hp0)과 누적 피해(_hp)를 서버가 맞춘다.
   · 시드: 자정 rfReset → runBossHpDailySeed 만.
     오늘 KST 오전·오후(d-…a / d-…p) + 이번 주 주간(w-…) 의 _hp.hp0 을
     FS players 전투력 1위로 미리 굳힌다(이미 hp0 있으면 유지).
   · 공격: 클라가 wboss/{보스}/{uid} 를 쓰면 bossHitHp 가 sum 만 더한다.
     _hp.hp0 이 없으면 합산하지 않는다(첫 타 재시드 없음).
   공식은 data/game.js · js/boss.js bossHpEst 와 같게 둔다.
   배포: firebase deploy --only functions:bossHitHp,functions:rfReset */
const {onValueWritten} = require("firebase-functions/v2/database");
const {ymdKst} = require("../dlv-rf");

const WITCH_HP = 3;
const D_HP_X = 2;
const EBOSS_HP_MUL = 2;
const EBOSS_HP_SCALE = 0.4;
/* 오전·오후(낮/밤)·주간 배수. 클라 js/boss.js BOSS_HP_SCALE 와 같게. */
const D_HP_SCALE = 0.6;
const W_HP_SCALE = 0.6;
/* 공식 결과에 더하는 상수. d 오전·오후, w 주간, e 이벤트. 클라 js/boss.js BOSS_HP_ADD · data/event/common.js hpAdd 와 같게. */
const BOSS_HP_ADD = {d: 5000, w: 50000, e: 10000};
const BOSS_SCALE_FROM = {d: "d-2026-10-27a", w: "w-2026-10-26"};
const BOSS_NEW_FROM = {d: "d-2026-10-19a", w: "w-2026-10-19"};
const BOSS = {
  d: {base: 25000, k: 5.5, m: 4.5},
  w: {base: 250000, k: 12.5, m: 44}
};
const BOSS_OLD = {
  d: {base: 3000, k: 6.5, m: 0},
  w: {base: 60000, k: 22, m: 0}
};
const SKIP_K = {pic: 1, picm: 1, clk: 1};

function bossKind(id) {
  const s = String(id || "");
  if (s.indexOf("d-") === 0) return "d";
  if (s.indexOf("w-") === 0) return "w";
  if (s.indexOf("e-") === 0) return "e";
  return null;
}

function scaled(k, id) {
  return !!id && String(id) >= BOSS_SCALE_FROM[k];
}

function scaleHp(k, lv, pw) {
  if (!(lv > 0 && pw > 0)) return 0;
  const core = lv + pw * (pw - lv);
  const ratio = pw / lv;
  const add = BOSS_HP_ADD[k] || 0;
  /* 오전·오후·이벤트: ÷ ((전투력 ÷ 레벨) ^ (레벨 ÷ 전투력)). 오전·오후는 ×0.6, 이벤트는 ×2×0.4. 클라 js/boss.js bossHpEst 와 같게. */
  if (k === "d" || k === "e") {
    const mul = k === "e" ? EBOSS_HP_MUL * EBOSS_HP_SCALE : D_HP_SCALE;
    return Math.round(mul * core / Math.pow(ratio, lv / pw) + add);
  }
  return Math.round(W_HP_SCALE * core * ratio + add);
}

function witchHp(p) {
  return (300 + Math.max(0, Number(p) || 0) * 12) * WITCH_HP;
}

function legacyCfg(k, id) {
  return id && String(id) < BOSS_NEW_FROM[k] ? BOSS_OLD[k] : BOSS[k];
}

/* 참가 기록이 없을 때(첫 시드)는 1위 전투력만으로 스케일·마인 공식을 쓴다.
   옛 합산 공식(base+k×합)은 참가자 전투력이 필요해, 시드 단계에서는 base 만 둔다. */
function calcSeedHp(bossId, lv, pw) {
  const k = bossKind(bossId);
  if (!k) return 0;
  if (k === "e" || scaled(k, bossId)) return scaleHp(k === "e" ? "e" : k, lv, pw);
  if (k === "d" && !(String(bossId) < BOSS_NEW_FROM.d)) {
    return Math.round(witchHp(pw) * D_HP_X);
  }
  const c = legacyCfg(k, bossId);
  return Math.round(Number(c.base) || 0);
}

async function readTopCombat(db, uid) {
  let pw = 0, lv = 1;
  try {
    const {fs} = require("../fs-meta");
    const sn = await fs().collection("players").orderBy("pw", "desc").limit(1).get();
    sn.forEach(d => {
      const v = d.data() || {};
      pw = Math.max(0, Number(v.pw) || 0);
      lv = Math.max(1, Number(v.lv) || 1);
    });
  } catch (e) {
    console.warn("boss readTopCombat top", e && e.message || e);
  }
  if (uid) {
    try {
      const {fs} = require("../fs-meta");
      const mine = await fs().doc("players/" + uid).get();
      if (mine.exists) {
        const v = mine.data() || {};
        const mp = Math.max(0, Number(v.pw) || 0);
        const ml = Math.max(1, Number(v.lv) || 1);
        if (mp > pw) {
          pw = mp;
          lv = ml;
        }
      }
    } catch (e) {
      console.warn("boss readTopCombat mine", e && e.message || e);
    }
  }
  return {pw, lv};
}

/* KST 달력 요일(0=일…6=토). ymdKst 와 같이 UTC+9 보정. */
function kstWeekday(ms) {
  return new Date(Number(ms) + 9 * 3600000).getUTCDay();
}

/* 이번 주 월요일(KST) ymd. 클라 bossOf("w") 의 ymd 와 맞춘다. */
function weekBossIdKst(ms) {
  const day = ymdKst(ms);
  const [y, m, d] = day.split("-").map(Number);
  const wd = kstWeekday(ms);
  const sinceMon = (wd + 6) % 7;
  const mon = new Date(Date.UTC(y, m - 1, d) - sinceMon * 864e5);
  const my = mon.getUTCFullYear();
  const mm = String(mon.getUTCMonth() + 1).padStart(2, "0");
  const md = String(mon.getUTCDate()).padStart(2, "0");
  return "w-" + my + "-" + mm + "-" + md;
}

function dayBossIdsKst(ms) {
  const day = ymdKst(ms);
  return ["d-" + day + "a", "d-" + day + "p"];
}

/* _hp 가 없거나 hp0<=0 일 때만 FS 1위로 시드. 진행 중(sum>0) 덮어쓰지 않음. */
async function seedBossHpIfEmpty(db, bossId) {
  bossId = String(bossId || "");
  if (!bossId || !bossKind(bossId) || SKIP_K[bossId]) {
    return {id: bossId, seeded: 0, why: "bad"};
  }
  const ref = db.ref("wboss/" + bossId + "/_hp");
  let cur = null;
  try {
    const sn = await ref.get();
    cur = sn.exists() ? sn.val() : null;
  } catch (e) {
    return {id: bossId, seeded: 0, why: "read"};
  }
  const have = Number(cur && cur.hp0) || 0;
  if (have > 0) return {id: bossId, seeded: 0, hp0: have, why: "exists"};

  const top = await readTopCombat(db, null);
  const hp0 = calcSeedHp(bossId, top.lv, top.pw);
  if (!(hp0 > 0)) {
    return {id: bossId, seeded: 0, pw: top.pw, lv: top.lv, why: "nopw"};
  }

  const tx = await ref.transaction(p => {
    const prev = p && typeof p === "object" ? p : null;
    if (prev && Number(prev.hp0) > 0) return;
    return {hp0, sum: 0, n: 0, x: 0};
  });
  const val = tx && tx.snapshot ? tx.snapshot.val() : null;
  const out = Number(val && val.hp0) || 0;
  return {
    id: bossId,
    seeded: tx && tx.committed ? 1 : 0,
    hp0: out || hp0,
    pw: top.pw,
    lv: top.lv
  };
}

/* 자정(KST) rfReset: 오늘 오전·오후 + 이번 주 주간 _hp 시드. */
async function runBossHpDailySeed(db) {
  const now = Date.now();
  const ids = dayBossIdsKst(now).concat([weekBossIdKst(now)]);
  const rows = [];
  for (const id of ids) {
    try {
      rows.push(await seedBossHpIfEmpty(db, id));
    } catch (e) {
      rows.push({id, seeded: 0, why: String(e && e.message || e).slice(0, 120)});
    }
  }
  return {day: ymdKst(now), rows};
}

async function applyBossHit(db, bossId, uid, add, first) {
  const kind = bossKind(bossId);
  if (!kind || !(add > 0)) return null;
  const ref = db.ref("wboss/" + bossId + "/_hp");
  let cur = null;
  try {
    const sn = await ref.get();
    cur = sn.exists() ? sn.val() : null;
  } catch (e) {
    return null;
  }
  /* 자정 시드만. hp0 없으면 합산·재시드 하지 않음. */
  const hp0 = Number(cur && cur.hp0) || 0;
  if (!(hp0 > 0)) return null;
  const tx = await ref.transaction(p => {
    const prev = p && typeof p === "object" ? p : null;
    const hp = Number(prev && prev.hp0) || 0;
    if (!(hp > 0)) return;
    const sum0 = Number(prev && prev.sum) || 0;
    if (prev && (prev.x === 1 || sum0 >= hp)) return;
    const sum = sum0 + add;
    return {
      hp0: hp,
      sum,
      n: (Number(prev && prev.n) || 0) + (first ? 1 : 0),
      x: sum >= hp ? 1 : 0
    };
  });
  return tx && tx.snapshot ? tx.snapshot.val() : null;
}

function createBossHitHp(getDatabase) {
  return onValueWritten({
    ref: "/wboss/{bossId}/{uid}",
    instance: "magical-growth-default-rtdb",
    region: "asia-southeast1",
    timeoutSeconds: 30,
    memory: "256MiB"
  }, async event => {
    const bossId = String(event.params.bossId || "");
    const uid = String(event.params.uid || "");
    if (!bossId || !uid || uid === "_hp" || SKIP_K[bossId] || !bossKind(bossId)) return;
    if (!event.data.after.exists()) return;
    const after = event.data.after.val() || {};
    if (!after.u) return;
    const before = event.data.before.exists() ? event.data.before.val() || {} : null;
    const add = Math.max(0, (Number(after.d) || 0) - (Number(before && before.d) || 0));
    if (!(add > 0)) return;
    const first = !before || !before.u;
    await applyBossHit(getDatabase(), bossId, uid, add, first);
  });
}

module.exports = {
  createBossHitHp,
  applyBossHit,
  calcSeedHp,
  bossKind,
  seedBossHpIfEmpty,
  runBossHpDailySeed,
  dayBossIdsKst,
  weekBossIdKst,
  EBOSS_HP_MUL,
  EBOSS_HP_SCALE,
  BOSS_SCALE_FROM
};
