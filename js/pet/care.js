/* 사역마를 데리고 돌보는 화면. main.js · growth.js 다음에 불러도 된다.
   성장 기록은 drawPets 를, 출정은 petXp(n)·쓰다듬기·간식은 petXp(n,q) 로 해당 사역마 xp만 올린다.
   간식(골드·통조림·특식)은 이 화면에서 고른다(하루 PET_SNACK_N, q.fd 공유). 매지컬 밀크만 가방. */
/* q 생략 시 함께하기(petCur). 출정은 petXp(n), 쓰다듬기·간식은 petXp(n,q). C.pet 은 건드리지 않는다. */
function petXp (n, q) {
   q = q || petCur();
   if (!q || !n) return;
   const b = petLv(q);
   q.xp = Math.min(petXpCap(q), (q.xp || 0) + n);
   const a = petLv(q);
   if(a > b) {
      note("quest", PETS[q.sp][1]+" "+q.nm+"와(과)의 친밀도가 "+a+"단계가 되었다!");
      toast(PETS[q.sp][2]+" "+q.nm+" 친밀도 "+a+"단계!"+(typeof petTrNeed==="function"&&petTrNeed(q)?" 아래에서 특성을 펼쳐 받아 보자.":""));
      try{
         if (typeof checkTitles==="function") checkTitles()}catch(e){}}}
function petPat(q){if(q.pd===today())return;q.pd=today();petXp0(q,PET_PAT);save();growth(PETS[q.sp][2]+" "+q.nm+"을(를) 쓰다듬었다. 기분이 좋아 보인다. (친밀도 +"+PET_PAT+")")}
function petSnackUsed(q){return(q.fd&&q.fd.d===today())?q.fd.n:0}
function petSnackTake(q){if(!q.fd||q.fd.d!==today())q.fd={d:today(),n:0};if(q.fd.n>=PET_SNACK_N)return false;q.fd.n++;return true}
function petXp0(q,n){petXp(n,q);regPlayer()}
/* kind: "gold" | "petcan" | "petfeast" — 성장 기록 사역마 칸에서만. */
function petFeed(q,kind){kind=kind||"gold";if(!q||!C)return;
 if(petSnackUsed(q)>=PET_SNACK_N){petMsg("오늘은 간식을 충분히 먹었다.",1);return}
 let xp=PET_FEED,nm="간식",cost=0,invId=null;
 if(kind==="petcan"){xp=PET_CAN_XP;nm="냠냠 통조림";invId="petcan"}
 else if(kind==="petfeast"){xp=PET_FEAST_XP;nm="펫 푸드 특식";invId="petfeast"}
 else{cost=PET_SNACK_G;nm="간식"}
 if(invId){if(((C.inv||{})[invId]||0)<1){petMsg(nm+"이(가) 없다. 공방에서 만들자.",1);return}}
 else if((C.gd||0)<cost){petMsg("골드가 모자라다.",1);return}
 if(!petSnackTake(q))return;
 if(invId)C.inv[invId]--;else C.gd-=cost;
 petXp0(q,xp);save();growth(PETS[q.sp][2]+" "+q.nm+"이(가) "+nm+"을(를) 맛있게 먹었다. (친밀도 +"+xp+")")}
let petMoreOpen=null;
function petCloseMore(){if(petMoreOpen==null)return;petMoreOpen=null;if(typeof drawPets==="function"&&$("#v-growth")&&!$("#v-growth").hidden)drawPets()}
/* 카드 우측 more.png: 이름 바꾸기·보내 주기. 자주 쓰는 쓰다듬기·간식·함께하기는 밖에 둔다. */
function petMoreBtn(q){const set=elT("div","pet-more-set"),open=petMoreOpen===q.id;
 const b=elT("button","pet-more");b.type="button";b.setAttribute("aria-label","더보기");b.setAttribute("aria-haspopup","true");b.setAttribute("aria-expanded",open?"true":"false");
 const img=document.createElement("img");img.src=typeof includeRoot==="function"?includeRoot("/assets/resource/more.png"):"/assets/resource/more.png";img.alt="";img.width=16;img.height=16;img.decoding="async";b.appendChild(img);
 const menu=elT("div","pet-more-menu card");menu.hidden=!open;menu.setAttribute("role","menu");
 const item=(lab,fn,cls)=>{const x=elT("button","chip"+(cls?" "+cls:""),lab);x.type="button";x.setAttribute("role","menuitem");
  x.onclick=e=>{e.stopPropagation();petMoreOpen=null;fn()};menu.appendChild(x)};
 item("이름 바꾸기",()=>petRename(q));
 if(typeof petEqManageOpen==="function")item("장비 관리하기",()=>{drawPets();petEqManageOpen(q)});
 if(typeof pexAway==="function"&&pexAway(q))item("출정 중",()=>toast("출정에서 돌아온 뒤에 보내 줄 수 있다."),"bad");
 else item("보내 주기",()=>petBye(q),"bad");
 b.onclick=e=>{e.stopPropagation();petMoreOpen=open?null:q.id;drawPets()};
 set.append(b,menu);return set}
