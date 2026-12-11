/* 사역마 장비 서버 카탈로그·수치.
   · 클라 data/pet-eq.js 와 숫자·코드·식을 맞춘다. 고치면 양쪽 + Functions 배포.
   · DB 인스턴스: c/peq/{eqId} = { id, bc, en, ss?, hue, sat, ts }. 이름·식은 여기/클라 표.
   · 착용: c/pets/{i}.eq = eqId. 잎 PATCH만. peq/pets 통째 교체 금지.
   · 분해: peqdm/go → peq-dm.js applyPeqDm. 제작·강화 API는 아직 클라/준비 중. */
"use strict";

/* 강화 상한(+10). 특수 스탯 해금은 +5. data/pet-eq.js 와 동일. */
const PET_EQ_EN_MAX = 10;
const PET_EQ_SS_LV = 5;
const PET_EQ_NEED = {mana: 50, whet: 30, m_ore: 20, ncloth: 10};
const PET_EQ_EN_NEED = {mana: 25, whet: 15, m_ore: 10, m_abyss: 10};
const PET_EQ_ORDER = ["ribbon", "potpourri", "harness", "scarf", "cape"];

/* data/pet-eq.js PET_EQ 와 동일(아이콘 제외). */
const PET_EQ = {
  /* ex: 함께하기 착용 → petEff("ex")·marchMuls. unit pp(소수). */
  ribbon: {nm: "나비날개 리본", desc: "가벼운 날개 리본. 착용한 사역마와 함께할 때 경험치 습득량이 오른다.", rare: 1, eff: "ex", lab: "경험치 습득량 상승", a: 5, b: 1, unit: "pp", img: "p_butterfly_wing_ribbon"},
  /* gd: 함께하기 착용 → petEff("gd")·marchMuls gMul. unit pp(소수). */
  potpourri: {nm: "햇살향 포푸리", desc: "햇살을 가둔 향주머니. 골드 획득량이 오른다.", rare: 1, eff: "gd", lab: "골드 획득량 상승", a: 5, b: 1, unit: "pp", img: "p_sun_kissed_potpourri"},
  /* pw: 함께하기 착용 → 클라 petEff("pw")·pw(). unit n(가산). */
  harness: {nm: "밤빛 하네스", desc: "밤빛을 머금은 하네스. 전투력이 오른다.", rare: 1, eff: "pw", lab: "전투력 증가", a: 10, b: 2, unit: "n", img: "p_night_harness"},
  /* pexmat: 함께하기 펫 착용 시 다른 사역마 출정 재료 확률. pet-raid rollPexPay. */
  scarf: {nm: "새벽빛 스카프", desc: "새벽 별이 아롱거리는 스카프. 함께하는 동안, 먼 곳에 간 다른 사역마를 응원한다.", rare: 1, eff: "pexmat", lab: "함께하기 시 다른 사역마 출정 재료 확률 증가", a: 5, b: 1, unit: "pp", img: "p_dawn_scarf"},
  /* heal: 함께하기 착용 → petEff("heal")·healAmt/healAmtOf. unit n. */
  cape: {nm: "잔물결 케이프", desc: "잔물결처럼 출렁이는 케이프. 절망도 자연회복이 오른다.", rare: 1, eff: "heal", lab: "절망도 자연회복 증가", a: 1, b: 0.5, unit: "n", img: "p_ripple_cloak"}
};

/* [코드, 효과키, 이름, en=5 취득, 상승(en-5당), 단위] — data/pet-eq.js 와 동일. */
const PET_EQ_SS = [
  [1, "ex", "출정 경험치", 1, 1, "pp"],
  [2, "gd", "출정 골드", 1, 1, "pp"],
  [3, "heal", "자연 회복", 1, 0.5, "n"],
  /* dz: ×(1−값). 종·특성처럼 pp→소수. */
  [4, "dz", "절망도 감소", 1, 0.5, "pp"],
  [5, "pw", "전투력", 5, 2, "n"],
  /* lh: lhChance 가산. pp→소수. gift: rgVal ×(1+gift). */
  [6, "lh", "장기 토벌 성공률", 2, 0.5, "pp"],
  [7, "gift", "친구 선물 효과", 10, 0.5, "pp"],
  [8, "shop", "상점 가격 할인", 2, 2, "pp"],
  /* trial: 판정 가산 n. shop: pr() ×(1−shop) pp. */
  [9, "trial", "재계약 시험 판정", 1, 1, "n"],
  [10, "mana", "마력석 획득률", 5, 0.5, "pp"],
  [11, "up", "무기 강화 성공률", 10, 1, "pct"],
  /* res: 공명 절망 −가산 n. mat: MAT_DROP 확률 pp. */
  [12, "res", "공명 시 절망도 감소", 5, 0.5, "n"],
  [13, "mat", "공방 재료 획득률", 2, 0.5, "pp"],
  /* boss/raid/wave: ×(1+값) pp. 클라 피해 산식. */
  [14, "boss", "보스 레이드 피해", 3, 0.5, "pp"],
  [15, "raid", "타락 레이드 피해", 3, 0.5, "pp"],
  [16, "wave", "몬스터 웨이브 피해", 3, 0.5, "pp"]
];
const PET_EQ_SSM = Object.fromEntries(PET_EQ_SS.map(t => [t[0], t]));
const PET_EQ_SS_CODES = PET_EQ_SS.map(t => t[0]);

