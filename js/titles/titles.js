/* 칭호 보관함 · 획득 검사.
   data/titles/* · TITLE_LIST. main.js 다음(show·save·note).
   titles() UI 끝에서 regPlayer(공개 카드 tn). */

const titleById=id=>TITLE_LIST.find(t=>t[0]===id);
// 칭호 이름: 칭호 번호(id)로 찾고, 없으면 서버에 같이 저장된 이름(tn)을 쓴다.
const tiName = (id, fb) => {
   const t = id && titleById(id);
   return t ? t[1] : typeof fb === "string" ? fb.slice(0, 20) : ""
};
/* 설명문 + 진행도.
   · 빛을 읽는(wf_light14): 등대의 빛 최고 연속일 / 14
   · 그림쟁이(flanders_mg100): 플랜더스 밑그림 플레이 횟수 / 100
   · 성공적인 데뷔탕트(clara_debut): 클라라의 무도회 5만 점 이상 횟수 / 30
   · 대련장의 패왕(du_30): 대련 승리 / 30
   · 희망으로 향하는(wf_light28·히든): 등대의 빛 최고 연속일 / 25 (id 의 28 은 옛 기준. 이미 받은 사람 기록이라 바꾸지 않는다)
   · 찬탈자(s_usurper·히든): 절망의 마인 공격 횟수 / 50
   · 일도양단~마력의 뿌리(mw_0~mw_6): 그 무기를 들고 출정한 횟수 / 200
   히든 칭호는 얻기 전에도 힌트 옆에 진행도가 붙는다(titleHint). */
const TITLE_PROG = {
   wf_light14: ["wfLightMax", 14],
   wf_light28: ["wfLightMax", 25],
   flanders_mg100: ["mgFlanders", 100],
   clara_debut: ["mgClara50k", 30],
   du_30: ["duW", 30],
   s_usurper: ["witchHits", 50],
   mw_0: ["mw0", 200],
   mw_1: ["mw1", 200],
   mw_2: ["mw2", 200],
   mw_3: ["mw3", 200],
   mw_4: ["mw4", 200],
   mw_5: ["mw5", 200],
   mw_6: ["mw6", 200]
};
function titleProg (t, c) {
   const p = t && TITLE_PROG[t[0]];
   if (!p) return "";
   const st = c && c.stats;
   const n = Math.max(0, Math.floor(Number(st && st[p[0]]) || 0));
   return " (" + Math.min(n, p[1]) + "/" + p[1] + ")"
}
function titleDesc (t, c) {
   return t ? String(t[2] || "") + titleProg(t, c) : ""
}
function titleHint (t, c) {
   return t ? "힌트: " + String(t[5] || "") + titleProg(t, c) : ""
}

function titleState () {
   if (!C) return;
   C.titles = Array.isArray(C.titles) ? C.titles : [];
   C.stats = C.stats || {};
   C.stats.upgrades = C.stats.upgrades || 0;
   C.stats.purchases = C.stats.purchases || 0;
   C.stats.gifts = C.stats.gifts || 0;
   C.stats.resonances = C.stats.resonances || 0;
   C.stats.trialWins = C.stats.trialWins || 0;
   C.stats.maxDespair = Math.max(C.stats.maxDespair || 0, C.dz || 0);
   C.stats.maxGold = Math.max(C.stats.maxGold || 0, C.gd || 0);
   C.stats.loginDays = C.stats.loginDays || 1;
   C.stats.lastDay = C.stats.lastDay || new Date().toISOString().slice(0,10);
   C.stats.reachedZero = !!C.stats.reachedZero;
   C.stats.vSeen = C.stats.vSeen && typeof C.stats.vSeen === "object" && !Array.isArray(C.stats.vSeen) ? C.stats.vSeen : {};
   if (C.v && typeof VL !== "undefined" && VL[C.v]) C.stats.vSeen[C.v] = 1;
   C.ti = C.ti || "";
}

