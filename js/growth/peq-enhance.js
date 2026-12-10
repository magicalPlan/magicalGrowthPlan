/* 네로의 작업실 › 사역마 장비 강화 (#gsebox).
   표: data/pet-eq.js (PET_EQ_EN_NEED · peqEnRate). 인스턴스 C.peq.
   선택 dialog: peqPickOpen (js/pet/peq-equip.js).
   PATCH: peq/{id}/en · peq/{id}/ss · inv/* 잎만. */
let peqEnSel = null, peqEnBusy = false;

function drawPeqEnhance() {
  const box = $("#gsebox");
  if (!box || typeof PET_EQ === "undefined") return;
  box.innerHTML = "";
  const inst = peqEnSel && typeof peqInst === "function" ? peqInst(peqEnSel) : null;
  if (peqEnSel && !inst) peqEnSel = null;

  const panel = elT("div", "peq-en-panel");
  const top = elT("div", "peq-en-top");

  const slot = document.createElement("button");
  slot.type = "button";
  slot.className = "peq-en-slot" + (inst ? " on" : "");
  slot.setAttribute("aria-label", inst ? "장비 다시 고르기" : "강화할 장비 고르기");
  if (inst && typeof peqEqIcon === "function") {
    const ic = peqEqIcon(inst.bc, inst.hue, inst.sat, "lg");
    if (ic) slot.appendChild(ic);
  } else {
    const add = document.createElement("img");
    add.src = "/assets/resource/add.png";
    add.alt = "";
    add.width = 36;
    add.height = 36;
    add.decoding = "async";
    add.className = "peq-en-add";
    slot.appendChild(add);
  }
  slot.onclick = () => peqEnOpenPick(slot);
  top.appendChild(slot);

  const tx = elT("div", "peq-en-tx");
  if (!inst) {
    tx.appendChild(elT("b", "peq-en-nm", "강화할 장비를 선택해주십시오."));
    tx.appendChild(elT("p", "hint peq-en-hint", "이미지 칸을 눌러 보유 장비를 고른다."));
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
  }
  top.appendChild(tx);
  panel.appendChild(top);

  if (inst) {
    const en = typeof peqEnClamp === "function" ? peqEnClamp(inst.en) : Math.max(0, Math.floor(Number(inst.en) || 0));
    const mx = en >= (typeof PET_EQ_EN_MAX === "number" ? PET_EQ_EN_MAX : 10);
    const rate = typeof peqEnRatePct === "function" ? peqEnRatePct(en) : 0;

    const need = elT("div", "peq-en-need");
    need.appendChild(elT("div", "peq-en-need-h", mx ? "재료 (최대 강화)" : "재료"));
    const needMap = typeof PET_EQ_EN_NEED !== "undefined" ? PET_EQ_EN_NEED : {};
    let short = [];
    Object.keys(needMap).forEach(id => {
      const n = needMap[id], have = typeof peqHave === "function" ? peqHave(id) : 0, ok = have >= n;
      if (!ok) short.push((typeof peqMatNm === "function" ? peqMatNm(id) : id) + " " + have + "/" + n);
      const s = elT("span", "peq-craft-mat " + (ok ? "ok" : "no"));
      if (typeof peqMatIc === "function") s.appendChild(peqMatIc(id, "xs"));
      s.appendChild(document.createTextNode((typeof peqMatNm === "function" ? peqMatNm(id) : id) + " " + have + "/" + n));
      need.appendChild(s);
    });
    panel.appendChild(need);

    if (short.length) panel.appendChild(elT("p", "hint peq-en-short", "재료가 부족하다. " + short.join(" · ")));

    const lab = mx
      ? "최대 강화"
      : ("강화 " + rate + "%" + (en < (typeof PET_EQ_SS_LV === "number" ? PET_EQ_SS_LV : 5) && en + 1 >= (typeof PET_EQ_SS_LV === "number" ? PET_EQ_SS_LV : 5) ? " · 성공 시 특수 스탯" : ""));
    const go = elT("button", "btn peq-en-go", lab);
    go.type = "button";
    const canMats = typeof peqCanEnhanceMats === "function" && peqCanEnhanceMats();
    go.disabled = mx || !canMats || peqEnBusy;
    go.onclick = () => peqDoEnhance(inst.id);
    panel.appendChild(go);
    if (!mx) panel.appendChild(elT("p", "hint peq-en-rate", "성공 확률 " + rate + "% · 실패해도 강화 단계는 유지되고 재료만 소모된다."));
  }

  box.appendChild(panel);
}

