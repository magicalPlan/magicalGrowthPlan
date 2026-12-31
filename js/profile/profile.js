/* 프로필 보기(openProfile) · 편집(pfOpen) · 사진 저장.
   profile/pic.js 다음(hiAv·commitImgToStorage·picSeedSelf). 친구/관계 버튼은 런타임 호출.
   선물 보내기 버튼(#pfg) 핸들러는 js/bag/gift.js.
   테마 C.pth: base(기본 색·대표 속성) | ruin(멸망 직전·파편) | guild(가입한 협회). 공개 카드 players.pth · 협회 id 는 players.gu. */

/* 프로필과 공명: 친구의 프로필에서 '공명하기'로 공명을 청하고, 친구가 받아들이면 둘 다 절망도가 내려간다. 같은 상대에게는 3시간에 한 번이다. */
let pfU=null,pfOpenAt=0;
/* 프로필 카드 테마. base=대표 속성 색, ruin=멸망 직전(파편), guild=가입한 협회의 색·문장(css/guild/guild.css .pf-th-guild[data-g]).
   guild 를 골라도 가입한 협회가 없으면 base 로 보인다. 고른 값은 남아서, 가입하면 그때부터 협회 모양이 된다.
   다이얼로그에서 «이 테마로» 누르면 바로 C.pth 저장·허브 반영.
   PF_THEME_FORCE: null/""=개인 C.pth. "ruin"|"base"=전원 표시만 고정(DB·C.pth는 안 덮음). 이벤트 끝나면 "" 로. */
const PF_THEME_FORCE=null;
let pfThEdit="base";
function pfThemeId(v){v=String(v||"");return v==="ruin"||v==="guild"?v:"base"}
function pfThemeForced(){const f=String(PF_THEME_FORCE||"");return f==="ruin"||f==="base"?f:""}
function pfThemeEff(v){return pfThemeForced()||pfThemeId(v)}
function pfThemeAttrColor(a){const first=Array.isArray(a)?a[0]:String(a||"").split(" · ").filter(Boolean)[0];const t=typeof AT!=="undefined"&&AT.find(x=>x[0]===first);return(t&&t[1])||"#8a6fd1"}
function pfThemeGuild(gid){return gid&&typeof guildOf==="function"?guildOf(gid):null}
/* gid = 카드 주인의 협회 id(내 카드 C.guild · 남의 카드 players.gu). 협회 모양의 --c 는 CSS 가 정한다. */
function pfThemeApply(el,id,a,gid){if(!el)return;const th=pfThemeEff(id),g=th==="guild"?pfThemeGuild(gid):null;el.classList.toggle("pf-th-ruin",th==="ruin");el.classList.toggle("pf-th-guild",!!g);
 if(g){el.dataset.g=g.id;el.style.removeProperty("--c");return}
 delete el.dataset.g;el.style.setProperty("--c",th==="ruin"?"#6a5a70":pfThemeAttrColor(a))}
function pfThemePick(){return pfThemeId(pfThEdit)}
function pfThemeDraw(sel){const th=pfThemeId(sel);pfThEdit=th;const g=$("#pf-th-opts");if(!g)return;g.querySelectorAll("[data-pth]").forEach(b=>{const on=b.getAttribute("data-pth")===th;b.setAttribute("aria-selected",on?"true":"false");b.classList.toggle("on",on)})}
function pfThemeForceSync(){const f=pfThemeForced();
 try{document.documentElement.classList.toggle("pf-force-ruin",f==="ruin")}catch(e){}
 const b=$("#pf-th-btn");if(b)b.hidden=!!f}
