/* 이벤트 보스 로직. 인수인계: data/event/HANDOFF.md
   데이터: common.js EBOSS_FORM + pack.js boss.list → EBOSS. 테마(list)만 pack.
   화면 html/act/ord.html · 탭 ord.js. 패턴 시각 js/boss.js bpAt.
   합계가 있으면 피해·남은 횟수는 저장 전에 먼저 그린다. 서버 거절 시 표시만 되돌린다. */
let ebTimer=null;
let ebLast=[];
let ebBusy = false;
let ebListed="";

function ebOf (off = 0) {
   const d = new Date();
   d.setDate(d.getDate() - (off || 0));
   const list = (EBOSS && EBOSS.list) || [];
   const def = list.length ? list[dayN(d) % list.length] : ["이벤트 보스","보스 목록을 불러오지 못했다. pack.js · seasons.js 로드를 확인하자.","빛"];
   return{
      id: "e-"+ymd(d), def, nm : EBOSS.nm,until : EBOSS.until
   }
}

function ebDay () {
   const id = ebOf().id;
   
   if (!C.eb || C.eb.d !== today()) {
      C.eb = {d: today(), id, n: 0};
   } else if (C.eb.id !== id) {
      C.eb.id = id;
      C.eb.n = 0
   }
}

function ebHpEst () {
   return bossHpEst("e")
}

function ebHp (list) {
   const id = ebOf().id, snap = typeof bossSnap !== "undefined" ? bossSnap[id] : null;
   if (snap && Number(snap.hp0) > 0) return Math.round(Number(snap.hp0));
   const withHp = (list || []).filter(v => v && v.u && Number(v.hp0) > 0);
   return withHp.length ? Math.round(Number(bFirst(withHp).hp0)) : ebHpEst()
}

function ebDead (list) {
   return list.length > 0 && (list.some(v=> v && v.x) || sumHits(list) >= ebHp(list))
}

function ebMatName (id) {
   const m = typeof MATM !== "undefined" && MATM[id];
   return m ? m[2] + " " + m[1] : id
}

function ebDropTxt () {
   const bits = (EBOSS.drop || []).map(([id, n])=>ebMatName(id) + " "+n);
   if (typeof clpOn === "function" && clpOn() && CLP.drop && CLP.drop.eb)bits.push(CLP.ic + " " + CLP.nm+" "+CLP.drop.eb);
   return bits.join(", ")
}

function ebGrant () {
   C.inv = C.inv || {};
   const bits = [];
   (EBOSS.drop||[]).forEach(([id,n]) => {
      const c = Math.max(0, Number(n) || 0);
      if (!id || !c) return;
      C.inv[id] = (C.inv[id] || 0) + c;
      bits.push(ebMatName(id) + " +"+c)
   });

   if (typeof clpGain === "function") {
      const cp = clpGain("eb");
      if (cp) bits.push(cp)
      }
   return bits.join(", ")
}

function ebNext(now){const end=bpEnd(now),d=new Date(now),cut=new Date(d.getFullYear(),d.getMonth(),d.getDate(),d.getHours()>=12?24:12).getTime();return Math.min(end,cut)}
function eboss(){show("ord");const m=$("#ebm");if(m){m.textContent="";m.style.color=""} if(!C)return;ebDay();if(typeof clueDraw==="function")clueDraw();if(typeof clpDraw==="function")clpDraw(true);
 if(!DB){drawEboss([]);if(m){m.style.color="var(--mu)";m.textContent="이벤트 보스를 쓸 수 없다."}return}
 drawEboss(null);loadEboss()}
