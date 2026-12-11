/* SPA pathname 폴백 — 인수인계 (편법 아님 · 정석).
   ────────────────────────────────────────────────────────
   왜 있나
   · 클라는 /master/town · /chat 등 pathname 으로 화면을 연다(js/ui/route.js).
   · 새로고침·북마크는 서버가 그 경로의 “파일”을 찾는다. 실파일은 없고 앱은 index.html.
   · 그래서 include 경로에 index.html 을 준다. Naru { file } · CF/Netlify SPA rewrite 와 동일.

   파일 짝
   · _naru/routes.json  … include(앱 경로) · exclude(정적 자산, Worker 미경유)
   · js/ui/route.js     … URL ↔ 화면. /master/town|store|… 복구됨(루트로 접지 말 것)
   · index.html         … <base href="/"> · script/link 는 / 로 시작
   · js/common/include.js … includeRoot() 로 css·html 경로도 루트 절대

   나중에 고칠 때
   1) 앱 경로를 추가·삭제하면 routes.json include 와 route.js ROUTE_VIEW/routeApply 를 같이.
   2) /master 를 다시 없애면: route.js + 이 폴백 include 의 /master·/master/* + 북마크 이관.
   3) 자산 404(/master/js/…): base·절대경로 먼저. 아래 ASSET redirect 는 안전장치.
   4) exclude 에 /js/* 등이 있어야 정적 파일이 Worker 에 안 먹힘(include 가 /* 로 넓어질 때 특히).

   자산 redirect (안전장치)
   · include /master/* 가 Worker 를 탄다. 상대경로로 /master/js/foo.js 가 오면
     여기에 걸려 index.html 이 스크립트로 나가거나 404 가 났음.
   · 확장자가 자산이면 /js/foo.js 로 302. base·절대경로가 정상이면 거의 안 탄다.
   · 끄거나 좁히기 전에 /master/town 강력 새로고침으로 스크립트 200 을 확인할 것.

   근거: https://naru.pub/docs/1.1.0/database 「11 · 라우트」
*/

const ASSET_EXT = /\.(?:js|mjs|css|map|json|png|jpe?g|gif|webp|ico|svg|woff2?|ttf|otf|mp3|mp4|webm|wasm)(?:\?|$)/i;

export default function (ctx, info) {
  const path = String((info && info.path) || (ctx && ctx.path) || "");
  /* /master/js/… · /chat/css/… → 사이트 루트 실파일. 인수인계: 위 “자산 redirect”. */
  const parts = path.replace(/^\/+/, "").split("/").filter(Boolean);
  if (parts.length >= 2 && ASSET_EXT.test(path)) {
    return { redirect: "/" + parts.slice(1).join("/"), status: 302 };
  }
  return {
    file: "index.html",
    /* file 응답에도 base 를 심어, 상대 URL 이 /master/… 기준으로 풀리지 않게. index.html 과 중복 OK. */
    head: '<base href="/">'
  };
}
