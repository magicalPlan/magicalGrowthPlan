/* 무기. 가방의 무기 칸과 상점의 무기 칸.
   main.js 다음에 불러야 한다. 강화 단계와 장착, 성공 확률은 js/common/formula.js 의 wlv, eq, wup, upr 을 그대로 부른다. */
/* WP 인덱스 → /assets/equipments/*.png. 0칼 1총 2낫 3방패 4오브 5완드 6스태프.
   /assets 절대 경로 — SPA 세부 URL 에서도 깨지지 않게. */
const WP_FILE=["sword_1","gun_1","sickle_1","shield_1","orb_1","wand_1","staff_1"],WP_IMG_V=1;
function wpIc(i,cls){if(!(i>=0)||typeof WP_FILE==="undefined"||!WP_FILE[i])return null;
 const img=document.createElement("img");img.src=(typeof includeRoot==="function"?includeRoot("/assets/equipments/"+WP_FILE[i]+".png"):"/assets/equipments/"+WP_FILE[i]+".png")+"?v="+WP_IMG_V;img.alt="";img.width=64;img.height=64;img.decoding="async";img.className="wp-ic"+(cls?" "+cls:"");return img}
/* 무기 목록 아래의 강화 설명. 칸은 html/bag/bag.html 의 #bgwh.
   화면에 적히는 숫자는 여기서 만든다. 설명을 고칠 때는 이 함수를 고친다.
   · 최대 단계와 기본 성공 확률: data/game.js 의 UPR. 앞칸부터 +0→+1, +1→+2 … 이고, 칸 수가 최대 단계다.
   · 마력석: 아래 강화 버튼의 cost 와 같다. 지금 단계 L 에서 다음은 L+1 개(+0 은 1개, 마지막 단계는 UPR 칸 수만큼).
   · 확률에 더해지는 값: js/common/formula.js 의 upr. 대장간(시설 forge) 단계마다 +2.
     마을 보너스는 data/game.js VL 의 up(지금 C마을 5). 사역마는 petEff("up"). 합은 100 을 넘기지 않는다.
   · 실패: 단계는 그대로이고 마력석만 사라진다. 보호의 숫돌(아이템 whet)을 준비해 두면 숫돌이 깨지고 마력석을 돌려받는다. 남은 숫돌은 다시 준비된다. 동작은 아래 강화 버튼.
   · 전투력: js/common/formula.js 의 wup. 칼(무기 0번)은 단계마다 3, 다른 무기는 단계마다 1.
   · 총(1): 전투력은 기본 6·강화 +1. 특수(장착 시)는 GUN_EGG(알 +단계×0.5%p)·GUN_ITM(재료 −5%p). 시험 운 보정은 없음.
   · 낫(2): 전투력 기본 10·강화 +1(+5=15). 대성공(SCY_CRIT) 유지, 출정 후 절망 +SCY_DZ(3).
   · 방패(3): 전투력 기본 8·강화 +1. 파티 절망 상승 −단계×SHIELD_DZ(1%p, 합산). 실패·시험 완화는 없음.
   · 오브(4): 전투력 기본 6·강화 +1. 재료 +단계×ORB_ITM(2%p), 획득하는 경험치 −ORB_EX(5%). 공명 보너스 없음.
   · 완드(5): 전투력 기본 8·강화 +1. 출정 경험 +단계×WAND_EX(2%).
   · 스태프(6): 전투력 기본 8·강화 +1. 파티 전투력 +단계(파티 내 최댓값, 옛 고정 +2·합산 삭제). */
function bagUpHint(){const el=$("#bgwh");if(!el||typeof UPR==="undefined")return;const max=UPR.length;
 el.innerHTML="";
 el.append(elT("p","","마력석으로 가진 무기를 강화한다. 최대는 +"+max+"이다. 그리하여 강화한 무기는 각자에게 어울리는 형상으로 빚어진다."),
  elT("p","","강화 실패 시 마력석이 사라진다. 보호의 숫돌을 준비해 두면 실패할 때 숫돌이 대신 깨지고 마력석을 돌려받는다."))
}
/* 가방·툴팁용 특수효과 문구. L 은 지금 강화 단계(현재 수치를 같이 보여 준다).
   실제 식은 data/game.js 상수·js/common/formula.js 와 맞춘다. */
function wpFxTip(i,L){L=Math.max(0,Math.floor(Number(L)||0));
 const pct=x=>{const n=Math.round(Number(x)*1000)/10;return String(n).replace(/\.0$/,"");};
 const ge=typeof GUN_EGG==="number"?GUN_EGG:.005,gi=typeof GUN_ITM==="number"?GUN_ITM:.05;
 const oi=typeof ORB_ITM==="number"?ORB_ITM:.02,oe=typeof ORB_EX==="number"?ORB_EX:.05;
 const we=typeof WAND_EX==="number"?WAND_EX:.02,sd=typeof SHIELD_DZ==="number"?SHIELD_DZ:.01;
 const sc=typeof SCY_DZ==="number"?SCY_DZ:3;
 if(i===0)return "강화 단계마다 전투력 +3";
 if(i===1)return "알 획득 +"+pct(L*ge)+"%p · 재료 획득 −"+pct(gi)+"%p.";
 if(i===2)return "파티 대성공↑(수확의 일격) · 출정 후 절망도 +"+sc+".";
 if(i===3)return "파티 절망 상승 −"+pct(L*sd)+"%p.";
 if(i===4)return "재료 획득 +"+pct(L*oi)+"%p · 획득하는 경험치 −"+pct(oe)+"%.";
 if(i===5)return "출정 경험 +"+pct(L*we)+"%.";
 if(i===6)return "파티 전투력 +"+L;
 return ""}
