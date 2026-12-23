"use strict";
// Column matching and status names adapted from the AdminHub resource import.
const CatalogCSV = (() => {
  const maxBytes=2*1024*1024, maxRows=5000, maxCols=64;
  const fields={
    name:["Название","наименование","name","title","ресурс","название ресурса"],
    type:["Тип","тип ресурса","type","resource_type","шаблон"],
    company:["Компания","организация","company","клиент"],
    category:["Категория","category","группа","раздел"],
    status:["Статус","status","состояние"],
    identifier:["Основной идентификатор","идентификатор","identifier","адрес","ip","hostname","url"],
    description:["Описание","краткое описание","description","комментарий"]
  };
  const normalize = s => String(s??"").normalize("NFKC").trim().replace(/^["'«»]+|["'«»]+$/gu,"")
    .trim().toLowerCase().replace(/ё/g,"е").replace(/\s+/gu," ");
  const aliases = new Map(Object.entries(fields).flatMap(([key,names])=>names.map(name=>[normalize(name),key])));
  const statuses=new Map();
  for(const [code,names] of Object.entries({
    active:["активен","активный","работает"],inactive:["не используется","неактивен","выключен"],
    maintenance:["обслуживание","на обслуживании"]
  })) for(const name of [code,...names])statuses.set(name,code);
  const omit = new Set(["способы доступа","access_methods","доступы","связей","связи","relations","количество связей","создан","обновлен"]);
  const skip = name => omit.has(normalize(name)) || /парол|секрет|токен|ключ доступа|password|secret|token|api[_ -]?key/i.test(normalize(name));
  function decode(bytes,enc="auto"){
    if(bytes.byteLength>maxBytes)throw Error("Файл больше 2 МиБ.");
    if(enc!=="auto")return {text:new TextDecoder(enc,{fatal:true}).decode(bytes),encoding:enc};
    try{return decode(bytes,"utf-8")}catch{return decode(bytes,"windows-1251")}
  }
  function guess(text){
    let inside=false;
    const counts=new Map([[";",0],[",",0],["\t",0]]);
    for(const ch of text){
      if(ch==='"')inside=!inside;
      if(inside)continue;
      if(ch==='\r'||ch==='\n')break;
      if(counts.has(ch))counts.set(ch,counts.get(ch)+1);
    }
    return [...counts].sort((a,b)=>b[1]-a[1])[0][0];
  }
  function parse(input, delimiter="auto"){
    if(input.length>maxBytes)throw Error("Слишком большой текст.");
    const text=input.replace(/^\uFEFF/,"").replace(/\r\n?/g,"\n").replace(/^(?:[ \t]*\n)+/,"");
    const sep=delimiter==="auto"?guess(text):delimiter;
    if(![";",",","\t"].includes(sep))throw Error("Неизвестный разделитель.");
    const records=[];let row=[],value="",mode="plain";
    const flush=()=>{row.push(value);value="";mode="plain";if(row.length>maxCols)throw Error("Допустимо до 64 колонок.")};
    for(let i=0;i<text.length;i++){
      const ch=text[i];
      if(mode==="quoted"){
        if(ch!=='"')value+=ch;
        else if(text[i+1]==='"'){value+='"';i++}
        else mode="after";
      }else if(ch===sep||ch==="\n"){
        flush();
        if(ch==="\n"){
          if(row.length>1||row[0].trim())records.push(row);
          row=[];
          if(records.length>maxRows+1)throw Error("Допустимо до 5000 строк данных.");
        }
      }else if(mode==="after"){
        if(!/\s/.test(ch))throw Error("Лишний текст после кавычек, запись "+(records.length+1)+".");
      }else if(ch==='"'){
        if(value)throw Error("Кавычка внутри неэкранированного поля, запись "+(records.length+1)+".");
        mode="quoted";
      }else value+=ch;
    }
    if(mode==="quoted")throw Error("Не закрыты кавычки.");
    if(value||row.length||mode==="after"){flush();records.push(row)}
    if(records.length>maxRows+1)throw Error("Допустимо до 5000 строк данных.");
    if(records.length<2)throw Error("Нужны заголовки и хотя бы одна строка данных.");
    const headers=records.shift();
    if(headers.some(h=>h.length>180))throw Error("Заголовок длиннее 180 символов. Проверьте разделитель.");
    const mapping=headers.map(h=>skip(h)?"":aliases.get(normalize(h))||"");
    return {headers,rows:records,sep,mapping};
  }
  function review(data,mapping=data.mapping){
    const {headers,rows}=data;
    const problems=[],present=new Set();
    if(mapping.length!==headers.length)throw Error("Длина схемы не совпадает с заголовком.");
    mapping.forEach((key,i)=>{
      if(!key)return;
      if(!Object.hasOwn(fields,key)||skip(headers[i]))throw Error("Недопустимое поле.");
      if(present.has(key))problems.push("Две колонки назначены полю «"+fields[key][0]+"».");
      present.add(key);
    });
    if(!present.has("name"))problems.push("Укажите колонку с названием ресурса.");
    const keys=Object.keys(fields).filter(key=>present.has(key));
    if(problems.length)return {problems,keys,items:[]};
    const items=[],duplicates=new Map();
    rows.forEach((row,index)=>{
      const issue=[],values={};
      if(row.length!==headers.length)issue.push("Число колонок отличается от заголовка");
      mapping.forEach((key,i)=>{if(key)values[key]=String(row[i]??"").trim()});
      if(!values.name)issue.push("Нет названия");
      if(values.status){
        const code=statuses.get(normalize(values.status));
        if(!code)issue.push("Неизвестный статус");
        else values.status=code;
      }
      if(values.identifier){
        const k=JSON.stringify([values.company,values.type,values.identifier].map(normalize));
        if(duplicates.has(k)){
          const first=duplicates.get(k);
          if(!first.issue.includes("Повтор идентификатора"))first.issue.push("Повтор идентификатора");
          issue.push("Повтор с записью "+first.num);
        }else duplicates.set(k,{num:index+2,issue});
      }
      items.push({num:index+2,values,issue});
    });
    return {problems,keys,items};
  }
  function quote(v){
    let s=String(v??"");
    if(/^[\s\u0000-\u001f]*[=+\-@＝＋－＠]/u.test(s))s="'"+s;
    return '"'+s.replace(/"/g,'""')+'"';
  }
  function output(result,mode){
    if(result.problems.length)throw Error("Сначала исправьте схему колонок.");
    if(mode==="json")return JSON.stringify(result.items.filter(x=>!x.issue.length).map(x=>x.values),null,2);
    const errors=mode==="issues";
    const rows=[errors?["Запись","Проблема"]:result.keys.map(k=>fields[k][0])];
    for(const item of result.items){
      if(errors&&item.issue.length)rows.push([item.num,item.issue.join(". ")]);
      if(!errors&&!item.issue.length)rows.push(result.keys.map(k=>item.values[k]));
    }
    return "\uFEFF"+rows.map(row=>row.map(quote).join(";")).join("\r\n")+"\r\n";
  }
  return {parse,decode,review,output,normalize,fields,skip,maxBytes};
})();
if(typeof module!=="undefined")module.exports=CatalogCSV;

