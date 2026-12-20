/* 사역마 장비 장착·해제.
   카드: 착용 상태 한 줄. more › 장비 관리하기 → dialog(6xn)·성능·장착.
   저장: Firestore c.pets 는 배열이라 pets/{i}/eq 잎 경로를 쓰지 않는다.
   apiAccountPetsSave 가 C.pets 의 eq 를 id 로 고친 뒤 c/pets 배열 전체를 저장한다.
   저장 중 로딩 문구: 사역마에게 장비를 입히는 중...
   실패하면 오류 코드·문구를 알린다. 화면의 장착은 남고, 저장은 saveCloud 가 다시 시도한다. */
let peqEqBusy = false;
let petEqDlgPet = null, petEqDlgSel = null, petEqDlgFocus = null;
/* mode: "equip"(사역마 장착) | "pick"(강화 등 선택만). pick 은 onPick(inst). */
let petEqDlgMode = "equip", petEqDlgOnPick = null, petEqDlgTitle = "";

function peqPetIndex(q) {
  if (!q || !q.id || !C) return -1;
  return (C.pets || []).findIndex(x => x && x.id === q.id);
}
function peqInst(eqId) {
  const id = String(eqId || "");
  if (!id || !C || !C.peq || typeof C.peq !== "object") return null;
  const e = C.peq[id];
  return e && typeof e === "object" && e.id ? e : null;
}
function peqListSorted() {
  const map = (C && C.peq && typeof C.peq === "object") ? C.peq : {};
  const list = Object.keys(map).map(k => map[k]).filter(e => e && e.id && e.bc);
  list.sort((a, b) => (Number(b.ts) || 0) - (Number(a.ts) || 0));
  return list;
}
/* 이 장비를 입은 다른 사역마의 eq 를 비우고, 대상 사역마에 입힌다.
   eqId 가 빈 문자열이면 대상만 벗긴다. 위치는 배열 번호가 아니라 id 로 찾는다. */
function peqApplyEq(pets, petId, eqId) {
  const id = String(petId || "");
  const wear = String(eqId || "");
  let hit = -1;
  (pets || []).forEach((p, i) => {
    if (!p || typeof p !== "object") return;
    if (wear && String(p.eq || "") === wear && p.id !== id) delete p.eq;
    if (p.id === id) hit = i;
  });
  if (hit < 0) throw new Error("pet");
  if (wear) pets[hit].eq = wear;
  else delete pets[hit].eq;
  return pets;
}
/* 돌려주는 값: null(저장 중이라 무시) 또는 {ok, code, msg}. */
async function peqSaveEq(petId, eqId) {
  if (peqEqBusy) return null;
  if (typeof apiAccountPetsSave !== "function") return { ok: false, code: "pets", msg: "" };
  peqEqBusy = true;
  try { if (typeof loadingShow === "function") loadingShow("사역마에게 장비를 입히는 중..."); } catch (e) {}
  try {
    return await apiAccountPetsSave(pets => peqApplyEq(pets, petId, eqId));
  } catch (e) {
    return { ok: false, code: String((e && e.message) || e || "?"), msg: "" };
  } finally {
    peqEqBusy = false;
    try { if (typeof loadingHide === "function") loadingHide(); } catch (e) {}
  }
}
function peqSaveFail(r) {
  toast("장비를 저장하지 못했다." + (typeof apiSaveFailTxt === "function" ? apiSaveFailTxt(r) : ""));
}
async function peqEquip(q, eqId) {
  if (!q || !C || peqEqBusy) return false;
  const id = String(eqId || "");
  const inst = peqInst(id);
  if (!inst) { toast("장비를 찾을 수 없다."); return false; }
  const i = peqPetIndex(q);
  if (i < 0) return false;
  if (String(q.eq || "") === id) { toast("이미 이 장비를 입고 있다."); return false; }
  const worn = typeof peqWornBy === "function" ? peqWornBy(id, C.pets) : null;
  if (worn && worn.id !== q.id) {
    if (!confirm((worn.nm || "다른 사역마") + "이(가) 입고 있다.\n" + (q.nm || "사역마") + "에게 옮겨 입힐까?")) return false;
  }
  const r = await peqSaveEq(q.id, id);
  if (!r) return false;
  if (!r.ok) { peqSaveFail(r); return true; }
  const nmEn = peqNmEn(inst);
  toast((q.nm || "사역마") + " · " + nmEn + " 장착");
  note("quest", (q.nm || "사역마") + "이(가) " + nmEn + "을(를) 장착했다.");
  return true;
}
async function peqUnequip(q) {
  if (!q || !C || !q.eq || peqEqBusy) return false;
  const i = peqPetIndex(q);
  if (i < 0) return false;
  const inst = peqInst(q.eq);
  const nmEn = inst ? peqNmEn(inst) : "장비";
  const r = await peqSaveEq(q.id, "");
  if (!r) return false;
  if (!r.ok) { peqSaveFail(r); return true; }
  toast((q.nm || "사역마") + " · " + nmEn + " 해제");
  return true;
}

