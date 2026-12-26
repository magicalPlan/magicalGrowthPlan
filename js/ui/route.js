/* Hash SPA 라우팅 (서버·RTDB 없음) — 인수인계.
   나루 진입: /master/ · /master/#/town (루트 stub 이 master/ 로 보냄).
   로컬 Live Server: / · /#/town (MGR_BASE="").
   마을: #/town|store|inventory|contract|nero|pet|create|delivery · #/town/guild(협회)
   실전: #/request · #/request/special · #/request/minigame1 · #/request/minigame2
   게시판: #/board/notice|forum
   설정: #/setting/settings|world|story|qa
   채팅·친구·기록: #/chat · #/friends · #/record
   뒤로가기: 세부 경로가 이미 맞으면 화면 함수 재호출 안 함(routeAlready). */
let routeQuiet=false;
const ROUTE_ENTRY=(typeof MGR_BASE==="string"&&MGR_BASE)?(MGR_BASE+"/"):"/";

const ROUTE_VIEW={
 hub:"town",
 guild:"town/guild",
 shop:"store",
 bag:"inventory",
 pact:"contract",
 rooms:"request",room:"request",xm:"request",arena:"request",ord:"request",
 special:"request/special",
 chat:"chat",
 board:"board/forum",ntc:"board/notice",
 friends:"friends",
 setting:"setting/settings",world:"setting/world",wev:"setting/story",wqa:"setting/qa",
 inbox:"record",titles:"record",roster:"record"
};