function pfThemeCommit(){if(!C||pfThemeForced())return;const th=pfThemeId(pfThEdit);const same=pfThemeId(C.pth)===th;C.pth=th;pfThEdit=th;
 try{if(typeof pfThemeApply==="function"){pfThemeApply($("#hc"),C.pth,C.a,C.guild);if(pfU===UID)pfThemeApply($("#pfo .profile-modal"),C.pth,C.a,C.guild)}}catch(e){}
 if(!same){try{save()}catch(e){}try{if(typeof regPlayer==="function")regPlayer()}catch(e){}}
 pfThemeDlg(false);const m=$("#pfe");if(m){m.style.color="var(--mu)";m.textContent=th==="ruin"?"테마를 멸망 직전으로 바꿨다.":th==="guild"?(pfThemeGuild(C.guild)?"테마를 협회로 바꿨다.":"테마를 협회로 바꿨다. 협회에 가입하기 전에는 기본으로 보인다."):"테마를 기본으로 바꿨다."}}
/* 테마 창의 «협회» 칸: 내 협회의 문장과 이름을 보여 준다. */
function pfThemeGuildOpt(){const b=$("#pf-th-opts [data-pth=guild]");if(!b)return;const g=pfThemeGuild(C&&C.guild),t=b.querySelector("small");if(g)b.dataset.g=g.id;else delete b.dataset.g;
 if(t)t.textContent=g?g.nm+"의 색과 문장으로 카드를 꾸민다.":"협회에 가입하면 그 협회의 색과 문장으로 바뀐다. 지금은 기본으로 보인다."}
function pfThemeDlg(open){const o=$("#pftho");if(!o)return;if(open){if(pfThemeForced()){const m=$("#pfe");if(m){m.style.color="var(--mu)";m.textContent="지금은 전원 «멸망 직전»으로 고정되어 있다."}return}pfThemeDraw(C&&C.pth!=null?C.pth:pfThEdit);const sw=o.querySelector("[data-pth=base] .pf-th-swatch");if(sw)sw.style.setProperty("--c",pfThemeAttrColor(C&&C.a));pfThemeGuildOpt();o.hidden=false;const f=o.querySelector("[data-pth][aria-selected=true]")||$("#pf-th-ok");if(f)f.focus({preventScroll:true})}else o.hidden=true}
{$("#pf-th-btn")&&($("#pf-th-btn").onclick=()=>{try{pfMoreSet(false)}catch(e){}pfThemeDlg(true)});
 $("#pf-th-x")&&($("#pf-th-x").onclick=()=>pfThemeDlg(false));
 $("#pf-th-ok")&&($("#pf-th-ok").onclick=()=>pfThemeCommit());
 const g=$("#pf-th-opts");if(g&&!g._pfTh){g._pfTh=1;g.addEventListener("click",e=>{const b=e.target.closest("[data-pth]");if(!b||!g.contains(b))return;pfThemeDraw(b.getAttribute("data-pth"))})}
 $("#pftho")&&($("#pftho").onclick=e=>{if(e.target===$("#pftho"))pfThemeDlg(false)});
 document.addEventListener("keydown",e=>{if(e.key==="Escape"&&$("#pftho")&&!$("#pftho").hidden){e.stopPropagation();pfThemeDlg(false)}});
 try{pfThemeForceSync()}catch(e){}
 try{pfWingBoot()}catch(e){}}
/* 대표 속성 설정. 가진 속성만 고를 수 있고, 고르면 맨 앞 칸과 자리를 맞바꾼다(attrMain = C.a[0]).
   프리즘과 같이 바뀐 칸 a 만 바로 PATCH 한다. 공개 카드의 속성 순서는 regPlayer 가 맞춘다. */
let pfAtPick="";
function pfAttrOwn(){return(C&&Array.isArray(C.a)?C.a:[]).filter(a=>AT.some(t=>t[0]===a))}
function pfAttrDraw(sel){const g=$("#pf-at-opts");if(!g)return;const own=pfAttrOwn(),now=attrMain();pfAtPick=own.includes(sel)?sel:own[0]||"";g.innerHTML="";
 own.forEach(a=>{const t=AT.find(x=>x[0]===a),on=a===pfAtPick,b=elT("button","pf-th-opt"+(on?" on":"")),s=elT("span","pf-th-swatch"),c=elT("span","pf-th-copy");
  b.type="button";b.dataset.at=a;b.setAttribute("role","option");b.setAttribute("aria-selected",on?"true":"false");b.style.setProperty("--c",t[1]);s.setAttribute("aria-hidden","true");
  c.append(elT("b","",a+(a===now?" · 대표":"")),elT("small","",t[2]));b.append(s,c);b.onclick=()=>{pfAttrDraw(a);pfAttrFocus()};g.appendChild(b)});
 const one=$("#pf-at-one");if(one)one.hidden=own.length>1}
