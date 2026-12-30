
// 이벤트 조건 판단용: 파티의 속성, 특성, 인원, 절망도
const evCtx=r=>{const ps=Object.values(r.pl||{});return{ps,n:ps.length,at:a=>ps.some(p=>String(p.a||"").includes(a)),tr:t=>typeof traitPartyHas==="function"?traitPartyHas(ps,t):ps.some(p=>p.t===t),hiDz:ps.some(p=>(Number(p.dz)||0)>=70)}};
// 메아리 이벤트: 파티에 없는 내 친구 이름 하나
const echoName=r=>{const ids=Object.keys((C&&C.fr)||{}).filter(u=>!r.pl[u]&&C.fr[u]);return ids.length?esc(String(C.fr[ids[R(ids.length)]]).slice(0,20)):"이름 모를 마법소녀"};
const EVM={};EV.concat(SOLO_EV,...Object.values(VEV)).forEach(x=>EVM[x.id]=x);
let C=null,DB=null,UID="나",LOCAL=false;
try{C=JSON.parse(localStorage.getItem("mgr"))}catch(e){}
// 로그인 중이면 서버에 바뀐 칸만 올린다. 캐릭터 전체를 이 브라우저에 다시 쓰지 않는다.
// 혼자 하기만 이 브라우저의 mgr 에 캐릭터를 남긴다.
const save=()=>{try{updNav()}catch(e){}if(AUTH.uid){savePending=true;try{pubSync()}catch(e){}try{if(C&&accBase){const body=accDiff(C);if(body&&Object.keys(body).length)pendWrite(body)}}catch(e){}saveCloud();return}try{localStorage.setItem("mgr",JSON.stringify(C))}catch(e){}};
/* 출발·정산처럼 덮어쓰기·유실이 아쉬운 변경은 600ms 대기 없이 바로 올린다. */
const saveNow=()=>{try{updNav()}catch(e){}if(AUTH.uid){savePending=true;try{pubSync()}catch(e){}try{if(C&&accBase){const body=accDiff(C);if(body&&Object.keys(body).length)pendWrite(body)}}catch(e){}return saveCloud(true)}try{localStorage.setItem("mgr",JSON.stringify(C))}catch(e){}return Promise.resolve(true)};
/* 서버 PATCH(또는 전체 set)가 끝날 때까지 기다린다. 성공 true, 실패·미로그인 로컬만이면 로컬은 true. */
async function saveNowOk(){if(!AUTH.uid||!DB){await saveNow();return true}const r=await saveNow();return r===true}
/* 잠깐 실패해도 몇 번 다시 올린다. 장기 토벌처럼 알림을 저장 성공 뒤에 두려면 이걸 쓴다. */
async function saveNowRetry(n,gap){n=n||4;gap=gap||2500;for(let i=0;i<n;i++){if(await saveNowOk())return true;if(i<n-1)await new Promise(r=>setTimeout(r,gap*(i+1)))}return false}
function myUid(){let u=null;try{u=localStorage.getItem("mgr_uid")}catch(e){}if(!u){u="u"+Math.random().toString(36).slice(2,10)+Date.now().toString(36);try{localStorage.setItem("mgr_uid",u)}catch(e){}}return u}
// jc: 서버 규칙이 첫 저장 때 확인하는 비밀 코드(계정을 만들 때 입력한 값). 그 기기에 계정별로 기억한다.
const AUTH={uid:null,tok:null,rt:null,name:"",key:"",jc:""};
const EM=n=>n.toLowerCase()+"@magic-growth.local";
const errMsg=e=>{const k=Object.keys(ERR).find(x=>(e.message||"").startsWith(x));return k?ERR[k]:/API key/i.test(e.message||"")?"API 키가 올바르지 않다.":"로그인하지 못했다. ("+(e.message||e)+")"};
const keep=(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}};
const lget=k=>{try{return localStorage.getItem(k)||""}catch(e){return ""}};
/* 가입 시각 칭호(최초의 구세주·세계의 기원·암운을 걷어낸). 기준 시각은 data/game.js.
   확인을 마치면 C.stats.jck=JOIN_CK 를 남겨 다음 접속부터 묻지 않는다. 가입 시각 칭호를 더하면 JOIN_CK 를 1 올린다. */
const JOIN_CK=1;
async function checkFounder(){if(!C||(C.stats&&Number(C.stats.jck)>=JOIN_CK)||!AUTH.tok||!AUTH.key)return;try{
 const r=await fetch("https://identitytoolkit.googleapis.com/v1/accounts:lookup?key="+encodeURIComponent(AUTH.key),{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({idToken:AUTH.tok})});
 const j=await r.json(),at=Number(j&&j.users&&j.users[0]&&j.users[0].createdAt);if(!C||!at)return;titleState();
 if(at<FOUNDER_CUTOFF)C.founder=1;if(at<ORIGIN_CUTOFF)C.origin=1;if(at<VEIL_CUTOFF)C.stats.veil=1;C.stats.jck=JOIN_CK;save();
 const f=checkTitles().filter(t=>["founder","origin","veil"].includes(t[0]));if(!f.length)return;
 const top=["origin","founder","veil"].map(id=>f.find(t=>t[0]===id)).find(Boolean),tx={origin:"세계가 막 태어나던 베타 테스트를 함께해 주어 고맙다.",founder:"마법 성장기록의 첫 시절을 함께해 주어 고맙다.",veil:"암운이 걷히기까지 함께해 주어 고맙다."}[top[0]];
 alertBox(top[1],tx+"\n특별한 칭호 "+f.map(t=>"'"+t[1]+"'").join(", ")+"을(를) 받았다.\n기록 화면의 칭호 탭에서 장착할 수 있다.");if(!$("#v-hub").hidden)hub()}catch(e){}}
function fullRestore(){if(!UID)return null;const x=RESTORE_FULL.find(r=>r[1]===UID);if(!x)return null;if(C&&C.cmp&&C.cmp[x[0]])return null;
 const cur=C&&C.n?C:null,b=JSON.parse(JSON.stringify(x[2]));delete b.lh;
 if(cur){
  if((Number(cur.ex)||0)>(Number(b.ex)||0)){b.ex=cur.ex;b.lv=cur.lv}
  b.titles=Array.isArray(b.titles)?b.titles:[];(cur.titles||[]).forEach(t=>{if(!b.titles.includes(t))b.titles.push(t)});
  let paid=0;COMP.forEach(c=>{if(cur.cmp&&cur.cmp[c[0]]>0&&RS_REPAY.includes(c[0]))paid+=c[1]});
  b.gd=Math.max(Number(b.gd)||0,(Number(cur.gd)||0)-paid);
  b.inv=b.inv||{};Object.entries(cur.inv||{}).forEach(([k,n])=>{if((Number(n)||0)>(Number(b.inv[k])||0))b.inv[k]=n});
  if(RS_REPAY.some(id=>cur.cmp&&cur.cmp[id]>0)){const e={};COMP.forEach(c=>{if(RS_REPAY.includes(c[0])&&cur.cmp[c[0]]>0){Object.entries((c[6]||{}).inv||{}).forEach(([k,n])=>e[k]=(e[k]||0)+n)}});Object.entries(e).forEach(([k,n])=>{if(b.inv[k]>0)b.inv[k]=Math.max(Number(x[2].inv&&x[2].inv[k])||0,b.inv[k]-n)})}
  if(petsFix(cur).length){b.pets=cur.pets;b.pet=cur.pet}
  let ce=Number(cur.eggs)||0;COMP.forEach(c=>{if(RS_REPAY.includes(c[0])&&cur.cmp&&cur.cmp[c[0]]>0)ce-=((c[6]||{}).eggs||0)});if(ce>(Number(b.eggs)||0))b.eggs=ce;
  if(cur.pf&&!b.pf)b.pf=cur.pf;if(Array.isArray(cur.rel)&&!Array.isArray(b.rel))b.rel=cur.rel}
 b.cmp=Object.assign({},b.cmp||{});const now=Date.now();
 GRANT.forEach(g=>{if(g[1]===UID&&!b.cmp[g[0]])b.cmp[g[0]]=now});
 COMP.forEach(c=>{if(!RS_REPAY.includes(c[0])&&!b.cmp[c[0]])b.cmp[c[0]]=now});
 RS_REPAY.forEach(id=>delete b.cmp[id]);
 b.cmp[x[0]]=now;C=b;return x}
function checkGrant(){if(!C||!UID)return;C.cmp=C.cmp||{};const got=GRANT.filter(x=>x[1]===UID&&!C.cmp[x[0]]);if(!got.length)return;titleState();
 got.forEach(x=>{C.cmp[x[0]]=Date.now();const ts=(x[2]||[]).filter(id=>titleById(id)&&!C.titles.includes(id));ts.forEach(id=>C.titles.push(id));C.gd=(C.gd||0)+(x[3]||0);if(x[4]){C.inv=C.inv||{};C.inv.mana=(C.inv.mana||0)+x[4]}
  const wg=[];C.wps=Array.isArray(C.wps)?C.wps:[];C.wl=C.wl||{};(x[7]||[]).forEach(([wi,lv])=>{if(!WP[wi])return;if(!C.wps.includes(wi))C.wps.push(wi);lv=Math.min(5,Math.max(0,lv|0));if((C.wl["w"+wi]||0)<lv)C.wl["w"+wi]=lv;dexAdd("wp","w"+wi);wg.push(WP[wi][0]+(lv?" +"+lv:""))});
  const o8=x[8]||{},ex8=[];
  if(o8.lv>0&&(C.lv||1)<o8.lv){C.ex=Math.max(C.ex||0,xpAt(o8.lv));C.lv=lvOf(C.ex);ex8.push("레벨 "+C.lv)}
  if(o8.g&&GL.indexOf(o8.g)>GL.indexOf(C.g)){C.g=o8.g;ex8.push(o8.g+"등급")}
  if(Array.isArray(o8.a)&&o8.a.length&&o8.a.every(z=>AT.some(t=>t[0]===z))&&o8.a.join()!==(C.a||[]).join()){C.a=o8.a.slice();try{if(typeof dexSkOwn==="function")dexSkOwn()}catch(e){}ex8.push("속성 "+C.a.join("·"))}
  if(o8.rn>0){C.rn=C.rn||{};let ch=false;["pow","calm","wis","luck"].forEach(k=>{if((C.rn[k]||0)<o8.rn){C.rn[k]=Math.min(RN_MAX,o8.rn);ch=true}});if(ch)ex8.push("마력 각인 전부 "+Math.min(RN_MAX,o8.rn)+"단계")}
  if(o8.eggs>0){C.eggs=(Number(C.eggs)||0)+(o8.eggs|0);ex8.push("사역마의 알 +"+(o8.eggs|0))}
  if(o8.pet&&PETS[o8.pet]){petsFix(C);if(!C.pets.some(q=>q&&q.sp===o8.pet)){const q={id:"p"+Date.now().toString(36)+"g",sp:o8.pet,nm:PETS[o8.pet][1],xp:0,born:Date.now()};C.pets.push(q);if(!C.pet)C.pet=q.id;C.petSeen=C.petSeen||{};C.petSeen[o8.pet]=1;if(PETS[o8.pet][3]===3)C.stats.petLeg=1}ex8.push("사역마 "+PETS[o8.pet][2]+" "+PETS[o8.pet][1])}
  let pg=0;if(x[8]&&x[8].pwAdd>0){pg=x[8].pwAdd|0;C.b=(C.b||0)+pg}else if(x[8]&&x[8].pw){const tmp=C.wtmp&&C.wtmp.day===today()?(Number(C.wtmp.v)||1):0,cur=pw()-tmp;if(cur<x[8].pw){pg=x[8].pw-cur;C.b=(C.b||0)+pg}}
  const rw=[ex8.join(", "),pg?"전투력 +"+pg+(x[8].pw&&!x[8].pwAdd?" (→ "+x[8].pw+")":""):"",wg.length?"무기 "+wg.join(", "):"",ts.length?"칭호 "+ts.map(id=>"「"+titleById(id)[1]+"」").join(", "):"",x[3]?"골드 +"+x[3]:"",x[4]?"마력석 +"+x[4]:""].filter(Boolean).join(" · ");
  note("title",x[5]+": "+(rw||"이미 모두 가지고 있다"));setTimeout(()=>alertBox("🎁 "+x[5],x[6]+(rw?"\n\n받은 것: "+rw:"")),600)});save();regPlayer();if(!$("#v-hub").hidden)hub()}
let compBusy=false,compT=0;
async function checkComp(){if(!C||!AUTH.tok||!AUTH.key||compBusy||Date.now()-compT<60000)return;C.cmp=C.cmp||{};const todo=COMP.filter(x=>!C.cmp[x[0]]);if(!todo.length)return;compBusy=true;compT=Date.now();try{
 let at=0;try{const r=await fetch("https://identitytoolkit.googleapis.com/v1/accounts:lookup?key="+encodeURIComponent(AUTH.key),{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({idToken:AUTH.tok})});const j=await r.json();at=Number(j&&j.users&&j.users[0]&&j.users[0].createdAt)}catch(e){return}
 if(!C||!at)return;C.cmp=C.cmp||{};const got=todo.filter(x=>at<x[3]&&!C.cmp[x[0]]);
 // 기준 뒤에 가입한 계정은 받을 수 없으니, 다시 확인하지 않도록 표시만 해 둔다.
 todo.filter(x=>at>=x[3]).forEach(x=>C.cmp[x[0]]=-1);
 const cxTxt=x=>{const e=x[6]||{},a=["골드 +"+x[1]];if(x[2])a.push("마력석 +"+x[2]);Object.entries(e.inv||{}).forEach(([id,n])=>{const it=ITM.find(t=>t[0]===id);if(it&&n>0)a.push(it[1]+" +"+n)});if(e.eggs>0)a.push("사역마의 알 +"+e.eggs);return a.join(", ")};
 got.forEach(x=>{C.cmp[x[0]]=Date.now();C.gd=(C.gd||0)+x[1];C.inv=C.inv||{};if(x[2])C.inv.mana=(C.inv.mana||0)+x[2];const e=x[6]||{};Object.entries(e.inv||{}).forEach(([id,n])=>{if(ITM.some(t=>t[0]===id)&&n>0){C.inv[id]=(C.inv[id]||0)+n;try{dexAdd("it",id)}catch(_){}}});if(e.eggs>0)C.eggs=(C.eggs||0)+e.eggs;note("gift",x[4]+": "+cxTxt(x)+"을(를) 받았다.")});
 titleState();C.stats.maxGold=Math.max(C.stats.maxGold||0,C.gd||0);save();checkTitles();if(!got.length)return;
 got.forEach((x,i)=>setTimeout(()=>alertBox("🎁 "+x[4],x[5]+"\n\n받은 보상: "+cxTxt(x)),i*400));if(!$("#v-hub").hidden)hub()}finally{compBusy=false}}
async function idt(path,body){const r=await fetch("https://identitytoolkit.googleapis.com/v1/accounts:"+path+"?key="+encodeURIComponent(AUTH.key),{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});const j=await r.json();if(!r.ok)throw new Error((j.error&&j.error.message)||"ERR");return j}
async function refresh(){const r=await fetch("https://securetoken.googleapis.com/v1/token?key="+encodeURIComponent(AUTH.key),{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:"grant_type=refresh_token&refresh_token="+encodeURIComponent(AUTH.rt)});const j=await r.json();if(!r.ok)throw new Error("REFRESH");AUTH.tok=j.id_token;AUTH.rt=j.refresh_token;keep("mgr_rt",AUTH.rt);return j}
let ADM={},sct=null;
// 운영자는 Firestore meta/admins 에 있는 계정이다. 이름이나 코드에 적힌 계정으로는 판단하지 않는다.
// 로그인 때 한 번만 읽는다. 목록은 거의 안 바뀌고, 바뀌면 새로고침으로 충분해서 live 연결은 두지 않는다.
function admApply(data){const before=Object.keys(ADM).sort().join(),next={};
 if(data&&typeof data==="object")Object.keys(data).forEach(u=>{if(u&&data[u]!=null)next[u]=true});
 ADM=next;if(typeof admUI==="function")admUI();if(before!==Object.keys(ADM).sort().join()&&typeof $==="function"&&$("#v-hub")&&!$("#v-hub").hidden&&typeof hub==="function")hub()}
