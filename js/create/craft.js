/* 제작(공방). main.js 다음에 불러야 한다. 마을 하위 탭.
   화면은 html/create/craft.html, 탭은 html/home/main.html, 전환은 js/ui/nav.js 의 show 와 navGroup.
   재료와 제작법 숫자는 data/craft.js 에 있다. 캐릭터 제작은 js/create.js 와 html/create/create.html 이다.
   온라인 제작: 확정분 낙관 반영 → craft/go → Functions craftGo. 보너스·확정은 서버(LOCAL 만 클라 지급).
   출정(js/room.js 의 settle), 보스 레이드(js/boss.js)는 matGain 을 그대로 부른다. 장기 토벌·단서는 서버(functions/account/trip.js)가 굴린다. */
/* 마을 › 제작 하위 탭. 기본은 공방「제작」만.
   납품 탭·플래그·패널은 js/create/delivery.js 가 CRAFT_TABS 에 붙이고 craftTryShowDelivery 로 그린다. */
let craftTab="build";
const CRAFT_TABS=[["build","제작"]];
const craftTabKey=()=>craftTab==="delivery"?"delivery":"build";

function craftSetTab (k) {
   if (!CRAFT_TABS.some(t => t[0] === k)) return;
   if (craftTab === k) {
      if(typeof navSync==="function")navSync("craft",false);
      return
   }
   craftTab = k;
   try {
      localStorage.setItem("mgr_craft_tab",k)
   }catch (e) {}
   craft();
   if(typeof routeSync==="function")routeSync("craft",true)
}

/* 마을 서브바에 제작·납품이 상시 있다. 납품 등록 여부에 따라 숨김만 맞춘다. */
function drawCraftTabs () {
   const delOn=CRAFT_TABS.some(t=>t&&t[0]==="delivery");
   document.querySelectorAll('#nav .nav-sub button[data-cf]').forEach(b=>{
    if(b.dataset.cf==="delivery")b.hidden=!delOn;
    b.setAttribute("aria-pressed",craftTab===b.dataset.cf?"true":"false");
    b.removeAttribute("aria-expanded")
   });
}
let craftQ=1,craftBusy=false,craftGoBusy=false;
/* 계정 PATCH 에서 서버 권위 칸·제작 진행 중 칸을 뺀다.
   · c/ncN·c/ncD: 항상 제거. 권위는 craftGo·rfReset. 규칙도 .write:false(scripts/ncloth-rules-fragment.txt).
     서버 권위 플래그를 늘릴 때: 여기 + apiAccountWrite + applyPend + RTDB 규칙에 같은 칸을 추가.
   · craftGoBusy 중: 골드·가방·시즌·통계도 제거(서버 차감·지급과 레이스 방지). */
function craftStripPatch(body){if(!body)return body;Object.keys(body).forEach(k=>{
 if(k==="c/ncN"||k==="c/ncD")delete body[k];
 if(!craftGoBusy)return;
 if(k==="c/gd"||k==="craftpay"||k.indexOf("craftpay/")===0
  ||k.indexOf("c/inv/")===0||k==="c/stats"||k.indexOf("c/stats/")===0
  ||k.indexOf("c/scf/")===0)delete body[k]});return body}
const craftWhy={
 mat:"재료가 모자라다.",gold:"골드가 부족하다.",ws:"마을 공방 단계가 모자라다.",
 season:"이번 시즌에는 이미 만들었다.",cap:"계약의 촛불은 1개까지만 가질 수 있다.",
 ncloth:"오늘은 밤하늘천을 더 만들 수 없다. (하루 "+(typeof NCLOTH_DAY_MAX==="number"?NCLOTH_DAY_MAX:3)+"개)",
 acc:"계정을 찾지 못했다.",bad:"요청이 올바르지 않다.",dup:"이미 처리된 요청이다.",err:"서버에서 만들지 못했다."
};
/* 밤하늘천 일일 횟수(클라 거울).
   · 권위: accounts/.../c/ncN·c/ncD (서버). 증가=craftGo, 리셋=rfReset/ncloth-daily.
   · 표시만: ncD 가 오늘이 아니면 0으로 보이되 C.ncN 을 0으로 저장하지 않는다
     (예전 ncEnsure 가 C 를 고치면 saveCloud 가 서버 카운터를 덮을 수 있었음). */
function ncDay(){return typeof today==="function"?today():""}
function ncUsed(){
 if(!C)return 0;
 if(String(C.ncD||"")!==ncDay())return 0;
 return Math.max(0,Math.floor(Number(C.ncN)||0))
}
function ncMax(){return typeof NCLOTH_DAY_MAX==="number"?NCLOTH_DAY_MAX:3}
function ncLeft(){return Math.max(0,ncMax()-ncUsed())}
/* 로컬 C 만 올린다. 온라인 PATCH 로는 나가지 않는다(craftStripPatch·apiAccountWrite).
   · 온라인 낙관 UI: craftOptimistic → 실패 시 craftRestore, 성공 시 craftApplyLocal(서버 ncN).
   · LOCAL: doCraftLocal 이 카운터·가방을 로컬스토리지에만 반영. */
