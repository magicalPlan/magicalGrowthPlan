/* 이용약관 dialog. html/legal/terms-dialog.html · html/legal/terms.html.
   설정·회원가입 등에서 termsOpen() 으로 연다. 닫기는 termsClose() 또는 닫기 버튼·바깥 클릭·Esc.
   가입: termsOpen(btn,{agree:true,onAgree}) — 본문 아래「동의합니다」가 보이며, 누르면 onAgree 후 닫힌다. */
(function(){
 let lastFocus=null,onAgree=null;
 function panel(){return document.getElementById("terms-dialog")}
 function foot(){return document.getElementById("terms-dialog-foot")}
 function agreeBtn(){return document.getElementById("terms-dialog-agree")}
 function setAgreeMode(on){
  const f=foot();if(f)f.hidden=!on;
  if(!on)onAgree=null
 }
 function termsClose(){
  const d=panel();if(!d||!d.open)return;
  d.close()
 }
 function termsOpen(from,opts){
  const d=panel();if(!d)return;
  opts=opts||{};
  lastFocus=from||document.activeElement;
  onAgree=typeof opts.onAgree==="function"?opts.onAgree:null;
  setAgreeMode(!!opts.agree);
  const body=d.querySelector(".set-dialog-body");if(body)body.scrollTop=0;
  if(!d.open)d.showModal();
  const focusEl=opts.agree?agreeBtn():d.querySelector(".set-dialog-close");
  if(focusEl)try{focusEl.focus({preventScroll:true})}catch(e){}
 }
 window.termsOpen=termsOpen;
 window.termsClose=termsClose;
 function bind(){
  const d=panel();if(!d||d._termsBound)return;d._termsBound=1;
  const close=d.querySelector(".set-dialog-close");
  if(close)close.onclick=()=>termsClose();
  const ag=agreeBtn();
  if(ag)ag.onclick=()=>{const fn=onAgree;termsClose();if(fn)try{fn()}catch(e){}};
  d.addEventListener("click",e=>{if(e.target===d)termsClose()});
  d.addEventListener("close",()=>{
   setAgreeMode(false);
   if(lastFocus&&typeof lastFocus.focus==="function"){try{lastFocus.focus({preventScroll:true})}catch(e){}}
   lastFocus=null
  })
 }
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",bind);else bind()
})();
