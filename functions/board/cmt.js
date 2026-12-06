/* 게시판 댓글 알림.
   · Firestore board_c/{id} = { bt:"c", p, r?, u, n, x, ts }
   · 생성 시에만: 글·부모 댓글 작성자 ntin/{uid}/{댓글id} 에 짧은 벨.
   · 클라는 ntin live 1개로 받아 note() 한다.
   배포: firebase deploy --only functions:boardCmtNotify */
"use strict";

const {onDocumentCreated} = require("firebase-functions/v2/firestore");
const {pushNtin, TEXT_MAX} = require("../ntin");
const {fs, FS_DB} = require("../fs-meta");

const FS_REGION = "asia-southeast1";

async function readPost(postId) {
  const id = String(postId || "");
  if (!id) return null;
  try {
    const sn = await fs().doc("board/" + id).get();
    if (!sn.exists) return null;
    const v = sn.data() || {};
    if (v && typeof v === "object" && (v.bt === "p" || v.ti != null || v.u)) return v;
  } catch (e) { /* */ }
  return null;
}

async function readCmt(cmtId) {
  const id = String(cmtId || "");
  if (!id) return null;
  try {
    const sn = await fs().doc("board_c/" + id).get();
    if (!sn.exists) return null;
    const v = sn.data() || {};
    if (v && typeof v === "object" && v.bt === "c" && v.u) return v;
  } catch (e) { /* */ }
  return null;
}

async function applyBoardCmt(db, id, after) {
  if (!after || after.bt !== "c") return;
  const from = String(after.u || "");
  const postId = String(after.p || "");
  const parentId = String(after.r || "");
  if (!from || !postId || !id) return;

  let target = "";
  let reply = false;
  let post = null;
  if (parentId) {
    const par = await readCmt(parentId);
    if (par && String(par.u) && String(par.u) !== from) {
      target = String(par.u);
      reply = true;
    }
  } else {
    post = await readPost(postId);
    if (post && String(post.u) && String(post.u) !== from) target = String(post.u);
  }
  if (!target) return;

  const name = String(after.n || "누군가").slice(0, 20);
  const preview = String(after.x || "").slice(0, 40);
  const text = reply
    ? name + "님이 내 댓글에 답글을 달았다: " + preview
    : name + "님이 내 글 「" + String(post && post.ti || "").slice(0, 20) + "」에 댓글을 달았다: " + preview;

  const ts = Number(after.ts);
  await pushNtin(db, target, id, {
    k: "board",
    t: text.slice(0, TEXT_MAX),
    u: postId,
    ts: Number.isFinite(ts) && ts > 0 ? ts : Date.now()
  });
}

function createBoardCmtNotify(getDatabase) {
  return onDocumentCreated({
    document: "board_c/{id}",
    database: FS_DB,
    region: FS_REGION,
    timeoutSeconds: 30,
    memory: "256MiB"
  }, async event => {
    const snap = event.data;
    if (!snap || !snap.exists) return;
    const id = String(event.params.id || "");
    if (!id || id.indexOf("bc_") !== 0) return;
    const after = snap.data() || {};
    try {
      await applyBoardCmt(getDatabase(), id, after);
    } catch (e) { /* ignore */ }
  });
}

module.exports = {createBoardCmtNotify, applyBoardCmt};
