/* 전투력, 경험치, 절망도, 가격, 강화처럼 여러 화면이 같이 쓰는 계산.
   사역마가 보태는 값은 js/pet/effect.js 의 petEff 를 부른다.
   등대·시설·재해·사역마는 이 파일보다 뒤에 읽히므로, 없거나 아직 없으면 0으로 본다(wfLv is not defined 로 로그인이 깨지지 않게). */

/* 등급 칸. GL="EDCBAS" → E=0 … S=5.
   전투력 가산(gi×8)은 S 칸까지만(E→S 다섯 번 상승분). 재계약 시험을 더 해도 S 이상 gi×8 은 오르지 않는다. */
const giMax=()=>Math.max(0,(typeof GL==="string"?GL.length:6)-1);
const gi=()=>{const i=(C&&typeof GL==="string")?GL.indexOf(C.g):-1;return i<0?0:Math.min(i,giMax())};
const _fn=(n,f)=>{try{return typeof f==="function"?f():0}catch(e){return 0}};
const _wfLv=()=>_fn("wfLv",typeof wfLv!=="undefined"?wfLv:0);
const _petEff=k=>_fn("petEff",typeof petEff!=="undefined"?()=>petEff(k):0);
const _facLv=k=>_fn("facLv",typeof facLv!=="undefined"?()=>facLv(k):0);
const _disMine=()=>{try{return typeof disMine==="function"?disMine():""}catch(e){return ""}};
const _witchCurse=()=>{try{return typeof witchCurse==="function"?witchCurse():null}catch(e){return null}};
const _attrs=()=>Array.isArray(C&&C.a)?C.a:[];
/* 대표 속성 = C.a 의 맨 앞 칸. 따로 저장하는 칸은 없고, 바꿀 때 자리를 맞바꾼다(js/profile/profile.js pfAttrCommit).
   쓰는 곳: 기본 테마 색(pfThemeAttrColor) · 대련 비기(duEl) · 회귀 때 남는 속성(rstAttrs, 서버 account-rst.js) · 프리즘 칩 맨 앞. */
const attrMain=()=>_attrs()[0]||"";
/* 특성 전투력(평탄 가산만). 천재·폭주(%)는 pw() 끝의 비율 곱에 있다.
   대기만성: 레벨 1~99는 -15, 100부터 floor(레벨/5).
   불안정한 마력은 전투력 없음(보스 피해 흔들림만, formula-battle). 상처 입은 마음은 평탄 없음(혼자 출정 시 startSim·절망 보정). 그 밖은 0. */
const tpw=()=>{if(!traitIs(C,"latebloom"))return 0;const lv=C.lv||1;return lv<100?-15:Math.floor(lv/5)};
// 강화 단계. 무기 번호 i 의 기록(w0, w1, ...)이 없으면 0.
const wlv=i=>(C.wl&&C.wl["w"+i])||0;
// 지금 그 번호의 무기를 장착 중이면 참.
const eq=i=>C.wp===i;
const pwCandyTmp=()=>C&&C.pwtmp&&C.pwtmp.day===today()?Math.max(0,Number(C.pwtmp.v)||0):0;
// 강화가 전투력에 더하는 값. 칼(0번)은 단계마다 3, 다른 무기는 단계마다 1(총 포함).
const wup=i=>wlv(i)*(i===0?3:1);
/* 총(1) 특수. data/game.js 의 GUN_EGG·GUN_ITM.
   gunEgg: 알 획득에 더하는 값(강화×0.5%p). gunItm: 재료(MAT_DROP) 줄마다 깎는 %p. 미장착이면 0. */
const gunEgg=()=>eq(1)?wlv(1)*(typeof GUN_EGG==="number"?GUN_EGG:.005):0;
const gunItm=()=>eq(1)?(typeof GUN_ITM==="number"?GUN_ITM:.05):0;
/* 오브(4). ORB_ITM: 재료 줄마다 +강화×2%p. ORB_EX: 획득하는 경험치 ×(1−ORB_EX). 공명 보너스는 없음. */
const orbItm=()=>eq(4)?wlv(4)*(typeof ORB_ITM==="number"?ORB_ITM:.02):0;
/* 완드(5). 출정 경험에 더하는 비율 = 강화×WAND_EX(2%). 미장착이면 0. */
const wandEx=()=>eq(5)?wlv(5)*(typeof WAND_EX==="number"?WAND_EX:.02):0;
/* 대지의 가호(earth): 출정 중 착용 장비 이득 ×2(패널티 SCY_DZ·GUN_ITM·ORB_EX 는 ×1). 좌석 sk 에 earth 가 있으면 2. */
const wpSkMul=sk=>Array.isArray(sk)&&sk.includes("earth")?2:1;
/* 방패(3) 파티 절망. pl 좌석의 w===3 인 사람 wu(강화) 합 × SHIELD_DZ.
   대지의 가호면 그 사람 wu 를 2배로 센다. 오르는 절망 raw 에 ×(1−pct). 서버 marchSide 와 맞춤. */
