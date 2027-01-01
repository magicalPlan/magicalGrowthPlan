/* 로그인·가입·이메일 연동·비밀번호 초기화.
   main·nav·village·create 다음에 불러야 한다(AUTH·show·enterGame·boot→hub·rc).
   기동 IIFE 가 boot→hub 를 부르므로 village.js 보다 앞에 두면 hub is not defined 가 난다.
   설정(setting.js)의 메일 연동·로그아웃도 여기 헬퍼(mailSave·mailOpt·logOut)를 쓴다. */
async function codeOk(v){const t=String(v||"").trim().normalize("NFC");if(!t||!(window.crypto&&crypto.subtle))return false;const b=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(t));return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,"0")).join("")===SIGNUP_CODE_HASH}

function showLogin(){show("login");lForgot=false;const lk=$("#lk");if(lk)lk.hidden=!!AUTH.key;const lm=$("#lm");if(lm)lm.textContent="";try{drawLogin()}catch(e){}}

/* 가입 직후 Auth 주소는 아이디@magic-growth.local 이다. 이메일 연동은 확인 메일(VERIFY_AND_CHANGE_EMAIL) 후 Auth 주소가 바뀐다.
   아이디 로그인은 먼저 아이디용 주소로 시도하고, 안 되면 mail/{아이디} 의 연동 이메일로 같은 계정에 들어간다. */
const mailDummy=e=>typeof e==="string"&&e.toLowerCase().endsWith("@magic-growth.local");
const mailKey=em=>String(em||"").toLowerCase().replace(/\./g,",");
function mailOpt(v){const em=String(v||"").trim().toLowerCase();if(!em)return "";if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)||mailDummy(em))return null;return em}
function mailId(){const ok=s=>/^[A-Za-z0-9_]{3,20}$/.test(s)?String(s).toLowerCase():"";return ok(AUTH.name)||ok(lget("mgr_id"))}
async function fsEnsure(){if(!FS&&typeof FB_PROJECT==="string"&&FB_PROJECT&&typeof fsdb==="function")FS=fsdb(FB_PROJECT);return FS}
async function fsMailGet(id){const fs=await fsEnsure();if(!fs)return"";try{const d=await fs.peek("mail/"+String(id||"").toLowerCase());return fsMailE(d)}catch(e){return""}}
async function fsEloginGet(em){const fs=await fsEnsure();if(!fs)return"";try{const d=await fs.peek("elogin/"+mailKey(em));return fsEloginId(d)}catch(e){return""}}
/* mail 컬렉션에서 이메일 칸 e 만 읽는다. 가입·연동 때 중복을 가릴 때 쓴다. */
async function fsMailEmails(){const fs=await fsEnsure();if(!fs)throw new Error("MAIL_CHECK");
 const out=[];let after="";
 for(let i=0;i<30;i++){
  let q=fs.collection("mail").select(["e"]).by("__name__","ASC").limit(100);
  if(after)q=q.after([after]);
  const docs=((await q.grab())||{}).docs||[];
  docs.forEach(d=>{const e=String(fsMailE(d.data())||"").trim().toLowerCase();if(e)out.push({id:String(d.id||"").toLowerCase(),e})});
  if(docs.length<100)return out;
  after=String(docs[docs.length-1]&&docs[docs.length-1].id||"");
  if(!after)return out}
 throw new Error("MAIL_CHECK")}
async function mailTaken(em,myId){em=String(em||"").trim().toLowerCase();myId=String(myId||"").toLowerCase();
 if(!em)return false;
 let rows;try{rows=await fsMailEmails()}catch(e){throw new Error("MAIL_CHECK")}
 if(rows.some(r=>r.e===em&&r.id!==myId))return true;
 try{const fs=await fsEnsure();if(!fs)throw new Error("MAIL_CHECK");
  const owner=fsEloginId(await fs.peek("elogin/"+mailKey(em)));
  return !!(owner&&owner!==myId)}
 catch(e){if(String(e&&e.message||e)==="MAIL_CHECK")throw e;throw new Error("MAIL_CHECK")}}
async function signInName(id,pw){const dummy=EM(id);
 try{return await idtWithPw("signInWithPassword",{email:dummy,returnSecureToken:true},pw)}
 catch(e){if(!pwBadCred(e))throw e;
  const linked=await fsMailGet(id);
  if(typeof linked!=="string"||linked.indexOf("@")<0||linked===dummy)throw e;
  return idtWithPw("signInWithPassword",{email:linked,returnSecureToken:true},pw)}}
