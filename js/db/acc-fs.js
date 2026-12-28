/* 계정 본문 Firestore 통로.
   accounts/{uid} = { c, ts, sid, prog, jc? }
   옛 RTDB 경로 accounts/{uid}/c/gd 처럼 불러도 된다.
   문서 전체(accounts/{uid})는 한 장을 읽고, 하위 칸(ts·c/n 등)은 필드 마스크로 그 칸만 받는다.
   같은 문서를 겹쳐 읽으면 진행 중인 요청을 나눠 쓴다. 전체 읽기와 마스크 읽기는 섞지 않는다.
   영수증 pays 는 클라가 읽지 않는다.
   c.pets 는 배열이다. Firestore 는 c/pets/0/eq 처럼 배열 번호 경로를 받지 않는다.
   사역마를 고칠 때는 c/pets 배열 전체를 PATCH 한다(apiAccountPetsSave → saveNow). */
const ACC_FS_INFLIGHT={};
function accFs(){
 if(!FS&&typeof FB_PROJECT==="string"&&FB_PROJECT&&typeof fsdb==="function")FS=fsdb(FB_PROJECT);
 return FS;
}
function accFsReady(){return!!accFs()}
function accDoc(path){return accFsDoc(path)}
function accFsNote(e,body){
 const m=String(e&&e.message||e),st=Number((m.match(/^(\d{3})\b/)||[])[1])||0;
 try{lastSaveErr={st,msg:m.replace(/^\d{3}\s*/,"").replace(/\s+/g," ").slice(0,160),kb:Math.round(String(body==null?"":typeof body==="string"?body:JSON.stringify(body)).length/1024)}}catch(x){}
}
function accFsThrow(e,body){
 accFsNote(e,body);
 const m=String(e&&e.message||e),st=(m.match(/^(\d{3})\b/)||[])[1];
 if(st){const err=new Error(st);if(e&&e.fs)err.fs=e.fs;throw err}
 throw e;
}
function accFsSnap(id,v,ver){
 const missing=v===undefined||v===null;
 return{id:id,exists:!missing,ver:ver||"",data:()=>missing?undefined:JSON.parse(JSON.stringify(v))}
}
function accFsWalk(obj,rest){
 if(!rest)return obj==null?null:obj;
 const parts=String(rest).split("/").filter(Boolean);
 let cur=obj;
 for(let i=0;i<parts.length;i++){
  if(cur==null||typeof cur!=="object")return null;
  cur=cur[parts[i]];
 }
 return cur===undefined?null:cur;
}
function accFsParse(path){
 const p=String(path||"").replace(/^\/+|\/+$/g,"").split("/").filter(Boolean);
 if(p[0]!=="accounts")throw new Error("acc path");
 return{uid:p[1]||"",rest:p.slice(2).join("/")}
}
function accFsBust(uid){
 if(!uid)return;
 delete ACC_FS_INFLIGHT[uid];
 Object.keys(ACC_FS_INFLIGHT).forEach(k=>{if(k.indexOf(uid+"\0")===0)delete ACC_FS_INFLIGHT[k]});
}
/* 하위 경로 → Firestore 마스크. "c/n" → "c.n". 문서 전체는 마스크 없음. */
function accFsMask(rest){
 const parts=String(rest||"").split("/").filter(Boolean);
 return parts.length?parts.join("."):"";
}
function accFsInflightKey(uid,mask){return mask?uid+"\0"+mask:uid}
/* mask: "c.n" 한 칸 또는 ["ts","sid"] 여러 칸. */
/* seen 을 주면 문서 updateTime 을 seen.ver 에 담는다. */
async function accFsReadDoc(uid,mask,seen){
 uid=String(uid||"");
 const fields=(Array.isArray(mask)?mask:[mask]).map(m=>m?String(m):"").filter(Boolean);
 mask=fields.join(",");
 if(!uid)throw new Error("uid");
 const key=accFsInflightKey(uid,mask);
 let p=ACC_FS_INFLIGHT[key];
 if(!p){
  p=(async()=>{
   const fs=accFs();if(!fs)throw new Error("FS");
   try{
    const sn=await fs.doc("accounts/"+uid).get(fields.length?{mask:fields}:undefined);
    return{d:sn.exists?sn.data():null,ver:sn.ver||""};
   }catch(e){accFsThrow(e)}
  })();
  ACC_FS_INFLIGHT[key]=p;
 }
 try{const r=await p;if(seen)seen.ver=r.ver;return r.d}
 finally{if(ACC_FS_INFLIGHT[key]===p)delete ACC_FS_INFLIGHT[key]}
}
/* 저장·동기화 전 확인용 머리 칸. 읽기 횟수는 1회로 같지만 계정 본문(c 전체)은 내려받지 않는다.
   돌려주는 값: {ts, sid, rsv} 또는 문서가 없으면 null. */
