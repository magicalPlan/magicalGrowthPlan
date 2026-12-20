/* Firestore meta/admins → Auth admin 클레임.
   원본은 Firestore(콘솔·Admin SDK). RTDB admins 미러는 쓰지 않는다.
   RTDB 규칙은 auth.token.admin == true 를 쓰면 된다(구 root.child('admins') 대체).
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
 * @param {() => import("firebase-admin/database").Database} [getDatabase]
 *   하위 호환용. RTDB 미러는 더 이상 쓰지 않음.
 *   TODO(2026-12-21 삭제): getDatabase 인자. adminsSync 는 Firestore meta/admins 만 본다.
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

    /* 옛 RTDB admins 미러 잔재 제거(한 번이라도 meta/admins 가 바뀌면 비움). */
    if (typeof getDatabase === "function") {
      try {
        await getDatabase().ref("admins").set(null);
      } catch (e) { /* */ }
    }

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