function pfAttrFocus(){const f=$("#pf-at-opts [aria-selected=true]");if(f)f.focus({preventScroll:true})}
function pfAttrDlg(open){const o=$("#pfato");if(!o)return;if(!open||!C){o.hidden=true;return}pfAttrDraw(attrMain());o.hidden=false;pfAttrFocus()}
/* 대표 속성을 쓰기 직전 회귀 확인. apiAccountWrite 는 회귀 번호를 보지 않아서, 회귀 전 화면이 속성 배열을 통째로 쓰면 지워진 속성이 되살아난다.
   done = 서버가 이미 되돌렸다(C 를 서버본으로 바꿨다). wait = 시즌 초기화가 선포됐고 이 계정은 아직 처리 전이다. "" = 써도 된다.
   개인 회귀는 서버가 c.rsv 를 먼저 쓰고 선포(rstu)가 나중이라, 담아 둔 값 대신 c.rsv 를 새로 읽는다. 쓰기와 가장 가까운 마지막에 확인한다. */
async function pfAttrRst(){if(!AUTH.uid||LOCAL||!DB)return "";
 try{await rstLoad()}catch(e){}
 try{accRsvSeen.at=0;if(await rstAbortStaleSave())return "done"}catch(e){}
 return C&&RST&&RST.id>(Number(C.rsv)||0)&&!(Number(C.born)>RST.id)?"wait":""}
let pfAtBusy=false;
async function pfAttrCommit(){if(!C||pfAtBusy)return;const to=pfAtPick,uid=UID,m=$("#pfe"),say=(t,bad)=>{if(m){m.style.color=bad?"var(--bad)":"var(--mu)";m.textContent=t}};pfAttrDlg(false);
 if(!to||to===attrMain()){say(to?"대표 속성은 그대로 「"+to+"」이다.":"");return}
 /* 회귀 확인부터 서버 저장이 끝날 때까지 로딩으로 덮는다. 저장된 뒤에 바뀌었다고 알린다. */
 pfAtBusy=true;say("");try{if(typeof loadingShow==="function")loadingShow("당신의 근원이 확정되는 중..")}catch(e){}
 try{const r=await pfAttrRst();
  if(!C||UID!==uid)return;
  if(r==="done"){try{regPlayer()}catch(e){}hub();say("회귀가 적용되어 대표 속성을 바꾸지 않았다. 지금 대표 속성은 「"+attrMain()+"」이다.",1);return}
  if(r==="wait"){say("시즌 초기화가 진행 중이라 대표 속성을 바꿀 수 없다. 회귀하면 지금 대표 속성 「"+attrMain()+"」이(가) 남는다.",1);return}
  const a=(Array.isArray(C.a)?C.a:[]).slice(),i=a.indexOf(to);if(i<0)return;
  let ok=true;if(i>0){a[i]=a[0];a[0]=to;
   try{await apiAccountWrite({a:a.slice()})}catch(e){ok=false}
   if(!C||UID!==uid)return;
   if(!ok)try{save()}catch(e){}
   try{regPlayer()}catch(e){}hub()}
  if(ok)say("대표 속성을 「"+to+"」(으)로 바꿨다.");else say("대표 속성을 「"+to+"」(으)로 바꿨지만 서버에 아직 저장하지 못했다. 자동으로 다시 저장한다.",1)
 }finally{pfAtBusy=false;try{if(typeof loadingHide==="function")loadingHide()}catch(e){}}}
{$("#pf-at-btn")&&($("#pf-at-btn").onclick=()=>{try{pfMoreSet(false)}catch(e){}pfAttrDlg(true)});
 $("#pf-at-x")&&($("#pf-at-x").onclick=()=>pfAttrDlg(false));
 $("#pf-at-ok")&&($("#pf-at-ok").onclick=()=>pfAttrCommit());
 $("#pfato")&&($("#pfato").onclick=e=>{if(e.target===$("#pfato"))pfAttrDlg(false)});
 document.addEventListener("keydown",e=>{if(e.key==="Escape"&&$("#pfato")&&!$("#pfato").hidden){e.stopPropagation();pfAttrDlg(false)}})}
