/* RTDB accounts/{uid} 용량·잔여 조사. Firestore 이관 전 1 MiB·data URL·배열 굳음·영수증을 본다.
   쓰기는 하지 않는다. 캐릭터 이름·사진 본문은 출력하지 않는다.

     node ./scripts/survey-accounts-fs.js C:/path/key.json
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
const WARN = 700 * 1024;
const DANGER = 900 * 1024;
const LIMIT = 1024 * 1024;

function resolveKeyPath() {
  const arg = process.argv[2] ? String(process.argv[2]).trim().replace(/^["']|["']$/g, "") : "";
  if (!arg) {
    console.error("usage: node ./scripts/survey-accounts-fs.js <serviceAccount.json>");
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

const bytes = v => Buffer.byteLength(JSON.stringify(v == null ? null : v), "utf8");
const isObj = v => v && typeof v === "object" && !Array.isArray(v);
const numericKeys = o => isObj(o) && Object.keys(o).length > 0 && Object.keys(o).every(k => /^\d+$/.test(k));
const dataUrl = s => typeof s === "string" && /^data:image\//i.test(s);

function payCount(acc) {
  const out = {};
  let n = 0;
  PAY.forEach(k => {
    const v = acc && acc[k];
    const c = isObj(v) ? Object.keys(v).length : (v == null ? 0 : 1);
    out[k] = c;
    n += c;
  });
  return {by: out, n};
}

function coreDoc(acc) {
  const o = {};
  if (acc.c != null) o.c = acc.c;
  if (acc.ts != null) o.ts = acc.ts;
  if (acc.sid != null) o.sid = acc.sid;
  if (acc.prog != null) o.prog = acc.prog;
  if (acc.jc != null) o.jc = acc.jc;
  return o;
}

async function accessToken() {
  const t = await admin.app().options.credential.getAccessToken();
  return t && t.access_token;
}

async function listUids() {
  const tok = await accessToken();
  const url = DB_URL + "/accounts.json?shallow=true&access_token=" + encodeURIComponent(tok);
  const r = await fetch(url);
  if (!r.ok) throw new Error("shallow " + r.status);
  const j = await r.json();
  return Object.keys(j || {}).filter(u => /^[A-Za-z0-9]{8,128}$/.test(u)).sort();
}

async function fsAccountsCount() {
  try {
    const snap = await dbFs.collection("accounts").limit(1).get();
    if (snap.empty) return 0;
    const all = await dbFs.collection("accounts").select().get();
    return all.size;
  } catch (e) {
    return {err: String(e && e.message || e).slice(0, 160)};
  }
}

(async () => {
  const uids = await listUids();
  const rows = [];
  let missingC = 0, empty = 0;
  for (const uid of uids) {
    const sn = await rtdb.ref("accounts/" + uid).get();
    if (!sn.exists()) {
      empty++;
      continue;
    }
    const acc = sn.val() || {};
    const c = acc.c;
    if (!isObj(c)) missingC++;
    const pay = payCount(acc);
    const core = coreDoc(acc);
    const rec = {
      uid,
      hasC: isObj(c),
      name: isObj(c) && typeof c.n === "string" && c.n ? 1 : 0,
      coreB: bytes(core),
      cB: bytes(c || null),
      accB: bytes(acc),
      peqB: bytes(isObj(c) ? c.peq || null : null),
      invB: bytes(isObj(c) ? c.inv || null : null),
      dexB: bytes(isObj(c) ? c.dex || null : null),
      ntB: bytes(isObj(c) ? c.nt || null : null),
      imgData: isObj(c) && dataUrl(c.img) ? 1 : 0,
      imgUrl: isObj(c) && typeof c.img === "string" && /^https?:\/\//i.test(c.img) ? 1 : 0,
      petsObj: isObj(c) && numericKeys(c.pets) ? 1 : 0,
      ntObj: isObj(c) && numericKeys(c.nt) ? 1 : 0,
      fallTObj: isObj(c) && numericKeys(c.fallT) ? 1 : 0,
      payN: pay.n,
      pay: pay.by
    };
    rows.push(rec);
  }

  const withC = rows.filter(r => r.hasC);
  const sizes = withC.map(r => r.coreB).sort((a, b) => a - b);
  const pct = p => sizes.length ? sizes[Math.min(sizes.length - 1, Math.floor((sizes.length - 1) * p))] : 0;
  const sum = sizes.reduce((a, b) => a + b, 0);
  const over = (n) => withC.filter(r => r.coreB >= n).length;
  const top = withC.slice().sort((a, b) => b.coreB - a.coreB).slice(0, 15).map(r => ({
    uid: r.uid,
    coreKB: Math.round(r.coreB / 102.4) / 10,
    cKB: Math.round(r.cB / 102.4) / 10,
    accKB: Math.round(r.accB / 102.4) / 10,
    peqKB: Math.round(r.peqB / 102.4) / 10,
    invKB: Math.round(r.invB / 102.4) / 10,
    dexKB: Math.round(r.dexB / 102.4) / 10,
    ntKB: Math.round(r.ntB / 102.4) / 10,
    imgData: r.imgData,
    payN: r.payN
  }));

  const payTot = {};
  PAY.forEach(k => { payTot[k] = 0; });
  rows.forEach(r => PAY.forEach(k => { payTot[k] += r.pay[k] || 0; }));

  const fsN = await fsAccountsCount();
  const report = {
    at: new Date().toISOString(),
    accountsListed: uids.length,
    accountsRead: rows.length,
    missingDoc: empty,
    withC: withC.length,
    missingC,
    named: withC.filter(r => r.name).length,
    coreBytes: {
      min: sizes[0] || 0,
      p50: pct(0.5),
      p90: pct(0.9),
      p99: pct(0.99),
      max: sizes[sizes.length - 1] || 0,
      avg: sizes.length ? Math.round(sum / sizes.length) : 0
    },
    over700KB: over(WARN),
    over900KB: over(DANGER),
    over1MB: over(LIMIT),
    imgDataUrl: withC.filter(r => r.imgData).length,
    imgHttps: withC.filter(r => r.imgUrl).length,
    petsNumericObject: withC.filter(r => r.petsObj).length,
    ntNumericObject: withC.filter(r => r.ntObj).length,
    fallTNumericObject: withC.filter(r => r.fallTObj).length,
    payKeysTotal: payTot,
    payAccounts: rows.filter(r => r.payN > 0).length,
    firestoreAccountsDocs: fsN,
    largest: top
  };
  console.log(JSON.stringify(report, null, 2));
  process.exit(0);
})().catch(e => {
  console.error(e && e.stack || e);
  process.exit(1);
});
