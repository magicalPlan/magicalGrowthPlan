/* 네로의 작업실 › 사역마 장비 분해 (#gsdbox).
   UI: peq-enhance 와 같은 슬롯·선택 dialog(peqPickOpen).
   온라인: peqdm/go → Functions peqDm(서버 굴림·삭제·밤하늘천). 클라 분해 금지.
   로딩: loadingShow/Hide. 확인: confirm. */
let peqDmSel = null, peqDmBusy = false;

const peqDmWhy = {
  bad: "요청이 올바르지 않다.",
  acc: "계정을 찾지 못했다.",
  gone: "장비를 찾을 수 없다. 이미 없거나 동기화가 필요하다.",
  dup: "같은 요청이 이미 처리되었다.",
  err: "분해하지 못했다. 잠시 뒤 다시 시도해 보자.",
  offline: "온라인에서만 분해할 수 있다."
};

function drawPeqDismantle() {
  const box = $("#gsdbox");
  if (!box || typeof PET_EQ === "undefined") return;
  box.innerHTML = "";
  const inst = peqDmSel && typeof peqInst === "function" ? peqInst(peqDmSel) : null;
  if (peqDmSel && !inst) peqDmSel = null;

  const panel = elT("div", "peq-en-panel peq-dm-panel");
  const top = elT("div", "peq-en-top");

  const slot = document.createElement("button");
  slot.type = "button";
  slot.className = "peq-en-slot" + (inst ? " on" : "");
  slot.setAttribute("aria-label", inst ? "장비 다시 고르기" : "분해할 장비 고르기");
  if (inst && typeof peqEqIcon === "function") {
    const ic = peqEqIcon(inst.bc, inst.hue, inst.sat, "lg");
    if (ic) slot.appendChild(ic);
  } else {
    const add = document.createElement("img");
    add.src = typeof includeRoot==="function"?includeRoot("/assets/resource/add.png"):"/assets/resource/add.png";
    add.alt = "";
    add.width = 36;
    add.height = 36;
    add.decoding = "async";
    add.className = "peq-en-add";
    slot.appendChild(add);
  }
  slot.onclick = () => peqDmOpenPick(slot);
  top.appendChild(slot);

  const tx = elT("div", "peq-en-tx");
  if (!inst) {
    tx.appendChild(elT("b", "peq-en-nm", "분해할 장비를 선택해 주십시오."));
  } else {
    const d = PET_EQ[inst.bc] || {};
    const en = typeof peqEnClamp === "function" ? peqEnClamp(inst.en) : Math.max(0, Math.floor(Number(inst.en) || 0));
    const nmRow = elT("div", "peq-en-nm");
    nmRow.append(elT("span", "", d.nm || inst.bc || ""), elT("span", "peq-en-en", "+" + en));
    tx.appendChild(nmRow);
    if (d.desc) tx.appendChild(elT("p", "peq-en-desc", d.desc));
    const stats = typeof peqStatsTxt === "function" ? peqStatsTxt(inst) : "";
    if (stats) {
      const st = elT("div", "peq-en-stats");
      st.append(elT("div", "peq-en-stats-h", "성능"), elT("div", "peq-en-stats-b", stats));
      tx.appendChild(st);
    }
    const worn = typeof peqWornBy === "function" ? peqWornBy(inst.id, C && C.pets) : null;
    if (worn) tx.appendChild(elT("p", "hint", "착용 중: " + (worn.nm || "사역마") + " · 분해하면 벗겨집니다."));
  }
  top.appendChild(tx);
  panel.appendChild(top);

  if (inst) {
    panel.appendChild(elT("p", "hint peq-en-rate", "보상: 밤하늘천 4~6개"));
    const go = elT("button", "btn peq-en-go", "분해하기");
    go.type = "button";
    go.disabled = peqDmBusy;
    go.onclick = () => peqDoDismantle(inst.id);
    panel.appendChild(go);
  }

  box.appendChild(panel);
}

function peqDmOpenPick(from) {
  if (typeof peqPickOpen !== "function") {
    if (typeof toast === "function") toast("장비 선택을 열지 못했다.");
    return;
  }
  peqPickOpen({
    title: "분해할 장비 선택",
    sel: peqDmSel,
    onPick: inst => {
      if (!inst || !inst.id) return;
      peqDmSel = String(inst.id);
      drawPeqDismantle();
    }
  }, from);
}

async function peqDmWait(path, ms) {
  ms = ms || 25000;
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    try {
      const s = await DB.doc(path).get(), v = s.exists ? s.data() : null;
      if (v && v.done) return v;
    } catch (e) {}
    await new Promise(r => setTimeout(r, Date.now() - t0 < 1500 ? 100 : 300));
  }
  return null;
}

