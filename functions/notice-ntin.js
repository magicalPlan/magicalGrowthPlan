/* 공지 벨: 운영자 공지 게시 → ntin/_pub 공유 칸 1회(O(1)).
   · players/{admin}/ntc 통째 set (현재 클라 게시 경로, RTDB)
   · notice/{id} 생성 (Firestore 레거시 경로)
   meta/admins 있는 게시만 올림. 클라는 ntin/_pub + 개인 ntin 과 같은 note 경로.
   who 전원 팬아웃은 하지 않는다.
   배포: firebase deploy --only functions:noticeNtin,functions:noticeDocNtin */
"use strict";

const {onValueWritten} = require("firebase-functions/v2/database");
const {onDocumentCreated} = require("firebase-functions/v2/firestore");
const {pushNtinPub, TEXT_MAX} = require("./ntin");
const {isAdminUid, FS_DB} = require("./fs-meta");

const RTDB = {
  instance: "magical-growth-default-rtdb",
  region: "asia-southeast1",
  timeoutSeconds: 60,
  memory: "256MiB"
};
const FS_REGION = "asia-southeast1";
const PUB_KEEP = 10;

function asList(val) {
  if (Array.isArray(val)) return val.filter(n => n && typeof n === "object");
  if (val && typeof val === "object") {
    return Object.keys(val).map(k => val[k]).filter(n => n && typeof n === "object");
  }
  return [];
}

function newest(val) {
  const list = asList(val).filter(n => typeof n.t === "string" && String(n.t).trim() && Number(n.ts));
  list.sort((a, b) => Number(b.ts) - Number(a.ts));
  return list[0] || null;
}

/** 공유 벨 1회 쓰기. 예전 fanNotice(who×N) 대체. */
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

function createNoticeNtin(getDatabase) {
  return onValueWritten({
    ref: "/players/{uid}/ntc",
    ...RTDB
  }, async event => {
    if (!event.data.after.exists()) return;
    const uid = String(event.params.uid || "");
    const db = getDatabase();
    let admin = false;
    try {
      admin = await isAdminUid(uid, db);
    } catch (e) {
      console.error("noticeNtin isAdminUid", uid, e);
      return;
    }
    if (!admin) {
      console.info("noticeNtin skip non-admin", uid);
      return;
    }
    const afterTop = newest(event.data.after.val());
    if (!afterTop) return;
    const beforeTop = event.data.before.exists() ? newest(event.data.before.val()) : null;
    if (beforeTop && Number(beforeTop.ts) >= Number(afterTop.ts)
      && String(beforeTop.id || "") === String(afterTop.id || "")) return;
    try {
      await pubNotice(db, afterTop);
      console.info("noticeNtin pub", uid, afterTop.id || afterTop.ts);
    } catch (e) {
      console.error("noticeNtin pubNotice", uid, e);
    }
  });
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
    } catch (e) { /* ignore */ }
  });
}

module.exports = {createNoticeNtin, createNoticeDocNtin, pubNotice, fanNotice: pubNotice};
