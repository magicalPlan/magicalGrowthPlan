/* 등록자 탭. main.js 다음에 불러야 한다. 등록된 마법사 카드, 검색, 정렬.
   메뉴의 등록자 탭은 roster 를 그대로 부른다. 카드를 누르면 프로필이 열린다.
   기본은 전투력 높은 순이다. 순서를 바꾸면 그 기준의 상위 20명부터 다시 받는다.
   아래로 내리면 같은 기준으로 다음 20명을 받는다. 주기적으로 다시 받지 않는다.
   이름을 입력하면 apiRosterFind 가 Firestore who.nl 접두어(정확 일치 포함)·최대 20명만 쿼리한다.
   정렬별 목록은 약 45초 동안 메모리에 두어, 탭을 다시 열 때 바로 보여 준다.
   휴면(dm): 활성(RS)에서 빼고 RSD 에 모아, 목록을 다 받은 뒤 최하단 '화원'으로만 그린다.
   공개 사진은 스윕에서 하드 삭제되므로 카드에도 올리지 않는다(이니셜만). */
const RS_PAGE=20,RS_TTL=45000;
let RS=[],RSD=[],rsHits=[],rsQ="",rsS="pw",rsEdge=null,rsDone=false,rsBusy=false,rsGen=0,rsFindGen=0,rsFindBusy=false,rsFindErr=false,rsFindT=null,rsShown=RS_PAGE,rsBag={};
function rsSnapSave(){if(rsQ.trim()||!RS.length)return;rsBag[rsS]={at:Date.now(),list:RS.slice(),dm:RSD.slice(),edge:rsEdge?{v:rsEdge.v,id:rsEdge.id||null,n:rsEdge.n||0}:null,done:!!rsDone,shown:rsShown}}
function rsSnapUse(){const c=rsBag[rsS];if(!c||!c.list||!c.list.length||Date.now()-c.at>RS_TTL)return false;RS=c.list.slice();RSD=Array.isArray(c.dm)?c.dm.slice():[];rsEdge=c.edge?{v:c.edge.v,id:c.edge.id||null,n:c.edge.n||0}:null;rsDone=!!c.done;rsShown=c.shown||RS_PAGE;rsBusy=false;return true}
/* 회귀·명부 강제 동기화 뒤 옛 목록이 남지 않게 한다. */
function rsSnapClear(){rsBag={};RS=[];RSD=[];rsHits=[];rsEdge=null;rsDone=false;rsBusy=false;rsGen++;rsFindGen++;rsShown=RS_PAGE}
function rsField(){return rsS==="lv"?"lv":"pw"}
function rsIsDm(p){return typeof isDm==="function"?isDm(p):!!p&&Number(p.dm)===1}
/* 정렬: 기준 필드(lv|pw) 내림차순. 레벨 동점이면 전투력(pw) 내림차순(만렙 이후 순위). 마지막은 uid. */
function rsCmp(a,b,f){const d=(Number(b[f])||0)-(Number(a[f])||0);if(d)return d;
 if(f==="lv"){const p=(Number(b.pw)||0)-(Number(a.pw)||0);if(p)return p}
 return a.u<b.u?-1:a.u>b.u?1:0}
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
function rsBound(){const f=rsField();let v=null,n=0;RS.concat(RSD).forEach(p=>{const x=Number(p[f]);if(v==null||x<v){v=x;n=1}else if(x===v)n++});return v==null?null:{v,n}}
function rsTakeDm(seen,v,id){if(seen[id])return false;if(!v.n)return false;seen[id]=1;RSD.push(Object.assign({u:id},v));return true}
async function rsLoad(){if(rsBusy||rsDone||(!DB&&!(typeof playersFs==="function"&&playersFs())))return 0;const gen=rsGen,field=rsField(),edge=rsEdge;rsBusy=true;
 try{
  let sn=null,take=RS_PAGE,raw=[];
  /* Firestore 본선(pw|lv DESC · after). RTDB 는 삭제 예정 폴백. */
  if(typeof playersPage==="function"&&typeof playersFs==="function"&&playersFs()&&!(edge&&edge.v!=null&&!edge.id)){
   sn=await playersPage(field,RS_PAGE,edge&&edge.id?edge:null);raw=sn&&sn.docs||[];
  }else{
   take=edge&&edge.n?RS_PAGE+edge.n:RS_PAGE;
   let q=DB.collection("players").by(field).limit(take);if(edge&&edge.v!=null)q=q.end(edge.v);
   sn=await once(q);raw=sn.docs||[];
  }
  if(gen!==rsGen)return 0;const seen={};RS.forEach(p=>seen[p.u]=1);RSD.forEach(p=>seen[p.u]=1);let added=0,got=0;
  raw.forEach(d=>{if(seen[d.id])return;const v=d.data()||{};if(!v.n||v[field]==null)return;got++;
   if(rsIsDm(v)){rsTakeDm(seen,v,d.id);return}
   seen[d.id]=1;RS.push(Object.assign({u:d.id},v));added++});
  if(raw.length){const last=raw[raw.length-1],d=last.data()||{};rsEdge={v:Number(d[field])||0,id:last.id,n:1}}
  else if(got)rsEdge=rsBound();
  if(raw.length<take||!got)rsDone=true;
  if(added>0||got>0||rsDone)rsSnapSave();return added}
 catch(e){if(gen===rsGen)rsDone=true;return -1}finally{rsBusy=false}}
