나루 사이트 루트에 올릴 파일
============================
1) 이 폴더(naru-site-root) 안을 사이트 루트(/)에 업로드
   - index.html  → /index.html  (옛 stub 덮어쓰기)
   - _naru/      → /_naru/      (master/_naru 가 아님!)

2) 확인
   - https://(사이트)/_naru/routes.json 이 404 가 아니어야 함
     (exclude 라 공개 안 될 수도 있음 → / 가 master 로 안 가면 성공)
   - https://(사이트)/ 주소창에 /master 없이 앱이 떠야 함
   - https://(사이트)/js/common/include.js → /master/js/... 로 302 후 200

3) master/ 아래 앱·자산 배포는 평소처럼 유지
