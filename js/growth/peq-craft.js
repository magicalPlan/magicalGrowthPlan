/* 네로의 작업실 › 사역마 장비 제작.
   표: data/pet-eq.js (PET_EQ · PET_EQ_NEED). 인스턴스 C.peq. 화면 #gscbox.
   밤하늘천(ncloth)은 공방 RCP r_ncloth(마수의 파편 10). */
let peqCraftSel = null, peqCraftLast = null;

function peqMatNm(id) {
  try {
    if (typeof matNm === "function") return matNm(id);
  } catch (e) {}
  try {
    if (typeof MATM !== "undefined" && MATM[id]) return MATM[id][1];
  } catch (e) {}
  try {
    const x = typeof ITM !== "undefined" && ITM.find(t => t[0] === id);
    if (x) return x[1];
  } catch (e) {}
  return id;
}
function peqMatIc(id, cls) {
  try {
    if (typeof itIc === "function") {
      const ic = itIc(id, cls || "sm");
      if (ic) return ic;
    }
  } catch (e) {}
  const m = typeof MATM !== "undefined" && MATM[id];
  return elT("span", "cf-ic", (m && m[2]) || "·");
}
/* tint 를 넘기면 색·채도 필터. 제작 선택·미리보기는 tint 없이 기본색. */
function peqEqIcon(bc, hue, sat, cls) {
  const d = typeof PET_EQ !== "undefined" && PET_EQ[bc];
  const src = typeof peqImgSrc === "function" ? peqImgSrc(bc) : "";
  let el;
  if (src) {
    el = document.createElement("img");
    el.src = src;
    el.alt = (d && d.nm) || "";
    el.decoding = "async";
    el.className = "peq-ic" + (cls ? " " + cls : "");
  } else {
    el = elT("span", "peq-ic" + (cls ? " " + cls : ""), (d && d.icon) || "◆");
  }
  if (hue != null && sat != null && typeof peqTintStyle === "function") el.style.cssText = peqTintStyle(hue, sat);
  return el;
}

function drawPeqCraft() {
  const box = $("#gscbox");
  if (!box || typeof PET_EQ === "undefined") return;
  const order = typeof PET_EQ_ORDER !== "undefined" ? PET_EQ_ORDER : Object.keys(PET_EQ);
  if (!peqCraftSel || !PET_EQ[peqCraftSel]) peqCraftSel = order[0] || null;
  box.innerHTML = "";

  const row = elT("div", "peq-craft-row");
  row.setAttribute("role", "listbox");
  row.setAttribute("aria-label", "사역마 장비 종류");
  order.forEach(bc => {
    const d = PET_EQ[bc];
    if (!d) return;
    const b = document.createElement("button");
    b.type = "button";
    b.className = "peq-craft-tile" + (peqCraftSel === bc ? " on" : "");
    b.setAttribute("role", "option");
    b.setAttribute("aria-selected", peqCraftSel === bc ? "true" : "false");
    b.setAttribute("aria-label", d.nm);
    b.appendChild(peqEqIcon(bc));
    b.onclick = () => {
      peqCraftSel = bc;
      peqCraftLast = null;
      drawPeqCraft();
    };
    row.appendChild(b);
  });
  box.appendChild(row);

  if (!peqCraftSel || !PET_EQ[peqCraftSel]) return;
  const d = PET_EQ[peqCraftSel];
  const panel = elT("div", "peq-craft-panel");

  const top = elT("div", "peq-craft-top");
  const head = elT("div", "peq-craft-head");
  head.appendChild(peqEqIcon(peqCraftSel, undefined, undefined, "lg"));
  head.appendChild(elT("b", "peq-craft-nm", d.nm));
  top.appendChild(head);
  panel.appendChild(top);

  panel.appendChild(elT("p", "peq-craft-desc", d.desc || ""));
  if (d.lab) panel.appendChild(elT("p", "peq-craft-lab", d.lab + " · +" + (typeof peqFmt === "function" ? peqFmt(typeof peqBaseRaw === "function" ? peqBaseRaw(peqCraftSel, 0) : d.a, d.unit, d.eff) : d.a) + " (+0강)"));

  const need = elT("div", "peq-craft-need");
  need.appendChild(elT("div", "peq-craft-need-h", "재료"));
  const needMap = typeof PET_EQ_NEED !== "undefined" ? PET_EQ_NEED : {};
  Object.keys(needMap).forEach(id => {
    const n = needMap[id], have = typeof peqHave === "function" ? peqHave(id) : 0, ok = have >= n;
    const s = elT("span", "peq-craft-mat " + (ok ? "ok" : "no"));
    s.appendChild(peqMatIc(id, "xs"));
    s.appendChild(document.createTextNode(peqMatNm(id) + " " + have + "/" + n));
    need.appendChild(s);
  });
  need.appendChild(elT("p", "hint peq-craft-hint", "밤하늘천은 마을 › 제작에서 마수의 파편 10개로 만든다. (하루 "+(typeof NCLOTH_DAY_MAX==="number"?NCLOTH_DAY_MAX:3)+"개)"));
  panel.appendChild(need);

  const can = typeof peqCanCraft === "function" && peqCanCraft();
  const go = elT("button", "btn peq-craft-go", "제작하기");
  go.type = "button";
  go.disabled = !can;
  go.onclick = () => peqDoCraft(peqCraftSel);
  panel.appendChild(go);
  box.appendChild(panel);

  if (peqCraftLast && peqCraftLast.bc === peqCraftSel) box.appendChild(peqCraftResultEl(peqCraftLast));
}

