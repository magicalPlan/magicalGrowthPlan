/* 마을 화면. main.js 와 js/trial.js 다음에 불러야 한다. 다른 화면이 hub, pmCleanup 을 그대로 부른다.
   마을을 그릴 때는 공개 카드(players)를 다시 쓰지 않는다. 카드는 프로필·기여·타락처럼 내용이 바뀔 때 쓴다.
   로그인한 뒤 마을을 열 때와, 출정·장기 토벌에서 마을로 돌아올 때 계정 ts·본문을 맞춘 뒤 prog 를 본문에 맞춘다.
   경험치는 큰 값이 아니라 더 새 계정 ts 의 본문을 따른다. */
function hubLv(){return C&&C.xv>=2?lvOf(C.ex||0):(C&&C.lv)||1}
/* 허브 전투력: 합계 pw() 옆에 임시 전투력 증가량을 괄호로 표시한다. */
function paintPw(){if(!C||$("#v-hub").hidden)return;const lv=hubLv(),keep=C.lv;if(C.xv>=2)C.lv=lv;const n=pw(),t=typeof pwExtraTxt==="function"?pwExtraTxt():"";C.lv=keep;
 const pwEl=$("#hcpw");if(pwEl)pwEl.textContent=String(n);const xEl=$("#hcpwx");if(xEl){xEl.textContent=t;xEl.hidden=!t}}
/* 만렙(LV_MAX)이면 경험 바를 가득·「MAX」로 표시. 경험 수치 자체는 자르지 않는다. */
function paintLv(){if(!C||$("#v-hub").hidden)return;const lv=hubLv(),max=typeof lvMaxed==="function"&&lvMaxed(lv),into=Math.max(0,(Number(C.ex)||0)-xpAt(lv)),nx=xpNeed(lv);
 const a=$("#hclv");if(a)a.textContent=String(lv);const bar=$("#hcxb");if(bar)bar.style.width=max?"100%":Math.min(100,into/nx*100)+"%";const tx=$("#hcxt");if(tx)tx.textContent=max?"MAX":into+" / "+nx;
 paintPw();paintRep()}
/* 절망도 숫자(0~100대): 항상 3칸. 모자란 뒤는 nbsp. */
function hcNum3(n){const s=String(Math.max(0,Math.round(Number(n)||0)));return s.length>=3?s:s+"\u00A0".repeat(3-s.length)}
/* 평판(C.rp). 경험치처럼 칸 진행 into/nx. 뱃지(hcrpg)만 레벨. 만렙이면 바 가득·「MAX」. */
function paintRep(){if(!C||$("#v-hub").hidden)return;const xp=typeof repXp==="function"?repXp():Math.max(0,Number(C.rp)||0),lv=typeof repLvOf==="function"?repLvOf(xp):0,max=typeof repMaxed==="function"&&repMaxed(lv),nx=typeof repNeed==="function"?repNeed():100,into=typeof repInto==="function"?repInto(xp):(xp%nx);
 const a=$("#hcrpg");if(a)a.textContent=String(lv);const bar=$("#hcrpb");if(bar)bar.style.width=max?"100%":Math.min(100,into/nx*100)+"%";const tx=$("#hcrpt");if(tx)tx.textContent=max?"MAX":into+" / "+nx}
let progBusy=false,progAgain=false;
async function readProg(){if(!C||!AUTH.uid||LOCAL||!DB)return;if(progBusy){progAgain=true;return}progBusy=true;
 try{do{progAgain=false;if(savePending&&typeof saveCloud==="function"){try{await saveCloud(true)}catch(e){}}if(savePending)break;
  /* 계정 ts 가 더 새면 본문(경험·골드)을 먼저 맞춘다. prog 는 거울이라 큰 값으로 끌어올리지 않는다. */
  if(typeof accSyncIfNewer==="function"){try{await accSyncIfNewer()}catch(e){}}if(savePending)break;
  let p=null;try{const s=await DB.doc("accounts/"+UID+"/prog").get();p=s.exists?s.data():null}catch(e){break}if(savePending)break;
  const ex0=C.ex,lv0=C.lv,xv0=C.xv;xpMigrate();C.lv=lvOf(C.ex||0);C.xv=3;
  const needProg=!p||p.ex==null||Number(p.ex)!==Number(C.ex)||(Number(p.lv)||0)!==(C.lv||1)||(Number(p.xv)||0)!==3;
  if(C.ex!==ex0||C.lv!==lv0||C.xv!==xv0)save();
  else if(needProg){try{await DB.doc("accounts/"+UID).patch({"prog/lv":C.lv||1,"prog/ex":C.ex||0,"prog/xv":3,ts:Date.now(),sid:MY_SID})}catch(e){}}}while(progAgain)}
 finally{progBusy=false}if(!$("#v-hub").hidden){pmCleanup();paintLv()}}
