/* 캐릭터 기록에서 바뀐 칸만 반영한다. 계정 문서 전체를 다시 쓰지 않는다.
   경로는 캐릭터 기준이다. 예: "stats/chats", "dml/상대id". */
function apiApplyFields(obj,fields){
 Object.keys(fields||{}).forEach(path=>{
  const parts=String(path).split("/");let o=obj;
  for(let i=0;i<parts.length-1;i++){const k=parts[i];if(!o[k]||typeof o[k]!=="object")o[k]={};o=o[k]}
  o[parts[parts.length-1]]=fields[path]})}
/* 증감 표식 {".sv":{increment:n}}. Firestore patch 가 서버 증감으로 받는다. 골드처럼 동시 증감이 겹쳐야 하는 칸에 쓴다. */
const apiInc=n=>({".sv":{"increment":Math.trunc(Number(n)||0)}});
/* 바뀐 칸만 PATCH.
   fields = 절대값으로 쓸 칸(가방·장착 등). 로컬 C 에 반영 후 그대로 보낸다.
   inc = {gd:-2000} 처럼 증감만 보낼 칸. 로컬 C 는 호출 쪽에서 이미 맞춰 두고, 서버에는 increment 만 나간다.
   (절대 gd 로 덮으면 다른 탭·서버 지급과 레이스가 난다.)
   성공 시 accBase 는 절대 fields + inc 대상은 지금 C 값으로 맞춰, 이어지는 saveCloud diff 가 겹치지 않게 한다. */
function apiAccountWrite(fields,inc){
 if(!C)return Promise.resolve();
 fields=fields&&typeof fields==="object"?fields:{};
 inc=inc&&typeof inc==="object"?inc:null;
 apiApplyFields(C,fields);
 if(!AUTH.uid||LOCAL||!DB){
  try{localStorage.setItem("mgr",JSON.stringify(C))}catch(e){}
  return Promise.resolve()}
 const body={};let petsIndex=false;
 Object.keys(fields).forEach(k=>{
  if(inc&&Object.prototype.hasOwnProperty.call(inc,k))return;
  /* 서버 권위 칸: 온라인 PATCH 에 실지 않는다. LOCAL 은 위 early-return 으로 로컬만.
     새 서버 플래그 추가 시 craftStripPatch·calmineStripPatch·applyPend·Firestore 규칙과 함께 여기도 제외. */
  if(k==="ncN"||k==="ncD"||k==="cmN"||k==="cmD")return;
  /* pets 배열 번호 경로는 Firestore 가 받지 않는다. 사역마를 고칠 때는 apiAccountPetsSave. */
  if(/^pets\/\d+(\/|$)/.test(k)){petsIndex=true;return}
  body["c/"+k]=fields[k]});
 Object.keys(inc||{}).forEach(k=>{
  if(k==="ncN"||k==="ncD"||k==="cmN"||k==="cmD")return;
  const d=Math.trunc(Number(inc[k])||0);if(d)body["c/"+k]=apiInc(d)});
 if(petsIndex)return Promise.reject(new Error("pets-array"));
 if(!Object.keys(body).length)return Promise.resolve();
 if(Object.keys(fields).some(k=>k==="lv"||k==="ex"||k==="xv")||(inc&&(inc.lv!=null||inc.ex!=null||inc.xv!=null))){
  body["prog/lv"]=C.lv||1;body["prog/ex"]=C.ex||0;body["prog/xv"]=C.xv||2}
 /* saveCloud 와 같이 ts·sid 를 올려, 이어지는 sync 가 이 쓰기를 보게 한다. */
 const ts=Date.now();body.ts=ts;if(typeof MY_SID!=="undefined")body.sid=MY_SID;
 const write=typeof accSidePatch==="function"?accSidePatch(body,true):apiPatch("accounts/"+AUTH.uid,body);
 return write.then(()=>{
  try{if(typeof accSeen!=="undefined")accSeen=ts;if(typeof lastPut!=="undefined")lastPut=ts}catch(e){}
  try{if(typeof accBase==="undefined"||!accBase)return;
   const copy={};
   Object.keys(fields).forEach(k=>{if(inc&&Object.prototype.hasOwnProperty.call(inc,k))return;
    const v=fields[k];copy[k]=v&&typeof v==="object"?JSON.parse(JSON.stringify(v)):v});
   apiApplyFields(accBase,copy);
   /* increment 칸은 서버가 더하므로, 기준점은 로컬 최종 절대값으로 맞춘다. */
   Object.keys(inc||{}).forEach(k=>{
    const parts=String(k).split("/");let o=C,a=accBase;
    for(let i=0;i<parts.length-1;i++){const p=parts[i];if(!a[p]||typeof a[p]!=="object")a[p]={};a=a[p];o=o&&o[p]}
    const last=parts[parts.length-1];a[last]=o?o[last]:a[last]})}catch(e){}})}
/* 사역마 배열 저장. Firestore 는 pets/{i}/eq 같은 배열 번호 경로를 받지 않는다.
   C.pets 를 먼저 고친 뒤 saveNow 가 accDiff 로 c/pets 배열 전체를 PATCH 한다.
   돌려주는 값: {ok:true} 또는 {ok:false, code, msg}.
   실패해도 C 의 변경은 남는다. 바뀐 칸은 pend 에 남고 saveCloud 가 다시 올린다.
   saveNow 는 네트워크 재시도·서버 지급 대기 중에는 끝나지 않을 수 있어 PETS_SAVE_MS 로 끊는다. */
const PETS_SAVE_MS=20000;
async function apiAccountPetsSave(mutate){
 if(!C||typeof mutate!=="function")return{ok:false,code:"pets",msg:""};
 /* 옛 숫자 키 맵이면 배열로 바꿔 둔다. 맵이면 diff 가 c/pets/0/... 를 만들어 저장 전체가 거절된다. */
 const next=mutate(petsFix(C),C);
 if(!Array.isArray(next))return{ok:false,code:"pets",msg:""};
 C.pets=next;
 if(!AUTH.uid||LOCAL||!DB){
  try{localStorage.setItem("mgr",JSON.stringify(C))}catch(e){}
  return{ok:true};
 }
 let r=false;
 try{if(typeof saveLastCode==="string")saveLastCode=""}catch(e){}
 try{r=await Promise.race([saveNow(),new Promise(res=>setTimeout(()=>res("slow"),PETS_SAVE_MS))])}catch(e){r=false}
 if(r===true)return{ok:true};
 if(r==="slow")return{ok:false,code:"timeout",msg:"서버 응답이 늦다. 잠시 뒤 자동으로 다시 저장한다."};
 const e=typeof lastSaveErr!=="undefined"&&lastSaveErr?lastSaveErr:{};
 const code=(typeof saveLastCode==="string"&&saveLastCode)||(e.st?String(e.st):"")||"?";
 return{ok:false,code,msg:String(e.msg||"")};
}
/* 저장 실패 알림 뒤에 붙이는 문구. 예: " (오류 403) Missing or insufficient permissions." */
function apiSaveFailTxt(r){
 if(!r)return"";
 return" (오류 "+(r.code||"?")+")"+(r.msg?" "+String(r.msg).slice(0,80):"");
}