function ncBumpLocal(k){
 if(!C)return;
 const day=ncDay();
 if(String(C.ncD||"")!==day){C.ncD=day;C.ncN=0}
 C.ncN=Math.max(0,Math.floor(Number(C.ncN)||0))+Math.max(0,Math.floor(Number(k)||0))
}
/* done 대기: 300ms 폴링(초반 가속 없음). SSE live 안 씀. Firestore 이관 전. */
async function craftWait(path,ms){ms=ms||25000;const t0=Date.now();
 while(Date.now()-t0<ms){try{const s=await DB.doc(path).get(),v=s.exists?s.data():null;if(v&&v.done)return v}catch(e){}
  await new Promise(r=>setTimeout(r,300))}
 return null}
/* done 직후 계정 sync. accTs=서버가 accounts 에 쓴 ts(done.accTs).
   accSyncAfterServer: 워터마크 대기 → sync, 실패 시에만 accSeen=0. 대기 중 저장 잠금. */
async function craftSyncBg(after,accTs){
 if(typeof accSyncAfterServer==="function"){await accSyncAfterServer(accTs,after);return}
 try{if(typeof accSeen!=="undefined")accSeen=0;if(typeof accSyncIfNewer==="function")await accSyncIfNewer()}catch(e){}
 try{if(typeof after==="function")after()}catch(e){}}
function craftFail(msg){const mm=$("#cfmsg");if(mm){mm.style.color="var(--bad)";mm.textContent=msg||craftWhy.err}else if(typeof toast==="function")toast(msg||craftWhy.err)}
function craftBusyUI(){
 try{document.querySelectorAll("#cfl button.cf-r").forEach(b=>{b.disabled=true})}catch(e){}
 const mm=$("#cfmsg");if(mm){mm.style.color="var(--mu)";mm.textContent="만드는 중..."}}
/* 낙관·롤백용 스냅샷. 관련 inv·gd·scf·crafts 만. */
function craftSnap(r){if(!C||!r)return null;const inv={};Object.keys(r[3]||{}).forEach(id=>{inv[id]=cfHave(id)});inv[r[1]]=cfHave(r[1]);
 return{inv,gd:C.gd||0,scf:!!(C.scf&&C.scf[r[1]]),crafts:(C.stats&&C.stats.crafts)||0,out:r[1],ncN:C.ncN||0,ncD:C.ncD||""}}
function craftRestore(snap){if(!C||!snap)return;C.inv=C.inv||{};Object.keys(snap.inv||{}).forEach(id=>{C.inv[id]=snap.inv[id]});
 C.gd=snap.gd;C.scf=C.scf&&typeof C.scf==="object"?C.scf:{};if(snap.scf)C.scf[snap.out]=1;else delete C.scf[snap.out];
 C.stats=C.stats||{};C.stats.crafts=snap.crafts;
 if(snap.out==="ncloth"||snap.ncD!=null){C.ncN=Math.max(0,Math.floor(Number(snap.ncN)||0));C.ncD=snap.ncD||""}
 try{if(typeof accBase!=="undefined"&&accBase)accBase.gd=snap.gd}catch(e){}}
/* 확정분만 즉시 반영(보너스 미포함). 골드 낙관 시 accBase.gd 를 맞춰 dGd 이중 차감을 막는다. */
function craftOptimistic(r,k){if(!C||!r||k<1)return;C.inv=C.inv||{};C.stats=C.stats||{};
 const g=cfGold(r)*k,out=Math.max(0,Math.floor(Number(r[2])||0))*k;
 Object.entries(r[3]||{}).forEach(([id,n])=>{const need=Math.max(0,Math.floor(Number(n)||0))*k;if(need)C.inv[id]=Math.max(0,cfHave(id)-need)});
 if(g){C.gd=Math.max(0,(C.gd||0)-g);try{if(typeof accBase!=="undefined"&&accBase)accBase.gd=C.gd}catch(e){}}
 if(out)C.inv[r[1]]=cfHave(r[1])+out;
 if(cfSeason(r)){C.scf=C.scf&&typeof C.scf==="object"?C.scf:{};C.scf[r[1]]=1}
 if(r[1]==="ncloth")ncBumpLocal(k);
 C.stats.crafts=(C.stats.crafts||0)+k}
/* 스냅샷 복구 직후 서버 done 으로 확정. 골드는 res.gold 만큼 깎고 accBase 를 맞춤. */
function craftApplyLocal(r,res){if(!C||!r||!res||!res.ok)return;C.inv=C.inv||{};C.stats=C.stats||{};
 const kk=Math.max(0,Math.floor(Number(res.k)||0)),out=Math.max(0,Math.floor(Number(res.n)||0)),g=Math.max(0,Math.floor(Number(res.gold)||0));
 Object.entries(r[3]||{}).forEach(([id,n])=>{const need=Math.max(0,Math.floor(Number(n)||0))*kk;if(need)C.inv[id]=Math.max(0,cfHave(id)-need)});
 if(out)C.inv[r[1]]=cfHave(r[1])+out;
 if(g){C.gd=Math.max(0,(C.gd||0)-g);try{if(typeof accBase!=="undefined"&&accBase)accBase.gd=C.gd}catch(e){}}
 if(res.season){C.scf=C.scf&&typeof C.scf==="object"?C.scf:{};C.scf[r[1]]=1}
 if(r[1]==="ncloth"){
  if(res.ncN!=null){C.ncN=Math.max(0,Math.floor(Number(res.ncN)||0));C.ncD=String(res.ncD||ncDay())}
  else ncBumpLocal(kk);
 }
 if(kk)C.stats.crafts=(C.stats.crafts||0)+kk}

