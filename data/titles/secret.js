/* 칭호: 히든. 얻기 전에는 이름 대신 힌트만 보인다. 형태는 models/title.js. */
const TITLE_SECRET=[
["s_99","아흔아홉","절망도가 정확히 99에서 멈춰 섰다.",c=>(c.dz||0)===99&&!c.fall,"secret","한 걸음만 더 가면 끝이었다."],
["s_edge","벼랑 끝의 희망","절망도 95 이상까지 무너졌다가 타락하지 않고 0까지 회복했다.",c=>!!c.stats?.edgeHope,"secret","가장 깊은 곳에서 가장 높은 곳으로."],
["s_midnight","자정의 마법","한국 시각 자정 직후(0시 0분~9분)에 마법을 펼쳤다.",c=>{const d=new Date(Date.now()+9*3600000);return d.getUTCHours()===0&&d.getUTCMinutes()<10},"secret","날짜가 바뀌는 순간에만 열리는 문."],
["s_dawn","새벽의 파수꾼","새벽 3시~4시(한국 시각)에 출정에 성공했다.",c=>!!c.stats?.dawnWin,"secret","모두가 잠든 시간에도 누군가는 싸운다."],
["s_clutch","기적의 역전","절망도 90 이상인 채로 출정에 성공했다.",c=>!!c.stats?.clutch,"secret","무너지기 직전에 거둔 승리."],
["s_broke","빈털터리 구세주","골드를 500 이상 가져 본 뒤 0골드가 되었다.",c=>(c.gd||0)===0&&(c.stats?.maxGold||0)>=500,"secret","주머니가 비어도 마음은 비지 않았다."],
["s_bare","맨손의 심연","무기 없이 심연 출정에 성공했다.",c=>!!c.stats?.abyssBare,"secret","가장 깊은 곳에, 아무것도 들지 않고."],
["s_hoard","마력석 수집광","마력석을 한 번에 30개 이상 모아 두었다.",c=>((c.inv||{}).mana||0)>=30,"secret","반짝이는 것은 쓰지 않고 모은다."],
["s_unlucky","불운한 대장장이","무기 강화에 10번 실패했다.",c=>(c.stats?.upgradeFails||0)>=10,"secret","망치 소리만 요란했다."],
["s_blade","명검의 주인","무기 하나를 최대 단계(+5)까지 강화했다.",c=>Object.values(c.wl||{}).some(v=>Number(v)>=5),"secret","하나만 끝까지 갈고닦았다."],
["s_phoenix","불사조","세 번 이상 타락하고도 S등급에 올랐다.",c=>(c.stats?.falls||0)>=3&&c.g==="S","secret","재 속에서 가장 높이 날아오른다."],
["s_7falls","칠전팔기","일곱 번 타락하고 일곱 번 돌아왔다.",c=>(c.stats?.recovered||0)>=7,"secret","넘어진 횟수보다 한 번 더 일어선다."],
["s_wander","이 세계를 방랑한","A·B·C·D 모든 마을에 소속된 적이 있다.",c=>{const s=c.stats?.vSeen||{};return !!(s.A&&s.B&&s.C&&s.D)},"secret","아직 가야 할 곳을 정하지 못했다."],
["s_shady4","동전을 땅에 버린","무엇이 들어있는지 알 수 없는 상자를 열었다.",c=>(c.stats?.shadyT1||0)>=1000,"secret","하지만 즐겁지 않니? ...후후. 또 오렴!"],
["s_shady1","상인의 의심을 산","가장 높은 등급의 보상을 열 번 얻었다.",c=>(c.stats?.shadyT4||0)>=10,"secret","어머...혹시 투시력이라도 있는 거야?"],
["s_phys","마법(물리)","장비 장착 없이 매지컬 마치를 100번 클리어했다.",c=>(c.stats?.marchBare||0)>=100,"secret","100번을 단련하라. 진정한 강함은 수단에서 오지 않는다."],
["s_march1000","절대적인","매지컬 마치를 1000번 클리어했다.",c=>(c.stats?.huntsWon||0)>=1000,"secret","두려움을 모르고 나아가는 희망은 마수들의 절대적인 적이다."],
/* 전투 수. mDeep = 한 출정에서 실제로 치른 최다 전투, mShort = 총 전투가 2번 이하로 짧아진 출정을 겪음(초반 패배로 일찍 끝난 것은 제외). js/room.js settle */
["s_deep","첩첩산중","매지컬 마치에서 10층 이상의 전투를 경험했다.",c=>(c.stats?.mDeep||0)>=10,"secret","더 깊고, 깊고, 깊고, 깊게 들어가 버리고 만다."],
["s_short","민첩한 하루 되세요","매지컬 마치에서 2층 이하의 전투를 경험했다.",c=>(c.stats?.mShort||0)>=1,"secret","들어갔는데요. 나왔습니다."],
["s_usurper","찬탈자","절망의 마인을 50번 공격했다.",c=>(c.stats?.witchHits||0)>=50,"secret","마인의 왕관을 바스라뜨려라."],
["s_hope_flood","희망도 망이다","가챠에서 희망의 결정을 100개 뽑았다.",c=>(c.stats?.shadyHope||0)>=100,"secret","희망이 흘러넘치고 말았다."],
/* 도감 분류 완성(마법·이벤트·보스·무기·아이템). dexN·dexTot 는 js/dex.js. */
["s_dex_sk","무지개","모든 마법 속성을 도감에 기록했다.",c=>typeof dexN==="function"&&dexN(c,"sk")>=dexTot("sk"),"secret","하나로 시작해 여섯 갈래의 빛으로 갈라진다."],
["s_dex_ev","노련한","모든 이벤트를 도감에 기록했다.",c=>typeof dexN==="function"&&dexN(c,"ev")>=dexTot("ev"),"secret","수도 없는 경험은 당신을 빛나게 만든다."],
["s_dex_bs","타르타로스의 천적","모든 보스를 도감에 기록했다.",c=>typeof dexN==="function"&&dexN(c,"bs")>=dexTot("bs"),"secret","무너지지 않고 지켜낸 자를 위한 찬사."],
["s_dex_wp","다재다능한","모든 무기를 도감에 기록했다.",c=>typeof dexN==="function"&&dexN(c,"wp")>=dexTot("wp"),"secret","하나씩 쥐어라. 그렇게 성장한다."],
["s_dex_it","호기심 많은","모든 아이템을 도감에 기록했다.",c=>typeof dexN==="function"&&dexN(c,"it")>=dexTot("it"),"secret","세상에는 재미있는 아이템이 너무 많아!"]
];
