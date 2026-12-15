/* RTDB 일일 플래그 인덱스 → flagIndex/{kind}/…
   옛: fudaily · ncdaily · cmdaily · wflightdaily
   새: flagIndex/fu · ncloth · calmine · wflight
   구조({ymd}/{uid}…)는 그대로 복사. flagIndex 에 이미 같은 칸이 있으면 덮지 않음.

   한 번 실행 (Functions·규칙 배포 후 권장):
     node ./scripts/migrate-flag-index.js C:/path/key.json
     node ./scripts/migrate-flag-index.js C:/path/key.json --dry
     node ./scripts/migrate-flag-index.js C:/path/key.json --delete
       (--delete: 복사 성공한 옛 루트 칸을 null 로 지움)
*/
"use strict";

const path = require("path");
const fsNode = require("fs");
const {createRequire} = require("module");
const req = createRequire(path.join(__dirname, "..", "functions", "package.json"));
const admin = req("firebase-admin");

const DB_URL = "https://magical-growth-default-rtdb.asia-southeast1.firebasedatabase.app";
const PROJECT = "magical-growth";
const CHUNK = 80;

const MAP = [
  {legacy: "fudaily", kind: "fu"},
  {legacy: "ncdaily", kind: "ncloth"},
  {legacy: "cmdaily", kind: "calmine"},
  {legacy: "wflightdaily", kind: "wflight"}
];

function resolveKeyPath() {
  const arg = process.argv[2] ? String(process.argv[2]).trim().replace(/^["']|["']$/g, "") : "";
  if (!arg || arg.indexOf("--") === 0) {
    console.error("usage: node ./scripts/migrate-flag-index.js <serviceAccount.json> [--dry] [--delete]");
    process.exit(1);
  }
  const abs = path.resolve(arg);
  if (!fsNode.existsSync(abs)) {
    console.error("키 파일이 없습니다:", abs);
    process.exit(1);
  }
  return abs;
}

const DRY = process.argv.includes("--dry");
const DO_DELETE = process.argv.includes("--delete");

const sa = JSON.parse(fsNode.readFileSync(resolveKeyPath(), "utf8"));
admin.initializeApp({
  credential: admin.credential.cert(sa),
  databaseURL: DB_URL,
  projectId: PROJECT
});
const rtdb = admin.database();

async function flush(patch) {
  const keys = Object.keys(patch);
  for (let i = 0; i < keys.length; i += CHUNK) {
    const part = {};
    keys.slice(i, i + CHUNK).forEach(k => { part[k] = patch[k]; });
    if (!DRY) await rtdb.ref().update(part);
  }
}

/* val 트리를 flat path → value. prefix 예: fudaily */
function flatten(prefix, val, out) {
  if (val == null) return;
  if (typeof val !== "object" || Array.isArray(val)) {
    out[prefix] = val;
    return;
  }
  const keys = Object.keys(val);
  if (!keys.length) return;
  keys.forEach(k => flatten(prefix + "/" + k, val[k], out));
}

async function migrateOne(legacy, kind) {
  const sn = await rtdb.ref(legacy).get();
  if (!sn.exists()) {
    console.log(legacy, "→ flagIndex/" + kind + ": (없음)");
    return {copied: 0, skipped: 0, deleted: 0};
  }
  const destSn = await rtdb.ref("flagIndex/" + kind).get();
  const destFlat = {};
  if (destSn.exists()) flatten("flagIndex/" + kind, destSn.val(), destFlat);

  const srcFlat = {};
  flatten(legacy, sn.val(), srcFlat);

  const copy = {};
  const del = {};
  let copied = 0;
  let skipped = 0;
  Object.keys(srcFlat).forEach(srcPath => {
    const rest = srcPath.slice(legacy.length); /* /ymd/uid… */
    const destPath = "flagIndex/" + kind + rest;
    if (Object.prototype.hasOwnProperty.call(destFlat, destPath)) {
      skipped++;
    } else {
      copy[destPath] = srcFlat[srcPath];
      copied++;
    }
    if (DO_DELETE) del[srcPath] = null;
  });

  console.log(legacy, "→ flagIndex/" + kind + ": copy", copied, "skip", skipped, DO_DELETE ? ("delete " + Object.keys(del).length) : "");
  if (Object.keys(copy).length) await flush(copy);
  if (DO_DELETE && Object.keys(del).length) await flush(del);
  return {copied, skipped, deleted: DO_DELETE ? Object.keys(del).length : 0};
}

async function main() {
  console.log("migrate-flag-index", PROJECT, DRY ? "(dry)" : "", DO_DELETE ? "(delete legacy)" : "(keep legacy)");
  let copied = 0;
  let skipped = 0;
  let deleted = 0;
  for (const row of MAP) {
    const r = await migrateOne(row.legacy, row.kind);
    copied += r.copied;
    skipped += r.skipped;
    deleted += r.deleted;
  }
  console.log("done. copied=", copied, "skipped=", skipped, "deleted=", deleted);
  if (DRY) console.log("(dry: 쓰지 않음)");
  process.exit(0);
}

main().catch(e => {
  console.error(e);
  process.exit(1);
});
