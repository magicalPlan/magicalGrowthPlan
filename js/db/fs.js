/* Firestore REST. remote.js(RTDB) 와 같이 Firebase JS SDK 없이 쓴다.
   mail·elogin·meta·notice·pics·board·board_c·activity·players·who·회귀 마커·accounts.
   notice: 목록(loadNotice·ntcMore NTC_KEEP=10) + 벨 tip 1문서(inbox·5분). meta/doom 은 loadDoom(부트).
   회귀: meta/rst · rstu/{uid} · rr/{uid} (선포·적용 확인, players 카드와 별도).
   옛 RTDB ntin/_pub 없음.
   문서 값은 객체만 된다. mail 은 {e}, elogin 은 {id}.
   patch: 최상위 키는 통째 교체. "c/gd"·"c.gd" 는 중첩 칸만. null·fsDel() 은 칸 삭제. fsInc(n)·{".sv":{increment:n}} 은 서버 증감. fsNow() 는 서버가 저장한 시각(기기 시계와 무관, 맨 위 칸·patch 전용).
   트랜잭션: FS.runTransaction · doc.transact. 문서 delete() 는 문서 자체 삭제.
   DB: FB_FS_DB(기본 magical-growthplan). (default) 쓰지 않는다. */
let FS=null;
const FS_DEL={__fs:"del"};
function fsInc(n){n=Number(n)||0;return{__fs:"inc",n}}
function fsDel(){return FS_DEL}
const FS_NOW={__fs:"now"};
function fsNow(){return FS_NOW}
function fsdb(projectId,databaseId){
 projectId=String(projectId||"").trim();
 if(!projectId)throw new Error("FS_PROJECT");
 const dbId=String(databaseId||(typeof FB_FS_DB==="string"&&FB_FS_DB)||"magical-growthplan").trim()||"magical-growthplan";
 const root="https://firestore.googleapis.com/v1/projects/"+encodeURIComponent(projectId)+"/databases/"+encodeURIComponent(dbId)+"/documents";
 const docRes=p=>"projects/"+projectId+"/databases/"+dbId+"/documents/"+String(p||"").replace(/^\/+|\/+$/g,"");
 const qAuth=tx=>{
  const parts=[];
  if(AUTH&&AUTH.key)parts.push("key="+encodeURIComponent(AUTH.key));
  if(tx)parts.push("transaction="+encodeURIComponent(tx));
  return parts.length?"?"+parts.join("&"):"";
 };
 const hdr=()=>{
  const h={"Content-Type":"application/json"};
  if(AUTH&&AUTH.tok)h.Authorization="Bearer "+AUTH.tok;
  return h;
 };
 const fx=async(url,o)=>{
  let r=await fetch(url,Object.assign({cache:"no-store"},o||{}));
  if(r.status===401&&AUTH&&AUTH.rt&&AUTH.key&&typeof refresh==="function"){
   try{await refresh();r=await fetch(url,Object.assign({cache:"no-store"},o,{headers:hdr()}))}catch(e){}
  }
  return r;
 };
 const fail=async r=>{let t="";try{t=await r.text()}catch(e){}throw new Error(r.status+(t?" "+String(t).replace(/\s+/g," ").slice(0,160):""))};
 /* JS ↔ Firestore REST fields */
 const enc=v=>{
  if(v===null)return{nullValue:null};
  if(typeof v==="boolean")return{booleanValue:v};
  if(typeof v==="number")return Number.isInteger(v)?{integerValue:String(v)}:{doubleValue:v};
  if(typeof v==="string")return{stringValue:v};
  if(Array.isArray(v))return{arrayValue:{values:v.map(enc)}};
  if(v&&typeof v==="object"){
   const f={};Object.keys(v).forEach(k=>{if(v[k]!==undefined)f[k]=enc(v[k])});
   return{mapValue:{fields:f}}
  }
  return{stringValue:String(v)};
 };
 const dec=n=>{
  if(!n||typeof n!=="object")return null;
  if("nullValue" in n)return null;
  if("booleanValue" in n)return!!n.booleanValue;
  if("integerValue" in n)return Number(n.integerValue);
  if("doubleValue" in n)return Number(n.doubleValue);
  if("stringValue" in n)return n.stringValue;
  if("timestampValue" in n)return n.timestampValue;
  if("referenceValue" in n)return n.referenceValue;
  if("arrayValue" in n)return((n.arrayValue&&n.arrayValue.values)||[]).map(dec);
  if("mapValue" in n){
   const o={},f=(n.mapValue&&n.mapValue.fields)||{};
   Object.keys(f).forEach(k=>{o[k]=dec(f[k])});
   return o;
  }
  return null;
 };
 const fromDoc=doc=>{
  if(!doc||!doc.fields)return null;
  const o={};Object.keys(doc.fields).forEach(k=>{o[k]=dec(doc.fields[k])});
  return o;
 };
 const toFields=data=>{
  const f={};Object.keys(data||{}).forEach(k=>{if(data[k]!==undefined)f[k]=enc(data[k])});
  return f;
 };
 const isDel=v=>v===null||v===FS_DEL||(v&&typeof v==="object"&&v.__fs==="del");
 const isInc=v=>!!(v&&typeof v==="object"&&!Array.isArray(v)&&(v.__fs==="inc"||(v[".sv"]&&v[".sv"].increment!=null)));
 const incN=v=>v.__fs==="inc"?Number(v.n)||0:Number(v[".sv"].increment)||0;
 const incVal=n=>Number.isInteger(n)?{integerValue:String(n)}:{doubleValue:n};
 /* "c/gd" · "c.gd" → 점 경로. 키에 / 또는 . 이 없으면 최상위 한 칸. */
 const normPath=k=>{
  const s=String(k||"").replace(/^\/+|\/+$/g,"");
  if(!s)return"";
  return(s.indexOf("/")>=0?s.split("/"):s.split(".")).filter(Boolean).join(".");
 };
 const pathSeg=s=>/^[A-Za-z_][A-Za-z0-9_]*$/.test(s)?s:"`"+String(s).replace(/\\/g,"\\\\").replace(/`/g,"\\`")+"`";
 const maskPath=path=>String(path||"").split(".").map(pathSeg).join(".");
 const putField=(fields,parts,val)=>{
  let cur=fields;
  for(let i=0;i<parts.length-1;i++){
   const p=parts[i];
   if(!cur[p]||!cur[p].mapValue)cur[p]={mapValue:{fields:{}}};
   if(!cur[p].mapValue.fields)cur[p].mapValue.fields={};
   cur=cur[p].mapValue.fields;
  }
  cur[parts[parts.length-1]]=val;
 };
 /* patch 본문 → :commit write. 최상위 객체·배열은 통째. 경로 키만 중첩. */
 const patchWrite=(p,d)=>{
  const bag={};
  Object.keys(d||{}).forEach(k=>{if(d[k]!==undefined){const path=normPath(k);if(path)bag[path]=d[k]}});
  const paths=Object.keys(bag);
  if(!paths.length)return null;
  const fields={},mask=[],xforms=[];
  paths.forEach(path=>{
   const v=bag[path],mp=maskPath(path);
   if(isInc(v)){xforms.push({fieldPath:mp,increment:incVal(incN(v))});return}
   if(v===FS_NOW){xforms.push({fieldPath:mp,setToServerValue:"REQUEST_TIME"});return}
   mask.push(mp);
   if(isDel(v))return;
   putField(fields,path.split("."),enc(v));
  });
  if(mask.length){
   const w={update:{name:docRes(p),fields},updateMask:{fieldPaths:mask}};
   if(xforms.length)w.updateTransforms=xforms;
   return w;
  }
  return{transform:{document:docRes(p),fieldTransforms:xforms}};
 };
 const setWrite=(p,d)=>({update:{name:docRes(p),fields:toFields(d)}});
 const delWrite=p=>({delete:docRes(p)});
 const commit=async writes=>{
  const r=await fx(root+":commit"+qAuth(),{method:"POST",headers:hdr(),body:JSON.stringify({writes:writes||[]})});
  if(!r.ok){
   let t="";try{t=await r.text()}catch(e){}
   const e=new Error(r.status+(t?" "+t.replace(/\s+/g," ").slice(0,160):""));
   /* 읽은 뒤 다른 쓰기가 끼어 조건이 어긋난 경우(FAILED_PRECONDITION)를 runTransaction 이 알아보게 상태 이름을 남긴다. */
   e.fs=(t.match(/"status"\s*:\s*"([A-Z_]+)"/)||[])[1]||"";
   throw e;
  }
  try{return await r.json()}catch(e){return null}
 };
 const retryTx=e=>{
  const s=Number(String(e&&e.message||"").split(" ")[0])||0;
  return s===409||s===429||s===503||/^(FAILED_PRECONDITION|ABORTED|UNAVAILABLE|ALREADY_EXISTS|NOT_FOUND)$/.test(e&&e.fs||"");
 };
 const sn=(id,v)=>({id,exists:v!=null,data:()=>v==null?undefined:JSON.parse(JSON.stringify(v))});
 const docUrl=p=>root+"/"+String(p||"").replace(/^\/+|\/+$/g,"").split("/").map(encodeURIComponent).join("/");
 /* seen 을 주면 문서가 마지막으로 바뀐 시각(updateTime)을 담아 준다. 문서가 없으면 "". */
 const readDoc=async(p,mask,seen)=>{
  let q=qAuth();
  if(Array.isArray(mask)&&mask.length){
   const m=mask.map(f=>"mask.fieldPaths="+encodeURIComponent(String(f))).join("&");
   q=q?q+"&"+m:"?"+m;
  }
  const r=await fx(docUrl(p)+q,{headers:hdr()});
  const id=String(p||"").split("/").pop();
  if(r.status===404){if(seen)seen.t="";return sn(id,null)}
  if(!r.ok)await fail(r);
  const doc=await r.json();
  const ver=String(doc&&doc.updateTime||"");
  if(seen)seen.t=ver;
  const out=sn(id,fromDoc(doc));
  out.ver=ver;
  return out;
 };
 const D=p=>{
  const id=String(p||"").split("/").pop();
  return{
   id,path:p,
   get:async opt=>readDoc(p,opt&&opt.mask),
   set:async(d,opt)=>{
    const fields=toFields(d),body=JSON.stringify({fields}),h=hdr();
    /* 있으면 PATCH, 없으면 컬렉션에 documentId 로 생성 */
    let r=await fx(docUrl(p)+qAuth(),{method:"PATCH",headers:h,body});
    if(r.status===404){
     const parts=String(p||"").replace(/^\/+|\/+$/g,"").split("/");
     const docId=parts.pop(),parent=parts.join("/");
     const u=root+(parent?"/"+parent.split("/").map(encodeURIComponent).join("/"):"")
      +"?documentId="+encodeURIComponent(docId)+(AUTH&&AUTH.key?"&key="+encodeURIComponent(AUTH.key):"");
     r=await fx(u,{method:"POST",headers:h,body});
    }
    if(!r.ok)await fail(r);
    const doc=await r.json();
    if(opt)opt.ver=String(doc&&doc.updateTime||"");
    return fromDoc(doc);
   },
   /* 일부 필드만. null·fsDel 은 칸 삭제. 중첩은 "c/gd"·"c.gd".
      updateMask 는 documents.patch 쿼리 바인딩이 환경에 따라 거절되어 :commit 본문으로 보낸다. */
   /* opt.ifVer: 문서 updateTime 이 이 값일 때만 쓴다. 그 사이 바뀌었으면 FAILED_PRECONDITION 으로 거절된다.
      opt.ver 에 쓴 뒤의 updateTime 을 담는다. */
   patch:async(d,opt)=>{
    const w=patchWrite(p,d);
    if(!w)return;
    if(opt&&opt.ifVer)w.currentDocument={updateTime:opt.ifVer};
    const res=await commit([w]);
    if(opt)opt.ver=String(res&&res.writeResults&&res.writeResults[0]&&res.writeResults[0].updateTime||"");
    return d;
   },
   delete:async()=>{
    const r=await fx(docUrl(p)+qAuth(),{method:"DELETE",headers:hdr()});
    if(r.status===404)return;
    if(!r.ok)throw new Error(r.status);
   },
   /* RTDB transact 와 같음. fn(cur) 가 undefined 면 쓰지 않는다. */
   transact:async fn=>runTransaction(async tx=>{
    const snap=await tx.get(p);
    const cur=snap.exists?snap.data():null;
    let next=fn(cur);
    if(next&&typeof next.then==="function")next=await next;
    if(next===undefined)return cur;
    tx.set(p,next);
    return next;
   })
  };
 };
 /* collection list: runQuery. where · orderBy · startAfter · limit · select. */
 const Q=(c,o)=>({
  limit:n=>Q(c,{...o,l:n}),
  by:(f,dir)=>{const d=String(dir||"DESC").toUpperCase().indexOf("ASC")===0?"ASCENDING":"DESCENDING";return Q(c,{...o,ob:f,obDir:d,obs:[{f:String(f),dir:d}]})},
  /* 앞선 by 다음에 정렬 칸을 하나 더 붙인다. 등록자 레벨순은 lv 다음 pw. */
  then:(f,dir)=>{const d=String(dir||"DESC").toUpperCase().indexOf("ASC")===0?"ASCENDING":"DESCENDING";return Q(c,{...o,obs:(o.obs||[]).concat([{f:String(f),dir:d}])})},
  where:(f,op,v)=>Q(c,{...o,wh:(o.wh||[]).concat([{f,op,v}])}),
  /* startAfter. vals 는 orderBy 필드 순서의 JS 값. __name__ 은 문서 id 문자열이면 된다. */
  after:vals=>Q(c,{...o,after:vals}),
  select:fields=>Q(c,{...o,sel:fields}),
  grab:async()=>{
   const structuredQuery={
    limit:o.l||50
   };
   if(o.sel&&o.sel.length)structuredQuery.select={fields:o.sel.map(f=>({fieldPath:f}))};
   if(o.wh&&o.wh.length){
    const filters=o.wh.map(w=>{
     const op=String(w.op||"==").toUpperCase();
     const map={ "==":"EQUAL","===":"EQUAL","<":"LESS_THAN","<=":"LESS_THAN_OR_EQUAL",">":"GREATER_THAN",">=":"GREATER_THAN_OR_EQUAL","!=":"NOT_EQUAL" };
     return{fieldFilter:{field:{fieldPath:w.f},op:map[String(w.op)]||map[op]||op,value:enc(w.v)}};
    });
    structuredQuery.where=filters.length===1?filters[0]:{compositeFilter:{op:"AND",filters}};
   }
   const orders=(o.obs&&o.obs.length)?o.obs.slice():(o.ob?[{f:o.ob,dir:o.obDir||"DESCENDING"}]:[]);
   if(orders.length){
    structuredQuery.orderBy=orders.map(x=>({field:{fieldPath:x.f},direction:x.dir||"DESCENDING"}));
    if(orders[orders.length-1].f!=="__name__")structuredQuery.orderBy.push({field:{fieldPath:"__name__"},direction:orders[orders.length-1].dir||"DESCENDING"});
   }
   if(o.after&&o.after.length&&structuredQuery.orderBy){
    const vals=o.after.map((v,i)=>{
     if(structuredQuery.orderBy[i]&&structuredQuery.orderBy[i].field.fieldPath==="__name__")
      return{referenceValue:docRes(String(c||"").replace(/\/+$/,"")+"/"+String(v).split("/").pop())};
     return enc(v);
    });
    /* before:false → 커서 값 바로 뒤(startAfter). */
    structuredQuery.startAt={values:vals,before:false};
   }
   const colParts=String(c||"").replace(/^\/+|\/+$/g,"").split("/").filter(Boolean);
   const colId=colParts.pop()||String(c||"");
   const colParent=colParts.join("/");
   structuredQuery.from=[{collectionId:colId}];
   const url=root+(colParent?"/"+colParent.split("/").map(encodeURIComponent).join("/"):"")+":runQuery"+qAuth();
   const r=await fx(url,{method:"POST",headers:hdr(),body:JSON.stringify({structuredQuery})});
   if(!r.ok){let t="";try{t=await r.text()}catch(e){}throw new Error(r.status+(t?" "+String(t).replace(/\s+/g," ").slice(0,120):""))}
   const rows=await r.json();
   const docs=[];
   (Array.isArray(rows)?rows:[]).forEach(row=>{
    const doc=row&&row.document;if(!doc)return;
    const name=String(doc.name||"");
    const id=name.split("/").pop();
    docs.push(sn(id,fromDoc(doc)));
   });
   return{docs};
  }
 });
 /* 읽기·쓰기 트랜잭션(웹 SDK 와 같은 방식). fn 이 던지면 아무것도 쓰지 않는다. 충돌하면 최대 5회 다시 읽는다.
    :beginTransaction 은 쓰지 않는다. 클라이언트 권한으로는 거절되거나 :commit 이 끝나지 않아 재계약 시험이 막혔다.
    읽은 문서의 updateTime 을 조건으로 붙여 :commit 한 번으로 쓴다. 그 사이 문서가 바뀌었으면 서버가 전체를 거절한다. */
 async function runTransaction(fn,opt){
  const tries=Math.max(1,Number(opt&&opt.tries)||5);
  for(let i=0;;i++){
   try{
    const writes=[],seen={},path=p=>String(p||"").replace(/^\/+|\/+$/g,"");
    const tx={
     get:async p=>{const o={t:""},r=await readDoc(p,null,o);seen[path(p)]=o.t;return r},
     set:(p,data)=>{writes.push({p:path(p),w:setWrite(p,data)})},
     patch:(p,data)=>{const w=patchWrite(p,data);if(w)writes.push({p:path(p),w})},
     delete:p=>{writes.push({p:path(p),w:delWrite(p)})}
    };
    const result=await fn(tx);
    if(!writes.length)return result;
    /* 조건은 문서마다 첫 쓰기에만. 읽기만 한 문서는 verify 로 그대로인지 확인한다. */
    const cond=t=>t?{updateTime:t}:{exists:false},done={},list=writes.map(({p,w})=>{
     if(!Object.prototype.hasOwnProperty.call(seen,p)||done[p])return w;
     done[p]=1;return Object.assign({},w,{currentDocument:cond(seen[p])})});
    Object.keys(seen).forEach(p=>{if(!done[p])list.push({verify:docRes(p),currentDocument:cond(seen[p])})});
    await commit(list);
    return result;
   }catch(e){
    if(!retryTx(e)||i+1>=tries)throw e;
    await new Promise(r=>setTimeout(r,60*(i+1)+Math.random()*120));
   }
  }
 }
 return{
  doc:D,
  collection:c=>Q(c,{}),
  runTransaction,
  /* 공개 읽기 헬퍼(로그인 전 mail·elogin). */
  peek:async p=>{
   const r=await fx(docUrl(p)+qAuth(),{headers:{"Content-Type":"application/json"}});
   if(r.status===404)return null;
   if(!r.ok)throw new Error(r.status);
   return fromDoc(await r.json());
  }
 };
}
/* mail 문서 {e} / elogin 문서 {id} 언랩. */
function fsMailE(d){return d&&typeof d.e==="string"?d.e:(typeof d==="string"?d:"")}
function fsEloginId(d){return d&&typeof d.id==="string"?d.id:(typeof d==="string"?d:"")}
