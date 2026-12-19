/* RTDB accounts/{uid} → Firestore accounts/{uid} + pays/{uid}/{kind}/{key}.
   플레이 저장·Functions 는 아직 RTDB 를 본다. 이 스크립트는 복사·대조만 한다.
   기본은 dry-run. 실제 쓰기는 --write. 복사 뒤 대조는 --verify.

     node ./scripts/migrate-accounts-to-fs.js C:/path/key.json
     node ./scripts/migrate-accounts-to-fs.js C:/path/key.json --write
     node ./scripts/migrate-accounts-to-fs.js C:/path/key.json --verify
     node ./scripts/migrate-accounts-to-fs.js C:/path/key.json --uid=UID --write

   영수증은 accounts 아래가 아니라 pays 컬렉션에 둔다.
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
const PAY = ["xpay", "pexpay", "lhpay", "cluepay", "craftpay", "shadypay", "peqdmpay", "facpay", "wflightpay", "calminepay"];
const CORE = {c: 1, ts: 1, sid: 1, prog: 1, jc: 1};
const BATCH = 400;

function argFlag(name) {
  return process.argv.indexOf(name) >= 0;
}
function argVal(prefix) {
  const hit = process.argv.find(a => String(a).indexOf(prefix) === 0);
  return hit ? String(hit).slice(prefix.length) : "";
}
function resolveKeyPath() {
  const arg = process.argv[2] ? String(process.argv[2]).trim().replace(/^["']|["']$/g, "") : "";
  if (!arg || arg.indexOf("--") === 0) {
    console.error("usage: node ./scripts/migrate-accounts-to-fs.js <serviceAccount.json> [--write] [--verify] [--uid=UID]");
    process.exit(1);
  }
  const abs = path.resolve(arg);
  if (!fsNode.existsSync(abs)) {
    console.error("키 파일이 없습니다:", abs);
    process.exit(1);
  }
  return abs;
}

const WRITE = argFlag("--write");
const VERIFY = argFlag("--verify");
const ONLY = argVal("--uid=");

const sa = JSON.parse(fsNode.readFileSync(resolveKeyPath(), "utf8"));
admin.initializeApp({
  credential: admin.credential.cert(sa),
  databaseURL: DB_URL,
  projectId: PROJECT
});

const rtdb = admin.database();
const dbFs = getFirestore(admin.app(), FS_DB);

const isObj = v => v && typeof v === "object" && !Array.isArray(v);
const numericKeys = o => isObj(o) && Object.keys(o).length > 0 && Object.keys(o).every(k => /^\d+$/.test(k));

/* 객체·배열만 재귀. clueGot·lhGot·pets.tr 처럼 숫자 키 맵은 배열로 바꾸지 않는다. */
function norm(v) {
  if (Array.isArray(v)) return v.map(norm);
  if (!isObj(v)) return v;
  const o = {};
  Object.keys(v).forEach(k => {
    if (v[k] !== undefined) o[k] = norm(v[k]);
  });
  return o;
}
const C_ARRAY = {pets: 1, nt: 1, fallT: 1, rel: 1};
function arrayIfSparse(v) {
  if (Array.isArray(v)) return v.map(norm);
  if (!numericKeys(v)) return norm(v);
  const idx = Object.keys(v).map(Number);
  const max = Math.max.apply(null, idx);
  if (max > 200) return norm(v);
  const arr = [];
  for (let i = 0; i <= max; i++) arr[i] = Object.prototype.hasOwnProperty.call(v, String(i)) ? norm(v[String(i)]) : null;
  return arr;
}
function normChar(c) {
  const o = norm(c);
  Object.keys(C_ARRAY).forEach(k => {
    if (o[k] != null) o[k] = arrayIfSparse(c[k]);
  });
  return o;
}

function coreDoc(acc) {
  const o = {
    c: normChar(acc.c),
    ts: Number(acc.ts) || 0,
    sid: acc.sid == null ? "" : String(acc.sid),
    prog: isObj(acc.prog) ? {
      lv: Number(acc.prog.lv) || 1,
      ex: Number(acc.prog.ex) || 0,
      xv: Number(acc.prog.xv) || 2
    } : {lv: Number(acc.c && acc.c.lv) || 1, ex: Number(acc.c && acc.c.ex) || 0, xv: Number(acc.c && acc.c.xv) || 2}
  };
  if (acc.jc != null && acc.jc !== "") o.jc = String(acc.jc);
  return o;
}

