/* 재계약 시험. 계약 화면(#b-trial) 도전 버튼과 여왕의 시련 화면.
   main.js 다음에 불러야 한다. 계약·마을이 trLeft, trLeftTxt, need 를 그대로 부른다. */
/* 재계약 시험은 도전한 순간부터 TRIAL_CD(12시간)가 지나야 다시 볼 수 있다(성공, 실패 상관없이).
   예전에는 24시간이었다. 그 기준으로 12시간보다 많이 남은 사람은 12시간으로 맞춘다.
   12시간보다 짧게 남은 사람은 그 시간을 유지한다. C.tr12 가 있으면 이미 맞춘 것이므로 다시 건드리지 않는다.
   표시 없이 매번 예전 24시간으로 계산하면, 새로 시작한 시험도 마을을 열 때마다 12시간으로 늘어난다.
   대기 시각은 기기 시계가 아니라 서버 보정 시각(trNow)으로 잰다. 기기 시계를 앞당겨 대기를 건너뛰는 타임 슬립을 막는다.
   온라인에서는 서버 시각을 받아 온 뒤에만 도전·시작·보상을 진행한다. 받아 오지 못하면 기기 시계로 대신하지 않고 멈춘다.
   기기 시계는 서버 없이 도는 로컬에서만 쓴다.
   C.trT 는 이 시험을 시작한 시각, C.trW 는 마지막 층 보상을 받은 시각. 여러 창이면 보상 직전에 서버 기록과 비교해, 먼저 저장된 쪽만 등급·속성을 받는다. */
const trOnline=()=>!!(AUTH&&AUTH.uid&&!LOCAL&&typeof accFsReady==="function"&&accFsReady());
/* 받아 온 서버 시각(srv)과 그때의 경과 시간(mono)·기기 시각(wall). 이후 시각은 경과 시간으로 더해,
   맞춘 뒤 기기 시계를 바꿔도 흔들리지 않는다. */
let trClk=null,trClkJob=null;
const TR_CLK_TTL=5*60000,TR_CLK_DRIFT=2000;
const trMono=()=>typeof performance!=="undefined"&&performance.now?performance.now():Date.now();
const trClkOn=()=>!!(trClk&&trClk.uid===UID);
/* 쿨다운 판정·기록에 쓰는 지금 시각. 온라인에서 아직 못 받았을 때의 srvNow 는 버튼 표시용이고, 판정은 trClock 성공 뒤에만 한다. */
const trNow=()=>trOnline()?(trClkOn()?Math.round(trClk.srv+(trMono()-trClk.mono)):(typeof srvNow==="function"?srvNow():Date.now())):Date.now();
/* 받아 둔 시각을 다시 써도 되는지. 오래됐거나, 잠자기·시계 변경으로 기기 시각과 경과 시간이 어긋나면 새로 받는다. */
function trClkFresh(){
   if(!trClkOn())return false;
   const m=trMono()-trClk.mono,w=Date.now()-trClk.wall;
   return m>=0&&m<TR_CLK_TTL&&Math.abs(w-m)<TR_CLK_DRIFT
}
async function trClkFetch(){
   const uid=UID,path="wboss/clk/"+uid;
   const a=trMono();
   await apiPut(path,{t:{".sv":"timestamp"}});
   const b=trMono();
   const v=Number(((await apiGet(path)).data()||{}).t);
   if(!(v>0)||b-a>=5000||uid!==UID)return false;
   const now=trMono();
   trClk={uid,srv:v+(now-(a+b)/2),mono:now,wall:Date.now()};
   try{SKEW=Math.round(trClk.srv-trClk.wall);skewOk=true}catch(e){}
   return true
}
/* 서버 시각을 준비한다. 온라인에서 준비하지 못하면 false. */
async function trClock(){
   if(!trOnline())return true;
   if(trClkFresh())return true;
   if(typeof XON!=="function"||!XON()||!UID||typeof apiPut!=="function")return false;
   if(!trClkJob)trClkJob=trClkFetch().catch(()=>false).finally(()=>{trClkJob=null});
   return await trClkJob
}
/* C.rcp = renew_contract_pendulum(왕명의 펜듈럼).
   · 가방 사용(js/bag/bag.js): S등급 + 속성 TRIAL_ATTR_MAX(3) 미만. 세 개 이상이면 사용 불가.
   · can 예외: 등급·레벨·토벌·쿨 무시(타락만 막음).
   · 수명: 성공·실패(탈락·타락)에서 끄고, 나가기·시작 전에는 유지.
   · 성공 보상: 새 속성 확률 TRIAL_ATTR_P(.15), 왕명의 펜듈럼이면 TRIAL_ATTR_P_RCP(.5).
     계약의 가호면 +0.10(%p). 뽑는 방식(없는 속성 균등)은 동일.
     보유 속성이 TRIAL_ATTR_MAX(3) 이상이면 속성 획득 로직을 타지 않는다. 획득에 실패해도 전투력은 오르지 않는다. */
