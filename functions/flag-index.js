/* 일일 플래그 인덱스 — RTDB flagIndex/{kind}/…
   · kind: fu | ncloth | calmine | wflight
   · 읽기: 반드시 flagIndex/{kind} 단위( flagIndex 통째 GET 금지 ).
   · 쓰기: Functions 만. 클라 .write:false.
   · TODO(2026-12-21 삭제): 옛 루트 fudaily·ncdaily·cmdaily·wflightdaily 병행 비움.
     이행이 끝나 옛 칸이 비면 LEGACY_ROOT·legacyRef·각 *-daily 의 옛 GET/patch,
     database.rules·규칙 조각의 옛 루트 블록을 제거한다. */
"use strict";

const FLAG_INDEX = "flagIndex";

const KIND = {
  fu: "fu",
  ncloth: "ncloth",
  calmine: "calmine",
  wflight: "wflight"
};

/* TODO(2026-12-21 삭제): 이행용. 옛 칸이 비면 이 맵·legacyRef·리셋 병행 읽기를 지운다. */
const LEGACY_ROOT = {
  fu: "fudaily",
  ncloth: "ncdaily",
  calmine: "cmdaily",
  wflight: "wflightdaily"
};

function flagIndexPath(kind) {
  const rest = Array.prototype.slice.call(arguments, 1);
  return [FLAG_INDEX, kind].concat(rest).filter(function (p) { return p != null && p !== ""; }).join("/");
}

function flagIndexRef(db, kind) {
  return db.ref(FLAG_INDEX + "/" + kind);
}

function legacyRef(db, kind) {
  const root = LEGACY_ROOT[kind];
  return root ? db.ref(root) : null;
}

module.exports = {
  FLAG_INDEX,
  KIND,
  LEGACY_ROOT,
  flagIndexPath,
  flagIndexRef,
  legacyRef
};