/* 서버 저장. 실패하면 조용히 넘어가지 않고 화면 위에 경고를 띄운다(저장이 다시 되면 사라진다). */
let saveErr="";
/* 저장 충돌 경고가 떠 있는 계정. 버튼을 누를 때까지 saveCloud 를 멈춘다. */
let saveClashHold="";
/* 저장이 거절된 이유. 상태 코드, 서버가 돌려준 문장, 다시 시도한 결과(saveDiag)를 나눠 안내 문구를 고른다. */
function saveCause(c){const raw=String(c||""),msg=String(lastSaveErr&&lastSaveErr.msg||"").replace(/\s+/g," ").trim(),kb=Number(lastSaveErr&&lastSaveErr.kb)||0,diag=String(saveDiag||"");
 const tp=tokProj(),dp=(String(FBU||"").match(/^https:\/\/([^.]+?)(-default-rtdb)?\./)||[])[1]||"";
 if(tp&&dp&&tp!==dp)return {id:"project",tp,dp};
 if(raw==="timeout"||/abort/i.test(raw))return {id:"timeout"};
 if(raw==="offline"||/failed to fetch|networkerror|load failed|offline/i.test(raw))return {id:"offline"};
 if(raw==="404")return {id:"gone"};
 if(raw==="400")return {id:"format",msg,kb};
 if(raw==="413")return {id:"size",kb};
 if(raw==="412")return {id:"clash"};
 if(raw==="401"||raw==="403"||/^40[13]\b/.test(raw)){
  if(/갱신 실패/.test(diag)||/expired|TOKEN_EXPIRED|credential is no longer valid/i.test(msg))return {id:"login"};
  if(/작은 저장 성공/.test(diag))return {id:"body",kb:kb||Number((diag.match(/(\d+)KB/)||[])[1])||0,msg};
  if(/쓰기 권한/.test(diag))return {id:"rule"};
  if(!AUTH.jc)return {id:"code"};
  return {id:"denied",code:raw,msg}}
 if(/^\d{3}$/.test(raw))return {id:"http",code:raw,msg};
 return {id:"unknown",code:raw,msg}}
function saveWarn(c){let w=$("#savewarn");
 if(!c){if(w)w.remove();saveErr="";lastSaveErr=null;return}
 const why=saveCause(c),key=why.id+"|"+(why.code||"")+"|"+(why.kb||"")+"|"+String(why.msg||"").slice(0,80);
 if(saveErr===key&&w)return;saveErr=key;if(!w){w=elT("div","fallbar");w.id="savewarn";w.style.cssText="margin:6px 0 12px;text-align:left";const a=document.querySelector("main > .sub")||$("#ntc");if(a)a.after(w);else{const main=document.querySelector("main");if(!main)return;main.prepend(w)}}
 w.innerHTML="";
 const title=elT("b",""),body=elT("span","");
 const say=(h,t)=>{title.textContent="⚠ "+h;body.textContent=t};
 if(why.id==="project")say("로그인 키와 데이터베이스가 서로 다른 프로젝트다.","웹 API 키는 '"+why.tp+"' 프로젝트이고, 데이터베이스는 '"+why.dp+"' 프로젝트다. 둘을 같은 프로젝트로 맞춘 뒤 다시 저장해야 한다.");
 else if(why.id==="timeout")say("서버 응답이 늦어 캐릭터를 아직 저장하지 못했다.","잠시 뒤에 자동으로 다시 시도한다. 그때까지 바뀐 내용은 이 브라우저에 남아 있다.");
 else if(why.id==="offline")say("네트워크에 연결되지 않아 캐릭터를 저장하지 못했다.","연결되면 자동으로 다시 저장한다. 그때까지 바뀐 내용은 이 브라우저에 남아 있다.");
 else if(why.id==="gone")say("데이터베이스 주소를 찾지 못해 캐릭터를 저장하지 못했다.","서버 주소가 맞는지 확인해야 한다.");
 else if(why.id==="format")say("서버가 캐릭터 기록의 형식을 거절했다.",(why.msg?"서버가 알린 이유: "+why.msg.slice(0,140)+". ":"")+(why.kb?why.kb+"KB. ":"")+"이름이나 설정에 서버가 받지 않는 문자가 있을 수 있다.");
 else if(why.id==="size")say("캐릭터 기록이 너무 커서 서버가 거절했다.",(why.kb?why.kb+"KB. ":"")+"프로필 사진을 줄인 뒤 다시 저장해 보자.");
 else if(why.id==="clash")say("다른 저장과 겹쳐 이번 저장이 거절되었다.","바뀐 내용은 이 브라우저에 남아 있다. 아래 버튼을 눌러 다시 저장해 보자.");
 else if(why.id==="login")say("로그인이 만료되어 캐릭터를 저장하지 못했다.","다시 로그인해야 서버에 남는다. 바뀐 내용은 이 브라우저에 남아 있다.");
 else if(why.id==="body")say("서버 규칙이 이 캐릭터 기록을 거절했다.","로그인은 정상이다. 기록"+(why.kb?" "+why.kb+"KB":"")+"가 규칙에 맞지 않는다. 운영자에게 이 화면을 보여 주자."+(why.msg?" ("+why.msg.slice(0,120)+")":""));
 else if(why.id==="rule")say("이 계정은 캐릭터를 서버에 쓸 권한이 없다.","데이터베이스 규칙에서 계정 저장이 막혀 있다. 운영자에게 이 화면을 보여 주자.");
 else if(why.id==="code")say("캐릭터를 서버에 처음 저장하려면 비밀 코드가 필요하다.","계정을 만들 때 입력한 비밀 코드를 넣으면 바로 저장된다. 그전까지는 이 브라우저에만 남는다.");
 else if(why.id==="denied")say("서버가 저장을 거절했다 (오류 "+why.code+").",(why.msg?why.msg.slice(0,140)+". ":"")+"다시 로그인한 뒤 다시 저장해 보자. 바뀐 내용은 이 브라우저에 남아 있다.");
 else if(why.id==="http")say("서버가 오류 "+why.code+"로 응답해서 저장하지 못했다.",why.msg?why.msg.slice(0,140):"잠시 뒤에 자동으로 다시 시도한다.");
 else say("캐릭터를 저장하지 못했다.",(why.code?why.code+". ":"")+(why.msg?why.msg.slice(0,140):"잠시 뒤에 자동으로 다시 시도한다."));
 w.append(title,document.createTextNode(" "),body);
 if(why.id==="code"){const f=elT("form","row");f.style.cssText="margin-top:8px;flex-wrap:nowrap";const i=elT("input");i.type="text";i.lang="ko";i.spellcheck=false;i.autocomplete="off";i.placeholder="비밀 코드";i.setAttribute("aria-label","비밀 코드");i.style.flex="1";const b=elT("button","btn","저장하기");b.type="submit";b.style.cssText="width:auto;margin:0;padding:9px 14px";f.append(i,b);
  f.onsubmit=async e=>{e.preventDefault();const v=i.value.trim().normalize("NFC");let ok=false;try{ok=await codeOk(v)}catch(x){}if(!ok){i.value="";i.placeholder="코드가 맞지 않다";return}AUTH.jc=v;keep("mgr_jc_"+AUTH.uid,v);saveErr="";saveCloud(true)};w.appendChild(f);return}
 const row=elT("div","row");row.style.marginTop="8px";const rb=elT("button","chip","다시 저장해 보기");rb.type="button";rb.onclick=()=>{saveErr="";saveClashHold="";saveCloud(true)};row.appendChild(rb);
 if(why.id==="login"||why.id==="denied"||why.id==="rule"||why.id==="body"){const lb=elT("button","chip","다시 로그인");lb.type="button";lb.onclick=()=>logOut();row.appendChild(lb)}
 w.appendChild(row)}
// 로그인 토큰이 어느 Firebase 프로젝트 것인지 읽는다(점검용).
function tokProj(){try{const p=JSON.parse(atob(String(AUTH.tok||"").split(".")[1].replace(/-/g,"+").replace(/_/g,"/")));return p.aud||""}catch(e){return ""}}
/* 저장이 401/403(권한 없음)으로 막히면 바로 포기하지 않고 차례로 다시 시도한다.
   ① 로그인 토큰이 만료됐을 수 있으니 새 토큰을 받아 다시 저장 ② 비밀 코드(jc)를 빼고 저장(이미 있는 계정) ③ 비밀 코드를 넣고 저장(처음 만드는 계정).
   그래도 안 되면 작은 값 하나만 저장해 보고, 결과를 경고에 함께 적어 원인(토큰·규칙·내용)을 짐작할 수 있게 한다. */
/* 저장은 계정 문서를 통째로 바꾸지 않는다. 마지막으로 서버에 반영된 캐릭터(accBase)와 지금 캐릭터를 견주어, 바뀐 칸만 PATCH 한다.
   레벨·경험치는 accounts/{계정}/prog 에도 같이 적어, 마을을 열 때와 출정에서 돌아올 때 읽는다. 계정 ts 가 더 새면 본문(경험·골드 포함)을 따르고 prog 를 맞춘다.
   보내기 전에 막히면 바뀐 칸만 mgr_pend_{계정} 에 남긴다. 캐릭터 전체 백업은 쓰지 않는다.
   전송은 한 번에 하나만(saveBusy). 겹치면 saveAgain 만 남기고, 끝난 뒤 최신 C 로 다시 diff 한다 → 같은 칸은 마지막 값만 나간다.
   PATCH 전에 accounts/.../ts 를 읽어, 내가 아는 accSeen 보다 크면 다른 기기·탭이 쓴 것으로 보고 서버본을 받은 뒤 합친다.
   경험·골드는 더 새 ts 본문에, 이 탭이 accBase 이후로 쌓은 미저장 증감(delta)만 더한다. 옛 절대값으로 덮지 않는다. */
const MY_SID=Math.random().toString(36).slice(2,10)+Date.now().toString(36);let saveDiag="",saveFix=false,saveLastCode="";let accSeen=null,lastPut=0;
let accBase=null,accReady=false,savePending=false,saveBusy=false,saveAgain=false,saveRetryT=null,saveWait=[],saveSoft=0;
/* 네트워크·타임아웃은 배너 전에 이 횟수만큼 조용히 다시 시도한다.
   탭을 오래 켜 둔 채 방치하면 한두 번 끊기는 일이 많아, 1회만 보면 ⚠ 이 너무 자주 떴다. */
const SAVE_SOFT_MAX=3;
/* accVer: 이 탭이 마지막으로 맞춘 계정 문서의 Firestore updateTime.
   저장은 이 값일 때만 들어가고, 다르면 그 사이 다른 쓰기가 끼었다는 뜻이다.
   기기 시계(ts)와 무관하므로 서버 지급 뒤 이 탭 저장이 ts 를 덮어도 변경을 알아챈다. */
let accVer="",accVerUid="";
function accVerGet(){return accVerUid&&accVerUid===AUTH.uid?accVer:""}
function accVerSet(v){accVer=v||"";accVerUid=AUTH.uid||""}
function accVerNewer(a,b){if(!a)return false;if(!b)return true;
 const norm=s=>{const m=/^(.*?)(?:\.(\d+))?Z$/.exec(s);return m?m[1]+"."+String(m[2]||"").padEnd(9,"0"):s};
 return norm(a)>norm(b)}
function accClash(e){return!!(e&&(e.fs==="FAILED_PRECONDITION"||e.fs==="ABORTED"))}
/* 이 탭의 계정 쓰기를 한 줄로 세워, 같은 탭 쓰기끼리 버전 조건에 걸리지 않게 한다. */
let accWriteQ=Promise.resolve(),accWriteN=0;
function accWriteRun(fn){accWriteN++;const p=accWriteQ.then(fn,fn).finally(()=>{accWriteN--});accWriteQ=p.catch(()=>{});return p}
async function accWriteIdle(){while(accWriteN>0)await accWriteQ}
/* 이 탭의 부분 쓰기(apiAccountWrite·readProg). 버전이 맞으면 쓰고 accVer 를 올린다.
   다른 쓰기가 끼었으면 fallback 일 때만 예전처럼 조건 없이 쓰고, accVer 는 그대로 둬 다음 sync 가 본문을 받게 한다. */
function accSidePatch(body,fallback){const uid=AUTH.uid;
 return accWriteRun(async()=>{const ref=accDoc("accounts/"+uid),ver=uid===AUTH.uid?accVerGet():"";
  if(!ver)return ref.patch(body);
  const opt={ifVer:ver};
  try{const r=await ref.patch(body,opt);if(uid===AUTH.uid&&accVerGet()===ver&&opt.ver)accVerSet(opt.ver);return r}
  catch(e){if(!accClash(e)||!fallback)throw e;return ref.patch(body)}})}
const savePayload=jc=>{const p={c:C,ts:Date.now(),sid:MY_SID,prog:{lv:C.lv||1,ex:C.ex||0,xv:C.xv||2}};if(jc)p.jc=AUTH.jc;lastPut=p.ts;return p};
function wakeSave(ok){const w=saveWait;saveWait=[];w.forEach(r=>{try{r(!!ok)}catch(e){}})}
function accMark(sent){try{accBase=JSON.parse(JSON.stringify(sent||C))}catch(e){accBase=null}}
function diffFlat(a,b,path,out){if(a===b)return;const ao=a&&typeof a==="object",bo=b&&typeof b==="object";
 if(!ao||!bo||Array.isArray(a)||Array.isArray(b)){if(JSON.stringify(a)!==JSON.stringify(b))out[path]=b===undefined?null:b;return}
 const keys={};Object.keys(a).forEach(k=>{keys[k]=1});Object.keys(b).forEach(k=>{keys[k]=1});
 Object.keys(keys).forEach(k=>{const np=path+"/"+k;if(!Object.prototype.hasOwnProperty.call(b,k))out[np]=null;else diffFlat(a[k],b[k],np,out)})}
/* 저장 직전 안전장치. c/pets 는 배열 통째로 PATCH 되므로 C 에서 빠진 사역마는 서버에서도 지워진다.
   서버 기준점(accBase)에 있던 사역마가 C 에 없고 petGone(보내 주기)에도 없으면 C 에 되살린다.
   보내 주기는 petGone, 서버가 지운 사역마는 동기화된 accBase 에 반영돼 있어 되살리지 않는다.
   빠진 채 c/pets 만 빼고 보내면 accBase 가 빠진 목록으로 바뀌어 다음 저장에서 지워지므로 되살린다. */
function petsKeep(){if(!C||!accBase)return 0;
 const bp=accBase.pets,base=Array.isArray(bp)?bp:(bp&&typeof bp==="object"?accFsPetsArray(bp):[]);if(!base.length)return 0;
 const cur=petsFix(C),gone=C.petGone||{},have={};cur.forEach(q=>{if(q&&q.id)have[q.id]=1});
 let n=0;base.forEach(q=>{if(!q||!q.id||have[q.id]||gone[q.id])return;cur.push(JSON.parse(JSON.stringify(q)));have[q.id]=1;n++});
 if(n)try{console.warn("[pets] 저장에서 빠질 뻔한 사역마 "+n+"마리를 되살렸다.")}catch(e){}
 return n}
function accDiff(sent){const out={},b=accBase||{};diffFlat(b,sent,"c",out);
 /* 보스 횟수(c/wb)는 day·h·d·w 를 한 묶음으로 보낸다. d 만 따로 가면 다른 기기가 바꾼 h(오후)에 오전 횟수가 붙는다. */
 if(sent.wb&&Object.keys(out).some(k=>k.indexOf("c/wb/")===0))["day","h","d","w"].forEach(k=>{if(sent.wb[k]!=null)out["c/wb/"+k]=sent.wb[k]});
 if((Number(b.lv)||0)!==(Number(sent.lv)||0)||(Number(b.ex)||0)!==(Number(sent.ex)||0)||(Number(b.xv)||0)!==(Number(sent.xv)||0)){out["prog/lv"]=sent.lv||1;out["prog/ex"]=sent.ex||0;out["prog/xv"]=sent.xv||2}
 /* 서버 권위 칸은 클라 PATCH 로 지우거나 덮지 않는다.
    · c/pex·pexpay: pexStripPatch
    · c/lh·c/clue·lhpay·cluepay: tripStripPatch (출발·정산 서버)
    · c/ncN·c/ncD(밤하늘천 일일): craftStripPatch (항상). 규칙은 scripts/ncloth-rules-fragment.txt
    · c/cmN·c/cmD(칼로웰 채굴 일일): calmineStripPatch (항상). 규칙 scripts/calmine-rules-fragment.txt
    · c/flags/flag/{facKey}·c/fu·c/wfu(시설·등대 일일): facStripPatch. 규칙 scripts/fu-rules-fragment.txt
    · c/guild(협회 가입): guildStripPatch. 규칙 scripts/guild-rules-fragment.txt */
 if(typeof pexStripPatch==="function")pexStripPatch(out);else Object.keys(out).forEach(k=>{if(k==="c/pex"||k.indexOf("c/pex/")===0)delete out[k]});
 if(typeof tripStripPatch==="function")tripStripPatch(out);
 if(typeof shadyStripPatch==="function")shadyStripPatch(out);
 if(typeof craftStripPatch==="function")craftStripPatch(out);
 if(typeof calmineStripPatch==="function")calmineStripPatch(out);
 if(typeof facStripPatch==="function")facStripPatch(out);
 if(typeof dlvStripPatch==="function")dlvStripPatch(out);
 if(typeof guildStripPatch==="function")guildStripPatch(out);
 return out}
