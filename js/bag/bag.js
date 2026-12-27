/* 가방 · 소모품 준비(arm).
   html/bag/bag.html · data/game.js 의 ITM·USE·PFCANDY_MAX.
   main.js·weapon.js 다음(bagWeapons). craft/pet(prismBox·vtownBox·petMilk…)는 런타임 호출.
   armed/useItem 은 출정·시험·강화에서도 쓴다. 받은 선물함은 같은 폴더 gift.js. */

/* 상점 일일 한도(결계 부적)·가방 일일 한도(보라 꽃 설탕 절임). */
const charmToday=()=>C.daily&&C.daily.d===today()?C.daily.charm||0:0;
const pfcandyToday=()=>C.daily&&C.daily.d===today()?Number(C.daily.pfcandy)||0:0;
/* 준비됨(arm) + 인벤 1개 이상. 출정/시험/강화가 소모 전에 본다. */
const armed=id=>!!(C.arm&&C.arm[id]&&((C.inv||{})[id]||0)>0);
/* 준비해 둔 소모품을 1개 쓴다. 실제로 썼으면 true.
   남은 개수가 있으면 arm 유지(매번 다시 준비하지 않음). 0이 되면 해제. */
const useItem=id=>{C.arm=C.arm||{};C.inv=C.inv||{};const ok=armed(id);if(!ok)return false;C.inv[id]--;if((C.inv[id]||0)<=0){C.inv[id]=0;delete C.arm[id]}return true};
/* 가방 받은 선물·소지품·무기·사역마 장비 접기. 기본 펼침. "0" 이면 접힘(mgr_bag_rg · mgr_bag_it · mgr_bag_wp · mgr_bag_peq). */
const bagRgOpen=()=>{try{return localStorage.getItem("mgr_bag_rg")!=="0"}catch(e){return true}};
const bagInvOpen=()=>{try{return localStorage.getItem("mgr_bag_it")!=="0"}catch(e){return true}};
const bagWpOpen=()=>{try{return localStorage.getItem("mgr_bag_wp")!=="0"}catch(e){return true}};
const bagPeqOpen=()=>{try{return localStorage.getItem("mgr_bag_peq")!=="0"}catch(e){return true}};
function bagRgFold(open){const b=$("#bgrgtog"),box=$("#bgrgbox");if(!b||!box)return;box.hidden=!open;b.textContent=open?"접기 ▲":"펼치기 ▼";b.setAttribute("aria-expanded",open?"true":"false");try{localStorage.setItem("mgr_bag_rg",open?"1":"0")}catch(e){}}
function bagInvFold(open){const b=$("#bgitog"),box=$("#bgibox");if(!b||!box)return;box.hidden=!open;b.textContent=open?"접기 ▲":"펼치기 ▼";b.setAttribute("aria-expanded",open?"true":"false");try{localStorage.setItem("mgr_bag_it",open?"1":"0")}catch(e){}}
function bagWpFold(open){const b=$("#bgwtog"),box=$("#bgwbox");if(!b||!box)return;box.hidden=!open;b.textContent=open?"접기 ▲":"펼치기 ▼";b.setAttribute("aria-expanded",open?"true":"false");try{localStorage.setItem("mgr_bag_wp",open?"1":"0")}catch(e){}}
function bagPeqFold(open){const b=$("#bgpeqtog"),box=$("#bgpeqbox");if(!b||!box)return;box.hidden=!open;b.textContent=open?"접기 ▲":"펼치기 ▼";b.setAttribute("aria-expanded",open?"true":"false");try{localStorage.setItem("mgr_bag_peq",open?"1":"0")}catch(e){}}
/* 가방 화면. 소지품(#bgi)·무기(bagWeapons)·받은 선물(drawRG)·사역마 장비(drawBagEq). msg 는 #bgm 안내. */
function bag(msg){const fresh=$("#v-bag").hidden;C.inv=C.inv||{};C.wps=C.wps||[];C.wl=C.wl||{};show("bag");drawRG();
 {const t=$("#bgrgtog");if(t&&!t._bagRgFold){t._bagRgFold=1;t.onclick=()=>bagRgFold(!!$("#bgrgbox")&&!!$("#bgrgbox").hidden)}}
 {const t=$("#bgitog");if(t&&!t._bagFold){t._bagFold=1;t.onclick=()=>bagInvFold(!!$("#bgibox")&&!!$("#bgibox").hidden)}}
 {const t=$("#bgwtog");if(t&&!t._bagWpFold){t._bagWpFold=1;t.onclick=()=>bagWpFold(!!$("#bgwbox")&&!!$("#bgwbox").hidden)}}
 {const t=$("#bgpeqtog");if(t&&!t._bagPeqFold){t._bagPeqFold=1;t.onclick=()=>bagPeqFold(!!$("#bgpeqbox")&&!!$("#bgpeqbox").hidden)}}
 bagRgFold(bagRgOpen());
 /* 프리즘·이동권·사역마 먹이 UI를 열 때는 소지품 칸을 펼친다. */
 if ((typeof prismOn!=="undefined"&&prismOn)||(typeof vtownOn!=="undefined"&&vtownOn)||(typeof petBagOn!=="undefined"&&petBagOn)||(typeof petTrStoneOn!=="undefined"&&petTrStoneOn))bagInvFold(true);else bagInvFold(bagInvOpen());
 bagWpFold(bagWpOpen());
 bagPeqFold(bagPeqOpen());
 const rowEl=(label,sub,btns,ic)=>{const w=document.createElement("div");w.style.cssText="display:flex;gap:8px";const i=document.createElement("div");i.className="chip";i.style.cssText="flex:1;text-align:left;cursor:default";
  i.innerHTML="<b></b><small style='display:block;color:var(--mu);font-weight:400'></small>";i.querySelector("b").textContent=label;i.querySelector("small").textContent=sub;
  if(ic){const t=document.createElement("div");t.style.minWidth="0";t.append(...i.childNodes);i.classList.add("it-row");i.append(ic,t)}w.appendChild(i);
  btns.forEach(([t,fn,dis])=>{const b=document.createElement("button");b.type="button";b.className="chip";b.style.cssText="flex:0 0 auto;min-width:0;padding:10px 14px";b.textContent=t;b.disabled=!!dis;b.onclick=fn;w.appendChild(b)});return w};
 const it=$("#bgi");it.innerHTML="";const own=ITM.filter(x=>(C.inv[x[0]]||0)>0);
 if(!own.length)it.innerHTML="<p class='hint'>가진 아이템이 없다. 상점에서 살 수 있다.</p>";
 C.arm=C.arm||{};
 /* 특수 소모: 바로 사용·하위 UI. USE 등록 아이템은 아래 기본 분기(사용 준비). */
 own.forEach(x => {
   const id = x[0];
   const on = armed(id);
   /* 사역마 조련 허가증 → pet/care.js petLicense */
   if (id==="license") {it.appendChild(rowEl(x[1]+" x"+C.inv[id],x[2]+" (지금 상한 "+petCap()+" / "+petCapMax()+"마리)",[["사용",petLicense,petCap()>=petCapMax()]],itIc(id)));return}
   /* 속성의 프리즘 → create/craft.js prismBox */
   if(id==="prism"){it.appendChild(rowEl(x[1]+" x"+C.inv[id],x[2],[[prismOn?"닫기":"사용",()=>{prismOn=!prismOn;prismPick=null;bag()}]],itIc(id)));if(prismOn)it.appendChild(prismBox());return}
   /* 마을 이동권 → create/craft.js vtownBox */
   if(id==="vtown"){it.appendChild(rowEl(x[1]+" x"+C.inv[id],x[2],[[vtownOn?"닫기":"사용",()=>{vtownOn=!vtownOn;vtownPick=null;bag()}]],itIc(id)));if(vtownOn)it.appendChild(vtownBox());return}
   /* 매지컬 밀크 → pet/care.js petMilkBox */
   if(id==="milk"){const open=petBagOn==="milk";it.appendChild(rowEl(x[1]+" x"+C.inv[id],x[2],[[open?"닫기":"사용",()=>{petBagOn=open?null:"milk";petBagPick=null;bag()}]],itIc(id)));if(open&&typeof petBagBox==="function")it.appendChild(petBagBox());return}
   /* 변광석 → pet/trait.js petTrStoneBox */
   if(id==="trcyan"||id==="trblue"||id==="trcast"){const open=typeof petTrStoneOn!=="undefined"&&petTrStoneOn===id;it.appendChild(rowEl(x[1]+" x"+C.inv[id],x[2],[[open?"닫기":"사용",()=>{petTrStoneOn=open?null:id;petTrStonePick=null;if(typeof petBagOn!=="undefined")petBagOn=null;bag()}]],itIc(id)));if(open&&typeof petTrStoneBox==="function")it.appendChild(petTrStoneBox(id));return}
   /* 간식: 가방에서는 안내만. 실제 사용은 성장 › 사역마 */
   if(id==="petcan"||id==="petfeast"){it.appendChild(rowEl(x[1]+" x"+C.inv[id],x[2]+" (성장 기록 › 사역마에서 간식으로 준다)",[] ,itIc(id)));return}
   /* 왕명의 펜듈럼: S등급·속성 TRIAL_ATTR_MAX(3) 미만·미사용 rcp 만. C.rcp=1 후 재계약 시험 */
   if(id==="rcp"){const attrN=(Array.isArray(C.a)?C.a:[]).length,attrMax=typeof TRIAL_ATTR_MAX==="number"?TRIAL_ATTR_MAX:3,attrFull=attrN>=attrMax;
    it.appendChild(rowEl(x[1]+" x"+C.inv[id],x[2]+(attrFull?" (속성이 이미 세 개 이상이다)":""),[["사용",()=>{if(C.fall)return(bag("타락한 동안에는 왕명의 펜듈럼이 움직이지 않는다."),$("#bgm").style.color="var(--bad)");if(gi()<5)return bag("S등급에 다다른 뒤에만 쓸 수 있다.");const n=(Array.isArray(C.a)?C.a:[]).length,cap=typeof TRIAL_ATTR_MAX==="number"?TRIAL_ATTR_MAX:3;if(n>=cap)return bag("속성이 이미 세 개 이상이라서 왕명의 펜듈럼을 쓸 수 없다. 왕명의 펜듈럼은 속성이 세 개 미만일 때만 쓸 수 있다.");if(C.rcp)return bag("이미 왕명의 펜듈럼의 효력이 남아 있다. 재계약 시험에 도전하자.");if((C.inv.rcp||0)<1)return;C.inv.rcp--;C.rcp=1;try{dexAdd("it","rcp")}catch(e){}note("quest","왕명의 펜듈럼을 사용했다. 재계약 시험에 바로 도전할 수 있다.");if(typeof saveNow==="function")saveNow();else save();bag("펜듈럼이 조용히 흔들린다. 계약 화면에서 재계약 시험에 도전할 수 있다.")},attrFull]],itIc(id)));return}
   /* 희망의 결정: 절망도 −HOPE_DZ */
   if(id==="hope"){it.appendChild(rowEl(x[1]+" x"+C.inv[id],x[2],[["사용",()=>{if(C.fall)return(bag("타락한 동안에는 희망의 결정이 빛나지 않는다."),$("#bgm").style.color="var(--bad)");if((C.dz||0)<=0)return bag("절망도가 이미 0이다. 아껴 두자.");
   if((C.inv.hope||0)<1)return;C.inv.hope--;const b0=C.dz;gain(0,-HOPE_DZ);note("quest","희망의 결정을 사용해 절망도가 "+(b0-C.dz)+" 내려갔다.");bag("희망의 결정이 부서지며 따뜻한 빛이 퍼졌다. 절망도가 "+(b0-C.dz)+" 내려갔다.")}]],itIc(id)));return}
   /* 보라 꽃 설탕 절임: 일일 PFCANDY_MAX. 절망 하한·임시 전투력 */
   if(id==="pfcandy"){const used=pfcandyToday(),limit=used>=PFCANDY_MAX;it.appendChild(rowEl(x[1]+" x"+C.inv[id],x[2]+" (오늘 "+used+"/"+PFCANDY_MAX+")",[["사용",()=>{const n=pfcandyToday();if(n>=PFCANDY_MAX)return bag("오늘은 보라 꽃 설탕 절임을 더 사용할 수 없다.");if((C.inv.pfcandy||0)<1)return;const day=today(),daily=Object.assign({},C.daily&&C.daily.d===day?C.daily:{},{d:day,pfcandy:n+1}),oldFloor=dzFloorToday(),floor=Math.min(100,oldFloor+10),base=C.pwtmp&&C.pwtmp.day===day?Math.max(0,Number(C.pwtmp.v)||0):0;C.daily=daily;C.inv.pfcandy--;C.dzFloor={day,v:floor};C.dz=Math.max(Number(C.dz)||0,floor);C.pwtmp={day,v:base+25};const dzBefore=C.dz;gain(0,10);const dzAdded=C.dz-dzBefore;C.stats.maxDespair=Math.max(C.stats.maxDespair||0,C.dz);dexAdd("it","pfcandy");titleState();save();bag("보라 꽃 설탕 절임을 먹었다. 절망도 +"+dzAdded+", 오늘 하한 +"+floor+", 전투력 +"+(base+25)+".")} ,limit]],itIc(id)));return}
   /* USE[id]: 출정·시험·강화용 준비(arm). 재료 등은 버튼 없음 */
   it.appendChild(rowEl(x[1]+" x"+C.inv[id]+(on?" · 준비됨":""),x[2]+(USE[id]?" ("+USE[id]+"에서 사용)":""),USE[id]?[[on?"준비 해제":"사용 준비",()=>{if(on)delete C.arm[id];else C.arm[id]=true;save();bag(x[1]+(on?" 준비를 해제했다.":"을(를) 준비했다. 다음 "+USE[id]+"에서 쓰인다."))}]]:[],itIc(id)))});
   /* 무기 칸: js/weapon.js */
   bagWeapons();
   /* 사역마 장비: js/growth/peq-craft.js drawBagEq */
   try{if(typeof drawBagEq==="function")drawBagEq()}catch(e){}
 const bm=$("#bgm");if(bm){bm.style.color="var(--mu)";bm.textContent=msg||""}if(fresh)applyGift()}
/* 받은 선물함: js/bag/gift.js */
