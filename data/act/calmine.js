/* 특별 의뢰 › 칼로웰 채굴 아르바이트 · 일일 플래그·판 상수.
   · 계정: c/cmN(오늘 통과 횟수) · c/cmD(날짜 ymd KST)
   · 인덱스: flagIndex/calmine/{ymd}/{uid}=cmN (자정 리셋 목록)
   · 쓰기: 서버만(calmine/go → applyCalminePass · rfReset 리셋)
   · 클라: 표시만. C.cmN 을 날짜 바뀌었다고 0으로 저장하지 않는다.
   · 규칙: scripts/calmine-rules-fragment.txt
   · 판: 9×9 · 광석 8 */
const CALOWELL_MINE_DAY_MAX = 3;
/* 통과 시 서버가 지급하는 요새 철광석(m_ore) 개수 범위(포함). */
const CALOWELL_MINE_ORE_MIN = 4;
const CALOWELL_MINE_ORE_MAX = 6;
const CALOWELL_MINE_W = 9;
const CALOWELL_MINE_H = 9;
const CALOWELL_MINE_ORES = 8;
/* 한 판에서 광석을 밟아도 이 횟수까지는 계속한다. 도달하면 실패. */
const CALOWELL_MINE_HITS = 3;