let petSnackOpen=null;
function petSnackRow(q){const wrap=elT("div","pet-snack"),fn=petSnackUsed(q),full=fn>=PET_SNACK_N,canN=(C.inv&&C.inv.petcan)||0,feastN=(C.inv&&C.inv.petfeast)||0;
 wrap.appendChild(elT("small","pet-snack-hd","간식 고르기 · 오늘 "+fn+"/"+PET_SNACK_N+(full?" (끝)":"")));
 const row=elT("div","pet-snack-row"),mk=(lab,kind,dis,tip)=>{const b=elT("button","chip",lab);b.type="button";b.disabled=!!dis;if(tip)b.title=tip;b.onclick=()=>petFeed(q,kind);row.appendChild(b)};
 mk("골드 "+PET_SNACK_G+" (+"+PET_FEED+")","gold",full||(C.gd||0)<PET_SNACK_G,full?"오늘 간식을 다 먹었다":"친밀도 +"+PET_FEED);
 mk("통조림 ×"+canN+" (+"+PET_CAN_XP+")","petcan",full||canN<1,canN<1?"공방에서 만들 수 있다":"친밀도 +"+PET_CAN_XP);
 mk("특식 ×"+feastN+" (+"+PET_FEAST_XP+")","petfeast",full||feastN<1,feastN<1?"공방에서 만들 수 있다":"친밀도 +"+PET_FEAST_XP);
 wrap.appendChild(row);return wrap}
/* 가방 → 매지컬 밀크만 사역마 지정. */
let petBagOn=null,petBagPick=null;
function petBagBox(){const box=elT("div","card prism-box"),pets=(C.pets||[]).filter(q=>q&&PETS[q.sp]);
 box.appendChild(elT("p","hint","매지컬 밀크를 줄 사역마"));
 if(!pets.length){box.appendChild(elT("p","hint","아직 사역마가 없다."));return box}
 const row=elT("div","row");pets.forEach(q=>{const P=PETS[q.sp],cap=petLvCap(q),b=elT("button","chip",P[2]+" "+q.nm+" · "+petLv(q)+"/"+cap);b.type="button";b.title="상한 "+cap+(cap>=PET_LV_HARD?" (최대)":" → "+(cap+1));b.setAttribute("aria-pressed",petBagPick===q.id?"true":"false");b.onclick=()=>{petBagPick=q.id;bag()};row.appendChild(b)});box.appendChild(row);
 const q=pets.find(x=>x.id===petBagPick),ok=!!q,dis=ok&&petLvCap(q)>=PET_LV_HARD;
 const label=!ok?"사역마를 골라야 한다":dis?"이미 상한이 "+PET_LV_HARD+"다":q.nm+"에게 먹여 상한 +1";
 const b=elT("button","btn"+(ok&&!dis?"":" g"),label);b.type="button";b.disabled=!ok||dis;b.onclick=()=>petBagUse();box.appendChild(b);return box}
function petBagUse(){const q=(C.pets||[]).find(x=>x&&x.id===petBagPick);if(!q||!C||(C.inv.milk||0)<1)return;
 const cur=petLvCap(q);if(cur>=PET_LV_HARD)return bag(q.nm+"의 친밀도 상한은 이미 "+PET_LV_HARD+"다.");
 if(!confirm(q.nm+"에게 매지컬 밀크를 줄까?\n친밀도 상한 "+cur+" → "+(cur+1)+" (최대 "+PET_LV_HARD+")"))return;
 C.inv.milk--;q.lm=cur+1;petBagOn=null;petBagPick=null;note("quest",q.nm+"이(가) 매지컬 밀크를 마셨다. 친밀도 상한 "+q.lm);save();regPlayer();
 bag(q.nm+"이(가) 밀크를 단숨에 마셨다. 조금 더 커진 것 같다. 친밀도 상한 "+cur+" → "+q.lm)}
