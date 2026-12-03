/* 납품 탭.
   · 표: data/delivery.js · 화면: html/create/delivery.html (#cf-delivery)
   · craft.js 다음에 불러야 한다. 여기서 CRAFT_TABS 에「납품」을 붙이고,
     craft() 가 부르는 craftTryShowDelivery 로 패널만 그린다(공방 로직과 분리).
   · 인벤·하단 제작 UI는 자리만(비움). 카드 3칸·납품하기 활성 조건만.
   · 차감·보상 서버 API 없음. 버튼은 보유량 검사 후 안내만(인벤 변경 없음). */

/* 1203:: 개발용. false 면 탭을 붙이지 않는다. TODO:: 정식 공개 후 플래그 정리 */
const CRAFT_DELIVERY_ON=true;

/* 마을 › 제작 하위 탭에「납품」등록. craft.js 의 CRAFT_TABS 를 확장한다. */
function craftDeliveryRegister(){
 if(!CRAFT_DELIVERY_ON)return;
 if(typeof CRAFT_TABS==="undefined"||!Array.isArray(CRAFT_TABS))return;
 if(CRAFT_TABS.some(t=>t&&t[0]==="delivery"))return;
 CRAFT_TABS.push(["delivery","납품"])
}

function craftDeliveryMount(){
 const host=$("#cf-delivery"),inner=$("#cf-delivery-inner");
 if(!host||!inner)return;
 if(inner.parentNode!==host)host.appendChild(inner);
 inner.hidden=false
}

/* craft() 훅: 납품 탭이면 공방 패널을 숨기고 납품 UI 를 그린 뒤 true.
   납품이 아니면 #cf-delivery 만 숨기고 false(공방이 이어서 그림). */
function craftTryShowDelivery(msg){
 const delivery=$("#cf-delivery"),build=$("#cf-build");
 if(!CRAFT_DELIVERY_ON||typeof craftTab==="undefined"||craftTab!=="delivery"){
  if(delivery)delivery.hidden=true;
  return false
 }
 if(build)build.hidden=true;
 if(delivery)delivery.hidden=false;
 drawCraftDelivery(msg);
 const mm=$("#cfmsg");if(mm){mm.style.color="var(--mu)";mm.textContent=""}
 return true
}

/* 이름: 납품 재료 → 가공품 → 공방 MAT → ITM 순. */
function dlvName(id){
 if(typeof DLVM!=="undefined"&&DLVM[id])return DLVM[id][1];
 if(typeof DLVG!=="undefined"&&DLVG[id])return DLVG[id][1];
 if(typeof MATM!=="undefined"&&MATM[id])return MATM[id][1];
 if(typeof ITM!=="undefined"){const x=ITM.find(t=>t[0]===id);if(x)return x[1]}
 return id
}
function dlvHave(id){return(C&&C.inv&&C.inv[id])||0}
function dlvNeedOk(need){
 if(!need||typeof need!=="object")return false;
 return Object.keys(need).every(id=>dlvHave(id)>=Math.max(0,Math.floor(Number(need[id])||0)))
}
function dlvVilLab(v){
 if(v==="*"||v==null||v==="")return"공통";
 if(typeof VL!=="undefined"&&VL[v]&&VL[v].n)return VL[v].n;
 return({A:"A마을",B:"B마을",C:"C마을",D:"D마을"})[v]||(v+"마을")
}
/* 요구 개수 합 N. 평판 보상 = N(+1/개). 골드 = floor(N×DLV_GD_PER×(1+평판Lv×DLV_GD_REP)). */
function dlvNeedN(need){
 if(!need||typeof need!=="object")return 0;
 return Object.keys(need).reduce((s,id)=>s+Math.max(0,Math.floor(Number(need[id])||0)),0)
}
function dlvRepLv(){
 if(typeof repLvOf==="function")return repLvOf(typeof repXp==="function"?repXp():(C&&C.rp)||0);
 const step=typeof REP_XP==="number"?REP_XP:100,cap=typeof REP_MAX==="number"?REP_MAX:10;
 return Math.min(cap,Math.floor(Math.max(0,Number(C&&C.rp)||0)/Math.max(1,step)))
}
function dlvRwOf(q){
 const n=dlvNeedN(q&&q.need),per=typeof DLV_GD_PER==="number"?DLV_GD_PER:100,rate=typeof DLV_GD_REP==="number"?DLV_GD_REP:.025;
 const gd=Math.floor(n*per*(1+dlvRepLv()*rate));
 return{n,gd,rp:n}
}
/* 보상 한 줄. 계산값 우선, 옛 rw.inv·rw.note 가 있으면 덧붙인다. */
function dlvRwTxt(q){
 const calc=dlvRwOf(q),rw=q&&q.rw,parts=[];
 if(calc.gd)parts.push("골드 "+calc.gd);
 if(calc.rp)parts.push("평판 +"+calc.rp);
 if(rw&&rw.inv&&typeof rw.inv==="object")Object.keys(rw.inv).forEach(id=>{
  const n=Math.max(0,Math.floor(Number(rw.inv[id])||0));if(n)parts.push(dlvName(id)+" ×"+n)
 });
 if(rw&&rw.note)parts.push(rw.note);
 return parts.length?parts.join(" · "):"보상 없음"
}

