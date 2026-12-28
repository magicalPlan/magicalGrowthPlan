/* 계약 화면. 마법 → 마력 각인 → 재계약 시험 도전 → 운명의 재계약(한 화면 스크롤).
   화면은 html/pact/pact.html, 재계약 시험 본문은 js/trial.js · html/trial/trial.html.
   마법 그리기는 js/pact/skills.js 의 drawSkills, 각인·운명의 재계약은 js/growth/growth.js 의 drawRunes·drawRetrait. */
function pact(msg){show("pact");
 if(typeof drawSkills==="function")drawSkills();
 if(typeof drawRunes==="function")drawRunes();
 if(typeof trBtnPaint==="function")trBtnPaint($("#b-trial"));
 /* 버튼은 먼저 그리고, 서버 시계를 맞춘 뒤 남은 대기를 다시 그린다. 맞추기 전에는 기기 시계로 보일 수 있다. */
 if(typeof trClock==="function")trClock().then(()=>{const v=$("#v-pact");if(v&&!v.hidden&&typeof trBtnPaint==="function")trBtnPaint($("#b-trial"))});
 if(typeof drawRetrait==="function")drawRetrait();
 const m=$("#pcm");if(m){m.style.color="var(--mu)";m.textContent=msg||""}}
