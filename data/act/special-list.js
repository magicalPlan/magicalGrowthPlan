/* 특별 의뢰 목록.
   화면: html/act/special.html · 그리기·진입 js/act/special.js
   카테고리(SPECIAL_CATS, 화면 순서):
     · daily  연속된 노력 (일일 던전)
     · weekly 평생의 유희 (주간 던전)
     · mini   찰나의 추억 (미니게임)
   항목(SPECIAL_GAMES): nm · src · id · path · ds · cat(위 id) · data(선택, src 보다 먼저).
   새 의뢰를 넣을 때 여기에 한 줄 추가하고 cat 을 지정한다. 클릭 시 specialPlay 가 #/{path} 로 보낸다.
   path 는 hash: request/minigame1 형식(전체 주소 /#/request/minigame1). */
const SPECIAL_CATS=[
 {id:"daily",nm:"연속된 노력",tag:""},
 {id:"weekly",nm:"평생의 유희",tag:""},
 {id:"mini",nm:"찰나의 추억",tag:""}
];
const SPECIAL_GAMES=[
 {id:"calowell_mine",path:"request/minigame2",cat:"daily",nm:"⛏ 칼로웰 채굴 아르바이트",src:(typeof includeRoot==="function"?includeRoot("/js/act/mini/calowell-mine.js"):"/js/act/mini/calowell-mine.js"),ds:"9×9 갱도에서 광석을 피해 주변 돌을 캐보자. 하루 세 번까지 요새 철광석을 받을 수 있다."},
 {id:"flanders",path:"request/minigame1",cat:"mini",nm:"🎨 플랜더스의 밑그림",src:(typeof includeRoot==="function"?includeRoot("/js/act/mini/demo.js"):"/js/act/mini/demo.js"),data:(typeof includeRoot==="function"?includeRoot("/data/act/mini/flanders.js"):"/data/act/mini/flanders.js"),ds:"1분 동안 흐릿한 밑그림 선을 최대한 많이 따라 그린다. 한 판 최고 장수로 랭킹이 매겨진다."},
 {id:"clara",path:"request/minigame3",cat:"mini",nm:"🎻 클라라의 무도회",src:(typeof includeRoot==="function"?includeRoot("/js/act/mini/clara.js"):"/js/act/mini/clara.js"),data:(typeof includeRoot==="function"?includeRoot("/data/act/mini/clara.js"):"/data/act/mini/clara.js"),ds:"음악에 맞춰 내려오는 화살표를 방향키나 WASD로 밟는 리듬게임. 첫 곡 'Clara's Ballare'."}
];