function dlvMsg(t,bad){
 const m=$("#cfdmsg");if(!m)return;
 m.style.color=bad?"var(--bad)":"var(--mu)";m.textContent=t||""
}

/* 재료·가공품 각각 접기. 기본 펼침. 키 "0" 이면 접힘.
   mgr_dlv_mat · mgr_dlv_goods (옛 mgr_dlv_inv 는 쓰지 않는다). */
function dlvFoldOpen(key){try{return localStorage.getItem(key)!=="0"}catch(e){return true}}
function dlvFold(togSel,boxSel,key,open){
 const b=$(togSel),box=$(boxSel);if(!b||!box)return;
 box.hidden=!open;b.textContent=open?"접기 ▲":"펼치기 ▼";
 b.setAttribute("aria-expanded",open?"true":"false");
 try{localStorage.setItem(key,open?"1":"0")}catch(e){}
}
function dlvBindFold(togSel,boxSel,key){
 const b=$(togSel);if(!b||b._dlvFold)return;b._dlvFold=1;
 b.onclick=()=>dlvFold(togSel,boxSel,key,!!$(boxSel)&&!!$(boxSel).hidden);
 dlvFold(togSel,boxSel,key,dlvFoldOpen(key))
}

/* 좁은 화면 캐러셀: 중앙 스냅 · 좌우 peek. 옆 카드 탭 시 그 장으로 이동. */
function dlvCarouselNarrow(){
 try{return window.matchMedia("(max-width:820px)").matches}catch(e){return true}
}
function dlvCardActive(card,box){
 if(!card||!box)return false;
 const br=box.getBoundingClientRect(),cr=card.getBoundingClientRect();
 const mid=br.left+br.width/2,cmid=cr.left+cr.width/2;
 return Math.abs(cmid-mid)<Math.max(28,br.width*0.18)
}
function dlvCardGo(card){
 const box=$("#dlvQ");if(!box||!card)return;
 try{card.scrollIntoView({behavior:"smooth",inline:"center",block:"nearest"})}
 catch(e){
  try{box.scrollLeft=card.offsetLeft-(box.clientWidth-card.offsetWidth)/2}catch(e2){}
 }
}
/* 좁은 화면 가로 스와이프 → 이전/다음 카드. 세로 스크롤은 페이지에 맡긴다. */
function dlvBindSwipe(box){
 if(!box||box._dlvSwipe)return;box._dlvSwipe=1;
 let pid=null,x0=0,y0=0,axis=null;
 box.addEventListener("pointerdown",e=>{
  if(!dlvCarouselNarrow())return;
  if(e.pointerType==="mouse"&&e.button!==0)return;
  pid=e.pointerId;x0=e.clientX;y0=e.clientY;axis=null;
  try{box.setPointerCapture(e.pointerId)}catch(err){}
 });
 box.addEventListener("pointermove",e=>{
  if(pid!==e.pointerId)return;
  const dx=e.clientX-x0,dy=e.clientY-y0;
  if(axis==null&&(Math.abs(dx)>10||Math.abs(dy)>10))axis=Math.abs(dx)>Math.abs(dy)?"x":"y";
 },{passive:true});
 const end=e=>{
  if(pid!==e.pointerId)return;
  const dx=e.clientX-x0,was=axis;pid=null;axis=null;
  try{box.releasePointerCapture(e.pointerId)}catch(err){}
  if(!dlvCarouselNarrow()||was!=="x"||Math.abs(dx)<48)return;
  const cards=Array.prototype.slice.call(box.querySelectorAll(".dlv-card"));
  let i=cards.findIndex(c=>dlvCardActive(c,box));if(i<0)i=0;
  if(dx<0&&i<cards.length-1)dlvCardGo(cards[i+1]);
  else if(dx>0&&i>0)dlvCardGo(cards[i-1])
 };
 box.addEventListener("pointerup",end);
 box.addEventListener("pointercancel",end)
}