function ebMerge(list){const rows=(list||[]).filter(v=>v&&v.u),mine=(ebLast||[]).find(v=>v&&v.u===UID);if(!mine)return rows;const srv=rows.find(v=>v.u===UID);if(srv&&Number(srv.d)>=Number(mine.d))return rows;return bossMinePatch(rows,mine)}
function ebSide(){if($("#v-ord").hidden||!C)return;if(typeof clpWatchStart==="function")clpWatchStart();if(typeof clpLoad==="function"&&!clpAt)clpLoad();ebClaimOld()}
async function loadEboss(){if(!C||!DB||$("#v-ord").hidden||ebBusy)return;ebBusy=true;let sided=false;const b=ebOf();
 const side=()=>{if(sided||$("#v-ord").hidden||!C)return;sided=true;ebSide()};
 try{
   let meta = null;
   try {
      const ms = await DB.doc(typeof bossHpPath==="function"?bossHpPath(b.id):"wboss/"+b.id+"/_hp").get();
      meta = ms.exists ? ms.data() : null
   } catch (e) {

   }

   if ($("#v-ord").hidden || !C || ebOf().id !== b.id) return;
   
   if (meta && Number(meta.hp0) > 0) {
      const prev = bossSnap[b.id];
      
      bossSnap[b.id] = {hp0 : Number(meta.hp0), sum : Math.max(Number(meta.sum)||0,prev&&Number(prev.sum)||0),n:Math.max(Number(meta.n)||0,prev&&Number(prev.n)||0),x:meta.x||(prev&&prev.x)||null};drawEboss(ebListed===b.id&&ebLast.length?ebLast:[])}
  else drawEboss(ebListed===b.id?ebLast:[]);
  side();
  let list=[];try{list=await bossList(b)}catch(e){}
  if($("#v-ord").hidden||!C||ebOf().id!==b.id)return;list=ebMerge(list);const hp=ebHp(list);if(hp>0)bossMetaNote(b.id,list,hp);ebListed=b.id;drawEboss(list)}
 finally{ebBusy=false;side()}}
function drawEboss(list){const box=$("#ebl");if(!box||!C)return;ebDay();const b=ebOf(),def=b.def||["이벤트 보스","",""];box.innerHTML="";
 const c=elT("div","card boss-card e");box.appendChild(c);
 if(list==null){c.append(elT("p","boss-tag",b.nm+" · "+b.until),elT("h2","",def[0]),elT("p","hint","처치 여부와 공격 기록을 불러오는 중..."));return}
 ebLast=list;const info=bossBar(b.id,list,()=>ebHp(list)),dead=info.dead,mx=info.mx,hp=info.hp;
 const rank=list.slice().sort((a,x)=>(x.d||0)-(a.d||0)),mine=list.find(v=>v.u===UID),weak=(C.a||[]).includes(def[2]);
 c.append(elT("p","boss-tag",b.nm+" · "+b.until),elT("h2","",def[0]),elT("p","hint",def[1]),elT("p","boss-weak"+(weak?" on":""),"약점: "+def[2]+" 속성"+(weak?" · 내 속성이라 피해 30% 증가!":"")));
 const bar=elT("div","bar"),fill=elT("i");fill.style.width=(mx?hp/mx*100:0)+"%";bar.appendChild(fill);c.append(bar,elT("p","hint","HP "+hp+" / "+mx+" · 참가자 "+info.n+"명"));
 c.appendChild(elT("p","","내 피해 "+(mine?Number(mine.d)||0:0)+(mine?" ("+(rank.indexOf(mine)+1)+"위)":" (아직 참가하지 않았다)")));
 if(rank.length){const ol=elT("ol","boss-rank");rank.slice(0,5).forEach(v=>{const li=elT("li",v.u===UID?"me":"",cn(v.u,v.n)+" · 피해 "+(Number(v.d)||0)+" ("+(Number(v.c)||0)+"회)");ol.appendChild(li)});c.appendChild(ol)}
 if(dead){c.appendChild(elT("p","boss-dead","처치 완료!"));const got=C.ebc&&C.ebc[b.id],joined=C.ebp&&C.ebp[b.id];
  if(joined){const bt=elT("button","btn",got?"토벌 보상을 받았다":"토벌 보상 받기");bt.type="button";bt.disabled=!!got;bt.onclick=async()=>{bt.disabled=true;const r=await ebClaim(b);const m=$("#ebm");m.style.color="var(--mu)";m.textContent=r?b.nm+" 토벌 보상: "+ebRwTxt(r):(got?"이미 받은 보상이다.":"보상을 받지 못했다.");drawEboss(ebLast)};c.appendChild(bt)}
  else c.appendChild(elT("p","hint","이번 보스에는 참가하지 않아 토벌 보상이 없다."));
  c.appendChild(elT("p","boss-info","토벌 보상: "+rwTxt(EBOSS.kill)+", "+ebDropTxt()+", 피해 1위는 마력석 +"+EBOSS.mvp+" 추가"));return}
 const now=Date.now(),seed=bossOf("d").id,pt=bpAt(seed,now),nx=bpAt(seed,ebNext(now)),pb=elT("div","bp-box");
 pb.append(elT("p","bp-now",pt.ic+" "+pt.nm),elT("p","bp-ds",pt.ds),elT("p","bp-next",hm(ebNext(now))+"까지 · 다음: "+nx.ic+" "+nx.nm));c.appendChild(pb);
 clearTimeout(ebTimer);ebTimer=setTimeout(()=>{if(!$("#v-ord").hidden){if(typeof ord==="function")ord();else eboss()}},ebNext(now)-now+800);
 const left=EBOSS.t-(C.eb.n||0),off=!!C.fall||C.dz>=90||left<=0||!!ebHit.busy;
 c.appendChild(elT("p","bp-left",C.fall?"타락 중에는 싸울 수 없다":C.dz>=90?"절망도가 너무 높아 싸울 수 없다":left<=0?"오늘 공격 횟수를 다 썼다":"대응을 골라 공격한다 · 오늘 "+left+"/"+EBOSS.t+"번 남음"));
 const row=elT("div","bp-acts");Object.keys(BA).forEach(a=>{const x=BA[a],bt=elT("button","btn"+(a==="str"?"":" g"),x.ic+" "+x.nm);bt.type="button";bt.disabled=off||!DB;bt.onclick=()=>ebHit(bt,a);row.appendChild(bt)});c.appendChild(row);
 const wait = !!DB&&bossTopN == null && !list.length;
 c.appendChild(elT("p","boss-info","공격 1번: 골드 +"+EBOSS.hit+", 절망도 +"+EBOSS.dz+"(🛡 방어 태세면 0) · 토벌 보상: "+rwTxt(EBOSS.kill)+", "+ebDropTxt()))}
