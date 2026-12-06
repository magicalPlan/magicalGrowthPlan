/* Firebase Storage REST. 프로필 사진(pics/{uid}/hi|md). SDK 없음.
   업로드 후 다운로드 URL(토큰)을 돌려 준다. 메타는 Firestore pics/{uid}. */
function stBucket(){
 return String((typeof FB_STORAGE_BUCKET==="string"&&FB_STORAGE_BUCKET)||((typeof FB_PROJECT==="string"?FB_PROJECT:"")+".firebasestorage.app")||"").trim();
}
function dataUrlParts(dataUrl){
 const m=String(dataUrl||"").match(/^data:([^;,]+)?(;base64)?,([\s\S]*)$/i);
 if(!m)return null;
 const mime=(m[1]||"image/jpeg").trim()||"image/jpeg";
 const b64=!!m[2]&&/base64/i.test(m[2]);
 let bin;
 try{
  if(b64){const s=atob(m[3]);const a=new Uint8Array(s.length);for(let i=0;i<s.length;i++)a[i]=s.charCodeAt(i);bin=a}
  else bin=new TextEncoder().encode(decodeURIComponent(m[3]));
 }catch(e){return null}
 return{mime,bin};
}
function stObjUrl(bucket,path,token){
 const enc=encodeURIComponent(path).replace(/%2F/g,"%2F");
 return"https://firebasestorage.googleapis.com/v0/b/"+encodeURIComponent(bucket)+"/o/"+enc+"?alt=media"+(token?"&token="+encodeURIComponent(token):"");
}
async function stUpload(path,dataUrl){
 const bucket=stBucket();if(!bucket)throw new Error("ST_BUCKET");
 if(!AUTH||!AUTH.tok)throw new Error("401");
 const parts=dataUrlParts(dataUrl);if(!parts)throw new Error("ST_DATA");
 const ext=/webp/i.test(parts.mime)?"webp":"jpg";
 const name=String(path||"").replace(/\.(jpg|jpeg|webp)$/i,"")+"."+ext;
 const q="?uploadType=media&name="+encodeURIComponent(name);
 const url="https://firebasestorage.googleapis.com/v0/b/"+encodeURIComponent(bucket)+"/o"+q;
 const fx=async()=>{
  let r=await fetch(url,{method:"POST",headers:{"Authorization":"Bearer "+AUTH.tok,"Content-Type":parts.mime},body:parts.bin,cache:"no-store"});
  if(r.status===401&&AUTH.rt&&AUTH.key&&typeof refresh==="function"){try{await refresh();r=await fetch(url,{method:"POST",headers:{"Authorization":"Bearer "+AUTH.tok,"Content-Type":parts.mime},body:parts.bin,cache:"no-store"})}catch(e){}}
  return r;
 };
 const r=await fx();
 if(!r.ok){let t="";try{t=await r.text()}catch(e){}throw new Error(r.status+(t?" "+String(t).replace(/\s+/g," ").slice(0,120):""))}
 const j=await r.json();
 const token=j.downloadTokens||(j.metadata&&j.metadata.firebaseStorageDownloadTokens)||"";
 return{path:name,url:stObjUrl(bucket,name,token),token,bucket};
}
async function stDelete(path){
 const bucket=stBucket();if(!bucket||!path)return;
 if(!AUTH||!AUTH.tok)return;
 const url="https://firebasestorage.googleapis.com/v0/b/"+encodeURIComponent(bucket)+"/o/"+encodeURIComponent(path);
 try{
  let r=await fetch(url,{method:"DELETE",headers:{"Authorization":"Bearer "+AUTH.tok},cache:"no-store"});
  if(r.status===401&&AUTH.rt&&AUTH.key&&typeof refresh==="function"){try{await refresh();r=await fetch(url,{method:"DELETE",headers:{"Authorization":"Bearer "+AUTH.tok},cache:"no-store"})}catch(e){}}
 }catch(e){}
}
/* 프로필 hi/md 업로드 + Firestore pics/{uid} 메타. */
async function stPubPics(uid,hiData,mdData){
 uid=String(uid||"");if(!uid)throw new Error("uid");
 const hi=await stUpload("pics/"+uid+"/hi",hiData);
 const md=await stUpload("pics/"+uid+"/md",mdData);
 const ts=Date.now();
 if(!FS&&typeof FB_PROJECT==="string"&&FB_PROJECT&&typeof fsdb==="function")FS=fsdb(FB_PROJECT);
 if(!FS)throw new Error("FS");
 await FS.doc("pics/"+uid).set({hi:hi.url,md:md.url,ts});
 return{hi:hi.url,md:md.url,ts,hiPath:hi.path,mdPath:md.path};
}
async function stPicMeta(uid){
 if(!uid)return null;
 if(!FS&&typeof FB_PROJECT==="string"&&FB_PROJECT&&typeof fsdb==="function")FS=fsdb(FB_PROJECT);
 if(!FS)return null;
 try{const s=await FS.doc("pics/"+uid).get();return s.exists?s.data():null}catch(e){return null}
}
async function stClearPics(uid){
 uid=String(uid||"");if(!uid)return;
 await Promise.all([stDelete("pics/"+uid+"/hi.jpg"),stDelete("pics/"+uid+"/hi.webp"),stDelete("pics/"+uid+"/md.jpg"),stDelete("pics/"+uid+"/md.webp")]);
 if(!FS&&typeof FB_PROJECT==="string"&&FB_PROJECT&&typeof fsdb==="function")FS=fsdb(FB_PROJECT);
 try{if(FS)await FS.doc("pics/"+uid).delete()}catch(e){}
}