function petRename(q){const nm=(prompt("새 이름 (최대 10자)",q.nm)||"").trim().slice(0,10);if(!nm)return;q.nm=nm;save();regPlayer();growth("이름을 '"+nm+"'(으)로 바꿨다.")}
/* 가질 수 있는 사역마 상한. 캐릭터마다 C.petMax 에 저장한다(없으면 기본 PET_MAX). 허가증으로 PET_MAX+PET_MAX_UP 까지 늘어난다. */
const petCapMax=()=>PET_MAX+PET_MAX_UP;
function petCap(){if(!C)return PET_MAX;const n=Math.floor(Number(C.petMax));C.petMax=Math.min(petCapMax(),Math.max(PET_MAX,isFinite(n)?n:PET_MAX));return C.petMax}
// 사역마 조련 허가증 사용: 상한 +1. 아이템은 가방에 두고, 성공하면 성장 기록으로 보낸다.
function petLicense(){if(!C||(C.inv.license||0)<1)return;const cur=petCap();if(cur>=petCapMax()){bag("이미 사역마를 "+petCapMax()+"마리까지 데리고 있을 수 있다. 더는 늘릴 수 없다.");$("#bgm").style.color="var(--bad)";return}
 if(!confirm("사역마 조련 허가증을 사용할까?\n데리고 있을 수 있는 사역마가 "+cur+"마리 → "+(cur+1)+"마리가 된다."))return;
 C.inv.license--;C.petMax=cur+1;C.stats=C.stats||{};C.stats.petMax=Math.max(C.stats.petMax||0,C.petMax);note("quest","사역마 조련 허가증을 사용했다. 이제 사역마를 "+C.petMax+"마리까지 데리고 있을 수 있다.");save();regPlayer();
 growth("허가증에 여왕의 문양이 빛나며 새겨졌다. 이제 사역마를 "+C.petMax+"마리까지 데리고 있을 수 있다.")}
// 보내 주기: 친밀도 단계에 따라 유대의 증거(PET_BOND)를 남기고 떠난다.
function petBye(q){if(typeof pexAway==="function"&&pexAway(q)){toast("출정에서 돌아온 뒤에 보내 줄 수 있다.");return}const L=petLv(q),k=Math.max(0,Number(PET_BOND[L])||0);if(!confirm(q.nm+"을(를) 보내 줄까? 다시 돌아오지 않는다."+(k?"\n(유대의 증거 "+k+"개를 남기고 간다)":"")))return;C.pets=C.pets.filter(x=>x!==q);C.petGone=C.petGone||{};C.petGone[q.id]=1;if(C.pet===q.id)C.pet=(C.pets[0]||{}).id||null;
 if(k){C.inv=C.inv||{};C.inv.bond=(C.inv.bond||0)+k;try{dexAdd("it","bond")}catch(e){}note("quest",q.nm+"이(가) 유대의 증거 "+k+"개를 남기고 떠났다.")}
 save();regPlayer();growth(q.nm+"이(가) 몇 번이나 뒤를 돌아보다가 숲으로 돌아갔다."+(k?" 그 자리에 유대의 증거 "+k+"개가 남았다.":""))}