function rsCard(p,dormant){const c=document.createElement("button");c.type="button";c.className="ros-card"+(p.u===UID?" me":"")+(dormant?" dm":"");c.onclick=()=>openProfile(p.u);
  const top=elT("div","ros-top"),av=elT("div","ros-av");
  if(!dormant)try{if(typeof avNotePlayer==="function")avNotePlayer(p.u,p)}catch(e){}
  if(!dormant&&typeof p.im==="string"&&/^(data:image|https:)/.test(p.im)){const im=document.createElement("img");im.src=p.im;im.alt=String(p.n)+" 프로필 사진";im.loading="lazy";av.appendChild(im);hiAv(im,p.u,Number(p.ts)||0);av.classList.add("has");av.title="사진 크게 보기";av.onclick=e=>{e.stopPropagation();picOpen(p.u,p.im,String(p.n),Number(p.ts)||0)}}
  else av.textContent=String(p.n).slice(0,1);
  top.append(av,elT("b","ros-g g"+p.g,p.g+"등급"));
  c.append(top,elT("p","ros-n",cn(p.u,p.n)+(p.u===UID?" (나)":"")));
  if(dormant)c.appendChild(elT("p","ros-hw","화원"));
  else{const ti=tiName(p.ti,p.tn);if(ti)c.appendChild(elT("p","ros-ti","「"+ti+"」"))}
  const at=elT("p","ros-at");String(p.a||"").split(" · ").filter(Boolean).forEach(a=>{const t=AT.find(x=>x[0]===a),sp=elT("span","ros-chip",a);if(t)sp.style.setProperty("--c",t[1]);at.appendChild(sp)});c.appendChild(at);
  c.appendChild(elT("p","ros-meta",[p.t?"특성 "+p.t:"",VL[p.v]?VL[p.v].n:""].filter(Boolean).join(" · ")));
  c.appendChild(elT("p","ros-meta","Lv "+(p.lv||1)+(p.pw?" · 전투력 "+p.pw:"")+( !dormant&&p.pet&&p.pet.s&&PETS[p.pet.s]?" · "+PETS[p.pet.s][2]+" "+(p.pet.n||PETS[p.pet.s][1]):"")));
  return c}
