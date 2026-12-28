/* 공지. main.js 다음에 불러야 한다. 화면 위 공지 칸, 공지 탭, 운영자의 게시와 내리기.
   공지·시즌 표시는 공지 탭을 열 때 loadNotice. 첫 페이지 NTC_KEEP, 더 보기는 startAfter.
   목록은 DAY_MS(하루) 메모리. 멸망(meta/doom)은 loadDoom — 부트 1회( main boot ).
   진행 중이면 모든 화면 오른쪽 위에 보인다(drawDoom, 추가 읽기 없음). */
/* 공지: 운영자만 쓰고, 화면 위 배너·공지 탭에 보인다. 본선: Firestore notice/{id}.
   운영자 목록: meta/admins. 멸망: meta/doom(loadDoom·부트).
   알림함 note(토스트): inbox 가 tip 1문서(NTC_POLL_MS=5분)로 C.nts보다 새 것만.
   loadNotice = 첫 NTC_KEEP. ntcMore = 커서 다음 NTC_KEEP. 벨 tip 은 로컬 패치만.
   옛 RTDB ntin/_pub·noticeDocNtin 폐기. */
let NTC=[],ntcMark=0,ntcAt=0,ntcCursor=null,ntcEnd=false;
const NTC_PAGE=10,NTC_TTL=DAY_MS;
function fsNotice(){if(!FS&&typeof FB_PROJECT==="string"&&FB_PROJECT&&typeof fsdb==="function")FS=fsdb(FB_PROJECT);return FS}
function ntcPage(){return typeof NTC_KEEP==="number"?NTC_KEEP:NTC_PAGE}
function ntcReset(){NTC=[];ntcCursor=null;ntcEnd=false;ntcAt=0}
function ntcOk(n){return n&&typeof n.t==="string"&&n.t.trim()&&Number(n.ts)}
function ntcCursorOf(n){return n&&n.id?[Number(n.ts)||0,n.id]:null}
async function ntcDrop(n){const fs=fsNotice();if(!fs||!n||!n.id)throw new Error("notice");
 await fs.doc("notice/"+n.id).delete();
 if(C){C.ntcl=(C.ntcl||[]).filter(o=>o&&o.id!==n.id);save()}
 NTC=NTC.filter(o=>o!==n&&!(o&&o.id===n.id));ntcAt=Date.now()}
/* 공지 탭: 최근부터 NTC_KEEP씩. 더 보기는 FS startAfter. 연 순간 읽은 표시는 유지.
   tip 배너만 있고 커서·끝이 없으면(미로드) TTL 안이어도 loadNotice. */
function ntcView(keep){if(!keep){show("ntc");ntcMark=C?Number(C.ntcSeen)||0:0;const fresh=ntcAt&&Date.now()-ntcAt<NTC_TTL,paged=!!(ntcCursor||ntcEnd);if(!(fresh&&paged))loadNotice()}try{drawRst()}catch(e){}const l=$("#ntcl");if(!l||!C)return;l.innerHTML="";const seen=ntcMark;
 if(ADM[UID]){const w=elT("p","hint","공지 쓰기와 내리기는 화면 위쪽 공지 칸의 '📢 공지 쓰기'에서 할 수 있다.");l.appendChild(w)}
 if(!NTC.length){l.appendChild(elT("p","hint","아직 공지가 없다."));}
 NTC.forEach(n=>{const d=new Date(Number(n.ts)),c=elT("div","ntc-card ntc-item"+(n.u?" urgent":"")+(Number(n.ts)>seen?" new":""));
  c.append(elT("p","ntc-tag",(n.u?"📢 중요 공지":"📢 공지")+" · "+d.getFullYear()+"."+(d.getMonth()+1)+"."+d.getDate()+" "+String(d.getHours()).padStart(2,"0")+":"+String(d.getMinutes()).padStart(2,"0")+(n.n?" · "+String(n.n).slice(0,20):"")+(Number(n.ts)>seen?" · 새 공지":"")),elT("p","ntc-t",String(n.t).slice(0,300)));
  if(ADM[UID]){const x=elT("button","chip","이 공지 내리기");x.type="button";x.style.cssText="margin-top:8px;padding:5px 12px;font-size:.8rem";x.onclick=async()=>{if(!confirm("이 공지를 내릴까?"))return;try{await ntcDrop(n);drawNotice();ntcView(true)}catch(e){alert("공지를 내리지 못했다.")}};c.appendChild(x)}
  l.appendChild(c)});
 if(!ntcEnd){const more=elT("button","btn g","이전 공지 "+ntcPage()+"개 더 보기");more.type="button";more.id="ntc-more";more.style.marginTop="12px";more.disabled=!!ntcMoreBusy;
  more.onclick=async()=>{if(ntcMoreBusy||ntcEnd)return;more.disabled=true;try{await ntcMore();ntcView(true)}catch(e){more.disabled=false;alert("이전 공지를 불러오지 못했다.")}};l.appendChild(more)}
 if(NTC.length&&Number(NTC[0].ts)>(C.ntcSeen||0)){C.ntcSeen=Number(NTC[0].ts);save()}updNav()}
let ntcBusy=false,ntcAgain=false,ntcMoreBusy=false;
async function loadNotice(){if(!C||!XON())return;if(ntcBusy){ntcAgain=true;return}ntcBusy=true;try{do{ntcAgain=false;await rstCheck(false);let list=null;
 const all=[];let okAny=false;const lim=ntcPage();
 try{const fs=fsNotice();const sn=await fs.collection("notice").by("ts").limit(lim).grab();okAny=true;(sn.docs||[]).forEach(d=>all.push(Object.assign({id:d.id},d.data()||{})))}catch(e){}
 if(okAny)list=all.filter(ntcOk).sort((a,b)=>Number(b.ts)-Number(a.ts)||(a.id<b.id?1:a.id>b.id?-1:0)).slice(0,lim);
 if(!list)return;NTC=list;ntcCursor=list.length?ntcCursorOf(list[list.length-1]):null;ntcEnd=list.length<lim;ntcAt=Date.now();const top=NTC[0];try{updNav();if(!$("#v-ntc").hidden)ntcView(true)}catch(e){}
 /* 워터마크만(C.nts==null 일 때만). 알림함·토스트는 inbox tip 폴링.
    방금 게시한 운영자가 loadNotice 로 C.nts 를 올리면 새 공지가
    이미 본 것처럼 보일 수 있어, 워터마크는「이미 있는 알림」보다 앞서가지 않게 둔다. */
 if(C.nts==null){C.nts=top?Number(top.ts)||1:1;save()}
 drawNotice()}while(ntcAgain)}finally{ntcBusy=false}}
/* 공지 탭 더 보기: 커서 다음 NTC_KEEP. 첫 페이지는 loadNotice. */
async function ntcMore(){if(!C||!XON()||ntcEnd||ntcMoreBusy)return;
 /* tip만 있고 커서가 없으면 더 보기 대신 첫 장을 받는다. */
 if(!ntcCursor){await loadNotice();return}
 const fs=fsNotice();if(!fs){ntcEnd=true;return}
 ntcMoreBusy=true;const lim=ntcPage();
 try{let q=fs.collection("notice").by("ts").limit(lim).after(ntcCursor);
  const sn=await q.grab(),raw=(sn.docs||[]).map(d=>Object.assign({id:d.id},d.data()||{})).filter(ntcOk);
  const seen={};NTC.forEach(n=>{if(n&&n.id)seen[n.id]=1});
  const add=raw.filter(n=>n.id&&!seen[n.id]).sort((a,b)=>Number(b.ts)-Number(a.ts)||(a.id<b.id?1:a.id>b.id?-1:0));
  if(raw.length){const last=raw[raw.length-1];ntcCursor=ntcCursorOf(last)}
  if(raw.length<lim)ntcEnd=true;
  if(add.length){NTC=NTC.concat(add);ntcAt=Date.now()}
  else if(!raw.length)ntcEnd=true}
 finally{ntcMoreBusy=false}}
function drawNotice(){try{drawDoom()}catch(e){}const b=$("#ntc");if(!b)return;const isA=!!(C&&ADM[UID]),top=NTC[0],hid=!!top&&lget("mgr_ntc_x")===String(top.ts),openForm=!!b.querySelector(".ntc-adm:not([hidden]) textarea");
 if(openForm)return;// 운영자가 공지를 쓰는 중이면 다시 그리지 않는다
 b.innerHTML="";const show=!!C&&((top&&!hid)||isA);b.hidden=!show;if(!show)return;
 if(top&&!hid){const c=elT("div","ntc-card"+(top.u?" urgent":"")),d=new Date(Number(top.ts)||Date.now());
  c.append(elT("p","ntc-tag",(top.u?"📢 중요 공지":"📢 공지")+" · "+(d.getMonth()+1)+"/"+d.getDate()+" "+String(d.getHours()).padStart(2,"0")+":"+String(d.getMinutes()).padStart(2,"0")+(top.n?" · "+String(top.n).slice(0,20):"")),elT("p","ntc-t",top.t.slice(0,300)));
  const x=elT("button","ntc-x","✕");x.type="button";x.setAttribute("aria-label","공지 닫기");x.onclick=()=>{keep("mgr_ntc_x",String(top.ts));drawNotice()};c.appendChild(x);b.appendChild(c)}
 if(isA){const row=elT("div","row");row.style.marginTop="8px";const w=elT("button","chip","📢 공지 쓰기");w.type="button";w.style.cssText="flex:0 0 auto;padding:6px 12px;font-size:.85rem";row.appendChild(w);
  if(top){const del=elT("button","chip","현재 공지 내리기");del.type="button";del.style.cssText="flex:0 0 auto;padding:6px 12px;font-size:.85rem";del.onclick=async()=>{if(!confirm("지금 공지를 내릴까?"))return;try{await ntcDrop(top);drawNotice()}catch(e){alert("공지를 내리지 못했다.")}};row.appendChild(del)}
  const f=elT("form","ntc-adm");f.hidden=true;const ta=elT("textarea");ta.rows=3;ta.maxLength=300;ta.placeholder="모두에게 보일 공지 (최대 300자)";ta.setAttribute("aria-label","공지 내용");
  const lb=elT("label","");lb.style.cssText="display:flex;align-items:center;gap:6px;margin-top:6px;font-size:.88rem;color:var(--mu)";const ck=elT("input");ck.type="checkbox";lb.append(ck,document.createTextNode("중요 공지 (붉게 강조)"));
  const go=elT("button","btn","게시하기");go.type="submit";const cancel=elT("button","btn g","취소");cancel.type="button";cancel.onclick=()=>{f.hidden=true;drawNotice()};const msg=elT("p","msg","");
  f.append(ta,lb,go,cancel,msg);w.onclick=()=>{f.hidden=!f.hidden;if(!f.hidden)ta.focus()};
  f.onsubmit=async e=>{e.preventDefault();const t=ta.value.trim().slice(0,300);if(!t){msg.textContent="내용을 적어야 한다.";return}go.disabled=true;
   try{const fs=fsNotice();if(!fs)throw new Error("FS");
    const id=Date.now().toString(36),ts=Date.now(),nt={t,n:nmOf(),u:ck.checked?1:0,ts,by:UID};
    await fs.doc("notice/"+id).set(nt);
    C.ntcl=[{id,...nt}].concat(C.ntcl||[]).slice(0,NTC_KEEP);save();
    keep("mgr_ntc_x","");f.hidden=true;ta.value="";await loadNotice();toast("공지를 게시했다.")}
   catch(err){msg.textContent="게시하지 못했다. 인터넷 연결을 확인하고 다시 시도해 보자."}go.disabled=false};
  b.append(row,f)}}

/* ── '멸망까지' 카운트다운 (현실 28일 · 게임 14일) ──
   FS meta/doom. loadDoom = 부트 1회 읽기. 공지 loadNotice 와 무관.
   기간은 doom 한 칸뿐이다. 운영자가 다시 저장하면 그 날짜가 이전 날짜를 갈아 끼운다. 로그인한 사람은 읽고, 운영자만 고친다.
   시작일은 운영자에게만 보이고, 진행 중인 타이머는 모두에게 보인다.
   운영자가 시작일을 고르면 그날이 시작, 현실 28일 뒤가 D-DAY다. 값: {d:"2026-10-27", ts} 또는 {off:1, ts}(꺼짐).
   시계: 현실 2일=게임 1일(최대 D-14). 시작부터 홀수째 현실일=낮, 짝수째=밤.
   게임 달력(표시용, 전원): D-14=10월 18일 … D-0(D-DAY)=11월 1일. */
