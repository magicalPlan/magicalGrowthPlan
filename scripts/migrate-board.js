/* RTDB 게시판 → Firestore board / board_c.
   대상 DB: magical-growthplan.
   · 글: chat/bp_* · chat/bx_* · chat/b_(bt:p) + 본문 bb_* 또는 x
   · 댓글: board/c/* · chat/bc_*
   · 수정(e)·지움(d)·고정(pin/unpin) 반영 후 off/ed/pin 필드로 저장
   · 사진 chat/bimg_* 는 RTDB 유지(클라가 그대로 읽음)

     node ./scripts/migrate-board.js C:/path/key.json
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
    console.error("usage: node ./scripts/migrate-board.js <serviceAccount.json>");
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

function ok(m) {
  return m && m.bt && m.u && typeof m.ts === "number";
}
function prev(s) {
  return String(s || "").replace(/\s+/g, " ").slice(0, 80);
}

async function getVal(p) {
  const sn = await rtdb.ref(p).get();
  return sn.exists() ? sn.val() : null;
}

async function main() {
  console.log("migrate-board →", PROJECT, FS_DB);
  /* chat 통째 로드. bimg_ data URL 은 건너뛰고 글·댓글·이벤트만 씀. */
  const chatSn = await rtdb.ref("chat").get();
  const chat = chatSn.exists() ? chatSn.val() || {} : {};
  const boardC = (await getVal("board/c")) || {};
  console.log("chat keys=", Object.keys(chat).length, "board/c=", Object.keys(boardC).length);

  const posts = {};
  const bodies = {};
  const cmts = {};
  const edits = {};
  const dead = {};
  const pins = {};

  for (const [id, raw] of Object.entries(chat)) {
    if (!raw || typeof raw !== "object") continue;
    if (id.indexOf("bimg_") === 0) continue;
    if (id.indexOf("bb_") === 0) {
      if (typeof raw.x === "string") bodies[id.slice(3)] = raw.x;
      continue;
    }
    if (id.indexOf("bx_") === 0) {
      const pid = id.slice(3);
      if (ok(raw) && raw.bt === "p") posts[pid] = Object.assign({}, posts[pid] || {}, raw, {id: pid});
      continue;
    }
    if (id.indexOf("bp_") === 0) {
      if (ok(raw) && raw.bt === "p") posts[id] = Object.assign({}, posts[id] || {}, raw, {id});
      continue;
    }
    if (id.indexOf("bc_") === 0) {
      if (ok(raw) && raw.bt === "c") cmts[id] = Object.assign({}, raw, {id, r: raw.r || ""});
      else if (ok(raw) && raw.bt === "e" && typeof raw.x === "string" && raw.ref) {
        const cur = edits[raw.ref];
        if (!cur || Number(raw.ts) >= Number(cur.ts)) edits[raw.ref] = {x: raw.x, ts: raw.ts, u: raw.u};
      } else if (ok(raw) && raw.bt === "d" && raw.ref) dead[raw.ref] = raw;
      continue;
    }
    if (id.indexOf("b_") === 0) {
      if (ok(raw) && raw.bt === "p") posts[id] = Object.assign({}, posts[id] || {}, raw, {id});
      else if (ok(raw) && raw.bt === "c") cmts[id] = Object.assign({}, raw, {id, r: raw.r || ""});
      else if (ok(raw) && (raw.bt === "pin" || raw.bt === "unpin") && raw.ref) {
        const cur = pins[raw.ref];
        if (!cur || Number(raw.ts) >= Number(cur.ts)) pins[raw.ref] = {on: raw.bt === "pin", ts: raw.ts};
      } else if (ok(raw) && raw.bt === "d" && raw.ref) dead[raw.ref] = raw;
      else if (ok(raw) && raw.bt === "e" && typeof raw.x === "string" && raw.ref) {
        const cur = edits[raw.ref];
        if (!cur || Number(raw.ts) >= Number(cur.ts)) edits[raw.ref] = {x: raw.x, ts: raw.ts, u: raw.u};
      }
    }
  }

  for (const [id, raw] of Object.entries(boardC)) {
    if (!raw || typeof raw !== "object" || !ok(raw)) continue;
    if (raw.bt === "c") cmts[id] = Object.assign({}, raw, {id, r: raw.r || ""});
    else if (raw.bt === "e" && typeof raw.x === "string" && raw.ref) {
      const cur = edits[raw.ref];
      if (!cur || Number(raw.ts) >= Number(cur.ts)) edits[raw.ref] = {x: raw.x, ts: raw.ts, u: raw.u};
    } else if (raw.bt === "d" && raw.ref) dead[raw.ref] = raw;
  }

  let postOk = 0, postSkip = 0, cmtOk = 0, cmtSkip = 0;
  const batchSize = 400;
  let batch = dbFs.batch();
  let n = 0;
  const flush = async () => {
    if (!n) return;
    await batch.commit();
    batch = dbFs.batch();
    n = 0;
  };

  for (const [id, p] of Object.entries(posts)) {
    if (!ok(p) || p.bt !== "p") { postSkip++; continue; }
    const x = typeof bodies[id] === "string" ? bodies[id]
      : (typeof p.x === "string" ? p.x : String(p.pv || ""));
    if (!String(p.ti || "").trim() || !String(x).trim()) { postSkip++; continue; }
    const doc = {
      bt: "p",
      ti: String(p.ti || "").slice(0, 40),
      pv: prev(p.pv || x),
      x: String(x).slice(0, 1000),
      u: p.u,
      n: String(p.n || "").slice(0, 20),
      ts: Number(p.ts) || 0,
      cc: Math.max(0, Number(p.cc) || 0)
    };
    if (p.tn) doc.tn = String(p.tn).slice(0, 20);
    if (p.img) doc.img = 1;
    if (p.off || dead[id]) doc.off = 1;
    const pinEv = pins[id];
    const pin = pinEv ? (pinEv.on ? Number(pinEv.ts) || Number(p.ts) || Date.now() : 0) : (Number(p.pin) || 0);
    if (pin) doc.pin = pin;
    batch.set(dbFs.doc("board/" + id), doc, {merge: true});
    n++;
    postOk++;
    if (n >= batchSize) await flush();
  }
  await flush();

  for (const [id, c] of Object.entries(cmts)) {
    if (!ok(c) || c.bt !== "c" || !c.p) { cmtSkip++; continue; }
    let x = String(c.x || "");
    let ed;
    const e = edits[id];
    if (e && (!e.u || e.u === c.u) && typeof e.x === "string") {
      x = e.x;
      ed = Number(e.ts) || undefined;
    }
    if (!x.trim()) { cmtSkip++; continue; }
    const doc = {
      bt: "c",
      p: String(c.p),
      r: String(c.r || ""),
      x: x.slice(0, 300),
      u: c.u,
      n: String(c.n || "").slice(0, 20),
      ts: Number(c.ts) || 0
    };
    if (c.tn) doc.tn = String(c.tn).slice(0, 20);
    if (ed) doc.ed = ed;
    if (c.off || dead[id]) doc.off = 1;
    batch.set(dbFs.doc("board_c/" + id), doc, {merge: true});
    n++;
    cmtOk++;
    if (n >= batchSize) await flush();
  }
  await flush();

  /* 댓글 수 재집계 */
  const cc = {};
  for (const [id, c] of Object.entries(cmts)) {
    if (!ok(c) || c.bt !== "c" || !c.p) continue;
    if (c.off || dead[id]) continue;
    cc[c.p] = (cc[c.p] || 0) + 1;
  }
  for (const [pid, count] of Object.entries(cc)) {
    if (!posts[pid]) continue;
    batch.set(dbFs.doc("board/" + pid), {cc: count}, {merge: true});
    n++;
    if (n >= batchSize) await flush();
  }
  await flush();

  console.log("done posts ok=", postOk, "skip=", postSkip, "cmts ok=", cmtOk, "skip=", cmtSkip);
  console.log("RTDB chat/bimg_* 와 옛 chat/board 칸은 그대로 둠. 클라가 FS 만 쓰면 글·댓글은 FS 가 본선.");
  process.exit(0);
}

main().catch(e => {
  console.error(e);
  process.exit(1);
});
