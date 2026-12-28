/* 재계약 시험. 계약 화면(#b-trial) 도전 버튼과 여왕의 시련 화면.
   main.js 다음에 불러야 한다. 계약·마을이 trLeft, trLeftTxt, need 를 그대로 부른다. */
/* 재계약 시험은 도전한 순간부터 TRIAL_CD(12시간)가 지나야 다시 볼 수 있다(성공, 실패 상관없이).
   예전에는 24시간이었다. 그 기준으로 12시간보다 많이 남은 사람은 12시간으로 맞춘다.
   12시간보다 짧게 남은 사람은 그 시간을 유지한다. C.tr12 가 있으면 이미 맞춘 것이므로 다시 건드리지 않는다.
   표시 없이 매번 예전 24시간으로 계산하면, 새로 시작한 시험도 마을을 열 때마다 12시간으로 늘어난다. */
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

{
   const bt = $("#b-trial");
   if(bt)bt.onclick=() => {
      if(!trCan()) return;
      T = {id:trNewId(), f:0, n:3+gi(), l:[], cd:0, started:false};
      show("trial");
      tr()
   }
}

/* 시험 번호(C.trk). 창·기기를 여러 개 띄워 두고 같은 시험을 두 번 치르는 것을 막는다.
   · 시작: 서버 계정을 트랜잭션으로 읽어 대기 시간을 다시 확인하고, trT 와 이 시험의 번호를 함께 적는다. 동시에 눌러도 한쪽만 시작된다.
   · 합격: 서버의 번호가 이 시험의 번호일 때만 등급·속성을 적고, 번호 뒤에 "#w" 를 붙인다.
     왕명의 펜듈럼은 대기 시간 없이 시작할 수 있으므로, 여러 창에서 시작하면 마지막에 시작한 시험만 인정된다.
   · 응답이 늦어 다시 눌러도 번호가 같으면 이어서 처리하므로 시험을 잃거나 두 번 오르지 않는다. */
const TR_NET_MS=20000;
const trNewId=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const trOnline=()=>!!(AUTH&&AUTH.uid&&!LOCAL);
const trAttrMax=()=>typeof TRIAL_ATTR_MAX==="number"?TRIAL_ATTR_MAX:3;
const trWait=p=>Promise.race([p,new Promise((_,no)=>setTimeout(()=>no(new Error("timeout")),TR_NET_MS))]);

/* 서버 기록 c 로 이 시험을 시작해도 되는지. 되면 빈 글, 안 되면 이유. */
function trStartWhy (c, id, now) {
   if ((Number(c.rsv)||0) !== (Number(C.rsv)||0)) return "rst";
   if (c.trk === id) return "";
   if (c.fall) return "fall";
   if (c.rcp && (Array.isArray(c.a)?c.a:[]).length < trAttrMax()) return "";
   if (now - (Number(c.trT)||0) < TRIAL_CD) return "cd";
   return GL.indexOf(c.g) >= giMax() ? "max" : ""
}

/* 합격 결과. 등급·속성은 받은 기록 c 를 기준으로 계산한다. w 는 합격한 순간 한 번만 정한 추첨값이다.
   등급은 S(giMax)까지만. 그 이상은 속성 보상만.
   새 속성: 기본 15%(펜듈럼 50%), 계약의 가호 +10%p. 없는 속성 중 균등. TRIAL_ATTR_MAX(3) 이상이면 건너뛴다. */
function trWinOf (c, w) {
   const at = Math.max(0, GL.indexOf(c.g)), atMax = at >= giMax();
   const a = (Array.isArray(c.a)?c.a:[]).slice();
   const miss = a.length >= trAttrMax() ? [] : AT.filter(x => !a.includes(x[0]));
   const mx = w.hit && miss.length ? miss[Math.floor(w.pick*miss.length)] : null;
   if (mx) a.push(mx[0]);
   return {old:GL[at], atMax, g:GL[Math.min(at+1, giMax())], a, mx, wins:(Number(c.stats&&c.stats.trialWins)||0)+1}
}

/* 밀린 저장을 먼저 올린 뒤, 서버 계정을 읽고 fn(c) 가 돌려준 칸만 한 번에 쓴다.
   fn 이 {why} 를 돌려주면 쓰지 않는다. 연결 실패·시간 초과는 던진다. */