function peqEnOpenPick(from) {
  if (typeof peqPickOpen !== "function") {
    if (typeof toast === "function") toast("장비 선택을 열지 못했다.");
    return;
  }
  peqPickOpen({
    title: "강화할 장비 선택",
    sel: peqEnSel,
    onPick: inst => {
      if (!inst || !inst.id) return;
      peqEnSel = String(inst.id);
      drawPeqEnhance();
    }
  }, from);
}

function peqDoEnhance(eqId) {
  if (!C || peqEnBusy) return;
  const id = String(eqId || "");
  const inst = typeof peqInst === "function" ? peqInst(id) : null;
  if (!inst) {
    if (typeof toast === "function") toast("장비를 찾을 수 없다.");
    peqEnSel = null;
    drawPeqEnhance();
    return;
  }
  const en = typeof peqEnClamp === "function" ? peqEnClamp(inst.en) : Math.max(0, Math.floor(Number(inst.en) || 0));
  const max = typeof PET_EQ_EN_MAX === "number" ? PET_EQ_EN_MAX : 10;
  if (en >= max) {
    if (typeof toast === "function") toast("이미 최대 강화다.");
    drawPeqEnhance();
    return;
  }
  if (typeof PET_EQ_EN_NEED === "undefined" || typeof peqCanEnhanceMats !== "function" || !peqCanEnhanceMats()) {
    if (typeof toast === "function") toast("재료가 부족하다.");
    drawPeqEnhance();
    return;
  }

  peqEnBusy = true;
  C.inv = C.inv || {};
  C.peq = C.peq || {};
  const fields = {};
  Object.keys(PET_EQ_EN_NEED).forEach(mid => {
    const n = PET_EQ_EN_NEED[mid];
    C.inv[mid] = Math.max(0, (typeof peqHave === "function" ? peqHave(mid) : 0) - n);
    fields["inv/" + mid] = C.inv[mid];
  });

  const rate = typeof peqEnRate === "function" ? peqEnRate(en) : 0;
  const ok = Math.random() < rate;
  C.stats = C.stats || {};
  let msg = "";
  if (ok) {
    const next = en + 1;
    inst.en = next;
    fields["peq/" + id + "/en"] = next;
    const ssLv = typeof PET_EQ_SS_LV === "number" ? PET_EQ_SS_LV : 5;
    if (next >= ssLv && (inst.ss == null || inst.ss === "")) {
      const ss = typeof peqRollSs === "function" ? peqRollSs() : null;
      if (ss != null) {
        inst.ss = ss;
        fields["peq/" + id + "/ss"] = ss;
      }
    }
    C.stats.peqEn = (C.stats.peqEn || 0) + 1;
    fields["stats/peqEn"] = C.stats.peqEn;
    const nmEn = typeof peqNmEn === "function" ? peqNmEn(inst) : ((PET_EQ[inst.bc] && PET_EQ[inst.bc].nm) || inst.bc) + " +" + next;
    msg = "강화 성공! " + nmEn;
    if (next === ssLv && inst.ss != null && typeof peqSsTxt === "function") {
      msg += " · " + peqSsTxt(inst.ss, next);
    }
    if (typeof note === "function") note("quest", nmEn + " 강화에 성공했다.");
  } else {
    C.stats.peqEnFail = (C.stats.peqEnFail || 0) + 1;
    fields["stats/peqEnFail"] = C.stats.peqEnFail;
    const nmEn = typeof peqNmEn === "function" ? peqNmEn(inst) : ((PET_EQ[inst.bc] && PET_EQ[inst.bc].nm) || inst.bc) + " +" + en;
    msg = "강화 실패. " + nmEn + " · 재료만 소모되었다.";
  }

  if (typeof apiAccountWrite === "function") {
    apiAccountWrite(fields).catch(() => { try { save(); } catch (e) {} });
  } else {
    try { save(); } catch (e) {}
  }
  peqEnBusy = false;
  if (typeof toast === "function") toast(msg);
  try { if (typeof drawBagEq === "function") drawBagEq(); } catch (e) {}
  try { if (typeof drawPets === "function" && $("#v-growth") && !$("#v-growth").hidden) drawPets(); } catch (e) {}
  drawPeqEnhance();
}
