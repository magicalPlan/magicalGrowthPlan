/* 계약 특성 표.
   · 저장: C.t 에는 이름(nm)을 둔다(기존 계정·출정 스냅샷 호환).
   · id: 영문 슬러그(코드·표 매칭용). i: 고정 인덱스(TR 순서·뽑기 풀).
   · data/game.js 보다 먼저 로드. TR·TD 는 이 표에서 조립한다.
   · 효과 분기: traitIs(c,id)·traitFx(c)·traitPartyHas(ps,id). 서버는 functions/account/char-traits.js.
   사역마 특성은 data/pet-traits.js. */

/* fx 키(있을 때만):
   dzUpMul     오르는 절망 배율(냉정 0.8)
   dzDownMul   내리는 절망 배율(낙천 1.15 = 더 많이 감소)
   exMul       경험 배율
   pwPct       전투력 비율 가산(천재·폭주)
   pwFlatNote  대기만성 등 특수(코드 참고)
   gdMul       출정 골드 배율
   eggP        알 확률 가산(%p, 0.05 = +5%p)
   matP        수집가 재료 확률
   giftMul     받은 선물 효과 배율
   resSelf     공명 시 내 절망 추가 감소
   resOther    공명 시 상대 절망 추가 감소(요청 a 칸)
   soloPwPct   혼자 출정 전투력 비율
   soloDzMul   혼자 출정 오르는 절망 배율
   partyPwFlat 파티(2+) 전투력 플랫
   tripMul     장기·단서 시간 배율
   guardDz     출정 종료 파티 상승 절망 감소
   flashEvP    번뜩임 이벤트 확률
   flashEvEx   이벤트 경험 배율
   trialAttrP  시험 속성 확률 가산(%p)
   bossSwingP  보스 피해 흔들림 확률
   mpBonus     마법 횟수 가산
   craftDupP   제작 추가 획득 확률
*/
const TRAITS = [
  {id: "endure", i: 0, nm: "불굴", ds: "출정에서 파티가 처음 지는 전투를 한 번 다시 싸운다.", fx: {party: 1, march: 1}},
  {id: "sense", i: 1, nm: "예민함", ds: "출정 중 함정을 미리 알아채 피한다.", fx: {party: 1, march: 1}},
  {id: "cool", i: 2, nm: "냉정", ds: "오르는 절망도가 20% 줄어든다.", fx: {dzUpMul: 0.8}},
  {id: "sunny", i: 3, nm: "낙천", ds: "절망도가 내려갈 때 15% 더 내려간다.", fx: {dzDownMul: 1.15}},
  {id: "grit", i: 4, nm: "끈기", ds: "얻는 경험치가 15% 늘어난다.", fx: {exMul: 1.15}},
  {id: "genius", i: 5, nm: "천재", ds: "전투력 +5%.", fx: {pwPct: 0.05}},
  {id: "latebloom", i: 6, nm: "대기만성", ds: "레벨 99까지 전투력 -15. 레벨 100부터 레벨의 5분의 1만큼 끝없이 오른다(레벨 100 +20, 레벨 1000 +200).", fx: {pwFlatNote: "latebloom"}},
  {id: "luck", i: 7, nm: "행운", ds: "출정 골드 10% 증가, 알·이벤트 알 획득 확률 +5%p.", fx: {gdMul: 1.1, eggP: 0.05}},
  {id: "collector", i: 8, nm: "수집가", ds: "출정에 성공하면 20% 확률로 무작위 재료를 1개 줍는다.", fx: {matP: 0.2}},
  {id: "kind", i: 9, nm: "다정함", ds: "공명하면 내 절망도가 5 더 내려가고, 친구에게 받은 선물 효과가 50% 커진다.", fx: {resSelf: 5, giftMul: 1.5}},
  {id: "alone", i: 10, nm: "고독", ds: "혼자 출정하면 출정 전투력 +10%.", fx: {soloPwPct: 0.1}},
  {id: "ally", i: 11, nm: "협력자", ds: "2명 이상 출정하면 파티 전투력 +10.", fx: {partyPwFlat: 10, party: 1}},
  {id: "focus", i: 12, nm: "집중", ds: "장기 토벌·단서 탐색 시간이 5% 줄어든다.", fx: {tripMul: 0.95}},
  {id: "berserk", i: 13, nm: "폭주", ds: "절망도가 60 이상이면 전투력 +8%.", fx: {pwPct: 0.08, pwPctDz: 60}},
  {id: "guard", i: 14, nm: "수호", ds: "출정이 끝난 뒤 파티원 전원의 오르는 절망도가 3 줄어든다.", fx: {guardDz: 3, party: 1}},
  {id: "healhand", i: 15, nm: "치유의 손길", ds: "내가 공명하면 내 절망도와 상대의 절망도가 5 더 내려간다.", fx: {resSelf: 5, resOther: 5}},
  {id: "flash", i: 16, nm: "번뜩임", ds: "출정 중 이벤트가 더 자주 일어나고, 이벤트로 얻는 경험치가 2배가 된다.", fx: {flashEvP: 0.85, flashEvEx: 2, party: 1}},
  {id: "pactbless", i: 17, nm: "계약의 가호", ds: "재계약 시험 성공 시 새 속성 획득 확률이 10%p 늘어난다.", fx: {trialAttrP: 0.1}},
  {id: "unstable", i: 18, nm: "불안정한 마력", ds: "보스 공격 시 20% 확률로 피해가 −10%~+30% 사이에서 흔들린다.", fx: {bossSwingP: 0.2, bossSwingMin: -10, bossSwingMax: 30}},
  {id: "wounded", i: 19, nm: "상처 입은 마음", ds: "혼자 출정하면 출정 전투력 +15%. 대신 오르는 절망도가 10% 늘어난다.", fx: {soloPwPct: 0.15, soloDzMul: 1.1}},
  {id: "awakened", i: 20, nm: "각성자", ds: "사용할 수 있는 마법 횟수가 2회 늘어난다.", fx: {mpBonus: 2}},
  {id: "apprentice", i: 21, nm: "도제", ds: "제작할 때마다 5% 확률로 같은 아이템을 하나 더 얻는다.", fx: {craftDupP: 0.05}}
];

