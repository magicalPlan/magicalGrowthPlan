/* Firebase Storage REST. SDK 없음.
   프로필 pics/{uid}/hi|md → Firestore pics/{uid}.
   게시판 board/{postId}/{uid}/img → Firestore board/{id}.iu
   인증: Authorization: Firebase <idToken> (Bearer 는 GCS OAuth 용이라 규칙·uid 가 안 먹힌다).
   업로드: multipart 로 downloadTokens·Cache-Control 을 같이 심는다.
   캐시: 객체 Cache-Control public,max-age=3600 + 다운로드 URL 에 v=ts(교체 시 주소 변경). */
const ST_CACHE="public,max-age=3600";
function stBucket(){
 return String((typeof FB_STORAGE_BUCKET==="string"&&FB_STORAGE_BUCKET)||((typeof FB_PROJECT==="string"?FB_PROJECT:"")+".firebasestorage.app")||"").trim();
}
function stAuthHdr(extra){
 const h=Object.assign({"Authorization":"Firebase "+AUTH.tok},extra||{});
 return h;
}
function stTok(){
 try{if(typeof crypto!=="undefined"&&crypto.randomUUID)return crypto.randomUUID()}catch(e){}
 return"xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g,c=>{const r=Math.random()*16|0;return(c==="x"?r:(r&0x3|0x8)).toString(16)});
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
function stObjUrl(bucket,path,token,ver){
 const enc=encodeURIComponent(path).replace(/%2F/g,"%2F");
 let u="https://firebasestorage.googleapis.com/v0/b/"+encodeURIComponent(bucket)+"/o/"+enc+"?alt=media";
 if(token)u+="&token="+encodeURIComponent(token);
 if(ver!=null&&ver!=="")u+="&v="+encodeURIComponent(String(ver));
 return u;
}
function stMultipartBody(name,mime,bin,token){
 const b="----mgr"+Date.now().toString(36)+Math.random().toString(36).slice(2,8);
 const meta=JSON.stringify({
  name,contentType:mime,cacheControl:ST_CACHE,
  metadata:{firebaseStorageDownloadTokens:token}
 });
 const head="--"+b+"\r\nContent-Type: application/json; charset=utf-8\r\n\r\n"+meta+"\r\n--"+b+"\r\nContent-Type: "+mime+"\r\n\r\n";
 const tail="\r\n--"+b+"--";
 const enc=new TextEncoder();
 const hb=enc.encode(head),tb=enc.encode(tail);
 const body=new Uint8Array(hb.length+bin.length+tb.length);
 body.set(hb,0);body.set(bin,hb.length);body.set(tb,hb.length+bin.length);
 return{body,ctype:"multipart/related; boundary="+b};
}
/* ver: 다운로드 URL 의 v= (프로필은 동일 ts). 없으면 Date.now(). */
async function stUpload(path,dataUrl,ver){
 const bucket=stBucket();if(!bucket)throw new Error("ST_BUCKET");
 if(!AUTH||!AUTH.tok)throw new Error("401");
 const parts=dataUrlParts(dataUrl);if(!parts)throw new Error("ST_DATA");
 const ext=/webp/i.test(parts.mime)?"webp":"jpg";
 const name=String(path||"").replace(/\.(jpg|jpeg|webp)$/i,"")+"."+ext;
 const token=stTok();
 const mp=stMultipartBody(name,parts.mime,parts.bin,token);
 const url="https://firebasestorage.googleapis.com/v0/b/"+encodeURIComponent(bucket)+"/o?name="+encodeURIComponent(name);
 const fx=async()=>{
  let r=await fetch(url,{method:"POST",headers:stAuthHdr({"Content-Type":mp.ctype,"X-Goog-Upload-Protocol":"multipart"}),body:mp.body,cache:"no-store"});
  if(r.status===401&&AUTH.rt&&AUTH.key&&typeof refresh==="function"){
   try{await refresh();r=await fetch(url,{method:"POST",headers:stAuthHdr({"Content-Type":mp.ctype,"X-Goog-Upload-Protocol":"multipart"}),body:mp.body,cache:"no-store"})}catch(e){}
  }
  return r;
 };
 const r=await fx();
 if(!r.ok){let t="";try{t=await r.text()}catch(e){}throw new Error(r.status+(t?" "+String(t).replace(/\s+/g," ").slice(0,120):""))}
 const j=await r.json();
 const got=j.downloadTokens||(j.metadata&&j.metadata.firebaseStorageDownloadTokens)||token;
 const v=ver!=null&&ver!==""?ver:Date.now();
 return{path:name,url:stObjUrl(bucket,name,got,v),token:got,bucket,v};
}
async function stDelete(path){
 const bucket=stBucket();if(!bucket||!path)return;
 if(!AUTH||!AUTH.tok)return;
 const url="https://firebasestorage.googleapis.com/v0/b/"+encodeURIComponent(bucket)+"/o/"+encodeURIComponent(path);
 try{
  let r=await fetch(url,{method:"DELETE",headers:stAuthHdr(),cache:"no-store"});
  if(r.status===401&&AUTH.rt&&AUTH.key&&typeof refresh==="function"){try{await refresh();r=await fetch(url,{method:"DELETE",headers:stAuthHdr(),cache:"no-store"})}catch(e){}}
 }catch(e){}
}
/* 프로필 hi/md 업로드 + Firestore pics/{uid} 메타. URL 에 같은 v=ts. */
async function stPubPics(uid,hiData,mdData){
 uid=String(uid||"");if(!uid)throw new Error("uid");
 const ts=Date.now();
 const hi=await stUpload("pics/"+uid+"/hi",hiData,ts);
 const md=await stUpload("pics/"+uid+"/md",mdData,ts);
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
/* 게시판 첨부 1장. 경로에 uid 를 넣어 Storage 규칙으로 본인만 쓰기. */
async function stPubBoardImg(postId,uid,dataUrl){
 postId=String(postId||"");uid=String(uid||"");
 if(!postId||!uid)throw new Error("board_img");
 const up=await stUpload("board/"+postId+"/"+uid+"/img",dataUrl,Date.now());
 return{url:up.url,path:up.path};
}
async function stClearBoardImg(postId,uid){
 postId=String(postId||"");uid=String(uid||"");if(!postId||!uid)return;
 await Promise.all([
  stDelete("board/"+postId+"/"+uid+"/img.jpg"),
  stDelete("board/"+postId+"/"+uid+"/img.webp")
 ]);
}
