/* SPA 폴백: 앱 경로로 직접 들어오거나 새로고침해도 index.html 을 준다.
   주소창의 /chat · /master 등은 그대로 두고, 브라우저 JS(route.js)가 화면을 연다.
   근거: https://naru.pub/docs/1.1.0/database 「11 · 라우트」 — { file } 로 사이트 파일 응답. */
export default function () {
  return { file: "index.html" };
}
