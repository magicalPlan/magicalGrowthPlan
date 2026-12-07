/* 이미 Firestore/Storage·ginbox 로 옮긴 RTDB 잔본 삭제.
   지우지 않음: 광장 g_ · 화원 h_ · 마을 c_{마을}_ · ginbox · accounts · players
   · ntin/{uid} 개인 벨(본선). ntin/_pub 공유 칸만 삭제.

   삭제 대상:
     1) chat/bp_* · bb_* · bx_* · b_* · bc_* · bimg_* · bd_mig
        board/c 전체
        wboss/pic · wboss/picm 전체
     2) gift/ · giftn/  (지우기 전 gift → ginbox 보충)
     3) mail · elogin · notice · doom  (FS 본선 사본)
     4) ntin/_pub  (공지 벨은 FS notice+C.nts. 개인 ntin/{uid} 는 유지)

     node ./scripts/purge-rtdb-board-leftovers.js C:/path/key.json
     node ./scripts/purge-rtdb-board-leftovers.js C:/path/key.json --dry-run
*/
"use strict";

const path = require("path");
const fsNode = require("fs");
const {createRequire} = require("module");
const req = createRequire(path.join(__dirname, "..", "functions", "package.json"));
const admin = req("firebase-admin");

const DB_URL = "https://magical-growth-default-rtdb.asia-southeast1.firebasedatabase.app";
const PROJECT = "magical-growth";
const CHUNK = 200;

