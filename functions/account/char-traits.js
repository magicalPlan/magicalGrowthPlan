/* 계약 특성 표(서버). data/traits.js 와 id·nm·fx 를 맞춘다.
   숫자를 고치면 클라 data/traits.js 와 함께 맞춘 뒤 Functions 배포. */
"use strict";

const TRAITS = [
  {id: "endure", i: 0, nm: "불굴", fx: {party: 1, march: 1}},
  {id: "sense", i: 1, nm: "예민함", fx: {party: 1, march: 1}},
  {id: "cool", i: 2, nm: "냉정", fx: {dzUpMul: 0.8}},
  {id: "sunny", i: 3, nm: "낙천", fx: {dzDownMul: 1.15}},
  {id: "grit", i: 4, nm: "끈기", fx: {exMul: 1.15}},
  {id: "genius", i: 5, nm: "천재", fx: {pwPct: 0.05}},
  {id: "latebloom", i: 6, nm: "대기만성", fx: {pwFlatNote: "latebloom"}},
  {id: "luck", i: 7, nm: "행운", fx: {gdMul: 1.1, eggP: 0.05}},
  {id: "collector", i: 8, nm: "수집가", fx: {matP: 0.2}},
  {id: "kind", i: 9, nm: "다정함", fx: {resSelf: 5, giftMul: 1.5}},
  {id: "alone", i: 10, nm: "고독", fx: {soloPwPct: 0.1}},
  {id: "ally", i: 11, nm: "협력자", fx: {partyPwFlat: 10, party: 1}},
  {id: "focus", i: 12, nm: "집중", fx: {tripMul: 0.95}},
  {id: "berserk", i: 13, nm: "폭주", fx: {pwPct: 0.08, pwPctDz: 60}},
  {id: "guard", i: 14, nm: "수호", fx: {guardDz: 3, party: 1}},
  {id: "healhand", i: 15, nm: "치유의 손길", fx: {resSelf: 5, resOther: 5}},
  {id: "flash", i: 16, nm: "번뜩임", fx: {flashEvP: 0.85, flashEvEx: 2, party: 1}},
  {id: "pactbless", i: 17, nm: "계약의 가호", fx: {trialAttrP: 0.1}},
  {id: "unstable", i: 18, nm: "불안정한 마력", fx: {bossSwingP: 0.2, bossSwingMin: -10, bossSwingMax: 30}},
  {id: "wounded", i: 19, nm: "상처 입은 마음", fx: {soloPwPct: 0.15, soloDzMul: 1.1}},
  {id: "awakened", i: 20, nm: "각성자", fx: {mpBonus: 2}},
  {id: "apprentice", i: 21, nm: "도제", fx: {craftDupP: 0.05}}
];

const TRAIT_BY_ID = Object.fromEntries(TRAITS.map(t => [t.id, t]));
const TRAIT_BY_NM = Object.fromEntries(TRAITS.map(t => [t.nm, t]));
const TRAIT_EV_P_BASE = 0.6;

function traitById(id) {
  return (id && TRAIT_BY_ID[id]) || null;
}
function traitByNm(nm) {
  return (nm && TRAIT_BY_NM[nm]) || null;
}
function traitOf(c) {
  return traitByNm(c && c.t);
}
function traitIs(c, idOrNm) {
  const t = traitOf(c);
  if (!t) return false;
  return t.id === idOrNm || t.nm === idOrNm;
}
function traitFx(c) {
  const t = traitOf(c);
  return t && t.fx && typeof t.fx === "object" ? t.fx : {};
}
function traitNm(idOrNm) {
  const t = traitById(idOrNm) || traitByNm(idOrNm);
  return t ? t.nm : "";
}
function traitPartyHas(ps, idOrNm) {
  const L = Array.isArray(ps) ? ps : Object.values(ps || {});
  return L.some(p => p && traitIs(p, idOrNm));
}

module.exports = {
  TRAITS,
  TRAIT_BY_ID,
  TRAIT_BY_NM,
  TRAIT_EV_P_BASE,
  traitById,
  traitByNm,
  traitOf,
  traitIs,
  traitFx,
  traitNm,
  traitPartyHas
};
