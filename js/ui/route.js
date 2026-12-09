/* Pathname SPA 라우팅 (서버·RTDB 없음).
   마을·상점·가방·계약·제작·사역마: 루트 /  (주소에 /… 안 붙임)
   게시판: /board/notice|forum
   설정: /setting/settings|world|story|qa
   실전: /request · /request/special · /request/minigame1
   채팅·친구·기록: /chat · /friends · /record
   나루 폴백: _naru/routes.json + routes.js
   옛 #/… · /master · /master/town 등은 / 로 정규화.
   뒤로가기: 세부 경로가 이미 맞으면 화면 함수 재호출 안 함(routeAlready). */
let routeQuiet=false;

const ROUTE_VIEW={
 hub:"",
 shop:"",
 bag:"",
 pact:"",
 craft:"",
 growth:"",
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
 /* 옛 /master · /master/town… → 루트 */
 if(p==="master"||p.indexOf("master/")===0)return ""
 if(p==="board")return "board/forum"
 if(p==="setting")return "setting/settings"
 return p
}
function routePath(){return routeNormalize(routePathRaw())}
function routeUrl(path){
 const p=routeNormalize(path)
 return p?("/"+p):"/"
}
/* 라우트 없는 화면은 null. 마을 계열은 ""(루트). */
function routePathForView(viewId){
 if(viewId==="mini"&&typeof spCur!=="undefined"&&spCur)
  return routeNormalize(String(spCur.path||spCur.id||""))
 if(Object.prototype.hasOwnProperty.call(ROUTE_VIEW,viewId))return ROUTE_VIEW[viewId]
 return null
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
/* 예전 #/master 북마크 → / 등 */
function routeMigrateHash(){
 if(location.protocol==="file:")return false
 const raw=String(location.hash||"").replace(/^#/,"").replace(/^\/+/,"")
 if(!raw)return false
 const path=routeNormalize(raw)
 const prev=routeQuiet;routeQuiet=true
 try{history.replaceState({mgr:1},"",routeUrl(path))}catch(e){}
 finally{routeQuiet=prev}
 return true
}
/* 현재 화면 → URL. push=true 이면 history 에 쌓음(뒤로가기용). */
function routeSync(viewId,push){
 if(routeQuiet||!viewId)return
 const path=routePathForView(viewId)
 if(path==null)return
 if(routePath()===path)return
 if(push)routePush(path);else routeReplace(path)
}
function routeGo(path,push){
 path=routeNormalize(path)
 if(push)routePush(path);else routeReplace(path)
 routeApply()
}
/* 경로가 이미 현재 화면과 같으면 hub()/chat() 등을 다시 열지 않는다. */
function routeAlready(path){
 path=routeNormalize(path)
 const v=typeof curView==="string"?curView:""
 if(!v)return false
 if(!path)
  return v==="hub"||v==="shop"||v==="bag"||v==="pact"||v==="craft"||v==="growth"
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
  if(!path){
   if(typeof hub==="function")hub();else if(typeof show==="function")show("hub")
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
 /* 옛 /master… 주소창을 / 로 맞춤 */
 const raw=routePathRaw()
 if(raw==="master"||raw.indexOf("master/")===0)routeReplace("")
 const path=routePath()
 if(path)routeApply()
 else if(typeof hub==="function")hub()
}
(()=>{
 window.addEventListener("popstate",()=>{if(!routeQuiet)routeApply()})
})();
