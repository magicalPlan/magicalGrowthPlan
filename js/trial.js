/* 재계약 시험. 계약 화면(#b-trial) 도전 버튼과 여왕의 시련 화면.
   main.js 다음에 불러야 한다. 계약·마을이 trLeft, trLeftTxt, need 를 그대로 부른다. */
/* 재계약 시험은 도전한 순간부터 TRIAL_CD(12시간)가 지나야 다시 볼 수 있다(성공, 실패 상관없이).
   예전에는 24시간이었다. 그 기준으로 12시간보다 많이 남은 사람은 12시간으로 맞춘다.
   12시간보다 짧게 남은 사람은 그 시간을 유지한다. C.tr12 가 있으면 이미 맞춘 것이므로 다시 건드리지 않는다.
   표시 없이 매번 예전 24시간으로 계산하면, 새로 시작한 시험도 마을을 열 때마다 12시간으로 늘어난다. */
/* C.rcp = renew_contract_pendulum(왕명의 펜듈럼).
   · 가방 사용(js/bag/bag.js): S등급 + 속성 TRIAL_ATTR_MAX(6) 미만. 여섯 개 이상이면 사용 불가.
   · can 예외: 등급·레벨·토벌·쿨 무시(타락만 막음).
   · 수명: 성공·실패(탈락·타락)에서 끄고, 나가기·시작 전에는 유지.
   · 성공 보상: 새 속성 확률 TRIAL_ATTR_P(.15), 왕명의 펜듈럼이면 TRIAL_ATTR_P_RCP(.5).
     계약의 가호면 +0.10(%p). 뽑는 방식(없는 속성 균등)은 동일.
     보유 속성이 TRIAL_ATTR_MAX(6) 이상이면 속성 획득 로직을 타지 않는다. 획득에 실패해도 전투력은 오르지 않는다. */
