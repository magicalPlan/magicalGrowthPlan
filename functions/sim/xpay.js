/* 매지컬 마치 서버 지급 훅(계정 수치의 유일한 권한).
   · 호출: index.afterExpeditionDone → grantMarchCore.
   · 산식: corePay + account/boost.marchSide(절망 raw·보정 포함).
   · 기록: rooms/xr…/pay/{uid} 영수증 → account.applyMarchPay(accounts/{uid}).
   · 읽기: 참가자당 loadMarchBoost 가 c 를 한 번 GET → applyMarchPay({c,cache}) 에 넘겨
     마을 시설·전투력을 미리 읽고, 보상·레벨·알림은 Firestore 트랜잭션 한 번에 씀.
   · 클라: js/march.js xGrant 가 settle(serverPay:true, pay) 만 호출. gain·절망·note("march") 재기록 금지.
   · 알림: 지급 성공 시 applyMarchPay 가 accounts/…/c/nt 에 march 한 줄(서버 권위).
   · 멱등: pay.ok + accounts/…/xpay/{grantKey}. 같은 출정을 두 번 올리지 않는다.
   배포: 신클라(serverPay·클라 march note 제거) 먼저 → Functions. */
const acc = require("../account");
const {traitIs, traitFx} = require("../account/char-traits");
const {addGuildMarch} = require("../guild-season");
function marchPayLog(where, info) {
  const row = Object.assign({where}, info || {});
  try {
    require("firebase-functions").logger.debug("march-pay", row);
  } catch (e) {
    console.log("march-pay", row);
  }
}
function marchPayErr(e) {
  return String(e && e.message || e || "").slice(0, 240);
}

/* ── [임시 · 2026-12-28 삭제] 하모시온 집계 · 매지컬 마치 완료 ──────────────────
   클라 js/crystal/harmotion.js 와 같은 칸(tally/clue/harmotion-2612)·같은 기간(KST 12-21 00:00 ~ 12-27 17:00).
   n(전체 합계)과 march(매지컬 마치 항목)를 한 번의 update 로 같이 올린다.
   참가자 지급 영수증에 ok:1 이 찍힌 직후에만 +1 → 재시도(applyMarchPay 가 영수증으로 true)에서도 두 번 세지 않는다.
   누가 올렸는지는 남기지 않는다. 실패해도 지급에는 영향 없다.
   삭제할 때: 이 블록, grantMarchCore 안의 hmAddMarch 호출 두 줄, 아래 require 를 지운 뒤 Functions 재배포. */
// 집계 종료. 합계를 더 올리지 않는다.
// const {ServerValue} = require("firebase-admin/database");
// const HM_FROM = Date.UTC(2026, 11, 20, 15);
// const HM_TO = Date.UTC(2026, 11, 27, 8);
// async function hmAddMarch(db, now) {
//   if (now < HM_FROM || now >= HM_TO) return;
//   try {
//     await db.ref("tally/clue/harmotion-2612").update({n: ServerValue.increment(1), march: ServerValue.increment(1)});
//   } catch (e) { /* 집계 실패는 무시 */ }
// }
/* ── [임시 · 2026-12-28 삭제] 하모시온 끝. 여기까지 지운다 ─────────────────────────────────────────────────────── */

const SOLO_M = 1, SOLO_RW_G = 40;
const PARTY_M = [0, .6, .7, .8, .87, .93, .97, 1];
const VL_X = {A: 1.15, B: 1, C: 1, D: 1.3};