function resolveKeyPath() {
  const arg = process.argv[2] ? String(process.argv[2]).trim().replace(/^["']|["']$/g, "") : "";
  if (!arg || arg.indexOf("--") === 0) {
    console.error("usage: node ./scripts/purge-rtdb-board-leftovers.js <serviceAccount.json> [--dry-run]");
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
  projectId: PROJECT
});
const rtdb = admin.database();

function isBoardChatKey(id) {
  id = String(id || "");
  return /^(bp_|bb_|bx_|bimg_|bc_|b_)/.test(id) || id === "bd_mig";
}

function countKids(val) {
  if (!val || typeof val !== "object") return 0;
  return Object.keys(val).length;
}

async function flushNulls(paths) {
  for (let i = 0; i < paths.length; i += CHUNK) {
    const part = {};
    paths.slice(i, i + CHUNK).forEach(p => { part[p] = null; });
    if (!dry) await rtdb.ref().update(part);
  }
}

/* gift/{to}/{from}/{0~3|단건} → ginbox/{to}/{id} 보충 후 gift·giftn 삭제. */
async function migrateGiftThenPurge() {
  const giftSn = await rtdb.ref("gift").get();
  const gift = giftSn.exists() ? giftSn.val() || {} : {};
  const toUids = Object.keys(gift);
  let moved = 0, skipped = 0;

  for (const to of toUids) {
    const fromMap = gift[to];
    if (!fromMap || typeof fromMap !== "object") continue;
    const ginSn = await rtdb.ref("ginbox/" + to).get();
    const gin = ginSn.exists() ? ginSn.val() || {} : {};
    const patch = {};

    for (const from of Object.keys(fromMap)) {
      const v = fromMap[from];
      if (!v || typeof v !== "object") continue;
      const add = (id, row, slot) => {
        if (!row || row.g == null || typeof row.ts !== "number") { skipped++; return; }
        if (gin[id]) { skipped++; return; }
        const body = {
          g: row.g,
          n: String(row.n || "누군가").slice(0, 20),
          u: from,
          ts: row.ts
        };
        if (slot != null) body.slot = slot;
        patch["ginbox/" + to + "/" + id] = body;
        moved++;
      };
      if (v.g != null && v.ts != null) add("m_" + from + "_" + Number(v.ts) + "_" + String(v.g), v, null);
      Object.keys(v).filter(k => /^[0-3]$/.test(k)).forEach(k => {
        add(from + "_" + Number(k), v[k], Number(k));
      });
    }

    const keys = Object.keys(patch);
    if (keys.length && !dry) {
      for (let i = 0; i < keys.length; i += CHUNK) {
        const part = {};
        keys.slice(i, i + CHUNK).forEach(k => { part[k] = patch[k]; });
        await rtdb.ref().update(part);
      }
    }
  }

  const giftnSn = await rtdb.ref("giftn").get();
  const giftnN = countKids(giftnSn.exists() ? giftnSn.val() : null);
  console.log("gift recipients=", toUids.length, "→ ginbox moved=", moved, "skip=", skipped, "giftn keys=", giftnN);

  const roots = [];
  if (toUids.length) roots.push("gift");
  if (giftnN) roots.push("giftn");
  return roots;
}

async function main() {
  console.log("purge-rtdb-leftovers →", PROJECT, dry ? "(dry-run)" : "(DELETE)");

  /* ── 1) 게시판·옛 사진 ── */
  const chatSn = await rtdb.ref("chat").get();
  const chat = chatSn.exists() ? chatSn.val() || {} : {};
  const chatKeys = Object.keys(chat);
  const boardKeys = chatKeys.filter(isBoardChatKey);
  const keepChat = chatKeys.length - boardKeys.length;
  console.log("chat keys=", chatKeys.length, "board leftovers=", boardKeys.length, "keep(g_/h_/c_/…)=", keepChat);

  const prefixes = {bp_: 0, bb_: 0, bx_: 0, b_: 0, bc_: 0, bimg_: 0, bd_mig: 0, other: 0};
  boardKeys.forEach(k => {
    if (k === "bd_mig") prefixes.bd_mig++;
    else if (k.indexOf("bimg_") === 0) prefixes.bimg_++;
    else if (k.indexOf("bp_") === 0) prefixes.bp_++;
    else if (k.indexOf("bb_") === 0) prefixes.bb_++;
    else if (k.indexOf("bx_") === 0) prefixes.bx_++;
    else if (k.indexOf("bc_") === 0) prefixes.bc_++;
    else if (k.indexOf("b_") === 0) prefixes.b_++;
    else prefixes.other++;
  });
  console.log("chat breakdown:", prefixes);

  const boardCSn = await rtdb.ref("board/c").get();
  const boardC = boardCSn.exists() ? boardCSn.val() || {} : {};
  const boardCKeys = Object.keys(boardC);
  console.log("board/c keys=", boardCKeys.length);

  const picSn = await rtdb.ref("wboss/pic").get();
  const picmSn = await rtdb.ref("wboss/picm").get();
  const picN = picSn.exists() ? Object.keys(picSn.val() || {}).length : 0;
  const picmN = picmSn.exists() ? Object.keys(picmSn.val() || {}).length : 0;
  console.log("wboss/pic=", picN, "wboss/picm=", picmN);

  const paths = boardKeys.map(k => "chat/" + k)
    .concat(boardCKeys.map(k => "board/c/" + k));
  if (picN) paths.push("wboss/pic");
  if (picmN) paths.push("wboss/picm");

  /* ── 2) gift → ginbox 후 gift·giftn ── */
  const giftRoots = await migrateGiftThenPurge();
  giftRoots.forEach(r => paths.push(r));

  /* ── 3) FS 본선 사본 ── */
  for (const root of ["mail", "elogin", "notice", "doom"]) {
    const sn = await rtdb.ref(root).get();
    const n = sn.exists() ? (typeof sn.val() === "object" && sn.val() ? Object.keys(sn.val()).length : 1) : 0;
    console.log(root + "=", sn.exists() ? (n + " (present)") : "empty");
    if (sn.exists()) paths.push(root);
  }

  /* ── 4) 공지 공유 벨 잔본. 개인 ntin/{uid} 는 건드리지 않는다. ── */
  const pubSn = await rtdb.ref("ntin/_pub").get();
  const pubN = pubSn.exists()
    ? (typeof pubSn.val() === "object" && pubSn.val() ? Object.keys(pubSn.val()).length : 1)
    : 0;
  console.log("ntin/_pub=", pubSn.exists() ? (pubN + " cells") : "empty");
  if (pubSn.exists()) paths.push("ntin/_pub");

  console.log("null paths=", paths.length);
  await flushNulls(paths);
  console.log(dry ? "dry-run done (nothing deleted)" : "deleted");
  process.exit(0);
}

main().catch(e => {
  console.error(e);
  process.exit(1);
});