const TRIAL_CD_OLD=24*3600000;
function trClamp () {
   if (!C || C.tr12) return;
   /* 온라인인데 아직 서버 시각을 한 번도 안 맞췄으면 이관을 미룬다. 계약 화면이 trClock 뒤에 버튼을 다시 그린다. */
   if (trOnline()&&!trClkOn()) return;
   if (C.trT) {
      const now = trNow()
      const oldLeft = TRIAL_CD_OLD - (now - (Number(C.trT) || 0));
      if (oldLeft > 0) {
         const want = Math.min(oldLeft,TRIAL_CD);
         C.trT = now - (TRIAL_CD-want)
      }
   }
   C.tr12 = 1;
   if (typeof save==="function") save()
}

const trLeft = () => {
   trClamp();
   return Math.max(0, TRIAL_CD - (trNow() - (Number(C.trT) || 0)))
};

const trCdTxt = () => Math.round(TRIAL_CD/3600000) + "시간";
const trLeftTxt=()=>{const h=Math.ceil(trLeft()/3600000);return h>=24?Math.floor(h/24)+"일"+(h%24?" "+h%24+"시간":""):h+"시간"};
const trPend=()=>!!(C&&C.rcp)&&((Array.isArray(C.a)?C.a:[]).length<(typeof TRIAL_ATTR_MAX==="number"?TRIAL_ATTR_MAX:3));
// 재계약 시험 도전 조건: 등급이 오를수록 필요한 레벨과 토벌 횟수가 늘어난다. 숫자만 고치면 바뀐다.
const need=()=>({lv:Math.max(1,6+4*gi()),cl:Math.max(1,3+2*gi())});
/* 타락만 막는다. C.rcp 이면 최고 등급·레벨·토벌·쿨을 넘긴다. */
function trCan(){if(!C||C.fall)return false;if(trPend())return true;const lv=typeof hubLv==="function"?hubLv():(C.lv||1),n=need(),gMax=typeof giMax==="function"?giMax():5;return gi()<gMax&&lv>=n.lv&&(C.cl||0)>=n.cl&&trLeft()<=0}

let T = null;
const trGoal = () => 31 + gi() * 22 + T.f*4+(T.f + 1 === T.n ? 12 : 0);

/* 계약 화면의 재계약 시험 버튼 글·활성. html/pact/pact.html 의 #b-trial. */
function trBtnPaint (bt) {
   if (!bt || !C || typeof need !== "function") return;
   const lv = typeof hubLv === "function" ? hubLv() : (C.lv || 1)
   const n = need()
   const ok = lv >= n.lv && (C.cl || 0) >= n.cl
   const cd = trLeft() > 0
   const pend = trPend()
   const can = trCan();
   const gMax = typeof giMax === "function" ? giMax() : 5;
   
   bt.disabled = !can;
   bt.textContent=C.fall ? "재계약 시험 (타락 중에는 할 수 없다)" : pend ? "재계약 시험 도전" : gi() >= gMax ? "재계약 시험 (최고 등급)" : !ok ? "재계약 시험 (레벨 "+n.lv+", 토벌 "+n.cl+"회 필요)":cd?"재계약 시험 (약 "+trLeftTxt()+" 뒤에 다시 볼 수 있다)":"재계약 시험 도전"
}

