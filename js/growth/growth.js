/* 성장 기록. 사역마 / 무인 상점 / ???.
   화면은 html/growth/growth.html, 탭은 html/home/main.html.
   하위 칩은 정기 출정 xSort · xSetSort 와 같은 방식(chip + aria-pressed + localStorage).
   사역마 목록은 js/pet/care.js 의 drawPets, 무인 상점은 js/growth/shop.js.
   마력 각인·운명의 재계약은 js/pact/pact.js · html/pact/pact.html (drawRunes·drawRetrait). */
let grTab="pet";
const GR_TABS=[["pet","사역마"],["shop","네로의 작업실"],["empty","???"]];
/* ??? 탭: 잠시 숨김. 다시 쓰려면 false 로. */
const GR_EMPTY_HIDE=true;
/* 성장 기록 하위: 마을 서브바에 사역마·네로의 작업실을 상시 나열. */
const grTabsVisible=()=>GR_TABS.filter(t=>!(GR_EMPTY_HIDE&&t[0]==="empty"));
function grSyncTab(){if(!grTabsVisible().some(t=>t[0]===grTab))grTab="pet"}
function grSetTab(k){
 if(!GR_TABS.some(t=>t[0]===k))return;if(GR_EMPTY_HIDE&&k==="empty")return;
 if(grTab===k){if(typeof navSync==="function")navSync("growth",false);return}
 grTab=k;
 try{localStorage.setItem("mgr_grtab",k)}catch(e){}
 drawGrowth();
 if(typeof routeSync==="function")routeSync("growth",true)
}
function drawGrowthTabs(){
 grSyncTab();
 if(typeof navSync==="function"&&typeof curView==="string"&&curView==="growth")navSync("growth",false)
}
function drawGrowth(){
 grSyncTab();
 drawGrowthTabs();
 const pet=$("#gr-pet"),shop=$("#gr-shop"),empty=$("#gr-empty");
 if(pet)pet.hidden=grTab!=="pet";
 if(shop)shop.hidden=grTab!=="shop";
 if(empty)empty.hidden=grTab!=="empty";
 if(grTab==="pet"&&typeof drawPets==="function")drawPets();
 if(grTab==="shop"&&typeof drawGrowthShop==="function")drawGrowthShop()
}
function growth(msg){
  show("growth");
 /* 사역마 돌보기·부화 등 안내가 있으면 사역마 칸을 연다. */
  if (msg) {
    grTab="pet";
    try {
      localStorage.setItem("mgr_grtab","pet")
    } catch (e) {}
  }
  drawGrowth();
  const m=$("#grm");
  if (m) {
    m.style.color = "var(--mu)";
    m.textContent = msg || ""
  }
}

function drawRunes () {
  const box = $("#bgr");
  if(!box || !C) return;
  box.innerHTML="";
  const have = (C.inv || {}).mana || 0;
  $("#rnh").textContent = "마력석을 바쳐 몸에 각인을 새긴다. 실패하지 않고, 한 번 새긴 각인은 영원히 남는다. 가진 마력석 "+have+"개.";
  RN.forEach(([k,nm,ic,ef]) => {
    const L = rnLv(k);
    const mx = L >= RN_MAX;
    const cost = rnCost(L);
    const w = document.createElement("div");
    w.style.cssText = "display:flex;gap:8px";
    const i = elT("div","chip it-row rn-row"+(L?"":" rn-off"));
    i.style.cssText = "flex:1;text-align:left;cursor:default";
    const tx = elT("div");
    tx.style.minWidth = "0";
    tx.append(elT("b","",nm+" "+L+" / "+RN_MAX),elT("small","",(L?"지금: "+ef(L):"아직 새기지 않았다")+(mx?" (최고 단계)":" → 다음: "+ef(L+1))));
    const im = document.createElement("img");im.src=(typeof includeRoot==="function"?includeRoot("/assets/runes/"+k+(k==="luck"?".svg":".png")):"/assets/runes/"+k+(k==="luck"?".svg":".png"))+"?v="+RN_IMG_V;im.alt="";
    im.width = 32;
    im.height = 32;
    im.decoding = "async";
    im.className = "it-ic";
    im.onerror=()=>im.replaceWith(elT("span","rn-ic",ic));
    i.append(im,tx);
    i.querySelector("small").style.cssText="display:block;color:var(--mu);font-weight:400";
  const b=elT("button","chip",mx?"완성":"새기기 (마력석 "+cost+"개)");b.type="button";b.style.cssText="flex:0 0 auto;min-width:0;padding:10px 14px";b.disabled=mx||have<cost;b.onclick=()=>rnUp(k);w.append(i,b);box.appendChild(w)})}

