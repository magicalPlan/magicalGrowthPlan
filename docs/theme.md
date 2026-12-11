# 화면 모드 (다크 / 라이트)

앱의 기본은 **다크(블랙)** 이고, 설정에서 **라이트(화이트)** 로 바꿀 수 있다.  
고른 값은 이 기기 `localStorage`의 `mgr_theme`에 남고, 다음 방문에도 같다.

---

## 동작 요약

| 항목 | 내용 |
|------|------|
| 기본 | 다크. `html`에 `data-theme` 없음 |
| 라이트 | `html[data-theme="light"]` |
| 저장 키 | `mgr_theme` → `"light"` 또는 그 외(다크) |
| 전환 UI | 설정 화면 `#set-theme` → `thmSet` |
| 깜빡임 방지 | [`index.html`](../index.html) head 인라인 스크립트가 CSS보다 먼저 `dataset.theme` 적용 |

코드:

- [`js/main.js`](../js/main.js) `thmSet` / `thmDraw` — 테마 적용·`theme-color` 메타
- 설정 버튼 문구·토글은 설정 화면 JS가 `thmSet`을 호출

---

## CSS 로드 순서

[`index.html`](../index.html) head:

1. `css/style.css` — 다크 기본·공통 레이아웃
2. `css/theme-light.css` — **라이트만** (`html[data-theme="light"] …`)
3. `css/polish.css` — UI 다듬기(다크·라이트 모두, 라이트는 같은 선택자로 덮음)
4. 기타(공용·이벤트 시즌 테마 등)

라이트 전용 색은 가급적 `theme-light.css`에 두고, polish는 구조·여백·공통 톤을 맡는다.

---

## 막대(그래프) 색 — 특이도 주의

다크에서 허브 카드 막대는 [`css/style.css`](../css/style.css)에 종류별로 정해져 있다.

| 막대 | 다크 색 (대략) |
|------|----------------|
| 기본 `.bar i` | 절망·빨강 계열 |
| `.hc-xp .bar i` | 보라 (경험치) |
| `.hc-rep .bar i` | **초록** (평판) `#3a5a4a → #7ec9a0` |
| `.hc-rep-g` | 평판 레벨 원(다크 금테·어두운 바탕) |
| `.hc-dz .bar` | 절망(기본 빨강) + floor 보라 |
| `.doom-n` (D-n) | 회귀 카운트. 라이트는 **폰트색·text-shadow만** 다크와 동일하게 둔다(카드 배경은 라이트 유지) |
| `#shopqn` / `#shopmqn` | 상점 구매 수량. 라이트는 둘 다 `#f8f3ea` 배경(재료 칸만 빠지면 다크 입력칸으로 남음) |
| `.world-fold` / `#v-wev .wev-chapter` / `.clp-story` | 세계관·이벤트 스토리 칸. 라이트는 페이지(`#f4efe6`)보다 한 톤 어둡게 구획 |

라이트에서는 `.hc-grade`만 밝은 배경을 두고 `.hc-rep-g`를 빼먹으면 평판 원만 다크 톤으로 남는다.  
`theme-light.css`에 평판 원·막대 모두 초록 계열로 덮어쓴다.

라이트 `theme-light.css`에는 공통 규칙이 있다.

```text
html[data-theme="light"] .bar i { … 분홍·빨강 그라데이션 … }
```

선택자 특이도가 `.hc-rep .bar i`보다 높아서, **평판 전용 초록을 다시 적어 주지 않으면** 라이트에서 평판 막대도 빨강으로 보인다.  
경험치처럼 종류별 덮어쓰기가 필요하다.

```css
html[data-theme="light"] .hc-rep .bar i {
  background: linear-gradient(90deg, #3a5a4a, #7ec9a0);
}
```

새 막대를 다크에 추가할 때: 라이트에서도 색을 구분해야 하면 `theme-light.css`에  
`html[data-theme="light"] .그클래스 .bar i { … }` 를 같이 넣는다.

---

## 수정 체크리스트

**라이트만 손볼 때**

1. `css/theme-light.css` 수정
2. `index.html`의 `theme-light.css?v=` 올리기

**다크·공통 레이아웃**

1. `css/style.css` 및/또는 `css/polish.css`
2. 해당 `?v=` 올리기
3. 라이트에서 깨지면 `theme-light.css`에 대응 규칙 추가

**테마 전환 로직**

1. `js/main.js` `thmSet` / `thmDraw`
2. head 인라인(`mgr_theme`)과 저장 키 이름을 맞출 것

---

## 관련 파일

| 경로 | 역할 |
|------|------|
| `index.html` (head) | 조기 `data-theme` · CSS 링크 |
| `css/style.css` | 다크 기본 |
| `css/theme-light.css` | 라이트 오버라이드 |
| `css/polish.css` | 다듬기 + 일부 라이트 보정 |
| `js/main.js` | `thmSet` / `thmDraw` |
| `html/setting/setting.html` | 화면 모드 버튼 |
