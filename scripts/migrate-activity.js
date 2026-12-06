/* RTDB who.la|on → Firestore activity/{uid}.la (휴면 본선).
   성공 후 who/{uid}/la 는 null (이중 쓰기 제거).

     node ./scripts/migrate-activity.js C:/path/key.json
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
    console.error("usage: node ./scripts/migrate-activity.js <serviceAccount.json>");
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

async function main() {
  console.log("migrate-activity →", PROJECT, FS_DB);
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
  const rtdbPatch = {};
  for (const uid of uids) {
    const v = who[uid] || {};
    const la = Number(v.la);
    const on = Number(v.on);
    const at = Number.isFinite(la) && la > 0 ? la : (Number.isFinite(on) && on > 0 ? on : 0);
    if (!at) {
      skip++;
      if (v.la != null) rtdbPatch["who/" + uid + "/la"] = null;
      continue;
    }
    try {
      const doc = {la: at};
      if (Number(v.dm) === 1) {
        /* 이미 휴면: la 없이 dm 만(스윕이 다시 안 잡히게). */
        batch.set(dbFs.doc("activity/" + uid), {dm: 1, dmAt: Number(v.dmAt) || at}, {merge: true});
      } else {
        batch.set(dbFs.doc("activity/" + uid), doc, {merge: true});
      }
      n++;
      rtdbPatch["who/" + uid + "/la"] = null;
      ok++;
      if (n >= 400) await flush();
    } catch (e) {
      fail++;
      console.error("fail", uid, e && e.message || e);
    }
  }
  await flush();
  const keys = Object.keys(rtdbPatch);
  for (let i = 0; i < keys.length; i += 80) {
    const part = {};
    keys.slice(i, i + 80).forEach(k => { part[k] = rtdbPatch[k]; });
    await rtdb.ref().update(part);
  }
  console.log("done ok=", ok, "skip=", skip, "fail=", fail, "cleared who.la=", keys.length);
  process.exit(fail ? 1 : 0);
}

main().catch(e => {
  console.error(e);
  process.exit(1);
});