const shPartyLv=pl=>Object.values(pl||{}).reduce((s,p)=>{if(!(p&&Number(p.w)===3))return s;const lv=Math.max(0,Math.floor(Number(p.wu)||0));return s+lv*wpSkMul(p.sk)},0);
const shPartyPct=pl=>shPartyLv(pl)*(typeof SHIELD_DZ==="number"?SHIELD_DZ:.01);
/* 스태프(6) 파티 전투력. w===6 좌석 중 (wu×대지가호) 최댓값. startSim avg 에 더함. 서버 engine 과 맞춤. */
const stfParty=pl=>Object.values(pl||{}).reduce((m,p)=>{if(!(p&&Number(p.w)===6))return m;const lv=Math.max(0,Math.floor(Number(p.wu)||0))*wpSkMul(p.sk);return Math.max(m,lv)},0);
/* 공방 MAT_DROP 줄 확률 보정: 총 −gunItm + 오브 +orbItm. 서버 rollMats pAdj 와 맞춤.
   납품 전용 d_*(PROD_MAT_DROP·rollProdMats)에는 쓰지 않는다. */
const matPAdj=()=>(typeof gunItm==="function"?-gunItm():0)+(typeof orbItm==="function"?orbItm():0);
/* 전투력.
   1) 평탄 합 = 10 + 특성 평탄(tpw) + min(gi,S)×8 + 레벨×3 + C.b + 무기·강화·임시
      + 불 6 + 힘의 각인×4 + 등대5 WF_PW + 사역마 평탄 pw
   2) 비율 곱 = 평탄 합 × (1 + 사역마 pwp + 천재 0.05 + 폭주(절망≥60) 0.08 + 어둠(절망≥50) 0.05), 반올림
      · %는 더해서 한 번만 곱한다(예: 천재+어둠 → ×1.10).
      · 평탄이 100이면 어둠만 있을 때 105.
   매지컬 마치 참가 때 me().p 로 자리(xm)에 올리며, 서버는 이 값을 다시 계산하지 않는다.
   권장(적정) 전투력 식은 js/room.js·functions/sim/engine.js 의 recPw / battleT 다.
   서버 공개 카드 전투력은 functions/roster-mirror.js mirrorPw 가 이 pw() 와 같은 식을 쓴다. */
const DARK_PW_PCT=.05;
const pw=(()=>{const base=()=>tpw()+10+gi()*8+(C.lv||1)*3+(C.b||0)+(C.wp>=0&&typeof WP!=="undefined"&&WP[C.wp]?WP[C.wp][3]+wup(C.wp)+(C.wtmp&&C.wtmp.day===today()?(Number(C.wtmp.v)||1):0):0)+pwCandyTmp()+(_attrs().includes("불")?6:0)+4*rnLv("pow")+(_wfLv()>=5&&typeof WF_PW==="number"?WF_PW:0)+_petEff("pw");return()=>{const b=base(),fx=traitFx(C);let pct=_petEff("pwp");if(traitIs(C,"genius"))pct+=fx.pwPct||0;if(traitIs(C,"berserk")&&(C.dz||0)>=(fx.pwPctDz||60))pct+=fx.pwPct||0;if(_attrs().includes("어둠")&&(C.dz||0)>=50)pct+=typeof DARK_PW_PCT==="number"?DARK_PW_PCT:.05;return pct?Math.round(b*(1+pct)):b}})();
/* 허브 프로필용 임시·조건 평탄 증가량. 어둠·폭주 %는 pwExtraTxt 에 따로 적는다. */
function pwCond(){return 0}
function pwTmp(){if(!C)return 0;return C.wtmp&&typeof today==="function"&&C.wtmp.day===today()?(Number(C.wtmp.v)||1):0}
function pwExtraTxt(){if(!C)return "";const n=pwCond()+pwTmp()+pwCandyTmp(),bits=[],fx=traitFx(C);if(n)bits.push("+"+n);if(_attrs().includes("어둠")&&(C.dz||0)>=50)bits.push("+"+Math.round((typeof DARK_PW_PCT==="number"?DARK_PW_PCT:.05)*100)+"%");if(traitIs(C,"berserk")&&(C.dz||0)>=(fx.pwPctDz||60))bits.push("+"+Math.round((fx.pwPct||0)*100)+"%");return bits.length?"("+bits.join(", ")+")":""}
const dzFloorToday=()=>C&&C.dzFloor&&C.dzFloor.day===today()?Math.max(0,Math.min(100,Number(C.dzFloor.v)||0)):0;

