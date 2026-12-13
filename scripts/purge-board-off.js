/* Firestore board 에서 목록에 남으면 안 되는 문서 삭제.
   · off:1 (옛 soft-delete)
   · bt 가 "p" 가 아닌 잔본(있으면)

   목록 쿼리는 where bt==p 만 쓰므로, 이 스크립트로 읽기 낭비를 없앤다.
   board_c 댓글(off)은 글 상세에서만 읽고 목록에 안 타서 여기선 건드리지 않는다.

     node ./scripts/purge-board-off.js C:/path/key.json
     node ./scripts/purge-board-off.js C:/path/key.json --dry-run
*/
"use strict";

const path = require("path");
const fsNode = require("fs");
const {createRequire} = require("module");
const req = createRequire(path.join(__dirname, "..", "functions", "package.json"));
const admin = req("firebase-admin");
const {getFirestore} = req("firebase-admin/firestore");

const PROJECT = "magical-growth";
const FS_DB = "magical-growthplan";
const CHUNK = 200;

function resolveKeyPath() {
  const arg = process.argv[2] ? String(process.argv[2]).trim().replace(/^["']|["']$/g, "") : "";
  if (!arg || arg.indexOf("--") === 0) {
    console.error("usage: node ./scripts/purge-board-off.js <serviceAccount.json> [--dry-run]");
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
  projectId: PROJECT
});
const db = getFirestore(admin.app(), FS_DB);

async function delIds(ids, label) {
  console.log(label + ":", ids.length, dry ? "(dry-run)" : "");
  if (dry || !ids.length) return;
  for (let i = 0; i < ids.length; i += CHUNK) {
    const batch = db.batch();
    ids.slice(i, i + CHUNK).forEach(id => batch.delete(db.doc("board/" + id)));
    await batch.commit();
    console.log("  deleted", Math.min(i + CHUNK, ids.length), "/", ids.length);
  }
}

async function main() {
  console.log("purge-board-off →", PROJECT, FS_DB, dry ? "DRY-RUN" : "LIVE");

  const offSn = await db.collection("board").where("off", "==", 1).get();
  const offIds = offSn.docs.map(d => d.id);
  await delIds(offIds, "off:1");

  /* bt!="p" 는 inequality 인덱스 필요할 수 있어 전체 스캔으로 걸러 낸다. */
  const allSn = await db.collection("board").select("bt", "off").get();
  const stray = [];
  allSn.forEach(d => {
    const v = d.data() || {};
    if (v.off === 1) return; /* 위에서 이미 처리 */
    if (v.bt !== "p") stray.push(d.id);
  });
  await delIds(stray, "bt!=p");

  console.log("done. board remaining ~", allSn.size - offIds.length - stray.length, "(approx before concurrent writes)");
  process.exit(0);
}

main().catch(e => {
  console.error(e);
  process.exit(1);
});
