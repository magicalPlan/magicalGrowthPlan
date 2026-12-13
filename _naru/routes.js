/* 나루 보조(선택). 지금 사이트는 /master/ 정적 진입으로도 동작한다.
   `_naru` 를 사이트 루트에 두면: /js → /master/js 302, /chat → /master/#/chat.
   master/_naru 만 있으면 나루는 이 파일을 라우트로 쓰지 않는다(무시되어도 앱은 /master/ 로 됨). */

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
  return FILE_BASE + "/#/" + (p || "town");
}

export default function (ctx, info) {
  const path = String((info && info.path) || (ctx && ctx.path) || "");
  const bare = path.replace(/^\/+/, "").split("?")[0];
  const parts = bare.split("/").filter(Boolean);

  if (!parts.length) {
    return { redirect: FILE_BASE + "/", status: 302 };
  }

  if (parts[0] === "master") {
    if (parts.length === 1) {
      return { file: "master/index.html", head: '<base href="/master/">' };
    }
    const rest = parts.slice(1).join("/");
    if (ASSET_EXT.test(path) && ASSET_DIR.test(rest)) {
      return { redirect: FILE_BASE + "/" + rest, status: 302 };
    }
    return { redirect: hashTarget(parts.slice(1)), status: 302 };
  }

  if (LEGACY_ROOTS.has(parts[0])) {
    if (parts.length >= 2 && ASSET_EXT.test(path) && ASSET_DIR.test(parts.slice(1).join("/"))) {
      return { redirect: FILE_BASE + "/" + parts.slice(1).join("/"), status: 302 };
    }
    return { redirect: hashTarget(parts), status: 302 };
  }

  if (ASSET_EXT.test(path) && ASSET_DIR.test(parts.join("/"))) {
    const target = FILE_BASE + "/" + parts.join("/");
    if ("/" + bare !== target) return { redirect: target, status: 302 };
  }

  return { redirect: FILE_BASE + "/", status: 302 };
}