function clearPend(){if(!AUTH.uid)return;try{localStorage.removeItem("mgr_pend_"+AUTH.uid)}catch(e){}}
function pendWrite(slim){if(!AUTH.uid||!slim||!Object.keys(slim).length)return;try{localStorage.setItem("mgr_pend_"+AUTH.uid,JSON.stringify(Object.assign({_t:Date.now()},slim)))}catch(e){}}
/* 매지컬 마치 xpay·타락 sync 뒤: pend 에 남은 옛 절망(c/dz·dzT)만 지운다. 다른 미저장 칸은 유지. */
function pendStripDz(){const p=pendRead();if(!p||!p.fields)return;let ch=0;["c/dz","c/dzT"].forEach(k=>{if(Object.prototype.hasOwnProperty.call(p.fields,k)){delete p.fields[k];ch=1}});if(!ch)return;if(!Object.keys(p.fields).length){clearPend();return}try{localStorage.setItem("mgr_pend_"+AUTH.uid,JSON.stringify(Object.assign({_t:p.t||Date.now()},p.fields)))}catch(e){}}
function pendRead(){if(!AUTH.uid)return null;try{const raw=localStorage.getItem("mgr_pend_"+AUTH.uid);if(!raw)return null;const f=JSON.parse(raw);if(!f||typeof f!=="object")return null;const t=Number(f._t)||0;const fields={};Object.keys(f).forEach(k=>{if(k==="_t")return;if(k.indexOf("c/")===0||k.indexOf("prog/")===0)fields[k]=f[k]});
  /* 예전 형식(_t 없음·경로 접두 없음)도 칸만 모은다. */if(!Object.keys(fields).length)Object.keys(f).forEach(k=>{if(k!=="_t")fields[k]=f[k]});return{t,fields}}catch(e){return null}}
/* pend 복원: 서버 권위 칸(c/pex·c/lh·c/clue·c/ncN·c/ncD·c/cmN·c/cmD·시설 flag·c/fu·c/wfu)은 로컬에 되살리지 않는다. */
function applyPend(obj,fields){
 /* 보스 횟수는 덮지 않고 합친다(다른 반나절의 옛 횟수를 버린다). h 가 없는 옛 형식만 아래에서 그대로 붙인다. */
 const pw=fields&&(fields["c/wb"]||(fields["c/wb/h"]?{day:fields["c/wb/day"],h:fields["c/wb/h"],d:fields["c/wb/d"],w:fields["c/wb/w"]}:null));if(pw)obj.wb=wbMerge(obj.wb,pw);
 Object.keys(fields||{}).forEach(path=>{if(path.indexOf("c/")!==0)return;if(pw&&(path==="c/wb"||path.indexOf("c/wb/")===0))return;if(path==="c/pex"||path.indexOf("c/pex/")===0)return;if(path==="c/lh"||path.indexOf("c/lh/")===0||path==="c/clue"||path.indexOf("c/clue/")===0)return;if(path==="c/ncN"||path==="c/ncD")return;if(path==="c/cmN"||path==="c/cmD")return;if(path==="c/fu"||path.indexOf("c/fu/")===0||path==="c/wfu")return;if(path.indexOf("c/flags/flag/")===0&&typeof FAC_KEY==="object"&&FAC_KEY[path.slice("c/flags/flag/".length)])return;const parts=path.split("/").slice(1);let o=obj;for(let i=0;i<parts.length-1;i++){const k=parts[i];if(!o[k]||typeof o[k]!=="object")o[k]={};o=o[k]}const last=parts[parts.length-1];
  /* 영구 전투력 가산 C.b: 낡은 pend 가 더 작은 값으로 깎지 않게 max.
     회귀 직후(서버 rsv 가 앞선 뒤)에는 pend 를 비우므로 여기로 옛 큰 b 가 안 들어온다. */
  if(last==="b"){if(fields[path]==null)return;o.b=Math.max(Number(o.b)||0,Number(fields[path])||0);return}
  if(fields[path]==null)delete o[last];else o[last]=fields[path]})}
/* 영구 전투력 가산 C.b: 일반 sync 때만 양쪽 max.
   회귀(rsv 더 새)에서는 호출하지 않는다 — 리셋된 서버본(회귀)이 우선, 옛 큰 b 를 되살리지 않음. */
function keepPwBonus(dst,src){if(!dst||!src)return dst;const a=Math.max(0,Number(dst.b)||0),b=Math.max(0,Number(src.b)||0);if(b>a)dst.b=b;return dst}
/* PATCH 의 c/b 가 accBase 보다 작거나 null 이면 보내지 않는다(일반 하향 쓰기 금지).
   회귀 직후 accBase 는 서버본으로 맞춰 두므로, 리셋된 낮은 b 는 그대로 유지된다. */
function accPwBonusPatch(body,base){if(!body||!Object.prototype.hasOwnProperty.call(body,"c/b"))return body;
 const bb=Math.max(0,Number(base&&base.b)||0),nb=body["c/b"]==null?NaN:Number(body["c/b"]);
 if(!(nb>bb))delete body["c/b"];return body}
/* 장기 토벌·단서(다기기 합침).
   · got[sd] 가 있으면 그 시드 진행은 로컬·원격 모두 버린다(정산 완료·유령 진행 금지).
   · 한쪽만 진행이면 그쪽을 지킨다(로컬 없음≠정산. 예전엔 null 을 반환해 서버 진행을 지웠다).
   · 둘 다 진행이면 더 늦은 t0. pend 로 지우는 문제는 applyPend 에서 막는다. */
function pickTrip(local,remote,got){
 const L0=local&&typeof local==="object"?local:null,R0=remote&&typeof remote==="object"?remote:null;
 const claimed=t=>{const sd=String(t&&t.sd||"");return!!(sd&&got&&got[sd])};
 const L=L0&&!claimed(L0)?L0:null,R=R0&&!claimed(R0)?R0:null;
 if(!L)return R;if(!R)return L;
 return(Number(L.t0)||0)>=(Number(R.t0)||0)?L:R}
function tripClaimed(local,remote,got){return!(local&&typeof local==="object")&&!!(remote&&typeof remote==="object")&&!!(got&&got[String(remote.sd||"")])}
/* 서버 회귀 번호(c.rsv · FS rr/{uid})가 이 탭보다 크면, 회귀 전 캐릭터로 PATCH/set 하지 말고 서버본을 받는다.
   ts 레이스로 accSync 를 놓친 옛 탭이 레벨·골드·가방만 되돌리는 것을 막는다.
   c.rsv: accSyncIfNewer 가 방금(RST_RSV_FRESH 안) 읽은 값을 다시 쓴다. 저장 1회에 같은 칸을 또 읽지 않는다.
   rr/{uid}: 운영자 개인 회귀 때만 바뀐다. 서버가 c.rsv 를 먼저 쓰고 rr 을 나중에 쓰므로 RST_RR_TTL 동안 담아 둔다. */
const RST_RSV_FRESH=5000,RST_RR_TTL=300000;
let accRsvSeen={u:"",v:0,at:0},rrSeen={u:"",v:0,at:0};
function accRsvNote(v){if(AUTH.uid)accRsvSeen={u:AUTH.uid,v:Math.max(0,Number(v)||0),at:Date.now()}}
async function rstDueRemote(){if(!AUTH.uid||!accFsReady())return 0;let due=0;const uid=AUTH.uid,now=Date.now();
 if(accRsvSeen.u===uid&&now-accRsvSeen.at<RST_RSV_FRESH)due=accRsvSeen.v;
 else try{const sn=await accDoc("accounts/"+uid+"/c/rsv").get();accRsvNote(sn.exists?sn.data():0);due=Math.max(due,Number(sn.exists?sn.data():0)||0)}catch(e){}
 if(rrSeen.u===uid&&now-rrSeen.at<RST_RR_TTL)due=Math.max(due,rrSeen.v);
 else try{if(!FS&&typeof FB_PROJECT==="string"&&FB_PROJECT&&typeof fsdb==="function")FS=fsdb(FB_PROJECT);
  if(FS){const sn=await FS.doc("rr/"+uid).get();const v=sn.exists?Number((sn.data()||{}).id)||0:0;rrSeen={u:uid,v,at:now};due=Math.max(due,v)}}catch(e){}
 return due}
async function rstAbortStaleSave(){if(!AUTH.uid||!C||!accFsReady())return false;const due=await rstDueRemote();if(!(due>(Number(C.rsv)||0)))return false;
 try{clearPend()}catch(e){}
 try{const full=await accDoc("accounts/"+AUTH.uid).get();if(!full.exists)return true;const d=full.data()||{},ch=d.c;
  /* 회귀 서버본으로 통째 교체. keepPwBonus 금지 — 옛 C.b 가 더 커도 회귀 우선.
     장기·단서는 서버본에 남아 있어도 강제 취소(진행·완료 미수령 포함, 보상 없음).
     알 부화·재고는 0(옛 서버본에 남아 있어도). */
  if(ch&&typeof ch==="object"&&(Number(ch.rsv)||0)>=due){C=JSON.parse(JSON.stringify(ch));petsFix(C);C.lh=null;C.clue=null;C.lhGot={};C.clueGot={};try{lhNtClear()}catch(e){}try{if(typeof clueNtClear==="function")clueNtClear()}catch(e){}
   try{if(typeof eggRstAbort==="function")eggRstAbort(C);else{C.egg=null;C.eggs=0;C.eggsEv=0;C.eggsEv2=0;C.eggsEv3=0}}catch(e){C.egg=null;C.eggs=0;C.eggsEv=0;C.eggsEv2=0;C.eggsEv3=0}
   accSeen=Number(d.ts)||Date.now();accVerSet(full.ver);accMark(C);accReady=true;
   try{keep("mgr_rr_"+AUTH.uid,String(due))}catch(e){}
   try{whoLastSent=null;duLastSent=null;if(typeof whoPut==="function")whoPut(true)}catch(e){}}
 }catch(e){}
 return true}
/* 서버(Functions)·운영 도구가 계정에 쓴 sid. ts 만 올라가도 accSync 는 하되, '다른 기기' 토스트는 띄우지 않는다.
   클라 MY_SID(랜덤)와 구분. 새 Functions 가 sid 를 쓰면 여기에도 넣는다. */
const ACC_SID_SERVER={xpay:1,frsync:1,pettr:1,pex:1,shady:1,craft:1,fac:1,wflight:1,calmine:1,dev:1,lh:1,clue:1,"fr-ghost":1,"admin-grant":1,"admin-rst":1};
/* 서버 Functions(craft/shady/pex) 직후 sync·저장 잠금.
   예전: SyncBg 가 accSeen=0 으로 무조건 계정 전체를 다시 받음 → 다운로드·과금↑.
   지금:
     1) 서버가 계정에 쓴 ts 를 done.accTs 로 내려줌(워터마크).
     2) 먼저 계정 문서를 한 번 받아 ts >= accTs 면 바로 합친다(대부분 읽기 1회).
     3) 아직이면 accWaitAccTs: ts 칸만 간격을 늘려 가며(0.2→0.4→0.8→1.6→2초) 확인한 뒤 합친다.
     4) 대기 중 accServerHold>0 → saveCloud 가 PATCH 를 미룸
        (응답만 보고 sync 전에 클라가 옛 diff 로 서버 지급을 덮는 레이스 방지).
     5) accTs 없음·타임아웃·오류 → accSeen=0 강제 sync 한 번(안전망만).
   accSeen 은 accTs-1 이하로 내려 두고 sync 한다. 이 탭 시계가 앞서 lastPut 이 서버 ts 보다 커도 서버 지급을 놓치지 않게.
   hold 는 중첩 가능(연속 제작 등). leave 후 savePending 이면 saveCloud 재시도. */
let accServerHold=0;
function accServerHoldEnter(){accServerHold++}
function accServerHoldLeave(){accServerHold=Math.max(0,(accServerHold|0)-1)}
async function accWaitAccTs(accTs,ms){
 accTs=Math.floor(Number(accTs)||0);ms=Math.max(0,Number(ms)||8000);
 if(!AUTH||!AUTH.uid||!accFsReady()||!(accTs>0))return false;
 const t0=Date.now(),path="accounts/"+AUTH.uid+"/ts";
 /* ts 칸만 필드 마스크로 받는다. 방금 문서를 받았으므로 먼저 기다린 뒤 확인한다. 8초면 확인 7번. */
 let gap=200;
 for(;;){const left=ms-(Date.now()-t0);if(left<=0)break;
  await new Promise(r=>setTimeout(r,Math.min(gap,left)));gap=Math.min(2000,gap*2);
  try{const sn=await accDoc(path).get();const v=sn.exists?Number(sn.data())||0:0;if(v>=accTs)return true}catch(e){}}
 return false}
function accSeenBelow(want){if(accSeen!=null&&Number(accSeen)>=want)accSeen=want-1}
async function accSyncAfterServer(accTs,after){
 /* 첫 줄에서 hold++ — caller 가 await 전에 saveCloud 를 불러도 잠금이 먼저 잡힌다. */
 accServerHoldEnter();
 try{
  const want=Math.floor(Number(accTs)||0);
  let ready=false;
  if(want>0){
   try{accSeenBelow(want);await accSyncIfNewer(true);ready=accSeen!=null&&Number(accSeen)>=want}catch(e){ready=false}
   if(!ready){
    try{ready=await accWaitAccTs(want,8000)}catch(e){ready=false}
    if(ready){try{accSeenBelow(want);await accSyncIfNewer(true)}catch(e){}}
   }
  }
  if(!ready){
   /* 워터마크 미도달·구 서버(accTs 없음)·일시 오류: 예전처럼 한 번만 강제 sync */
   try{if(typeof accSeen!=="undefined")accSeen=0;if(typeof accSyncIfNewer==="function")await accSyncIfNewer()}catch(e){}
  }
 }finally{
  accServerHoldLeave();
  try{if(typeof after==="function")after()}catch(e){}
  try{if(savePending&&typeof saveCloud==="function")saveCloud()}catch(e){}
 }
}
/* 서버 ts 가 내가 본 것보다 크면 서버 캐릭터를 기준으로 삼고, 사역마·진행을 합친다.
   경험·골드·절망(dz): 서버본 절대값 + (이 탭 C − accBase) 미저장 증감. 옛 절대값으로 덮지 않는다.
   절망 예(일반 sync): 로컬만 50→0 회복(미저장), 서버는 아직 50인데 ts 만 오른 경우.
     dDz=0−50 → 서버본에 −50 을 더해 회복분을 지킨다.
   매지컬 마치 xpay · 장기/단서 lh|clue: 서버가 resolveMarchStartDz 로 회복을 이미 반영하므로
     dDz 를 다시 적용하지 않는다(이중 차감 금지). pend 옛 c/dz 도 지운다.
   타락(rem.fall): 서버 절망(100) 유지. dDz 로 71 등으로 내려 보이지 않게 한다.
   이미 정산한 장기/단서(claimed)는 보상 직후 수치(dz·dzT·gd·ex…)를 통째로 이 탭 값을 쓴다(타락 시 제외).
   토스트: 다른 탭의 MY_SID 일 때만. 서버 sid·이 탭 MY_SID·sid 없음은 생략
   (서버 지급 직후 이 탭 PATCH 가 sid 를 덮거나, sync 중 자기 쓰기가 끼면 오탐이 났다). */
/* 동기화 확인 시각. accSyncIfStale 이 짧은 간격의 반복 확인을 건너뛸 때 쓴다. */
let accHeadAt=0;
/* full=true: 서버 지급 직후처럼 ts 가 거의 확실히 새로운 경우. 머리 칸 확인 없이 본문을 바로 받는다.
   accSeen<=0(강제 sync)도 같다. */
