/* 납품 탭.
   · 표: data/delivery.js · 화면: html/create/delivery.html (#cf-delivery)
   · craft.js 다음에 불러야 한다. 여기서 CRAFT_TABS 에「납품」을 붙이고,
     craft() 가 부르는 craftTryShowDelivery 로 패널만 그린다(공방 로직과 분리).
   · ①재료·가공품 ②납품 카드 3칸(C.dlv.s) ③가공 제작(공방 chip.sq 방식, DLV_RCP).
   · 납품하기: 재료 차감 + 골드·평판 increment + 슬롯 id 교체(한 번 apiAccountWrite).
   · 가공 제작: 로컬 낙관 즉시 + PATCH 는 짧게 coalesce(연타·수량을 한 번에).
     납품/갱신 전에는 flush. save() 지연 PATCH 와 겹치면 가방이 롤백된다. */

/* 1203:: 개발용. false 면 탭을 붙이지 않는다. TODO:: 정식 공개 후 플래그 정리 */
const CRAFT_DELIVERY_ON=true;
const DLV_SLOT_N=3;
/* 제작 coalesce 대기(ms). 짧을수록 서버 반영이 빠르고, 길수록 연타 PATCH 가 더 잘 합쳐진다. */
const DLV_CRAFT_COALESCE_MS=220;
let dlvQ=1,dlvCraftBusy=false,dlvBusy=false,dlvRfBusy=false;
/* 시드·제작·납품·갱신 PATCH 를 한 줄로 잇는다. 늦는 saveCloud 가 c/inv·c/dlv 를 되돌리지 않게. */
let dlvWriteChain=Promise.resolve(),dlvWriteHold=0;
function dlvHoldOn(){dlvWriteHold++}
function dlvHoldOff(){dlvWriteHold=Math.max(0,(dlvWriteHold|0)-1)}
/* 미전송 제작 낙관분(dlvCraftPend)도 쓰는 중으로 본다 → saveCloud 가 끼어 덮지 않게. */
function dlvWriting(){return dlvWriteHold>0||!!dlvBusy||!!dlvRfBusy||dlvCraftPending()}
/* saveCloud 가 납품 직렬 쓰기와 겹칠 때 가방·슬롯·골드·평판·통계를 덮지 않게 한다. */
function dlvStripPatch(body){
 if(!body||!dlvWriting())return body;
 Object.keys(body).forEach(k=>{
  if(k==="c/gd"||k==="c/rp"||k==="c/dlv"||k.indexOf("c/dlv/")===0
   ||k.indexOf("c/inv/")===0||k==="c/stats"||k.indexOf("c/stats/")===0)delete body[k]
 });
 return body
}
function dlvWrite(fields,inc){
 dlvHoldOn();
 const go=()=>typeof apiAccountWrite==="function"
  ?apiAccountWrite(fields,inc||null)
  :Promise.resolve();
 const p=dlvWriteChain.then(go,go).finally(()=>{dlvHoldOff();
  try{if(typeof savePending!=="undefined"&&savePending&&typeof saveCloud==="function")saveCloud()}catch(e){}});
 dlvWriteChain=p.catch(()=>{});
 return p
}

/* ─── 제작 PATCH coalesce ─────────────────────────────────
   화면(C.inv)은 클릭마다 즉시. 서버에는 dirty 칸의 최종 절대값만 한 번 올린다.
   납품·갱신·탭 전환 전에는 dlvCraftFlush 로 밀어 낸다. */