/* 납품 카드 1장. 상단: 제목(좌) · 분류(우, 희미). need 충족 시에만 버튼 활성. */
function dlvCard(q){
 const ok=dlvNeedOk(q.need);
 const card=elT("article","dlv-card");card.setAttribute("role","listitem");
 const head=elT("div","dlv-head");
 head.appendChild(elT("b","dlv-nm",q.nm||"의뢰"));
 head.appendChild(elT("span","dlv-vil",dlvVilLab(q.vil)));
 card.appendChild(head);
 if(q.say)card.appendChild(elT("p","dlv-say",q.say));
 const need=elT("ul","dlv-need");need.setAttribute("aria-label","요구 아이템");
 Object.keys(q.need||{}).forEach(id=>{
  const want=Math.max(0,Math.floor(Number(q.need[id])||0)),have=dlvHave(id);
  const li=elT("li",have>=want?"ok":"no",dlvName(id)+" "+have+"/"+want);
  need.appendChild(li)
 });
 card.appendChild(need);
 card.appendChild(elT("p","dlv-rw","보상: "+dlvRwTxt(q)));
 const btn=elT("button","btn"+(ok?"":" g"),"납품하기");btn.type="button";btn.disabled=!ok;
 btn.setAttribute("aria-label",(q.nm||"의뢰")+" 납품하기");
 btn.onclick=()=>dlvSubmit(q);
 card.appendChild(btn);
 /* 좁은 화면: 현재 장이 아닌 카드(옆 peek)를 누르면 이동. 납품하기는 활성 장에서만. */
 card.addEventListener("click",e=>{
  if(!dlvCarouselNarrow())return;
  const box=$("#dlvQ");if(!box||dlvCardActive(card,box))return;
  e.preventDefault();e.stopPropagation();
  dlvCardGo(card)
 },true);
 return card
}

/* 납품하기: 서버 전. 보유만 재확인 후 안내. C.inv 는 건드리지 않는다. */
function dlvSubmit(q){
 if(!C||!q)return;
 if(!dlvNeedOk(q.need)){dlvMsg("재료가 모자라다.",1);drawCraftDelivery();return}
 dlvMsg("「"+(q.nm||"의뢰")+"」— 납품 처리는 곧 서버에 연결된다. (지금은 미리보기)");
 /* TODO: craft/go 와 같이 delivery/go → Functions 로 차감·보상 */
}

/* 재료·가공품 공통: 표시용 {id,nm,ic,ds,src}. d_→DLVM, m_→MATM(+DLV_MAT_REF). */
function dlvMatMeta(id){
 if(typeof DLVM!=="undefined"&&DLVM[id]){const m=DLVM[id];return{id,nm:m[1],ic:m[2],ds:m[3]||"",src:m[4]||""}}
 if(typeof MATM!=="undefined"&&MATM[id]){const m=MATM[id],ref=(typeof DLV_MAT_REF!=="undefined"&&DLV_MAT_REF[id])||null;
  return{id,nm:m[1],ic:m[2],ds:m[3]||"",src:(ref&&ref.src)||m[4]||""}}
 return{id,nm:id,ic:"·",ds:"",src:""}
}

/* 재료 칩. 공방 #cfm 과 같이 이모지 · 이름 · 개수. */
function dlvMatChip(id){
 const meta=dlvMatMeta(id),n=dlvHave(id);
 const c=elT("button","chip cf-mat");c.type="button";
 c.title=meta.nm+(meta.ds?" — "+meta.ds:"")+(meta.src?" · "+meta.src:"");
 c.setAttribute("aria-label",meta.nm+" "+n+"개");
 c.onclick=()=>dlvMsg(meta.ic+" "+meta.nm+": "+(meta.ds||"재료")+(meta.src?" 얻는 곳: "+meta.src:"")+" · 보유 "+n+"개");
 const pic=typeof itIc==="function"?itIc(id,"sm"):null;
 c.append(pic||elT("span","cf-ic",meta.ic||"·"),elT("b",null,meta.nm),elT("span","cf-n",String(n)));
 return c
}

/* 재료 란: DLV_INV_MAT 순서대로. */
function dlvPaintMats(){
 const host=$("#dlvMats");if(!host)return;host.innerHTML="";
 const ids=typeof DLV_INV_MAT!=="undefined"&&Array.isArray(DLV_INV_MAT)?DLV_INV_MAT:[];
 if(!ids.length){host.appendChild(elT("p","hint","표시할 재료 목록이 없다."));return}
 ids.forEach(id=>{if(id)host.appendChild(dlvMatChip(id))})
}

