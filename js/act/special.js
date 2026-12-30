/* 특별 의뢰(목록·진입).
   화면: html/act/special.html (#v-special) · 본문 자리 html/act/mini.html (#v-mini)
   구역 UI: 납품 재료/제작과 같은 fold-h (연속된 노력 · 평생의 유희 · 찰나의 추억).
   목록: data/act/special-list.js (SPECIAL_CATS · SPECIAL_GAMES) → #sp-list-<cat>.
   상위 메뉴: 실전(html/home/main.html) — 장기 의뢰와 대련 사이.
   주소: #/request/special(목록) · #/{path}(미니, 예: #/request/minigame1). 「← 특별 의뢰」=specialBack → 목록.
   전역 라우팅은 js/ui/route.js. 여기 push 는 routePush 를 우선 쓴다.

   ── 목록·진입 전 불필요 통신 금지 (이 파일 규칙) ─────────────────
   · 목록을 그릴 때 DB.doc / live / onSnapshot / poll / fetch(RTDB) 를 부르지 않는다.
   · special() · specialDraw() · specialPlay() 진입 직전·직후에 계정 저장(save)·친구·채팅·출정
     구독을 새로 열지 않는다. (show() 가 다른 화면 구독은 끄지만, 여기서 다시 켜지 말 것.)
   · 미니게임 정적 스크립트(src)는 「목록 클릭으로 mini 화면에 들어온 뒤」에만 불러도 된다.
     목록만 볼 때는 src 파일을 미리 받지 않는다.
   · 미니게임 안에서 RTDB·HTTP 가 필요하면, 게임 시작 버튼 등 명시적 조작 이후에만 연다.
   · 허용: 로컬 DOM 그리기, localStorage(접기 기억 등 UI만), show() 화면 전환,
     history.pushState·replaceState·back (라우팅만; RTDB 아님).
   ─────────────────────────────────────────────────────────────── */
let spCur=null;
let spRouteSkip=false;

/* 미니 판 정리. 화면을 떠날 때·다시 붙이기 전에 부른다(raf·판 상태). RTDB 없음. */
function spMiniStop(){
 const id=spCur&&spCur.id;
 const m=typeof SP_MINI!=="undefined"&&id&&SP_MINI[id];
 if(m&&typeof m.stop==="function"){try{m.stop()}catch(e){}}
 spMiniPlaySync()
}
/* 판이 떠 있으면 mini-play. 결과 화면에서는 풀어 다시 스크롤한다. css/polish.css */
let spMiniPlayY=0
function spMiniPlaySync(){
 const mini=$("#v-mini"), root=$("#mini-root");
 const on=!!(mini&&!mini.hidden&&root&&(root.querySelector(".cl-stage")||root.querySelector(".mg-cv-wrap")||(root.classList.contains("cm-root")&&root.querySelector(".cm-grid")&&!root.querySelector(".cm-end"))));
 const html=document.documentElement, was=html.classList.contains("mini-play");
 if(on&&!was) spMiniPlayY=window.scrollY||window.pageYOffset||0;
 html.classList.toggle("mini-play", on);
 if(document.body) document.body.classList.toggle("mini-play", on);
 if(!on&&was) window.scrollTo(0, spMiniPlayY)
}
function spMiniPlayWatch(){
 const mini=$("#v-mini"), root=$("#mini-root");
 if(!mini||!root||root._spPlayWatch)return;
 root._spPlayWatch=1;
 const obs=new MutationObserver(()=>spMiniPlaySync());
 obs.observe(root,{childList:true,subtree:true});
 obs.observe(mini,{attributes:true,attributeFilter:["hidden"]});
 spMiniPlaySync()
}

