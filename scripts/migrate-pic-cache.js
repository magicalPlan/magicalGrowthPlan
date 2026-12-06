/* 이미 Storage 에 있는 프로필 사진에 캐시 정책만 맞춘다(재업로드 없음).
   · 객체 메타: cacheControl = public,max-age=3600
   · 저장 URL 에 &v=ts 가 없으면 붙임 → accounts c/img · players im · Firestore pics/{uid}

     node ./scripts/migrate-pic-cache.js C:/path/key.json
     node ./scripts/migrate-pic-cache.js C:/path/key.json --dry-run
*/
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
const BUCKET = "magical-growth.firebasestorage.app";
const ST_CACHE = "public,max-age=3600";

function resolveKeyPath() {
  const arg = process.argv[2] ? String(process.argv[2]).trim().replace(/^["']|["']$/g, "") : "";
  if (!arg || arg.indexOf("--") === 0) {
    console.error("usage: node ./scripts/migrate-pic-cache.js <serviceAccount.json> [--dry-run]");
    process.exit(1);
  }
  const abs = path.resolve(arg);
  if (!fsNode.existsSync(abs)) {
    console.error("키 파일이 없습니다:", abs);
    process.exit(1);
  }
  return abs;
}

const dry = process.argv.slice(2).some(a => a === "--dry-run");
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

function withVer(url, ver) {
  const s = String(url || "");
  if (!/^https?:\/\//i.test(s)) return null;
  if (/[?&]v=/.test(s)) return s;
  const join = s.indexOf("?") >= 0 ? "&" : "?";
  return s + join + "v=" + encodeURIComponent(String(ver));
}

function objectPathFromUrl(url) {
  const m = String(url || "").match(/\/o\/([^?]+)/);
  if (!m) return null;
  try { return decodeURIComponent(m[1]); } catch (e) { return null; }
}

async function setCache(objectPath) {
  if (!objectPath || dry) return;
  const file = bucket.file(objectPath);
  try {
    const [meta] = await file.getMetadata();
    if (meta && meta.cacheControl === ST_CACHE) return;
    await file.setMetadata({cacheControl: ST_CACHE});
  } catch (e) {
    /* 객체 없음 등은 무시 */
  }
}

async function main() {
  console.log("migrate-pic-cache →", PROJECT, BUCKET, dry ? "(dry-run)" : "(WRITE)");
  const sn = await rtdb.ref("accounts").get();
  const accounts = sn.exists() ? sn.val() || {} : {};
  const uids = Object.keys(accounts);
  console.log("accounts=", uids.length);

  let ok = 0, skip = 0, fail = 0;
  for (const uid of uids) {
    try {
      const accImg = accounts[uid] && accounts[uid].c && accounts[uid].c.img;
      let pic = null;
      try {
        const doc = await dbFs.doc("pics/" + uid).get();
        pic = doc.exists ? doc.data() : null;
      } catch (e) { pic = null; }

      const hi0 = (pic && typeof pic.hi === "string" && /^https?:\/\//i.test(pic.hi))
        ? pic.hi
        : (typeof accImg === "string" && /^https?:\/\//i.test(accImg) ? accImg : "");
      if (!hi0) { skip++; continue; }

      let md0 = (pic && typeof pic.md === "string" && /^https?:\/\//i.test(pic.md)) ? pic.md : "";
      if (!md0) {
        try {
          const imSn = await rtdb.ref("players/" + uid + "/im").get();
          const im = imSn.exists() ? imSn.val() : null;
          if (typeof im === "string" && /^https?:\/\//i.test(im)) md0 = im;
        } catch (e) {}
      }
      if (!md0) md0 = hi0;

      const ts = Number(pic && pic.ts) || Date.now();
      const hi = withVer(hi0, ts);
      const md = withVer(md0, ts);
      if (!hi || !md) { skip++; continue; }

      const changed = hi !== hi0 || md !== md0 || !(pic && pic.ts);
      await setCache(objectPathFromUrl(hi0));
      if (md0 !== hi0) await setCache(objectPathFromUrl(md0));

      if (!changed) { skip++; continue; }

      if (!dry) {
        await dbFs.doc("pics/" + uid).set({hi, md, ts}, {merge: true});
        await rtdb.ref("accounts/" + uid + "/c/img").set(hi);
        await rtdb.ref("players/" + uid + "/im").set(md);
        await rtdb.ref("players/" + uid + "/ts").set(ts);
      }
      ok++;
      if (ok <= 20 || ok % 50 === 0) console.log("ok", uid, changed ? "v=ts" : "cache-only");
    } catch (e) {
      fail++;
      console.error("fail", uid, e && e.message || e);
    }
  }
  console.log("done ok=", ok, "skip=", skip, "fail=", fail, dry ? "(dry-run)" : "");
  process.exit(fail ? 1 : 0);
}

main().catch(e => {
  console.error(e);
  process.exit(1);
});
