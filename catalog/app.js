"use strict";
const $=id=>document.getElementById(id);
const example=`Наименование;Тип ресурса;Организация;Идентификатор;Состояние;Связей
Принтер в холле;Принтер;Пример;PR-01;работает;2
Коммутатор;Сеть;Пример;SW-03;на обслуживании;1
Монитор A;Экран;Пример;M-12;активен;0
Монитор Б;Экран;Пример;M-12;активен;0
;Принтер;Пример;PR-04;активен;1
Планшет;Планшет;Пример;T-09;уточнить;0
Сканер;Сканер;Пример;S-08;выключен;0`;
let bytes,filename,data,result,page=0,revision=0;
const pageSize=25;
function element(type,text){const e=document.createElement(type);e.textContent=text;return e}
function clear(){
  revision++;bytes=data=result=null;filename="";$("file").value="";$("errorsOnly").checked=false;
  for(const id of ["mapping","body","head","fileinfo","error","schema","counts","range"])$(id).replaceChildren();
  $("workspace").hidden=$("results").hidden=true;
}
function parse(){
  $("workspace").hidden=$("results").hidden=true;
  $("mapping").replaceChildren();$("error").textContent="";$("fileinfo").textContent="";
  result=null;
  if(!bytes)return;
  try{
    const {text,encoding}=CatalogCSV.decode(bytes,$("charset").value);
    const sep=$("separator").value;
    data=CatalogCSV.parse(text,sep==="tab"?"\t":sep);
    $("fileinfo").textContent=filename+" · "+encoding.toUpperCase()+" · "+(data.sep==="\t"?"табуляция":"разделитель «"+data.sep+"»")+" · записей "+data.rows.length;
    data.headers.forEach((value,i)=>{
      const label=element("label",value||"Столбец "+(i+1));
      const select=document.createElement("select"),blocked=CatalogCSV.skip(value);
      select.add(new Option(blocked?"Исключено из импорта":"Пропустить",""));
      select.disabled=blocked;
      if(!blocked)for(const [key,names] of Object.entries(CatalogCSV.fields))select.add(new Option(names[0],key));
      select.value=data.mapping[i];
      select.onchange=()=>{data.mapping[i]=select.value;review()};
      label.append(select);$("mapping").append(label);
    });
    $("workspace").hidden=false;review();
  }catch(e){$("error").textContent="Не удалось прочитать файл. "+e.message}
}
function review(){
  page=0;result=CatalogCSV.review(data);$("results").hidden=false;
  const bad=result.items.filter(x=>x.issue.length).length,good=result.items.length-bad;
  $("schema").textContent=result.problems.join(" ");
  $("counts").textContent=result.problems.length?"Проверьте поля":"Готово "+good+" · с ошибками "+bad;
  $("csv").disabled=$("json").disabled=!good;$("issues").disabled=!bad;
  const head=document.createElement("tr");
  for(const title of ["№","Проверка",...result.keys.map(k=>CatalogCSV.fields[k][0])])head.append(element("th",title));
  $("head").replaceChildren(head);draw();
}
function draw(){
  if(!result)return;
  const all=$("errorsOnly").checked?result.items.filter(x=>x.issue.length):result.items;
  const start=page*pageSize,end=Math.min(all.length,start+pageSize);
  $("body").replaceChildren();
  for(const item of all.slice(start,end)){
    const row=document.createElement("tr");
    if(item.issue.length)row.className="issue";
    for(const text of [item.num,item.issue.join(". ")||"Готово",...result.keys.map(k=>item.values[k])]){
      const cell=element("td",String(text).length>300?String(text).slice(0,300)+"…":text);row.append(cell);
    }
    $("body").append(row);
  }
  $("range").textContent=all.length?(start+1)+"–"+end+" из "+all.length:"Нет записей";
  $("prev").disabled=!page;$("next").disabled=end>=all.length;
}
function sample(){clear();$("charset").value=$("separator").value="auto";filename="Пример";bytes=new TextEncoder().encode(example);parse()}
$("file").onchange=async e=>{
  const file=e.target.files[0];if(!file)return;
  clear();const fileRevision=revision;
  if(file.size>CatalogCSV.maxBytes){$("error").textContent="Файл больше 2 МиБ.";return}
  try{
    const buffer=await file.arrayBuffer();if(revision!==fileRevision)return;
    bytes=buffer;filename=file.name;parse();
  }catch{if(revision===fileRevision)$("error").textContent="Не удалось открыть файл."}
};
$("errorsOnly").onchange=()=>{page=0;draw()};
$("prev").onclick=()=>{page--;draw()};$("next").onclick=()=>{page++;draw()};
$("charset").onchange=$("separator").onchange=parse;
$("sample").onclick=sample;$("clear").onclick=clear;
for(const mode of ["csv","json","issues"])$(mode).onclick=()=>{
  const text=CatalogCSV.output(result,mode);
  const a=document.createElement("a");
  a.href=URL.createObjectURL(new Blob([text],{type:mode==="json"?"application/json":"text/csv;charset=utf-8"}));
  a.download=mode==="issues"?"issues.csv":"catalog."+mode;
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
};
sample();