let dlvCraftPend={},dlvCraftSnap=null,dlvCraftTimer=null,dlvCraftApplying=false,dlvCraftFlushing=null;
function dlvCraftPending(){return!!(dlvCraftPend&&Object.keys(dlvCraftPend).length)||!!dlvCraftFlushing||!!dlvCraftApplying}
function dlvCraftPendMark(path){if(path)dlvCraftPend[path]=1}
function dlvCraftReadPath(path){
 if(!C||!path)return null;
 if(path.indexOf("inv/")===0){C.inv=C.inv||{};return Math.max(0,Number(C.inv[path.slice(4)])||0)}
 if(path==="stats/crafts"){C.stats=C.stats||{};return Math.max(0,Number(C.stats.crafts)||0)}
 return null
}
function dlvCraftBuildFields(){
 const fields={};
 Object.keys(dlvCraftPend).forEach(path=>{
  const v=dlvCraftReadPath(path);
  if(v!=null)fields[path]=v
 });
 return fields
}
function dlvCraftRestoreSnap(){
 if(!C||!dlvCraftSnap)return;
 C.inv=JSON.parse(JSON.stringify(dlvCraftSnap.inv||{}));
 C.stats=C.stats||{};C.stats.crafts=dlvCraftSnap.crafts||0
}
function dlvCraftFlush(){
 if(dlvCraftTimer){clearTimeout(dlvCraftTimer);dlvCraftTimer=null}
 if(dlvCraftFlushing)return dlvCraftFlushing;
 if(!Object.keys(dlvCraftPend).length)return Promise.resolve();
 const fields=dlvCraftBuildFields(),snap=dlvCraftSnap;
 dlvCraftPend={};dlvCraftSnap=null;
 if(!Object.keys(fields).length)return Promise.resolve();
 dlvCraftBusy=true;
 dlvCraftFlushing=dlvWrite(fields).then(()=>{
  dlvCraftBusy=false;dlvCraftFlushing=null
 }).catch(e=>{
  /* flush 중 추가 연타분이 있어도 창 전체를 시작 스냅샷으로 되돌린다. */
  if(dlvCraftTimer){clearTimeout(dlvCraftTimer);dlvCraftTimer=null}
  dlvCraftPend={};dlvCraftSnap=snap||null;
  if(snap)dlvCraftRestoreSnap();
  dlvCraftBusy=false;dlvCraftFlushing=null;
  dlvMsg("제작 저장에 실패했다. 가방을 되돌렸다.",1);
  try{drawCraftDelivery()}catch(err){}
  return Promise.reject(e)
 });
 return dlvCraftFlushing
}
function dlvCraftSchedule(){
 if(dlvCraftTimer)clearTimeout(dlvCraftTimer);
 dlvCraftTimer=setTimeout(()=>{dlvCraftTimer=null;dlvCraftFlush().catch(()=>{})},DLV_CRAFT_COALESCE_MS)
}