function peqDmApplyLocal(eqId, n) {
  if (!C) return;
  C.peq = C.peq && typeof C.peq === "object" ? C.peq : {};
  delete C.peq[eqId];
  if (Array.isArray(C.pets)) {
    C.pets.forEach(q => {
      if (q && String(q.eq || "") === eqId) delete q.eq;
    });
  }
  C.inv = C.inv || {};
  C.inv.ncloth = Math.max(0, Math.floor(Number(C.inv.ncloth) || 0)) + Math.max(0, Math.floor(Number(n) || 0));
  C.stats = C.stats || {};
  C.stats.peqDm = (C.stats.peqDm || 0) + 1;
}

async function peqDoDismantle(eqId) {
  if (!C || peqDmBusy) return;
  const id = String(eqId || "");
  const inst = typeof peqInst === "function" ? peqInst(id) : null;
  if (!inst) {
    if (typeof toast === "function") toast(peqDmWhy.gone);
    peqDmSel = null;
    drawPeqDismantle();
    return;
  }
  if (!confirm("정말 분해하시겠습니까?\n되돌릴 수 없습니다.")) return;

  if (typeof LOCAL !== "undefined" && LOCAL) {
    const n = typeof peqDmRollNcloth === "function" ? peqDmRollNcloth() : 4;
    const nm = typeof peqNmEn === "function" ? peqNmEn(inst) : ((PET_EQ[inst.bc] && PET_EQ[inst.bc].nm) || inst.bc);
    peqDmApplyLocal(id, n);
    peqDmSel = null;
    try { save(); } catch (e) {}
    if (typeof toast === "function") toast(nm + "을(를) 분해했다. 밤하늘천 +" + n);
    try { if (typeof drawBagEq === "function") drawBagEq(); } catch (e) {}
    try { if (typeof drawPets === "function" && $("#v-growth") && !$("#v-growth").hidden) drawPets(); } catch (e) {}
    drawPeqDismantle();
    return;
  }

  if (!AUTH || !AUTH.uid || !DB || (typeof XON === "function" && !XON())) {
    if (typeof toast === "function") toast(peqDmWhy.offline);
    return;
  }

  peqDmBusy = true;
  drawPeqDismantle();
  try { if (typeof loadingShow === "function") loadingShow("분해하는 중…"); } catch (e) {}

  const nm = typeof peqNmEn === "function" ? peqNmEn(inst) : ((PET_EQ[inst.bc] && PET_EQ[inst.bc].nm) || inst.bc);
  const reqId = "d" + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36);
  const path = "peqdm/go/" + AUTH.uid + "/" + reqId;
  let doneMsg = "", failMsg = "", accTs = 0;

  try {
    await DB.doc(path).set({eqId: id, ts: Date.now()});
    const res = await peqDmWait(path, 25000);
    if (!res || !res.done) {
      failMsg = "서버 응답이 늦다. 잠시 뒤 다시 시도해 보자.";
    } else if (!res.ok) {
      failMsg = peqDmWhy[res.why] || peqDmWhy.err;
    } else if (res.why === "dup") {
      failMsg = peqDmWhy.dup;
    } else {
      const n = Math.max(0, Math.floor(Number(res.n) || 0));
      peqDmApplyLocal(id, n);
      peqDmSel = null;
      accTs = Math.floor(Number(res.accTs) || 0);
      doneMsg = nm + "을(를) 분해했다. 밤하늘천 +" + n;
      try { if (typeof note === "function") note("quest", doneMsg); } catch (e) {}
      try { if (typeof dexAdd === "function") dexAdd("it", "ncloth"); } catch (e) {}
    }
  } catch (e) {
    failMsg = peqDmWhy.err;
  } finally {
    peqDmBusy = false;
    try { if (typeof loadingHide === "function") loadingHide(); } catch (e) {}
    if (doneMsg && typeof toast === "function") toast(doneMsg);
    else if (failMsg && typeof toast === "function") toast(failMsg);
    try { if (typeof drawBagEq === "function") drawBagEq(); } catch (e) {}
    try { if (typeof drawPets === "function" && $("#v-growth") && !$("#v-growth").hidden) drawPets(); } catch (e) {}
    drawPeqDismantle();
    if (doneMsg && typeof accSyncAfterServer === "function") {
      try { await accSyncAfterServer(accTs); } catch (e) {}
    } else if (doneMsg) {
      try { if (typeof accSyncIfNewer === "function") await accSyncIfNewer(); } catch (e) {}
    }
  }
}
