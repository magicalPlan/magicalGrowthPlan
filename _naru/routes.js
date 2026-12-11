/* Hash SPA 보조 라우트 — 인수인계.
   ────────────────────────────────────────────────────────
   화면은 #/town · #/chat (js/ui/route.js). 서버는 /master/ 실파일만 보면 됨.
   여기 Worker 는 SPA 폴백이 아니라:
   · 옛 pathname 딥링크(/master/town·/chat…) → /master/#/… 302
   · 루트·오해 자산(/js/…) → /master/js/… 302

   파일 짝
   · _naru/routes.json  … include(구 딥링크·루트 자산) · exclude(/master 자산)
   · js/ui/route.js     … hash ↔ 화면
   · index.html         … <base href="/master/"> · script 는 /master/…
   · js/common/include.js … INCLUDE_BASE="/master"

   근거: https://naru.pub/docs/1.1.0/database 「11 · 라우트」
*/

const ASSET_EXT = /\.(?:js|mjs|css|map|json|png|jpe?g|gif|webp|ico|svg|woff2?|ttf|otf|mp3|mp4|webm|wasm)(?:\?|$)/i;
const LEGACY_ROOTS = new Set(["request", "chat", "board", "friends", "setting", "record"]);
const ASSET_DIR = /^(?:js|css|data|models|assets|html|fonts|img)\//;
const FILE_BASE = "/master";
const ENTRY = "/master/";

function hashPath(parts) {
  let p = parts.join("/");
  if (p === "master") p = "town";
  else if (p.indexOf("master/") === 0) p = p.slice(7);
  if (p === "board") p = "board/forum";
  else if (p === "setting") p = "setting/settings";
  else if (p === "special") p = "request/special";
  else if (p === "minigame1") p = "request/minigame1";
  return ENTRY + "#/" + (p || "town");
}

export default function (ctx, info) {
  const path = String((info && info.path) || (ctx && ctx.path) || "");
  const bare = path.replace(/^\/+/, "").split("?")[0];
  const parts = bare.split("/").filter(Boolean);

  /* /master/js/… 는 exclude. /master/town 등만 여기로 온다 → hash 로. */
  if (parts[0] === "master") {
    if (parts.length >= 2 && ASSET_EXT.test(path) && ASSET_DIR.test(parts.slice(1).join("/"))) {
      const target = FILE_BASE + "/" + parts.slice(1).join("/");
      if ("/" + bare !== target) return { redirect: target, status: 302 };
    } else if (parts.length === 1) {
      return { file: "master/index.html", head: '<base href="/master/">' };
    } else {
      return { redirect: hashPath(parts.slice(1)), status: 302 };
    }
  }

  /* 구 SPA 루트 /chat · /request/… → /master/#/… */
  if (parts.length >= 1 && LEGACY_ROOTS.has(parts[0])) {
    if (parts.length >= 2 && ASSET_EXT.test(path) && ASSET_DIR.test(parts.slice(1).join("/"))) {
      return { redirect: FILE_BASE + "/" + parts.slice(1).join("/"), status: 302 };
    }
    return { redirect: hashPath(parts), status: 302 };
  }

  /* /js/… 등 루트 자산 오해 → /master/js/… */
  if (parts.length >= 1 && ASSET_EXT.test(path) && ASSET_DIR.test(parts.join("/"))) {
    const target = FILE_BASE + "/" + parts.join("/");
    if ("/" + bare !== target) {
      return { redirect: target, status: 302 };
    }
  }

  return { redirect: ENTRY + "#/town", status: 302 };
}