async function trCommit (fn) {
   if (!accFsReady()) throw new Error("FS");
   if (!await trWait(saveNowOk())) throw new Error("save");
   let seen = 0, ts = 0;
   const r = await trWait(FS.runTransaction(async tx => {
      const path = "accounts/"+AUTH.uid, s = await tx.get(path), d = s.exists ? s.data() : null;
      if (!d || !d.c) throw new Error("acc");
      const o = fn(d.c);
      if (o.why || !o.set) return o;
      seen = Number(d.ts)||0; ts = Math.max(Date.now(), seen+1);
      const body = {ts, sid:MY_SID};
      Object.keys(o.set).forEach(k => {body["c/"+k] = o.set[k]});
      tx.patch(path, body);
      return o
   }));
   if (r.why) {try{await accSyncIfNewer()}catch(e){} return r}
   if (r.set) {
      apiApplyFields(C, JSON.parse(JSON.stringify(r.set)));
      if (accBase) apiApplyFields(accBase, JSON.parse(JSON.stringify(r.set)));
      /* 그 사이 다른 쓰기가 없었으면 이 쓰기까지 본 것으로 친다. 있었으면 서버본을 받아 합친다. */
      if (seen <= (Number(accSeen)||0)) accSeen = ts; else try{await accSyncIfNewer()}catch(e){}
   }
   return r
}

const TR_WHY={
   cd:"다른 창이나 기기에서 이미 재계약 시험을 치렀다. 대기 시간이 지나야 다시 볼 수 있다.",
   max:"이미 최고 등급이다.",
   fall:"타락 중에는 재계약 시험을 볼 수 없다.",
   rst:"캐릭터가 회귀했다. 새로고침한 뒤 다시 확인해 보자.",
   dup:"다른 창이나 기기에서 재계약 시험을 새로 시작했다. 이 시험의 결과는 인정되지 않는다."
};

/* 시작. true 면 이 시험을 진행해도 된다. */
async function trStart (t) {
   if (t.started) return true;
   if (trOnline()) {
      const r = await trCommit(c => {
         const now = Date.now(), why = trStartWhy(c, t.id, now);
         if (why) return {why};
         return c.trk === t.id ? {} : {set:{trT:now, trk:t.id}}
      });
      if (r.why) {t.l.push(TR_WHY[r.why]); t.end = 1; return false}
   } else {
      if (!trCan()) {t.l.push(TR_WHY.cd); t.end = 1; return false}
      C.trT = Date.now()
   }
   if (T !== t) return false;
   t.started = true;
   t.n = 3+gi();
   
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
   
   if (typeof saveNow === "function") saveNow(); else save();
   return true
}

$("#tb").onclick = () => {
   if (T && T.busy) return;
   if (T && T.started && !T.end && !confirm("지금 나가면 이번 시험은 끝나고, "+trCdTxt()+" 뒤에야 다시 볼 수 있다. 나갈까?")) return;
   if (typeof pact === "function") pact(); else hub()
};

function tr (msg) {
   const done = T.end;
   $("#tc").innerHTML="<h2>"+(T.f+1>T.n?"여왕님의 판정":(T.f+1===T.n?"마지막 층: 여왕님":(T.f+1)+"층"))+"</h2><dl class='kv'><dt>판정</dt><dd>"+(pw()+VL[C.v].tb+(T.cd||0)+facLv("library"))+" + 운(0~19)</dd>"+(T.f<T.n?"<dt>이번 층 목표</dt><dd>"+trGoal()+" 이상</dd>":"")+"<dt>실패 허용</dt><dd>"+Math.max(0,TRIAL_LIVES-(T.fails||0))+"번 남음</dd>"+((()=>{const a=[armed("seal")?"여왕의 인장":"",!T.started&&armed("candle")?"계약의 촛불":"",!T.started&&C.tcb?"여왕의 표식 +"+C.tcb:""].filter(Boolean);return a.length?"<dt>준비</dt><dd>"+a.join(", ")+"</dd>":""})())+"<dt>절망도</dt><dd>"+C.dz+"/100</dd></dl>";
   $("#tl").innerHTML=T.l.map(t=>"<p>"+t+"</p>").join("")||"<p>여왕님께서 시련의 문을 열었다. 총 "+T.n+"층을 통과해야 한다.</p>"+(T.started?"":"<p class='hint'>아직 시험을 시작하지 않았다. '나아간다'를 누르는 순간 시작되고, 그때부터 "+trCdTxt()+" 뒤에 다시 볼 수 있다. 지금 돌아가면 아무것도 잃지 않는다.</p>");
   $("#tg").hidden=!!done;$("#tg").textContent=T.win&&!done?"결과 다시 확인":"나아간다";$("#tb").hidden=!done&&false
}

