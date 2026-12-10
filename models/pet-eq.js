/* 사역마 장비 공통 모델.
   종류·설명·기본/특수 스탯 식은 data/pet-eq.js (PET_EQ · PET_EQ_SS).
   인스턴스는 RTDB accounts/{uid}/c/peq/{eqId} 맵에만 둔다(배열 금지).
   수치 스냅샷(bs 등)은 저장하지 않는다. 표시·적용은 카탈로그 + en 으로 계산.
   착용: C.pets[i].eq = eqId (마리당 1슬롯). peq 쪽에 착용자 필드를 두지 않는다.
   쓰기: c/peq/{eqId}·c/peq/{eqId}/en·ss · c/pets/{i}/eq · inv/* 잎 PATCH만.
   강화: PET_EQ_EN_NEED 소모 후 peqEnRate(en) 판정. 성공 시 en+1, +5 최초 도달 시 ss 부여.
        c·c/peq·c/pets 통째 덮어쓰기 금지.
   회귀: peq 는 RST_KEEP. pets 와 함께 남고 inv 재료만 초기화.
   Firestore 이전: c 통째 이전 시 peq 를 id 키 맵 필드로 1:1 유지.
     accounts/{uid}.c.peq = { [eqId]: { id, bc, en, ss, hue, sat, ts } }
     장비 수가 문서 한도(≈1MB)를 위협할 때만 accounts/{uid}/peq/{eqId} 서브컬렉션 분리. */
const PET_EQ_INST = {
  id: "고유 인스턴스 키. peq 맵 키와 동일(e+base36 등).",
  bc: "기본 코드. PET_EQ[bc] 조회.",
  en: "강화 단계. 0 시작. 상한 PET_EQ_EN_MAX(10). +5에서 특수 스탯(ss) 부여 후 계속 강화.",
  ss: "특수 스탯 코드 1~16. en<5 이면 없음/null. 수치는 PET_EQ_SS 식.",
  hue: "색(tint).",
  sat: "채도(tint).",
  ts: "제작 시각 Date.now(). 강화해도 갱신하지 않음."
};
/* 사역마 인스턴스(C.pets[i]) 착용 칸 — models/pet.js eq 와 동일. */
const PET_EQ_SLOT = "eq: 착용 중 peq 인스턴스 id. 없으면 미착용. 최대 1개.";
