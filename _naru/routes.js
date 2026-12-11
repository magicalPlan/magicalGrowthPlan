/* SPA pathname 폴백 — 인수인계 (편법 아님 · 정석).
   ────────────────────────────────────────────────────────
   왜 있나
   · 클라는 /master/town · /master/chat 등 pathname 으로 화면을 연다(js/ui/route.js).
   · 새로고침·북마크는 서버가 그 경로의 “파일”을 찾는다. 실파일은 없고 앱은 index.html.
   · 그래서 include 경로에 index.html 을 준다. Naru { file } · CF/Netlify SPA rewrite 와 동일.

   주소 양식
   · 앱 URL 은 전부 /master/… (마을·채팅·설정·실전 포함).
   · 정적 자산도 R2 magicalgrowth/master/… → /master/js|css|… .
   · 옛 /chat · /request · /board 등은 여기 302 로 /master/… 로 옮김.

   파일 짝
   · _naru/routes.json  … include(/master + 레거시) · exclude(/master 자산)
   · js/ui/route.js     … URL ↔ 화면 · 구 경로 normalize
   · index.html         … <base href="/master/"> · script/link 는 /master/…
   · js/common/include.js … INCLUDE_BASE="/master"

   자산
   · /master/js/… 는 exclude → R2 실파일. Worker 가 index.html 을 주면 안 됨.
   · /chat/js/foo 같은 오해 경로는 /master/js/foo 로 302.

   근거: https://naru.pub/docs/1.1.0/database 「11 · 라우트」
*/

const ASSET_EXT = /\.(?:js|mjs|css|map|json|png|jpe?g|gif|webp|ico|svg|woff2?|ttf|otf|mp3|mp4|webm|wasm)(?:\?|$)/i;
const LEGACY_ROOTS = new Set(["request", "chat", "board", "friends", "setting", "record"]);
const ASSET_DIR = /^(?:js|css|data|models|assets|html|fonts|img)\//;
const FILE_BASE = "/master";

function legacyAppTarget(parts) {
  let p = parts.join("/");
  if (p === "board") p = "board/forum";
  else if (p === "setting") p = "setting/settings";
  else if (p === "special") p = "request/special";
  else if (p === "minigame1") p = "request/minigame1";
  return FILE_BASE + "/" + p;
}

export default function (ctx, info) {
  const path = String((info && info.path) || (ctx && ctx.path) || "");
  const bare = path.replace(/^\/+/, "").split("?")[0];
  const parts = bare.split("/").filter(Boolean);

  /* 구 SPA 루트 → /master/… (북마크·공유 링크). 자산 오해 경로는 파일 루트로. */
  if (parts.length >= 1 && LEGACY_ROOTS.has(parts[0])) {
    if (parts.length >= 2 && ASSET_EXT.test(path) && ASSET_DIR.test(parts.slice(1).join("/"))) {
      return { redirect: FILE_BASE + "/" + parts.slice(1).join("/"), status: 302 };
    }
    return { redirect: legacyAppTarget(parts), status: 302 };
  }

  /* /js/… 등 루트 자산 오해 → /master/js/… */
  if (parts.length >= 1 && ASSET_EXT.test(path) && ASSET_DIR.test(parts.join("/"))) {
    const target = FILE_BASE + "/" + parts.join("/");
    if ("/" + bare !== target) {
      return { redirect: target, status: 302 };
    }
  }

  return {
    file: "index.html",
    head: '<base href="/master/">'
  };
}
