/* ─────────────────────────────────────────────────────────────────────────────
   [임시 · 2026-12-28 삭제] 하모시온 집계.
   집계 종료. 쓰기(hmAdd·HM_FROM·HM_TO·HM_KEYS·hmOn)는 주석 처리했다. 읽기(hmRead)는 화면 합계 표시에 쓴다.
   목적: 2026-12-21 00:00 ~ 12-27 17:00(KST) 동안 활동량을 정량으로 추산하는 일회성 카운터.
   누가 올렸는지는 남기지 않는다. increment 만 한다.
   저장: RTDB tally/clue/harmotion-2612 = {n, march, clue, lh, pex, dlv, dq, boss, wave}.
     n 은 전체 합계(화면 표시용), 나머지는 항목별. 한 번의 PATCH 로 n 과 항목을 같이 올려 어긋나지 않게 한다.
     기존 tally/clue/$id 규칙(n 숫자·감소 금지)을 그대로 쓴다.

   항목(attribute)과 올리는 곳 (모두 「[임시] 하모시온」 주석이 붙어 있다):
     march  매지컬 마치 결과(성공·실패)  functions/sim/xpay.js hmAddMarch — 서버. 지급 영수증 ok:1 직후, 참가자마다 한 번.
     clue   단서 탐색 완료              js/event-boss/clue.js clueClaim (중도 귀환 제외)
     lh     장기 토벌 완료              js/hub/lh.js          lhClaim (중도 철수 제외)
     pex    사역마 출정 완료            js/growth/raid.js     pexClaim (중복·중도 귀환 제외)
     dlv    납품 완료                   js/create/delivery.js dlvSubmit
     dq     오늘의 의뢰 받기            js/quest/daily.js     drawDQ (의뢰 하나마다, 전체 완료 보너스 제외)
     boss   보스 레이드 타격            js/boss.js            hitBossFast · hitBoss
     wave   몬스터 웨이브 클리어        js/town/wave.js       wvAttack (내 타격으로 막아 낸 웨이브 수만큼)
   읽는 곳: js/crystal/crystal.js crystalCount · html/crystal/crystal.html #cr-count (n 만)

   마감 뒤 정리 순서 (검색어: 지울 곳 「2026-12-28 삭제」 · 고정값으로 바꿀 곳 「하모시온 고정」)
     1. 12-27 17:00 이 지난 뒤 RTDB tally/clue/harmotion-2612 의 n(최종 합계)을 적어 둔다.
     2. 고정: data/crystal/rewards.js 에 const CR_TOTAL=최종합계; 를 넣고, js/crystal/crystal.js crystalCount 가 그 값을 쓰게 한다.
        #cr-count 칸과 css .cr-count 는 고정 합계를 보여 주므로 남긴다.
     3. 삭제: 이 파일 전체, index.html · scripts/naru-site-root/index.html 의 script 한 줄씩, 위 hmAdd 호출들, #cr-period.
     4. 삭제: functions/sim/xpay.js 의 [임시] 블록과 hmAddMarch 호출 두 줄(Functions 재배포).
     5. 보상은 수동 지급. RTDB 칸은 지급과 분석이 끝난 뒤 콘솔에서 지운다.
   ───────────────────────────────────────────────────────────────────────────── */
// 집계 종료. 합계를 더 올리지 않는다.
// const HM_FROM=Date.UTC(2026,11,20,15);   /* 2026-12-21 00:00 KST */
// const HM_TO=Date.UTC(2026,11,27,8);      /* 2026-12-27 17:00 KST */
// const HM_KEYS=["clue","lh","pex","dlv","dq","boss","wave"];
// const hmOn=()=>{const t=Date.now();return t>=HM_FROM&&t<HM_TO};
// function hmAdd(key,n){
//  n=n==null?1:Math.trunc(Number(n)||0);
//  if(HM_KEYS.indexOf(key)<0||n<=0||!hmOn()||!DB||!UID||typeof XON==="function"&&!XON())return;
//  const inc=()=>typeof apiInc==="function"?apiInc(n):{".sv":{"increment":n}};
//  DB.doc(HM_PATH).patch({n:inc(),[key]:inc()}).catch(()=>{})}
const HM_PATH="tally/clue/harmotion-2612";
async function hmRead(){
 if(!DB||typeof XON==="function"&&!XON())return null;
 try{const s=await DB.doc(HM_PATH).get(),v=s.exists?s.data():null;return Math.max(0,Number(v&&v.n)||0)}catch(e){return null}}