// 이름표: 공방 MAT → 납품 DLVM(d_*) → ITM. 마치 그룹 드롭 d_* 영수증용.
const cfName=id=>{const m=MATM[id];if(m)return m[2]+" "+m[1];if(typeof DLVM!=="undefined"&&DLVM[id])return(DLVM[id][2]?DLVM[id][2]+" ":"")+DLVM[id][1];const x=ITM.find(t=>t[0]===id);return x?x[1]:id};
// 화면용 이름: 도트 그림이 있으면 이모지 없이 이름만(그림을 따로 붙인다).
const cfNm=id=>{const m=MATM[id];if(m&&typeof ITEM_IMG!=="undefined"&&ITEM_IMG[id])return m[1];if(typeof DLVM!=="undefined"&&DLVM[id])return DLVM[id][1];return cfName(id)};
const cfHave=id=>((C.inv||{})[id]||0);

/* 개수 칸: 숫자면 그대로, [min,max]면 그 구간 균등(서버 functions/account/drops.js rollQty 와 같음). */
function matQty(n){if(Array.isArray(n)){const lo=Math.floor(Number(n[0])||1),hi=Math.floor(Number(n[1])||lo);if(hi<=lo)return Math.max(0,lo);return lo+Math.floor(Math.random()*(hi-lo+1))}return Math.max(0,Math.floor(Number(n)||0))}
/* 줄 id: 문자열 그대로, 배열이면 균등 1개. 서버 drops.matPick 과 맞춤. */
function matPick(id){if(!Array.isArray(id))return id;const list=id.filter(Boolean);if(!list.length)return"";return list[Math.floor(Math.random()*list.length)]||list[0]}
/* 그룹 배열을 개별 id 로 펼침. 서버 drops.matRowIds 와 맞춤. */
function matRowIds(row){if(!row||row[0]==null)return[];return Array.isArray(row[0])?row[0].filter(Boolean):[row[0]]}
/* 정기 출정 성공·실패에 쓸 MAT_DROP 표 목록. functions/account/drops.js marchDropTables 와 맞춘다.
   위험도 인덱스 d: 1→x_s1, 2→x_s2, 3→x_hi+x_s3, 4→x_hi+x_ab. 구 결과(d 없음)만 ab/rw 추정. */
function marchDropTables(r){if(!r)return[];if(!r.ok)return["x_fail"];let d=Number(r.d);if(!(d>=1&&d<=4)){if(r.ab)d=4;else{const rw=Number(r.rw)||1;d=rw>=1.4?3:rw>=1.2?2:1}}if(d>=4)return["x_ok","x_hi","x_ab"];if(d>=3)return["x_ok","x_hi","x_s3"];if(d>=2)return["x_ok","x_s2"];return["x_ok","x_s1"]}
/* 수집가 무작위 풀: 공방 MAT_DROP 만(그룹 flatten). 납품 d_* · PROD_MAT_DROP 제외. 서버 matPool 과 맞춤. */
function collectorMatIds(){const ids=[];if(typeof MAT_DROP!=="object")return ids;Object.keys(MAT_DROP).forEach(k=>{(MAT_DROP[k]||[]).forEach(r=>{matRowIds(r).forEach(id=>{if(id&&String(id).indexOf("d_")!==0&&ids.indexOf(id)<0)ids.push(id)})})});return ids}
/* 재료 얻기: MAT_DROP 표 이름 목록을 줄마다 굴린다. times 면 그 표를 반복(장기 토벌 시간마다).
   · 공방 m_*(꿈의 이슬 등): matPAdj(총·오브)·pMul(바람)·펫 mat·수집가·MAT_VIL 보정 대상.
   · 납품 전용 d_*: MAT_DROP 에 넣지 않는다. x_ok 때만 rollProdMats(고정 확률, 위 보정 없음).
   서버 rollMats + rollProdMats(xpay) 와 맞춤. C.inv 만 더하고 저장은 호출 쪽이 한다. */