const TRAIT_BY_ID = Object.fromEntries(TRAITS.map(t => [t.id, t]));
const TRAIT_BY_NM = Object.fromEntries(TRAITS.map(t => [t.nm, t]));
const TRAIT_BY_I = Object.fromEntries(TRAITS.map(t => [t.i, t]));

/* 기존 코드 호환: 이름 목록·설명 맵. */
const TR = TRAITS.map(t => t.nm);
const TD = Object.fromEntries(TRAITS.map(t => [t.nm, t.ds]));

/** @returns {typeof TRAITS[number]|null} */
function traitById(id) {
  return (id && TRAIT_BY_ID[id]) || null;
}
/** @returns {typeof TRAITS[number]|null} */
function traitByNm(nm) {
  return (nm && TRAIT_BY_NM[nm]) || null;
}
/** @returns {typeof TRAITS[number]|null} */
function traitOf(c) {
  return traitByNm(c && c.t);
}
/** id 또는 이름으로 본인 특성 일치. */
function traitIs(c, idOrNm) {
  const t = traitOf(c);
  if (!t) return false;
  return t.id === idOrNm || t.nm === idOrNm;
}
/** 본인 특성 fx 객체(없으면 {}). */
function traitFx(c) {
  const t = traitOf(c);
  return t && t.fx && typeof t.fx === "object" ? t.fx : {};
}
/** id 또는 이름 → 표시용 nm. */
function traitNm(idOrNm) {
  const t = traitById(idOrNm) || traitByNm(idOrNm);
  return t ? t.nm : "";
}
/** 파티 좌석 배열·객체 values 중 해당 특성 있는지. */
function traitPartyHas(ps, idOrNm) {
  const L = Array.isArray(ps) ? ps : Object.values(ps || {});
  return L.some(p => p && traitIs(p, idOrNm));
}
/* 번뜩임 없을 때 전투 사이 이벤트 기본 확률. */
const TRAIT_EV_P_BASE = 0.6;