// 각인 비용. 지금 단계 L 에서 다음 단계로 가는 마력석은 L+2 개다. 0단계면 2개, 1단계면 3개.
const rnCost=L=>L+2;
// 몸에 새긴 각인 단계. 없으면 0, RN_MAX 를 넘기지 않는다.
function rnLv(k){return C&&C.rn?Math.min(RN_MAX,Math.max(0,Number(C.rn[k])||0)):0}

/* 레벨과 경험치. 숫자는 data/game.js 의 XP_BASE, XP_STEP, XP_BEND, XP_BEND_DIV, LV_MAX.
   21→22까지는 40부터 10씩 늘어난다. 22→23부터는 (L-20)²/4 를 더한다.
   xpNeed(L) 은 L 에서 L+1 로 가는 경험치. xpAt(L) 은 레벨 L 이 시작되는 누적 경험치.
   lvOf: 누적 경험 → 레벨. LV_MAX(만렙 200)를 넘기지 않는다. 경험치 값은 자르지 않는다.
   lvMaxed: 허브 경험 바「만렙」표시용. */
function xpNeed(lv){lv=Math.max(1,Number(lv)||1);const lin=XP_BASE+XP_STEP*(lv-1),over=lv-(XP_BEND||20);return over>0?lin+Math.floor(over*over/(XP_BEND_DIV||4)):lin}
function xpSqSum(m){m=Math.floor(Number(m)||0);if(m<=0)return 0;return Math.round((m*(m+1)*(2*m+1)/6-((m+1)>>1))/4)}
function xpAt(lv){const n=Math.max(1,Number(lv)||1)-1,lin=XP_BASE*n+XP_STEP*n*(n-1)/2,bend=XP_BEND||20,div=XP_BEND_DIV||4,m=n-bend;if(!(m>0))return lin;if(div===4)return lin+xpSqSum(m);let s=0;for(let i=1;i<=m;i++)s+=Math.floor(i*i/div);return lin+s}
function lvOf(ex){ex=Math.max(0,Number(ex)||0);const cap=typeof LV_MAX==="number"?LV_MAX:200;let L=1;while(L<cap&&xpAt(L+1)<=ex)L++;return Math.min(cap,L)}
const lvMaxed=lv=>{const cap=typeof LV_MAX==="number"?LV_MAX:200;return Math.min(cap,Math.max(1,Number(lv)||1))>=cap};
function xpNeedV2(lv){return XP_BASE+XP_STEP*(Math.max(1,Number(lv)||1)-1)}
function xpAtV2(lv){const n=Math.max(1,Number(lv)||1)-1;return XP_BASE*n+XP_STEP*n*(n-1)/2}
function lvOfV2(ex){ex=Math.max(0,Number(ex)||0);let L=1;while(L<9999&&xpAtV2(L+1)<=ex)L++;return L}
/* 예전 곡선의 누적 경험치를 지금 곡선으로 옮긴 값. xv 가 3 이상이면 이미 지금 곡선이다.
   2 는 10씩 늘어나던 곡선, 그 아래는 40마다 1레벨이던 곡선. 레벨과 그 칸의 비율은 그대로다. */
function xpCurve(ex,xv){ex=Math.max(0,Number(ex)||0);xv=Number(xv)||0;if(xv>=3)return ex;let L,r;
 if(xv<2){L=1+Math.floor(ex/40);r=(ex-(L-1)*40)/40}else{L=lvOfV2(ex);const need=xpNeedV2(L);r=need>0?(ex-xpAtV2(L))/need:0}
 if(!(r>0))r=0;return xpAt(L)+Math.floor(r*xpNeed(L))}
// 캐릭터의 경험치를 지금 곡선으로 옮긴다. 레벨은 그대로 두고, 그 레벨 안에서 채운 비율도 그대로 옮긴다. 한 번만.
function xpMigrate(){if(!C||Number(C.xv)>=3)return false;const ex=xpCurve(C.ex,C.xv),lv=lvOf(ex);if(C.ex===ex&&C.lv===lv&&Number(C.xv)===3)return false;C.ex=ex;C.lv=lv;C.xv=3;return true}

