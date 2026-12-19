/* 공방 제작 — 서버 권위.
   흐름: craftpay 잠금 → 레시피·재고·골드·공방단계·시즌 판단 → 차감·지급 한 update → 결과.
   · 요청: craft/go/{uid}/{reqId} = { rid, k, ts }
   · 성공 update 의 ts 를 accTs 로 반환 → craftGo done.accTs → 클라 워터마크 sync.
   · 표: data/craft.js → scripts/pack-craft.js → craft-table.js
   · c 통째 트랜잭션 금지(클라 PATCH 충돌).
   · 밤하늘천 일일: c/ncN·c/ncD 를 여기서만 증가. 리셋은 ncloth-daily(rfReset).
     RTDB 규칙 scripts/ncloth-rules-fragment.txt 로 클라 쓰기 차단. */
"use strict";
const {accRef, accFlushPatch, accDeleteKind} = require("./acc-io");

const {ServerValue} = require("firebase-admin/database");
const {accountExists} = require("./write");
const {RCP_BY_ID, CRAFT_SEASON, CRAFT_C_BONUS, recipe} = require("./craft-table");
const {facLvFromRec} = require("./boost");
const {traitIs, traitFx} = require("./char-traits");
const {ymdKst} = require("../dlv-rf");

const MAT_IDS = {
  m_shard: 1, m_herb: 1, m_ore: 1, m_dew: 1, m_ash: 1, m_crown: 1,
  m_forest: 1, m_coast: 1, m_valley: 1, m_abyss: 1, m_world: 1, m_aspire: 1
};
/* data/craft.js NCLOTH_DAY_MAX 와 동일. 서버 검사·클라 UI 상한. */
const NCLOTH_DAY_MAX = 3;

function craftKey(reqId) {
  return String(reqId || "").replace(/[^a-zA-Z0-9_]/g, "").slice(0, 64);
}

function readN(val) {
  const n = Math.floor(Number(val));
  return Number.isFinite(n) ? Math.max(0, n) : 0;
}

function clampK(n) {
  const k = Math.floor(Number(n) || 0);
  if (!Number.isFinite(k) || k < 1) return 1;
  return Math.min(99, k);
}

async function workshopLv(db, village) {
  const v = String(village || "");
  if (!v) return 0;
  try {
    const sn = await db.ref("vfac/" + v + "/workshop").get();
    return facLvFromRec(sn.exists() ? sn.val() : null);
  } catch (e) {
    return 0;
  }
}