function matGain(tables,times,pMul,pAdjOpt){if(!C)return "";C.inv=C.inv||{};const got={},bonus=MAT_VIL[C.v],adj=pAdjOpt!=null?Number(pAdjOpt):(typeof matPAdj==="function"?matPAdj():0),mul=Number(pMul)>0?Number(pMul):1;
 /* d_ 가 MAT_DROP 에 섞여 있어도 보정 경로에서 제외(납품 전용은 rollProdMats 만). */
 const skipD=id=>!id||String(id).indexOf("d_")==0;
 (tables||[]).filter(Boolean).forEach(k=>{const tb=MAT_DROP[k]||[];for(let i=0;i<(times||1);i++)tb.forEach(([id,n,p])=>{if(Math.random()<Math.max(0,Math.min(1,(p+adj)*mul))){const pick=matPick(id);if(pick&&!skipD(pick))got[pick]=(got[pick]||0)+matQty(n)}})});
 // 북극광 순록(기간 한정 사역마): 장기 토벌 시간마다 공방 재료 1개 더(MAT_DROP.lh_hr 만, d_* 없음)
 if(times&&(tables||[]).includes("lh_hr")&&typeof petEff==="function"){const pe=petEff("lhmat"),ids=(MAT_DROP.lh_hr||[]).map(x=>x[0]).filter(id=>!skipD(id));for(let i=0;i<times;i++)if(ids.length&&Math.random()<pe){const id=ids[Math.floor(Math.random()*ids.length)];got[id]=(got[id]||0)+1}}
 /* 펫 mat: 이번 MAT_DROP 표 후보만(공방). 납품 d_*·PROD_MAT_DROP 풀에 넣지 않는다. */
 if(typeof petEff==="function"){const mp=petEff("mat");if(mp>0){const ids=[];(tables||[]).filter(Boolean).forEach(k=>{(MAT_DROP[k]||[]).forEach(r=>{matRowIds(r).forEach(id=>{if(id&&!skipD(id)&&ids.indexOf(id)<0)ids.push(id)})})});if(ids.length&&Math.random()<mp){const id=ids[Math.floor(Math.random()*ids.length)];got[id]=(got[id]||0)+1}}}
 /* 납품 생활 재료(d_*): 마치 성공(x_ok)만. 오브·바람·펫 보정 없이 rollProdMats. */
 if((tables||[]).includes("x_ok")&&typeof rollProdMats==="function"){const prod=rollProdMats();Object.keys(prod).forEach(id=>{got[id]=(got[id]||0)+(Number(prod[id])||0)})}
 if(bonus&&got[bonus])got[bonus]++;
 const ks=Object.keys(got);if(!ks.length)return "";
 ks.forEach(id=>{C.inv[id]=(C.inv[id]||0)+got[id]});C.stats=C.stats||{};C.stats.mats=(C.stats.mats||0)+ks.reduce((s,id)=>s+got[id],0);
 return "공방 재료: "+ks.map(id=>cfName(id)+" +"+got[id]).join(", ")}

// 이 제작법으로 지금 몇 개까지 만들 수 있는지. 재료, 골드, 들고 있을 수 있는 수(계약의 촛불은 1개), 시즌 1회 제한을 모두 본다.
/* 제작 골드: 표(RCP) 정가만. 상점 pr(A마을·시장·사역마 shop·재해)과 무관. */
const cfGold=r=>Math.max(0,Math.floor(Number(r[4])||0));
const cfSeason=r=>!!(typeof CRAFT_SEASON!=="undefined"&&CRAFT_SEASON[r[1]]);
const cfSeasonDone=r=>cfSeason(r)&&!!((C.scf||{})[r[1]]);
const cfCap=r=>{if(cfSeason(r))return cfSeasonDone(r)?0:1;if(r[1]==="candle")return Math.max(0,1-cfHave("candle"));if(r[1]==="ncloth")return ncLeft();return 99};
function cfMax(r){let n=cfCap(r);Object.entries(r[3]).forEach(([id,k])=>{n=Math.min(n,Math.floor(cfHave(id)/k))});const g=cfGold(r);if(g)n=Math.min(n,Math.floor((C.gd||0)/g));return Math.max(0,n)}

/* 공방 단계(facLv workshop)용 sum 한 칸만. 마을 시설 전체 loadFac 는 하지 않는다. */
async function craftRead(){if(craftBusy||!C||!XON())return;craftBusy=true;try{if(typeof facTouchKey==="function")await facTouchKey("workshop")}catch(e){}finally{craftBusy=false}if(!$("#v-craft").hidden)craft()}
/* 재료 란 접기. 기본 펼침. "0" 이면 접힘(mgr_craft_mat). */
const craftMatOpen=()=>{try{return localStorage.getItem("mgr_craft_mat")!=="0"}catch(e){return true}};
function craftMatFold(open){const b=$("#cfmtog"),box=$("#cfmbox");if(!b||!box)return;box.hidden=!open;b.textContent=open?"접기 ▲":"펼치기 ▼";b.setAttribute("aria-expanded",open?"true":"false");try{localStorage.setItem("mgr_craft_mat",open?"1":"0")}catch(e){}}

