/* 한 계정의 사역마를 백업 목록으로 되살린다. Firestore magical-growthplan accounts/{uid}.c.pets.
   기본은 dry-run. 실제 쓰기는 --write. 쓰기 전 지금 문서를 scripts/backup-pets-{uid}-{시각}.json 으로 남긴다.

     node ./scripts/restore-pets.js C:/path/key.json --uid=UID --pets=C:/path/pets.json
     node ./scripts/restore-pets.js C:/path/key.json --uid=UID --pets=C:/path/pets.json --write

   합치는 규칙
   · 백업 목록 순서대로 넣고, 지금 문서에만 있는 사역마(복구 뒤 새로 들인 것)는 뒤에 붙인다.
   · 같은 id 가 양쪽에 있으면 xp 가 큰 쪽을 쓴다.
   · 되살린 id 는 petGone 에서 뺀다. 남겨 두면 클라 keepMerge·petsKeep 이 다시 걸러낸다.
   · eq 장비가 c.peq 에 없거나 다른 사역마가 이미 입고 있으면 eq 를 뺀다.
   · ts 를 올려 접속 중인 탭이 다음 저장 전에 서버본을 받아 합치게 한다.
*/
"use strict";

const path = require("path");
const fsNode = require("fs");
const {createRequire} = require("module");
const req = createRequire(path.join(__dirname, "..", "functions", "package.json"));
const admin = req("firebase-admin");
const {getFirestore} = req("firebase-admin/firestore");

const PROJECT = "magical-growth";
const FS_DB = "magical-growthplan";
const PET_CAP = 9;

