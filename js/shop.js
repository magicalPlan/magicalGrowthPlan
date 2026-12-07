/* 상점. main.js 다음에 불러야 한다. 구매 수량과 아이템·재료 구매.
   가격은 js/common/formula.js 의 pr 을, 무기 칸은 shopWeapons 를 그대로 부른다.
   시장 할인과 산불 할증은 상점 탭을 열 때 한 번만 읽는다. 열어 둔 동안에는 다시 묻지 않고, 구매할 때만 바뀐 칸을 저장한다.
   무기·아이템·재료 칸은 접을 수 있다. 무기 shopWpFold / #wptog · #wpbox (기본 접힘).
   아이템 shopItFold / #ittog · #itbox (기본 펼침, mgr_shop_it).
   재료 shopMatFold / #mattog · #matbox (기본 펼침, mgr_shop_mat). DLV_MAT.shop 묶음.
   하단 '수상한 상인'(#shdbox)은 js/shop/merchant.js 의 shadyFold · shopShady. */
let shopQ=1,shopMQ=1,shopBusy=false;
/* fields 절대 칸 + inc 증감(골드 등). 골드는 절대 덮어쓰지 않고 increment 로 보낸다. */
function shopWrite(fields,inc){return apiAccountWrite(fields,inc).catch(()=>{try{save()}catch(e){}})}
/* 시장 할인(pr·facLv market)용 sum 한 칸만. 마을 시설 전체 loadFac 는 하지 않는다. */
async function shopRead(){if(shopBusy||!C||!XON())return;shopBusy=true;try{if(typeof facTouchKey==="function")await facTouchKey("market")}catch(e){}finally{shopBusy=false}if(!$("#v-shop").hidden)shop()}
function itemMax(id){C.inv=C.inv||{};if(id==="charm")return Math.max(0,CHARM_MAX-charmToday());if(id==="candle")return (C.inv.candle||0)>=1?0:1;return 99}
/* 상점 무기 접기. open=true 면 #wpbox 를 보이고 목록을 채운다. 기본·기억 없음이면 접힌다(mgr_shop_wp). */
function shopWpOpen(){try{return localStorage.getItem("mgr_shop_wp")==="1"}catch(e){return false}}
function shopWpFold(open){const b=$("#wptog"),box=$("#wpbox");if(!b||!box)return;box.hidden=!open;b.textContent=open?"접기 ▲":"펼치기 ▼";b.setAttribute("aria-expanded",open?"true":"false");try{localStorage.setItem("mgr_shop_wp",open?"1":"0")}catch(e){}
 if(open&&typeof shopWeapons==="function")shopWeapons()}
/* 상점 아이템 접기. 기본은 펼침. "0" 으로 기억하면 접힌다(mgr_shop_it). */
function shopItOpen(){try{return localStorage.getItem("mgr_shop_it")!=="0"}catch(e){return true}}
function shopItFold(open){const b=$("#ittog"),box=$("#itbox");if(!b||!box)return;box.hidden=!open;b.textContent=open?"접기 ▲":"펼치기 ▼";b.setAttribute("aria-expanded",open?"true":"false");try{localStorage.setItem("mgr_shop_it",open?"1":"0")}catch(e){}
 if(open)shopItems()}
/* 상점 재료 접기. 기본 펼침. mgr_shop_mat. */
function shopMatOpen(){try{return localStorage.getItem("mgr_shop_mat")!=="0"}catch(e){return true}}
function shopMatFold(open){const b=$("#mattog"),box=$("#matbox");if(!b||!box)return;box.hidden=!open;b.textContent=open?"접기 ▲":"펼치기 ▼";b.setAttribute("aria-expanded",open?"true":"false");try{localStorage.setItem("mgr_shop_mat",open?"1":"0")}catch(e){}
 if(open)shopMats()}
