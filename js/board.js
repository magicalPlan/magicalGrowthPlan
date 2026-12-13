/* 교류 게시판. main.js 다음에 불러야 한다. 글, 댓글, 답글, 사진, 고정과 작성 중인 초안.
   본선: Firestore board/{id} · board_c/{id}. 사진: Storage board/{id}/{uid}/img + board.iu.
   목록: bt==p 만 · select 로 본문 x 제외(pv·메타만). 페이지당 쿼리 1회. 지운 글은 board 문서 delete.
   글 열 때 bdRead 가 본문 get. 댓글: 연 글(p==id)만 BD_CMT_PAGE씩. 목록에선 board_c 를 읽지 않는다.
   옛 off:1 잔본은 purge-board-off 로 정리. RTDB 잔본은 purge-rtdb-board-leftovers. */
const BD_TTL=45000;
let BD=[],bdOpen=null,bdLast=0,bdReply=null,bdBusy=false,bdAt=0;
let bdDraft={};try{bdDraft=JSON.parse(localStorage.getItem("mgr_bd_draft")||"{}")||{}}catch(e){}
const bdSave=()=>{try{localStorage.setItem("mgr_bd_draft",JSON.stringify(bdDraft))}catch(e){}};
const bdTyping=()=>{const a=document.activeElement;return !!(a&&$("#bdl")&&$("#bdl").contains(a)&&/^(INPUT|TEXTAREA)$/.test(a.tagName))};
const bdPostId=()=>"bp_"+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const bdCmtId=pid=>"bc_"+pid+"_"+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const bdPrev=s=>String(s||"").replace(/\s+/g," ").slice(0,80);
const bdAgo=t=>{const m=Math.floor((Date.now()-t)/60000);return m<1?"방금":m<60?m+"분 전":m<1440?Math.floor(m/60)+"시간 전":Math.floor(m/1440)+"일 전"};
const BD_PAGE=10,BD_CMT_PAGE=10;
/* 목록 투영: 본문 x 제외. orderBy ts·where bt 는 select 에 포함해야 한다. */
const BD_LIST_SEL=["bt","u","n","ts","ti","pv","cc","img","iu","pin","tn"];
let bdEnd=false,bdReady=false,bdSeen={},bdCursor=null,bdReadGen=0,bdLoadGen=0,bdEdit=null;
let bdCmtCursor=null,bdCmtEnd=false,bdCmtBusy=false;
const bdOk=m=>m&&m.bt&&m.u&&typeof m.ts==="number";
function fsBoard(){if(!FS&&typeof FB_PROJECT==="string"&&FB_PROJECT&&typeof fsdb==="function")FS=fsdb(FB_PROJECT);return FS}
function bdPosts(){return BD.filter(m=>m.bt==="p"&&!m.off)}
function bdResetPage(){bdSeen={};bdCursor=null;bdEnd=false;bdReady=false;bdReadGen++;bdCmtReset()}
function bdCmtReset(){bdCmtCursor=null;bdCmtEnd=false;bdCmtBusy=false}
function bdTake(docs,quiet){const by={};BD.forEach(m=>by[m.id]=m);(docs||[]).forEach(d=>{const m=Object.assign({id:d.id},(d.data?d.data():d)||{});if(!bdOk(m))return;
  /* 목록 카드(본문 없음)가 이미 연 글·댓글 스레드를 덮어쓰지 않게 한다. */
  const prev=by[m.id];if(prev){if(m.x==null&&prev.x!=null)m.x=prev.x;if(prev._th&&!m._th)m._th=prev._th}
  bdSeen[m.id]=1;by[m.id]=m});BD=Object.values(by).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);if(!quiet)bdNotify()}