const DOOM_DAYS = 28;
const DOOM_REAL_PER_GAME = 2;
const DOOM_GAME_DAYS = DOOM_DAYS/DOOM_REAL_PER_GAME;
/* 게임 시작일 고정(연도 무시). D-14 → 10/18, D-0 → 10/18+14일=11/1. */
const DOOM_GAME_YMD0="2000-10-18";
let DOOM = null;
const doomOk = o => !!o&&typeof o==="object"&&/^\d{4}-\d{2}-\d{2}$/.test(String(o.d||""));
const doomYmd = t => {
   const d = new Date(t);
   return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")};
const doomDay=s=>{const [y,m,d]=String(s).split("-").map(Number);return Math.round(Date.UTC(y,m-1,d)/86400000)};
const doomMdTx=day=>{const e=new Date(Date.UTC(1970,0,1)+day*86400000);return(e.getUTCMonth()+1)+"월 "+e.getUTCDate()+"일"};
/* gLeft(남은 게임일) → 게임 달력. D-14=10월 18일, D-0=11월 1일. */
function doomGameTx(gLeft){const n=Math.max(0,Math.min(DOOM_GAME_DAYS,Number(gLeft)||0));return doomMdTx(doomDay(DOOM_GAME_YMD0)+(DOOM_GAME_DAYS-n))}
function doomState(o){
   if(!doomOk(o))return null;
   const st = doomDay(o.d),end=st+DOOM_DAYS,today=doomDay(doomYmd(srvNow())),left=end-today;
   const endTx=doomMdTx(end);
   const [,sm,sd]=o.d.split("-").map(Number);
 /* elapsed: 시작일=0. 홀수째(1,3,…) 현실일 → 낮, 짝수째 → 밤. gLeft: 남은 게임일(표시용). */
   const elapsed=Math.max(0,Math.min(DOOM_DAYS,today-st));
   const nth = elapsed+1;
   const dayPhase = nth % 2 === 1
   const gLeft = left <= 0 ? 0 : Math.ceil(left/DOOM_REAL_PER_GAME)
   const gDay = Math.min(DOOM_GAME_DAYS , Math.floor(elapsed/DOOM_REAL_PER_GAME)+1);
   const gTx=doomGameTx(gLeft);
   return {left,gLeft,gDay,gTx,dayPhase,before:today<st,after:today>end,endTx,startTx:sm+"월 "+sd+"일",pct:Math.max(0,Math.min(100,(today-st)/DOOM_DAYS*100))}}

async function loadDoom(){
   if(!XON())return;
   try{
      if(!FS&&typeof FB_PROJECT==="string"&&FB_PROJECT)FS=fsdb(FB_PROJECT);
      const r = await FS.doc("meta/doom").get();
      const d = r.exists ? r.data() : null;
      DOOM = doomOk(d)?d:null
   } catch (e) {

   }
   drawDoom()
}

function drawDoom () {
   const b = $("#doom");
   
   if (!b) return;
   
   const isA = !!(C&&ADM[UID])
   const src = XON() ? DOOM : (C&&C.doom) || null
   const st = doomState(src);
   
   if(b.querySelector(".doom-form:not([hidden]) input:focus"))return;// 운영자가 날짜를 고르는 중이면 다시 그리지 않는다
   
   b.innerHTML="";
   const live=!!st&&!st.before&&!st.after,show=!!C&&(live||isA);b.hidden=!show;
   if(!show)return;
   
   /* 마지막 게임일(D-1·D-DAY): 낮/밤 무시, 기존 붉은 테마.
      제목: 기호 옆에 게임 달력「mm월 dd일 낮/밤」. 본문에는 게임 n일째·날짜 표기 없음.
      PF_THEME_FORCE=ruin 이면 표시만 정지·망가짐(실제 meta/doom 값은 그대로). */
   const forced=typeof pfThemeForced==="function"&&pfThemeForced()==="ruin";
   const final=live&&st.gLeft<=1,phase=live&&!final&&!forced?(st.dayPhase?"day":"night"):"",phaseTx=st&&st.dayPhase?"낮":"밤",phaseMark=st&&st.dayPhase?"☀":"☾";
 const c=elT("div","doom-card"+(live&&!forced&&(final||st.gLeft<=2)?" near":"")+(live&&!forced&&st.left<=0?" dday":"")+(live?"":" off")+(phase?" "+phase:"")+(forced?" broken":""));
 const l=elT("div","doom-l");
 if(forced){l.append(elT("p","doom-t","멸망까지 · ✕ 갈란 가에프"),elT("p","doom-s","가까워진다! 기운다! 기울었다! 아스라이기어온다구물구물절망감이"));
  c.append(l,elT("p","doom-n","D-¿¿"));
  const bar=elT("div","bar doom-bar"),i=elT("i");i.style.width=(live?Math.max(8,Math.min(92,Number(st.pct)||40)):40)+"%";bar.appendChild(i);c.appendChild(bar)}
 else{l.append(elT("p","doom-t",live?"멸망까지 · "+phaseMark+" "+st.gTx+" "+phaseTx:"멸망까지"));
  if(live)l.append(elT("p","doom-s",st.left<=0?"오늘 18:00시, 세계가 끝난다.":st.endTx+" 18:00시 멸망"));
  else l.append(elT("p","doom-s",!st?"카운트다운이 꺼져 있다.":st.before?st.startTx+"에 시작한다 (D-14).":"멸망의 날("+st.endTx+" 18:00시)이 지났다."));
  c.append(l,elT("p","doom-n",live?(st.left<=0?"D-DAY":"D-"+st.gLeft):"—"));
  if(live){const bar=elT("div","bar doom-bar"),i=elT("i");i.style.width=st.pct+"%";bar.appendChild(i);c.appendChild(bar)}}
 b.appendChild(c);
 if(isA){const set=elT("button","chip doom-set","⏳ 시작일 설정");set.type="button";
  const f=elT("form","doom-form");f.hidden=true;const inp=elT("input");inp.type="date";inp.value=doomOk(src)?src.d:doomYmd(srvNow());inp.setAttribute("aria-label","카운트다운 시작일");
  const hint=elT("p","hint","고른 날부터 현실 28일(표시 D-14·게임 10월 18일). 2일=1일, 홀수째 낮·짝수째 밤. D-DAY는 게임 11월 1일.");
  const go=elT("button","btn","저장");go.type="submit";const off=elT("button","btn g","카운트다운 끄기");off.type="button";off.hidden=!doomOk(src);const cancel=elT("button","btn g","취소");cancel.type="button";const msg=elT("p","msg","");
  const upd=()=>{const v=doomState({d:inp.value});hint.textContent=v?"시작 "+v.startTx+" (D-14·게임 "+doomGameTx(DOOM_GAME_DAYS)+") → 멸망 "+v.endTx+" (D-DAY·게임 "+doomGameTx(0)+") · 현실 28일":"날짜를 골라야 한다."};inp.oninput=upd;upd();
  f.append(inp,hint,go,off,cancel,msg);set.onclick=()=>{f.hidden=!f.hidden;if(!f.hidden)inp.focus()};cancel.onclick=()=>{f.hidden=true;drawDoom()};
  const put=async v=>{if(XON()&&!ADM[UID])return;go.disabled=off.disabled=true;msg.textContent="";
   try{if(XON()){if(!FS&&typeof FB_PROJECT==="string"&&FB_PROJECT)FS=fsdb(FB_PROJECT);await FS.doc("meta/doom").set(v?{d:v.d,ts:v.ts}:{off:1,ts:Date.now()});DOOM=v}else{C.doom=v;save()}
   f.hidden=true;drawDoom();toast(v?"'멸망까지' 시작일을 "+doomState(v).startTx+"로 정했다. 모든 운영자와 플레이어가 이 날짜를 본다.":"'멸망까지' 카운트다운을 껐다.")}
   catch(e){const c=String(e&&e.message||e);msg.style.color="var(--bad)";msg.textContent=c==="401"||c==="403"||/^40[13]\b/.test(c)?"공통 칸(doom) 저장이 거절되었다. Firestore 규칙에서 운영자 쓰기가 열려 있는지 확인해야 한다. (오류 "+c+")":"저장하지 못했다. 인터넷 연결을 확인하고 다시 시도해 보자. (오류 "+c+")"}
   go.disabled=off.disabled=false};
  f.onsubmit=e=>{e.preventDefault();if(!/^\d{4}-\d{2}-\d{2}$/.test(inp.value)){msg.textContent="날짜를 골라야 한다.";return}put({d:inp.value,ts:Date.now()})};
  off.onclick=()=>{if(confirm("카운트다운을 끌까? 모두의 화면에서 사라진다."))put(null)};
  b.append(set,f)}}
  
/* ── 시즌 초기화·개인 회귀 ──
   본선은 Cloud Function accountRst: 계정당 accounts 되돌림 → 그 UID players/who 반영을 한 흐름으로.
   클라는 공용 wipe·회귀 선포 마커만 쓰고, 계정·명부·rr 는 서버에 맡긴다.
   시즌: FS meta/rst={id,ts,by}. 개인: FS rstu/{대상}={id,ts,by}. 적용 확인: FS rr/{uid}={id}(서버).
   캐릭터 C.rsv 가 그 id 이상이면 같은 회귀는 다시 안 돈다.
   접속(boot) 때는 이미 서버에 반영된 기록을 읽고, C.rstn < due 이면 알림만(다시 회귀시키지 않음).
   남기는 것: 이름·마을·대표 속성·특성, 프로필, 칭호·도감·통계(대련 전적 제외), 사역마(친밀도·보유 상한),
   친구 관계(fr 등), 소속 협회(guild), 밤하늘천(inv.ncloth), flags, 보상·알림 표시.
   처음으로: 레벨·경험·골드, 등급 E, 시험 속성, 아이템·무기·각인·절망, 대련 전적 등.
   강제 취소: 장기 토벌(lh)·단서 탐색(clue). 알 부화·재고 0. 등대·시설 개인 칸 비움.
   시즌 wipe: 채팅(협회 채팅 포함)·선물·마을·보스·타락·대련 방 등(계정 친구 목록 fr 은 남김). */
let RST=null;
/* lh·clue: KEEP에 넣지 않는다. 회귀 때 진행·완료 미수령도 강제 취소(보상 없음). lhGot·clueGot 도 함께 비움.
   egg·eggs·eggsEv·eggsEv2·eggsEv3: KEEP에 넣지 않는다. 회귀 때 부화·재고 전부 0.
   lv·ex·xv·gd·rp·dlv 는 KEEP에 넣지 않아 레벨 1·경험 0·골드 100·평판 0·납품 슬롯 재추첨으로 돌아간다. rstn 도 KEEP에 넣지 않는다(회귀마다 알림을 다시 띄우려고). */
/* scf(시즌 제작 1회 기록)는 KEEP에 넣지 않는다. 회귀하면 다시 만들 수 있다. */
/* duSeen·duNt·du·duD 는 KEEP에 넣지 않는다. 회귀하면 대련 신청 표시·진행·일일 보상 횟수가 비워진다. stats.duW/duL/duD 는 rstShape 에서 0으로 맞춘다. */
/* ncN·ncD(밤하늘천 오늘 만든 횟수·날짜)는 남긴다. 천이 남으므로, 비우면 회귀한 날 하루 상한만큼 더 만든다. 자정 리셋은 그대로 rfReset. */
/* flags(일반·스토리 플래그 가방)는 시즌 회귀에도 남긴다 — 스토리/해금 진행 유지. */
/* 친구: fr·fq·fo·fs(워터마크). 대기 중 신청 fq·fo 는 시즌 초기화 때만 비운다(rstShape season). rel(프로필 관계란)도 유지.
   사역마: pets(각 lm=친밀도 상한·eq 착용)·pet·petMax(보유 상한)·peq(장비 인스턴스 맵)·stats(안에 petMax). 알 재고는 비움.
   guild(소속 협회)도 남긴다. 회원 수·명부·채팅 권한은 회귀 때 건드리지 않으므로 소속만 지우면 어긋난다. */
const RST_KEEP=["n","v","a","t","img","pf","pth","rel","picSig","titles","ti","dex","stats","pets","pet","petSeen","petGone","petMax","peq",
 "fr","fq","fo","fs","flags","cmp","founder","origin","rescued","tut","healOff","ntcl","doom","rst","born","last",
 "rs","gs","nts","ntcSeen","vcSeen","bdSeen","rsn","pn","drn","drw","wvn1","wvn2","pc","wvc","wbc","wjc","gwc","guild","ncN","ncD"];
/* 회귀해도 남기는 가방 아이템. 나머지 inv 는 비운다. 서버 functions/account-rst.js RST_INV 와 같게. */
const RST_INV=["ncloth"];
function rstInv(inv){const out={};RST_INV.forEach(k=>{const n=Math.floor(Number((inv||{})[k])||0);if(n>0)out[k]=n});return out}
const rstNoteTxt=one=>one?"🌑 운영자가 이 캐릭터만 회귀시켰다. 이름·사역마·친구·소속 협회·밤하늘천·프로필·기록은 남고, 장기 토벌·단서 탐색은 강제 취소되며 알 재고·부화는 비워지고, 레벨·경험치·골드·평판·대련 전적과 대표 속성을 뺀 나머지 속성은 사라지며 등급은 E로 돌아간다.":"🌑 새 시즌이 시작되었다. 이름·사역마·친구·소속 협회·밤하늘천·프로필·기록은 남고, 장기 토벌·단서 탐색은 강제 취소되며 알 재고·부화는 비워지고, 레벨·경험치·골드·평판·대련 전적과 대표 속성을 뺀 나머지 속성은 사라지며 등급은 E로 돌아간다.";
const rstAlertMsg=one=>(one?"운영자가 이 캐릭터만 회귀시켰다.":"운영자가 시즌을 초기화했다.")+"\n\n남은 것: 이름·마을·대표 속성·특성, 프로필, 칭호·도감·기록, 사역마(친밀도·보유 상한), 친구 목록, 소속 협회, 밤하늘천\n처음으로 돌아간 것: 레벨·경험치·골드·평판, 등급(E)·대표 속성을 뺀 나머지 속성·그 밖의 아이템·무기·각인·절망도·대련 전적 등\n강제 취소: 장기 토벌·단서 탐색(진행 중·완료 미수령 포함, 보상 없음), 알 재고·부화 중 알(전부 0)\n\n"+(one?"다른 사람의 기록은 그대로다.":"새로운 이야기를 시작하자.");
async function rstLoad(){if(!XON())return RST;const fs=fsNotice();if(!fs)return RST;
 try{const s=await fs.doc("meta/rst").get();const d=s.exists?s.data():null;if(d&&Number(d.id)>0)RST={id:Number(d.id),by:d.by||""};else RST=null}catch(e){}
 return RST}
async function rstOneLoad(){if(!XON()||!UID)return null;const fs=fsNotice();if(!fs)return null;
 try{const s=await fs.doc("rstu/"+UID).get();const d=s.exists?s.data():null;const id=d&&Number(d.id)||0;return id>0?{id,by:d.by||""}:null}catch(e){return null}}
async function rstRr(){if(!XON()||!UID)return 0;const fs=fsNotice();if(!fs)return 0;
 try{const s=await fs.doc("rr/"+UID).get();return s.exists?Number((s.data()||{}).id)||0:0}catch(e){return 0}}
async function rstFresh(){if(!C||!UID||!DB)return;const id=await rstRr();if(!id||id<=(Number(lget("mgr_rr_"+UID))||0))return;try{localStorage.removeItem("mgr_pend_"+UID)}catch(e){}try{keep("mgr_rr_"+UID,String(id))}catch(e){}}
/* 회귀: 대표 속성(맨 앞 칸, attrMain)만 남긴다. 나머지 속성은 지운다. */
function rstAttrs(list){const a=(Array.isArray(list)?list:[]).filter(x=>typeof AT!=="undefined"&&AT.some(t=>t[0]===x));return a.length?[a[0]]:["불"]}
function rstShape(src,id,season){const base=JSON.parse(JSON.stringify(src||{})),keep={};RST_KEEP.forEach(k=>{if(base[k]!==undefined)keep[k]=base[k]});
 keep.a=rstAttrs(keep.a);if(season){delete keep.fq;delete keep.fo}
 /* 장기 토벌·단서: 진행 중·완료 미수령도 강제 취소(보상 없음). 정산 중복 방지 칸도 비움. */
 delete keep.lh;delete keep.clue;delete keep.lhGot;delete keep.clueGot;delete keep.egg;delete keep.eggs;delete keep.eggsEv;delete keep.eggsEv2;delete keep.eggsEv3;
 const next=Object.assign({lv:1,ex:0,xv:3,rp:0,cl:0,dz:0,b:0,gd:100,inv:rstInv(base.inv),wps:[],wp:-1,wl:{},titles:[],ti:""},keep,{rsv:id,nt:[],g:(typeof GL==="string"&&GL[0])||"E"});
 next.lh=null;next.clue=null;next.lhGot={};next.clueGot={};
 /* 알: 부화·재고 전부 0(환불 없음). */
 try{if(typeof eggRstAbort==="function")eggRstAbort(next);else{next.egg=null;next.eggs=0;next.eggsEv=0;next.eggsEv2=0;next.eggsEv3=0}}catch(e){next.egg=null;next.eggs=0;next.eggsEv=0;next.eggsEv2=0;next.eggsEv3=0}
 /* 희망의 등대·마을 시설 개인 칸: 기여·기억 단계·일일 이용 비움(공용 tally/vfac 는 시즌 wipe). */
 next.wf=0;next.wfl=0;next.wfDone=null;next.wfu=null;next.fc={};next.facl={};next.fu=null;
 next.stats=Object.assign({},next.stats);next.stats.maxGold=Math.max(Number(next.stats.maxGold)||0,Number(next.gd)||0,100);
 next.stats.duW=0;next.stats.duL=0;next.stats.duD=0;
 next.stats.wfGive=0;next.stats.facGive=0;next.stats.facUses=0;
 /* 사역마 보유 상한: petMax 와 stats.petMax 중 큰 쪽을 맞춘다(허가증 기록 유지). */
 {const pm=Math.max(Number(next.petMax)||0,Number(next.stats.petMax)||0);if(pm>0){next.petMax=pm;next.stats.petMax=Math.max(Number(next.stats.petMax)||0,pm)}}
 try{if(typeof flagsEnsure==="function")flagsEnsure(next);else if(!next.flags)next.flags={flag:{},story_flag:{}}}catch(e){}
 /* 시설 일일 이용: flags.flag/{facKey} (옛 c/fu 아님). */
 try{const bag=next.flags&&next.flags.flag;if(bag)["spring","forge","drill","tower","market","chapel","library","workshop"].forEach(k=>{delete bag[k]})}catch(e){}
 const prev=C;C=next;try{if(typeof eggFix==="function")eggFix()}catch(e){}const out=C;C=prev;return out}
/* 등록자 미러만: Cloud Function(rosterMirrorSync). 캐릭터는 안 바꿈.
   회귀(되돌림+명부)는 accountRstCall → accountRst. */
function rosterCacheClear(){try{if(typeof plClear==="function")plClear();else if(typeof PLC!=="undefined")PLC=null}catch(e){}
 try{if(typeof rsSnapClear==="function")rsSnapClear()}catch(e){}}
async function rosterPeekMaxLv(){let max=0,n=0;
 const take=sn=>{(sn&&sn.docs||[]).forEach(d=>{const lv=Math.max(0,Number((d.data()||{}).lv)||0);if(lv>max)max=lv;n++})};
 try{const sn=await playersFs().collection("players").by("lv","DESC").limit(8).grab();take(sn)}
 catch(e){try{const sn=await playersFs().collection("players").by("pw","DESC").limit(8).grab();take(sn)}catch(e2){}}
 return{max,n}}
/* 서버 응답을 그대로 담아 실패 종류(write/read/…)를 화면 문구에 쓴다. */
function rosterMirrorErr(j,status){const e=new Error((j&&j.why)||("MIRROR_"+status));e.why=j&&j.why;e.payload=j||null;e.status=status;return e}
function rosterMirrorFailTxt(rost){const rf=Number(rost&&rost.readFail)||0,wf=Number(rost&&rost.writeFail)||0,parts=[];
 if(rf)parts.push("계정 조회 실패 "+rf+"명");
 if(wf)parts.push("공개 카드·명부 쓰기 실패 "+wf+"명(조회만 되고 PATCH/update 가 거절됨)");
 return parts.join(" · ")}
async function rosterMirrorCall(mode,uids){const url=typeof FB_ROSTER_MIRROR_URL==="string"&&FB_ROSTER_MIRROR_URL;if(!url)throw new Error("MIRROR_URL");
 if(!AUTH.tok)throw new Error("auth");
 const body={mode:mode==="rst"?"rst":"sync"};
 if(Array.isArray(uids)&&uids.length)body.uids=uids.filter(u=>/^[A-Za-z0-9]{8,128}$/.test(String(u||"")));
 const r=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+AUTH.tok},body:JSON.stringify(body)});
 let j=null;try{j=await r.json()}catch(e){j=null}
 if(r.status===401||r.status===403)throw rosterMirrorErr(j||{why:String(r.status)},r.status);
 /* 207·500 등: 본문에 집계가 있으면 호출측이 문구로 보여 준다. */
 if(!r.ok||!(j&&j.ok)){const err=rosterMirrorErr(j,r.status);if(j)err.partial=j;throw err}
 return j}
