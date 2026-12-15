나루 사이트 루트에 올릴 파일
============================
1) 이 폴더(naru-site-root) 안을 사이트 루트(/)에 업로드
   - index.html  → /index.html  (옛 stub 덮어쓰기)
   - _naru/      → /_naru/      (master/_naru 가 아님!)
   - routes.js: /css|/js → R2 Location 에 ?v= 유지 (플랫폼 /master exclude 302는 쿼리 버림)

2) 확인
   - https://(사이트)/_naru/routes.json 이 404 가 아니어야 함
     (exclude 라 공개 안 될 수도 있음 → / 가 master 로 안 가면 성공)
   - https://(사이트)/ 주소창에 /master 없이 앱이 떠야 함
   - https://(사이트)/css/style.css?v=test → Location 이 r2…/master/css/style.css?v=test

3) master/ 아래 앱·자산 배포는 평소처럼 유지
