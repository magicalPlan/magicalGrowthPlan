/* 
   ────────────────────────────────────────────────────────
   

   파일 짝
   · _naru/routes.json  … include · exclude(/master 자산은 실파일)
   · js/ui/route.js     … hash ↔ 화면, 진입 /
   · index.html         … <base href="/"> · script /js/…
   · js/common/include.js … includeRoot 는 루트 절대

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
  return "/#/" + (p || "town");
}

export default function (ctx, info) {
  const path = String((info && info.path) || (ctx && ctx.path) || "");
  const bare = path.replace(/^\/+/, "").split("?")[0];
  const parts = bare.split("/").filter(Boolean);

  /* / → 앱 HTML (R2 master/index.html). 주소는 / 유지. */
  if (!parts.length) {
    return { file: "master/index.html", head: '<base href="/">' };
  }

  /* /master… → / 또는 /#/… (브라우저에 master 를 남기지 않음). */
  if (parts[0] === "master") {
    /* /master/js/… 는 exclude. 앱 경로만 / 또는 /#/… 로. */
    if (parts.length === 1) return { redirect: "/", status: 302 };
    return { redirect: hashTarget(parts.slice(1)), status: 302 };
  }

  /* 구 SPA /chat · /request… → /#/… */
  if (LEGACY_ROOTS.has(parts[0])) {
    if (parts.length >= 2 && ASSET_EXT.test(path) && ASSET_DIR.test(parts.slice(1).join("/"))) {
      return { redirect: FILE_BASE + "/" + parts.slice(1).join("/"), status: 302 };
    }
    return { redirect: hashTarget(parts), status: 302 };
  }

  /* /js|/css|… → /master/js|… (나루 실파일). 로컬은 이 Worker 없음. */
  if (ASSET_EXT.test(path) && ASSET_DIR.test(parts.join("/"))) {
    const target = FILE_BASE + "/" + parts.join("/");
    if ("/" + bare !== target) return { redirect: target, status: 302 };
  }

  return { redirect: "/", status: 302 };
}
