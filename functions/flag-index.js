/* 일일 플래그 인덱스 — RTDB flagIndex/{kind}/…
   · kind: fu | ncloth | calmine | wflight
   · 읽기: 반드시 flagIndex/{kind} 단위( flagIndex 통째 GET 금지 ).
   · 쓰기: Functions 만. 클라 .write:false. */
"use strict";

const FLAG_INDEX = "flagIndex";

const KIND = {
  fu: "fu",
  ncloth: "ncloth",
  calmine: "calmine",
  wflight: "wflight"
};

function flagIndexPath(kind) {
  const rest = Array.prototype.slice.call(arguments, 1);
  return [FLAG_INDEX, kind].concat(rest).filter(function (p) { return p != null && p !== ""; }).join("/");
}

function flagIndexRef(db, kind) {
  return db.ref(FLAG_INDEX + "/" + kind);
}

module.exports = {
  FLAG_INDEX,
  KIND,
  flagIndexPath,
  flagIndexRef
};
