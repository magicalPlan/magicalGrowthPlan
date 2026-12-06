/* 공지 벨: Firestore notice/{id} 생성 → ntin/_pub 공유 칸 1회(O(1)).
   본선 게시는 클라가 notice/{id} 에 쓴다(옛 players/{admin}/ntc RTDB 폐기).
   who 전원 팬아웃은 하지 않는다.
   배포: firebase deploy --only functions:noticeDocNtin */
"use strict";

const {onDocumentCreated} = require("firebase-functions/v2/firestore");
const {pushNtinPub, TEXT_MAX} = require("./ntin");
const {FS_DB} = require("./fs-meta");

const FS_REGION = "asia-southeast1";
const PUB_KEEP = 10;

/** 공유 벨 1회 쓰기. */
async function pubNotice(db, entry) {
  if (!entry || !entry.t) return;
  const ts = Number(entry.ts) || Date.now();
  const nid = String(entry.id || ts).replace(/[\/.#$\[\]]/g, "").slice(0, 40);
  const id = "notice:" + nid + ":" + ts;
  const body = {
    k: "notice",
    t: ("공지: " + String(entry.t)).slice(0, TEXT_MAX),
    u: "",
    ts
  };
  await pushNtinPub(db, id, body);
  try {
    const sn = await db.ref("ntin/_pub").get();
    const tree = sn.val() || {};
    const rows = Object.keys(tree).map(k => ({k, ts: Number(tree[k] && tree[k].ts) || 0}));
    if (rows.length <= PUB_KEEP) return;
    rows.sort((a, b) => b.ts - a.ts);
    const drop = {};
    rows.slice(PUB_KEEP).forEach(r => { drop[r.k] = null; });
    await db.ref("ntin/_pub").update(drop);
  } catch (e) { /* ignore trim */ }
}

function createNoticeDocNtin(getDatabase) {
  return onDocumentCreated({
    document: "notice/{id}",
    database: FS_DB,
    region: FS_REGION,
    timeoutSeconds: 60,
    memory: "256MiB"
  }, async event => {
    const snap = event.data;
    if (!snap || !snap.exists) return;
    const after = snap.data() || {};
    if (typeof after.t !== "string" || !after.t.trim()) return;
    const db = getDatabase();
    const entry = Object.assign({}, after, {id: String(event.params.id || after.id || "")});
    try {
      await pubNotice(db, entry);
      console.info("noticeDocNtin pub", entry.id, entry.ts);
    } catch (e) {
      console.error("noticeDocNtin pubNotice", e);
    }
  });
}

module.exports = {createNoticeDocNtin, pubNotice, fanNotice: pubNotice};