function craft(msg){if(!C)return;C.inv=C.inv||{};
 /* 납품 스크립트가 없거나 꺼졌는데 delivery 에 남아 있으면 공방으로. */
 if(craftTab==="delivery"&&(typeof CRAFT_DELIVERY_ON==="undefined"||!CRAFT_DELIVERY_ON))craftTab="build"
 const fresh=$("#v-craft").hidden,again=!fresh,y=window.scrollY;show("craft");if(again)window.scrollTo(0,y);
 drawCraftTabs();
 /* 납품 패널은 delivery.js 의 craftTryShowDelivery 가 담당. true 면 공방 UI 를 그리지 않는다. */
 if(typeof craftTryShowDelivery==="function"&&craftTryShowDelivery(msg))return;
 const build=$("#cf-build"),delivery=$("#cf-delivery");
 if(build)build.hidden=false;if(delivery)delivery.hidden=true;
 const lv=facLv("workshop"),vb={B:"B마을 주민은 치유의 약초를 1개 더 얻는다.",C:"C마을 주민은 제작할 때 "+Math.round(CRAFT_C_BONUS*100)+"% 확률로 하나를 더 만든다.",D:"D마을 주민은 절망의 재를 1개 더 얻는다."}[C.v]||"";
 $("#cfh").textContent=(VL[C.v]?VL[C.v].n+" ":"")+"공방 "+lv+"단계. 마을 사람들이 공방을 지을수록 만들 수 있는 것이 늘어난다. "+vb;
 const mm=$("#cfmsg");mm.style.color="var(--mu)";mm.textContent=msg||"";if(msg&&again)toast(msg);
 {const t=$("#cfmtog");if(t&&!t._cfMatFold){t._cfMatFold=1;t.onclick=()=>craftMatFold(!!$("#cfmbox")&&!!$("#cfmbox").hidden)}}
 craftMatFold(craftMatOpen());
 // 가진 재료
 const ml=$("#cfm");ml.innerHTML="";MAT.forEach(m=>{const c=elT("button","chip cf-mat");c.type="button";c.title=m[3]+" 얻는 곳: "+m[4];c.onclick=()=>{mm.style.color="var(--mu)";mm.textContent=m[2]+" "+m[1]+": "+m[3]+" 얻는 곳: "+m[4]+"."};
  c.append(itIc(m[0],"sm")||elT("span","cf-ic",m[2]),elT("b",null,m[1]),elT("span","cf-n",String(cfHave(m[0]))));c.setAttribute("aria-label",m[1]+" "+cfHave(m[0])+"개. "+m[3]+" 얻는 곳: "+m[4]);ml.appendChild(c)});
 /* 제작 카드의 이름 위 그림. 아이템 id 파일(license.png 등)이 아니라 이 주소를 쓴다. */
const CF_ART={license:"/assets/items/they_look_very_polite.png",g4:"/assets/items/dream_music_box.png",prism:"/assets/items/elemental_prism.png",vtown:"/assets/items/move_to_other_town.png"};
function cfArt(id){const raw=CF_ART[id];if(!raw)return null;const src=typeof includeRoot==="function"?includeRoot(raw):raw;const i=document.createElement("img");i.src=src;i.alt="";i.width=32;i.height=32;i.decoding="async";i.className="it-ic lg";return i}
// 만들 수량
 const qb=$("#cfq");qb.innerHTML="";qb.appendChild(elT("span","shopq-l","만들 수량"));
 [1,5,10,99].forEach(n=>{const b=elT("button","chip",n===99?"최대":n+"개");b.type="button";b.setAttribute("aria-pressed",craftQ===n?"true":"false");b.onclick=()=>{craftQ=n;craft()};qb.appendChild(b)});
 // 제작법
 const rl=$("#cfl");rl.innerHTML="";RCP.forEach(r=>{const lock=lv<r[5],mx=lock?0:cfMax(r),k=Math.min(craftQ,mx),g=cfGold(r),b=document.createElement("button");b.type="button";b.className="chip sq cf-r"+(lock?" lock":"");
  const it=ITM.find(t=>t[0]===r[1]),ds=it?it[2]:(MATM[r[1]]||[])[3]||"";
  {const ic=cfArt(r[1])||itIc(r[1],"lg");if(ic)b.appendChild(ic)}b.appendChild(elT("b",null,(r[0]==="r_purify"?"정화 → ":"")+cfNm(r[1])+(r[2]>1?" ×"+r[2]:"")));b.appendChild(elT("small","item-feature",r[6]+" "+ds));
  const need=elT("small","cf-need");Object.entries(r[3]).forEach(([id,n])=>{const s=elT("span",cfHave(id)>=n?"ok":"no",cfNm(id)+" "+cfHave(id)+"/"+n);{const ic=itIc(id,"xs");if(ic)s.prepend(ic)}need.appendChild(s)});if(g)need.appendChild(elT("span",(C.gd||0)>=g?"ok":"no","골드 "+g));b.appendChild(need);
  const st=lock?"🔒 마을 공방 "+r[5]+"단계에 열린다":cfSeasonDone(r)?"이번 시간선에서는 이미 만들었다":mx<=0?(r[1]==="candle"&&cfHave("candle")>=1?"계약의 촛불은 1개까지만 가질 수 있다":r[1]==="ncloth"&&ncLeft()<=0?"오늘은 밤하늘천을 더 만들 수 없다. (하루 "+ncMax()+"개 · "+ncUsed()+"/"+ncMax()+")":"재료가 모자라다"):(r[1]==="ncloth"?"오늘 "+ncUsed()+"/"+ncMax()+" · 지금 "+mx+"개까지"+(k>1?" · "+k+"개 만들기":""):(cfSeason(r)?"시즌마다 1개 · 지금 만들 수 있다":"지금 "+mx+"개까지 만들 수 있다"+(k>1?" · "+k+"개 만들기":"")));
  b.appendChild(elT("small",null,st));b.appendChild(elT("small",null,"보유 "+cfHave(r[1])));
  b.setAttribute("aria-label",cfName(r[1])+" 만들기. "+st+". "+r[6]);b.disabled=lock||mx<=0||craftGoBusy;b.onclick=()=>doCraft(r[0]);rl.appendChild(b)});
 if(fresh)craftRead()}