/* ebHit.busy: 읽기·쓰기·보상 처리가 끝날 때까지 잠근다.
   예전에는 set 직후 busy 를 풀어, 스킬 처리·_hp 대기 중에 한 번 더 눌려 횟수(c)가 올라가는 일이 있었다.
   횟수(C.eb.n)는 set 전에 올린다. set 실패 시 bossHitApplied 로 재확인:
   미적용이면 횟수·스냅·통계를 되돌리고, 들어갔거나 확인 불가면 유지(이중 타격 방지). */
/* TODO(고쳐야 할 것 같음 · 코드만 읽고 판단, 재현은 안 함): 자정을 넘기면 전날 횟수가 다음 날에 붙을 수 있다.
   · 자정 직전에 누른 공격의 응답이 자정 뒤에 오면, ebDay 가 n 을 0 으로 비운 뒤에도 아래 Math.max(C.eb.n, holdN) 이 전날 횟수를 다시 적는다.
   · 저장(accDiff)과 미전송분 복원(applyPend)이 c/eb/n 만 따로 다뤄, 다른 기기가 바꾼 날짜(c/eb/d)에 전날 횟수가 붙을 수 있다.
   고칠 때는 보스 레이드와 같은 방식으로: js/boss.js hitBoss 의 wbPut · js/main.js accDiff·applyPend·wbMerge 참고. */
