/* 무인 상점. 성장 기록 하위 탭.
   화면은 html/growth/shop.html (성장 화면 #gr-shop 에 한 번 붙인다).
   접기는 상점 무기·아이템(shopWpFold · shopItFold)과 같다.
   출정 mgr_gshop_raid / #gsrtog · #gsrbox → drawPex (raid.js). UI 본문은 raid.js 가 그림.
   제작 mgr_gshop_craft / #gsctog · #gscbox · 이야기 ▶(#gscplay) → flanders-side2
   강화 mgr_gshop_enhance / #gsetog · #gsebox
   분해 mgr_gshop_dismantle / #gsdtog · #gsdbox → drawPeqDismantle (peq-dismantle.js · 서버 peqDm) */
function growthShopMount(){
 const host=$("#gr-shop"),inner=$("#gr-shop-inner");
 if(!host||!inner)return;
 if(inner.parentNode!==host)host.appendChild(inner);
 inner.hidden=false
}
function growthShopOpen(key){try{return localStorage.getItem(key)!=="0"}catch(e){return true}}
function growthShopFold(tog,box,key,open){
 const b=$(tog),el=$(box);if(!b||!el)return;
 el.hidden=!open;b.textContent=open?"접기 ▲":"펼치기 ▼";b.setAttribute("aria-expanded",open?"true":"false");
 try{localStorage.setItem(key,open?"1":"0")}catch(e){}
 /* 출정·제작 칸은 JS 로만 채운다. 접혀 있어도 미리 그려 두고, 펼칠 때도 다시 그린다. */
 if(open&&box==="#gsrbox"&&typeof drawPex==="function")try{drawPex()}catch(e){}
 if(open&&box==="#gscbox"&&typeof drawPeqCraft==="function")try{drawPeqCraft()}catch(e){}
 if(open&&box==="#gsebox"&&typeof drawPeqEnhance==="function")try{drawPeqEnhance()}catch(e){}
 if(open&&box==="#gsdbox"&&typeof drawPeqDismantle==="function")try{drawPeqDismantle()}catch(e){}
}
function growthShopBind(tog,box,key){
 const b=$(tog);if(!b||b._gshopFold)return;b._gshopFold=1;
 b.onclick=()=>growthShopFold(tog,box,key,!!($(box)&&$(box).hidden))
}
/* 수상한 상인 shadyStoryPlay 와 같음 — storyLoad → vnOpen(flanders-side2). */
function growthShopCraftStoryFail(msg){if(typeof toast==="function")toast(msg||"이야기를 열지 못했다.");else{const sm=$("#sm");if(sm){sm.style.color="var(--bad)";sm.textContent=msg||"이야기를 열지 못했다."}}}
function growthShopCraftStoryPlay(){
 if(typeof storyLoad!=="function"||typeof vnOpen!=="function"){growthShopCraftStoryFail("이야기 기능을 불러오지 못했다.");return}
 const play=$("#gscplay");if(play)play.disabled=true;
 storyLoad().then(book=>{
  const list=Array.isArray(book&&book.shards)?book.shards:[];
  const story=list.find(s=>s&&s.id==="flanders-side2");
  if(!story||!story.start){growthShopCraftStoryFail("사역마 장비 제작 이야기가 아직 없다.");return}
  vnOpen(story)
 }).catch(()=>growthShopCraftStoryFail("이야기를 불러오지 못했다.")).finally(()=>{if(play)play.disabled=false})
}
function drawGrowthShop(){
 /* 예전 캐시 HTML 에는 #gsrbox·#gscplay·#gsdbox 가 없다 → 화면 조각을 다시 받는다. */
 if(typeof includeHeal==="function"&&(!$("#gsrbox")||!$("#gscplay")||!$("#gsdbox"))){includeHeal();return}
 growthShopMount();
 if(!$("#gr-shop-inner")||!$("#gsrbox"))return;
 growthShopFold("#gsrtog","#gsrbox","mgr_gshop_raid",growthShopOpen("mgr_gshop_raid"));
 growthShopFold("#gsctog","#gscbox","mgr_gshop_craft",growthShopOpen("mgr_gshop_craft"));
 growthShopFold("#gsetog","#gsebox","mgr_gshop_enhance",growthShopOpen("mgr_gshop_enhance"));
 growthShopFold("#gsdtog","#gsdbox","mgr_gshop_dismantle",growthShopOpen("mgr_gshop_dismantle"));
 growthShopBind("#gsrtog","#gsrbox","mgr_gshop_raid");
 growthShopBind("#gsctog","#gscbox","mgr_gshop_craft");
 growthShopBind("#gsetog","#gsebox","mgr_gshop_enhance");
 growthShopBind("#gsdtog","#gsdbox","mgr_gshop_dismantle");
 const play=$("#gscplay");if(play&&!play._gshopStory){play._gshopStory=1;play.onclick=()=>growthShopCraftStoryPlay()}
 /* 접힘 여부와 관계없이 채운다(펼치면 바로 보이게). */
 if(typeof drawPex==="function")try{drawPex()}catch(e){}
 if(typeof drawPeqCraft==="function")try{drawPeqCraft()}catch(e){}
 if(typeof drawPeqEnhance==="function")try{drawPeqEnhance()}catch(e){}
 if(typeof drawPeqDismantle==="function")try{drawPeqDismantle()}catch(e){}
}
growthShopMount();