function pmCleanup(){if(!C)return;xpMigrate();if(C.pl==null&&!C.pmx)return;if(C.pmx>0){C.ex=(C.ex||0)+C.pmx;C.lv=lvOf(C.ex)}["pl","plt","pmk","pmc","pmx"].forEach(k=>delete C[k]);save()}
function hub(){if(C)xpMigrate();try{if(typeof fallCheck==="function")fallCheck()}catch(e){}const fresh=$("#v-hub").hidden,online=!!(C&&AUTH.uid&&!LOCAL&&DB);show("hub");if(!fresh||!online)pmCleanup();setTimeout(checkComp,800);setTimeout(checkGrant,900);titleProgress();const v=VL[C.v],ac=AT.find(a=>a[0]===C.a[0])[1];$("#hc").style.setProperty("--c",ac);
 const tt=titleById(C.ti),wn=C.wp>=0?WP[C.wp][0]+(wlv(C.wp)?" +"+wlv(C.wp):""):"없음",cell=(k,x)=>"<div><small>"+k+"</small><b>"+x+"</b></div>",lv=hubLv(),lvKeep=C.lv;if(C.xv>=2)C.lv=lv;const power=pw(),pwX=typeof pwExtraTxt==="function"?pwExtraTxt():"";if(C.xv>=2)C.lv=lvKeep;const max=typeof lvMaxed==="function"&&lvMaxed(lv),into=Math.max(0,(Number(C.ex)||0)-xpAt(lv)),nx=xpNeed(lv);
 const rpx=typeof repXp==="function"?repXp():Math.max(0,Number(C.rp)||0),rpl=typeof repLvOf==="function"?repLvOf(rpx):0,rpMax=typeof repMaxed==="function"&&repMaxed(rpl),rpn=typeof repNeed==="function"?repNeed():100,rpi=typeof repInto==="function"?repInto(rpx):(rpx%rpn);
 $("#hc").innerHTML="<div class='hc-top'>"+(C.img?"<img class='av' alt='프로필 이미지' src='"+C.img+"'>":"<div class='av hc-noimg' aria-hidden='true'>"+esc(String(C.n).slice(0,1))+"</div>")+"<div class='hc-id'><h2>"+esc(cn(UID,C.n))+"</h2><p>"+v.n+" · "+C.a.join("·")+"</p>"+(tt?"<p class='hc-ti'>✦ "+tt[1]+"</p>":"")+"</div><div class='hc-badges'><span class='hc-grade' title='등급'>"+C.g+"</span><span class='hc-rep-g' id='hcrpg' title='평판'>"+rpl+"</span></div></div>"
  +"<div class='hc-grid'>"+cell("레벨","<span id='hclv'>"+lv+"</span>")+cell("토벌",C.cl+"회")+cell("전투력","<span id='hcpw'>"+power+"</span><span id='hcpwx' class='hc-pw-x'"+(pwX?"":" hidden")+">"+pwX+"</span>")+cell("골드",C.gd||0)+cell("무기",wn)+cell("특성",C.t)+"</div>"+(petCur()?"<p class='hc-pet'>"+PETS[petCur().sp][2]+" "+PETS[petCur().sp][1]+" "+esc(petCur().nm)+" · 친밀도 "+petLv(petCur())+"단계</p>":"")
  +"<div class='hc-xp"+(C.fall||scarLeft()>0?" scar":"")+"'><small>경험치</small><div class='bar'><i id='hcxb' style='width:"+(max?"100":Math.min(100,into/nx*100))+"%'></i></div><b id='hcxt'>"+(max?"MAX":into+" / "+nx)+"</b></div>"+(C.fall?"<p class='hc-next' style='color:#ff8da0'>타락 중에는 경험치를 얻을 수 없다.</p>":scarLeft()>0?"<p class='hc-next' style='color:#ff8da0'>타락의 후유증: 얻는 경험치 절반 (약 "+Math.ceil(scarLeft()/60000)+"분 남음)</p>":"")+"<div class='hc-rep'><small>평판</small><div class='bar'><i id='hcrpb' style='width:"+(rpMax?"100":Math.min(100,rpi/rpn*100))+"%'></i></div><b id='hcrpt'>"+(rpMax?"MAX":rpi+" / "+rpn)+"</b></div><div class='hc-dz'><small>절망도</small><div class='bar' style='--dz-floor:"+dzFloorToday()+"%'><i style='width:"+C.dz+"%'></i></div><b>"+hcNum3(C.dz)+"</b></div><div class='hc-heal'><p class='hc-next' id='hcnext'>"+healTxt()+"</p><button type='button' class='chip hc-htog' id='hctog' aria-pressed='"+(C.healOff?"false":"true")+"'>자연 회복 "+(C.healOff?"꺼짐":"켜짐")+"</button></div>"
  +((()=>{const a=ITM.filter(x=>USE[x[0]]&&armed(x[0])).map(x=>x[1]).concat(Object.keys(SKID).filter(armedSk).map(id=>SKID[id].nm));return a.length?"<p class='hc-arm'>준비: "+a.join(", ")+"</p>":""})())+"<details class='hc-more'><summary>속성 · 특성 · 캐릭터 설정 자세히</summary><dl class='kv'><dt>속성</dt><dd>"+C.a.map(a=>{const x=AT.find(t=>t[0]===a);return a+"<small style='display:block;color:var(--mu)'>"+(x?x[2]:"")+"</small>"}).join("")+"</dd><dt>특성</dt><dd>"+C.t+"<small style='display:block;color:var(--mu)'>"+(TD[C.t]||"")+"</small></dd><dt>마을</dt><dd>"+v.d+"</dd></dl></details>";
 /* 허브 아바타는 서버 mid 캐시로 덮지 않는다. C.img 를 그대로 쓰고 data-u 만 붙인다. */
 {const hav=$("#hc img.av");if(hav&&UID){hav.dataset.u=UID;hav.dataset.pts=String(Date.now())}}
 {const ht=$("#hctog");if(ht)ht.onclick=healToggle}const pr2=pfRows(C.pf);if(pr2){pr2.style.marginTop="10px";$("#hc .hc-more").appendChild(pr2)}if(typeof relRows==="function"){const rr=relRows(C.rel);if(rr){rr.style.marginTop="10px";$("#hc .hc-more").appendChild(rr)}}
 const fb=$("#fbar");fb.innerHTML="";if(C.fall||C.dz>=90){const d=document.createElement("div"),b=document.createElement("b"),p=document.createElement("span");d.className="fallbar"+(C.fall?"":" warn");
  b.textContent=C.fall?"타락":"타락 직전";p.textContent=C.fall?"절망에 삼켜져 마수가 되었다. 친구들이 맞서 쓰러뜨려 주면 원래 모습으로 돌아온다.":"절망도가 "+C.dz+"이다. 100이 되면 타락한다. 공명이나 선물로 절망도를 낮추자.";d.append(b,p);
  if(C.fall){const g=document.createElement("button");g.type="button";g.className="btn";g.textContent="나의 그림자 보기";g.onclick=()=>openRaid(UID);d.appendChild(g)}fb.appendChild(d)}
 if(C.du&&!C.du.fin&&!unDu)duWatch();
 $("#hm").textContent="";drawDQ();drawTut();updNav();hubPortal();
 /* 타락 명단과 포탈 인원을 먼저 읽는다. 그 답이 온 뒤에 출정·시설·재해·선물 연결을 연다. */
 const hubTop=Promise.all([Promise.resolve(typeof drawRaids==="function"?drawRaids():null),Promise.resolve(typeof pTick==="function"?pTick():null)].map(p=>Promise.resolve(p).catch(()=>{})));
 hubBoss();hubFac();hubDis();disAlert();hubLH();
 hubTop.then(()=>{if($("#v-hub").hidden)return;if(typeof xRejoin==="function")xRejoin();checkRaid();sweepRooms();hubGuard(fresh);onlineOnce();if(typeof disPullNow==="function")disPullNow(false);
 if(fresh){const afterFac=()=>{if($("#v-hub").hidden)return;hubFac();disCheck();hubDis()};if(typeof facHubOpen==="function"&&!facHubOpen())afterFac();else loadFac().then(afterFac)}
 /* 받은 선물함. TODO(선물 LEGACY 제거) 후 applyGift 는 ginWatch 만 하면 된다. */
 if(fresh&&typeof applyGift==="function")applyGift();if(fresh&&online&&typeof checkNtin==="function")checkNtin();if(fresh&&online)readProg()})}

// 장기 토벌 칸 열고 닫기. 닫아도 제목 옆에 진행 상황(토벌 중·귀환)이 보인다. 이 기기에서 마지막 상태를 기억한다.
function lhFold(open){const b=$("#lhtog"),box=$("#hlh");if(!b||!box)return;box.hidden=!open;b.textContent=open?"접기 ▲":"펼치기 ▼";b.setAttribute("aria-expanded",open?"true":"false");try{localStorage.setItem("mgr_lhopen",open?"1":"0")}catch(e){}}
$("#lhtog").onclick=()=>lhFold($("#hlh").hidden);
(()=>{let v="1";try{v=localStorage.getItem("mgr_lhopen")||"1"}catch(e){}if(v==="0")lhFold(false)})();