/* 1) craftpay 잠금  2) 판단  3) 차감·지급  4) 결과 */
async function applyCraft(db, uid, reqId, body) {
  uid = String(uid || "");
  const gk = craftKey(reqId);
  const rid = String(body && body.rid || "").slice(0, 32);
  const kWant = clampK(body && body.k);
  if (!uid || !gk || !rid) return {ok: 0, why: "bad"};
  const r = recipe(rid) || RCP_BY_ID[rid];
  if (!r || !r.out) return {ok: 0, why: "bad"};
  if (!(await accountExists(db, uid))) return {ok: 0, why: "acc"};

  const root = accRef(db, "accounts/" + uid);

  const lock = await root.child("craftpay/" + gk).transaction(v => {
    if (v != null && v !== 0) return;
    return 1;
  });
  if (!lock.committed) {
    return {ok: 1, why: "dup", rid, out: r.out, n: 0, gold: 0, extra: 0, doje: 0, k: 0};
  }

  const unlock = async () => {
    try { await root.child("craftpay/" + gk).set(null); } catch (e) { /* ignore */ }
  };

  let village = "", trait = "", gd = 0, haveOut = 0, scfOn = 0, ncN = 0, ncD = "";
  const have = {};
  const day = ymdKst(Date.now());
  try {
    const [vSn, tSn, gSn, oSn, sSn, ncNSn, ncDSn] = await Promise.all([
      root.child("c/v").get(),
      root.child("c/t").get(),
      root.child("c/gd").get(),
      root.child("c/inv/" + r.out).get(),
      root.child("c/scf/" + r.out).get(),
      root.child("c/ncN").get(),
      root.child("c/ncD").get()
    ]);
    village = String(vSn.val() || "");
    trait = String(tSn.val() || "");
    gd = readN(gSn.val());
    haveOut = readN(oSn.val());
    scfOn = sSn.exists() && sSn.val() ? 1 : 0;
    ncD = String(ncDSn.val() || "");
    ncN = ncD === day ? readN(ncNSn.val()) : 0;
    const ids = Object.keys(r.need || {});
    await Promise.all(ids.map(async id => {
      const sn = await root.child("c/inv/" + id).get();
      have[id] = readN(sn.val());
    }));
  } catch (e) {
    await unlock();
    return {ok: 0, why: "err"};
  }

  const ws = await workshopLv(db, village);
  if (ws < (r.workshop || 0)) {
    await unlock();
    return {ok: 0, why: "ws", needWs: r.workshop || 0, ws};
  }

  const season = !!(CRAFT_SEASON && CRAFT_SEASON[r.out]);
  if (season && scfOn) {
    await unlock();
    return {ok: 0, why: "season"};
  }

  let k = kWant;
  if (season) k = 1;
  if (r.out === "candle") k = Math.min(k, Math.max(0, 1 - haveOut));
  /* 밤하늘천: 오늘(ncD===day) 이미 만든 횟수 ncN 기준으로 남은 칸만 허용. */
  if (r.out === "ncloth") k = Math.min(k, Math.max(0, NCLOTH_DAY_MAX - ncN));
  Object.keys(r.need || {}).forEach(id => {
    const unit = Math.max(0, Math.floor(Number(r.need[id]) || 0));
    if (!unit) return;
    k = Math.min(k, Math.floor(readN(have[id]) / unit));
  });
  const goldUnit = Math.max(0, Math.floor(Number(r.gold) || 0));
  if (goldUnit) k = Math.min(k, Math.floor(gd / goldUnit));
  if (k < 1) {
    await unlock();
    if (r.out === "ncloth" && ncN >= NCLOTH_DAY_MAX) return {ok: 0, why: "ncloth", rid, out: r.out};
    if (r.out === "candle" && haveOut >= 1) return {ok: 0, why: "cap", rid, out: r.out};
    if (season && scfOn) return {ok: 0, why: "season", rid, out: r.out};
    if (goldUnit && gd < goldUnit) return {ok: 0, why: "gold", gold: goldUnit, rid, out: r.out};
    return {ok: 0, why: "mat", rid, out: r.out};
  }
  const ncNext = r.out === "ncloth" ? ncN + k : null;

  let extra = 0, doje = 0;
  const bonusP = Number(CRAFT_C_BONUS) || 0;
  /* 밤하늘천·촛불은 C마을 보너스 없음. */
  if (village === "C" && !season && r.out !== "candle" && r.out !== "ncloth") {
    for (let i = 0; i < k; i++) if (Math.random() < bonusP) extra += r.n;
  }
  /* 밤하늘천·촛불·시즌 1회는 도제 없음. */
  if (traitIs({t: trait}, "apprentice") && !season && r.out !== "candle" && r.out !== "ncloth") {
    const dp = traitFx({t: trait}).craftDupP || 0.05;
    for (let i = 0; i < k; i++) if (Math.random() < dp) doje += 1;
  }
  const outN = r.n * k + extra + doje;
  const goldPay = goldUnit * k;

  /* accTs: 계정에 쓴 ts. done 에 실어 클라가 이 값 이상 보일 때까지 기다린다. */
  const accTs = Date.now();
  const bump = {
    ts: accTs,
    sid: "craft",
    "c/stats/crafts": ServerValue.increment(k)
  };
  if (goldPay) bump["c/gd"] = ServerValue.increment(-goldPay);
  Object.keys(r.need || {}).forEach(id => {
    const n = Math.max(0, Math.floor(Number(r.need[id]) || 0)) * k;
    if (n) bump["c/inv/" + id] = ServerValue.increment(-n);
  });
  bump["c/inv/" + r.out] = ServerValue.increment(outN);
  if (MAT_IDS[r.out]) bump["c/stats/mats"] = ServerValue.increment(outN);
  if (season) bump["c/scf/" + r.out] = 1;
  /* 서버 권위 카운터 기록. 클라는 accounts/.../c/ncN·ncD 를 쓰지 못한다(규칙 .write:false). */
  if (ncNext != null) {
    bump["c/ncN"] = ncNext;
    bump["c/ncD"] = day;
  }

  try {
    await root.update(bump);
  } catch (e) {
    await unlock();
    return {ok: 0, why: "err"};
  }
  /* 자정 리셋용 인덱스. flagIndex/ncloth 도 클라 .write:false. */
  if (ncNext != null) {
    try { await db.ref("flagIndex/ncloth/" + day + "/" + uid).set(ncNext); } catch (e) { /* ignore */ }
  }

  return {
    ok: 1,
    rid,
    out: r.out,
    n: outN,
    k,
    gold: goldPay,
    extra,
    doje,
    season: season ? 1 : 0,
    accTs,
    ncN: ncNext != null ? ncNext : undefined,
    ncD: ncNext != null ? day : undefined
  };
}

module.exports = {applyCraft, craftKey};