async function accSyncIfNewer(full){if(!AUTH.uid||!C||!accFsReady()||accSeen==null)return false;
 /* Firestore 는 문서 한 장이 읽기 단위지만, 내려받는 양은 고른 칸만큼이다.
    평소에는 ts·sid·c.rsv 머리 칸만 받고, ts 가 더 새로울 때만 계정 본문 전체를 받는다.
    영수증 pays 는 이 문서에 없다. prog 는 village readProg 등 별도 경로. */
 let remoteTs=0,rem=null,sidRaw="",remoteVer="";
 /* 문서 버전을 알면 버전이 바뀌었는지로 판단한다. 강제 sync(accSeen<=0)와 버전을 모를 때는 ts 를 본다. */
 const changed=(ts,ver)=>{const mineVer=accVerGet();
  if(mineVer&&ver&&Number(accSeen)>0)return accVerNewer(ver,mineVer);
  return ts>Number(accSeen)};
 try{
  await accWriteIdle();
  if(!full&&Number(accSeen)>0){const h=await accFsHead(AUTH.uid);accHeadAt=Date.now();
   remoteTs=h?h.ts:0;accRsvNote(h?h.rsv:0);
   if(accWriteN>0)await accWriteIdle();
   if(!changed(remoteTs,h&&h.ver))return false}
  const sn=await accDoc("accounts/"+AUTH.uid).get();accHeadAt=Date.now();
  const d=sn.exists?sn.data():null;
  remoteTs=d?Number(d.ts)||0:0;remoteVer=sn.ver||"";accRsvNote(d&&d.c?d.c.rsv:0);
  if(accWriteN>0)await accWriteIdle();
  if(!changed(remoteTs,remoteVer))return false;
  rem=d&&d.c;sidRaw=d&&d.sid!=null?d.sid:""}catch(e){return false}
 if(!rem||typeof rem!=="object"){accSeen=remoteTs;accVerSet(remoteVer);return false}
 const d={c:rem,sid:sidRaw,ts:remoteTs};
 const mine=JSON.parse(JSON.stringify(C)),base=accBase;
 /* 서버 rsv 가 더 크면 시즌·개인 회귀다. 옛 탭으로 회귀를 되돌리지 않는다. */
 const rstNewer=(Number(rem.rsv)||0)>(Number(mine.rsv)||0);
 C=JSON.parse(JSON.stringify(rem));keepMerge(C,mine);
 /* 반나절이 넘어간 뒤 sync 하면 wb.h 가 옛 오전 id 로 남을 수 있다. bossDay 로 현재 반나절에 맞추고 d 를 리셋.
    TODO(보스 리뉴얼): 횟수·반나절 경계를 서버 권위로 옮기면 이 클라 보정은 제거. */
 try{if(typeof bossDay==="function")bossDay()}catch(e){}
 /* 일반: C.b max 보호. 회귀: 서버본 b 그대로(더 큰 로컬 b 되살리기 금지). */
 if(!rstNewer)keepPwBonus(C,mine);
 /* 회귀: 장기 토벌·단서 강제 취소. pickTrip 으로 옛 탭 진행(완료 미수령 포함)을 되살리지 않는다.
    알: 부화·재고 전부 0(옛 탭·keepMerge 되살리기 금지). */
 if(rstNewer){C.lh=null;C.clue=null;C.lhGot={};C.clueGot={};
  try{if(typeof eggRstAbort==="function")eggRstAbort(C);else{C.egg=null;C.eggs=0;C.eggsEv=0;C.eggsEv2=0;C.eggsEv3=0}}catch(e){C.egg=null;C.eggs=0;C.eggsEv=0;C.eggsEv2=0;C.eggsEv3=0}
  try{lhNtClear()}catch(e){}try{if(typeof clueNtClear==="function")clueNtClear()}catch(e){}
  try{clearPend()}catch(e){}try{whoLastSent=null;duLastSent=null;if(typeof whoPut==="function")whoPut(true)}catch(e){}}
 else{
  /* lhGot/clueGot 는 정산 판별에 쓰므로 먼저 합친다(로컬에만 있는 시드 유지). */
  if(mine.lhGot&&typeof mine.lhGot==="object")C.lhGot=Object.assign({},mine.lhGot,C.lhGot||{});
  if(mine.clueGot&&typeof mine.clueGot==="object")C.clueGot=Object.assign({},mine.clueGot,C.clueGot||{});
  C.lh=pickTrip(mine.lh,rem.lh,C.lhGot);C.clue=pickTrip(mine.clue,rem.clue,C.clueGot)}
 /* 이 탭이 그 시드를 이미 정산(got)했는데 서버만 옛 진행이면, 보상을 서버 옛값으로 되돌리지 않는다.
    (진행 없음+서버만 있음은 정산이 아님 → pickTrip 이 서버 진행을 살림)
    lh/clue sid: 서버 지급이 권위. mine 덮어쓰기 금지(클라 가산 없음).
    TODO(삭제): 아래 claimed 분기·tripClaimed 는 구클라(로컬 가산) 이행용. 구클라 소진 후 제거. */
 const sidNow0=String(d.sid||"");
 const tripPay=sidNow0==="lh"||sidNow0==="clue";
 const claimed=!rstNewer&&!tripPay&&(tripClaimed(mine.lh,rem.lh,mine.lhGot)||tripClaimed(mine.clue,rem.clue,mine.clueGot));
 if(claimed){
  /* TODO(삭제): 구클라 정산 직후 보호 — 서버에 옛 lh/clue 가 남아 있어도 보상·절망은 이 탭(mine).
     서버 지급 이관 후 새 클라는 tripPay 로 여기 안 탐. 구클라·옛 탭 소진되면 claimed 블록 전체 삭제. */
  if(mine.inv&&typeof mine.inv==="object")C.inv=JSON.parse(JSON.stringify(mine.inv));
  if(mine.stats&&typeof mine.stats==="object")C.stats=Object.assign({},mine.stats);
  if(mine.eggs!=null)C.eggs=mine.eggs;if(mine.eggsEv!=null)C.eggsEv=mine.eggsEv;if(mine.eggsEv2!=null)C.eggsEv2=mine.eggsEv2;if(mine.eggsEv3!=null)C.eggsEv3=mine.eggsEv3;
  if(mine.eggDone!=null)C.eggDone=Math.max(Number(C.eggDone)||0,Number(mine.eggDone)||0)||undefined;
  if(mine.egg===null)C.egg=null;else if(mine.egg!==undefined)C.egg=mine.egg;
  try{if(typeof eggClearIfDone==="function")eggClearIfDone(C)}catch(e){}
  if(mine.clp)C.clp=mine.clp;if(mine.gd!=null)C.gd=mine.gd;if(mine.ex!=null){C.ex=mine.ex;if(mine.lv!=null)C.lv=mine.lv;if(mine.xv!=null)C.xv=mine.xv}
  if(rem.fall||sidNow0==="xpay")C.dz=Math.max(0,Math.min(100,Number(rem.dz)||(rem.fall?100:0)));
  else{if(mine.dz!=null)C.dz=mine.dz;if(mine.dzT!=null)C.dzT=mine.dzT}}
 else if(!rstNewer&&base){
  /* 미저장 증감. 절망 dDz가 음수면 자연 회복·공명 등으로 이 탭만 내린 분. 서버 옛 dz 로 덮지 않는다.
     (탭 숨김이면 saveCloud 가 PATCH 를 미룬다. 일반 sync 는 dDz 로 지킨다.)
     xpay·lh·clue: 서버가 미저장 회복을 이미 반영하므로 dDz 를 다시 빼지 않는다.
     타락(rem.fall): 서버 절망 100이 권위. dDz 로 71처럼 보이게 두지 않는다. */
  const dEx=(Number(mine.ex)||0)-(Number(base.ex)||0),dGd=(Number(mine.gd)||0)-(Number(base.gd)||0),dDz=(Number(mine.dz)||0)-(Number(base.dz)||0);
  const sidNow=String(d.sid||"");
  if(dEx){C.ex=Math.max(0,(Number(C.ex)||0)+dEx);C.lv=typeof lvOf==="function"?lvOf(C.ex):(mine.lv||C.lv);if(mine.xv!=null)C.xv=mine.xv}
  if(dGd)C.gd=Math.max(0,(Number(C.gd)||0)+dGd);
  if(rem.fall){C.dz=Math.max(0,Math.min(100,Number(rem.dz)||100))}
  else if(dDz&&sidNow!=="xpay"&&!tripPay){const floor=typeof dzFloorToday==="function"?dzFloorToday():0;C.dz=Math.max(floor,Math.min(100,(Number(C.dz)||0)+dDz));if(mine.dzT!=null)C.dzT=Math.max(Number(C.dzT)||0,Number(mine.dzT)||0)}}
 /* xpay·lh·clue·타락: pend 옛 c/dz 가 서버 절망을 덮지 않게(claimed 분기 포함). */
 if(String(d.sid||"")==="xpay"||tripPay||rem.fall){try{pendStripDz()}catch(e){}}
 /* 받은 선물함은 ginbox 서버 권위. 계정 rg/gs 는 옛 기기 합치기용으로만 정리한다. */
 try{giftBoxMerge(C,mine)}catch(e){}
 try{if(typeof eggFix==="function")eggFix()}catch(e){}
 /* 재계약 시험 합격 보상이 저장되기 전이면 서버본 위에 다시 얹는다(js/trial.js trKeepWin). */
 if(!rstNewer&&typeof trKeepWin==="function")try{trKeepWin(C,rem)}catch(e){}
 /* 회귀: accBase=서버본(낮은 b 포함). 일반: accBase=rem, C.b 만 더 크면 rem.b 기준으로 PATCH 되살림. */
 accSeen=Number(d.ts)||remoteTs;accVerSet(remoteVer);accMark(rstNewer?C:rem);accReady=true;
 if(!rstNewer&&accBase&&(Number(C.b)||0)>(Number(rem.b)||0)){accBase.b=Math.max(0,Number(rem.b)||0);savePending=true}
 /* 로컬 부화(eggDone·egg=null)를 sync 가 흡수했으면 서버에 바로 밀어 옛 egg 가 권위로 남지 않게 한다. */
 if(!rstNewer&&((!C.egg&&rem.egg)||(Number(C.eggDone)||0)>(Number(rem.eggDone)||0))){savePending=true;try{saveCloud(true)}catch(e){}}
 const sid=String(d.sid||"");
 const quiet=!sid||sid===MY_SID||!!ACC_SID_SERVER[sid];
 try{if(!quiet&&typeof toast==="function")toast("다른 기기·탭에서 기록이 바뀌어 맞추었다.")}catch(e){}
 try{lhNtArm()}catch(e){}try{if(typeof clueNtArm==="function")clueNtArm()}catch(e){}
 try{if(typeof hubLH==="function"&&$("#v-hub")&&!$("#v-hub").hidden)hubLH()}catch(e){}
 try{if(typeof drawDQ==="function"&&$("#v-hub")&&!$("#v-hub").hidden)drawDQ()}catch(e){}
 try{if(typeof clueDraw==="function"&&$("#v-ord")&&!$("#v-ord").hidden)clueDraw()}catch(e){}
 try{if(typeof drawPex==="function"&&$("#v-growth")&&!$("#v-growth").hidden&&grTab==="shop")drawPex()}catch(e){}
 /* 받은 공명: 펼쳐 있을 때만 res/ 맞춤(접혀 있으면 GET 안 함). */
 try{if(typeof applyRes==="function"&&typeof rqIsOpen==="function"&&rqIsOpen())applyRes()}catch(e){}
 /* 마치 등은 서버가 fall 을 씀. sync 로 처음 받으면 안내·raid/fl 만(대가 재적용 금지). */
 try{if(!mine.fall&&C.fall){
  if(C.fall.w)alertBox("🜏 절망의 마인","일주일 사이 되풀이된 절망이 "+C.n+"을(를) 삼켰다. 절망의 마인이 되었다. 모든 마법소녀가 맞설 수 있다.");
  else alertBox("타락","절망도가 100에 닿았다. "+C.n+"은(는) 절망에 삼켜져 마수가 되었다.\n친구들이 맞서 쓰러뜨려 주면 원래 모습으로 돌아온다.");
  try{if(typeof putRaid==="function")putRaid()}catch(e){}
  try{if(typeof pubFall==="function")pubFall()}catch(e){}
  try{if(typeof hub==="function"&&$("#v-hub")&&!$("#v-hub").hidden)hub()}catch(e){}
 }}catch(e){}
 /* dz=100 인데 fall 만 빠진 고아 상태(xpay·dDz·서버 fall 실패). 서버 rem.fall 분기는 위에서 처리. */
 try{if(typeof fallCheck==="function")fallCheck()}catch(e){}
 return true}
/* 최근 ms 안에 이미 확인했으면 건너뛴다. 프로필 열기처럼 짧게 반복되는 화면용. */
function accSyncIfStale(ms){if(Date.now()-accHeadAt<(Number(ms)||0))return Promise.resolve(false);return accSyncIfNewer()}
/* 기록을 합칠 때 잃어버리면 안 되는 것(사역마, 칭호, 사역마 종 도감 petSeen, 수집 도감 dex)은 양쪽을 합친다.
   품고 있는 알(C.egg)은 서버(dst) 우선: 로컬 옛 egg 를 빈 서버에 넣지 않는다. 부화 워터마크 eggDone 은 max.
   예전에는 다른 창·기기의 기록이나 이 기기의 백업으로 바뀔 때, 그쪽에 없는 사역마가 통째로 사라졌다. 스스로 보낸 사역마(petGone)는 되살리지 않는다.
   사역마 출정 귀환 직후에도 서버(pex) sync 가 오므로 dex(px 등)를 합치지 않으면 방금 발견한 사건이 지워진다. */
/* TODO(선물 LEGACY 제거): gift/·c.rg 잔여가 없어지면 giftBoxMerge 전체를 지우거나
   ginboxV 고정·rg=[] 만 남긴다. i<4 는 구 슬롯 0~3 gs 키(이관 잔여용). */
/* LEGACY: 옛 계정 rg/gs 기기 합치기. ginboxV>=1 이면 rg 비우고 gs 워터마크만 합친다. */
function giftBoxMerge(dst,src){if(!dst||!src)return dst;
 const v=Math.max(Number(dst.ginboxV)||0,Number(src.ginboxV)||0);
 dst.gs=dst.gs&&typeof dst.gs==="object"?dst.gs:{};src.gs=src.gs&&typeof src.gs==="object"?src.gs:{};
 Object.keys(src.gs).forEach(k=>{dst.gs[k]=Math.max(Number(dst.gs[k])||0,Number(src.gs[k])||0)});
 if(v>=1){dst.ginboxV=1;dst.rg=[];return dst}
 const stamp=x=>String(x&&x.u||"")+"#"+Number(x&&x.ts||0)+"#"+String(x&&x.g||"");
 const opened=(gs,x)=>{if(!x)return false;const u=String(x.u||""),t=Number(x.ts)||0;if(!u||!t)return false;
  if((Number(gs[u])||0)>=t)return true;for(let i=0;i<4;i++)if((Number(gs[u+"_"+i])||0)>=t)return true;return false};
 const has=(list,x)=>(Array.isArray(list)?list:[]).some(y=>stamp(y)===stamp(x));
 const map=new Map(),add=(list,otherList,otherGs)=>{
  (Array.isArray(list)?list:[]).forEach(x=>{if(!x||typeof GV==="undefined"||GV[x.g]==null)return;
   if(opened(otherGs,x)&&!has(otherList,x))return;map.set(stamp(x),x)})};
 add(dst.rg,src.rg,src.gs);add(src.rg,dst.rg,dst.gs);
 dst.rg=[...map.values()].sort((a,b)=>(Number(a.ts)||0)-(Number(b.ts)||0));
 const cap=typeof RG_MAX==="number"?RG_MAX:30;if(dst.rg.length>cap)dst.rg=dst.rg.slice(-cap);
 /* 옛 코드는 rg 합치며 src.dz 로 dst.dz 를 덮었다. sync 직후 서버·xpay 절망을 로컬 옛값으로
    되돌려 클라/서버 불일치를 만든다. 선물함만 합치고 절망은 건드리지 않는다. */
 return dst}