let petEqOpen = {};
function peqNmEn(inst) {
  if (!inst) return "";
  const d = typeof PET_EQ !== "undefined" && PET_EQ[inst.bc];
  const en = typeof peqEnClamp === "function" ? peqEnClamp(inst.en) : Math.max(0, Math.floor(Number(inst.en) || 0));
  return ((d && d.nm) || inst.bc || "") + " +" + en;
}
function peqStatsTxt(inst) {
  if (!inst) return "";
  const d = typeof PET_EQ !== "undefined" && PET_EQ[inst.bc];
  const en = typeof peqEnClamp === "function" ? peqEnClamp(inst.en) : Math.max(0, Math.floor(Number(inst.en) || 0));
  const stats = [];
  if (typeof peqBaseTxt === "function") stats.push(peqBaseTxt(inst.bc, en));
  else if (d && d.lab) stats.push(d.lab + " (+" + en + ")");
  if (inst.ss && typeof peqSsTxt === "function") stats.push(peqSsTxt(inst.ss, en));
  else if (en < (typeof PET_EQ_SS_LV === "number" ? PET_EQ_SS_LV : 5)) {
    stats.push("특수 스탯: +" + (typeof PET_EQ_SS_LV === "number" ? PET_EQ_SS_LV : 5) + " 강화 시 해금");
  }
  return stats.join("\n");
}
/* 카드: 미착용 → 문구. 착용 → 장비 펼치기/닫기(이미지·성능·이름 +강화). */
function petEqStatus(q) {
  return petEqPanel(q);
}
function petEqPanel(q) {
  const wrap = elT("div", "pet-eq-wrap");
  if (!q) return wrap;
  const cur = peqInst(q.eq);
  if (!cur) {
    wrap.appendChild(elT("small", "pet-eq-status", "장착한 장비가 없다."));
    return wrap;
  }
  const id = q.id;
  const open = !!petEqOpen[id];
  const nmEn = peqNmEn(cur);
  const tog = elT("span", "pet-eq-tog", (open ? "장비 닫기 ▲" : "장비 펼치기 ▼") + " · " + nmEn);
  tog.setAttribute("role", "button");
  tog.tabIndex = 0;
  tog.setAttribute("aria-expanded", open ? "true" : "false");
  const flip = () => {
    petEqOpen[id] = !petEqOpen[id];
    if (typeof drawPets === "function") drawPets();
  };
  tog.onclick = flip;
  tog.onkeydown = e => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); flip(); }
  };
  wrap.appendChild(tog);
  if (open) {
    const box = elT("div", "pet-eq-box");
    const row = elT("div", "pet-eq-view");
    const ic = typeof peqEqIcon === "function" ? peqEqIcon(cur.bc, cur.hue, cur.sat) : null;
    if (ic) row.appendChild(ic);
    const tx = elT("div", "pet-eq-view-tx");
    const title = elT("div", "pet-eq-view-nm");
    title.append(elT("span", "", (typeof PET_EQ !== "undefined" && PET_EQ[cur.bc] && PET_EQ[cur.bc].nm) || cur.bc || ""));
    const en = typeof peqEnClamp === "function" ? peqEnClamp(cur.en) : Math.max(0, Math.floor(Number(cur.en) || 0));
    title.appendChild(elT("span", "pet-eq-view-en", "+" + en));
    tx.append(title, elT("div", "pet-eq-view-stats", peqStatsTxt(cur)));
    row.appendChild(tx);
    box.appendChild(row);
    wrap.appendChild(box);
  }
  return wrap;
}

