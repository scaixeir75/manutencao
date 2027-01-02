import {sheetLines,sheetValues,sheetChanges,sheetErrors,sheetIsEmpty,buildSheetData,previousCounters,counterWarning,isCounter,isSheetRecord,sheetRecordsOn,readSheetValue} from './photo-ai-assisted-core.mjs';
/* Importar folhas 44 de um ficheiro .json escolhido pela pessoa. Abrir o ficheiro nunca grava: primeiro valida-se tudo, depois
   mostra-se a lista e só se grava o que for confirmado. O ficheiro só existe em memória enquanto este ecrã está aberto. */
export const IMPORT_FORMAT='folha44-importar-v1';
const UNSET='Não registado',MAX={bytes:3*1024*1024,sheets:400,number:12,lines:60,text:600,errors:12},KEYS=['data','gasoleo','valores','marcas','relatorio','avisos'];
// Aceita qualquer ano passado; o limite só apanha datas trocadas, como 0026 em vez de 2026.
const FIRST_DATE='1990-01-01',isObject=v=>!!v&&typeof v==='object'&&!Array.isArray(v),pt=iso=>`${iso.slice(8,10)}/${iso.slice(5,7)}/${iso.slice(0,4)}`;
const isDate=text=>{if(typeof text!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(text))return false;const d=new Date(text+'T12:00:00Z');return !Number.isNaN(d.getTime())&&d.toISOString().slice(0,10)===text;};
const quote=value=>`«${String(typeof value==='string'?value:JSON.stringify(value)).slice(0,30)}»`;

