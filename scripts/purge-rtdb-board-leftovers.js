/* 이미 Firestore/Storage 로 옮긴 게시판·사진 RTDB 잔본 삭제.
   지우지 않음: 광장 g_ · 화원 h_ · 마을 c_{마을}_ · 기타 채팅.

   삭제 대상:
     chat/bp_* · bb_* · bx_* · b_* · bc_* · bimg_* · bd_mig
     board/c 전체
     wboss/pic · wboss/picm 전체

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

async function flushNulls(paths) {
  for (let i = 0; i < paths.length; i += CHUNK) {
    const part = {};
    paths.slice(i, i + CHUNK).forEach(p => { part[p] = null; });
    if (!dry) await rtdb.ref().update(part);
  }
}

async function main() {
  console.log("purge-rtdb-board-leftovers →", PROJECT, dry ? "(dry-run)" : "(DELETE)");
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

  console.log("null paths=", paths.length);
  await flushNulls(paths);
  console.log(dry ? "dry-run done (nothing deleted)" : "deleted");
  process.exit(0);
}

main().catch(e => {
  console.error(e);
  process.exit(1);
});
