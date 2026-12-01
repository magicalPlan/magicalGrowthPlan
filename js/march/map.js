/* 매지컬 마치 지도. js/march.js 다음에 불러야 한다(xInfo·xLs·xJoin 등을 쓴다).
   화면 틀: html/march/map.html · 좌표: data/march/map.js(XMAP) · 모양: css/march/map.css.

   하는 일
   · 지도 그림(바탕·길·마을·출정지·심연)은 처음 한 번만 그린다(xmapBuild).
   · 1초마다, 매지컬 마치 화면이 보이고 지도가 펼쳐져 있을 때만 '이번 묶음에 열린 출정'을 계산해
     해당 지역에 빛(.open)과 별 표시를 붙인다(xmapPaint). 계산은 xInfo 시드 식이라 서버 통신이 없다.
   · 마을·출정지·심연을 누르면 #xmap-card 에 그곳으로 가는 이번 출정을 보여 준다. 참가·취소·나가기는
     정기 출정 목록과 똑같이 xJoin·xLeave·xQuit 를 부른다. 이번 묶음에 없으면 다음에 열리는 시각을 알려 준다.
   · 참가 인원은 목록이 이미 받아 둔 자리(xFace)만 쓴다. 지도 때문에 새로 구독하거나 읽지 않는다. */
{
 const NS = "http://www.w3.org/2000/svg";
 const R = d => d * Math.PI / 180;
 const P = (x, y, a, r) => [x + Math.cos(R(a)) * r, y + Math.sin(R(a)) * r];
 const esc = t => String(t).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
 const star = (x, y, r, cls) => `<path class="${cls}" d="M${x} ${y - r}L${x + r * .28} ${y - r * .28}L${x + r} ${y}L${x + r * .28} ${y + r * .28}L${x} ${y + r}L${x - r * .28} ${y + r * .28}L${x - r} ${y}L${x - r * .28} ${y - r * .28}Z"/>`;
 const lab = (x, y, t, cls) => `<text class="${cls}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="middle">${esc(t)}</text>`;

 let built = false, pick = "", lastKey = "", pos = {};   // pos: 노드 키 → [x, y]

 /* 출정 하나가 지도 어느 칸인지. 일반: "s:마을:지명번호", 심연: "a:번호". */
 function keyOf(x) {
  if (x.d === 4) { const i = ABYSS_PL.indexOf(x.nm); return "a:" + (i < 0 ? 0 : i) }
  const vn = (VL[x.v] || {}).n || "", pl = x.nm.slice(vn.length + 1);
  return "s:" + x.v + ":" + XPL.indexOf(pl)
 }
 /* 칸 키가 고른 영역(pick)에 들어가는지. 마을 "v:A" 는 그 마을의 모든 출정지, "ab" 는 심연 전체. */
 function inPick(k, p) {
  if (!p) return false;
  if (p === "ab") return k.startsWith("a:");
  if (p.startsWith("v:")) return k.startsWith("s:" + p.slice(2) + ":");
  return k === p
 }
 function pickName(p) {
  if (p === "ab") return "심연";
  if (p.startsWith("v:")) return VL[p.slice(2)].n + " 일대";
  if (p.startsWith("a:")) return ABYSS_PL[+p.slice(2)] || "심연";
  const [, v, i] = p.split(":"); return VL[v].n + " " + (XPL[+i] || "")
 }

 /* ───── 그림: 처음 한 번 ───── */
 function xmapBuild() {
  const svg = $("#xmap-svg"); if (!svg || typeof XMAP === "undefined" || typeof XPL === "undefined") return false;
  const M = XMAP, V = M.v, AB = M.abyss;
  let g = "", s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  g += `<defs><pattern id="xmap-grid" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M40 0H0V40" class="xm-gridl"/></pattern>
<radialGradient id="xmap-pit"><stop offset="0" stop-color="#000"/><stop offset=".55" class="xm-pit-mid"/><stop offset="1" class="xm-pit-out" stop-opacity="0"/></radialGradient>
<radialGradient id="xmap-glow"><stop offset="0" class="xm-glow-in" stop-opacity=".35"/><stop offset="1" class="xm-glow-in" stop-opacity="0"/></radialGradient></defs>`;
  g += `<rect class="xm-paper" x="0" y="0" width="1000" height="1000" rx="18"/><rect x="18" y="18" width="964" height="964" rx="16" fill="url(#xmap-grid)"/>`;
  for (let i = 0; i < 70; i++) g += `<circle class="xm-star" cx="${(30 + rnd() * 940).toFixed(1)}" cy="${(30 + rnd() * 940).toFixed(1)}" r="${(rnd() * 1.4 + .4).toFixed(2)}" opacity="${(.15 + rnd() * .35).toFixed(2)}"/>`;
  /* 지형: 북서 산맥(C 요새), 서쪽 바다(A 항구), 북동 숲(B 치유의 숲), 남쪽 균열(심연) */
  for (let i = 0; i < 5; i++) { const x = 70 + i * 52, y = 60 + (i % 2) * 16; g += `<path class="xm-mt" d="M${x - 34} ${y + 46}L${x} ${y}L${x + 34} ${y + 46}"/>` }
  g += `<path class="xm-sea" d="M18 120C90 200 70 330 110 430S70 640 120 760S60 900 18 960V18Z"/>`;
  for (let i = 0; i < 9; i++) { const y = 150 + i * 85; g += `<path class="xm-wave" d="M${30 + (i % 2) * 14} ${y}q10-7 20 0t20 0"/>` }
  for (let i = 0; i < 14; i++) g += `<circle class="xm-tree" cx="${(730 + rnd() * 220).toFixed(1)}" cy="${(95 + rnd() * 120).toFixed(1)}" r="${(12 + rnd() * 10).toFixed(1)}"/>`;
  g += `<path class="xm-crack" d="M330 965l18-28-14-18 22-30-16-22"/><path class="xm-crack" d="M680 962l-16-26 14-20-20-28"/>`;
  g += `<circle class="xm-dhalo" cx="${V.D.x}" cy="${V.D.y}" r="70"/>`;
  /* 심연 구덩이와 소용돌이 */
  g += `<circle cx="${AB.x}" cy="${AB.y}" r="${AB.r + 10}" fill="url(#xmap-pit)"/><g class="xm-spin" style="transform-origin:${AB.x}px ${AB.y}px">`;
  for (let i = 0; i < 4; i++) g += `<path class="xm-swirl" d="${[...Array(40)].map((_, j) => { const t = j / 39, [x, y] = P(AB.x, AB.y, i * 90 + t * 300, (AB.r - 8) - t * (AB.r - 26)); return (j ? "L" : "M") + x.toFixed(1) + " " + y.toFixed(1) }).join("")}"/>`;
  g += `</g>`;
  /* 길: 삼각형, 곧은 길, 심연 가장자리 점선 */
  const T = M.tri.map(k => V[k]);
  g += `<path class="xm-road tri" d="M${T.map(v => v.x + " " + v.y).join("L")}Z"/>`;
  M.spoke.forEach(([a, b]) => g += `<path class="xm-road" d="M${V[a].x} ${V[a].y}L${V[b].x} ${V[b].y}"/>`);
  M.rim.forEach(k => { const v = V[k], a = Math.atan2(v.y - AB.y, v.x - AB.x); g += `<path class="xm-rimroad" d="M${(v.x - Math.cos(a) * 30).toFixed(1)} ${(v.y - Math.sin(a) * 30).toFixed(1)}L${(AB.x + Math.cos(a) * AB.r).toFixed(1)} ${(AB.y + Math.sin(a) * AB.r).toFixed(1)}"/>` });
  g += `<circle class="xm-rim" cx="${AB.x}" cy="${AB.y}" r="${AB.r}"/>`;
  const AP = AB.nodes.map(([dx, dy]) => [AB.x + dx, AB.y + dy]);
  g += `<path class="xm-abpath" d="M${AP.map(p => p.join(" ")).join("L")}"/>`;
  /* 심연 전체를 누르는 칸(구덩이). 지점보다 먼저 그려 지점 클릭이 이긴다. */
  g += `<circle class="xm-hit" data-k="ab" cx="${AB.x}" cy="${AB.y}" r="${AB.r}" tabindex="0" role="button" aria-label="심연 전체 보기"/>`;
  pos = {};
  /* 마을과 출정지 */
  Object.keys(V).forEach(k => {
   const v = V[k], F = M.fan[k]; if (!F) return;
   XPL.forEach((nm, i) => {
    const f = F.p[i]; if (!f) return;
    const [x, y] = P(v.x, v.y, F.abs ? f[0] : v.a + f[0], f[1]), key = "s:" + k + ":" + i;
    pos[key] = [x, y];
    g += `<path class="xm-twig v${k}" d="M${v.x} ${v.y}L${x.toFixed(1)} ${y.toFixed(1)}"/>`;
    g += `<g class="xm-n xm-site v${k}" data-k="${key}" tabindex="0" role="button" data-l="${esc(VL[k].n + " " + nm)}" aria-label="${esc(VL[k].n + " " + nm)}">
<circle class="xm-hit" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="18"/><circle class="xm-ring" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="13"/>
<rect class="xm-dia" x="${(x - 6).toFixed(1)}" y="${(y - 6).toFixed(1)}" width="12" height="12" transform="rotate(45 ${x.toFixed(1)} ${y.toFixed(1)})"/>${lab(x, y + 21, nm, "xm-lab")}<text class="xm-badge" x="${x.toFixed(1)}" y="${(y - 12).toFixed(1)}" text-anchor="middle"></text></g>`
   });
  });
  Object.keys(V).forEach(k => {
   const v = V[k];
   g += `<g class="xm-n xm-hub v${k}" data-k="v:${k}" tabindex="0" role="button" data-l="${esc(VL[k].n)} 일대 보기" aria-label="${esc(VL[k].n)} 일대 보기">
<circle cx="${v.x}" cy="${v.y}" r="46" fill="url(#xmap-glow)"/><circle class="xm-hub-c" cx="${v.x}" cy="${v.y}" r="27"/>${star(v.x, v.y, 15, "xm-hub-s")}
${lab(v.x, v.y + 48, VL[k].n, "xm-hub-l")}${lab(v.x, v.y + 65, v.t || "", "xm-hub-t")}</g>`
  });
  /* 심연 지점 */
  ABYSS_PL.forEach((nm, i) => {
   const p = AP[i]; if (!p) return; const [x, y] = p, r = 13 - i * 1.2, key = "a:" + i, short = nm.replace("심연 · ", "");
   pos[key] = [x, y];
   g += `<g class="xm-n xm-ab" data-k="${key}" tabindex="0" role="button" data-l="${esc(nm)}" aria-label="${esc(nm)}"><circle class="xm-hit" cx="${x}" cy="${y}" r="18"/><circle class="xm-ring" cx="${x}" cy="${y}" r="${r + 7}"/><circle class="xm-ab-c" cx="${x}" cy="${y}" r="${r}"/>${star(x, y, r * .6, "xm-ab-s")}`;
   g += i === 0 ? `<text class="xm-ab-l" x="${x + r + 8}" y="${y + 5}">${esc(nm)}</text>` : lab(x, y + r + 19, short, "xm-ab-l");
   g += `<text class="xm-badge" x="${x}" y="${y - r - 6}" text-anchor="middle"></text></g>`
  });
  g += lab(AB.x, AB.y + AB.r + 30, "심연", "xm-ab-title") + lab(AB.x, AB.y + AB.r + 47, "★★★★ · 전투력 " + (typeof ABYSS_MIN === "number" ? ABYSS_MIN : 450) + " 이상", "xm-hub-t");
  /* 나침반·표제·테 */
  const cx = 500, cy = 880;
  g += `<circle class="xm-comp-r" cx="${cx}" cy="${cy}" r="34"/>` + star(cx, cy, 30, "xm-comp") + star(cx, cy, 14, "xm-comp-in");
  g += lab(cx, cy - 42, "북", "xm-dir") + lab(cx, cy + 54, "남", "xm-dir") + lab(cx - 50, cy + 4, "서", "xm-dir") + lab(cx + 50, cy + 4, "동", "xm-dir");
  g += `<text class="xm-name" x="958" y="52" text-anchor="end">매지컬 마치 전도</text>`;
  g += `<rect class="xm-frame" x="10" y="10" width="980" height="980" rx="18"/><rect class="xm-frame2" x="18" y="18" width="964" height="964" rx="14"/>`;
  svg.innerHTML = g;
  svg.addEventListener("click", ev => { const n = ev.target.closest("[data-k]"); if (n) xmapPick(n.getAttribute("data-k")) });
  svg.addEventListener("keydown", ev => { if (ev.key !== "Enter" && ev.key !== " ") return; const n = ev.target.closest("[data-k]"); if (n) { ev.preventDefault(); xmapPick(n.getAttribute("data-k")) } });
  built = true; return true
 }

 /* ───── 이번 묶음 표시: 계산만, 통신 없음 ───── */
 function nowList() {
  if (typeof xLs !== "function" || typeof xInfo !== "function") return { ls: 0, list: [] };
  const ls = xLs(), list = [];
  for (let i = 0; i < XN; i++) { const x = xInfo(ls, i); list.push({ x, k: keyOf(x) }) }
  return { ls, list }
 }
 function xmapPaint() {
  const svg = $("#xmap-svg"); if (!svg || !built) return;
  const { list } = nowList(), open = {}, mine = C && C.mj ? C.mj.id : "";
  list.forEach(({ x, k }) => { (open[k] = open[k] || []).push(x) });
  svg.querySelectorAll(".xm-n").forEach(n => {
   const k = n.getAttribute("data-k"), xs = k.startsWith("v:") ? [] : (open[k] || []);
   const on = k.startsWith("v:") ? list.some(o => inPick(o.k, k)) : xs.length > 0;
   const me = k.startsWith("v:") ? list.some(o => inPick(o.k, k) && o.x.id === mine) : xs.some(x => x.id === mine);
   n.classList.toggle("open", on); n.classList.toggle("mine", me); n.classList.toggle("sel", k === pick);
   const b = n.querySelector(".xm-badge");
   if (b) b.textContent = xs.length ? xs.map(x => "★".repeat(x.d)).join(" ") : "";
   const base = n.getAttribute("data-l") || "";
   n.setAttribute("aria-label", base + (on ? " · 이번 출정 열림" : "") + (me ? " · 참가 중" : ""))
  });
  const hit = svg.querySelector(".xm-hit[data-k=ab]"); if (hit) hit.classList.toggle("sel", pick === "ab");
  if (pick) xmapCard()
 }

 /* ───── 카드: 고른 곳의 이번 출정 ───── */
 function btnFor(x, ls) {
  /* 정기 출정 목록(drawX)과 같은 판단. */
  const now = xNow(), mj = C.mj, m = xFace(x), ids = xParty(x, m), onSrv = ids.includes(UID) && (!mj || mj.id === x.id);
  const inI = !!(mj && mj.id === x.id) || onSrv, full = ids.length >= XMAX && !inI, lock = !!mj && !inI && mj.s !== ls;
  const weak = x.d === 4 && pw() < ABYSS_MIN && !inI, quit = inI && xQuitOpen(x), late = now >= x.close;
  const b = elT("button", inI ? "chip" : "btn xmap-go", quit ? "나가기" : inI ? (late ? "마감" : "참가 취소") : full ? "정원 마감" : lock ? "참가 불가" : weak ? "전투력 부족" : mj ? "이쪽으로 변경" : "참가");
  b.type = "button"; b.disabled = quit ? false : inI ? late : full || lock || weak;
  b.onclick = () => { if (quit) { xQuit(); return } if (inI) { if (late) return; if (!(C.mj && C.mj.id === x.id)) C.mj = { id: x.id, s: x.s, i: x.i, T0: x.T0 }; xLeave() } else xJoin(ls, x.i); setTimeout(xmapPaint, 50) };
  return { b, ids, m, inI }
 }
 function xmapCard() {
  const card = $("#xmap-card"); if (!card) return;
  if (!pick || !C) { card.hidden = true; card.innerHTML = ""; return }
  const { ls, list } = nowList(), hits = list.filter(o => inPick(o.k, pick)).map(o => o.x);
  card.hidden = false; card.innerHTML = "";
  const hd = elT("div", "xmap-card-h");
  hd.append(elT("b", "", pickName(pick)), (() => { const c = elT("button", "chip xmap-x", "닫기"); c.type = "button"; c.onclick = () => { pick = ""; xmapCard(); xmapPaint() }; return c })());
  card.appendChild(hd);
  if (typeof XON === "function" && !XON()) { card.appendChild(elT("p", "hint", "서버에 연결되어야 정기 출정에 참가할 수 있다.")); return }
  if (hits.length) {
   card.appendChild(elT("p", "hint xmap-cd", typeof xCdTxt === "function" ? xCdTxt() : ""));
   hits.forEach(x => {
    const { b, ids, m, inI } = btnFor(x, ls), w = elT("div", "xm xmap-row" + (inI ? " on" : "") + (x.d === 4 ? " abyss" : "")), cp = elT("div", "xm-copy");
    cp.append(typeof xTitle === "function" ? xTitle(x) : elT("b", "", x.nm), elT("small", "", XDF[x.d].n + (x.d === 4 ? " · 보상 2배" : "") + " · 전투 " + x.total + "번 · " + xWho(ids, m)));
    w.append(cp, b); card.appendChild(w)
   });
   return
  }
  /* 이번 묶음에는 없다: 앞으로 열리는 묶음을 찾아 알려 준다(계산만). */
  let nx = null;
  for (let s = ls + 1; s <= ls + (XMAP.ahead || 12) && !nx; s++) for (let i = 0; i < XN; i++) { const x = xInfo(s, i); if (inPick(keyOf(x), pick)) { nx = x; break } }
  card.appendChild(elT("p", "hint", "이번 출정 묶음에는 이곳으로 가는 출정이 없다." + (nx ? " 다음에는 " + xHM(nx.T0) + " 출발 묶음에 " + nx.nm + "(" + XDF[nx.d].n + ") 출정이 열린다." : " 1시간 안에는 열리지 않는다.")))
 }
 function xmapPick(k) { pick = pick === k ? "" : k; xmapPaint(); xmapCard(); if (pick) { const c = $("#xmap-card"); if (c && c.scrollIntoView) c.scrollIntoView({ block: "nearest", behavior: "smooth" }) } }

 /* ───── 접기·갱신 ───── */
 function xmapOpen() { const b = $("#xmap-body"); return !!(b && !b.hidden && $("#v-rooms") && !$("#v-rooms").hidden) }
 function xmapFold(open) {
  const t = $("#xmap-tog"), b = $("#xmap-body"); if (!t || !b) return;
  b.hidden = !open; t.textContent = open ? "접기 ▲" : "펼치기 ▼"; t.setAttribute("aria-expanded", open ? "true" : "false");
  try { localStorage.setItem("mgr_xmapopen", open ? "1" : "0") } catch (e) {}
  if (open) { lastKey = ""; xmapTick() }
 }
 function xmapTick() {
  if (!xmapOpen() || !C) return;
  if (!built) { if (!xmapBuild()) return; const sc = $("#xmap-body .xmap-scroll"); if (sc && sc.scrollWidth > sc.clientWidth) sc.scrollLeft = (sc.scrollWidth - sc.clientWidth) / 2 }
  const key = (typeof xLs === "function" ? xLs() : 0) + "|" + (C.mj ? C.mj.id + (C.mj.pend ? "p" : "") : "") + "|" + (typeof xSig === "function" ? xSig() : "") + "|" + pick;
  if (key === lastKey) return; lastKey = key; xmapPaint(); if (!pick) xmapCard()
 }
 if ($("#xmap-tog")) {
  $("#xmap-tog").onclick = () => xmapFold($("#xmap-body").hidden);
  let v = "1"; try { v = localStorage.getItem("mgr_xmapopen") || "1" } catch (e) {}
  if (v === "0") xmapFold(false)
 }
 setInterval(xmapTick, 1000);
 window.xmapTick = xmapTick
}