function checkTitles () {
   if (!C) return[];
   titleState();
   const fresh = [];
   TITLE_LIST.forEach( t => {
      if (!C.titles.includes(t[0])) {
         let ok = false;
         try { 
            ok =!!t[3](C)
         } catch (e) {
            console.error("checkTitles:", t[0], e)
         }
         if (ok) {
            C.titles.push(t[0]);
            fresh.push(t[0])
         }
      }
   });

   if (fresh.length) {
      note("title", "새 칭호를 얻었다: " + fresh.map(id => titleById(id)[1]).join(", "));
      const sx = fresh.map(titleById).filter(t => t && t[4] === "secret");
      if (sx.length && typeof alertBox === "function") setTimeout(() => {
         alertBox("✧ 히든 칭호 발견", "숨겨져 있던 칭호를 찾아냈다!\n\n" + sx.map(t => "「"+t[1]+"」\n"+t[2]).join("\n\n")+"\n\n칭호 보관함에서 장착할 수 있다.");
         try { ding() } catch (e) {} }, 300);
         save()
   }
   return fresh.map(titleById).filter(Boolean)
}

function titles (msg) {
   if (!C) return;
   
   show("titles");
   setRec("ttl");
   titleState();
   const fresh = checkTitles();
   const cur = titleById(C.ti);
   const cc = $("#title-current");
   cc.innerHTML="";
   const h = document.createElement("h2");
   h.textContent = "현재 장착한 칭호";
   const p = document.createElement("p");
   p.className = "hint";
   p.textContent = cur ? "✦ "+cur[1]+" — "+titleDesc(cur,C):"아직 장착한 칭호가 없다.";
   cc.append(h, p);
   const clear = document.createElement("button");
   clear.type = "button";
   clear.className = "btn g";
   clear.textContent = "칭호 해제";
   clear.onclick = () => {
      C.ti = "";
      save();
      titles("칭호를 해제했다.")
   };
   cc.appendChild(clear);
   clear.disabled = !C.ti;
   
   const earned = $("#title-earned");
   const locked = $("#title-locked");
   earned.innerHTML = "";
   locked.innerHTML = "";
   TITLE_LIST.forEach( (t, i) => {
      const got = C.titles.includes(t[0]);
      const w = document.createElement("div");
      w.className = "chip title-card";
      const copy = document.createElement("div");
      copy.className = "title-copy";
      const name = document.createElement("strong");
      const desc = document.createElement("small");
      const sc = t[4] === "secret";
      if (sc) w.classList.add("secret-ttl");
      name.textContent = got ? (sc ? "✧ " : "✦ ")+t[1]+(sc?" (히든)":""):sc?"🔒 ??? (히든 칭호)":"🔒 "+t[1];
      desc.textContent=got||!sc?titleDesc(t,C):titleHint(t,C);
      copy.append(name, desc);
      w.appendChild(copy);
      if (got) {
         const b = document.createElement("button");
         b.type = "button";
         b.className = "chip";
         b.textContent = C.ti === t[0] ? "장착 중" : "장착";
         b.disabled = C.ti === t[0];
         b.onclick = () => {
            C.ti = t[0];
            save();
            titles("'"+t[1]+"' 칭호를 장착했다.")
         };
         w.appendChild(b);
         earned.appendChild(w)
      } else if (!t[4] || t[4] === "secret") locked.appendChild(w)});
      const secN = TITLE_LIST.filter(t=>t[4]==="secret");
      const secGot = secN.filter(t => C.titles.includes(t[0])).length;
      $("#title-msg").textContent = msg || (fresh.length?"새 칭호 획득: "+fresh.map(t=>t[1]).join(", "):"획득한 칭호 "+C.titles.length+" / "+TITLE_LIST.length+" · 히든 칭호 "+secGot+" / "+secN.length);
      regPlayer()
   }

function titleProgress () {
   if (!C) return;
   titleState();
   checkTitles()
}

