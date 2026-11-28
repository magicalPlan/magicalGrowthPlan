/* 공용 인포 시트. html/common/info-sheet/ · INFO_GUIDE(guidelines.js).
   열기: infoSheetOpen("chat") 또는 data-info="chat" 버튼. */
(function(){
 let lastFocus=null;
 function panel(){return document.getElementById("isho")}
 function fill(g){
  const t=document.getElementById("isht"),x=document.getElementById("ishx");
  if(t)t.textContent=g.title||"";
  if(x){
   x.textContent="";
   const p=document.createElement("p");
   p.style.whiteSpace="pre-wrap";
   p.style.margin="0";
   p.textContent=g.body||"";
   x.appendChild(p)
  }
 }
 function infoSheetClose(){
  const o=panel();if(!o||o.hidden)return;o.hidden=true;
  if(lastFocus&&typeof lastFocus.focus==="function"){try{lastFocus.focus({preventScroll:true})}catch(e){}}
  lastFocus=null
 }
 function infoSheetOpen(id,from){
  if(typeof INFO_GUIDE==="undefined"||!INFO_GUIDE)return;
  const g=INFO_GUIDE[id];if(!g)return;
  const o=panel();if(!o)return;
  lastFocus=from||document.activeElement;fill(g);o.hidden=false;
  const ok=document.getElementById("ishok");if(ok)ok.focus({preventScroll:true})
 }
 window.infoSheetOpen=infoSheetOpen;
 window.infoSheetClose=infoSheetClose;
 document.addEventListener("click",e=>{
  const b=e.target&&e.target.closest&&e.target.closest("[data-info]");
  if(!b)return;e.preventDefault();infoSheetOpen(b.getAttribute("data-info"),b)
 });
 document.addEventListener("keydown",e=>{
  if(e.key!=="Escape")return;const o=panel();if(o&&!o.hidden){e.preventDefault();infoSheetClose()}
 });
 function bind(){
  const s=document.getElementById("ishs"),x=document.getElementById("ishxbtn"),ok=document.getElementById("ishok");
  if(s)s.onclick=()=>infoSheetClose();
  if(x)x.onclick=()=>infoSheetClose();
  if(ok)ok.onclick=()=>infoSheetClose()
 }
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",bind);else bind()
})();