/* 마을 경쟁: guard 개인 점수 → guardt 합계 덮어쓰기 (운영자 Cloud Function). */
async function guardSyncCall(off){const url=typeof FB_GUARD_SYNC_URL==="string"&&FB_GUARD_SYNC_URL;if(!url)throw new Error("GUARD_SYNC_URL");
 if(!AUTH.tok)throw new Error("auth");
 const body={};if(off!=null)body.off=off;
 const r=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+AUTH.tok},body:JSON.stringify(body)});
 let j=null;try{j=await r.json()}catch(e){j=null}
 if(r.status===401||r.status===403)throw rosterMirrorErr(j||{why:String(r.status)},r.status);
 if(!r.ok||!(j&&j.ok)){const err=rosterMirrorErr(j,r.status);if(j)err.partial=j;throw err}
 return j}
function guardSyncTxt(j){const weeks=Array.isArray(j&&j.weeks)?j.weeks:[];
 return weeks.map(w=>{const vs=w.villages||{};return w.wk+": "+["A","B","C","D"].map(v=>{const r=vs[v]||{};return v+" "+(r.ok===0?"실패":(Number(r.tot)||0)+"점/"+((Number(r.n)||0)+"명"))}).join(" · ")}).join("\n")}
async function guardSyncRun(btn,msg){if(!ADM[UID]||!XON())return;
 const t=prompt("개인 점수(guard)를 읽어 마을 합계(guardt)를 다시 쓴다. 허브 순위가 어긋났을 때 쓴다.\n이번 주와 지난주를 맞춘다. 점수가 두 배로 쌓이지 않는다(덮어쓰기).\n\n계속하려면 '동기화'라고 입력해 줘.");
 if((t||"").trim()!=="동기화"){msg.style.color="var(--mu)";msg.textContent="취소했다.";return}
 btn.disabled=true;msg.style.color="var(--mu)";msg.textContent="마을 경쟁 합계를 맞추는 중...";
 try{const j=await guardSyncCall([0,1]);
  try{if(typeof hgFail!=="undefined")hgFail=false;if(typeof hgC!=="undefined")hgC=null;if(typeof hubGuard==="function"&&!$("#v-hub").hidden)hubGuard(true)}catch(e){}
  const lines=guardSyncTxt(j);msg.style.color="var(--mu)";msg.textContent="동기화했다.";
  alertBox("⚔ 마을 경쟁 합계 동기화",(lines||"결과 없음")+"\n\n마을 탭을 다시 열면 맞춘 순위가 보인다.")}
 catch(e){const c=String(e&&e.why||e&&e.message||e),partial=e&&e.partial;
  if(partial){try{if(typeof hgFail!=="undefined")hgFail=false;if(typeof hgC!=="undefined")hgC=null}catch(e2){}
   msg.style.color="var(--bad)";msg.textContent="일부만 맞췄다. "+(guardSyncTxt(partial)||c);
   alertBox("⚔ 마을 경쟁 합계 동기화",msg.textContent+"\n\n다시 눌러 보자.");btn.disabled=false;return}
  msg.style.color="var(--bad)";msg.textContent=c==="403"||c==="401"?"운영자만 마을 경쟁 합계 동기화를 쓸 수 있다.":c==="GUARD_SYNC_URL"?"서버 주소를 찾지 못했다. 함수 배포·캐시를 확인해 보자.":"동기화를 끝내지 못했다. 인터넷과 함수 배포를 확인하고 다시 시도해 보자."}
 btn.disabled=false}
/* 시설 일일 이용 플래그 강제 해제 (운영자). flagIndex/fu → flags.flag·fu 비움 · ts 갱신. */
async function fuForceCall(){const url=typeof FB_FU_FORCE_URL==="string"&&FB_FU_FORCE_URL;if(!url)throw new Error("FU_FORCE_URL");
 if(!AUTH.tok)throw new Error("auth");
 const r=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+AUTH.tok},body:"{}"});
 let j=null;try{j=await r.json()}catch(e){j=null}
 if(r.status===401||r.status===403)throw rosterMirrorErr(j||{why:String(r.status)},r.status);
 if(!r.ok||!(j&&j.ok))throw rosterMirrorErr(j||{why:String(r.status)},r.status);
 return j}
