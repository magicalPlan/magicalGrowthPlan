/* 협회 시즌 목표 — 매지컬 마치만 서버가 센다. 나머지 행동은 클라 js/guild/season.js gsAdd.
   · 칸: tally/clue/{ID} = {n, 협회별…}. 클라와 같은 칸이라 n 도 같이 올린다.
   · 보상 지급 영수증에 ok:1 이 찍힌 직후, 참가자가 MARCH_GUILD 회원이면 +1(성공·실패 모두).
   · 소속은 지급 때 이미 읽은 계정 c 에서 본다. 추가 읽기 없음. 실패해도 지급에는 영향 없다.
   ID · KEY · MARCH_GUILD 는 data/guild/season.js 의 id · key · act:"march" 협회와 같게 둔다.
   배포: grantMarchCore 를 쓰는 expireMarch · xVoteDue · roomCalc */
"use strict";

const {ServerValue} = require("firebase-admin/database");
const {EVENT_SEASONS} = require("./account/event-seasons");

const ID = "guild-s3";
const KEY = "nutcracker";
const MARCH_GUILD = "boqian";

async function addGuildMarch(db, c, now) {
  if (!c || c.guild !== MARCH_GUILD) return;
  const s = EVENT_SEASONS.find(x => x.key === KEY);
  if (!s || now < s.from || now >= s.to) return;
  try {
    await db.ref("tally/clue/" + ID).update({n: ServerValue.increment(1), [MARCH_GUILD]: ServerValue.increment(1)});
  } catch (e) { /* 집계 실패는 무시 */ }
}

module.exports = {addGuildMarch};
