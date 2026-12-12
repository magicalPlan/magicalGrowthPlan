/* RTDB players/{uid} → Firestore players/{uid} (공개 프로필 카드).
   클라 읽기는 FS 본선. 이 스크립트로 기존 카드를 한 번 채운다.
   rst / rstu 시즌 마커는 카드에 넣지 않음(RTDB 하위 경로 유지).
   RTDB players 는 삭제 예정 — 클라 캐시 교체(대략 이틀) 뒤 이중 쓰기·폴백 제거하고 FS 만 보도록 수정할 것.

     node ./scripts/migrate-players-to-fs.js C:/path/key.json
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
const SKIP = {rst: 1, rstu: 1};

function resolveKeyPath() {
  const arg = process.argv[2] ? String(process.argv[2]).trim().replace(/^["']|["']$/g, "") : "";
  if (!arg) {
    console.error("usage: node ./scripts/migrate-players-to-fs.js <serviceAccount.json>");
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
    if (SKIP[k]) return;
    if (v[k] !== undefined && v[k] !== null) o[k] = v[k];
  });
  if (o.n != null) o.n = String(o.n).slice(0, 20);
  if (o.pw == null) o.pw = 0;
  else o.pw = Math.max(0, Number(o.pw) || 0);
  if (o.lv == null) o.lv = 1;
  else o.lv = Math.max(1, Number(o.lv) || 1);
  return o;
}

async function main() {
  console.log("migrate-players →", PROJECT, FS_DB);
  const sn = await rtdb.ref("players").get();
  const players = sn.exists() ? sn.val() || {} : {};
  const uids = Object.keys(players);
  console.log("players keys=", uids.length);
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
    const raw = players[uid];
    if (!raw || typeof raw !== "object" || !raw.n) {
      skip++;
      continue;
    }
    try {
      batch.set(dbFs.doc("players/" + uid), clean(raw), {merge: true});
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