async function fuForceRun(btn,msg){if(!ADM[UID]||!XON())return;
 const t=prompt("모든 플레이어의 오늘·과거 시설 일일 이용 잠금을 푼다.\n자정 리셋이 깨져 전원 이용 불가일 때 쓴다. flagIndex/fu 인덱스로 대상만 지운다(전 계정 스캔 아님).\n\n계속하려면 '해제'라고 입력해 줘.");
 if((t||"").trim()!=="해제"){msg.style.color="var(--mu)";msg.textContent="취소했다.";return}
 btn.disabled=true;msg.style.color="var(--mu)";msg.textContent="시설 이용 잠금을 푸는 중...";
 try{const j=await fuForceCall();
  try{if(typeof flagClear==="function"&&typeof FAC_KEY==="object")Object.keys(FAC_KEY).forEach(k=>{try{flagClear(k)}catch(e){}});if(C){C.fu=null;if(typeof accSeen!=="undefined")accSeen=0;if(typeof accSyncIfNewer==="function")await accSyncIfNewer()}}catch(e){}
  msg.style.color="var(--mu)";msg.textContent="해제했다. 플래그 "+(Number(j.flags)||0)+"개 · 계정 "+(Number(j.users)||0)+"명 ("+(j.day||"")+")";
  alertBox("🏛 시설 이용 잠금 해제",msg.textContent+"\n\n접속 중인 사람은 잠시 뒤·탭을 다시 보이면 시설을 다시 쓸 수 있다. 오늘 이미 쓴 사람도 다시 열린다.")}
 catch(e){const c=String(e&&e.why||e&&e.message||e);
  msg.style.color="var(--bad)";msg.textContent=c==="403"||c==="401"||c==="admin"?"운영자만 시설 이용 잠금 해제를 쓸 수 있다.":c==="FU_FORCE_URL"?"서버 주소를 찾지 못했다. 함수 배포·캐시를 확인해 보자.":"해제하지 못했다. 인터넷과 함수 배포를 확인하고 다시 시도해 보자."}
 btn.disabled=false}
function accountRstFailTxt(j){const f=Number(j&&j.fail)||0,e=Number(j&&j.empty)||0,parts=[];
 if(f)parts.push("실패 "+f+"명");if(e)parts.push("기록 없음 "+e+"명");return parts.join(" · ")}
/* 회귀 본선: 서버가 계정당 accounts 되돌림 → 그 UID players/who 반영. */
async function accountRstCall(rstId,uids){const url=typeof FB_ACCOUNT_RST_URL==="string"&&FB_ACCOUNT_RST_URL;if(!url)throw new Error("RST_URL");
 if(!AUTH.tok)throw new Error("auth");
 const body={id:Number(rstId)||0};
 if(Array.isArray(uids)&&uids.length)body.uids=uids.filter(u=>/^[A-Za-z0-9]{8,128}$/.test(String(u||"")));
 const r=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+AUTH.tok},body:JSON.stringify(body)});
 let j=null;try{j=await r.json()}catch(e){j=null}
 if(r.status===401||r.status===403)throw rosterMirrorErr(j||{why:String(r.status)},r.status);
 if(!r.ok||!(j&&j.ok)){const err=rosterMirrorErr(j,r.status);if(j)err.partial=j;throw err}
 return j}
async function rosterForceRun(btn,msg){if(!ADM[UID]||!XON()||!DB)return;
 const t=prompt("서버가 accounts 기준으로 등록자(players)·명부(who)를 다시 쓴다. 캐릭터 본문은 건드리지 않는다.\n이름·등급·특성·속성·레벨·토벌·전투력·칭호·사역마 요약 등을 맞춘다. 계정 없는 고아 명부는 지운다.\n\n계속하려면 '동기화'라고 입력해 줘.");
 if((t||"").trim()!=="동기화"){msg.style.color="var(--mu)";msg.textContent="취소했다.";return}
 btn.disabled=true;msg.style.color="var(--mu)";msg.textContent="서버에서 명부를 맞추는 중...";
 try{const rost=await rosterMirrorCall("sync");rosterCacheClear();
  let peak={max:0};try{peak=await rosterPeekMaxLv()}catch(e){}
  try{if(typeof roster==="function"&&$("#v-roster")&&!$("#v-roster").hidden)roster()}catch(e){}
  const peakTxt=peak.max?" · 동기화 후 players 최고 레벨 "+peak.max:"";
  const failTxt=rosterMirrorFailTxt(rost);
  msg.style.color=failTxt?"var(--bad)":"var(--mu)";msg.textContent="동기화했다. 대상 "+(rost.total||0)+"명 · 맞춤 "+(rost.synced||0)+"명"+(rost.gone?" · 고아 삭제 "+rost.gone+"명":"")+(failTxt?" · "+failTxt:"")+peakTxt+".";
  alertBox("📋 명부 강제 동기화",msg.textContent+(failTxt?"\n\n"+failTxt+". 잠시 뒤 다시 동기화해 보자.":"")+(peak.max>20?"\n\n아직 레벨 "+peak.max+" 카드가 보인다. 계정(c)이 회귀되지 않았거나, 접속 중인 옛 탭이 다시 올렸을 수 있다.":"")+"\n\n등록자 탭을 다시 열면 맞춘 목록이 보인다.")}
 catch(e){const c=String(e&&e.why||e&&e.message||e),partial=e&&e.partial;
  if(partial){rosterCacheClear();const failTxt=rosterMirrorFailTxt(partial)||(c==="write"?"공개 카드·명부 쓰기(PATCH/update) 실패":"명부 동기화 실패");
   msg.style.color="var(--bad)";msg.textContent="조회는 했으나 쓰기에 실패했다. 맞춤 "+(partial.synced||0)+"/"+(partial.total||0)+" · "+failTxt+(partial.msg?" ("+partial.msg+")":"")+".";
   alertBox("📋 명부 강제 동기화",msg.textContent+"\n\n다시 '명부 강제 동기화'를 눌러 보자.");btn.disabled=false;return}
  msg.style.color="var(--bad)";msg.textContent=c==="403"||c==="401"?"운영자만 서버 명부 동기화를 쓸 수 있다.":c==="MIRROR_URL"?"서버 주소를 찾지 못했다. 배포·캐시를 확인해 보자.":c==="write"?"계정은 조회됐지만 공개 카드·명부 쓰기에 실패했다. 잠시 뒤 다시 시도해 보자.":"동기화를 끝내지 못했다. 인터넷 연결과 함수 배포를 확인하고 다시 시도해 보자."}
 btn.disabled=false}
/* 회귀 본선은 서버 accountRst(계정당 되돌림+명부). 클라 rstWrite 는 쓰지 않는다. */
function rstClearTripUI(){
 try{if(typeof lhNtClear==="function")lhNtClear()}catch(e){}
 try{if(typeof clueNtClear==="function")clueNtClear()}catch(e){}
 try{if(typeof hubLH==="function")hubLH()}catch(e){}
 try{if(typeof clueDraw==="function")clueDraw()}catch(e){}
 try{if(typeof drawPets==="function"&&$("#v-growth")&&!$("#v-growth").hidden)drawPets()}catch(e){}
 try{if(typeof titleState==="function")titleState()}catch(e){}}
async function rstTakeCloud(due){if(!C||!UID||!accFsReady())return false;
 try{const s=await accDoc("accounts/"+UID).get(),doc=s.exists?s.data():null,ch=doc&&doc.c;if(!ch||typeof ch!=="object"||(Number(ch.rsv)||0)<due)return false;
  if(typeof accVerSet==="function"){accVerSet(s.ver);if(typeof accSeen!=="undefined"&&Number(doc.ts)>0)accSeen=Number(doc.ts)}
  /* 회귀 수령: 장기·단서 강제 취소. 알 부화·재고는 0(옛 서버본에 남아 있어도). */
  C=ch;petsFix(C);C.lh=null;C.clue=null;C.lhGot={};C.clueGot={};
  try{if(typeof eggRstAbort==="function")eggRstAbort(C);else{C.egg=null;C.eggs=0;C.eggsEv=0;C.eggsEv2=0;C.eggsEv3=0}}catch(e){C.egg=null;C.eggs=0;C.eggsEv=0;C.eggsEv2=0;C.eggsEv3=0}
  try{clearPend()}catch(e){}try{if(typeof accMark==="function")accMark()}catch(e){}try{keep("mgr_rr_"+UID,String(due))}catch(e){}
  try{if(typeof raidClear==="function")raidClear()}catch(e){}try{regPlayer()}catch(e){}rstClearTripUI();save();return true}catch(e){return false}}
async function rstCheck(boot){if(!C||!XON())return;const R=await rstLoad(),one=await rstOneLoad(),rr=await rstRr();if(!C)return;
 const cur=Number(C.rsv)||0,gid=R?R.id:0,oid=Math.max(one?one.id:0,rr),due=Math.max(gid,oid);if(!(due>0))return;
 /* 시즌 초기화도 서버가 모든 계정의 rr 에 시즌과 같은 id 를 쓴다. 같으면 시즌, 더 크면 개인 회귀다. */
 const isOne=oid>gid;
 if(Number(C.born)>due){if(cur<due){C.rsv=due;save()}return}
 if(cur<due){const ok=await rstTakeCloud(due);if(!ok){C=rstShape(C,due,!isOne);try{clearPend()}catch(e){}try{keep("mgr_rr_"+UID,String(due))}catch(e){}
  try{saveCloud(true)}catch(e){}try{regPlayer()}catch(e){}try{if(typeof raidClear==="function")raidClear()}catch(e){}rstClearTripUI()}}
 if(!boot||(Number(C.rstn)||0)>=due)return;
 C.rstn=due;note("notice",rstNoteTxt(isOne));save();
 setTimeout(()=>alertBox(isOne?"🌑 개인 회귀":"🌑 새 시즌",rstAlertMsg(isOne)),900)}
/* 회귀는 서버에서 캐릭터를 통째로 바꾼 뒤, 로그인·공지 화면의 rstCheck 로만 맞춘다.
   마을에 머무는 동안 rr 실시간 연결은 두지 않는다. */
/* 게시판(FS board·board_c + Storage 사진)은 서버 boardWipe 가 지운다. 남의 사진은 클라 규칙으로 못 지운다. */
async function boardWipeCall(){const url=typeof FB_BOARD_WIPE_URL==="string"&&FB_BOARD_WIPE_URL;if(!url)throw new Error("BOARD_WIPE_URL");
 if(!AUTH.tok)throw new Error("auth");
 const r=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+AUTH.tok},body:"{}"});
 let j=null;try{j=await r.json()}catch(e){j=null}
 if(!r.ok&&r.status!==207)throw new Error((j&&j.why)||String(r.status));
 return j||{}}
// 서버의 공용 데이터 지우기. 프로필 사진(Storage·Firestore pics)과 시계 맞추기(wboss/clk)는 남긴다.
/* 여기서 지우지 않는 것: 친구 신청·소식(fmsg)·받은 선물함(ginbox)은 서버 accountRst 가 계정마다 비운다(통째 삭제는 400).
   마을 경쟁 합계(guardt)는 서버만 쓸 수 있어 rstRun 끝에서 guardSync 로 다시 맞춘다. 플랜더스 밑그림 합계(total_amount)는 남긴다. */
/* 등대·시설 공용 합계 비우기. rstWipe 와, 모든 계정의 회귀가 끝난 뒤 두 번 부른다.
   첫 번째와 계정 회귀 사이에는 접속 중인 사람이 옛 기여(C.wf·C.fc)를 다시 올릴 수 있어서 한 번 더 비워야 한다.
   tally/wf 는 지우지 않고 0 으로 적는다. 칸이 없으면 scoreSeedOnce 가 score 의 옛 점수로 합계를 되살리고, 기부 PATCH 도 규칙에 막힌다. */
async function rstWipeTown(){const bad=[];
 for(const [l,fn] of [["희망의 등대 합계",async()=>{await DB.doc("tally/seed").set({at:Date.now(),u:UID,done:1});await DB.doc("tally/wf").set({sum:0,A:0,B:0,C:0,D:0})}],["마을 시설 기여 순위",()=>DB.doc("vfactop").delete()],["마을 시설 단계",()=>DB.doc("vfac").delete()]]){
  try{await fn()}catch(e){bad.push(l+" ("+String(e&&e.message||e)+")")}}
 try{if(typeof facMemClear==="function")facMemClear()}catch(e){}
 return bad}