async function ebHit(bt,act){act=BA[act]?act:"str";const b=ebOf(),m=$("#ebm");ebDay();if(ebHit.busy)return;if(C.fall||C.dz>=90||C.eb.n>=EBOSS.t)return;ebHit.busy=true;if(bt)bt.disabled=true;
 const seed=bossOf("d").id,pt=bpAt(seed,Date.now()),ef=bpEff(pt,act),good=pt.best===act,id=b.id;
 let holdN=null;
 try{let meta=bossSnap[id]&&Number(bossSnap[id].hp0)>0?bossSnap[id]:null,mine=(ebLast||[]).find(v=>v&&v.u===UID)||null;
  if(!meta){const read=await bossHitRead(id);meta=read.meta;if(!mine)mine=read.mine;
   if(!meta){let list=null,failed=false;try{list=await bossList(b)}catch(e){failed=true;list=(ebLast||[]).slice()}if(failed&&!list.length)throw new Error("timeout");if(!list.some(v=>Number(v&&v.hp0)>0))await bossTopPw();const hpSeed=ebHp(list);if(!(hpSeed>0))throw new Error("timeout");bossMetaNote(id,list,hpSeed);meta=bossSnap[id];if(!mine)mine=list.find(v=>v&&v.u===UID)||null}}
  const hp0=Number(meta&&meta.hp0)||0,sum=Number(meta&&meta.sum)||0;
  if(!hp0)throw new Error("timeout");
  if((meta&&meta.x)||sum>=hp0){m.style.color="var(--mu)";m.textContent="이미 쓰러진 보스다.";drawEboss(ebLast);return}
  const weak=(C.a||[]).includes(b.def[2]);
  const d=calcBossDamage(pw(),ef[0],weak,_attrs().includes("불"),((VL[C.v]||{}).bd||1),petEff("boss"));
  const mineRec=typeof bossMineFresh==="function"?await bossMineFresh(id,mine):(mine||{});
  const rec={u:UID,n:nmOf(),d:(Number(mineRec.d)||0)+d,p:Number(mineRec.p)||pw(),c:(Number(mineRec.c)||0)+1,ts:Date.now(),t0:Number(mineRec.t0)||Date.now(),hp0};if(mineRec.x||sum+d>=hp0)rec.x=1;
  const back={n:C.eb.n,hits:C.stats.ebHits||0,boss:C.stats.bossHits||0,read:C.stats.ebRead||0,ebp:Object.assign({},C.ebp||{}),snap:bossSnap[id]?Object.assign({},bossSnap[id]):null,list:(ebLast||[]).slice()};
  const prev=bossSnap[id]||{hp0,sum,n:0};bossSnap[id]={hp0,sum:sum+d,n:(Number(prev.n)||0)+(!mineRec.u?1:0),x:prev.x||rec.x||null};
  holdN=back.n+1;C.eb.n=holdN;C.ebp=keepIds(C.ebp,b.id);titleState();C.stats.ebHits=(C.stats.ebHits||0)+1;C.stats.bossHits=(C.stats.bossHits||0)+1;if(good)C.stats.ebRead=(C.stats.ebRead||0)+1;
  const dz=ef[2]?0:EBOSS.dz+ef[1];
  const say=good?(act==="def"?" 반격을 막고 되받아쳤다!":act==="weak"?" 모인 마력을 꿰뚫었다! 약점 적중!":" 빈틈에 강타가 꽂혔다!"):act==="str"&&pt.id==="charge"?" 돌진에 반격당했다!":act==="weak"?" 약점을 찾지 못했다.":act==="def"?" 조심스럽게 싸웠다.":"";
  m.style.color="var(--mu)";m.textContent=BA[act].ic+" "+BA[act].nm+" → "+pt.ic+" "+pt.nm+":"+say+" "+b.def[0]+"에게 "+d+"의 피해"+(weak?" (약점 속성!)":"")+". 골드 +"+EBOSS.hit+", 절망도 +"+dz+"."+(sum+d>=hp0?" 보스를 쓰러뜨렸다! 토벌 보상을 받자.":"");
  drawEboss(bossMinePatch(back.list,rec));
  try{await DB.doc("wboss/"+id+"/"+UID).set(rec)}
  catch(e){const st=typeof bossHitApplied==="function"?await bossHitApplied(id,rec):"unknown";
   if(st==="miss"){
    /* 진짜 미적용: 낙관적 횟수·통계·스냅을 되돌린다. */
    holdN=null;C.eb.n=back.n;C.stats.ebHits=back.hits;C.stats.bossHits=back.boss;C.stats.ebRead=back.read;C.ebp=back.ebp;
    if(back.snap)bossSnap[id]=back.snap;else delete bossSnap[id];
    m.style.color="var(--bad)";m.textContent=typeof bossWhy==="function"?bossWhy(e):"공격하지 못했다. 잠시 뒤에 다시 눌러 보자.";drawEboss(back.list);return}
   /* applied·unknown: 횟수 유지. applied 는 아래 성공 처리로 이어간다. */
   C.eb.n=Math.max(Number(C.eb.n)||0,holdN);
   if(st==="unknown"){m.style.color="var(--bad)";m.textContent=typeof bossWhy==="function"?bossWhy(e):"공격하지 못했다. 잠시 뒤에 다시 눌러 보자.";return}}
  C.eb.n=Math.max(Number(C.eb.n)||0,holdN);
  if(typeof gsAdd==="function")gsAdd("boss"); /* 협회 시즌 목표(js/guild/season.js) */
  /* 위에서 이미 sum·n 을 +d 로 올려 두었다. bossMetaAdd 를 또 부르면 같은 타격이 두 번 쌓인다.
     서버 _hp 는 Functions(bossHitHp)가 더하므로, 여기서는 pull 로만 맞춘다. */
  try{const mta=await bossMetaPull(id,4,150);if(!mta)void bossMetaPull(id,8,300)}catch(e){}
  C.gd=(C.gd||0)+EBOSS.hit;titleState();try{if(dz)gain(0,dz);else save()}catch(e){}checkTitles();if(!$("#v-ord").hidden)drawEboss(ebLast)}
 catch(e){m.style.color="var(--bad)";m.textContent=typeof bossWhy==="function"?bossWhy(e):"공격하지 못했다. 잠시 뒤에 다시 눌러 보자.";drawEboss(ebLast)}
 finally{if(holdN!=null)C.eb.n=Math.max(Number(C.eb.n)||0,holdN);ebHit.busy=false;if(typeof $==="function"&&$("#v-ord")&&!$("#v-ord").hidden)drawEboss(ebLast)}}
