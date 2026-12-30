/* 클라라의 무도회 점수 제출.
   POST /mgClaraSubmit  Authorization: Bearer <idToken>
   body: { s, d, n }  — 판이 끝난 뒤 클라가 한 번만 보낸다.
   서버: 로그인 확인 후 ranking/minigame/clara/{uid} 를 기존 최고보다 높을 때만 갱신.
   배포: firebase deploy --only functions:mgClaraSubmit
   Firestore 규칙: firestore.rules 의 ranking/minigame/clara */
"use strict";

const {onRequest} = require("firebase-functions/v2/https");
const {getAuth} = require("firebase-admin/auth");
const {applyClaraRank} = require("./account/mg-clara");

function createMgClaraSubmit() {
  return onRequest({
    region: "asia-southeast1",
    cors: true,
    timeoutSeconds: 20,
    memory: "256MiB"
  }, async (req, res) => {
    if (req.method === "OPTIONS") {
      res.status(204).send("");
      return;
    }
    if (req.method !== "POST") {
      res.status(405).json({ok: 0, why: "method"});
      return;
    }
    const hdr = String(req.get("Authorization") || "");
    const m = hdr.match(/^Bearer\s+(.+)$/i);
    if (!m) {
      res.status(401).json({ok: 0, why: "auth"});
      return;
    }
    let decoded;
    try {
      decoded = await getAuth().verifyIdToken(m[1]);
    } catch (e) {
      res.status(401).json({ok: 0, why: "token"});
      return;
    }
    const uid = String(decoded.uid || "");
    if (!uid) {
      res.status(401).json({ok: 0, why: "uid"});
      return;
    }
    const body = req.body && typeof req.body === "object" ? req.body : {};
    try {
      const out = await applyClaraRank(uid, body);
      res.status(out.ok ? 200 : 400).json(out);
    } catch (e) {
      res.status(500).json({ok: 0, why: "err"});
    }
  });
}

module.exports = {createMgClaraSubmit};