function drawPets(){const box=$("#bgpt");if(!box||!C)return;try{if(typeof eggFix==="function"&&eggFix())save()}catch(e){}try{petEvMelt()}catch(e){}try{if(typeof petEv2Melt==="function")petEv2Melt()}catch(e){}try{if(typeof petEv3Melt==="function")petEv3Melt()}catch(e){}box.innerHTML="";petsFix(C);const now=Date.now();C.petSeen=C.petSeen||{};C.pets.forEach(q=>{if(q&&PETS[q.sp])C.petSeen[q.sp]=1});
 box.appendChild(elT("p","hint","곁을 지키는 작은 마수. '함께하기'로 정한 한 마리의 효과를 받는다. 쓰다듬고, 간식을 주고, 함께 출정할수록 친밀도가 올라 효과가 커진다.\n허나 그 역시 마수, 세 마리 이상 데리고 다니는 것은 권장하지 않는다."));
 box.appendChild(elT("p","hint pet-cap","데리고 있는 사역마 "+C.pets.length+" / "+petCap()+"마리"+(petCap()<petCapMax()?" · 공방의 '사역마 조련 허가증'으로 "+petCapMax()+"마리까지 늘릴 수 있다.":" (최대)")));

 // 알
 const ec=elT("div","card pet-card"),eb=elT("div","pet-body");ec.append(elT("span","pet-ic","🥚"),eb);
 if(C.egg){const left=Number(C.egg.t1)-now,done=isFinite(left)&&left<=0,kind=typeof eggEvKind==="function"?eggEvKind(C.egg):(C.egg.ev?1:0),E=typeof eggEvBag==="function"?eggEvBag(kind):null;
  if(E)ec.querySelector(".pet-ic").textContent=E.ic;
  const title=done?(kind===2?"금 사이로 빛이 샌다!":E?E.nm+"에 금이 간다!":"알이 흔들린다!"):(E?E.nm+"을(를) 품는 중":"알을 품는 중");
  eb.append(elT("b","",title),elT("small","",done?"곧 무언가 깨어날 것 같다.":(isFinite(left)?"부화까지 "+cdTxt(left):"부화 시각을 확인하지 못했다.")));const a=elT("div","pet-act"),b=elT("button","chip",done?"부화시키기":"기다리는 중");b.type="button";b.disabled=!done;b.onclick=petHatch;a.appendChild(b);eb.appendChild(a)}
 else{eb.append(elT("b","","사역마의 알 "+(C.eggs||0)+"개"),elT("small","","상점가 "+PET_EGG_G+"골드(하루 1개) · 출정에서 가끔, 장기 토벌 성공 시 종종 줍는다. 품으면 1시간 뒤 깨어난다. (일반 70% · 희귀 27% · 전설 3%)"));
  const a=elT("div","pet-act"),b1=elT("button","chip","알 품기");b1.type="button";b1.disabled=!(C.eggs>0);b1.onclick=petIncubate;const b2=elT("button","chip","알 사기 ("+PET_EGG_G+"골드)");b2.type="button";b2.disabled=(C.gd||0)<PET_EGG_G||C.eggBuy===today();b2.onclick=petBuyEgg;a.append(b1,b2);eb.appendChild(a)}
 box.appendChild(ec);

 // 기간 한정: 서리 드래곤의 알. 이벤트 기간이거나 가지고 있을 때만 보인다. 상점에서는 살 수 없다.
 if(petEvOn()||(C.eggsEv||0)>0){const vc=elT("div","card pet-card pet-ev"),vb=elT("div","pet-body"),ids=Array.isArray(PET_EV.ids)?PET_EV.ids.filter(id=>PETS[id]):[],limN=ids.length||Object.values(PETS).filter(x=>x[3]===4).length||1,range=typeof eventRangeTxt==="function"?eventRangeTxt(PET_EV.from,PET_EV.to):"";vc.append(elT("span","pet-ic",PET_EV.ic),vb);
  vb.append(elT("b","pet-r4",PET_EV.nm+" "+(C.eggsEv||0)+"개 · 기간 한정"),elT("small","",PET_EV.ds),
   elT("small","",(range?range+"에만 ":"")+"나온다. (판매 X)."+(petEvOn()?" (남은 기간 "+cdTxt(Math.max(0,PET_EV.to-now))+")":"")),
   elT("small","","기간 한정 사역마의 이름과 성능은 깨어난 뒤에 도감에 적힌다."));
  const a=elT("div","pet-act"),b=elT("button","chip",PET_EV.nm+" 품기");b.type="button";b.disabled=!(C.eggsEv>0)||!!C.egg;b.title=C.egg?"지금 품고 있는 알이 깨어나야 품을 수 있다.":"";b.onclick=petIncubateEv;a.appendChild(b);vb.appendChild(a);box.appendChild(vc)}
 if(typeof PET_EV2!=="undefined"&&(petEv2On()||(C.eggsEv2||0)>0)){const vc=elT("div","card pet-card pet-ev"),vb=elT("div","pet-body"),ids=Array.isArray(PET_EV2.ids)?PET_EV2.ids.filter(id=>PETS[id]):[],limN=ids.length||1,limOn=!!ids.length&&(PET_EV2.lim||0)>0,range=typeof eventRangeTxt==="function"?eventRangeTxt(PET_EV2.from,PET_EV2.to):"";vc.append(elT("span","pet-ic",PET_EV2.ic),vb);
  vb.append(elT("b","pet-r4",PET_EV2.nm+" "+(C.eggsEv2||0)+"개 · 기간 한정"),elT("small","",PET_EV2.ds),
   elT("small","",(range?range+"에만 ":"")+"나온다. (판매 X)."+(petEv2On()?" (남은 기간 "+cdTxt(Math.max(0,PET_EV2.to-now))+")":"")),
   elT("small","","기간 한정 사역마의 이름과 성능은 깨어난 뒤에 도감에 적힌다."));
  const a=elT("div","pet-act"),b=elT("button","chip",PET_EV2.nm+" 품기");b.type="button";b.disabled=!(C.eggsEv2>0)||!!C.egg;b.title=C.egg?"지금 품고 있는 알이 깨어나야 품을 수 있다.":"";b.onclick=petIncubateEv2;a.appendChild(b);vb.appendChild(a);box.appendChild(vc)}
 if(typeof PET_EV3!=="undefined"&&(petEv3On()||(C.eggsEv3||0)>0)){const vc=elT("div","card pet-card pet-ev"),vb=elT("div","pet-body"),range=typeof eventRangeTxt==="function"?eventRangeTxt(PET_EV3.from,PET_EV3.to):"";vc.append(elT("span","pet-ic",PET_EV3.ic),vb);
  vb.append(elT("b","pet-r4",PET_EV3.nm+" "+(C.eggsEv3||0)+"개 · 기간 한정"),elT("small","",PET_EV3.ds),
   elT("small","",(range?range+"에만 ":"")+"나온다. (판매 X)."+(petEv3On()?" (남은 기간 "+cdTxt(Math.max(0,PET_EV3.to-now))+")":"")),
   elT("small","","기간 한정 사역마의 이름과 성능은 깨어난 뒤에 도감에 적힌다."));
  const a=elT("div","pet-act"),b=elT("button","chip",PET_EV3.nm+" 품기");b.type="button";b.disabled=!(C.eggsEv3>0)||!!C.egg;b.title=C.egg?"지금 품고 있는 알이 깨어나야 품을 수 있다.":"";b.onclick=petIncubateEv3;a.appendChild(b);vb.appendChild(a);box.appendChild(vc)}
 if(!C.pets.length){box.appendChild(elT("p","hint","아직 사역마가 없다. 알을 품어 보자."));return}
 C.pets.forEach(q=>{const P=PETS[q.sp];if(!P)return;const L=petLv(q),eL=typeof petEffLv==="function"?petEffLv(q):L,effCap=typeof PET_EFF_LV==="number"?PET_EFF_LV:10,cap=petLvCap(q),on=C.pet===q.id,away=typeof pexAway==="function"&&pexAway(q),nx=L<cap?PET_LV[L]:null,c=elT("div","card pet-card"+(on?" on":"")),bd=elT("div","pet-body");c.append(elT("span","pet-ic",P[2]),bd);
  const hd=elT("div","pet-hd"),tit=elT("div","pet-hd-t");
  tit.append(elT("b","pet-r"+P[3],P[1]+" '"+q.nm+"'"+(on?" · 함께하는 중":"")+(away?" · 출정 중":"")+(P[3]===4?" ❄한정":P[3]===3?" ★전설":P[3]===2?" ◆희귀":"")),elT("small","",P[4]));
  hd.append(tit,petMoreBtn(q));bd.appendChild(hd);
  bd.append(elT("small","","효과: "+P[5](eL)),elT("small","","친밀도 "+L+"/"+cap+"단계"+(nx!=null?" ("+(q.xp||0)+" / "+nx+")":" (상한)")));
  const bar=elT("div","bar"),f=elT("i");const pv=PET_LV[L-1]||0;f.style.width=(nx!=null?Math.min(100,((q.xp||0)-pv)/Math.max(1,nx-pv)*100):100)+"%";bar.appendChild(f);bd.appendChild(bar);
  const a=elT("div","pet-act"),mk=(t,fn,dis)=>{const b=elT("button","chip",t);b.type="button";b.disabled=!!dis;b.onclick=fn;a.appendChild(b)};
  if(away)mk("출정 중",()=>toast("사역마 출정에서 돌아오는 것을 기다리자."),true);
  else if(on)mk("그만 함께하기",()=>{C.pet=null;save();regPlayer();growth(q.nm+"와(과) 함께하기를 그만두었다.")});
  else mk("함께하기",()=>{C.pet=q.id;save();regPlayer();growth(q.nm+"와(과) 함께하기로 했다.")});
  mk(q.pd===today()?"쓰다듬기 (내일)":"쓰다듬기 (+"+PET_PAT+")",()=>petPat(q),!!away||q.pd===today());
  const fn=petSnackUsed(q),snackOpen=petSnackOpen===q.id;
  mk(snackOpen?"간식 닫기":"간식 ("+fn+"/"+PET_SNACK_N+")",()=>{petSnackOpen=snackOpen?null:q.id;petMoreOpen=null;drawPets()},!!away);
  bd.appendChild(a);
  if(snackOpen&&!away)bd.appendChild(petSnackRow(q));
  if(typeof petEqPanel==="function")bd.appendChild(petEqPanel(q));
  else if(typeof petEqStatus==="function")bd.appendChild(petEqStatus(q));
  if(typeof petTrPanel==="function")bd.appendChild(petTrPanel(q));
  box.appendChild(c)})}

function petMoreDocClose(e){if(petMoreOpen==null)return;const t=e.target;if(t&&t.closest&&t.closest(".pet-more-set"))return;petCloseMore()}
document.addEventListener("click",petMoreDocClose);