/* 보스 레이드 횟수 두 벌을 합친다. 규칙은 keepMerge 의 C.wb 설명. a 가 기준(서버), b 가 더할 쪽. */
function wbMerge(a,b){if(!b||typeof b!=="object")return a;if(!a||typeof a!=="object")return Object.assign({},b);
 const ad=String(a.day||""),bd=String(b.day||"");if(bd!==ad)return bd>ad?Object.assign({},b):a;
 const ah=String(a.h||""),bh=String(b.h||""),w=Math.max(Number(a.w)||0,Number(b.w)||0);let h,d;
 if(ah&&bh&&ah!==bh){if(bh>ah){h=bh;d=Number(b.d)||0}else{h=ah;d=Number(a.d)||0}}
 else{h=ah||bh;d=Math.max(Number(a.d)||0,Number(b.d)||0)}
 return Object.assign({},a,{d,w,h})}
function keepMerge(dst,src){if(!dst||!src||dst===src)return dst;try{
 const gone=Object.assign({},src.petGone||{},dst.petGone||{});dst.petGone=gone;
 const mergePetTr=(a,b)=>{const out=Object.assign({},a&&typeof a==="object"?a:{});if(!b||typeof b!=="object")return out;Object.keys(b).forEach(k=>{const s=b[k];if(!s||typeof s!=="object")return;if(!out[k]||!out[k].c)out[k]={c:Math.floor(Number(s.c)||0),r:Math.min(3,Math.max(1,Math.floor(Number(s.r)||1)))}});return out};
 const L=petsFix(dst).filter(q=>q&&!gone[q.id]);petsFix(src).forEach(q=>{if(!q||gone[q.id])return;const i=L.findIndex(x=>x.id===q.id);if(i<0)L.push(q);else{const cur=L[i],tr=mergePetTr(cur.tr,q.tr);if((Number(q.xp)||0)>(Number(cur.xp)||0))L[i]=Object.assign({},cur,q,{tr,lm:Math.max(Number(cur.lm)||0,Number(q.lm)||0)||cur.lm});else L[i]=Object.assign({},cur,{tr,lm:Math.max(Number(cur.lm)||0,Number(q.lm)||0)||cur.lm})}});dst.pets=L;
 if(!dst.pet||!L.some(q=>q.id===dst.pet))dst.pet=(L.find(q=>q.id===src.pet)||L[0]||{}).id||null;
 /* egg: DB(dst) 권위. eggDone 은 max. t0<=eggDone 이면 부화 완료 → 품는 칸 삭제.
    로컬(src) 옛 egg 를 서버 빈 칸에 되살리지 않는다(두 번 부화·흔들림 UI 원인). */
 const done=Math.max(Number(dst.eggDone)||0,Number(src.eggDone)||0);if(done)dst.eggDone=done;else if(dst.eggDone!=null)delete dst.eggDone;
 if(typeof eggClearIfDone==="function")eggClearIfDone(dst);else if(dst.egg&&(Number(dst.egg.t0)||0)>0&&(Number(dst.egg.t0)||0)<=(Number(dst.eggDone)||0))dst.egg=null;
 dst.titles=Array.isArray(dst.titles)?dst.titles:[];(src.titles||[]).forEach(t=>{if(!dst.titles.includes(t))dst.titles.push(t)});
 dst.petSeen=Object.assign({},src.petSeen||{},dst.petSeen||{});
 /* 사역마 출정(c/pex) sync 합치기 — 인수인계.
    · 출발/귀환 본문은 서버만 씀(클라 accDiff 는 pexStripPatch). 여기도 서버(rem=dst)가 기본.
    · 출발 직후 응답으로 로컬에만 넣은 run 이, 뒤늦은 옛 rem sync 에 덮이면 UI 에서만 빠질 수 있음.
    · 그래서 rem 에 없는 mine run 중 「미완료(t1>t0) + 출발 후 2분 이내」만 잠시 유지.
      서버 추가 부하 없음(이미 받은 rem/mine 메모리 합치기). 창 값은 120000ms.
    · 관련: js/growth/raid.js pexStart(holdBusy)·pexStripPatch · functions/account/pet-raid.js */
 if((src.pex&&typeof src.pex==="object")||(dst.pex&&typeof dst.pex==="object")){
  const rem=dst.pex&&typeof dst.pex==="object"?dst.pex:{},mine=src.pex&&typeof src.pex==="object"?src.pex:{},out=Object.assign({},rem),now=Date.now();
  Object.keys(mine).forEach(id=>{
   if(out[id])return;const r=mine[id];if(!r||typeof r!=="object")return;
   const t0=Number(r.t0)||0,t1=Number(r.t1)||0;
   if(t1>t0&&t0>0&&now-t0<120000)out[id]=r});
  dst.pex=Object.keys(out).length?out:null}
 /* 도감(C.dex): 출정·사역마 출정(px) 등 발견 기록. 서버 동기 때 로컬만 있는 칸이 사라지지 않게 합친다.
    rw(보상 수령)도 합집합. 숫자 칸(bs 만남/처치 등)은 더 큰 쪽. */
 dst.dex=(()=>{const a=dst.dex&&typeof dst.dex==="object"?dst.dex:{},b=src.dex&&typeof src.dex==="object"?src.dex:{},out={};
  const keys={};Object.keys(a).forEach(k=>keys[k]=1);Object.keys(b).forEach(k=>keys[k]=1);
  Object.keys(keys).forEach(k=>{
   if(k==="rw"){out.rw=Object.assign({},a.rw||{},b.rw||{});return}
   const aa=a[k]&&typeof a[k]==="object"?a[k]:{},bb=b[k]&&typeof b[k]==="object"?b[k]:{},m=Object.assign({},aa,bb);
   Object.keys(m).forEach(id=>{const x=Number(aa[id])||0,y=Number(bb[id])||0;m[id]=x>y?x:y||m[id]});
   out[k]=m});
  return out})();
 dst.scf=Object.assign({},src.scf||{},dst.scf||{});
 /* flags: 합집합. 시설 일일 키(FAC_KEY)는 서버(rem=dst) 부재=미사용 → 로컬만 있는 키는 지운다
    (자정 리셋·facGo 후 sync 때 옛 로컬 플래그가 되살아나지 않게). 다른 flag·story_flag 는 합친다. */
 dst.flags=dst.flags&&typeof dst.flags==="object"?dst.flags:{flag:{},story_flag:{}};
 {const rf=dst.flags.flag&&typeof dst.flags.flag==="object"?dst.flags.flag:{};
  const mf=(src.flags&&src.flags.flag&&typeof src.flags.flag==="object")?src.flags.flag:{};
  const outF=Object.assign({},mf,rf);
  if(typeof FAC_KEY==="object")Object.keys(FAC_KEY).forEach(k=>{if(rf[k]==null)delete outF[k]});
  dst.flags.flag=outF;
  dst.flags.story_flag=Object.assign({},(src.flags&&src.flags.story_flag)||{},dst.flags.story_flag&&typeof dst.flags.story_flag==="object"?dst.flags.story_flag:{})}
 if(dst.fu!=null&&typeof dst.fu==="object"){/* 서버에 옛 fu 가 남아 있으면 두되, 클라가 새로 쓰지 않음 */}
 else if(src.fu&&src.fu.d===((typeof today==="function")?today():"")){/* rem 에 fu 없음: 로컬 다리만 유지하지 않음(서버 권위) */dst.fu=null}
 dst.petMax=Math.max(Number(dst.petMax)||0,Number(src.petMax)||0)||undefined;
 /* 일일 의뢰·칭호용 카운터는 max 합친다. 서버 옛 stats 로 resonances 등이 줄어들면
    「2번 공명하기」 등 진행도가 0으로 되돌아가는 것처럼 난다. */
 dst.stats=dst.stats||{};const stMax=["chats","townMoves","resonances","gifts","giftsUsed","purchases","huntsWon","huntsLost","bossHits","bossRead","bossKillsD","bossKillsW","bossMvp","ebHits","ebRead","ebKills","ebMvp","waveHits","waveBest","waveFull","crafts","upgrades","dqAll","trialWins","lhDone","lhAbyss","clueDone","clueFound","duW","duL","duD","wfLightMax","witchHits","shadyHope","facUses","mw0","mw1","mw2","mw3","mw4","mw5","mw6","mDeep","mShort"];
 stMax.forEach(k=>{const v=Math.max(Number(dst.stats[k])||0,Number(src.stats&&src.stats[k])||0);if(v)dst.stats[k]=v});
 dst.stats.vSeen=Object.assign({},src.stats&&src.stats.vSeen||{},dst.stats.vSeen||{});
 dst.dml=dst.dml||{};Object.keys(src.dml||{}).forEach(id=>{const t=Number(src.dml[id])||0;if(t>(Number(dst.dml[id])||0))dst.dml[id]=t});
 /* 몬스터 웨이브 공격 쿨(C.wva): 알림 note→save→accSyncIfNewer 도중 서버 옛 wva 가
    로컬 now 를 덮으면 버튼이 다시 켜져 30초 안에 두 번 칠 수 있다. max 로 지킨다.
    wvj(참가)·wvc(보상 수령)도 로컬만 있는 id 가 sync 로 빠지지 않게 합친다. */
 const wva=Math.max(Number(dst.wva)||0,Number(src.wva)||0);if(wva)dst.wva=wva;
 /* 재계약 시험 시작(C.trT)·보상(C.trW): sync 가 서버 옛 시각으로 덮으면 대기·이중 보상이 다시 열린다. max 로 지킨다. */
 const trT=Math.max(Number(dst.trT)||0,Number(src.trT)||0);if(trT)dst.trT=trT;
 const trW=Math.max(Number(dst.trW)||0,Number(src.trW)||0);if(trW)dst.trW=trW;
 if((src.wvj&&typeof src.wvj==="object")||(dst.wvj&&typeof dst.wvj==="object"))dst.wvj=Object.assign({},src.wvj&&typeof src.wvj==="object"?src.wvj:{},dst.wvj&&typeof dst.wvj==="object"?dst.wvj:{});
 if((src.wvc&&typeof src.wvc==="object")||(dst.wvc&&typeof dst.wvc==="object"))dst.wvc=Object.assign({},src.wvc&&typeof src.wvc==="object"?src.wvc:{},dst.wvc&&typeof dst.wvc==="object"?dst.wvc:{});
 /* 보스 레이드 횟수(C.wb.d/w)·이벤트 보스(C.eb.n): sync 가 서버 옛 횟수로 덮으면
    알림→save 직후 버튼이 다시 열려 wboss 피해가 두 번 들어간다. 같은 날짜·같은 반나절(h)이면 횟수 max, 로컬 날짜가 더 새면 로컬 유지.
    (wb.d 는 오전·오후 공격 횟수라 날짜 칸이 아님 — 날짜는 wb.day / eb.d.)
    h 가 다르면(오전↔오후) d 를 max 하지 않는다. 옛 반나절 d=3 이 새 h 에 붙으면
    참가 기록 없이 「공격 횟수를 다 썼다」가 된다. 더 새 h 쪽 d 만 쓴다(id 문자열 a < p).
    같은 h 안에서는 여전히 max(d) — 이중 타격 방지. 반나절이 갈리면 횟수가 늘어나지 않는다.
    wbp/wbc·ebp/ebc(참가·보상)도 합친다.
    TODO(보스 리뉴얼): wb.d/h 를 반나절 키별로 두거나 서버가 횟수를 권위로 갖게 하면
    이 h 분기·max(d) 특례는 삭제하고 단순 병합으로 정리. */
 if(src.wb||dst.wb)dst.wb=wbMerge(dst.wb,src.wb);
 if(src.eb||dst.eb){const a=dst.eb,b=src.eb;if(!b||typeof b!=="object"){}
  else if(!a||typeof a!=="object")dst.eb=Object.assign({},b);
  else if(String(b.d||"")>String(a.d||""))dst.eb=Object.assign({},b);
  else if(String(b.d||"")===String(a.d||"")){dst.eb=Object.assign({},a,{n:Math.max(Number(a.n)||0,Number(b.n)||0),id:a.id||b.id})}
 }
 if((src.wbp&&typeof src.wbp==="object")||(dst.wbp&&typeof dst.wbp==="object"))dst.wbp=Object.assign({},src.wbp&&typeof src.wbp==="object"?src.wbp:{},dst.wbp&&typeof dst.wbp==="object"?dst.wbp:{});
 if((src.wbc&&typeof src.wbc==="object")||(dst.wbc&&typeof dst.wbc==="object"))dst.wbc=Object.assign({},src.wbc&&typeof src.wbc==="object"?src.wbc:{},dst.wbc&&typeof dst.wbc==="object"?dst.wbc:{});
 if((src.ebp&&typeof src.ebp==="object")||(dst.ebp&&typeof dst.ebp==="object"))dst.ebp=Object.assign({},src.ebp&&typeof src.ebp==="object"?src.ebp:{},dst.ebp&&typeof dst.ebp==="object"?dst.ebp:{});
 if((src.ebc&&typeof src.ebc==="object")||(dst.ebc&&typeof dst.ebc==="object"))dst.ebc=Object.assign({},src.ebc&&typeof src.ebc==="object"?src.ebc:{},dst.ebc&&typeof dst.ebc==="object"?dst.ebc:{});
 if((src.wjc&&typeof src.wjc==="object")||(dst.wjc&&typeof dst.wjc==="object"))dst.wjc=Object.assign({},src.wjc&&typeof src.wjc==="object"?src.wjc:{},dst.wjc&&typeof dst.wjc==="object"?dst.wjc:{});
 /* 공명·친구 소식 워터마크는 숫자 max 로만 합친다. 작은 쪽으로 덮이면 옛 알림이 되살아난다.
    타락·마인 레이드 공격 쿨(C.rc)·마인 참가(C.wj)도 같다. note→save→accSyncIfNewer 도중
    서버 옛 rc 가 로컬 now 를 덮으면 2분 HIT_CD 가 바로 풀려 연타할 수 있다.
    같은 rid 의 스스로 맞서기(st)·자가 피해(sd)도 max.
    마인 토벌 수령(C.wjc)은 위 union. wj 만 지우면 maxTs 로 되살아나 알림·보상이 반복된다.
    nt: note 직후 sync 가 서버 옛본으로 덮지 않게 합친다(다운로드 추가 없음).
    rqIn/rq 는 합치지 않는다 — 계정 옛 rqIn 을 되살리면 이미 수락·거절한 공명이 다시 뜬다.
    받은 공명 목록은 applyRes 가 res/ DB 대기로만 맞춘다. rqAns 는 max(이미 답한 ts). */
 const maxTs=(a,b)=>{const o=Object.assign({},a&&typeof a==="object"?a:{});Object.keys(b&&typeof b==="object"?b:{}).forEach(k=>{const t=Number(b[k])||0;if(t>(Number(o[k])||0))o[k]=t});return o};
 dst.rss=maxTs(dst.rss,src.rss);dst.fs=maxTs(dst.fs,src.fs);dst.rkT=maxTs(dst.rkT,src.rkT);dst.rqAns=maxTs(dst.rqAns,src.rqAns);
 dst.rc=maxTs(dst.rc,src.rc);dst.wj=maxTs(dst.wj,src.wj);
 if(src.fall&&dst.fall&&src.fall.rid===dst.fall.rid){dst.fall.st=Math.max(Number(dst.fall.st)||0,Number(src.fall.st)||0);dst.fall.sd=Math.max(Number(dst.fall.sd)||0,Number(src.fall.sd)||0)}
 dst.rs=Math.max(Number(dst.rs)||0,Number(src.rs)||0)||dst.rs;
 /* 알림함 nt: id(또는 k|t|u|ts) 합집합. 최신 ts 우선, 안 읽음 유지. */
 {const ntKey=n=>n&&n.id!=null&&n.id!==""?("id:"+String(n.id)):("x:"+String(n&&n.k||"")+"|"+String(n&&n.t||"")+"|"+String(n&&n.u||"")+"|"+(Number(n&&n.ts)||0));
  const bag={},all=(Array.isArray(src.nt)?src.nt:[]).concat(Array.isArray(dst.nt)?dst.nt:[]);
  all.forEach(n=>{if(!n||typeof n!=="object"||!n.k||n.t==null)return;const k=ntKey(n),o=bag[k];
   if(!o){bag[k]=n;return}
   const newer=(Number(n.ts)||0)>(Number(o.ts)||0);const keep=newer?n:o,other=newer?o:n;
   bag[k]=(!keep.r||!other.r)?Object.assign({},keep,{r:false}):keep});
  const merged=Object.keys(bag).map(k=>bag[k]).sort((a,b)=>(Number(b.ts)||0)-(Number(a.ts)||0));
  const count={},out=[];const catMax=typeof NT_CAT_MAX==="number"?NT_CAT_MAX:30,ntMax=typeof NT_MAX==="number"?NT_MAX:60;
  for(const n of merged){const c=typeof ntCatOf==="function"?ntCatOf(n.k):"etc";if((count[c]||0)>=catMax)continue;if(out.length>=ntMax)break;count[c]=(count[c]||0)+1;out.push(n)}
  const sig=a=>(Array.isArray(a)?a:[]).map(ntKey).join("\n");
  if(sig(out)!==sig(dst.nt)){try{savePending=true}catch(e){}}
  dst.nt=out}
 /* 보낸 공명 대기 rq: 로컬에만 있는 칸은 지킴(절망 적용·중복 청 방지). 서버에만 있는 옛 칸은 되살리지 않음. */
 {const loc=src.rq&&typeof src.rq==="object"&&!Array.isArray(src.rq)?src.rq:{};
  const rem=dst.rq&&typeof dst.rq==="object"&&!Array.isArray(dst.rq)?dst.rq:{};
  const out=Object.assign({},loc);
  Object.keys(rem).forEach(k=>{if(out[k]){const a=out[k],b=rem[k];if(b&&typeof b==="object"&&(Number(b.ts)||0)>(Number(a&&a.ts)||0))out[k]=b}});
  const same=()=>{const ka=Object.keys(out),kb=Object.keys(rem);if(ka.length!==kb.length)return false;return ka.every(k=>{const a=out[k],b=rem[k];return b&&a&&Number(a.ts)===Number(b.ts)&&Number(a.amt||0)===Number(b.amt||0)})};
  if(!same()){try{savePending=true}catch(e){}}
  dst.rq=Object.keys(out).length?out:{}}
 /* rqIn 은 서버본 유지. 목록 권위는 res/ → sync 뒤 applyRes. */}catch(e){}return dst}
