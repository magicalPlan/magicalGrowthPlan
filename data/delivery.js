/* 납품(생활·가공) 표.
   · 화면: html/create/delivery.html · 동작: js/create/delivery.js
   · 가방은 공방과 같이 C.inv 를 쓴다. 납품 전용 id 는 d_ 로 시작한다(공방 m_ 과 구분).
   · 이미 있는 공방 재료(m_dew·m_herb·m_ore·m_shard·m_ash)는 id 를 그대로 인용한다.
   · 상점 구매·매지컬 마치 드롭·납품 서버 API 는 아직 없다. shop·src 칸은 표기·추후 연동용 데이터만.
   · data/craft.js 다음에 불러야 한다(공방 MAT 이름 조회용). */

/* ─── 생활·납품 재료 ─────────────────────────────────────────
   [id, 이름, 아이콘, 설명, 취득처 표시, 부가]
   부가.shop = {n, gold} → 상점에서 n개/gold골드에 팔 예정(구매 UI 없음).
   부가.useHint → 표에 적힌 ‘사용 갯수’(대표 레시피 소비량 메모). 제작 검증에는 안 쓴다.
   공방과 겹치는 재료는 DLV_MAT 에 넣지 않고 DLV_MAT_REF 로만 적는다. */
const DLV_MAT=[
["d_meat","쫀득쫀득 고기","🍖","납품·요리에 쓰는 육재료.","상점 (5개 / 20골드)",{shop:{n:5,gold:20},useHint:2}],
["d_maple","별단풍 원목","🪵","별빛이 스민 단풍 원목. 목공의 뼈대.","상점 (5개 / 20골드)",{shop:{n:5,gold:20},useHint:3}],
["d_tea","요정의 찻잎","🍃","요정이 말린 찻잎. 향이 길게 남는다.","상점 (5개 / 20골드)",{shop:{n:5,gold:20},useHint:2}],
["d_belief","신념담은 무기재료","⚔","신념을 벼려 넣은 단조 소재.","상점 (5개 / 20골드)",{shop:{n:5,gold:20},useHint:2}],
/* 아래 5종: 공방 MAT 에 넣지 않고 d_ 만 둔다(파편화 방지). 마치 그룹 드롭은 data/craft.js MAT_DROP x_ok/x_hi/x_ab. */
["d_syrup","반짝이는 시럽","✨","달콤하고 반짝이는 농축 시럽.","매지컬 마치 (약초 그룹)",{useHint:4}],
["d_glitter","윤슬 가루","✧","요리·약제에 쓰는 고운 윤슬.","매지컬 마치 (심연·재 그룹)",{useHint:0}],
["d_leather","나뭇빛 가죽","🟫","나뭇결이 비치는 부드러운 가죽.","매지컬 마치 (파편 그룹)",{useHint:0}],
["d_thread","물줄기 실타래","🧵","물결처럼 흐르는 질긴 실.","매지컬 마치 (이슬 그룹)",{useHint:0}],
["d_metal","밤하늘빛 금속괴","🌑","밤하늘 빛을 머금은 금속 괴.","매지컬 마치 (광석 그룹)",{useHint:0}]
];
const DLVM=Object.fromEntries(DLV_MAT.map(m=>[m[0],m]));

/* 공방 재료를 납품·가공에서 그대로 쓸 때의 메모(표 ‘사용 갯수’). id 는 data/craft.js MAT. */
const DLV_MAT_REF={
 m_dew:{nm:"꿈의 이슬",src:"매지컬 마치",useHint:2},
 m_herb:{nm:"치유의 약초",src:"장기 토벌 등",useHint:0},
 m_ore:{nm:"요새 철광석",src:"-",useHint:3},
 m_shard:{nm:"마수의 파편",src:"-",useHint:3},
 m_ash:{nm:"절망의 재",src:"-",useHint:4}
};

/* 납품 인벤 › 재료 란 표시 순서. d_ 는 DLV_MAT, m_ 는 공방 MAT. 순서만 바꾸면 된다. */
const DLV_INV_MAT=[
 "d_meat","m_dew","m_herb","d_maple","d_metal","d_glitter","d_syrup",
 "m_ore","d_tea","d_belief","d_leather","d_thread","m_shard","m_ash"
];

/* ─── 가공품(결과물) ───────────────────────────────────────
   [id, 이름, 아이콘, 분류(요리|목공|약제|단조), 설명]
   제작 UI·서버는 아직 없다. 납품 요구·인벤 표시용 데이터. */
