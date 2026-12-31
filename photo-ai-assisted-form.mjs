import {sheetLines,sheetValues,sheetChanges,sheetErrors,sheetIsEmpty,buildSheetData,previousCounters,readerPrevious,counterWarning,sheetRecordsOn} from './photo-ai-assisted-core.mjs';
/* Folha 44 — Rotina Diária: um único ecrã para fotografar, conferir, corrigir e gravar.
   A fotografia só existe em memória enquanto o ecrã está aberto e nunca aparece inteira: só os recortes dos valores e,
   a pedido, a tabela sem cabeçalho. O logótipo da folha não pode ser mostrado nem guardado em lado nenhum.
   O leitor é local e só se carrega quando há fotografia. */
const UNSET='Não registado',MAX_SIDE=2200,MAX_FILE=80*1024*1024,READ_TIMEOUT=120000;
const REASONS={
 'leitores-discordam':'As duas leituras não deram o mesmo número.',
 'pouca-certeza':'O número não se lê bem.',
 'algarismos-a-mais-ou-a-menos':'Parece ter algarismos a mais ou a menos.',
 'valor-fora-do-habitual':'Está fora dos valores habituais.',
 'sem-leitura':'Não consegui ler este valor.',
 'marca-dupla':'A folha parece ter OK e NOK marcados.'
};
const NOT_FOUND='Não encontrei a folha. Tira outra fotografia com a folha toda visível.',BLURRED='A fotografia está tremida. Tira outra.',BY_HAND=' Também podes preencher à mão.';
const localError=message=>Object.assign(new Error(message),{code:'PMP_LOCAL'});
const dayPt=iso=>iso?`${iso.slice(8,10)}/${iso.slice(5,7)}/${iso.slice(0,4)}`:'';
const node=(tag,className='',text='',attributes={})=>{const el=document.createElement(tag);if(className)el.className=className;if(text)el.textContent=text;for(const [name,value] of Object.entries(attributes))el.setAttribute(name,value);return el;};

// Alguns ficheiros só abrem pela via normal das imagens, que também respeita a orientação.
const openAsImage=file=>new Promise((resolve,reject)=>{const reader=new FileReader(),image=new Image();reader.onerror=image.onerror=reject;reader.onload=()=>{image.src=reader.result;};image.onload=()=>image.width?resolve(image):reject();reader.readAsDataURL(file);});
// Orientação corrigida e lado maior até 2200 px, como o leitor pede.
async function prepareImage(file){
 let bitmap;
 try{bitmap=await createImageBitmap(file,{imageOrientation:'from-image'}).catch(()=>openAsImage(file));}catch{throw localError('Não consegui abrir esta fotografia. Escolhe outra.'+BY_HAND);}
 try{
  const scale=Math.min(1,MAX_SIDE/Math.max(bitmap.width,bitmap.height)),canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
  const context=canvas.getContext('2d',{willReadFrequently:true});context.imageSmoothingQuality='high';context.drawImage(bitmap,0,0,canvas.width,canvas.height);
  const image=context.getImageData(0,0,canvas.width,canvas.height);canvas.width=canvas.height=0;return image;
 }finally{bitmap.close?.();}
}
// Uma leitura num Worker próprio: cancelar é terminá-lo, e nunca fica nada a correr.
function readSheet(image,previous){
 let worker,timer,fail;
 const result=new Promise((resolve,reject)=>{
  fail=reject;timer=setTimeout(()=>reject(localError('A leitura demorou demasiado.'+BY_HAND)),READ_TIMEOUT);
  worker=new Worker(new URL('./leitor-folha44/leitor.worker.mjs',import.meta.url),{type:'module'});
  worker.onmessage=({data})=>data?.ok?resolve(data.resultado):reject(localError('Não consegui ler esta fotografia.'+BY_HAND));
  worker.onerror=event=>{event.preventDefault?.();reject(localError('Não consegui carregar o leitor da folha.'+BY_HAND));};
  worker.postMessage({imagem:image,anterior:previous});
 }).finally(()=>{clearTimeout(timer);worker?.terminate();});
 return {result,cancel:()=>fail(Object.assign(new Error('cancelada'),{cancelled:true}))};
}

