/* 공용 로딩 오버레이. css/common/loading.css · /assets/icon/favicon.ico
   loadingShow([msg]) · loadingHide() · loadingSet(msg). 중첩 show/hide 참조 카운트.
   경로는 사이트 루트(/…) — hash SPA 에서도 같게. */
(function(){
 const SRC=(typeof includeRoot==="function"?includeRoot("/assets/icon/favicon.ico"):"/assets/icon/favicon.ico"),DEF="로딩 중입니다..";
 let n=0,root=null,txt=null;
 function ensure(){
  if(root)return root;
  root=document.createElement("div");
  root.id="mg-load";
  root.hidden=true;
  root.setAttribute("role","status");
  root.setAttribute("aria-live","polite");
  root.setAttribute("aria-busy","false");
  const img=document.createElement("img");
  img.className="mg-load-ic";
  img.src=SRC;
  img.alt="";
  img.width=28;
  img.height=28;
  img.decoding="async";
  txt=document.createElement("p");
  txt.className="mg-load-txt";
  txt.textContent=DEF;
  root.appendChild(img);
  root.appendChild(txt);
  (document.body||document.documentElement).appendChild(root);
  return root
 }
 function loadingShow(msg){
  ensure();
  n++;
  if(msg!=null&&String(msg)!=="")txt.textContent=String(msg);
  else if(n===1)txt.textContent=DEF;
  root.hidden=false;
  root.setAttribute("aria-busy","true");
  return n
 }
 function loadingHide(){
  if(n<=0){n=0;return 0}
  n--;
  if(n>0)return n;
  if(root){root.hidden=true;root.setAttribute("aria-busy","false");if(txt)txt.textContent=DEF}
  return 0
 }
 function loadingSet(msg){
  ensure();
  if(txt)txt.textContent=msg!=null&&String(msg)!==""?String(msg):DEF;
 }
 window.loadingShow=loadingShow;
 window.loadingHide=loadingHide;
 window.loadingSet=loadingSet
})();
