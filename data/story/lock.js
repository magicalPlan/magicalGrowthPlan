/* 이야기 잠금·목록 플래그. 이벤트 연동: data/event/HANDOFF.md §9
   · 글: data/story/index.json → chapters/*.json
   · STORY_LOCK: pack.js 가 표시 팩 storyLock 으로 세움 (장기 의뢰 단서 칸 · clpStories).
   · WORLD_STORY_OPEN: 세계관 › 이벤트 탭만. CLPN·STORY_LOCK 과 독립.
   대사 수정 시 chapters/*.json ?v= 와 STORY_INDEX_URL v 를 올린다. */
   /*
   테스트 시:: storyLoad().then(book => vnOpen(book.shards.find(s => s.id === "shard-1")))
   새 챕터 추가:: chapters/새파일.json 작성 → index.json chapters 에 한 줄 → 필요 시 WORLD_STORY_OPEN.
   */

const STORY_INDEX_URL=(typeof includeRoot==="function"?includeRoot("/data/story/index.json"):"/data/story/index.json")+"?v=11";
/* 예전 단일 파일 주소. storyLoad 가 index 형태가 아닐 때만 쓰이던 호환용 — 지금은 index 를 쓴다. */
const STORY_URL=STORY_INDEX_URL;

/* STORY_LOCK 은 data/event/pack.js 가 활성(표시) 팩의 storyLock 으로 세운다. */

/* 클라라의 무도회에서 끝까지 마친 0점 횟수. lock.zero 가 있을 때만 본다. */
function storyZeroGot () {
  const st = typeof C !== "undefined" && C && C.stats;
  return Math.max(0, Math.floor(Number(st && st.mgClaraZero) || 0))
}

/* true 면 장기 의뢰 칸에서 그 이야기를 열 수 있다.
   n=단서(물감) 합계, now=밀리초, mg=밑그림 총합(lock.mg 있을 때만 · event_minigame/.../total_amount).
   lock.zero 가 있으면 클라라의 무도회 0점 횟수(stats.mgClaraZero)도 본다. */
function storyFlag (lock, n, now, mg) {
  if (!lock) return false;
  if ((Number(n) || 0) < (Number(lock.n) || 0)) return false;
  if (lock.at != null && (Number(now) || Date.now()) < lock.at) return false;
  if (lock.mg != null && (Number(mg) || 0) < (Number(lock.mg) || 0)) return false;
  if (lock.zero != null && storyZeroGot() < (Number(lock.zero) || 0)) return false;
  return true
}

/* 합계만 충족했는지. 날짜·밑그림 잠금이면 행은 보여 주고 남은 조건만 안내한다. */
function storyReachN (lock, n) {
  return !!lock && (Number(n) || 0) >= (Number(lock.n) || 0)
}

/* lock.mg 가 가리키는 RTDB 칸. 없으면 플랜더스 밑그림 합계. */
function storyMgPath (lock) {
  if (lock && lock.mgPath) return String(lock.mgPath);
  return "event_minigame/flanders/total_amount"
}

/* lock.at(UTC ms)을 한국 시각 기준 'M월 D일 0시' 문구로. */
function storyAtTxt (at) {
  const t = Number(at);
  if (!Number.isFinite(t)) return "";
  const k = new Date(t + 9 * 3600000);
  return (k.getUTCMonth() + 1) + "월 " + k.getUTCDate() + "일 0시"
}

/* 세계관 > 이벤트 탭 전용. open:true 이거나 계정 C.flags.story_flag[id] 가 있으면 버튼이 보인다.
   CLPN·STORY_LOCK 과 별개. 챕터 소제목·lead 는 chapters/*.json, 에피소드 제목은 shards[].title.
   flanders-side3: 전역 open 은 false. 칭호「플랜더스의」→ flandersSideUnlock 이 story_flag 를 켠다.
   flanders-side: 전역 open 은 false. 칭호「콩쿠르 입상」→ flandersConcoursUnlock 이 story_flag 를 켠다.
   nutcracker-middle: 전역 open 은 false. 칭호「쨍그랑!」→ claraMiddleUnlock 이 story_flag 를 켠다.
   nc_clara_retire: 전역 open 은 false. 칭호「한 명을 위한 기사」→ claraRetireUnlock 이 story_flag 를 켠다. */
