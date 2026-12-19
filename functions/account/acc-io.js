/* 계정 본문·지급 영수증 I/O.
   · 본선: Firestore magical-growthplan
       accounts/{uid} = { c, ts, sid, prog, jc? }
       pays/{uid}/{kind}/{key} = { v }
   · 클라가 FS 로 옮긴 뒤 ACC_RTDB_MIRROR=false. 읽기·쓰기 모두 FS 만 본다.
     되돌릴 때만 true 로 두면 읽기는 RTDB, 쓰기는 RTDB+FS.
   · 호출 모양은 옛 RTDB ref 와 같다. get/child/update/set/transaction. */
"use strict";

const {fs} = require("../fs-meta");

/* 클라 계정 저장이 Firestore 본선이면 false. */
const ACC_RTDB_MIRROR = false;

const PAY = {
  xpay: 1, pexpay: 1, lhpay: 1, cluepay: 1, craftpay: 1,
  shadypay: 1, peqdmpay: 1, facpay: 1, wflightpay: 1, calminepay: 1
};

function clone(v) {
  if (v == null || typeof v !== "object") return v;
  return JSON.parse(JSON.stringify(v));
}

function isInc(v) {
  return !!(v && typeof v === "object" && v[".sv"] && typeof v[".sv"].increment === "number");
}

function snapOf(val) {
  const missing = val === null || val === undefined;
  return {
    exists: () => !missing,
    val: () => (missing ? null : val)
  };
}

function splitPath(path) {
  return String(path || "").split("/").filter(Boolean);
}

function parseAbs(path) {
  const p = splitPath(path);
  if (p[0] !== "accounts" || !p[1]) throw new Error("acc path " + path);
  return {uid: p[1], rest: p.slice(2).join("/")};
}

function isPayPath(rest) {
  const p = splitPath(rest);
  return !!(p[0] && PAY[p[0]]);
}

function getAt(obj, rest) {
  if (!rest) return obj == null ? null : obj;
  const parts = splitPath(rest);
  let cur = obj;
  for (let i = 0; i < parts.length; i++) {
    if (cur == null || typeof cur !== "object") return null;
    cur = cur[parts[i]];
  }
  return cur === undefined ? null : cur;
}

function setAt(obj, rest, val) {
  const parts = splitPath(rest);
  if (!parts.length) return val;
  let cur = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    const k = parts[i];
    const next = parts[i + 1];
    if (cur[k] == null || typeof cur[k] !== "object") {
      cur[k] = /^\d+$/.test(next) ? [] : {};
    }
    cur = cur[k];
  }
  const last = parts[parts.length - 1];
  if (val === null) {
    if (Array.isArray(cur) && /^\d+$/.test(last)) cur[Number(last)] = null;
    else delete cur[last];
  } else {
    cur[last] = val;
  }
  return obj;
}

function applyOne(doc, rest, val) {
  if (!rest) {
    if (val === null) return null;
    return clone(val);
  }
  const cur = getAt(doc, rest);
  let next = val;
  if (isInc(val)) next = (Number(cur) || 0) + val[".sv"].increment;
  if (doc == null || typeof doc !== "object") doc = {};
  setAt(doc, rest, next);
  return doc;
}

function applyPatch(doc, patch, prefix) {
  let out = doc && typeof doc === "object" ? doc : {};
  Object.keys(patch || {}).forEach(k => {
    const rest = prefix ? (k ? prefix + "/" + k : prefix) : k;
    const val = patch[k];
    if (val && typeof val === "object" && !Array.isArray(val) && !isInc(val) && k.indexOf("/") < 0 && rest.indexOf("/") < 0) {
      /* 맨 위 prog:{...} 처럼 슬래시 없는 객체는 그 칸을 통째로 바꾼다. */
      out[rest] = clone(val);
      return;
    }
    out = applyOne(out, rest, val);
  });
  return out;
}

function accDocRef(uid) {
  return fs().doc("accounts/" + uid);
}
function payDocRef(uid, kind, key) {
  return fs().doc("pays/" + uid + "/" + kind + "/" + key);
}

async function fsReadAccount(uid) {
  const sn = await accDocRef(uid).get();
  return sn.exists ? (sn.data() || {}) : null;
}

async function fsReadPay(uid, kind, key) {
  const sn = await payDocRef(uid, kind, key).get();
  if (!sn.exists) return null;
  const d = sn.data() || {};
  return d.v === undefined ? 1 : d.v;
}

async function fsWriteAccount(uid, data) {
  if (data == null) {
    await accDocRef(uid).delete();
    return;
  }
  await accDocRef(uid).set(data);
}

async function fsWritePay(uid, kind, key, val) {
  const ref = payDocRef(uid, kind, key);
  if (val === null) {
    await ref.delete();
    return;
  }
  await ref.set({v: val == null ? 1 : val});
}