async function signInMail(em,pw){const id=await fsEloginGet(em);
 if(typeof id==="string"&&/^[a-z0-9_]{3,20}$/.test(id)){try{return await idtWithPw("signInWithPassword",{email:EM(id),returnSecureToken:true},pw)}catch(e){if(!pwBadCred(e))throw e}}
 return idtWithPw("signInWithPassword",{email:em,returnSecureToken:true},pw)}
/* 연동 기록을 남기고, Firebase 계정 주소도 그 이메일로 맞춘다. 비밀번호 찾기는 이 주소로 메일을 보낸다.
   아이디 로그인은 mail/{아이디} 로 연동 이메일을 찾아 같은 계정에 들어간다. Firestore {e}/{id}. */
/* 연동: displayName → FS mail/elogin → Auth email.
   Auth email 을 먼저 바꾸면 토큰이 바뀌어 FS 쓰기가 규칙에 막힐 수 있다. */
/* 연동: displayName → FS mail/elogin → Auth 는 VERIFY_AND_CHANGE_EMAIL(확인 메일).
   프로젝트 설정이「새 이메일 확인 후 변경」을 요구함. 반환 {needVerify, em}. */
async function mailSave(id,em){id=id.toLowerCase();em=em.toLowerCase();const fs=await fsEnsure();if(!fs)throw new Error("서버에 연결되지 않아 이메일을 남기지 못했다.");
 if(await mailTaken(em,id))throw new Error("MAIL_TAKEN");
 let prev="";try{const s=await fs.doc("mail/"+id).get();if(s.exists)prev=fsMailE(s.data())}catch(x){}
 try{const j=await idt("update",{idToken:AUTH.tok,displayName:id,returnSecureToken:true});if(j.idToken){AUTH.tok=j.idToken;if(j.refreshToken){AUTH.rt=j.refreshToken;keep("mgr_rt",AUTH.rt)}}}catch(x){}
 /* elogin 문서를 먼저 읽어, 그사이 다른 계정이 같은 주소를 쓰면 덮어쓰지 않는다. */
 await fs.runTransaction(async tx=>{
  const key="elogin/"+mailKey(em),el=await tx.get(key),owner=el.exists?fsEloginId(el.data()):"";
  if(owner&&owner!==id)throw new Error("MAIL_TAKEN");
  tx.set("mail/"+id,{e:em});tx.set(key,{id});
  if(prev&&prev!==em)tx.delete("elogin/"+mailKey(prev))});
 AUTH.name=id;keep("mgr_id",id);
 if(String(AUTH.mail||"").toLowerCase()===em)return{needVerify:false,em};
 try{await idt("sendOobCode",{requestType:"VERIFY_AND_CHANGE_EMAIL",idToken:AUTH.tok,newEmail:em});return{needVerify:true,em}}
 catch(err){const msg=String(err&&err.message||err);
  if(msg.indexOf("EMAIL_EXISTS")>=0)throw new Error("EMAIL_EXISTS");
  try{const j=await idt("update",{idToken:AUTH.tok,email:em,returnSecureToken:true});if(j.idToken){AUTH.tok=j.idToken;if(j.refreshToken){AUTH.rt=j.refreshToken;keep("mgr_rt",AUTH.rt)}}AUTH.mail=em;return{needVerify:false,em}}
  catch(e2){const m2=String(e2&&e2.message||e2);if(m2.indexOf("EMAIL_EXISTS")>=0)throw new Error("EMAIL_EXISTS");
   if(m2.indexOf("verify the new email")>=0||m2.indexOf("OPERATION_NOT_ALLOWED")>=0)throw new Error("VERIFY_EMAIL_REQUIRED");
   throw e2}}}
