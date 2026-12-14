/* RTDB players/{uid}/rst · rstu · rr → Firestore 회귀 마커.
   · 시즌: players/{admin}/rst → meta/rst (id 최댓값 하나)
   · 개인: players/{admin}/rstu/{target} → rstu/{target} (대상별 id 최댓값)
   · 적용: players/{uid}/rr(숫자) → rr/{uid}={id}

   배포 전·클라 FS 전환과 함께 한 번 실행.
     node ./scripts/migrate-rst-markers-to-fs.js C:/path/key.json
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
    console.error("usage: node ./scripts/migrate-rst-markers-to-fs.js <serviceAccount.json>");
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

function asId(v) {
  const n = Math.floor(Number(v) || 0);
  return n > 0 ? n : 0;
}

async function main() {
  console.log("migrate-rst-markers →", PROJECT, FS_DB);
  const sn = await rtdb.ref("players").get();
  const players = sn.exists() ? sn.val() || {} : {};
  const uids = Object.keys(players);
  console.log("players keys=", uids.length);

  let bestRst = null;
  const rstuBest = {};
  const rrMap = {};

  for (const uid of uids) {
    const raw = players[uid];
    if (!raw || typeof raw !== "object") continue;

    const rst = raw.rst;
    if (rst && typeof rst === "object") {
      const id = asId(rst.id);
      if (id && (!bestRst || id > bestRst.id)) {
        bestRst = {id, ts: asId(rst.ts) || id, by: uid};
      }
    }

    const bag = raw.rstu;
    if (bag && typeof bag === "object") {
      Object.keys(bag).forEach(target => {
        const d = bag[target];
        if (!d || typeof d !== "object") return;
        const id = asId(d.id);
        if (!id) return;
        const cur = rstuBest[target];
        if (!cur || id > cur.id) {
          rstuBest[target] = {id, ts: asId(d.ts) || id, by: uid};
        }
      });
    }

    /* RTDB rr 은 숫자 리터럴이거나 {…} 잔재일 수 있음 */
    if (raw.rr != null) {
      let id = 0;
      if (typeof raw.rr === "number" || typeof raw.rr === "string") id = asId(raw.rr);
      else if (typeof raw.rr === "object") id = asId(raw.rr.id != null ? raw.rr.id : raw.rr.v);
      if (id) rrMap[uid] = Math.max(rrMap[uid] || 0, id);
    }
  }

  let batch = dbFs.batch();
  let n = 0;
  const flush = async () => {
    if (!n) return;
    await batch.commit();
    batch = dbFs.batch();
    n = 0;
  };
  const put = async (ref, data) => {
    batch.set(ref, data, {merge: true});
    n++;
    if (n >= 400) await flush();
  };

  if (bestRst) {
    await put(dbFs.doc("meta/rst"), bestRst);
    console.log("meta/rst ←", bestRst);
  } else {
    console.log("meta/rst: RTDB 시즌 마커 없음");
  }

  const rstuIds = Object.keys(rstuBest);
  for (const uid of rstuIds) {
    await put(dbFs.doc("rstu/" + uid), rstuBest[uid]);
  }
  console.log("rstu docs=", rstuIds.length);

  const rrIds = Object.keys(rrMap);
  for (const uid of rrIds) {
    await put(dbFs.doc("rr/" + uid), {id: rrMap[uid]});
  }
  console.log("rr docs=", rrIds.length);

  await flush();
  console.log("done. season=", bestRst ? 1 : 0, "rstu=", rstuIds.length, "rr=", rrIds.length);
}

main().catch(e => {
  console.error(e);
  process.exit(1);
});