async function fsDeletePays(uid, kind) {
  const kinds = kind ? [kind] : Object.keys(PAY);
  for (const k of kinds) {
    const col = fs().collection("pays").doc(uid).collection(k);
    const sn = await col.get();
    const batch = [];
    sn.forEach(d => batch.push(d.ref));
    for (let i = 0; i < batch.length; i += 400) {
      const b = fs().batch();
      batch.slice(i, i + 400).forEach(ref => b.delete(ref));
      await b.commit();
    }
  }
}

async function rtdbRead(db, uid, rest) {
  const path = rest ? ("accounts/" + uid + "/" + rest) : ("accounts/" + uid);
  const sn = await db.ref(path).get();
  return sn.exists() ? sn.val() : null;
}

/* FS 문서가 아직 없으면 RTDB 본문을 심어, 이후 PATCH 가 빈 문서를 만들지 않게 한다. */
async function ensureFsAccount(db, uid) {
  const sn = await accDocRef(uid).get();
  if (sn.exists) return;
  if (!ACC_RTDB_MIRROR || !db) return;
  const raw = await rtdbRead(db, uid, "");
  if (!raw || typeof raw !== "object") return;
  const body = {
    c: raw.c && typeof raw.c === "object" ? raw.c : {},
    ts: Number(raw.ts) || 0,
    sid: raw.sid == null ? "" : String(raw.sid),
    prog: raw.prog && typeof raw.prog === "object" ? raw.prog : {
      lv: Number(raw.c && raw.c.lv) || 1,
      ex: Number(raw.c && raw.c.ex) || 0,
      xv: Number(raw.c && raw.c.xv) || 2
    }
  };
  if (raw.jc != null && raw.jc !== "") body.jc = String(raw.jc);
  await fsWriteAccount(uid, body);
  const kinds = Object.keys(PAY);
  for (const kind of kinds) {
    const bag = raw[kind];
    if (!bag || typeof bag !== "object") continue;
    const keys = Object.keys(bag);
    for (const key of keys) {
      if (!key || key.indexOf("/") >= 0) continue;
      await fsWritePay(uid, kind, key, bag[key] == null ? 1 : bag[key]);
    }
  }
}

async function readValue(db, uid, rest) {
  if (ACC_RTDB_MIRROR) return rtdbRead(db, uid, rest);
  if (isPayPath(rest)) {
    const p = splitPath(rest);
    if (p.length === 1) {
      const out = {};
      const sn = await fs().collection("pays").doc(uid).collection(p[0]).get();
      sn.forEach(d => {
        const v = d.data() || {};
        out[d.id] = v.v === undefined ? 1 : v.v;
      });
      return Object.keys(out).length ? out : null;
    }
    return fsReadPay(uid, p[0], p[1]);
  }
  const acc = await fsReadAccount(uid);
  if (!acc) return null;
  return getAt(acc, rest);
}

async function writeFsPatch(db, uid, patch, prefix) {
  await ensureFsAccount(db, uid);
  const accPatch = {};
  const payOps = [];
  Object.keys(patch || {}).forEach(k => {
    const rest = prefix ? (k ? prefix + "/" + k : prefix) : k;
    const val = patch[k];
    if (isPayPath(rest)) {
      const p = splitPath(rest);
      if (p.length < 2) {
        if (val === null) payOps.push({kind: p[0], wipe: true});
        return;
      }
      payOps.push({kind: p[0], key: p[1], val});
      return;
    }
    accPatch[k] = val;
  });

  if (Object.keys(accPatch).length) {
    await fs().runTransaction(async tx => {
      const ref = accDocRef(uid);
      const sn = await tx.get(ref);
      let doc = sn.exists ? (sn.data() || {}) : {};
      doc = applyPatch(doc, accPatch, prefix && !isPayPath(prefix) ? prefix : "");
      if (!doc || typeof doc !== "object") doc = {};
      tx.set(ref, doc);
    });
  }
  for (const op of payOps) {
    if (op.wipe) await fsDeletePays(uid, op.kind);
    else await fsWritePay(uid, op.kind, op.key, op.val);
  }
}

async function writeFsSet(db, uid, rest, val) {
  if (val !== null) await ensureFsAccount(db, uid);
  if (!rest) {
    if (val === null) {
      await fsWriteAccount(uid, null);
      await fsDeletePays(uid);
      return;
    }
    const body = clone(val) || {};
    Object.keys(PAY).forEach(k => { delete body[k]; });
    await fsWriteAccount(uid, body);
    return;
  }
  if (isPayPath(rest)) {
    const p = splitPath(rest);
    if (p.length === 1) {
      await fsDeletePays(uid, p[0]);
      if (val && typeof val === "object") {
        const keys = Object.keys(val);
        for (const key of keys) await fsWritePay(uid, p[0], key, val[key]);
      }
      return;
    }
    await fsWritePay(uid, p[0], p[1], val);
    return;
  }
  await fs().runTransaction(async tx => {
    const ref = accDocRef(uid);
    const sn = await tx.get(ref);
    let doc = sn.exists ? (sn.data() || {}) : {};
    if (val === null) {
      if (doc && typeof doc === "object") setAt(doc, rest, null);
    } else {
      doc = applyOne(doc, rest, clone(val));
    }
    tx.set(ref, doc || {});
  });
}

