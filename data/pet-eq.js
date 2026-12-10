/* 사역마 장비 카탈로그(웹).
   · 서버 미러: functions/account/pet-eq.js. 숫자·코드·식 변경 시 양쪽 맞춘 뒤 Functions 배포.
   · 인스턴스 저장: C.peq[eqId] = { id, bc, en, ss?, hue, sat, ts }. 형태는 models/pet-eq.js.
   · 이름·설명·기본/특수 식은 여기(+서버 표). DB에는 bc·en·ss 코드·tint·ts 만.
   · 기본 스탯: a + b*en (en = 강화 단계). 단위 unit: "pct"|"pp"|"n".
   · 특수 스탯: +5 강화 시 1~16 코드 부여. 값 = base + slope*max(0,en-5).
   · 착용: pets[i].eq = eqId. 부분 PATCH만 (c/peq/{id}/… · c/pets/{i}/eq). */
const PET_EQ_RARE = {1: "일반", 2: "희귀", 3: "전설"};
/* 강화 상한(+10). 특수 스탯 해금은 +5. */
const PET_EQ_EN_MAX = 10;
const PET_EQ_SS_LV = 5;
/* 네로 작업실 제작 재료(장비 공통). 밤하늘천(ncloth)은 공방 r_ncloth·마수의 파편 10.
   밤하늘천 하루 3회: c/ncN·c/ncD · ncdaily/{ymd}/{uid} · rfReset. */
const PET_EQ_NEED = {mana: 50, whet: 30, m_ore: 20, ncloth: 10};
/* 강화 1회 재료(현재 en → en+1). 성공·실패 모두 소모. */
const PET_EQ_EN_NEED = {mana: 25, whet: 15, m_ore: 10, m_abyss: 10};
const PET_EQ_ORDER = ["ribbon", "potpourri", "harness", "scarf", "cape"];

/* 장비 그림: assets/equipments/{img}.png. 바꾸면 PET_EQ_IMG_V 를 올린다. */
const PET_EQ_IMG_V = 1;
/* bc → { nm, desc, rare, eff, lab, a, b, unit, icon, img }
   val = a + b*en. unit pct=% · pp=%p · n=가산. img 없으면 icon 이모지. */
const PET_EQ = {
  ribbon: {
    nm: "나비날개 리본",
    desc: "화려한 날개가 사역마의 움직임에 따라 팔랑인다. 사역마와 함께할 때 경험치 습득량이 오른다.",
    rare: 1,
    eff: "ex",
    lab: "경험치 습득량 상승",
    a: 5,
    b: 1,
    unit: "pct",
    icon: "🎀",
    img: "p_butterfly_wing_ribbon"
  },
  potpourri: {
    nm: "햇살향 포푸리",
    desc: "포곤포곤한 햇살 향이 난다. 골드를 더 쉽게 벌 수 있다.",
    rare: 1,
    eff: "gd",
    lab: "골드 획득량 상승",
    a: 5,
    b: 1,
    unit: "pct",
    icon: "🌤️",
    img: "p_sun_kissed_potpourri"
  },
  harness: {
    nm: "밤빛 하네스",
    desc: "짙고 어두운 빛의 하네스. 사역마가 전투를 잘 돕게 된다.",
    rare: 1,
    eff: "pw",
    lab: "전투력 증가",
    a: 10,
    b: 2,
    unit: "n",
    icon: "🌿",
    img: "p_night_harness"
  },
  scarf: {
    nm: "새벽빛 스카프",
    desc: "새벽 별이 아롱거리는 스카프. 먼 곳에 갈 때 응원할 수 있다.",
    rare: 1,
    eff: "pexmat",
    lab: "사역마 출정 재료 획득량 증가",
    a: 5,
    b: 1,
    unit: "pp",
    icon: "🧣",
    img: "p_dawn_scarf"
  },
  cape: {
    nm: "잔물결 케이프",
    desc: "잔물결처럼 출렁이는 케이프. 사역마를 껴안을 때 더 따듯하다고.",
    rare: 1,
    eff: "heal",
    lab: "절망도 자연회복 증가",
    a: 1,
    b: 0.5,
    unit: "n",
    icon: "🧥",
    img: "p_ripple_cloak"
  }
};
function peqImgSrc(bc) {
  const d = PET_EQ[bc];
  if (!d || !d.img) return "";
  return "/assets/equipments/" + d.img + ".png?v=" + PET_EQ_IMG_V;
}

/* [코드, 효과키, 이름, en=5 취득, 상승(en-5당), 단위]
   단위 pp=%p(효과 /100), pct=표시 %, n=가산. */
const PET_EQ_SS = [
  [1, "ex", "출정 경험치", 1, 1, "pp"],
  [2, "gd", "출정 골드", 1, 1, "pp"],
  [3, "heal", "자연 회복", 1, 0.5, "n"],
  [4, "dz", "절망도 감소", 1, 0.5, "n"],
  [5, "pw", "전투력", 5, 2, "n"],
  [6, "lh", "장기 토벌 성공률", 2, 0.5, "n"],
  [7, "gift", "친구 선물 효과", 10, 0.5, "pp"],
  [8, "shop", "상점 가격 할인", 2, 2, "pp"],
  [9, "trial", "재계약 시험 판정", 1, 1, "pp"],
  [10, "mana", "마력석 획득률", 5, 0.5, "pp"],
  [11, "up", "무기 강화 성공률", 10, 1, "pct"],
  [12, "res", "공명 시 절망도 감소", 5, 0.5, "pp"],
  [13, "mat", "공방 재료 획득률", 2, 0.5, "pp"],
  [14, "boss", "보스 레이드 피해", 3, 0.5, "pp"],
  [15, "raid", "타락 레이드 피해", 3, 0.5, "pp"],
  [16, "wave", "몬스터 웨이브 피해", 3, 0.5, "pp"]
];
const PET_EQ_SSM = Object.fromEntries(PET_EQ_SS.map(t => [t[0], t]));

