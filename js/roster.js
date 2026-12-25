/* 등록자 탭. main.js 다음에 불러야 한다. 등록된 마법사 카드, 검색, 정렬.
   메뉴의 등록자 탭은 roster 를 그대로 부른다. 첫 화면 카드는 이름·사진·칭호·전투력·레벨만 그린다.
   속성·등급·특성·마을·사역마 등 상세는 카드를 누르면 프로필(players/{uid} 전체)에서 연다.
   기본은 전투력 높은 순이다. 순서를 바꾸면 그 기준의 상위 20명부터 다시 받는다.
   아래로 내리면 같은 기준으로 다음 20명을 받는다. 주기적으로 다시 받지 않는다.
   목록 쿼리는 휴면이 아닌 players(dm==0)만, 투영(n·im·ts·ti·tn·lv·pw·dm)으로 받는다.
   레벨순은 lv 다음 pw 로 받는다. 페이지 커서도 그 순서를 따른다.
   이름을 입력하면 apiRosterFind 가 Firestore who.nl 접두어(정확 일치 포함)·최대 20명만 쿼리한다.
   정렬별 목록은 약 45초 동안 메모리에 두어, 탭을 다시 열 때 바로 보여 준다.
   휴면(dm==1)은 활성 목록을 다 받은 뒤 따로 받아, 최하단 '화원'으로만 그린다.
   공개 사진은 스윕에서 하드 삭제되므로 카드에도 올리지 않는다(이니셜만). */
const RS_PAGE=20,RS_TTL=45000;
let RS=[],RSD=[],rsHits=[],rsQ="",rsS="pw",rsEdge=null,rsDone=false,rsBusy=false,rsGen=0,rsFindGen=0,rsFindBusy=false,rsFindErr=false,rsFindT=null,rsShown=RS_PAGE,rsBag={},rsDmEdge=null,rsDmDone=false,rsDmBusy=false;
function rsEdgeCopy(e){return e?{v:e.v,pw:e.pw,id:e.id||null,n:e.n||0}:null}
function rsSnapSave(){if(rsQ.trim()||!RS.length)return;rsBag[rsS]={at:Date.now(),list:RS.slice(),dm:RSD.slice(),edge:rsEdgeCopy(rsEdge),done:!!rsDone,shown:rsShown,dmEdge:rsEdgeCopy(rsDmEdge),dmDone:!!rsDmDone}}
function rsSnapUse(){const c=rsBag[rsS];if(!c||!c.list||!c.list.length||Date.now()-c.at>RS_TTL)return false;RS=c.list.slice();RSD=Array.isArray(c.dm)?c.dm.slice():[];rsEdge=rsEdgeCopy(c.edge);rsDone=!!c.done;rsShown=c.shown||RS_PAGE;rsBusy=false;rsDmEdge=rsEdgeCopy(c.dmEdge);rsDmDone=!!c.dmDone;rsDmBusy=false;return true}
/* 회귀·명부 강제 동기화 뒤 옛 목록이 남지 않게 한다. */
function rsSnapClear(){rsBag={};RS=[];RSD=[];rsHits=[];rsEdge=null;rsDone=false;rsBusy=false;rsDmEdge=null;rsDmDone=false;rsDmBusy=false;rsGen++;rsFindGen++;rsShown=RS_PAGE}
function rsField(){return rsS==="lv"?"lv":"pw"}
function rsIsDm(p){return typeof isDm==="function"?isDm(p):!!p&&Number(p.dm)===1}
/* 정렬: 기준 필드(lv|pw) 내림차순. 레벨 동점이면 전투력(pw) 내림차순(만렙 이후 순위). 마지막은 uid. */
function rsCmp(a,b,f){const d=(Number(b[f])||0)-(Number(a[f])||0);if(d)return d;
 if(f==="lv"){const p=(Number(b.pw)||0)-(Number(a.pw)||0);if(p)return p}
 return a.u<b.u?1:a.u>b.u?-1:0}
function rsList(){const f=rsField(),L=(rsQ.trim()?rsHits:RS).slice();
 if(rsQ.trim())L.sort((a,b)=>{const da=rsIsDm(a)?1:0,db=rsIsDm(b)?1:0;return da-db||rsCmp(a,b,f)});
 else L.sort((a,b)=>rsCmp(a,b,f));
 return L}
function rsDmList(){const f=rsField(),L=RSD.slice();
 L.sort((a,b)=>rsCmp(a,b,f));return L}
