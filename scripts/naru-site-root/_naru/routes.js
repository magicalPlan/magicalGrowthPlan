/* 나루 사이트 루트 `_naru/routes.js` — 인수인계.
   ────────────────────────────────────────────────────────
   반드시 사이트 맨 위 `/_naru/` 에 둘 것. `master/_naru/` 에 올리면
   나루가 읽지 않아 `/` stub 이 master/ 로 보내 버린다.

   브라우저: / · /#/town · /js/… (앞에 master 없음)
   R2 실파일: master/js|css|… 에만 있음 → 아래 302
   / 요청: 루트 index.html (stub 아님 · 앱 HTML)

   짝: routes.json · 루트 index.html · js/ui/route.js(진입 /)
   근거: https://naru.pub/docs/1.1.0/database 「11 · 라우트」
*/

const ASSET_EXT = /\.(?:js|mjs|css|map|json|png|jpe?g|gif|webp|ico|svg|woff2?|ttf|otf|mp3|mp4|webm|wasm)(?:\?|$)/i;
const LEGACY_ROOTS = new Set(["request", "chat", "board", "friends", "setting", "record"]);
const ASSET_DIR = /^(?:js|css|data|models|assets|html|fonts|img)\//;
const FILE_BASE = "/master";

function hashTarget(parts) {
  let p = parts.join("/");
  if (p === "master") p = "town";
  else if (p.indexOf("master/") === 0) p = p.slice(7);
  if (p === "board") p = "board/forum";
  else if (p === "setting") p = "setting/settings";
  else if (p === "special") p = "request/special";
  else if (p === "minigame1") p = "request/minigame1";
  else if (p === "minigame2") p = "request/minigame2";
  return "/#/" + (p || "town");
}

export default function (ctx, info) {
  const path = String((info && info.path) || (ctx && ctx.path) || "");
  const bare = path.replace(/^\/+/, "").split("?")[0];
  const parts = bare.split("/").filter(Boolean);

  /* / → 루트 앱 HTML. 주소창은 / 유지. (옛 master/ stub 제거 후) */
  if (!parts.length) {
    return { file: "index.html", head: '<base href="/">' };
  }

  /* /master · /master/town… → / 또는 /#/… (자산 /master/js 는 exclude) */
  if (parts[0] === "master") {
    if (parts.length === 1) return { redirect: "/", status: 302 };
    const rest = parts.slice(1).join("/");
    if (ASSET_EXT.test(path) && ASSET_DIR.test(rest)) {
      /* exclude 누락 시에만 여기. 해시로 보내지 않음. */
      return { redirect: FILE_BASE + "/" + rest, status: 302 };
    }
    return { redirect: hashTarget(parts.slice(1)), status: 302 };
  }

  /* 구 SPA /chat · /request… → /#/… */
  if (LEGACY_ROOTS.has(parts[0])) {
    if (parts.length >= 2 && ASSET_EXT.test(path) && ASSET_DIR.test(parts.slice(1).join("/"))) {
      return { redirect: FILE_BASE + "/" + parts.slice(1).join("/"), status: 302 };
    }
    return { redirect: hashTarget(parts), status: 302 };
  }

  /* /js|/css|… → /master/js|… (나루 실파일). 로컬 Live Server 는 Worker 없음. */
  if (ASSET_EXT.test(path) && ASSET_DIR.test(parts.join("/"))) {
    const target = FILE_BASE + "/" + parts.join("/");
    if ("/" + bare !== target) return { redirect: target, status: 302 };
  }

  return { redirect: "/", status: 302 };
}