function peqCraftResultEl(inst) {
  const d = PET_EQ[inst.bc] || {};
  const wrap = elT("div", "peq-craft-result");
  wrap.appendChild(elT("div", "peq-craft-result-h", "제작 결과"));
  const card = elT("div", "peq-craft-result-card");
  card.appendChild(peqEqIcon(inst.bc, inst.hue, inst.sat, "lg"));
  const tx = elT("div", "peq-craft-result-tx");
  tx.appendChild(elT("b", null, d.nm || inst.bc));
  if (d.lab) tx.appendChild(elT("small", null, typeof peqBaseTxt === "function" ? peqBaseTxt(inst.bc, 0) : d.lab));
  card.appendChild(tx);
  wrap.appendChild(card);
  return wrap;
}

function peqDoCraft(bc) {
  if (!C || !bc || !PET_EQ[bc] || typeof PET_EQ_NEED === "undefined") return;
  if (typeof peqCanCraft !== "function" || !peqCanCraft()) {
    if (typeof toast === "function") toast("재료가 부족하다.");
    drawPeqCraft();
    return;
  }
  const tint = typeof peqRollTint === "function" ? peqRollTint() : {hue: 0, sat: 1};
  const inst = typeof peqMake === "function" ? peqMake(bc, tint.hue, tint.sat) : null;
  if (!inst || !inst.id) return;

  C.inv = C.inv || {};
  C.peq = C.peq && typeof C.peq === "object" ? C.peq : {};
  const fields = {};
  Object.keys(PET_EQ_NEED).forEach(id => {
    const n = PET_EQ_NEED[id];
    C.inv[id] = Math.max(0, peqHave(id) - n);
    fields["inv/" + id] = C.inv[id];
  });
  C.peq[inst.id] = inst;
  fields["peq/" + inst.id] = inst;
  C.stats = C.stats || {};
  C.stats.peqCraft = (Number(C.stats.peqCraft) || 0) + 1;
  fields["stats/peqCraft"] = C.stats.peqCraft;
  try {
    if (typeof dexAdd === "function" && dexAdd("peq", bc)) fields["dex/peq/" + bc] = C.dex.peq[bc];
  } catch (e) {}

  peqCraftLast = inst;
  if (typeof apiAccountWrite === "function") apiAccountWrite(fields).catch(() => { try { save(); } catch (e) {} });
  else if (typeof save === "function") save();
  try { if (typeof titleState === "function") titleState(); } catch (e) {}
  drawPeqCraft();
  if (typeof toast === "function") toast((PET_EQ[bc].nm || "장비") + "을(를) 만들었다.");
}

