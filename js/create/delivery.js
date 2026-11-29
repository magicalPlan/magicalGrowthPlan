/* 납품. 제작(공방) 하위 탭.
   화면은 html/create/delivery.html 이고, 본문은 #cf-delivery 안에 붙인다.
   실제 의뢰/보상 로직은 이 파일에 이어 붙이면 된다. */
function craftDeliveryMount(){
 const host=$("#cf-delivery"),inner=$("#cf-delivery-inner");
 if(!host||!inner)return;
 if(inner.parentNode!==host)host.appendChild(inner);
 inner.hidden=false
}
function drawCraftDelivery(msg){
 if(typeof includeHeal==="function"&&!$("#cf-delivery-inner")){includeHeal();return}
 craftDeliveryMount();
 const m=$("#cfdmsg");if(m){m.style.color="var(--mu)";m.textContent=msg||""}
}
craftDeliveryMount();