let signup=false,lmailMode=true,lForgot=false;
async function doLogin(){const id=$("#lid").value.trim(),pw=$("#lpw").value,pw2=$("#lpw2")?$("#lpw2").value:"",code=$("#lcode")?$("#lcode").value:"",m=$("#lm"),useMail=!signup&&lmailMode,emLogin=useMail?mailOpt($("#lmail").value):"",em=signup?mailOpt($("#lem-in")&&$("#lem-in").value):"";m.textContent="";
 if(useMail&&!emLogin)return m.textContent="연동한 이메일을 적어야 합니다.";
 if(signup&&em===null)return m.textContent="받을 수 있는 이메일을 적거나, 비워 두자.";
 if(!useMail&&!/^[A-Za-z0-9_]{3,20}$/.test(id))return m.textContent="아이디는 영문, 숫자, 밑줄 3~20자로 적어야 합니다.";
 if(signup){const bad=pwCheck(pw);if(bad)return m.textContent=bad;if(pw!==pw2)return m.textContent="비밀번호가 일치하지 않습니다.";
  const jcIn=String(code||"").trim().normalize("NFC");if(!jcIn)return m.textContent="가입을 위해서는 비밀 코드를 적어야 합니다.";
  let jcOk=false;try{jcOk=await codeOk(jcIn)}catch(x){return m.textContent=errMsg(x)}if(!jcOk)return m.textContent="비밀 코드가 맞지 않습니다.";
  const tok=$("#lterms-ok");if(!(tok&&tok.checked))return m.textContent="이용약관에 동의해야 계정을 만들 수 있습니다."}
 else if(pw.length<6)return m.textContent="비밀번호는 6자 이상이어야 합니다.";
 const k=AUTH.key||($("#lkey")&&$("#lkey").value.trim())||"";if(!k)return m.textContent="Firebase 웹 API 키가 없다. 페이지를 새로고침하거나 서버 설정을 확인해야 한다.";AUTH.key=k;
 const jc=signup?String(code||"").trim().normalize("NFC"):"";
 $("#lgo").disabled=true;
 try{if(signup&&em&&await mailTaken(em,""))throw new Error("MAIL_TAKEN");
  const j=signup?await idtWithPw("signUp",{email:EM(id),returnSecureToken:true},pw,{noLegacy:true}):useMail?await signInMail(emLogin,pw):await signInName(id,pw);
  const hinted=!useMail&&/^[A-Za-z0-9_]{3,20}$/.test(id)?id.toLowerCase():(/^[A-Za-z0-9_]{3,20}$/.test(j.displayName||"")?String(j.displayName).toLowerCase():mailId());
  AUTH.uid=j.localId;AUTH.tok=j.idToken;AUTH.rt=j.refreshToken;AUTH.mail=j.email||(useMail?emLogin:"");AUTH.name=hinted||(useMail?emLogin:id);if(jc){AUTH.jc=jc;keep("mgr_jc_"+j.localId,jc)}keep("mgr_key",k);keep("mgr_rt",AUTH.rt);if(hinted)keep("mgr_id",hinted);$("#lpw").value="";if($("#lpw2"))$("#lpw2").value="";if($("#lcode"))$("#lcode").value="";
  let noted="";if(signup&&hinted){try{await idt("update",{idToken:AUTH.tok,displayName:hinted,returnSecureToken:true})}catch(x){}}
  if(em&&hinted){try{const r=await mailSave(hinted,em);noted=r&&r.needVerify?em+" 으로 확인 메일을 보냈다. 링크를 누르면 그 주소로도 로그인할 수 있다.":em+" 으로도 로그인할 수 있다. 아이디 로그인은 그대로다."}catch(err){noted=String(err&&err.message||err).indexOf("MAIL_TAKEN")>=0?"계정은 만들어졌다. 그 이메일은 이미 다른 계정에 쓰여 연동하지 못했다.":"계정은 만들어졌다. 이메일 연동은 설정에서 다시 하자."}}
  else if(useMail&&hinted&&AUTH.mail&&!mailDummy(AUTH.mail)){try{await mailSave(hinted,emLogin)}catch(err){}}
  if($("#lem-in"))$("#lem-in").value="";
  /* 인증은 됐는데 마을 진입만 실패하면 유지 토큰(mgr_rt)은 남긴다. 지우면 새로고침마다 로그인 화면만 나온다.
     이메일로 로그인할 때는 연동 안내 창을 띄우지 않는다. 가입 때 이메일을 적은 경우만 한 번 알린다. */
  try{await enterGame();if(noted)setTimeout(()=>alertBox("이메일 연동",noted),900)}catch(e){m.textContent=errMsg(e)}}
 catch(e){AUTH.uid=null;AUTH.tok=null;AUTH.rt="";try{localStorage.removeItem("mgr_rt")}catch(x){}m.textContent=errMsg(e)}
 $("#lgo").disabled=false}