/* ───────────── Ler e validar ───────────── */
function readTexts(list,name,fail){
 if(!Array.isArray(list)){fail(`${name}: tem de ser uma lista de linhas.`);return [];}
 if(list.length>MAX.lines)fail(`${name}: tem ${list.length} linhas e o máximo é ${MAX.lines}.`);
 for(const text of list){
  if(typeof text!=='string')fail(`${name}: há uma linha que não é texto.`);
  else if(text.length>MAX.text)fail(`${name}: há uma linha com ${text.length} letras e o máximo é ${MAX.text}.`);
  else if(/[\u0000-\u001f\u007f\u2028\u2029]/.test(text))fail(`${name}: há uma linha com quebras ou símbolos que não são texto.`);
 }
 return list.filter(text=>typeof text==='string').map(text=>text.trim()).filter(Boolean);
}
function readOneSheet(raw,today,fail){
 const date=raw.data,okDate=isDate(date)&&date<=today&&date>=FIRST_DATE;
 if(!isDate(date))fail(`a data ${date===undefined?'falta':quote(date)+' não é válida'}.`);
 else if(date>today)fail('essa data ainda não chegou.');
 else if(date<FIRST_DATE)fail('a data é demasiado antiga.');
 for(const key of KEYS)if(key!=='data'&&!Object.hasOwn(raw,key))fail(`falta «${key}».`);
 for(const key of Object.keys(raw))if(!KEYS.includes(key))fail(`${quote(key)} não é um campo conhecido.`);
 const day=okDate?date:'2026-01-01',lines=sheetLines(day),byReader=new Map(lines.map(l=>[l.reader,l])),values=sheetValues(null,day),doubts=[];
 const take=(id,l,value)=>{
  if(value===''||value===null||value===undefined)return;
  if(typeof value!=='string'||value.length>MAX.number||!readSheetValue(l.input,value).ok)return fail(`${l.valueLabel||l.label}: ${quote(value)} não é um valor válido.`);
  values[l.input]=value.trim();
 };
 take('gerador',byReader.get('gerador'),raw.gasoleo);
 if(Object.hasOwn(raw,'valores')){
  if(!isObject(raw.valores))fail('«valores» não está no formato certo.');
  else for(const [id,value] of Object.entries(raw.valores)){const l=byReader.get(id);if(!l?.input||l.input==='generator')fail(`${quote(id)} não é um valor da folha 44.`);else take(id,l,value);}
 }
 if(Object.hasOwn(raw,'marcas')){
  if(!isObject(raw.marcas))fail('«marcas» não está no formato certo.');
  else for(const [id,mark] of Object.entries(raw.marcas)){
   // Lista opcional do leitor: marcas que ele próprio não deu como certas.
   if(id==='_duvida'){if(!Array.isArray(mark)||mark.some(item=>!byReader.has(item)))fail('a lista de marcas por confirmar não está no formato certo.');else doubts.push(...mark);continue;}
   const l=byReader.get(id);
   if(!l)fail(`${quote(id)} não é uma linha da folha 44.`);
   else if(!['OK','NOK','',null].includes(mark))fail(`${l.label}: a marca ${quote(mark)} não é OK, NOK nem vazio.`);
   else if(mark)values[l.state]=mark;
  }
 }
 values.reportItems=Object.hasOwn(raw,'relatorio')?readTexts(raw.relatorio,'Relatório',fail).join('\n'):'';
 const notices=Object.hasOwn(raw,'avisos')?readTexts(raw.avisos,'Avisos',fail):[];
 // O leitor só dá o vácuo quando a unidade escrita é mbar, e três algarismos só podem ser mbar. Fora disso a unidade fica por preencher.
 if(Math.abs(readSheetValue('vacuum',values.vacuum).value??0)>=100)values.vacuumUnit='mbar';
 if(okDate&&sheetIsEmpty(values,day))fail('não tem nada preenchido.');
 return {date:okDate?date:null,values,notices,doubts:[...new Set(doubts)]};
}
// Texto do ficheiro → {sheets,errors}. Com um só erro, não se aproveita nenhuma folha.
export function readImportFile(text,{today}){
 const errors=[],bad=message=>({sheets:[],errors:[message]});let data;
 try{data=JSON.parse(String(text).replace(/^\uFEFF/,''));}catch{return bad('O ficheiro não está no formato .json ou está incompleto.');}
 if(!isObject(data)||data.formato!==IMPORT_FORMAT)return bad('Este ficheiro não é de folhas 44 para importar.');
 const extra=Object.keys(data).filter(key=>!['formato','folhas'].includes(key));if(extra.length)return bad(`O ficheiro tem um campo desconhecido: ${quote(extra[0])}.`);
 if(!Array.isArray(data.folhas)||!data.folhas.length)return bad('O ficheiro não tem folhas.');
 if(data.folhas.length>MAX.sheets)return bad(`O ficheiro tem ${data.folhas.length} folhas e o máximo é ${MAX.sheets}.`);
 const seen=new Map(),sheets=data.folhas.map((raw,index)=>{
  const name=isDate(raw?.data)?`Folha de ${pt(raw.data)}`:`Folha n.º ${index+1}`,fail=message=>errors.push(`${name}: ${message}`);
  if(!isObject(raw)){fail('não está no formato certo.');return null;}
  const sheet=readOneSheet(raw,today,fail);
  if(sheet.date){if(seen.has(sheet.date))fail(`há duas folhas com esta data (n.º ${seen.get(sheet.date)} e n.º ${index+1}).`);else seen.set(sheet.date,index+1);}
  return sheet;
 });
 return errors.length?{sheets:[],errors}:{sheets:sheets.sort((a,b)=>a.date.localeCompare(b.date)),errors};
}

