/* 시즌 초기화: 게시판 전체 삭제.
   POST /boardWipe  Authorization: Bearer <idToken> (admins/{uid} 만)
   · Firestore board(글)·board_c(댓글) 문서 전부.
   · Storage board/{글id}/{uid}/img.* 전부. 클라 규칙은 본인 사진만 지울 수 있어 서버가 한다.
   · 클라 rstWipe 가 시즌 초기화 때 부른다. 개인 회귀에서는 부르지 않는다.
   배포: firebase deploy --only functions:boardWipe */
"use strict";

const {onRequest} = require("firebase-functions/v2/https");
const {getAuth} = require("firebase-admin/auth");
const {getStorage} = require("firebase-admin/storage");
const {fs, isAdminUid} = require("../fs-meta");
const {BUCKET} = require("../pics");

const COLS = ["board", "board_c"];
const IMG_PREFIX = "board/";

function bucket() {
  try {
    return getStorage().bucket(BUCKET);
  } catch (e) {
    return getStorage().bucket();
  }
}

async function wipeCol(name) {
  const col = fs().collection(name);
  let n = 0;
  try { n = Number((await col.count().get()).data().count) || 0; } catch (e) { /* 개수는 보고용 */ }
  await fs().recursiveDelete(col);
  return n;
}

async function wipeImgs() {
  const b = bucket();
  const [files] = await b.getFiles({prefix: IMG_PREFIX});
  if (!files.length) return 0;
  await b.deleteFiles({prefix: IMG_PREFIX, force: true});
  return files.length;
}

function createBoardWipe() {
  return onRequest({
    region: "asia-southeast1",
    cors: true,
    timeoutSeconds: 300,
    memory: "512MiB"
  }, async (req, res) => {
    if (req.method === "OPTIONS") {
      res.status(204).send("");
      return;
    }
    if (req.method !== "POST") {
      res.status(405).json({ok: 0, why: "method"});
      return;
    }
    const m = String(req.get("Authorization") || "").match(/^Bearer\s+(.+)$/i);
    if (!m) {
      res.status(401).json({ok: 0, why: "auth"});
      return;
    }
    let uid = "";
    try {
      uid = String((await getAuth().verifyIdToken(m[1])).uid || "");
    } catch (e) {
      res.status(401).json({ok: 0, why: "token"});
      return;
    }
    if (!uid || !(await isAdminUid(uid))) {
      res.status(403).json({ok: 0, why: "admin"});
      return;
    }

    const out = {posts: 0, cmts: 0, imgs: 0};
    const fail = [];
    try { out.posts = await wipeCol(COLS[0]); } catch (e) { fail.push("board"); }
    try { out.cmts = await wipeCol(COLS[1]); } catch (e) { fail.push("board_c"); }
    try { out.imgs = await wipeImgs(); } catch (e) { fail.push("img"); }

    const bad = fail.length > 0;
    res.status(bad ? 207 : 200).json(Object.assign({ok: bad ? 0 : 1, fail}, out));
  });
}

module.exports = {createBoardWipe};