const DLV_GOODS=[
["d_stew","따끈 스튜","🍲","요리","따뜻한 스튜. 마을 식탁에 오른다."],
["d_fairtea","요정찻잎 홍차","🍵","요리","요정찻잎으로 우린 홍차."],
["d_jerky","쫀득쫀득 육포","🥓","요리","시럽과 이슬로 재운 육포."],
["d_fence","단단한 목책","🚧","목공","마을 울타리에 쓰는 단단한 목책."],
["d_door","방비의 문틀","🚪","목공","침입을 막는 문틀."],
["d_cart","친절한 수레","🛒","목공","짐을 실어 나르는 수레."],
["d_bandage","신성한 붕대","🩹","약제","상처를 감싸는 성스러운 붕대."],
["d_elixir","바틸리카 엘릭서","🧪","약제","바틸리카 전승의 회복 엘릭서."],
["d_throw","밤빛 투척형 물약","🍾","약제","던져 쓰는 밤빛 물약."],
["d_shield","결의의 방패","🛡","단조","결의를 담아 벼린 방패."],
["d_blade","다스리는 검날","🗡","단조","다스림의 뜻을 새긴 검날."],
["d_chain","신성한 사슬","⛓","단조","성스러운 힘으로 엮은 사슬."]
];
const DLVG=Object.fromEntries(DLV_GOODS.map(g=>[g[0],g]));

/* ─── 가공 제작표(납품 탭 하단 ‘제작’용 · UI 비움) ───────────
   [id, 결과물 id, 개수, 필요 {재료id:개수}, 분류, 한 줄]
   빈 행(분류만 있던 칸)은 넣지 않았다. 숫자만 고치면 된다. */
const DLV_RCP=[
["dr_stew","d_stew",1,{d_meat:1,d_glitter:1,m_herb:1},"요리","고기를 윤슬·약초와 끓인다."],
["dr_fairtea","d_fairtea",1,{d_tea:1,d_syrup:1,d_glitter:1},"요리","찻잎에 시럽과 윤슬을 올린다."],
["dr_jerky","d_jerky",1,{d_meat:1,d_syrup:1,m_dew:1},"요리","고기를 시럽·이슬로 말린다."],
["dr_fence","d_fence",1,{d_metal:1,d_maple:1,m_ore:1},"목공","금속괴와 원목·철광으로 목책을 짜다."],
["dr_door","d_door",1,{m_ore:1,m_ash:1,d_maple:1},"목공","철과 재로 문틀을 보강한다."],
["dr_cart","d_cart",1,{d_maple:1,d_leather:1,m_shard:1},"목공","원목과 가죽으로 수레를 짠다."],
["dr_bandage","d_bandage",1,{d_thread:1,d_tea:1,m_dew:1},"약제","실·찻잎·꿈의 이슬로 붕대를 만든다."],
["dr_elixir","d_elixir",1,{d_syrup:1,m_dew:1,m_herb:1},"약제","시럽과 이슬·약초를 섞는다."],
["dr_throw","d_throw",1,{m_ash:1,m_shard:1,d_syrup:1},"약제","재와 파편·시럽으로 투척약을 담는다."],
["dr_shield","d_shield",1,{d_metal:1,d_leather:1,d_belief:1},"단조","금속·가죽·신념 소재로 방패를 벼린다."],
["dr_blade","d_blade",1,{d_belief:1,m_ash:1,m_shard:1},"단조","신념 소재에 재와 파편을 더한다."],
["dr_chain","d_chain",1,{d_thread:1,m_ore:1,m_ash:1},"단조","실과 철·재로 사슬을 엮는다."]
];

/* ─── 납품 의뢰(카드 3칸) ───────────────────────────────────
   임시 샘플이다. 운영 표가 오면 이 배열만 갈아끼우면 된다.
   · vil: "A"|"B"|"C"|"D" (분류·마을)
   · nm: 퀘스트명
   · say: 대사
   · need: {아이템id: 개수} — d_ 가공품·재료 또는 m_ 공방 재료
   · rw: 보상 표시용 {gd?:골드, inv?:{id:n}, note?:한줄}
   실제 차감·지급 API 는 없다. 버튼은 보유량만 보고 활성화한다. */
const DLV_QUESTS=[
{id:"dq_a1",vil:"A",nm:"장터의 따뜻한 한 끼",
 say:"장터가 붐비는 날에는 따끈한 스튜가 제일이지. 부탁해도 될까?",
 need:{d_stew:1},rw:{gd:80,note:"감사의 골드"}},
{id:"dq_b1",vil:"B",nm:"치유실의 붕대",
 say:"다친 이들을 위해 신성한 붕대가 모자라. 좀 나눠 줄 수 있니?",
 need:{d_bandage:2},rw:{gd:120,note:"치유실 사례"}},
{id:"dq_c1",vil:"C",nm:"대장간의 검날",
 say:"다스리는 검날을 시험해 보고 싶다. 하나 구해 와 주겠나.",
 need:{d_blade:1,m_ore:1},rw:{gd:150,inv:{d_metal:1},note:"대장장이의 답례"}}
];