/* 마을 › 제작 하위 탭에「납품」등록. craft.js 의 CRAFT_TABS 를 확장한다. */
function craftDeliveryRegister(){
 if(typeof CRAFT_TABS==="undefined"||!Array.isArray(CRAFT_TABS))return;
 if(!CRAFT_DELIVERY_ON){try{if(typeof drawCraftTabs==="function")drawCraftTabs()}catch(e){}return}
 if(CRAFT_TABS.some(t=>t&&t[0]==="delivery"))return;
 CRAFT_TABS.push(["delivery","납품"]);
 try{if(typeof drawCraftTabs==="function")drawCraftTabs()}catch(e){}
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
  /* 제작 탭을 떠나면 미전송 낙관을 바로 올린다. */
  try{if(typeof dlvCraftFlush==="function")dlvCraftFlush().catch(()=>{})}catch(e){}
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
/* 오늘 카드 갱신 횟수·다음 비용. 날짜가 바뀌면(자정) rf 를 0으로 본다.
   하루 합산 DLV_RF_MAX(3)회. 클릭 시 골드 차감 + 해당 슬롯 의뢰 교체 + rf++ (50→100→150).
   서버: rfReset → runDlvRfDailyReset (매일 00:00 KST, dlvrf 인덱스에 있는 갱신자만 rf=0). */
function dlvRfEnsure(){
 if(!C)return;
 C.dlv=C.dlv&&typeof C.dlv==="object"?C.dlv:{};
 const day=typeof today==="function"?today():"";
 if(C.dlv.rfD!==day){C.dlv.rfD=day;C.dlv.rf=0}
}
function dlvRfMax(){return typeof DLV_RF_MAX==="number"?DLV_RF_MAX:3}
function dlvRfN(){
 dlvRfEnsure();
 return Math.max(0,Math.floor(Number(C&&C.dlv&&C.dlv.rf)||0))
}
function dlvRfLeft(){return Math.max(0,dlvRfMax()-dlvRfN())}
function dlvRefreshG(){
 const n=dlvRfN();
 if(n>=dlvRfMax())return 0;
 const ladder=typeof DLV_RF_GOLD!=="undefined"&&DLV_RF_GOLD||[50,100,150];
 const cap=typeof DLV_RF_GOLD_CAP==="number"?DLV_RF_GOLD_CAP:150;
 if(n<ladder.length)return Math.max(0,Math.floor(Number(ladder[n])||0));
 return cap
}
/* 카드 갱신: 골드 차감 + 해당 슬롯을 풀에서 새 의뢰로 교체(다른 칸·자신과 중복 없음) + rf++.
   apiAccountWrite(dlv·gd) 후 일일 인덱스 dlvrf/{rfD}/{uid}=rf (자정 리셋이 오늘 갱신자만 찾도록). */
function dlvRfMarkDay(){
 try{
  if(!DB||!AUTH||!AUTH.uid||!C||!C.dlv)return;
  const day=String(C.dlv.rfD||"");
  if(!day)return;
  const n=Math.max(0,Math.floor(Number(C.dlv.rf)||0));
  DB.doc("dlvrf/"+day+"/"+AUTH.uid).set(n).catch(()=>{})
 }catch(e){}
}
function dlvRfDo(q){
 if(!C||!q||!q.id||dlvRfBusy)return Promise.reject(new Error("busy"));
 /* 미전송 제작분을 먼저 올려, 갱신 PATCH 가 가방 낙관을 앞지르지 않게. */
 return dlvCraftFlush().then(()=>{
  ensureDlv();dlvRfEnsure();
  if(dlvRfLeft()<=0){dlvMsg("오늘은 갱신을 모두 썼다. (하루 "+dlvRfMax()+"회)",1);return Promise.reject(new Error("limit"))}
  const hold=dlvSlotsOf(C.dlv.s),slot=hold.indexOf(q.id);
  if(slot<0){dlvMsg("이 의뢰는 이미 바뀌었다.",1);return Promise.reject(new Error("slot"))}
  const next=dlvPick(hold);
  if(!next){dlvMsg("바꿀 의뢰가 없다.",1);return Promise.reject(new Error("pool"))}
  const cost=dlvRefreshG(),gd0=Number(C.gd)||0,snapDlv=JSON.parse(JSON.stringify(C.dlv));
  if(cost<=0){dlvMsg("오늘은 갱신을 모두 썼다. (하루 "+dlvRfMax()+"회)",1);return Promise.reject(new Error("limit"))}
  if(gd0<cost){dlvMsg(cost+"골드가 필요하다.",1);return Promise.reject(new Error("gold"))}
  dlvRfBusy=true;
  const news=hold.slice();news[slot]=next;
  C.gd=gd0-cost;
  C.dlv.s=news;
  C.dlv.rf=Math.max(0,Math.floor(Number(C.dlv.rf)||0))+1;
  const fields={dlv:JSON.parse(JSON.stringify(C.dlv))};
  const nq=dlvById(next);
  return dlvWrite(fields,{gd:-cost}).then(()=>{
   dlvRfBusy=false;
   dlvRfMarkDay();
   return{cost,nm:(nq&&nq.nm)||"의뢰"}
  }).catch(e=>{
   C.gd=gd0;C.dlv=snapDlv;
   dlvRfBusy=false;
   dlvMsg("갱신하지 못했다. 다시 시도해 주세요.",1);
   return Promise.reject(e)
  })
 })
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
 const n=dlvNeedN(q&&q.need),per=typeof DLV_GD_PER==="number"?DLV_GD_PER:50,rate=typeof DLV_GD_REP==="number"?DLV_GD_REP:.025;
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

/* ─── 활성 슬롯 C.dlv.s ────────────────────────────────────
   전 마을 공통 풀(DLV_QUESTS 전부). vil 은 표시 라벨일 뿐 필터하지 않는다.
   완료 칸만 다른 id 로 교체(중복 없음).
   RTDB 가 배열을 객체({0,1,2})로 돌려줘도 칸으로 읽는다. */
function dlvById(id){return(typeof DLV_QUESTS!=="undefined"&&DLV_QUESTS||[]).find(q=>q&&q.id===id)||null}
function dlvSlotsOf(v){
 if(Array.isArray(v))return v.map(String);
 if(v&&typeof v==="object")return Object.keys(v).sort((a,b)=>{
  const na=Number(a),nb=Number(b);
  if(Number.isFinite(na)&&Number.isFinite(nb)&&String(na)===String(a)&&String(nb)===String(b))return na-nb;
  return String(a).localeCompare(String(b))
 }).map(k=>String(v[k]||"")).filter(Boolean);
 return[]
}
function dlvPool(exclude){
 const ex=new Set(exclude||[]),all=typeof DLV_QUESTS!=="undefined"&&DLV_QUESTS||[];
 return all.filter(q=>q&&q.id&&!ex.has(q.id))
}
function dlvPick(exclude){
 const pool=dlvPool(exclude);if(!pool.length)return null;
 const i=typeof R==="function"?R(pool.length):Math.floor(Math.random()*pool.length);
 return pool[i].id
}
/* 슬롯 보정. dirty 면 {dlv} 스냅샷을 돌려 호출 쪽에서 PATCH(참조 공유 금지). */
function ensureDlv(){
 if(!C)return null;
 C.dlv=C.dlv&&typeof C.dlv==="object"?C.dlv:{};
 let s=dlvSlotsOf(C.dlv.s),dirty=false;
 const ok=s.filter(id=>!!dlvById(id));
 if(ok.length!==s.length){s=ok;dirty=true}
 const uniq=[];s.forEach(id=>{if(!uniq.includes(id))uniq.push(id)});
 if(uniq.length!==s.length){s=uniq;dirty=true}
 while(s.length<DLV_SLOT_N){const n=dlvPick(s);if(!n)break;s.push(n);dirty=true}
 if(s.length>DLV_SLOT_N){s=s.slice(0,DLV_SLOT_N);dirty=true}
 C.dlv.s=s;
 return dirty?{dlv:JSON.parse(JSON.stringify(C.dlv))}:null
}
function dlvActiveQuests(){
 ensureDlv();
 return(C.dlv&&C.dlv.s||[]).map(dlvById).filter(Boolean)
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
/* 가로 스와이프는 CSS overflow-x + scroll-snap 네이티브에 맡긴다.
   (JS pointer capture 는 세로 페이지 스크롤·네이티브 가로 스크롤을 같이 막았다.) */

/* 갱신 회전을 그 자리에서 멈춘다. 골드 부족 클릭에서만 부른다. */
function dlvRfHalt(b,im){
 if(!b||!im)return;
 try{
  const tr=getComputedStyle(im).transform;
  im.style.transition="none";
  im.style.transform=tr&&tr!=="none"?tr:"none";
 }catch(e){
  im.style.transition="none";
  im.style.transform="none"
 }
 b.classList.remove("spin")
}
/* 갱신 버튼(우측 상단). 클릭 → 골드 차감(50→100→150) + 이 칸 의뢰 교체 + 아이콘 회전. 하루 합산 3회.
   골드 부족은 그릴 때 미리 보지 않고, 클릭했을 때만 본다. 그때 표시를 붉게 하고 회전을 멈춘다. */
function dlvRfBtn(q){
 const left=dlvRfLeft(),refreshG=dlvRefreshG(),maxed=!left;
 const b=elT("button","dlv-rf"+(maxed?" g":""));b.type="button";
 b.setAttribute("aria-label",maxed?"오늘 갱신 소진":"카드 갱신 "+refreshG+"골드 · 남은 "+left+"회");
 b.title=maxed?"오늘 갱신 "+dlvRfMax()+"회 모두 사용":"카드 갱신 (남은 "+left+"/"+dlvRfMax()+"회)";
 b.disabled=!!dlvRfBusy||maxed;
 const im=document.createElement("img");
 im.src=(typeof includeRoot==="function"?includeRoot("/assets/resource/refresh.png"):"/assets/resource/refresh.png")+(typeof APP_VER==="string"&&APP_VER?"?v="+encodeURIComponent(APP_VER):"");
 im.alt="";im.width=22;im.height=22;im.decoding="async";im.draggable=false;
 b.appendChild(im);
 b.appendChild(elT("small","",maxed?"소진":refreshG+"골드"));
 b.onclick=e=>{
  e.preventDefault();e.stopPropagation();
  if(b.classList.contains("spin")||dlvRfBusy||dlvBusy)return;
  if(dlvRfLeft()<=0){dlvMsg("오늘은 갱신을 모두 썼다. (하루 "+dlvRfMax()+"회)",1);return}
  const cost=dlvRefreshG();
  b.classList.remove("lack");
  im.style.transition="";
  im.style.transform="";
  b.classList.add("spin");
  let spinT=0;
  const done=()=>{if(spinT){clearTimeout(spinT);spinT=0}b.classList.remove("spin");im.removeEventListener("transitionend",done)};
  im.addEventListener("transitionend",done);
  spinT=setTimeout(done,700);
  /* 클릭 순간에만 골드 판정. 화면을 다시 그릴 때는 붉게 칠하지 않는다. */
  if((Number(C&&C.gd)||0)<cost){
   im.removeEventListener("transitionend",done);
   if(spinT){clearTimeout(spinT);spinT=0}
   dlvRfHalt(b,im);
   b.classList.add("lack");
   b.setAttribute("aria-label",cost+"골드가 필요하다");
   dlvMsg(cost+"골드가 필요하다.",1);
   return
  }
  dlvRfDo(q).then(r=>{
   const leftN=dlvRfLeft();
   drawCraftDelivery("「"+(r.nm||"의뢰")+"」(으)로 바꿨다. "+r.cost+"골드"+(leftN?" (다음 "+dlvRefreshG()+"골드 · 남은 "+leftN+"회)":" (오늘 갱신 소진)"))
  }).catch(()=>{try{drawCraftDelivery()}catch(err){}})
 };
 return b
}
/* 납품 카드 1장. 상단: 제목(좌) · 갱신 버튼(우). need 충족 시에만 납품 버튼 활성. */
function dlvCard(q){
 const ok=dlvNeedOk(q.need);
 const card=elT("article","dlv-card");card.setAttribute("role","listitem");
 if(q.vil)card.dataset.vil=String(q.vil);
 const head=elT("div","dlv-head");
 head.appendChild(elT("b","dlv-nm",q.nm||"의뢰"));
 head.appendChild(dlvRfBtn(q));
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
 const btn=elT("button","btn"+(ok?"":" g"),"납품하기");btn.type="button";btn.disabled=!ok||dlvBusy;
 btn.setAttribute("aria-label",(q.nm||"의뢰")+" 납품하기");
 btn.onclick=e=>{e.stopPropagation();dlvSubmit(q)};
 card.appendChild(btn);
 /* 좁은 화면: 옆 peek 탭 → 그 장으로(버블). 스와이프 직후 click 오발은 짧은 이동이면 활성 판정으로 걸러짐. */
 card.addEventListener("click",e=>{
  if(!dlvCarouselNarrow())return;
  if(e.target&&e.target.closest&&e.target.closest("button"))return;
  const box=$("#dlvQ");if(!box||dlvCardActive(card,box))return;
  e.preventDefault();
  dlvCardGo(card)
 });
 return card
}

/* 납품하기: 미전송 제작 flush → 재료 차감 + 골드·평판 increment + 슬롯 교체. 한 PATCH.
   실패 시 로컬 롤백. 성공일 때만 완료 문구·카드 교체 확정. */
function dlvSubmit(q){
 if(!C||!q||!q.id||dlvBusy)return;
 if(!dlvNeedOk(q.need)){dlvMsg("재료가 모자라다.",1);drawCraftDelivery();return}
 dlvBusy=true;
 dlvCraftFlush().then(()=>{
  if(!dlvNeedOk(q.need)){dlvBusy=false;dlvMsg("재료가 모자라다.",1);drawCraftDelivery();return}
  ensureDlv();
  const slot=dlvSlotsOf(C.dlv&&C.dlv.s).indexOf(q.id);
  if(slot<0){dlvBusy=false;dlvMsg("이 의뢰는 이미 바뀌었다.",1);drawCraftDelivery();return}
  const snap={
   inv:JSON.parse(JSON.stringify(C.inv||{})),
   gd:Number(C.gd)||0,
   rp:typeof repXp==="function"?repXp():Math.max(0,Number(C.rp)||0),
   dlv:JSON.parse(JSON.stringify(C.dlv||{s:[]})),
   dlvDone:Number(C.stats&&C.stats.dlvDone)||0,
   maxGold:Number(C.stats&&C.stats.maxGold)||0
  };
  const rollback=()=>{
   C.inv=snap.inv;C.gd=snap.gd;C.rp=snap.rp;C.dlv=snap.dlv;
   C.stats=C.stats||{};C.stats.dlvDone=snap.dlvDone;C.stats.maxGold=snap.maxGold
  };
  try{
   const rw=dlvRwOf(q),gd=Math.max(0,Math.floor(Number(rw.gd)||0)),rpWant=Math.max(0,Math.floor(Number(rw.rp)||0));
   C.inv=C.inv||{};C.stats=C.stats||{};
   const fields={};
   Object.keys(q.need||{}).forEach(id=>{
    const want=Math.max(0,Math.floor(Number(q.need[id])||0));
    if(want<=0)return;
    C.inv[id]=Math.max(0,(Number(C.inv[id])||0)-want);
    fields["inv/"+id]=C.inv[id]
   });
   const cap=(typeof REP_MAX==="number"?REP_MAX:10)*(typeof REP_XP==="number"?REP_XP:100);
   const before=snap.rp;
   const rpGot=Math.max(0,Math.min(rpWant,cap-before));
   C.gd=snap.gd+gd;
   C.rp=before+rpGot;
   C.stats.dlvDone=snap.dlvDone+1;
   C.stats.maxGold=Math.max(snap.maxGold,C.gd||0);
   fields["stats/dlvDone"]=C.stats.dlvDone;
   fields["stats/maxGold"]=C.stats.maxGold;
   const hold=dlvSlotsOf(C.dlv.s),next=dlvPick(hold);
   const news=hold.slice();
   if(next)news[slot]=next;else news.splice(slot,1);
   /* s 만 교체. rf·rfD 를 지우면 다음 그리기에서 dlvRfEnsure 가 50골드로 되돌린다. */
   C.dlv=C.dlv&&typeof C.dlv==="object"?C.dlv:{};C.dlv.s=news;
   fields.dlv=JSON.parse(JSON.stringify(C.dlv));
   const inc={};if(gd)inc.gd=gd;if(rpGot)inc.rp=rpGot;
   return dlvWrite(fields,Object.keys(inc).length?inc:null).then(()=>{
    dlvBusy=false;
    /* if(typeof hmAdd==="function")hmAdd("dlv"); */ /* [임시] 하모시온 집계 · 납품 완료 · 2026-12-28 삭제 (js/crystal/harmotion.js) */
    const bits=[];
    if(gd)bits.push("골드 +"+gd);
    if(rpGot)bits.push("평판 +"+rpGot);
    drawCraftDelivery("「"+(q.nm||"의뢰")+"」 납품 완료!"+(bits.length?" "+bits.join(" · "):""));
    try{if(typeof paintRep==="function")paintRep()}catch(e){}
    try{if(typeof checkTitles==="function")checkTitles()}catch(e){}
   }).catch(()=>{
    rollback();
    dlvBusy=false;
    dlvMsg("납품하지 못했다. 다시 시도해 주세요.",1);
    drawCraftDelivery()
   })
  }catch(e){rollback();dlvBusy=false;dlvMsg("납품하지 못했다.",1);drawCraftDelivery()}
 }).catch(()=>{
  dlvBusy=false;
  dlvMsg("제작 저장 후 납품해 주세요.",1);
  drawCraftDelivery()
 })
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

/* ─── 가공 제작(공방 craft UI 와 동일 패턴) ─────────────────
   DLV_RCP[id, outId, outN, need{}, cat, blurb]. 골드·시즌·공방단계 잠금 없음. */
function dlvRcpMax(r){
 if(!r||!r[3])return 0;let n=99;
 Object.entries(r[3]).forEach(([id,k])=>{n=Math.min(n,Math.floor(dlvHave(id)/Math.max(1,Math.floor(Number(k)||0))))});
 return Math.max(0,n)
}
function dlvOutNm(id){
 if(typeof DLVG!=="undefined"&&DLVG[id])return DLVG[id][1];
 return dlvName(id)
}
function dlvOutIc(id){
 const pic=typeof itIc==="function"?itIc(id,"lg"):null;if(pic)return pic;
 if(typeof DLVG!=="undefined"&&DLVG[id])return elT("span","cf-ic",DLVG[id][2]||"·");
 return null
}
function dlvPaintQnty(){
 const qb=$("#dlvQnty");if(!qb)return;qb.innerHTML="";
 qb.appendChild(elT("span","shopq-l","만들 수량"));
 [1,5,10,99].forEach(n=>{
  const b=elT("button","chip",n===99?"최대":n+"개");b.type="button";
  b.setAttribute("aria-pressed",dlvQ===n?"true":"false");
  b.onclick=()=>{dlvQ=n;drawCraftDelivery()};
  qb.appendChild(b)
 })
}
function dlvCraftCard(r){
 const mx=dlvRcpMax(r),k=Math.min(dlvQ,mx),outId=r[1],outN=r[2]||1,ds=(typeof DLVG!=="undefined"&&DLVG[outId]&&DLVG[outId][4])||"";
 const b=document.createElement("button");b.type="button";b.className="chip sq cf-r";
 const ic=dlvOutIc(outId);if(ic)b.appendChild(ic);
 b.appendChild(elT("b",null,dlvOutNm(outId)+(outN>1?" ×"+outN:"")));
 b.appendChild(elT("small","item-feature",(r[5]?r[5]+" ":"")+ds));
 const need=elT("small","cf-need");
 Object.entries(r[3]||{}).forEach(([id,n])=>{
  const want=Math.max(1,Math.floor(Number(n)||0)),have=dlvHave(id);
  const s=elT("span",have>=want?"ok":"no",dlvName(id)+" "+have+"/"+want);
  const pic=typeof itIc==="function"?itIc(id,"xs"):null;if(pic)s.prepend(pic);
  need.appendChild(s)
 });
 b.appendChild(need);
 const st=mx<=0?"재료가 모자라다":"지금 "+mx+"개까지 만들 수 있다"+(k>1?" · "+k+"개 만들기":"");
 b.appendChild(elT("small",null,st));
 b.appendChild(elT("small",null,"보유 "+dlvHave(outId)));
 b.setAttribute("aria-label",dlvOutNm(outId)+" 만들기. "+st+(r[5]?". "+r[5]:""));
 /* 연타 허용(낙관+coalesce). 납품 중·재료 부족만 막는다. */
 b.disabled=mx<=0||dlvBusy;b.onclick=()=>dlvDoCraft(r[0]);
 return b
}
function dlvPaintCraft(){
 const host=$("#dlvCraft");if(!host)return;host.innerHTML="";
 const list=typeof DLV_RCP!=="undefined"&&Array.isArray(DLV_RCP)?DLV_RCP:[];
 if(!list.length){host.appendChild(elT("p","hint","등록된 제작법이 없다."));return}
 let last="";
 list.forEach(r=>{
  if(!r)return;
  const cat=r[4]||"";
  if(cat&&cat!==last){last=cat;host.appendChild(elT("h4","dlv-cat-h",cat))}
  host.appendChild(dlvCraftCard(r))
 })
}
/* 클라 제작. 서버 delivery/craft 가 생기면 공방 doCraft 경로로 옮긴다.
   C마을 CRAFT_C_BONUS 는 공방(RCP) 전용 — 납품(DLV_RCP)에는 적용하지 않는다.
   낙관 반영 즉시 + PATCH coalesce. 납품 직전에 flush. */
function dlvDoCraft(rid){
 if(!C||dlvCraftApplying||dlvBusy)return;
 const r=(typeof DLV_RCP!=="undefined"&&DLV_RCP||[]).find(x=>x&&x[0]===rid);if(!r)return;
 const mx=dlvRcpMax(r),k=Math.min(dlvQ,mx);if(k<=0){dlvMsg("재료가 모자라다.",1);drawCraftDelivery();return}
 dlvCraftApplying=true;
 try{
  /* coalesce 창의 첫 낙관 직전에만 스냅샷(실패 시 창 전체 롤백). */
  if(!Object.keys(dlvCraftPend).length){
   dlvCraftSnap=JSON.parse(JSON.stringify({inv:C.inv||{},crafts:(C.stats&&C.stats.crafts)||0}))
  }
  C.inv=C.inv||{};C.stats=C.stats||{};
  Object.entries(r[3]||{}).forEach(([id,n])=>{
   const want=Math.max(0,Math.floor(Number(n)||0))*k;
   C.inv[id]=Math.max(0,(C.inv[id]||0)-want);
   dlvCraftPendMark("inv/"+id)
  });
  /* 납품 제작: C마을 추가 제작(CRAFT_C_BONUS) 없음. 도제 craftDupP 와 앤티크돌 Type-B dlvdup 을 더해 제작 1회당 한 번 판정. */
  let out=(r[2]||1)*k,extra=0;
  const dojeOn=typeof traitIs==="function"&&traitIs(C,"apprentice");
  const dojeP=dojeOn?((typeof traitFx==="function"&&traitFx(C).craftDupP)||.05):0;
  const dollP=typeof petEff==="function"?petEff("dlvdup"):0;
  const dupP=Math.min(1,Math.max(0,dojeP+dollP));
  if(dupP>0)for(let i=0;i<k;i++)if(Math.random()<dupP)extra+=1;
  out+=extra;
  const oid=r[1];C.inv[oid]=(C.inv[oid]||0)+out;dlvCraftPendMark("inv/"+oid);
  C.stats.crafts=(C.stats.crafts||0)+k;dlvCraftPendMark("stats/crafts");
  try{if(typeof titleState==="function")titleState()}catch(e){}
  try{if(typeof checkTitles==="function")checkTitles()}catch(e){}
  const extraNm=dojeOn&&dollP>0?"도제·앤티크돌":dojeOn?"도제":dollP>0?"앤티크돌":"";
  const msg="🔨 "+dlvOutNm(oid)+" "+out+"개를 만들었다."+(extra&&extraNm?" ("+extraNm+": "+extra+"개 더!)":"");
  drawCraftDelivery(msg);
  dlvCraftSchedule()
 }catch(e){
  dlvCraftRestoreSnap();dlvCraftPend={};dlvCraftSnap=null;
  if(dlvCraftTimer){clearTimeout(dlvCraftTimer);dlvCraftTimer=null}
  dlvMsg("만들지 못했다.",1);drawCraftDelivery()
 }finally{dlvCraftApplying=false}
}

function drawCraftDelivery(msg){
 if(typeof includeHeal==="function"&&!$("#cf-delivery-inner")){includeHeal();return}
 craftDeliveryMount();
 if(!C){dlvMsg("캐릭터를 불러온 뒤 다시 열어 주세요.",1);return}

 /* ① 인벤: 재료·가공품 각각 접기 + 칩. */
 dlvBindFold("#dlvMatTog","#dlvMatBox","mgr_dlv_mat");
 dlvBindFold("#dlvGoodTog","#dlvGoodBox","mgr_dlv_goods");
 dlvBindFold("#dlvQTog","#dlvQBox","mgr_dlv_q");
 dlvBindFold("#dlvCraftTog","#dlvCraftBox","mgr_dlv_craft");
 dlvPaintMats();
 dlvPaintGoods();

 /* ② 납품 카드: C.dlv.s (전 의뢰 풀에서 3칸). */
 const box=$("#dlvQ");
 if(box){
  box.innerHTML="";
  const seed=ensureDlv();
  if(seed)dlvWrite(seed).catch(()=>{try{if(typeof save==="function")save()}catch(e){}});
  const list=dlvActiveQuests();
  if(!list.length)box.appendChild(elT("p","hint","등록된 납품 의뢰가 없다."));
  else list.forEach(q=>box.appendChild(dlvCard(q)))
 }

 /* ③ 제작: 수량 + DLV_RCP 카드(공방과 동일 UI). */
 dlvPaintQnty();
 dlvPaintCraft();

 /* 재료·가공품 칩 클릭 안내는 다시 그릴 때 지운다(공방 cfmsg 와 같음). */
 if(msg!=null&&msg!=="")dlvMsg(msg);else dlvMsg("")
}

/* 탭 등록 · 이전「납품」선택 복원 · 마크업 부착 */
craftDeliveryRegister();
(()=>{try{
 if(!CRAFT_DELIVERY_ON)return;
 const s=localStorage.getItem("mgr_craft_tab");
 if(s==="delivery")craftTab="delivery";
}catch(e){}})();
craftDeliveryMount();