/* 합격 처리. 서버가 이 시험을 인정한 뒤에만 등급을 올린다. */
async function trFinish (t) {
   const w = t.win;
   let o = null;
   if (trOnline()) {
      const r = await trCommit(c => {
         if ((Number(c.rsv)||0) !== (Number(C.rsv)||0)) return {why:"rst"};
         if (c.trk === t.id+"#w" && w.out) return {set:w.set};
         if (c.trk !== t.id) return {why:"dup"};
         const x = trWinOf(c, w);
         w.out = x;
         w.set = {g:x.g, a:x.a, cl:0, rcp:0, trk:t.id+"#w", "stats/trialWins":x.wins};
         return {set:w.set}
      });
      if (r.why) {t.l.push(TR_WHY[r.why]); t.end = 1; return}
      o = w.out
   } else {
      titleState();
      o = trWinOf(C, w);
      apiApplyFields(C, {g:o.g, a:o.a, cl:0, rcp:0, "stats/trialWins":o.wins})
   }
   t.end = 1;
   let r = "";
   if (o.mx) {
      const a = o.mx[0];
      try{if(typeof dexSkAttr==="function"&&dexSkAttr(a))note("dex","도감에 새 마법이 기록되었다: "+((typeof SK!=="undefined"&&SK[a])?SK[a].nm:a))}catch(e){}
      r = " 새로운 속성 '"+a+"'을 손에 넣었다! ("+o.mx[2]+")"+(w.pend?" (왕명의 펜듈럼)":"")
   }
   if (typeof saveNow==="function") saveNow(); else save();
   checkTitles();
   t.l.push((o.atMax?"재계약 성공! "+o.old+"등급에서 시련을 다시 넘었다.":"재계약 성공! "+o.old+"등급에서 "+o.g+"등급이 되었다.")+r)
}

/* 한 층 판정. 운은 0~19 균등. */
function trStep () {
   const v = VL[C.v], last = T.f+1===T.n, s = pw()+v.tb+(T.cd||0)+facLv("library")+R(20);
   if (s >= trGoal()) {
      T.l.push(last?"여왕님의 시련을 넘었다.":(T.f+1)+"층을 통과했다.");
      T.f++; C.gd = (C.gd||0)+15; gain(0,8+v.dz)
   } else {
      titleState(); C.stats.trialFails = (C.stats.trialFails||0)+1; T.fails = (T.fails||0)+1;
      if (useItem("seal")) {T.l.push("시련에 밀려났지만 여왕의 인장이 마음을 지켜 주었다. 절망도가 오르지 않았다."); save()}
      else {T.l.push("시련에 밀려났다. 절망도가 오른다."); gain(0,20)}
      if (T.fails>TRIAL_LIVES && !C.fall) {
         trRcpOff();
         T.l.push("시련에 "+T.fails+"번 밀려났다. 여왕님이 조용히 고개를 저으며 시험을 끝냈다. "+trCdTxt()+" 뒤에 다시 도전할 수 있다.");
         note("quest","재계약 시험에서 탈락했다. "+trCdTxt()+" 뒤에 다시 도전할 수 있다."); T.end = 1
      }
   }
   if (C.fall) {trRcpOff(); T.l.push("절망이 한계를 넘었다. 시련의 문 앞에서 타락이 시작되었다."); T.end = 1}
   else if (T.f >= T.n) {
      const pend = !!C.rcp;
      let p = pend?(typeof TRIAL_ATTR_P_RCP==="number"?TRIAL_ATTR_P_RCP:.5):(typeof TRIAL_ATTR_P==="number"?TRIAL_ATTR_P:.15);
      if (traitIs(C,"pactbless")) p = Math.min(1,p+(traitFx(C).trialAttrP||.1));
      T.win = {pend, hit:Math.random()<p, pick:Math.random()}
   }
}
function trRcpOff () {if(!C.rcp)return;C.rcp=0;if(typeof saveNow==="function")saveNow();else save()}

$("#tg").onclick = async () => {
   const t = T, bt = $("#tg");
   if (!t || t.end || t.busy) return;
   t.busy = true; bt.disabled = true;
   const load = on => {try{if(on)loadingShow(on);else loadingHide()}catch(e){}};
   try {
      if (!t.started) {
         load("시련의 문을 여는 중...");
         let ok = false;
         try {ok = await trStart(t)} finally {load("")}
         if (T !== t) return;
         if (!ok) {tr(); return}
      }
      if (!t.win) trStep();
      if (t.win && !t.end) {
         load("여왕님이 결과를 확인하는 중...");
         try {await trFinish(t)} finally {load("")}
      }
   } catch (e) {
      try{console.warn("[trial]",e)}catch(x){}
      toast(t.win?"합격 결과를 서버에 남기지 못했다. 이 화면에서 버튼을 다시 눌러 보자.":"서버에서 시험 기록을 확인하지 못했다. 잠시 뒤에 다시 눌러 보자.")
   } finally {t.busy = false; bt.disabled = false}
   if (T === t) tr()
};
