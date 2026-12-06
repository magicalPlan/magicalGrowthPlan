/* RTDB chat/bimg_{postId} → Storage board/{postId}/{uid}/img + Firestore board/{id}.iu
   필수: 서비스 계정 키

     node ./scripts/migrate-board-imgs.js C:/path/key.json
*/
"use strict";

const path = require("path");
const fsNode = require("fs");
const crypto = require("crypto");
const {createRequire} = require("module");
const req = createRequire(path.join(__dirname, "..", "functions", "package.json"));
const admin = req("firebase-admin");
const {getFirestore} = req("firebase-admin/firestore");
const {getStorage} = req("firebase-admin/storage");

const DB_URL = "https://magical-growth-default-rtdb.asia-southeast1.firebasedatabase.app";
const PROJECT = "magical-growth";
const FS_DB = "magical-growthplan";
const BUCKET = "magical-growth.firebasestorage.app";

function resolveKeyPath() {
  const arg = process.argv[2] ? String(process.argv[2]).trim().replace(/^["']|["']$/g, "") : "";
  if (!arg) {
    console.error("usage: node ./scripts/migrate-board-imgs.js <serviceAccount.json>");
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

function downloadUrl(objectPath, token) {
  return "https://firebasestorage.googleapis.com/v0/b/" + encodeURIComponent(BUCKET) +
    "/o/" + encodeURIComponent(objectPath) + "?alt=media&token=" + encodeURIComponent(token);
}

async function migrateOne(postId, raw) {
  const im = raw && typeof raw === "object" ? raw.im : raw;
  const uid = raw && typeof raw === "object" ? String(raw.u || "") : "";
  if (typeof im !== "string" || !im.startsWith("data:image")) return "skip";
  let owner = uid;
  if (!owner) {
    try {
      const sn = await dbFs.doc("board/" + postId).get();
      if (sn.exists) owner = String((sn.data() || {}).u || "");
    } catch (e) { /* */ }
  }
  if (!owner) owner = "_mig";
  const parsed = parseDataUrl(im);
  if (!parsed) return "skip";
  const objectPath = "board/" + postId + "/" + owner + "/img." + parsed.ext;
  const token = crypto.randomUUID();
  await bucket.file(objectPath).save(parsed.buf, {
    resumable: false,
    metadata: {
      contentType: parsed.mime,
      metadata: {firebaseStorageDownloadTokens: token}
    }
  });
  const url = downloadUrl(objectPath, token);
  await dbFs.doc("board/" + postId).set({img: 1, iu: url}, {merge: true});
  await rtdb.ref("chat/bimg_" + postId).set(null);
  return "ok";
}

async function main() {
  console.log("migrate-board-imgs →", PROJECT, BUCKET, FS_DB);
  const sn = await rtdb.ref("chat").get();
  const chat = sn.exists() ? sn.val() || {} : {};
  const ids = Object.keys(chat).filter(k => k.indexOf("bimg_") === 0);
  console.log("bimg candidates:", ids.length);
  let ok = 0, skip = 0, fail = 0;
  for (const key of ids) {
    const postId = key.slice(5);
    try {
      const r = await migrateOne(postId, chat[key]);
      if (r === "ok") {
        ok++;
        console.log("ok", postId);
      } else {
        skip++;
      }
    } catch (e) {
      fail++;
      console.error("fail", postId, e && e.message || e);
    }
  }
  console.log("done ok=", ok, "skip=", skip, "fail=", fail);
  process.exit(fail ? 1 : 0);
}

main().catch(e => {
  console.error(e);
  process.exit(1);
});