const bdWrap=m=>({id:m.id,data:()=>m});
/* 목록 한 페이지. where bt==p → 지운 글은 컬렉션에 두지 않으므로 추가 루프 없음. */
async function bdPump(){if(bdEnd)return;const fs=fsBoard();if(!fs){bdEnd=true;return}
 const gen=bdLoadGen;let q=fs.collection("board").where("bt","==","p").by("ts").limit(BD_PAGE).select(BD_LIST_SEL);
 if(bdCursor)q=q.after(bdCursor);
 const sn=await q.grab();if(gen!==bdLoadGen)return;
 const docs=sn.docs||[];if(!docs.length){bdEnd=true;return}
 const posts=[];docs.forEach(d=>{const m=Object.assign({id:d.id},d.data()||{});delete m.x;
  if(!bdOk(m)||m.bt!=="p"||m.off||bdSeen[m.id])return;bdSeen[m.id]=1;posts.push(m)});
 const last=docs[docs.length-1];bdCursor=[Number((last.data()||{}).ts)||0,last.id];
 if(docs.length<BD_PAGE)bdEnd=true;if(posts.length)bdTake(posts.map(bdWrap),true)}
/* 글 상세: 본문 get + 이 글(p==id) 댓글만 BD_CMT_PAGE씩. */
async function bdCmtPump(id,gen){const fs=fsBoard();if(!fs||bdCmtEnd)return[];
 let q=fs.collection("board_c").where("p","==",id).by("ts","ASC").limit(BD_CMT_PAGE);
 if(bdCmtCursor)q=q.after(bdCmtCursor);
 const sn=await q.grab();if(gen!==bdReadGen||bdOpen!==id)return[];
 const raw=sn.docs||[];
 if(raw.length){const last=raw[raw.length-1];bdCmtCursor=[Number((last.data()||{}).ts)||0,last.id]}
 if(raw.length<BD_CMT_PAGE)bdCmtEnd=true;
 return raw.map(d=>Object.assign({id:d.id},d.data()||{})).filter(m=>bdOk(m)&&m.bt==="c"&&m.p===id&&!m.off)}
async function bdRead(id){const gen=++bdReadGen,fs=fsBoard(),p=BD.find(m=>m.id===id);if(!p||!fs)return;
 bdCmtReset();BD=BD.filter(m=>!(m.bt==="c"&&m.p===id));p._th=0;
 try{if(p.x==null){const d=await fs.doc("board/"+id).get();if(gen!==bdReadGen||bdOpen!==id)return;const v=d.exists?d.data():null;if(v){if(typeof v.x==="string")p.x=v.x;else p.x=p.pv||"";if(v.off)p.off=1;if(v.pin)p.pin=v.pin;if(v.cc!=null)p.cc=v.cc;if(v.iu)p.iu=v.iu;if(v.img)p.img=v.img}else{p.x=p.pv||"";p.off=1}}
  if(p.off){BD=BD.filter(m=>m.id!==id);bdOpen=null;if(gen===bdReadGen&&!$("#v-board").hidden)drawBoard();return}
  if(gen===bdReadGen&&bdOpen===id&&!$("#v-board").hidden)drawBoard();
  const docs=await bdCmtPump(id,gen);if(gen!==bdReadGen||bdOpen!==id)return;
  bdTake(docs,true);bdNotify(docs);p._th=1}
 catch(e){const m=$("#bdm");if(m&&bdOpen===id){m.style.color="var(--bad)";m.textContent="글과 댓글을 불러오지 못했다. 잠시 뒤에 다시 눌러 보자."}}
 if(gen===bdReadGen&&bdOpen===id&&!$("#v-board").hidden)drawBoard()}
async function bdCmtMore(){if(bdCmtBusy||bdCmtEnd||!bdOpen||!XON()||$("#v-board").hidden)return;
 const id=bdOpen,gen=bdReadGen,p=BD.find(m=>m.id===id);if(!p||!p._th)return;
 bdCmtBusy=true;if(!bdTyping())drawBoard();
 try{const docs=await bdCmtPump(id,gen);if(gen!==bdReadGen||bdOpen!==id)return;bdTake(docs,true);bdNotify(docs)}
 catch(e){const m=$("#bdm");if(m&&bdOpen===id){m.style.color="var(--bad)";m.textContent="댓글을 더 불러오지 못했다. 잠시 뒤에 다시 눌러 보자."}}
 finally{bdCmtBusy=false}
 if(gen===bdReadGen&&bdOpen===id&&!$("#v-board").hidden&&!bdTyping())drawBoard()}
