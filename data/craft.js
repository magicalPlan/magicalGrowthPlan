/* 공방 제작. data/game.js 다음에 불러야 한다. 동작은 js/create/craft.js, 화면은 html/create/craft.html.
   재료는 아이템과 같은 가방 칸(C.inv)에 m_ 로 시작하는 id로 저장한다. 상점에서는 팔지 않고, 아래 MAT_DROP 에서만 얻는다.
   시즌 초기화 때 다른 아이템과 함께 사라진다. 숫자만 고치면 바뀐다.
   서버 제작표: firebase predeploy 의 scripts/pack-craft.js 가
     RCP·CRAFT_SEASON·CRAFT_C_BONUS·MAT_VIL 을 functions/account/craft-table.js 로 복사한다.
   온라인 제작은 craft/go → Functions craftGo(applyCraft). 클라는 요청·표시만(LOCAL 만 클라 지급). */

/* 재료: [id, 이름, 아이콘, 설명, 얻는 곳] */
const MAT=[
["m_shard","마수의 파편","◆","쓰러뜨린 마수에게서 떨어진 검은 조각. 아직 미약한 마력이 남아 있다.","정기 출정 토벌 성공"],
["m_herb","치유의 약초","🌿","B마을 치유의 숲에서 자라는 풀. 상처와 마음을 함께 달랜다.","장기 토벌 성공"],
["m_ore","요새 철광석","⛏","C마을 대장장이들이 아끼는 단단한 광석.","장기 토벌 성공, 보스 레이드 공격, 이벤트 보스 토벌"],
["m_dew","꿈의 이슬","💧","이름 없는 세계의 꿈과 희망이 맺힌 이슬. 매지컬 랜드의 코어와 같은 빛이 난다.","보스 레이드 공격, 심연 출정, 절망의 재 정화, 이벤트 보스 토벌"],
["m_ash","절망의 재","🌑","절망이 타고 남은 재. 공방에서 정화하면 희망으로 되돌릴 수 있다.","출정 실패, 심연 출정, 장기 토벌 실패"],
["m_crown","검은 왕관의 조각","♚","흘러넘친 절망이 굳었다. 이 절망에는 개성이 없다.","절망의 마인 공격, 공방에서 제작"],
["m_forest","삼림의 조각","🌲","숲의 기운이 듬뿍 담긴 마력석. 이 세상에 적응한 마수로부터 얻을 수 있다. 이따금씩 요정이나 동물이 가지고 놀기도 한다.","위험도 ★~★★★ 정기 출정 토벌 성공 · 사역마 출정 「B마을」"],
["m_coast","해안의 조각","🌊","흔들면 파도 소리가 나는 마력석. 해변가에 종종 밀려오기도 한다. 마수로부터 나오는 듯 하지만, 바다의 마수를 전부 살필 수는 없는 노릇이다. 특유의 성질 탓에 세공이 까다롭다.","위험도 ★★~★★★ 정기 출정 토벌 성공 · 사역마 출정 「A마을」"],
["m_valley","골짜기의 조각","⛰","골짜기 사이에서 먹이를 노리는 마수들이 가진 마력석. 음험한 성질이 마력석의 빛에도 관여했다. 보이는 것과 달리 단단하고 예리하다. 칼로웰의 대장장이들이 소재로 선호한다.","위험도 ★★★ 정기 출정 토벌 성공 · 사역마 출정 「C마을」"],
["m_abyss","심연의 조각","✦","심연에 고인 부정적 감정이 형상화된 것. 가까이 두다 보면, 왜인지 모르게 우울해지는 것 같다.","심연 출정 성공 · 사역마 출정 「D마을」"],
["m_world","세계의 조각","🌐","세계를 담은 모습이 마치 테라리움을 연상케하는 조각. 이름 없는 세계를 지켜준 그대를 위한 찬사","공방에서 제작"],
["m_aspire","염원의 기틀","◈","뛰어난 내구도를 가진 다양한 재료와 제작자 각각의 염원을 담아 빚은 금속 기틀","공방에서 제작"]];
const MATM=Object.fromEntries(MAT.map(m=>[m[0],m]));
/* 검은 왕관의 조각: 절망의 마인(타락 레이드의 🜏)을 한 번 공격할 때마다 MAT_CROWN_P 확률로 1개. 동작은 js/corruption.js 의 공격 부분.
   공방 제작법은 아래 r_crown. 마을 이동권·밀크·특식·세계의 조각 제작에도 쓴다. */
const MAT_CROWN_P=.15;

