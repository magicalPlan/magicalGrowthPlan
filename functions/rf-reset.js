/* 자정 일일 작업 묶음 (매일 00:05 Asia/Seoul).
   rfReset 한 스케줄 안에서:
     1) runGuardTallyReconcile — 마을 경쟁 guardt 재맞춤
     2) runDlvRfDailyReset — 납품 카드 갱신 횟수 c/dlv/rf=0
     3) runNclothDailyReset — 밤하늘천 일일 제작 c/ncN=0 (만든 사람만)
     4) runFuDailyReset — 마을 시설 이용 flags.flag/{facKey} 리셋
     5) runWfLightDailyReset — 등대의 빛 c/wfu=null (받은 사람만, KST)
     6) runCalmineDailyReset — 칼로웰 채굴 c/cmN=0 (통과한 사람만)
   배포: firebase deploy --only functions:rfReset,functions:fuForceReset
   (옛 guardTallyReconcile · dlvRfDailyReset 은 콘솔에서 삭제.
    전원 시설 잠김 복구는 운영자 POST fuForceReset / 공지 탭 버튼.) */
const {onSchedule} = require("firebase-functions/v2/scheduler");
const {runGuardTallyReconcile} = require("./guard");
const {runDlvRfDailyReset} = require("./dlv-rf");
const {runNclothDailyReset} = require("./ncloth-daily");
const {runFuDailyReset} = require("./fu-daily");
const {runWfLightDailyReset} = require("./wflight-daily");
const {runCalmineDailyReset} = require("./calmine-daily");

function createRfReset(getDatabase) {
  return onSchedule({
    schedule: "every day 00:05",
    timeZone: "Asia/Seoul",
    region: "asia-southeast1",
    timeoutSeconds: 300,
    memory: "256MiB"
  }, async () => {
    const db = getDatabase();
    await runGuardTallyReconcile(db);
    await runDlvRfDailyReset(db);
    await runNclothDailyReset(db);
    await runFuDailyReset(db);
    await runWfLightDailyReset(db);
    await runCalmineDailyReset(db);
  });
}

module.exports = {createRfReset};