function peqEnClamp(en) {
  return Math.min(PET_EQ_EN_MAX, Math.max(0, Math.floor(Number(en) || 0)));
}
/* 현재 en → en+1 성공 확률(0~1). data/pet-eq.js peqEnRate 와 동일. */
function peqEnRate(en) {
  const n = Math.max(0, Math.floor(Number(en) || 0));
  if (n <= 1) return 1;
  if (n < 10) return Math.round((0.08 + 0.96 / (1 + Math.exp(0.65 * (n - 5)))) * 1000) / 1000;
  if (n === 10) return 0.1;
  return Math.round(0.05 * Math.pow(0.447, n - 11) * 10000) / 10000;
}
function peqRollSs(rand) {
  const R = typeof rand === "function" ? rand : Math.random;
  if (!PET_EQ_SS_CODES.length) return null;
  return PET_EQ_SS_CODES[Math.floor(R() * PET_EQ_SS_CODES.length)] || null;
}
function peqBaseRaw(bc, en) {
  const d = PET_EQ[bc];
  if (!d) return 0;
  const e = peqEnClamp(en);
  return Number(d.a) + Number(d.b) * e;
}
function peqBaseVal(bc, en) {
  const d = PET_EQ[bc];
  if (!d) return 0;
  const raw = peqBaseRaw(bc, en);
  return d.unit === "pp" ? raw / 100 : raw;
}
function peqSsRaw(code, en) {
  const t = PET_EQ_SSM[code];
  if (!t) return 0;
  const e = peqEnClamp(en);
  if (e < PET_EQ_SS_LV) return 0;
  return Number(t[3]) + Number(t[4]) * (e - PET_EQ_SS_LV);
}
function peqSsVal(code, en) {
  const t = PET_EQ_SSM[code];
  if (!t) return 0;
  const raw = peqSsRaw(code, en);
  return t[5] === "pp" ? raw / 100 : raw;
}

function petsList(ch) {
  const pets = ch && ch.pets;
  if (Array.isArray(pets)) return pets.filter(Boolean);
  if (pets && typeof pets === "object") return Object.keys(pets).map(k => pets[k]).filter(Boolean);
  return [];
}
function peqMap(ch) {
  const peq = ch && ch.peq;
  return peq && typeof peq === "object" ? peq : {};
}
/* 사역마 q 가 착용한 장비 인스턴스. 없으면 null. */
function peqOfPet(ch, q) {
  if (!q || !q.eq) return null;
  const e = peqMap(ch)[String(q.eq)];
  return e && typeof e === "object" ? e : null;
}
/* 효과키 k 에 대한 장비 가산(기본+특수). 착용 장비 없으면 0.
   pp→소수, pct·n 은 raw(pct는 호출측 % 해석). 함께하기 펫 q 기준.
   · ex(나비날개 리본): boost.marchMuls · 클라 petEff("ex") → 1+ex 배율.
   · gd(햇살향 포푸리): boost.marchMuls gMul · 클라 petEff("gd") → 1+gd 배율.
   · pw(밤빛 하네스): 클라 petEff("pw")→pw() 가산. 마치·엔진은 참가 시 seat.p 사용.
   · heal(잔물결 케이프): 클라 healAmt · 서버 healAmtOf(마치 절망 보정).
   · dz(희귀 +5): 클라 gain · 서버 gainDzMod → ×(1−dz). unit pp.
   · lh·gift(희귀 +5): 클라 lhChance·rgVal. unit pp.
   · shop·trial(희귀 +5): 클라 pr()·trial.js. shop=pp, trial=n.
   · mana·up(희귀 +5): mana=마치 marchSide·클라 드롭(pp), up=클라 upr(pct).
   · res·mat(희귀 +5): res=클라 공명(n), mat=클라 matGain·서버 xpay(pp).
   · boss·raid·wave(희귀 +5): 클라 피해 ×(1+값) pp.
   · pexmat(새벽빛 스카프): pet-raid rollPexPay 확률 아이템 칸만. */
function peqEff(ch, q, k) {
  const inst = peqOfPet(ch, q);
  if (!inst) return 0;
  const en = Number(inst.en) || 0;
  const bc = String(inst.bc || "");
  let n = 0;
  const d = PET_EQ[bc];
  if (d && d.eff === k) n += peqBaseVal(bc, en);
  const code = Number(inst.ss);
  if (code > 0) {
    const t = PET_EQ_SSM[code];
    if (t && t[1] === k) n += peqSsVal(code, en);
  }
  return n;
}
/* 계정 전체 착용 장비에서 효과키 합(여러 마리). */
function peqEffAll(ch, k) {
  let n = 0;
  petsList(ch).forEach(q => { n += peqEff(ch, q, k) || 0; });
  return n;
}

function peqNewId() {
  return "e" + Date.now().toString(36) + Math.floor(Math.random() * 36).toString(36);
}
function peqMake(bc, hue, sat, now) {
  const id = peqNewId();
  return {
    id,
    bc: String(bc || ""),
    en: 0,
    hue: Number(hue) || 0,
    sat: sat == null ? 1 : Number(sat),
    ts: Number(now) || Date.now()
  };
}

module.exports = {
  PET_EQ,
  PET_EQ_SS,
  PET_EQ_SSM,
  PET_EQ_SS_CODES,
  PET_EQ_EN_MAX,
  PET_EQ_SS_LV,
  PET_EQ_NEED,
  PET_EQ_EN_NEED,
  PET_EQ_ORDER,
  peqEnClamp,
  peqEnRate,
  peqRollSs,
  peqBaseRaw,
  peqBaseVal,
  peqSsRaw,
  peqSsVal,
  peqOfPet,
  peqEff,
  peqEffAll,
  peqMake,
  peqNewId,
  peqMap,
  petsList
};