function rsFind(){clearTimeout(rsFindT);const q=rsQ.trim();
 if(!q){rsFindGen++;rsHits=[];rsFindBusy=false;rsFindErr=false;rsShown=RS_PAGE;if(!$("#v-roster").hidden){rsDraw();rsFill()}return}
 rsHits=[];rsFindErr=false;rsFindBusy=true;rsShown=RS_PAGE;rsDraw();
 rsFindT=setTimeout(()=>{const gen=++rsFindGen;apiRosterFind(q).then(L=>{if(gen!==rsFindGen||rsQ.trim()!==q||$("#v-roster").hidden)return;rsFindBusy=false;rsHits=L||[];rsDraw()},()=>{if(gen!==rsFindGen||rsQ.trim()!==q)return;rsFindBusy=false;rsFindErr=true;rsHits=[];rsDraw()})},280)}
async function rsLoad(){if(rsBusy||rsDone||!(typeof playersFs==="function"&&playersFs()))return 0;const gen=rsGen,field=rsField(),edge=rsEdge;rsBusy=true;
 try{
  /* 휴면은 쿼리에서 뺀다. 전투력순 pw, 레벨순 lv 다음 pw. */
  if(edge&&edge.v!=null&&!edge.id){rsDone=true;return 0}
  const sn=await playersPage(field,RS_PAGE,edge&&edge.id?edge:null),raw=sn&&sn.docs||[],take=RS_PAGE;
  if(gen!==rsGen)return 0;const seen={};RS.forEach(p=>seen[p.u]=1);let added=0;
  raw.forEach(d=>{if(seen[d.id])return;const v=d.data()||{};if(!v.n||v[field]==null||rsIsDm(v))return;
   seen[d.id]=1;RS.push(Object.assign({u:d.id},v));added++});
  if(raw.length){const last=raw[raw.length-1],d=last.data()||{};rsEdge=field==="lv"?{v:Number(d.lv)||0,pw:Math.max(0,Number(d.pw)||0),id:last.id,n:1}:{v:Number(d.pw)||0,id:last.id,n:1}}
  if(raw.length<take)rsDone=true;
  if(added>0||rsDone)rsSnapSave();return added}
 catch(e){if(gen===rsGen)rsDone=true;return -1}finally{rsBusy=false}}
async function rsLoadDm(){if(rsDmBusy||rsDmDone||!(typeof playersDmPage==="function"))return 0;const gen=rsGen;rsDmBusy=true;let added=0;
 try{
  for(;;){
   const sn=await playersDmPage(RS_PAGE,rsDmEdge&&rsDmEdge.id?rsDmEdge:null),raw=sn&&sn.docs||[];
   if(gen!==rsGen)return 0;const seen={};RSD.forEach(p=>seen[p.u]=1);
   raw.forEach(d=>{if(seen[d.id])return;const v=d.data()||{};if(!v.n)return;seen[d.id]=1;RSD.push(Object.assign({u:d.id},v));added++});
   if(raw.length){const last=raw[raw.length-1],d=last.data()||{};rsDmEdge={v:Math.max(0,Number(d.pw)||0),id:last.id,n:1}}
   if(raw.length<RS_PAGE){rsDmDone=true;break}
  }
  rsSnapSave();return added}
 catch(e){if(gen===rsGen)rsDmDone=true;return -1}finally{rsDmBusy=false}}
function rsCard(p,dormant){const c=document.createElement("button");c.type="button";c.className="ros-card"+(p.u===UID?" me":"")+(dormant?" dm":"");c.onclick=()=>openProfile(p.u);
  const av=elT("div","ros-av");
  if(!dormant)try{if(typeof avNotePlayer==="function")avNotePlayer(p.u,p)}catch(e){}
  if(!dormant&&typeof p.im==="string"&&/^(data:image|https:)/.test(p.im)){const im=document.createElement("img");im.src=p.im;im.alt=String(p.n)+" 프로필 사진";im.loading="lazy";av.appendChild(im);hiAv(im,p.u,Number(p.ts)||0);av.classList.add("has");av.title="사진 크게 보기";av.onclick=e=>{e.stopPropagation();picOpen(p.u,p.im,String(p.n),Number(p.ts)||0)}}
  else av.textContent=String(p.n).slice(0,1);
  const id=elT("div","ros-id"),line=elT("div","ros-line");
  line.appendChild(elT("span","ros-n",cn(p.u,p.n)+(p.u===UID?" (나)":"")));
  if(dormant)line.appendChild(elT("span","ros-hw","화원"));
  else{const ti=tiName(p.ti,p.tn);if(ti)line.appendChild(elT("span","ros-ti","「"+ti+"」"))}
  id.append(line,elT("p","ros-meta","Lv "+(p.lv||1)+" · 전투력 "+(Math.max(0,Number(p.pw)||0))));
  c.append(av,id);
  return c}
