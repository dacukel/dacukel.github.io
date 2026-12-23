"use strict";
const byId = id => document.getElementById(id);
function chooseQueue(){
  const priority = Number(byId("priority").value);
  const direct = byId("direct").checked;
  byId("pv").textContent = priority;
  byId("queue").textContent = direct && priority <= 50 ? "Кабинет" : "Холл";
  byId("why").textContent = !direct ? "Личное назначение отключено. Остался принтер в холле." :
    priority === 50 ? "При равном приоритете личное назначение важнее группового." :
    priority < 50 ? "Личное назначение имеет больший приоритет." : "Приоритет группы выше, чем у личного назначения.";
}
function checkAge(){
  const age = Number(byId("age").value);
  byId("seconds").textContent = age + " с";
  byId("verdict").textContent = age <= 60 ? "Цикл завершился в пределах минуты. Проверка пройдена." : "Порог превышен. Стоит проверить задачу.";
}
const planned = byId("events").textContent;
const explanation = byId("interpretation").textContent;
function showLog(){
  const failed = byId("log").value === "failed";
  byId("events").textContent = failed ? "04:14:59   Kernel-Power      41\n04:15:06   EventLog        6005\n04:15:12   EventLog        6008" : planned;
  byId("interpretation").textContent = failed ? "События 41 и 6008 говорят об одном некорректном завершении работы. Причину по этим записям определить нельзя." : explanation;
}
byId("priority").addEventListener("input",chooseQueue);
byId("direct").addEventListener("change",chooseQueue);
byId("age").addEventListener("input",checkAge);
byId("log").addEventListener("change",showLog);
chooseQueue();
checkAge();
showLog();

