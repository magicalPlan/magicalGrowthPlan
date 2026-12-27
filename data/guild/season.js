/* 협회 시즌 목표. 협회 화면의 「시즌 N 목표」 칸이 읽는다. 집계·그리기: js/guild/season.js
   다음 시즌에 바꿀 것
     1. 이 파일: no · id(새 칸 이름) · key(data/event/seasons.js 의 시즌 key) · goals
     2. functions/guild-season.js: ID · KEY · 매지컬 마치를 맡은 협회(MARCH_GUILD) → Functions 배포
   기간은 key 시즌의 from ~ to 를 그대로 쓴다. 날짜를 여기에 따로 적지 않는다.
   act 는 세는 행동(그 협회 회원이 한 것만 센다):
     gift  선물하기            js/bag/gift.js
     march 매지컬 마치 참가    functions/sim/xpay.js (서버. 참가한 회원마다 1회, 성공·실패 모두)
     hatch 알 부화             js/pet/egg.js
     boss  보스 레이드 타격    js/boss.js (오전·오후·주간) · js/event-boss/boss.js (이벤트 보스)
     chat  단체 채팅           js/chat.js (광장·화원)
   tx 목표 이름 · n 목표 횟수 · s0 진행 중 문구 · s1 달성 문구 */
const GUILD_SEASON={no:3,id:"guild-s3",key:"nutcracker",goals:{
 magical:{act:"gift",tx:"선물하기",n:5000,
  s0:"서로가 서로를 돕고, 더욱 성장한다.",s1:"서로의 마음이 하나가 되자, 하나의 별이 빛났다."},
 boqian:{act:"march",tx:"매지컬 마치",n:5000,
  s0:"꾸준한 성장. 그것이야말로 강함.",s1:"우직한 걸음을 이어나가자, 하나의 별이 빛났다."},
 suwol:{act:"hatch",tx:"알 부화",n:2000,
  s0:"마수에 의해 짓밟힌 땅에도 생명은 태어난다.",s1:"생명들이 숲을 채울 때, 하나의 별이 빛났다."},
 teradrop:{act:"boss",tx:"보스 레이드 타격",n:3000,
  s0:"절멸을 향한 작은 한 걸음.",s1:"폐허의 위에서 숨을 고를 때, 하나의 별이 빛났다."},
 obscuritas:{act:"chat",tx:"단체 채팅",n:10000,
  s0:"혼자가 아님을 기억하며 나의 결의를 다잡자.",s1:"외로움을 잠시 잊었을 때, 하나의 별이 빛났다."}
}};
