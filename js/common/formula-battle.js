/**
 * 전투 및 공격력 산출 변수 정리
 */

const DMG_WEAK_MUL = 1.3;        // 약점 속성 타격 시 배율
const DMG_FIRE_SKILL_MUL = 2.0;  // 홍련의 일격: 몬스터 웨이브 공격 배율
const DMG_LIGHT_SKILL_MUL = 1.5; // 구원의 빛: 타락/절망 레이드 공격 배율
const DMG_FIRE_ATTR_MUL = 1.1;   // 불 속성 패시브: 보스 레이드 피해 +10%
const DMG_LIGHT_ATTR_MUL = 1.1;  // 빛 속성 패시브: 타락 레이드 피해 +10%

/**
 * 보스 레이드 (오전/오후/주간/이벤트) 피해량 산출
 * @param {number}  basePw   = 기본 전투력 ( pw() )
 * @param {number}  efMul    = 패턴 대응 배율 ( ef[0] )
 * @param {boolean} isWeak   = 약점 속성 일치 여부
 * @param {boolean} hasFireAttr = '불' 속성 보유 여부
 * @param {number}  vBonus   = 마을 보너스 ( (VL[C.v] || {}).bd || 1 )
 * @param {number}  [petBonus = 0] = 사역마 보스 보너스 ( petEff("boss") )
 */

function calcBossDamage(basePw, efMul, isWeak, hasFireAttr, vBonus, petBonus = 0) {
    const base = basePw * (2 + Math.random()); // 전투력의 2 ~ 3배
    const weakMul = isWeak ? DMG_WEAK_MUL : 1;
    const fireAttrMul = hasFireAttr ? DMG_FIRE_ATTR_MUL : 1;

    let total = base * efMul * weakMul * fireAttrMul * vBonus * (1 + petBonus);
    /* 불안정한 마력: 전투력 보너스 없음. fx.bossSwing* 확률·구간. 보스·이벤트 보스 공통. 타락 레이드는 해당 없음. */
    if (typeof traitIs === "function" && traitIs(C, "unstable")) {
        const ufx = traitFx(C), p = ufx.bossSwingP != null ? ufx.bossSwingP : .2;
        if (Math.random() < p) {
            const lo = ufx.bossSwingMin != null ? ufx.bossSwingMin : -10, hi = ufx.bossSwingMax != null ? ufx.bossSwingMax : 30;
            const swing = lo + Math.floor(Math.random() * (hi - lo + 1));
            total *= (100 + swing) / 100;
        }
    }
    return Math.max(1, Math.round(total));
}

/**
 * 타락 레이드 (동료 마인) 피해량 산출
 * @param {boolean} [hasLightAttr=false] = '빛' 속성 보유 여부 (+10%)
 */

function calcRaidDamage(basePw, randExtra, isLightSk, petBonus = 0, hasLightAttr = false) {
    const lightSkMul = isLightSk ? DMG_LIGHT_SKILL_MUL : 1;
    const lightAttrMul = hasLightAttr ? DMG_LIGHT_ATTR_MUL : 1;
    const total = (basePw + randExtra) * lightSkMul * lightAttrMul * (1 + petBonus);
    return Math.max(1, Math.round(total));
}