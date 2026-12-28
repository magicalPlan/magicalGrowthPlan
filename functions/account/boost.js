/* 마치 서버 지급 배율·부가(절망 포함). 클라 settle 산식과 맞추되, 실행은 서버 applyMarchPay 만.
   클라가 같은 식으로 gain 하면 이중 반영이므로 js/march xGrant 는 serverPay 로 산식을 끈다.
   시설: vfac/{v}/{k}.lv 또는 sum→FAC_LV. 펫: accounts/.../c/pet+pets(+peq 장비).
   재해: 슬롯 시드+tally/dr.
   장비: 리본 ex→exMul, 포푸리 gd→gMul (petEff(q,k,c)→peqEff). */
"use strict";
const {accRef, accFlushPatch, accDeleteKind} = require("./acc-io");

const {traitIs, traitFx, traitById, traitPartyHas} = require("./char-traits");

const FAC_LV = [300, 800, 1600, 3000, 5000];
const WF_LV = [20000, 50000, 100000, 180000, 300000];
const WF_SHARE = .12;
const WF_EXP = .05;
const WF_GOLD = .05;
const WF_CALM = .05;
/* 완드(wp===5). 출정 경험 +강화×WAND_EX. data/game.js 와 맞춤(옛 고정 8% 삭제). */
const WAND_EX = .02;
const SCY_DZ = 3; /* 낫 대가. data/game.js SCY_DZ 와 맞춤. */
/* 총(wp===1). data/game.js GUN_* 와 맞춤. 알 +강화×GUN_EGG, 재료 줄마다 −GUN_ITM(rollMats pAdj). */
const GUN_EGG = .005;
const GUN_ITM = .05;
/* 방패(wp===3). 파티 w===3 좌석 wu 합 × SHIELD_DZ 만큼 오르는 절망 ×(1−pct). 옛 실패 12 삭제. */
const SHIELD_DZ = .01;
/* 오브(wp===4). 재료 +강화×ORB_ITM(대지가호 ×2), 획득하는 경험치 ×(1−ORB_EX)(패널티 ×1). 공명 −2 삭제. */
const ORB_ITM = .02;
const ORB_EX = .05;
/* 클라 data/pets.js 와 동일: 다음 칸 +10×(i+2), 기본 상한 5, 밀크로 15. */
const PET_LV = (() => { const a = [0]; for (let i = 0; i < 14; i++) a.push(a[i] + 10 * (i + 2)); return a; })();
const PET_LV_DEF = 5, PET_LV_HARD = 15;
/* 종 효과 스케일 상한. 클라 data/pets.js PET_EFF_LV 와 동일. */
const PET_EFF_LV = 10;
const DIS = ["fire", "flood", "storm", "quake", "frost", "eclipse"];
const DIS_MS = 6 * 3600000;
const DIS_P = .6;
const DIS_GOAL = 12;
const VL = ["A", "B", "C", "D"];
const VL_DZ = {A: 0, B: 0, C: 0, D: 6};
const RN_MAX = 5;