/* 평판. C.rp 누적 경험(최초 0). 회귀 때 rstShape 가 0으로 되돌린다.
   레벨 0~REP_MAX(10). 한 칸에 REP_XP(100). 허브 바는 경험치처럼 칸 진행 into/nx, 뱃지만 레벨. */
function repXp(){return Math.max(0,Number(C&&C.rp)||0)}
function repLvOf(xp){const cap=typeof REP_MAX==="number"?REP_MAX:10,step=typeof REP_XP==="number"?REP_XP:100;return Math.min(cap,Math.floor(Math.max(0,Number(xp)||0)/Math.max(1,step)))}
function repNeed(){return typeof REP_XP==="number"?REP_XP:100}
function repInto(xp){const step=repNeed(),n=Math.max(0,Number(xp)||0);if(repMaxed(repLvOf(n)))return step;return n%step}
const repMaxed=lv=>{const cap=typeof REP_MAX==="number"?REP_MAX:10;return Math.min(cap,Math.max(0,Number(lv)||0))>=cap};
function repGain(n){if(!C||!(n>0))return;const cap=typeof REP_MAX==="number"?REP_MAX:10,step=repNeed(),maxXp=cap*step;C.rp=Math.min(maxXp,repXp()+Math.round(n));save();if(typeof paintRep==="function")paintRep();try{if(typeof checkTitles==="function")checkTitles()}catch(e){}}

/* 경험치 ex 와 절망도 dz 를 캐릭터에 반영한다. 양수는 오름, 음수는 내림.
   타락 중에는 절망도가 내려가지 않고, 경험치도 0 이 된다.
   절망도가 오를 때: 냉정 ×0.8, 평온 각인 단계마다 4% 감소,
     상처 입은 마음(혼자 출정 ×1.1)은 출정 정산·marchSide 에서만.
   등대 3단계면 WF_CALM 만큼 더 줄고, 사역마 dz 만큼 더 줄인다.
   절망도가 내릴 때: 낙천 ×1.15, 사역마 dz 는 오를 때만 쓴다.
   경험치: 지혜 각인 단계마다 4% 증가, 끈기 ×1.15, 후유증이 남아 있으면 ×0.5.
   물 속성은 오르는 절망도를 75% 로 줄이되 최소 1. 바람 속성은 경험치 ×1.15.
   반영 전에 옛 경험치를 새 곡선으로 옮기고, 레벨은 lvOf(누적 경험)로 다시 계산한다(만렙 LV_MAX 상한).
   경험치는 만렙 이후에도 더해지며 자르지 않는다. 절망도는 0~100 으로 자른다.
   100 이 되면 타락하고, 90 을 처음 넘으면 타락 직전을 알린다. */
function gain(ex,dz){const oldDz=C.dz||0,fx=traitFx(C);if(C.fall&&dz<0)dz=0;if(dz>0&&traitIs(C,"cool"))dz*=fx.dzUpMul||1;if(dz<0&&traitIs(C,"sunny"))dz*=fx.dzDownMul||1;if(dz>0)dz*=(1-.04*rnLv("calm"))*(_wfLv()>=3&&typeof WF_CALM==="number"?1-WF_CALM:1)*(1-_petEff("dz"));if(ex>0)ex*=1+.04*rnLv("wis");if(ex>0&&traitIs(C,"grit"))ex*=fx.exMul||1;if(ex>0&&C.fall)ex=0;if(ex>0&&scarLeft()>0)ex*=.5;if(dz>0&&_attrs().includes("물"))dz=Math.max(1,Math.round(dz*.75));if(ex>0&&_attrs().includes("바람"))ex=Math.round(ex*1.15);xpMigrate();C.ex+=Math.round(ex);C.lv=lvOf(C.ex);C.dz=Math.max(dzFloorToday(),Math.min(100,C.dz+Math.round(dz)));titleState();C.stats.maxDespair=Math.max(C.stats.maxDespair||0,C.dz);if(oldDz>0&&C.dz===0)C.stats.reachedZero=true;if(C.dz>=95&&!C.fall)C.edge=1;if(C.fall)C.edge=0;if(C.edge&&C.dz===0){C.edge=0;C.stats.edgeHope=1}save();checkTitles();
 if(!C.fall){if(C.dz>=100)fallen();else if(oldDz<90&&C.dz>=90)note("warn","절망도가 "+C.dz+"에 이르렀다. 타락 직전이다."),alertBox("타락 직전","절망도가 "+C.dz+"에 이르렀다. 마음이 무너지기 직전이다.\n절망도가 100이 되면 타락해 마수가 된다. 공명이나 선물로 친구들의 도움을 받자.")}}

