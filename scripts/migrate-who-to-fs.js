/* RTDB who/{uid} → Firestore who/{uid} (등록자 슬림 명부).
   클라 읽기는 FS 본선. 이 스크립트로 기존 명부(+nl)를 한 번 채운다.
   RTDB who 는 삭제 예정 — 클라 캐시 교체(대략 이틀) 뒤 이중 쓰기·폴백 제거하고 FS 만 보도록 수정할 것.

     node ./scripts/migrate-who-to-fs.js C:/path/key.json
*/
"use strict";

const path = require("path");
const fsNode = require("fs");
const {createRequire} = require("module");
const req = createRequire(path.join(__dirname, "..", "functions", "package.json"));
const admin = req("firebase-admin");
const {getFirestore} = req("firebase-admin/firestore");

const DB_URL = "https://magical-growth-default-rtdb.asia-southeast1.firebasedatabase.app";
const PROJECT = "magical-growth";
const FS_DB = "magical-growthplan";

function resolveKeyPath() {
  const arg = process.argv[2] ? String(process.argv[2]).trim().replace(/^["']|["']$/g, "") : "";
  if (!arg) {
    console.error("usage: node ./scripts/migrate-who-to-fs.js <serviceAccount.json>");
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
  projectId: PROJECT
});

const rtdb = admin.database();
const dbFs = getFirestore(admin.app(), FS_DB);

function clean(v) {
  const o = {};
  Object.keys(v || {}).forEach(k => {
    if (v[k] !== undefined && v[k] !== null) o[k] = v[k];
  });
  /* on 없으면 목록 쿼리에서 빠지므로 0 심음. nl 은 접두어 검색용. */
  if (o.on == null) o.on = 0;
  if (o.n != null) {
    o.n = String(o.n).slice(0, 20);
    o.nl = o.n.toLowerCase();
  }
  return o;
}

async function main() {
  console.log("migrate-who →", PROJECT, FS_DB);
  const sn = await rtdb.ref("who").get();
  const who = sn.exists() ? sn.val() || {} : {};
  const uids = Object.keys(who);
  console.log("who keys=", uids.length);
  let ok = 0, skip = 0, fail = 0;
  let batch = dbFs.batch();
  let n = 0;
  const flush = async () => {
    if (!n) return;
    await batch.commit();
    batch = dbFs.batch();
    n = 0;
  };
  for (const uid of uids) {
    const raw = who[uid];
    if (!raw || typeof raw !== "object" || !raw.n) {
      skip++;
      continue;
    }
    try {
      batch.set(dbFs.doc("who/" + uid), clean(raw), {merge: true});
      n++;
      ok++;
      if (n >= 400) await flush();
    } catch (e) {
      fail++;
      console.error("fail", uid, e && e.message || e);
    }
  }
  await flush();
  console.log("done ok=", ok, "skip=", skip, "fail=", fail);
  process.exit(fail ? 1 : 0);
}

main().catch(e => {
  console.error(e);
  process.exit(1);
});