function argFlag(name) {
  return process.argv.indexOf(name) >= 0;
}
function argVal(prefix) {
  const hit = process.argv.find(a => String(a).indexOf(prefix) === 0);
  return hit ? String(hit).slice(prefix.length).replace(/^["']|["']$/g, "") : "";
}
function die(msg) {
  console.error(msg);
  process.exit(1);
}

const keyArg = process.argv[2] ? String(process.argv[2]).trim().replace(/^["']|["']$/g, "") : "";
const UID = argVal("--uid=");
const PETS = argVal("--pets=");
const WRITE = argFlag("--write");
if (!keyArg || keyArg.indexOf("--") === 0 || !UID || !PETS) {
  die("usage: node ./scripts/restore-pets.js <serviceAccount.json> --uid=UID --pets=pets.json [--write]");
}
if (!/^[A-Za-z0-9]{8,128}$/.test(UID)) die("uid 모양이 이상합니다: " + UID);
const keyPath = path.resolve(keyArg);
if (!fsNode.existsSync(keyPath)) die("키 파일이 없습니다: " + keyPath);
const petsPath = path.resolve(PETS);
if (!fsNode.existsSync(petsPath)) die("사역마 파일이 없습니다: " + petsPath);

const restore = JSON.parse(fsNode.readFileSync(petsPath, "utf8"));
if (!Array.isArray(restore) || !restore.length) die("사역마 파일은 비어 있지 않은 배열이어야 합니다.");
restore.forEach((q, i) => {
  if (!q || typeof q !== "object" || !q.id || !q.sp) die("사역마 " + i + " 에 id·sp 가 없습니다.");
});

const sa = JSON.parse(fsNode.readFileSync(keyPath, "utf8"));
admin.initializeApp({credential: admin.credential.cert(sa), projectId: PROJECT});
const db = getFirestore(admin.app(), FS_DB);

const clone = v => JSON.parse(JSON.stringify(v));
const brief = q => q.id + " " + q.sp + " \"" + q.nm + "\" xp=" + (Number(q.xp) || 0) + (q.eq ? " eq=" + q.eq : "");

function toArray(pets) {
  if (Array.isArray(pets)) return pets.filter(q => q && typeof q === "object");
  if (!pets || typeof pets !== "object") return [];
  return Object.keys(pets).filter(k => /^\d+$/.test(k)).sort((a, b) => a - b)
    .map(k => pets[k]).filter(q => q && typeof q === "object");
}

function merge(c) {
  const cur = toArray(c.pets);
  const curById = {};
  cur.forEach(q => { if (q.id) curById[q.id] = q; });
  const out = [];
  const seen = {};
  const log = [];
  restore.forEach(r => {
    const now = curById[r.id];
    let pick = clone(r);
    if (now) {
      if ((Number(now.xp) || 0) > (Number(r.xp) || 0)) {
        pick = clone(now);
        log.push("유지(서버 xp 가 더 큼) " + brief(pick));
      } else log.push("덮음(백업 xp 이상) " + brief(pick));
    } else log.push("되살림 " + brief(pick));
    out.push(pick);
    seen[r.id] = 1;
  });
  cur.forEach(q => {
    if (seen[q.id]) return;
    out.push(clone(q));
    seen[q.id] = 1;
    log.push("그대로 둠(새로 들인 사역마) " + brief(q));
  });

  const peq = c.peq && typeof c.peq === "object" ? c.peq : {};
  const worn = {};
  cur.forEach(q => { if (q.eq && !restore.some(r => r.id === q.id)) worn[String(q.eq)] = q.id; });
  out.forEach(q => {
    if (!q.eq) return;
    const id = String(q.eq);
    if (!peq[id]) {
      log.push("eq 뺌(c.peq 에 장비 없음) " + q.id + " eq=" + id);
      delete q.eq;
    } else if (worn[id] && worn[id] !== q.id) {
      log.push("eq 뺌(" + worn[id] + " 가 이미 입음) " + q.id + " eq=" + id);
      delete q.eq;
    } else worn[id] = q.id;
  });

  const gone = c.petGone && typeof c.petGone === "object" ? clone(c.petGone) : {};
  restore.forEach(r => {
    if (gone[r.id]) {
      log.push("petGone 에서 뺌 " + r.id);
      delete gone[r.id];
    }
  });

  return {out, gone, log};
}

async function main() {
  const ref = db.doc("accounts/" + UID);
  const sn0 = await ref.get();
  if (!sn0.exists) die("Firestore accounts/" + UID + " 문서가 없습니다.");
  const doc0 = sn0.data() || {};
  if (!doc0.c || typeof doc0.c !== "object") die("문서에 c 가 없습니다.");

  const c0 = doc0.c;
  console.log((WRITE ? "WRITE" : "DRY-RUN"), FS_DB, "accounts/" + UID, "캐릭터:", c0.n || "?");
  console.log("지금 사역마 " + toArray(c0.pets).length + "마리:");
  toArray(c0.pets).forEach(q => console.log("  " + brief(q)));
  console.log("petMax=" + (c0.petMax == null ? "(없음)" : c0.petMax) + " stats.petMax=" + (c0.stats && c0.stats.petMax != null ? c0.stats.petMax : "(없음)") + " pet=" + (c0.pet || "(없음)"));

  const plan = merge(c0);
  console.log("\n합친 결과 " + plan.out.length + "마리:");
  plan.log.forEach(s => console.log("  " + s));
  const cap = Math.max(Number(c0.petMax) || 0, Number(c0.stats && c0.stats.petMax) || 0);
  if (plan.out.length > (cap || 3)) console.warn("\n주의: 사역마 " + plan.out.length + "마리가 보유 상한 " + (cap || 3) + " 을 넘습니다. 복구 전 상한을 확인하세요.");
  if (plan.out.length > PET_CAP) console.warn("주의: 최대 상한 " + PET_CAP + " 도 넘습니다.");

  if (!WRITE) {
    console.log("\n쓰지 않았습니다. 확인 뒤 --write 를 붙여 다시 실행하세요.");
    return;
  }

  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const bak = path.join(__dirname, "backup-pets-" + UID + "-" + stamp + ".json");
  fsNode.writeFileSync(bak, JSON.stringify(doc0, null, 2), "utf8");
  console.log("\n지금 문서를 남겼습니다:", bak);

  await db.runTransaction(async tx => {
    const sn = await tx.get(ref);
    const doc = sn.exists ? (sn.data() || {}) : null;
    if (!doc || !doc.c) throw new Error("문서가 사라졌습니다.");
    const p = merge(doc.c);
    const patch = {"c.pets": p.out, "c.petGone": p.gone, ts: Date.now(), sid: "admin-restore"};
    if (!doc.c.pet || !p.out.some(q => q.id === doc.c.pet)) patch["c.pet"] = p.out[0].id;
    tx.update(ref, patch);
  });

  const sn1 = await ref.get();
  const after = toArray((sn1.data() || {}).c && sn1.data().c.pets);
  console.log("쓰기 끝. 지금 사역마 " + after.length + "마리:");
  after.forEach(q => console.log("  " + brief(q)));
}

main().then(() => process.exit(0)).catch(e => {
  console.error(e && e.stack || e);
  process.exit(1);
});
