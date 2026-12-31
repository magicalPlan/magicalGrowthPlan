/* 특별 의뢰 › 클라라의 무도회 (4줄 리듬게임, 방향키·WASD).
   목록: data/act/special-list.js 의 {id:"clara", cat:"mini"} · 데이터: data/act/mini/clara.js(CLARA) · 모양: css/act/clara.css
   이 파일은 미니게임 화면(#v-mini)에 들어온 뒤에만 js/act/special.js 의 spMiniLoad 가 불러온다.
   SP_MINI.clara = {mount(root,g), stop()} 를 등록한다. 화면을 떠나면 special.js 의 spMiniStop() → stop().

   ── 규칙 ───────────────────────────────────────────────
   · 노래와 난이도를 고르고 시작하면, 위에서 내려오는 화살표가 판정선에 닿을 때 같은 방향키(←↓↑→)나 WASD(A← S↓ W↑ D→)를 누른다.
     휴대폰은 판 아래 네 버튼을 누른다.
   · 판정: PERFECT · GREAT · GOOD · MISS (폭은 CLARA.judge). 점수 비율로 S~D 등급.
   · 시간은 노래의 재생 위치(audio.currentTime)를 기준으로 재고, 그 사이는 화면 시계로 메운다(clock).
     노래 시작 전 lead 초 동안은 화면 시계로만 세고, 0초가 되는 순간 노래를 튼다.
     재생 위치가 늦게 따라와도 노트 시계는 뒤로 가지 않는다. 앞으로만 천천히 맞춘다.
   · 소리는 <audio> 로 튼다(나루의 자산 주소가 다른 서버로 넘어가도 재생되도록. fetch·Web Audio 는 쓰지 않는다).
     음량은 설정 화면의 음량(volGet)을 따른다.
   · 음악 파일(정적 파일)만 '시작'을 누른 뒤 받는다. 목록·고르기 화면에서는 서버를 열지 않는다.
   · 판이 끝나면 점수가 알고 있는 최고보다 높을 때만 functions:mgClaraSubmit 을 한 번 부른다.
     서버는 ranking/minigame/clara/{uid} 를 기존 최고보다 높을 때만 쓴다. 클라는 랭킹 문서를 쓰지 않는다.
   · '랭킹 보기'를 눌렀을 때만 상위 기록을 한 번 읽는다. 실시간 구독은 하지 않고, 같은 화면에서는 받아 둔 목록을 다시 쓴다.
   · 고르기 화면에만 assets/mini_game_preview/clara_intro.png 를 붙인다. 게임 중·결과 화면에는 안 붙인다.
   · 게임이 시작된 뒤에는 판 안 오른쪽 위 금색 아이콘·Esc·P 로 멈출 수 있다. 노래·노트·판정이 그 자리에서 멈추고, 다시 누르면 이어진다. 아이콘은 재생 중 pause.png, 멈춘 뒤 play2.png. 원본은 검정이라 판 금색(--cl-gold)으로 칠한다.
   · 탭을 숨기면 그 판을 버리지 않고 일시정지한다. 화면을 떠나면 그 판은 멈추고 버린다.
   · 판 높이는 플레이 화면이 자리를 잡은 뒤, 노트가 내려오기 전에 정한다. 준비가 끝나면 READY? · START! 를 보여 주고, 그다음에 시작한다. 시작 뒤에는 판 크기를 바꾸지 않는다.
   ─────────────────────────────────────────────────────── */