function corePay(r, uid, seedKey, now, boost) {
  if (!r || !r.pl || !r.pl[uid]) return null;
  const pl = r.pl;
  const n = Object.keys(pl).length;
  const m = (n === 1 && r.solo ? SOLO_M : (PARTY_M[n] || 1)) * (Number(r.rw) || 1);
  const base = Number(r.rt) || Number(r.total) || 0;
  const seat = pl[uid] || {};
  const vx = VL_X[seat.v] != null ? VL_X[seat.v] : 1;
  const gx = Number(r.gx) || 0;
  const gMul = Math.max(0, Number(boost && boost.gMul) || 1);
  const exMul = Math.max(0, Number(boost && boost.exMul) || 1);
  let g = 0, ex = 0, cl = 0;
  if (r.ok) {
    g = Math.round((30 + 10 * base) * m);
    if (traitIs(seat, "luck")) g = Math.round(g * (traitFx(seat).gdMul || 1.1));
    g = Math.round(g * gMul);
    g += gx;
    if (r.solo) g += SOLO_RW_G;
    ex = Math.round(((30 + 10 * base) * vx * m + (Number(r.ex) || 0)) * exMul);
    cl = 1;
  } else {
    g = 5 + gx;
    ex = Math.round((8 + (Number(r.ex) || 0)) * exMul);
  }
  const rand = acc.rng(acc.seedHash(String(seedKey || "") + "|" + uid));
  const tables = acc.marchDropTables(r);
  /* 재료 줄 pAdj: 총 −GUN_ITM(패널티, 대지가호에도 ×1), 오브 +강화×ORB_ITM(이득, 대지가호 ×2). 클라 settle matAdjSeat 과 맞춤. */
  const c0 = (boost && boost.c) || {};
  const wp0 = seat.w != null ? Number(seat.w) : Number(c0.wp);
  const wMul = Array.isArray(seat.sk) && seat.sk.includes("earth") ? 2 : 1;
  let matAdj = 0;
  if (wp0 === 1) matAdj -= typeof acc.GUN_ITM === "number" ? acc.GUN_ITM : .05;
  if (wp0 === 4) {
    const orbLv = Number(seat.w) === 4 && seat.wu != null
      ? Math.max(0, Math.floor(Number(seat.wu) || 0))
      : Math.max(0, Math.floor(Number((c0.wl && c0.wl.w4) || 0) || 0));
    matAdj += orbLv * (typeof acc.ORB_ITM === "number" ? acc.ORB_ITM : .02) * wMul;
  }
  /* 바람의 길잡이(wmat): 공방 MAT_DROP 습득률 ×2. 납품 d_* 에는 적용하지 않는다. */
  const inv = acc.rollMats(tables, seat.v, rand, matAdj, r.wmat ? 2 : 1);
  /* 납품 전용 생활 재료(d_*): 토벌 성공 시만. matAdj/wmat 없이 rollProdMats(고정 표).
     꿈의 이슬 등 m_* 는 위 rollMats 경로. */
  if (r.ok && typeof acc.rollProdMats === "function") {
    const prod = acc.rollProdMats(rand) || {};
    Object.keys(prod).forEach(id => {
      const n = Number(prod[id]) || 0;
      if (n > 0) inv[id] = (inv[id] || 0) + n;
    });
  }
  /* 펫 mat: 공방 MAT_DROP 후보만. 납품 d_* / PROD_MAT_DROP 제외. 클라 matGain 과 맞춤. */
  try {
    const c = c0;
    const pets = Array.isArray(c.pets) ? c.pets : (c.pets && typeof c.pets === "object" ? Object.values(c.pets) : []);
    const q = pets.find(p => p && p.id === c.pet) || null;
    /* 종·특성·장비 희귀 mat. c 넘겨야 peqEff 반영. */
    const matP = q && typeof acc.petEff === "function" ? acc.petEff(q, "mat", c)
      : (q && typeof acc.petTraitEff === "function" ? acc.petTraitEff(q, "mat") : 0);
    if (matP > 0 && rand() < matP) {
      const ids = [];
      const rowIds = typeof acc.matRowIds === "function" ? acc.matRowIds : (row => {
        if (!row || row[0] == null) return [];
        return Array.isArray(row[0]) ? row[0].filter(Boolean) : [row[0]];
      });
      (tables || []).filter(Boolean).forEach(k => {
        ((acc.MAT_DROP && acc.MAT_DROP[k]) || []).forEach(row => {
          rowIds(row).forEach(id => {
            if (id && String(id).indexOf("d_") !== 0 && ids.indexOf(id) < 0) ids.push(id);
          });
        });
      });
      if (ids.length) {
        const id = ids[Math.floor(rand() * ids.length)];
        inv[id] = (inv[id] || 0) + 1;
      }
    }
  } catch (e) { /* 재료 기본분 유지 */ }
  /* 베스피넬: 출정(성공·실패) 시 +3%×L 로 요새 철광석 1개. 종 효과만. */
  let ore = 0;
  try {
    const c = c0;
    const pets = Array.isArray(c.pets) ? c.pets : (c.pets && typeof c.pets === "object" ? Object.values(c.pets) : []);
    const q = pets.find(p => p && p.id === c.pet) || null;
    const {petEffSp} = require("../account/boost");
    const oreP = q ? (petEffSp(q, "xore", c) || 0) : 0;
    if (oreP > 0 && rand() < oreP) {
      inv.m_ore = (inv.m_ore || 0) + 1;
      ore = 1;
    }
  } catch (e) { ore = 0; }
  const clp = acc.rollClp(!!r.ok, now, rand);
  const side = acc.marchSide(r, seat, (boost && boost.c) || {}, boost || {}, rand, now);
  /* 참가 시점 절망. applyMarchPay 가 미저장 회복·타락 판정 때 상한으로 쓴다. */
  const seatDz = seat.dz != null && isFinite(Number(seat.dz)) ? Math.max(0, Math.min(100, Number(seat.dz))) : null;
  if (side.mm) inv.mana = (inv.mana || 0) + side.mm;
  /* 수집가: collector 는 재료 id. 마력석이 아니라 inv 에 직접 1개. */
  if (side.collector && typeof side.collector === "string" && side.collector.indexOf("/") < 0) {
    inv[side.collector] = (inv[side.collector] || 0) + 1;
  }
  if (side.gi) inv.g1 = (inv.g1 || 0) + side.gi;
  if (side.gAdd) g += side.gAdd;
  if (side.exAdd) ex += side.exAdd;
  const day = acc.todayStr(now);
  return {
    g: Math.max(0, g),
    ex: Math.max(0, ex),
    cl,
    inv,
    clp,
    dz: side.dz || 0,
    seatDz,
    tc: side.tc || 0,
    charm: side.charm || 0,
    rb: side.rb || 0,
    wa: side.wa || 0,
    wp: side.wp || 0,
    wpn: side.wpn || "",
    dh: side.dh || 0,
    day: side.wa ? day : day,
    flag: side.flag || 0,
    map: side.map || 0,
    sk: side.sk || [],
    skNm: side.skNm || [],
    petXp: side.petXp || 0,
    egg: side.egg || 0,
    eggEv: side.eggEv || 0,
    eggEv2: side.eggEv2 || 0,
    eggEv3: side.eggEv3 || 0,
    collector: side.collector || 0,
    crow: side.crow || 0,
    ore,
    soloM: side.soloM || 0
  };
}