/* ───────────── Comparar com o que já está gravado ───────────── */
const sameNumber=(id,a,b)=>{const x=readSheetValue(id,a),y=readSheetValue(id,b);return x.ok&&y.ok&&x.value===y.value;};
const linesOf=text=>String(text||'').split('\n').map(s=>s.trim()).filter(Boolean);
/* Registo existente + folha do ficheiro → o que muda. O que no ficheiro está vazio nunca apaga o que já estava gravado (kept). */
export function compareSheet(record,sheet){
 const before=sheetValues(record.structuredData,sheet.date),after={...before},kept=[],v=sheet.values;
 for(const l of sheetLines(sheet.date)){
  if(l.input){if(v[l.input])after[l.input]=v[l.input];else if(before[l.input])kept.push(l.valueLabel||l.label);}
  if(v[l.state]!==UNSET)after[l.state]=v[l.state];else if(before[l.state]!==UNSET)kept.push(`${l.label} (estado)`);
 }
 // A unidade do vácuo não vem no ficheiro: só se escreve com um valor novo.
 if(v.vacuum&&!sameNumber('vacuum',v.vacuum,before.vacuum))after.vacuumUnit=v.vacuumUnit||before.vacuumUnit;
 const saved=linesOf(before.reportItems),mine=linesOf(v.reportItems);
 if(saved.some(s=>!mine.includes(s)))kept.push('linhas do relatório');
 after.reportItems=[...saved,...mine.filter(s=>!saved.includes(s))].join('\n');
 return {before,after,kept,changes:sheetChanges(before,after,sheet.date)};
}
const asRow=(sheet,id)=>({id,date:sheet.date,fichaId:'44',timestamp:'',structuredData:buildSheetData(null,sheet.values,sheet.date)});
const COUNTERS=['electricity','water','gas'];
// Os três contadores de uma folha, ou nada se faltar algum.
const countersKey=values=>{const read=COUNTERS.map(id=>readSheetValue(id,values[id]));return read.every(item=>item.ok&&item.value!==null)?read.map(item=>item.value).join('|'):'';};
/* Situação de cada folha. Os contadores comparam-se com a última leitura válida, gravada ou do próprio ficheiro. */
export function classifySheets(sheets,{records=[],canEdit=()=>true,waiting=()=>false}={}){
 const saved=records.filter(isSheetRecord),byDay=new Map(),byCounters=new Map();
 for(const record of saved){
  const day=String(record.date||record.timestamp||'').slice(0,10);if(!byDay.has(day))byDay.set(day,[]);byDay.get(day).push(record);
  const v=sheetValues(record.structuredData,record.date),key=countersKey(v);if(key&&!byCounters.has(key))byCounters.set(key,record);
 }
 const savedOn=date=>sheetRecordsOn(byDay.get(date)||[],date);
 const rows=sheets.map((sheet,index)=>savedOn(sheet.date).length?null:asRow(sheet,`ficheiro-${index}`)).filter(Boolean),all=[...saved,...rows];
 return sheets.map(sheet=>{
  const matches=savedOn(sheet.date);
  if(matches.length){
   const found=matches.map(record=>({record,...compareSheet(record,sheet)})),same=found.find(f=>!f.changes.length);
   if(same)return {state:'igual',record:same.record,kept:same.kept,changes:[],notices:[]};
   return {state:'diferente',record:found.length===1?found[0].record:null,several:found.length,kept:found[0].kept,changes:found.length===1?found[0].changes:[],locked:!matches.some(canEdit),notices:sheet.notices};
  }
  const notices=[...sheet.notices],before=previousCounters(all,sheet.date),lines=sheetLines(sheet.date);
  if(sheet.doubts.length)notices.push(`Marca por confirmar: ${sheet.doubts.map(id=>lines.find(l=>l.reader===id).label).join(', ')}.`);
  for(const id of COUNTERS){const warning=counterWarning(id,sheet.values[id],before);if(warning)notices.push(`${lines.find(l=>l.input===id).label}: ${warning.text}`);}
  // Uma folha gravada com a data corrigida à mão continua no ficheiro com a data antiga: os três contadores iguais denunciam-na.
  const twin=byCounters.get(countersKey(sheet.values));
  if(twin)notices.push(`Tem os mesmos contadores da folha já gravada em ${pt(twin.date)}. Pode ser a mesma folha.`);
  if(waiting(sheet.date))notices.push('Já há uma folha desta data por enviar neste telemóvel. Espera que ela siga.');
  return {state:notices.length?'avisos':'pronta',record:null,kept:[],changes:[],notices};
 });
}
export const newSheetEntry=(sheet,fichaName)=>({text:'Preenchimento assistido da Rotina Diária',severity:'info',date:sheet.date,timestamp:new Date().toISOString(),fichaId:'44',fichaNome:fichaName,structuredData:buildSheetData(null,sheet.values,sheet.date)});