function bagWeapons(){const wp=$("#bgw");wp.innerHTML="";bagUpHint();
 if(!C.wps.length){wp.innerHTML="<p class='hint'>가진 무기가 없다. 상점에서 살 수 있다.</p>";return}
 C.wps.forEach(i=>{const L=wlv(i),cost=L+1,mx=L>=5,have=C.inv.mana||0,on=C.wp===i,pwBonus=WP[i][3]+wup(i),fx=wpFxTip(i,L);
  const card=elT("div","bag-wp"+(on?" on":""));
  const tip=[WP[i][1],"전투력 +"+pwBonus+(L?" (기본 "+WP[i][3]+" + 강화 "+wup(i)+")":""),fx].filter(Boolean).join("\n");
  card.title=tip;
  const ic=wpIc(i);if(ic){ic.title=tip;card.appendChild(ic)}
  const body=elT("div","bag-wp-body");
  const fxEl=elT("small","bag-wp-fx",fx);fxEl.title=fx;
  body.append(elT("b","",WP[i][0]+(L?" +"+L:"")+(on?" · 장착 중":"")),
   elT("small","",WP[i][1]),
   elT("small","bag-wp-stat","전투력 +"+pwBonus+(mx?" · 최대 강화":" · 다음 강화 "+upr(L)+"%"+(armed("whet")?" · 숫돌 준비됨":""))),
   fxEl);
  card.appendChild(body);
  const acts=elT("div","bag-wp-acts");
  const eqBtn=elT("button","chip",on?"장착 중":"장착");eqBtn.type="button";eqBtn.disabled=on;
  eqBtn.onclick=()=>{C.wp=on?-1:i;save();bag(on?WP[i][0]+"을(를) 해제했다.":WP[i][0]+"을(를) 장착했다.")};
  if(on){const off=elT("button","chip","해제");off.type="button";off.onclick=()=>{C.wp=-1;save();bag(WP[i][0]+"을(를) 해제했다.")};acts.append(eqBtn,off)}
  else acts.appendChild(eqBtn);
  const up=elT("button","chip",mx?"최대 강화":"강화 "+upr(L)+"% · 마력석 "+cost);up.type="button";up.disabled=mx||have<cost;
  up.onclick=()=>{if(mx||(C.inv.mana||0)<cost)return;C.inv.mana-=cost;titleState();
   if(Math.random()*100<upr(L)){C.wl["w"+i]=L+1;C.stats.upgrades=(C.stats.upgrades||0)+1;save();checkTitles();bag("강화 성공! "+WP[i][0]+"이(가) +"+(L+1)+"이 되었다.")}
   else{C.stats.upgradeFails=(C.stats.upgradeFails||0)+1;let t;
    if(useItem("whet")){C.inv.mana=(C.inv.mana||0)+cost;t="보호의 숫돌이 대신 깨지면서 마력석 "+cost+"개를 지켜 냈다.";
     const rest=C.inv.whet||0;if(rest>0){C.arm.whet=true;t+=" 남은 숫돌 "+rest+"개 중 하나를 다시 준비했다."}}
    else t="마력석 "+cost+"개가 사라졌다.";
    save();bag("강화 실패. "+WP[i][0]+"은(는) +"+L+" 그대로다. "+t);$("#bgm").style.color="var(--bad)"}};
  acts.appendChild(up);card.appendChild(acts);wp.appendChild(card)})}

/* 상점 무기 칸(#wl). WP 전체를 chip 버튼으로 채운다(구매·장착·해제).
   가로 몇 칸인지는 CSS(#v-shop #wl)가 정한다 — 좁으면 1열, 넓으면 2열. 이 함수는 칸 수만 채운다. */
function shopWeapons(){const w=$("#wl");w.innerHTML="";C.wps=C.wps||[];WP.forEach((it,i)=>{const own=C.wps.includes(i),on=C.wp===i,pc=pr(it[2]),st=on?"장착 중":own?"장착하기":pc+"골드";const b=document.createElement("button");b.type="button";b.className="chip sq";
  b.innerHTML="<b></b><small class='item-feature'></small><small></small>";b.querySelector("b").textContent=it[0]+(wlv(i)?" +"+wlv(i):"");b.querySelector(".item-feature").textContent=it[1]+" 전투력 +"+it[3]+".";b.querySelectorAll("small")[1].textContent=st;
  b.title=it[1]+" 전투력 +"+it[3];b.setAttribute("aria-label",it[0]+", "+st+". 전투력 +"+it[3]);
  b.disabled=!own&&(C.gd||0)<pc;b.setAttribute("aria-pressed",on?"true":"false");
  b.onclick=()=>{if(on){C.wp=-1;shopWrite({wp:-1});shop(it[0]+"을(를) 해제했다.");return}const fields={wp:i};let gInc=null;if(!own){if((C.gd||0)<pc)return;C.gd-=pc;C.wps.push(i);titleState();C.stats.purchases=(C.stats.purchases||0)+1;fields.wps=C.wps;fields["stats/purchases"]=C.stats.purchases;gInc={gd:-pc}}C.wp=i;shopWrite(fields,gInc);checkTitles();shop(it[0]+"을(를) 장착했다.")};w.appendChild(b)})}
