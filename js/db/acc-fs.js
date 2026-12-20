/* 계정 본문 Firestore 통로.
   accounts/{uid} = { c, ts, sid, prog, jc? }
   옛 RTDB 경로 accounts/{uid}/c/gd 처럼 불러도 된다.
   문서 전체(accounts/{uid})는 한 장을 읽고, 하위 칸(ts·c/n 등)은 필드 마스크로 그 칸만 받는다.
   같은 문서를 겹쳐 읽으면 진행 중인 요청을 나눠 쓴다. 전체 읽기와 마스크 읽기는 섞지 않는다.
   영수증 pays 는 클라가 읽지 않는다. */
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
 if(st)throw new Error(st);
 throw e;
}
function accFsSnap(id,v){
 const missing=v===undefined||v===null;
 return{id:id,exists:!missing,data:()=>missing?undefined:JSON.parse(JSON.stringify(v))}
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
async function accFsReadDoc(uid,mask){
 uid=String(uid||"");
 mask=mask?String(mask):"";
 if(!uid)throw new Error("uid");
 const key=accFsInflightKey(uid,mask);
 if(ACC_FS_INFLIGHT[key])return ACC_FS_INFLIGHT[key];
 const p=(async()=>{
  const fs=accFs();if(!fs)throw new Error("FS");
  try{
   const sn=await fs.doc("accounts/"+uid).get(mask?{mask:[mask]}:undefined);
   return sn.exists?sn.data():null;
  }catch(e){accFsThrow(e)}
 })();
 ACC_FS_INFLIGHT[key]=p;
 try{return await p}
 finally{if(ACC_FS_INFLIGHT[key]===p)delete ACC_FS_INFLIGHT[key]}
}
async function accFsGet(path){
 const x=accFsParse(path);
 if(!x.uid){
  const bag=await accFsListMap();
  return accFsSnap("accounts",bag);
 }
 const doc=await accFsReadDoc(x.uid,accFsMask(x.rest));
 if(!x.rest)return accFsSnap(x.uid,doc);
 return accFsSnap(x.rest.split("/").pop(),doc?accFsWalk(doc,x.rest):null);
}
async function accFsSet(path,data){
 const x=accFsParse(path);
 if(!x.uid||x.rest)throw new Error("acc set");
 const fs=accFs();if(!fs)throw new Error("FS");
 accFsBust(x.uid);
 try{return await fs.doc("accounts/"+x.uid).set(data&&typeof data==="object"?data:{})}
 catch(e){accFsThrow(e,data)}
}
async function accFsPatch(path,data){
 const x=accFsParse(path);
 if(!x.uid)throw new Error("acc patch");
 const fs=accFs();if(!fs)throw new Error("FS");
 const body={};
 Object.keys(data||{}).forEach(k=>{
  const key=x.rest?(k?x.rest+"/"+k:x.rest):k;
  body[key]=data[k];
 });
 accFsBust(x.uid);
 try{return await fs.doc("accounts/"+x.uid).patch(body)}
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
async function accFsListMap(){
 const fs=accFs();if(!fs)throw new Error("FS");
 const bag={};let cursor=null;
 for(;;){
  let q=fs.collection("accounts").select(["ts"]).by("__name__","ASC").limit(300);
  if(cursor)q=q.after([cursor]);
  let sn;
  try{sn=await q.grab()}catch(e){accFsThrow(e)}
  const docs=sn&&sn.docs||[];
  if(!docs.length)break;
  docs.forEach(d=>{if(d&&d.id)bag[d.id]=true});
  if(docs.length<300)break;
  const last=docs[docs.length-1].id;
  if(!last||last===cursor)break;
  cursor=last;
 }
 return bag;
}
async function accIds(){return Object.keys(await accFsListMap())}
function accFsDoc(path){
 return{
  get:()=>accFsGet(path),
  set:d=>accFsSet(path,d),
  patch:d=>accFsPatch(path,d),
  delete:()=>accFsDelete(path),
  peek:()=>accFsPeek(path)
 };
}