function rsDraw(){const box=$("#rsl");if(!box)return;const q=rsQ.trim(),L=rsList(),show=L.slice(0,rsShown),ord=rsS==="lv"?"레벨":"전투력";
 const activeN=q?L.filter(p=>!rsIsDm(p)).length:RS.length;
 $("#rsh").textContent=q?(rsFindBusy?"이름을 찾는 중...":"'"+q+"'으로 시작하는 마법사 "+L.length+"명"+(L.length>=20?" · 최대 20명":"")):ord+" 높은 순 · 불러온 마법사 "+activeN+"명"+(rsDone?"":" · 아래로 내리면 다음 "+RS_PAGE+"명");
 box.innerHTML="";if(!show.length&&!(rsDone&&!q&&RSD.length)){box.appendChild(elT("p","hint",q&&rsFindBusy?"이름을 찾는 중...":q&&rsFindErr?"이름을 찾지 못했다. 잠시 뒤에 다시 입력해 보자.":q?"'"+q+"'으로 시작하는 마법사가 없다.":rsDone?"아직 등록된 마법사가 없다.":"목록을 불러오는 중..."));return}
 if(q)show.forEach(p=>box.appendChild(rsCard(p,rsIsDm(p))));
 else{show.forEach(p=>box.appendChild(rsCard(p,false)));
  if(rsDone&&RSD.length){box.appendChild(elT("p","ros-dm-h","화원 · 휴면 계정"));rsDmList().forEach(p=>box.appendChild(rsCard(p,true)))}}}
function rsAtEnd(){if($("#v-roster").hidden)return false;const box=$("#rsl");if(!box)return false;return box.getBoundingClientRect().bottom<=innerHeight+160}
async function rsMore(){if($("#v-roster").hidden||rsBusy||rsDmBusy)return;if(rsQ.trim()){if(rsShown<rsList().length){rsShown=Math.min(rsList().length,rsShown+RS_PAGE);rsDraw()}return}if(rsShown<rsList().length){rsShown=Math.min(rsList().length,rsShown+RS_PAGE);rsDraw();rsFill();return}if(!rsDone){const n=await rsLoad();if($("#v-roster").hidden)return;if(n>0)rsShown=Math.min(rsList().length,rsShown+RS_PAGE);rsDraw();rsFill();return}if(!rsDmDone){await rsLoadDm();if($("#v-roster").hidden)return;rsDraw()}}
function rsFill(){if($("#v-roster").hidden||rsBusy||rsDmBusy||!rsAtEnd())return;if(rsQ.trim()){if(rsShown<rsList().length)rsMore();return}if(rsShown<rsList().length||!rsDone||!rsDmDone)rsMore()}
async function roster(){show("roster");const box=$("#rsl");$("#rsq").value=rsQ;$("#rss").value=rsS;
 if(!XON()){RS=[];RSD=[];rsDone=true;rsDmDone=true;box.innerHTML="<p class='hint'>서버에 연결되어야 등록자 목록을 볼 수 있다.</p>";$("#rsh").textContent="";return}
 if(rsQ.trim()){rsFind();return}
 if(rsSnapUse()){rsDraw();rsFill();return}
 rsGen++;RS=[];RSD=[];rsEdge=null;rsDone=false;rsBusy=false;rsDmEdge=null;rsDmDone=false;rsDmBusy=false;rsShown=RS_PAGE;box.innerHTML="<p class='hint'>목록을 불러오는 중...</p>";$("#rsh").textContent="";
 const n=await rsLoad();if($("#v-roster").hidden)return;if(n<0&&!RS.length&&!RSD.length){box.innerHTML="<p class='hint'>목록을 불러오지 못했다. 다시 열어 보자.</p>";return}if(rsDone)await rsLoadDm();if($("#v-roster").hidden)return;rsSnapSave();rsDraw();rsFill()}
$("#rsq").oninput=e=>{rsQ=e.target.value;if(!$("#v-roster").hidden&&XON())rsFind()};
$("#rss").onchange=e=>{const v=e.target.value;if(v!=="pw"&&v!=="lv")return;rsS=v;if($("#v-roster").hidden||!XON())return;try{window.scrollTo(0,0)}catch(err){}if(rsQ.trim()){rsShown=RS_PAGE;rsDraw();return}roster()};
addEventListener("scroll",()=>{if(rsAtEnd())rsMore()},{passive:true});
