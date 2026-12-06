/* Firestore meta/admins → RTDB admins 미러 + Auth admin 클레임.
   원본은 Firestore(콘솔·Admin SDK). RTDB 규칙은 미러를 본다.
   배포: firebase deploy --only functions:adminsSync */
"use strict";

const {onDocumentWritten} = require("firebase-functions/v2/firestore");
const {getAuth} = require("firebase-admin/auth");
const {FS_DB} = require("./fs-meta");

const REGION = "asia-southeast1";

function asAdminMap(data) {
  const out = {};
  if (!data || typeof data !== "object") return out;
  Object.keys(data).forEach(uid => {
    if (uid && (data[uid] === true || data[uid] === 1)) out[uid] = true;
  });
  return out;
}

/**
 * @param {() => import("firebase-admin/database").Database} getDatabase
 */
function createAdminsSync(getDatabase) {
  return onDocumentWritten({
    document: "meta/admins",
    database: FS_DB,
    region: REGION,
    timeoutSeconds: 60,
    memory: "256MiB"
  }, async event => {
    const before = asAdminMap(event.data.before.exists ? event.data.before.data() : null);
    const after = asAdminMap(event.data.after.exists ? event.data.after.data() : null);
    const db = getDatabase();
    try {
      await db.ref("admins").set(Object.keys(after).length ? after : null);
    } catch (e) { /* mirror fail: claims 는 계속 */ }

    const auth = getAuth();
    const uids = new Set([...Object.keys(before), ...Object.keys(after)]);
    for (const uid of uids) {
      const was = !!before[uid];
      const now = !!after[uid];
      if (was === now) continue;
      try {
        const user = await auth.getUser(uid);
        const claims = Object.assign({}, user.customClaims || {});
        if (now) claims.admin = true;
        else delete claims.admin;
        await auth.setCustomUserClaims(uid, claims);
      } catch (e) { /* 없는 uid 등 */ }
    }
  });
}

module.exports = {createAdminsSync, asAdminMap};
