# 나루 사이트 루트에 올릴 묶음 만들기.
# 결과: scripts/naru-site-root/
#   index.html     ← 루트 stub 을 이 파일로 덮어씀 (master/ 로 보내지 않음)
#   _naru/routes.* ← 반드시 사이트 맨 위 _naru/ (master/_naru 아님)
#
# 나루 파일 관리에서 사이트 루트(/)에 이 폴더 내용을 올리세요.
# 게임 자산(js/css/…)은 지금처럼 master/ 아래에 두면 됩니다.

$ErrorActionPreference = "Stop"
$root = Split-Path (Split-Path $PSScriptRoot -Parent) -Parent
if (-not (Test-Path (Join-Path $root "index.html"))) {
  $root = Split-Path $PSScriptRoot -Parent
}
$out = Join-Path $PSScriptRoot "naru-site-root"
$naruOut = Join-Path $out "_naru"

if (Test-Path $out) { Remove-Item -Recurse -Force $out }
New-Item -ItemType Directory -Path $naruOut | Out-Null

Copy-Item (Join-Path $root "index.html") (Join-Path $out "index.html") -Force
Copy-Item (Join-Path $root "_naru\routes.js") (Join-Path $naruOut "routes.js") -Force
Copy-Item (Join-Path $root "_naru\routes.json") (Join-Path $naruOut "routes.json") -Force

@"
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
"@ | Set-Content -Encoding utf8 (Join-Path $out "README.txt")

Write-Host "OK: $out"
Get-ChildItem -Recurse $out | ForEach-Object { $_.FullName.Substring($out.Length) }
