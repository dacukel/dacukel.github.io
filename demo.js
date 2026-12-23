"use strict";
const byId=id=>document.getElementById(id);
function chooseQueue(){
  const priority=Number(byId("priority").value),direct=byId("direct").checked;
  byId("pv").textContent=priority;
  byId("queue").textContent=direct && priority<=50 ? "Кабинет" : "Холл";
  byId("why").textContent=!direct ? "Личное назначение отключено. Остался принтер в холле." :
    priority===50 ? "При равном приоритете личное назначение важнее группового." :
    priority<50 ? "Личное назначение имеет больший приоритет." : "Приоритет группы выше, чем у личного назначения.";
}
function checkAge(){
  const age=Number(byId("age").value);
  byId("seconds").textContent=age+" с";
  byId("verdict").textContent=age<=60 ? "Проверка пройдена" : "Порог превышен";
  byId("timeInfo").textContent=age<=60 ? "Цикл завершился в пределах минуты." : "Стоит проверить задачу.";
}
function copies(){
  const hours=Number(byId("hours").value);
  byId("limit").textContent=hours+" ч";
  byId("old").textContent=hours<72 ? "Устарел" : "В порядке";
}
const buttons=document.querySelectorAll(".demos button");
function show(key){
  buttons.forEach(b=>{
    const active=b.dataset.demo===key;
    b.setAttribute("aria-pressed",String(active));byId(b.dataset.demo).hidden=!active;
  });
}
document.querySelectorAll("[data-demo]").forEach(b=>b.addEventListener("click",()=>show(b.dataset.demo)));
byId("priority").addEventListener("input",chooseQueue);
byId("direct").addEventListener("change",chooseQueue);
byId("age").addEventListener("input",checkAge);
byId("hours").addEventListener("input",copies);
chooseQueue();checkAge();copies();

