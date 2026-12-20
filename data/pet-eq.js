/* 사역마 장비 카탈로그(웹).
   · 서버 미러: functions/account/pet-eq.js. 숫자·코드·식 변경 시 양쪽 맞춘 뒤 Functions 배포.
   · 인스턴스 저장: C.peq[eqId] = { id, bc, en, ss?, hue, sat, ts }. 형태는 models/pet-eq.js.
   · 이름·설명·기본/특수 식은 여기(+서버 표). DB에는 bc·en·ss 코드·tint·ts 만.
   · 기본 스탯: a + b*en (en = 강화 단계). 단위 unit: "pct"|"pp"|"n".
   · 특수 스탯: +5 강화 시 1~16 코드 부여. 값 = base + slope*max(0,en-5).
   · 착용: pets[i].eq = eqId. peq 는 맵 잎 PATCH. pets 는 배열이라 장착 저장은 c/pets 전체 PATCH. */
const PET_EQ_RARE = {1: "일반", 2: "희귀", 3: "전설"};
/* 강화 상한(+10). 특수 스탯 해금은 +5. */
const PET_EQ_EN_MAX = 10;
const PET_EQ_SS_LV = 5;
/* 네로 작업실 제작 재료(장비 공통). 밤하늘천(ncloth)은 공방 r_ncloth·마수의 파편 10.
   밤하늘천 하루 3회: c/ncN·c/ncD(서버만) · flagIndex/ncloth/{ymd}/{uid} · rfReset. */
const PET_EQ_NEED = {mana: 50, whet: 30, m_ore: 20, ncloth: 10};
/* 강화 1회 재료(현재 en → en+1). 성공·실패 모두 소모. */
const PET_EQ_EN_NEED = {mana: 25, whet: 15, m_ore: 10, m_abyss: 10};
/* 분해 보상 밤하늘천 [[개수, 확률], …]. 서버 functions/account/peq-dm.js 와 동일. 굴림은 서버. */
const PEQ_DM_NCLOTH = [[4, .6], [5, .3], [6, .1]];
function peqDmRollNcloth(rand) {
  const R = typeof rand === "function" ? rand : Math.random;
  const roll = R();
  let acc = 0;
  for (let i = 0; i < PEQ_DM_NCLOTH.length; i++) {
    acc += PEQ_DM_NCLOTH[i][1];
    if (roll < acc) return PEQ_DM_NCLOTH[i][0];
  }
  return PEQ_DM_NCLOTH[0][0];
}
const PET_EQ_ORDER = ["ribbon", "potpourri", "harness", "scarf", "cape"];

/* 장비 그림: assets/equipments/{img}.png. 바꾸면 PET_EQ_IMG_V 를 올린다. */
const PET_EQ_IMG_V = 1;
/* bc → { nm, desc, rare, eff, lab, a, b, unit, icon, img }
   val = a + b*en. unit pct=% · pp=%p · n=가산. img 없으면 icon 이모지. */
