/* 마을 허브 튜토리얼.
   data/game.js TUT·TUT_DONE. village hub 가 drawTut. 칭호 탭 #tut-re 다시 보기. */

$("#tut-re").onclick=()=>{C.tut=C.tut||{};C.tut.got=C.tut.got&&typeof C.tut.got==="object"?C.tut.got:{};C.tut.hide=0;C.tut.fold=0;save();hub()};
/* tut 에 fold·hide 만 있고 got 이 없으면(옛 저장) t.got['pf'] 에서 로그인 직후 마을 그리기가 깨진다. */
function drawTut(){const box=$("#tutbox");if(!box||!C)return;C.tut=C.tut||{};C.tut.got=C.tut.got&&typeof C.tut.got==="object"?C.tut.got:{};const t=C.tut;box.innerHTML="";if(t.hide)return;
 const ok=TUT.map(x=>{let v=false;try{v=!!x[3](C)}catch(e){}return v}),got=TUT.filter(x=>t.got[x[0]]).length,all=got===TUT.length;
 const w=elT("div","tut"),hd=elT("div","");hd.style.cssText="display:flex;justify-content:space-between;align-items:center;gap:8px";hd.append(elT("h2","","튜토리얼 · "+got+" / "+TUT.length));
 const fold=elT("button","chip",t.fold?"펼치기 ▼":"접기 ▲");fold.type="button";fold.style.cssText="flex:0 0 auto;min-width:0;padding:5px 12px;font-size:.8rem";fold.onclick=()=>{t.fold=!t.fold;save();drawTut()};hd.appendChild(fold);w.appendChild(hd);
 if(!t.fold){w.appendChild(elT("p","tut-intro","마법소녀로 계약한 것을 환영한다. 출정과 보스로 강해지고, 친구와 함께 절망을 견디자. 절망도가 100이 되면 타락해 마수가 되고, 친구들이 되돌려 줘야 한다. 절망도는 10분마다 10씩 저절로 내려가고, 공명·선물·희망의 결정으로도 낮출 수 있다. 아래 단계를 하나씩 따라 하면 보상을 받는다."));
  TUT.forEach((x,i)=>{const done=ok[i],claimed=!!t.got[x[0]],r=elT("div","dq"+(claimed?" got":done?" done":"")),cp=elT("div","dq-copy");cp.append(elT("b","",(i+1)+". "+x[1]),elT("small","",x[2]+" · 보상: "+rwTxt(x[4])));
   const acts=elT("div","tut-acts");if(!claimed&&done){const b=elT("button","chip","받기");b.type="button";b.onclick=()=>{if(t.got[x[0]])return;t.got[x[0]]=1;giveRw(x[4]);save();checkTitles();drawTut();toast("튜토리얼 '"+x[1]+"' 보상: "+rwTxt(x[4]))};acts.appendChild(b)}
   else if(!claimed){const b=elT("button","chip","가기");b.type="button";b.onclick=x[5];acts.appendChild(b)}else acts.appendChild(elT("small","","받음"));
   r.append(cp,acts);w.appendChild(r)});
  if(all){const c=elT("div","dq bonus"+(t.done?" got":" done")),cp=elT("div","dq-copy");cp.append(elT("b","","튜토리얼 완료!"),elT("small","",t.done?"모든 단계를 마쳤다. 이제 이 칸은 숨겨도 된다.":"완료 보상: "+rwTxt(TUT_DONE)+", 칭호 '새내기 졸업'"));const b=elT("button","chip",t.done?"숨기기":"받기");b.type="button";
   b.onclick=()=>{if(!t.done){t.done=1;giveRw(TUT_DONE);note("quest","튜토리얼을 모두 마쳤다. "+rwTxt(TUT_DONE)+"과 칭호 '새내기 졸업'을 받았다.");save();checkTitles();drawTut();toast("튜토리얼 완료! "+rwTxt(TUT_DONE))}else{t.hide=1;save();drawTut()}};c.append(cp,b);w.appendChild(c)}
  else{const h=elT("button","chip","튜토리얼 숨기기");h.type="button";h.style.cssText="margin-top:8px;padding:6px 12px;font-size:.8rem";h.onclick=()=>{if(confirm("튜토리얼을 숨길까? 기록 화면의 칭호 탭 아래 '튜토리얼 다시 보기'로 다시 열 수 있다.")){t.hide=1;save();drawTut()}};w.appendChild(h)}}
 box.appendChild(w)}
