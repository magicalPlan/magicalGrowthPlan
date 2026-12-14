/* Firestore REST. remote.js(RTDB) 와 같이 Firebase JS SDK 없이 쓴다.
   mail·elogin·meta·notice·pics·board·board_c·activity·players·who·회귀 마커.
   notice: 목록(loadNotice·ntcMore NTC_KEEP=10) + 벨 tip 1문서(inbox·5분). meta/doom 은 loadDoom(부트).
   회귀: meta/rst · rstu/{uid} · rr/{uid} (선포·적용 확인, players 카드와 별도).
   옛 RTDB ntin/_pub 없음.
   문서 값은 객체만 된다. mail 은 {e}, elogin 은 {id}.
   DB: FB_FS_DB(기본 magical-growthplan). (default) 쓰지 않는다. */
let FS=null;
function fsdb(projectId,databaseId){
 projectId=String(projectId||"").trim();
 if(!projectId)throw new Error("FS_PROJECT");
 const dbId=String(databaseId||(typeof FB_FS_DB==="string"&&FB_FS_DB)||"magical-growthplan").trim()||"magical-growthplan";
 const root="https://firestore.googleapis.com/v1/projects/"+encodeURIComponent(projectId)+"/databases/"+encodeURIComponent(dbId)+"/documents";
 const docRes=p=>"projects/"+projectId+"/databases/"+dbId+"/documents/"+String(p||"").replace(/^\/+|\/+$/g,"");
 const qAuth=()=>{
  const parts=[];
  if(AUTH&&AUTH.key)parts.push("key="+encodeURIComponent(AUTH.key));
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
 const sn=(id,v)=>({id,exists:v!=null,data:()=>v==null?undefined:JSON.parse(JSON.stringify(v))});
 const docUrl=p=>root+"/"+String(p||"").replace(/^\/+|\/+$/g,"").split("/").map(encodeURIComponent).join("/");
 const D=p=>{
  const id=String(p||"").split("/").pop();
  return{
   id,path:p,
   get:async()=>{
    const r=await fx(docUrl(p)+qAuth(),{headers:hdr()});
    if(r.status===404)return sn(id,null);
    if(!r.ok)throw new Error(r.status);
    return sn(id,fromDoc(await r.json()));
   },
   set:async d=>{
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
    if(!r.ok){let t="";try{t=await r.text()}catch(e){}throw new Error(r.status+(t?" "+String(t).replace(/\s+/g," ").slice(0,160):""))}
    return fromDoc(await r.json());
   },
   /* 일부 필드만. null 은 nullValue. updateMask 는 documents.patch 쿼리 바인딩이
      환경에 따라 거절되어(: Unknown name updateMask.fieldPaths) :commit 본문으로 보낸다. */
   patch:async d=>{
    const keys=Object.keys(d||{}).filter(k=>d[k]!==undefined);
    if(!keys.length)return;
    const fields=toFields(d);
    const body=JSON.stringify({writes:[{update:{name:docRes(p),fields},updateMask:{fieldPaths:keys}}]});
    const r=await fx(root+":commit"+qAuth(),{method:"POST",headers:hdr(),body});
    if(!r.ok){let t="";try{t=await r.text()}catch(e){}throw new Error(r.status+(t?" "+String(t).replace(/\s+/g," ").slice(0,160):""))}
    try{await r.json()}catch(e){}
    return d;
   },
   delete:async()=>{
    const r=await fx(docUrl(p)+qAuth(),{method:"DELETE",headers:hdr()});
    if(r.status===404)return;
    if(!r.ok)throw new Error(r.status);
   }
  };
 };
 /* collection list: runQuery. where · orderBy · startAfter · limit · select. */
 const Q=(c,o)=>({
  limit:n=>Q(c,{...o,l:n}),
  by:(f,dir)=>Q(c,{...o,ob:f,obDir:String(dir||"DESC").toUpperCase().indexOf("ASC")===0?"ASCENDING":"DESCENDING"}),
  where:(f,op,v)=>Q(c,{...o,wh:(o.wh||[]).concat([{f,op,v}])}),
  /* startAfter. vals 는 orderBy 필드 순서의 JS 값. __name__ 은 문서 id 문자열이면 된다. */
  after:vals=>Q(c,{...o,after:vals}),
  select:fields=>Q(c,{...o,sel:fields}),
  grab:async()=>{
   const structuredQuery={
    from:[{collectionId:c}],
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
   if(o.ob){
    structuredQuery.orderBy=[
     {field:{fieldPath:o.ob},direction:o.obDir||"DESCENDING"},
     {field:{fieldPath:"__name__"},direction:o.obDir||"DESCENDING"}
    ];
   }
   if(o.after&&o.after.length&&o.ob){
    const vals=o.after.map((v,i)=>{
     if(i===1||(typeof v==="string"&&String(v).indexOf("projects/")!==0&&i===o.after.length-1&&structuredQuery.orderBy&&structuredQuery.orderBy[i]&&structuredQuery.orderBy[i].field.fieldPath==="__name__"))
      return{referenceValue:docRes(c+"/"+String(v).split("/").pop())};
     return enc(v);
    });
    /* before:false → 커서 값 바로 뒤(startAfter). */
    structuredQuery.startAt={values:vals,before:false};
   }
   const url=root+":runQuery"+qAuth();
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
 return{
  doc:D,
  collection:c=>Q(c,{}),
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