function peqFmt(raw, unit, eff) {
  const n = Number(raw);
  if (!isFinite(n)) return "";
  const shown = Math.round(n * 100) / 100;
  let suf = "";
  if (unit === "pp") suf = "%p";
  else if (unit === "pct") suf = "%";
  else if (eff === "trial") suf = "%p";
  else if (eff === "up") suf = "%";
  return shown + suf;
}

function peqEnClamp(en) {
  return Math.min(PET_EQ_EN_MAX, Math.max(0, Math.floor(Number(en) || 0)));
}
/* 현재 en 에서 다음 단계로 갈 성공 확률(0~1).
   Excel: IF(n<=1,1, IF(n<10, ROUND(0.08+0.96/(1+EXP(0.65*(n-5))),3), IF(n=10,0.1, …))) */
function peqEnRate(en) {
  const n = Math.max(0, Math.floor(Number(en) || 0));
  if (n <= 1) return 1;
  if (n < 10) return Math.round((0.08 + 0.96 / (1 + Math.exp(0.65 * (n - 5)))) * 1000) / 1000;
  if (n === 10) return 0.1;
  return Math.round(0.05 * Math.pow(0.447, n - 11) * 10000) / 10000;
}
function peqEnRatePct(en) {
  return Math.round(peqEnRate(en) * 1000) / 10;
}
function peqCanEnhanceMats() {
  if (typeof PET_EQ_EN_NEED === "undefined") return false;
  return Object.keys(PET_EQ_EN_NEED).every(id => peqHave(id) >= PET_EQ_EN_NEED[id]);
}
/* +5 도달 시 특수 스탯 코드 1회 부여. */
function peqRollSs(rand) {
  const R = typeof rand === "function" ? rand : Math.random;
  const codes = typeof PET_EQ_SS !== "undefined" ? PET_EQ_SS.map(t => t[0]) : [];
  if (!codes.length) return null;
  return codes[Math.floor(R() * codes.length)] || null;
}
/* 기본 스탯 표시용 숫자(단위 붙이기 전). */
function peqBaseRaw(bc, en) {
  const d = PET_EQ[bc];
  if (!d) return 0;
  const e = peqEnClamp(en);
  return Number(d.a) + Number(d.b) * e;
}
/* 효과에 넣는 값. pp 는 /100, pct·n 은 그대로(pct는 호출측에서 % 해석). */
function peqBaseVal(bc, en) {
  const d = PET_EQ[bc];
  if (!d) return 0;
  const raw = peqBaseRaw(bc, en);
  return d.unit === "pp" ? raw / 100 : raw;
}
function peqBaseTxt(bc, en) {
  const d = PET_EQ[bc];
  if (!d) return "";
  return (d.lab || d.nm) + " +" + peqFmt(peqBaseRaw(bc, en), d.unit, d.eff);
}

/* 특수 스탯: en<5 이면 0. */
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
function peqSsTxt(code, en) {
  const t = PET_EQ_SSM[code];
  if (!t) return "";
  const e = peqEnClamp(en);
  if (e < PET_EQ_SS_LV) return t[2] + " (미해금)";
  return t[2] + " +" + peqFmt(peqSsRaw(code, en), t[5], t[1]);
}

/* 인스턴스 id 생성. 펫 id(p…)와 구분해 e 접두. */
function peqNewId() {
  return "e" + Date.now().toString(36) + Math.floor(Math.random() * 36).toString(36);
}
/* 제작 시 색·채도. hue 0~359, sat 0.45~1.25. */
function peqRollTint(rand) {
  const R = typeof rand === "function" ? rand : Math.random;
  return {
    hue: Math.floor(R() * 360),
    sat: Math.round((0.45 + R() * 0.8) * 100) / 100
  };
}
function peqTintStyle(hue, sat) {
  const h = Number(hue) || 0;
  const s = sat == null ? 1 : Number(sat);
  return "filter:hue-rotate(" + h + "deg) saturate(" + s + ")";
}
/* 제작 직후 인스턴스 뼈대(클라·서버 공통 형태). hue/sat 은 호출측에서 넣는다. */
function peqMake(bc, hue, sat) {
  const id = peqNewId();
  return {
    id,
    bc: String(bc || ""),
    en: 0,
    hue: Number(hue) || 0,
    sat: sat == null ? 1 : Number(sat),
    ts: Date.now()
  };
}
function peqHave(id) {
  return Math.max(0, Math.floor(Number((C && C.inv && C.inv[id]) || 0)));
}
function peqCanCraft() {
  if (typeof PET_EQ_NEED === "undefined") return false;
  return Object.keys(PET_EQ_NEED).every(id => peqHave(id) >= PET_EQ_NEED[id]);
}
/* 착용 중인지: pets 스캔. */
function peqWornBy(eqId, pets) {
  const id = String(eqId || "");
  if (!id) return null;
  const list = Array.isArray(pets) ? pets : (pets && typeof pets === "object" ? Object.values(pets) : []);
  for (let i = 0; i < list.length; i++) {
    const q = list[i];
    if (q && String(q.eq || "") === id) return q;
  }
  return null;
}