/* existing: registo aberto para edição (a data não muda aqui). preset: dados de um registo por enviar que chocou com outro da mesma data.
   records(): registos do servidor. queued(): folhas por enviar, que só contam para os contadores anteriores. waiting(data,id): há uma folha dessa data ainda por enviar? save(entrada,id,{update}). */
// Procura a folha 44 numa imagem e devolve só a tabela, sem cabeçalho: {tabela:ImageData|null, desfocada}.
export function findTable(image){
 let worker,timer;
 return new Promise((resolve,reject)=>{
  timer=setTimeout(()=>reject(localError('A verificação demorou demasiado.')),60000);
  worker=new Worker(new URL('./folha44-tabela.worker.mjs',import.meta.url),{type:'module'});
  worker.onmessage=({data})=>data?.ok?resolve({tabela:data.tabela&&new ImageData(data.tabela.data,data.tabela.width,data.tabela.height),desfocada:data.desfocada}):reject(localError('Não consegui verificar a fotografia.'));
  worker.onerror=event=>{event.preventDefault?.();reject(localError('Não consegui verificar a fotografia.'));};
  worker.postMessage({imagem:image});
 }).finally(()=>{clearTimeout(timer);worker?.terminate();});
}
// Fotografia anexada a um registo → só a tabela, se for a folha 44; null se for outra coisa.
export async function sheetTableOnly(file){
 const image=await prepareImage(file);
 if(Math.max(image.width,image.height)<64)return {tabela:null,desfocada:false}; // pequena demais para se ver uma folha
 try{return await findTable(image);}finally{image.data.fill(0);}
}