function ebRwTxt(r){return [rwTxt(r.r),r.drop].filter(Boolean).join(", ")+(r.mvp?" (피해 1위 보너스 포함!)":"")}
async function ebClaim(b){if(!C.ebp||!C.ebp[b.id]||(C.ebc&&C.ebc[b.id]))return null;let list=[];try{list=await bossList(b)}catch(e){return null}
 if(!ebDead(list))return null;const top=list.slice().sort((a,x)=>(x.d||0)-(a.d||0))[0],mvp=!!top&&top.u===UID,r={g:EBOSS.kill.g,m:EBOSS.kill.m+(mvp?EBOSS.mvp:0)};
 if(C.ebc&&C.ebc[b.id])return null;C.ebc=keepIds(C.ebc,b.id);giveRw(r);const drop=ebGrant();
 note("boss",b.nm+" "+b.def[0]+" 토벌 보상: "+[rwTxt(r),drop].filter(Boolean).join(", ")+(mvp?" (피해 1위)":""));
 titleState();C.stats.ebKills=(C.stats.ebKills||0)+1;if(mvp)C.stats.ebMvp=(C.stats.ebMvp||0)+1;save();checkTitles();return{r,mvp,drop}}
async function ebClaimOld(){if(!C||!DB)return;const b=ebOf(1);if(!(C.ebp&&C.ebp[b.id])||(C.ebc&&C.ebc[b.id]))return;const r=await ebClaim(b);if(!r||$("#v-ord").hidden)return;const m=$("#ebm");m.style.color="var(--mu)";m.textContent="어제 "+b.def[0]+" 토벌 보상: "+ebRwTxt(r)}