async function rstWipe(){const done=[],fail=[];
 const del=async(p,label)=>{try{await DB.doc(p).delete();done.push(label)}catch(e){fail.push(label+" ("+String(e&&e.message||e)+")")}};
 try{const j=await boardWipeCall(),n="글 "+(Number(j.posts)||0)+"·댓글 "+(Number(j.cmts)||0)+"·사진 "+(Number(j.imgs)||0);
  if(j.ok)done.push("게시판 ("+n+")");else fail.push("게시판 ("+n+" 지움, 실패: "+(j.fail||[]).join("·")+")")}
 catch(e){fail.push("게시판 ("+String(e&&e.message||e)+")")}
 try{if(typeof bdResetPage==="function"){BD=[];bdResetPage();bdOpen=null}}catch(e){}
 for(const [p,l] of [["chat","단체·마을 채팅"],["ntin","알림 벨"],["dm","1:1 채팅"],["dmn","1:1 새 메시지 표시"],["res","공명 요청"],["guard","마을 경쟁 개인"],["tally/dr","재해 진압 합계"],["score","시설·등대·재해 기여 카드"],["raid","타락 레이드"],["raidhit","타락 레이드 기록"]])await del(p,l);
 await rstWipeTown();try{if(typeof DRP==="object"){for(const k of Object.keys(DRP))delete DRP[k]}}catch(e){}
 /* 협회 채팅 gchat/{협회}/{메시지}. 규칙이 운영자에게 메시지 칸 쓰기만 열어 두어 gchat 통째 삭제는 거절된다.
    메시지 id 만 받아(shallow) 500개씩 PATCH null 로 지운다. 소속(c.guild)·회원 수·명부·채팅 권한(gmem)은 남긴다. */
 {let n=0,bad=[];for(const g of typeof guildList==="function"?guildList():[]){
  try{const ks=Object.keys((await DB.doc("gchat/"+g.id).peek())||{});
   for(let i=0;i<ks.length;i+=500){const part=ks.slice(i,i+500);await DB.doc("gchat/"+g.id).patch(Object.fromEntries(part.map(k=>[k,null])));n+=part.length}}
  catch(e){bad.push(g.nm+" "+String(e&&e.message||e))}}
  if(n||!bad.length)done.push("협회 채팅 "+n+"개");if(bad.length)fail.push("협회 채팅 ("+bad.join(", ")+")")}
 /* 1:1 방 목록은 rooms/xd{uid}. 대련은 xa(신청)·xb(대련)·xr(구인 게시판, 키 정확히 xr). 출정(xm·xv·xr{묶음}_{번호})은 남긴다. */
 try{const r=await fetch(FBU.replace(/\/+$/,"")+"/rooms.json?shallow=true"+(AUTH.tok?"&auth="+encodeURIComponent(AUTH.tok):""));if(!r.ok)throw new Error(r.status);
  const all=Object.keys((await r.json())||{}),xd=all.filter(k=>String(k).indexOf("xd")===0),du=all.filter(k=>{const s=String(k);return s.indexOf("xa")===0||s.indexOf("xb")===0||s==="xr"});
  let bad=0;for(const k of xd){try{await DB.doc("rooms/"+k).delete()}catch(e){bad++}}if(bad)fail.push("1:1 방 목록 "+bad+"/"+xd.length+"개");else done.push("1:1 방 목록 "+xd.length+"개");
  bad=0;for(const k of du){try{await DB.doc("rooms/"+k).delete()}catch(e){bad++}}if(bad)fail.push("대련 방 "+bad+"/"+du.length+"개");else done.push("대련 방 "+du.length+"개")}catch(e){fail.push("1:1·대련 방 ("+String(e&&e.message||e)+")")}
 try{const r=await fetch(FBU.replace(/\/+$/,"")+"/wboss.json?shallow=true"+(AUTH.tok?"&auth="+encodeURIComponent(AUTH.tok):""));if(!r.ok)throw new Error(r.status);const ks=Object.keys((await r.json())||{}).filter(k=>!["pic","picm","clk"].includes(k));
  let bad=0;for(const k of ks){try{await DB.doc("wboss/"+k).delete()}catch(e){bad++}}if(bad)fail.push("보스·웨이브 기록 "+bad+"/"+ks.length+"개");else done.push("보스·웨이브 기록 "+ks.length+"개")}catch(e){fail.push("보스·웨이브 기록 ("+String(e&&e.message||e)+")")}
 return {done,fail}}
async function rstRun(btn,msg){if(!ADM[UID]||!XON())return;
 const t=prompt("모든 플레이어의 캐릭터와 채팅·게시판·친구 신청 우편함·마을 경쟁·보스·대련 방/전적·미니게임 랭킹이 지금 서버에서 초기화된다. 장기 토벌·단서 탐색은 진행·완료 미수령이어도 강제 취소(보상 없음). 알 재고·부화는 전부 0. 계정 친구 목록·소속 협회·밤하늘천·사역마 상한은 남는다. 되돌릴 수 없다.\n\n계속하려면 '초기화'라고 입력해 줘.");
 if((t||"").trim()!=="초기화"){msg.textContent="취소했다.";return}
 btn.disabled=true;msg.style.color="var(--mu)";msg.textContent="초기화하는 중이다. 창을 닫지 말자...";
 try{const R={id:Date.now(),ts:Date.now(),by:UID};C.rst={id:R.id,ts:R.ts};save();
  const fs=fsNotice();if(!fs)throw new Error("FS");await fs.doc("meta/rst").set(R);RST={id:R.id,by:UID};
  msg.textContent="공용 기록을 지우는 중...";const w=await rstWipe();try{if(typeof plClear==="function")plClear();else PLC=null}catch(e){}
  msg.textContent="서버에서 캐릭터·명부를 계정당 되돌리는 중...";
  let rost={synced:0,total:0,empty:0,fail:0},rstErr="",rstPartial=null;
  try{rost=await accountRstCall(R.id)}catch(e){rstErr=String(e&&e.why||e&&e.message||e);rstPartial=e&&e.partial||null;if(rstPartial)rost=rstPartial}
  if(rost.mail==null)w.fail.push("친구 신청·소식, 받은 선물함 (서버 응답 없음. accountRst 배포 확인)");else if(rost.mailFail)w.fail.push("친구 신청·소식, 받은 선물함 "+rost.mailFail+"명");else w.done.push("친구 신청·소식","받은 선물함");
  {const bad=await rstWipeTown();if(bad.length)w.fail.push(...bad);else w.done.push("희망의 등대 합계","마을 시설 단계","마을 시설 기여 순위")}
  /* 개인 점수(guard)를 지운 뒤라 합계가 0으로 맞춰진다. 삭제에 반응하는 guardTally 가 끝난 뒤가 되도록 계정 회귀 다음에 부른다. */
  try{await guardSyncCall([0,1]);w.done.push("마을 경쟁 합계");if(typeof hgC!=="undefined")hgC=null}catch(e){w.fail.push("마을 경쟁 합계 ("+String(e&&e.why||e&&e.message||e)+")")}
  if(C){const self=await rstTakeCloud(R.id);if(!self){C=rstShape(C,R.id,true);try{clearPend()}catch(e){}try{keep("mgr_rr_"+UID,String(R.id))}catch(e){}try{saveCloud(true)}catch(e){}try{regPlayer()}catch(e){}rstClearTripUI()}
   C.rstn=R.id;save();try{if(typeof pubScore==="function")pubScore()}catch(e){}try{hub()}catch(e){}try{if(typeof hubFac==="function")hubFac()}catch(e){}}
  rosterCacheClear();
  let peak={max:0};try{peak=await rosterPeekMaxLv()}catch(e){}
  const peakTxt=peak.max?" 회귀 후 players 최고 레벨 "+peak.max+".":"";
  const failTxt=accountRstFailTxt(rost);
  const lateTxt=rstErr||failTxt?"\n\n회귀: "+(failTxt||("서버 처리 실패 ("+rstErr+")"))+". 실패한 UID는 개인 회귀로 다시 돌리거나, 계정만 맞다면 '명부 강제 동기화'를 눌러 보자.":"";
  alertBox("🌑 시즌 초기화 완료","서버에서 캐릭터 "+(rost.total||0)+"명 중 "+(rost.synced||0)+"명을 되돌리고 명부에 반영했다."+(rost.empty?" 기록 없음 "+rost.empty+"명.":"")+(rost.fail?" 실패 "+rost.fail+"명.":"")+peakTxt+lateTxt+"\n플레이어에게는 다음 접속 때 알림이 한 번 뜬다.\n\n지운 것: "+(w.done.join(", ")||"없음")+(w.fail.length?"\n\n지우지 못한 것: "+w.fail.join(", ")+"\n(서버 규칙에서 운영자 쓰기가 막혀 있을 수 있다. Firebase 콘솔에서 직접 지워야 한다.)":""));
  msg.textContent=""}
 catch(e){msg.style.color="var(--bad)";msg.textContent="초기화를 끝내지 못했다. 인터넷 연결·함수 배포를 확인하고 다시 시도해 보자."}btn.disabled=false}
/* 공지 탭 접기. 가방·상점·의뢰와 같은 fold-h / 접기▲·펼치기▼. */
function ntcListFold(open){const b=$("#ntctog"),box=$("#ntcbox");if(!b||!box)return;box.hidden=!open;b.textContent=open?"접기 ▲":"펼치기 ▼";b.setAttribute("aria-expanded",open?"true":"false");try{localStorage.setItem("mgr_ntc_list",open?"1":"0")}catch(e){}}
function rstFoldOpen(id,def){try{const v=localStorage.getItem("mgr_rst_"+id);if(v==null)return !!def;return v!=="0"}catch(e){return !!def}}
function rstFoldApply(btn,box,open,id){if(!btn||!box)return;box.hidden=!open;btn.textContent=open?"접기 ▲":"펼치기 ▼";btn.setAttribute("aria-expanded",open?"true":"false");if(id)try{localStorage.setItem("mgr_rst_"+id,open?"1":"0")}catch(e){}}
/* 운영 카드: 제목만 두고 본문은 접는다. 기본 접힘(defOpen=false). {c,box} */
function rstFoldCard(title,id,extraClass,defOpen){const c=elT("div","card rst-card"+(extraClass?" "+extraClass:""));c.style.marginTop="12px";
 const box=elT("div","rst-fold");box.id="rstb-"+id;
 const btn=elT("button","chip fold-btn","");btn.type="button";btn.setAttribute("aria-controls",box.id);btn.setAttribute("aria-label",title+" 접기 펼치기");
 const h=elT("h2","fold-h");h.append(elT("span","",title),btn);c.append(h,box);
 const open=rstFoldOpen(id,defOpen);rstFoldApply(btn,box,open,id);btn.onclick=()=>rstFoldApply(btn,box,box.hidden,id);
 return{c,box}}