/* 멸망 테마: 글자 위에 기호를 잠깐 올린다. 원래 글자는 자리를 지키므로 카드 높이가 바뀌지 않는다. */
const PF_WING="✡✠✚✝✞✟☯☢☠♠♣♥♦♪♫☼♂♀☻☺§¶•◘○◙▲▼►◄↑↓→←↔∟⌂■□▪▫◆◇○●◎✗✘✚✱✲✳✴✵✶✷✸✹✺✻✼✽✾✿❀❁❂❃❄❅❆❇❈❉❊❋❌❍❎❏❐❑❒❓❔❕❖❗❘❙❚❛❜❝❞❡❢❣❤❥❦❧❶❷❸❹❺❻❼❽❾❿➀➁➂➃➄➅➆➇➈➉➊➋➌➍➎➏➐➑➒➓➔➕➖➗➘➙➚➛➜➝➞➟➠➡➢➣➤➥➦➧➨➩➪➫➬➭➮➯➱➲➳➴➵➶➷➸➹➺➻➼➽➾➿";
let pfWingT=null;
function pfWingReduce(){try{return typeof matchMedia==="function"&&matchMedia("(prefers-reduced-motion:reduce)").matches}catch(e){return false}}
function pfWingClear(el){if(!el)return;const fx=el.querySelector(".pf-wing-fx");if(fx)fx.remove();el.classList.remove("pf-wing-on");delete el.dataset.pfWing}
function pfWingScramble(el){if(!el||el.dataset.pfWing||pfWingReduce())return;const orig=el.textContent;if(!orig||!String(orig).trim())return;
 el.dataset.pfWing="1";
 const cs=getComputedStyle(el),fx=document.createElement("span");
 fx.className="pf-wing-fx";fx.setAttribute("aria-hidden","true");
 fx.textContent=Array.from(orig).map(ch=>/\s/.test(ch)?ch:PF_WING.charAt((Math.random()*PF_WING.length)|0)).join("");
 fx.style.color=cs.color;fx.style.fontFamily=cs.fontFamily;fx.style.fontSize=cs.fontSize;fx.style.fontWeight=cs.fontWeight;fx.style.lineHeight=cs.lineHeight;fx.style.letterSpacing=cs.letterSpacing;
 el.classList.add("pf-wing-on");el.appendChild(fx);
 setTimeout(()=>{if(el.dataset.pfWing)pfWingClear(el)},60+Math.random()*160)}
function pfWingRoots(){const out=[];const hc=$("#hc");if(hc&&hc.classList.contains("pf-th-ruin")&&!$("#v-hub").hidden)out.push(hc);
 const pfo=$("#pfo"),pm=pfo&&pfo.querySelector(".profile-modal");if(pm&&pm.classList.contains("pf-th-ruin")&&pfo&&!pfo.hidden)out.push(pm);
 const ros=$("#v-roster");if(pfThemeForced()==="ruin"&&ros&&!ros.hidden)out.push(ros);return out}
