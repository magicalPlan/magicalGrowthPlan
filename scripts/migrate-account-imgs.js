/* RTDB accounts/{uid}/c/img data URL → Storage + 계정 img 를 https URL 로 치환.
   players/{uid}/im 도 md URL. 이미 https 이면 skip.

     node ./scripts/migrate-account-imgs.js C:/path/key.json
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
    console.error("usage: node ./scripts/migrate-account-imgs.js <serviceAccount.json>");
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
  return "https://firebasestorage.googleapis.com/v0/b/" + encodeURIComponent(BUCKET) +
    "/o/" + encodeURIComponent(objectPath) + "?alt=media&token=" + encodeURIComponent(token) +
    (ver != null ? "&v=" + encodeURIComponent(String(ver)) : "");
}

async function upload(objectPath, dataUrl, ver) {
  const parsed = parseDataUrl(dataUrl);
  if (!parsed) throw new Error("bad_data_url");
  const name = objectPath.replace(/\.(jpg|jpeg|webp)$/i, "") + "." + parsed.ext;
  const token = crypto.randomUUID();
  await bucket.file(name).save(parsed.buf, {
    resumable: false,
    metadata: {
      contentType: parsed.mime,
      cacheControl: "public,max-age=3600",
      metadata: {firebaseStorageDownloadTokens: token}
    }
  });
  return {path: name, url: downloadUrl(name, token, ver)};
}

/* md 는 클라와 같이 재인코딩하지 않고, 원본을 md 슬롯에도 올린다(용량은 Storage).
   정밀 리사이즈는 다음 프로필 저장 때 클라가 맞춘다. */
async function migrateUid(uid, img) {
  if (typeof img !== "string") return "skip";
  if (/^https?:\/\//i.test(img)) return "url";
  if (!img.startsWith("data:image")) return "skip";
  const ts = Date.now();
  const hi = await upload("pics/" + uid + "/hi", img, ts);
  const md = await upload("pics/" + uid + "/md", img, ts);
  await dbFs.doc("pics/" + uid).set({hi: hi.url, md: md.url, ts}, {merge: true});
  await rtdb.ref("accounts/" + uid + "/c/img").set(hi.url);
  await rtdb.ref("players/" + uid + "/im").set(md.url);
  await rtdb.ref("players/" + uid + "/ts").set(ts);
  try { await rtdb.ref("wboss/pic/" + uid).set(null); } catch (e) { /* */ }
  try { await rtdb.ref("wboss/picm/" + uid).set(null); } catch (e) { /* */ }
  return "ok";
}

async function main() {
  console.log("migrate-account-imgs →", PROJECT, BUCKET);
  const sn = await rtdb.ref("accounts").get();
  const accounts = sn.exists() ? sn.val() || {} : {};
  const uids = Object.keys(accounts);
  console.log("accounts=", uids.length);
  let ok = 0, skip = 0, url = 0, fail = 0;
  for (const uid of uids) {
    const img = accounts[uid] && accounts[uid].c && accounts[uid].c.img;
    try {
      const r = await migrateUid(uid, img);
      if (r === "ok") {
        ok++;
        console.log("ok", uid, Math.round(String(img).length / 1024) + "KB → url");
      } else if (r === "url") url++;
      else skip++;
    } catch (e) {
      fail++;
      console.error("fail", uid, e && e.message || e);
    }
  }
  console.log("done ok=", ok, "alreadyUrl=", url, "skip=", skip, "fail=", fail);
  process.exit(fail ? 1 : 0);
}

main().catch(e => {
  console.error(e);
  process.exit(1);
});