const WORLD_STORY_OPEN=[
 {id: "shard-1",open:true },
 {id: "shard-2",open:true },
 {id: "shard-3",open:true },
 {id: "shard-4",open:true },
 {id: "shady-merchant-1", open:true },
 {id: "flanders-1", open:true },
 {id: "flanders-2", open:true },
 {id: "flanders-3", open:true },
 {id: "flanders-side", open:false },
 {id: "flanders-4", open: true },
 {id: "flanders-5", open: false },
 {id: "flanders-side2", open: false },
 {id: "flanders-side3", open:false },
 {id: "nutcracker-intro", open:true },
 {id: "nutcracker-1", open:false },
 {id: "nutcracker-2", open:false },
 {id: "nutcracker-3", open:false },
 {id: "nutcracker-4", open:false },
 {id: "nutcracker-middle", open:false },
 {id: "nutcracker-final", open:false },
 {id: "nc_clara_retire", open:false }
];

/* 칭호 flanders_mg 가 있으면 story_flag["flanders-side3"]=1. 이미 켜져 있으면 false.
   저장은 saveIt!==false 일 때. 반환: 이번에 새로 켰으면 true. */
function flandersSideUnlock (saveIt) {
  if (typeof C === "undefined" || !C) return false;
  if (!(C.titles || []).includes("flanders_mg")) return false;
  if (typeof sflagHas === "function" && sflagHas("flanders-side3")) return false;
  if (typeof sflagSet !== "function") return false;
  sflagSet("flanders-side3", 1);
  if (saveIt !== false && typeof save === "function") {
    try { save() } catch (e) {}
  }
  return true
}

/* 칭호 flanders_concours(콩쿠르 입상) → story_flag["flanders-side"]=1.
   모두 합쳐≥200 뒤 밑그림 한 판을 마치면 demo.js 가 stats.mgFlandersConcours 를 켠다. */
function flandersConcoursUnlock (saveIt) {
  if (typeof C === "undefined" || !C) return false;
  if (!(C.titles || []).includes("flanders_concours")) return false;
  if (typeof sflagHas === "function" && sflagHas("flanders-side")) return false;
  if (typeof sflagSet !== "function") return false;
  sflagSet("flanders-side", 1);
  if (saveIt !== false && typeof save === "function") {
    try { save() } catch (e) {}
  }
  return true
}

/* 칭호 clara_crash(쨍그랑!)가 있으면 story_flag["nutcracker-middle"]=1. 이미 켜져 있으면 false.
   저장은 saveIt!==false 일 때. 반환: 이번에 새로 켰으면 true. */
function claraMiddleUnlock (saveIt) {
  if (typeof C === "undefined" || !C) return false;
  if (!(C.titles || []).includes("clara_crash")) return false;
  if (typeof sflagHas === "function" && sflagHas("nutcracker-middle")) return false;
  if (typeof sflagSet !== "function") return false;
  sflagSet("nutcracker-middle", 1);
  if (saveIt !== false && typeof save === "function") {
    try { save() } catch (e) {}
  }
  return true
}

/* 칭호 clara_knight(한 명을 위한 기사)가 있으면 story_flag["nc_clara_retire"]=1. 이미 켜져 있으면 false.
   저장은 saveIt!==false 일 때. 반환: 이번에 새로 켰으면 true. */
function claraRetireUnlock (saveIt) {
  if (typeof C === "undefined" || !C) return false;
  if (!(C.titles || []).includes("clara_knight")) return false;
  if (typeof sflagHas === "function" && sflagHas("nc_clara_retire")) return false;
  if (typeof sflagSet !== "function") return false;
  sflagSet("nc_clara_retire", 1);
  if (saveIt !== false && typeof save === "function") {
    try { save() } catch (e) {}
  }
  return true
}