async function bdOpenLoad(){const gen=bdLoadGen;
 try{if(typeof loadingShow==="function")loadingShow("게시글을 불러오는 중...");await bdPump()}
 catch(e){const m=$("#bdm");if(m&&gen===bdLoadGen){m.style.color="var(--bad)";m.textContent="글을 불러오지 못했다. 잠시 뒤에 다시 눌러 보자."}}
 finally{try{if(typeof loadingHide==="function")loadingHide()}catch(e){}if(gen===bdLoadGen){bdReady=true;bdAt=Date.now()}}
 if(gen!==bdLoadGen||$("#v-board").hidden)return;
 if(bdOpen&&!BD.some(m=>m.id===bdOpen)){try{const fs=fsBoard();const d=await fs.doc("board/"+bdOpen).get();const v=d.exists?d.data():null;if(v&&!v.off){const m=Object.assign({id:bdOpen},v);if(!m.pv&&m.x)m.pv=bdPrev(m.x);bdTake([bdWrap(m)],true)}else bdOpen=null}catch(e){}}
 drawBoard();if(bdOpen)bdRead(bdOpen)}
async function bdMore(){if(bdBusy||bdEnd||!bdReady||!XON()||$("#v-board").hidden)return;bdBusy=true;if(!bdTyping())drawBoard();
 try{await bdPump();bdAt=Date.now()}catch(e){const m=$("#bdm");if(m){m.style.color="var(--bad)";m.textContent="이전 글을 불러오지 못했다. 잠시 뒤에 다시 눌러 보자."}}finally{bdBusy=false}
 if(!$("#v-board").hidden&&!bdTyping())drawBoard()}
function bdPins(){const last={};BD.filter(m=>m.bt==="p"&&m.pin).forEach(m=>{last[m.id]=Number(m.pin)||0});Object.keys(last).forEach(k=>{if(!last[k])delete last[k]});return last}
function bdDead(){const dead={};BD.forEach(m=>{if(m.off)dead[m.id]=1});return dead}
function bdNotify(list){if(!C)return;const first=C.bdSeen==null,seen=C.bdSeen||0,dead=bdDead(),by={};BD.forEach(m=>by[m.id]=m);let mx=seen,n=0;
 (list||[]).filter(m=>m&&m.bt==="c"&&m.u!==UID&&m.ts>seen&&!dead[m.id]).forEach(m=>{mx=Math.max(mx,m.ts);const post=by[m.p],par=m.r?by[m.r]:null;if(!post||dead[m.p])return;
  if(!first&&((par&&par.u===UID)||(!par&&post.u===UID)))n++});
 if(first||mx>seen){C.bdSeen=Math.max(mx,first?Date.now():0);save()}if(n){toast("📝 게시판에 새 댓글 "+n+"개");ding()}}
function bdReload(){if(!XON()||bdBusy)return;bdLoadGen++;BD=[];bdResetPage();bdAt=0;const m=$("#bdm");if(m)m.textContent="";drawBoard();bdOpenLoad()}
function board(post){const fresh=$("#v-board").hidden;show("board");if(post!==undefined)bdOpen=post;$("#bdm").textContent="";
 if(fresh){const keep=bdReady&&BD.length&&Date.now()-bdAt<BD_TTL;if(keep){drawBoard();if(bdOpen)bdRead(bdOpen);return}BD=[];bdResetPage();bdAt=0;drawBoard();if(XON())bdOpenLoad()}
 else{drawBoard();if(bdOpen)bdRead(bdOpen)}}