/* 도전 전 경고 창. 공용 alertBox 모양을 빌린다. 도전하면 true, 취소·Esc 면 false. */
let trAskOn=false;
function trAsk(){
   if(trAskOn)return Promise.resolve(false);
   trAskOn=true;
   const box=elT("div","ovl ovl-dask"),card=elT("div","card alert-card");
   const h=elT("h2","","시련장으로 향하는\n포탈이 열렸다");h.id="tr-ask-t";
   const p=elT("p","","시험을 시작한 뒤 다른 메뉴로 이동하거나 새로고침하면\n이번 시험은 끝나고, 다시 돌아올 수 없다."+(trPend()?"":"\n대기 시간은 그대로 남는다."));
   p.id="tr-ask-m";p.style.cssText="margin:10px 0 12px;white-space:pre-wrap;overflow-wrap:anywhere;word-break:keep-all";
   box.setAttribute("role","alertdialog");box.setAttribute("aria-modal","true");
   box.setAttribute("aria-labelledby",h.id);box.setAttribute("aria-describedby",p.id);
   const row=elT("div","row alert-actions"),y=elT("button","btn","도전한다"),n=elT("button","btn g","취소");
   y.type=n.type="button";row.append(y,n);card.append(h,p,row);box.append(card);
   return new Promise(res=>{
      const key=e=>{if(e.key==="Escape")done(false)};
      const done=v=>{document.removeEventListener("keydown",key);box.remove();trAskOn=false;res(v)};
      y.onclick=()=>done(true);n.onclick=()=>done(false);
      document.addEventListener("keydown",key);
      document.body.append(box);y.focus({preventScroll:true})
   })
}

{
   const bt = $("#b-trial");
   if(bt)bt.onclick=async() => {
      /* 맞추는 동안 연타하면 시험 화면이 두 번 열릴 수 있다. */
      if(bt.disabled||trAskOn) return;
      bt.disabled=true;
      try{
         if(!await trClock()) { if(typeof toast==="function")toast(TR_WHY.clk); return; }
         if(!trCan()) { trBtnPaint(bt); return; }
         const pv=$("#v-pact");
         if(pv&&pv.hidden) return;
         if(!await trAsk()) return;
         if(pv&&pv.hidden) return;
         if(!await trClock()) { if(typeof toast==="function")toast(TR_WHY.clk); return; }
         if(!trCan()) { trBtnPaint(bt); return; }
         T = {f:0, n:3+gi(), l:[], cd:0, started:false};
         show("trial");
         tr()
      }finally{
         const v=$("#v-pact");
         if(v&&!v.hidden) trBtnPaint(bt)
      }
   }
}

