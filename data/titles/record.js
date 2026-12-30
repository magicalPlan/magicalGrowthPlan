/* 칭호: 기록. 대련, 장기 토벌, 고독한 출정, 사역마, 기원. 형태는 models/title.js. */
const TITLE_RECORD=[
["du_1","첫 대련 승리","대련장에서 처음으로 이겼다.",c=>(c.stats?.duW||0)>=1],
["du_10","대련장의 강자","대련장에서 10번 이겼다.",c=>(c.stats?.duW||0)>=10],
["du_30","대련장의 패왕","대련장에서 30번 이겼다.",c=>(c.stats?.duW||0)>=30],
["lh_1","긴 여정","장기 토벌을 처음 끝마쳤다.",c=>(c.stats?.lhDone||0)>=1],
["lh_10","끝없는 순찰","장기 토벌을 10번 끝마쳤다.",c=>(c.stats?.lhDone||0)>=10],
["lh_abyss","심연 변두리의 생환자","12시간 장기 토벌에 성공했다.",c=>!!c.stats?.lhAbyss],
["solo_1","홀로 선 마법소녀","고독한 출정에서 처음으로 이겼다.",c=>(c.stats?.soloWins||0)>=1],
["solo_10","고독한 개척자","고독한 출정에서 10번 이겼다.",c=>(c.stats?.soloWins||0)>=10],
["solo_abyss","심연의 독주","혼자서 심연 출정에 성공했다.",c=>!!c.stats?.soloAbyss],
["retrait","운명을 바꾼 자","운명의 재계약으로 특성을 바꿨다.",c=>(c.stats?.traitChanges||0)>=1],
["pet_1","첫 사역마","사역마의 알을 처음으로 부화시켰다.",c=>(c.pets||[]).length>=1||(c.stats?.hatched||0)>=1],
["pet_10","사랑스러운","처음으로 친밀도 10단계의 사역마를 만들었다.",c=>(c.pets||[]).some(q=>q&&typeof petLv==="function"&&petLv(q)>=10)],
["pet_15","영원히 함께","처음으로 친밀도 15단계의 사역마를 만들었다.",c=>(c.pets||[]).some(q=>q&&typeof petLv==="function"&&petLv(q)>=15)],
["pet_max","마음이 통하는 사이","사역마와의 친밀도가 최고 단계에 이르렀다.",c=>(c.pets||[]).some(q=>q&&typeof petLv==="function"&&typeof petLvCap==="function"&&petLv(q)>=petLvCap(q))],
["pet_leg","전설의 목격자","전설의 사역마를 만났다.",c=>(c.pets||[]).some(q=>q&&(q.sp==="hope"||q.sp==="dragon"))||!!c.stats?.petLeg],
["march_500","두려움을 모르는","매지컬 마치를 500번 클리어했다.",c=>(c.stats?.huntsWon||0)>=500],
["clp_100","단서 수집가","단서 조각을 100개 찾았다.",c=>(c.stats?.clpN||0)>=100],
["clp_goal","드러난 진실","모두와 함께 단서 조각을 모아 숨겨진 진실에 닿았다.",c=>!!c.stats?.clpGoal],
/* 클라라의 무도회: 한 판 5만 점 이상. 횟수는 js/act/mini/clara.js 가 stats.mgClara50k 에 올린다. 진행도 js/titles/titles.js */
["clara_debut","성공적인 데뷔탕트","클라라의 무도회에서 5만 점 이상을 30번 얻었다.",c=>(c.stats&&c.stats.mgClara50k||0)>=30],
/* 첫 0점. 횟수는 js/act/mini/clara.js stats.mgClaraZero. 칭호가 있으면 nutcracker-middle 플래그를 켠다. */
["clara_crash","쨍그랑!","단 건 부수고 쓴 걸 삼키며.",c=>(c.stats&&c.stats.mgClaraZero||0)>=1],
/* 쨍그랑 이후 한 판 10만 점 이상. js/act/mini/clara.js 가 stats.mgClara100k 를 켠다. 칭호가 있으면 nc_clara_retire 플래그. */
["clara_knight","한 명을 위한 기사","더 이상의 무례는 용서치 않겠다.",c=>(c.titles||[]).includes("clara_crash")&&(c.stats&&c.stats.mgClara100k||0)>=1,"secret","더 이상의 무례는 용서치 않겠다."],
/* 이벤트 전용 칭호(pet_snow · pet_flanders 등)는 data/event/pack.js EVENT_PACKS[].titles → EVENT_TITLES. */
["pet_dex","사역마 박사","서로 다른 사역마를 3종 이상 만났다.",c=>Object.keys(c.petSeen||{}).length>=3],
["boss_read","간파의 눈","보스의 패턴에 맞는 대응으로 20번 공격했다.",c=>((c.stats||{}).bossRead||0)>=20],
["dev_1","대련장의 별","대련 이벤트에서 1위를 차지했다.",c=>c.devR===1,"secret","모두와 같은 힘으로 겨뤄 가장 높이 섰다."],
["dev_top","대련 이벤트 입상","대련 이벤트에서 5위 안에 들었다.",c=>c.devR>=1&&c.devR<=5,"secret","수를 읽는 눈이 빛났다."],
["wp_all5","무기고의 주인","일곱 가지 무기를 모두 +5까지 강화했다.",c=>WP.every((w,i)=>(c.wps||[]).includes(i)&&(Number((c.wl||{})["w"+i])||0)>=5)],
/* hidden: 얻기 전에는 '아직 발견하지 못한 칭호' 목록에도 나오지 않는다. */
["founder","최초의 구세주","마법 성장기록의 첫 시절을 함께 지켜 낸 마법소녀에게 주어지는 칭호.",c=>!!c.founder,"hidden"],
["origin","세계의 기원","세계가 막 태어나던 베타 테스트에 함께한 마법소녀에게 주어지는 칭호.",c=>!!c.origin,"hidden"],
["veil","암운을 걷어낸","모두와 함께 암운을 걷어냈다. 다시금, 시간이 같은 자리를 돈다.",c=>!!c.stats?.veil,"hidden"]
];