/* LOCAL 전용: 클라가 재료·골드를 쓰고 결과물을 넣는다. 온라인은 doCraft → 서버. */
function doCraftLocal(r,k){
 C.inv=C.inv||{};C.stats=C.stats||{};const g=cfGold(r)*k,fields={};
 Object.entries(r[3]).forEach(([id,n])=>{C.inv[id]=cfHave(id)-n*k;fields["inv/"+id]=C.inv[id]});
 if(g){C.gd=(C.gd||0)-g;fields.gd=C.gd}
 let out=r[2]*k,extra=0,doje=0;if(C.v==="C"&&r[1]!=="candle"&&r[1]!=="ncloth")for(let i=0;i<k;i++)if(Math.random()<CRAFT_C_BONUS)extra+=r[2];if(traitIs(C,"apprentice")&&r[1]!=="candle"&&r[1]!=="ncloth"&&!cfSeason(r)){const dp=traitFx(C).craftDupP||.05;for(let i=0;i<k;i++)if(Math.random()<dp)doje+=1}if(r[1]==="candle"||r[1]==="ncloth"||cfSeason(r)){extra=0;doje=0}out+=extra+doje;
 C.inv[r[1]]=cfHave(r[1])+out;fields["inv/"+r[1]]=C.inv[r[1]];
 if(cfSeason(r)){C.scf=C.scf&&typeof C.scf==="object"?C.scf:{};C.scf[r[1]]=1;fields["scf/"+r[1]]=1}
 if(r[1]==="ncloth"){ncBumpLocal(k);fields.ncN=C.ncN;fields.ncD=C.ncD}
 if(ITM.some(t=>t[0]===r[1])&&dexAdd("it",r[1]))fields["dex/it/"+r[1]]=C.dex.it[r[1]];
 C.stats.crafts=(C.stats.crafts||0)+k;fields["stats/crafts"]=C.stats.crafts;
 /* LOCAL 만 여기로 온다. 온라인 ncN 은 apiAccountWrite 가 보내지 않는다. */
 apiAccountWrite(fields).catch(()=>{try{save()}catch(e){}});titleState();checkTitles();
 craft("🔨 "+cfName(r[1])+" "+out+"개를 만들었다."+(extra?" (C마을의 솜씨로 "+extra+"개 더!)":"")+(doje?" (도제: "+doje+"개 더!)":"")+(g?" (골드 "+g+")":"")+(cfSeason(r)?" (시즌 1회)":"")+(r[1]==="ncloth"?" (오늘 "+C.ncN+"/"+ncMax()+")":""))}

/* 만들기: 확정분 낙관 반영 → craftGo 대기 → 성공 시 스냅샷+서버 결과로 보정, 실패 시 롤백. sync 는 백그라운드. */
async function doCraft(rid){const r=RCP.find(x=>x[0]===rid);if(!r||!C||craftGoBusy)return;if(facLv("workshop")<r[5])return;if(cfSeasonDone(r))return;const k=Math.min(craftQ,cfMax(r));if(k<=0)return;
 if(typeof LOCAL!=="undefined"&&LOCAL){doCraftLocal(r,k);return}
 if(!AUTH||!AUTH.uid||!DB||typeof XON==="function"&&!XON()){craftFail("온라인에서만 만들 수 있다.");return}
 craftGoBusy=true;
 const snap=craftSnap(r);
 craftOptimistic(r,k);
 try{craft();craftBusyUI()}catch(e){craftBusyUI()}
 const reqId="r"+Date.now().toString(36)+Math.floor(Math.random()*1e4).toString(36);
 const path="craft/go/"+AUTH.uid+"/"+reqId;
 let doneMsg="",failMsg="",accTs=0;
 try{
  try{if(typeof loadingShow==="function")loadingShow("뚝딱뚝딱 물건을 만드는 중...")}catch(e){}
  await DB.doc(path).set({rid:r[0],k,ts:Date.now()});
  const res=await craftWait(path,25000);
  if(!res||!res.done){craftRestore(snap);failMsg="서버 응답이 늦다. 잠시 뒤 다시 시도해 보자.";return}
  if(!res.ok){craftRestore(snap);failMsg=craftWhy[res.why]||craftWhy.err;return}
  if(res.why==="dup"){craftRestore(snap);failMsg=craftWhy.dup;return}
  craftRestore(snap);craftApplyLocal(r,res);
  /* 성공 시 서버 계정 ts 워터마크. 없(구 배포)면 SyncBg 가 강제 sync. */
  accTs=Math.floor(Number(res.accTs)||0);
  const out=Math.max(0,Math.floor(Number(res.n)||0)),extra=Math.max(0,Math.floor(Number(res.extra)||0)),doje=Math.max(0,Math.floor(Number(res.doje)||0)),g=Math.max(0,Math.floor(Number(res.gold)||0));
  try{if(typeof MATM!=="undefined"&&MATM[r[1]])dexAdd("mat",r[1]);else if(ITM.some(t=>t[0]===r[1]))dexAdd("it",r[1])}catch(e){}
  doneMsg="🔨 "+cfName(r[1])+" "+out+"개를 만들었다."+(extra?" (C마을의 솜씨로 "+extra+"개 더!)":"")+(doje?" (도제: "+doje+"개 더!)":"")+(g?" (골드 "+g+")":"")+(res.season?" (시즌 1회)":"");
 }catch(e){craftRestore(snap);failMsg=craftWhy.err}
 finally{
  try{if(typeof loadingHide==="function")loadingHide()}catch(e){}
  craftGoBusy=false;
  try{
   if(doneMsg)craft(doneMsg);
   else{craft();if(failMsg)craftFail(failMsg)}
  }catch(e){}
  /* hold 를 SyncBg 첫 줄에서 잡은 뒤 saveCloud — 덮어쓰기 레이스 방지. */
  craftSyncBg(()=>{
   if(!doneMsg)return;
   try{if(typeof titleState==="function")titleState()}catch(e){}
   try{if(typeof checkTitles==="function")checkTitles()}catch(e){}
  },accTs);
  try{if(typeof savePending!=="undefined"&&savePending&&typeof saveCloud==="function")saveCloud()}catch(e){}
 }}