function pfWingTick(){if(pfWingReduce())return;const roots=pfWingRoots();if(!roots.length)return;
 const sel=".hc-id h2,.hc-id .hc-ti,.hc-id p,.hc-grid b,.hc-grade,.hc-rep-g,.hc-pet,.hc-arm,.hc-next,.hc-xp b,.hc-rep b,.hc-dz b,.profile-name,.ttl-tag,.profile-sub,.profile-stat strong,.profile-section h3,.ros-n,.ros-ti,.ros-g,.ros-meta,.ros-title,.ros-hw,.doom-t,.doom-s,.doom-n";
 const nodes=[];roots.forEach(r=>r.querySelectorAll(sel).forEach(el=>{if(!el.dataset.pfWing)nodes.push(el)}));
 const doom=$("#doom");if(pfThemeForced()==="ruin"&&doom&&!doom.hidden)doom.querySelectorAll(".doom-t,.doom-s,.doom-n").forEach(el=>{if(!el.dataset.pfWing)nodes.push(el)});
 if(!nodes.length)return;
 const n=1+((Math.random()*3)|0);for(let i=0;i<n;i++)pfWingScramble(nodes[(Math.random()*nodes.length)|0])}
function pfWingBoot(){if(pfWingT)return;pfWingT=setInterval(pfWingTick,1600+Math.random()*900)}
/* 칩·목록을 누른 직후 같은 포인터가 방금 열린 #pfo 배경에 닿아 바로 닫히는 고스트 클릭을 막는다.
   (매지컬 마치 파티 칩처럼 큰 행에서 특히 자주 난다. get 은 성공해도 pfU 가 비어 본문을 그리지 않는다.) */
