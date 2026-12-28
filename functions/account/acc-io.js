/* 계정 본문·지급 영수증 I/O.
   · 본선: Firestore magical-growthplan
       accounts/{uid} = { c, ts, sid, prog, jc? }
       pays/{uid}/{kind}/{key} = { v }
   · 읽기·쓰기 모두 Firestore 만 본다. RTDB accounts 는 읽지도 쓰지도 않는다.
   · 호출 모양은 옛 RTDB ref 와 같다. get/child/update/set/transaction.
   · 보상과 영수증은 같은 Firestore 트랜잭션에 넣는다. */
"use strict";

const {fs} = require("../fs-meta");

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
    /* 숫자 키(시드 sd·레벨 등)여도 새 칸은 맵으로 만든다. 배열로 만들면 c/lhGot/123456789 가
       길이 1억짜리 구멍 배열이 되어 Firestore 가 쓰기 전체를 거절한다. 이미 배열인 칸은 그대로 쓴다. */
    if (cur[k] == null || typeof cur[k] !== "object") cur[k] = {};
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

/* accRef 하나(= 한 번의 처리) 안에서는 계정 문서를 한 번만 읽는다.
   Firestore 는 칸 하나를 물어도 문서 1회 읽기로 센다. child().get() 마다 읽으면 칸 수만큼 요금이 나간다.
   같은 accRef 로 쓰면(update·set·transaction, 영수증 포함) 담아 둔 문서를 버리고 다음 get 은 새로 읽는다.
   락 transaction 뒤의 재확인(trip still·other 등)이 최신 값을 보는 것은 이 규칙 때문이다.
   돌려주는 값은 복사본이다. 호출 쪽이 고쳐도 담아 둔 문서는 바뀌지 않는다. */
function readAccountCached(cache, uid) {
  if (!cache) return fsReadAccount(uid);
  if (!cache.p) {
    const p = fsReadAccount(uid);
    cache.p = p;
    p.catch(() => { if (cache.p === p) cache.p = null; });
  }
  return cache.p;
}
async function dropAfter(cache, work) {
  if (cache) cache.p = null;
  try {
    return await work();
  } finally {
    if (cache) cache.p = null;
  }
}

async function readValue(uid, rest, cache) {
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
  const acc = await readAccountCached(cache, uid);
  if (!acc) return null;
  return clone(getAt(acc, rest));
}

function splitPatch(patch, prefix) {
  const accPatch = {};
  const paySets = [];
  const payWipes = [];
  Object.keys(patch || {}).forEach(k => {
    const rest = prefix ? (k ? prefix + "/" + k : prefix) : k;
    const val = patch[k];
    if (isPayPath(rest)) {
      const p = splitPath(rest);
      if (p.length < 2) {
        if (val === null) payWipes.push(p[0]);
        return;
      }
      paySets.push({kind: p[0], key: p[1], val});
      return;
    }
    accPatch[k] = val;
  });
  return {accPatch, paySets, payWipes};
}

async function writeFsPatch(uid, patch, prefix) {
  const {accPatch, paySets, payWipes} = splitPatch(patch, prefix);
  const hasAcc = Object.keys(accPatch).length > 0;
  if (hasAcc || paySets.length) {
    await fs().runTransaction(async tx => {
      const ref = accDocRef(uid);
      const sn = hasAcc ? await tx.get(ref) : null;
      const payRefs = paySets.map(op => payDocRef(uid, op.kind, op.key));
      for (let i = 0; i < payRefs.length; i++) await tx.get(payRefs[i]);
      if (hasAcc) {
        let doc = sn && sn.exists ? (sn.data() || {}) : {};
        doc = applyPatch(doc, accPatch, prefix && !isPayPath(prefix) ? prefix : "");
        if (!doc || typeof doc !== "object") doc = {};
        tx.set(ref, doc);
      }
      paySets.forEach((op, i) => {
        if (op.val === null) tx.delete(payRefs[i]);
        else tx.set(payRefs[i], {v: op.val == null ? 1 : op.val});
      });
    });
  }
  for (const kind of payWipes) await fsDeletePays(uid, kind);
}