const TR_WHY={
   clk:"서버 시각을 확인하지 못했다. 잠시 뒤에 다시 눌러 보자.",
   rcp:"왕명의 펜듈럼의 효력이 이미 사라졌다. 계약 화면에서 다시 확인해 보자.",
   cd:"다른 창이나 기기에서 이미 재계약 시험을 치렀다. 대기 시간이 지나야 다시 볼 수 있다.",
   fall:"타락 중에는 재계약 시험을 볼 수 없다.",
   rst:"캐릭터가 회귀했다. 새로고침한 뒤 다시 확인해 보자.",
   dup:"다른 창이나 기기에서 재계약 시험을 진행했다. 이 시험의 결과는 인정되지 않는다.",
   net:"서버에서 시험 기록을 확인하지 못했다. 잠시 뒤에 다시 눌러 보자."
};
/* 서버 계정에서 시험 비교에 쓰는 칸만 읽는다. 로컬 C 는 덮지 않아, 진행 중인 층 결과가 비교 전에 바뀌지 않게 한다. */
const TR_MASK=["c.n","c.rsv","c.fall","c.rcp","c.a","c.g","c.trT","c.trW","c.stats.trialWins"];
async function trRemote(){
   if(!trOnline()||typeof accFsReadDoc!=="function")return null;
   const d=await accFsReadDoc(AUTH.uid,TR_MASK);
   return d&&d.c&&typeof d.c==="object"?d.c:null
}
function trSrvLeft(c){return Math.max(0,TRIAL_CD-(trNow()-(Number(c&&c.trT)||0)))}
function trSrvPend(c){return !!(c&&c.rcp)&&((Array.isArray(c.a)?c.a:[]).length<(typeof TRIAL_ATTR_MAX==="number"?TRIAL_ATTR_MAX:3))}
/* 시작 직전 서버 기록. 다른 창이 이미 시작해 저장했으면 여기서 막는다. 펜듈럼은 대기를 건너뛴다. */
function trStartWhy(c){
   if(!c)return "";
   if((Number(c.rsv)||0)!==(Number(C.rsv)||0))return "rst";
   if(c.fall)return "fall";
   /* 펜듈럼은 서버에 남아 있을 때만 인정한다. 이 화면에만 남은 펜듈럼은 다른 창에서 이미 쓴 것이다. */
   if(trSrvPend(c))return "";
   if(trPend())return "rcp";
   return trSrvLeft(c)>0?"cd":""
}
/* 보상 직전 서버 기록. 이 시험 시작(T.tr0) 뒤에 다른 시작·보상이 있으면 결과를 주지 않는다. */
function trRewardWhy(c){
   if(!c||!T)return "";
   if((Number(c.rsv)||0)!==(Number(C.rsv)||0))return "rst";
   const tr0=Number(T.tr0)||0;
   if(!tr0)return "dup";
   if(T.pend&&!trSrvPend(c))return "dup";
   if((Number(c.trW)||0)>=tr0)return "dup";
   if((Number(c.trT)||0)>tr0)return "dup";
   if(T.g0&&c.g&&GL.indexOf(c.g)>GL.indexOf(T.g0))return "dup";
   if((Number(c.stats&&c.stats.trialWins)||0)>(Number(T.wins0)||0))return "dup";
   return ""
}
async function trFlush(){
   try{
      if(typeof saveNowOk==="function")await saveNowOk();
      else if(typeof saveNow==="function")await saveNow();
      else if(typeof save==="function")save()
   }catch(e){}
}

/* 시작·성공은 낙관적(로컬 즉시) + saveNow(즉시 PATCH). save() 600ms 지연은 나가기·새로고침에 약하다. */
async function trStart () {
   if (T.started) return true;
   let rem=null;
   if (trOnline()) {
      /* 지난 합격 보상이 아직 서버에 없으면 먼저 올린다. 새 펜듈럼을 지난 보상이 끄지 않게 한다. */
      if(trWinHold){await trFlush();if(trWinHold&&accBase&&(Number(accBase.trW)||0)>=trWinHold.trW)trWinHold=null;else if(trWinHold)trWinHold.pend=false}
      /* 방금 쓴 펜듈럼이 아직 서버에 안 올라갔으면 먼저 올린다. */
      if(trPend()&&!(accBase&&accBase.rcp)){
         await trFlush();
         if(trPend()&&!(accBase&&accBase.rcp)){T.l.push(TR_WHY.net);return false}
      }
      try{rem=await trRemote()}catch(e){T.l.push(TR_WHY.net);return false}
      if(!rem){T.l.push(TR_WHY.net);return false}
      const why=trStartWhy(rem);
      if(why){
         T.l.push(TR_WHY[why]||TR_WHY.cd);T.end=1;
         if(why==="rcp"){try{accSeen=0;await accSyncIfNewer(true)}catch(e){}}
         return false
      }
      /* 다른 창에서 쓴 펜듈럼이 서버에만 있으면 이 화면에도 받아 온다. */
      if(trSrvPend(rem)&&!trPend()){
         try{accSeen=0;await accSyncIfNewer(true)}catch(e){}
         if(!trPend()){T.l.push(TR_WHY.net);return false}
      }
   } else if(!trPend()&&trLeft()>0){
      T.l.push("아직 대기 시간이 남아 있다. 약 "+trLeftTxt()+" 뒤에 다시 볼 수 있다.");
      return false
   }
   T.started = true;
   T.pend = trPend();
   /* 시작 시각은 지난 시작·보상보다 항상 뒤로 둔다. 시계 보정이 흔들리거나 옛 trT 가 미래여도,
      펜듈럼을 이어서 쓴 시험이 직전 기록 때문에 막히지 않는다. */
   const r=rem||{};
   const prev=Math.max(Number(C.trT)||0,Number(C.trW)||0,Number(r.trT)||0,Number(r.trW)||0);
   T.tr0 = C.trT = Math.max(trNow(),prev+1);
   T.g0 = r.g&&GL.indexOf(r.g)>GL.indexOf(C.g)?r.g:C.g;
   T.wins0 = Math.max(Number(C.stats&&C.stats.trialWins)||0,Number(r.stats&&r.stats.trialWins)||0);
   
   if (useItem("candle")) {
      T.cd += 5;
      T.l.push("계약의 촛불에 불을 붙였다. 이번 시험의 판정에 +5가 더해진다.")
   }
   
   if (C.tcb) {
      T.cd += C.tcb;
      T.l.push("여왕의 표식이 빛난다. 이번 시험의 판정에 +"+C.tcb+"이(가) 더해진다.");
      C.tcb = 0
   }
      
   {
      const ob = petEff("trial");
      if (ob) {
         T.cd += ob;
         const q = typeof petCur === "function" ? petCur() : null;
         const sp = q && q.sp;
         const owl = sp === "owl";
         T.l.push((owl ? "지혜부엉이가 어깨 위에서 조용히 속삭인다." : "사역마가 시험을 돕는다.") + " 판정 +"+ob+".")
      }
   }
   
   await trFlush();
   return true
}

