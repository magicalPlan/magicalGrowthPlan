/* Pathname SPA 라우팅 (서버·RTDB 없음) — 인수인계.
   모든 화면 URL 은 /master/… 아래(나루 include 를 /master·/master/* 만으로 단순화).
   마을: /master/town|store|inventory|contract|nero|pet|create|delivery
   실전: /master/request · /master/request/special · /master/request/minigame1
   게시판: /master/board/notice|forum
   설정: /master/setting/settings|world|story|qa
   채팅·친구·기록: /master/chat · /master/friends · /master/record
   옛 /chat·/request·#/… 는 routeNormalize·_naru/routes.js 302 로 /master/… 로 옮김.
   뒤로가기: 세부 경로가 이미 맞으면 화면 함수 재호출 안 함(routeAlready).

   서버 폴백(필수 짝 · 편법 아님):
   · 새로고침·북마크는 _naru/routes.json include + routes.js 가 index.html 을 줌.
   · /master 를 루트(/)로만 접으면 탭 history·딥링크가 깨짐(한때 회귀). 복구 유지.
   · 경로 추가·삭제 시 routes.json include 와 여기 ROUTE_VIEW·routeApply·routeAlready 를 같이.
   · 자산은 /master/js|css|… (R2). index <base>·INCLUDE_BASE·routes exclude 와 짝. */
let routeQuiet=false;

const ROUTE_VIEW={
 hub:"master/town",
 shop:"master/store",
 bag:"master/inventory",
 pact:"master/contract",
 /* craft·growth 는 routePathForView 에서 탭별 분기 */
 rooms:"master/request",room:"master/request",xm:"master/request",arena:"master/request",ord:"master/request",
 special:"master/request/special",
 chat:"master/chat",
 board:"master/board/forum",ntc:"master/board/notice",
 friends:"master/friends",
 setting:"master/setting/settings",world:"master/setting/world",wev:"master/setting/story",wqa:"master/setting/qa",
 inbox:"master/record",titles:"master/record",roster:"master/record"
};