/* 가공품 칩 1개. 공방 재료(#cfm .cf-mat)와 같이 이모지 · 이름 · 개수. */
function dlvGoodChip(g){
 const id=g[0],nm=g[1],ic=g[2],cat=g[3],ds=g[4]||"",n=dlvHave(id);
 const c=elT("button","chip cf-mat");c.type="button";
 c.title=(cat?cat+" · ":"")+nm+(ds?" — "+ds:"");
 c.setAttribute("aria-label",nm+" "+n+"개"+(cat?" ("+cat+")":""));
 c.onclick=()=>dlvMsg((cat?"["+cat+"] ":"")+ic+" "+nm+": "+(ds||"가공품")+" · 보유 "+n+"개");
 /* 그림 파일이 있으면 itIc, 없으면 표 이모지. */
 const pic=typeof itIc==="function"?itIc(id,"sm"):null;
 c.append(pic||elT("span","cf-ic",ic||"·"),elT("b",null,nm),elT("span","cf-n",String(n)));
 return c
}

/* 가공품 란: DLV_GOODS 를 분류(요리→목공→약제→단조)별로 묶어 그린다. 빈 분류 행은 데이터에 없음. */
const DLV_CAT_ORDER=["요리","목공","약제","단조"];
function dlvPaintGoods(){
 const host=$("#dlvGoods");if(!host)return;host.innerHTML="";
 const list=typeof DLV_GOODS!=="undefined"&&Array.isArray(DLV_GOODS)?DLV_GOODS:[];
 if(!list.length){host.appendChild(elT("p","hint","등록된 가공품이 없다."));return}
 DLV_CAT_ORDER.forEach(cat=>{
  const rows=list.filter(g=>g&&g[3]===cat);if(!rows.length)return;
  const block=elT("div","dlv-cat");
  block.appendChild(elT("h4","dlv-cat-h",cat));
  const grid=elT("div","cf-mats");grid.setAttribute("aria-label",cat+" 가공품");
  rows.forEach(g=>grid.appendChild(dlvGoodChip(g)));
  block.appendChild(grid);host.appendChild(block)
 });
 /* 표에 없는 분류가 생기면 맨 아래에 붙인다. */
 const known={};DLV_CAT_ORDER.forEach(c=>{known[c]=1});
 const rest=list.filter(g=>g&&!known[g[3]]);
 if(rest.length){
  const block=elT("div","dlv-cat");block.appendChild(elT("h4","dlv-cat-h","기타"));
  const grid=elT("div","cf-mats");
  rest.forEach(g=>grid.appendChild(dlvGoodChip(g)));
  block.appendChild(grid);host.appendChild(block)
 }
}

function drawCraftDelivery(msg){
 if(typeof includeHeal==="function"&&!$("#cf-delivery-inner")){includeHeal();return}
 craftDeliveryMount();
 if(!C){dlvMsg("캐릭터를 불러온 뒤 다시 열어 주세요.",1);return}

 /* ① 인벤: 재료·가공품 각각 접기 + 칩. */
 dlvBindFold("#dlvMatTog","#dlvMatBox","mgr_dlv_mat");
 dlvBindFold("#dlvGoodTog","#dlvGoodBox","mgr_dlv_goods");
 dlvBindFold("#dlvQTog","#dlvQBox","mgr_dlv_q");
 dlvPaintMats();
 dlvPaintGoods();

 /* ② 납품 카드 최대 3칸. */
 const box=$("#dlvQ");
 if(box){
  box.innerHTML="";
  const list=(typeof DLV_QUESTS!=="undefined"&&Array.isArray(DLV_QUESTS)?DLV_QUESTS:[]).slice(0,3);
  if(!list.length)box.appendChild(elT("p","hint","등록된 납품 의뢰가 없다."));
  else list.forEach(q=>box.appendChild(dlvCard(q)));
  dlvBindSwipe(box)
 }

 /* ③ 제작: 비움. DLV_RCP 는 data 만. */
 const craftBox=$("#dlvCraft");if(craftBox)craftBox.innerHTML="";

 if(msg!=null&&msg!=="")dlvMsg(msg);else if(!$("#cfdmsg")||!$("#cfdmsg").textContent)dlvMsg("")
}

/* 탭 등록 · 이전「납품」선택·접힘 복원 · 마크업 부착 */
craftDeliveryRegister();
(()=>{try{
 if(!CRAFT_DELIVERY_ON)return;
 const s=localStorage.getItem("mgr_craft_tab"),o=localStorage.getItem("mgr_cfopen");
 if(s==="delivery")craftTab="delivery";
 if(o==="1")craftOpen=true;else if(o==="0")craftOpen=false;
}catch(e){}})();
craftDeliveryMount();