function drawRst(){const box=$("#rstbox");if(!box)return;if(box.querySelector(".rst-one input:focus,.adm-grant input:focus,.adm-grant select:focus,.adm-grant textarea:focus"))return;box.innerHTML="";box.hidden=!(C&&ADM[UID]&&XON());if(box.hidden)return;
 const season=rstFoldCard("🌑 시즌 초기화 (운영자 전용)","season","",false);season.c.style.marginTop="0";
 season.box.append(elT("p","hint","버튼을 누르면 서버가 등록된 모든 캐릭터를 계정당 되돌리고, 같은 흐름에서 등록자(players)·명부(who)까지 맞춘다. 이름·마을·대표 속성·특성, 프로필, 칭호·도감·기록, 사역마(친밀도·보유 상한), 친구 목록, 소속 협회, 밤하늘천은 남고, 장기 토벌·단서 탐색은 강제 취소되며 알 재고·부화는 0이 되고, 레벨·경험치·골드·평판·대련 전적과 대표 속성을 뺀 나머지 속성·등급(E)은 돌아간다."),
  elT("p","hint","함께 지우는 것: 단체·마을·협회·1:1 채팅과 1:1 방 목록, 게시판, 친구 신청(대기 중 포함)·공명·받은 선물함(계정 친구 목록은 유지), 마을 경쟁, 마을 시설 단계·기여 순위, 희망의 등대 합계·기여 카드·재해 진압 합계, 보스·웨이브·타락 레이드 기록, 대련 신청·대련·구인 방, 플랜더스 밑그림 랭킹(모두의 합계는 남는다). 캐릭터의 등대·시설 기여와 대련 전적도 0으로 돌아간다. 공지와 '멸망까지', 출정 방은 남는다."),
  elT("p","hint","플레이어 알림(팝업)은 다음 접속 때 한 번만 뜬다. 같은 회귀 번호는 다시 돌리지 않는다."),
  elT("p","hint",RST?"마지막 초기화: "+new Date(RST.id).toLocaleString("ko-KR"):"아직 초기화한 적이 없다."));
 const b=elT("button","btn rst-go","시즌 초기화 실행"),m=elT("p","msg","");b.type="button";b.onclick=()=>rstRun(b,m);season.box.append(b,m);box.appendChild(season.c);
 const fuUnlock=rstFoldCard("🏛 시설 이용 잠금 해제 (운영자 전용)","fu","",false);
 fuUnlock.box.append(elT("p","hint","자정 시설 리셋이 깨져 전원 '오늘 이용 완료'로 남았을 때 쓴다. flagIndex/fu 인덱스에 있는 계정의 시설 플래그만 지운다(전 계정 스캔 아님). 오늘 이미 쓴 사람도 다시 열린다."),
  elT("p","hint","서버가 flags.flag·옛 fu 를 비우고 계정 ts 를 올린다. 접속 중이면 잠시 뒤·화면을 다시 보이면 맞춰진다."));
 const fub=elT("button","btn","시설 이용 잠금 해제"),fum=elT("p","msg","");fub.type="button";fub.onclick=()=>fuForceRun(fub,fum);fuUnlock.box.append(fub,fum);box.appendChild(fuUnlock.c);
 const one=rstFoldCard("👤 개인 회귀 (운영자 전용)","one","rst-one",false);
 one.box.append(elT("p","hint","UID 한 명을 서버에서 되돌리고, 같은 흐름에서 그 사람 등록자·명부도 맞춘다(시즌과 동일 경로). 이름·마을·대표 속성·특성, 프로필, 칭호·도감·기록, 사역마(친밀도·보유 상한), 친구 목록, 소속 협회, 밤하늘천은 남고, 장기 토벌·단서 탐색은 강제 취소되며 알 재고·부화는 0이 되고, 레벨·경험치·골드·평판·대련 전적과 대표 속성을 뺀 나머지 속성은 사라지며 등급은 E로 돌아간다."),
  elT("p","hint","접속 중이 아니어도 서버 기록은 바로 바뀐다. 그 사람의 팝업 알림은 다음 접속 때 한 번. 채팅·게시판·선물·마을·보스·공용 대련 방과 다른 사람의 기록은 그대로 둔다."));
 const row=elT("div","row");row.style.marginTop="8px";const inp=elT("input");inp.type="text";inp.maxLength=128;inp.placeholder="계정 UID";inp.setAttribute("aria-label","회귀할 계정 UID");inp.autocomplete="off";inp.spellcheck=false;inp.style.flex="1";
 const pb=elT("button","btn","이 사람만 회귀"),pm=elT("p","msg","");pb.type="button";pb.style.cssText="width:auto;margin:0;padding:9px 14px";pb.onclick=()=>rstOne(pb,inp,pm);row.append(inp,pb);one.box.append(row,pm);box.appendChild(one.c);
 const sync=rstFoldCard("📋 명부 강제 동기화 (운영자 전용)","roster","",false);
 sync.box.append(elT("p","hint","미러만 한다. 서버가 accounts 기준으로 등록자(players)·명부(who)를 다시 쓸 뿐, 캐릭터 본문·회귀는 하지 않는다. 평시에는 저장할 때 클라가 등급·레벨·속성·특성·사역마·이름·마을·칭호·전투력을 맞춘다. 이 버튼은 어긋난 전체를 강제할 때 쓴다."),
  elT("p","hint","이름·등급·특성·속성·레벨·전투력·칭호·사역마 요약을 맞춘다. 휴면·사진(dm/im)·activity.la 는 건드리지 않는다."));
 const sb=elT("button","btn","명부 강제 동기화"),sm=elT("p","msg","");sb.type="button";sb.onclick=()=>rosterForceRun(sb,sm);sync.box.append(sb,sm);box.appendChild(sync.c);
 const gsync=rstFoldCard("⚔ 마을 경쟁 합계 동기화 (운영자 전용)","guard","",false);
 gsync.box.append(elT("p","hint","개인 점수(guard/{주}/{마을}/{uid})를 읽어 허브용 합계(guardt/{주}/{마을}={tot,n})를 덮어쓴다. 규칙에 guardt 가 빠진 뒤·합계가 어긋났을 때 쓴다."),
  elT("p","hint","이번 주와 지난주를 맞춘다. 점수가 두 배로 쌓이지 않는다."));
 const gb=elT("button","btn","마을 경쟁 합계 동기화"),gm=elT("p","msg","");gb.type="button";gb.onclick=()=>guardSyncRun(gb,gm);gsync.box.append(gb,gm);box.appendChild(gsync.c);
 const ghost=rstFoldCard("☍ 유령 친구 정리 (운영자 전용)","ghost","",false);
 ghost.box.append(elT("p","hint","캐릭터 이름(c/n)이 없는 계정을 유령으로 본다. 다른 사람의 친구·신청 칸(fr·fq·fo)에서 빼고, 계약직 명부(who)·공개 카드(players)·대련 roster 고아 칸도 지운다. 탈퇴 누락분 정리용이다."),
  elT("p","hint","접속 중인 사람은 새로고침·재로그인 후 친구 목록이 맞춰진다. 캐시된 계약직 목록은 잠시 뒤·명부 다시 열면 갱신된다."));
 const fb=elT("button","btn","유령 친구·명부 정리"),fm=elT("p","msg","");fb.type="button";fb.onclick=()=>frGhostRun(fb,fm);ghost.box.append(fb,fm);box.appendChild(ghost.c);
 drawAdmGrant(box)}
/* 유령: accounts 에 c/n 이 없는 UID.
   1) accounts 목록 → c/n 있는 것만 생존
   2) 생존 계정 fr·fq·fo 에서 유령 peer PATCH
   3) who/players/duel/roster 에만 남은 고아 UID 삭제 (계약직 명부 잔재) */
/* 생존 = accounts/.../c/n 이 있음.
   목록은 Firestore accounts 컬렉션(운영자만 list). who/players 우회 목록은 쓰지 않는다.
   accounts 를 한 번 질의하며 c.n·c.fr·c.fq·c.fo 칸만 받는다. 계정마다 읽기 1회. 캐릭터 본문 전체는 받지 않는다.
   질의가 실패하면 목록 없음(scanned 0)으로 돌려 정리를 멈춘다(오삭제 방지). */
async function frGhostAlive(){let rows=[];
 try{rows=await accFsScan(["c.n","c.fr","c.fq","c.fo"])}catch(e){rows=[]}
 rows=rows.filter(r=>/^[A-Za-z0-9]{8,128}$/.test(r.id));
 const alive={},fr={},keys=[];let named=0;
 rows.forEach(r=>{const c=r.d&&r.d.c||{};keys.push(r.id);if(c.n!=null&&c.n!==""){alive[r.id]=1;named++;fr[r.id]={fr:c.fr,fq:c.fq,fo:c.fo}}});
 return{alive,fr,keys,unsure:0,scanned:keys.length,named,src:"accounts"}}
/* f = frGhostAlive 가 받아 둔 {fr,fq,fo}. 다시 읽지 않는다. */
async function frGhostFix(uid,alive,f){const body={},take=prefix=>{const v=f&&f[prefix];if(!v||typeof v!=="object")return;
  Object.keys(v).forEach(p=>{if(p&&!alive[p])body["c/"+prefix+"/"+p]=null})};
 take("fr");take("fq");take("fo");
 const n=Object.keys(body).length;if(!n)return 0;
 body.ts=Date.now();body.sid="fr-ghost";
 await accDoc("accounts/"+uid).patch(body);
 if(uid===UID&&C){Object.keys(body).forEach(k=>{const m=String(k).match(/^c\/(fr|fq|fo)\/(.+)$/);if(!m)return;C[m[1]]=C[m[1]]||{};delete C[m[1]][m[2]]});try{updNav()}catch(e){}try{save()}catch(e){}}
 return n}
/* FS who·players·RTDB duel/roster 고아 + 빈 FS accounts 껍질 삭제. 키는 FS who + accounts. */
/* accKeys: frGhostAlive 가 받은 accounts id 목록. 있으면 accounts 를 다시 질의하지 않는다. */
async function frGhostRoster(alive,accKeys){let whoK=[],accK=[];
 try{if(!FS&&typeof FB_PROJECT==="string"&&FB_PROJECT&&typeof fsdb==="function")FS=fsdb(FB_PROJECT);
  if(FS&&typeof whoFsGrabAll==="function"){const sn=await whoFsGrabAll();(sn.docs||[]).forEach(d=>{if(d&&d.id)whoK.push(d.id)})}}catch(e){}
 if(Array.isArray(accKeys))accK=accKeys;else try{accK=await accIds()}catch(e){}
 const bag={};whoK.concat(accK).forEach(u=>{if(/^[A-Za-z0-9]{8,128}$/.test(u)&&!alive[u])bag[u]=1});
 const ids=Object.keys(bag);let gone=0,fail=0,at=0;
 async function worker(){for(;;){const i=at++;if(i>=ids.length)return;const uid=ids[i];
  try{
   const jobs=[DB.doc("duel/roster/"+uid).delete(),accDoc("accounts/"+uid).delete()];
   try{if(!FS&&typeof FB_PROJECT==="string"&&FB_PROJECT&&typeof fsdb==="function")FS=fsdb(FB_PROJECT);
    if(FS){jobs.push(FS.doc("who/"+uid).delete());jobs.push(FS.doc("players/"+uid).delete())}}catch(e2){}
   await Promise.allSettled(jobs);gone++
  }catch(e){fail++}}}
 if(ids.length)await Promise.all(Array.from({length:Math.min(6,ids.length)},worker));
 try{if(typeof plClear==="function")plClear()}catch(e){}
 return{gone,fail,n:ids.length}}
async function frGhostRun(btn,msg){if(!ADM[UID]||!XON()||!DB||!accFsReady())return;
 const t=prompt("탈퇴·삭제된 계정이 친구 목록·신청 칸·계약직 명부(who)에 남은 것을 지금 서버에서 지운다.\n이름이 있는 정상 계정은 지우지 않는다.\n캐릭터 본문은 받지 않는다.\n\n계속하려면 '정리'라고 입력해 줘.");
 if((t||"").trim()!=="정리"){msg.style.color="var(--mu)";msg.textContent="취소했다.";return}
 btn.disabled=true;msg.style.color="var(--mu)";msg.textContent="생존 계정을 모으는 중(이름 확인)…";
 let alive={},frs={},accKeys=null,unsure=0,scanned=0,src="";
 try{const r=await frGhostAlive();alive=r.alive||{};frs=r.fr||{};accKeys=r.keys||null;unsure=r.unsure||0;scanned=r.scanned||0;src=r.src||""}catch(e){msg.style.color="var(--bad)";msg.textContent="등록자 목록을 읽지 못했다.";btn.disabled=false;return}
 const ids=Object.keys(alive);
 if(!scanned){msg.style.color="var(--bad)";msg.textContent="accounts 목록을 읽지 못했다. 운영자만 accounts 목록 읽기가 열려 있는지 규칙을 게시한 뒤 다시 하자.";btn.disabled=false;return}
 if(!ids.length){msg.style.color="var(--bad)";msg.textContent="accounts "+scanned+"개 중 이름이 있는 계정을 확인하지 못했다. 정리하지 않았다.";btn.disabled=false;return}
 let at=0,cleared=0,touched=0,fail=0;const total=ids.length;
 async function worker(){for(;;){const i=at++;if(i>=total)return;const uid=ids[i];if(i%6===0)msg.textContent="유령 친구 정리 중... "+i+" / "+total+" (칸 "+cleared+", 실패 "+fail+")";
  try{const n=await frGhostFix(uid,alive,frs[uid]);cleared+=n;if(n)touched++}catch(e){fail++}}}
 try{await Promise.all(Array.from({length:Math.min(6,total)},worker));
  msg.textContent="계약직 명부·공개 카드 고아를 지우는 중…";
  const rost=await frGhostRoster(alive,accKeys);
  msg.style.color="var(--mu)";msg.textContent="정리했다. 검사 "+total+"명 · 친구 칸 "+cleared+"개 · 명부 고아 "+rost.gone+"/"+rost.n+"개"+(fail||rost.fail?" · 실패 "+(fail+(rost.fail||0)):"")+".";
  alertBox("☍ 유령 친구·명부 정리","친구/신청: 검사 "+total+"명 · 손본 "+touched+"명 · 지운 칸 "+cleared+"개\n계약직 명부·카드: 고아 "+rost.n+"명 중 "+rost.gone+"명 삭제"+(unsure?"\n이름 읽기 실패(보존) "+unsure+"명":"")+(fail||rost.fail?"\n실패 "+(fail+(rost.fail||0))+"건":"")+"\n\n접속 중인 사람은 새로고침·재로그인 후 친구 목록이 맞춰진다. 계약직 명부는 다시 열어 보자.")}
 catch(e){msg.style.color="var(--bad)";msg.textContent="정리를 끝내지 못했다. 인터넷 연결을 확인하고 다시 시도해 보자."}
 btn.disabled=false}