async function runFsTransaction(db, uid, rest, fn) {
  await ensureFsAccount(db, uid);
  if (isPayPath(rest)) {
    const p = splitPath(rest);
    const ref = payDocRef(uid, p[0], p[1]);
    let committed = false;
    let nextVal = null;
    await fs().runTransaction(async tx => {
      const sn = await tx.get(ref);
      const cur = sn.exists ? ((sn.data() || {}).v) : null;
      const next = fn(cur === undefined ? null : cur);
      if (next === undefined) {
        committed = false;
        return;
      }
      committed = true;
      nextVal = next;
      if (next === null) tx.delete(ref);
      else tx.set(ref, {v: next});
    });
    return {committed, snapshot: snapOf(committed ? nextVal : await fsReadPay(uid, p[0], p[1]))};
  }

  let committed = false;
  let nextVal = null;
  await fs().runTransaction(async tx => {
    const ref = accDocRef(uid);
    const sn = await tx.get(ref);
    const doc = sn.exists ? (sn.data() || {}) : {};
    const cur = rest ? getAt(doc, rest) : doc;
    const next = fn(cur);
    if (next === undefined) {
      committed = false;
      nextVal = cur;
      return;
    }
    committed = true;
    nextVal = next;
    let out = doc;
    if (!rest) out = next === null ? {} : clone(next);
    else {
      out = doc && typeof doc === "object" ? doc : {};
      setAt(out, rest, next);
    }
    tx.set(ref, out || {});
  });
  return {committed, snapshot: snapOf(nextVal)};
}

function accRef(db, absPath) {
  const parsed = parseAbs(absPath);
  return makeRef(db, parsed.uid, parsed.rest);
}

function makeRef(db, uid, rest) {
  rest = rest || "";
  const rtdbPath = rest ? ("accounts/" + uid + "/" + rest) : ("accounts/" + uid);
  return {
    child(sub) {
      const next = rest ? (rest + "/" + String(sub || "").replace(/^\/+|\/+$/g, "")) : String(sub || "").replace(/^\/+|\/+$/g, "");
      return makeRef(db, uid, next);
    },
    async get() {
      return snapOf(await readValue(db, uid, rest));
    },
    async update(patch) {
      patch = patch || {};
      if (ACC_RTDB_MIRROR) await db.ref(rtdbPath).update(patch);
      const full = {};
      Object.keys(patch).forEach(k => {
        full[k] = patch[k];
      });
      await writeFsPatch(db, uid, full, rest);
    },
    async set(val) {
      if (ACC_RTDB_MIRROR) await db.ref(rtdbPath).set(val);
      await writeFsSet(db, uid, rest, val);
    },
    async transaction(fn) {
      if (ACC_RTDB_MIRROR) {
        const tx = await db.ref(rtdbPath).transaction(fn);
        if (tx && tx.committed) {
          try {
            const next = tx.snapshot && tx.snapshot.exists() ? tx.snapshot.val() : null;
            await writeFsSet(db, uid, rest, next);
          } catch (e) {
            console.warn("acc-io FS tx mirror", uid, rest, e && e.message || e);
          }
        }
        return tx;
      }
      return runFsTransaction(db, uid, rest, fn);
    }
  };
}

async function accFlushPatch(db, patch) {
  const rest = {};
  const byUid = {};
  Object.keys(patch || {}).forEach(k => {
    if (k.indexOf("accounts/") === 0) {
      const parsed = parseAbs(k);
      if (!byUid[parsed.uid]) byUid[parsed.uid] = {};
      byUid[parsed.uid][parsed.rest] = patch[k];
    } else {
      rest[k] = patch[k];
    }
  });
  const uids = Object.keys(byUid);
  for (const uid of uids) {
    await accRef(db, "accounts/" + uid).update(byUid[uid]);
  }
  if (Object.keys(rest).length) await db.ref().update(rest);
}

async function accDeleteKind(db, uid, kind) {
  if (ACC_RTDB_MIRROR) {
    try { await db.ref("accounts/" + uid + "/" + kind).set(null); } catch (e) { /* */ }
  }
  await fsDeletePays(uid, kind);
}

module.exports = {
  ACC_RTDB_MIRROR,
  PAY,
  accRef,
  accFlushPatch,
  accDeleteKind,
  applyPatch,
  applyOne,
  getAt
};