function payHas(amt) {
  if (!amt) return false;
  if (amt.g > 0 || amt.ex > 0 || amt.cl > 0 || amt.clp > 0) return true;
  if (amt.dz || amt.tc || amt.charm || amt.rb || amt.wa || amt.wp || amt.dh) return true;
  if (amt.flag || amt.map || amt.petXp || amt.egg || amt.eggEv || amt.eggEv2 || amt.eggEv3) return true;
  if (amt.sk && amt.sk.length) return true;
  return !!(amt.inv && Object.keys(amt.inv).some(k => amt.inv[k] > 0));
}

/* 출정 1회·참가자마다 계정 지급 1회. 절망(pay.dz)도 여기서만 accounts/c/dz 에 반영한다. */
async function grantMarchCore(db, s, i, doc) {
  if (!doc || !doc.done || doc.empty || !doc.r || !doc.r.pl) return;
  const ids = Object.keys(doc.r.pl).filter(u => u && !String(u).startsWith("bot"));
  const seedKey = (doc.r && doc.r.code) || ("x" + s + "_" + i);
  /* 슬롯 id(x{s}_{i})는 재사용되므로 endAt 을 붙여 이번 출정만 가리킨다. */
  const endAt = typeof doc.endAt === "number" ? doc.endAt : 0;
  const grantKey = seedKey + "_" + endAt;
  const now = Date.now();
  const cache = {};
  for (const uid of ids) {
    const seat = doc.r.pl[uid] || {};
    /* 참가자당 c GET 1회(loadMarchBoost). 아래 applyMarchPay 에 c·cache 전달. */
    let boost = {gMul: 1, exMul: 1, c: {}};
    try {
      boost = await acc.loadMarchBoost(db, uid, seat, now, cache);
    } catch (e) {
      marchPayLog("boost", {s, i, uid, grantKey, err: marchPayErr(e)});
      /* 배수 없이 기본 지급 */
    }
    const amt = corePay(doc.r, uid, seedKey, now, boost);
    if (!payHas(amt)) continue;
    const payBits = [
      amt.g > 0 ? "골드 +" + Math.floor(amt.g) : "",
      amt.ex > 0 ? "경험치 +" + Math.floor(amt.ex) : "",
      amt.dz ? ("절망도 " + (Number(amt.dz) > 0 ? "+" : "") + Math.round(Number(amt.dz) || 0)) : ""
    ].filter(Boolean).join(" · ");
    const noteText = (doc.r.ok ? "토벌 성공" : "토벌 실패")
      + " · 전투 " + (Number(doc.r.total) || 0) + "번 · 파티 " + ids.length + "명"
      + (payBits ? " · " + payBits : "");
    const payRef = db.ref("rooms/xr" + s + "_" + i + "/pay/" + uid);
    let already = null;
    try { already = (await payRef.get()).val(); } catch (e) {
      marchPayLog("pay-read", {s, i, uid, grantKey, err: marchPayErr(e)});
    }
    if (already && (already.ok === 1 || already.ok === true)) {
      /* 지급은 끝났는데 알림만 빠진 재시도를 여기서 메운다. */
      try { await acc.ensureMarchNote(db, uid, grantKey, noteText); } catch (e) {
        marchPayLog("note-ensure", {s, i, uid, grantKey, err: marchPayErr(e)});
      }
      continue;
    }
    let claimed = false;
    const body = Object.assign({}, amt, {at: now, ok: 0});
    try {
      const tx = await payRef.transaction(cur => {
        if (cur && (cur.ok === 1 || cur.ok === true)) return;
        if (cur && cur.ok === 0 && now - (Number(cur.at) || 0) < 60000) return;
        return body;
      });
      claimed = !!(tx && tx.committed);
    } catch (e) {
      marchPayLog("pay-claim", {s, i, uid, grantKey, err: marchPayErr(e)});
      try { await acc.pushMarchFailNote(db, uid, grantKey, "지급 영수증을 잡지 못했다."); } catch (e2) {
        marchPayLog("fail-note", {s, i, uid, grantKey, err: marchPayErr(e2)});
      }
      continue;
    }
    if (!claimed) continue;
    /* 계정 지급이 성공한 뒤에는 pay 를 지우지 않는다(영수증 xpay 로 이중 지급 방지, ok:1 만 재시도). */
    let applied = false;
    try {
      /* boost.c·출정 cache 는 트랜잭션 전 마을 시설·전투력 선조회에 쓴다. */
      applied = !!(await acc.applyMarchPay(db, uid, amt, grantKey, noteText, {
        c: boost && boost.c,
        cache
      }));
      if (!applied) {
        marchPayLog("pay-miss", {s, i, uid, grantKey, why: "apply-false"});
        try { await acc.pushMarchFailNote(db, uid, grantKey, "계정에 보상을 쓰지 못했다."); } catch (e2) {
          marchPayLog("fail-note", {s, i, uid, grantKey, err: marchPayErr(e2)});
        }
        await payRef.set(null);
        continue;
      }
      await payRef.update({ok: 1});
      await addGuildMarch(db, boost && boost.c, now); /* 협회 시즌 목표 */
      /* await hmAddMarch(db, now); */ /* [임시] 하모시온 집계 · 2026-12-28 삭제 */
    } catch (e) {
      marchPayLog("pay-apply", {s, i, uid, grantKey, applied: applied ? 1 : 0, err: marchPayErr(e)});
      if (!applied) {
        try { await acc.pushMarchFailNote(db, uid, grantKey, "계정 지급 중 오류가 났다."); } catch (e2) {
          marchPayLog("fail-note", {s, i, uid, grantKey, err: marchPayErr(e2)});
        }
        try { await payRef.set(null); } catch (e2) {
          marchPayLog("pay-clear", {s, i, uid, grantKey, err: marchPayErr(e2)});
        }
      } else {
        try {
          await payRef.update({ok: 1});
          await addGuildMarch(db, boost && boost.c, now); /* 협회 시즌 목표 */
          /* await hmAddMarch(db, now); */ /* [임시] 하모시온 집계 · 2026-12-28 삭제 */
        } catch (e2) {
          marchPayLog("pay-ok", {s, i, uid, grantKey, err: marchPayErr(e2)});
        }
        try { await acc.ensureMarchNote(db, uid, grantKey, noteText); } catch (e3) {
          marchPayLog("note-ensure", {s, i, uid, grantKey, err: marchPayErr(e3)});
        }
      }
    }
  }
}

module.exports = {grantMarchCore, corePay, lvOf: acc.lvOf};