/* 서버에 아직 올라가지 않은 합격 보상. 저장 전 동기화(accSyncIfNewer)가 서버본으로 덮어도
   trKeepWin 이 다시 얹는다. 서버에 이 보상의 trW 가 보이면 비운다. */
let trWinHold=null;
function trKeepWin(c,rem){
   const w=trWinHold;
   if(!w||!c||!rem)return;
   const rw=Number(rem.trW)||0;
   /* 다른 계정·회귀·이미 저장됨·다른 창의 보상이면 다시 얹지 않는다. */
   if(w.uid!==AUTH.uid||w.rsv!==(Number(rem.rsv)||0)||rw>=w.tr0){trWinHold=null;return}
   if(GL.indexOf(c.g)<GL.indexOf(w.g))c.g=w.g;
   c.cl=0;
   if(w.pend)c.rcp=0;
   if(w.a){
      c.a=Array.isArray(c.a)?c.a:[];
      const cap=typeof TRIAL_ATTR_MAX==="number"?TRIAL_ATTR_MAX:3;
      if(!c.a.includes(w.a)&&c.a.length<cap)c.a.push(w.a)
   }
   c.stats=c.stats&&typeof c.stats==="object"?c.stats:{};
   c.stats.trialWins=Math.max(Number(c.stats.trialWins)||0,w.wins);
   c.trW=Math.max(Number(c.trW)||0,w.trW)
}