// 예전에는 다른 창의 계정 문서를 통째로 가져와 이 창의 레벨까지 덮어썼다. 이제는 바뀐 칸만 저장하고, 계정 ts 가 더 새면 본문(경험·골드)을 따른다.
async function syncAdopt(){return false}
async function syncPeek(){return "same"}
async function saveRescue(){if(saveFix)return false;saveFix=true;try{
 /* 회귀 직후 옛 탭이 권한 오류 복구로 계정 통째 set 하지 않게 한다. */
 try{if(await rstAbortStaleSave()){saveDiag="";return true}}catch(e){}
 let tok=true;try{if(AUTH.rt&&AUTH.key)await refresh()}catch(e){tok=false}
 const order=AUTH.jc?(AUTH.nojc?[false,true]:[true,false]):[false];
 for(const jc of order){try{const opt={};await accDoc("accounts/"+AUTH.uid).set(savePayload(jc),opt);accSeen=lastPut;accVerSet(opt.ver);if(AUTH.jc&&!jc)AUTH.nojc=1;if(jc)AUTH.nojc=0;saveDiag="";return true}catch(e){}}
 /* 코드를 넣어도, 빼도 저장이 안 되면 기억된 코드가 틀린 것일 수 있다. 코드를 비워 화면에 코드 입력칸이 나오게 한다. */
 let accEx=true;try{accEx=!!(await accDoc("accounts/"+AUTH.uid).peek())}catch(e){}
 if(AUTH.jc&&!accEx){AUTH.jc="";AUTH.nojc=0;try{localStorage.removeItem("mgr_jc_"+AUTH.uid)}catch(e){}}
 /* 문서가 없을 때 ts 만 쓰면 생성 규칙에 걸린다. 있는 문서에만 ts 를 올려 권한을 가늠한다. */
 let small=false;try{if(accEx){await accDoc("accounts/"+AUTH.uid).patch({ts:Date.now()});small=true}}catch(e){}
 const kb=Math.round(JSON.stringify(savePayload(false)).length/1024);
 saveDiag=" [진단: 토큰 "+(tok?"정상":"갱신 실패")+" · 작은 저장 "+(small?"성공 → 저장 내용("+kb+"KB)이 규칙에 걸림":"실패 → 계정 쓰기 권한 자체가 막힘")+"]";return false}finally{saveFix=false}}
function saveCloud(now){
 return new Promise(resolve=>{saveWait.push(resolve);
  if(saveClashHold){if(saveClashHold===AUTH.uid&&$("#savewarn")){savePending=true;wakeSave(false);return}saveClashHold=""}
  if(saveBusy){saveAgain=true;savePending=true;return}
  clearTimeout(sct);if(now)clearTimeout(saveRetryT);
  /* 탭이 안 보이면 계정 저장 HTTP 를 시작하지 않는다.
     언제: PC에 켜 둔 채 방치·다른 창 포커스(document.hidden)일 때.
     왜: 백그라운드에서는 요청이 늦거나 끊겨 abort → ⚠ 저장 실패 배너가 출정과 무관하게 자주 떴다.
     바뀐 칸은 이미 pend(local)에 있고, 다시 보이면 visibility→accSoftSync / 아래 go 가 올린다.
     saveWait 는 풀지 않아, 보이는 뒤 저장이 끝날 때까지 saveNow 호출자가 기다린다. */
  if(document.hidden){savePending=true;return}
  const go=async clashed=>{if(!AUTH.uid||!C||!accFsReady()){savePending=false;saveBusy=false;wakeSave(false);return}
   if(document.hidden){savePending=true;saveBusy=false;return}
   /* 수상 상자 서버 지급 중: 옛 절대값 PATCH·MY_SID 가 차감/보상을 덮고 '다른 기기' 토스트를 만든다. */
   if(typeof shadyBusy!=="undefined"&&shadyBusy){savePending=true;saveBusy=false;return}
   if(typeof craftGoBusy!=="undefined"&&craftGoBusy){savePending=true;saveBusy=false;return}
   if(typeof facUseBusy!=="undefined"&&facUseBusy){savePending=true;saveBusy=false;return}
   if(typeof wfLightBusy!=="undefined"&&wfLightBusy){savePending=true;saveBusy=false;return}
   if(typeof pexBusy!=="undefined"&&pexBusy){savePending=true;saveBusy=false;return}
   /* 납품 제작·납품·갱신 직렬 쓰기 중: 지연 saveCloud 가 가방·슬롯을 되돌리지 않게. */
   if(typeof dlvWriting==="function"?dlvWriting():(typeof dlvBusy!=="undefined"&&(dlvBusy||dlvCraftBusy||dlvRfBusy))){savePending=true;saveBusy=false;return}
   /* craft/shady/pex done 직후 accTs 대기·sync 중: 서버 반영 전 PATCH 금지(accServerHold). */
   if(accServerHold>0){savePending=true;saveBusy=false;return}
   saveBusy=true;saveAgain=false;
   try{await accSyncIfNewer()}catch(e){}
   if(document.hidden){savePending=true;saveBusy=false;return}
   const finishNoWrite=()=>{const st=JSON.stringify(C);accBase=JSON.parse(st);accReady=true;saveSoft=0;
    if(saveAgain||JSON.stringify(C)!==st){savePending=true;saveAgain=false;return go()}
    savePending=false;saveBusy=false;clearPend();wakeSave(true)};
   /* 회귀가 이 탭보다 새로우면 이번 저장(옛 PATCH/set)을 버리고 서버본만 맞춘다.
      c.rsv 는 바로 위 accSyncIfNewer 가 받은 머리 칸을 쓴다. 여기서 PATCH 까지는 await 가 없어 다시 확인하지 않는다. */
   try{if(await rstAbortStaleSave())return finishNoWrite()}catch(e){}
   try{if(petsKeep()&&typeof drawPets==="function")drawPets()}catch(e){}
   const sent=JSON.parse(JSON.stringify(C)),stamp=JSON.stringify(sent);
   /* C 가 stamp 이후 바뀌었으면(납품 apiAccountWrite 등) accBase 를 옛 stamp 로 되돌리지 않는다. */
   const done=()=>{accReady=true;saveSoft=0;
    if(saveAgain||JSON.stringify(C)!==stamp){savePending=true;saveAgain=false;return go()}
    accBase=JSON.parse(stamp);savePending=false;saveBusy=false;clearPend();wakeSave(true)};
   const fail=async e=>{
    /* 확인한 뒤 서버나 다른 탭이 계정을 바꿨다. 한 번만 다시 받아 합친 뒤 저장하고, 또 겹치면 버튼으로만 다시 시도한다. */
    if(accClash(e)){savePending=true;if(clashed!==true)return go(true);
     saveLastCode="412";saveWarn("412");saveBusy=false;saveAgain=false;clearTimeout(saveRetryT);
     if($("#savewarn"))saveClashHold=AUTH.uid;wakeSave(false);return}
    const c=String(e&&e.message||e);saveLastCode=c;
    if((c==="401"||c==="403"||/^40[13]\b/.test(c))&&await saveRescue()){saveWarn("");done();return}
    /* 네트워크·응답 지연은 배너 전에 SAVE_SOFT_MAX 번 조용히 재시도. soft 중에는 saveWait 를 풀지 않는다. */
    const soft=saveCause(c);if((soft.id==="timeout"||soft.id==="offline")&&saveSoft<SAVE_SOFT_MAX){saveSoft++;saveBusy=false;savePending=true;clearTimeout(saveRetryT);saveRetryT=setTimeout(()=>{saveAgain=true;saveCloud(true)},3000);return}
    saveWarn(c);saveBusy=false;wakeSave(false);clearTimeout(saveRetryT);saveRetryT=setTimeout(()=>{saveAgain=true;saveCloud(true)},15000)};
   if(!accReady||!accBase){
    try{if(await rstAbortStaleSave())return finishNoWrite()}catch(e){}
    const opt={};return accDoc("accounts/"+AUTH.uid).set(savePayload(AUTH.jc&&!AUTH.nojc),opt).then(()=>{accSeen=lastPut;accVerSet(opt.ver);saveWarn("");done()}).catch(fail)}
   /* 직렬화 후 여기 올 때의 sent 가 대기 중 변경의 마지막 상태 → 같은 칸은 마지막 값만 PATCH. */
   let body=accDiff(sent);body=accPwBonusPatch(body,accBase);
   try{if(typeof pexStripPatch==="function")pexStripPatch(body);if(typeof tripStripPatch==="function")tripStripPatch(body);if(typeof shadyStripPatch==="function")shadyStripPatch(body);if(typeof craftStripPatch==="function")craftStripPatch(body);if(typeof calmineStripPatch==="function")calmineStripPatch(body);if(typeof facStripPatch==="function")facStripPatch(body);if(typeof dlvStripPatch==="function")dlvStripPatch(body);if(typeof guildStripPatch==="function")guildStripPatch(body)}catch(e){}
   if(!Object.keys(body).length){if(saveLastCode==="412"){saveLastCode="";saveWarn("")}done();return}
   body.ts=Date.now();body.sid=MY_SID;lastPut=body.ts;
   try{const slim={};Object.keys(body).forEach(k=>{if(k!=="ts"&&k!=="sid")slim[k]=body[k]});if(typeof pexStripPatch==="function")pexStripPatch(slim);if(typeof tripStripPatch==="function")tripStripPatch(slim);if(typeof shadyStripPatch==="function")shadyStripPatch(slim);if(typeof craftStripPatch==="function")craftStripPatch(slim);if(typeof calmineStripPatch==="function")calmineStripPatch(slim);if(typeof facStripPatch==="function")facStripPatch(slim);if(typeof dlvStripPatch==="function")dlvStripPatch(slim);if(typeof guildStripPatch==="function")guildStripPatch(slim);pendWrite(slim)}catch(e){}
   /* sync~PATCH 사이에 납품·시설 등 낙관 반영이 끼면 옛 body 를 보내지 않고 다시 diff. */
   if(JSON.stringify(C)!==stamp){savePending=true;saveAgain=false;return go()}
   if(typeof dlvWriting==="function"&&dlvWriting()){savePending=true;saveBusy=false;return}
   const uid=AUTH.uid,baseVer=accVerGet();
   return accWriteRun(async()=>{
    /* 줄 서는 동안 이 탭의 다른 쓰기가 끝났으면 최신 상태로 다시 계산한다. */
    if(accVerGet()!==baseVer||JSON.stringify(C)!==stamp)return false;
    const opt={ifVer:baseVer};
    await accDoc("accounts/"+uid).patch(body,opt);
    if(uid===AUTH.uid){accSeen=body.ts;lastPut=body.ts;if(accVerGet()===baseVer)accVerSet(opt.ver)}
    return true}).then(ok=>{if(!ok){savePending=true;saveAgain=false;return go()}saveWarn("");done()}).catch(fail)};
  if(now)go();else sct=setTimeout(()=>go(),600)})}
/* 자연 회복 켜고 끄기: 꺼 둔 동안에는 절망도가 저절로 내려가지 않는다. 다시 켜면 그때부터 10분을 새로 센다(꺼 둔 시간은 소급되지 않는다). */
function healToggle(){if(!C)return;C.healOff=!C.healOff;C.dzT=Date.now();save();toast(C.healOff?"절망도 자연 회복을 껐다.":"절망도 자연 회복을 켰다. 10분마다 다시 내려간다.");if(!$("#v-hub").hidden)hub()}
/* 자연 회복: HEAL_MS마다 healAmt만큼 C.dz를 내린다. 꺼 둔 동안·타락 중에는 안 한다.
   장기 토벌·단서 서버 정산(lhClaim/clueClaim) 직전에도 한 번 불러, 밀린 틱을 서버 절망 가산과 맞춘다.
   탭 숨김이면 saveCloud 가 미뤄져 잠시 서버보다 낮을 수 있다. 일반 sync 는 dDz 로 지키고,
   xpay·lh·clue 정산 sync 는 서버가 회복을 반영한 뒤 서버본을 쓴다(dDz 재적용 금지). */
function natHeal(){if(!C)return;const now=Date.now();if(!C.dzT||C.fall||C.healOff){C.dzT=now;return}
 const n=Math.floor((now-C.dzT)/HEAL_MS);if(n>0){C.dzT+=n*HEAL_MS;const b0=C.dz||0;if(b0>0){C.dz=Math.max(dzFloorToday(),b0-healAmt()*n);titleState();if(C.dz===0)C.stats.reachedZero=true;save();checkTitles();
  if(!$("#v-hub").hidden){const bar=$("#hc .hc-dz .bar"),fill=bar&&bar.querySelector("i");if(bar)bar.style.setProperty("--dz-floor",dzFloorToday()+"%");if(fill)fill.style.width=C.dz+"%";const dzT=$("#hc .hc-dz b");if(dzT)dzT.textContent=typeof hcNum3==="function"?hcNum3(C.dz):C.dz;const fb=$("#fbar");if(fb&&C.dz<90)fb.innerHTML="";try{if(typeof paintPw==="function")paintPw()}catch(e){}}
  if(n>1)note("quest","쉬는 동안 마음이 가라앉았다. 절망도가 "+(b0-C.dz)+" 내려갔다.")}else save()}
 const h=$("#hcnext");if(h)h.textContent=healTxt()}
setInterval(natHeal,30000);
/* 스크립트 로드가 끝나기 전에 boot 가 불리면 hub/rc 를 잠깐 기다린다. 그동안 공용 로딩을 켠다. */
function bootWait(name,ms){if(typeof window[name]==="function")return Promise.resolve();
 return new Promise((res,rej)=>{const t0=Date.now(),tick=()=>{if(typeof window[name]==="function")return res();if(Date.now()-t0>(ms||20000))return rej(new Error(name+" is not defined"));setTimeout(tick,50)};tick()})}