/* 납품 재료 중 shop 칸이 있는 것만. data/delivery.js DLV_MAT. */
function shopMatRows(){
 const ids=["d_meat","d_maple","d_tea","d_belief"];
 if(typeof DLVM==="undefined")return[];
 return ids.map(id=>{const m=DLVM[id],sh=m&&m[5]&&m[5].shop;if(!m||!sh)return null;
  return{id,nm:m[1],ic:m[2],ds:m[3]||"",n:Math.max(1,Math.floor(Number(sh.n)||5)),gold:Math.max(0,Math.floor(Number(sh.gold)||20))}}).filter(Boolean)
}
function shopItems(){const qb=$("#shopq"),il=$("#il");if(!qb||!il||!C)return;
 qb.innerHTML="";const qlab=elT("span","shopq-l","구매 수량");qb.appendChild(qlab);
 const set=n=>{shopQ=Math.max(1,Math.min(99,n|0||1));shop()};
 const mkB=(t,f,lab)=>{const b=elT("button","chip",t);b.type="button";if(lab)b.setAttribute("aria-label",lab);b.onclick=f;return b};
 const inp=elT("input");inp.type="number";inp.min="1";inp.max="99";inp.value=shopQ;inp.id="shopqn";inp.setAttribute("aria-label","구매 수량");inp.onchange=()=>set(Number(inp.value));
 qb.append(mkB("−",()=>set(shopQ-1),"하나 줄이기"),inp,mkB("+",()=>set(shopQ+1),"하나 늘리기"));[1,5,10].forEach(n=>{const b=mkB(n+"개",()=>set(n));b.setAttribute("aria-pressed",shopQ===n?"true":"false");qb.appendChild(b)});
 il.innerHTML="";C.inv=C.inv||{};ITM.filter(x=>!CRAFT_ONLY[x[0]]&&!(typeof MERCHANT_ONLY!=="undefined"&&MERCHANT_ONLY[x[0]])&&!(typeof PET_ONLY!=="undefined"&&PET_ONLY[x[0]])).forEach(x=>{const id=x[0],pc=pr(x[3]),b=document.createElement("button");b.type="button";b.className="chip sq";
  const mx=itemMax(id),n=Math.min(shopQ,mx),cost=pc*n,lim=id==="charm",ct2=lim?charmToday():0;
  const cnt="보유 "+(C.inv[id]||0)+(lim?" · 오늘 "+ct2+"/"+CHARM_MAX:"")+(id==="candle"?" · 최대 1개":"");
  const st=mx<=0?(id==="candle"?"이미 가지고 있다":"오늘은 품절"):n>1?pc+"골드 × "+n+" = "+cost+"골드":pc+"골드"+(shopQ>1&&n<shopQ?" (1개만 살 수 있다)":"");
  b.innerHTML="<b></b><small class='item-feature'></small><small></small><small></small>";const bs=b.querySelectorAll("small");b.querySelector("b").textContent=x[1];bs[0].textContent=x[2];bs[1].textContent=st;bs[2].textContent=cnt;
  {const ic=itIc(id,"lg");if(ic)b.prepend(ic)}b.title=x[2];b.setAttribute("aria-label",x[1]+", "+st+", "+cnt+". "+x[2]);b.disabled=mx<=0||(C.gd||0)<cost;
  b.onclick=()=>{const k=Math.min(shopQ,itemMax(id)),c=pc*k;if(k<=0||(C.gd||0)<c)return;if(lim){const day=today();C.daily=Object.assign({},C.daily&&C.daily.d===day?C.daily:{},{d:day,charm:charmToday()+k})}
   C.gd-=c;C.inv[id]=(C.inv[id]||0)+k;const dexNew=dexAdd("it",id);titleState();C.stats.purchases=(C.stats.purchases||0)+k;C.stats.maxGold=Math.max(C.stats.maxGold||0,C.gd||0);
   const fields={["inv/"+id]:C.inv[id],["stats/purchases"]:C.stats.purchases,["stats/maxGold"]:C.stats.maxGold};if(lim)fields.daily=C.daily;if(dexNew)fields["dex/it/"+id]=C.dex.it[id];
   shopWrite(fields,{gd:-c});checkTitles();
   shop(x[1]+(k>1?" "+k+"개를":"을(를)")+" 샀다. ("+c+"골드)")};il.appendChild(b)})}