function petEqDlgPanel() { return document.getElementById("peqdo"); }
function petEqDlgClear(el) {
  if (!el) return;
  while (el.firstChild) el.removeChild(el.firstChild);
}
function petEqDlgClose() {
  const o = petEqDlgPanel();
  if (!o || o.hidden) return;
  o.hidden = true;
  petEqDlgPet = null;
  petEqDlgSel = null;
  petEqDlgMode = "equip";
  petEqDlgOnPick = null;
  petEqDlgTitle = "";
  if (petEqDlgFocus && typeof petEqDlgFocus.focus === "function") {
    try { petEqDlgFocus.focus({ preventScroll: true }); } catch (e) {}
  }
  petEqDlgFocus = null;
}
function petEqDlgCurTxt(q) {
  const cur = peqInst(q && q.eq);
  if (!cur) return "지금: 장착한 장비가 없다.";
  return "지금: " + peqNmEn(cur);
}
function petEqDlgFillDetail(inst) {
  const detail = document.getElementById("peqdd");
  const pickHint = document.getElementById("peqdp");
  if (!detail) return;
  if (!inst) {
    detail.hidden = true;
    if (pickHint) pickHint.hidden = false;
    return;
  }
  detail.hidden = false;
  if (pickHint) pickHint.hidden = true;
  const d = typeof PET_EQ !== "undefined" && PET_EQ[inst.bc];
  const en = typeof peqEnClamp === "function" ? peqEnClamp(inst.en) : Math.max(0, Math.floor(Number(inst.en) || 0));
  const icHost = document.getElementById("peqdic");
  petEqDlgClear(icHost);
  if (icHost && typeof peqEqIcon === "function") {
    const ic = peqEqIcon(inst.bc, inst.hue, inst.sat, "lg");
    if (ic) icHost.appendChild(ic);
  }
  const nmEl = document.getElementById("peqdnm");
  if (nmEl) nmEl.textContent = (d && d.nm) || inst.bc || "";
  const enEl = document.getElementById("peqden");
  if (enEl) {
    enEl.hidden = false;
    enEl.textContent = "+" + en;
  }
  const desc = document.getElementById("peqdds");
  if (desc) desc.textContent = (d && d.desc) || "";
  const st = document.getElementById("peqdst");
  if (st) st.textContent = peqStatsTxt(inst);
  const worn = typeof peqWornBy === "function" ? peqWornBy(inst.id, C && C.pets) : null;
  const q = petEqDlgPet;
  const on = q && String(q.eq || "") === String(inst.id);
  const isPick = petEqDlgMode === "pick";
  const wornEl = document.getElementById("peqdw");
  if (wornEl) {
    if (isPick) {
      if (worn) { wornEl.hidden = false; wornEl.textContent = "착용 중: " + (worn.nm || "사역마"); }
      else { wornEl.hidden = true; wornEl.textContent = ""; }
    } else if (on) { wornEl.hidden = false; wornEl.textContent = "이 사역마가 착용 중이다."; }
    else if (worn) { wornEl.hidden = false; wornEl.textContent = "착용 중: " + (worn.nm || "사역마"); }
    else { wornEl.hidden = true; wornEl.textContent = ""; }
  }
  const btn = document.getElementById("peqdb");
  if (btn) {
    btn.disabled = false;
    if (isPick) {
      btn.textContent = "선택하기";
      btn.className = "btn";
      btn.onclick = () => {
        const fn = petEqDlgOnPick;
        petEqDlgClose();
        if (typeof fn === "function") fn(inst);
      };
    } else {
      btn.textContent = on ? "해제" : "장착";
      btn.className = "btn" + (on ? " g" : "");
      btn.onclick = async () => {
        if (!petEqDlgPet || !inst || peqEqBusy) return;
        btn.disabled = true;
        const ok = on ? await peqUnequip(petEqDlgPet) : await peqEquip(petEqDlgPet, inst.id);
        if (!ok) { btn.disabled = false; return; }
        try { if (typeof drawBagEq === "function") drawBagEq(); } catch (e) {}
        if (typeof drawPets === "function" && $("#v-growth") && !$("#v-growth").hidden) drawPets();
        const fresh = (C.pets || []).find(x => x && petEqDlgPet && x.id === petEqDlgPet.id);
        if (fresh) petEqDlgPet = fresh;
        petEqDlgRender();
      };
    }
  }
}
function petEqDlgRender() {
  const o = petEqDlgPanel();
  const pick = petEqDlgMode === "pick";
  if (!o || o.hidden || (!pick && !petEqDlgPet)) return;
  let q = null;
  if (!pick) {
    q = (C.pets || []).find(x => x && petEqDlgPet && x.id === petEqDlgPet.id) || petEqDlgPet;
    petEqDlgPet = q;
  }
  const tit = document.getElementById("peqdt");
  if (tit) {
    if (pick) tit.textContent = petEqDlgTitle || "장비 선택";
    else tit.textContent = (q.nm || "사역마") + " 장비 관리";
  }
  const cur = document.getElementById("peqdc");
  if (cur) {
    if (pick) {
      const sel = petEqDlgSel ? peqInst(petEqDlgSel) : null;
      cur.textContent = sel ? ("선택: " + (typeof peqNmEn === "function" ? peqNmEn(sel) : sel.bc)) : "장비를 고른 뒤 선택하기를 누른다.";
    } else cur.textContent = petEqDlgCurTxt(q);
  }
  const grid = document.getElementById("peqdg");
  const empty = document.getElementById("peqde");
  petEqDlgClear(grid);
  const list = peqListSorted();
  if (empty) empty.hidden = !!list.length;
  if (!list.length) {
    petEqDlgSel = null;
    petEqDlgFillDetail(null);
    return;
  }
  if (petEqDlgSel && !peqInst(petEqDlgSel)) petEqDlgSel = null;
  list.forEach(inst => {
    const e = typeof peqEnClamp === "function" ? peqEnClamp(inst.en) : Math.max(0, Math.floor(Number(inst.en) || 0));
    const worn = typeof peqWornBy === "function" ? peqWornBy(inst.id, C.pets) : null;
    const on = !pick && q && String(q.eq || "") === String(inst.id);
    const sel = petEqDlgSel === String(inst.id);
    const cell = document.createElement("button");
    cell.type = "button";
    cell.className = "pet-eq-dialog-cell" + (on ? " on" : "") + (worn && !on ? " worn" : "") + (sel ? " sel" : "");
    cell.setAttribute("aria-pressed", sel ? "true" : "false");
    const ic = typeof peqEqIcon === "function" ? peqEqIcon(inst.bc, inst.hue, inst.sat) : null;
    if (ic) cell.appendChild(ic);
    cell.appendChild(elT("span", "pet-eq-dialog-cell-en", "+" + e));
    cell.onclick = () => {
      petEqDlgSel = String(inst.id);
      petEqDlgRender();
    };
    if (grid) grid.appendChild(cell);
  });
  if (grid && petEqDlgSel) {
    const selCell = grid.querySelector(".pet-eq-dialog-cell.sel");
    if (selCell && typeof selCell.scrollIntoView === "function") {
      try { selCell.scrollIntoView({ inline: "nearest", block: "nearest", behavior: "smooth" }); } catch (e) {}
    }
  }
  petEqDlgFillDetail(petEqDlgSel ? peqInst(petEqDlgSel) : null);
}
function petEqManageOpen(q, from) {
  const o = petEqDlgPanel();
  if (!o || !q) return;
  petEqDlgFocus = from || document.activeElement;
  petEqDlgMode = "equip";
  petEqDlgOnPick = null;
  petEqDlgTitle = "";
  petEqDlgPet = q;
  petEqDlgSel = q.eq ? String(q.eq) : null;
  o.hidden = false;
  petEqDlgRender();
  const x = document.getElementById("peqdx");
  if (x && typeof x.focus === "function") {
    try { x.focus({ preventScroll: true }); } catch (e) {}
  }
}
/* 강화 등: 장비만 고른다. onPick(inst). */
function peqPickOpen(opts, from) {
  const o = petEqDlgPanel();
  if (!o) return;
  opts = opts || {};
  petEqDlgFocus = from || document.activeElement;
  petEqDlgMode = "pick";
  petEqDlgOnPick = typeof opts.onPick === "function" ? opts.onPick : null;
  petEqDlgTitle = opts.title || "장비 선택";
  petEqDlgPet = null;
  petEqDlgSel = opts.sel ? String(opts.sel) : null;
  o.hidden = false;
  petEqDlgRender();
  const x = document.getElementById("peqdx");
  if (x && typeof x.focus === "function") {
    try { x.focus({ preventScroll: true }); } catch (e) {}
  }
}
function petEqDlgBind() {
  const o = petEqDlgPanel();
  if (!o || o.dataset.bound) return;
  o.dataset.bound = "1";
  const scrim = document.getElementById("peqds");
  const x = document.getElementById("peqdx");
  if (scrim) scrim.onclick = () => petEqDlgClose();
  if (x) x.onclick = () => petEqDlgClose();
  document.addEventListener("keydown", e => {
    if (e.key !== "Escape") return;
    const p = petEqDlgPanel();
    if (!p || p.hidden) return;
    e.preventDefault();
    petEqDlgClose();
  });
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", petEqDlgBind);
else petEqDlgBind();