/* 마지막 층 합격. 서버를 다시 읽어 이 시험이 아직 유효할 때만 등급·속성·C.trW 를 적는다. */
async function trReward(){
   if(!T||T.end||!T.win)return;
   if(trOnline()){
      await trFlush();
      let rem=null;
      try{rem=await trRemote()}catch(e){throw new Error("net")}
      if(!rem)throw new Error("net");
      const why=trRewardWhy(rem);
      if(why){
         T.l.push(TR_WHY[why]||TR_WHY.dup);
         T.end=1;
         try{if(typeof accSyncIfNewer==="function")await accSyncIfNewer(true)}catch(e){}
         return
      }
   }
   titleState();
   C.stats.trialWins=(C.stats.trialWins||0)+1;
   const old=C.g,gMax=typeof giMax==="function"?giMax():GL.length-1,atMax=gi()>=gMax,pend=!!(T.pend||C.rcp);
   /* 등급은 S(gMax)까지만. 그 이상 시험 성공은 속성 보상만(gi×8 은 더 안 오름). */
   if(!atMax)C.g=GL[Math.min(gi()+1,gMax)];
   C.cl=0;
   if(pend)C.rcp=0;
   let r="",got="";
   const attrN=(Array.isArray(C.a)?C.a:[]).length,attrMax=typeof TRIAL_ATTR_MAX==="number"?TRIAL_ATTR_MAX:3,miss=attrN>=attrMax?[]:AT.filter(a=>!C.a.includes(a[0]));
   /* 새 속성: 기본 15%(펜듈럼 50%). 계약의 가호 +10%p. 없는 속성 중 균등.
      보유 속성이 TRIAL_ATTR_MAX(3) 이상이면 획득 판정을 건너뛴다. 실패해도 전투력은 오르지 않는다. */
   let attrP=pend?(typeof TRIAL_ATTR_P_RCP==="number"?TRIAL_ATTR_P_RCP:.5):(typeof TRIAL_ATTR_P==="number"?TRIAL_ATTR_P:.15);
   if(traitIs(C,"pactbless"))attrP=Math.min(1,attrP+(traitFx(C).trialAttrP||.1));
   if(attrN<attrMax&&miss.length&&Math.random()<attrP){
      const mx=miss[R(miss.length)],a=mx[0];
      C.a.push(a);got=a;
      r="새로운 속성 '"+a+"'을 손에 넣었다! ("+mx[2]+")"+(pend?" (왕명의 펜듈럼)":"")
   }
   C.trW=Math.max(trNow(),Number(T.tr0)||0);
   if(trOnline())trWinHold={uid:AUTH.uid,rsv:Number(C.rsv)||0,tr0:Number(T.tr0)||0,trW:C.trW,g:C.g,a:got,pend,wins:C.stats.trialWins};
   if(got)try{if(typeof dexSkAttr==="function"&&dexSkAttr(got))note("dex","도감에 새 마법이 기록되었다: "+((typeof SK!=="undefined"&&SK[got])?SK[got].nm:got))}catch(e){}
   /* 등급·속성은 로컬에 바로 반영(낙관적). 서버는 saveNow 로 즉시 PATCH. 실패 시 백그라운드 재시도. */
   await trFlush();
   if(trWinHold&&typeof accBase!=="undefined"&&accBase&&(Number(accBase.trW)||0)>=trWinHold.trW)trWinHold=null;
   try{if(typeof saveNowRetry==="function")saveNowRetry(3,2000)}catch(e){}
   checkTitles();
   T.l.push((atMax?"재계약 성공! "+old+"등급에서 시련을 다시 넘었다.":"재계약 성공! "+old+"등급에서 "+C.g+"등급이 되었다.")+(r?" "+r:""));
   T.end=1
}

$("#tb").onclick = () => {
   if (trGoing) return;
   if (T && T.started && !T.end && !confirm("지금 나가면 이번 시험은 끝나고, "+trCdTxt()+" 뒤에야 다시 볼 수 있다. 나갈까?")) return;
   if (typeof pact === "function") pact(); else hub()
};