const PF_GUARD_MS=450;
/* 운영자 프로필용. C.born(캐릭터 생성 ms)을 한국 시각 날짜 문구로. */
function admBornTxt(ms){const t=Number(ms);if(!Number.isFinite(t)||!(t>0))return "";const k=new Date(t+9*3600000);return k.getUTCFullYear()+"년 "+(k.getUTCMonth()+1)+"월 "+k.getUTCDate()+"일"}
function openProfile(uid){if(!uid||typeof playersGet!=="function")return;pfU=uid;pfOpenAt=Date.now();$("#pfo").hidden=false;$("#pfm").textContent="";$("#pfr").hidden=uid===UID;$("#pfr").disabled=true;$("#pff").hidden=true;$("#pfg").hidden=true;$("#pfdm").hidden=true;$("#gbox").hidden=true;{const rb=$("#pfrel"),rx=$("#relbox");if(rb)rb.hidden=true;if(rx)rx.hidden=true}$("#pfb").textContent="프로필을 불러오는 중...";
 try{pfThemeApply($("#pfo .profile-modal"),"base","")}catch(e){}
 /* 프로필 GET 은 마치 자리 live 를 끊지 않는다. 모바일에서 SSE 를 흔들면 채팅·다른 live 까지 같이 끊긴다. */
 playersGet(uid).then(s=>{if(pfU!==uid)return;const p=s&&s.exists?s.data():null,b=$("#pfb");b.innerHTML="";
  if(!p){b.textContent="프로필을 찾지 못했다.";$("#pfr").hidden=true;return}
  try{pfThemeApply($("#pfo .profile-modal"),uid===UID&&C?C.pth:p.pth,uid===UID&&C?C.a:p.a,uid===UID&&C?C.guild:p.gu)}catch(e){}
  try{if(typeof avNotePlayer==="function")avNotePlayer(uid,p)}catch(e){}
  const hero=document.createElement("div");hero.className="profile-hero";
  /* 휴면(dm): 공개 사진은 스윕에서 하드 삭제됨. 남아 있어도 표시하지 않는다. */
  const dormant=typeof isDm==="function"?isDm(p):Number(p.dm)===1;
  if(!dormant){const selfImg=uid===UID&&C&&typeof C.img==="string"&&C.img?C.img:"";
   const src=selfImg||picOkSrc(typeof p.im==="string"?p.im:"");
   if(src){const i=document.createElement("img");i.className="av";i.alt="프로필 이미지";i.src=src;hero.appendChild(i);if(selfImg){i.dataset.u=uid;i.dataset.pts=String(Date.now())}else hiAv(i,uid,Number(p.ts)||0)}}
  const intro=document.createElement("div"),h=document.createElement("h2");h.className="profile-name";h.textContent=cn(uid,p.n||"이름 없는 캐릭터");intro.appendChild(h);
  const sub=document.createElement("p");sub.className="profile-sub";const attrTxt=(Array.isArray(p.a)?p.a:String(p.a||"").split(" · ")).map(x=>String(x||"").trim()).filter(Boolean).join(" ");const traitNm=String(p.t||"").trim();sub.textContent=[VL[p.v]?VL[p.v].n:"소속 미상",traitNm,attrTxt].filter(Boolean).join(" · ");intro.appendChild(sub);if(tiName(p.ti,p.tn)){const ti=document.createElement("p");ti.className="ttl-tag";ti.style.margin="6px 0 0";ti.textContent="✦ "+tiName(p.ti,p.tn);intro.appendChild(ti)}
  if(dormant){const hw=document.createElement("p");hw.className="ttl-tag";hw.style.margin="6px 0 0";hw.textContent="화원 · 휴면 계정";intro.appendChild(hw)}
  hero.appendChild(intro);b.appendChild(hero);
  if(p.fl){const w=document.createElement("p");w.className="fallbar";w.textContent="이 마법소녀는 타락했다. 친구라면 마을의 '타락한 친구' 목록에서 맞서 되돌릴 수 있다.";b.appendChild(w)}
  const stat=document.createElement("div");stat.className="profile-statgrid";
  const stats=[...(p.pet&&PETS[p.pet.s]?[["사역마",PETS[p.pet.s][1]+" "+String(p.pet.n||"").slice(0,10)+" ("+(Number(p.pet.l)||1)+"단계)"]]:[]),["계약 등급",(p.g||"-")+"등급"],["레벨",p.lv||1],["장착 무기",p.wp||"없음"],["전투력",p.pw==null?"-":p.pw],["절망도",(p.dz==null?"-":p.dz+"/100")]];
  stats.forEach(([label,value])=>{const box=document.createElement("div");box.className="profile-stat";const sm=document.createElement("small"),strong=document.createElement("strong");sm.textContent=label;strong.textContent=String(value);box.append(sm,strong);stat.appendChild(box)});b.appendChild(stat);
  const section=(title,value)=>{if(typeof value!=="string"||!value.trim())return;const sec=document.createElement("section");sec.className="profile-section";const sh=document.createElement("h3"),para=document.createElement("p");sh.textContent=title;para.textContent=value.slice(0,300);sec.append(sh,para);b.appendChild(sec)};
  section("마을 소개",VL[p.v]?VL[p.v].d:"");
  const attrs=String(p.a||"").split(" · ").filter(Boolean).map(a=>{const x=AT.find(t=>t[0]===a);return x?a+" — "+x[2]:a});
  section("속성 효과",attrs.join("\n"));
  const pf=p.pf&&typeof p.pf==="object"?p.pf:{};
  section("외관",pf.ap);section("성격",pf.pe);section("마법",pf.mg);section("기타 / 과거",pf.et);
  if(!["ap","pe","mg","et"].some(k=>typeof pf[k]==="string"&&pf[k].trim())){const note=document.createElement("p");note.className="hint";note.style.marginTop="14px";note.textContent="아직 캐릭터의 상세 설정이 등록되지 않았다.";b.appendChild(note)}
  if(typeof relSection==="function")relSection(b,p,uid);
  // 운영자에게만: UID 복사 + 가입 일자(accounts/.../c/born = 캐릭터 생성 시각). 공개 카드에는 올리지 않는다.
  if(ADM[UID]){const ub=elT("div","pf-uid"),code=elT("code","",uid),cp=elT("button","chip","UID 복사"),bornL=elT("small","pf-born","운영자 전용 · 가입 일자 확인 중…");
   cp.type="button";cp.onclick=()=>{try{navigator.clipboard.writeText(uid);cp.textContent="복사했다"}catch(e){prompt("UID",uid)}};
   ub.append(elT("small","","운영자 전용 · 계정 UID "),code,cp,bornL);b.appendChild(ub);
   accDoc("accounts/"+uid+"/c/born").get().then(s=>{if(pfU!==uid||!bornL.isConnected)return;
    const t=Number(s.exists?s.data():0);bornL.textContent=t>0?"운영자 전용 · 가입 "+admBornTxt(t):"운영자 전용 · 가입 일자 없음(옛 캐릭터일 수 있다)"}).catch(()=>{if(bornL.isConnected)bornL.textContent="운영자 전용 · 가입 일자를 읽지 못했다"})}
  /* fmsgFriend 가 맞춘 accounts fr 을 반영한 뒤 친구 버튼을 그린다(친구 창을 안 열어도 됨).
     내 프로필은 친구 버튼이 없어 확인하지 않는다. 남의 프로필도 30초 안에 확인했으면 건너뛴다. */
  Promise.resolve(uid!==UID&&typeof accSyncIfStale==="function"?accSyncIfStale(30000):null).catch(()=>{}).then(()=>{if(pfU!==uid)return;frBtn(uid,p.n);if(typeof relBtn==="function")relBtn(uid,p.n);const dmb=$("#pfdm");dmb.hidden=uid===UID||!AUTH.uid;dmb.onclick=()=>{$("#pfo").hidden=true;pfU=null;goDM(uid,p.n)}})},
  e=>{$("#pfb").textContent="프로필을 불러오지 못했다."})}
