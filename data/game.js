
// 등급 확률(%)은 합계 100. 숫자만 고치면 바뀐다.
   const GR=[["E",35],["D",25],["C",18],["B",12],["A",7],["S",3]],GL="EDCBAS";
   const AT=[["불","#e2574c","전투력 +6, 보스 레이드 피해 10% 증가"],["물","#4a90d9","출정과 시련에서 오르는 절망도 25% 감소"],["바람","#4fb893","출정 경험치 15% 증가"],["땅","#b08a57","출정의 첫 대실패를 50% 확률로 실패로 막아준다(파티에 한 명이라도 있으면)."],["빛","#e0b93c","공명하면 상대의 절망도가 3 더 내려간다, 타락 레이드 피해 10% 증가"],["어둠","#8a6fd1","절망도가 50 이상이면 전투력 +5%"]];
   /* 계약 특성 TR·TD·id·i·fx: data/traits.js (이 파일보다 먼저 로드). C.t 는 이름(nm). */


   // 마을 특성: rz=공명할 때 내 절망도 하락량, x=출정 경험치 배율, tb=시험 보너스, dz=출정 절망도 추가
   const VL={
      A:{n:"A마을",d:"물건이 풍부한 항구 마을. 출정 경험치가 조금 늘어난다.",x:1.15,tb:0,dz:0,rz:10},
      B:{n:"B마을",d:"치유의 숲이 있는 마을. 공명하면 내 절망도가 더 많이 내려간다.",x:1,tb:0,dz:0,rz:15},
      C:{n:"C마을",d:"대장간이 많은 요새 마을. 재계약 시험 판정 +8, 무기 강화 성공 확률 +5%p, 보스 레이드 피해 10% 증가.",x:1,tb:8,dz:0,rz:10,up:5,bd:1.1},
      D:{n:"D마을",d:"포탈의 그림자가 드리운 마을. 보상이 크지만 절망도가 빨리 오른다.",x:1.3,tb:0,dz:6,rz:10}};


      /* 고독한 출정: 출발할 때 파티가 나 혼자뿐이면 '고독한 출정'이 된다.
   ① 마수가 홀로 남은 마법소녀를 노려 권장 전투력이 SOLO_DF배(1.25배)가 되고, 실패·대실패로 오르는 절망도도 SOLO_DZ배가 된다.
   ② 대신 인원 보상 감소(혼자면 60%)가 없어지고(SOLO_M), 성공하면 고독의 보상 SOLO_RW(골드 + 확률로 마력석)를 더 받는다.
   ③ 혼자일 때만 일어나는 이벤트(SOLO_EV)가 SOLO_EVP(55%) 확률로 일반 이벤트 대신 나온다. 숫자만 고치면 바뀐다. */
   const SOLO_DF=1.15,SOLO_DZ=1.2,SOLO_M=1,SOLO_RW={g:40,mp:.5},SOLO_EVP=.55;
   const CHOICE_MS=15000;
   /* 투표: wait 최초 write 시 Wd=now+CHOICE_MS. 집계는 서버(xVoteDue·live/x·expireMarch)가 Wd+X_VOTE_GRACE 에 한다.
      X_VOTE_CALC_GAP 은 예전 클라 재시도용으로 남겨 두었고, 투표 집계 깨우기에는 쓰지 않는다. */
   const X_VOTE_GRACE=1000,X_VOTE_CALC_GAP=5000;

   
   /* 앱 버전(APP_VER)은 js/common/include.js 에 있다. 화면 HTML 캐시와 설정 화면이 그 값을 쓴다. */
   // 온라인 서버: Firebase Realtime Database 주소.
   const FB_URL="https://magical-growth-default-rtdb.asia-southeast1.firebasedatabase.app";
   /* Firestore 프로젝트 id · DB id. mail·elogin·meta/admins·meta/doom·notice·회귀 마커. js/db/fs.js
      magical-growthplan = asia-northeast3(서울). (default) 는 nam5 라 쓰지 않는다.
      공지 벨: FS notice tip 1문서 + C.nts(inbox·NTC_POLL_MS=5분). RTDB ntin/_pub·noticeDocNtin 폐기.
      회귀: meta/rst · rr/{uid}. 개인 알람 벨은 RTDB ntin/{uid} live 유지. */
   const FB_PROJECT="magical-growth";
   const FB_FS_DB="magical-growthplan";
   /* Storage 버킷 = 프로젝트 id 기준. Firestore DB id(magical-growthplan) 와 다름.
      콘솔 Storage > Files 상단 이름이 다르면(예: .appspot.com) 여기만 맞춘다. */
   const FB_STORAGE_BUCKET="magical-growth.firebasestorage.app";
   /* 회원 탈퇴 Cloud Function (asia-southeast1). js/setting/setting.js leaveAccount 가 호출. */
   const FB_LEAVE_URL="https://asia-southeast1-magical-growth.cloudfunctions.net/accountLeave";
   /* 클라라의 무도회 최고 점수. js/act/mini/clara.js 가 판이 끝난 뒤에만 부른다. */
   const FB_CLARA_URL="https://asia-southeast1-magical-growth.cloudfunctions.net/mgClaraSubmit";
   /* 등록자 미러 강제 맞춤 (운영자). js/notice.js rosterMirrorCall. 캐릭터는 안 바꿈.
      평시: 공개 카드는 저장할 때 클라 pubSync 가 맞춘다. 이름 명부 who 는 검색용 이름·레벨·칭호·전투력만 whoPut 이 맞춘다.
      rosterMirrorSync 는 어긋난 공개 카드·명부를 계정 기준으로 다시 쓸 때만 쓴다. */
   const FB_ROSTER_MIRROR_URL="https://asia-southeast1-magical-growth.cloudfunctions.net/rosterMirrorSync";
   /* 마을 경쟁 합계 맞춤 (운영자). js/notice.js guardSyncCall. guard → guardt. */
   const FB_GUARD_SYNC_URL="https://asia-southeast1-magical-growth.cloudfunctions.net/guardSync";
   /* 시설 일일 이용 플래그 강제 해제 (운영자). js/notice.js fuForceCall. flagIndex/fu 전 날짜. */
   const FB_FU_FORCE_URL="https://asia-southeast1-magical-growth.cloudfunctions.net/fuForceReset";
   /* 회귀: 계정당 되돌림+명부 한 흐름 (운영자). js/notice.js accountRstCall. */
   const FB_ACCOUNT_RST_URL="https://asia-southeast1-magical-growth.cloudfunctions.net/accountRst";
   /* 시즌 초기화 게시판 삭제 (운영자). js/notice.js boardWipeCall. FS board·board_c + Storage board/ 사진. */
   const FB_BOARD_WIPE_URL="https://asia-southeast1-magical-growth.cloudfunctions.net/boardWipe";
   /* POLL_FAST 는 서버와 연결(EventSource)을 연다. 채팅·대련처럼 바로 반영되어야 하는 곳만 쓴다.
      정기 출정 참가 자리(rooms/xm)는 매지컬 마치 목록이 펼쳐져 보일 때만 자리별 live() 로 지킨다. 거절되면 POLL_FAST 묻기로 받고, 목록을 접거나 화면을 벗어나면 끊는다.
      타락 명단(raid)은 마을에서 30초 묻기(RAID_POLL_MS, ETag). 포탈·단서 합계는 POLL_HUB 묻기(ETag).
      체력과 공격 기록은 그 레이드에 들어간 뒤에만, 그 한 건을 POLL_MS(15초) 마다 읽는다.
      POLL_HUB 를 POLL_FAST 와 같은 값으로 두면 그 간격으로 묻는 읽기에도 연결이 열린다. */
   const POLL_MS=15000,POLL_FAST=2500,POLL_HUB=20000;


   /* 계정: Firebase 이메일/비밀번호 로그인. 아이디는 가짜 이메일 주소로 바꿔서 쓴다. */

   /* Firebase 웹 API 키: 코드에 그대로 보이지 않도록 뒤집은 뒤 base64로 바꾸고 조각내 두었다(검색·자동 수집 방지용).
      주의: 브라우저 게임은 로그인할 때 이 키를 브라우저가 서버로 보내야 하므로, 완전히 숨길 수는 없다(개발자 도구로는 보인다).
      진짜 보호는 Google Cloud 콘솔의 'API 키 제한'(허용 웹사이트·허용 API)과 Firebase 데이터베이스 규칙이 맡는다.
    키를 바꾸려면: 새 키를 뒤집어서(reverse) base64로 바꾼 값을 조각으로 나눠 아래 배열에 넣는다. */
   const FB_KEY=(p=>{try{return atob(p.join("")).split("").reverse().join("")}catch(e){return ""}})(["Z0k2NDk4S0xGeD","U4ay1CLWJtQjFq","YnRQVG1pUEg3ZD","NEeVNheklB"] );


   const ERR={EMAIL_EXISTS:"이미 있는 아이디다.",MAIL_TAKEN:"이미 다른 계정에 쓰이는 이메일이다.",MAIL_CHECK:"이메일 중복을 확인하지 못했다. 잠시 뒤 다시 하자.",INVALID_LOGIN_CREDENTIALS:"아이디나 비밀번호가 맞지 않다.",EMAIL_NOT_FOUND:"아이디나 비밀번호가 맞지 않다.",INVALID_PASSWORD:"아이디나 비밀번호가 맞지 않다.",WEAK_PASSWORD:"비밀번호가 너무 약하다. 가입은 8자 이상·영문·숫자가 필요하다.",CRYPTO_UNAVAILABLE:"이 브라우저에서는 비밀번호를 안전하게 실을 수 없다. 최신 브라우저로 다시 하자.",MISSING_PASSWORD:"비밀번호를 적어야 한다.",OPERATION_NOT_ALLOWED:"Firebase에서 이메일/비밀번호 로그인이 켜져 있지 않다.",TOO_MANY_ATTEMPTS_TRY_LATER:"시도가 너무 많다. 잠시 뒤에 다시 해야 한다.",REFRESH:"로그인이 만료되었다. 아이디와 비밀번호로 다시 로그인하자.",INVALID_EMAIL:"이메일 형식이 아니다.",RESET_PASSWORD_EXCEED_LIMIT:"재설정 메일을 너무 자주 보냈다. 잠시 뒤에 다시 해야 한다."};
   

   /* 최초의 구세주: Firebase 계정이 FOUNDER_CUTOFF(한국 시각) 전에 만들어졌으면 칭호를 준다.
      기준 시각 전에 가입한 사람은 언제 로그인하든 받는다. 기준을 바꾸려면 날짜만 고친다. */
   const FOUNDER_CUTOFF=Date.parse("2026-10-14T01:00:00+09:00");


   // 세계의 기원: 베타 테스터(2026-10-14 자정 전 가입)에게 주는 칭호. 기준은 위와 같은 방식이다.
   const ORIGIN_CUTOFF=Date.parse("2026-10-14T00:00:00+09:00");


   // 암운을 걷어낸: 프리 시즌이 끝나는 2026-12-27 18:00 전 가입자 전원에게 주는 칭호. 기준은 위와 같은 방식이다.
   const VEIL_CUTOFF=Date.parse("2026-12-27T18:00:00+09:00");


   /* 전체 보상(COMP): 기준 시각 전 가입 계정에게 다음 접속 때 1회.
      [번호, 골드, 마력석, cut, 제목, 본문, 선택 {inv,eggs}]. 받은 번호는 C.cmp 에 남는다.
      과거 점검·사과 지급은 끝냈으므로 목록은 비운다. 새 보상이 있으면 여기 한 줄 추가. */
   const COMP=[];
   /* 개인 지급(GRANT): 특정 uid 에게 칭호·골드·마력석·무기·전투력 등을 1회.
      [번호, uid, 칭호[], 골드, 마력석, 제목, 본문, 무기[]?, {pw|pwAdd|lv|g|a|rn|pet|eggs}?].
      과거 복구 지급은 끝냈으므로 목록은 비운다. 필요하면 한 줄 추가. */
   const GRANT=[];


      /* 전체 복구 백업은 비워 둔다. 계정 번호와 그때의 친구 목록을 스크립트에 싣지 않는다. */
      const RESTORE_FULL=[];
      const RS_REPAY=["maint-20261018","restore-apology-20261016"];


      /* 자연 회복: 10분마다 절망도가 10씩 내려간다. 게임을 꺼 둔 동안 지난 시간도 다시 접속하면 한꺼번에 반영된다.
      타락 중에는 회복되지 않는다. 특성·속성 보정 없이 정확히 HEAL_DZ만큼 내려간다. 숫자만 고치면 바뀐다. */
      const HEAL_MS=600000,HEAL_DZ=10;


      /* 계정 만들기 비밀 코드: 브라우저에서 입력값을 SHA-256 해 이 해시와 맞춘다(UI 게이트).
         해시·검증이 클라이언트에만 있으면 소스로 우회할 수 있다. 진짜 제한은 서버(Functions 등)에서 해야 한다.
         코드를 바꾸려면 새 코드의 SHA-256(hex)으로 이 줄을 고친다. */
      const SIGNUP_CODE_HASH="1b83fc8e623c6ce0b7e9c3a18bd155b6727c2ede7ce4d8ad3236e3948975638f";
      /* 재계약 시험 대기. 시작한 시각(C.trT)부터 이 시간이 지나야 다시 볼 수 있다.
         C.rcp(renew_contract_pendulum·왕명의 펜듈럼): 속성이 TRIAL_ATTR_MAX(3) 미만일 때만 쓸 수 있고, 있으면 등급·레벨·토벌·쿨 없이 도전 가능.
         성공·실패에서 끄고, 나가기 시에만 유지. 성공 시 새 속성 확률은 TRIAL_ATTR_P_RCP. */
      const TRIAL_CD=12*3600000;


      /* 프로필 이미지: 가운데를 잘라 160px로 줄여 저장한다 */
      /* 프로필 사진: 고를 때 AV_BIG(400)까지 줄인 뒤 Storage hi/md. 계정 C.img·players.im 은 https URL.
         AV_SMALL 은 옛 썸네일 호환용. */
      const AV_BIG=400,AV_SMALL=64;


   /* 장기 토벌: 1~12시간 동안 혼자 먼 곳으로 토벌을 떠난다. 떠나 있는 동안 게임을 꺼 두어도 되고, 돌아오면 보상을 받는다.
      [키, 이름, 시간, 권장 전투력, 골드 노브, 경험치 노브, 완주 절망도, 마력석, 설명, 단계].
      골드·경험치 = 노브 × 경과시간 × roundBetween(95−5×(단계−1), 100−5×(단계−1)) × 0.01.
      성공 확률은 떠날 때의 전투력 ÷ 권장 전투력 × 0.85 + 사역마 lh (최저 30%, 최고는 lh 펫 있으면 100%·없으면 95%). 실패하면 골드·경험치가 절반이고 절망도가 LH_FAILDZ 더 오른다.
      중간에 철수하면 지난 시간만큼의 절반만 받는다(마력석 없음). 떠나 있는 동안에는 정기 출정에 참가할 수 없다. 숫자만 고치면 바뀐다. */
   /* 레벨업에 필요한 경험치. 21→22까지는 XP_BASE + XP_STEP×(L-1). 1→2는 40, 21→22는 240.
      22→23부터는 (L-XP_BEND)² / XP_BEND_DIV 를 더한다. 30→31은 355, 50→51은 755, 100→101은 2630.
      이미 쌓인 경험치는 레벨과 그 칸의 비율을 유지한 채 옮긴다. 숫자만 고치면 바뀐다.
      LV_MAX: 기획 만렙(200). js/common/formula.js lvOf · functions/account/xp.js 가 레벨만 막는다.
      누적 경험(C.ex)은 만렙 이후에도 더해질 수 있고, 넘친 경험을 잘라 내지 않는다. */
   const XP_BASE=40,XP_STEP=10,XP_BEND=20,XP_BEND_DIV=4,LV_MAX=200;
   /* 평판(C.rp). 회귀 시 0으로 돌아간다. 최초 0레벨, 만렙 REP_MAX(10).
      1레벨 올릴 때마다 REP_XP(100) 경험. js/common/formula.js repLvOf · repGain. */
   const REP_MAX=10,REP_XP=100;


   // 키, 이름, 시간, 권장 전투력, 골드 노브, 경험치 노브, 완주 절망도, 마력석, 설명, 단계
   const LH=[["near","근교 순찰",1,50,600,650,15,0,"마을 둘레의 숲길을 돌며 떠도는 마수를 쫓아낸다.",1],
   ["forest","검은 숲 토벌",3,100,600,650,25,1,"빛이 들지 않는 숲 깊은 곳, 마수의 둥지를 치운다.",2],
   ["ruin","무너진 성채 원정",6,150,600,650,45,2,"옛 마법소녀들이 지키던 성채. 지금은 마수의 소굴이다.",3],
   ["abyss","심연 변두리 원정",12,200,600,650,65,4,"심연이 시작되는 곳. 돌아오지 못한 이들의 흔적이 남아 있다.",4]];
   const LH_FAILDZ=10,LH_EARLY=.5,LH_EV=["멀리서 마수의 울음소리가 들렸다.","부서진 마법봉 조각을 주웠다.","길 잃은 아이를 마을까지 데려다주었다.","마수 무리와 맞닥뜨려 한바탕 싸웠다.","오래된 결계석이 희미하게 빛나고 있었다.","잠시 모닥불 곁에서 숨을 골랐다.","누군가 남긴 편지를 발견했다. 끝까지 싸우겠다는 다짐이 적혀 있었다.","거대한 마수의 그림자가 스쳐 지나갔다.","마력이 고인 샘에서 상처를 씻었다.","쓰러진 마수에게서 반짝이는 조각이 떨어졌다."];
   const PIC_PX=1200,PIC_MD=360;


   /* 공명 버튼: 같은 상대에게는 3시간에 한 번. 기다려야 하면 남은 시간을 버튼에 보여 주고, 프로필 창이 열려 있는 동안 1초마다 갱신한다. */
   const RES_CD=10800000;
   // 나에게 온 공명 요청을 확인해서 받은 공명 목록에 넣는다.
   /* 공명 수락·거절: 친구가 청한 공명은 '받은 공명'(C.rqIn)에 쌓이고, 받아들이면 절망도가 내려간다. 수락·거절은 친구 소식(fmsg)으로 상대에게 알린다.
      만료 없음. 같은 상대에게는 대기 중 1건만(res/{to}/{from}).
      알림(note)은 ntin live(resNtin·fmsg rok/rno). 친구 화면 applyRes·syncFr 는 목록·절망만. C.rss/C.fs/C.rkT 워터마크. */


   /* 가방, 무기 강화, 선물 */
   // 아이템: [id, 이름, 설명, 가격]. 마력석은 무기 강화 재료이고, g로 시작하는 id는 친구에게 보내는 선물이다. 숫자는 임시 값이다.
     const ITM=[
      ["mana","마력석","무기를 강화할 때 쓰는 재료.",40],
      ["charm","결계 부적","다음 출정에서 오르는 절망도가 절반으로 줄어든다. 하루에 3개까지 살 수 있다.",50],
      ["map","마수 사냥 지도","다음 출정의 전투 횟수가 3번으로 고정된다. 보상은 원래 정해진 횟수대로 받는다.",70],
      ["flag","용기의 깃발","다음 출정에서 파티 전원의 전투력이 5 오른다.",60],
      ["seal","여왕의 인장","재계약 시험에서 한 번 실패해도 절망도가 오르지 않는다.",120],
      ["candle","계약의 촛불","다음 재계약 시험의 판정에 +5를 더한다. 공방 제작 재료로도 쓴다.",90],
      ["whet","보호의 숫돌","준비해 두면 강화에 실패했을 때 마력석 대신 숫돌이 깨진다(마력석을 돌려받는다). 실패했을 때만 사라진다.",100],
      ["hope","희망의 결정","가방에서 사용하면 내 절망도가 바로 30 내려간다. 타락 중에는 쓸 수 없다.",300],
      ["pfcandy","보라 꽃 설탕 절임","사용하면 절망도 +10, 오늘 하루 절망도 하한 +10 및 전투력 +25. 하루 최대 2개. 조금 더 강해진 듯한 기분이 든다. 「무슨 꽃잎이냐고? 후후...궁금하니?」",0],
      ["g1","작은 꽃다발","친구에게 선물하면, 친구가 원할 때 열어 절망도를 8 낮출 수 있다.",30],
      ["g2","별빛 쿠키","친구에게 선물하면, 친구가 원할 때 열어 절망도를 15 낮출 수 있다.",60],
      ["g3","달빛 편지","친구에게 선물하면, 친구가 원할 때 열어 절망도를 3 낮출 수 있다.",20],
      ["prism","속성의 프리즘","공방에서만 만들 수 있다. 가방에서 사용하면 지금 가진 속성(불·물·바람·땅·빛·어둠) 하나를 아직 없는 다른 속성으로 바꾼다. 되돌릴 수 없고, 사용하면 절망도가 10 오른다.",0],
      ["g4","꿈꾸는 오르골","공방에서만 만들 수 있는 선물. 태엽을 감으면 매지컬 랜드의 자장가가 흐른다. 친구에게 선물하면, 친구가 원할 때 열어 절망도를 25 낮추고 경험치를 30 얻는다.",0],
      ["license","사역마 조련 허가증","가방에서 사용하면 데리고 있을 수 있는 사역마가 1마리 늘어난다(최대 12마리). 여왕의 허가는 시간에 구애되지 않는다.",0],
      ["vtown","마을 이동권","절망을 갈아 잉크를 만들고, 조각을 깎아 각오를 다진다. 지금 설 곳은 당신이 있을 곳이 아니다. 당신은 어디로든 갈 수 있다. 떠나자. 떠나서. 떠나서...",0],
      ["bond","유대의 증거","보내 준 사역마가 마지막으로 남기고 간 작은 증표. 함께한 시간이 길수록 많이 남긴다. 사역마 출정 기본 보상으로도 얻을 수 있다. 상점에서는 팔지 않는다.",0],
      ["milk","매지컬 밀크","마법의 힘을 담은 우유. 먹으면 정말로 키가 클지도 모른다. 단, 사람은 먹지 마시오. 가방에서 사역마에게 주면 그 사역마의 친밀도 상한이 1 오른다(최대 15).",0],
      ["petcan","냠냠 통조림","익숙한 꼬순내가 나는 통조림. 고양이 사역마가 무척 좋아한다.",0],["petfeast","펫 푸드 특식","인간도 먹을 수 있다는 고급 특식. 어쩌면 내가 먹는 것보다 좋은 재료로 만들어졌을지도.",0],
      ["trcyan","청록 변광석","청록빛 변광석. 어둠 속에서 보아도 흐리게 빛난다. 가능성을 바꾸는 가장 여린 빛이다. 사역마의 특성 중 첫 번째를 변경할 수 있다.",0],
      ["trblue","파랑 변광석","파랑빛 변광석. 눈을 감는다 한들 파도 소리가 사라지는 것은 아니다. 가능성을 바꾸는 평온한 소리이다. 사역마의 특성 중 두 번째를 바꿀 수 있다.",0],
      ["trcast","주조 변광석","주조 변광석. 단단하고 굳건하여, 길을 헤맬 때 주저하지 않을 용기를 준다. 사역마의 특성 중 세 번째를 변경한다. 기적을 굴절하여 희망을 빚는다.",0],
      ["rcp","왕명의 펜듈럼","여왕을 한 번 더 알현할 수 있는 자격을 지닌 자들에게 허락된 물건. S급에 다다른 이들에게 새로운 속성의 가능성을 보여준다. 속성이 세 개 미만일 때만 쓸 수 있다. 가방에서 사용하면 재계약 시험에 바로 도전할 수 있고, 그 시험에 성공하면 새 속성을 얻을 확률이 높아진다(50%).",0],
      ["ncloth","밤하늘천","마수의 파편과 당신의 마력을 뽑아 천을 만든다. 당신의 사역마를 위한 준비물 중 하나이다. 상점에서는 팔지 않는다.",0]
   ];
   /* 아이템 도트 그림(32×32): assets/items/{id}.png. 그림이 있는 아이템만 적는다. 그림을 바꾸면 ITEM_IMG_V 를 올려 브라우저가 새로 받게 한다.
      id와 파일 이름이 다르면 ITEM_FILE 에 적는다. 유대의 증거는 bond_gem.png, 검은 왕관의 조각은 piece_of_black_crown.png, 꿈꾸는 오르골은 dream_music_box.png, 조련 허가증은 they_look_very_polite.png, 마을 이동권은 move_to_other_town.png.
      밤하늘천은 i_night_cloth.png.
      삼림·해안·골짜기·심연 조각은 grass_fragile·coast_fragile·valley_fragile·abyss_fragile.
      청록·파랑·주조 변광석은 green_variable·blue_variable·red_variable.
      매지컬 밀크·냠냠 통조림·펫 푸드 특식은 magical_milk·nyam_can·special_pet_food.
      왕명의 펜듈럼은 renew_contract_pendulum. 사용 시 C.rcp=1. 그 상태로 시험 성공 시 새 속성 확률 TRIAL_ATTR_P_RCP.
      세계의 조각·염원의 기틀은 piece_of_world·basis_of_aspiration.
      납품 재료(d_*): c_chewy_meat·c_star_maple_wood·c_fairy_tea_leaves·c_conviction_weapon_piece·c_mistietoe·c_sunrise_petal·c_sparkle_syrup·c_yunseul_powder·c_woody_leather·c_stream_thread·c_midnight_metal_ingot·c_refined_harmotion·c_big_horn.
      납품 가공품: cr_hot_stew·cr_fairy_black_tea·cr_chewy_beef_jerky·cr_magia_tart·cr_steak·cr_ashabel_cookie·cr_sturdy_wooden_fence·cr_door_frame_for_defence·cr_friendly_cart·cr_wooden_training_sword·cr_calowel_crossbow·cr_rigid_splint·cr_holy_bandage·cr_batilica_elixir·cr_night_throwing_potion·cr_warm_water_bottle·cr_sticky_glue·cr_natural_glue·cr_shield_of_resolve·cr_ruling_blade·cr_holy_chain·cr_holy_rocket·cr_dawnhilt_spear·cr_birdsong_whistle. */
   const ITEM_IMG={mana:1,charm:1,map:1,flag:1,seal:1,candle:1,whet:1,hope:1,pfcandy:1,g1:1,g2:1,g3:1,g4:1,prism:1,license:1,vtown:1,m_shard:1,m_herb:1,m_ore:1,m_dew:1,m_ash:1,m_crown:1,m_forest:1,m_coast:1,m_valley:1,m_abyss:1,m_world:1,m_aspire:1,bond:1,trcyan:1,trblue:1,trcast:1,milk:1,petcan:1,petfeast:1,rcp:1,ncloth:1,d_meat:1,d_maple:1,d_tea:1,d_belief:1,d_mistle:1,d_petal:1,d_syrup:1,d_glitter:1,d_leather:1,d_thread:1,d_metal:1,d_harmotion:1,d_bighorn:1,d_stew:1,d_fairtea:1,d_jerky:1,d_tart:1,d_steak:1,d_cookie:1,d_fence:1,d_door:1,d_cart:1,d_practice:1,d_crossbow:1,d_splint:1,d_bandage:1,d_elixir:1,d_throw:1,d_pouch:1,d_glue:1,d_natglue:1,d_shield:1,d_blade:1,d_chain:1,d_locket:1,d_spear:1,d_whistle:1},ITEM_IMG_V=15;
   const ITEM_FILE={bond:"bond_gem",m_crown:"piece_of_black_crown",g4:"dream_music_box",prism:"elemental_prism",license:"they_look_very_polite",vtown:"move_to_other_town",pfcandy:"purple_flower_candy",m_forest:"grass_fragile",m_coast:"coast_fragile",m_valley:"valley_fragile",m_abyss:"abyss_fragile",m_world:"piece_of_world",m_aspire:"basis_of_aspiration",trcyan:"green_variable",trblue:"blue_variable",trcast:"red_variable",milk:"magical_milk",petcan:"nyam_can",petfeast:"special_pet_food",rcp:"renew_contract_pendulum",ncloth:"i_night_cloth",d_meat:"c_chewy_meat",d_maple:"c_star_maple_wood",d_tea:"c_fairy_tea_leaves",d_belief:"c_conviction_weapon_piece",d_mistle:"c_mistietoe",d_petal:"c_sunrise_petal",d_syrup:"c_sparkle_syrup",d_glitter:"c_yunseul_powder",d_leather:"c_woody_leather",d_thread:"c_stream_thread",d_metal:"c_midnight_metal_ingot",d_harmotion:"c_refined_harmotion",d_bighorn:"c_big_horn",d_stew:"cr_hot_stew",d_fairtea:"cr_fairy_black_tea",d_jerky:"cr_chewy_beef_jerky",d_tart:"cr_magia_tart",d_steak:"cr_steak",d_cookie:"cr_ashabel_cookie",d_fence:"cr_sturdy_wooden_fence",d_door:"cr_door_frame_for_defence",d_cart:"cr_friendly_cart",d_practice:"cr_wooden_training_sword",d_crossbow:"cr_calowel_crossbow",d_splint:"cr_rigid_splint",d_bandage:"cr_holy_bandage",d_elixir:"cr_batilica_elixir",d_throw:"cr_night_throwing_potion",d_pouch:"cr_warm_water_bottle",d_glue:"cr_sticky_glue",d_natglue:"cr_natural_glue",d_shield:"cr_shield_of_resolve",d_blade:"cr_ruling_blade",d_chain:"cr_holy_chain",d_locket:"cr_holy_rocket",d_spear:"cr_dawnhilt_spear",d_whistle:"cr_birdsong_whistle"};
   const GV={g1:8,g2:15,g3:3,g4:25},HOPE_DZ=30;
   /* 공방에서만 만드는 아이템(상점에 나오지 않는다)과, 선물을 열 때 함께 얻는 경험치. 제작법은 data/craft.js 의 RCP. 숫자만 고치면 바뀐다. */
   const CRAFT_ONLY={g4:1,prism:1,license:1,vtown:1,milk:1,petcan:1,petfeast:1,trcyan:1,trblue:1,trcast:1,rcp:1,ncloth:1},MERCHANT_ONLY={pfcandy:1},GIFT_EX={g4:30};
   /* 사역마를 보내 줄 때만 얻는 특수 아이템(상점에 나오지 않는다). 얼마나 주는지는 data/pets.js 의 PET_BOND. */
   const PET_ONLY={bond:1};
   /* 속성의 프리즘: 사용하면 속성 하나를 바꾸고 절망도가 PRISM_DZ 오른다. 동작은 js/create/craft.js 의 prism… */
   const PRISM_DZ=10;
   /* 마을 이동권: 가방에서 쓰면 C.v 만 바꾼다(시설 기여·vfac 이관 없음). 시설 일일 flags.flag 는 유지. js/create/craft.js vtown… */
   // 소모품: 가방에서 '사용 준비'를 눌러 두면 다음 출정이나 시험에서 쓰인다.
   const USE={charm:"출정",map:"출정",flag:"출정",seal:"시험",candle:"시험",whet:"강화"},CHARM_MAX=3,PFCANDY_MAX=2;
   // 강화 성공 확률(%): 현재 단계 0→+1, +1→+2 ... +4→+5 순서. 숫자만 고치면 바뀐다. 실패하면 마력석만 사라지고 단계는 그대로다(보호의 숫돌을 준비하면 마력석도 지켜 준다).
   const UPR=[90,75,60,45,30];
   // 받은 선물: 보낸 친구가 정한 선물 종류만 인정하고, 한 번에 최대 40까지 절망도를 낮춘다.
   /* 선물 LIVE: ginbox/{받는이}/{고유id} 만. 일일·슬롯(0~3)·GIFT_DAY·C.gsl 삭제됨. 알림은 ntin.
      TODO(선물 LEGACY 제거): gift/{to}/{from}/{0~3}·c.rg 잔여가 없으면
      js/main.js ginPullGift·ginMigrate·giftSweep·C.gs·giftBoxMerge 와 RTDB gift/·giftn 규칙을 걷어낸다.
      규칙: ginbox 는 $to 읽기/지우기·호환 이관, 보낸이(u) 쓰기. */
   const DAY_MS=86400000; /* 공지 TTL 등 공용. 선물 일일 한도와는 무관. */
   /* 받은 선물함(ginbox): 최대 RG_MAX개. 넘치면 가장 오래된 것부터 지운다.
      열어 쓰면 효과만큼 절망도가 내려간다. 다시 보낼 수 없고, 타락 중에는 쓸 수 없다. */
   const RG_MAX=30;


   /* 캐릭터 설정: 외관, 성격, 마법, 기타를 자유롭게 적고 언제든 고친다. 다른 사람의 프로필 창에도 보인다. */
   const PF=[["ap","외관"],["pe","성격"],["mg","마법"],["et","기타"]];
   // 전투를 이어서 진행한다. 선택지 이벤트를 만나면 멈추고 파티의 선택을 기다린다.
   /* 전투 판정: 백면체 주사위(1~100)를 굴려 대성공 · 성공 · 실패 · 대실패를 정한다.
      권장(적정) 전투력(2026-11, 반올림) = 57×전투번호×(df×(0.95−0.1×전투번호)) + 15×df×(randbetween(7,17)×0.1). 구식 (BT_BASE+BT_STEP×전투번호)×df.
      성공 기준치 T = round(50 + BT_K×(파티P÷권장 − 1))(15~85). 식은 js/room.js / functions/sim/engine.js.
      평균 전투력 500 기준으로 맞춰 두었다. 주사위 ≤ T/5 → 대성공, ≤ T → 성공, ≤ max(80, T+40)(최대 95) → 실패, 그 위·96+ → 대실패.
      폭은 BJ_SOFT·BJ_LOW·BJ_HARD. 실패는 계속 나아가고 대실패는 퇴각. 실제 판정 상수는 scripts/pack-sim.js(배포→tables.js). */
   const BJ=[{n:"대실패",ex:0,dz:10,t:["마수 무리에 포위당해 간신히 퇴각했다.","공격이 모두 빗나가고 파티가 무너졌다.","예상보다 훨씬 강한 마수에게 짓밟혔다."]},
   {n:"실패",ex:2,dz:5,t:["밀려났지만 이를 악물고 버텨 냈다.","상처를 입었지만 겨우 길을 열었다.","마수를 놓쳤지만 다시 대열을 정비했다."]},
   {n:"성공",ex:8,dz:0,t:["마수 무리를 쓰러뜨렸다.","호흡을 맞춰 마수를 정리했다.","침착하게 마수를 하나씩 베어 냈다."]},
   {n:"대성공",ex:15,dz:-2,t:["완벽한 연계로 마수를 한순간에 쓸어버렸다!","마력이 폭발하며 마수 무리를 단숨에 소멸시켰다!","빈틈 하나 없는 움직임으로 마수를 압도했다!"]}];
   const EARTH_P=.5;
   // 낫(수확의 일격): 파티에 낫을 든 사람이 있으면 대성공 범위가 기준치의 1/5에서 1/SCY_CRIT로 넓어진다.
   // 낫의 대가(장착자 출정 후 절망도)는 SCY_DZ. 전투력은 WP[2][3]=10, 강화 단계당 +1 → +5에서 15.
   const SCY_CRIT=3.5,SCY_DZ=3;
   // 문장은 출발 시각(phaseAt)부터 2.2초마다 드러난다. 방장 화면이 꺼져도 시각은 흐른다.
   // 선택 마감과 결과 기록은 방에 있는 누구든 한 번만 이어 쓴다. 끝난 방은 결과 공개 뒤 1분이 지나면 지운다.
   const ROOM_KEEP=60000;


   /* 정기 출정: 5분마다 출정 10개(XN)가 시각에 맞춰 열린다.
      방 성급은 X_STARS 표가 아니라 isAbyss(s,i)+시드(d=심연4 또는 1+p(3)). 클라 xInfo·서버 expeditionInfo 동일.
      누가 만드는 방이 아니라 현재 시각으로 계산하므로 모두에게 같은 출정이 보이고, 방장이 없어서 유령방이 생기지 않는다.
      전투 기록은 각자 자기 자리만 rooms/xm{묶음}_e{번호}/{나}에 남긴다. 마을 목록은 rooms/xn{묶음}_e{번호}/{나}에 이름과 참가 시각만 두고, 그 가벼운 기록만 연결한다.
      화면 참가·취소는 마감(출발 2분 전)까지다. 서버만 마감 후 X_JOIN_GRACE(5초)까지 찍힌 jt 를 파티에 넣어, 시계·전송 지연으로 마감 직후 찍힌 참가를 빈 파티로 버리지 않는다.
      전투와 이벤트는 서버 함수가 출정 번호를 씨앗으로 계산해 rooms/xr{묶음}_{번호}에 남긴다.
      서버 지급(Functions/account + sim/xpay): done 시 accounts 작은 경로 PATCH + rooms/xr…/pay/{uid} 원장 1회 + c/nt 보상 알림(클라 note 금지).
        · 경제: gd/ex/cl/prog · 재료·단서 · 절망(dz)
        · fx: mm/gi/tc/rb/wa/wp/dh
        · 소모: 부적·깃발·지도·출정 스킬(arm 해제·sk.used)
        · 펫: 친밀도 XP · 알(eggs/eggsEv/eggsEv2/eggsEv3) · 수집가(재료)·까마귀·고독 마력석
      산식·배율·확률은 functions/account/boost.js (클라 settle 과 맞춤). 숫자를 고치면 Functions 배포.
      클라는 pay 가 있으면 위 칸은 올리지 않고 문구·통계·칭호·UI 만 settle. (배포: 신클라 먼저 → Functions.)
      선택지 투표는 rooms/xv{출정}_c{번호}/{나}에 기록하고, 마감 시각까지 들어온 표만 센다. */
   const XS=300000,XN=10,XCLOSE=120000,X_JOIN_GRACE=5000,XSTEP=2200,XKEEP=24;
   /* 출정 진행은 출발 후 X_RUN_MAX 안에 끝난다.
      결과가 끝나면 live/xdrop/{묶음}_{번호}에 지울 시각(endAt+X_DROP, 빈 방은 now+X_DROP)을 남긴다(브라우저 xMarkDone·서버 출정 종료 모두).
      이미 더 늦은 예약이 있으면 유지하고, 더 이른 예약만 endAt 기준으로 늦춘다.
      expireMarch 는 그 맵만 읽어 시각이 지난 자리(xm)·예전 xn·표(xv)·결과(xr)를 지운다. 자리 done 을 슬롯마다 묻지 않는다.
      참가는 xm 한 칸만 쓴다(이름 목록 xn·자리 ts 는 쓰지 않는다). 표는 xv 에 고른 값만 남긴다.
      xdrop 이 없으면 출발 후 X_HARD_LIMIT(20분)이 지난 슬롯을 그 함수가 지운다.
      끝난 뒤 X_QUIT(1분)이 지났거나 출발 후 X_STUCK(5분)이 지났으면 나가기로 정기 토벌 목록(openRooms)으로 돌아갈 수 있다(계정 보상은 서버 지급, 나가기와 무관).
      X_AFTER 는 예전에 만든 파티 방(매지컬 마치) 정리에만 쓴다. */
   const X_RUN_MAX=10*60000,X_AFTER=10*60000,X_DROP=2*60000,X_QUIT=60000,X_STUCK=5*60000;
   const XPL=["외곽","폐허","숲길","지하수로","옛 성채","묘지","포탈 흔적","버려진 광산","안개 골짜기","무너진 다리"];
   // 위험도: df = 마수 강함(권장 전투력) 배율, rw = 보상 배율. 숫자만 고치면 바뀐다.
   // 권장 전투력 식·BT_* 는 js/room.js(클라) / scripts/pack-sim.js→functions/sim(서버). 참가 때 올리는 것은 개인 p(me)뿐.
   const XDF=[null,{n:"위험도 ★",df:.85,rw:1},{n:"위험도 ★★",df:1,rw:1.2},{n:"위험도 ★★★",df:1.2,rw:1.4},{n:"위험도 ★★★★ 심연",df:1.45,rw:1.5,dz:1.5}];
   /* 심연: 묶음마다 1~2개가 열리는 가장 위험한 출정. 권장 전투력이 훨씬 높고(1.45배), 보상은 1.5배, 전투에서 오르는 절망도는 1.5배.
      전투력 ABYSS_MIN 이상만 참가할 수 있다. 끝까지 토벌하면 칭호 '심연을 걷는 자'. 숫자만 고치면 바뀐다. */
   const ABYSS_MIN=450,ABYSS_PL=["심연의 입구","심연 · 잊힌 제단","심연 · 무저갱","심연 · 검은 왕좌","심연 · 끝없는 회랑"];
   // 정기 출정 한 방의 정원. 인원별 보상 배율은 settle()의 [0, 1명 … 7명] 표에서 고친다.
   const XMAX=7;
   // 내가 참가한 출정을 진행한다. 화면을 보고 있지 않아도 돌아가서 결과와 보상을 받는다.
   // 출정이 서버 문제 등으로 끝나지 못하면 캐릭터가 출정에 묶이지 않도록 정리한다(시간 제한, 직접 정리 버튼).
   // X_FETCH_GIVEUP: 출발 후 xr 미수신·빈 응답 대기 한도(클라 X_XR_MISS 와 동일). T0 에는 calc=1 로 roomCalc 를 깨우고, expireMarch(1분)는 백업이다.
   // X_EMPTY_RETRY: T0 직후 빈 파티(empty)로 찍혀도 이 시간 안에는 xm 을 다시 읽어 파티를 살린다(늦은 자리 set·백그라운드 탭 대비).
   const X_FETCH_GIVEUP=5*60000,X_HARD_LIMIT=20*60000,X_EMPTY_RETRY=60000;


   /* 상점 */
   // 무기: [이름, 설명, 가격, 전투력 보너스]. 숫자는 임시 값이다.
   /* 완드(무기 5번). 기본 전투력 WP[5][3]=8, 강화 단계당 +1.
      · WAND_EX: 장착 시 출정 경험치 +강화×2%(예: +4 → +8%). 클라 settle wx · 서버 marchMuls.
      옛 고정 +8%(옛 15%→8%)는 삭제. */
   const WAND_EX=.02;
   /* 총(무기 1번). 기본 전투력 WP[1][3]=6, 강화는 wup(다른 무기와 같이 단계당 +1).
      · GUN_EGG: 장착 시 알 획득 확률에 강화 단계×0.5%p (예: +4 → +2%p). 클라 petDrop · 서버 marchSide.
      · GUN_ITM: 장착 시 공방 재료(MAT_DROP 줄마다) 획득 −5%p. 납품 d_*(PROD_MAT_DROP)에는 미적용. 클라 matGain · 서버 rollMats.
      옛 효과(재계약 시험 운 최소 8)는 삭제됨. */
   const GUN_EGG=.005,GUN_ITM=.05;
   /* 방패(무기 3번). 기본 전투력 WP[3][3]=8, 강화 단계당 +1.
      · SHIELD_DZ: 파티에 방패를 든 사람마다 그 강화 단계×1%p 만큼, 출정 후 오르는 절망도를 줄인다(합산, ×(1−pct)).
        좌석 me().wu 에 장착 무기 강화가 찍혀야 한다. 클라 settle · 서버 marchSide.
      옛 효과(실패 시 절망 12·시험 실패 완화)는 삭제됨. */
   const SHIELD_DZ=.01;
   /* 오브(무기 4번). 기본 전투력 WP[4][3]=6, 강화 단계당 +1.
      · ORB_ITM: 장착 시 공방 재료(MAT_DROP 줄마다) 획득 +강화×2%p. 납품 d_* 에는 미적용(꿈의 이슬 등은 적용). 클라 matGain · 서버 rollMats.
      · ORB_EX: 장착 시 획득하는 경험치 ×(1−0.05). 클라 settle wx · 서버 marchMuls(완드와 같은 칸).
      옛 효과(공명 절망 추가 −2)는 삭제됨. */
   const ORB_ITM=.02,ORB_EX=.05;

   const WP=[
      ["검","가장 기본이 되는 근접 무기. 예리한 날은 정직하게 화답한다.",80,8],
      ["총","스코프가 달린 마총. 넓은 곳을 살필 수 있어 출정 중 사역마의 알을 찾기 좋다.",90,6],
      ["낫","마수를 베는 수확의 낫. 마수들을 공포에 질리게 해 토벌 대성공 확률을 높인다.",90,10],
      ["방패","몸을 지키는 방패. 이것을 쥔 이들의 등은 모두의 절망을 가라앉힌다.",80,8],
      ["오브","길을 밝히는 빛. 어두운 곳에 숨은 재료를 찾게 돕는다.",90,6],
      ["완드","마법을 곧게 뻗는 지팡이. 주인과 공명해 성장을 돕는다.",80,8],
      ["스태프","큰 마력을 다루는 긴 지팡이. 마법의 길이 되어 모두의 마법을 지원한다.",120,8]
   ];
   /* 스태프(무기 6번). 기본 전투력 8. 파티 전투력 +장착자 강화 최댓값(me().wu). 옛 고정 +2·합산 삭제. 클라 stfParty · 서버 engine startSim. */
   /* 정기 출정 알림음: 출발할 때(T0가 되는 순간)와 결과가 나올 때 울린다. 성공은 밝은 세 음, 실패는 낮은 두 음.
      [주파수(Hz), 시작 시각(초), 길이(초)]만 고치면 소리가 바뀐다. 브라우저는 화면을 한 번이라도 누른 뒤에만 소리를 낸다. */
   const XSND={start:[[523,0,.16],[659,.15,.16],[784,.3,.3]],win:[[784,0,.14],[988,.13,.14],[1319,.26,.4]],lose:[[392,0,.25],[294,.22,.45]]};


   /* 일일 의뢰: 하루에 3개를 뽑는다. 뽑힌 순간의 기록을 기준으로, 그 뒤에 늘어난 횟수가 진행도다.
      [id, 내용, 목표 횟수, 기록에서 횟수를 세는 방법, 보상(g=골드, m=마력석), 혼자 하기에서도 가능한지]. 숫자만 고치면 바뀐다. */
   const DQ=[["march","출정에 1번 나가기",1,s=>(s.huntsWon||0)+(s.huntsLost||0),{g:30},1],
   ["win","토벌에 2번 성공하기",2,s=>s.huntsWon||0,{m:1},1],
   ["buy","상점에서 물건 1번 사기",1,s=>s.purchases||0,{g:20},1],
   ["boss","보스 레이드나 이벤트 보스에서 1번 공격하기",1,s=>s.bossHits||0,{g:25},1],
   ["res","다른 마법소녀에게 2번 공명하기",2,s=>s.resonances||0,{g:25},0],
   ["gift","친구에게 선물 1번 보내기",1,s=>s.gifts||0,{g:30},0],
   ["chat","채팅 3번 하기",3,s=>s.chats||0,{g:20},0],
   ["craft","공방에서 1번 제작하기",1,s=>s.crafts||0,{g:20},1]];
   const DQ_BONUS={g:30,m:1},DQ_N=3;


   /* 마법: 속성마다 마법이 하나씩 있다. 가방 화면에서 '준비'해 두면 다음 해당 상황에서 쓰이고, 쓸 때 마력을 1 쓴다.
      마력은 하루 2 + (속성 수 - 1)이고(각성자 +2), 매일 밤 12시에 회복된다. 준비만 해 두고 안 쓴 마법도 그때 풀린다. */
   const SK={불:{id:"fire",nm:"홍련의 일격",d:"다음 몬스터 웨이브 공격의 피해가 2배가 된다.",w:"몬스터 웨이브"},
   물:{id:"water",nm:"정화의 물결",d:"다음 출정에서 파티 전원의 절망도 상승이 10 줄어든다.",w:"출정"},
   /* 바람 pMul: 공방 MAT_DROP 만 ×2. 납품 전용 생활 재료(d_* · PROD_MAT_DROP)는 배율 밖. */
   바람:{id:"wind",nm:"바람의 길잡이",d:"다음 출정 시 파티원의 아이템 습득률을 2배로 높인다.",w:"출정"},
   땅:{id:"earth",nm:"대지의 가호",d:"다음 출정에서 착용한 장비의 효과가 2배로 상승한다.",w:"출정"},
   빛:{id:"light",nm:"구원의 빛",d:"다음 타락/절망 레이드 공격의 피해가 1.5배가 된다.",w:"타락·절망 레이드"},
   어둠:{id:"dark",nm:"그림자 계약",d:"다음 출정에서 파티 전투력이 10 오른다. 대신 내 절망도가 6 더 오른다.",w:"출정"}};
   /* 사역마 출정(무인 상점) 귀환 대사 도감. data/pet-raid.js PEX_EV·PEX_EV_EARLY·PEX_EV_MAP.
      id=pexDexId(제목). 제목의 . # $ [ ] / 는 키에서 _ . nm=원제목. 기록은 서버 pexClaim 이 c/dex/px/{id}=1. */
   const pexDexItems = () =>{
      const L = [];
      const seen = {};
      
      const ds = tx => String (tx || "").replace(/\$\{사역마\s*이름\}/g,"사역마").replace(/\$\{사역마이름\}/g,"사역마");
      const add = (ti, tx, tag, hint) => {
         const id = typeof pexDexId === "function" ? pexDexId(ti) : String(ti || "");
         if (!id || seen[id]) return;
         seen[id] = 1;
         L.push({id, nm : String(ti || id), ds : ds(tx), tag, hint})
      };
      (typeof PEX_EV !== "undefined" && PEX_EV || []).forEach(r => add(r[0], r[1], "공통","사역마 출정 성공 귀환에서 만날 수 있다."));
      (typeof PEX_EV_EARLY !== "undefined" && PEX_EV_EARLY || []).forEach(r => add(r[0], r[1], "중도 귀환", "출정 중 불러오면 만날 수 있다."));
      
      const maps = typeof PEX_EV_MAP !== "undefined" && PEX_EV_MAP || {};
      Object.keys(maps).forEach(k => {
         (maps[k] || []).forEach(r => {
            const nm = (typeof PEXM !== "undefined" && PEXM[k] && PEXM[k][1]) || k;
            add(r[0], r[1], nm, nm + " 출정에서 만날 수 있다.")
         })
      });
      
      return L
   };


   const DEX=[
   {k:"ev",nm:"출정 이벤트",half:{g:100},full:{g:300,m:5},items:()=>EV.concat(...Object.values(VEV)).map(x=>{const v=evVil(x.id),[n,d]=evName(x,v||"A");return{id:x.id,nm:n,ds:d,tag:v?VL[v].n+" 전용":x.o?"선택지":"일반",hint:v?VL[v].n+" 출신과 함께 출정하면 만날 수 있다.":"출정 중에 만날 수 있다."}}).concat(SOLO_EV.map(x=>{const[n,d]=evName(x,"A");return{id:x.id,nm:n,ds:d,tag:"고독한 출정"+(x.o?" · 선택지":""),hint:"혼자 출발하는 고독한 출정에서만 만날 수 있다."}}))},
   {k:"px",nm:"사역마 출정",half:{g:50},full:{g:150,m:2},items:pexDexItems},
   {k:"bs",nm:"보스",half:{g:80},full:{g:200,m:3},items:()=>DBOSS.map(b=>({id:b[0],nm:b[0],ds:b[1]+" 약점: "+b[2]+" 속성.",tag:"오전·오후 보스",hint:"오전·오후 보스로 나타난다. 한 번 공격하면 기록된다."})).concat(WBOSS.map(b=>({id:b[0],nm:b[0],ds:b[1]+" 약점: "+b[2]+" 속성.",tag:"주간 보스",hint:"주간 보스로 나타난다. 한 번 공격하면 기록된다."})))},
   {k:"wp",nm:"무기",half:{g:50},full:{g:150,m:2},items:()=>WP.map((w,i)=>({id:"w"+i,nm:w[0],ds:w[1]+" 전투력 +"+w[3]+".",tag:"무기",hint:"상점에서 살 수 있다."}))},
   {k:"it",nm:"아이템",half:{g:40},full:{g:100,m:1},items:()=>ITM.map(x=>({id:x[0],nm:x[1],ds:x[2],tag:PET_ONLY[x[0]]?"특수":GV[x[0]]!=null?"선물":USE[x[0]]||x[0]==="hope"||x[0]==="pfcandy"||x[0]==="prism"||x[0]==="license"||x[0]==="vtown"||x[0]==="milk"||x[0]==="petcan"||x[0]==="petfeast"||x[0]==="trcyan"||x[0]==="trblue"||x[0]==="trcast"||x[0]==="rcp"?"소모품":"재료",hint:CRAFT_ONLY[x[0]]?"공방에서 한 번 만들면 기록된다.":(x[0]==="petcan"||x[0]==="petfeast")?"성장 기록 › 사역마에서 간식으로 쓴다.":(x[0]==="trcyan"||x[0]==="trblue"||x[0]==="trcast")?"가방에서 사역마 특성을 바꾼다.":MERCHANT_ONLY[x[0]]?"수상한 상인에게서 얻을 수 있다.":PET_ONLY[x[0]]?"사역마를 보내 주거나 사역마 출정에서 얻으면 기록된다.":"상점에서 한 번 사면 기록된다."}))},
   {k:"sk",nm:"마법",half:{m:2},full:{m:5},items:()=>Object.keys(SK).map(a=>({id:SK[a].id,nm:SK[a].nm,ds:SK[a].d,tag:a+" 속성",hint:a+" 속성을 얻거나 프리즘으로 바꾸면 기록된다."}))}];


   /* 알림함: C.nt에 최근 60개까지 저장한다. 종류마다 최근 30개다. [k: 종류, t: 내용, u: 관련된 사람, ts: 시각, r: 읽음] */
   const NTI = {res:["♡",""],gift:["❀",""],fr:["☍",""],title:["✦",""],warn:["!","bad"],fall:["✕","bad"],boss:["⚔",""],march:["⚑",""],raid:["☾","bad"],quest:["✓",""],dex:["❖",""],dm:["✉",""],notice:["📢",""],portal:["☄","bad"],guard:["♜",""],fac:["🏛",""],board:["📝",""],disaster:["⚠","bad"],wave:["⚔","bad"],duel:["⚔",""]};
   /* 알림 종류별 보기: [키, 이름, 포함되는 알림 종류]. 목록에 없는 종류는 '기타'로 모인다. */
   const NT_CAT=[["all","전체",null],["social","교류",["res","gift","fr","dm","board","duel"]],["battle","전투",["boss","march","raid","portal","wave","disaster","fall","warn"]],
   ["grow","성장·보상",["quest","title","dex","fac","guard"]],["notice","공지",["notice"]],["etc","기타",[]]];


   /* 보스 레이드: 오전 보스는 0시~12시, 오후 보스는 12시~24시에 나오고, 주간 보스는 매주 월요일 0시에 바뀐다. 모든 플레이어가 같은 보스의 HP를 함께 깎는다.
      서버에는 wboss/{보스 번호}/{플레이어}에 각자의 누적 피해만 기록해서, 여러 명이 동시에 공격해도 덮어써지지 않는다.
      보스: [이름, 설명, 약점 속성]. 약점 속성을 가진 마법소녀는 피해 30% 증가. */
   const DBOSS=[
      ["그림자 늑대 무리","밤마다 마을 외곽을 맴도는 굶주린 그림자들.","빛"],
      ["울음의 인형사","부서진 인형들을 실로 엮어 끌고 다닌다.","불"],
      ["녹슨 기사","주인을 잃고도 계약을 지키려는 빈 갑옷.","물"],
      ["안개의 마녀","안개 속에서 길 잃은 마음을 부른다.","바람"],
      ["흡혈 나비 여왕","날갯짓마다 희망을 빨아들인다.","땅"],
      ["가면 쓴 광대","웃는 얼굴로 절망을 연기한다.","어둠"],
      ["썩은 정원사","시든 꽃밭에 마법소녀의 꿈을 묻는다.","불"]
   ];

   const WBOSS=[
      ["검은 달의 성녀", "달이 검게 물드는 주에 나타나 기도를 절망으로 바꾼다.","빛"],
      ["끝없는 장례 행렬","관을 멘 행렬이 지날 때마다 누군가 깨어나지 못한다.","불"],
      ["부서진 계약의 사도","깨진 계약서 조각으로 빚어진 거대한 사도.","땅"],
      ["잿빛 고래","하늘을 헤엄치며 마을 위로 잿빛 비를 뿌린다.","바람"]
   ];
   
   // t: 하루 공격 횟수, HP = base + k × 참가자들의 전투력 합(첫 공격 때 기준), dz: 공격할 때 오르는 절망도, hit: 공격 1번 골드, kill: 처치 보상, mvp: 피해 1위 추가 마력석
   // 오전·오후 보스 HP = 3000 + 6.5 × 참가자 전투력 합. 평균 전투력 500 기준으로 6명 이상이 공격 횟수를 다 써야 쓰러진다(상향).
   // 주의: k(참가자 1명이 늘리는 HP)는 한 사람이 공격 횟수를 다 써서 주는 피해(전투력 × 약 2.5 × 3번)보다 작아야 한다. 크면 사람이 늘수록 더 못 잡는다.
   // 주간 보스 HP = 60000 + 22 × 참가자 전투력 합. 일주일 내내 하루 3번씩 공격하는 사람이 4명쯤, 또는 절반쯤 공격하는 사람이 8명쯤 있어야 쓰러진다(상향).
   /* 보스 상향(2차): HP = base + k × 참가자 전투력 합 + m × 가장 강한 참가자의 전투력.
      m 덕분에 전투력이 아주 높은 한 사람이 혼자 잡을 수 없고, k+m이 한 사람이 주는 피해보다 작아서 강한 사람이 끼면 여전히 도움이 된다.
      오전·오후 보스: 전투력 1500 정도인 사람 5명이 공격 횟수를 다 쓰면 쓰러진다(4명이면 반반, 전투력 500이면 10명 이상). 전투력 9500인 사람 혼자로는 거의 못 잡는다.
      주간 보스: 전투력 1500 정도인 사람 4명이 일주일 내내(하루 3번) 공격하거나, 10명이 절반쯤 공격해야 쓰러진다. */
   const BOSS={d:{nm:"오전·오후 보스",until:"반나절마다",t:3,base:25000,k:5.5,m:4.5,dz:2,hit:15,kill:{g:180,m:2},mvp:1},
   w:{nm:"주간 보스",until:"일요일 밤 12시까지",t:3,base:250000,k:12.5,m:44,dz:4,hit:22,kill:{g:400,m:5},mvp:3}};
   
   /* 보스 상향 전에 나온 보스(오늘 오후 보스·이번 주 주간 보스)는 예전 체력 공식을 그대로 쓴다. 공식이 바뀌면서 이미 쓰러진 보스가 되살아나지 않게 하기 위해서다. */
   const BOSS_OLD={d:{base:3000,k:6.5,m:0},w:{base:60000,k:22,m:0}},BOSS_NEW_FROM={d:"d-2026-10-19a",w:"w-2026-10-19"};
   
   /* 오전·오후 보스 체력(3차, 2026-10-19~10-26): 처음 공격 때 그때 기준으로 잡은 전투력의 절망의 마인 체력 × D_HP_X(2배).
      마인 체력 = (300 + 전투력 × 12) × WITCH_HP(3). 정해진 체력은 첫 공격 기록(hp0)에 남아서, 그 보스가 끝날 때까지 모두에게 똑같이 쓰인다. */
   const D_HP_X=2;
   
   /* 새 보스 HP 공식(2026-10-27 오전 보스, 2026-10-26 주간 보스부터).
      오전·오후 = (최고 전투력자의 레벨 + 전투력 × (전투력 - 레벨)) ÷ ((전투력 ÷ 레벨) ^ (레벨 ÷ 전투력)) + 5000.
      주간 = (레벨 + 전투력 × (전투력 - 레벨)) × (전투력 ÷ 레벨) + 50000.
      실제 hp0·누적 피해는 Functions bossHitHp 가 wboss/{id}/_hp 에 굳힌다(클라 추정은 화면용). */
   const BOSS_SCALE_FROM={d:"d-2026-10-27a",w:"w-2026-10-26"};
   
      /* 보스 패턴과 대응: 보스는 BP_MS(20분)마다 행동을 바꾼다. 행동은 시각으로 정해져 모두에게 똑같이 보인다.
      공격할 때 대응 세 가지 중 하나를 고른다. 패턴에 맞는 대응을 고르면 피해가 커지고, 틀리면 손해를 본다.
      · 💢 분노의 돌진: 🛡 방어 태세가 정답(반격을 막고 되받아친다). ⚔ 강타로 덤비면 반격을 맞아 절망도가 3 더 오른다.
      · 💤 지친 숨 고르기: ⚔ 강타가 정답(빈틈에 힘껏, 피해 ×1.3).
      · 🌀 마력 결집: ✦ 약점 노리기가 정답(피해 ×1.8). 약점 노리기는 다른 때 쓰면 피해가 반으로 준다.
      🛡 방어 태세는 언제 써도 공격 때 절망도가 오르지 않는다(돌진 때가 아니면 피해 ×0.7). 숫자만 고치면 바뀐다. */
   const BP_MS=20*60000,BP=[
   {id:"charge",ic:"💢",nm:"분노의 돌진",ds:"눈이 붉게 타오른다. 섣불리 덤비면 반격당한다. 몸을 지켜야 한다.",w:40,best:"def"},
   {id:"rest",ic:"💤",nm:"지친 숨 고르기",ds:"거친 숨을 몰아쉰다. 빈틈투성이다. 힘껏 내려칠 때!",w:35,best:"str"},
   {id:"focus",ic:"🌀",nm:"마력 결집",ds:"마력이 몸 한 점으로 모여든다. 그곳이 바로 약점이다.",w:25,best:"weak"}];
   const BA={str:{ic:"⚔",nm:"강타"},def:{ic:"🛡",nm:"방어 태세"},weak:{ic:"✦",nm:"약점 노리기"}};
   const bpT={};
   /* 타락에서 풀리면 절망도는 그 날 하한 + RECOVER_DZ. 숫자만 고치면 바뀐다. */
   const RECOVER_DZ=30,HIT_CD=120000,SELF_CD=300000,RAID_DZ=2;


   /* 절망의 마인: WITCH_WIN(7일) 안에 WITCH_N(3)번째로 타락하면 평범한 마수가 아니라 '절망의 마인'이 된다.
      ① 체력이 WITCH_HP배이고, 친구가 아니어도 모든 마법소녀가 맞설 수 있다. 강림하면 모두에게 알림이 간다.
      ② 마인이 살아 있는 동안 마인이 태어난 마을에 '마인의 저주'가 내려 그 마을 주민의 자연 회복이 절반이 된다.
      ③ 마인에게 맞서면 절망도가 WITCH_DZ 오른다(일반 타락보다 위험). 대신 공격마다 골드 WITCH_HIT, 마지막 일격은 WITCH_LAST,
         쓰러지면 한 번이라도 맞선 모두가 WITCH_ALL 보상을 받는다.
      ④ 마인이 된 사람은 골드를 FALL_GOLD의 두 배로 잃고, 돌아온 뒤 후유증이 WITCH_SCAR 동안 이어진다. 숫자만 고치면 바뀐다. */
   const WITCH_N=3,WITCH_WIN=7*86400000,WITCH_HP=3,WITCH_DZ=4,WITCH_HIT=15,WITCH_LAST={g:100,m:2},WITCH_ALL={g:60,m:1},WITCH_SCAR=3*3600000;
   /* 타락의 대가: ① 지금 쌓인 경험치를 모두 잃고 레벨이 하나 떨어진다(레벨 1 아래로는 안 떨어진다). ② 가진 골드의 FALL_GOLD만큼을 잃는다.
      ③ 타락한 동안에는 경험치를 얻지 못한다. ④ 되돌아온 뒤에도 SCAR_MS 동안 '타락의 후유증'으로 얻는 경험치가 절반이 된다. 숫자만 고치면 바뀐다. */
   const FALL_GOLD=.1,SCAR_MS=3600000;


   /* 마수 포탈: 매시간 무작위 시각에 마을 한 곳에 포탈이 열린다. 언제 어디에 열릴지는 시각으로 계산해서 모두에게 같다.
      열린 뒤 10분 안에 정해진 인원(새벽 약 10명, 그 밖 약 30명)이 모이면 토벌 성공. 모자라면 모자란 비율만큼 마을 주민이 다친다(최대 P_HURT명).
      다친 주민은 그 뒤 1시간 동안 누구나 치유할 수 있다. 치유는 '치유 시작'을 누르고 1분 뒤 '치유 완료'를 누르면 된다.
      치유계(빛·물 속성 또는 '치유의 손길' 특성)는 한 번에 6명, 그 밖에는 3명을 치유한다. 한 포탈에서 한 사람이 최대 3번.
      서버 기록: portal/{포탈}/j/{나} 참가(한 번만), portal/{포탈}/h/{나} 치유 기록. 숫자만 고치면 바뀐다. */
   const PS=3600000,PGATHER=600000,PHEAL=3600000,PHEAL_WAIT=60000,PHEAL_MAX=3;
   const PNAMES=["하늘의 균열","검은 안개 포탈","핏빛 문","울부짖는 틈","잿빛 소용돌이","뒤틀린 별의 문"];
   // 필요 인원: 새벽(한국 시각 0시~6시)에 열린 포탈은 9~11명, 그 밖의 시간은 27~33명. 숫자만 고치면 바뀐다.
   const P_DAWN=[9,11],P_DAY=[9,11],P_HURT=30;


   /* 마을 경쟁: 일주일(월요일 0시 시작) 동안 마을 사람들의 점수를 합쳐 순위를 겨룬다. 한 사람의 주간 점수는 최대 1000.
      점수: 정기 출정 성공 10(위험도에 따라 10~15), 실패 2 · 보스 공격 3 · 마수 포탈 성공 30, 실패 5 · 치유 10 · 일일 의뢰 모두 완료 15 · 타락한 친구 되돌리기 20.
      지난주 1등 마을에서 점수를 낸 사람은 우승 보상을 받는다. 서버 기록: guard/{주}/{마을}/{나} · 허브 합계 guardt/{주}/{마을}={tot,n} */
   const GUARD_WIN={g:150,m:2};
   /* 공지 목록 페이지 크기 NTC_KEEP(10). loadNotice 첫 장·ntcMore 커서. 벨 tip 1문서·NTC_POLL_MS(5분). */
   const NTC_KEEP=10,NTC_POLL_MS=300000;


   /* 튜토리얼: 처음 하는 사람을 위한 단계별 안내. 해낸 단계는 자동으로 체크되고 보상을 받을 수 있다. 모두 받으면 완료 보상과 칭호 '새내기 졸업'.
      C.tut = {got:{단계:1}, done:완료 보상 받음, hide:칸 숨김}. 단계: [id, 제목, 하는 법, 해냈는지, 보상, 바로 가기]. 숫자만 고치면 바뀐다. */
   const TUT=[
   ["pf","프로필 꾸미기","마을 화면의 '프로필 편집'에서 사진이나 외관·성격 같은 캐릭터 설정을 적어 보자. 다른 사람이 내 프로필을 눌렀을 때 보인다.",c=>!!c.img||Object.values(c.pf||{}).some(v=>String(v||"").trim()),{g:20},()=>{hub();$("#b-edit").click()}],
   ["wp","무기 사서 장착하기","상점에서 무기를 하나 사면 바로 장착된다. 무기마다 특징이 다르고, 전투력이 오르면 출정 판정이 쉬워진다.",c=>c.wp>=0,{g:30},()=>shop()],
   ["mr","정기 출정 다녀오기","마을 메뉴의 '정기 출정'에서 마음에 드는 출정에 참가하자. 5분마다 열리고, 출발 시각에 자동으로 떠난다. 전투는 대성공·성공·실패·대실패로 판정된다.",c=>((c.stats||{}).huntsWon||0)+((c.stats||{}).huntsLost||0)>=1,{m:1},()=>openRooms()],
   ["dq","일일 의뢰 보상 받기","'오늘의 의뢰'를 끝내고 '받기'를 누르자. 매일 밤 12시에 새 의뢰 3개가 나온다.",c=>!!(c.dq&&c.dq.l&&c.dq.l.some(q=>q.c))||((c.stats||{}).dqAll||0)>0,{g:20},()=>hub()],
   ["fr","친구 만들기","채팅이나 친구 화면에서 다른 사람의 프로필을 열고 '친구 추가'를 누르자. 상대가 수락하면 친구가 된다.",c=>Object.keys(c.fr||{}).length>=1,{g:20},()=>friends()],
   ["rs","공명하기","친구의 프로필에서 '공명하기'로 공명을 청하고, 친구가 받아들이면 서로의 절망도가 내려간다. 같은 친구에게는 3시간에 한 번.",c=>((c.stats||{}).resonances||0)>=1,{g:20},()=>friends()],
   ["bs","보스 레이드 공격하기","모두 함께 같은 보스와 싸운다. 공격할 때마다 골드를 받고, 쓰러뜨리면 참가한 모두가 보상을 받는다.",c=>((c.stats||{}).bossHits||0)>=1,{g:20},()=>bossView()],
   ["up","무기 강화해 보기","상점에서 마력석을 사서 가방의 무기 칸에서 강화하자. 실패해도 단계는 떨어지지 않는다.",c=>((c.stats||{}).upgrades||0)+((c.stats||{}).upgradeFails||0)>=1,{m:1},()=>bag()],
   ["pt","마수 포탈 돕기","한 시간에 한 번 예고 없이 열리는 포탈에 출동하거나, 다친 주민을 치유하자. 열리면 화면 위에 알림이 뜬다.",c=>Object.keys(c.pj||{}).length>0||((c.stats||{}).heals||0)>0,{g:30},()=>portalView()]];
   const TUT_DONE={g:100,m:2};


   /* 마을 시설. A·B·C·D 마을은 VL 에 있다. 시설 고유 키와 표시 이름(title)은 따로 둔다.
      키는 저장 경로에, 이름은 화면과 vfac 기록의 t 칸에 쓴다.
      마을 경험치(sum)와 완공 단계(lv)는 vfac/{마을}/{키} 에 같이 둔다. 사람별 기여도는 vfactop/{마을}/{키}/{사람} 에 둔다.
      vfac 의 by 는 그 기여도 중 이미 sum 에 넣은 양이다. 기여도만 있고 sum 에 없는 점수는 차이를 채워 넣는다. */
   const FAC_KEY={spring:"치유의 샘",forge:"대장간",drill:"훈련장",tower:"감시탑",market:"시장",chapel:"성당",library:"서고",workshop:"공방"};
   /* [키, 이름, 설명, 단계당 효과 문구]. 단계 기준(누적 점수)과 효과 크기는 숫자만 고치면 바뀐다. */
   const FAC=[["spring",FAC_KEY.spring,"마을 한가운데 맑은 샘이 솟는다.",l=>"10분마다 자연 회복 +"+l],
   ["forge",FAC_KEY.forge,"마력을 다루는 대장장이가 머문다.",l=>"무기 강화 성공 확률 +"+2*l+"%p"],
   ["drill",FAC_KEY.drill,"마수와의 싸움을 대비하는 훈련장.",l=>"출정 경험치 +"+3*l+"%"],
   ["tower",FAC_KEY.tower,"마수의 움직임을 먼저 읽는 높은 탑.",l=>"출정 전투 판정 +"+l+" (파티 중 가장 높은 감시탑 적용)"],
   ["market",FAC_KEY.market,"떠돌이 상인들이 모여드는 장터.",l=>"상점 가격 "+2*l+"% 할인"],
   ["chapel",FAC_KEY.chapel,"부서진 스테인드글라스 아래 기도하는 곳.",l=>"공명할 때 내 절망도 추가 -"+l],
   ["library",FAC_KEY.library,"여왕의 옛 기록이 잠든 서고.",l=>"재계약 시험 판정 +"+l],
   ["workshop",FAC_KEY.workshop,"마력석을 다듬는 장인들의 공방.",l=>"출정 골드 +"+5*l+"%"]];


   /* 시설 이용: 1단계 이상이면 하루 1회. 일일 기록은 C.flags.flag/{키}=1 (서버 facGo·rfReset).
      시설 이용 효과는 전부 서버 지급(fac-use.js). 아래 [1] 은 LOCAL·문구용. d/u 옛 C.fu 미사용. */
   const FAC_USE={
   spring:[l=>"샘물 마시기: 절망도 -"+(4+2*l),l=>{const b=C.dz;gain(0,-(4+2*l));return "맑은 샘물을 마셨다. 절망도가 "+(b-C.dz)+" 내려갔다."}],
   forge:[l=>"무기 손질: 오늘 하루 무기 전투력 +"+3*l,l=>{const d=today(),add=3*l,base=C.wtmp&&C.wtmp.day===d?Math.max(0,Number(C.wtmp.v)||0):0;C.wtmp={day:d,v:base+add};return "대장장이가 무기를 손봐 주었다. 오늘 하루 무기 전투력 +"+add+(base?" (합 "+C.wtmp.v+")":"")+"."}],
   drill:[l=>"훈련: 경험치 +"+(10+5*l),l=>{gain(10+5*l,0);return "땀 흘려 훈련했다. 경험치 +"+(10+5*l)+"."}],
   tower:[l=>"정찰: 골드 +"+(20+15*l),l=>{C.gd=(C.gd||0)+20+15*l;return "감시탑에서 정찰을 돕고 골드 "+(20+15*l)+"을(를) 받았다."}],
   market:[l=>"특가 상품: "+(l>=3?"별빛 쿠키":"작은 꽃다발")+" 1개",l=>{const id=l>=3?"g2":"g1";C.inv=C.inv||{};C.inv[id]=(C.inv[id]||0)+1;dexAdd("it",id);return "시장의 특가 상품으로 "+ITM.find(x=>x[0]===id)[1]+" 1개를 얻었다."}],
   chapel:[l=>"기도: 다음 공명 효과 증가",()=>{C.rsb=1;return "조용히 기도했다. 다음 공명의 효과가 커진다."}],
   library:[l=>"기록 열람: 다음 재계약 시험 판정 +"+(2+l),l=>{C.tcb=Math.max(C.tcb||0,2+l);return "여왕의 옛 기록을 읽었다. 다음 재계약 시험 판정 +"+(2+l)+"."}],
   workshop:[l=>"부적 받기: 결계 부적 1개",()=>{C.inv=C.inv||{};C.inv.charm=(C.inv.charm||0)+1;dexAdd("it","charm");return "공방에서 결계 부적 1개를 받았다."}]};
   const FAC_LV=[300,800,1600,3000,5000],FAC_STONE=40,FAC_TOTAL=1000;


   /* 희망의 등대: A·B·C·D 네 마을이 함께 짓는 하나뿐인 공동 시설. 효과는 마을과 상관없이 모든 마법소녀에게 적용된다.
      동시 접속자 80명 기준: 1단계는 접속자 한 명당 골드 약 250(하루 안팎), 5단계 완공은 한 명당 약 3,750점(2~3주)이 필요하다.
      '힘을 합쳐야' 하므로, 단계가 오르려면 전체 기여가 기준을 넘는 것과 함께 네 마을 각각이 그 기준의 WF_SHARE(12%) 이상을 보태야 한다.
      (네 마을이 똑같이 나누면 25%씩이니, 한 마을이 그 절반에도 못 미치면 다른 마을이 아무리 모아도 멈춘다.)
      기여는 각자의 플레이어 기록(players/{나}.wf)에 저장하고 모두의 기록을 합쳐 계산한다(서버 규칙 추가 불필요). 숫자만 고치면 바뀐다. */
   /* 등대의 빛(WF_LIGHT): 서버 wflight/go 지급(functions/account/wf-light.js). 클라 로딩·mirror 만. */
   const WF_LV=[20000,50000,100000,180000,300000],WF_SHARE=.12,WF_STONE=50,WF_EXP=.05,WF_GOLD=.05,WF_CALM=.05,WF_PW=10,WF_LIGHT={dz:15,m:1};
   const WF_EFF=["출정 경험치 +"+WF_EXP*100+"%","출정 골드 +"+WF_GOLD*100+"%","오르는 절망도 -"+WF_CALM*100+"%","하루 한 번 '등대의 빛': 절망도 -"+WF_LIGHT.dz+", 마력석 +"+WF_LIGHT.m,"전투력 +"+WF_PW];


   /* 대련장: 무기·레벨·등급·특성·각인은 모두 무시하고, 두 사람이 체력 100·마력 2로 똑같이 시작해 겨루는 1:1 대련.
      다른 것은 오직 '속성 비기'(첫 번째 속성)와 수 읽기뿐이다. 매 판 두 사람이 동시에 행동을 고른다.
      · ⚔ 공격: 상대의 ✦ 마법을 끊는다(마법 쓴 쪽 -22). 공격끼리는 둘 다 -15. ◎ 집중한 상대에게 -15.
      · 🛡 방어: ⚔ 공격을 막고 반격한다(공격한 쪽 -8). 하지만 ✦ 마법에는 뚫린다(-25).
      · ✦ 마법(마력 2): 방어·집중한 상대에게 -25. 마법끼리는 둘 다 -25. 공격에 끊기면 마력만 잃는다.
      · ◎ 집중: 마력 +2(최대 5).
      · ★ 비기(마력 4, 한 대련에 한 번): 속성마다 다른 필살기. 막을 수 없지만, 쓰는 동안은 무방비다.
      10판이 지나면 체력이 많은 쪽이 이긴다. 상대의 선택은 '봉인(암호)'된 채로 먼저 올라가고, 둘 다 고른 뒤에야 열리므로 몰래 볼 수 없다.
      서버 기록: rooms/xa{받는 사람}/{보낸 사람} 대련 신청, rooms/xb{대련}/{나} 내 수 기록(서버 규칙 추가 불필요). 숫자만 고치면 바뀐다. */
   const DU_HP=100,DU_MP0=2,DU_MPMAX=5,DU_MAG=2,DU_FOC=2,DU_SP=4,DU_ROUNDS=10,DU_INV=120000,DU_IDLE=90000,DU_RW={w:20,l:8},DU_DAY=5;
   const DU_ACT={atk:["공격","⚔"],def:["방어","🛡"],mag:["마법","✦"],foc:["집중","◎"],sp:["비기","★"]};
   // DU_TAKE[내 행동][상대 행동] = 내가 받는 피해
   const DU_TAKE={atk:{atk:15,def:8,mag:0,foc:0},def:{atk:0,def:0,mag:25,foc:0},mag:{atk:22,def:0,mag:25,foc:0},foc:{atk:15,def:0,mag:25,foc:0}};
   // 속성 비기: d 상대 피해, h 내 회복, ev 이번 판 상대 공격을 피함, gd 이번 판 받는 피해 0, dr 상대 마력을 0으로
   const DU_SPS={"불":["업화",{d:22},"상대에게 22 피해"],"물":["치유의 물결",{h:20},"체력 20 회복"],"바람":["질풍",{d:14,ev:1},"상대에게 14 피해, 이번 판 상대의 공격·마법을 피한다(비기는 피할 수 없다)"],
   "땅":["대지의 벽",{gd:1},"이번 판 받는 모든 피해 0(상대의 비기까지 막는다). 대신 상대에게 피해를 주지 못한다"],"빛":["심판의 빛",{d:14,h:6},"상대에게 14 피해, 체력 6 회복"],"어둠":["저주",{d:18,dr:1},"상대에게 18 피해, 상대의 마력을 0으로"]};
   const DU_BUSY=1800000;


   /* 대련 이벤트: DEV.t0 ~ DEV.t1 동안 대련 결과로 점수를 모아 순위를 겨룬다. 승리 3점 · 무승부 2점 · 패배 1점.
      같은 상대와의 대련은 하루에 DEV.PAIR번까지만 점수가 된다(친한 사람끼리 점수를 몰아주는 것을 막는다).
      끝나고 DEV.GRACE(1시간)가 지나면 순위가 확정되고, 각자 접속할 때 순위 보상을 한 번 받는다.
      화면은 즉시(낙관), 확정·순위·보상은 서버(functions/duel, duel/q·duel/claim). 숫자·id·기간은 클라 DEV 와 functions/duel/dev.js 를 같이 고친다.
      새 이벤트를 열려면 id·기간·보상만 바꾸면 된다(id가 바뀌면 점수는 0부터 다시 센다). */
   const DEV={id:"duel-ev-20261207",nm:"대련 이벤트",t0:Date.parse("2026-11-28T00:00:00+09:00"),t1:Date.parse("2026-12-08T00:00:00+09:00"),PAIR:2,GRACE:3600000,
   PT:{w:3,d:2,l:1},RW:[{g:1500,m:15},{g:1000,m:10},{g:700,m:7},{g:500,m:5},{g:300,m:3}],JOIN:{n:3,g:100}};
   /* 대련 구인 게시판: rooms/xr/{나} = {n 이름, e 속성, g 등급, m 한마디, ts 올린 시각}. 본인만 올리고 내릴 수 있다(서버 규칙 추가 불필요).
      DUR_TTL(2시간)이 지나면 자동으로 목록에서 빠진다. 대련 중인 사람은 '대련 중'으로 표시된다. 숫자만 고치면 바뀐다. */
   const DUR_TTL=2*3600000,DUR_MSG=40;


   /* 교류 게시판: 글·댓글·대댓글.
      본선: Firestore board/{id}(글·본문·iu), board_c/{id}(댓글·연 글 p==id만 페이지). 사진: Storage board/{id}/{uid}/img.
      목록: where bt==p · select 로 pv·메타만(본문 x 제외) · 페이지당 1쿼리. 지운 글은 board 문서 delete.
      글 열 때 board/{id} get 으로 본문. 댓글 알림: boardCmtNotify → ntin. 클라는 ntin live → note("board").
      글 {bt:"p", ti, pv, x, cc, img?, iu?, pin?}, 댓글 {bt:"c", p, r, x, ed?, off?}. 숫자만 고치면 바뀐다. */
   const BD_MAX=800,BD_TITLE=40,BD_BODY=1000,BD_CMT=300,BD_GAP=8000;
   /* 게시글 사진: Storage + board.iu. 목록에는 img 플래그만, 글을 열 때 iu 1장.
      긴 변 BDI_MAX픽셀 JPEG(최대 약 BDI_KB KB). */
   const BDI_MAX=720,BDI_KB=180;


   /* 휴면 시각
      · la (last active): Firestore activity/{uid}.la 만(본선). 허브 진입 actTouch. 시각은 서버가 적는다(기기 시계 아님).
        dormantSweep 이 서버 시각으로 la <= now-DM_MS 이면 휴면(dm=1) + activity.la 삭제.
      · dm: 휴면 플래그(who/players/accounts). 등록자 최하단 '화원', 공개 사진 삭제, 협회 자동 탈퇴(서버).
      · 협회 탈퇴: 협회 화면에서 직접 나갈 수 있다. 직접 탈퇴는 시즌 회귀 번호마다 한 번(c.gq). 회원 탈퇴도 협회 명부·인원 수·채팅 권한을 지운다.
        C.img(Storage URL)는 남기고, 재접속 때 공개본(players.im·Storage pics)만 다시 맞춘다.
      · DM_MS: 약 2개월(60일).
      캐릭터 플래그 가방은 C.flags (js/flags/flags.js). flag / story_flag. 공개 카드·규칙 추가 없음. */
   const DM_MS=60*24*60*60*1000;
   /* 자연재해: 하루를 6시간씩 넷(한국 시각 0·6·12·18시)으로 나누고, 구간마다 DIS_P 확률로 한 마을에 재해가 닥친다.
      언제 어디에 무엇이 오는지는 시각으로 계산해서 모두에게 같다.
      제압되지 않은 동안만 그 마을 주민에게 효과가 있고, 길어도 그 구간이 끝날 때(최대 6시간)까지다.
      제압되면 그 즉시 효과가 끝나고 시설은 바로 다시 쓸 수 있다.
      누구든(다른 마을 주민도) '재해 대응'으로 진압 점수를 보탤 수 있다.
      재해마다 맞서기 좋은 속성이 있어서, 그 속성을 가진 사람은 대응 점수를 두 배로 보탠다.
      기여는 각자의 기록에 남기고, 진압 진행도는 tally/dr/{재해} 합계만 읽는다. score 전체를 받지 않는다.
      그 합계는 마을·시설에 들어올 때 한 번 읽고, 그 화면에서는 바뀔 때만 받는다. 내 마을이거나 내가 보탠 뒤에는 다른 화면에서 5분마다 읽는다. 탭이 안 보이면 읽지 않는다.
      [키, 이름, 아이콘, 맞서기 좋은 속성, 효과 설명]. 숫자만 고치면 바뀐다. */
   const DIS=[["fire","산불","🔥","물","상점 가격 +20%"],["flood","홍수","🌊","땅","자연 회복량 절반"],["storm","폭풍","🌪","바람","출정 경험치 -20%"],
   ["quake","지진","⛰","빛","마을 시설 효과와 이용이 멈춘다"],["frost","혹한","❄","불","공명 효과 절반"],["eclipse","일식","🌑","어둠","출정 골드 -30%"]];
   const DIS_MS=6*3600000,DIS_P=.6,DIS_GOAL=12,DIS_CD=20*60000,DIS_HIT={g:20},DIS_WIN={g:60,m:1};


   // 자연 회복량: 치유의 샘 단계만큼 늘고, 홍수가 덮친 동안에는 절반.

   /* 마력 각인: 마력석을 써서 내 몸에 영구적인 각인을 새긴다. 무기 강화와 달리 실패가 없고, 무기를 바꿔도 사라지지 않는다.
      [키, 이름, 아이콘, 단계별 효과 문구]. 단계당 효과 크기는 pw(), gain(), 출정 골드 계산에 있는 rnLv(...) 앞 숫자를 고치면 바뀐다.
      새기는 비용은 rnCost(지금 단계)개의 마력석(2, 3, 4, 5, 6 → 각인 하나를 끝까지 새기는 데 20개). */
   const RN=[["pow","힘의 각인","⚔",l=>"전투력 +"+4*l],["calm","평온의 각인","🕊",l=>"오르는 절망도 -"+4*l+"%"],["wis","지혜의 각인","📖",l=>"얻는 경험치 +"+4*l+"%"],["luck","풍요의 각인","💰",l=>"출정 골드 +"+5*l+"%"]];
   const RN_MAX=5;
   /* 각인 도트 그림(32×32): assets/runes/{키}.png. 풍요의 각인만 assets/runes/luck.svg. 그림을 바꾸면 RN_IMG_V 를 올린다. 그림을 그리는 곳은 js/growth/growth.js 의 drawRunes. */
   const RN_IMG_V=2;


   /* 운명의 재계약: 아주 어려운 조건을 모두 채우면, 계약을 다시 맺어 특성을 '무작위로' 바꿀 수 있다.
      지금 특성을 뺀 모든 특성 중 하나가 같은 확률로 나온다(좋지 않은 특성이 나올 수도 있다).
      마지막에 지금 특성과 새 특성 중 하나를 고른다. 대가·쿨타임은 고르기 전에 쓰이므로 취소해도 기회는 사라진다(js/growth/growth.js rtPick).
      조건: 고독한 출정 성공 RT_SOLO회 이상, 토벌 성공 RT_CL회 이상, 마력석 RT_MANA개, 골드 RT_GOLD, 절망도 RT_DZMAX 이하, 지난 재계약에서 RT_CD(4일) 경과, 타락하지 않음.
      대가: 의식이 끝나면 절망도가 RT_DZ 오른다. 숫자만 고치면 바뀐다. */
   const RT_SOLO=5,RT_CL=100,RT_MANA=15,RT_GOLD=2000,RT_DZMAX=30,RT_DZ=40,RT_CD=4*86400000;


   /* 몬스터 웨이브: 매일 정해진 시각(한국 시각 WV_HOURS)에 30분 동안 열리는 공동 방어전.
      마수 무리가 1웨이브부터 10웨이브까지 차례로 몰려오고, 모두가 넣은 피해를 합쳐 앞 웨이브부터 차례로 쓰러뜨린다. 웨이브마다 HP가 WV_GROW배씩 커진다.
      30초에 한 번 공격할 수 있고, 공격할 때마다 골드를 조금 받는다. 30분이 끝나면 막아 낸 웨이브 수만큼 참가자 모두가 보상을 받는다.
      피해 기록은 보스 레이드와 같은 저장 공간(wboss/{웨이브}/{나})에 각자 자기 몫만 남긴다(서버 규칙 추가 불필요).
      평균 전투력 500 기준: 다섯 명이 꾸준히 싸우면 7~8웨이브, 열 명이면 10웨이브까지 노려 볼 만하다. 숫자만 고치면 바뀐다. */
   const WV_HOURS=[13,21],WV_LEN=30*60000,WV_N=10,WV_HP=4000,WV_GROW=1.4,WV_CD=30000,WV_HIT=30;


   /* 웨이브 HP: 1웨이브 HP = 등록자 중 최고 전투력 × WV_K (최소 WV_HP). 1위는 공개 카드를 전투력 순으로 한 명만 읽는다.
      정해진 값은 첫 공격 기록(b0)에 남아 그 웨이브가 끝날 때까지 모두에게 같다.
      첫 공격 기록에 b0가 없는 옛 웨이브는 WV_HP를 쓴다. 보상: 막은 웨이브당 골드 WV_RW.g·경험치 WV_RW.ex, WV_RW.mEvery웨이브마다 마력석 1, 피해 1위 마력석 WV_RW.mvp. */
   const WV_K=8,WV_RW={g:50,ex:15,mEvery:2,mvp:3};
   const WV_NAMES=["굶주린 그림자 떼","썩은 송곳니 무리","울부짖는 박쥐 떼","가시 덩굴 마수","돌가죽 멧돼지 떼","핏빛 늑대 무리","잿빛 거미 군단","뒤틀린 기사단","날개 달린 악몽","웨이브의 군주"];


   /* 재계약 시험: 시험장에 들어가기만 해서는 아무것도 쓰지 않는다. '나아간다'를 처음 누르는 순간 시험이 시작되고,
      그때부터 TRIAL_CD(12시간) 대기 시간이 돌아가며 준비한 계약의 촛불과 여왕의 표식도 그때 쓰인다. 시작 전에 나가면 손해가 없다. */
   /* 재계약 시험 난이도: 층마다 목표 = 31 + 22×등급 + 4×층 (+ 마지막 층 12). 실패는 TRIAL_LIVES번까지 허용하고, 그보다 더 밀려나면 탈락한다.
      요구 레벨에 갓 도달한 캐릭터의 합격률은 약 50%, 레벨을 더 올리거나 촛불 등으로 준비하면 크게 오른다. 숫자만 고치면 바뀐다.
      성공 시 새 속성: 보유 속성이 TRIAL_ATTR_MAX(3) 미만이고 아직 없는 속성이 있으면 TRIAL_ATTR_P 확률로 그중 균등 1개.
      보유 속성이 3개 이상이거나 획득에 실패해도 전투력은 오르지 않는다.
      왕명의 펜듈럼(C.rcp)으로 도전한 뒤 성공하면 TRIAL_ATTR_P_RCP. 계약의 가호면 +0.10(%p). 동작은 js/trial.js. */
   const TRIAL_LIVES=2,TRIAL_ATTR_P=.15,TRIAL_ATTR_P_RCP=.5,TRIAL_ATTR_MAX=3;