/* 재료를 얻는 곳: [재료 id | id그룹배열, 개수| [최소,최대], 확률(0~1)]. 표의 줄마다 따로 굴린다.
   · id 가 문자열이면 그 재료. 배열이면 성공 시 후보를 균등 1개(성급 조각 x_s2·x_s3).
   · 개수가 [min,max]면 확률에 걸린 뒤 그 구간에서 균등.
   · 파편·약초·광석·이슬·재(m_*)는 단일 id(구 형식). 오브·총·바람·펫(mat)·수집가 보정이 붙는 칸이다(꿈의 이슬 등).
   · 납품 전용 생활 재료(d_*)는 이 표에 넣지 않는다 → PROD_MAT_DROP·rollProdMats(보정 없음).
   x_ok: 정기 출정·고독한 출정 토벌 성공 / x_hi: 위험도 ★★★ 이상 성공 때 추가 / x_ab: 심연 성공 때 추가 / x_fail: 토벌 실패
   x_s1·x_s2·x_s3: 위험도 ★·★★·★★★ 성공 때 성급 조각. 표마다 줄 1개만(합쳐 한 번 굴림).
     ★ 삼림 / ★★ 삼림·해안 균등 / ★★★ 삼림·해안·골짜기 균등. 성공 시 [1,3], 확률 0.6.
   / x_ab 안의 m_abyss: 심연 성공 때 심연의 조각
   lh_hr: 장기 토벌 성공 때 시간마다 한 번씩 / lh_fail: 장기 토벌을 끝까지 다녀왔지만 실패 / boss: 보스 레이드 공격 1번 */
const MAT_DROP={
 x_ok:[["m_shard",1,1],["m_shard",1,.4],["m_herb",1,.2],["m_ore",1,.2]],
 x_hi:[["m_shard",1,.6],["m_dew",1,.15]],
 x_ab:[["m_dew",1,.6],["m_ash",1,1],["m_abyss",[1,3],.1]],
 x_fail:[["m_ash",1,1],["m_shard",1,.3]],
 /* 성급 조각: 후보를 한 줄로 합쳐 1회만(matPick 균등). */
 x_s1:[["m_forest",[1,3],.6]],
 x_s2:[[["m_forest","m_coast"],[1,3],.6]],
 x_s3:[[["m_forest","m_coast","m_valley"],[1,3],.6]],
 lh_hr:[["m_herb",1,.5],["m_ore",1,.5],["m_shard",1,.3]],
 lh_fail:[["m_ash",2,1]],
 boss:[["m_ore",1,.3],["m_dew",1,.2]]};

/* 납품 전용 생활 재료 드랍(d_* 만). 공방 MAT_DROP 과 별 카테고리.
   · 적용 안 함: 오브(ORB_ITM)·총(GUN_ITM)·바람의 길잡이(pMul)·펫 mat·수집가·마을 MAT_VIL.
   · 꿈의 이슬(m_dew) 등 공방 재료는 MAT_DROP 에 남아 위 보정을 그대로 받는다.
   마치 토벌 성공 시 rollProdMats 로만 추가. 서버 functions/account/drops.js 와 맞춤. */
const PROD_MAT_DROP=[
 ["d_leather",.5],
 ["d_syrup",.5],
 ["d_metal",.5],
 ["d_thread",.5],
 ["d_glitter",.5],
 ["d_harmotion",.5],
 ["d_bighorn",.5]
];
/* 납품 d_* 만 굴림. 반환 {id:개수}. pAdj/pMul/펫 인수를 받지 않는다(보정 경로와 격리). */
function rollProdMats(rand){const got={},R=typeof rand==="function"?rand:Math.random;
 (PROD_MAT_DROP||[]).forEach(row=>{const id=row&&row[0],p=Number(row&&row[1]);
  /* d_ 만 허용. MAT_DROP 혼입·오기재 방지. */
  if(!id||String(id).indexOf("d_")!==0)return;
  if(R()<Math.max(0,Math.min(1,isFinite(p)?p:.5)))got[id]=(got[id]||0)+1});
 return got}

/* 기록 화면의 재료 칸이 이 이름을 그대로 쓴다. 표 키를 더하면 여기에도 한 줄을 넣는다. */
const MAT_WHERE={
 x_ok:"정기 출정·고독한 출정 토벌 성공",
 x_hi:"위험도 ★★★ 이상 토벌 성공 (추가)",
 x_ab:"심연 출정 성공 (추가)",
 x_fail:"토벌 실패",
 x_s1:"위험도 ★ 토벌 성공 (성급 조각 1회)",
 x_s2:"위험도 ★★ 토벌 성공 (성급 조각 1회·삼림/해안)",
 x_s3:"위험도 ★★★ 토벌 성공 (성급 조각 1회·삼림/해안/골짜기)",
 lh_hr:"장기 토벌 성공 (시간마다)",
 lh_fail:"장기 토벌 실패",
 boss:"보스 레이드 공격"};
 
/* 마을 특권: B마을은 약초가 나올 때 1개 더, D마을은 절망의 재가 나올 때 1개 더.
   C마을은 오래 전 여왕과의 약속대로 공방 제작(RCP) 때 CRAFT_C_BONUS 확률로 하나를 더 만든다.
   납품 가공(DLV_RCP·dlvDoCraft)에는 적용하지 않는다. 제작 골드는 RCP 정가만(상점 pr 할인·할증 없음). */