const PET_EQ = {
  /* ex: 함께하기 펫 착용 시 경험치 배율. peqBaseVal→소수. 매지컬 마치·settle 은 petEff("ex")에 합산. */
  ribbon: {
    nm: "나비날개 리본",
    desc: "화려한 날개가 사역마의 움직임에 따라 팔랑인다. 사역마와 함께할 때 경험치 습득량이 오른다.",
    rare: 1,
    eff: "ex",
    lab: "경험치 습득량 상승",
    a: 5,
    b: 1,
    unit: "pp",
    icon: "🎀",
    img: "p_butterfly_wing_ribbon"
  },
  /* gd: 함께하기 착용 시 골드 배율. peqBaseVal→소수. 마치·settle 은 petEff("gd")에 합산. */
  potpourri: {
    nm: "햇살향 포푸리",
    desc: "포곤포곤한 햇살 향이 난다. 골드를 더 쉽게 벌 수 있다.",
    rare: 1,
    eff: "gd",
    lab: "골드 획득량 상승",
    a: 5,
    b: 1,
    unit: "pp",
    icon: "🌤️",
    img: "p_sun_kissed_potpourri"
  },
  /* pw: 함께하기 착용 시 전투력 가산(n). formula.js pw() → petEff("pw"). 마치 seat.p는 참가 순간 클라 pw(). */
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
  /* pexmat: 이 장비를 입은 애와 함께하기일 때, 출정 나간 다른 사역마의
     재료 획득 확률 +a%p(+en마다 +b%p). 서버 pet-raid.js rollPexPay. */
  scarf: {
    nm: "새벽빛 스카프",
    desc: "새벽 별이 아롱거리는 스카프. 함께하는 동안, 먼 곳에 간 다른 사역마를 응원한다.",
    rare: 1,
    eff: "pexmat",
    lab: "함께하기 시 다른 사역마 출정 재료 확률 증가",
    a: 5,
    b: 1,
    unit: "pp",
    icon: "🧣",
    img: "p_dawn_scarf"
  },
  /* heal: 함께하기 착용 시 자연 회복 가산(n). healAmt·서버 healAmtOf → petEff("heal"). */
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
  const u = "/assets/equipments/" + d.img + ".png";
  return (typeof includeRoot === "function" ? includeRoot(u) : u) + "?v=" + PET_EQ_IMG_V;
}

/* [코드, 효과키, 이름, en=5 취득, 상승(en-5당), 단위]
   단위 pp=%p(효과 /100), pct=표시 %, n=가산. */
const PET_EQ_SS = [
  [1, "ex", "출정 경험치", 1, 1, "pp"],
  [2, "gd", "출정 골드", 1, 1, "pp"],
  [3, "heal", "자연 회복", 1, 0.5, "n"],
  /* dz: 오르는 절망 ×(1−값). 종·특성과 같이 pp→소수. (옛 unit n 은 1−1=0 버그) */
  [4, "dz", "절망도 감소", 1, 0.5, "pp"],
  [5, "pw", "전투력", 5, 2, "n"],
  /* lh: lhChance 에 가산(소수). 종·특성처럼 pp. (옛 n 이면 +2 로 확률 붕괴) */
  [6, "lh", "장기 토벌 성공률", 2, 0.5, "pp"],
  [7, "gift", "친구 선물 효과", 10, 0.5, "pp"],
  [8, "shop", "상점 가격 할인", 2, 2, "pp"],
  /* trial: T.cd 에 가산(올빼미·특성과 같이 n). pp 면 0.01 만 더해져 무의미. */
  [9, "trial", "재계약 시험 판정", 1, 1, "n"],
  /* mana: Math.random()<값 (pp→소수). up: upr()에 %p 가산(pct raw). */
  [10, "mana", "마력석 획득률", 5, 0.5, "pp"],
  [11, "up", "무기 강화 성공률", 10, 1, "pct"],
  /* res: 공명 절망 하락 가산(올빼미식 n). pp면 0.05만 더해짐. mat: 드롭 확률 pp. */
  [12, "res", "공명 시 절망도 감소", 5, 0.5, "n"],
  [13, "mat", "공방 재료 획득률", 2, 0.5, "pp"],
  /* boss/raid/wave: 피해 ×(1+값). pp→소수. 클라 boss.js·corruption·wave. */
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
/* 함께하기 펫 q 의 장비 효과(기본+특수). 서버 functions/account/pet-eq.js peqEff 와 동일.
   ch 생략 시 C(peq). ex·gd·pw·heal → petEff. */
function peqOfPet(ch, q) {
  if (!q || !q.eq) return null;
  const map = (ch && ch.peq) || (typeof C !== "undefined" && C && C.peq) || {};
  const e = map[String(q.eq)];
  return e && typeof e === "object" ? e : null;
}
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