async function boot(){natHeal();try{if(typeof fallCheck==="function")fallCheck()}catch(e){}try{if(typeof itIcWarm==="function")itIcWarm()}catch(e){}if(C){try{if(typeof flagsBoot==="function")flagsBoot(C)}catch(e){}if(typeof ntTrim==="function"&&ntTrim())save();const moved=typeof xpMigrate==="function"&&xpMigrate();titleState();const day=new Date().toISOString().slice(0,10);if(C.stats.lastDay!==day){C.stats.loginDays=(C.stats.loginDays||1)+1;C.stats.lastDay=day;save()}else if(moved)save();checkTitles();try{if(typeof flandersSideUnlock==="function")flandersSideUnlock()}catch(e){}try{if(typeof flandersConcoursUnlock==="function")flandersConcoursUnlock()}catch(e){}try{if(typeof claraMiddleUnlock==="function")claraMiddleUnlock()}catch(e){}try{if(typeof claraRetireUnlock==="function")claraRetireUnlock()}catch(e){}}try{if(XON()&&typeof loadDoom==="function")loadDoom();else if(typeof drawDoom==="function")drawDoom()}catch(e){}let rf=0;if(C&&C.inv){const n=Number(C.inv[0]||0);if(n>0){rf=n;C.gd=(C.gd||0)+30*n;C.inv={};save()}}
 const need=C?"hub":"rc",ready=typeof window[need]==="function";
 if(!ready)try{if(typeof loadingShow==="function")loadingShow(C?"마을로 들어가는 중...":"캐릭터 만들기를 준비하는 중...")}catch(e){}
 try{await bootWait(need);if(C){if(typeof routeBoot==="function")routeBoot();else hub()}else{show("create");rc()}}
 finally{if(!ready)try{if(typeof loadingHide==="function")loadingHide()}catch(e){}}
 try{lhNtArm()}catch(e){}try{if(typeof clueNtArm==="function")clueNtArm()}catch(e){}if(rf){const h=$("#hm");h.style.color="var(--mu)";h.textContent="상점에서 회복약이 사라져서 가지고 있던 "+rf+"개를 "+30*rf+"골드로 돌려받았다."}}
/* 새 버전 알림: 10분마다 게임 파일의 '바뀐 시각' 표시만(내용 없이) 확인해서, 운영자가 새 파일을 올렸으면 새로고침하라고 알려 준다.
   예전 파일을 켜 둔 채로 있으면 고친 오류가 그 사람에게는 그대로 남기 때문이다. */
let verTag=null,verShown=false;
async function verCheck(){if(verShown||location.protocol==="file:")return;try{const r=await fetch(location.pathname+location.search,{method:"HEAD",cache:"no-store"});const t=r.headers.get("etag")||r.headers.get("last-modified");if(!t)return;if(verTag==null){verTag=t;return}if(t!==verTag){verShown=true;verBanner()}}catch(e){}}
function verBanner(){const b=document.createElement("div");b.className="ver-bar";b.setAttribute("role","status");const t=document.createElement("span");t.textContent="게임이 새 버전으로 업데이트되었다. 새로고침해야 고친 내용이 적용된다.";const go=document.createElement("button");go.type="button";go.className="chip";go.textContent="새로고침";go.onclick=()=>{try{if(C)save()}catch(e){}setTimeout(()=>location.reload(),300)};b.append(t,go);document.body.appendChild(b)}
verCheck();setInterval(verCheck,600000);
setInterval(()=>{if(AUTH.uid&&C&&!document.hidden){guardPush();devClaim();checkRaid()}},30000);
/* 긴급 복구: 서버에서 캐릭터가 사라졌을 때 쓰는 화면과, players에 남은 정보로 캐릭터를 다시 만드는 기능. */
function rescueAsk(p){return new Promise(res=>{const o=elT("div","imgo");o.style.cursor="default";const c=elT("div","card");c.style.cssText="max-width:440px;width:100%;text-align:left";
 c.append(elT("h2","","⚠ 서버에서 '"+String(p.n).slice(0,20)+"' 캐릭터 기록을 찾지 못했다"),elT("p","hint","서버 점검 중 문제로 캐릭터 기록이 사라졌을 수 있다. 이 기기에는 백업이 없다."),
  elT("p","","① 평소에 쓰던 기기·브라우저로 접속하면 캐릭터가 그대로 복구된다. (가장 좋다)"),elT("p","","② 지금 여기서 기본 정보(이름·등급·레벨·속성·특성·마을·프로필·무기·전투력)만 복구할 수도 있다. 골드·아이템·친구 목록·일부 칭호는 돌아오지 않는다."));
 const b1=elT("button","btn","① 로그아웃하고 평소 쓰던 기기에서 접속하기");b1.type="button";b1.onclick=()=>{o.remove();res("out")};
 const b2=elT("button","btn g","② 여기서 기본 정보로 복구하기");b2.type="button";b2.onclick=()=>{if(!confirm("기본 정보로 복구하면, 평소 기기의 백업으로는 자동 복구되지 않을 수 있다. 정말 여기서 복구할까?"))return;o.remove();res("base")};
 c.append(b1,b2);o.appendChild(c);document.body.appendChild(o)})}
function rescueBuild(p){const a=String(p.a||"").split(" · ").filter(x=>AT.some(t=>t[0]===x)),lv0=Math.max(1,Number(p.lv)||1);let ex=Math.max(0,Number(p.ex)||0);
 if(ex>0&&ex<xpAt(lv0)&&typeof lvOfV2==="function"&&lvOfV2(ex)===lv0)ex=xpCurve(ex,2);ex=Math.max(ex,xpAt(lv0));
 const c={n:String(p.n).slice(0,20),g:GL.includes(p.g)?p.g:"E",t:TR.includes(p.t)?p.t:TR[0],a:a.length?a:["불"],v:VL[p.v]?p.v:"A",lv:lvOf(ex),ex,xv:3,rp:0,cl:Number(p.cl)||0,dz:Math.min(60,Number(p.dz)||0),b:0,gd:0,inv:{},wps:[],wp:-1,wl:{},titles:[],ti:"",flags:typeof flagsEmpty==="function"?flagsEmpty():{flag:{},story_flag:{}},stats:{huntsWon:Number(p.cl)||0},
  pf:p.pf&&typeof p.pf==="object"?p.pf:{},pth:typeof pfThemeId==="function"?pfThemeId(p.pth):"base",fc:{},wf:Number(p.wf)||0,rescued:Date.now(),
  // 예전 보상·개인 지급은 이미 받은 것으로 친다(기본 정보 복구로 두 번 받지 않게). 이번 복구 보상만 새로 받는다.
  cmp:Object.fromEntries(COMP.map(x=>x[0]).concat(GRANT.map(x=>x[0])).filter(id=>id!=="restore-apology-20261016"&&id!=="maint-20261018").map(id=>[id,1]))};
 const m=String(p.wp||"").match(/^(.+?)(?: \+(\d))?$/),wi=m?WP.findIndex(w=>w[0]===m[1]):-1;if(wi>=0){c.wps=[wi];c.wp=wi;c.wl["w"+wi]=Math.min(5,Number(m[2])||0)}
 const C0=C;C=c;try{const need=(Number(p.pw)||0)-pw();if(need>0)c.b=need}catch(e){}C=C0;return c}
async function enterGame(){UID=AUTH.uid;AUTH.jc=AUTH.jc||lget("mgr_jc_"+UID)||"";
 /* 이 브라우저에 기억된 비밀 코드가 지금 코드와 다르면(예전 코드) 버린다. 틀린 코드를 계속 보내면 첫 저장이 영원히 막힌다. */
 if(AUTH.jc){let ok=false;try{ok=await codeOk(AUTH.jc)}catch(e){ok=true}if(!ok){AUTH.jc="";try{localStorage.removeItem("mgr_jc_"+UID)}catch(e){}}}DB=fbdb(FBU);if(typeof FB_PROJECT==="string"&&FB_PROJECT&&typeof fsdb==="function")FS=fsdb(FB_PROJECT);LOCAL=false;let d=null;
 try{const s=await accDoc("accounts/"+UID).get();d=s.exists?s.data():null;accSeen=d?Number(d.ts)||null:null;accVerSet(d?s.ver:"");accHeadAt=Date.now();accRsvNote(d&&d.c?d.c.rsv:0)}catch(e){const c=String(e.message||e);throw new Error("서버에서 계정 정보를 읽지 못했다. "+(c==="401"||c==="403"?"데이터베이스 규칙에서 읽기가 막혀 있다. 규칙을 게시했는지 확인해야 한다.":c==="404"?"데이터베이스를 찾지 못했다. Firestore 데이터베이스를 만들었는지 확인해야 한다.":"서버에 접속하지 못했다. 주소와 인터넷 연결을 확인해야 한다.")+" (오류: "+c+")")}
 C=null;if(d&&d.c){C=d.c;accMark();petsFix(C);accReady=true;
  // 개인 회귀가 이 브라우저보다 새로우면, 회귀 전에 남긴 바뀐 칸은 붙이지 않는다.
  try{if(typeof rstFresh==="function")await rstFresh()}catch(e){}
  /* 서버 저장이 끝나기 전에 닫힌 바뀐 칸만 이어 붙인다.
     서버 ts 가 pend 시각보다 더 새롭면(다른 기기·탭이 이미 저장) 낡은 pend 로 되돌리지 않는다.
     회귀(rr) 시각보다 오래된 pend 도 버린다. pend 가 더 새면 그 칸(경험·골드 포함)을 그대로 쓴다. */
  try{const pend=pendRead();if(pend&&pend.fields&&Object.keys(pend.fields).length){const srvTs=Number(accSeen)||0;
   let rr=0;try{rr=await rstDueRemote()}catch(e){}
   if((rr&&pend.t&&pend.t<rr)||(rr>(Number(C.rsv)||0))||(pend.t&&srvTs&&pend.t<srvTs))clearPend();
   else{applyPend(C,pend.fields);
    if(pend.fields["prog/ex"]!=null){C.ex=pend.fields["prog/ex"];if(pend.fields["prog/xv"]!=null)C.xv=pend.fields["prog/xv"];if(pend.fields["prog/lv"]!=null)C.lv=pend.fields["prog/lv"]}
    if(typeof xpMigrate==="function")xpMigrate();try{if(typeof fallCheck==="function")fallCheck()}catch(e){}saveCloud(true)}}}catch(e){}}
 else{let bk=null;try{bk=JSON.parse(localStorage.getItem("mgr_bk_"+UID))}catch(e){}
  // 서버에 캐릭터가 없는데 이 브라우저에 이 계정의 백업이 있으면 그걸로 되살리고 서버에 다시 올린다.
  if(bk&&bk.n){C=bk;saveCloud(true)}else{let old=null;try{old=JSON.parse(localStorage.getItem("mgr"))}catch(e){}if(old&&old.n&&confirm("이 브라우저에 저장된 캐릭터 '"+old.n+"'을(를) 이 계정으로 가져올까?")){C=old;saveCloud(true)}}
  // 서버 기록도 백업도 없지만 예전에 캐릭터가 있었던 계정이면(players에 흔적이 남아 있으면) 바로 새로 만들지 않고 복구 방법을 고르게 한다.
  if(!C&&!RESTORE_FULL.some(r=>r[1]===UID)){let pp=null;try{pp=(await playersGet(UID)).data()}catch(e){}if(pp&&pp.n){const r=await rescueAsk(pp);if(r==="out"){AUTH.uid=null;try{localStorage.removeItem("mgr_rt")}catch(e){}location.reload();return}if(r==="base"){C=rescueBuild(pp);saveCloud(true);setTimeout(()=>alertBox("기본 정보로 복구","이름·등급·레벨·속성·특성·마을·프로필·장착 무기·전투력을 되살렸다.\n골드·아이템·친구 목록·일부 칭호는 돌아오지 않았다.\n\n평소 쓰던 기기에 백업이 남아 있다면 운영자에게 알려 주자."),800)}}}}
 try{if(!FS&&typeof FB_PROJECT==="string"&&FB_PROJECT)FS=fsdb(FB_PROJECT);const s=await FS.doc("meta/admins").get();admApply(s.exists?s.data():null)}catch(e){}
 try{await rstCheck(true)}catch(e){}
 const frx=fullRestore();
 if(frx)save();
 else if(typeof pubLogin==="function")pubLogin().then(()=>{if(C&&typeof pubFall==="function"&&(typeof pubLast==="undefined"||!pubLast||Number(pubLast.fl)!==(C.fall?1:0)))pubFall()});else pubRemember();
 /* 서버가 붙인 휴면(c/dm)이면 여기서 먼저 풀고 공개 사진을 복구한다. 허브 onlineOnce 가 la 를 이어서 맞춘다. */
 if(C){try{wakeDm()}catch(e){}}
 await boot();checkFounder();setTimeout(checkComp,1500);
 if(frx){regPlayer(true);setTimeout(()=>alertBox("🎁 기록 복구","오류로 사라졌던 '"+C.n+"'의 기록을 백업으로 되돌렸습니다.\n레벨 "+C.lv+" · 칭호 "+C.titles.length+"개 · 무기와 마력 각인까지 모두 돌아왔어요.\n점검 보상과 복구 보상은 잠시 뒤 따로 도착합니다.\n불편을 드려 죄송합니다."),800)}}
/* 비밀 코드·로그인 화면·메일 연동·앱 기동: js/auth/login.js */
let FBU="";
/* 화면 전환·내비: js/ui/nav.js */
/* 칭호: js/titles/titles.js */
/* 사진 줄이기: 한 번에 확 줄이면 깨지고 뭉개지므로 절반씩 여러 번 부드럽게 줄인다. */
function sq(im,Z,q){const s0=Math.min(im.width,im.height);let c=document.createElement("canvas"),w=s0;c.width=c.height=w;let x=c.getContext("2d");x.imageSmoothingEnabled=true;x.imageSmoothingQuality="high";x.drawImage(im,(im.width-s0)/2,(im.height-s0)/2,s0,s0,0,0,w,w);
 while(w/2>=Z){const n=document.createElement("canvas"),h=Math.floor(w/2);n.width=n.height=h;const y=n.getContext("2d");y.imageSmoothingEnabled=true;y.imageSmoothingQuality="high";y.drawImage(c,0,0,w,w,0,0,h,h);c=n;w=h}
 if(w!==Z){const n=document.createElement("canvas");n.width=n.height=Z;const y=n.getContext("2d");y.imageSmoothingEnabled=true;y.imageSmoothingQuality="high";y.drawImage(c,0,0,w,w,0,0,Z,Z);c=n}return c.toDataURL("image/jpeg",q)}
const HIRES={};
function pick(f,cb){if(!f)return;const u=URL.createObjectURL(f),im=new Image();im.onload=()=>{const m=Math.min(im.width,im.height),Z=Math.min(AV_BIG,Math.max(160,m));const d=sq(im,Z,.9);
 if(m>AV_BIG)HIRES[d]=sq(im,Math.min(PIC_PX,m),.92);URL.revokeObjectURL(u);cb(d)};im.onerror=()=>URL.revokeObjectURL(u);im.src=u}
// 프로필 사진을 누르면 크게 볼 수 있다. 바깥이나 ✕, Esc 키로 닫는다. (사진 고르기 화면의 미리보기는 제외)
function imgOpen(src,cap){const o=$("#imgo");if(!o||!src)return;$("#imgoi").src=src;$("#imgoi").alt=cap||"프로필 사진";$("#imgoc").textContent=cap||"";o.hidden=false;$("#imgox").focus({preventScroll:true})}
function imgClose(){const o=$("#imgo");if(o&&!o.hidden){o.hidden=true;$("#imgoi").removeAttribute("src");$("#imgoi").classList.remove("free")}}
// 게시글 사진처럼 정사각형이 아닌 사진은 원래 비율대로 크게 보여 준다.
function imgFull(src,cap){imgOpen(src,cap);$("#imgoi").classList.add("free")}
document.addEventListener("click",e=>{const t=e.target;if(!(t instanceof HTMLImageElement)||!t.classList.contains("av")||t.id==="pv"||t.id==="ev")return;e.stopPropagation();
 let cap="";const card=t.closest("#hc,#pfb,#rdc");if(card){const h=card.querySelector("h2");if(h)cap=h.textContent}const who=t.dataset.u||(t.closest("#hc")?UID:t.closest("#pfb")?pfU:null);if(who)picOpen(who,t.src,cap);else imgOpen(t.src,cap)},true);
$("#imgo").addEventListener("click",e=>{if(e.target.id!=="imgoi")imgClose()});
document.addEventListener("keydown",e=>{if(e.key==="Escape")imgClose()});
/* 장기 토벌: js/hub/lh.js · 아래 tripNt·accSoftSync 는 공용 */
let accSoftBusy=false;
/* 탭이 다시 보이거나, 미전송이 있을 때 ts 만 먼저 보고 필요하면 맞춘 뒤 저장을 다시 올린다.
   장기 토벌·단서는 서버 go/take + accSyncAfterServer 가 맡긴다. 진행 중(lhOn) 주기 sync/save 는 하지 않는다. */
async function accSoftSync(){if(!AUTH.uid||!C||!accFsReady()||document.hidden||accSoftBusy)return;accSoftBusy=true;
 try{let changed=false;try{changed=!!(await accSyncIfNewer())}catch(e){}
  let hasPend=false;try{hasPend=!!localStorage.getItem("mgr_pend_"+AUTH.uid)}catch(e){}
  if(hasPend||savePending)await saveNowOk();
  if(changed&&!$("#v-hub").hidden)hubLH()}finally{accSoftBusy=false}}
