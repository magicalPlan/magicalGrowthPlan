/* 공용 아이템 설명 dialog.
   html/common/item-dialog/sheet.html · css/common/item-dialog.css
   열기: itemDialogOpen({ img, emoji, name, en, desc, stats, how }, from?)
   · img: 이미지 URL 또는 <img>/노드. emoji: img 없을 때 이모지/문자.
   · name, en(강화, 있으면 +n), desc, stats(성능), how(획득).
   닫기: 바깥(scrim)·X·Escape. */
(function () {
  let lastFocus = null;

  function panel() {
    return document.getElementById("itdo");
  }
  function clearNode(el) {
    if (!el) return;
    while (el.firstChild) el.removeChild(el.firstChild);
  }
  function setText(el, t) {
    if (!el) return;
    el.textContent = t == null ? "" : String(t);
  }
  function appendVisual(host, opts) {
    clearNode(host);
    if (!host) return;
    const img = opts && opts.img;
    if (img && typeof img === "object" && img.nodeType === 1) {
      host.appendChild(img);
      return;
    }
    if (typeof img === "string" && img) {
      const i = document.createElement("img");
      i.src = img;
      i.alt = "";
      i.decoding = "async";
      host.appendChild(i);
      return;
    }
    const emoji = opts && opts.emoji;
    if (emoji && typeof emoji === "object" && emoji.nodeType === 1) {
      host.appendChild(emoji);
      return;
    }
    if (emoji != null && String(emoji)) {
      host.textContent = String(emoji);
      return;
    }
    host.textContent = "·";
  }
  function fillBlock(sec, bodyEl, val, asHtml) {
    if (!sec) return;
    const empty = val == null || val === "";
    sec.hidden = !!empty;
    if (empty) {
      if (bodyEl) clearNode(bodyEl);
      return;
    }
    if (!bodyEl) return;
    clearNode(bodyEl);
    if (val && typeof val === "object" && val.nodeType === 1) {
      bodyEl.appendChild(val);
      return;
    }
    if (asHtml && typeof val === "string") {
      bodyEl.innerHTML = val;
      return;
    }
    bodyEl.textContent = String(val);
  }

  function itemDialogClose() {
    const o = panel();
    if (!o || o.hidden) return;
    o.hidden = true;
    if (lastFocus && typeof lastFocus.focus === "function") {
      try { lastFocus.focus({ preventScroll: true }); } catch (e) {}
    }
    lastFocus = null;
  }

  /* opts: { img, emoji, name, en, desc, stats, how, statsLabel?, howLabel? }
     en: 강화 단계(숫자/문자열). 없으면(null/undefined/"") +n 숨김. 0 도 표시. */
  function itemDialogOpen(opts, from) {
    const o = panel();
    if (!o) return;
    opts = opts || {};
    lastFocus = from || document.activeElement;

    appendVisual(document.getElementById("itdic"), opts);
    setText(document.getElementById("itdn"), opts.name || "");
    const enEl = document.getElementById("itden");
    if (enEl) {
      const hasEn = opts.en != null && opts.en !== "";
      enEl.hidden = !hasEn;
      if (hasEn) {
        const n = Math.floor(Number(opts.en));
        enEl.textContent = "+" + (Number.isFinite(n) ? n : String(opts.en).replace(/^\+/, ""));
      } else enEl.textContent = "";
    }
    setText(document.getElementById("itdd"), opts.desc || "");

    const st = document.getElementById("itdst");
    if (st) {
      clearNode(st);
      const empty = opts.stats == null || opts.stats === "";
      st.hidden = !!empty;
      if (!empty) {
        const h = document.createElement("h3");
        h.className = "item-dialog-stats-h";
        h.textContent = opts.statsLabel || "성능";
        const b = document.createElement("div");
        b.className = "item-dialog-stats-b";
        if (opts.stats && typeof opts.stats === "object" && opts.stats.nodeType === 1) b.appendChild(opts.stats);
        else b.textContent = String(opts.stats);
        st.append(h, b);
      }
    }

    const how = document.getElementById("itdhow");
    const howH = how && how.querySelector(".item-dialog-how-h");
    if (howH) howH.textContent = opts.howLabel || "획득";
    fillBlock(how, document.getElementById("itdhowb"), opts.how);

    const scroll = o.querySelector(".item-dialog-scroll");
    if (scroll) scroll.scrollTop = 0;
    o.hidden = false;
    const x = document.getElementById("itdx");
    if (x) x.focus({ preventScroll: true });
  }

  window.itemDialogOpen = itemDialogOpen;
  window.itemDialogClose = itemDialogClose;

  document.addEventListener("keydown", e => {
    if (e.key !== "Escape") return;
    const o = panel();
    if (o && !o.hidden) {
      e.preventDefault();
      itemDialogClose();
    }
  });

  function bind() {
    const s = document.getElementById("itds");
    const x = document.getElementById("itdx");
    if (s) s.onclick = () => itemDialogClose();
    if (x) x.onclick = () => itemDialogClose();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bind);
  else bind();
})();