const MAT_VIL={B:"m_herb",D:"m_ash"},CRAFT_C_BONUS=.15;
/* 밤하늘천(ncloth) 하루 제작 상한.
   · 계정: c/ncN·c/ncD · 인덱스 flagIndex/ncloth/{ymd}/{uid}
   · 쓰기: 서버만(craftGo 증가 · rfReset 리셋). 클라 표시·낙관 UI.
   · 규칙: scripts/ncloth-rules-fragment.txt (c/ncN·ncD·flagIndex/ncloth .write:false) */
const NCLOTH_DAY_MAX=3;

/* 시즌(회귀)당 1회만 제작할 수 있는 결과물 id.
   만들면 C.scf[id]=1 로 남기고, 회귀(rstShape) 때 C.scf 는 RST_KEEP 밖이라 지워진다. 나중에 같은 제한을 쓰는 아이템은 여기만 추가하면 된다. */
const CRAFT_SEASON={vtown:1};

/* 제작법: [id, 만드는 것(아이템 또는 재료 id), 개수, 필요한 재료 {id: 개수}, 골드, 필요한 마을 공방 단계, 한 줄 설명]
   마을 공방 단계는 마을 시설의 '공방'(data/game.js 의 FAC) 단계다. 마을 사람들이 함께 지을수록 제작법이 늘어난다. */
const RCP=[
["r_mana","mana",1,{m_shard:3},10,0,"파편에 남은 마력을 모아 굳힌다."],
["r_charm","charm",1,{m_herb:1,m_shard:3},0,0,"부적에는 희망이 담겨 있다."],
["r_flag","flag",1,{m_shard:2,m_ore:1},0,0,"우리 함께 나아가니 두려울 것 없다."],
["r_g2","g2",1,{m_herb:1,m_dew:1},0,0,"이 쿠키에는 분명 애정이 있다."],
["r_g4","g4",1,{m_dew:5,m_herb:2,m_ore:2},18,0,""],
["r_prism","prism",1,{m_shard:50,m_dew:30,m_ash:30,m_ore:20,m_herb:20},5000,0,"이는 당신의 또 다른 가능성."],
["r_vtown","vtown",1,{m_ash:50,m_shard:30,m_herb:20,m_crown:5},0,0,"시즌마다 한 번만 만들 수 있다."],
["r_license","license",1,{bond:5,m_shard:60,m_herb:40,m_ore:40,m_dew:30,m_ash:20},3000,0,"보내 준 사역마들이 남긴 유대의 증거를 엮어, 더 많은 마수와 계약할 수 있다는 여왕의 허가를 새긴다."],
["r_milk","milk",1,{bond:3,m_shard:100,m_dew:30,mana:30,m_crown:10},0,0,""],
["r_petcan","petcan",1,{m_shard:30,m_dew:10},60,0,""],
["r_petfeast","petfeast",1,{m_shard:30,m_dew:10,m_crown:3},100,0,""],
["r_trcyan","trcyan",1,{m_forest:20,m_abyss:3},1000,0,""],
["r_trblue","trblue",1,{m_coast:20,m_abyss:3},1000,0,""],
["r_trcast","trcast",1,{m_valley:20,m_abyss:6,bond:5},1000,0,""],
["r_world","m_world",1,{m_forest:60,m_coast:60,m_valley:30,m_abyss:20,m_crown:5},4000,0,""],
["r_crown","m_crown",1,{pfcandy:5,m_shard:30,m_ash:100},500,0,""],
["r_aspire","m_aspire",1,{m_shard:50,m_ore:50,m_ash:100,m_dew:100,candle:10},20000,0,""],
["r_rcp","rcp",1,{m_world:1,m_aspire:1,seal:20,candle:10},10000,0,""],
["r_purify","m_dew",1,{m_ash:3},10,0,"절망의 재를 정화해 꿈의 이슬로 되돌린다."],
["r_ncloth","ncloth",1,{m_shard:10},0,0,"파편을 풀어 밤하늘처럼 짙은 천으로 직조한다. 사역마 장비 제작에 쓴다. 하루 "+NCLOTH_DAY_MAX+"개까지."],
["r_whet","whet",1,{m_ore:3,m_shard:2},0,1,"철광석을 갈아 강화를 지켜 줄 숫돌을 만든다."],
["r_map","map",1,{m_shard:2,m_ash:1,m_herb:1},0,1,"재로 마수의 흔적을 그린 사냥 지도."],
["r_candle","candle",1,{m_ash:2,m_dew:1},20,2,"절망과 희망을 함께 태우는 계약의 촛불."],
["r_seal","seal",1,{m_dew:2,m_ore:2,m_ash:1},30,3,"여왕의 인장은 당신을 보증하는 증표가 된다."],
["r_hope","hope",1,{m_dew:5,m_herb:2,m_shard:2},45,4,"모은 꿈과 희망을 한 알의 결정으로 빚는다."]];