/* 가방 › 사역마 장비 (#bgpeq). 착용/강화는 네로 작업실. */
function drawBagEq() {
  const box = $("#bgpeq"), hint = $("#bgpeqh");
  if (!box) return;
  box.innerHTML = "";
  const map = C && C.peq && typeof C.peq === "object" ? C.peq : {};
  const list = Object.keys(map).map(k => map[k]).filter(e => e && e.id && e.bc);
  list.sort((a, b) => (Number(b.ts) || 0) - (Number(a.ts) || 0));
  if (hint) hint.textContent = list.length
    ? "소중한 사역마에게 입힐 장비들. (보유 " + list.length + ")"
    : "소중한 사역마에게 입힐 장비들.";
  if (!list.length) {
    box.appendChild(elT("p", "hint bag-peq-empty", "가진 사역마 장비가 없다. 성장 기록 › 네로의 작업실에서 만들 수 있다."));
    return;
  }
  const grid = elT("div", "bag-peq-grid");
  list.forEach(inst => {
    const d = typeof PET_EQ !== "undefined" && PET_EQ[inst.bc];
    const en = typeof peqEnClamp === "function" ? peqEnClamp(inst.en) : Math.max(0, Math.floor(Number(inst.en) || 0));
    const worn = typeof peqWornBy === "function" ? peqWornBy(inst.id, C.pets) : null;
    const nm = (d && d.nm) || inst.bc;
    const tip = [nm + (en ? " +" + en : ""),
      typeof peqBaseTxt === "function" ? peqBaseTxt(inst.bc, en) : (d && d.lab) || "",
      inst.ss && typeof peqSsTxt === "function" ? peqSsTxt(inst.ss, en) : "",
      worn ? "착용: " + (worn.nm || worn.sp || "사역마") : "미착용"
    ].filter(Boolean).join("\n");
    const cell = document.createElement("button");
    cell.type = "button";
    cell.className = "bag-peq-cell" + (worn ? " worn" : "");
    cell.title = tip;
    cell.setAttribute("aria-label", tip.replace(/\n/g, ", "));
    const ic = peqEqIcon(inst.bc, inst.hue, inst.sat);
    if (ic) cell.appendChild(ic);
    cell.appendChild(elT("span", "bag-peq-en", "+" + en));
    cell.onclick = () => peqItemDialog(inst, cell);
    grid.appendChild(cell);
  });
  box.appendChild(grid);
}

/* 공용 itemDialog 로 사역마 장비 설명. */
function peqItemDialog(inst, from) {
  if (!inst || typeof itemDialogOpen !== "function") return;
  const d = typeof PET_EQ !== "undefined" && PET_EQ[inst.bc];
  const en = typeof peqEnClamp === "function" ? peqEnClamp(inst.en) : Math.max(0, Math.floor(Number(inst.en) || 0));
  const worn = typeof peqWornBy === "function" ? peqWornBy(inst.id, C && C.pets) : null;
  const stats = [];
  if (typeof peqBaseTxt === "function") stats.push(peqBaseTxt(inst.bc, en));
  else if (d && d.lab) stats.push(d.lab + (en ? " (+" + en + ")" : ""));
  if (inst.ss && typeof peqSsTxt === "function") stats.push(peqSsTxt(inst.ss, en));
  else if (en < (typeof PET_EQ_SS_LV === "number" ? PET_EQ_SS_LV : 5)) stats.push("특수 스탯: +" + (typeof PET_EQ_SS_LV === "number" ? PET_EQ_SS_LV : 5) + " 강화 시 해금");
  if (worn) stats.push("착용 중: " + (worn.nm || worn.sp || "사역마"));
  const ic = peqEqIcon(inst.bc, inst.hue, inst.sat, "lg");
  itemDialogOpen({
    img: ic || "",
    emoji: (d && d.icon) || "◆",
    name: (d && d.nm) || inst.bc,
    en: en,
    desc: (d && d.desc) || "",
    stats: stats.join("\n"),
    how: "성장 기록 › 네로의 작업실에서 제작한다."
  }, from);
}