function spGames(){
 return typeof SPECIAL_GAMES!=="undefined"&&Array.isArray(SPECIAL_GAMES)?SPECIAL_GAMES:[]
}
function spCats(){
 return typeof SPECIAL_CATS!=="undefined"&&Array.isArray(SPECIAL_CATS)?SPECIAL_CATS:[
  {id:"daily",nm:"연속된 노력",tag:"일일 던전"},
  {id:"weekly",nm:"평생의 유희",tag:"주간 던전"},
  {id:"mini",nm:"찰나의 추억",tag:"미니게임"}
 ]
}
function spGame(id){
 return spGames().find(g=>g&&g.id===id)||null
}
function spGameByPath(path){
 let p=String(path||"").replace(/^#/,"").replace(/^\/+/,"")
 if(typeof routeNormalize==="function")p=routeNormalize(p)
 return spGames().find(g=>{
  if(!g)return false
  const gp=typeof routeNormalize==="function"?routeNormalize(g.path||g.id):String(g.path||g.id).replace(/^\/+/,"")
  return gp===p||String(g.path||g.id)===p
 })||null
}
function spHashNow(){
 return typeof routePath==="function"?("#/"+routePath()):String(location.hash||"#/")
}
function spPathOf(g){
 if(!g)return "#/request/special"
 const p=String(g.path||g.id||"").replace(/^#/,"").replace(/^\/+/,"")
 const norm=typeof routeNormalize==="function"?routeNormalize(p):p
 return "#/"+(norm||"request/special")
}
function spPush(path){
 const raw=String(path||"").replace(/^#/,"").replace(/^\/+/,"")
 if(typeof routePush==="function"){routePush(raw||"request/special");return}
 const h="#/"+(raw||"request/special")
 if(location.hash===h)return
 spRouteSkip=true
 try{history.pushState({sp:1},"", (typeof ROUTE_ENTRY==="string"?ROUTE_ENTRY:(typeof MGR_BASE==="string"&&MGR_BASE?MGR_BASE+"/":"/"))+h)}catch(e){}
 spRouteSkip=false
}
function spReplace(path){
 const raw=String(path||"").replace(/^#/,"").replace(/^\/+/,"")
 if(typeof routeReplace==="function"){routeReplace(raw||"request/special");return}
 const h="#/"+(raw||"request/special")
 if(location.hash===h)return
 spRouteSkip=true
 try{history.replaceState({sp:1},"", (typeof ROUTE_ENTRY==="string"?ROUTE_ENTRY:(typeof MGR_BASE==="string"&&MGR_BASE?MGR_BASE+"/":"/"))+h)}catch(e){}
 spRouteSkip=false
}
/* 카테고리 접기. 납품(재료·제작)과 같음. 기본 펼침. 키 "0" 이면 접힘(mgr_sp_<catId>). */
function spFoldKey(catId){return "mgr_sp_"+String(catId||"")}
function spFoldOpen(catId){try{return localStorage.getItem(spFoldKey(catId))!=="0"}catch(e){return true}}
function spFold(btn,body,catId,open){
 if(!btn||!body)return
 body.hidden=!open
 btn.textContent=open?"접기 ▲":"펼치기 ▼"
 btn.setAttribute("aria-expanded",open?"true":"false")
 try{localStorage.setItem(spFoldKey(catId),open?"1":"0")}catch(e){}
}
function spBindFolds(){
 spCats().forEach(c=>{
  if(!c||!c.id)return
  const btn=$("#sp-tog-"+c.id),body=$("#sp-box-"+c.id)
  if(!btn||!body||btn._spFold)return
  btn._spFold=1
  btn.onclick=()=>spFold(btn,body,c.id,!!body.hidden)
  spFold(btn,body,c.id,spFoldOpen(c.id))
 })
}
function specialDraw(){
 const list=spGames()
 const cats=spCats()
 const known=new Set(cats.map(c=>c&&c.id).filter(Boolean))
 const by={}
 cats.forEach(c=>{if(c&&c.id)by[c.id]=[]})
 list.forEach(g=>{
  if(!g||!g.id)return
  const k=known.has(g.cat)?g.cat:(by.mini?"mini":(cats[0]&&cats[0].id))
  if(!k||!by[k])return
  by[k].push(g)
 })
 cats.forEach(c=>{
  if(!c||!c.id)return
  const host=$("#sp-list-"+c.id);if(!host)return
  host.innerHTML=""
  const rows=by[c.id]||[]
  if(!rows.length){host.appendChild(elT("p","hint","아직 열린 의뢰가 없다."));return}
  rows.forEach(g=>{
   const row=elT("button","sp-item");row.type="button"
   row.appendChild(elT("b","sp-item-nm",String(g.nm||g.id)))
   if(g.ds)row.appendChild(elT("small","sp-item-ds",String(g.ds)))
   row.onclick=()=>specialPlay(g.id,true)
   host.appendChild(row)
  })
 })
 spBindFolds()
}
/* 목록만. 네트워크·RTDB 없음 — 위 금지 규칙. */
function special(opts){
 if(typeof includeHeal==="function"&&!$("#sp-box-daily")){includeHeal();return}
 const push=!(opts&&opts.noPush)
 if(typeof curView!=="undefined"&&curView==="mini")spMiniStop()
 spCur=null
 show("special")
 specialDraw()
 const m=$("#sp-msg");if(m)m.textContent=""
 if(push)spPush("request/special")
 else if(spHashNow()!=="#/request/special")spReplace("request/special")
}
/* 미니게임 화면. push=true 이면 #/{path} 를 history 에 쌓음.
   RTDB 를 열지 않는다. 게임 본문이 필요하면 mini-root 에만 붙인다. */
function specialPlay(id,push){
 const g=spGame(id)
 if(!g){toast("그 특별 의뢰를 찾지 못했다.");return}
 const same=spCur&&spCur.id===g.id&&typeof curView!=="undefined"&&curView==="mini"
 if(!same)spMiniStop()
 spCur=g
 if(typeof includeHeal==="function"&&!$("#mini-root")){includeHeal();return}
 spBindBack()
 show("mini")
 if(push)spPush(spPathOf(g))
 else if(spHashNow()!==spPathOf(g))spReplace(spPathOf(g))
 const t=$("#mini-title"),s=$("#mini-src"),d=$("#mini-ds"),root=$("#mini-root"),msg=$("#mini-msg")
 if(t)t.textContent=g.nm||g.id
 if(s){s.textContent="";s.hidden=true}
 if(d)d.textContent=g.ds||""
 if(msg)msg.textContent=""
 if(root&&!same){
  root.innerHTML=""
  spMiniLoad(g,root)
 }
}
/* 미니게임 스크립트(g.src)는 mini 화면에 들어온 뒤 한 번만 불러온다(정적 파일, RTDB 아님).
   g.data 가 있으면(미니게임 숫자·그림 데이터 파일) 그것을 먼저 불러온 뒤 g.src 를 불러온다.
   스크립트는 SP_MINI[g.id] = {mount(root,g), stop()} 를 등록한다. 없으면 자리 안내만 보인다. */
const spMiniJs={}
function spMiniLoad(g,root){
 spMiniPlayWatch();
 const go=()=>{
  if(!root.isConnected||!spCur||spCur.id!==g.id)return
  const m=typeof SP_MINI!=="undefined"&&SP_MINI[g.id]
  if(m&&typeof m.mount==="function"){try{m.mount(root,g)}catch(e){root.innerHTML="";root.appendChild(elT("p","hint","미니게임을 열지 못했다."))}return}
  root.innerHTML=""
  root.appendChild(elT("p","hint","미니게임 본문 자리. 실제 로직은 "+(g.src||"src")+" 에 두고 SP_MINI[\""+g.id+"\"] 를 등록하면 된다."))
 }
 if(!g.src||(typeof SP_MINI!=="undefined"&&SP_MINI[g.id])){go();return}
 root.appendChild(elT("p","hint","불러오는 중…"))
 const js=u=>spMiniJs[u]||(spMiniJs[u]=new Promise((ok,no)=>{const s=document.createElement("script");s.src=u+(typeof APP_VER!=="undefined"?"?v="+APP_VER:"");s.onload=ok;s.onerror=()=>{delete spMiniJs[u];no()};document.head.appendChild(s)}))
 if(!spMiniJs[g.src])spMiniJs[g.src]=(g.data?js(g.data).catch(()=>{}):Promise.resolve()).then(()=>new Promise((ok,no)=>{const s=document.createElement("script");s.src=g.src+(typeof APP_VER!=="undefined"?"?v="+APP_VER:"");s.onload=ok;s.onerror=no;document.head.appendChild(s)}))
 spMiniJs[g.src].then(go).catch(()=>{delete spMiniJs[g.src];if(root.isConnected){root.innerHTML="";root.appendChild(elT("p","hint","미니게임 파일을 불러오지 못했다. 새로고침 후 다시 열어 주세요."))}})
}
/* 「← 특별 의뢰」: 미니에서 목록으로. URL 은 replace 로 request/special 에 맞춤(스택에 미니를 남기지 않음). */
function specialBack(){
 spMiniStop()
 if(typeof special==="function")special({noPush:true})
 else if(history.length>1)history.back()
}
function spBindBack(){
 const b=$("#mini-back")
 if(!b||b._spBack)return
 b._spBack=1
 b.onclick=()=>specialBack()
}
spBindBack()
/* hash 적용은 js/ui/route.js 의 routeApply·routeNormalize 가 담당. */
