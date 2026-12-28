/* 서버용 계정 API.
   accounts/{uid} 작은 경로 PATCH·경험 레벨 동기화·출정 재료/단서 굴림·배율.
   클라 js/db/account.js 와 역할이 같고, 여기는 Cloud Functions(Admin) 전용. */
const xp = require("./xp");
const write = require("./write");
const drops = require("./drops");
const boost = require("./boost");
const petTraits = require("./pet-traits");
const petEq = require("./pet-eq");
const craftTable = require("./craft-table");
const craft = require("./craft");

module.exports = {
  lvOf: xp.lvOf,
  xpAt: xp.xpAt,
  applyMarchPay: write.applyMarchPay,
  ensureMarchNote: write.ensureMarchNote,
  pushMarchFailNote: write.pushMarchFailNote,
  accountExists: write.accountExists,
  addClueTally: write.addClueTally,
  rollMats: drops.rollMats,
  rollProdMats: drops.rollProdMats,
  rollClp: drops.rollClp,
  marchDropTables: drops.marchDropTables,
  matRowIds: drops.matRowIds,
  matPick: drops.matPick,
  matPool: drops.matPool,
  pickMat: drops.pickMat,
  PROD_MAT_DROP: drops.PROD_MAT_DROP,
  seedHash: drops.seedHash,
  rng: drops.rng,
  CLP: drops.CLP,
  GUN_EGG: boost.GUN_EGG,
  GUN_ITM: boost.GUN_ITM,
  ORB_ITM: boost.ORB_ITM,
  ORB_EX: boost.ORB_EX,
  loadMarchBoost: boost.loadMarchBoost,
  marchMuls: boost.marchMuls,
  marchSide: boost.marchSide,
  todayStr: boost.todayStr,
  grantPetTraits: petTraits.grantPetTraits,
  petTraitEff: petTraits.petTraitEff,
  peqEff: petEq.peqEff,
  peqEffAll: petEq.peqEffAll,
  peqBaseVal: petEq.peqBaseVal,
  peqSsVal: petEq.peqSsVal,
  peqMake: petEq.peqMake,
  PET_EQ: petEq.PET_EQ,
  PET_EQ_SS: petEq.PET_EQ_SS,
  petEff: boost.petEff,
  MAT_DROP: drops.MAT_DROP,
  /* 공방 제작표. data/craft.js → scripts/pack-craft.js → craft-table.js */
  RCP: craftTable.RCP,
  RCP_BY_ID: craftTable.RCP_BY_ID,
  CRAFT_SEASON: craftTable.CRAFT_SEASON,
  CRAFT_C_BONUS: craftTable.CRAFT_C_BONUS,
  craftRecipe: craftTable.recipe,
  applyCraft: craft.applyCraft
};