/* ───────────── Ecrã ───────────── */
const node=(tag,className='',text='',attributes={})=>{const el=document.createElement(tag);if(className)el.className=className;if(text)el.textContent=text;for(const [name,value] of Object.entries(attributes))el.setAttribute(name,value);return el;};
const count=(n,one,many)=>`${n} ${n===1?one:many}`;
const STATES={pronta:'Pronta',avisos:'Com avisos',igual:'Já existe, igual',diferente:'Já existe, diferente',gravada:'Gravada',atualizada:'Atualizada',falhou:'Falhou'};
/* records(): registos do servidor. online(): há ligação e a lista já chegou? fresh(): espera pela lista atualizada.
   create(entrada): cria só se a data ainda estiver livre. openForm(opções): o ecrã da folha 44, com a folha do ficheiro. */
export function openSheetImport({today,fichaName,records,canEdit,editLimit='',waiting,online,fresh,create,openForm,confirm,notify}){
 document.getElementById('folhaImportar')?.closeImport?.();
 const modal=node('div','confirm-overlay open folha','',{id:'folhaImportar',role:'dialog','aria-modal':'true','aria-label':'Importar folhas 44'}),box=node('div','confirm-box folha-box');
 const file=node('input','','',{type:'file',accept:'.json,application/json,text/plain,application/octet-stream','data-import-file':'','aria-label':'Ficheiro de folhas'});file.hidden=true;
 const choose=node('button','folha-principal','Escolher ficheiro',{type:'button','data-import-action':'choose'}),intro=node('p','folha-nota','Escolhe o ficheiro .json das folhas. Abrir o ficheiro não grava nada.'),problems=node('section','folha-erros','',{'data-import-errors':'',role:'alert'}),summary=node('p','folha-nota','',{role:'status','data-import-summary':''}),list=node('div','folha-lista','',{'data-import-list':''});
 const footer=node('div','folha-rodape'),progress=node('p','folha-nota','',{role:'status','data-import-progress':''}),bar=node('progress','',''),closeButton=node('button','','Fechar',{type:'button','data-import-action':'close'}),saveAll=node('button','folha-principal','',{type:'button','data-import-action':'save-all'});
 bar.hidden=saveAll.hidden=problems.hidden=progress.hidden=true;footer.append(progress,bar,closeButton,saveAll);
 box.append(node('h3','','Importar folhas 44'),intro,choose,file,problems,summary,list,footer);modal.append(box);document.body.append(modal);
 let sheets=[],states=[],running=false,stop=false,closed=false,asking=false,reading=0;
 const isDone=sheet=>sheet.done==='gravada'||sheet.done==='atualizada';
 const ready=()=>sheets.filter((sheet,i)=>!isDone(sheet)&&states[i].state==='pronta');
 function classify(){states=classifySheets(sheets,{records:records(),canEdit,waiting});}
 function describe(sheet,state){
  if(sheet.failure)return sheet.failure;
  if(isDone(sheet))return sheet.savedOn&&sheet.savedOn!==sheet.date?`Gravada com a data ${pt(sheet.savedOn)}.`:'';
  if(state.state==='diferente'){
   if(state.locked)return `O registo já passou o prazo${editLimit&&` de ${editLimit}`} e não pode ser alterado.`;
   if(state.several>1)return `Há ${state.several} folhas gravadas nesta data. Toca para escolher.`;
   return state.changes.map(c=>`${c.label}: ${c.from.replaceAll('\n',' / ')} → ${c.to.replaceAll('\n',' / ')}`).join(' · ');
  }
  return state.notices.join(' ');
 }
 function render(){
  if(closed)return;classify();
  const rows=sheets.map((sheet,index)=>{
   const state=states[index],name=sheet.failure?'falhou':isDone(sheet)?sheet.done:state.state,row=node('button','folha-item '+name,'',{type:'button','data-import-sheet':sheet.date,'data-state':name});
   row.append(node('span','folha-item-data',pt(sheet.date)),node('span','folha-item-estado',STATES[name]+(name==='diferente'&&state.locked?' (bloqueada)':'')));
   const more=describe(sheet,state);if(more)row.append(node('span','folha-item-nota',more));
   row.disabled=running;row.onclick=()=>openSheet(sheet);return row;
  });
  const focus=list.contains(document.activeElement)?document.activeElement.dataset.importSheet:'';list.replaceChildren(...rows);if(focus)list.querySelector(`[data-import-sheet="${focus}"]`)?.focus({preventScroll:true});
  const n=ready().length;saveAll.hidden=!sheets.length||!n&&!running;saveAll.textContent=running?'Parar':`Gravar as prontas (${n})`;choose.hidden=running;choose.textContent=sheets.length?'Escolher outro ficheiro':'Escolher ficheiro';intro.hidden=!!sheets.length;
  if(!sheets.length){summary.textContent='';return;}
  const of=name=>sheets.filter((sheet,i)=>!isDone(sheet)&&states[i].state===name).length,parts=[[sheets.filter(isDone).length,'gravada','gravadas'],[of('pronta'),'pronta','prontas'],[of('avisos'),'com avisos','com avisos'],[of('igual'),'já existe, igual','já existem, iguais'],[of('diferente'),'já existe, diferente','já existem, diferentes']];
  summary.textContent=`${count(sheets.length,'folha','folhas')} no ficheiro: ${parts.filter(([n])=>n).map(([n,one,many])=>count(n,one,many)).join(', ')}. Toca numa folha para ver e corrigir tudo.`;
 }
 function showErrors(errors){
  problems.replaceChildren();problems.hidden=!errors.length;if(!errors.length)return;
  const ul=node('ul');errors.slice(0,MAX.errors).forEach(text=>ul.append(node('li','',text)));
  problems.append(node('p','folha-erro','Não importei nada. O ficheiro tem de ser corrigido primeiro:'),ul);if(errors.length>MAX.errors)problems.append(node('p','',`E mais ${errors.length-MAX.errors}.`));
 }
 const say=text=>{progress.textContent=text;progress.hidden=!text;};
 async function chooseFile(chosen){
  if(!chosen||running)return;const mine=++reading;sheets=[];states=[];say('');showErrors([]);render();
  let result;
  if(chosen.size>MAX.bytes)result={sheets:[],errors:['O ficheiro é grande demais.']};
  else try{result=readImportFile(new TextDecoder('utf-8',{fatal:true}).decode(await chosen.arrayBuffer()),{today:today()});}catch{result={sheets:[],errors:['Não consegui ler este ficheiro.']};}
  if(closed||mine!==reading)return;sheets=result.sheets;showErrors(result.errors);render();
 }
 function openSheet(sheet){
  if(running||closed)return;const index=sheets.indexOf(sheet),state=states[index];
  if(!online())return say('Sem rede: só dá para importar quando houver ligação. Nada se perdeu.');say('');
  openForm({date:sheet.date,values:sheet.values,doubts:sheet.doubts,notices:isDone(sheet)||state.state==='igual'?[]:sheet.notices,
   keptText:record=>{const {kept}=compareSheet(record,sheet);return kept.length?`No ficheiro está vazio ou falta, e fica o que já estava gravado: ${kept.join(', ')}.`:'';},
   others:()=>{const saved=records().filter(isSheetRecord);return sheets.filter(other=>other!==sheet&&!isDone(other)&&!sheetRecordsOn(saved,other.date).length).map((other,i)=>asRow(other,`ficheiro-${i}`));},
   done:(date,updated)=>{sheet.done=updated?'atualizada':'gravada';sheet.savedOn=date;sheet.failure='';render();},closed:render});
 }
 async function saveReady(){
  if(running){stop=true;saveAll.disabled=true;return;}
  if(asking||closed)return;const first=ready().length;if(!first)return;
  if(!online())return say('Sem rede: só dá para importar quando houver ligação. Nada foi gravado.');
  asking=true;let yes;try{yes=await confirm(`Vou gravar ${count(first,'folha nova','folhas novas')} no Diário, cada uma com a sua data. As que têm avisos ou já existem ficam como estão.`,{title:'Gravar as prontas',okText:`Gravar ${first}`,danger:false});}finally{asking=false;}
  if(!yes||closed||running)return;
  running=true;stop=false;let saved=0,failed=0,at=0,halt='';sheets.forEach(sheet=>{sheet.failure='';});
  say('A ver o que já está gravado…');render();
  try{
   if(!await fresh())halt='O servidor não respondeu.';
   const queue=ready();bar.max=queue.length||1;bar.value=0;bar.hidden=false;
   for(const sheet of queue){
    if(halt||stop||closed)break;
    if(!online()){halt='A ligação caiu.';break;}
    say(`A gravar ${++at} de ${queue.length}: ${pt(sheet.date)}…`);
    // Outro aparelho pode ter gravado esta data entretanto: volta a ver antes de cada uma.
    classify();if(states[sheets.indexOf(sheet)].state!=='pronta')continue;
    try{await create(newSheetEntry(sheet,fichaName));sheet.done='gravada';sheet.savedOn=sheet.date;saved+=1;}
    catch(error){if(error?.exists)continue;failed+=1;sheet.failure=error?.code==='PMP_LOCAL'?error.message:'O servidor não aceitou esta folha.';if(error?.stop)halt=error.message;}
    bar.value=at;if(!closed)render();
   }
  }catch(error){console.error(error);halt='Não consegui continuar.';}
  finally{running=false;bar.hidden=true;saveAll.disabled=false;}
  if(closed)return;render();
  const pending=ready().length,ignored=sheets.filter((sheet,i)=>!isDone(sheet)&&!sheet.failure&&states[i].state!=='pronta').length;
  say(`${halt?halt+' ':stop?'Parado. ':''}Gravadas: ${saved}. Ignoradas: ${ignored}${ignored?' (já existiam ou têm avisos)':''}. Falhadas: ${failed}.${pending?` Falta gravar ${count(pending,'pronta','prontas')}: carrega outra vez, agora ou mais tarde com o mesmo ficheiro.`:''}`);
  if(saved)notify(count(saved,'folha gravada','folhas gravadas'));
 }
 function close(){if(closed)return;closed=stop=true;document.removeEventListener('keydown',escape,true);window.removeEventListener('pagehide',close);modal.remove();sheets=[];states=[];}
 async function askClose(){
  if(closed||asking)return;if(!running)return close();
  asking=true;try{if(await confirm('Parar e fechar? As folhas já gravadas ficam gravadas. Podes continuar mais tarde com o mesmo ficheiro.',{title:'Fechar a importação',okText:'Parar e fechar',danger:false}))close();}finally{asking=false;}
 }
 function escape(event){if(event.key!=='Escape'||asking||document.getElementById('assistedRoutineModal'))return;event.stopImmediatePropagation();askClose();}
 modal.closeImport=close;modal.refreshImport=()=>{if(!running)render();};
 document.addEventListener('keydown',escape,true);window.addEventListener('pagehide',close);
 modal.addEventListener('click',event=>{if(event.target===modal)askClose();});
 choose.onclick=()=>file.click();file.onchange=()=>{const chosen=file.files?.[0];file.value='';chooseFile(chosen);};closeButton.onclick=askClose;saveAll.onclick=saveReady;
 choose.focus({preventScroll:true});return modal;
}