const bdName=m=>{const s=elT("span","bd-who");const b=elT("b","",cn(m.u,m.n));if(m.u!==UID){b.style.cursor="pointer";b.onclick=e=>{e.stopPropagation();openProfile(m.u)}}s.appendChild(b);if(m.tn)s.appendChild(elT("span","ttl-chip",String(m.tn).slice(0,20)));s.appendChild(elT("small",""," · "+bdAgo(m.ts)));return s};let bdImg=null;const BDIC={};
function bdShrink(file,cb){if(!file||!/^image\//.test(file.type))return cb(null,"사진 파일만 올릴 수 있다.");const u=URL.createObjectURL(file),im=new Image();
 im.onload=()=>{URL.revokeObjectURL(u);let w=im.width,h=im.height;const k=Math.min(1,BDI_MAX/Math.max(w,h));w=Math.max(1,Math.round(w*k));h=Math.max(1,Math.round(h*k));
  const c=document.createElement("canvas");c.width=w;c.height=h;c.getContext("2d").drawImage(im,0,0,w,h);let q=.75,d=c.toDataURL("image/jpeg",q);
  while(d.length>BDI_KB*1370&&q>.35){q-=.1;d=c.toDataURL("image/jpeg",q)}if(d.length>BDI_KB*1370)return cb(null,"사진이 너무 크다. 다른 사진을 골라 보자.");cb(d)};
 im.onerror=()=>{URL.revokeObjectURL(u);cb(null,"사진을 읽지 못했다.")};im.src=u}
async function bdImgLoad(id){if(BDIC[id]!==undefined)return BDIC[id];
 const p=BD.find(m=>m.id===id&&m.bt==="p");
 if(p&&typeof p.iu==="string"&&/^https:\/\//i.test(p.iu)){BDIC[id]=p.iu;return p.iu}
 try{const fs=fsBoard();if(fs){const s=await fs.doc("board/"+id).get();const iu=s.exists&&s.data()&&s.data().iu;if(typeof iu==="string"&&/^https:\/\//i.test(iu)){if(p)p.iu=iu;BDIC[id]=iu;return iu}}}catch(e){}
 BDIC[id]=null;return null}
async function bdWritePost(doc,okMsg,fixedId){const m=$("#bdm"),fs=fsBoard();if(!fs){m.style.color="var(--bad)";m.textContent="서버에 연결되어야 게시판을 쓸 수 있다.";return false}
 if(Date.now()-bdLast<BD_GAP){m.style.color="var(--bad)";m.textContent="너무 빨리 쓰고 있다. 잠시 뒤에 다시 쓰자.";return false}
 const id=fixedId||bdPostId(),d=Object.assign({bt:"p",u:UID,n:nmOf(),ts:Date.now(),cc:0},tiName(C.ti)?{tn:tiName(C.ti)}:{},doc);
 try{await fs.doc("board/"+id).set(d);bdLast=Date.now();bdSeen[id]=1;BD.push(Object.assign({id,_th:1},d));bdAt=Date.now();if(okMsg){m.style.color="var(--mu)";m.textContent=okMsg}return id}
 catch(e){m.style.color="var(--bad)";m.textContent="올리지 못했다. 캐릭터가 서버에 저장돼 있는지(위쪽 경고)와 인터넷 연결을 확인해야 한다.";return false}}
async function bdWriteCmt(doc,okMsg,fixedId){const m=$("#bdm"),fs=fsBoard();if(!fs){m.style.color="var(--bad)";m.textContent="서버에 연결되어야 게시판을 쓸 수 있다.";return false}
 if(Date.now()-bdLast<BD_GAP){m.style.color="var(--bad)";m.textContent="너무 빨리 쓰고 있다. 잠시 뒤에 다시 쓰자.";return false}
 const id=fixedId||bdCmtId(doc.p),d=Object.assign({bt:"c",u:UID,n:nmOf(),ts:Date.now(),r:""},tiName(C.ti)?{tn:tiName(C.ti)}:{},doc);
 try{await fs.doc("board_c/"+id).set(d);bdLast=Date.now();bdSeen[id]=1;BD.push(Object.assign({id},d));bdAt=Date.now();if(okMsg){m.style.color="var(--mu)";m.textContent=okMsg}return id}
 catch(e){m.style.color="var(--bad)";m.textContent="올리지 못했다. 캐릭터가 서버에 저장돼 있는지(위쪽 경고)와 인터넷 연결을 확인해야 한다.";return false}}
function bdBump(pid,dlt){const p=BD.find(m=>m.id===pid),fs=fsBoard();if(!p)return;const dead=bdDead(),loaded=BD.filter(m=>m.bt==="c"&&m.p===pid&&!dead[m.id]).length;
 p.cc=Math.max(0,loaded,(Number(p.cc)||0)+dlt);if(fs)fs.doc("board/"+pid).patch({cc:p.cc}).catch(()=>{})}
function drawBoard(){const box=$("#bdl");if(!box||!C)return;box.innerHTML="";if(!XON()){box.appendChild(elT("p","hint","서버에 연결되어야 게시판을 쓸 수 있다."));return}
 const dead=bdDead(),pins=bdPins(),posts=BD.filter(m=>m.bt==="p"&&!m.off).sort((a,b)=>(pins[b.id]||0)-(pins[a.id]||0)||b.ts-a.ts),cmts=BD.filter(m=>m.bt==="c"&&!m.off);
 if(bdOpen){const p=posts.find(x=>x.id===bdOpen);const back=elT("button","btn g","← 글 목록");back.type="button";back.style.cssText="width:auto;padding:8px 14px;margin:0 0 10px";back.onclick=()=>{bdOpen=null;bdReply=null;bdEdit=null;bdReadGen++;bdCmtReset();drawBoard()};box.appendChild(back);
  if(!p){box.appendChild(elT("p","hint","지워졌거나 찾을 수 없는 글이다."));return}
  const c=elT("div","card bd-post");if(pins[p.id])c.classList.add("pinned");c.append(elT("h2","",(pins[p.id]?"📌 ":"")+(p.ti||"(제목 없음)")),bdName(p));
  if(p.x==null){c.appendChild(elT("p","hint","본문을 불러오는 중…"));box.appendChild(c);return}
  c.appendChild(elT("p","bd-body",String(p.x||"")));
  if(p.img){const fig=elT("div","bd-img");fig.appendChild(elT("p","hint","사진을 불러오는 중…"));c.appendChild(fig);bdImgLoad(p.id).then(src=>{fig.innerHTML="";if(!src){fig.appendChild(elT("p","hint","사진을 불러오지 못했다."));return}const i=document.createElement("img");i.src=src;i.alt=(p.ti||"게시글")+" 사진";i.loading="lazy";i.onclick=()=>imgFull(src,p.ti||"");fig.appendChild(i)})}
  if(ADM[UID]){const pb=elT("button","chip",pins[p.id]?"고정 해제":"📌 맨 위에 고정");pb.type="button";pb.style.cssText="margin:8px 6px 0 0;padding:6px 12px;font-size:.82rem";pb.onclick=async()=>{const fs=fsBoard(),on=!pins[p.id];p.pin=on?Date.now():0;try{if(fs)await fs.doc("board/"+p.id).patch(on?{pin:p.pin}:{pin:0});$("#bdm").style.color="var(--mu)";$("#bdm").textContent=on?"글을 맨 위에 고정했다.":"고정을 풀었다.";drawBoard()}catch(e){$("#bdm").style.color="var(--bad)";$("#bdm").textContent="고정을 바꾸지 못했다."}};c.appendChild(pb)}
  if(p.u===UID||ADM[UID]){const del=elT("button","chip","글 지우기");del.type="button";del.style.cssText="margin-top:8px;padding:6px 12px;font-size:.82rem";del.onclick=async()=>{if(!confirm("이 글을 지울까? 댓글도 함께 보이지 않게 된다."))return;const fs=fsBoard(),pid=p.id;try{if(fs)await fs.doc("board/"+pid).delete();BD=BD.filter(m=>m.id!==pid&&!(m.bt==="c"&&m.p===pid));delete bdSeen[pid];if(p.img&&typeof stClearBoardImg==="function")try{await stClearBoardImg(pid,p.u)}catch(e){}$("#bdm").style.color="var(--mu)";$("#bdm").textContent="글을 지웠다.";bdOpen=null;drawBoard()}catch(e){$("#bdm").style.color="var(--bad)";$("#bdm").textContent="글을 지우지 못했다."}};c.appendChild(del)}
  box.appendChild(c);
  if(!p._th){box.appendChild(elT("p","hint","댓글을 불러오는 중…"));return}
  const mine=cmts.filter(x=>x.p===p.id),byId={};mine.forEach(x=>byId[x.id]=x);const tops=mine.filter(x=>!x.r||!byId[x.r]).sort((a,b)=>a.ts-b.ts);box.appendChild(elT("h2","","댓글 "+mine.length));
  const cmtEl=(m,lvl)=>{const w=elT("div","bd-cmt"+(lvl?" re":""));const par=m.r&&byId[m.r];
   const body=elT("p","bd-body","");if(lvl>=2&&par){body.appendChild(elT("span","bd-at","@"+cn(par.u,par.n)+" "))}else if(m.r&&!par){body.appendChild(elT("span","bd-at","(지워진 댓글에 단 답글) "))}body.appendChild(document.createTextNode(String(m.x||"")));const nm=bdName(m);if(m.ed)nm.appendChild(elT("small","bd-ed"," · 수정됨"));w.append(nm);
   if(bdEdit===m.id&&m.u===UID){const ef=elT("form","row bd-cf");ef.style.flexWrap="nowrap";const ei=elT("input");ei.type="text";ei.maxLength=BD_CMT;ei.value=String(m.x||"");ei.setAttribute("aria-label","댓글 수정");ei.style.flex="1";
    const es=elT("button","btn","저장");es.type="submit";es.style.cssText="width:auto;margin:0;padding:9px 14px";const ec=elT("button","btn g","취소");ec.type="button";ec.style.cssText="width:auto;margin:0;padding:9px 14px";ec.onclick=()=>{bdEdit=null;drawBoard()};ef.append(ei,es,ec);
    ef.onsubmit=async e=>{e.preventDefault();const x=ei.value.trim().slice(0,BD_CMT);if(!x){$("#bdm").style.color="var(--bad)";$("#bdm").textContent="내용을 비울 수는 없다. 지우려면 '지우기'를 누르자.";return}if(x===String(m.x||"")){bdEdit=null;drawBoard();return}
     es.disabled=true;const fs=fsBoard(),ed=Date.now();try{if(fs)await fs.doc("board_c/"+m.id).patch({x,ed});m.x=x;m.ed=ed;bdEdit=null;$("#bdm").style.color="var(--mu)";$("#bdm").textContent="댓글을 고쳤다.";drawBoard()}catch(err){$("#bdm").style.color="var(--bad)";$("#bdm").textContent="댓글을 고치지 못했다."}es.disabled=false};
    w.appendChild(ef);setTimeout(()=>{ei.focus();ei.setSelectionRange(ei.value.length,ei.value.length)});return w}
   w.appendChild(body);const act=elT("div","bd-act");
   {const r=elT("button","chip","답글");r.type="button";r.onclick=()=>{bdReply=bdReply===m.id?null:m.id;drawBoard()};act.appendChild(r)}
   if(m.u===UID){const e2=elT("button","chip","수정");e2.type="button";e2.onclick=()=>{bdEdit=m.id;bdReply=null;drawBoard()};act.appendChild(e2)}
   if(m.u===UID||ADM[UID]){const d=elT("button","chip","지우기");d.type="button";d.onclick=async()=>{if(!confirm("이 댓글을 지울까?"))return;const fs=fsBoard();try{if(fs)await fs.doc("board_c/"+m.id).patch({off:1});m.off=1;bdBump(m.p,-1);$("#bdm").style.color="var(--mu)";$("#bdm").textContent="댓글을 지웠다.";drawBoard()}catch(e){$("#bdm").style.color="var(--bad)";$("#bdm").textContent="댓글을 지우지 못했다."}};act.appendChild(d)}
   w.appendChild(act);if(bdReply===m.id)w.appendChild(bdForm(p.id,m.id,"@"+String(m.n||"")+"에게 답글 (최대 "+BD_CMT+"자)"));return w};
  const tree=(m,lvl,seen)=>{if(seen[m.id])return;seen[m.id]=1;box.appendChild(cmtEl(m,lvl));mine.filter(x=>x.r===m.id).sort((a,b)=>a.ts-b.ts).forEach(c=>tree(c,lvl+1,seen))};
  if(!tops.length)box.appendChild(elT("p","hint","아직 댓글이 없다. 첫 댓글을 남겨 보자."));
  {const seen={};tops.forEach(t=>tree(t,0,seen))}
  if(!bdCmtEnd){const more=elT("button","btn g",bdCmtBusy?"불러오는 중…":"댓글 "+BD_CMT_PAGE+"개 더 보기");more.type="button";more.id="bd-cmt-more";more.disabled=!!bdCmtBusy;more.style.marginTop="10px";more.onclick=()=>bdCmtMore();box.appendChild(more)}
  box.appendChild(bdForm(p.id,"","댓글을 입력 (최대 "+BD_CMT+"자)"));return}
 const top=elT("div","row");top.style.cssText="justify-content:space-between;align-items:center;margin-bottom:10px";top.appendChild(elT("p","hint","글 "+posts.length+"개 · 최근 글이 위에 온다. 한 번에 "+BD_PAGE+"개씩."+(bdReady&&!bdEnd?" 더 보기로 이전 글을 볼 수 있다.":"")));
 const acts=elT("div","row");acts.style.cssText="margin:0;gap:8px";const rf=elT("button","btn g","새 글 확인");rf.type="button";rf.style.cssText="width:auto;margin:0;padding:9px 16px";rf.onclick=()=>bdReload();
 const wb=elT("button","btn","✎ 글쓰기");wb.type="button";wb.style.cssText="width:auto;margin:0;padding:9px 16px";acts.append(rf,wb);top.appendChild(acts);box.appendChild(top);
 const f=elT("form","card bd-new");f.hidden=!bdDraft.open;const ti=elT("input");ti.type="text";ti.maxLength=BD_TITLE;ti.placeholder="제목 (최대 "+BD_TITLE+"자)";ti.setAttribute("aria-label","제목");
 const tx=elT("textarea");tx.rows=6;tx.maxLength=BD_BODY;tx.placeholder="내용 (최대 "+BD_BODY+"자)";tx.setAttribute("aria-label","내용");tx.style.marginTop="8px";
 const go=elT("button","btn","올리기");go.type="submit";const cc=elT("button","btn g","취소");cc.type="button";
 const pr=elT("div","bd-pick"),fi=elT("input");fi.type="file";fi.accept="image/*";fi.hidden=true;const pb=elT("button","chip","📷 사진 첨부");pb.type="button";pb.onclick=()=>fi.click();const pv=elT("div","bd-pv");
 const drawPv=()=>{pv.innerHTML="";if(!bdImg)return;const i=document.createElement("img");i.src=bdImg;i.alt="첨부한 사진 미리보기";const x=elT("button","chip","사진 빼기");x.type="button";x.onclick=()=>{bdImg=null;drawPv()};pv.append(i,x)};
 fi.onchange=()=>{const file=fi.files&&fi.files[0];fi.value="";if(!file)return;pb.disabled=true;bdShrink(file,(d,err)=>{pb.disabled=false;if(!d){$("#bdm").style.color="var(--bad)";$("#bdm").textContent=err;return}bdImg=d;$("#bdm").textContent="";drawPv()})};
 pr.append(pb,fi,elT("small","","사진 1장 · 자동으로 작게 줄여서 올린다"));drawPv();
 f.append(ti,tx,pr,pv,go,cc);ti.value=bdDraft.nt||"";tx.value=bdDraft.nx||"";
 ti.oninput=()=>{bdDraft.nt=ti.value;bdSave()};tx.oninput=()=>{bdDraft.nx=tx.value;bdSave()};
 if(f.hidden===false&&(bdDraft.nt||bdDraft.nx))f.appendChild(elT("p","hint","작성 중이던 글을 불러왔다."));
 cc.onclick=()=>{f.hidden=true;bdDraft.open=0;bdImg=null;bdSave()};
 wb.onclick=()=>{f.hidden=!f.hidden;bdDraft.open=f.hidden?0:1;bdSave();if(!f.hidden)ti.focus()};
 f.onsubmit=async e=>{e.preventDefault();const t=ti.value.trim().slice(0,BD_TITLE),x=tx.value.trim().slice(0,BD_BODY);if(!t||!x){$("#bdm").style.color="var(--bad)";$("#bdm").textContent="제목과 내용을 모두 적어야 한다.";return}
  go.disabled=true;const nid=bdPostId();let iu="";
  if(bdImg){try{if(typeof stPubBoardImg!=="function")throw new Error("ST");const up=await stPubBoardImg(nid,UID,bdImg);iu=up.url;BDIC[nid]=iu}catch(e){go.disabled=false;$("#bdm").style.color="var(--bad)";$("#bdm").textContent="사진을 올리지 못했다. 사진을 빼고 다시 올려 보자.";return}}
  const id=await bdWritePost(Object.assign({ti:t,pv:bdPrev(x),x},iu?{img:1,iu}:{}),"글을 올렸다.",nid);go.disabled=false;
  if(!id){if(iu&&typeof stClearBoardImg==="function")try{await stClearBoardImg(nid,UID)}catch(e){}return}
  bdImg=null;delete bdDraft.nt;delete bdDraft.nx;bdDraft.open=0;bdSave();titleState();C.stats.posts=(C.stats.posts||0)+1;save();checkTitles();bdOpen=id;drawBoard()};
 box.appendChild(f);
 if(!posts.length)box.appendChild(elT("p","hint",bdReady?"아직 글이 없다. 첫 글을 남겨 보자.":"글을 불러오는 중…"));
 else posts.forEach(p=>{const n=Math.max(Number(p.cc)||0,cmts.reduce((a,m)=>a+(m.p===p.id?1:0),0)),r=elT("button","bd-item"+(pins[p.id]?" pinned":""));r.type="button";const h=elT("div","bd-ti");if(pins[p.id])h.appendChild(elT("span","bd-pin","📌 고정"));h.append(elT("b","",p.ti||"(제목 없음)"));if(p.img)h.appendChild(elT("span","bd-n","📷"));if(n)h.appendChild(elT("span","bd-n","["+n+"]"));
  r.append(h,bdName(p),elT("p","bd-prev",bdPrev(p.pv||"")));r.onclick=()=>{bdOpen=p.id;bdReply=null;bdEdit=null;drawBoard();window.scrollTo(0,0);bdRead(p.id)};box.appendChild(r)});
 if(bdReady&&!bdEnd&&XON()){const more=elT("button","btn g",bdBusy?"불러오는 중…":"이전 글 "+BD_PAGE+"개 더 보기");more.type="button";more.id="bd-more";more.disabled=!!bdBusy;more.style.marginTop="12px";more.onclick=()=>bdMore();box.appendChild(more)}}
function bdForm(pid,rid,ph){const key="c:"+pid+":"+(rid||""),f=elT("form","row bd-cf");f.style.flexWrap="nowrap";const i=elT("input");i.type="text";i.maxLength=BD_CMT;i.placeholder=ph;i.setAttribute("aria-label",ph);i.style.flex="1";
 i.value=bdDraft[key]||"";i.oninput=()=>{if(i.value)bdDraft[key]=i.value;else delete bdDraft[key];bdSave()};
 const b=elT("button","btn",rid?"답글":"댓글");b.type="submit";b.style.cssText="width:auto;margin:0;padding:9px 14px";f.append(i,b);
 f.onsubmit=async e=>{e.preventDefault();const x=i.value.trim().slice(0,BD_CMT);if(!x)return;b.disabled=true;const ok=await bdWriteCmt({p:pid,r:rid||"",x},"",bdCmtId(pid));b.disabled=false;if(ok){bdBump(pid,1);delete bdDraft[key];bdSave();titleState();C.stats.comments=(C.stats.comments||0)+1;save();checkTitles();bdReply=null;drawBoard()}};
 if(rid)setTimeout(()=>i.focus());return f}
