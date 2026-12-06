/* RTDB wboss/pic·picm → Storage + Firestore pics/{uid}.
   필수: 서비스 계정 키 (Storage·Firestore·RTDB 권한)

     node ./scripts/migrate-pics.js C:/path/key.json

   성공 후 RTDB wboss/pic·picm 을 비운다(용량). accounts c/img 는 건드리지 않음. */
"use strict";

const path = require("path");
const fsNode = require("fs");
const {createRequire} = require("module");
const req = createRequire(path.join(__dirname, "..", "functions", "package.json"));
const admin = req("firebase-admin");
const {getFirestore} = req("firebase-admin/firestore");
const {getStorage} = req("firebase-admin/storage");

const DB_URL = "https://magical-growth-default-rtdb.asia-southeast1.firebasedatabase.app";
const PROJECT = "magical-growth";
const FS_DB = "magical-growthplan";
/* 프로젝트 id 기준. Firestore DB id(magical-growthplan) 와 무관. */
const BUCKET = "magical-growth.firebasestorage.app";

function resolveKeyPath() {
  const arg = process.argv[2] ? String(process.argv[2]).trim().replace(/^["']|["']$/g, "") : "";
  if (!arg) {
    console.error("usage: node ./scripts/migrate-pics.js <serviceAccount.json>");
    process.exit(1);
  }
  const abs = path.resolve(arg);
  if (!fsNode.existsSync(abs)) {
    console.error("키 파일이 없습니다:", abs);
    process.exit(1);
  }
  return abs;
}

const sa = JSON.parse(fsNode.readFileSync(resolveKeyPath(), "utf8"));
admin.initializeApp({
  credential: admin.credential.cert(sa),
  databaseURL: DB_URL,
  projectId: PROJECT,
  storageBucket: BUCKET
});

const rtdb = admin.database();
const dbFs = getFirestore(admin.app(), FS_DB);
const bucket = getStorage().bucket(BUCKET);

function parseDataUrl(dataUrl) {
  const m = String(dataUrl || "").match(/^data:([^;,]+)?(;base64)?,([\s\S]*)$/i);
  if (!m) return null;
  const mime = (m[1] || "image/jpeg").trim() || "image/jpeg";
  const b64 = !!m[2] && /base64/i.test(m[2]);
  let buf;
  try {
    buf = b64 ? Buffer.from(m[3], "base64") : Buffer.from(decodeURIComponent(m[3]), "utf8");
  } catch (e) {
    return null;
  }
  const ext = /webp/i.test(mime) ? "webp" : "jpg";
  return {mime, buf, ext};
}

function downloadUrl(objectPath, token, ver) {
  const enc = encodeURIComponent(objectPath);
  return "https://firebasestorage.googleapis.com/v0/b/" + encodeURIComponent(BUCKET) +
    "/o/" + enc + "?alt=media&token=" + encodeURIComponent(token) +
    (ver != null ? "&v=" + encodeURIComponent(String(ver)) : "");
}

async function uploadDataUrl(objectPath, dataUrl, ver) {
  const parsed = parseDataUrl(dataUrl);
  if (!parsed) throw new Error("bad_data_url");
  const name = objectPath.replace(/\.(jpg|jpeg|webp)$/i, "") + "." + parsed.ext;
  const token = require("crypto").randomUUID();
  const file = bucket.file(name);
  await file.save(parsed.buf, {
    resumable: false,
    metadata: {
      contentType: parsed.mime,
      cacheControl: "public,max-age=3600",
      metadata: {firebaseStorageDownloadTokens: token}
    }
  });
  return {path: name, url: downloadUrl(name, token, ver)};
}

async function migrateUid(uid, hiRaw, mdRaw) {
  const hiVal = hiRaw && typeof hiRaw === "object" ? hiRaw.im : hiRaw;
  const mdVal = mdRaw && typeof mdRaw === "object" ? mdRaw.im : mdRaw;
  const ts = Number((hiRaw && hiRaw.ts) || (mdRaw && mdRaw.ts) || Date.now()) || Date.now();
  if (typeof hiVal !== "string" || !hiVal.startsWith("data:image")) return false;
  if (typeof mdVal !== "string" || !mdVal.startsWith("data:image")) return false;
  const hi = await uploadDataUrl("pics/" + uid + "/hi", hiVal, ts);
  const md = await uploadDataUrl("pics/" + uid + "/md", mdVal, ts);
  await dbFs.doc("pics/" + uid).set({hi: hi.url, md: md.url, ts}, {merge: true});
  await rtdb.ref("wboss/pic/" + uid).set(null);
  await rtdb.ref("wboss/picm/" + uid).set(null);
  return true;
}

async function main() {
  console.log("migrate-pics →", PROJECT, BUCKET, FS_DB);
  const picSn = await rtdb.ref("wboss/pic").get();
  const picmSn = await rtdb.ref("wboss/picm").get();
  const pics = picSn.exists() ? picSn.val() || {} : {};
  const picms = picmSn.exists() ? picmSn.val() || {} : {};
  const uids = Array.from(new Set([...Object.keys(pics), ...Object.keys(picms)]));
  console.log("candidates:", uids.length);
  let ok = 0, skip = 0, fail = 0;
  for (const uid of uids) {
    try {
      const moved = await migrateUid(uid, pics[uid], picms[uid]);
      if (moved) {
        ok++;
        console.log("ok", uid);
      } else {
        skip++;
      }
    } catch (e) {
      fail++;
      console.error("fail", uid, e && e.message || e);
    }
  }
  console.log("done ok=", ok, "skip=", skip, "fail=", fail);
  process.exit(fail ? 1 : 0);
}

main().catch(e => {
  console.error(e);
  process.exit(1);
});
