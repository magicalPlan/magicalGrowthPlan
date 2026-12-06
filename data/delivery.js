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
   공방과 겹치는 재료는 DLV_MAT 에 넣지 않고 DLV_MAT_REF 로만 적는다.
   드랍 보정: d_* 는 별 카테고리(PROD_MAT_DROP). 오브·바람·펫 mat 미적용.
   m_dew 등 DLV_MAT_REF 공방 재료는 MAT_DROP 경로라 보정을 받는다. */
const DLV_MAT=[
["d_meat","쫀득쫀득 고기","🍖","싱싱하고 말랑쫄깃한 고기. 마수의 고기는 아니다.","상점 (5개 / 20골드)",{shop:{n:5,gold:20},useHint:2}],
["d_maple","별단풍 원목","🪵","강하고 단단하여 활용할 여지 높은 별단풍 원목","상점 (5개 / 20골드)",{shop:{n:5,gold:20},useHint:3}],
["d_tea","요정의 찻잎","🍃","요정이 말린 찻잎. 어떻게 말렸는지는 비밀이야!","상점 (5개 / 20골드)",{shop:{n:5,gold:20},useHint:2}],
["d_belief","신념담은 무기재료","⚔","칼로웰에서 생산된 무기 재료","상점 (5개 / 20골드)",{shop:{n:5,gold:20},useHint:3}],
/* 마치 성공 시 PROD_MAT_DROP·rollProdMats(각 50%·+1). 오브·바람·펫 보정 없음. */
["d_syrup","반짝이는 시럽","✨","먹으면 꿀처럼 달콤하다.","매지컬 마치",{useHint:4}],
["d_glitter","윤슬 가루","✧","이슬이 굳은 것 마냥 반짝인다.","매지컬 마치",{useHint:4}],
["d_leather","나뭇빛 가죽","🟫","목제 장비와 활용하기 좋다.","매지컬 마치",{useHint:4}],
["d_thread","물줄기 실타래","🧵","촉감이 좋고 질긴 실. 누가 만드는 걸까?","매지컬 마치",{useHint:4}],
["d_metal","밤하늘빛 금속괴","🌑","짙은 빛의 금속. 어디서 났는지는 알 수 없어도 참 단단하다.","매지컬 마치",{useHint:4}]
];
const DLVM=Object.fromEntries(DLV_MAT.map(m=>[m[0],m]));