async function startAuth(){AUTH.key=lget("mgr_key")||FB_KEY;const rt=lget("mgr_rt");
 if(AUTH.key&&rt){AUTH.rt=rt;
  try{const j=await refresh();AUTH.uid=j.user_id;AUTH.name=lget("mgr_id")}
  catch(e){AUTH.uid=null;AUTH.tok=null;AUTH.rt="";try{localStorage.removeItem("mgr_rt")}catch(x){}showLogin();$("#lm").textContent=errMsg(e);return}
  try{await enterGame();return}
  catch(e){showLogin();$("#lm").textContent=errMsg(e);return}}
 showLogin()}
function lmode(mail) {
   if (!signup) lmailMode =!!mail;
   if(lForgot){drawLogin();return}
   const a = $("#lmode-id"), b = $("#lmode-em");
   if (a) a.setAttribute("aria-pressed", !signup && !lmailMode ? "true" : "false");
   if (b) b.setAttribute("aria-pressed", !signup&&lmailMode ? "true" : "false");
   $("#lmode").hidden =!!signup;
   $("#lid-box").hidden =!signup && lmailMode;
   $("#lmail-box").hidden =!!signup || !lmailMode;
   $("#lem").hidden=!signup;
   const pw2 = $("#lpw2-box"), lcd = $("#lcd"), terms=$("#lterms"),
   lpw = $("#lpw"),fp=$("#lfp");
   if (pw2) pw2.hidden =! signup;
   if (lcd) lcd.hidden =! signup;
   if (terms) terms.hidden =! signup;
   if(!signup)termsReset();
   if (fp) fp.hidden =!!signup;
   if (lpw) {
      lpw.autocomplete = signup ? "new-password" : "current-password";
      lpw.placeholder = signup ? "8자 이상, 영문·숫자" : "6자 이상"
   }
 $("#lhint").textContent=signup?"먼저 이용약관에 동의한 뒤, 아이디와 비밀번호, 비밀 코드로 계정을 만든다. 이메일은 선택이다.":lmailMode?"연동해 둔 이메일과 비밀번호로 로그인합니다. 이메일을 연동해두었을 때에만 사용 가능합니다.":"회원 가입 없이는 서비스 이용이 불가능합니다. 회원 가입을 선행해 주십시오."}
function termsReset(){const tok=$("#lterms-ok");if(tok){tok.checked=false;tok.disabled=true}}
function termsMarkOk(){const tok=$("#lterms-ok");if(!tok)return;tok.disabled=false;tok.checked=true;const m=$("#lm");if(m)m.textContent=""}
function termsOpenSignup(){const b=$("#lterms-open");if(typeof termsOpen!=="function")return;termsOpen(b,{agree:true,onAgree:termsMarkOk})}
function drawLogin(){const form=$("#lform"),box=$("#lfp-box"),lt=$("#lt"),hint=$("#lhint"),m=$("#lm");
 if(box)box.hidden=!lForgot;if(form)form.hidden=!!lForgot;
 if(lForgot){if(lt)lt.textContent="비밀번호 초기화";if(hint)hint.textContent="이메일 연동을 한 계정만 쓸 수 있다.";if(m)m.textContent="";const em=$("#lfp-em");if(em){em.value=$("#lmail")&&!$("#lmail-box").hidden?$("#lmail").value:em.value;setTimeout(()=>em.focus(),0)}return}
 if(lt)lt.textContent=signup?"계정 만들기":"로그인";if($("#lgo"))$("#lgo").textContent=signup?"계정 만들기":"로그인";if($("#lsw"))$("#lsw").textContent=signup?"이미 계정이 있다":"계정이 없다면 계정 만들기";
 lmode(lmailMode)}