$("#pfc").onclick=()=>{$("#pfo").hidden=true;pfU=null;pfOpenAt=0};
$("#pfo").onclick=e=>{if(e.target!==$("#pfo"))return;if(Date.now()-pfOpenAt<PF_GUARD_MS)return;$("#pfc").click()};
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!$("#pfo").hidden)$("#pfc").click()});

function pfRows(pf){const dl=document.createElement("dl");dl.className="kv";PF.forEach(([k,n])=>{const v=pf&&typeof pf[k]==="string"?pf[k].trim():"";if(!v)return;const dt=document.createElement("dt"),dd=document.createElement("dd");dt.textContent=n;dd.textContent=v.slice(0,300);dd.style.whiteSpace="pre-wrap";dd.style.overflowWrap="anywhere";dl.append(dt,dd)});return dl.children.length?dl:null}
let pend=null,pendClr=false,pfMoreOpen=false;
function pfMoreSet(open){
 pfMoreOpen=!!open;
 const b=$("#pf-more"),m=$("#pf-more-menu");
 if(b)b.setAttribute("aria-expanded",pfMoreOpen?"true":"false");
 if(m)m.hidden=!pfMoreOpen
}
/* 미리보기·more 메뉴 항목. pend=새 사진, pendClr=지우기 예약. */
function pfImgUi(){
 const has=!!pend||(!!(C&&C.img)&&!pendClr);
 const v=$("#ev"),empty=$("#ev-empty"),clr=$("#pf-img-clr"),pick=$("#pf-img-pick");
 if(v){if(pend){v.src=pend;v.hidden=false}else if(C&&C.img&&!pendClr){v.src=C.img;v.hidden=false}else{v.removeAttribute("src");v.hidden=true}}
 if(empty){empty.textContent=String(C&&C.n||"?").slice(0,1)||"?";empty.hidden=has}
 if(clr)clr.hidden=!has;
 if(pick){const t=[].find.call(pick.childNodes,n=>n.nodeType===3&&String(n.textContent||"").trim());if(t)t.textContent=has?"이미지 변경":"이미지 고르기"}
 const inp=$("#im2");if(inp)inp.setAttribute("aria-label",has?"프로필 이미지 변경":"프로필 이미지 고르기")
}
function pfOpen(){pend=null;pendClr=false;pfMoreSet(false);$("#pfe").textContent="";$("#en").value=C.n;PF.forEach(([k])=>$("#pf-"+k).value=(C.pf&&C.pf[k])||"");try{pfThemeDraw(C.pth);pfThemeDlg(false)}catch(e){}pfImgUi();$("#pfedit").hidden=false;$("#en").focus({preventScroll:true})}
$("#b-edit").onclick=()=>{if($("#pfedit").hidden)pfOpen();else{$("#pfedit").hidden=true;try{pfThemeDlg(false)}catch(e){}pend=null;pendClr=false;pfMoreSet(false)}};
$("#pf-cancel").onclick=()=>{$("#pfedit").hidden=true;try{pfThemeDlg(false)}catch(e){}pend=null;pendClr=false;pfMoreSet(false)};
{const mi=$("#pf-more img");if(mi)mi.src=typeof includeRoot==="function"?includeRoot("/assets/resource/more.png"):"assets/resource/more.png"}
$("#pf-more")&&($("#pf-more").onclick=e=>{e.stopPropagation();pfMoreSet(!pfMoreOpen)});
document.addEventListener("click",e=>{if(!pfMoreOpen)return;const s=document.querySelector(".pf-more-set");if(s&&s.contains(e.target))return;pfMoreSet(false)});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&pfMoreOpen)pfMoreSet(false)});
$("#im2").onchange=e=>{const f=e.target.files[0];e.target.value="";pick(f,d=>{pend=d;pendClr=false;pfMoreSet(false);pfImgUi()})};
$("#pf-img-clr")&&($("#pf-img-clr").onclick=()=>{pend=null;pendClr=true;pfMoreSet(false);pfImgUi();const m=$("#pfe");if(m){m.style.color="var(--mu)";m.textContent="저장하면 프로필 이미지가 지워진다."}});
$("#en").onkeydown=e=>{if(e.key==="Enter"&&!e.isComposing)$("#pf-save").click()};
// 이미지(올리기·지우기), 이름, 테마, 설정을 한 번에 저장한다.
$("#pf-save").onclick=async()=>{const n=$("#en").value.trim();if(!n){$("#pfe").textContent="이름을 입력해야 한다.";return}
 const go=$("#pf-save");if(go)go.disabled=true;C.n=n;const imgUp=!!pend,imgDel=!!pendClr&&!pend;const imgCh=imgUp||imgDel;if(!pfThemeForced())C.pth=pfThemePick();C.pf={};PF.forEach(([k])=>C.pf[k]=$("#pf-"+k).value.trim().slice(0,300));
 try{if(pend){try{if(typeof loadingShow==="function")loadingShow("사진을 올리는 중...")}catch(e){}
   const r=await commitImgToStorage(pend);C.img=r.hi;pend=null;pendClr=false}
  else if(pendClr){try{if(typeof loadingShow==="function")loadingShow("사진을 지우는 중...")}catch(e){}
   await clearPicsSelf();pendClr=false}
  else pend=null;
  save();regPlayer(!!imgCh);pfMoreSet(false);$("#pfedit").hidden=true;hub();if(imgUp){try{picSeedSelf()}catch(e){}}
  const h=$("#hm");h.style.color="var(--mu)";h.textContent=imgDel?"프로필 이미지를 지웠다.":"프로필을 저장했다."}
 catch(e){const c=String(e&&e.message||e).replace(/\s+/g," ").slice(0,80);const del=pendClr&&!pend;$("#pfe").style.color="var(--bad)";$("#pfe").textContent=(/^401\b/.test(c)?"로그인이 만료됐다. 다시 로그인한 뒤 저장해 보자.":/^403\b/.test(c)?(del?"사진 삭제가 거절됐다. 잠시 뒤 다시 시도해 보자.":"사진 저장이 거절됐다. 잠시 뒤 다시 시도해 보자."):(del?"사진을 지우지 못했다. 인터넷 연결을 확인하고 다시 저장해 보자.":"사진을 올리지 못했다. 인터넷 연결을 확인하고 다시 저장해 보자."))+(c?" (오류 "+c+")":"")}
 finally{try{if(typeof loadingHide==="function")loadingHide()}catch(e){}if(go)go.disabled=false}};