/* 공방 재료를 납품·가공에서 그대로 쓸 때의 메모(표 ‘사용 갯수’). id 는 data/craft.js MAT. */
const DLV_MAT_REF={
 m_dew:{nm:"꿈의 이슬",src:"매지컬 마치",useHint:4},
 m_herb:{nm:"치유의 약초",src:"-",useHint:3},
 m_ore:{nm:"요새 철광석",src:"-",useHint:4},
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
   제작 UI: js/create/delivery.js · 납품 탭 하단. */
const DLV_GOODS=[
["d_stew","따끈 스튜","🍲","요리","따뜻한 스튜. 몸과 마음을 데워준다."],
["d_fairtea","요정찻잎 홍차","🍵","요리","요정찻잎으로 우린 홍차. 마음이 그윽해지는 기분."],
["d_jerky","쫀득쫀득 육포","🥓","요리","시럽과 이슬로 재운 육포."],
["d_tart","마기아 타르트","🥧","요리","식사 대용으로도 먹을 수 있는 타르트. 의외로 달달하다고 한다."],
["d_fence","단단한 목책","🚧","목공","마을 울타리에 쓰는 단단한 목책."],
["d_door","방비의 문틀","🚪","목공","침입을 막는 문틀. 물론 건물에도 쓴다."],
["d_cart","친절한 수레","🛒","목공","짐을 실어 나르는 수레. 튼튼하다!"],
["d_practice","수련용 목검","🪵","목공","언제나 도움만 받을 수는 없으니까. 시간은 원형이나 의지는 선형. "],
["d_bandage","신성한 붕대","🩹","약제","상처를 감싸는 성스러운 붕대. 치료가 빠르다."],
["d_elixir","바틸리카 엘릭서","🧪","약제","바틸리카 전승의 회복 엘릭서."],
["d_throw","밤빛 투척형 물약","🍾","약제","마수를 막는 데에 효과적이다."],
["d_pouch","따끈 물주머니","💧","약제","따뜻하게 데운 물주머니. 손과 마음을 녹여 준다."],
["d_shield","결의의 방패","🛡","단조","결의를 담아 벼린 방패. 계약직 마법사가 아닌 이들을 위한 것."],
["d_blade","다스리는 검날","🗡","단조","결국 모든 것을 이기는 것은 힘이다."],
["d_chain","신성한 사슬","⛓","단조","성스러운 힘으로 엮은 사슬. 그 빛은 희망을 닮았다."],
["d_locket","기원 담은 로켓","💫","단조","금속과 실로 감싼 로켓. 작은 기원이 담겨 있다."]
];
const DLVG=Object.fromEntries(DLV_GOODS.map(g=>[g[0],g]));

/* ─── 가공 제작표(납품 탭 하단 ‘제작’) ───────────────────────
   [id, 결과물 id, 개수, 필요 {재료id:개수}, 분류, 한 줄]
   재료는 항상 1개씩(표에 수량 칸 없음). 빈 분류 행은 넣지 않는다.
   UI는 공방 chip.sq.cf-r 과 같다. 서버 API 없음 → 클라 차감·지급. */
const DLV_RCP=[
["dr_stew","d_stew",1,{d_meat:1,d_glitter:1,m_herb:1},"요리",""],
["dr_fairtea","d_fairtea",1,{d_tea:1,d_syrup:1,d_glitter:1},"요리",""],
["dr_jerky","d_jerky",1,{d_meat:1,d_syrup:1,m_dew:1},"요리",""],
["dr_tart","d_tart",1,{m_dew:1,m_herb:1,d_glitter:1},"요리",""],
["dr_fence","d_fence",1,{d_metal:1,d_maple:1,m_ore:1},"목공",""],
["dr_door","d_door",1,{m_ore:1,m_ash:1,d_maple:1},"목공",""],
["dr_cart","d_cart",1,{d_maple:1,d_leather:1,m_shard:1},"목공",""],
["dr_practice","d_practice",1,{d_leather:1,d_belief:1,d_metal:1},"목공",""],
["dr_bandage","d_bandage",1,{d_thread:1,d_tea:1,m_dew:1},"약제",""],
["dr_elixir","d_elixir",1,{d_syrup:1,m_dew:1,m_herb:1},"약제",""],
["dr_throw","d_throw",1,{m_ash:1,m_shard:1,d_syrup:1},"약제",""],
["dr_pouch","d_pouch",1,{d_glitter:1,d_thread:1,d_leather:1},"약제",""],
["dr_shield","d_shield",1,{d_metal:1,d_leather:1,d_belief:1},"단조",""],
["dr_blade","d_blade",1,{d_belief:1,m_ash:1,m_shard:1},"단조",""],
["dr_chain","d_chain",1,{d_thread:1,m_ore:1,m_ash:1},"단조",""],
["dr_locket","d_locket",1,{d_metal:1,m_ore:1,d_thread:1},"단조",""]
];

/* ─── 납품 의뢰 리스트 ─────────────────────────────────────
   활성 3칸은 C.dlv.s = [id,id,id] (회귀 시 KEEP 밖이라 비움 → 다시 뽑음).
   풀: DLV_QUESTS 전부(어느 마을에서든 동일). 완료 시 그 칸만 다른 id 로 교체.
   지급: 골드·평판은 increment(c/gd·c/rp), 재료는 inv 절대값 PATCH. 한 번 apiAccountWrite.

   ▸ 한 줄 필드
     id   — 고유 키(dq_…)
     vil  — "A"|"B"|"C"|"D"|"*" (데이터·필터용. 카드 UI 우측은 갱신 버튼으로 대체)
     nm   — 퀘스트 명
     say  — 대사(따옴표 없이 본문만)
     need — {아이템id: 개수}. 최대 2종. id 는 DLV_GOODS·DLV_MAT·MAT
            (빈 둘째 칸은 need 에 안 넣으면 된다)

   ▸ 보상(고정 rw 없이 계산)
     요구 개수 합 N = need 값들의 합
     · 평판: N  (납품 아이템 1개마다 +1, C.rp 만렙 상한)
     · 골드: floor(N * DLV_GD_PER * (1 + 평판레벨 * DLV_GD_REP))
       평판레벨은 C.rp → repLvOf (0~REP_MAX).
       DLV_GD_PER=50, DLV_GD_REP=0.025(2.5%).
   ▸ 운영 표 대응(마을 / 명 / 요구… → N·평판)
     A  따뜻한 한 끼                    스튜2+홍차1     → N3
     A  먼 바다 항해                    육포6           → N6
     A  그러게, 누가 키를 그리 꺾어대래? 사슬3+육포1     → N4
     B  궁금해! 마법 스튜?              스튜3+붕대1     → N4
     B  아파요? 갈란가에프!             붕대5           → N5
     B  티 파티!                        홍차4           → N4
     C  바람을 타고 퍼져라              수레1+투척3     → N4
     C  간식 너무 좋아!                 스튜1+엘릭서2   → N3
     C  강속구                          투척4           → N4
     *  상처 치료에도 마법              엘릭서3         → N3
     *  삐걱이는 문                     문틀1+사슬2     → N3
     *  신성한...울타리!                사슬4           → N4
     *  마을과 마을 사이                수레4           → N4
     D  공방의 조화                     방패1+검날1     → N2
     D  구호물자 요청                   붕대3+엘릭서3   → N6
     D  희망의 벽                       목책5           → N5
     *  기사단 유치원?                  타르트3+목검3   → N6
     *  구호 물품                       붕대2+물주머니3 → N5
     *  호탕한 여인                     로켓1+검날5     → N6
     *  방벽도 식후경                   목책3+스튜3     → N6
     *  앗! 누가 내 검을 가져갔어?      목검2+검날1     → N3
     *  절대로 좋아하는 게 아니야       타르트4         → N4
     *  문이 몇 개인데 그래             문틀6           → N6
     *  손발이 꽁꽁                     물주머니3       → N3
     *  영원히 반복될                   로켓5           → N5
     *  팥차                            방패6           → N6
     *  무기로만 쓰이는 건 아냐         검날6           → N6
     *  따끈따끈                        홍차2+물주머니2 → N4
     *  마법이 없더라도                 목책3+방패3     → N6
     *  엄마 몰래                       목검1+방패1     → N2
     *  캡틴 매지컬 랜드                방패4+엘릭서2   → N6
     *  이걸 합치면....                 목책3+수레3     → N6
     *  길치 검사                       목검3+엘릭서1   → N4
     *  삐약!                           물주머니2+육포1 → N3
     *  사냥꾼이자 언니                 엘릭서2+로켓1   → N3
     *  학자이자 동생                   물주머니2+로켓1 → N3
     *  화해하고 싶어                   목검2           → N2
     *  맹약                            로켓2+방패1     → N3
     ※ 표에서 마을이 비어 있던 건은 표시용 공통(*)이다. 출현 조건은 전부 동일. */
const DLV_GD_PER=50,DLV_GD_REP=.025;
/* 카드 갱신: 하루 합산 DLV_RF_MAX(3)회. 골드 1회차 50 → 2회 100 → 3회 150.
   횟수 C.dlv.rf · 날짜 C.dlv.rfD(today()). 3회 쓰면 그날은 더 이상 불가.
   자정: 클라 today≠rfD 이면 0 · 서버는 dlvrf/{어제}/{uid} 갱신자만 c/dlv/rf=0 (rfReset). */
const DLV_RF_MAX=3;
const DLV_RF_GOLD=[50,100,150];
const DLV_RF_GOLD_CAP=150;
const DLV_QUESTS=[
{id:"dq_a1",vil:"A",nm:"따뜻한 한 끼",
 say:"집이 부서진 사람들을 위해 도와주지 않으련?",
 need:{d_stew:2,d_fairtea:1}},
{id:"dq_a2",vil:"A",nm:"먼 바다 항해",
 say:"먼 길을 떠나는 상인들이 먹을 것이 좀 있을까?",
 need:{d_jerky:6}},
{id:"dq_a3",vil:"A",nm:"그러게, 누가 키를 그리 꺾어대래?",
 say:"해양 마수에게 닻이 망가져서 말이야. 아, 씹을 것도 조금 주면 고맙겠어.",
 need:{d_chain:3,d_jerky:1}},
{id:"dq_b1",vil:"B",nm:"궁금해! 마법 스튜?",
 say:"있지있지! 마법 스튜 줘! ...라고, 요정들이 말하네요.",
 need:{d_stew:3,d_bandage:1}},
{id:"dq_b2",vil:"B",nm:"아파요? 갈란가에프!",
 say:"붕대가 많~이 필요해! 누가 다쳤냐고요? 아뇨! 곧 할로윈이잖아요!",
 need:{d_bandage:5}},
{id:"dq_b3",vil:"B",nm:"티 파티!",
 say:"요정들이 이번엔 티파티를 열고 싶다네요. 하아, 가늠할 수가 없다니까요, 정말.",
 need:{d_fairtea:4}},
{id:"dq_c1",vil:"C",nm:"바람을 타고 퍼져라",
 say:"무기를 운반할 튼튼한 수레가 필요해. 도와주라! 응?!",
 need:{d_cart:1,d_throw:3}},
{id:"dq_c2",vil:"C",nm:"간식 너무 좋아!",
 say:"내 사역마가 요즘 기운이 없어. 맛있는 음식이 있을까?",
 need:{d_stew:1,d_elixir:2}},
{id:"dq_c3",vil:"C",nm:"강속구",
 say:"성벽 아래로 던지기에 딱 맞는데? 마수 녀석들, 각오하라지!",
 need:{d_throw:4}},
{id:"dq_x1",vil:"*",nm:"상처 치료에도 마법",
 say:"...엘릭서가 필요해서 왔어요. 일을 하다보면 피곤해서...",
 need:{d_elixir:3}},
{id:"dq_x2",vil:"*",nm:"삐걱이는 문",
 say:"가게 문이 어째 흔들려서 말이야. 네 솜씨가 그리도 좋다던데!",
 need:{d_door:1,d_chain:2}},
{id:"dq_x3",vil:"*",nm:"신성한...울타리!",
 say:"사슬을 좀 만들어주겠어? 이 사슬을 쓰면 마수가 덜 침입하더라고!",
 need:{d_chain:4}},
{id:"dq_x4",vil:"*",nm:"마을과 마을 사이",
 say:"옆 마을에 피해가 크대서 음식을 나눠주고 싶은데, 들어야 할 게 너무 많아요. 히잉...",
 need:{d_cart:4}},
{id:"dq_d1",vil:"D",nm:"공방의 조화",
 say:"싸울 때마다 이렇게 망가져서는.... 에잉.",
 need:{d_shield:1,d_blade:1}},
{id:"dq_d2",vil:"D",nm:"구호물자 요청",
 say:"부상자들에게 쓸 구호물자가 부족해. 지원, 가능하겠어?",
 need:{d_bandage:3,d_elixir:3}},
{id:"dq_d3",vil:"D",nm:"희망의 벽",
 say:"마수들의 침략을 막아낼 목책이 필요합니다.",
 need:{d_fence:5}},
{id:"dq_n1",vil:"*",nm:"기사단 유치원?",
 say:"요즘 아이들이, 여러분처럼 세상을 지키는 사람이 되고 싶다고 해서요. 장난감 칼을 부탁드려도 될까요?",
 need:{d_tart:3,d_practice:3}},
{id:"dq_n2",vil:"*",nm:"구호 물품",
 say:"날씨가 쌀쌀해 감기 걸리는 분들이 많더랍니다.",
 need:{d_bandage:2,d_pouch:3}},
{id:"dq_n3",vil:"*",nm:"호탕한 여인",
 say:"마수를 막아내는 데에 이것만 한 게 없다던데?",
 need:{d_locket:1,d_blade:5}},
{id:"dq_n4",vil:"*",nm:"방벽도 식후경",
 say:"목책 몇 개만 부탁하오! 아. 뜨끈~한 스튜도 몇 접시 주시오!",
 need:{d_fence:3,d_stew:3}},
{id:"dq_n5",vil:"*",nm:"앗! 누가 내 검을 가져갔어?",
 say:"저기... ... 검 몇 자루만 만들어주실 수 있나요? 제가 검을 또 잃어버려서..",
 need:{d_practice:2,d_blade:1}},
{id:"dq_n6",vil:"*",nm:"절대로 좋아하는 게 아니야",
 say:"... ...저기, 마기아 타르트 조금만 주세요... ...그, 크게 말씀하지 마시고요..!",
 need:{d_tart:4}},
{id:"dq_n7",vil:"*",nm:"문이 몇 개인데 그래",
 say:"성의 수리에 필요하다. 부탁하마.",
 need:{d_door:6}},
{id:"dq_n8",vil:"*",nm:"손발이 꽁꽁",
 say:"이 곳에서 만든 물주머니는 오래 따듯하다고 들었어요.",
 need:{d_pouch:3}},
{id:"dq_n9",vil:"*",nm:"영원히 반복될",
 say:"언니 오빠들은 타임 캡슐이라는 걸 알아요? 헤헤.",
 need:{d_locket:5}},
{id:"dq_n10",vil:"*",nm:"팥차",
 say:"손재주가 좋으십니다. 여섯 개만 주십시오. 아. 이건 명함입니다.",
 need:{d_shield:6}},
{id:"dq_n11",vil:"*",nm:"무기로만 쓰이는 건 아냐",
 say:"어디에 쓸 거냐고요? 요리요! 날이 잘 들어서 좋더라고요.",
 need:{d_blade:6}},
{id:"dq_n12",vil:"*",nm:"따끈따끈",
 say:"오. 이거 향 좋네요. 조금 주실래요? 섞어 쓰려고.",
 need:{d_fairtea:2,d_pouch:2}},
{id:"dq_n13",vil:"*",nm:"마법이 없더라도",
 say:"마을 수비대의 장비가 낡아서요. 부탁드릴 수 있을까요?",
 need:{d_fence:3,d_shield:3}},
{id:"dq_n14",vil:"*",nm:"엄마 몰래",
 say:"이젠 제가 엄마를 지켜야 해요. 용돈도 모아왔어요!",
 need:{d_practice:1,d_shield:1}},
{id:"dq_n15",vil:"*",nm:"캡틴 매지컬 랜드",
 say:"가장 강한 공격은 바로 방어입니다. 무슨 뜻이냐고요? 보시면 알 겁니다.",
 need:{d_shield:4,d_elixir:2}},
{id:"dq_n16",vil:"*",nm:"이걸 합치면....",
 say:"수레의 구조에 목책을 더해 이동형 방어선을 연구하고 있습니다",
 need:{d_fence:3,d_cart:3}},
{id:"dq_n17",vil:"*",nm:"길치 검사",
 say:"그러니까 여기가 C마을인가? 아니라고? 그나저나 그 목검, 꽤 좋아보이는데?",
 need:{d_practice:3,d_elixir:1}},
{id:"dq_n18",vil:"*",nm:"삐약!",
 say:"뺙! 삐약! 뺘! 뺙!",
 need:{d_pouch:2,d_jerky:1}},
{id:"dq_n19",vil:"*",nm:"사냥꾼이자 언니",
 say:"바보같은 동생이 요즘 통 먹지를 않고 연구만 해. 푹 쉬게 해주고 싶어.",
 need:{d_elixir:2,d_locket:1}},
{id:"dq_n20",vil:"*",nm:"학자이자 동생",
 say:"바보같은 언니가 요즘 통 쉬지를 않고 사냥만 해. 푹 쉬게 해주고 싶어.",
 need:{d_pouch:2,d_locket:1}},
{id:"dq_n21",vil:"*",nm:"화해하고 싶어",
 say:"대련 중에 친구의 목검을 부러뜨렸어. 이름을 새겨 선물할만한 좋은 목검이 있을까?",
 need:{d_practice:2}},
{id:"dq_n22",vil:"*",nm:"맹약",
 say:"다시 돌아오면 마을을 지키는 그 병사에게 결혼하자고 할 거야.",
 need:{d_locket:2,d_shield:1}}
];