const TRIAL_CD_OLD=24*3600000;
function trClamp () {
   if (!C || C.tr12) return;
   if (C.trT) {
      const now = Date.now()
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
   return Math.max(0, TRIAL_CD - (Date.now() - (Number(C.trT) || 0)))
};

const trCdTxt = () => Math.round(TRIAL_CD/3600000) + "시간";
const trLeftTxt=()=>{const h=Math.ceil(trLeft()/3600000);return h>=24?Math.floor(h/24)+"일"+(h%24?" "+h%24+"시간":""):h+"시간"};
const trPend=()=>!!(C&&C.rcp)&&((Array.isArray(C.a)?C.a:[]).length<(typeof TRIAL_ATTR_MAX==="number"?TRIAL_ATTR_MAX:6));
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

{
   const bt = $("#b-trial");
   if(bt)bt.onclick=() => {
      if(!trCan()) return;
      T = {f:0, n:3+gi(), l:[], cd:0, started:false};
      show("trial");
      tr()
   }
}

/* 시작·성공은 낙관적(로컬 즉시) + saveNow(즉시 PATCH). save() 600ms 지연은 나가기·새로고침에 약하다. */
function trStart () {
   if (T.started) return;
   T.started = true;
   C.trT = Date.now();
   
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
   
   if (typeof saveNow === "function") saveNow(); else save()
}

$("#tb").onclick = () => {
   if (T && T.started && !T.end && !confirm("지금 나가면 이번 시험은 끝나고, "+trCdTxt()+" 뒤에야 다시 볼 수 있다. 나갈까?")) return;
   if (typeof pact === "function") pact(); else hub()
};

function tr (msg) {
   const done = T.end;
   $("#tc").innerHTML="<h2>"+(T.f+1>T.n?"":(T.f+1===T.n?"마지막 층: 여왕님":(T.f+1)+"층"))+"</h2><dl class='kv'><dt>판정</dt><dd>"+(pw()+VL[C.v].tb+(T.cd||0)+facLv("library"))+" + 운(0~19)</dd>"+(T.f<T.n?"<dt>이번 층 목표</dt><dd>"+trGoal()+" 이상</dd>":"")+"<dt>실패 허용</dt><dd>"+Math.max(0,TRIAL_LIVES-(T.fails||0))+"번 남음</dd>"+((()=>{const a=[armed("seal")?"여왕의 인장":"",!T.started&&armed("candle")?"계약의 촛불":"",!T.started&&C.tcb?"여왕의 표식 +"+C.tcb:""].filter(Boolean);return a.length?"<dt>준비</dt><dd>"+a.join(", ")+"</dd>":""})())+"<dt>절망도</dt><dd>"+C.dz+"/100</dd></dl>";
   $("#tl").innerHTML=T.l.map(t=>"<p>"+t+"</p>").join("")||"<p>여왕님께서 시련의 문을 열었다. 총 "+T.n+"층을 통과해야 한다.</p>"+(T.started?"":"<p class='hint'>아직 시험을 시작하지 않았다. '나아간다'를 누르는 순간 시작되고, 그때부터 "+trCdTxt()+" 뒤에 다시 볼 수 있다. 지금 돌아가면 아무것도 잃지 않는다.</p>");
   $("#tg").hidden=!!done;$("#tb").hidden=!done&&false
}
   /* 운 판정은 0~19 균등. 총의 옛 효과(최소 8)는 삭제 — 총은 알·재료 드롭만(GUN_EGG·GUN_ITM). */
$("#tg").onclick=()=>{if(T.end)return;trStart();const v=VL[C.v],last=T.f+1===T.n,e=trGoal(),s0=pw()+v.tb+(T.cd||0)+facLv("library")+R(20),s=s0;
 const pass=s>=e;
 if(pass){T.l.push((last?"여왕님의 시련을 넘었다.":(T.f+1)+"층을 통과했다."));T.f++;C.gd=(C.gd||0)+15;gain(0,8+v.dz)}
 else{titleState();C.stats.trialFails=(C.stats.trialFails||0)+1;T.fails=(T.fails||0)+1;if(useItem("seal")){T.l.push("시련에 밀려났지만 여왕의 인장이 마음을 지켜 주었다. 절망도가 오르지 않았다.");save()}else{/* 방패 옛 시험 실패 완화(12) 삭제. 방패는 출정 파티 절망만. */T.l.push("시련에 밀려났다. 절망도가 오른다.");gain(0,20)}
  if(T.fails>TRIAL_LIVES&&!C.fall){if(C.rcp){C.rcp=0;if(typeof saveNow==="function")saveNow();else save()}T.l.push("시련에 "+T.fails+"번 밀려났다. 여왕님이 조용히 고개를 저으며 시험을 끝냈다. "+trCdTxt()+" 뒤에 다시 도전할 수 있다.");note("quest","재계약 시험에서 탈락했다. "+trCdTxt()+" 뒤에 다시 도전할 수 있다.");T.end=1}}
 if(C.fall){if(C.rcp){C.rcp=0;if(typeof saveNow==="function")saveNow();else save()}T.l.push("절망이 한계를 넘었다. 시련의 문 앞에서 타락이 시작되었다.");T.end=1}
 else if(T.f>=T.n){titleState();C.stats.trialWins=(C.stats.trialWins||0)+1;const old=C.g,gMax=typeof giMax==="function"?giMax():GL.length-1,atMax=gi()>=gMax,pend=!!C.rcp;

   /* 등급은 S(gMax)까지만. 그 이상 시험 성공은 속성 보상만(gi×8 은 더 안 오름). */
  if(!atMax)C.g=GL[Math.min(gi()+1,gMax)];C.cl=0;if(pend)C.rcp=0;let r="";const attrN=(Array.isArray(C.a)?C.a:[]).length,attrMax=typeof TRIAL_ATTR_MAX==="number"?TRIAL_ATTR_MAX:6,miss=attrN>=attrMax?[]:AT.filter(a=>!C.a.includes(a[0]));
  /* 새 속성: 기본 15%(펜듈럼 50%). 계약의 가호 +10%p. 없는 속성 중 균등.
     보유 속성이 TRIAL_ATTR_MAX(6) 이상이면 획득 판정을 건너뛴다. 실패해도 전투력은 오르지 않는다. */
  let attrP=pend?(typeof TRIAL_ATTR_P_RCP==="number"?TRIAL_ATTR_P_RCP:.5):(typeof TRIAL_ATTR_P==="number"?TRIAL_ATTR_P:.15);
  if(traitIs(C,"pactbless"))attrP=Math.min(1,attrP+(traitFx(C).trialAttrP||.1));
  if(attrN<attrMax&&miss.length&&Math.random()<attrP){const mx=miss[R(miss.length)],a=mx[0];C.a.push(a);try{if(typeof dexSkAttr==="function"&&dexSkAttr(a))note("dex","도감에 새 마법이 기록되었다: "+((typeof SK!=="undefined"&&SK[a])?SK[a].nm:a))}catch(e){}r="새로운 속성 '"+a+"'을 손에 넣었다! ("+mx[2]+")"+(pend?" (왕명의 펜듈럼)":"")}
  /* 등급·속성은 로컬에 바로 반영(낙관적). 서버는 saveNow 로 즉시 PATCH. 실패 시 백그라운드 재시도. UI·나가기는 기다리지 않는다. */
  if(typeof saveNow==="function"){saveNow();try{if(typeof saveNowRetry==="function")saveNowRetry(3,2000)}catch(e){}}else save();
  checkTitles();T.l.push((atMax?"재계약 성공! "+old+"등급에서 시련을 다시 넘었다.":"재계약 성공! "+old+"등급에서 "+C.g+"등급이 되었다.")+(r?" "+r:""));T.end=1}
 tr()};