function tr (msg) {
   const done = T.end;
   $("#tc").innerHTML="<h2>"+(T.f+1>T.n?"":(T.f+1===T.n?"마지막 층: 여왕님":(T.f+1)+"층"))+"</h2><dl class='kv'><dt>판정</dt><dd>"+(pw()+VL[C.v].tb+(T.cd||0)+facLv("library"))+" + 운(0~19)</dd>"+(T.f<T.n?"<dt>이번 층 목표</dt><dd>"+trGoal()+" 이상</dd>":"")+"<dt>실패 허용</dt><dd>"+Math.max(0,TRIAL_LIVES-(T.fails||0))+"번 남음</dd>"+((()=>{const a=[armed("seal")?"여왕의 인장":"",!T.started&&armed("candle")?"계약의 촛불":"",!T.started&&C.tcb?"여왕의 표식 +"+C.tcb:""].filter(Boolean);return a.length?"<dt>준비</dt><dd>"+a.join(", ")+"</dd>":""})())+"<dt>절망도</dt><dd>"+C.dz+"/100</dd></dl>";
   $("#tl").innerHTML=T.l.map(t=>"<p>"+t+"</p>").join("")||"<p>여왕님께서 시련의 문을 열었다. 총 "+T.n+"층을 통과해야 한다.</p>"+(T.started?"":"<p class='hint'>아직 시험을 시작하지 않았다. '나아간다'를 누르는 순간 시작되고, 그때부터 "+trCdTxt()+" 뒤에 다시 볼 수 있다. 지금 돌아가면 아무것도 잃지 않는다.</p>");
   $("#tg").hidden=!!done;$("#tg").textContent=T.win&&!done?"결과 다시 확인":"나아간다";$("#tb").hidden=!done&&false
}
   /* 운 판정은 0~19 균등. 총의 옛 효과(최소 8)는 삭제 — 총은 알·재료 드롭만(GUN_EGG·GUN_ITM). */
/* 시계 맞추기·서버 비교가 끝나기 전에 다시 누르면 시작·보상이 겹칠 수 있다. */
let trGoing=false;
$("#tg").onclick=async()=>{
 if(!T||T.end||trGoing)return;
 trGoing=true;
 const bt=$("#tg");if(bt)bt.disabled=true;
 try{
  if(!T.started){
   const clk=await trClock();
   if(!T||T.end||T.started)return;
   if(!clk){if(typeof toast==="function")toast(TR_WHY.clk);tr();return}
   /* 화면을 연 뒤 시계를 앞당겨도, 시작 직전에 서버 시각으로 다시 본다. 펜듈럼은 대기를 건너뛴다. */
   if(!trPend()&&trLeft()>0){T.l.push("아직 대기 시간이 남아 있다. 약 "+trLeftTxt()+" 뒤에 다시 볼 수 있다.");tr();return}
   const ok=await trStart();
   if(!ok){tr();return}
  }
  if(!T.win){
   const v=VL[C.v],last=T.f+1===T.n,e=trGoal(),s0=pw()+v.tb+(T.cd||0)+facLv("library")+R(20),s=s0;
   const pass=s>=e;
   if(pass){T.l.push((last?"여왕님의 시련을 넘었다.":(T.f+1)+"층을 통과했다."));T.f++;C.gd=(C.gd||0)+15;gain(0,8+v.dz)}
   else{titleState();C.stats.trialFails=(C.stats.trialFails||0)+1;T.fails=(T.fails||0)+1;if(useItem("seal")){T.l.push("시련에 밀려났지만 여왕의 인장이 마음을 지켜 주었다. 절망도가 오르지 않았다.");save()}else{/* 방패 옛 시험 실패 완화(12) 삭제. 방패는 출정 파티 절망만. */T.l.push("시련에 밀려났다. 절망도가 오른다.");gain(0,20)}
    if(T.fails>TRIAL_LIVES&&!C.fall){if(C.rcp||T.pend){C.rcp=0;if(typeof saveNow==="function")saveNow();else save()}T.l.push("시련에 "+T.fails+"번 밀려났다. 여왕님이 조용히 고개를 저으며 시험을 끝냈다. "+trCdTxt()+" 뒤에 다시 도전할 수 있다.");note("quest","재계약 시험에서 탈락했다. "+trCdTxt()+" 뒤에 다시 도전할 수 있다.");T.end=1}}
   if(C.fall){if(C.rcp||T.pend){C.rcp=0;if(typeof saveNow==="function")saveNow();else save()}T.l.push("절망이 한계를 넘었다. 시련의 문 앞에서 타락이 시작되었다.");T.end=1}
   else if(T.f>=T.n)T.win=1
  }
  if(T.win&&!T.end){
   try{if(!await trClock())throw new Error("clk");await trReward()}
   catch(e){if(typeof toast==="function")toast(e&&e.message==="clk"?TR_WHY.clk:TR_WHY.net)}
  }
  tr()
 }finally{
  trGoing=false;
  if(bt)bt.disabled=false
 }
};