/* 재료: 묶음(n개/gold골드). 구매 수량은 묶음 개수. 가격은 pr(정가). */
function shopMats(){const qb=$("#shopmq"),ml=$("#ml");if(!qb||!ml||!C)return;
 qb.innerHTML="";qb.appendChild(elT("span","shopq-l","구매 수량"));
 const set=n=>{shopMQ=Math.max(1,Math.min(99,n|0||1));shop()};
 const mkB=(t,f,lab)=>{const b=elT("button","chip",t);b.type="button";if(lab)b.setAttribute("aria-label",lab);b.onclick=f;return b};
 const inp=elT("input");inp.type="number";inp.min="1";inp.max="99";inp.value=shopMQ;inp.id="shopmqn";inp.setAttribute("aria-label","재료 묶음 구매 수량");inp.onchange=()=>set(Number(inp.value));
 qb.append(mkB("−",()=>set(shopMQ-1),"하나 줄이기"),inp,mkB("+",()=>set(shopMQ+1),"하나 늘리기"));[1,5,10].forEach(n=>{const b=mkB(n+"개",()=>set(n));b.setAttribute("aria-pressed",shopMQ===n?"true":"false");qb.appendChild(b)});
 ml.innerHTML="";C.inv=C.inv||{};
 shopMatRows().forEach(row=>{
  const id=row.id,pack=row.n,pc=pr(row.gold),k=shopMQ,got=pack*k,cost=pc*k;
  const b=document.createElement("button");b.type="button";b.className="chip sq";
  const cnt="보유 "+(C.inv[id]||0),st=k>1?pack+"개/"+pc+"골드 × "+k+" = "+got+"개 · "+cost+"골드":pack+"개 / "+pc+"골드";
  b.innerHTML="<b></b><small class='item-feature'></small><small></small><small></small>";
  const bs=b.querySelectorAll("small");b.querySelector("b").textContent=row.nm;bs[0].textContent=row.ds;bs[1].textContent=st;bs[2].textContent=cnt;
  {const ic=typeof itIc==="function"?itIc(id,"lg"):null;if(ic)b.prepend(ic);else b.prepend(elT("span","cf-ic",row.ic||"·"))}
  b.title=row.ds;b.setAttribute("aria-label",row.nm+", "+st+", "+cnt+". "+row.ds);b.disabled=(C.gd||0)<cost;
  b.onclick=()=>{const kk=shopMQ,c=pr(row.gold)*kk,add=pack*kk;if(kk<=0||(C.gd||0)<c)return;
   C.gd-=c;C.inv[id]=(C.inv[id]||0)+add;titleState();C.stats.purchases=(C.stats.purchases||0)+kk;C.stats.maxGold=Math.max(C.stats.maxGold||0,C.gd||0);
   shopWrite({["inv/"+id]:C.inv[id],["stats/purchases"]:C.stats.purchases,["stats/maxGold"]:C.stats.maxGold},{gd:-c});checkTitles();
   shop(row.nm+" "+add+"개를 샀다. ("+c+"골드)")};
  ml.appendChild(b)
 })}
function shop(msg){C.wps=C.wps||[];const fresh=$("#v-shop").hidden,again=!fresh,y=window.scrollY;show("shop");if(again)window.scrollTo(0,y);
 $("#sg").textContent="보유 골드 "+(C.gd||0)+". 골드는 토벌과 시련에서 얻는다."+(C.v==="A"?" A마을 주민은 10% 할인을 받는다.":"");
 const sm=$("#sm");sm.style.color="var(--mu)";sm.textContent=msg||"";if(msg&&again)toast(msg);
 /* 무기·아이템·재료: 펼쳐져 있을 때만 목록을 채운다. */
 shopWpFold(shopWpOpen());
 shopItFold(shopItOpen());
 shopMatFold(shopMatOpen());
 if(typeof shadyFold==="function")shadyFold(typeof shadyOpen==="function"?shadyOpen():true);
 else if(typeof shopShady==="function")shopShady();
 if(fresh)shopRead()}
{const t=$("#wptog");if(t&&!t._shopFold){t._shopFold=1;t.onclick=()=>shopWpFold(!!$("#wpbox")&&!!$("#wpbox").hidden)}}
{const t=$("#ittog");if(t&&!t._shopFold){t._shopFold=1;t.onclick=()=>shopItFold(!!$("#itbox")&&!!$("#itbox").hidden)}}
{const t=$("#mattog");if(t&&!t._shopFold){t._shopFold=1;t.onclick=()=>shopMatFold(!!$("#matbox")&&!!$("#matbox").hidden)}}
