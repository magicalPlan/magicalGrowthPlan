/* 칼로웰 채굴 아르바이트 · 일일 플래그 클라 쪽.
   · 권위: accounts/.../c/cmN·c/cmD (서버). 증가=calmineGo, 리셋=rfReset/calmine-daily.
   · 표시만: cmD 가 오늘이 아니면 0으로 보이되 C.cmN 을 0으로 저장하지 않는다
     (로컬에서 날짜 롤오버를 저장하면 saveCloud 가 서버 카운터를 덮을 수 있음 → 규칙 .write:false + strip).
   · 규칙: scripts/calmine-rules-fragment.txt
   · 상수: data/act/calmine.js */

/* 계정 PATCH 에서 채굴 일일 플래그를 뺀다(서버만 씀). */
function calmineStripPatch(body) {
 if (!body) return body;
 Object.keys(body).forEach(k => {
  if (k === "c/cmN" || k === "c/cmD") delete body[k];
 });
 return body;
}

function cmDay() { return typeof today === "function" ? today() : ""; }
function cmMax() {
 return typeof CALOWELL_MINE_DAY_MAX === "number" ? CALOWELL_MINE_DAY_MAX : 3;
}
/* 오늘 이미 통과한 횟수. 날짜가 다르면 0으로 보이기만 하고 C 는 건드리지 않는다. */
function cmUsed() {
 if (typeof C === "undefined" || !C) return 0;
 if (String(C.cmD || "") !== cmDay()) return 0;
 return Math.max(0, Math.floor(Number(C.cmN) || 0));
}
function cmLeft() { return Math.max(0, cmMax() - cmUsed()); }

/* 서버 done 응답을 로컬 거울에만 반영. PATCH 로는 나가지 않는다(calmineStripPatch·apiAccountWrite). */
function cmApplyServer(res) {
 if (typeof C === "undefined" || !C || !res) return;
 if (res.cmN != null) C.cmN = Math.max(0, Math.floor(Number(res.cmN) || 0));
 if (res.cmD != null) C.cmD = String(res.cmD || cmDay());
 const ore = Math.max(0, Math.floor(Number(res.ore) || 0));
 if (ore) {
  C.inv = C.inv || {};
  C.inv.m_ore = Math.max(0, Math.floor(Number(C.inv.m_ore) || 0)) + ore;
  C.stats = C.stats || {};
  C.stats.mats = Math.max(0, Math.floor(Number(C.stats.mats) || 0)) + ore;
 }
 try {
  if (typeof accBase !== "undefined" && accBase) {
   accBase.cmN = C.cmN;
   accBase.cmD = C.cmD;
   accBase.inv = accBase.inv || {};
   accBase.inv.m_ore = C.inv.m_ore;
   accBase.stats = accBase.stats || {};
   accBase.stats.mats = C.stats.mats;
  }
 } catch (e) {}
}

function cmWait(path, ms) {
 const t0 = Date.now();
 return (async () => {
  while (Date.now() - t0 < ms) {
   try {
    const s = await DB.doc(path).get(), v = s.exists ? s.data() : null;
    if (v && v.done) return v;
   } catch (e) {}
   await new Promise(r => setTimeout(r, 400));
  }
  return null;
 })();
}

/* 판 통과 후 보상 청구. 온라인: calmine/go. LOCAL: 로컬만 굴림(서버 없음). */
async function cmClaimPass() {
 const left = cmLeft();
 if (left <= 0) return { ok: 0, why: "cap", cmN: cmUsed(), max: cmMax() };
 if (typeof LOCAL !== "undefined" && LOCAL) {
  if (typeof C === "undefined" || !C) return { ok: 0, why: "acc" };
  const day = cmDay();
  /* LOCAL 만 권위. 온라인에서는 cmN 을 날짜 롤오버로 저장하지 않는다. */
  if (String(C.cmD || "") !== day) { C.cmD = day; C.cmN = 0; }
  const a = typeof CALOWELL_MINE_ORE_MIN === "number" ? CALOWELL_MINE_ORE_MIN : 4;
  const b = typeof CALOWELL_MINE_ORE_MAX === "number" ? CALOWELL_MINE_ORE_MAX : 6;
  const lo = Math.min(a, b), hi = Math.max(a, b);
  const ore = lo + Math.floor(Math.random() * (hi - lo + 1));
  C.cmN = Math.max(0, Math.floor(Number(C.cmN) || 0)) + 1;
  C.inv = C.inv || {};
  C.inv.m_ore = Math.max(0, Math.floor(Number(C.inv.m_ore) || 0)) + ore;
  C.stats = C.stats || {};
  C.stats.mats = Math.max(0, Math.floor(Number(C.stats.mats) || 0)) + ore;
  try { if (typeof save === "function") save(); } catch (e) {}
  return { ok: 1, cmN: C.cmN, cmD: day, ore, max: cmMax(), day };
 }
 if (!AUTH || !AUTH.uid || typeof DB === "undefined" || !DB) return { ok: 0, why: "offline" };
 const reqId = "cm" + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36);
 const path = "calmine/go/" + AUTH.uid + "/" + reqId;
 await DB.doc(path).set({ ts: Date.now() });
 const res = await cmWait(path, 25000);
 if (!res || !res.done) return { ok: 0, why: "timeout" };
 if (res.why === "dup") return { ok: 1, why: "dup", cmN: res.cmN, ore: 0 };
 if (!res.ok) return { ok: 0, why: res.why || "err", cmN: res.cmN, max: res.max };
 cmApplyServer(res);
 const accTs = Math.floor(Number(res.accTs) || 0);
 if (typeof accSyncAfterServer === "function") {
  try { await accSyncAfterServer(accTs, () => {}); } catch (e) {}
 }
 return {
  ok: 1,
  cmN: res.cmN,
  cmD: res.cmD,
  ore: Math.max(0, Math.floor(Number(res.ore) || 0)),
  max: res.max || cmMax(),
  day: res.day,
  accTs
 };
}