function hs32(str) {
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

function facLvOf(pts) {
  const n = Math.max(0, Number(pts) || 0);
  return FAC_LV.filter(t => n >= t).length;
}
function facLvFromRec(rec) {
  if (!rec || typeof rec !== "object") return 0;
  if (typeof rec.lv === "number" && rec.lv >= 0) return Math.min(FAC_LV.length, Math.floor(rec.lv));
  return facLvOf(rec.sum);
}

function petLvCap(q) {
  if (!q) return PET_LV_DEF;
  const n = Math.floor(Number(q.lm));
  return Math.min(PET_LV_HARD, Math.max(PET_LV_DEF, isFinite(n) ? n : PET_LV_DEF));
}
function petLv(q) {
  if (!q) return 0;
  const xp = Number(q.xp) || 0;
  return Math.min(petLvCap(q), PET_LV.filter(n => xp >= n).length);
}
function petXpCap(q) {
  return PET_LV[Math.max(0, petLvCap(q) - 1)] || 0;
}
function petCur(c) {
  if (!c || !Array.isArray(c.pets)) return null;
  const id = c.pet;
  return c.pets.find(q => q && q.id === id) || null;
}
function petEffLv(q) {
  return Math.min(PET_EFF_LV, petLv(q));
}
/* 종 효과. 클라 js/pet/effect.js petEffSp 와 동일. 특성은 petTraitEff 가 더한다. */
function petEffSp(q, k, c) {
  if (!q) return 0;
  const L = petEffLv(q), sp = q.sp;
  if (k === "ex") return sp === "rabbit" ? .02 * L : sp === "hope" ? .02 * L : 0;
  if (k === "gd") return sp === "sparrow" ? .02 * L : sp === "hope" ? .02 * L : sp === "dragon" ? .03 * L : 0;
  if (k === "dz") return sp === "jelly" ? .02 * L : sp === "hope" ? .02 * L : 0;
  if (k === "mana") return sp === "crow" ? .03 * L : 0;
  /* 클라 js/pet/effect.js 와 맞춤. 출정 재료(mat)는 xpay 가 petEff 로 합산. */
  if (k === "mat") return sp === "blackcat" ? .03 * L : 0;
  /* 베스피넬: 출정 시 요새 철광석. js/pet/effect.js 와 맞춤. */
  if (k === "xore") return sp === "vespinel" ? .03 * L : 0;
  /* 고양이 자연 회복. js/pet/effect.js 와 동일(3→1, 5→2). */
  if (k === "heal") return sp === "cat" ? (L >= 5 ? 2 : L >= 3 ? 1 : 0) : 0;
  /* 전투력·장기 토벌. js/pet/effect.js 와 맞춤. */
  if (k === "pw") return sp === "fox" || sp === "dragon" ? 3 * L : sp === "hope" ? 2 * L : 0;
  if (k === "pwp") return sp === "olberssnake" && (Number(c && c.dz) || 0) >= 60 ? .01 * L : 0;
  if (k === "lh") return sp === "turtle" || sp === "dragon" || sp === "reindeer" ? .02 * L : 0;
  if (k === "lhmat") return sp === "reindeer" ? .1 * L : 0;
  /* 앤티크돌 Type-A: 원정 특별(50%) 아이템 확률 +3%×L. js/pet/effect.js 와 맞춤. */
  if (k === "pexsp") return sp === "antiquedolla" ? .03 * L : 0;
  return 0;
}
/* 종 + 특성 + (c 있으면) 함께하기 펫 장비 peqEff.
   c 는 loadMarchBoost 가 읽은 accounts/.../c (peq 포함). 없으면 장비 0. */
function petEff(q, k, c) {
  let t = 0;
  try {
    const {petTraitEff} = require("./pet-traits");
    t = petTraitEff(q, k) || 0;
  } catch (e) { t = 0; }
  let eq = 0;
  if (c && q) {
    try {
      const {peqEff} = require("./pet-eq");
      eq = peqEff(c, q, k) || 0;
    } catch (e) { eq = 0; }
  }
  return petEffSp(q, k, c) + t + eq;
}
function hasAttr(seat, c, name) {
  if (attrsOf(c).includes(name)) return true;
  return String((seat && seat.a) || "").includes(name);
}
function armedItem(c, id) {
  if (!c || !id || !c.arm || !c.arm[id]) return false;
  return Math.max(0, Number((c.inv || {})[id]) || 0) > 0;
}
function armedCharm(c) {
  return armedItem(c, "charm");
}
const PET_XP_RUN = 1;
const PET_DROP_X = .02;
/* 이벤트 알 창. data/event/seasons.js → event-seasons.js (predeploy). HANDOFF.md §8. */
const {PET_EV, PET_EV2, PET_EV3} = require("./event-seasons");
const {pickMat} = require("./drops");
const SOLO_RW_MP = .5;
/* 수집가: 출정 성공 시 이 확률로 MAT_DROP 풀에서 재료 1개(마력석 아님). */
const COLLECTOR_P = .2;
const SK_NM = {water: "정화의 물결", wind: "바람의 길잡이", dark: "그림자 계약", earth: "대지의 가호"};
const PET_XP_CAP = PET_LV[PET_LV_HARD - 1];
function petEvOn(now) {
  const t = now == null ? Date.now() : now;
  return t >= PET_EV.from && t < PET_EV.to;
}
function petEv2On(now) {
  const t = now == null ? Date.now() : now;
  return t >= PET_EV2.from && t < PET_EV2.to;
}
function petEv3On(now) {
  const t = now == null ? Date.now() : now;
  return t >= PET_EV3.from && t < PET_EV3.to;
}

/* 클라 today() 와 같은 날짜 문자열. 서버는 KST(+9) 기준. */
function todayStr(now) {
  const d = new Date((now == null ? Date.now() : now) + 9 * 3600000);
  return d.getUTCFullYear() + "-" + String(d.getUTCMonth() + 1).padStart(2, "0") + "-" + String(d.getUTCDate()).padStart(2, "0");
}
/* 무기 더미 표. 클라 settle fx.wp 와 동일. */
const WP_PILE = [
  ["칼", {ex: 10}], ["총", {gd: 20}], ["낫", {ex: 15}], ["방패", {dz: -8}],
  ["오브", {dz: -5}], ["완드", {ex: 12}], ["스태프", {mm: 1}]
];
function wpPile(wpIdx) {
  const i = Number(wpIdx);
  if (i >= 0 && i < WP_PILE.length) return WP_PILE[i];
  return ["맨손", {gd: 10}];
}
/* gain() 절망 보정. */
function gainDzMod(dz, seat, c, boost) {
  let d = dz;
  const who = {t: (seat && seat.t) || (c && c.t) || ""};
  const fx = traitFx(who);
  if (c && c.fall && d < 0) d = 0;
  if (d > 0 && traitIs(who, "cool")) d *= fx.dzUpMul || 1;
  if (d < 0 && traitIs(who, "sunny")) d *= fx.dzDownMul || 1;
  if (d > 0) {
    d *= 1 - .04 * rnLv(c && c.rn, "calm");
    if ((boost && boost.wfl || 0) >= 3) d *= 1 - WF_CALM;
    /* 종·특성·장비 희귀 dz(peqEff, pp). c 넘겨야 장비 반영. */
    d *= 1 - petEff(petCur(c), "dz", c);
  }
  if (d > 0 && hasAttr(seat, c, "물")) d = Math.max(1, Math.round(d * .75));
  else d = Math.round(d);
  return d;
}
/* gain() 경험 보정과 맞춤(지혜·끈기·타락·후유증·바람). 무기 더미·사이드 경험용. */
function gainExMod(ex, seat, c, now) {
  if (!(ex > 0)) return 0;
  let e = ex;
  e *= 1 + .04 * rnLv(c && c.rn, "wis");
  if (traitIs({t: (seat && seat.t) || (c && c.t) || ""}, "grit")) e *= traitFx({t: (seat && seat.t) || (c && c.t) || ""}).exMul || 1.15;
  if (c && c.fall) e = 0;
  const t = now == null ? Date.now() : now;
  if (e > 0 && c && Number(c.scar) > t) e *= .5;
  if (hasAttr(seat, c, "바람")) e = Math.round(e * 1.15);
  else e = Math.round(e);
  return Math.max(0, e);
}

/* 출정 부가 전체. 클라 settle 과 맞춤.
   fx·절망 + 깃발/지도/스킬 소모 + 펫 XP·알 + 수집가(재료 id)·까마귀/고독 마력석.
   rand 는 출정·uid 시드(재시도 동일). */
function marchSide(r, seat, c, boost, rand, now) {
  seat = seat || {};
  c = c || {};
  boost = boost || {};
  const roll = typeof rand === "function" ? rand : Math.random;
  const fx = (r && r.fx) || {};
  let mm = Math.max(0, Math.floor(Number(fx.mm) || 0));
  const gi = Math.max(0, Math.floor(Number(fx.gi) || 0));
  const tc = Math.max(0, Math.floor(Number(fx.tc) || 0));
  const rb = fx.rb ? 1 : 0;
  const wa = fx.wa ? 1 : 0;
  const titleWho = {t: seat.t || c.t || ""};
  const myFx = traitFx(titleWho);
  /* 수호: 파티에 한 명이라도 있으면 전원 오르는 절망도 -guardDz(중첩 없음). */
  const gdGuard = traitPartyHas((r && r.pl) || {}, "guard") ? ((traitById("guard").fx || {}).guardDz || 3) : 0;
  const wp = seat.w != null ? Number(seat.w) : Number(c.wp);
  const msk = Array.isArray(seat.sk) ? seat.sk.filter(id => SK_NM[id]) : [];
  /* 대지의 가호: 착용 장비 이득만 ×2 (방패·총 알·완드·오브 재료+ 등). 낫 절망·총 재료−·오브 경험−는 ×1. */
  const wMul = msk.includes("earth") ? 2 : 1;
  const sc = wp === 2 ? SCY_DZ : 0;
  /* 방패 파티: 좌석 w===3 의 wu 합(대지가호면 ×2). 자기 자리 wu 없으면 계정 wl.w3 로 보완. */
  let shLv = 0;
  Object.values((r && r.pl) || {}).forEach(p => {
    if (p && Number(p.w) === 3) {
      const mul = Array.isArray(p.sk) && p.sk.includes("earth") ? 2 : 1;
      shLv += Math.max(0, Math.floor(Number(p.wu) || 0)) * mul;
    }
  });
  if (wp === 3 && (seat.wu == null || seat.wu === "")) {
    shLv += Math.max(0, Math.floor(Number((c.wl && c.wl.w3) || 0) || 0)) * wMul;
  }
  const shPct = shLv * SHIELD_DZ;
  const dkz = msk.includes("dark") ? 6 : 0;
  const wtz = r && r.wsk ? 10 : 0;
  const village = seat.v || c.v || "";
  const vDz = VL_DZ[village] != null ? VL_DZ[village] : 0;
  const water = hasAttr(seat, c, "물");
  const charm = armedCharm(c);
  /* 좌석에 깃발·지도가 찍혀 있으면 소모(시뮬에 이미 반영됨). 인벤이 없으면 장착만 해제. */
  const flag = seat.f ? 1 : 0;
  const map = seat.m ? 1 : 0;
  let raw;
  if (r && r.ok) {
    raw = Math.max(0, (Number(r.ev) || 0) + vDz + (Number(r.total) || 0) * 3 - gdGuard + sc - wtz + dkz);
  } else {
    /* 방패 옛 실패 절망 12 삭제. 실패도 파티 방패 %만. */
    raw = Math.max(0, 25 - gdGuard + sc - wtz + dkz);
  }
  if (shPct > 0 && raw > 0) raw = Math.round(raw * (1 - Math.min(1, shPct)));
  if (charm && raw > 0) raw = raw * (water ? 2 / 3 : .5);
  /* 상처 입은 마음: 혼자 출정일 때만 오르는(양수) 절망 ×soloDzMul. */
  const soloWound = traitIs(titleWho, "wounded") && !!(r && r.solo);
  const woundMul = myFx.soloDzMul || 1.1;
  const woundDz = d => (soloWound && d > 0 ? Math.round(d * woundMul) : d);
  let dz = woundDz(gainDzMod(raw, seat, c, boost));
  let gAdd = 0, exAdd = 0;
  let wpn = "", wpOn = 0, dh = 0;
  if (fx.wp) {
    const pile = wpPile(wp);
    wpn = pile[0];
    wpOn = 1;
    const e = pile[1] || {};
    if (e.gd) gAdd += Math.round(Number(e.gd) || 0);
    if (e.mm) mm += Math.max(0, Math.floor(Number(e.mm) || 0));
    if (e.ex) exAdd += gainExMod(Number(e.ex) || 0, seat, c, now);
    if (e.dz) dz += woundDz(gainDzMod(Number(e.dz) || 0, seat, c, boost));
  }
  if (fx.dh && (Number(seat.dz) || 0) >= 70) {
    dh = Math.round(Number(fx.dh) || 0);
    dz += woundDz(gainDzMod(dh, seat, c, boost));
  }
  let petXp = 0, egg = 0, eggEv = 0, eggEv2 = 0, eggEv3 = 0, collector = "", crow = 0, soloM = 0;
  if (r && r.ok) {
    if (petCur(c)) petXp = PET_XP_RUN;
    /* 수집가: 재료 id 문자열. xpay 가 inv 에 1개 넣고, 클라는 안내만. */
    if (traitIs(titleWho, "collector") && roll() < (myFx.matP != null ? myFx.matP : COLLECTOR_P)) collector = pickMat(roll);
    /* 종·특성·장비 희귀 mana(pp). c 넘겨야 장비 반영. */
    const manaP = petEff(petCur(c), "mana", c);
    if (manaP && roll() < manaP) { mm++; crow = 1; }
    if (r.solo && roll() < SOLO_RW_MP) { mm++; soloM = 1; }
    /* 알·이벤트 알: 기본 PET_DROP_X, 행운 eggP, 총 장착 시 +강화×GUN_EGG(대지가호 ×wMul). 종류마다 독립. 클라 petDrop 과 맞춤.
       강화는 좌석 wu 우선(참가 시점), 없으면 계정 wl.w1. */
    const gunLv = wp === 1
      ? (seat.wu != null && seat.wu !== ""
        ? Math.max(0, Math.floor(Number(seat.wu) || 0))
        : Math.max(0, Number((c.wl && c.wl.w1) || 0) || 0))
      : 0;
    const eggP = Math.min(1, PET_DROP_X + (traitIs(titleWho, "luck") ? (myFx.eggP || 0) : 0) + gunLv * GUN_EGG * wMul);
    if (roll() < eggP) egg = 1;
    if (petEvOn(now) && roll() < eggP) eggEv = 1;
    if (petEv2On(now) && roll() < eggP) eggEv2 = 1;
    if (petEv3On(now) && roll() < eggP) eggEv3 = 1;
  }
  return {
    dz, mm, gi, tc, charm: charm ? 1 : 0,
    rb, wa, wp: wpOn, wpn, dh, gAdd, exAdd,
    flag, map, sk: msk, skNm: msk.map(id => SK_NM[id]),
    petXp, egg, eggEv, eggEv2, eggEv3, collector, crow, soloM
  };
}

function disSlot(t) {
  return Math.floor((t / 3600000 + 9) / 6);
}
function disInfo(sl) {
  const id = "d" + sl;
  const g = rng(hs32(id));
  const r = g();
  const v = VL[Math.floor(g() * 4)];
  const k = DIS[Math.floor(g() * DIS.length)];
  const T0 = (sl * 6 - 9) * 3600000;
  return r < DIS_P ? {id, sl, v, k, T0, T1: T0 + DIS_MS} : null;
}
function disLive(now, ptsMap) {
  const t = now == null ? Date.now() : now;
  const x = disInfo(disSlot(t));
  if (!x || t < x.T0 || t >= x.T1) return null;
  const pts = Math.max(0, Number((ptsMap && ptsMap[x.id]) || 0) || 0);
  if (pts >= DIS_GOAL) return null;
  return x;
}
/* 내 마을 재해 키. 없으면 "". */
function disMine(now, village, ptsMap) {
  const x = disLive(now, ptsMap);
  return x && x.v === village ? x.k : "";
}

function wfLvOf(d) {
  if (!d || !(Number(d.sum) >= 0)) return 0;
  let l = 0;
  for (const T of WF_LV) {
    if (d.sum < T || !VL.every(k => (d.v[k] || 0) >= T * WF_SHARE)) break;
    l++;
  }
  return l;
}
function wfPack(wf) {
  if (!wf || typeof wf.sum !== "number") return null;
  return {
    sum: Number(wf.sum) || 0,
    v: {A: Number(wf.A) || 0, B: Number(wf.B) || 0, C: Number(wf.C) || 0, D: Number(wf.D) || 0}
  };
}
function wfLvFrom(pack, wfl) {
  const live = pack ? wfLvOf(pack) : 0;
  if (pack && Number(pack.sum) > 0) return live;
  return Math.max(live, Math.max(0, Math.floor(Number(wfl) || 0)));
}

function rnLv(rn, k) {
  if (!rn || typeof rn !== "object") return 0;
  return Math.min(RN_MAX, Math.max(0, Math.floor(Number(rn[k]) || 0)));
}
function attrsOf(c) {
  const a = c && c.a;
  if (Array.isArray(a)) return a;
  if (typeof a === "string") return a ? [a] : [];
  return [];
}

/* seat + account c + 공유 캐시 → {gMul, exMul}. */
function marchMuls(seat, c, shared) {
  const village = (seat && seat.v) || (c && c.v) || "";
  const dis = shared.disMine[village] != null
    ? shared.disMine[village]
    : disMine(shared.now, village, shared.drPts);
  shared.disMine[village] = dis;

  const quake = dis === "quake";
  const workshop = quake ? 0 : (shared.fac[village + "/workshop"] || 0);
  const drill = quake ? 0 : (shared.fac[village + "/drill"] || 0);
  const q = petCur(c);
  const wp = seat && seat.w != null ? Number(seat.w) : Number(c && c.wp);
  const wand = wp === 5;
  const orb = wp === 4;
  const wMul = Array.isArray(seat && seat.sk) && seat.sk.includes("earth") ? 2 : 1;
  const wfl = wfLvFrom(shared.wf, c && c.wfl);
  const who = {t: (seat && seat.t) || (c && c.t) || ""};
  const luck = rnLv(c && c.rn, "luck");
  const wis = rnLv(c && c.rn, "wis");

  let gMul = 1;
  gMul *= 1 + .05 * workshop;
  if (dis === "eclipse") gMul *= .7;
  gMul *= 1 + .05 * luck;
  if (wfl >= 2) gMul *= 1 + WF_GOLD;
  /* 종·특성·햇살향 포푸리(peqEff gd). 함께하기 펫만. */
  gMul *= 1 + petEff(q, "gd", c);

  let exMul = 1;
  if (wand) {
    const wandLv = Number(seat && seat.w) === 5 && seat.wu != null
      ? Math.max(0, Math.floor(Number(seat.wu) || 0))
      : Math.max(0, Math.floor(Number((c && c.wl && c.wl.w5) || 0) || 0));
    exMul *= 1 + wandLv * WAND_EX * wMul;
  }
  if (orb) exMul *= 1 - ORB_EX;
  exMul *= 1 + .03 * drill;
  if (wfl >= 1) exMul *= 1 + WF_EXP;
  /* 종·특성·나비날개 리본(peqEff ex). 함께하기 펫만. */
  exMul *= 1 + petEff(q, "ex", c);
  if (dis === "storm") exMul *= .8;
  /* gain() 경험 보너스와 맞춤: 지혜·끈기·바람 + 타락 0·후유증 ×0.5. c 는 loadMarchBoost 가 이미 읽음(추가 조회 없음). */
  exMul *= 1 + .04 * wis;
  if (traitIs(who, "grit")) exMul *= traitFx(who).exMul || 1.15;
  if (attrsOf(c).includes("바람") || String((seat && seat.a) || "").includes("바람")) exMul *= 1.15;
  if (c && c.fall) exMul = 0;
  else if (c && Number(c.scar) > (shared.now || Date.now())) exMul *= .5;

  return {gMul, exMul, dis, workshop, drill, wfl, wand, orb};
}

async function ensureShared(db, cache, now) {
  if (cache.ready) return cache;
  cache.now = now;
  cache.fac = cache.fac || {};
  cache.disMine = cache.disMine || {};
  cache.drPts = cache.drPts || {};
  cache.wf = cache.wf || null;
  cache.vfacLoaded = cache.vfacLoaded || {};

  const x = disInfo(disSlot(now));
  if (x) {
    try {
      const sn = await db.ref("tally/dr/" + x.id).get();
      const p = sn.exists() ? sn.val() : null;
      if (p && p.pts != null) cache.drPts[x.id] = Math.max(0, Number(p.pts) || 0);
    } catch (e) { /* ignore */ }
  }
  try {
    const sn = await db.ref("tally/wf").get();
    cache.wf = wfPack(sn.exists() ? sn.val() : null);
  } catch (e) { cache.wf = null; }

  cache.ready = true;
  return cache;
}

async function loadFacKeys(db, cache, village) {
  if (!village || !VL.includes(village)) return;
  if (cache.vfacLoaded[village]) return;
  cache.vfacLoaded[village] = 1;
  /* spring: 자연 회복(healAmt). workshop/drill: 출정 배수. */
  for (const k of ["workshop", "drill", "spring"]) {
    try {
      const sn = await db.ref("vfac/" + village + "/" + k).get();
      cache.fac[village + "/" + k] = facLvFromRec(sn.exists() ? sn.val() : null);
    } catch (e) {
      cache.fac[village + "/" + k] = 0;
    }
  }
}

/* db·uid·좌석·now·공유캐시 → {gMul, exMul, c, ...}. 실패 시 배수 1.
   c 는 이 참가자당 한 번만 GET 한다. grantMarchCore → applyMarchPay 에 넘겨
   지급 트랜잭션 전에 마을 시설·전투력을 미리 읽는 데 쓴다. */
async function loadMarchBoost(db, uid, seat, now, cache) {
  const shared = await ensureShared(db, cache || {}, now == null ? Date.now() : now);
  let c = null;
  try {
    const sn = await accRef(db, "accounts/" + uid + "/c").get();
    c = sn.exists() ? sn.val() : null;
  } catch (e) { c = null; }
  const village = (seat && seat.v) || (c && c.v) || "";
  await loadFacKeys(db, shared, village);
  const muls = marchMuls(seat || {}, c || {}, shared);
  muls.c = c || {};
  return muls;
}

/* 자연 회복. data/game.js HEAL_MS·HEAL_DZ, js/common/formula.js healAmt 와 맞춤.
   마인 저주(witchCurse)는 서버에 명단이 없어 생략(회복을 덜 잡아 타락이 살짝 유리하게 남음). */
const HEAL_MS = 600000;
const HEAL_DZ = 10;
function dzFloorOf(c, now) {
  if (!c || !c.dzFloor || typeof c.dzFloor !== "object") return 0;
  const day = todayStr(now);
  if (String(c.dzFloor.day || "") !== day) return 0;
  return Math.max(0, Math.min(100, Number(c.dzFloor.v) || 0));
}
function healAmtOf(c, springLv, disKey) {
  /* 종(고양이)·특성·잔물결 케이프(peqEff heal). c 넘겨야 장비 반영. */
  const h = HEAL_DZ + Math.max(0, Math.floor(Number(springLv) || 0)) + petEff(petCur(c), "heal", c);
  const f = disKey === "flood" ? .5 : 1;
  return f < 1 ? Math.ceil(h * f) : h;
}
/* 미저장 자연 회복을 서버 절망에 먼저 반영. 탭 숨김 중 saveCloud 가 막혀도
   applyMarchPay 가 옛 절망으로 100·타락 판정하지 않게 한다. seatDz(참가 시점)는 상한. */
function applyPendingHeal(curDz, c, springLv, disKey, now) {
  const t = now == null ? Date.now() : now;
  const floor = dzFloorOf(c, t);
  let dz = Math.max(floor, Math.min(100, Number(curDz) || 0));
  const dzT0 = Number(c && c.dzT) || t;
  if (!c || c.fall || c.healOff) return {dz, dzT: dzT0, ticks: 0};
  const ticks = Math.max(0, Math.floor((t - dzT0) / HEAL_MS));
  const amt = healAmtOf(c, springLv, disKey);
  if (!(ticks > 0) || !(dz > 0) || !(amt > 0)) return {dz, dzT: dzT0, ticks: 0};
  dz = Math.max(floor, dz - amt * ticks);
  return {dz, dzT: dzT0 + ticks * HEAL_MS, ticks};
}
/* 계정 c + 마을 샘/재해 → 출정 절망 가산 직전 기준값.
   cHint: loadMarchBoost 가 이미 읽은 c. 있으면 재 GET 하지 않는다.
   (평시 자연 회복은 클라 권위. 탭 숨김으로 미저장일 때 서버가 dzT·healOff·샘·펫heal 로
    미저장 틱을 흉내 낸다. 그 칸이 cHint 에 있으면 충분하고, curDz 는 호출측이 신선 GET.)
   cache: 출정 단위 공용(ensureShared·시설). 참가자마다 새로 만들지 않게 넘긴다. */
async function resolveMarchStartDz(db, uid, curDz, seatDz, now, cache, cHint) {
  const t = now == null ? Date.now() : now;
  let c = cHint && typeof cHint === "object" ? cHint : null;
  if (!c) {
    try {
      const sn = await accRef(db, "accounts/" + uid + "/c").get();
      c = sn.exists() ? sn.val() : null;
    } catch (e) { c = null; }
  }
  const shared = await ensureShared(db, cache || {}, t);
  await loadFacKeys(db, shared, (c && c.v) || "");
  return marchStartDz(curDz, c, seatDz, t, shared);
}
/* resolveMarchStartDz 의 계산부. shared 는 ensureShared·loadFacKeys 를 마친 캐시. */
function marchStartDz(curDz, c, seatDz, t, shared) {
  const village = (c && c.v) || "";
  const spring = village ? (shared.fac[village + "/spring"] || 0) : 0;
  const dis = village
    ? (shared.disMine[village] != null ? shared.disMine[village] : disMine(t, village, shared.drPts))
    : "";
  if (village) shared.disMine[village] = dis;
  const healed = applyPendingHeal(curDz, c || {}, spring, dis, t);
  let dz = healed.dz;
  if (seatDz != null && isFinite(Number(seatDz))) {
    dz = Math.min(dz, Math.max(0, Math.min(100, Number(seatDz))));
  }
  return {dz, dzT: healed.dzT, ticks: healed.ticks, floor: dzFloorOf(c, t)};
}

module.exports = {
  FAC_LV, WF_LV, WF_SHARE, WF_EXP, WF_GOLD, WF_CALM, WAND_EX, SCY_DZ, GUN_EGG, GUN_ITM, SHIELD_DZ, ORB_ITM, ORB_EX, PET_LV, PET_LV_DEF, PET_LV_HARD, PET_EFF_LV, PET_XP_RUN, PET_DROP_X, PET_XP_CAP,
  DIS_GOAL, VL_DZ, WP_PILE, SK_NM, SOLO_RW_MP, COLLECTOR_P, HEAL_MS, HEAL_DZ,
  facLvOf, facLvFromRec, petLv, petLvCap, petXpCap, petEffLv, petCur, petEff, petEffSp, armedCharm, armedItem, hasAttr, todayStr, wpPile, gainDzMod, gainExMod, petEvOn, petEv2On, petEv3On,
  disSlot, disInfo, disLive, disMine, wfLvOf, wfPack, wfLvFrom, rnLv, dzFloorOf, healAmtOf, applyPendingHeal, resolveMarchStartDz, marchStartDz,
  marchMuls, marchSide, loadMarchBoost, ensureShared, loadFacKeys
};