const ACC_HEAD_MASK=["ts","sid","c.rsv"];
async function accFsHead(uid){
 const seen={ver:""},d=await accFsReadDoc(uid,ACC_HEAD_MASK,seen);
 if(!d)return null;
 return{ts:Number(d.ts)||0,sid:d.sid!=null?d.sid:"",rsv:Number(d.c&&d.c.rsv)||0,ver:seen.ver}
}
async function accFsGet(path){
 const x=accFsParse(path);
 if(!x.uid){
  const bag=await accFsListMap();
  return accFsSnap("accounts",bag);
 }
 const seen={ver:""},doc=await accFsReadDoc(x.uid,accFsMask(x.rest),seen);
 if(!x.rest)return accFsSnap(x.uid,doc,seen.ver);
 return accFsSnap(x.rest.split("/").pop(),doc?accFsWalk(doc,x.rest):null,seen.ver);
}
async function accFsSet(path,data,opt){
 const x=accFsParse(path);
 if(!x.uid||x.rest)throw new Error("acc set");
 const fs=accFs();if(!fs)throw new Error("FS");
 accFsBust(x.uid);
 try{return await fs.doc("accounts/"+x.uid).set(data&&typeof data==="object"?data:{},opt)}
 catch(e){accFsThrow(e,data)}
}
/* c/pets/0 또는 pets/0 아래 칸. 배열 번호 경로는 Firestore 갱신이 거절되거나 pets 를 맵으로 바꾼다. */
function accFsPetsIndexPath(key){
 const s=String(key||"");
 return /(^|\/)c\/pets\/\d+(\/|$)/.test(s)||/^pets\/\d+(\/|$)/.test(s);
}
/* 옛 RTDB 숫자 키 맵이 남아 있으면 배열로 맞춘다. 구멍은 null. */
function accFsPetsArray(pets){
 if(Array.isArray(pets))return pets.map(q=>q&&typeof q==="object"?JSON.parse(JSON.stringify(q)):null);
 if(!pets||typeof pets!=="object")return[];
 const idx=Object.keys(pets).filter(k=>/^\d+$/.test(k)).map(Number);
 if(!idx.length)return[];
 const max=Math.max.apply(null,idx),arr=[];
 for(let i=0;i<=max;i++){
  const q=pets[String(i)];
  arr[i]=q&&typeof q==="object"?JSON.parse(JSON.stringify(q)):null;
 }
 return arr;
}
/* o.pets 를 배열로 맞춘다. 맵이면 들어 있는 사역마를 살려 배열로 바꾼다. 맵을 빈 배열로 버리지 않는다.
   빈 배열로 바꾼 뒤 저장하면 c/pets 전체가 덮여 서버 사역마가 모두 사라진다.
   이미 배열이면 그대로 돌려준다(화면이 잡고 있는 사역마 참조가 끊기지 않게). */
function petsFix(o){
 if(!o||typeof o!=="object")return[];
 if(Array.isArray(o.pets))return o.pets;
 o.pets=o.pets&&typeof o.pets==="object"?accFsPetsArray(o.pets).filter(q=>q&&typeof q==="object"):[];
 return o.pets;
}
async function accFsPatch(path,data,opt){
 const x=accFsParse(path);
 if(!x.uid)throw new Error("acc patch");
 const fs=accFs();if(!fs)throw new Error("FS");
 const body={};
 Object.keys(data||{}).forEach(k=>{
  const key=x.rest?(k?x.rest+"/"+k:x.rest):k;
  if(accFsPetsIndexPath(key))throw new Error("pets-array");
  body[key]=data[k];
 });
 accFsBust(x.uid);
 try{return await fs.doc("accounts/"+x.uid).patch(body,opt)}
 catch(e){accFsThrow(e,body)}
}
async function accFsDelete(path){
 const x=accFsParse(path);
 if(!x.uid||x.rest)throw new Error("acc delete");
 const fs=accFs();if(!fs)throw new Error("FS");
 accFsBust(x.uid);
 try{return await fs.doc("accounts/"+x.uid).delete()}
 catch(e){accFsThrow(e)}
}
async function accFsPeek(path){
 const x=accFsParse(path);
 if(!x.uid)return accFsListMap();
 const doc=await accFsReadDoc(x.uid,accFsMask(x.rest));
 if(!x.rest)return doc;
 return doc?accFsWalk(doc,x.rest):null;
}
/* 운영자 전용. accounts 전체를 300개씩 질의해 fields 칸만 받는다(예: ["c.n","c.fr"]).
   문서마다 읽기 1회, 요청은 300개당 1번. 한 장이라도 실패하면 던진다(일부 목록으로 판단하지 않게).
   돌려주는 값: [{id, d}] — d 는 받은 칸만 든 객체(칸이 없으면 {}). */
async function accFsScan(fields){
 const fs=accFs();if(!fs)throw new Error("FS");
 const out=[];let cursor=null;
 for(;;){
  let q=fs.collection("accounts").select(fields&&fields.length?fields:["ts"]).by("__name__","ASC").limit(300);
  if(cursor)q=q.after([cursor]);
  let sn;
  try{sn=await q.grab()}catch(e){accFsThrow(e)}
  const docs=sn&&sn.docs||[];
  if(!docs.length)break;
  docs.forEach(d=>{if(d&&d.id)out.push({id:d.id,d:d.data()||{}})});
  if(docs.length<300)break;
  const last=docs[docs.length-1].id;
  if(!last||last===cursor)break;
  cursor=last;
 }
 return out;
}
async function accFsListMap(){
 const bag={};
 (await accFsScan(["ts"])).forEach(r=>{bag[r.id]=true});
 return bag;
}
async function accIds(){return Object.keys(await accFsListMap())}
function accFsDoc(path){
 return{
  get:()=>accFsGet(path),
  set:(d,opt)=>accFsSet(path,d,opt),
  patch:(d,opt)=>accFsPatch(path,d,opt),
  delete:()=>accFsDelete(path),
  peek:()=>accFsPeek(path)
 };
}
