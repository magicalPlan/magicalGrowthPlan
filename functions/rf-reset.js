/* 자정 일일 작업 묶음 (매일 00:00 Asia/Seoul).
   rfReset 한 스케줄 안에서:
     1) runGuardTallyReconcile — 마을 경쟁 guardt 재맞춤
     2) runDlvRfDailyReset — 납품 카드 갱신 횟수 c/dlv/rf=0
     3) runNclothDailyReset — 밤하늘천 일일 제작 c/ncN=0 (만든 사람만)
     4) runFuDailyReset — 마을 시설 이용 flags.flag/{facKey} 리셋
     5) runWfLightDailyReset — 등대의 빛. 어제 이전 인덱스만 지우고, c/wfu 는 오늘 받은 값이 아닐 때만 비운다
     6) runCalmineDailyReset — 칼로웰 채굴 c/cmN=0 (통과한 사람만)
     7) runBossHpDailySeed — 오늘 오전·오후·이번 주 보스 wboss/_hp.hp0 시드
   2~4·6 은 대상 목록만 읽어 accBatch 에 담고, 한꺼번에 쓴다.
   등대의 빛 c/wfu 는 오늘 받은 계정을 덮지 않도록 트랜잭션으로 따로 비운다. 옛 인덱스 삭제만 묶음에 넣는다.
   같은 사람이 여러 작업에 걸려도 계정 문서는 트랜잭션 1회(읽기 1 + 쓰기 1)다.
   tally 날짜는 쓰기가 모두 성공한 뒤에 기록한다.
   배포: firebase deploy --only functions:rfReset,functions:fuForceReset,functions:bossHitHp
   (옛 guardTallyReconcile · dlvRfDailyReset 은 콘솔에서 삭제.
    전원 시설 잠김 복구는 운영자 POST fuForceReset / 공지 탭 버튼.) */
const {onSchedule} = require("firebase-functions/v2/scheduler");
const {runGuardTallyReconcile} = require("./guard");
const {runDlvRfDailyReset} = require("./dlv-rf");
const {runNclothDailyReset} = require("./ncloth-daily");
const {runFuDailyReset} = require("./fu-daily");
const {runWfLightDailyReset} = require("./wflight-daily");
const {runCalmineDailyReset} = require("./calmine-daily");
const {runBossHpDailySeed} = require("./boss/hp");
const {accBatch} = require("./account/acc-io");

function createRfReset(getDatabase) {
  return onSchedule({
    schedule: "every day 00:00",
    timeZone: "Asia/Seoul",
    region: "asia-southeast1",
    timeoutSeconds: 300,
    memory: "256MiB"
  }, async () => {
    const db = getDatabase();
    await runGuardTallyReconcile(db);
    const batch = accBatch();
    await runDlvRfDailyReset(db, {batch});
    await runNclothDailyReset(db, {batch});
    await runFuDailyReset(db, {batch});
    await runWfLightDailyReset(db, {batch});
    await runCalmineDailyReset(db, {batch});
    try {
      await batch.flush(db);
    } finally {
      await runBossHpDailySeed(db);
    }
  });
}

module.exports = {createRfReset};