var SP_MINI = window.SP_MINI || (window.SP_MINI = {});
(() => {
 const CSS_VER = "1.0.0.21";
 const RANK_PATH = "ranking/minigame/clara";
 const RANK_TOP = 10;
 let rankRows = null, rankBest = null;
 function ensureCss() {
  if (document.getElementById("clara-css")) return;
  const l = document.createElement("link");
  l.id = "clara-css"; l.rel = "stylesheet";
  const base = typeof includeRoot === "function" ? includeRoot("/css/act/clara.css") : "/css/act/clara.css";
  l.href = base + "?v=" + encodeURIComponent(CSS_VER + (typeof APP_VER === "string" ? "." + APP_VER : ""));
  document.head.appendChild(l);
 }
 ensureCss();

 const D = () => (typeof CLARA !== "undefined" && CLARA) ? CLARA : { judge: { perfect: .05, great: .1, good: .15 }, score: { perfect: 1000, great: 700, good: 300, miss: 0 }, rank: [[0, "D"]], speed: { opts: [1.5], def: 1.5 }, lead: 2, keys: { ArrowLeft: 0, ArrowDown: 1, ArrowUp: 2, ArrowRight: 3, a: 0, s: 1, w: 2, d: 3 }, songs: [] };
 const laneKey = key => { const keys = D().keys || {}; if (keys[key] != null) return keys[key]; if (typeof key === "string" && key.length === 1) { const low = key.toLowerCase(); if (keys[low] != null) return keys[low] } return null };
 const LANE_NM = ["←", "↓", "↑", "→"];
 const LANE_CLS = ["l0", "l1", "l2", "l3"];
 const path = p => typeof includeRoot === "function" ? includeRoot(p) : p;
 const icoSrc = n => path("/assets/resource/" + n) + (typeof APP_VER === "string" && APP_VER ? "?v=" + encodeURIComponent(APP_VER) : "");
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
  hero.append(el("p", "cl-kicker", "찰나의 추억 · 리듬"), el("h3", "cl-title", "클라라의 무도회"), el("p", "cl-lead", "계속해서 춤을 추자. 마법사님."), el("p", "cl-lead", "이 축제를 망치는 것은 허락하지 않아."));
  root.appendChild(hero);

  /* 시작 전 미리보기만. 게임 중·결과 화면에는 안 붙인다. */
  const prev = document.createElement("img");
  prev.className = "mg-preview cl-preview";
  prev.src = path("/assets/mini_game_preview/clara_intro.png") + (typeof APP_VER === "string" && APP_VER ? "?v=" + encodeURIComponent(APP_VER) : "");
  prev.alt = "";
  prev.decoding = "async";
  prev.onerror = () => { try { prev.remove() } catch (e) {} };
  root.appendChild(prev);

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
  const sv = el("div", "cl-speeds"); sv.setAttribute("role", "group"); sv.setAttribute("aria-label", "속도");
  (D().speed.opts || [1.5]).forEach(v => {
   const b = el("button", "cl-spd" + (v === speed ? " on" : ""), "×" + v); b.type = "button"; b.setAttribute("aria-pressed", v === speed ? "true" : "false");
   b.onclick = () => { speed = v; mount(root) }; sv.appendChild(b)
  });
  root.appendChild(sv);

  const btns = el("div", "cl-btns cl-intro-btns");
  const go = el("button", "btn cl-go", "춤추기 시작"); go.type = "button"; go.onclick = () => start(song, pickDiff);
  const rk = el("button", "btn g cl-rk-btn", "랭킹 보기"); rk.type = "button"; rk.onclick = () => toggleRank(root);
  btns.append(go, rk);
  root.append(btns, el("div", "cl-rank-box"), el("p", "hint cl-keys", "방향키 ← ↓ ↑ → 또는 WASD, 버튼으로 칩니다."), el("p", "hint cl-keys", "시작한 뒤에는 일시정지·Esc 로 멈출 수 있습니다."))
 }
 function rankBtn(root) { return root && root.querySelector(".cl-rk-btn") }
 function rankSetBtn(root, open) { const b = rankBtn(root); if (b) b.textContent = open ? "랭킹 닫기" : "랭킹 보기" }
 function hideRank(root) {
  const box = root && root.querySelector(".cl-rank-box"); if (box) box.innerHTML = "";
  if (root) root._clRankGen = (root._clRankGen || 0) + 1;
  rankSetBtn(root, false)
 }
 function toggleRank(root) {
  const box = root && root.querySelector(".cl-rank-box");
  if (box && box.childNodes.length) hideRank(root); else showRank(root)
 }
 function claraFs() {
  if (typeof FS !== "undefined" && FS) return FS;
  if (typeof FB_PROJECT === "string" && FB_PROJECT && typeof fsdb === "function") { FS = fsdb(FB_PROJECT); return FS }
  return null
 }
 function drawRank(box, rows) {
  box.innerHTML = "";
  const card = el("div", "cl-rank-card");
  card.append(el("b", "cl-rank-h", "최고 점수 랭킹"));
  if (!rows.length) card.appendChild(el("p", "hint", "아직 기록이 없다. 첫 춤을 남겨 보자."));
  else {
   const ol = el("ol", "cl-rank-list");
   rows.forEach((r, i) => {
    const li = el("li", "cl-rank-row" + (r.u === UID ? " me" : ""));
    li.append(el("span", "cl-rank-no", ["🥇", "🥈", "🥉"][i] || String(i + 1)), el("span", "cl-rank-nm", typeof cn === "function" ? cn(r.u, r.n) : r.n), el("b", "cl-rank-s", r.s.toLocaleString() + "점"));
    ol.appendChild(li)
   });
   card.appendChild(ol);
   if (!rows.some(r => r.u === UID)) card.appendChild(el("p", "hint cl-rank-me", "내 기록은 아직 " + RANK_TOP + "위 안에 없다."))
  }
  box.appendChild(card)
 }
 /* 랭킹: '랭킹 보기'를 눌렀을 때만 읽는다. 받아 둔 목록이 있으면 다시 묻지 않는다. */
 async function showRank(root) {
  const box = root && root.querySelector(".cl-rank-box"); if (!box) return;
  const gen = (root._clRankGen = (root._clRankGen || 0) + 1);
  rankSetBtn(root, true);
  if (typeof LOCAL !== "undefined" && LOCAL) { box.innerHTML = ""; box.appendChild(el("p", "hint", "서버에 연결되어 있지 않아 랭킹을 볼 수 없다.")); return }
  if (rankRows) { drawRank(box, rankRows); return }
  const fs = claraFs();
  if (!fs) { box.innerHTML = ""; box.appendChild(el("p", "hint", "서버에 연결되어 있지 않아 랭킹을 볼 수 없다.")); return }
  box.innerHTML = ""; box.appendChild(el("p", "hint", "랭킹을 불러오는 중…"));
  try {
   const snap = await fs.collection(RANK_PATH).by("s").limit(RANK_TOP).select(["n", "s"]).grab();
   if (!root.isConnected || root._clRankGen !== gen) return;
   rankRows = (snap.docs || []).map(d => { const v = d.data() || {}; return { u: d.id, n: String(v.n || "?"), s: Math.max(0, Math.floor(Number(v.s) || 0)) } }).sort((a, b) => b.s - a.s || String(a.u).localeCompare(b.u));
   const mine = rankRows.find(r => r.u === UID);
   if (mine) rankBest = Math.max(rankBest || 0, mine.s);
   drawRank(box, rankRows)
  } catch (e) { if (root.isConnected && root._clRankGen === gen) { box.innerHTML = ""; box.appendChild(el("p", "hint", "랭킹을 불러오지 못했다.")) } }
 }
 /* 판이 끝난 뒤. 0점이거나, 이미 아는 최고 이하면 서버를 부르지 않는다. */
 async function submitScore(score, diff, msg) {
  score = Math.max(0, Math.floor(Number(score) || 0));
  if (!score) return;
  if (typeof LOCAL !== "undefined" && LOCAL || typeof AUTH === "undefined" || !AUTH || !AUTH.tok || typeof UID === "undefined" || !UID) {
   if (msg) msg.textContent = "서버에 연결되어 있지 않아 기록을 남기지 못했다.";
   return
  }
  if (rankBest != null && score <= rankBest) { if (msg) msg.textContent = "최고 기록은 그대로다."; return }
  const url = typeof FB_CLARA_URL === "string" ? FB_CLARA_URL : "";
  if (!url) { if (msg) msg.textContent = "기록을 남길 주소가 없다."; return }
  if (msg) msg.textContent = "기록을 남기는 중…";
  const nm = typeof nmOf === "function" ? nmOf() : String((typeof C !== "undefined" && C && C.n) || "").slice(0, 20);
  const body = JSON.stringify({ s: score, d: diff, n: nm });
  const post = tok => fetch(url, { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + tok }, body });
  try {
   let r = await post(AUTH.tok);
   if (r.status === 401 && typeof refresh === "function") { try { await refresh(); r = await post(AUTH.tok) } catch (e) {} }
   let j = null; try { j = await r.json() } catch (e) { j = null }
   if (!r.ok || !j || !j.ok) throw new Error((j && j.why) || String(r.status));
   rankBest = Math.max(0, Math.floor(Number(j.s) || 0));
   if (j.best) rankRows = null;
   if (msg) msg.textContent = j.best ? "최고 기록을 남겼다." : "최고 기록은 그대로다."
  } catch (e) { if (msg) msg.textContent = "기록을 남기지 못했다." }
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
 /* 지금 노래가 몇 초인지. lead 동안은 음수. 노래가 나오면 화면 시계로 잇고, 재생 위치가 앞서면 그쪽으로 천천히 맞춘다.
    재생 위치가 잠깐 뒤처져도 시계를 뒤로 돌리지 않는다. 뒤로 돌리면 내려오던 노트가 위로 튄다.
    일시정지 중에는 멈춘 순간의 시각(clockT)을 돌려 노트·판정이 그 자리에 머문다. */
 function clock() {
  if (st.paused) return st.clockT;
  const p = performance.now() / 1000;
  if (!st.playing) return p - st.p0 - st.lead;
  let t = st.lastA + (p - st.lastP);
  const at = st.aud.currentTime;
  if (isFinite(at) && at > 0) {
   const drift = at - t;
   if (drift > .18) t = at;
   else if (drift > 0) t += drift * .12
  }
  if (st.shown != null && t < st.shown) t = st.shown;
  st.shown = t; st.lastA = t; st.lastP = p;
  return t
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
  const stage = el("div", "cl-stage"), board = el("div", "cl-board"), cv = document.createElement("canvas"); cv.className = "cl-cv"; cv.setAttribute("aria-label", "리듬 판");
  const pauseBtn = el("button", "cl-pause"); pauseBtn.type = "button"; pauseBtn.setAttribute("aria-label", "일시정지"); pauseBtn.setAttribute("aria-pressed", "false");
  const pauseIc = document.createElement("img"); pauseIc.alt = ""; pauseIc.width = 28; pauseIc.height = 28; pauseIc.decoding = "async";
  pauseBtn.appendChild(pauseIc); pauseBtn.onclick = () => setPaused(!(st && st.paused));
  setPauseIco(pauseBtn, pauseIc, false);
  const jd = el("div", "cl-judge");
  const ov = el("div", "cl-pause-ov"); ov.hidden = true; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-label", "일시정지");
  const ovGo = el("button", "btn", "계속하기"); ovGo.type = "button"; ovGo.onclick = () => setPaused(false);
  const ovQuit = el("button", "btn g", "그만두기"); ovQuit.type = "button"; ovQuit.onclick = () => { stop(); mount(root) };
  ov.append(el("p", "cl-pause-t", "일시정지"), ovGo, ovQuit);
  board.append(cv, jd, cb, ov, pauseBtn); stage.appendChild(board);
  const pads = el("div", "cl-pads");
  for (let i = 0; i < 4; i++) {
   const p = el("button", "cl-pad " + LANE_CLS[i], LANE_NM[i]); p.type = "button"; p.setAttribute("aria-label", LANE_NM[i] + " 치기");
   p.addEventListener("pointerdown", ev => { ev.preventDefault(); press(i) });
   pads.appendChild(p)
  }
  root.append(hud, bar, stage, pads);

  /* 캔버스 크기: 보이는 폭과, 아래 버튼이 화면 안에 남는 높이에 맞춘다. 시작 전에만 다시 잰다. */
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const ctx = cv.getContext("2d");
  let lastW = 0, lastH = 0;
  const fitBoard = () => {
   if (st && st.locked) return { W: lastW, H: lastH, laneW: lastW / 4, hitY: lastH - 70 };
   const viewH = (window.visualViewport && visualViewport.height) || innerHeight;
   const maxW = Math.min(440, Math.max(200, stage.clientWidth || 320));
   const top = stage.getBoundingClientRect().top;
   const room = Math.floor(viewH - top - 88);
   const W = Math.max(200, Math.min(maxW, Math.floor(Math.max(220, room) / 1.35)));
   const H = Math.round(W * 1.35);
   if (lastW === W && lastH === H) {
    if (st) { st.W = W; st.H = H; st.laneW = W / 4; st.hitY = H - 70 }
    return { W, H, laneW: W / 4, hitY: H - 70 }
   }
   cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + "px"; cv.style.height = H + "px"; board.style.width = W + "px";
   pads.style.width = W + "px";
   ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
   if (st) { st.W = W; st.H = H; st.laneW = W / 4; st.hitY = H - 70 }
   lastW = W; lastH = H;
   return { W, H, laneW: W / 4, hitY: H - 70 }
  };
  const ready = el("div", "cl-ready"); ready.hidden = true; ready.setAttribute("aria-live", "polite");
  const readyTx = el("b", "", ""); ready.appendChild(readyTx); board.appendChild(ready);
  const travel = 1.6 / speed;     // 노트가 판 위에서 판정선까지 오는 시간(초)

  aud.pause(); aud.currentTime = 0; aud.muted = false; aud.volume = typeof volGet === "function" ? volGet() : .9;

  Object.assign(st, { song, diff, chart, notes, aud, lead: cfg.lead || 2, p0: 0, hold: true, locked: false, playing: false, paused: false, clockT: 0, lastA: -1, lastP: 0, songLen, score: 0, combo: 0, maxCombo: 0, cnt: { perfect: 0, great: 0, good: 0, miss: 0 }, next: 0, flash: [0, 0, 0, 0], held: [0, 0, 0, 0], ui: { sc, cb, jd, fill, pads, ov, pauseBtn, pauseIc, stage, ovGo, ready, readyTx }, ctx, W: 200, H: 270, laneW: 50, hitY: 200, travel, raf: 0 });
  st.onKey = ev => {
   if (!st || st.dead) return;
   if (st.hold) { if (laneKey(ev.key) != null || ev.key === "Escape" || ev.key === "p" || ev.key === "P") ev.preventDefault(); return }
   if (ev.key === "Escape" || ev.key === "p" || ev.key === "P") { if (ev.repeat) return; ev.preventDefault(); ev.stopPropagation(); setPaused(!st.paused); return }
   if (st.paused) { if (laneKey(ev.key) != null) ev.preventDefault(); return }
   if (ev.repeat) return; const l = laneKey(ev.key); if (l == null) return; ev.preventDefault(); press(l)
  };
  st.onUp = ev => { const l = laneKey(ev.key); if (l != null && st) st.held[l] = 0 };
  st.onVis = () => { if (document.hidden && st && !st.dead && !st.hold) setPaused(true) };
  window.addEventListener("keydown", st.onKey, { passive: false });
  window.addEventListener("keyup", st.onUp);
  document.addEventListener("visibilitychange", st.onVis);
  st.onFit = () => { if (st && !st.dead && !st.locked) fitBoard() };
  window.addEventListener("resize", st.onFit);
  if (window.visualViewport) visualViewport.addEventListener("resize", st.onFit);
  st.raf = requestAnimationFrame(frame);
  const tokenNow = st.token;
  const alive = () => st && st.token === tokenNow && !st.dead;
  const waitFrame = () => new Promise(ok => requestAnimationFrame(() => ok()));
  let stable = 0, prevSig = "";
  for (let i = 0; i < 24 && alive(); i++) {
   if (typeof spMiniPlaySync === "function") spMiniPlaySync();
   fitBoard();
   await waitFrame();
   if (!alive()) return;
   const sig = lastW + "x" + lastH + "@" + Math.round(stage.getBoundingClientRect().top);
   if (document.documentElement.classList.contains("mini-play") && sig === prevSig && lastW) stable++;
   else stable = 0;
   prevSig = sig;
   if (stable >= 2) break
  }
  if (!alive()) return;
  fitBoard();
  st.locked = true;
  const showReady = text => { readyTx.textContent = text; ready.hidden = false };
  showReady("READY?");
  await new Promise(ok => setTimeout(ok, 1100));
  if (!alive()) return;
  showReady("START!");
  await new Promise(ok => setTimeout(ok, 800));
  if (!alive()) return;
  ready.hidden = true;
  st.hold = false;
  st.p0 = performance.now() / 1000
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
  if (!st || !st.aud || st.dead || st.paused || st.hold) return;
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
  if (st.hold) {
   const { ctx, W, H, laneW, hitY } = st;
   if (ctx && W && H) {
    ctx.clearRect(0, 0, W, H);
    for (let i = 0; i < 4; i++) {
     const x = i * laneW;
     ctx.fillStyle = i % 2 ? "rgba(255,255,255,.025)" : "rgba(255,255,255,.05)"; ctx.fillRect(x, 0, laneW, H)
    }
    ctx.strokeStyle = "rgba(232,200,120,.55)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, hitY); ctx.lineTo(W, hitY); ctx.stroke();
    for (let i = 0; i < 4; i++) arrow(ctx, i * laneW + laneW / 2, hitY, laneW * .36, i, null, .45)
   }
   st.raf = requestAnimationFrame(frame);
   return
  }
  if (!st.paused && !st.playing && clock() >= 0) {
   const p = performance.now() / 1000;
   st.playing = true; st.lastA = Math.max(0, p - st.p0 - st.lead); st.lastP = p; st.shown = st.lastA;
   try { const q = st.aud.play(); if (q && q.catch) q.catch(() => { if (st) { st.ui.jd.textContent = "소리를 틀 수 없다"; st.ui.jd.className = "cl-judge show j-miss pop" } }) } catch (e) {}
  }
  const t = now(), cfg = D(), { ctx, W, H, laneW, hitY, travel } = st;
  /* 지나간 노트는 놓침. 일시정지 중에는 판정·진행을 멈춘다 */
  if (!st.paused) {
   while (st.next < st.notes.length) {
    const n = st.notes[st.next];
    if (n.hit) { st.next++; continue }
    if (t - n.t > cfg.judge.good) { n.hit = -1; award("miss"); st.next++; continue }
    break
   }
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
  if (!st.paused && (st.aud.ended || t > st.songLen + .3) && st.next >= st.notes.length) { finish(); return }
  st.raf = requestAnimationFrame(frame)
 }
 /* 게임 시작 뒤 일시정지·재개. 시계·노래를 그 시각에 묶고, 다시 시작하면 lead 또는 노래 위치를 이어 간다. */
 function setPaused(on) {
  if (!st || st.dead || !st.aud || st.hold) return;
  on = !!on;
  if (!!st.paused === on) { syncPauseUi(); return }
  if (on) {
   st.clockT = clock(); st.paused = true; st.held = [0, 0, 0, 0];
   if (st.playing) { try { st.aud.pause() } catch (e) {} }
   syncPauseUi();
   if (st.ui.ovGo) try { st.ui.ovGo.focus() } catch (e) {}
   return
  }
  const p = performance.now() / 1000;
  if (!st.playing) st.p0 = p - st.lead - st.clockT;
  else {
   if (st.clockT >= 0 && isFinite(st.aud.currentTime) && Math.abs(st.aud.currentTime - st.clockT) > .05) try { st.aud.currentTime = Math.max(0, st.clockT) } catch (e) {}
   st.lastA = st.clockT; st.lastP = p; st.shown = st.clockT;
   try { const q = st.aud.play(); if (q && q.catch) q.catch(() => { if (st) { st.ui.jd.textContent = "소리를 틀 수 없다"; st.ui.jd.className = "cl-judge show j-miss pop" } }) } catch (e) {}
  }
  st.paused = false; syncPauseUi()
 }
 function setPauseIco(btn, img, on) {
  const u = icoSrc(on ? "play2.png" : "pause.png");
  if (img) img.src = u;
  if (btn) btn.style.setProperty("--cl-ico", 'url("' + u + '")')
 }
 function syncPauseUi() {
  if (!st || !st.ui) return;
  const on = !!st.paused;
  if (st.ui.ov) st.ui.ov.hidden = !on;
  if (st.ui.pauseBtn) { st.ui.pauseBtn.setAttribute("aria-pressed", on ? "true" : "false"); st.ui.pauseBtn.setAttribute("aria-label", on ? "계속" : "일시정지") }
  setPauseIco(st.ui.pauseBtn, st.ui.pauseIc, on);
  if (st.ui.stage) st.ui.stage.classList.toggle("paused", on);
  if (st.ui.pads) st.ui.pads.classList.toggle("off", on)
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
  const saveMsg = el("p", "hint cl-save", "");
  box.appendChild(saveMsg);
  noteZero(s.score);
  noteDebut(s.score);
  noteKnight(s.score);
  const bt = el("div", "cl-btns");
  const again = el("button", "btn", "한 번 더"); again.type = "button"; again.onclick = () => start(s.song, s.diff);
  const sel = el("button", "btn g", "돌아가기"); sel.type = "button"; sel.onclick = () => mount(root);
  bt.append(again, sel); box.appendChild(bt); root.appendChild(box);
  submitScore(s.score, s.diff, saveMsg)
 }
 /* 끝까지 마친 0점만. 기억의 파편 2 잠금이 이 횟수를 본다.
    첫 0점이면 칭호「쨍그랑!」과 nutcracker-middle. 알림을 닫으면 이야기를 재생한다. */
 function noteZero(score) {
  score = Math.max(0, Math.floor(Number(score) || 0));
  if (score !== 0 || typeof C === "undefined" || !C) return;
  C.stats = C.stats || {};
  const first = (Number(C.stats.mgClaraZero) || 0) < 1;
  C.stats.mgClaraZero = Math.min(1e6, (Number(C.stats.mgClaraZero) || 0) + 1);
  let fresh = [];
  try { if (typeof checkTitles === "function") fresh = checkTitles() || [] } catch (e) {}
  try { if (typeof claraMiddleUnlock === "function") claraMiddleUnlock(false) } catch (e) {}
  if (typeof save === "function") save();
  if (first && typeof alertBox === "function") {
   setTimeout(() => {
    if (!root || !root.isConnected) return;
    alertBox("✦ 새 칭호", "「쨍그랑!」\n단 건 부수고 쓴 걸 삼키며.\n\n칭호 보관함에서 장착할 수 있다.", () => {
     const goHub = () => { try { if (typeof hub === "function") hub() } catch (e) {} };
     if (typeof storyLoad !== "function" || typeof vnOpen !== "function") { goHub(); return }
     storyLoad().then(book => {
      const list = Array.isArray(book && book.shards) ? book.shards : [];
      const story = list.find(s => s && s.id === "nutcracker-middle");
      if (!story || !story.start) { goHub(); return }
      vnOpen(story, { onClose: goHub })
     }).catch(goHub)
    });
    try { ding() } catch (e) {}
   }, 300)
  }
 }
 /* 끝까지 마친 판만. 5만 점 이상이면 횟수를 올리고, 30회면 칭호를 준다. 랭킹 제출과는 따로 센다. */
 function noteDebut(score) {
  score = Math.max(0, Math.floor(Number(score) || 0));
  if (score < 50000 || typeof C === "undefined" || !C) return;
  C.stats = C.stats || {};
  C.stats.mgClara50k = Math.min(1e6, (Number(C.stats.mgClara50k) || 0) + 1);
  let fresh = [];
  try { if (typeof checkTitles === "function") fresh = checkTitles() || [] } catch (e) {}
  if (typeof save === "function") save();
  const got = fresh.some(t => t && t[0] === "clara_debut");
  if (got && typeof alertBox === "function") {
   setTimeout(() => {
    if (!root || !root.isConnected) return;
    alertBox("✦ 새 칭호", "「성공적인 데뷔탕트」\n클라라의 무도회에서 5만 점 이상을 30번 얻었다.\n\n칭호 보관함에서 장착할 수 있다.");
    try { ding() } catch (e) {}
   }, 300)
  }
 }
 /* 쨍그랑이 있는 뒤의 10만 점 이상만. 히든 칭호 안내가 닫히면 nc_clara_retire 를 재생한다. */
 function noteKnight(score) {
  score = Math.max(0, Math.floor(Number(score) || 0));
  if (score < 100000 || typeof C === "undefined" || !C) return;
  if (!(C.titles || []).includes("clara_crash")) return;
  C.stats = C.stats || {};
  const first = !(C.titles || []).includes("clara_knight") && !(Number(C.stats.mgClara100k) || 0);
  if (!first) {
   try { if (typeof claraRetireUnlock === "function") claraRetireUnlock(false) } catch (e) {}
   return
  }
  C.stats.mgClara100k = 1;
  try { if (typeof checkTitles === "function") checkTitles() } catch (e) {}
  try { if (typeof claraRetireUnlock === "function") claraRetireUnlock(false) } catch (e) {}
  if (typeof save === "function") save();
  const play = () => {
   const goHub = () => { try { if (typeof hub === "function") hub() } catch (e) {} };
   if (typeof storyLoad !== "function" || typeof vnOpen !== "function") { goHub(); return }
   storyLoad().then(book => {
    const list = Array.isArray(book && book.shards) ? book.shards : [];
    const story = list.find(s => s && s.id === "nc_clara_retire");
    if (!story || !story.start) { goHub(); return }
    vnOpen(story, { onClose: goHub })
   }).catch(goHub)
  };
  const wait = () => {
   const box = document.getElementById("alo");
   if (box && !box.hidden) { setTimeout(wait, 200); return }
   if (!root || !root.isConnected) return;
   play()
  };
  setTimeout(wait, 500)
 }

 function back() { const b = el("button", "btn g", "돌아가기"); b.type = "button"; b.onclick = () => mount(root); root.appendChild(b) }
 function detach() {
  if (!st) return;
  st.dead = true; if (st.raf) cancelAnimationFrame(st.raf);
  if (st.aud) { try { st.aud.pause(); st.aud.currentTime = 0 } catch (e) {} }
  if (st.onKey) window.removeEventListener("keydown", st.onKey);
  if (st.onUp) window.removeEventListener("keyup", st.onUp);
  if (st.onVis) document.removeEventListener("visibilitychange", st.onVis);
  if (st.onFit) { window.removeEventListener("resize", st.onFit); if (window.visualViewport) visualViewport.removeEventListener("resize", st.onFit) }
  st = null
 }
 function stop() { detach() }

 SP_MINI.clara = { mount, stop };
})();