function routePathRaw(){
 let h=String(location.hash||"").replace(/^#/,"").replace(/^\/+/,"")
 if(!h)return ""
 try{return decodeURIComponent(h)}catch(e){return h}
}
function routeNormalize(p){
 p=String(p||"").replace(/^#/,"").replace(/^\/+/,"")
 if(!p)return p
 if(p==="master")return "town"
 if(p.indexOf("master/")===0)p=p.slice(7)
 if(p==="special")return "request/special"
 if(p==="minigame1")return "request/minigame1"
 if(p==="minigame2")return "request/minigame2"
 if(p==="board")return "board/forum"
 if(p==="setting")return "setting/settings"
 return p
}
function routePath(){return routeNormalize(routePathRaw())}
function routeHash(path){
 const p=routeNormalize(path)
 return "#/"+(p||"town")
}
function routeUrl(path){
 return ROUTE_ENTRY+routeHash(path).replace(/^\//,"")
}
function routePathForView(viewId){
 if(viewId==="mini"&&typeof spCur!=="undefined"&&spCur)
  return routeNormalize(String(spCur.path||spCur.id||""))
 if(viewId==="growth")
  return (typeof growthTabNow==="function"?growthTabNow():"pet")==="shop"?"nero":"pet"
 if(viewId==="craft")
  return (typeof craftTabNow==="function"?craftTabNow():"build")==="delivery"?"delivery":"create"
 return ROUTE_VIEW[viewId]||""
}
function routeAtRoot(){
 let p=String(location.pathname||"/")
 if(p.length>1)p=p.replace(/\/+$/,"")
 if(typeof MGR_BASE==="string"&&MGR_BASE)return p===MGR_BASE||p==="/master"
 return !p||p==="/"||p==="/index.html"||p==="index.html"
}
function routePush(path){
 if(location.protocol==="file:"){
  const h=routeHash(path)
  if(location.hash===h)return
  const prev=routeQuiet;routeQuiet=true
  try{location.hash=h.slice(1)}catch(e){}
  finally{routeQuiet=prev}
  return
 }
 const url=routeUrl(path)
 if(routeAtRoot()&&location.hash===routeHash(path))return
 const prev=routeQuiet;routeQuiet=true
 try{history.pushState({mgr:1},"",url)}catch(e){}
 finally{routeQuiet=prev}
}
function routeReplace(path){
 if(location.protocol==="file:"){
  const h=routeHash(path)
  if(location.hash===h)return
  const prev=routeQuiet;routeQuiet=true
  try{history.replaceState({mgr:1},"",h)}catch(e){try{location.replace(location.pathname+location.search+h)}catch(e2){}}
  finally{routeQuiet=prev}
  return
 }
 const url=routeUrl(path)
 if(routeAtRoot()&&location.hash===routeHash(path))return
 const prev=routeQuiet;routeQuiet=true
 try{history.replaceState({mgr:1},"",url)}catch(e){}
 finally{routeQuiet=prev}
}
/* /chat · /request 등 → /master/#/… (또는 로컬 /#/…) */
function routeMigratePathname(){
 if(location.protocol==="file:")return false
 let p=String(location.pathname||"/")
 if(p.length>1)p=p.replace(/\/+$/,"")
 p=p.replace(/^\/+/,"")
 if(!p||p==="index.html")return false
 if(p==="master"||p==="master/index.html")return false
 if(p.indexOf("master/")===0){
  const rest=p.slice(7)
  if(!rest||ASSET_SKIP(rest))return false
  const path=routeNormalize(rest)
  if(!path)return false
  routeReplace(path)
  return true
 }
 if(/^(js|css|data|models|assets|html|fonts|img)\//.test(p))return false
 let path=""
 try{path=routeNormalize(decodeURIComponent(p))}catch(e){path=routeNormalize(p)}
 if(!path)return false
 routeReplace(path)
 return true
}
function ASSET_SKIP(rest){
 return /^(js|css|data|models|assets|html|fonts|img)(\/|$)/.test(String(rest||""))
}
function routeSync(viewId,push){
 if(routeQuiet||!viewId)return
 const path=routePathForView(viewId)
 if(!path)return
 if(routePath()===path)return
 if(push)routePush(path);else routeReplace(path)
}
function routeGo(path,push){
 path=routeNormalize(path)
 if(push)routePush(path);else routeReplace(path)
 routeApply()
}
function routeAlready(path){
 path=routeNormalize(path)
 const v=typeof curView==="string"?curView:""
 if(!v)return false
 if(path==="town")return v==="hub"
 if(path==="town/guild")return v==="guild"
 if(path==="store")return v==="shop"
 if(path==="inventory")return v==="bag"
 if(path==="contract")return v==="pact"
 if(path==="pet")return v==="growth"&&(typeof growthTabNow==="function"?growthTabNow():"pet")==="pet"
 if(path==="nero")return v==="growth"&&(typeof growthTabNow==="function"?growthTabNow():"pet")==="shop"
 if(path==="create")return v==="craft"&&(typeof craftTabNow==="function"?craftTabNow():"build")==="build"
 if(path==="delivery")return v==="craft"&&(typeof craftTabNow==="function"?craftTabNow():"build")==="delivery"
 if(path==="request")
  return v==="rooms"||v==="room"||v==="xm"||v==="arena"||v==="ord"
 if(path==="request/special")return v==="special"
 if(path==="chat")return v==="chat"
 if(path==="board/forum")return v==="board"
 if(path==="board/notice")return v==="ntc"
 if(path==="friends")return v==="friends"
 if(path==="setting/settings")return v==="setting"
 if(path==="setting/world")return v==="world"
 if(path==="setting/story")return v==="wev"
 if(path==="setting/qa")return v==="wqa"
 if(path==="record")return v==="inbox"||v==="titles"||v==="roster"
 if(typeof spGameByPath==="function"){
  const g=spGameByPath(path)
  if(g)return v==="mini"&&typeof spCur!=="undefined"&&spCur&&spCur.id===g.id
 }
 return false
}
function routeSetGrowthTab(k){
 if(k!=="pet"&&k!=="shop")return
 try{if(typeof grTab!=="undefined")grTab=k;localStorage.setItem("mgr_grtab",k)}catch(e){}
}
function routeSetCraftTab(k){
 if(k!=="build"&&k!=="delivery")return
 try{if(typeof craftTab!=="undefined")craftTab=k;localStorage.setItem("mgr_craft_tab",k)}catch(e){}
}
function routeApply(){
 if(routeQuiet)return
 if(typeof C==="undefined"||!C)return
 const path=routePath()
 if(routeAlready(path)){
  if(typeof navSync==="function")navSync(curView,false)
  return
 }
 routeQuiet=true
 try{
  if(!path||path==="town"){
   if(typeof hub==="function")hub();else if(typeof show==="function")show("hub")
   return
  }
  if(path==="town/guild"){if(typeof guildView==="function")guildView();return}
  if(path==="store"){if(typeof shop==="function")shop();return}
  if(path==="inventory"){if(typeof bag==="function")bag();return}
  if(path==="contract"){if(typeof pact==="function")pact();return}
  if(path==="pet"){
   routeSetGrowthTab("pet")
   if(typeof growth==="function")growth();else if(typeof show==="function")show("growth")
   return
  }
  if(path==="nero"){
   routeSetGrowthTab("shop")
   if(typeof growth==="function")growth();else if(typeof show==="function")show("growth")
   return
  }
  if(path==="create"){
   routeSetCraftTab("build")
   if(typeof craft==="function")craft();else if(typeof show==="function")show("craft")
   return
  }
  if(path==="delivery"){
   routeSetCraftTab("delivery")
   if(typeof craft==="function")craft();else if(typeof show==="function")show("craft")
   return
  }
  if(path==="request"){
   if(typeof openRooms==="function")openRooms();
   else if(typeof ord==="function")ord();
   else if(typeof show==="function")show("rooms")
   return
  }
  if(path==="request/special"){
   if(typeof special==="function")special({noPush:true})
   return
  }
  if(path==="chat"){
   if(typeof ct==="string"&&!ct)ct="g"
   if(typeof chat==="function")chat()
   return
  }
  if(path==="board/forum"||path==="board"){
   if(typeof board==="function")board(null)
   return
  }
  if(path==="board/notice"){
   if(typeof ntcView==="function")ntcView()
   return
  }
  if(path==="friends"){
   if(typeof friends==="function")friends()
   return
  }
  if(path==="setting/settings"||path==="setting"){
   if(typeof show==="function")show("setting")
   if(typeof drawSetting==="function")drawSetting()
   return
  }
  if(path==="setting/world"){
   if(typeof worldView==="function")worldView()
   return
  }
  if(path==="setting/story"){
   if(typeof worldEvent==="function")worldEvent()
   return
  }
  if(path==="setting/qa"){
   if(typeof worldQa==="function")worldQa()
   return
  }
  if(path==="record"){
   if(typeof openRec==="function")openRec()
   return
  }
  if(typeof spGameByPath==="function"){
   const g=spGameByPath(path)
   if(g&&typeof specialPlay==="function"){specialPlay(g.id,false);return}
  }
 }finally{routeQuiet=false}
}
function routeBoot(){
 if(typeof C==="undefined"||!C)return
 routeMigratePathname()
 const path=routePath()
 if(path&&path!=="town")routeApply()
 else if(typeof hub==="function")hub()
}
(()=>{
 /* 나루에서 / 만 열리면 /master/ 로 (stub 과 동일). /master 는 유지. */
 if(location.protocol!=="file:"&&/\.naru\.pub$/i.test(location.hostname||"")){
  let p=String(location.pathname||"/")
  if(p.length>1)p=p.replace(/\/+$/,"")
  if(!p||p==="/"||p==="/index.html"){
   try{location.replace("/master/"+(location.search||"")+(location.hash||""));return}catch(e){}
  }
 }
 window.addEventListener("popstate",()=>{if(!routeQuiet)routeApply()})
 window.addEventListener("hashchange",()=>{if(!routeQuiet)routeApply()})
})();