/* 10분마다 내려가는 절망도.
   HEAL_DZ 에 온천(spring) 단계와 사역마 회복을 더한다.
   우리 마을이 홍수이거나 마인의 저주가 있으면 그 각각이 절반으로 만든다. 둘 다면 1/4.
   줄어든 뒤에만 올림해서, 1 미만이 되어 회복이 사라지지 않게 한다. */
const healAmt=()=>{const h=HEAL_DZ+_facLv("spring")+_petEff("heal"),f=(_disMine()==="flood"?.5:1)*(_witchCurse()?.5:1);return f<1?Math.ceil(h*f):h};
// 다음 자연 회복까지 남은 분. 주기는 HEAL_MS 이고, 마지막 회복 시각 C.dzT 부터 다시 센다.
const healTxt=()=>{if(!C)return "";if(C.fall)return "타락 중에는 절망도가 자연히 회복되지 않는다.";if(C.healOff)return "자연 회복을 꺼 두었다. 절망도가 저절로 내려가지 않는다.";if(!(C.dz>0))return "";const left=HEAL_MS-(Date.now()-(C.dzT||Date.now()))%HEAL_MS;return "다음 자연 회복(-"+healAmt()+")까지 "+Math.max(1,Math.ceil(left/60000))+"분"};

/* 상점 가격. 정가 p 에 할인과 할증을 곱한 뒤 올린다.
   A마을은 ×0.9.
   시장 시설 단계마다 2% 할인.
   사역마 shop 만큼 더 할인.
   우리 마을에 산불이 있으면 ×1.2. */
const pr=p=>Math.ceil(p*(C.v==="A"?.9:1)*(1-.02*_facLv("market"))*(1-_petEff("shop"))*(_disMine()==="fire"?1.2:1));

/* 강화 성공 확률(%). 표 UPR[단계] 에서 시작한다.
   대장간 단계마다 +2, 마을에 강화 보너스가 있으면 그 값을 더하고, 사역마 up 을 더한다.
   100 을 넘기지 않는다. (행운은 강화가 아니라 출정 골드·알 드롭에 쓴다.) */
const upr=L=>Math.min(100,UPR[L]+2*_facLv("forge")+((VL[C.v]||{}).up||0)+_petEff("up"));

/* 장기 토벌 성공 확률. 전투력÷권장 전투력 × 0.85 에 사역마 lh 를 더한다.
   최저 30%. 상한은 lh 사역마(거북·용·순록)가 있으면 100%, 없으면 95%.
   (예전에 min(.95, 기본+펫)이라 펫 +%p 가 상한에 막혀 보이지 않았다.) */
const lhChance=(pwv,req)=>{const pe=_petEff("lh"),cap=pe>0?1:.95,base=Number(req)>0?pwv/req*.85:cap;return Math.max(.3,Math.min(cap,base+pe))};
/* 집중: 장기 토벌·단서 탐색 소요 ms ×0.95. 완주 보상은 표의 기준 시간(L[2]/L.hr) 그대로. */
const tripMsMul=()=>traitIs(C,"focus")?(traitFx(C).tripMul||0.95):1;
const tripDurMs=hr=>Math.max(1,Math.round((Number(hr)||0)*3600000*tripMsMul()));
const tripWaitTxt=hr=>{const m=Math.max(1,Math.round(tripDurMs(hr)/60000));if(m<60)return m+"분";const h=Math.floor(m/60),mm=m%60;return mm?h+"시간 "+mm+"분":h+"시간"};
/* 장기 토벌 골드·경험치 % 구간. 단계 1 → 95~100, 2 → 90~95, … (양끝 포함). */
const lhPctRange=st=>{const s=Math.max(1,Number(st)||1),lo=95-5*(s-1),hi=100-5*(s-1);return[lo,hi]};
const lhRollPct=(st,rand)=>{const[lo,hi]=lhPctRange(st);return lo+Math.floor(rand()*(hi-lo+1))};
/* 목록 '약' 표시용. 구간 중앙 % 로 노브×시간×0.01. */
const lhEst=(knob,hr,st)=>{const[lo,hi]=lhPctRange(st);return Math.round(Number(knob)*Number(hr)*((lo+hi)/2)*0.01)};