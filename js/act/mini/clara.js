/* 특별 의뢰 › 클라라의 무도회 (4줄 리듬게임, 방향키).
   목록: data/act/special-list.js 의 {id:"clara", cat:"mini"} · 데이터: data/act/mini/clara.js(CLARA) · 모양: css/act/clara.css
   이 파일은 미니게임 화면(#v-mini)에 들어온 뒤에만 js/act/special.js 의 spMiniLoad 가 불러온다.
   SP_MINI.clara = {mount(root,g), stop()} 를 등록한다. 화면을 떠나면 special.js 의 spMiniStop() → stop().

   ── 규칙 ───────────────────────────────────────────────
   · 노래와 난이도를 고르고 시작하면, 위에서 내려오는 화살표가 판정선에 닿을 때 같은 방향키(←↓↑→)를 누른다.
     휴대폰은 판 아래 네 버튼을 누른다.
   · 판정: PERFECT · GREAT · GOOD · MISS (폭은 CLARA.judge). 점수 비율로 S~D 등급.
   · 시간은 노래의 재생 위치(audio.currentTime)를 기준으로 재고, 그 사이는 화면 시계로 메운다(clock).
     노래 시작 전 lead 초 동안은 화면 시계로만 세고, 0초가 되는 순간 노래를 튼다.
   · 소리는 <audio> 로 튼다(나루의 자산 주소가 다른 서버로 넘어가도 재생되도록. fetch·Web Audio 는 쓰지 않는다).
     음량은 설정 화면의 음량(volGet)을 따른다.
   · 서버 통신은 없다. 음악 파일(정적 파일)만 '시작'을 누른 뒤 받는다. 기록은 저장하지 않는다.
   · 게임 중 화면을 떠나거나 탭을 숨기면 그 판은 멈추고 버린다.
   ─────────────────────────────────────────────────────── */
