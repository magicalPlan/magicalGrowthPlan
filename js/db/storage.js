/* Firebase Storage REST. SDK 없음.
   프로필 pics/{uid}/hi|md → Firestore pics/{uid}.
   게시판 board/{postId}/{uid}/img → Firestore board/{id}.iu
   인증: Authorization: Firebase <idToken>  (Bearer 는 GCS OAuth 용 — 규칙의 request.auth 가 안 잡힌다).
   업로드: uploadType=media 단건. 규칙에서 커스텀 메타 쓰기를 열지 않으면 multipart 의
           metadata.firebaseStorageDownloadTokens 가 400 이므로 쓰지 않는다.
           downloadTokens 는 Firebase 가 첫 업로드 시 자동 생성해 응답 JSON 에 반환한다.
   캐시: 별도 PATCH 로 cacheControl 을 맞춘다. URL 에 v=ts 를 붙여 교체 시 주소가 달라지게 한다. */
const ST_CACHE="public,max-age=3600";
function stBucket(){
 return String((typeof FB_STORAGE_BUCKET==="string"&&FB_STORAGE_BUCKET)||((typeof FB_PROJECT==="string"?FB_PROJECT:"")+".firebasestorage.app")||"").trim();
}
function stAuthHdr(extra){
 /* Firebase ID 토큰은 Authorization: Firebase … 로 보내야 Storage Security Rules 가 적용된다. */
 return Object.assign({"Authorization":"Firebase "+AUTH.tok},extra||{});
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
async function stPatchCache(bucket,name){
 /* 캐시 헤더만 PATCH. 실패해도 업로드 자체는 완료된 상태이므로 에러를 삼킨다. */
 const url="https://firebasestorage.googleapis.com/v0/b/"+encodeURIComponent(bucket)+"/o/"+encodeURIComponent(name);
 try{
  let r=await fetch(url,{method:"PATCH",headers:stAuthHdr({"Content-Type":"application/json"}),body:JSON.stringify({cacheControl:ST_CACHE}),cache:"no-store"});
  if(r.status===401&&AUTH.rt&&AUTH.key&&typeof refresh==="function"){
   try{await refresh();r=await fetch(url,{method:"PATCH",headers:stAuthHdr({"Content-Type":"application/json"}),body:JSON.stringify({cacheControl:ST_CACHE}),cache:"no-store"})}catch(e){}
  }
 }catch(e){}
}
/* ver: 다운로드 URL 의 v= (프로필은 동일 ts). 없으면 Date.now(). */
async function stUpload(path,dataUrl,ver){
 const bucket=stBucket();if(!bucket)throw new Error("ST_BUCKET");
 if(!AUTH||!AUTH.tok)throw new Error("401");
 const parts=dataUrlParts(dataUrl);if(!parts)throw new Error("ST_DATA");
 const ext=/webp/i.test(parts.mime)?"webp":"jpg";
 const name=String(path||"").replace(/\.(jpg|jpeg|webp)$/i,"")+"."+ext;
 const q="?uploadType=media&name="+encodeURIComponent(name);
 const url="https://firebasestorage.googleapis.com/v0/b/"+encodeURIComponent(bucket)+"/o"+q;
 const doFetch=async()=>fetch(url,{method:"POST",headers:stAuthHdr({"Content-Type":parts.mime}),body:parts.bin,cache:"no-store"});
 let r=await doFetch();
 if(r.status===401&&AUTH.rt&&AUTH.key&&typeof refresh==="function"){
  try{await refresh();r=await doFetch()}catch(e){}
 }
 if(!r.ok){let t="";try{t=await r.text()}catch(e){}throw new Error(r.status+(t?" "+String(t).replace(/\s+/g," ").slice(0,120):""))}
 const j=await r.json();
 /* downloadTokens: Firebase 가 첫 업로드 시 자동 발급. 없으면 토큰 없이 URL 을 만들어도 규칙이 read: isAuth() 이므로
    img src 로는 쓸 수 없다. 그 경우 stPatchCache PATCH 에서 토큰이 생기기를 기대하거나 SDK 로 getDownloadURL 필요.
    실제로 Firebase Storage 첫 업로드 응답에는 항상 downloadTokens 가 있다. */
 const token=j.downloadTokens||(j.metadata&&j.metadata.firebaseStorageDownloadTokens)||"";
 try{await stPatchCache(bucket,name)}catch(e){}
 const v=ver!=null&&ver!==""?ver:Date.now();
 return{path:name,url:stObjUrl(bucket,name,token,v),token,bucket,v};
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