/* imported: folha de um ficheiro {date,values,notices,doubts,keptText(registo),others(),done(data,atualizada),closed()}: sem fotografia e com a data do ficheiro. */
export function openAssistedForm({existing=null,preset=null,imported=null,photo=false,camera:openCamera=false,canEdit,editLimit='',textTools=null,canSave,date,fichaId,fichaName,confirm,allocateId,save,notify,records=()=>[],queued=()=>[],waiting=()=>false}){
 const open=document.getElementById('assistedRoutineModal');open?.closeAssisted?.();
 if(String(fichaId)!=='44'||(existing&&!canEdit(existing))){notify('Dados da folha disponíveis apenas para a Ficha 44 e dentro do prazo de edição.');return;}
 const modal=node('div','confirm-overlay open folha','',{id:'assistedRoutineModal',role:'dialog','aria-modal':'true','aria-label':'Folha 44 — Rotina Diária'}),box=node('div','confirm-box folha-box');
 const action=(name,text,className='')=>node('button',className,text,{type:'button','data-assisted-action':name});
 const today=date,startDate=existing?.date||imported?.date||preset?.date||date;

 /* ── Cabeçalho: data, registo do mesmo dia e fotografia ── */
 const dateInput=node('input','','',{type:'date','data-assisted':'date','aria-label':'Data da folha',max:today>startDate?today:startDate}),dateButton=action('date','Confirmar data','folha-principal'),dateNote=node('p','folha-nota','',{role:'status'}),dateBox=node('section','folha-data');
 dateInput.value=startDate;
 const dateRow=node('div','folha-par');dateRow.append(dateInput,dateButton);dateBox.append(node('label','folha-titulo','Data da folha'),dateRow,dateNote);
 const target=node('section','folha-registo','',{'data-assisted-target':''});target.hidden=true;
 const camera=node('input','','',{type:'file',accept:'image/*',capture:'environment','data-assisted-camera':''}),gallery=node('input','','',{type:'file',accept:'image/*','data-assisted-photo':''});camera.hidden=gallery.hidden=true;
 const photoBox=node('section','folha-foto'),photoButtons=node('div','folha-par'),cameraButton=action('camera','📸 Tirar foto','folha-principal'),galleryButton=action('gallery','🖼️ Da galeria'),photoNote=node('p','folha-nota','',{role:'status','data-assisted-reading':''}),stopButton=action('stop','Cancelar leitura'),details=node('details','folha-ver'),tableNote=node('p','folha-nota','',{role:'status'}),table=node('canvas','','',{role:'img','aria-label':'Tabela da folha fotografada, sem cabeçalho','data-assisted-table':''});
 photoButtons.append(cameraButton,galleryButton);stopButton.hidden=details.hidden=true;table.hidden=true;details.append(node('summary','','Ver a tabela da folha'),tableNote,table);
 photoBox.append(photoButtons,camera,gallery,photoNote,stopButton,details);
 photoNote.textContent='A fotografia é lida neste telemóvel e apagada no fim. Só vais ver os recortes dos valores. Também podes preencher à mão.';

 /* ── Linhas da folha ── */
 const fieldset=node('fieldset','folha-campos','',{'data-assisted-fields':''}),doubtBox=node('section','folha-duvidas','',{'data-assisted-doubts':''}),doubtTitle=node('h4'),nokNote=node('p','folha-nok','',{'data-assisted-nok':''}),allBox=node('section','','',{'data-assisted-all':''});
 doubtBox.append(doubtTitle);allBox.append(node('h4','','Todos os valores'));
 let lines=sheetLines(startDate);const rows=new Map();
 const select=(options,attributes)=>{const el=node('select','','',attributes);options.forEach(([value,text])=>{const option=node('option','',text);option.value=value;el.append(option);});return el;};
 for(const l of lines){
  const el=node('div','folha-linha','',{'data-line':l.reader}),name=node('div','folha-nome'),values=node('div','folha-valores'),warning=node('div','folha-aviso'),text=node('p'),seen=node('button','','',{type:'button','data-seen':l.reader}),crop=l.input&&l.input!=='generator'?node('canvas','','',{role:'img'}):null;
  const input=!l.input?null:l.input==='generator'?select([[UNSET,'Gasóleo: escolhe'],['1/4','1/4'],['2/4','2/4'],['3/4','3/4'],['4/4','4/4']],{'data-assisted':l.input}):node('input','','',{'data-assisted':l.input,type:'text',inputmode:l.input==='vacuum'?'text':'decimal',autocomplete:'off',enterkeyhint:'next'});
  const state=select([[UNSET,'Sem marca'],['OK','OK'],['NOK','NOK']],{'data-assisted':l.state});
  if(crop)crop.hidden=true;if(input)values.append(input);if(l.input==='vacuum')values.append(node('input','folha-unidade','',{'data-assisted':'vacuumUnit',type:'text',placeholder:'unidade','aria-label':'Unidade escrita na folha para o vácuo',autocomplete:'off'}));
  values.append(state);warning.append(text,seen);warning.hidden=true;el.append(name,...(crop?[crop]:[]),values,warning);allBox.append(el);
  rows.set(l.reader,{el,name,input,state,crop,warning,text,seen});
 }
 const report=node('textarea','','',{'data-assisted':'reportItems',rows:'5','aria-label':'Relatório'}),reportBox=node('section','folha-relatorio');
 const reportTools=textTools?.(report);reportBox.append(node('h4','','Relatório'),report,...(reportTools?[reportTools.node]:[]));
 fieldset.append(doubtBox,nokNote,allBox,reportBox);

 /* ── Rodapé ── */
 const changes=node('section','folha-mudancas','',{'data-assisted-changes':''}),error=node('p','folha-erro','',{'data-assisted-error':'',role:'alert'}),footer=node('div','folha-rodape'),cancelButton=action('cancel','Cancelar'),saveButton=action('confirm','Confirmar e gravar','folha-principal');
 footer.append(error,cancelButton,saveButton);
 const noticeBox=node('section','folha-duvidas','',{'data-assisted-notices':''});noticeBox.hidden=!imported?.notices.length;
 if(!noticeBox.hidden){const ul=node('ul');imported.notices.forEach(text=>ul.append(node('li','',text)));noticeBox.append(node('h4','','Avisos do ficheiro'),ul,node('p','folha-nota','Servem para decidires. Não ficam gravados.'));}
 box.append(node('h3','','Folha 44 — Rotina Diária'),dateBox,target,imported?noticeBox:photoBox,fieldset,changes,footer);modal.append(box);document.body.append(modal);

 const control=id=>modal.querySelector(`[data-assisted="${id}"]`),ids=()=>[...lines.flatMap(l=>l.input?[l.input,l.state]:[l.state]),'vacuumUnit','reportItems'];
 const touched=new Set(),seenKeys=new Set();
 let base=existing,matches=[],baseValues=sheetValues(existing?.structuredData,startDate),reading=null,image=null,usedPrevious='null',job=null,photoRun=0,dateConfirmed=!!existing||!!imported,closed=false,edited=false,busy=false,asking=false,newId=preset?.id||null;
 const currentDate=()=>dateInput.value,previous=()=>previousCounters([...records(),...queued(),...(imported?.others()||[])],currentDate()),valuesNow=()=>Object.fromEntries(ids().map(id=>[id,control(id).value]));

 /* ── O que se mostra em cada campo: o que foi escrito, senão o que foi lido, senão o que já estava gravado ── */
 const readValue=l=>reading?.campos?.[l.reader]?.valor||'';
 const readState=l=>{const mark=reading?.marcas?.[l.reader]||'';return l.dash&&mark==='OK'&&!readValue(l)?'':mark;}; // no lava-loiça, um traço também dá OK
 function fill(){
  for(const l of lines){
   if(l.input&&!touched.has(l.input))control(l.input).value=l.input==='generator'?baseValues.generator||UNSET:readValue(l)||baseValues[l.input];
   if(!touched.has(l.state))control(l.state).value=readState(l)||baseValues[l.state];
  }
  // O leitor só aceita o vácuo quando a unidade escrita começa por «m»: é mbar.
  if(!touched.has('vacuumUnit'))control('vacuumUnit').value=reading?.campos?.vacuo?.valor?'mbar':imported&&(!base||String(control('vacuum').value).replace(',','.')!==String(baseValues.vacuum).replace(',','.'))?imported.values.vacuumUnit||baseValues.vacuumUnit:baseValues.vacuumUnit;
  if(!touched.has('reportItems'))report.value=baseValues.reportItems;
 }
 function doubtsOf(l,before){
  const out=[],field=reading?.campos?.[l.reader];
  // Os avisos do contador são refeitos aqui, para a data e o valor que estão no ecrã.
  const reasons=(field?.motivos||[]).filter(reason=>!reason.startsWith('contador-'));
  if(field?.duvida&&l.input&&!touched.has(l.input)&&(reasons.length||!field.motivos?.length))out.push({key:`leitura|${field.valor}|${reasons}`,text:(reasons.map(reason=>REASONS[reason]||'Confirma este valor.').join(' ')||'Confirma este valor.')+(field.valor?'':control(l.input).value?' Fica o que já estava gravado, se não o mudares.':' Escreve o valor ou deixa vazio.')});
  if(reading?.marcas?._duvida?.includes(l.reader)&&!touched.has(l.state))out.push({key:'marca-dupla',text:REASONS['marca-dupla']});
  if(imported?.doubts.includes(l.reader)&&control(l.state).value===imported.values[l.state])out.push({key:'marca-ficheiro',text:'No ficheiro, esta marca está por confirmar.'});
  const counter=l.input&&counterWarning(l.input,control(l.input).value,before);if(counter)out.push({key:counter.key,text:counter.text,counter:true});
  return out;
 }
 const unresolved=(l,before)=>doubtsOf(l,before).filter(d=>!seenKeys.has(`${l.reader}|${d.key}`));
 function refresh(){
  const before=previous(),nok=[];let pending=0;
  for(const l of lines){
   const row=rows.get(l.reader),all=doubtsOf(l,before),left=all.filter(d=>!seenKeys.has(`${l.reader}|${d.key}`)),isNok=row.state.value==='NOK';
   row.name.textContent=l.valueLabel&&l.input==='generator'?l.label:l.label+(l.value?.[3]&&l.input!=='ph'?` (${l.value[3].replace('m3','m³')})`:'');if(l.reader==='cloroSegundo'){const other=base?.structuredData?.measurements?.find(m=>m.section==='water'&&m.type==='chlorine'&&['total','combined'].includes(m.item)&&m.item!==l.value[1]&&m.value!=null);if(other)row.name.textContent+=` · fica também ${other.item==='total'?'CL Total':'CL Combinado'}: ${String(other.value).replace('.',',')}`;}
   row.input?.setAttribute('aria-label',l.valueLabel||l.label);row.state.setAttribute('aria-label',`${l.label}: estado`);
   if(row.crop)row.crop.setAttribute('aria-label',`Recorte da fotografia: ${l.label}`);
   row.el.classList.toggle('duvida',left.length>0);row.el.classList.toggle('visto',all.length>0&&!left.length);row.el.classList.toggle('nok',isNok);
   row.warning.hidden=!all.length;row.text.textContent=all.map(d=>d.text).join(' ');row.seen.hidden=!left.length;
   row.seen.textContent=left.some(d=>d.counter)?'Confirmo este contador':row.input?.value&&row.input.value!==UNSET?'Já vi: está certo':'Já vi: fica assim';
   if(left.length)pending+=1;if(isNok)nok.push(l.label);
  }
  doubtBox.hidden=!pending&&doubtBox.children.length<2;doubtTitle.textContent=pending?`Por confirmar (${pending})`:'Confirmado por ti';
  nokNote.hidden=!nok.length;nokNote.textContent=nok.length?`NOK: ${nok.join(', ')}.`:'';
  reportTools?.refresh();
  const now=valuesNow(),list=base?sheetChanges(baseValues,now,currentDate()):[];
  changes.hidden=!base;changes.replaceChildren();
  if(base){changes.append(node('h4','',list.length?'O que muda no registo que já existe':'Ainda não mudaste nada neste registo.'));if(list.length){const ul=node('ul');list.forEach(c=>ul.append(node('li','',`${c.label}: ${c.from} → ${c.to}`,{'data-change':c.id})));changes.append(ul);}}
  return {pending,list,now,before};
 }
 // Os que faltam confirmar vão para cima. Só se reordena ao ler ou ao mudar a data, para nada saltar enquanto se escreve.
 function arrange(){
  const before=previous(),active=document.activeElement;
  for(const l of lines)(unresolved(l,before).length?doubtBox:allBox).append(rows.get(l.reader).el);
  if(active&&modal.contains(active))active.focus({preventScroll:true});
 }
 function drawCrops(){
  for(const l of lines){const {crop}=rows.get(l.reader);if(!crop)continue;const cut=reading?.recortes?.[l.reader];crop.hidden=!cut;crop.width=cut?.width||0;crop.height=cut?.height||0;if(cut)crop.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(cut.data),cut.width,cut.height),0,0);}
 }
 const update=()=>{fill();arrange();refresh();};

 /* ── Data e registo do mesmo dia ── */
 function setBase(record){base=record;baseValues=sheetValues(record?.structuredData,currentDate());
  // Um relatório já escrito aqui junta-se ao que estava gravado: nada se perde.
  if(record&&touched.has('reportItems')){const mine=report.value.split('\n').map(s=>s.trim()).filter(Boolean),saved=baseValues.reportItems.split('\n').filter(Boolean);report.value=[...saved,...mine.filter(s=>!saved.includes(s))].join('\n');}
 }
 const timeOf=r=>{const d=new Date(r.timestamp);return Number.isNaN(d.getTime())?'sem hora':d.toLocaleTimeString('pt-PT',{hour:'2-digit',minute:'2-digit'});};
 function findTarget(){
  target.replaceChildren();target.hidden=true;if(existing)return;
  matches=sheetRecordsOn(records(),currentDate());setBase(matches.length===1?matches[0]:matches.find(r=>r.id===base?.id)||null);
  if(!matches.length)return;
  target.hidden=false;
  if(matches.length===1)target.append(node('p','',`Já há uma folha gravada em ${dayPt(currentDate())} (registada às ${timeOf(base)}). Vou atualizá-la, sem criar outra.`));
  else{
   const choose=select([['','Escolhe o registo a atualizar'],...matches.map(r=>[r.id,`Registado às ${timeOf(r)}${sheetValues(r.structuredData,currentDate()).electricity?` — eletricidade ${sheetValues(r.structuredData,currentDate()).electricity}`:''}`])],{'data-assisted-choose':'','aria-label':'Registo a atualizar'});
   choose.value=base?.id||'';choose.onchange=()=>{setBase(matches.find(r=>r.id===choose.value)||null);error.textContent='';update();};
   target.append(node('p','',`Há ${matches.length} folhas gravadas em ${dayPt(currentDate())}. Qual queres atualizar?`),choose);
  }
  const kept=base&&imported?.keptText(base);if(kept)target.append(node('p','',kept));
  if(base&&!canEdit(base))target.append(node('p','folha-erro',`Este registo já passou o prazo${editLimit&&` de ${editLimit}`} e não pode ser alterado.`));
 }
 function showDate(){
  dateBox.classList.toggle('confirmada',dateConfirmed);dateButton.hidden=dateConfirmed||!!existing;
  dateNote.textContent=existing?'A data deste registo muda-se em «Editar», nos Registos Diários.':imported&&dateConfirmed&&currentDate()===imported.date?`Data que vem no ficheiro: ${dayPt(currentDate())}.`:dateConfirmed?`Data confirmada: ${dayPt(currentDate())}.`:imported?'Mudaste a data. Confirma que é a que está escrita na folha.':'O leitor não lê a data. Confirma que é a que está escrita na folha.';
 }
 function changeDate(){
  dateConfirmed=false;error.textContent='';if(!currentDate())return showDate();
  lines=sheetLines(currentDate());findTarget();showDate();update();
  // O leitor usa os contadores anteriores para decidir algarismos: com outra data, a leitura tem de ser refeita.
  if(image&&(reading||job)&&JSON.stringify(readerPrevious(previous()))!==usedPrevious)startReading('A ler outra vez, com os contadores anteriores a esta data…');
 }

 /* ── Fotografia ── */
 function stopReading(){job?.cancel();job=null;stopButton.hidden=true;}
 function hideTable(){details.hidden=true;details.open=false;table.hidden=true;table.width=table.height=0;tableNote.textContent='';}
 function dropPhoto(){stopReading();photoRun+=1;camera.value=gallery.value='';hideTable();image?.data.fill(0);image=null;reading=null;drawCrops();}
 // A tabela inteira só se prepara quando é pedida. Nunca se mostra a fotografia tal como foi tirada.
 async function showTable(){
  if(!details.open||!image||table.width||tableNote.textContent)return;
  const run=photoRun;tableNote.textContent='A preparar a tabela…';
  try{const {tabela}=await findTable(image);if(run!==photoRun||closed)return;if(!tabela)throw localError('');table.width=tabela.width;table.height=tabela.height;table.getContext('2d').putImageData(tabela,0,0);table.hidden=false;tableNote.textContent='';}
  catch{if(run===photoRun)tableNote.textContent='Não consegui mostrar a tabela. Usa os recortes ao lado dos valores.';}
 }
 async function startReading(message='A ler a folha… Pode demorar alguns segundos.'){
  stopReading();const before=readerPrevious(previous());usedPrevious=JSON.stringify(before);photoNote.classList.remove('folha-erro');photoNote.textContent=message;stopButton.hidden=false;photoBox.classList.add('a-ler');
  const mine=job=readSheet(image,before);
  try{
   const result=await mine.result;if(job!==mine||closed)return;
   if(result.erro){reading=null;hideTable();photoNote.classList.add('folha-erro');photoNote.textContent=(result.erro==='desfocada'?BLURRED:NOT_FOUND)+BY_HAND;}
   else{
    reading=result;details.hidden=false;const doubts=lines.filter(l=>unresolved(l,previous()).length).length;
    photoNote.textContent='Folha lida. O leitor pode errar sem avisar: compara cada valor com o recorte.'+(doubts?'':' Não ficou nenhuma dúvida assinalada.');
   }
   drawCrops();update();
  }catch(problem){
   if(closed||job!==mine&&!problem.cancelled)return;
   if(problem.cancelled){if(!job)photoNote.textContent='Leitura cancelada. Podes tirar outra fotografia ou preencher à mão.';}
   else{photoNote.classList.add('folha-erro');photoNote.textContent=problem.code==='PMP_LOCAL'?problem.message:'Não consegui ler esta fotografia.'+BY_HAND;}
  }finally{if(job===mine)job=null;if(!job){stopButton.hidden=true;photoBox.classList.remove('a-ler');}}
 }
 async function choosePhoto(file){
  if(!file||busy)return;dropPhoto();update();photoNote.classList.remove('folha-erro');
  if(file.type&&!file.type.startsWith('image/')||file.size>MAX_FILE){photoNote.classList.add('folha-erro');photoNote.textContent='Este ficheiro não é uma fotografia que eu consiga abrir.'+BY_HAND;return;}
  const run=photoRun;photoNote.textContent='A preparar a fotografia…';
  try{const ready=await prepareImage(file);if(closed||run!==photoRun){ready.data.fill(0);return;}image=ready;}
  catch(problem){if(!closed&&run===photoRun){dropPhoto();photoNote.classList.add('folha-erro');photoNote.textContent=problem.code==='PMP_LOCAL'?problem.message:'Não consegui abrir esta fotografia.'+BY_HAND;}return;}
  await startReading();
 }

 /* ── Fechar ── */
 function close(){if(closed)return;closed=true;reportTools?.stop();dropPhoto();document.removeEventListener('keydown',escape,true);window.removeEventListener('pagehide',close);modal.remove();imported?.closed();}
 async function askClose(){
  if(closed||asking||busy)return;
  if(!(imported?edited:touched.size)&&!reading&&!job)return close();
  asking=true;try{if(await confirm('Fechar sem gravar? O que está neste ecrã perde-se.',{title:'Fechar a folha',okText:'Fechar sem gravar',danger:true}))close();}finally{asking=false;}
 }
 function escape(event){if(event.key!=='Escape'||asking)return;event.stopImmediatePropagation();askClose();}
 modal.closeAssisted=close;document.addEventListener('keydown',escape,true);window.addEventListener('pagehide',close);
 modal.addEventListener('click',event=>{if(event.target===modal)askClose();});

 /* ── Gravar ── */
 function stopAt(message,place){error.textContent=message;place?.scrollIntoView({block:'center'});if(place?.matches?.('input,select,textarea,button'))place.focus({preventScroll:true});}
 async function confirmAndSave(emptyReport=false){
  if(busy||closed||asking)return;error.textContent='';reportTools?.stop();
  if(!currentDate())return stopAt('Escolhe a data da folha.',dateInput);
  if(!existing&&currentDate()>today)return stopAt('Essa data ainda não chegou.',dateInput);
  if(!dateConfirmed)return stopAt('Confirma primeiro a data da folha.',dateButton);
  if(!canSave())return stopAt('A sessão terminou. Entra outra vez para gravar.');
  if(!existing){
   // Outro aparelho pode ter gravado entretanto: volta a ver o que existe nesta data.
   const known=base,fresh=sheetRecordsOn(records(),currentDate());
   if(fresh.map(r=>r.id).join()!==matches.map(r=>r.id).join()){findTarget();update();return stopAt('Os registos desta data mudaram entretanto. Vê outra vez o que vai mudar.',target.hidden?null:target);}
   if(!known&&fresh.length>1)return stopAt('Escolhe qual dos registos desta data queres atualizar.',target.querySelector('select'));
   if(!known&&waiting(currentDate(),newId))return stopAt('Já há uma folha desta data por enviar neste telemóvel. Depois de ela seguir, podes atualizá-la aqui. Nada se perdeu neste ecrã.');
  }
  if(base){
   const latest=records().find(r=>r.id===base.id);
   if(!latest)return stopAt('Este registo já não existe no servidor.');
   if(JSON.stringify(latest.structuredData)!==JSON.stringify(base.structuredData)){setBase(latest);update();return stopAt('Este registo foi alterado noutro aparelho. Vê outra vez o que vai mudar.',changes);}
   base=latest;if(!canEdit(base))return stopAt(`Este registo já passou o prazo${editLimit&&` de ${editLimit}`} e não pode ser alterado.`);
  }
  const {pending,list,now,before}=refresh(),[bad]=sheetErrors(now,currentDate());
  if(bad)return stopAt(bad.text,control(bad.id));
  if(pending){const first=lines.find(l=>unresolved(l,before).length),row=rows.get(first.reader);return stopAt(`Falta confirmar ${pending===1?'1 valor':pending+' valores'}: corrige ou carrega em «${row.seen.textContent}».`,row.seen);}
  if(base?!list.length:sheetIsEmpty(now,currentDate()))return stopAt(base?'Não há nada para mudar neste registo.':'Ainda não há nada preenchido.');
  if(!now.reportItems.trim()&&!emptyReport){
   asking=true;let yes;try{yes=await confirm('O relatório está vazio. Gravar assim?',{title:'Relatório vazio',okText:'Gravar assim',danger:false});}finally{asking=false;}
   if(closed)return;if(yes)return confirmAndSave(true); // entretanto podia ter mudado alguma coisa: volta a ver tudo
   report.scrollIntoView({block:'center'});return report.focus({preventScroll:true});
  }
  const updating=!!base,entry={...(base||{text:'Preenchimento assistido da Rotina Diária',severity:'info',date:currentDate(),timestamp:preset?.timestamp||new Date().toISOString(),fichaId:'44',fichaNome:fichaName}),structuredData:buildSheetData(base?.structuredData,now,currentDate())};delete entry.id;
  if(updating)entry.editedAt=new Date().toISOString();
  // O ID escolhe-se uma só vez: repetir nunca cria outro registo.
  const id=updating?base.id:newId||=allocateId();
  busy=true;stopReading();fieldset.disabled=saveButton.disabled=cancelButton.disabled=true;saveButton.textContent='A gravar…';
  const slow=setTimeout(()=>{error.textContent='O servidor ainda não confirmou. Não feches a app: nada se perdeu neste ecrã.';},8000);
  try{await save(entry,id,{update:updating});imported?.done(entry.date,updating);if(!closed){close();notify(updating?'Folha atualizada':'Folha gravada');}}
  catch(problem){if(!closed)stopAt(problem?.code==='PMP_LOCAL'?problem.message:'Não foi possível guardar. O que corrigiste continua aqui: verifica a sessão e a ligação e tenta outra vez.');}
  finally{clearTimeout(slow);busy=false;if(!closed){fieldset.disabled=saveButton.disabled=cancelButton.disabled=false;saveButton.textContent='Confirmar e gravar';}}
 }

 /* ── Ligações ── */
 modal.addEventListener('input',event=>{const id=event.target.dataset.assisted;if(id)edited=true;if(id&&id!=='date'){touched.add(id);error.textContent='';refresh();}});
 modal.addEventListener('change',event=>{const id=event.target.dataset.assisted;if(id)edited=true;if(id&&id!=='date'){touched.add(id);refresh();}});
 modal.addEventListener('click',event=>{const reader=event.target.dataset?.seen;if(!reader)return;const l=lines.find(item=>item.reader===reader);doubtsOf(l,previous()).forEach(d=>seenKeys.add(`${reader}|${d.key}`));error.textContent='';refresh();});
 dateInput.addEventListener('change',changeDate);dateButton.onclick=()=>{if(!currentDate())return stopAt('Escolhe a data da folha.',dateInput);dateConfirmed=true;error.textContent='';showDate();};
 cameraButton.onclick=()=>camera.click();galleryButton.onclick=()=>gallery.click();
 camera.onchange=()=>choosePhoto(camera.files?.[0]);gallery.onchange=()=>choosePhoto(gallery.files?.[0]);
 details.addEventListener('toggle',showTable);stopButton.onclick=stopReading;cancelButton.onclick=askClose;saveButton.onclick=()=>confirmAndSave();

 if(existing)dateInput.disabled=true;
 if(preset||imported){
  const mine=imported?.values||sheetValues(preset.structuredData,startDate);
  for(const id of ids())if(mine[id]&&mine[id]!==UNSET&&!(imported&&id==='vacuumUnit')){touched.add(id);control(id).value=mine[id];}
 }
 findTarget();showDate();update();
 (photo?cameraButton:dateConfirmed?box:dateButton).focus?.({preventScroll:true});
 if(openCamera)camera.click(); // no mesmo toque que abriu este ecrã; se o telemóvel não deixar, fica o botão «Tirar foto»
 return modal;
}