var SP_MINI = window.SP_MINI || (window.SP_MINI = {});
(() => {
 const CSS_VER = "1.0.0.1";
 function ensureCss() {
  if (document.getElementById("clara-css")) return;
  const l = document.createElement("link");
  l.id = "clara-css"; l.rel = "stylesheet";
  const base = typeof includeRoot === "function" ? includeRoot("/css/act/clara.css") : "/css/act/clara.css";
  l.href = base + "?v=" + encodeURIComponent(CSS_VER + (typeof APP_VER === "string" ? "." + APP_VER : ""));
  document.head.appendChild(l);
 }
 ensureCss();

 const D = () => (typeof CLARA !== "undefined" && CLARA) ? CLARA : { judge: { perfect: .05, great: .1, good: .15 }, score: { perfect: 1000, great: 700, good: 300, miss: 0 }, rank: [[0, "D"]], speed: { opts: [1.5], def: 1.5 }, lead: 2, keys: { ArrowLeft: 0, ArrowDown: 1, ArrowUp: 2, ArrowRight: 3 }, songs: [] };
 const LANE_NM = ["←", "↓", "↑", "→"];
 const LANE_CLS = ["l0", "l1", "l2", "l3"];
 const path = p => typeof includeRoot === "function" ? includeRoot(p) : p;
 const el = (t, c, x) => typeof elT === "function" ? elT(t, c, x) : Object.assign(document.createElement(t), { className: c || "", textContent: x == null ? "" : x });

 let root = null, st = null, gameId = "clara";
 const auds = {};                          // 노래 id → <audio>(한 번 만들어 다시 쓴다)
 let pickSong = "", pickDiff = "normal", speed = 0;

 /* ───── 고르기 화면 ───── */
 function mount(r, g) {
  stop(); root = r; if (g && g.id) gameId = g.id; root.innerHTML = ""; root.classList.add("cl-root");
  const songs = D().songs || [];
  if (!songs.length) { root.appendChild(el("p", "hint", "아직 준비된 노래가 없다.")); return }
  if (!songs.some(s => s.id === pickSong)) pickSong = songs[0].id;
  if (!speed) speed = D().speed.def || 1.5;

  const hero = el("div", "cl-hero");
  hero.append(el("p", "cl-kicker", "찰나의 추억 · 리듬"), el("h3", "cl-title", "클라라의 무도회"), el("p", "cl-lead", "샹들리에 아래, 음악에 맞춰 내려오는 화살표를 판정선에서 같은 방향키로 밟아라."));
  root.appendChild(hero);

  root.appendChild(el("p", "cl-sec", "노래"));
  const list = el("div", "cl-songs");
  songs.forEach(s => {
   const b = el("button", "cl-song" + (s.id === pickSong ? " on" : "")); b.type = "button"; b.setAttribute("aria-pressed", s.id === pickSong ? "true" : "false");
   b.append(el("b", "", s.nm), el("small", "", (s.ds || "") + " · " + s.bpm + " BPM"));
   b.onclick = () => { pickSong = s.id; mount(root) };
   list.appendChild(b)
  });
  root.appendChild(list);

  const song = songs.find(s => s.id === pickSong), diffs = Object.keys(song.charts || {});
  if (!diffs.includes(pickDiff)) pickDiff = diffs[0];
  root.appendChild(el("p", "cl-sec", "난이도"));
  const dv = el("div", "cl-diffs");
  diffs.forEach(k => {
   const c = song.charts[k], b = el("button", "cl-diff d-" + k + (k === pickDiff ? " on" : "")); b.type = "button"; b.setAttribute("aria-pressed", k === pickDiff ? "true" : "false");
   b.append(el("b", "", c.nm || k), el("small", "", "Lv." + (c.lv || "?") + " · " + (c.notes || []).length + "노트"));
   b.onclick = () => { pickDiff = k; mount(root) };
   dv.appendChild(b)
  });
  root.appendChild(dv);

  root.appendChild(el("p", "cl-sec", "속도"));
  const sv = el("div", "cl-speeds");
  (D().speed.opts || [1.5]).forEach(v => {
   const b = el("button", "chip cl-spd", "×" + v); b.type = "button"; b.setAttribute("aria-pressed", v === speed ? "true" : "false");
   b.onclick = () => { speed = v; mount(root) }; sv.appendChild(b)
  });
  root.appendChild(sv);

  const go = el("button", "btn cl-go", "춤추기 시작"); go.type = "button"; go.onclick = () => start(song, pickDiff);
  root.append(go, el("p", "hint cl-keys", "방향키 ← ↓ ↑ → 로 친다. 휴대폰은 판 아래 버튼을 누른다. 소리를 켜고 해 주세요."))
 }

 /* ───── 소리 ───── */
 /* 노래 준비: 클릭 안에서 소리 없이 한 번 틀었다 멈춰 휴대폰의 자동 재생 막힘을 푼다. 다 받을 때까지(최대 10초) 기다린다. */
 function loadAud(song) {
  let a = auds[song.id];
  if (!a) { a = new Audio(path(song.file) + (typeof APP_VER === "string" ? "?v=" + encodeURIComponent(APP_VER) : "")); a.preload = "auto"; auds[song.id] = a }
  a.pause(); a.muted = true;
  try { const p = a.play(); if (p && p.then) p.then(() => { a.pause(); a.currentTime = 0; a.muted = false }).catch(() => { a.muted = false }) } catch (e) { a.muted = false }
  if (a.readyState >= 4) return Promise.resolve(a);
  return new Promise((ok, no) => {
   const done = () => { clean(); ok(a) }, fail = () => { clean(); no(new Error("음악 파일을 받지 못했다.")) };
   const tm = setTimeout(() => { if (a.readyState >= 2) done(); else fail() }, 10000);
   function clean() { clearTimeout(tm); a.removeEventListener("canplaythrough", done); a.removeEventListener("error", fail) }
   a.addEventListener("canplaythrough", done); a.addEventListener("error", fail)
  })
 }
 /* 지금 노래가 몇 초인지. lead 동안은 음수. 노래가 나오면 audio.currentTime 에 맞추고 사이는 화면 시계로 잇는다. */
 function clock() {
  const p = performance.now() / 1000;
  if (!st.playing) return p - st.p0 - st.lead;
  const at = st.aud.currentTime;
  if (at !== st.lastA) { const est = st.lastA + (p - st.lastP); if (Math.abs(est - at) > .02 || st.lastA < 0) { st.lastA = at; st.lastP = p } else { st.lastA = est; st.lastP = p } }
  return st.lastA + (p - st.lastP)
 }

 /* ───── 플레이 ───── */
 async function start(song, diff) {
  stop(); if (!root) return;
  const token = {}; st = { token, dead: false };
  root.innerHTML = ""; root.appendChild(el("p", "hint cl-loading", "무도회장 문을 여는 중…"));
  let aud;
  try { aud = await loadAud(song) } catch (e) { if (st && st.token === token) { root.innerHTML = ""; root.appendChild(el("p", "hint", (e && e.message) || "음악을 불러오지 못했다.")); back() } return }
  if (!st || st.token !== token || !root.isConnected) return;

  const cfg = D(), chart = song.charts[diff], stepSec = 60 / song.bpm / 2;
  const notes = (chart.notes || []).map(([s, l]) => ({ t: song.offset + s * stepSec, l: l | 0, hit: 0 })).filter(n => n.l >= 0 && n.l < 4).sort((a, b) => a.t - b.t);
  const songLen = isFinite(aud.duration) && aud.duration > 0 ? aud.duration : (song.len || 60);

  root.innerHTML = "";
  const hud = el("div", "cl-hud"), sc = el("b", "cl-score", "0"), cb = el("span", "cl-combo-n", ""), nm = el("span", "cl-nm", song.nm + " · " + (chart.nm || diff));
  hud.append(nm, sc);
  const bar = el("div", "bar cl-bar"), fill = el("i"); fill.style.width = "0%"; bar.appendChild(fill);
  const stage = el("div", "cl-stage"), cv = document.createElement("canvas"); cv.className = "cl-cv"; cv.setAttribute("aria-label", "리듬 판");
  const jd = el("div", "cl-judge"); stage.append(cv, jd, cb);
  const pads = el("div", "cl-pads");
  const quit = el("button", "chip cl-quit", "그만두기"); quit.type = "button"; quit.onclick = () => { stop(); mount(root) };
  for (let i = 0; i < 4; i++) {
   const p = el("button", "cl-pad " + LANE_CLS[i], LANE_NM[i]); p.type = "button"; p.setAttribute("aria-label", LANE_NM[i] + " 치기");
   p.addEventListener("pointerdown", ev => { ev.preventDefault(); press(i) });
   pads.appendChild(p)
  }
  root.append(hud, bar, stage, pads, quit);

  /* 캔버스 크기: 보이는 폭에 맞추고 높이는 고정 비율 */
  const W = Math.min(440, Math.max(260, stage.clientWidth || 360)), H = Math.round(W * 1.35), dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + "px"; cv.style.height = H + "px";
  const ctx = cv.getContext("2d"); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const laneW = W / 4, hitY = H - 70, travel = 1.6 / speed;     // 노트가 판 위에서 판정선까지 오는 시간(초)

  aud.pause(); aud.currentTime = 0; aud.muted = false; aud.volume = typeof volGet === "function" ? volGet() : .9;

  Object.assign(st, { song, diff, chart, notes, aud, lead: cfg.lead || 2, p0: performance.now() / 1000, playing: false, lastA: -1, lastP: 0, songLen, score: 0, combo: 0, maxCombo: 0, cnt: { perfect: 0, great: 0, good: 0, miss: 0 }, next: 0, flash: [0, 0, 0, 0], held: [0, 0, 0, 0], ui: { sc, cb, jd, fill, pads }, ctx, W, H, laneW, hitY, travel, raf: 0 });
  st.onKey = ev => { if (ev.repeat) return; const l = cfg.keys[ev.key]; if (l == null) return; ev.preventDefault(); press(l) };
  st.onUp = ev => { const l = cfg.keys[ev.key]; if (l != null && st) st.held[l] = 0 };
  st.onVis = () => { if (document.hidden) { stop(); if (root && root.isConnected) mount(root) } };
  window.addEventListener("keydown", st.onKey, { passive: false });
  window.addEventListener("keyup", st.onUp);
  document.addEventListener("visibilitychange", st.onVis);
  st.raf = requestAnimationFrame(frame)
 }

 const now = () => clock();
 function here() { return st && !st.dead && root && root.isConnected && typeof curView !== "undefined" && curView === "mini" && typeof spCur !== "undefined" && spCur && spCur.id === gameId }

 function judgeName(dt) { const j = D().judge, a = Math.abs(dt); return a <= j.perfect ? "perfect" : a <= j.great ? "great" : a <= j.good ? "good" : "" }
 function award(kind) {
  st.cnt[kind]++; st.score += D().score[kind] || 0;
  if (kind === "miss") st.combo = 0; else { st.combo++; st.maxCombo = Math.max(st.maxCombo, st.combo) }
  const { sc, cb, jd } = st.ui; sc.textContent = st.score.toLocaleString();
  cb.textContent = st.combo >= 5 ? st.combo + " COMBO" : "";
  jd.textContent = kind.toUpperCase(); jd.className = "cl-judge show j-" + kind; void jd.offsetWidth; jd.classList.add("pop")
 }
 function press(l) {
  if (!st || !st.aud || st.dead) return;
  st.held[l] = 1; st.flash[l] = performance.now();
  const p = st.ui.pads.children[l]; if (p) { p.classList.add("on"); setTimeout(() => p.classList.remove("on"), 90) }
  const t = now(), good = D().judge.good;
  let best = null, bd = 1e9;
  for (let i = st.next; i < st.notes.length; i++) {
   const n = st.notes[i]; if (n.t - t > good) break;
   if (n.hit || n.l !== l) continue;
   const d = Math.abs(n.t - t); if (d < bd) { bd = d; best = n }
  }
  if (!best) return;
  const k = judgeName(best.t - t); if (!k) return;
  best.hit = k === "perfect" ? 3 : k === "great" ? 2 : 1; best.at = t; award(k)
 }

 function frame() {
  if (!st || st.dead) return;
  if (!here()) { stop(); return }
  if (!st.playing && performance.now() / 1000 - st.p0 >= st.lead) {
   st.playing = true; st.lastA = 0; st.lastP = performance.now() / 1000;
   try { const p = st.aud.play(); if (p && p.catch) p.catch(() => { if (st) { st.ui.jd.textContent = "소리를 틀 수 없다"; st.ui.jd.className = "cl-judge show j-miss pop" } }) } catch (e) {}
  }
  const t = now(), cfg = D(), { ctx, W, H, laneW, hitY, travel } = st;
  /* 지나간 노트는 놓침 */
  while (st.next < st.notes.length) {
   const n = st.notes[st.next];
   if (n.hit) { st.next++; continue }
   if (t - n.t > cfg.judge.good) { n.hit = -1; award("miss"); st.next++; continue }
   break
  }
  st.ui.fill.style.width = Math.max(0, Math.min(100, t / st.songLen * 100)) + "%";

  ctx.clearRect(0, 0, W, H);
  /* 줄 바탕 */
  for (let i = 0; i < 4; i++) {
   const x = i * laneW, fa = Math.max(0, 1 - (performance.now() - st.flash[i]) / 180);
   ctx.fillStyle = i % 2 ? "rgba(255,255,255,.025)" : "rgba(255,255,255,.05)"; ctx.fillRect(x, 0, laneW, H);
   if (fa > 0) { const g = ctx.createLinearGradient(0, hitY, 0, 0); g.addColorStop(0, laneCol(i, .35 * fa)); g.addColorStop(1, laneCol(i, 0)); ctx.fillStyle = g; ctx.fillRect(x, 0, laneW, hitY) }
  }
  /* 판정선과 받침 화살표 */
  ctx.strokeStyle = "rgba(232,200,120,.55)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, hitY); ctx.lineTo(W, hitY); ctx.stroke();
  for (let i = 0; i < 4; i++) arrow(ctx, i * laneW + laneW / 2, hitY, laneW * .36, i, null, st.held[i] ? .9 : .45);
  /* 내려오는 노트 */
  for (let i = st.next; i < st.notes.length; i++) {
   const n = st.notes[i], dt = n.t - t; if (dt > travel) break;
   if (n.hit) continue;
   const y = hitY - dt / travel * hitY;
   arrow(ctx, n.l * laneW + laneW / 2, y, laneW * .36, n.l, laneCol(n.l, 1), 1)
  }
  /* 방금 맞힌 노트는 잠깐 빛으로 퍼진다 */
  for (let i = Math.max(0, st.next - 12); i < st.notes.length && i < st.next + 4; i++) {
   const n = st.notes[i]; if (!(n.hit > 0) || t - n.at > .25) continue;
   const a = 1 - (t - n.at) / .25; ctx.strokeStyle = laneCol(n.l, a); ctx.lineWidth = 3;
   ctx.beginPath(); ctx.arc(n.l * laneW + laneW / 2, hitY, laneW * (.36 + (1 - a) * .3), 0, Math.PI * 2); ctx.stroke()
  }
  if ((st.aud.ended || t > st.songLen + .3) && st.next >= st.notes.length) { finish(); return }
  st.raf = requestAnimationFrame(frame)
 }
 const COLS = [[240, 120, 160], [120, 170, 240], [130, 210, 160], [235, 190, 100]];
 function laneCol(i, a) { const c = COLS[i]; return `rgba(${c[0]},${c[1]},${c[2]},${a})` }
 /* 화살표: 위쪽을 가리키는 모양을 줄 방향으로 돌린다(0 ← · 1 ↓ · 2 ↑ · 3 →) */
 function arrow(ctx, x, y, r, lane, fill, alpha) {
  const rot = [-Math.PI / 2, Math.PI, 0, Math.PI / 2][lane];
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.globalAlpha = alpha;
  ctx.beginPath(); ctx.moveTo(0, -r); ctx.lineTo(r, 0); ctx.lineTo(r * .42, 0); ctx.lineTo(r * .42, r); ctx.lineTo(-r * .42, r); ctx.lineTo(-r * .42, 0); ctx.lineTo(-r, 0); ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = "rgba(255,248,230,.85)"; ctx.lineWidth = 2; ctx.stroke() }
  else { ctx.strokeStyle = laneCol(lane, 1); ctx.lineWidth = 3; ctx.stroke() }
  ctx.restore()
 }

 /* ───── 결과 ───── */
 function finish() {
  const s = st; detach(); if (!root) return;
  const total = s.notes.length * (D().score.perfect || 1000), ratio = total ? s.score / total : 0;
  const rank = (D().rank.find(([m]) => ratio >= m) || [0, "D"])[1];
  root.innerHTML = "";
  const box = el("div", "cl-result");
  box.append(el("p", "cl-kicker", s.song.nm + " · " + (s.chart.nm || s.diff)), el("p", "cl-rank r-" + rank, rank), el("p", "cl-res-score", s.score.toLocaleString() + "점"),
   el("p", "hint", "정확도 " + (ratio * 100).toFixed(1) + "% · 최대 콤보 " + s.maxCombo + (s.cnt.miss === 0 ? " · 풀 콤보!" : "")));
  const grid = el("div", "cl-counts");
  [["PERFECT", "perfect"], ["GREAT", "great"], ["GOOD", "good"], ["MISS", "miss"]].forEach(([a, k]) => { const c = el("div", "cl-cnt j-" + k); c.append(el("small", "", a), el("b", "", String(s.cnt[k]))); grid.appendChild(c) });
  box.appendChild(grid);
  const bt = el("div", "cl-btns");
  const again = el("button", "btn", "한 번 더"); again.type = "button"; again.onclick = () => start(s.song, s.diff);
  const sel = el("button", "btn g", "노래 고르기"); sel.type = "button"; sel.onclick = () => mount(root);
  bt.append(again, sel); box.appendChild(bt); root.appendChild(box)
 }

 function back() { const b = el("button", "btn g", "돌아가기"); b.type = "button"; b.onclick = () => mount(root); root.appendChild(b) }
 function detach() {
  if (!st) return;
  st.dead = true; if (st.raf) cancelAnimationFrame(st.raf);
  if (st.aud) { try { st.aud.pause(); st.aud.currentTime = 0 } catch (e) {} }
  if (st.onKey) window.removeEventListener("keydown", st.onKey);
  if (st.onUp) window.removeEventListener("keyup", st.onUp);
  if (st.onVis) document.removeEventListener("visibilitychange", st.onVis);
  st = null
 }
 function stop() { detach() }

 SP_MINI.clara = { mount, stop };
})();