async function rstOne(btn,inp,msg){if(!ADM[UID]||!XON())return;const uid=String(inp.value||"").trim();
 if(!/^[A-Za-z0-9]{8,128}$/.test(uid)){msg.style.color="var(--bad)";msg.textContent="UID는 영문과 숫자 8자 이상이어야 한다.";return}
 let name="";try{const s=await playersGet(uid);const n=s&&s.exists?s.data()&&s.data().n:null;if(typeof n==="string")name=n.replace(/👑/g,"").trim().slice(0,20)}catch(e){}
 const who=name?name+" ("+uid+")":uid;
 const t=prompt(who+" 의 캐릭터를 지금 서버에서 되돌린다. 장기 토벌·단서 탐색은 진행·완료 미수령이어도 강제 취소(보상 없음). 알 재고·부화는 전부 0. 접속 중이 아니어도 적용된다. 채팅·게시판·선물·마을·보스와 다른 사람의 기록은 그대로다. 되돌릴 수 없다.\n\n계속하려면 '회귀'라고 입력해 줘.");
 if((t||"").trim()!=="회귀"){msg.style.color="var(--mu)";msg.textContent="취소했다.";return}
 btn.disabled=true;msg.style.color="var(--mu)";msg.textContent="서버에서 캐릭터·명부를 되돌리는 중이다. 창을 닫지 말자...";
 try{const R={id:Date.now(),ts:Date.now()};
  let rost=null;
  try{rost=await accountRstCall(R.id,[uid])}catch(e){const why=String(e&&e.why||e&&e.message||e);const part=e&&e.partial;
   if(part&&Number(part.synced)>0)rost=part;else{
    if(why==="401"||why==="403"||why==="admin")throw new Error(why);
    if(why==="RST_URL")throw new Error("RST_URL");
    if(part&&Number(part.empty)>0&&!(Number(part.synced)>0))throw new Error("empty");
    throw e||new Error(why)}}
  if(!(rost&&Number(rost.synced)>0)){if(rost&&Number(rost.empty)>0)throw new Error("empty");throw new Error("fail")}
  {const fs=fsNotice();if(!fs)throw new Error("FS");await fs.doc("rstu/"+uid).set({id:R.id,ts:R.ts,by:UID})}
  rosterCacheClear();
  if(uid===UID){const self=await rstTakeCloud(R.id);if(!self){C=rstShape(C,R.id);try{clearPend()}catch(e){}try{if(typeof accMark==="function")accMark()}catch(e){}try{keep("mgr_rr_"+UID,String(R.id))}catch(e){}try{regPlayer()}catch(e){}rstClearTripUI()}
   C.rstn=R.id;note("notice",rstNoteTxt(true));save();try{if(typeof pubScore==="function")pubScore()}catch(e){}try{hub()}catch(e){}try{if(typeof hubFac==="function")hubFac()}catch(e){}msg.textContent="이 계정을 지금 회귀했다.";inp.value=""}
  else msg.textContent=who+" 의 캐릭터를 서버에서 지금 되돌리고 명부에 반영했다. 알림은 그 사람이 다음에 접속할 때 한 번 뜬다.";inp.value=""}
 catch(e){const c=String(e&&e.why||e&&e.message||e);msg.style.color="var(--bad)";msg.textContent=c==="401"||c==="403"||c==="admin"?"운영자만 서버 회귀를 쓸 수 있다.":c==="RST_URL"?"서버 주소를 찾지 못했다. 배포·캐시를 확인해 보자.":c==="empty"?"그 UID의 캐릭터 기록을 찾지 못했다.":"저장하지 못했다. 인터넷 연결과 함수 배포를 확인하고 다시 시도해 보자."}
 btn.disabled=false}

/* ── 전체·개인 보상 지급 (운영자 전용) ──
   공지 탭 하단. 전체는 accounts 등록자 전원(휴면 제외), 개인은 UID 한 명. 접속 여부와 상관없이 서버 기록에 바로 더한다.
   골드·경험치·마력석·사역마 알·이벤트 알·가방 아이템·공방 재료·납품 재료·가공품을 고르고 개수를 정한다.
   이벤트 알: shadyEvEgg()/eventLive() 로 현 시점 칸(eggsEv|eggsEv2|eggsEv3). 시즌 밖이면 일반 알. 서버 통신 없음.
   원격 지급: 캐릭터 통째 GET/PATCH 금지. 이름·(경험 시)ex·nt 만 읽고, 재화·가방은 increment 칸 PATCH. */
function admGrantNum(v,max){const n=Math.floor(Number(v)||0);if(!isFinite(n)||n<=0)return 0;return Math.min(max||999999,n)}
/* 상점 shadyEvEgg 와 동일. notice 가 merchant 보다 먼저 로드되므로 폴백을 둔다(Date.now·팩 표만, 통신 없음). */
function admGrantEvEgg(){if(typeof shadyEvEgg==="function")return shadyEvEgg();
 const live=typeof eventLive==="function"?eventLive():null,inv=live&&live.egg&&live.egg.inv;
 if(inv==="eggsEv3")return{inv:"eggsEv3",meta:typeof PET_EV3!=="undefined"?PET_EV3:null};
 if(inv==="eggsEv2")return{inv:"eggsEv2",meta:typeof PET_EV2!=="undefined"?PET_EV2:null};
 if(inv==="eggsEv")return{inv:"eggsEv",meta:typeof PET_EV!=="undefined"?PET_EV:null};
 return null}
function admGrantEvNm(){const e=admGrantEvEgg();return e&&e.meta&&e.meta.nm?e.meta.nm:(e?"시즌 알":"사역마의 알")}
function admGrantInvNm(id){
 const it=typeof ITM!=="undefined"&&ITM.find(t=>t&&t[0]===id);if(it)return it[1];
 const mat=typeof MAT!=="undefined"&&MAT.find(t=>t&&t[0]===id);if(mat)return mat[1];
 if(typeof DLVM!=="undefined"&&DLVM[id])return DLVM[id][1];
 if(typeof DLVG!=="undefined"&&DLVG[id])return DLVG[id][1];
 const dm=typeof DLV_MAT!=="undefined"&&DLV_MAT.find(t=>t&&t[0]===id);if(dm)return dm[1];
 const dg=typeof DLV_GOODS!=="undefined"&&DLV_GOODS.find(t=>t&&t[0]===id);if(dg)return dg[1];
 return id
}
function admGrantTxt(r){const a=[];if(r.g)a.push("골드 +"+r.g);if(r.ex)a.push("경험치 +"+r.ex);if(r.m)a.push("마력석 +"+r.m);if(r.eggs)a.push("사역마의 알 +"+r.eggs);
 if(r.eggsEv)a.push(admGrantEvNm()+" +"+r.eggsEv);
 Object.entries(r.inv||{}).forEach(([id,n])=>{if(!(n>0))return;a.push(admGrantInvNm(id)+" +"+n)});
 return a.join(", ")||"없음"}
function admGrantApplyEv(ch,n){n=n|0;if(!(n>0)||!ch)return;const e=admGrantEvEgg();
 if(e&&e.inv==="eggsEv3"){ch.eggsEv3=(Number(ch.eggsEv3)||0)+n;return}
 if(e&&e.inv==="eggsEv2"){ch.eggsEv2=(Number(ch.eggsEv2)||0)+n;return}
 if(e&&e.inv==="eggsEv"){ch.eggsEv=(Number(ch.eggsEv)||0)+n;return}
 ch.eggs=(Number(ch.eggs)||0)+n}
function admGrantOnChar(ch,r){const prev=C;C=ch;try{
  if(typeof xpMigrate==="function")xpMigrate();
  /* 경험은 그대로 더하고, 레벨만 lvOf(LV_MAX 상한). 넘친 경험은 자르지 않는다. */
  if(r.ex){C.ex=(Number(C.ex)||0)+r.ex;C.lv=typeof lvOf==="function"?lvOf(C.ex):(C.lv||1);C.xv=3}
  if(r.g){C.gd=(Number(C.gd)||0)+r.g;C.stats=C.stats||{};C.stats.maxGold=Math.max(Number(C.stats.maxGold)||0,Number(C.gd)||0)}
  C.inv=C.inv||{};if(r.m)C.inv.mana=(Number(C.inv.mana)||0)+r.m;
  if(r.eggs)C.eggs=(Number(C.eggs)||0)+(r.eggs|0);if(r.eggsEv)admGrantApplyEv(C,r.eggsEv);
  Object.entries(r.inv||{}).forEach(([id,n])=>{n=n|0;if(!id||n<=0)return;C.inv[id]=(Number(C.inv[id])||0)+n});
  const txt=admGrantTxt(r);C.nt=Array.isArray(C.nt)?C.nt:[];C.nt.unshift({k:"gift",t:("운영자 보상: "+txt).slice(0,160),u:"",ts:Date.now(),r:false});
  try{if(typeof ntTrim==="function")ntTrim()}catch(e){}try{if(typeof eggFix==="function")eggFix()}catch(e){}
 }finally{C=prev}return ch}
/* 원격 지급용. 골드·알·가방은 increment. 캐릭터 통째 GET/PATCH 하지 않는다. */
function admGrantInc(n){return typeof apiInc==="function"?apiInc(n):{".sv":{"increment":Math.trunc(Number(n)||0)}}}
function admGrantPatchBody(r){const body={ts:Date.now(),sid:"admin-grant"};
 if(r.g)body["c/gd"]=admGrantInc(r.g);let eggs=r.eggs|0;
 if(r.eggsEv){const e=admGrantEvEgg();
  if(e&&e.inv==="eggsEv3")body["c/eggsEv3"]=admGrantInc(r.eggsEv|0);
  else if(e&&e.inv==="eggsEv2")body["c/eggsEv2"]=admGrantInc(r.eggsEv|0);
  else if(e&&e.inv==="eggsEv")body["c/eggsEv"]=admGrantInc(r.eggsEv|0);
  else eggs+=(r.eggsEv|0)}
 if(eggs)body["c/eggs"]=admGrantInc(eggs);
 if(r.m)body["c/inv/mana"]=admGrantInc(r.m);
 Object.entries(r.inv||{}).forEach(([id,n])=>{n=n|0;if(!id||n<=0)return;body["c/inv/"+id]=admGrantInc(n)});
 return body}
/* 등록자 UID 목록: Firestore accounts 컬렉션. 운영자 list 규칙이 필요하다(who 우회 없음). */
async function admGrantIds(){let ids=[];
 try{ids=await accIds()}catch(e){}
 return ids.filter(u=>/^[A-Za-z0-9]{8,128}$/.test(u))}
/* 전체 보상용. who.dm=1(휴면·화원)은 빼고, accounts 본문은 받지 않는다.
   휴면 UID 는 who 에서 dm==1 인 문서만 받는다.
   시즌 회귀(rstRun)는 admGrantIds 전체(휴면 포함)를 쓴다. */
async function admGrantActiveIds(){const ids=await admGrantIds();const dm={};
 const gone=typeof whoDmIds==="function"?await whoDmIds():[];
 (gone||[]).forEach(u=>{if(u)dm[u]=1});
 return ids.filter(u=>!dm[u])}
async function admGrantSave(uid,r){if(uid===UID&&C){admGrantOnChar(C,r);try{if(typeof titleState==="function")titleState()}catch(e){}try{save();await saveCloud(true)}catch(e){throw e||new Error("save")}return "self"}
 /* 존재만 확인(이름 칸). 본문 전체는 받지 않는다. */
 const nm=await accDoc("accounts/"+uid+"/c/n").get();if(!nm.exists||nm.data()==null||nm.data()==="")throw new Error("empty");
 const body=admGrantPatchBody(r);
 if(r.ex){let cur=0;try{const s=await accDoc("accounts/"+uid+"/c/ex").get();cur=Number(s.exists?s.data():0)||0}catch(e){}
  /* 경험은 increment, 레벨만 lvOf(만렙 상한). 넘친 경험 정리 없음. */
  const add=r.ex|0,next=Math.max(0,cur+add),lv=typeof lvOf==="function"?lvOf(next):1;
  if(add>0){body["c/ex"]=admGrantInc(add);body["prog/ex"]=admGrantInc(add)}
  body["c/lv"]=lv;body["c/xv"]=3;body["prog/lv"]=lv;body["prog/xv"]=3}
 const note={k:"gift",t:("운영자 보상: "+admGrantTxt(r)).slice(0,160),u:"",ts:Date.now(),r:false};
 try{const s=await accDoc("accounts/"+uid+"/c/nt").get();let nt=s.exists&&Array.isArray(s.data())?s.data().slice():[];
  nt.unshift(note);const max=typeof NT_MAX==="number"?NT_MAX:60;if(nt.length>max)nt=nt.slice(0,max);body["c/nt"]=nt}
 catch(e){body["c/nt"]=[note]}
 await accDoc("accounts/"+uid).patch(body);return "ok"}
