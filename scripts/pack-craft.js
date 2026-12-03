/* 배포 직전: data/craft.js → functions/account/craft-table.js
   firebase.json functions.predeploy. pack-event-seasons.js 와 같은 방식.
   제작법·시즌 1회·C마을 보너스·마을 재료 보너스·MAT_DROP·PROD_MAT_DROP 은 data/craft.js 만 고친다.
   이 스크립트·생성 파일은 직접 고치지 않는다. */
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const root = path.join(__dirname, "..");
const src = fs.readFileSync(path.join(root, "data", "craft.js"), "utf8");
const data = vm.runInNewContext(`${src}\n({RCP,CRAFT_SEASON,CRAFT_C_BONUS,MAT_VIL,MAT_DROP,PROD_MAT_DROP});`);

const RCP = (data.RCP || []).map(r => ({
  id: r[0],
  out: r[1],
  n: r[2],
  need: Object.assign({}, r[3] || {}),
  gold: Math.max(0, Math.floor(Number(r[4]) || 0)),
  workshop: Math.max(0, Math.floor(Number(r[5]) || 0)),
  note: String(r[6] || "")
}));
const byId = {};
RCP.forEach(r => { byId[r.id] = r; });

const out = `/* 자동 생성. 고치지 말 것. scripts/pack-craft.js 가 배포 직전에 다시 만든다.
   출처: data/craft.js (RCP · CRAFT_SEASON · CRAFT_C_BONUS · MAT_VIL · MAT_DROP · PROD_MAT_DROP) */

"use strict";
const RCP = ${JSON.stringify(RCP, null, 2)};
const CRAFT_SEASON = ${JSON.stringify(data.CRAFT_SEASON || {}, null, 2)};
const CRAFT_C_BONUS = ${JSON.stringify(data.CRAFT_C_BONUS)};
const MAT_VIL = ${JSON.stringify(data.MAT_VIL || {}, null, 2)};
const MAT_DROP = ${JSON.stringify(data.MAT_DROP || {}, null, 2)};
const PROD_MAT_DROP = ${JSON.stringify(data.PROD_MAT_DROP || [], null, 2)};
const RCP_BY_ID = ${JSON.stringify(byId, null, 2)};
function recipe(id) {
  return RCP_BY_ID[id] || null;
}
module.exports = {RCP, RCP_BY_ID, CRAFT_SEASON, CRAFT_C_BONUS, MAT_VIL, MAT_DROP, PROD_MAT_DROP, recipe};
`;

const destDir = path.join(root, "functions", "account");
fs.mkdirSync(destDir, {recursive: true});
const dest = path.join(destDir, "craft-table.js");
fs.writeFileSync(dest, out);
const dropKeys = Object.keys(data.MAT_DROP || {}).length;
const prodN = (data.PROD_MAT_DROP || []).length;
console.log("functions/account/craft-table.js (" + RCP.length + " recipes, MAT_DROP " + dropKeys + " keys, PROD_MAT_DROP " + prodN + ")");
