/* 앱 버전. 설정 화면·화면 HTML 캐시·CSS ?v= 접미가 이 값을 쓴다.
   화면 HTML·CSS 를 고친 배포에서는 이 문자열과 index.html 의 include.js 주소 뒤 버전을 같이 올린다.
   CSS 는 includeCss(경로, 파일버전) — 실제 URL 은 경로?v=파일버전.APP_VER.
   나루: /css|/js 및 /master/css|/master/js → _naru/routes 가 R2 Location 에 ?v= 유지(cache:0).
   routes.json 에서 /master/css 등을 exclude 하면 플랫폼 302가 ?v= 를 버려 캐시가 안 갈린다. */
var APP_VER="1.0.2.161";

/* 자산 루트 — 인수인계.
   나루(*.naru.pub): MGR_BASE="" → /js·/css… (routes → R2?v=).
   로컬 /master/ 진입: MGR_BASE="/master". 로컬 루트: "".
   index.html 이 MGR_BASE·<base> 를 먼저 심는다. */
var INCLUDE_BASE=typeof MGR_BASE==="string"?MGR_BASE:"";
function includeRoot(p){
 p=String(p||"");
 if(!p||p.charAt(0)==="#"||/^(https?:|data:|blob:)/i.test(p))return p;
 if(p.charAt(0)==="/"){
  if(!INCLUDE_BASE)return p;
  if(p===INCLUDE_BASE||p.indexOf(INCLUDE_BASE+"/")===0)return p;
  return INCLUDE_BASE+p;
 }
 return (INCLUDE_BASE?INCLUDE_BASE+"/":"/")+p.replace(/^\/+/,"")
}

/* head 에서 스타일시트 한 줄. 파일별 버전 + APP_VER 로 캐시를 가른다. link 요소를 돌려 준다. */
function includeCss(href, fileVer){
 var l=document.createElement("link");
 l.rel="stylesheet";
 l.href=includeRoot(href)+"?v="+encodeURIComponent(String(fileVer||"0")+"."+APP_VER);
 document.head.appendChild(l);
 return l;
}
/* 핵심 CSS 가 오기 전 본문 깜빡임(FOUC) 막기. html.css-pending 을 지운다.
   links: includeCss 가 돌려 준 link 배열. 실패·3초 타임아웃이어도 화면은 연다. */
function cssPaintWhen(links){
 var list=links||[],left=0,done=false;
 function go(){
  if(done)return;done=true;
  try{document.documentElement.classList.remove("css-pending")}catch(e){}
 }
 for(var i=0;i<list.length;i++)if(list[i])left++;
 if(!left){go();return}
 function one(){if(--left<=0)go()}
 for(var j=0;j<list.length;j++){
  (function(l){
   if(!l)return;
   try{if(l.sheet){one();return}}catch(e){}
   l.addEventListener("load",one);
   l.addEventListener("error",one);
  })(list[j]);
 }
 setTimeout(go,3000);
}

/* 화면 HTML을 지금 읽고 있는 자리에 붙인다.
   이 호출은 본문을 읽는 동안 끝나야 한다. 아래 게임 스크립트는 버튼과 칸을 바로 찾는다.
   같은 버전의 화면은 이 브라우저에 남겨 두고, 다음 방문에서는 서버에 다시 묻지 않는다. */

/* 안전장치: 저장해 둔 화면이 예전 것이라 칸이 빠져 있으면(버전을 올리지 않고 화면 HTML을 고친 경우),
   저장한 화면을 모두 지우고 한 번만 새로 읽는다. 같은 창에서 두 번 이상 되풀이하지 않는다. */
function includeHeal(){
 try{if(sessionStorage.getItem("mgr_inc_heal"))return false;sessionStorage.setItem("mgr_inc_heal","1")}catch(e){return false}
 try{for(var i=localStorage.length-1;i>=0;i--){var k=localStorage.key(i);if(k&&k.indexOf("mgr_inc_")==0)localStorage.removeItem(k)}}catch(e){}
 location.reload();return true
}
function includeSweep() {
 try{
  var p="mgr_inc_"+APP_VER+"_";
  for(var i=localStorage.length-1;i>=0;i--){
   var k=localStorage.key(i);
   if(k&&k.indexOf("mgr_inc_")==0&&k.indexOf(p)!==0)localStorage.removeItem(k);
  }
 }catch(e){}
}
function includeHtml(src){
 src=includeRoot(src);
 var key="mgr_inc_"+APP_VER+"_"+src,hit="";
 try{hit=localStorage.getItem(key)||""}catch(e){}
 if(!hit){
  var x=new XMLHttpRequest();
  x.open("GET",src+(src.indexOf("?")<0?"?":"&")+"v="+encodeURIComponent(APP_VER),false);
  x.send(null);
  if(x.status!==200||!x.responseText)throw new Error(src+" 를 읽지 못했다");
  hit=x.responseText;
  try{localStorage.setItem(key,hit)}catch(e){}
 }
 document.write(hit);
}
includeSweep();
