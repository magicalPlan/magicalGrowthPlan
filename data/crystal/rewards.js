/* 하모시온 개수 보상. 하모시온 화면(js/crystal/crystal.js crystalRw)이 읽는다. 모인 하모시온 합계가 at 이상이면 달성.
   지금은 보여 주기만 한다. 달성한 보상은 다음 회귀 때 지급한다(지급 코드 없음).
   at 문턱 · tx 화면 문구 · give 지급할 것(아이템 id: 개수, gd 골드, ti 타이틀 이름(칭호 veil. 2026-12-27 18:00 전 가입자에게 js/main.js checkFounder 가 이미 주므로 지급 코드에서는 뺀다). 지급 코드를 만들 때 쓴다).
   CR_RW_REP: from 부터 step 개마다 반복. n 번째(from=1번째) 문턱에서 골드 gd×n.
   [하모시온 고정] 마감 뒤 여기에 const CR_TOTAL=최종합계; 를 넣는다. 순서: js/crystal/harmotion.js 머리말 */
const CR_RW=[
 {at:2500,tx:"치유의 약초 40 · 요새 철광석 40",give:{m_herb:40,m_ore:40}},
 {at:5000,tx:"매지컬 밀크 2 · 펫 푸드 특식 5",give:{milk:2,petfeast:5}},
 {at:7500,tx:"청록 변광석 1 · 파랑 변광석 1 · 주조 변광석 1",give:{trcyan:1,trblue:1,trcast:1}},
 {at:10000,tx:"속성의 프리즘 1 · 왕명의 펜듈럼 1",give:{prism:1,rcp:1}},
 {at:12500,tx:"마력석 50 · 보호의 숫돌 30 · 요새 철광석 20 · 심연의 조각 20",give:{mana:50,whet:30,m_ore:20,m_abyss:20}},
 {at:15000,tx:"밤하늘천 10 · 프리 시즌 전용 타이틀 「암운을 걷어낸」",give:{ncloth:10,ti:"암운을 걷어낸"}}
];
const CR_RW_REP={from:17500,step:2500,gd:1000};