function routePathRaw(){
 if(location.protocol==="file:")return ""
 let p=String(location.pathname||"/")
 if(p.length>1)p=p.replace(/\/+$/,"")
 p=p.replace(/^\/+/,"")
 if(!p||p==="index.html")return ""
 return decodeURIComponent(p)
}
/* 구 주소(/chat·/request/…)·짧은 별칭 → /master/… 정규형. */
function routeNormalize(p){
 p=String(p||"").replace(/^\/+/,"")
 if(!p)return p
 if(p==="special"||p==="request/special")return "master/request/special"
 if(p==="minigame1"||p==="request/minigame1")return "master/request/minigame1"
 if(p==="master")return "master/town"
 if(/^(request|chat|board|friends|setting|record)(\/|$)/.test(p))p="master/"+p
 if(p==="master/board")return "master/board/forum"
 if(p==="master/setting")return "master/setting/settings"
 return p
}
function routePath(){return routeNormalize(routePathRaw())}
function routeUrl(path){
 const p=routeNormalize(path)
 return p?("/"+p):"/master/town"
}
function routePathForView(viewId){
 if(viewId==="mini"&&typeof spCur!=="undefined"&&spCur)
  return routeNormalize(String(spCur.path||spCur.id||""))
 if(viewId==="growth")
  return (typeof growthTabNow==="function"?growthTabNow():"pet")==="shop"?"master/nero":"master/pet"
 if(viewId==="craft")
  return (typeof craftTabNow==="function"?craftTabNow():"build")==="delivery"?"master/delivery":"master/create"
 return ROUTE_VIEW[viewId]||""
}
function routePush(path){
 if(location.protocol==="file:")return
 const url=routeUrl(path)
 if(location.pathname===url)return
 const prev=routeQuiet;routeQuiet=true
 try{history.pushState({mgr:1},"",url)}catch(e){}
 finally{routeQuiet=prev}
}
function routeReplace(path){
 if(location.protocol==="file:")return
 const url=routeUrl(path)
 if(location.pathname===url)return
 const prev=routeQuiet;routeQuiet=true
 try{history.replaceState({mgr:1},"",url)}catch(e){}
 finally{routeQuiet=prev}
}
/* 예전 #/master 북마크 → /master/town 등 */
function routeMigrateHash(){
 if(location.protocol==="file:")return false
 const raw=String(location.hash||"").replace(/^#/,"").replace(/^\/+/,"")
 if(!raw)return false
 const path=routeNormalize(raw)
 if(!path)return false
 const prev=routeQuiet;routeQuiet=true
 try{history.replaceState({mgr:1},"",routeUrl(path))}catch(e){}
 finally{routeQuiet=prev}
 return true
}
/* /chat · /request/… 등 구 pathname 을 주소창에서 /master/… 로 맞춤. */
function routeMigratePath(){
 if(location.protocol==="file:")return false
 const raw=routePathRaw()
 const path=routeNormalize(raw)
 if(!raw||!path||raw===path)return false
 routeReplace(path)
 return true
}
/* 현재 화면 → URL. push=true 이면 history 에 쌓음(뒤로가기용). */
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
/* 세부 경로가 이미 현재 화면과 같으면 hub()/chat() 등을 다시 열지 않는다. */
function routeAlready(path){
 path=routeNormalize(path)
 const v=typeof curView==="string"?curView:""
 if(!v)return false
 if(path==="master/town")return v==="hub"
 if(path==="master/store")return v==="shop"
 if(path==="master/inventory")return v==="bag"
 if(path==="master/contract")return v==="pact"
 if(path==="master/pet")return v==="growth"&&(typeof growthTabNow==="function"?growthTabNow():"pet")==="pet"
 if(path==="master/nero")return v==="growth"&&(typeof growthTabNow==="function"?growthTabNow():"pet")==="shop"
 if(path==="master/create")return v==="craft"&&(typeof craftTabNow==="function"?craftTabNow():"build")==="build"
 if(path==="master/delivery")return v==="craft"&&(typeof craftTabNow==="function"?craftTabNow():"build")==="delivery"
 if(path==="master/request")
  return v==="rooms"||v==="room"||v==="xm"||v==="arena"||v==="ord"
 if(path==="master/request/special")return v==="special"
 if(path==="master/chat")return v==="chat"
 if(path==="master/board/forum")return v==="board"
 if(path==="master/board/notice")return v==="ntc"
 if(path==="master/friends")return v==="friends"
 if(path==="master/setting/settings")return v==="setting"
 if(path==="master/setting/world")return v==="world"
 if(path==="master/setting/story")return v==="wev"
 if(path==="master/setting/qa")return v==="wqa"
 if(path==="master/record")return v==="inbox"||v==="titles"||v==="roster"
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
/* URL → 화면. 로그인 후에만. */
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
  if(!path||path==="master/town"){
   if(typeof hub==="function")hub();else if(typeof show==="function")show("hub")
   return
  }
  if(path==="master/store"){if(typeof shop==="function")shop();return}
  if(path==="master/inventory"){if(typeof bag==="function")bag();return}
  if(path==="master/contract"){if(typeof pact==="function")pact();return}
  if(path==="master/pet"){
   routeSetGrowthTab("pet")
   if(typeof growth==="function")growth();else if(typeof show==="function")show("growth")
   return
  }
  if(path==="master/nero"){
   routeSetGrowthTab("shop")
   if(typeof growth==="function")growth();else if(typeof show==="function")show("growth")
   return
  }
  if(path==="master/create"){
   routeSetCraftTab("build")
   if(typeof craft==="function")craft();else if(typeof show==="function")show("craft")
   return
  }
  if(path==="master/delivery"){
   routeSetCraftTab("delivery")
   if(typeof craft==="function")craft();else if(typeof show==="function")show("craft")
   return
  }
  if(path==="master/request"){
   if(typeof openRooms==="function")openRooms();
   else if(typeof ord==="function")ord();
   else if(typeof show==="function")show("rooms")
   return
  }
  if(path==="master/request/special"){
   if(typeof special==="function")special({noPush:true})
   return
  }
  if(path==="master/chat"){
   if(typeof ct==="string"&&!ct)ct="g"
   if(typeof chat==="function")chat()
   return
  }
  if(path==="master/board/forum"||path==="master/board"){
   if(typeof board==="function")board(null)
   return
  }
  if(path==="master/board/notice"){
   if(typeof ntcView==="function")ntcView()
   return
  }
  if(path==="master/friends"){
   if(typeof friends==="function")friends()
   return
  }
  if(path==="master/setting/settings"||path==="master/setting"){
   if(typeof show==="function")show("setting")
   if(typeof drawSetting==="function")drawSetting()
   return
  }
  if(path==="master/setting/world"){
   if(typeof worldView==="function")worldView()
   return
  }
  if(path==="master/setting/story"){
   if(typeof worldEvent==="function")worldEvent()
   return
  }
  if(path==="master/setting/qa"){
   if(typeof worldQa==="function")worldQa()
   return
  }
  if(path==="master/record"){
   if(typeof openRec==="function")openRec()
   return
  }
  if(typeof spGameByPath==="function"){
   const g=spGameByPath(path)
   if(g&&typeof specialPlay==="function"){specialPlay(g.id,false);return}
  }
 }finally{routeQuiet=false}
}
/* 로그인 직후: 경로가 있으면 그 화면, 없으면 마을. */
function routeBoot(){
 if(typeof C==="undefined"||!C)return
 routeMigrateHash()
 routeMigratePath()
 const path=routePath()
 if(path&&path!=="master/town")routeApply()
 else if(typeof hub==="function")hub()
}
(()=>{
 window.addEventListener("popstate",()=>{if(!routeQuiet)routeApply()})
})();