async function sendPwReset(){const m=$("#lm"),em=mailOpt($("#lfp-em")&&$("#lfp-em").value);if(m)m.textContent="";
 if(em===null||!em){if(m)m.textContent=em===null?"이메일 형식이 아니다.":"연동한 이메일을 적어야 한다.";return}
 const k=AUTH.key||($("#lkey")&&$("#lkey").value.trim())||"";if(!k){if(m)m.textContent="Firebase 웹 API 키가 없다. 페이지를 새로고침하거나 서버 설정을 확인해야 한다.";return}AUTH.key=k;
 const btn=$("#lfp-go");if(btn)btn.disabled=true;
 try{const id=await fsEloginGet(em);
  if(typeof id!=="string"||!/^[a-z0-9_]{3,20}$/.test(id)){if(m)m.textContent="이메일 연동을 한 계정만 초기화할 수 있다.";return}
  const linked=await fsMailGet(id);
  if(typeof linked!=="string"||linked.toLowerCase()!==em){if(m)m.textContent="이메일 연동을 한 계정만 초기화할 수 있다.";return}
  try{await idt("sendOobCode",{requestType:"PASSWORD_RESET",email:em})}
  catch(e){const c=String(e&&e.message||e);if(/EMAIL_NOT_FOUND|USER_NOT_FOUND|INVALID_EMAIL/.test(c)){if(m)m.textContent="연동 기록은 있으나 계정 주소가 아직 아이디용이라 메일을 보내지 못했다. 한 번 로그인한 뒤 설정에서 이메일을 다시 연동하거나, 운영자에게 문의해야 한다.";return}throw e}
  if(m){m.style.color="";m.textContent="재설정 메일을 보냈다. 메일함과 스팸함을 확인한 뒤, 새 비밀번호로 로그인하자."}}
 catch(e){if(m)m.textContent=errMsg(e)}
 finally{if(btn)btn.disabled=false}}
$("#lgo").onclick=doLogin;$("#lpw").onkeydown=e=>{if(e.key==="Enter"&&!e.isComposing)doLogin()};if($("#lpw2"))$("#lpw2").onkeydown=e=>{if(e.key==="Enter"&&!e.isComposing)doLogin()};if($("#lcode"))$("#lcode").onkeydown=e=>{if(e.key==="Enter"&&!e.isComposing)doLogin()};$("#lmail").onkeydown=e=>{if(e.key==="Enter"&&!e.isComposing)doLogin()};
$("#lmode-id").onclick=()=>lmode(false);$("#lmode-em").onclick=()=>lmode(true);
$("#lsw").onclick=()=>{lForgot=false;signup=!signup;if($("#lcode"))$("#lcode").value="";if($("#lpw2"))$("#lpw2").value="";if($("#lm"))$("#lm").textContent="";termsReset();drawLogin()};
{const b=$("#lterms-open");if(b)b.onclick=()=>termsOpenSignup()}
{const tok=$("#lterms-ok");if(tok)tok.onchange=()=>{if(tok.disabled)tok.checked=false}}
{const b=$("#lfp");if(b)b.onclick=()=>{signup=false;lForgot=true;termsReset();drawLogin()}}
{const b=$("#lfp-back");if(b)b.onclick=()=>{lForgot=false;if($("#lm"))$("#lm").textContent="";drawLogin()}}
{const b=$("#lfp-go");if(b)b.onclick=()=>sendPwReset()}
{const i=$("#lfp-em");if(i)i.onkeydown=e=>{if(e.key==="Enter"&&!e.isComposing)sendPwReset()}}
function logOut(){keep("mgr_rt","");location.reload()}

/* 앱 기동: main.js 의 FBU·boot·enterGame 에 이어 인증을 연다. */
(async()=>{await null;try{DB=await claude.use("db");const u=await claude.use("user");UID=String(await u.id())}catch(e){DB=null}
 if(DB){await boot();return}
 // 서버를 옮겼을 때: 이 브라우저에 남은 예전 키·로그인·캐릭터를 지우고 새 서버로 새로 시작한다.
 try{localStorage.removeItem("mgr_fb")}catch(e){}
 if(lget("mgr_proj")!==FB_URL){["mgr_key","mgr_rt","mgr"].forEach(k=>{try{localStorage.removeItem(k)}catch(e){}});C=null;keep("mgr_proj",FB_URL)}
 if(FB_URL){FBU=FB_URL;if(typeof FB_PROJECT==="string"&&FB_PROJECT&&typeof fsdb==="function")FS=fsdb(FB_PROJECT);await startAuth();return}
 showLogin();const lm=$("#lm");if(lm)lm.textContent="서버 주소가 없어 입장할 수 없다."})();