function rnUp(k){const r=RN.find(x=>x[0]===k),L=rnLv(k),cost=rnCost(L);if(!r||L>=RN_MAX||((C.inv||{}).mana||0)<cost)return;
 C.inv.mana-=cost;C.rn=C.rn||{};C.rn[k]=L+1;titleState();C.stats.runes=(C.stats.runes||0)+1;save();regPlayer();checkTitles();
 const msg="마력석 "+cost+"개가 녹아들며 "+r[2]+" "+r[1]+"이 "+(L+1)+"단계가 되었다. "+r[3](L+1)+".";
 note("quest",r[1]+"을 "+(L+1)+"단계로 새겼다. ("+r[3](L+1)+")");if(typeof pact==="function")pact(msg);else growth(msg)}
function rtReq(){const cdl=Math.max(0,RT_CD-(Date.now()-(C.rtT||0))),mana=(C.inv||{}).mana||0;
 const sw=(C.stats&&C.stats.soloWins)||0,L=[[sw>=RT_SOLO,"고독한 출정 성공 "+RT_SOLO+"회 이상 (지금 "+sw+"회) · 혼자 나선 길에서 자신과 마주해야 한다"],[(C.cl||0)>=RT_CL,"토벌 성공 "+RT_CL+"회 이상 (지금 "+(C.cl||0)+"회)"],[mana>=RT_MANA,"마력석 "+RT_MANA+"개 (가진 것 "+mana+")"],[(C.gd||0)>=RT_GOLD,"골드 "+RT_GOLD+" (가진 것 "+(C.gd||0)+")"],
  [(C.dz||0)<=RT_DZMAX&&!C.fall,"절망도 "+RT_DZMAX+" 이하 (지금 "+(C.dz||0)+")"+(C.fall?" · 타락 중에는 불가":"")],[cdl<=0,cdl>0?"다음 재계약까지 "+(cdl>=86400000?Math.floor(cdl/86400000)+"일 "+Math.floor(cdl%86400000/3600000)+"시간":cdTxt(cdl)):"지난 재계약에서 "+RT_CD/86400000+"일 경과"]];return{L,ok:L.every(x=>x[0])}}
function drawRetrait(){const box=$("#bgrt");if(!box||!C)return;box.innerHTML="";const r=rtReq(),c=elT("div","card rt-card");
 c.append(elT("p","hint","계약의 원천 앞에서 계약을 처음부터 다시 맺는다. 지금 특성 「"+C.t+"」은(는) 사라지고, 다른 특성 하나가 무작위로 새겨진다. 좋은 특성이 나온다는 보장은 없고, 되돌릴 수 없다. 의식이 끝나면 절망도가 "+RT_DZ+" 오른다."));
 const ul=elT("ul","pm-req");r.L.forEach(([ok,t])=>ul.appendChild(elT("li",ok?"ok":"",(ok?"✓ ":"· ")+t)));c.appendChild(ul);
 const b=elT("button","btn"+(r.ok?"":" g"),r.ok?"운명의 재계약을 맺는다":"조건을 모두 채워야 한다");b.type="button";b.disabled=!r.ok;b.onclick=retrait;c.appendChild(b);box.appendChild(c)}
