나루 사이트 루트에 올릴 파일
============================
1) 이 폴더(naru-site-root) 안을 사이트 루트(/)에 업로드
   - index.html  → /index.html  (옛 stub 덮어쓰기)
   - _naru/      → /_naru/      (master/_naru 가 아님!)
   - routes.js: /css|/js 및 /master/css|/master/js → R2 Location 에 ?v= 유지
   - routes.json: /master/css 등을 exclude 하지 말 것(플랫폼 302가 ?v= 버림)

2) 확인
   - https://(사이트)/_naru/routes.json 이 404 가 아니어야 함
     (exclude 라 공개 안 될 수도 있음 → / 가 master 로 안 가면 성공)
   - https://(사이트)/css/style.css?v=test → Location 이 r2…/master/css/style.css?v=test
   - https://(사이트)/master/css/style.css?v=test → 동일하게 ?v=test 유지

3) master/ 아래 앱·자산 배포는 평소처럼 유지
