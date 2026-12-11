/* Pathname SPA 라우팅 (서버·RTDB 없음) — 인수인계.
   마을: /master/town|store|inventory|contract|nero|pet|create|delivery
   게시판: /board/notice|forum
   설정: /setting/settings|world|story|qa
   실전: /request · /request/special · /request/minigame1
   채팅·친구·기록: /chat · /friends · /record
   옛 #/… · /master · /board · /setting 단독은 세부 기본 경로로 정규화.
   뒤로가기: 세부 경로가 이미 맞으면 화면 함수 재호출 안 함(routeAlready).

   서버 폴백(필수 짝 · 편법 아님):
   · 새로고침·북마크는 _naru/routes.json include + routes.js 가 index.html 을 줌.
   · /master 를 루트(/)로만 접으면 탭 history·딥링크가 깨짐(한때 회귀). 복구 유지.
   · 경로 추가·삭제 시 routes.json include 와 여기 ROUTE_VIEW·routeApply·routeAlready 를 같이.
   · 자산 404(/master/js/…): index.html <base href="/"> · includeRoot · routes.js 주석 참고. */
let routeQuiet=false;

const ROUTE_VIEW={
 hub:"master/town",
 shop:"master/store",
 bag:"master/inventory",
 pact:"master/contract",
 /* craft·growth 는 routePathForView 에서 탭별 분기 */
 rooms:"request",room:"request",xm:"request",arena:"request",ord:"request",
 special:"request/special",
 chat:"chat",
 board:"board/forum",ntc:"board/notice",
 friends:"friends",
 setting:"setting/settings",world:"setting/world",wev:"setting/story",wqa:"setting/qa",
 inbox:"record",titles:"record",roster:"record"
};

function routePathRaw(){
 if(location.protocol==="file:")return ""
 let p=String(location.pathname||"/")
 if(p.length>1)p=p.replace(/\/+$/,"")
 p=p.replace(/^\/+/,"")
 if(!p||p==="index.html")return ""
 return decodeURIComponent(p)
}
function routeNormalize(p){
 p=String(p||"").replace(/^\/+/,"")
 if(p==="special")return "request/special"
 if(p==="minigame1")return "request/minigame1"
 if(p==="master")return "master/town"
 if(p==="board")return "board/forum"
 if(p==="setting")return "setting/settings"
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
/* 로그인 직후: 경로가 있으면 그 화면, 없으면 마을. */
function routeBoot(){
 if(typeof C==="undefined"||!C)return
 routeMigrateHash()
 const path=routePath()
 if(path&&path!=="master/town")routeApply()
 else if(typeof hub==="function")hub()
}
(()=>{
 window.addEventListener("popstate",()=>{if(!routeQuiet)routeApply()})
})();