async function writeFsSet(uid, rest, val) {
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

async function runFsTransaction(uid, rest, fn) {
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

/* 영수증 하나를 조건으로 계정 지급을 Firestore 트랜잭션 한 번에 쓴다.
   decide(doc, pay): 계정 문서 복사본(없으면 null)·영수증 값(없으면 null)을 보고 {patch?, ...} 를 돌려준다.
   patch 가 있으면 계정 칸과 영수증 칸(예: lhpay/{sd})을 같은 트랜잭션에 쓰고, 없으면 아무것도 쓰지 않는다.
   경합하면 decide 가 다시 불리므로 doc·pay 만 보고 결정해야 한다(바깥 상태 변경 금지).
   돌려주는 값: 커밋된 시도의 decide 결과. */
async function accPayTxn(uid, kind, key, decide) {
  let out = null;
  await fs().runTransaction(async tx => {
    const ref = accDocRef(uid);
    const pref = payDocRef(uid, kind, key);
    const sn = await tx.get(ref);
    const psn = await tx.get(pref);
    const doc = sn.exists ? (sn.data() || {}) : null;
    const pd = psn.exists ? (psn.data() || {}) : null;
    const pay = pd ? (pd.v === undefined ? 1 : pd.v) : null;
    out = decide(doc ? clone(doc) : null, pay) || null;
    const patch = out && out.patch;
    if (!patch) return;
    const {accPatch, paySets} = splitPatch(patch, "");
    if (Object.keys(accPatch).length) tx.set(ref, applyPatch(doc || {}, accPatch, "") || {});
    paySets.forEach(op => {
      const r = payDocRef(uid, op.kind, op.key);
      if (op.val === null) tx.delete(r);
      else tx.set(r, {v: op.val == null ? 1 : op.val});
    });
  });
  return out;
}

/* 영수증 없이 계정 문서 하나만 읽고 쓰는 accPayTxn. decide(doc) → {patch?, ...}. */
async function accTxn(uid, decide) {
  let out = null;
  await fs().runTransaction(async tx => {
    const ref = accDocRef(uid);
    const sn = await tx.get(ref);
    const doc = sn.exists ? (sn.data() || {}) : null;
    out = decide(doc ? clone(doc) : null, null) || null;
    const patch = out && out.patch;
    if (patch && Object.keys(patch).length) tx.set(ref, applyPatch(doc || {}, patch, "") || {});
  });
  return out;
}

function accRef(_db, absPath) {
  const parsed = parseAbs(absPath);
  return makeRef(parsed.uid, parsed.rest, {p: null});
}

function makeRef(uid, rest, cache) {
  rest = rest || "";
  return {
    child(sub) {
      const next = rest ? (rest + "/" + String(sub || "").replace(/^\/+|\/+$/g, "")) : String(sub || "").replace(/^\/+|\/+$/g, "");
      return makeRef(uid, next, cache);
    },
    async get() {
      return snapOf(await readValue(uid, rest, cache));
    },
    async update(patch) {
      patch = patch || {};
      const full = {};
      Object.keys(patch).forEach(k => {
        full[k] = patch[k];
      });
      await dropAfter(cache, () => writeFsPatch(uid, full, rest));
    },
    async set(val) {
      await dropAfter(cache, () => writeFsSet(uid, rest, val));
    },
    async transaction(fn) {
      return dropAfter(cache, () => runFsTransaction(uid, rest, fn));
    }
  };
}

/* 계정 쓰기는 uid 마다 트랜잭션 1회(읽기 1 + 쓰기 1). 서로 다른 문서라 FLUSH_PAR 개씩 동시에 돈다.
   계정 쓰기에 실패한 uid 가 경로에 들어 있는 RTDB 칸(인덱스 삭제 등)은 쓰지 않고 남긴다. 다음 실행이 그 uid 만 다시 처리한다.
   실패가 있으면 나머지를 다 처리한 뒤 첫 오류를 던진다. */
const FLUSH_PAR = 8;
const REST_CHUNK = 400;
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
  const failed = new Set();
  let firstErr = null;
  let next = 0;
  async function worker() {
    while (next < uids.length) {
      const uid = uids[next++];
      try {
        await accRef(db, "accounts/" + uid).update(byUid[uid]);
      } catch (e) {
        failed.add(uid);
        if (!firstErr) firstErr = e;
      }
    }
  }
  await Promise.all(Array.from({length: Math.min(FLUSH_PAR, uids.length)}, worker));
  const keys = Object.keys(rest).filter(k => !failed.size || !splitPath(k).some(s => failed.has(s)));
  for (let i = 0; i < keys.length; i += REST_CHUNK) {
    const part = {};
    keys.slice(i, i + REST_CHUNK).forEach(k => { part[k] = rest[k]; });
    await db.ref().update(part);
  }
  if (firstErr) throw firstErr;
}

/* 자정 일일 작업 여러 개의 패치를 모아 한 번에 쓴다.
   같은 사람이 시설·채굴·납품 등 여러 작업에 걸려도 계정 문서는 트랜잭션 1회로 끝난다.
   after(fn): 계정·인덱스 쓰기가 모두 성공한 뒤 부를 일(tally 날짜 기록 등). 실패하면 부르지 않는다. */
function accBatch() {
  const patch = {};
  const afters = [];
  return {
    add(p) { Object.assign(patch, p || {}); },
    after(fn) { if (typeof fn === "function") afters.push(fn); },
    async flush(db) {
      if (Object.keys(patch).length) await accFlushPatch(db, patch);
      for (const fn of afters) await fn();
    }
  };
}

async function accDeleteKind(_db, uid, kind) {
  await fsDeletePays(uid, kind);
}

module.exports = {
  PAY,
  accRef,
  accPayTxn,
  accTxn,
  accFlushPatch,
  accBatch,
  accDeleteKind,
  applyPatch,
  applyOne,
  getAt
};