async function admGrantRun(btn,msg,getR){if(!ADM[UID]||!XON()||!DB||!accFsReady())return;const r=getR();if(!r){msg.style.color="var(--bad)";msg.textContent="지급할 보상을 하나 이상 정해 줘.";return}
 const preview=admGrantTxt(r);const t=prompt("등록된 모든 캐릭터에 아래 보상을 지금 서버에 더한다. 접속 중이 아니어도 적용된다.\n\n"+preview+"\n\n계속하려면 '지급'이라고 입력해 줘.");
 if((t||"").trim()!=="지급"){msg.style.color="var(--mu)";msg.textContent="취소했다.";return}
 btn.disabled=true;msg.style.color="var(--mu)";msg.textContent="등록자를 모으는 중...";
 let ids=[];try{ids=await admGrantActiveIds()}catch(e){msg.style.color="var(--bad)";msg.textContent="등록자 목록을 읽지 못했다.";btn.disabled=false;return}
 if(!ids.length){msg.style.color="var(--bad)";msg.textContent="지급할 등록자가 없다.";btn.disabled=false;return}
 let at=0,ok=0,empty=0,fail=0;const total=ids.length;
 async function worker(){for(;;){const i=at++;if(i>=total)return;const uid=ids[i];if(i%6===0)msg.textContent="지급하는 중... "+i+" / "+total+" (성공 "+ok+", 실패 "+fail+")";
  try{await admGrantSave(uid,r);ok++}catch(e){String(e&&e.message||e)==="empty"?empty++:fail++}}}
 await Promise.all(Array.from({length:Math.min(6,total)},worker));
 msg.style.color="var(--mu)";msg.textContent="지급했다. 대상 "+total+"명(휴면 제외) · 성공 "+ok+"명"+(empty?" · 기록 없음 "+empty+"명":"")+(fail?" · 실패 "+fail+"명":"")+".";
 alertBox("🎁 전체 보상 지급","보상: "+preview+"\n\n"+msg.textContent+(fail?"\n\n실패한 계정은 데이터베이스 규칙(운영자 계정 읽기·쓰기)을 확인해 보자.":"")+"\n\n휴면(화원) 계정은 제외했다. 접속 중인 사람은 탭을 다시 보이거나 잠시 뒤 기록이 맞춰질 수 있다.");
 btn.disabled=false}
async function admGrantOne(btn,msg,getR,uidInp){if(!ADM[UID]||!XON()||!DB)return;const uid=String(uidInp&&uidInp.value||"").trim();
 if(!/^[A-Za-z0-9]{8,128}$/.test(uid)){msg.style.color="var(--bad)";msg.textContent="UID는 영문과 숫자 8자 이상이어야 한다.";return}
 const r=getR();if(!r){msg.style.color="var(--bad)";msg.textContent="지급할 보상을 하나 이상 정해 줘.";return}
 let name="";try{const s=await playersGet(uid);const n=s&&s.exists?s.data()&&s.data().n:null;if(typeof n==="string")name=n.replace(/👑/g,"").trim().slice(0,20)}catch(e){}
 const who=name?name+" ("+uid+")":uid,preview=admGrantTxt(r);
 const t=prompt(who+" 에게 아래 보상을 지금 서버에 더한다. 접속 중이 아니어도 적용된다.\n\n"+preview+"\n\n계속하려면 '지급'이라고 입력해 줘.");
 if((t||"").trim()!=="지급"){msg.style.color="var(--mu)";msg.textContent="취소했다.";return}
 btn.disabled=true;msg.style.color="var(--mu)";msg.textContent="지급하는 중이다...";
 try{await admGrantSave(uid,r);msg.style.color="var(--mu)";msg.textContent=who+" 에게 지급했다. "+preview;uidInp.value="";
  alertBox("🎁 개인 보상 지급",who+" 에게 지급했다.\n\n보상: "+preview+"\n\n접속 중이면 탭을 다시 보이거나 잠시 뒤 기록이 맞춰질 수 있다.")}
 catch(e){const c=String(e&&e.message||e);msg.style.color="var(--bad)";msg.textContent=c==="401"||c==="403"?"이 계정의 기록을 운영자가 직접 바꾸지 못했다. 데이터베이스 규칙에서 운영자의 계정 읽기와 쓰기가 열려 있는지 확인해야 한다.":c==="empty"?"그 UID의 캐릭터 기록을 찾지 못했다.":"저장하지 못했다. 인터넷 연결을 확인하고 다시 시도해 보자."}
 btn.disabled=false}
function admGrantRow(opts,aria){const row=elT("div","row");row.style.cssText="margin-top:6px;gap:6px;align-items:center";
 const sel=elT("select");sel.style.cssText="flex:1;min-width:0";sel.setAttribute("aria-label",aria);const z=elT("option");z.value="";z.textContent="(선택 안 함)";sel.appendChild(z);
 opts.forEach(([id,nm])=>{const o=elT("option");o.value=id;o.textContent=nm;sel.appendChild(o)});
 const qty=elT("input");qty.type="number";qty.min="0";qty.max="9999";qty.step="1";qty.value="0";qty.placeholder="개수";qty.setAttribute("aria-label",aria+" 개수");qty.style.cssText="width:88px;flex:0 0 auto";
 row.append(sel,qty);return{row,sel,qty}}
function admGrantFields(gc){const evNm=admGrantEvNm(),evOn=!!admGrantEvEgg();
 const mkNum=(label,aria)=>{const wrap=elT("label","");wrap.style.cssText="display:flex;align-items:center;gap:8px;margin-top:6px;font-size:.88rem;color:var(--mu)";
  const sp=elT("span","",label);sp.style.cssText="flex:0 0 7.5em";const inp=elT("input");inp.type="number";inp.min="0";inp.max="999999";inp.step="1";inp.value="0";inp.setAttribute("aria-label",aria);inp.style.cssText="flex:1;min-width:0";
  wrap.append(sp,inp);return{wrap,inp}};
 const gIn=mkNum("골드","지급 골드"),exIn=mkNum("경험치","지급 경험치"),mIn=mkNum("마력석","지급 마력석"),egIn=mkNum("사역마 알","지급 사역마 알"),evIn=mkNum(evOn?evNm:"시즌 알(종료→일반)", "지급 "+evNm);
 gc.append(gIn.wrap,exIn.wrap,mIn.wrap,egIn.wrap,evIn.wrap);
 const itBox=elT("div");itBox.style.marginTop="10px";itBox.appendChild(elT("p","hint","가방 아이템"));const itRows=[];
 const itOpts=(typeof ITM!=="undefined"?ITM:[]).filter(t=>t[0]!=="mana").map(t=>[t[0],t[1]]);
 const addIt=()=>{const x=admGrantRow(itOpts,"가방 아이템");itRows.push(x);itBox.appendChild(x.row)};addIt();
 const itAdd=elT("button","chip","아이템 칸 추가");itAdd.type="button";itAdd.style.cssText="margin-top:6px;padding:5px 12px;font-size:.8rem";itAdd.onclick=()=>addIt();itBox.appendChild(itAdd);gc.appendChild(itBox);
 const matBox=elT("div");matBox.style.marginTop="10px";matBox.appendChild(elT("p","hint","공방 재료·이벤트 아이템"));const matRows=[];
 const matOpts=(typeof MAT!=="undefined"?MAT:[]).map(t=>[t[0],t[1]]);
 const addMat=()=>{const x=admGrantRow(matOpts,"재료 아이템");matRows.push(x);matBox.appendChild(x.row)};if(matOpts.length){addMat();
  const matAdd=elT("button","chip","재료 칸 추가");matAdd.type="button";matAdd.style.cssText="margin-top:6px;padding:5px 12px;font-size:.8rem";matAdd.onclick=()=>addMat();matBox.appendChild(matAdd);gc.appendChild(matBox)}
 const dlvBox=elT("div");dlvBox.style.marginTop="10px";dlvBox.appendChild(elT("p","hint","납품 재료·가공품"));const dlvRows=[];
 const dlvOpts=[].concat(
  (typeof DLV_MAT!=="undefined"?DLV_MAT:[]).map(t=>[t[0],t[1]+" (재료)"]),
  (typeof DLV_GOODS!=="undefined"?DLV_GOODS:[]).map(t=>[t[0],t[1]+" (가공)"])
 );
 const addDlv=()=>{const x=admGrantRow(dlvOpts,"납품 아이템");dlvRows.push(x);dlvBox.appendChild(x.row)};if(dlvOpts.length){addDlv();
  const dlvAdd=elT("button","chip","납품 칸 추가");dlvAdd.type="button";dlvAdd.style.cssText="margin-top:6px;padding:5px 12px;font-size:.8rem";dlvAdd.onclick=()=>addDlv();dlvBox.appendChild(dlvAdd);gc.appendChild(dlvBox)}
 return()=>{const inv={};const take=(rows)=>{rows.forEach(({sel,qty})=>{const id=String(sel.value||"");const n=admGrantNum(qty.value,9999);if(!id||!n)return;inv[id]=(inv[id]||0)+n})};
  take(itRows);take(matRows);take(dlvRows);const r={g:admGrantNum(gIn.inp.value),ex:admGrantNum(exIn.inp.value),m:admGrantNum(mIn.inp.value),eggs:admGrantNum(egIn.inp.value,9999),eggsEv:admGrantNum(evIn.inp.value,9999),inv};
  if(!r.g&&!r.ex&&!r.m&&!r.eggs&&!r.eggsEv&&!Object.keys(inv).length)return null;return r}}
function drawAdmGrant(box){const evNm=admGrantEvNm(),evOn=!!admGrantEvEgg();
 const all=rstFoldCard("🎁 전체 보상 지급 (운영자 전용)","grant_all","adm-grant",false);
 all.box.append(elT("p","hint","accounts 에 캐릭터가 있는 등록자에게 보상을 바로 더한다. 휴면(화원)은 제외한다. 접속 여부와 상관없다. 알림함에도 '운영자 보상'이 남는다."),
  elT("p","hint","골드·경험치·마력석·사역마 알·"+(evOn?evNm:"시즌 알(기간 밖이면 일반 알)")+"·가방 아이템·공방 재료·납품 재료·가공품을 고르고 개수를 정한 뒤 지급한다. 시즌 알은 현 시점 eventLive 칸(eggsEv/eggsEv2/eggsEv3)으로 들어간다."));
 const getAll=admGrantFields(all.box);const gb=elT("button","btn","전체에게 지급"),gm=elT("p","msg","");gb.type="button";gb.style.marginTop="12px";gb.onclick=()=>admGrantRun(gb,gm,getAll);all.box.append(gb,gm);box.appendChild(all.c);
 const one=rstFoldCard("🎁 개인 보상 지급 (운영자 전용)","grant_one","adm-grant",false);
 one.box.append(elT("p","hint","UID 한 명의 캐릭터에만 보상을 더한다. 접속 중이 아니어도 서버 기록에 바로 반영된다. 보상 종류는 전체 지급과 같다."),
  elT("p","hint","골드·경험치·마력석·사역마 알·"+(evOn?evNm:"시즌 알(기간 밖이면 일반 알)")+"·가방 아이템·공방 재료·납품 재료·가공품을 고르고 개수를 정한 뒤, 대상 UID를 넣고 지급한다."));
 const urow=elT("div","row");urow.style.cssText="margin-top:8px;gap:6px";const uinp=elT("input");uinp.type="text";uinp.maxLength=128;uinp.placeholder="계정 UID";uinp.setAttribute("aria-label","보상 받을 계정 UID");uinp.autocomplete="off";uinp.spellcheck=false;uinp.style.flex="1";urow.appendChild(uinp);one.box.appendChild(urow);
 const getOne=admGrantFields(one.box);const pb=elT("button","btn","이 사람에게 지급"),pm=elT("p","msg","");pb.type="button";pb.style.marginTop="12px";pb.onclick=()=>admGrantOne(pb,pm,getOne,uinp);one.box.append(pb,pm);box.appendChild(one.c)}
(()=>{const t=$("#ntctog");if(t)t.onclick=()=>ntcListFold($("#ntcbox")&&$("#ntcbox").hidden);
 let v="1";try{v=localStorage.getItem("mgr_ntc_list")||"1"}catch(e){}if(v==="0")ntcListFold(false)})();