/* 속성의 프리즘: 가방에서 '사용'을 누르면 아래 상자가 열린다. 바꿀 속성(가진 것)과 새 속성(아직 없는 것)을 고르고 확인하면 바뀐다.
   가진 속성 칩은 C.a 저장 순서(맨 앞 = 대표 속성). 대표 속성을 바꾸면 새 속성이 그 자리를 이어받는다. 아직 없는 속성은 AT 표 순서.
   준비해 둔 마법은 속성이 맞을 때만 쓰이므로(armedSk), 사라진 속성의 마법은 저절로 쓰이지 않는다. 숫자는 data/game.js 의 PRISM_DZ. */
let prismOn=false,prismPick=null;
function prismBox(){const box=elT("div","card prism-box"),own=C.a||[],owned=own.map(a=>AT.find(t=>t[0]===a)).filter(Boolean),free=AT.filter(t=>!own.includes(t[0]));
 if(prismPick==null&&own.length===1)prismPick={from:own[0],to:null};prismPick=prismPick||{from:null,to:null};
 const chipRow=(list,key)=>{const r=elT("div","row");list.forEach(t=>{const b=elT("button","chip",t[0]);b.type="button";b.style.setProperty("--c",t[1]);b.title=t[2];b.setAttribute("aria-pressed",prismPick[key]===t[0]?"true":"false");b.onclick=()=>{prismPick[key]=t[0];bag()};r.appendChild(b)});return r};
 box.appendChild(elT("p","hint","바꿀 속성"));
 box.appendChild(chipRow(owned,"from"));
 box.appendChild(elT("p","hint","새 속성"));box.appendChild(chipRow(free,"to"));
 const to=AT.find(t=>t[0]===prismPick.to);if(to)box.appendChild(elT("p","hint",to[0]+" 속성: "+to[2]+" · 마법 「"+((SK[to[0]]||{}).nm||"")+"」"));
 const ok=!!prismPick.from&&!!prismPick.to,b=elT("button","btn"+(ok?"":" g"),ok?"「"+prismPick.from+"」을(를) 「"+prismPick.to+"」(으)로 바꾼다":"두 속성을 모두 골라야 한다");b.type="button";b.disabled=!ok;b.onclick=prismUse;box.appendChild(b);return box}
function prismUse(){const p=prismPick||{},own=C.a||[];if(!p.from||!p.to||!own.includes(p.from)||own.includes(p.to)||!AT.some(t=>t[0]===p.to))return;
 if((C.inv.prism||0)<1)return;if(C.fall){bag("타락한 동안에는 프리즘이 빛을 굴절시키지 못한다.");$("#bgm").style.color="var(--bad)";return}
 if(!confirm("속성 「"+p.from+"」을(를) 「"+p.to+"」(으)로 바꿀까?\n\n· 「"+p.from+"」의 효과와 마법은 사라진다\n· 되돌릴 수 없다 (다시 바꾸려면 프리즘이 하나 더 필요하다)\n· 절망도가 "+PRISM_DZ+" 오른다"))return;
 C.inv=C.inv||{};C.inv.prism=(C.inv.prism||0)-1;C.a=own.map(a=>a===p.from?p.to:a);C.stats=C.stats||{};C.stats.attrChanges=(C.stats.attrChanges||0)+1;prismOn=false;prismPick=null;titleState();
 try{if(typeof dexSkAttr==="function"&&dexSkAttr(p.to))note("dex","도감에 새 마법이 기록되었다: "+((SK[p.to]||{}).nm||p.to))}catch(e){}
 const dz0=C.dz||0;note("quest","속성의 프리즘: 속성이 「"+p.from+"」에서 「"+p.to+"」(으)로 바뀌었다.");gain(0,PRISM_DZ);
 /* 공방·변광석과 같이 바뀐 칸만 바로 PATCH. 일반 saveCloud(600ms·accSync)만 타면 속성 a 가 서버 옛값으로 돌아갈 수 있다. */
 const fields={a:C.a.slice(),"inv/prism":C.inv.prism||0,"stats/attrChanges":C.stats.attrChanges,dz:C.dz};
 if(C.stats.maxDespair!=null)fields["stats/maxDespair"]=C.stats.maxDespair;
 if(C.edge!=null)fields.edge=C.edge;
 if(C.stats.reachedZero)fields["stats/reachedZero"]=1;
 if(C.stats.edgeHope)fields["stats/edgeHope"]=1;
 const sk=typeof SK!=="undefined"&&SK[p.to];if(sk&&C.dex&&C.dex.sk&&C.dex.sk[sk.id])fields["dex/sk/"+sk.id]=C.dex.sk[sk.id];
 if(C.fall){fields.fall=C.fall;if(C.fallT)fields.fallT=C.fallT;if(C.stats.falls!=null)fields["stats/falls"]=C.stats.falls}
 if(typeof apiAccountWrite==="function")apiAccountWrite(fields).catch(()=>{try{save()}catch(e){}});else save();
 regPlayer();checkTitles();
 const up=Math.max(0,(C.dz||0)-dz0),t=AT.find(x=>x[0]===p.to);alertBox("✦ 속성의 프리즘","프리즘을 들어 올리자 계약의 빛이 갈라졌다.\n"+p.from+"의 힘이 스러지고, "+p.to+"의 힘이 몸에 스며든다.\n\n「"+p.from+"」 → 「"+p.to+"」\n"+(t?t[2]:"")+"\n\n대가로 절망도가 "+up+" 올랐다.");bag()}

