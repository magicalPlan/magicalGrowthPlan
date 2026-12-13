/* 특별 의뢰 › 칼로웰 채굴 아르바이트 (9×9 광석 지뢰찾기).
   목록: data/act/special-list.js · id calowell_mine · cat daily.
   일일 보상: js/act/calmine.js cmClaimPass → calmine/go (c/cmN·m_ore).

   ── 로직 출처 (규칙·알고리즘) ─────────────────────────────────────
   1) 규칙(열기·숫자·깃발·0칸 연쇄 개방·승리=안전 칸 전부 개방)
      · Classic Minesweeper / Windows Minesweeper 플레이 규칙
      · https://minesweepergame.com/strategy/how-to-play-minesweeper.php
   2) 첫 클릭 안전 + 오프닝(첫 칸·이웃에 지뢰/광석 없음 → 첫 칸은 항상 0)
      · Windows Vista 이후 흔한 “guaranteed opening” 관례
      · https://minesweepergame.com/strategy/first-click.php
   3) 광석 배치: 후보 칸에서 부분 Fisher–Yates 로 N개 추출
      · Fisher–Yates: Knuth, The Art of Computer Programming, Vol. 2
      · 지뢰찾기 배치 서술: https://minesweeper.now/developers/minesweeper-algorithms
   4) 0칸 개방: 큐(BFS) 플러드 필 — 연결 0과 그 경계 숫자까지, 깃발 칸은 열지 않음
      · https://minesweeper.now/developers/minesweeper-algorithms
   5) 코드(선택): 열린 숫자 칸에서 이웃 깃발 수 = 숫자일 때 나머지 이웃 개방
      · https://minesweepergame.com/strategy/how-to-play-minesweeper.php (chording)
   지뢰 대신 광석(ore). 9×9·8광석.
   광석 실패는 CALOWELL_MINE_HITS 회까지 봐 준다(기본 3). 하단에서 깃발 모드 토글 가능.
   ─────────────────────────────────────────────────────────────── */
