/* 나루 보조 `_naru/routes.js` — scripts/naru-site-root/_naru/routes.js 와 동일 본문.
   pack-naru-root.ps1 이 여기서 루트 stub 용으로 복사한다.
   자산 302 Location 에 ?v= 유지 → r2.naru.pub/{site}/master/… */
const ASSET_EXT = /\.(?:js|mjs|css|map|json|png|jpe?g|gif|webp|ico|svg|woff2?|ttf|otf|mp3|mp4|webm|wasm)(?:\?|$)/i;
const LEGACY_ROOTS = new Set(["request", "chat", "board", "friends", "setting", "record"]);
const ASSET_DIR = /^(?:js|css|data|models|assets|html|fonts|img)\//;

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

function queryString(info) {
  const q = info && info.query;
  if (!q || typeof q !== "object") return "";
  const keys = Object.keys(q);
  if (!keys.length) return "";
  return "?" + keys.map(function (k) {
    return encodeURIComponent(k) + "=" + encodeURIComponent(String(q[k] == null ? "" : q[k]));
  }).join("&");
}

function siteId(info) {
  const origin = String((info && info.origin) || "");
  const m = /^https?:\/\/([^.]+)\.naru\.pub/i.exec(origin);
  return m ? m[1].toLowerCase() : "magicalgrowth";
}

function r2Master(info, rest) {
  return "https://r2.naru.pub/" + siteId(info) + "/master/" + String(rest || "").replace(/^\/+/, "") + queryString(info);
}

function assetRedirect(info, rest) {
  return { redirect: r2Master(info, rest), status: 302, cache: 0 };
}

export default function (ctx, info) {
  const path = String((info && info.path) || (ctx && ctx.path) || "");
  const bare = path.replace(/^\/+/, "").split("?")[0];
  const parts = bare.split("/").filter(Boolean);

  if (!parts.length) {
    return { file: "index.html", head: '<base href="/">' };
  }

  if (parts[0] === "master") {
    if (parts.length === 1) return { redirect: "/", status: 302, cache: 0 };
    const rest = parts.slice(1).join("/");
    if (ASSET_EXT.test(path) && ASSET_DIR.test(rest)) {
      return assetRedirect(info, rest);
    }
    return { redirect: hashTarget(parts.slice(1)), status: 302, cache: 0 };
  }

  if (LEGACY_ROOTS.has(parts[0])) {
    if (parts.length >= 2 && ASSET_EXT.test(path) && ASSET_DIR.test(parts.slice(1).join("/"))) {
      return assetRedirect(info, parts.slice(1).join("/"));
    }
    return { redirect: hashTarget(parts), status: 302, cache: 0 };
  }

  if (ASSET_EXT.test(path) && ASSET_DIR.test(parts.join("/"))) {
    return assetRedirect(info, parts.join("/"));
  }

  return { redirect: "/", status: 302, cache: 0 };
}