/* 대가·쿨타임을 먼저 쓰고 저장한 뒤 rtPick 으로 고르게 한다. 고르는 중에 닫거나 새로고침해도 기회는 쓰인 채 지금 특성이 남는다. */
let rtBusy=false;
async function retrait(){const r=rtReq();if(!r.ok||rtBusy)return;
 if(!confirm("정말 운명의 재계약을 맺을까?\n\n· 새 특성은 무작위다 (좋지 않은 특성이 나올 수도 있다)\n· 마지막에 지금 특성 「"+C.t+"」과(와) 새 특성 중 하나를 고른다\n· 무엇을 고르든(취소해도) 이번 기회와 대가는 돌아오지 않는다\n· 마력석 "+RT_MANA+"개, 골드 "+RT_GOLD+"를 쓰고 절망도가 "+RT_DZ+" 오른다"))return;
 rtBusy=true;
 try{
  const old=C.t,pool=TR.filter(t=>t!==old),nt=pool[Math.floor(Math.random()*pool.length)];
  C.inv.mana-=RT_MANA;C.gd-=RT_GOLD;C.rtT=Date.now();gain(0,RT_DZ);save();regPlayer();
  const pick=await rtPick(old,nt);
  if(pick==="new"){
   C.t=nt;titleState();C.stats.traitChanges=(C.stats.traitChanges||0)+1;
   note("quest","운명의 재계약: 특성이 「"+old+"」에서 「"+nt+"」(으)로 바뀌었다.");save();regPlayer();checkTitles();
   alertBox("✦ 운명의 재계약","오래된 계약의 문양이 부서지고, 새로운 문양이 살갗 위에 새겨졌다.\n\n「"+old+"」 → 「"+nt+"」\n"+(TD[nt]||"")+"\n\n대가로 절망도가 "+RT_DZ+" 올랐다.")}
  else{
   note("quest","운명의 재계약: 새 특성 「"+nt+"」 대신 「"+old+"」을(를) 지켰다.");save();
   alertBox("✦ 운명의 재계약","새로운 문양 「"+nt+"」은(는) 빛 속으로 흩어졌다.\n오래된 계약 「"+old+"」이(가) 그대로 남았다.\n\n대가로 절망도가 "+RT_DZ+" 올랐다.")}
 }finally{rtBusy=false}
 if(typeof pact==="function")pact();else growth()}
/* 마지막 선택. "new" | "old" | null(취소·Esc). 취소는 지키기와 같다. dialog 가 없으면 confirm 으로 대신한다. */
function rtPick(old,nt){const o=$("#rt-pick"),bo=$("#rt-pick-old"),bn=$("#rt-pick-new"),bx=$("#rt-pick-no");
 if(!o||!bo||!bn||!bx)return Promise.resolve(confirm("새 특성 「"+nt+"」(으)로 바꿀까?\n"+(TD[nt]||"")+"\n\n취소하면 지금 특성 「"+old+"」이(가) 남는다. 어느 쪽이든 이번 재계약 기회는 이미 쓰였다.")?"new":"old");
 const fill=(b,t,d)=>{b.innerHTML="";b.append(elT("b","",t),elT("small","",d||""))};
 fill(bo,"「"+old+"」을(를) 지킨다",TD[old]);fill(bn,"「"+nt+"」(으)로 바꾼다",TD[nt]);
 return new Promise(res=>{
  const esc=e=>{if(e.key==="Escape")done(null)},
   done=v=>{o.hidden=true;bo.onclick=bn.onclick=bx.onclick=null;document.removeEventListener("keydown",esc);res(v)};
  bo.onclick=()=>done("old");bn.onclick=()=>done("new");bx.onclick=()=>done(null);
  document.addEventListener("keydown",esc);o.hidden=false;bn.focus()})}
(()=>{try{
 const s=localStorage.getItem("mgr_grtab");
 if(s==="pet"||s==="shop"||s==="empty")grTab=s;
 grSyncTab()
}catch(e){}})();