var SP_MINI = window.SP_MINI || (window.SP_MINI = {});
(() => {
 /* polish 배포 캐시와 무관하게, 이 스크립트가 로드되면 판 CSS 를 직접 붙인다. */
 const CM_CSS_VER = "1.0.0.1";
 function ensureCss() {
  if (document.getElementById("cm-mine-css")) return;
  const l = document.createElement("link");
  l.id = "cm-mine-css";
  l.rel = "stylesheet";
  const base = typeof includeRoot === "function" ? includeRoot("/css/act/calmine.css") : "/css/act/calmine.css";
  const ver = CM_CSS_VER + (typeof APP_VER === "string" && APP_VER ? "." + APP_VER : "");
  l.href = base + "?v=" + encodeURIComponent(ver);
  document.head.appendChild(l);
 }
 ensureCss();

 const W = () => (typeof CALOWELL_MINE_W === "number" ? CALOWELL_MINE_W : 9);
 const H = () => (typeof CALOWELL_MINE_H === "number" ? CALOWELL_MINE_H : 9);
 const ORES = () => (typeof CALOWELL_MINE_ORES === "number" ? CALOWELL_MINE_ORES : 10);
 const HITS = () => (typeof CALOWELL_MINE_HITS === "number" ? CALOWELL_MINE_HITS : 3);

 let st = null;
 let mgId = "calowell_mine";
 let mgG = null;
 let rootEl = null;

 function el(tag, cls, tx) {
  return typeof elT === "function" ? elT(tag, cls, tx) : Object.assign(document.createElement(tag), { className: cls || "", textContent: tx == null ? "" : tx });
 }
 function here(token) {
  return !!(st && st.token === token && typeof curView !== "undefined" && curView === "mini" && typeof spCur !== "undefined" && spCur && spCur.id === mgId && rootEl && rootEl.isConnected);
 }
 function idx(r, c) { return r * W() + c; }
 function rc(i) { return { r: Math.floor(i / W()), c: i % W() }; }

 /* 출처 2·4·5 공통: 이웃 최대 8칸. */
 function around(i) {
  const { r, c } = rc(i), out = [], w = W(), h = H();
  for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
   if (!dr && !dc) continue;
   const rr = r + dr, cc = c + dc;
   if (rr >= 0 && rr < h && cc >= 0 && cc < w) out.push(idx(rr, cc));
  }
  return out;
 }

 /* 출처 3: 부분 Fisher–Yates 로 ores 개를 후보에서 뽑음. 출처 2: safe+이웃 제외. */
 function layOres(safe) {
  const n = W() * H(), ores = ORES();
  const spared = new Set([safe, ...around(safe)]);
  let free = [];
  for (let i = 0; i < n; i++) if (!spared.has(i)) free.push(i);
  if (free.length < ores) {
   free = [];
   for (let i = 0; i < n; i++) if (i !== safe) free.push(i);
  }
  const mine = new Array(n).fill(false);
  const take = Math.min(ores, free.length);
  for (let k = 0; k < take; k++) {
   const j = k + Math.floor(Math.random() * (free.length - k));
   const t = free[k]; free[k] = free[j]; free[j] = t;
   mine[free[k]] = true;
  }
  return mine;
 }

 function countAdj(mine, i) {
  let n = 0;
  around(i).forEach(j => { if (mine[j]) n++; });
  return n;
 }

 /* 출처 4: BFS 플러드 필. */
 function revealFlood(board, open, flag, start) {
  if (flag[start] || open[start]) return [];
  const opened = [];
  const q = [start];
  open[start] = true;
  opened.push(start);
  for (let qi = 0; qi < q.length; qi++) {
   const i = q[qi];
   if (board[i] !== 0) continue;
   around(i).forEach(j => {
    if (open[j] || flag[j]) return;
    open[j] = true;
    opened.push(j);
    if (board[j] === 0) q.push(j);
   });
  }
  return opened;
 }

 function flagsAround(flag, i) {
  let n = 0;
  around(i).forEach(j => { if (flag[j]) n++; });
  return n;
 }

 function allSafeOpen(mine, open) {
  for (let i = 0; i < mine.length; i++) if (!mine[i] && !open[i]) return false;
  return true;
 }

 function stop() {
  if (st) {
   st.dead = true;
   if (st.longT) clearTimeout(st.longT);
  }
  st = null;
  rootEl = null;
 }

 function mount(root, g) {
  ensureCss();
  mgId = String((g && g.id) || mgId || "calowell_mine");
  mgG = g || mgG || { id: mgId };
  stop();
  rootEl = root;
  if (!root) return;
  root.innerHTML = "";
  root.classList.add("mg-root", "cm-root");
  paintIntro(root);
 }

 function paintIntro(root) {
  root.innerHTML = "";
  root.classList.add("mg-root", "cm-root");
  const used = typeof cmUsed === "function" ? cmUsed() : 0;
  const max = typeof cmMax === "function" ? cmMax() : 3;
  const intro = el("div", "mg-intro cm-intro");
  /* 시작 전 미리보기만. 게임 중·결과 화면에는 안 붙인다. */
  const prev = document.createElement("img");
  prev.className = "mg-preview";
  prev.src = (typeof includeRoot === "function" ? includeRoot("/assets/mini_game_preview/minigame2_intro.png") : "/assets/mini_game_preview/minigame2_intro.png") + (typeof APP_VER !== "undefined" ? "?v=" + APP_VER : "");
  prev.alt = "";
  prev.decoding = "async";
  prev.onerror = () => { try { prev.remove() } catch (e) {} };
  intro.append(
   prev,
   el("p", "mg-lead", "칼로웰 갱도에서 광석을 피해 안전한 칸만 판다."),
   (() => {
    const u = el("ul", "mg-rules");
    [
     "9×9 판 · 광석 " + ORES() + "개. 숫자는 이웃 광석 개수다.",
     "하단에서 「열기 / 깃발」을 고른다. 길게 누르거나 우클릭도 깃발이다.",
     "광석을 밟아도 " + HITS() + "번까지는 봐 준다. 안전 칸을 모두 열면 통과.",
     "하루 " + max + "회까지 요새 철광석 · 오늘 " + used + "/" + max + "."
    ].forEach(t => u.appendChild(el("li", "", t)));
    return u;
   })()
  );
  const btns = el("div", "mg-btns");
  const go = el("button", "btn mg-go", used >= max ? "연습하기 (보상 한도 소진)" : "채굴 시작");
  go.type = "button";
  go.onclick = () => startBoard(root);
  btns.appendChild(go);
  intro.appendChild(btns);
  root.appendChild(intro);
 }

 function startBoard(root) {
  stop();
  rootEl = root;
  const token = Date.now() + "_" + Math.random().toString(36).slice(2, 7);
  const n = W() * H();
  st = {
   token,
   gameId: mgId,
   phase: "ready", /* ready | play | win | lose */
   mine: null,
   board: null, /* -1 ore, 0..8 adj */
   open: new Array(n).fill(false),
   flag: new Array(n).fill(false),
   hits: 0,
   hitAt: {},
   flagMode: false,
   longT: null,
   touchI: -1,
   claimBusy: false,
   dead: false
  };
  paintPlay(root);
 }

 function oreLeft() {
  if (!st) return ORES();
  let f = 0;
  st.flag.forEach(v => { if (v) f++; });
  return Math.max(0, ORES() - f);
 }
 function hitsLeft() {
  return Math.max(0, HITS() - (st ? st.hits : 0));
 }
 function heartsText() {
  const n = hitsLeft(), max = HITS();
  let s = "";
  for (let i = 0; i < max; i++) s += i < n ? "♥" : "♡";
  return s;
 }
 function phaseText() {
  if (!st) return "";
  if (st.phase === "ready") return "첫 칸을 열어 보자";
  if (st.phase === "win") return "통과!";
  if (st.phase === "lose") return "광석에 부딪혔다";
  return "";
 }

 function paintPlay(root) {
  if (!st || !root) return;
  root.innerHTML = "";
  root.classList.add("mg-root", "cm-root");
  const hud = el("div", "mg-hud cm-hud");
  const left = el("b", "cm-left", "⛏ " + oreLeft());
  left.id = "cm-left";
  const lives = el("span", "cm-lives", heartsText());
  lives.id = "cm-lives";
  lives.setAttribute("aria-label", "남은 실수 " + hitsLeft());
  hud.append(left, lives);
  root.appendChild(hud);
  const say = el("p", "hint cm-phase", phaseText());
  say.id = "cm-phase";
  if (!phaseText()) say.hidden = true;
  root.appendChild(say);

  const grid = el("div", "cm-grid");
  grid.setAttribute("role", "grid");
  grid.style.setProperty("--cm-w", String(W()));
  for (let i = 0; i < W() * H(); i++) {
   const cell = el("button", "cm-cell", "");
   cell.type = "button";
   cell.dataset.i = String(i);
   cell.setAttribute("aria-label", "칸 " + (i + 1));
   bindCell(cell, i, root);
   grid.appendChild(cell);
  }
  root.appendChild(grid);
  paintCells(root);

  const tools = el("div", "cm-tools");
  const dig = el("button", "chip cm-tool" + (st.flagMode ? "" : " on"), "열기");
  dig.type = "button";
  dig.id = "cm-tool-dig";
  dig.setAttribute("aria-pressed", st.flagMode ? "false" : "true");
  dig.onclick = () => setFlagMode(root, false);
  const fl = el("button", "chip cm-tool" + (st.flagMode ? " on" : ""), "⚑ 깃발");
  fl.type = "button";
  fl.id = "cm-tool-flag";
  fl.setAttribute("aria-pressed", st.flagMode ? "true" : "false");
  fl.onclick = () => setFlagMode(root, !st.flagMode);
  tools.append(dig, fl);
  root.appendChild(tools);

  const tip = el("p", "hint cm-tip", "하단 토글 또는 길게/우클릭으로 광석을 체크할 수 있다.");
  tip.id = "cm-tip";
  root.appendChild(tip);

  if (st.phase === "win" || st.phase === "lose") paintEnd(root);
 }

 function setFlagMode(root, on) {
  if (!st || st.phase === "win" || st.phase === "lose") return;
  st.flagMode = !!on;
  const dig = root.querySelector("#cm-tool-dig");
  const fl = root.querySelector("#cm-tool-flag");
  if (dig) {
   dig.classList.toggle("on", !st.flagMode);
   dig.setAttribute("aria-pressed", st.flagMode ? "false" : "true");
  }
  if (fl) {
   fl.classList.toggle("on", st.flagMode);
   fl.setAttribute("aria-pressed", st.flagMode ? "true" : "false");
  }
  root.classList.toggle("cm-flag-mode", st.flagMode);
 }

 function bindCell(cell, i, root) {
  cell.addEventListener("contextmenu", e => {
   e.preventDefault();
   if (!here(st && st.token)) return;
   toggleFlag(i, root);
  });
  cell.addEventListener("pointerdown", e => {
   if (!here(st && st.token) || !st || st.phase === "win" || st.phase === "lose") return;
   if (e.button === 2) return;
   st.touchI = i;
   if (st.longT) clearTimeout(st.longT);
   st.longT = setTimeout(() => {
    st.longT = null;
    if (!here(st.token) || st.touchI !== i) return;
    st.touchI = -2; /* long consumed */
    toggleFlag(i, root);
   }, 420);
  });
  cell.addEventListener("pointerup", e => {
   if (!st) return;
   if (st.longT) { clearTimeout(st.longT); st.longT = null; }
   if (e.button === 2) return;
   if (st.touchI === -2) { st.touchI = -1; return; }
   if (st.touchI !== i) { st.touchI = -1; return; }
   st.touchI = -1;
   if (!here(st.token)) return;
   if (st.flagMode) toggleFlag(i, root);
   else openCell(i, root);
  });
  cell.addEventListener("pointercancel", () => {
   if (!st) return;
   if (st.longT) { clearTimeout(st.longT); st.longT = null; }
   st.touchI = -1;
  });
 }

 function ensureBoard(safe) {
  if (!st || st.mine) return;
  const mine = layOres(safe);
  const board = mine.map((m, i) => (m ? -1 : countAdj(mine, i)));
  st.mine = mine;
  st.board = board;
  st.phase = "play";
 }

 function toggleFlag(i, root) {
  if (!st || st.phase === "win" || st.phase === "lose") return;
  if (st.open[i]) return;
  st.flag[i] = !st.flag[i];
  paintCells(root);
  const left = root.querySelector("#cm-left");
  if (left) left.textContent = "⛏ " + oreLeft();
 }

 /* 광석을 밟음. HITS 회까지 봐 주고, 도달하면 실패. 같은 칸은 한 번만 센다. */
 function bumpHit(root, cells) {
  if (!st || st.phase === "win" || st.phase === "lose") return false;
  const list = Array.isArray(cells) ? cells : [cells];
  let added = 0;
  st.hitAt = st.hitAt || {};
  list.forEach(j => {
   if (j == null || !st.mine[j] || st.hitAt[j]) return;
   st.hitAt[j] = 1;
   st.open[j] = true;
   st.flag[j] = false;
   added++;
  });
  if (!added) return false;
  st.hits = Math.min(HITS(), st.hits + added);
  try { if (typeof sfx === "function") sfx(typeof includeRoot === "function" ? includeRoot("/assets/raw/mg_fail.mp3") : "/assets/raw/mg_fail.mp3") } catch (e) {}
  refreshHud(root);
  paintCells(root);
  if (st.hits >= HITS()) {
   lose(root);
   return true;
  }
  try { if (typeof toast === "function") toast("⛏ 광석! 남은 실수 " + hitsLeft() + "회"); } catch (e) {}
  return false;
 }

 function refreshHud(root) {
  if (!root) return;
  const left = root.querySelector("#cm-left");
  if (left) left.textContent = "⛏ " + oreLeft();
  const lives = root.querySelector("#cm-lives");
  if (lives) {
   lives.textContent = heartsText();
   lives.setAttribute("aria-label", "남은 실수 " + hitsLeft());
  }
  const phase = root.querySelector("#cm-phase");
  if (phase) {
   const t = phaseText();
   phase.textContent = t;
   phase.hidden = !t;
  }
 }

 function openCell(i, root) {
  if (!st || st.phase === "win" || st.phase === "lose") return;
  if (st.phase === "ready") {
   ensureBoard(i);
   revealFlood(st.board, st.open, st.flag, i);
   afterOpen(root);
   return;
  }
  /* 출처 5: 코드 */
  if (st.open[i] && st.board[i] > 0 && flagsAround(st.flag, i) === st.board[i]) {
   const hitCells = [];
   around(i).forEach(j => {
    if (st.open[j] || st.flag[j]) return;
    if (st.mine[j]) hitCells.push(j);
    else revealFlood(st.board, st.open, st.flag, j);
   });
   if (hitCells.length && bumpHit(root, hitCells)) return;
   afterOpen(root);
   return;
  }
  if (st.flag[i] || st.open[i]) return;
  if (st.mine[i]) {
   bumpHit(root, [i]);
   if (st.phase !== "lose") afterOpen(root);
   return;
  }
  revealFlood(st.board, st.open, st.flag, i);
  afterOpen(root);
 }

 function afterOpen(root) {
  if (!st || st.phase === "lose" || st.phase === "win") return;
  paintCells(root);
  refreshHud(root);
  if (allSafeOpen(st.mine, st.open)) win(root);
 }

 function lose(root) {
  if (!st || st.phase === "lose" || st.phase === "win") return;
  st.phase = "lose";
  for (let i = 0; i < st.mine.length; i++) if (st.mine[i]) st.open[i] = true;
  paintCells(root);
  refreshHud(root);
  paintEnd(root);
 }

 function win(root) {
  if (!st || st.phase === "win" || st.phase === "lose") return;
  st.phase = "win";
  for (let i = 0; i < st.flag.length; i++) if (st.mine[i]) st.flag[i] = true;
  paintCells(root);
  const phase = root.querySelector("#cm-phase");
  if (phase) phase.textContent = "통과!";
  paintEnd(root);
  claim(root);
 }

 function paintCells(root) {
  if (!st || !root) return;
  root.classList.toggle("cm-flag-mode", !!st.flagMode);
  root.querySelectorAll(".cm-cell").forEach(cell => {
   const i = Number(cell.dataset.i);
   cell.className = "cm-cell";
   cell.textContent = "";
   cell.disabled = st.phase === "win" || st.phase === "lose";
   if (st.flag[i] && !(st.phase === "lose" && st.mine[i]) && !(st.open[i] && st.mine && st.mine[i])) {
    cell.classList.add("flag");
    cell.textContent = "⚑";
    return;
   }
   if (!st.open[i]) {
    cell.classList.add("hid");
    return;
   }
   cell.classList.add("open");
   if (st.mine && st.mine[i]) {
    cell.classList.add("ore");
    if (st.phase !== "lose") cell.classList.add("hit");
    cell.textContent = "⛏";
    return;
   }
   const n = st.board ? st.board[i] : 0;
   if (n > 0) {
    cell.classList.add("n" + n);
    cell.textContent = String(n);
   }
  });
  refreshHud(root);
 }

 function paintEnd(root) {
  if (!root || root.querySelector(".cm-end")) return;
  const box = el("div", "cm-end");
  const msg = el("p", "hint cm-end-msg", "");
  msg.id = "cm-end-msg";
  if (st.phase === "lose") msg.textContent = "실수 " + HITS() + "번, 갱도를 접는다. 다시 파 보자.";
  else msg.textContent = "갱도를 안전하게 훑었다. 보상을 확인하는 중…";
  box.appendChild(msg);
  const btns = el("div", "mg-btns");
  const again = el("button", "btn mg-go", "다시 채굴");
  again.type = "button";
  again.onclick = () => startBoard(root);
  const back = el("button", "btn g", "설명으로");
  back.type = "button";
  back.onclick = () => paintIntro(root);
  btns.append(again, back);
  box.appendChild(btns);
  root.appendChild(box);
 }

 async function claim(root) {
  /* 통과(win) 시에만 청구. 판 도중 이탈은 win 전이라 여기로 오지 않는다. */
  if (!st || st.claimBusy || st.phase !== "win") return;
  const token = st.token;
  const msg = root && root.querySelector("#cm-end-msg");
  const left = typeof cmLeft === "function" ? cmLeft() : 0;
  if (left <= 0) {
   if (msg) msg.textContent = "판은 깼다. 오늘은 이미 보상 한도(" + (typeof cmMax === "function" ? cmMax() : 3) + "회)를 채웠다.";
   return;
  }
  st.claimBusy = true;
  try { if (typeof loadingShow === "function") loadingShow("철광석을 받는 중…"); } catch (e) {}
  let text = "";
  try {
   const res = typeof cmClaimPass === "function" ? await cmClaimPass() : { ok: 0, why: "err" };
   if (res && res.ok && res.why !== "dup") {
    const ore = Math.max(0, Math.floor(Number(res.ore) || 0));
    text = ore
     ? ("요새 철광석 +" + ore + " · 오늘 " + (res.cmN != null ? res.cmN : "?") + "/" + (res.max || 3))
     : ("보상 확정 · 오늘 " + (res.cmN != null ? res.cmN : "?") + "/" + (res.max || 3));
    try { if (typeof toast === "function") toast("⛏ " + text); } catch (e) {}
    try { if (typeof dexAdd === "function") dexAdd("it", "m_ore"); } catch (e) {}
   } else if (res && res.why === "cap") {
    text = "오늘은 이미 보상 한도를 채웠다.";
   } else if (res && res.why === "offline") {
    text = "서버에 연결되어 있지 않아 보상을 받지 못했다.";
   } else if (res && res.why === "timeout") {
    text = "보상 확정이 늦다. 잠시 뒤 가방을 확인해 보자.";
   } else {
    text = "보상을 받지 못했다" + (res && res.why ? " (" + res.why + ")" : "") + ".";
   }
  } catch (e) {
   text = "보상을 받지 못했다.";
  } finally {
   try { if (typeof loadingHide === "function") loadingHide(); } catch (e) {}
   if (st && st.token === token) st.claimBusy = false;
   /* 이탈 후에도 통과분 청구는 유지. UI 문구만 남아 있을 때 갱신. */
   if (text && msg && root && root.isConnected) msg.textContent = text;
  }
 }

 SP_MINI.calowell_mine = { mount, stop };
})();