/* 마을 이동권: 가방에서 '사용'을 누르면 아래 상자가 열린다. A·B·C·D 중 지금과 다른 마을을 고르고 확인하면 C.v 만 바꾼다(players·who PATCH).
   시설 기여(vfac/vfactop)는 이관하지 않는다 — 옛 마을 합계·순위에 그대로 남고, 내 C.fc 는 비워 새 마을에 자동 반영되지 않게 한다.
   시설 일일 플래그(flags.flag)·등대(C.wf)는 그대로. 타락 중에는 쓸 수 없다. */
let vtownOn=false,vtownPick=null,vtownBusy=false;
function vtownBox(){const box=elT("div","card prism-box"),cur=C.v,opts=Object.keys(VL).filter(k=>k!==cur);
 box.appendChild(elT("p","hint","지금 마을: "+((VL[cur]||{}).n||cur||"없음")));
 /* 타락·마인이면 마을 고르기 없이 안내만. vtownUse 의 C.fall 검사는 그대로 둔다. */
 if(C.fall){const p=elT("p","hint",(C.fall.w?"절망의 마인인":"타락한")+" 동안에는 마을 이동이 불가능하다. 이 마을의 마기안들이 이동을 막고 있다.");p.style.color="var(--bad)";box.appendChild(p);return box}
 box.appendChild(elT("p","hint","옮길 마을"));
 const row=elT("div","row");opts.forEach(k=>{const v=VL[k],b=elT("button","chip",v?v.n:k);b.type="button";b.title=v?v.d:k;b.setAttribute("aria-pressed",vtownPick===k?"true":"false");b.onclick=()=>{vtownPick=k;bag()};row.appendChild(b)});box.appendChild(row);
 if(vtownPick&&VL[vtownPick])box.appendChild(elT("p","hint",VL[vtownPick].n+": "+VL[vtownPick].d));
 const ok=!!vtownPick&&!!VL[vtownPick]&&vtownPick!==cur&&!vtownBusy,b=elT("button","btn"+(ok?"":" g"),vtownBusy?"옮기는 중…":ok?(VL[cur]?VL[cur].n:cur)+" → "+VL[vtownPick].n:"옮길 마을을 골라야 한다");b.type="button";b.disabled=!ok;b.onclick=()=>vtownUse();box.appendChild(b);return box}
async function vtownUse(){const to=vtownPick,from=C.v;if(vtownBusy||!to||!VL[to]||to===from)return;
 if((C.inv.vtown||0)<1)return;if(C.fall){bag("타락한 동안에는 마을을 떠날 수 없다.");$("#bgm").style.color="var(--bad)";return}
 if(!confirm((VL[from]?VL[from].n:from)+"에서 "+VL[to].n+"(으)로 옮길까?\n\n· 소속만 바뀐다\n· 시설 기여·순위는 옛 마을에 남는다(새 마을로는 옮기지 않는다)\n· 오늘 시설 이용 기록은 그대로다\n· 되돌리려면 이동권이 하나 더 필요하다"))return;
 vtownBusy=true;try{if(typeof bag==="function")bag()}catch(e){}
 C.inv.vtown--;C.v=to;C.fc={};C.stats=C.stats||{};C.stats.townMoves=(C.stats.townMoves||0)+1;C.stats.vSeen=C.stats.vSeen&&typeof C.stats.vSeen==="object"&&!Array.isArray(C.stats.vSeen)?C.stats.vSeen:{};if(from&&VL[from])C.stats.vSeen[from]=1;C.stats.vSeen[to]=1;vtownOn=false;vtownPick=null;titleState();
 /* 화면 캐시만 비운다. vfac/vfactop 서버 칸은 건드리지 않는다. */
 try{if(typeof facFly==="object"&&facFly)Object.keys(FAC_KEY||{}).forEach(k=>{delete facFly[from+"/"+k];delete facFly[to+"/"+k]});if(typeof facSrv==="object"&&facSrv)Object.keys(FAC_KEY||{}).forEach(k=>{delete facSrv[from+"/"+k];delete facSrv[to+"/"+k]});if(typeof facVill!=="undefined")facVill="";if(typeof vfacReady==="object"&&vfacReady){delete vfacReady[from];delete vfacReady[to]};if(typeof scoreSig!=="undefined")scoreSig=""}catch(e){}
 note("quest","마을 이동권: "+(VL[from]?VL[from].n:from)+"에서 "+VL[to].n+"(으)로 옮겼다.");save();regPlayer();try{if(typeof pubScore==="function")pubScore()}catch(e){}checkTitles();
 vtownBusy=false;
 alertBox("🏘 마을 이동권","잉크가 마르고 각오가 굳었다.\n\n"+(VL[from]?VL[from].n:from)+" → "+VL[to].n+"\n"+VL[to].d+"\n\n시설 기여는 옛 마을에 남았다.\n당신은 떠났다.");
 if(typeof facTouchKey==="function")facTouchKey("workshop").catch(()=>{});
 if(typeof hub==="function")hub();else bag()}

/* 공방 탭만 복원. 납품 선택 복원은 delivery.js. */
(()=>{try{
 const s=localStorage.getItem("mgr_craft_tab");
 if(s==="build")craftTab="build";
}catch(e){}})();
