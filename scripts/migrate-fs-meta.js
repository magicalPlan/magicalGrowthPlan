/* RTDB → Firestore 1회 복사: admins·doom·notice·mail·elogin.
   대상 DB: magical-growthplan (asia-northeast3).

   필수: 서비스 계정 JSON 키 경로 (ADC 폴백 없음)
     node scripts/migrate-fs-meta.js D:\keys\magical-growth-firebase-adminsdk.json

   키 발급: Firebase 콘솔 → 프로젝트 설정 → 서비스 계정 → 새 비공개 키 생성 */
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
  const env = process.env.GOOGLE_APPLICATION_CREDENTIALS
    ? String(process.env.GOOGLE_APPLICATION_CREDENTIALS).trim().replace(/^["']|["']$/g, "")
    : "";
  const raw = arg || env;
  if (!raw) {
    console.error(`서비스 계정 키 경로가 필요합니다.

예 (PowerShell):
  node .\\scripts\\migrate-fs-meta.js D:\\keys\\magical-growth-xxxxx.json

Firebase 콘솔 → 프로젝트 설정 → 서비스 계정 → Firebase Admin SDK → 새 비공개 키 생성`);
    process.exit(1);
  }
  const abs = path.resolve(raw);
  if (!fsNode.existsSync(abs)) {
    console.error("키 파일이 없습니다:\n  입력: " + raw + "\n  절대경로: " + abs);
    process.exit(1);
  }
  if (!fsNode.statSync(abs).isFile()) {
    console.error("파일이 아닙니다: " + abs);
    process.exit(1);
  }
  return abs;
}

function loadServiceAccount(keyPath) {
  let sa;
  try {
    sa = JSON.parse(fsNode.readFileSync(keyPath, "utf8"));
  } catch (e) {
    console.error("키 JSON 을 읽지 못했습니다:", e.message);
    process.exit(1);
  }
  if (!sa || typeof sa !== "object" || !sa.client_email || !sa.private_key) {
    console.error("유효한 서비스 계정 키가 아닙니다. client_email·private_key 가 있어야 합니다.\n파일: " + keyPath);
    if (sa && sa.type) console.error("type=", sa.type);
    process.exit(1);
  }
  if (sa.project_id && sa.project_id !== PROJECT) {
    console.warn("경고: 키 project_id=" + sa.project_id + " (기대: " + PROJECT + ")");
  }
  return sa;
}

const keyPath = resolveKeyPath();
const sa = loadServiceAccount(keyPath);
console.log("credential: service_account");
console.log("  email:", sa.client_email);
console.log("  key:  ", keyPath);

admin.apps.slice().forEach(a => {
  try { a.delete(); } catch (e) { /* */ }
});

admin.initializeApp({
  credential: admin.credential.cert(sa),
  databaseURL: DB_URL,
  projectId: PROJECT
});

const rtdb = admin.database();
const dbFs = getFirestore(admin.app(), FS_DB);

function chunk(arr, n) {
  const out = [];
  for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n));
  return out;
}

async function migrateAdmins() {
  const sn = await rtdb.ref("admins").get();
  const raw = sn.exists() ? sn.val() : null;
  const map = {};
  if (raw && typeof raw === "object") {
    Object.keys(raw).forEach(uid => {
      if (uid && raw[uid] != null) map[uid] = true;
    });
  }
  await dbFs.doc("meta/admins").set(map);
  console.log("admins:", Object.keys(map).length, "uids → meta/admins");
}

async function migrateDoom() {
  const sn = await rtdb.ref("doom").get();
  if (!sn.exists() || sn.val() == null) {
    console.log("doom: (empty, skip)");
    return;
  }
  const v = sn.val();
  if (typeof v !== "object") {
    console.log("doom: unexpected type, skip");
    return;
  }
  const body = {};
  if (typeof v.d === "string") body.d = v.d;
  if (v.off != null) body.off = Number(v.off) || 1;
  body.ts = Number(v.ts) || Date.now();
  await dbFs.doc("meta/doom").set(body);
  console.log("doom: → meta/doom", JSON.stringify(body));
}

async function migrateNotice() {
  const sn = await rtdb.ref("notice").get();
  const raw = sn.exists() ? sn.val() : null;
  if (!raw || typeof raw !== "object") {
    console.log("notice: (empty, skip)");
    return;
  }
  const ids = Object.keys(raw);
  let n = 0;
  for (const part of chunk(ids, 40)) {
    const batch = dbFs.batch();
    part.forEach(id => {
      const row = raw[id];
      if (!row || typeof row !== "object") return;
      const doc = {};
      Object.keys(row).forEach(k => {
        if (row[k] !== undefined) doc[k] = row[k];
      });
      if (!doc.ts) doc.ts = Date.now();
      batch.set(dbFs.doc("notice/" + id), doc, {merge: true});
      n++;
    });
    await batch.commit();
  }
  console.log("notice:", n, "docs");
}

async function migrateMail() {
  const sn = await rtdb.ref("mail").get();
  const raw = sn.exists() ? sn.val() : null;
  if (!raw || typeof raw !== "object") {
    console.log("mail: (empty, skip)");
    return;
  }
  const ids = Object.keys(raw);
  let n = 0;
  for (const part of chunk(ids, 40)) {
    const batch = dbFs.batch();
    part.forEach(id => {
      const v = raw[id];
      if (typeof v !== "string" || !v) return;
      batch.set(dbFs.doc("mail/" + id), {e: v});
      n++;
    });
    await batch.commit();
  }
  console.log("mail:", n, "docs");
}

async function migrateElogin() {
  const sn = await rtdb.ref("elogin").get();
  const raw = sn.exists() ? sn.val() : null;
  if (!raw || typeof raw !== "object") {
    console.log("elogin: (empty, skip)");
    return;
  }
  const keys = Object.keys(raw);
  let n = 0;
  for (const part of chunk(keys, 40)) {
    const batch = dbFs.batch();
    part.forEach(key => {
      const v = raw[key];
      if (typeof v !== "string" || !v) return;
      batch.set(dbFs.doc("elogin/" + key), {id: v});
      n++;
    });
    await batch.commit();
  }
  console.log("elogin:", n, "docs");
}

async function main() {
  console.log("migrate-fs-meta → project", PROJECT, "db", FS_DB);
  await migrateAdmins();
  await migrateDoom();
  await migrateNotice();
  await migrateMail();
  await migrateElogin();
  console.log("done.");
  process.exit(0);
}

main().catch(e => {
  console.error(e);
  process.exit(1);
});
