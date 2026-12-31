/* 사역마가 전투와 보상에 보태는 값. main.js · data/pet-traits.js 다음에 불러야 한다.
   전투력, 경험치, 상점, 강화는 petEff 를 그대로 부른다.
   특성 합산은 js/pet/trait.js 의 petTraitEff(이 파일보다 뒤에 로드). */
/* 친밀도 상한: 기본 PET_LV_DEF, 매지컬 밀크(q.lm)로 PET_LV_HARD까지. */
const petLvCap=q=>{const d=typeof PET_LV_DEF==="number"?PET_LV_DEF:5,h=typeof PET_LV_HARD==="number"?PET_LV_HARD:15;if(!q)return d;const n=Math.floor(Number(q.lm));return Math.min(h,Math.max(d,isFinite(n)?n:d))};
/* 친밀도 단계: XP 문턱 개수, 단 상한(petLvCap)을 넘지 않는다. */
const petLv=q=>{if(!q)return 0;const cap=petLvCap(q);return Math.min(cap,PET_LV.filter(n=>(q.xp||0)>=n).length)};
const petXpCap=q=>PET_LV[Math.max(0,petLvCap(q)-1)]||0;
// 지금 '함께하기'로 고른 사역마. 없으면 null.
const petCur=()=>C&&Array.isArray(C.pets)?C.pets.find(q=>q&&q.id===C.pet)||null:null;
/* 효과 계산용 단계: 친밀도는 PET_LV_HARD까지지만 종 효과는 PET_EFF_LV에서 멈춘다. */
const petEffLv=q=>Math.min(typeof PET_EFF_LV==="number"?PET_EFF_LV:10,petLv(q));
/* 종 효과만(특성 제외). */
function petEffSp(k){const q=petCur();if(!q)return 0;const L=petEffLv(q),sp=q.sp;
 if(k==="ex")return sp==="rabbit"?.02*L:sp==="hope"?.02*L:0;if(k==="gd")return sp==="sparrow"?.02*L:sp==="hope"?.02*L:sp==="dragon"?.03*L:0;
 if(k==="dz")return sp==="jelly"?.02*L:sp==="hope"?.02*L:0;if(k==="pw")return sp==="fox"||sp==="dragon"?3*L:sp==="hope"?2*L:0;
 if(k==="heal")return sp==="cat"?(L>=5?2:L>=3?1:0):0;if(k==="lh")return sp==="turtle"||sp==="dragon"||sp==="reindeer"?.02*L:0;if(k==="lhmat")return sp==="reindeer"?.1*L:0;if(k==="boss")return sp==="mirror"?.04*L:0;if(k==="raid")return sp==="rose"?.05*L:0;
 if(k==="gift")return sp==="sheep"?.1*L:0;if(k==="shop")return sp==="mouse"?.02*L:0;if(k==="trial")return sp==="owl"?L:0;if(k==="mana")return sp==="crow"?.03*L:0;
 if(k==="up")return sp==="hedgehog"?2*L:0;if(k==="res")return sp==="butterfly"?2*L:sp==="rose"?L:0;
 if(k==="mat")return sp==="blackcat"?.03*L:0;
 /* xore 베스피넬: 출정 시 요새 철광석 1개 확률 +3%×L. 성공·실패 모두(xpay · room settle) */
 if(k==="xore")return sp==="vespinel"?.03*L:0;
 if(k==="wave")return sp==="magicalhound"?.04*L:0;
 /* pwp: 전투력 비율. formula.js pw() 가 (1+pwp) 를 곱한다. 올베르스네이크: 절망도≥60 일 때 +1%×L */
 if(k==="pwp")return sp==="olberssnake"&&(Number(C&&C.dz)||0)>=60?.01*L:0;
 /* 호두까기 인형. pexsp: 원정 특별(50%) 아이템 확률 +3%×L. dlvdup: 납품 제작 추가 제작 floor(1+L/2)%p */
 if(k==="pexsp")return sp==="antiquedolla"?.03*L:0;
 if(k==="dlvdup")return sp==="antiquedollb"?Math.floor(1+L/2)/100:0;
 return 0}
/* 함께하는 사역마가 보태는 값 = 종 + 특성(petTraitEff) + 장비(peqEff).
   L 은 min(친밀도, PET_EFF_LV). 장비는 함께하기 펫 착용분만(data/pet-eq.js peqEff).
   ex  토끼·희망: 경험치 +2% × L · 나비날개 리본(peqEff ex)
   gd  참새·희망 +2% × L, 용 +3% × L · 햇살향 포푸리(peqEff gd)
   dz  젤리·희망: 절망도 감소 +2% × L · 장비 희귀 dz(peqEff, pp)
   pw  여우·용 +3 × L, 희망 +2 × L · 밤빛 하네스(peqEff pw, n 가산)
   heal 고양이: 3단계 1, 5단계 2, 그 전 0 · 잔물결 케이프(peqEff heal, n)
   lh  거북·용: 장기 토벌 성공 확률 +2% × L · 장비 희귀 lh(peqEff, pp)
   gift 양: 선물 효과 +10% × L · 장비 희귀 gift(peqEff, pp)
   shop 쥐: 상점 가격 -2% × L · 장비 희귀 shop(peqEff, pp)
   trial 올빼미: 재계약 판정 +L · 장비 희귀 trial(peqEff, n)
   mana 까마귀: 마력석 확률 +3% × L · 장비 희귀 mana(peqEff, pp)
   up  고슴도치: 강화 확률 +2% × L · 장비 희귀 up(peqEff, pct→%p 가산)
   res 나비: 공명 절망도 감소 +2 × L, 얼음장미 +1 × L · 장비 희귀 res(peqEff, n)
   mat 검은 고양이: 공방 MAT_DROP 재료 +3% × L · 장비 희귀 mat(peqEff, pp). 납품 d_* 미적용
   xore 베스피넬: 출정 시 요새 철광석 1개 +3% × L. 성공·실패 모두. 특성·장비 가산 없음
   wave 매지컬 하운드: 몬스터 웨이브 피해 +4% × L · 장비 희귀 wave(peqEff, pp)
   pwp 올베르스네이크: 절망도≥60 이면 전투력 +1% × L
   (기간 한정) lh 북극광 순록 +2% × L, lhmat 순록: 장기 토벌 시간마다 재료 1개 더 10% × L
   boss 거울파편 요정: 보스 레이드 피해 +4% × L · 장비 희귀 boss(pp)
   raid 얼음장미 정령: 타락 레이드 피해 +5% × L · 장비 희귀 raid(pp)
   pexsp 앤티크돌 Type-A: 사역마 출정 특별(50%) 아이템 확률 +3% × L (서버 pet-raid)
   dlvdup 앤티크돌 Type-B: 납품 제작 추가 제작 floor(1+L/2)%p. 도제 craftDupP 와 합산해 한 번 판정 (delivery.js) */
function petEff (k) {
   /* peqKeys: 장비 peqEff 를 petEff 에 넣을 효과키 허용 목록.
      (아직 안 연 키·단위 미정 키는 빼 두고, 하나씩 연다.) */
   const q = petCur();
   const peqKeys = {ex:1, gd:1, pw:1, heal:1, dz:1, lh:1, gift:1, shop:1, trial:1, mana:1, up:1, res:1, mat:1, boss:1, raid:1, wave:1};
   const eq = (peqKeys[k] && q && typeof peqEff === "function")
     ? (peqEff(C, q, k) || 0) : 0;
   return petEffSp(k)+(typeof petTraitEff==="function"?petTraitEff(k):0)+eq;
}
