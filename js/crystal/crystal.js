/* 하모시온 화면(#v-crystal). 협회 카드 › 협회 둘러보기 dialog(js/guild/guild.js guildDlg) › 「감정의 빛이 모인다...」에서 들어온다.
   화면: html/crystal/crystal.html · 모양: css/crystal/crystal.css */
function crystalView(){
 if(typeof includeHeal==="function"&&!$("#cr-report")){includeHeal();return}
 show("crystal");
 crystalCount(); /* [임시 · 2026-12-28 삭제] 하모시온 집계 표시 */
}
/* [임시 · 2026-12-28 삭제] 모인 하모시온 합계. 집계는 js/crystal/harmotion.js. 화면을 열 때 한 번만 읽는다(폴링 없음). */
async function crystalCount(){
 const el=$("#cr-count");if(!el)return;
 if(typeof hmRead!=="function"){el.hidden=true;return}
 el.hidden=false;el.textContent="모인 하모시온을 세는 중…";
 const n=await hmRead();if($("#v-crystal").hidden)return;
 el.textContent=n==null?"지금은 하모시온을 셀 수 없다.":"지금까지 모인 하모시온 "+n.toLocaleString("ko-KR")+"개"}

if($("#cr-back"))$("#cr-back").onclick=()=>facView();