function payEntries(acc) {
  const out = [];
  PAY.forEach(kind => {
    const bag = acc[kind];
    if (bag == null) return;
    if (!isObj(bag)) {
      out.push({kind, key: "_", v: bag});
      return;
    }
    Object.keys(bag).forEach(key => {
      if (!key || key.indexOf("/") >= 0) return;
      out.push({kind, key, v: bag[key]});
    });
  });
  return out;
}

function extraKeys(acc) {
  return Object.keys(acc || {}).filter(k => !CORE[k] && PAY.indexOf(k) < 0);
}

async function accessToken() {
  const t = await admin.app().options.credential.getAccessToken();
  return t && t.access_token;
}

async function listUids() {
  if (ONLY) return [ONLY];
  const tok = await accessToken();
  const url = DB_URL + "/accounts.json?shallow=true&access_token=" + encodeURIComponent(tok);
  const r = await fetch(url);
  if (!r.ok) throw new Error("shallow " + r.status);
  const j = await r.json();
  return Object.keys(j || {}).filter(u => /^[A-Za-z0-9]{8,128}$/.test(u)).sort();
}

function sameJson(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}

async function main() {
  const uids = await listUids();
  console.log((WRITE ? "WRITE" : "DRY-RUN") + (VERIFY ? "+VERIFY" : ""), "accounts →", PROJECT, FS_DB, "n=" + uids.length);

  let read = 0, skip = 0, wroteAcc = 0, wrotePay = 0, fail = 0;
  let verifyOk = 0, verifyBad = 0;
  const extras = {};
  let batch = dbFs.batch();
  let n = 0;
  const flush = async () => {
    if (!n) return;
    if (WRITE) await batch.commit();
    batch = dbFs.batch();
    n = 0;
  };
  const put = async (ref, data) => {
    batch.set(ref, data);
    n++;
    if (n >= BATCH) await flush();
  };

  for (const uid of uids) {
    try {
      const sn = await rtdb.ref("accounts/" + uid).get();
      if (!sn.exists()) {
        skip++;
        continue;
      }
      const acc = sn.val() || {};
      if (!isObj(acc.c)) {
        skip++;
        continue;
      }
      read++;
      extraKeys(acc).forEach(k => { extras[k] = (extras[k] || 0) + 1; });
      const doc = coreDoc(acc);
      const pays = payEntries(acc);
      if (WRITE) {
        await put(dbFs.doc("accounts/" + uid), doc);
        wroteAcc++;
        for (const p of pays) {
          await put(dbFs.doc("pays/" + uid + "/" + p.kind + "/" + p.key), {v: p.v == null ? 1 : p.v});
          wrotePay++;
        }
      } else {
        wroteAcc++;
        wrotePay += pays.length;
      }

      if (VERIFY && WRITE) {
        const fsAcc = await dbFs.doc("accounts/" + uid).get();
        const got = fsAcc.exists ? fsAcc.data() : null;
        let ok = !!(got && sameJson(got.c, doc.c) && Number(got.ts) === Number(doc.ts) && String(got.sid || "") === String(doc.sid || ""));
        if (ok) {
          for (const p of pays) {
            const ps = await dbFs.doc("pays/" + uid + "/" + p.kind + "/" + p.key).get();
            if (!ps.exists) {
              ok = false;
              break;
            }
          }
        }
        if (ok) verifyOk++;
        else {
          verifyBad++;
          console.error("verify mismatch", uid);
        }
      }
    } catch (e) {
      fail++;
      console.error("fail", uid, e && e.message || e);
    }
  }
  await flush();

  const report = {
    mode: WRITE ? "write" : "dry-run",
    listed: uids.length,
    read,
    skip,
    accounts: wroteAcc,
    pays: wrotePay,
    fail,
    extraRootKeys: extras
  };
  if (VERIFY) {
    report.verifyOk = verifyOk;
    report.verifyBad = verifyBad;
  }
  console.log(JSON.stringify(report, null, 2));
}

main().then(() => process.exit(0)).catch(e => {
  console.error(e && e.stack || e);
  process.exit(1);
});