function rsDraw(){const box=$("#rsl");if(!box)return;const q=rsQ.trim(),L=rsList(),show=L.slice(0,rsShown),ord=rsS==="lv"?"레벨":"전투력";
 const activeN=q?L.filter(p=>!rsIsDm(p)).length:RS.length;
 $("#rsh").textContent=q?(rsFindBusy?"이름을 찾는 중...":"'"+q+"'으로 시작하는 마법사 "+L.length+"명"+(L.length>=20?" · 최대 20명":"")):ord+" 높은 순 · 불러온 마법사 "+activeN+"명"+(rsDone?"":" · 아래로 내리면 다음 "+RS_PAGE+"명");
 box.innerHTML="";if(!show.length&&!(rsDone&&!q&&RSD.length)){box.appendChild(elT("p","hint",q&&rsFindBusy?"이름을 찾는 중...":q&&rsFindErr?"이름을 찾지 못했다. 잠시 뒤에 다시 입력해 보자.":q?"'"+q+"'으로 시작하는 마법사가 없다.":rsDone?"아직 등록된 마법사가 없다.":"목록을 불러오는 중..."));return}
 if(q)show.forEach(p=>box.appendChild(rsCard(p,rsIsDm(p))));
 else{show.forEach(p=>box.appendChild(rsCard(p,false)));
  if(rsDone&&RSD.length){box.appendChild(elT("p","ros-dm-h","화원 · 휴면 계정"));rsDmList().forEach(p=>box.appendChild(rsCard(p,true)))}}}
function rsAtEnd(){if($("#v-roster").hidden)return false;const box=$("#rsl");if(!box)return false;return box.getBoundingClientRect().bottom<=innerHeight+160}
async function rsMore(){if($("#v-roster").hidden||rsBusy)return;if(rsQ.trim()){if(rsShown<rsList().length){rsShown=Math.min(rsList().length,rsShown+RS_PAGE);rsDraw()}return}if(rsShown<rsList().length){rsShown=Math.min(rsList().length,rsShown+RS_PAGE);rsDraw();rsFill();return}if(rsDone)return;const n=await rsLoad();if($("#v-roster").hidden)return;if(n>0)rsShown=Math.min(rsList().length,rsShown+RS_PAGE);rsDraw();rsFill()}
function rsFill(){if($("#v-roster").hidden||rsBusy||!rsAtEnd())return;if(rsQ.trim()){if(rsShown<rsList().length)rsMore();return}if(rsShown<rsList().length||!rsDone)rsMore()}
async function roster(){show("roster");const box=$("#rsl");$("#rsq").value=rsQ;$("#rss").value=rsS;
 if(!XON()){RS=[];RSD=[];rsDone=true;box.innerHTML="<p class='hint'>서버에 연결되어야 등록자 목록을 볼 수 있다.</p>";$("#rsh").textContent="";return}
 if(rsQ.trim()){rsFind();return}
 if(rsSnapUse()){rsDraw();rsFill();return}
 rsGen++;RS=[];RSD=[];rsEdge=null;rsDone=false;rsBusy=false;rsShown=RS_PAGE;box.innerHTML="<p class='hint'>목록을 불러오는 중...</p>";$("#rsh").textContent="";
 const n=await rsLoad();if($("#v-roster").hidden)return;if(n<0&&!RS.length&&!RSD.length){box.innerHTML="<p class='hint'>목록을 불러오지 못했다. 다시 열어 보자.</p>";return}rsSnapSave();rsDraw();rsFill()}
$("#rsq").oninput=e=>{rsQ=e.target.value;if(!$("#v-roster").hidden&&XON())rsFind()};
$("#rss").onchange=e=>{const v=e.target.value;if(v!=="pw"&&v!=="lv")return;rsS=v;if($("#v-roster").hidden||!XON())return;try{window.scrollTo(0,0)}catch(err){}if(rsQ.trim()){rsShown=RS_PAGE;rsDraw();return}roster()};
addEventListener("scroll",()=>{if(rsAtEnd())rsMore()},{passive:true});