/* 정산 시드 기록: 같은 출정을 재접속·동기화로 두 번 받지 않는다. 최근 30개만 남긴다. */
function tripGot(map,sd){const k=String(sd||"");if(!k)return false;const o=C[map]=C[map]&&typeof C[map]==="object"?C[map]:{};if(o[k])return true;o[k]=1;const ks=Object.keys(o);if(ks.length>30)ks.slice(0,ks.length-30).forEach(x=>delete o[x]);return false}
/* 귀환 알림 dedup(장기 토벌 lh · 단서 clue · 사역마 pex 와 같은 패턴).
   sync 로 C.lh/C.clue 의 nt 가 사라져도, 같은 sd 는 localStorage 로 다시 울리지 않는다.
   알림은 30초마다 보내는 것이 아니라 t1 에 맞춘 setTimeout 한 번(+화면 복귀 시 재장전). */
function tripNtKey(kind){return UID?"mgr_"+kind+"_nt_"+UID:""}
function tripNtLoad(kind){const k=tripNtKey(kind);if(!k)return{};try{const o=JSON.parse(localStorage.getItem(k)||"{}");return o&&typeof o==="object"&&!Array.isArray(o)?o:{}}catch(e){return{}}}
function tripNtSave(kind,o){const k=tripNtKey(kind);if(!k||!o)return;try{const ks=Object.keys(o);if(ks.length>40)ks.slice(0,ks.length-40).forEach(x=>delete o[x]);localStorage.setItem(k,JSON.stringify(o))}catch(e){}}
function tripNtHad(kind,sd){const s=String(sd||"");return!!(s&&tripNtLoad(kind)[s])}
function tripNtMark(kind,sd){const s=String(sd||"");if(!s)return;const o=tripNtLoad(kind);o[s]=1;tripNtSave(kind,o)}
document.addEventListener("visibilitychange",()=>{if(document.hidden){try{if(typeof avTabHideMark==="function")avTabHideMark()}catch(e){}return}
 accSoftSync();try{lhNtArm()}catch(e){}try{if(typeof clueNtArm==="function")clueNtArm()}catch(e){}try{if(!$("#v-hub").hidden)hubLH()}catch(e){}try{if(typeof clueDraw==="function"&&$("#v-ord")&&!$("#v-ord").hidden)clueDraw()}catch(e){}try{if(typeof avTabShowCheck==="function")avTabShowCheck()}catch(e){}});

/* 프로필 사진: js/profile/pic.js · 보기·편집: js/profile/profile.js
   공개 카드: js/roster/pub.js · 선물함: js/bag/gift.js */

/* 성장 기록 뱃지: 부화 알 → 사역마, 출정 귀환 → 네로의 작업실. C.egg.t1 · C.pex[*].t1 시계 비교만(서버 GET 없음). */
function grReadyEgg(){if(!C)return 0;return C.egg&&Date.now()>=(Number(C.egg.t1)||0)?1:0}
function grReadyPex(){if(!C||typeof pexRuns!=="function")return 0;return pexRuns().filter(r=>Date.now()>=(Number(r.t1)||0)).length}
function grReady(){return grReadyEgg()+grReadyPex()}
function updNav(){const cb=document.querySelector("#nav [data-g=chat]");if(cb&&C){const k=Object.keys(C.dmu||{}).length,chatOpen=document.querySelector('#nav .nav-sub[data-for="chat"]'),folded=!chatOpen||chatOpen.hidden;cb.textContent=k&&folded?"채팅 ("+k+")":"채팅";const dm=document.querySelector("#nav [data-ct=d]");if(dm)dm.textContent=k&&!folded?"1:1 채팅 ("+k+")":"1:1 채팅";document.title=(k?"("+k+") ":"")+"魔法 成長記錄"}
 const b=document.querySelector("#nav [data-v=friends]");if(b){const n=Object.keys((C&&C.fq)||{}).length+Object.keys((C&&C.rqIn)||{}).length;b.textContent=n?"친구 ("+n+")":"친구"}
 const dub=document.querySelector("#nav [data-v=arena]");if(dub&&C){const n=(typeof DUI!=="undefined"?DUI.length:0),on=C.du&&!C.du.fin;dub.textContent=on?"대련 ⚔":n?"대련 ("+n+")":"대련";const act=document.querySelector("#nav [data-g=act]"),actOpen=document.querySelector('#nav .nav-sub[data-for="act"]');if(act)act.textContent=(on||n)&&actOpen&&actOpen.hidden?(on?"실전 ⚔":"실전 ("+n+")"):"실전"}
 const bgb=document.querySelector("#nav [data-v=bag]");if(bgb&&C){const n=ginList.length;bgb.textContent=n?"가방 ("+n+")":"가방"}
 if(C&&typeof growthGateLabel==="function")growthGateLabel()
 const h=document.querySelector("#nav [data-v=hub]");if(h&&C){let k=dqReady();try{k+=facReady()}catch(e){}h.textContent=k?"마을 ("+k+")":"마을"}
 {const nb2=document.querySelector("#nav [data-v=ntc]");if(nb2&&C){let k=0;try{k=NTC.filter(n=>Number(n.ts)>(C.ntcSeen||0)).length}catch(e){}nb2.textContent=k?"공지 ("+k+")":"공지"}}
 const ib=document.querySelector("#nav [data-v=inbox]");if(ib&&C){const k=(C.nt||[]).filter(n=>!n.r).length;ib.textContent=k?"알림 ("+(k>9?"9+":k)+")":"알림";
  const rp=document.querySelector("#nav [data-g=record]");const recOpen=document.querySelector('#nav .nav-sub[data-for="record"]');if(rp)rp.textContent=k&&recOpen&&recOpen.hidden?"기록 ("+(k>9?"9+":k)+")":"기록"}
 {const nbP=document.querySelector("#nav [data-g=board]");const bdOpen=document.querySelector('#nav .nav-sub[data-for="board"]');const nk=(()=>{try{return NTC.filter(n=>Number(n.ts)>(C.ntcSeen||0)).length}catch(e){return 0}})();if(nbP)nbP.textContent=nk&&bdOpen&&bdOpen.hidden?"게시판 ("+nk+")":"게시판"}
 {const townP=document.querySelector("#nav [data-g=town]"),townOpen=document.querySelector('#nav .nav-sub[data-for="town"]');if(townP&&h&&bgb){const folded=!townOpen||townOpen.hidden,hm=(h.textContent.match(/\((\d+)\)$/)||[])[1],bm=(bgb.textContent.match(/\((\d+)\)$/)||[])[1],gm=grReady(),sum=(Number(hm)||0)+(Number(bm)||0)+(Number(gm)||0);townP.textContent=folded&&sum?"마을 ("+sum+")":"마을"}}
 // "이름 (3)" 꼴의 숫자는 작은 배지로 바꿔서, 숫자가 생겨도 탭 글자가 잘리지 않게 한다.
 document.querySelectorAll("#nav button").forEach(b=>{const m=b.textContent.match(/^(.*) \((\d+\+?)\)$/);if(m){b.textContent=m[1];b.appendChild(elT("span","nav-n",m[2]))}});if(typeof vcMark==="function")vcMark()}
let unH=null;

$("#nav").onclick=e=>{
   const b=e.target.closest&&e.target.closest("button");
   if(!b||!b.closest("#nav"))return;
   const g=b.dataset.g,v=b.dataset.v;
   
 if(g&&b.parentElement.classList.contains("nav-bar")) {
   const sub=document.querySelector('#nav .nav-sub[data-for="'+g+'"]');
   const open=sub&&!sub.hidden;
   const here=navGroup(curView)===g;

  /* 메인 그룹 버튼만 서브 여닫기. 같은 그룹·이미 열린 상태면 접기 */
  if(open&&here&&(!v||curView===v)){if(typeof navCloseSub==="function")navCloseSub();else{sub.hidden=true;b.setAttribute("aria-expanded","false");updNav()}return}
  if(g==="town"){if(!here)hub();if(typeof navOpenSub==="function")navOpenSub("town");else updNav();return}
  if(g==="act"){if(!here&&typeof openRooms==="function")openRooms();else if(!here)ord();if(typeof navOpenSub==="function")navOpenSub("act");else updNav();return}
  if(g==="setting"){if(!here){show("setting");drawSetting()}if(typeof navOpenSub==="function")navOpenSub("setting");else updNav();return}
  if(g==="board"){if(curView!=="board"&&curView!=="ntc")board(null);if(typeof navOpenSub==="function")navOpenSub("board");else updNav();return}
  if(g==="record"){if(curView!=="titles"&&curView!=="inbox"&&curView!=="roster")openRec();if(typeof navOpenSub==="function")navOpenSub("record");else updNav();return}
  if(g==="chat"){if(curView!=="chat"){ct="g";chat()}if(typeof navOpenSub==="function")navOpenSub("chat");else{updNav();navSync("chat",false)}return}
  return}
 /* 서브 항목: 화면만 바꾸고 서브는 그대로 둔다(접기는 메인 그룹 버튼만). */
 if(b.dataset.ch){const ch=b.dataset.ch;if(ch!=="g"&&ch!=="h")return;const cur=typeof gCh==="string"&&gCh==="h"?"h":"g";if(curView==="chat"&&ct==="g"&&ch===cur)return;if(curView!=="chat"||ct!=="g"){ct="g";if(typeof gCh!=="undefined")gCh=ch;chat();if(typeof setGCh==="function")setGCh(ch,true)}else if(typeof setGCh==="function")setGCh(ch);else navSync("chat",false);return}
 if(b.dataset.gr){const k=b.dataset.gr;if(k!=="pet"&&k!=="shop")return;if(typeof grSetTab==="function"){if(curView!=="growth"){grTab=k;try{localStorage.setItem("mgr_grtab",k)}catch(e){}growth()}else grSetTab(k)}else{grTab=k;growth()}return}
 if(b.dataset.cf){const k=b.dataset.cf;if(k!=="build"&&k!=="delivery")return;if(typeof craftSetTab==="function"){if(curView!=="craft"){craftTab=k;try{localStorage.setItem("mgr_craft_tab",k)}catch(e){}craft()}else craftSetTab(k)}else{craftTab=k;craft()}return}
 if(b.dataset.ct){const t=b.dataset.ct;if(curView==="chat"&&ct===t&&!(t==="d"&&peer))return;ct=t;chat();return}
 if(v==="hub")hub();
 if(v==="rooms"&&typeof openRooms==="function")openRooms();
 if(v==="shop")shop();
 if(v==="friends")friends();
 if(v==="board")board(null);
 if(v==="ntc")ntcView();
 if(v==="arena")arena();
 if(v==="ord")ord();
 if(v==="special"&&typeof special==="function")special();
 if(v==="bag")bag();
 if(v==="pact"&&typeof pact==="function")pact();
 if(v==="craft")craft();
 if(v==="growth")growth();
 if(v==="titles")openRec();
 if(v==="inbox")inbox();
 if(v==="roster")roster();
 if(v==="world"&&typeof worldView==="function")worldView();
 if(v==="wev"&&typeof worldEvent==="function")worldEvent();
 if(v==="wqa"&&typeof worldQa==="function")worldQa();
 if(v==="setting"){show("setting");drawSetting()}
};

/* 계약 마법: js/pact/skills.js */
/* 튜토리얼: js/tut/tut.js */
/* 공용 알림 UI — 인수인계.
   · alertBox(title, body, after?): 막아야 하는 안내·에러용 단일 다이얼로그(#alo/#alt/#alx/#alc, html/home/main.html).
     긴 내용(장기 출정·단서 탐색 등)은 .alert-card 전체가 스크롤. after 는 확인 클릭 뒤 한 번. 기능 실패·거절은 이쪽으로.
   · toast(msg): 짧은 떠다니는 알림(js/alarm/toast.js). 성공·상태용. 에러 본처리로 쓰지 말 것.
   · dmAsk({text,yes,no}): 예/아니오(#dask, js/chat.js). 브라우저 confirm() 도 아직 혼용.
   · 사역마 출정 실패 래퍼: js/growth/raid.js 의 pexAlert → alertBox("사역마 출정", …). */
let alertAfter=null;
function alertBox(t,x,after){alertAfter=typeof after==="function"?after:null;$("#alt").textContent=t;$("#alx").textContent=x;$("#alo").hidden=false;$("#alc").focus({preventScroll:true})}
$("#alc").onclick=()=>{$("#alo").hidden=true;const cb=alertAfter;alertAfter=null;if(typeof cb==="function")try{cb()}catch(e){}};
setInterval(()=>{if(C&&!$("#v-hub").hidden){hubGuard(typeof hgFail!=="undefined"&&hgFail);hubBoss()}},30000);
let onOnce=false;
const isDm=p=>!!p&&Number(p.dm)===1;
function fsAct(){if(!FS&&typeof FB_PROJECT==="string"&&FB_PROJECT&&typeof fsdb==="function")FS=fsdb(FB_PROJECT);return FS}
/* 휴면 판정용 마지막 접속 activity/{uid}.la. 시각은 서버가 적는다(fsNow). 기기 시계는 쓰지 않으며 규칙도 서버 시각만 받는다.
   옛 휴면 표시 dm·dmAt 은 같이 지운다. */
function actTouch(){const fs=fsAct();if(!fs||!UID)return Promise.resolve();
 return fs.doc("activity/"+UID).patch({la:fsNow(),dm:null,dmAt:null}).catch(e=>{console.warn("activity.la",e&&e.message||e)})}
/* 휴면 해제 후 공개 사진 복구. C.img 는 Storage URL(또는 옛 data URL). 스윕이 지운 것은 players.im·pics.
   picSig 를 비워 pubPic/regPlayer 가 다시 맞춘다. */
function dmRepubPic(){if(!C||!C.img||!UID||!DB||LOCAL||typeof XON!=="function"||!XON())return;
 try{delete C.picSig}catch(e){C.picSig=null}picCacheForget(UID);
 try{regPlayer(true)}catch(e){}}
/* 휴면(dm===1)이면 풀고 activity.la 를 지금으로. accounts c/dm 은 save diff 로 0. 공개 사진 재업로드. */
function wakeDm(){if(!C||Number(C.dm)!==1)return false;C.dm=0;try{save()}catch(e){}
 if(UID&&!LOCAL&&typeof XON==="function"&&XON()){if(typeof playersFsPatch==="function")playersFsPatch(UID,{dm:0}).catch(()=>{});if(typeof whoClearDm==="function")whoClearDm()}
 try{actTouch()}catch(e){}try{whoLastSent=null;duLastSent=null;whoPut(true)}catch(e){}dmRepubPic();return true}
/* 허브 첫 진입: activity.la·dm 해제, 필요 시 공개 사진 복구. */
function onlineOnce(){if(onOnce||!AUTH.uid||!C||LOCAL||!XON())return;onOnce=true;
 const woke=Number(C.dm)===1;if(woke){C.dm=0;try{save()}catch(e){}}
 /* players/who dm 은 시즌 회귀 등으로 C.dm 만 빠진 뒤에도 남을 수 있다. 그 경우는 로그인 때 pubLogin·whoLoginSync 가 읽은 값을 보고 고친다.
    여기서는 휴면에서 깨어났을 때만 쓴다. 공개 카드 쓰기를 멈춘 동안(ROSTER_PUB_PAUSE)에는 로그인 확인이 빠지므로 예전처럼 쓴다. */
 if(woke||(typeof ROSTER_PUB_PAUSE!=="undefined"&&ROSTER_PUB_PAUSE)){
  if(typeof playersFsPatch==="function")playersFsPatch(UID,{dm:0}).catch(()=>{});
  if(typeof whoClearDm==="function")whoClearDm()}
 try{actTouch()}catch(e){}whoPut(true);if(woke)dmRepubPic();
 /* 계정에 남은 data URL 원본 → Storage URL 로 치환(용량). */
 try{if(C&&imgIsData(C.img))pubPic()}catch(e){}}

/* 화면 모드: 블랙(기본)과 화이트 중에서 고른다. 고른 값은 이 기기에 기억한다. */
function thmSet(t){const r=document.documentElement;if(t==="light")r.dataset.theme="light";else delete r.dataset.theme;try{localStorage.setItem("mgr_theme",t)}catch(e){}thmDraw()}
function thmDraw(){const lt=document.documentElement.dataset.theme==="light";const m=document.querySelector('meta[name="theme-color"]');if(m)m.content=lt?"#f4efe6":"#0c0a14"}
thmDraw();
