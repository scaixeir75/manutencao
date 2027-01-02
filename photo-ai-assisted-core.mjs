const FUEL=new Set(['1/4','2/4','3/4','4/4']);
const STATES=['OK','NOK','Não registado'];
export function validateField(field,value){
 if(value==null||String(value).trim()==='')return null;
 const s=String(value).trim();
 if(field==='generator')return FUEL.has(s)?s:null;
 return /^[+-]?\d+(?:[.,]\d+)?$/.test(s)&&Number.isFinite(Number(s.replace(',','.')))?Number(s.replace(',','.')):null;
}
export function normalizeStructuredData(data={}){
 return {templateId:data.templateId||'rotina-diaria-v1',source:'assisted_form',measurements:(data.measurements||[]).map(m=>({section:String(m.section||''),item:String(m.item||''),type:String(m.type||''),value:validateField(m.section==='generator'&&m.type==='level'?'generator':'number',m.value),unit:m.unit??null,status:STATES.includes(m.status)?m.status:null,printedUnit:m.printedUnit??null,recordedUnit:m.recordedUnit??null})),checks:(data.checks||[]).map(c=>({section:String(c.section||''),item:String(c.item||''),status:STATES.includes(c.status)?c.status:'Não registado'})),reportItems:(data.reportItems||[]).map(String)};
}
export function validateAssistedRecord(record){const r={...record};if(r.structuredData)r.structuredData=normalizeStructuredData(r.structuredData);return r;}
const mirror=r=>r.diaryId!=null&&(r.source==='diary'||String(r.id)===`diary_${r.diaryId}`);
export function dedupeDiaryHistory(rows=[]){
 // Prefer canonical rows even when the mirror arrives first; never dedupe anonymous text.
 const originals=new Set(rows.filter(r=>!mirror(r)&&r.id!=null&&r.source!=='diary').map(r=>String(r.id)));
 const seen=new Set();return rows.filter(r=>{if(mirror(r)&&originals.has(String(r.diaryId)))return false;const key=r.id==null?Symbol():mirror(r)?`mirror:${r.fichaId||''}:${r.diaryId}`:`record:${r.fichaId||''}:${r.id}`;if(seen.has(key))return false;seen.add(key);return true;});
}
const dateOf=r=>String(r.date||r.timestamp||'').slice(0,10);
const inPeriod=(r,{from,to})=>(!from&&!to)||(!!dateOf(r)&&(!from||dateOf(r)>=from)&&(!to||dateOf(r)<=to));
export function structuredMeasurements(rows=[],o={}){return rows.filter(r=>inPeriod(r,o)).flatMap(r=>(r.structuredData?.measurements||[]).filter(m=>(!o.section||m.section===o.section)&&(!o.item||m.item===o.item)&&(!o.type||m.type===o.type)&&m.value!=null&&m.value!=='').map(m=>({...m,date:dateOf(r),timestamp:r.timestamp||'',recordId:r.id})));}
export function aggregateMeasurements(rows,o={}){
 const values=structuredMeasurements(dedupeDiaryHistory(rows),o).sort((a,b)=>a.date.localeCompare(b.date)||a.timestamp.localeCompare(b.timestamp)||String(a.recordId).localeCompare(String(b.recordId))).map(x=>validateField('number',x.value)).filter(x=>x!==null);
 if(!values.length)return {count:0,average:null,min:null,max:null,last:null};return {count:values.length,average:values.reduce((a,b)=>a+b,0)/values.length,min:Math.min(...values),max:Math.max(...values),last:values.at(-1)};
}
function checksFor(rows,o={}){return dedupeDiaryHistory(rows).filter(r=>inPeriod(r,o)).flatMap(r=>{const by=new Map();for(const c of [...(r.structuredData?.checks||[]),...(r.structuredData?.measurements||[]).filter(m=>m.type==='check')])if((!o.section||c.section===o.section)&&(!o.item||c.item===o.item))by.set(`${c.section}|${c.item}`,c);return [...by.values()];});}
export function countChecks(rows,status,o={}){return checksFor(rows,o).filter(c=>c.status===status).length;}

/* ───────────── Folha 44 — Rotina Diária: campos, contadores e gravação ───────────── */
// Desde 16/11/2026 a segunda linha do cloro é «CL Combinado»; antes era «CL Total». Decide a data da folha; nunca se convertem registos.
export const COMBINED_CHLORINE_FROM='2026-11-16';
export const secondChlorine=date=>String(date||'')>=COMBINED_CHLORINE_FROM?'combined':'total';
// Subida máxima por dia: os mesmos limites do leitor (CAMPOS[].max em leitor-folha44/folha44-leitor.mjs).
export const COUNTER_LIMITS={electricity:1500,water:30,gas:70};
const two=n=>String(n).padStart(2,'0');
/* Uma linha da folha: id no leitor, nome, campo do valor [secção,item,tipo,unidade] e estado [secção,item].
   inline: o estado fica em measurements (tipo «check»), como nos registos já existentes; os outros ficam em checks. */
const line=(reader,label,input,value,state,check,extra={})=>({reader,label,input,value,state,check,...extra});
export function sheetLines(date){
 const second=secondChlorine(date);
 return [
  line('gerador','Grupo Gerador','generator',['generator','fuel','level',null],'generatorStatus',['generator','unit'],{valueLabel:'Gasóleo do gerador'}),
  line('bastidores','Bastidores IT','',null,'racksStatus',['racks','it']),
  line('eletricidade','Eletricidade','electricity',['counters','electricity','counter','kWh'],'electricityStatus',['counters','electricity']),
  line('agua','Água','water',['counters','water','counter','m3'],'waterStatus',['counters','water']),
  line('gas','Gás','gas',['counters','gas','counter','m3'],'gasStatus',['counters','gas']),
  ...[1,2,3,4].map(i=>line('aqs'+i,`AQS ${two(i)}`,'aqs'+i,['aqs',two(i),'temperature','°C'],`aqs${i}Status`,['aqs',two(i)],{inline:true})),
  ...[1,2,3,4,5].map(i=>line('lava'+i,`Lava-loiça — semana ${i}`,'dish'+i,['dishwasher','week'+i,'temperature','°C'],`dish${i}Status`,['dishwasher','week'+i],{inline:true,dash:true})),
  line('vacuo','Central de vácuo','vacuum',['vacuum','central','pressure',null],'vacuumStatus',['vacuum','central']),
  line('jockey','Bomba jockey','',null,'jockeyStatus',['fire-pumps','jockey']),
  line('bomba1','Bomba 1 (incêndio)','',null,'pump1Status',['fire-pumps','pump1']),
  line('cloroLivre','CL Livre','freeCl',['water','free','chlorine',null],'freeClStatus',['water','free']),
  line('cloroSegundo',second==='combined'?'CL Combinado':'CL Total','secondCl',['water',second,'chlorine',null],'secondClStatus',['water',second]),
  line('ph','pH','ph',['water','ph','ph','pH'],'phStatus',['water','ph']),
  line('detIncendio','Deteção de incêndio','',null,'fireDetectionStatus',['detection','fire']),
  line('detGas','Deteção de gás','',null,'gasDetectionStatus',['detection','gas']),
  line('detCO','Deteção de CO','',null,'coDetectionStatus',['detection','co']),
  line('avac','Bombagem AVAC','',null,'hvacStatus',['hvac','pumping']),
  line('caldeiras','Caldeiras','',null,'boilersStatus',['boilers','all']),
  line('rega','Rega do jardim','',null,'irrigationStatus',['irrigation','garden']),
  line('caderno','Caderno de pedidos','',null,'notebookStatus',['notebook','requests'])
 ];
}
const UNSET='Não registado';
const keyOf=m=>`${m.section}|${m.item}|${m.type}`;
const findValue=(data,[section,item,type])=>(data?.measurements||[]).find(m=>m.section===section&&m.item===item&&m.type===type);
export function sheetCheck(data,[section,item]){
 return findValue(data,[section,item,'check'])?.status||(data?.checks||[]).find(c=>c.section===section&&c.item===item)?.status||UNSET;
}
export const showNumber=value=>String(value).replace('.',',');
export const isCounter=id=>Object.hasOwn(COUNTER_LIMITS,id);
// O que está escrito num campo → {ok,value}. Vazio é «sem valor»; nada é completado.
export function readSheetValue(id,raw){
 const text=String(raw??'').trim().replace(/[−–]/g,'-');
 if(!text||text===UNSET)return {ok:true,value:null};
 if(id==='generator')return {ok:FUEL.has(text),value:FUEL.has(text)?text:null};
 if(isCounter(id)){const digits=text.replace(/\s/g,'');return {ok:/^\d{1,9}$/.test(digits),value:/^\d{1,9}$/.test(digits)?Number(digits):null};}
 const value=validateField('number',text);return {ok:value!==null,value};
}
// Registo guardado → texto dos campos do ecrã.
export function sheetValues(data,date){
 const out={};
 for(const l of sheetLines(date)){
  if(l.input){const value=findValue(data,l.value)?.value;out[l.input]=value==null?'':showNumber(value);}
  out[l.state]=sheetCheck(data,l.check);
 }
 out.vacuumUnit=findValue(data,['vacuum','central','pressure'])?.recordedUnit||'';
 out.reportItems=(data?.reportItems||[]).filter(Boolean).join('\n');
 return out;
}
const sameField=(id,a,b)=>{if(id==='reportItems'||id==='vacuumUnit'||id.endsWith('Status'))return String(a??'').trim()===String(b??'').trim();const x=readSheetValue(id,a),y=readSheetValue(id,b);return x.ok&&y.ok&&x.value===y.value;};
// Valor antigo → valor novo, só do que mudou.
export function sheetChanges(before,after,date){
 const out=[],show=(id,v)=>id.endsWith('Status')?(v===UNSET||!v?'sem marca':v):String(v??'').trim()||'vazio';
 const add=(id,label)=>{if(!sameField(id,before[id],after[id]))out.push({id,label,from:show(id,before[id]),to:show(id,after[id])});};
 for(const l of sheetLines(date)){if(l.input)add(l.input,l.valueLabel||l.label);add(l.state,`${l.label} (estado)`);}
 add('vacuumUnit','Central de vácuo (unidade)');add('reportItems','Relatório');return out;
}
// Todos os valores preenchidos, em texto: para copiar ou mostrar uma folha que ainda não seguiu.
export function describeSheet(data,date){const v=sheetValues(data,date),out=[];for(const l of sheetLines(date)){const parts=[l.input&&v[l.input]?`${v[l.input]}${l.input==='vacuum'&&v.vacuumUnit?' '+v.vacuumUnit:''}`:'',v[l.state]===UNSET?'':v[l.state]].filter(Boolean);if(parts.length)out.push(`${l.label}: ${parts.join(' · ')}`);}if(v.reportItems)out.push('Relatório: '+v.reportItems);return out.join('\n');}
export function sheetErrors(values,date){return sheetLines(date).filter(l=>l.input&&!readSheetValue(l.input,values[l.input]).ok).map(l=>({id:l.input,label:l.label,text:isCounter(l.input)?`${l.label}: escreve só os algarismos do contador, sem pontos nem vírgulas.`:`Valor inválido: ${l.label}.`}));}
export function sheetIsEmpty(values,date){return sheetLines(date).every(l=>(!l.input||readSheetValue(l.input,values[l.input]).value===null)&&(values[l.state]||UNSET)===UNSET)&&!String(values.reportItems||'').trim();}
/* Campos do ecrã → structuredData. Com um registo anterior, só muda o que foi alterado; o resto fica como estava.
   O Firebase não guarda listas vazias e as regras exigem as três: por isso nenhuma sai daqui vazia. */
export function buildSheetData(base,values,date){
 const data=base?structuredClone(base):{templateId:'rotina-diaria-v1',source:'assisted_form',measurements:[],checks:[],reportItems:[]},before=sheetValues(base,date);
 data.templateId||='rotina-diaria-v1';data.source='assisted_form';data.measurements||=[];data.checks||=[];data.reportItems||=[];
 const map=new Map(data.measurements.map(m=>[keyOf(m),m]));
 for(const l of sheetLines(date)){
  if(l.input){
   const unitChanged=l.input==='vacuum'&&!sameField('vacuumUnit',before.vacuumUnit,values.vacuumUnit);
   if(!sameField(l.input,before[l.input],values[l.input])||unitChanged){
    const {ok,value}=readSheetValue(l.input,values[l.input]);if(!ok)throw Error(`Valor inválido: ${l.label}.`);
    const [section,item,type,unit]=l.value,old=map.get(`${section}|${item}|${type}`),m={...(old||{section,item,type,unit}),value};
    if(l.input==='vacuum'){m.printedUnit=old?.printedUnit||'Bar';m.recordedUnit=String(values.vacuumUnit||'').trim()||null;}
    map.set(keyOf(m),m);
   }
  }
  const status=STATES.includes(values[l.state])?values[l.state]:UNSET;
  if(base&&status===before[l.state])continue;
  const [section,item]=l.check;data.checks=data.checks.filter(c=>c.section!==section||c.item!==item);map.delete(`${section}|${item}|check`);
  if(l.inline)map.set(`${section}|${item}|check`,{section,item,type:'check',value:null,unit:null,status});else data.checks.push({section,item,status});
 }
 data.measurements=[...map.values()];
 if(!base||!sameField('reportItems',before.reportItems,values.reportItems))data.reportItems=String(values.reportItems||'').split('\n').map(s=>s.trim()).filter(Boolean);
 if(!data.measurements.length)data.measurements.push({section:'aqs',item:'01',type:'check',value:null,unit:null,status:sheetCheck(base,['aqs','01'])});
 if(!data.checks.length)data.checks.push({section:'generator',item:'unit',status:UNSET});
 if(!data.reportItems.length)data.reportItems=[''];
 return data;
}
const dayNumber=iso=>Date.UTC(+iso.slice(0,4),+iso.slice(5,7)-1,+iso.slice(8,10))/86400000;
const daysBetween=(from,to)=>Math.round(dayNumber(to)-dayNumber(from));
const byTime=(a,b)=>dateOf(a).localeCompare(dateOf(b))||String(a.timestamp||'').localeCompare(String(b.timestamp||''));
const follows=(id,a,b)=>b.value>=a.value&&b.value<=a.value+COUNTER_LIMITS[id]*Math.max(1,daysBetween(a.date,b.date));
/* Última leitura válida: uma leitura que recua não serve de comparação para as folhas seguintes. Uma que sobe demais conta,
   porque foi confirmada ao gravar, mas guarda-se a anterior (base): se a seguinte bater certo com essa, o erro era a subida.
   Três seguidas que recuam mas batem certo entre si são um contador novo: passam a valer, para não ficar tudo assinalado. */
function lastValidReading(id,readings){
 let valid=null,base=null,lower=[];
 for(const r of readings){
  if(!valid||follows(id,valid,r)||base&&follows(id,base,r)){valid=r;base=null;lower=[];continue;}
  if(r.value>valid.value){base=valid;valid=r;lower=[];continue;}
  lower=lower.length&&follows(id,lower.at(-1),r)?[...lower,r]:[r];
  if(lower.length===3){valid=r;base=null;lower=[];}
 }
 return {valid,base};
}
/* Última leitura válida de cada contador, antes da data da folha. Um registo sem contadores estruturados não conta.
   Só se olha para as leituras dos 90 dias que acabam na mais próxima: uma folha de outro ano, com um engano ou com um contador que
   já foi trocado, não estraga a comparação. Quando a leitura mais próxima é a seguinte (folhas antigas importadas depois), vem em next:
   a primeira que bate certo com a que vem depois dela, para um engano seguinte não assinalar uma folha certa. */
const NEAR_DAYS=90,readCounters=new WeakMap(); // a mesma lista só se lê uma vez: um ficheiro com um ano de folhas compara-se 365 vezes
function countersOf(rows){
 if(!readCounters.has(rows)){
  const all=dedupeDiaryHistory(rows).filter(r=>r.structuredData&&dateOf(r)).sort(byTime);
  readCounters.set(rows,Object.fromEntries(Object.keys(COUNTER_LIMITS).map(id=>[id,all.map(r=>({value:findValue(r.structuredData,['counters',id,'counter'])?.value,date:dateOf(r)})).filter(r=>typeof r.value==='number')])));
 }
 return readCounters.get(rows);
}
export function previousCounters(rows,date){
 const out={};
 for(const [id,readings] of Object.entries(countersOf(rows))){
  const older=readings.filter(r=>r.date<date),newer=readings.filter(r=>r.date>date),next=newer.find((r,i)=>!newer[i+1]||follows(id,r,newer[i+1]));
  const {valid,base}=lastValidReading(id,older.filter(r=>daysBetween(r.date,older.at(-1).date)<=NEAR_DAYS));
  const at=r=>({value:r.value,date:r.date,days:Math.abs(daysBetween(r.date,date))}),nearer=next&&(!valid||at(next).days<at(valid).days);
  if(valid||nearer)out[id]={...(valid?at(valid):{}),...(base?{base:at(base)}:{}),...(nearer?{next:at(next)}:{})};
 }
 return out;
}
// O leitor aceita um só número de dias: recebe os contadores do registo mais recente; os outros são verificados aqui.
export function readerPrevious(previous){
 const all=Object.values(previous).filter(p=>p.date);if(!all.length)return null;
 const date=all.map(p=>p.date).sort().at(-1),names={electricity:'eletricidade',water:'agua',gas:'gas'},out={dias:0};
 for(const [id,p] of Object.entries(previous))if(p.date===date){out.dias=p.days;out[names[id]]=p.value;}
 return out;
}
const dayPt=iso=>`${iso.slice(8,10)}/${iso.slice(5,7)}/${iso.slice(0,4)}`;
export function counterWarning(id,raw,previous){
 const {ok,value}=readSheetValue(id,raw),before=previous?.[id];if(!isCounter(id)||!ok||value===null||!before)return null;
 const most=days=>COUNTER_LIMITS[id]*Math.max(1,days),period=days=>days===1?'1 dia':days+' dias';
 if(before.date){
  const base=before.base;if(base&&value>=base.value&&value<=base.value+most(base.days))return null; // a leitura errada era a que subiu demais
  const key=`${value}|${before.value}|${before.date}|${before.days}`,since=`${before.value}, em ${dayPt(before.date)}`;
  if(value<before.value)return {kind:'recua',key,text:`O contador recua: a leitura anterior é ${since}.`};
  if(value>before.value+most(before.days))return {kind:'salta',key,text:`Subiu ${value-before.value} desde a leitura anterior (${since}). É mais do que o normal para ${period(before.days)}.`};
 }
 // A leitura gravada mais próxima é a seguinte: esta não pode ser maior do que ela, nem ficar longe demais.
 const next=before.next;if(!next)return null;
 const key=`${value}|seguinte|${next.value}|${next.date}|${next.days}`,then=`${next.value}, em ${dayPt(next.date)}`;
 if(value>next.value)return {kind:'passa',key,text:`É mais do que a leitura seguinte, que é ${then}.`};
 if(next.value>value+most(next.days))return {kind:'falta',key,text:`Até à leitura seguinte (${then}) sobe ${next.value-value}. É mais do que o normal para ${period(next.days)}.`};
 return null;
}
export const isSheetRecord=r=>!!r?.structuredData&&String(r.fichaId||'')==='44'&&!mirror(r);
export const sheetRecordsOn=(rows,date)=>dedupeDiaryHistory(rows).filter(r=>isSheetRecord(r)&&dateOf(r)===date).sort(byTime);

/* ───────────── Perguntas sobre os valores da folha 44 ─────────────
   Só com registos gravados. Sem leituras diz-se o que falta; nada é estimado. */
const COUNTER_NAMES={electricity:['eletricidade','da eletricidade','kWh'],water:['água','da água','m³'],gas:['gás','do gás','m³']};
const subject=(id,name,of,value,check,unit='')=>({id,name,of,value,check,unit});
const SHEET_SUBJECTS={
 free:subject('free','cloro livre','do cloro livre',['water','free','chlorine'],['water','free']),
 combined:subject('combined','cloro combinado','do cloro combinado',['water','combined','chlorine'],['water','combined']),
 total:subject('total','cloro total','do cloro total',['water','total','chlorine'],['water','total']),
 ph:subject('ph','pH','do pH',['water','ph','ph'],['water','ph']),
 vacuum:subject('vacuum','vácuo','do vácuo',['vacuum','central','pressure'],['vacuum','central']),
 fuel:subject('fuel','gasóleo','do gasóleo',['generator','fuel','level'],['generator','unit']),
 ...Object.fromEntries(Object.entries(COUNTER_NAMES).map(([id,[name,of,unit]])=>[id,subject(id,name,of,['counters',id,'counter'],['counters',id],unit)])),
 generator:subject('generator','gerador','do gerador',null,['generator','unit']),
 racks:subject('racks','bastidores','dos bastidores',null,['racks','it']),
 jockey:subject('jockey','bomba jockey','da bomba jockey',null,['fire-pumps','jockey']),
 pump1:subject('pump1','bomba 1','da bomba 1',null,['fire-pumps','pump1']),
 fire:subject('fire','deteção de incêndio','da deteção de incêndio',null,['detection','fire']),
 gasDetection:subject('gasDetection','deteção de gás','da deteção de gás',null,['detection','gas']),
 co:subject('co','deteção de CO','da deteção de CO',null,['detection','co']),
 hvac:subject('hvac','AVAC','do AVAC',null,['hvac','pumping']),
 boilers:subject('boilers','caldeiras','das caldeiras',null,['boilers','all']),
 irrigation:subject('irrigation','rega','da rega',null,['irrigation','garden']),
 notebook:subject('notebook','caderno','do caderno',null,['notebook','requests'])
};
const aqsSubject=n=>subject('aqs'+n,`AQS ${two(n)}`,`do AQS ${two(n)}`,['aqs',two(n),'temperature'],['aqs',two(n)],'°C');
const dishSubject=n=>subject('dish'+(n||''),n?`lava-loiça, semana ${n}`:'lava-loiça',n?`do lava-loiça, semana ${n}`:'do lava-loiça',['dishwasher',n?'week'+n:null,'temperature'],['dishwasher',n?'week'+n:null],'°C');
// Assuntos ditos na pergunta. O que se reconhece sai do texto, para «AQS 2» ou «semana 3» não serem lidos como datas.
function readSheetSubjects(key){
 let q=` ${key} `;const found=[],flags={};
 const take=(pattern,...items)=>{if(!pattern.test(q))return false;q=q.replace(pattern,' ');found.push(...items);return true;};
 if(/\baqs/.test(q)){
  const numbers=[...q.matchAll(/\baqs[\s-]*(?:numero )?0?(\d+)\b/g)].map(m=>+m[1]);
  if(numbers.length&&numbers.every(n=>n>=1&&n<=4))found.push(...numbers.map(aqsSubject));else flags.aqs=true;
  q=q.replace(/\baqs[\s-]*(?:numero )?\d*/g,' ');
 }
 const dish=/\blava[\s-]*lou?i?[cç]as?\b|\bmaquinas? (?:de |da )?(?:lavar )?(?:a )?lou?i?[cç]as?\b/;
 if(dish.test(q)){const week=q.match(/\bsemana ([1-5])\b(?! d[eo] (?:20|ano))/);q=q.replace(dish,' ');if(week)q=q.replace(week[0],' ');found.push(dishSubject(week?+week[1]:0));}
 if(/\b(?:cloro|cl)\b|\bcombinad[oa]\b/.test(q)){
  const kinds=[[/\blivre\b/,'free'],[/\bcomb(?:inad[oa])?\b/,'combined'],[/\btotal\b/,'total']].filter(([p])=>p.test(q)).map(([,id])=>id);
  flags.anyChlorine=!kinds.length;found.push(...(kinds.length?kinds:['free','combined','total']).map(id=>SHEET_SUBJECTS[id]));q=q.replace(/\b(?:cloro|cl|livre|comb|combinad[oa]|total)\b/g,' ');
 }
 const S=SHEET_SUBJECTS;
 take(/\bph\b/,S.ph);take(/\b(?:central (?:de )?)?vacuo\b/,S.vacuum);
 take(/\b(?:central (?:de )?)?detecao (?:de )?incendio\b|\bcentral (?:de )?incendio\b/,S.fire);
 take(/\b(?:central (?:de )?)?detecao (?:de |do )?gas(?:es)?\b/,S.gasDetection);
 take(/\b(?:central (?:de )?)?(?:detecao (?:de |do )?)?(?:monoxido(?: de carbono)?|co)\b/,S.co);
 take(/\b(?:bomba )?jockey\b/,S.jockey);take(/\bbomba 1\b/,S.pump1);
 take(/\bgasoleo\b(?: (?:do |de )?(?:grupo )?gerador)?|\bcombustivel\b(?: do gerador)?/,S.fuel);take(/\b(?:grupo )?gerador\b/,S.generator);
 take(/\bbastidor(?:es)?\b/,S.racks);take(/\b(?:avac|arcondicionado)\b/,S.hvac);take(/\bcaldeiras?\b/,S.boilers);take(/\brega\b/,S.irrigation);take(/\bcaderno\b(?: de pedidos)?/,S.notebook);
 take(/\b(?:elec?tricidade|energia|luz|corrente|kwh)\b/,S.electricity);
 if(!/\bagua (?:quente|fria)\b/.test(q))take(/\bagua\b/,S.water);
 if(!/\bgas (?:medicin|fluorad)/.test(q))take(/\bgas\b/,S.gas);
 return {found:found.filter((s,i)=>found.findIndex(o=>o.id===s.id)===i),flags,rest:q.replace(/\s+/g,' ').trim()};
}
function readSheetMetric(q){
 if(/\bnok\b|\b(?:nao|n) ok\b/.test(q))return /\bquant[oa]s\b|\bnumero de\b/.test(q)&&!/\bquant[oa]s dias\b/.test(q)?'countNok':'nok';
 if(/\b(?:gast\w+|consum\w+)\b/.test(q))return 'consumption';
 if(/\bquant[oa]s\b.*\bok\b/.test(q))return 'countOk';
 if(/\bmedi[ao]s?\b/.test(q))return 'average';
 if(/\bminim\w*|\bmais bai?x\w+|\bmenor(?:es)?\b|\bmais pequen\w+/.test(q))return 'min';
 if(/\bmaxim\w*|\bmais alt\w+|\bmaior(?:es)?\b|\bmais elevad\w+/.test(q))return 'max';
 if(/\bultim\w*|\bmais recente\b|\batual\b|\bagora\b/.test(q))return 'last';
 return null;
}
const MONTHS=['janeiro','fevereiro','marco','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
// Leitor de datas de reserva: só um mês (com ou sem ano). A app passa o seu, que percebe todos os períodos.
function readSingleMonth(q,now){
 const pattern=`\\b(${MONTHS.join('|')})\\b`,all=q.match(new RegExp(pattern,'g'))||[],month=q.match(new RegExp(`${pattern}(?:\\s+(?:de\\s+)?(\\d{4}))?`));
 if(all.length>1||!month&&/\b(ontem|hoje|semana|mes|ano|entre|desde|ate)\b|\d{4}|\d{1,2}[/-]\d/.test(q))return {error:'Informação insuficiente. Indica um único mês e ano para esta consulta estruturada.',periods:[]};
 if(!month)return {periods:[]};
 const year=Number(month[2]||now.getFullYear()),index=MONTHS.indexOf(month[1]),prefix=`${year}-${two(index+1)}`;
 return {periods:[{unit:'month',from:`${prefix}-01`,to:`${prefix}-${new Date(year,index+1,0).getDate()}`,label:`em ${month[1]} de ${year}`}]};
}
const isoOf=d=>`${d.getFullYear()}-${two(d.getMonth()+1)}-${two(d.getDate())}`;
const listDates=(dates,max=8)=>{const all=[...new Set(dates)];return all.length>max?`${all.slice(0,max).join(', ')} e mais ${all.length-max}`:all.join(', ');};
const round=(value,places=2)=>Number(value.toFixed(places));
const insufficient=(message,extra={})=>({status:'INSUFFICIENT_DATA',message,text:message,...extra});
const originOf=(rows,noun='leitura')=>{const dates=[...new Set(rows.map(r=>r.date))].sort();return `Origem: ${rows.length} ${rows.length===1?noun:noun+'s'} da folha 44 · ${dates.length<=4?dates.join(', '):`de ${dates[0]} a ${dates.at(-1)}`}`;};
function sheetReadings(rows,item,period){
 const [section,name,type]=item.value;
 return rows.filter(r=>inPeriod(r,period||{})).flatMap(r=>(r.structuredData?.measurements||[]).filter(m=>m.section===section&&(!name||m.item===name)&&m.type===type&&m.value!=null&&m.value!=='').map(m=>({...m,date:dateOf(r),timestamp:r.timestamp||''}))).sort(byTime);
}
function sheetStates(rows,item,period){
 return rows.filter(r=>inPeriod(r,period||{})&&r.structuredData).flatMap(r=>{
  const by=new Map();for(const c of [...(r.structuredData.checks||[]),...(r.structuredData.measurements||[]).filter(m=>m.type==='check')])by.set(`${c.section}|${c.item}`,c);
  return [...by.values()].filter(c=>!item||c.section===item.check[0]&&(!item.check[1]||c.item===item.check[1])).map(c=>({section:c.section,item:c.item,status:c.status,date:dateOf(r),timestamp:r.timestamp||''}));
 }).sort(byTime);
}
const checkName=c=>sheetLines(c.item==='total'?'':'9999').find(l=>l.check[0]===c.section&&l.check[1]===c.item)?.label||`${c.section} ${c.item}`;
const when=period=>period?` ${period.label}`:'';
// Uma resposta que junta anos diz o número de cada um.
function byYear(items,show){
 const years=new Map();for(const item of items){const year=item.date.slice(0,4);years.set(year,[...(years.get(year)||[]),item]);}
 return years.size>1?[`Por ano: ${[...years].sort((a,b)=>a[0].localeCompare(b[0])).map(([year,list])=>`${year}: ${show(list,year)}`).join(' · ')}.`]:[];
}
function answerConsumption(rows,item,period,{perDay,today}){
 const all=sheetReadings(rows,item).filter(m=>typeof m.value==='number'),[name,of,unit]=COUNTER_NAMES[item.id];
 if(!all.length)return insufficient(`Não há leituras do contador ${of} gravadas na folha 44.`);
 let used=all.filter(m=>inPeriod(m,period||{}));const notes=[],oneDay=period?.unit==='day';
 // Um dia só tem uma leitura: compara-se com a leitura anterior e diz-se qual foi.
 if(oneDay&&used.length){const before=all.filter(m=>m.date<period.from).at(-1);if(before)used=[before,used.at(-1)];}
 if(!used.length)return insufficient(`Não há leituras do contador ${of}${when(period)}. ${nearestReadings(all,period)}`.trim());
 const first=used[0],last=used.at(-1);
 if(used.length<2||first.date===last.date)return insufficient(`Só há uma leitura do contador ${of}${when(period)}: ${first.value} em ${first.date}. São precisas duas para calcular o consumo.`);
 const drops=[];for(let i=1;i<used.length;i+=1)if(used[i].value<used[i-1].value)drops.push([used[i-1],used[i]]);
 const describe=([a,b])=>`de ${a.value} (${a.date}) para ${b.value} (${b.date})`;
 if(last.value<first.value||drops.some(([a,b])=>a===first||b===last))return insufficient(`O contador ${of} recua: ${drops.map(describe).join('; ')}. Não apresento o consumo${when(period)}: confirma ou corrige essa leitura.`,{metric:'consumption',warning:'recua'});
 if(drops.length)notes.push(`Atenção: o contador recua ${drops.map(describe).join('; ')}. Confirma essa leitura.`);
 if(!oneDay&&period){
  const end=[period.to,today].filter(Boolean).sort()[0];
  if(period.from&&first.date>period.from)notes.push(`Falta leitura no início: a primeira é de ${first.date}, não de ${period.from}.`);
  if(end&&last.date<end)notes.push(`Falta leitura no fim: a última é de ${last.date}, não de ${end}.`);
 }
 // O consumo de cada ano vai da última leitura antes dele (ou da primeira que há) até à última desse ano: a soma dos anos é o total.
 const years=drops.length?[]:byYear(used.slice(1),(list,year)=>`${round(list.at(-1).value-(used.filter(m=>m.date.slice(0,4)<year).at(-1)||first).value)} ${unit}`);
 const total=last.value-first.value,days=daysBetween(first.date,last.date),average=round(total/days);
 return {status:'OK',metric:'consumption',result:perDay?average:total,count:used.length,partial:notes.length?'O período não tem leituras em todo o seu início e fim, ou há uma leitura por confirmar.':'',
  text:[perDay?`${showNumber(average)} ${unit} por dia (${total} ${unit} em ${days} ${days===1?'dia':'dias'}).`:`${total} ${unit}.`,`Leituras: ${first.value} em ${first.date} e ${last.value} em ${last.date}.`,...years,...notes].join('\n'),basis:`Origem: contador ${of}, folha 44`,context:name};
}
function nearestReadings(all,period){
 const before=period?.from&&all.filter(m=>m.date<period.from).at(-1),after=period?.to&&all.find(m=>m.date>period.to);
 return [before&&`A anterior é de ${before.date}.`,after&&`A seguinte é de ${after.date}.`].filter(Boolean).join(' ');
}
const FUEL_ORDER=['1/4','2/4','3/4','4/4'];
function answerReadings(rows,item,period,metric){
 const all=sheetReadings(rows,item),used=all.filter(m=>inPeriod(m,period||{}));
 if(!all.length)return insufficient(`Não há leituras ${item.of} gravadas na folha 44.`,{empty:true});
 if(!used.length)return insufficient(`Não há leituras ${item.of}${when(period)}. ${nearestReadings(all,period)}`.trim());
 const fuel=item.id==='fuel',units=[...new Set(used.map(m=>m.unit||m.recordedUnit).filter(Boolean).map(u=>u.toLowerCase()==='mbar'?'mbar':u))],expected=item.unit&&item.id!=='water'&&item.id!=='gas'?item.unit:'';
 if(metric!=='value'&&metric!=='list'&&(units.length>1||expected&&units[0]&&units[0]!==expected))return insufficient('Informação insuficiente. Unidades incompatíveis; não foi efetuada conversão.');
 const unitOf=m=>item.id==='ph'?'':item.unit||m.recordedUnit||m.unit||'',show=m=>`${showNumber(m.value)}${unitOf(m)?' '+unitOf(m):''}`,week=m=>item.value[1]===null&&item.value[0]==='dishwasher'?` (semana ${m.item.replace('week','')})`:'';
 const done=(result,text,list=used)=>({status:'OK',metric,result,count:used.length,text,basis:originOf(list),context:item.name});
 if(metric==='value')return done(used.at(-1).value,used.map(m=>show(m)+week(m)).join('\n'));
 if(metric==='list')return done(used.at(-1).value,[...used.slice(-31).map(m=>`${m.date} — ${show(m)}${week(m)}`),...(used.length>31?[`E mais ${used.length-31} leituras antes destas.`]:[]),...byYear(used,list=>`${list.length} ${list.length===1?'leitura':'leituras'}`)].join('\n'));
 if(metric==='last'){const m=used.at(-1);return done(m.value,`${show(m)}${week(m)} em ${m.date}`,[m]);}
 if(metric==='average'){if(fuel)return insufficient('O gasóleo é registado em quartos de depósito: não calculo a média.');const value=round(used.reduce((sum,m)=>sum+m.value,0)/used.length);const mean=list=>show({...used[0],value:round(list.reduce((sum,m)=>sum+m.value,0)/list.length)});return done(value,[show({...used[0],value})+(used.length===1?' (só há uma leitura)':''),...byYear(used,mean)].join('\n'));}
 const rank=m=>fuel?FUEL_ORDER.indexOf(m.value):m.value,best=(metric==='min'?Math.min:Math.max)(...used.map(rank)),hits=used.filter(m=>rank(m)===best);
 return done(hits[0].value,`${show(hits[0])}${item.value[1]===null?week(hits[0]):''} em ${listDates(hits.map(m=>m.date),5)}`);
}
function answerStates(rows,item,period,metric){
 const all=sheetStates(rows,item,period),marked=all.filter(c=>c.status==='OK'||c.status==='NOK'),of=item?` ${item.of}`:'';
 if(!marked.length)return insufficient(`Não há estados OK ou NOK${of} gravados na folha 44${when(period)}.`,{empty:!sheetStates(rows,item).some(c=>c.status==='OK'||c.status==='NOK')});
 const wanted=metric==='countOk'?'OK':'NOK',hits=marked.filter(c=>c.status===wanted),sheets=new Set(marked.map(c=>c.date+c.timestamp)).size,done=(result,text)=>({status:'OK',metric,result,count:marked.length,text,basis:originOf(hits.length?hits:marked,'folha').replace(/Origem: \d+ folhas?/,`Origem: ${hits.length?new Set(hits.map(c=>c.date+c.timestamp)).size+' de ':''}${sheets} ${sheets===1?'folha':'folhas'}`).replace(' da folha 44',''),context:item?.name||'folha 44'});
 const years=byYear(hits,list=>`${list.length}x`);
 if(metric!=='nok')return done(hits.length,[`${hits.length}x`,...years].join('\n'));
 if(!hits.length)return done(0,`Nenhum NOK${of}${when(period)}, em ${sheets} ${sheets===1?'folha':'folhas'} com esse estado marcado.`);
 const several=!item||item.check[1]===null;
 return done(hits.length,[...new Set(hits.map(c=>several?`${c.date} — ${checkName(c)}`:c.date)),...years].join('\n'));
}
function answerReport(rows,period,metric){
 const all=rows.filter(r=>(r.structuredData?.reportItems||[]).some(Boolean)).sort(byTime);if(!all.length)return null;
 let used=all.filter(r=>inPeriod(r,period||{}));if(!used.length)return insufficient(`Não há texto do relatório da folha 44${when(period)}.`);
 if(!period||metric==='last')used=used.slice(-1);const shown=used.slice(-10);
 return {status:'OK',metric:'report',result:used.length,count:used.length,context:'relatório',basis:`Origem: relatório da folha 44 · ${used.length} ${used.length===1?'dia':'dias'}`,
  text:[...shown.map(r=>[dateOf(r)+':',...r.structuredData.reportItems.filter(Boolean).map(item=>'- '+item.replace(/^[-•]\s*/,''))].join('\n')),...(used.length>10?[`E mais ${used.length-10} dias antes destes.`]:[])].join('\n')};
}
const OTHER_TOPIC=/\b(?:avari\w*|anomali\w*|problemas?|defeitos?|manutenc\w+|preventiv\w+|repara\w+|substitu\w+|troc(?:a|as|ar|ou|aram|ad[oa]s?|amos|uei)|fugas?|rutura\w*|cortes?|falta de|intervenc\w+|tecnic[oa]s?|empresa|visitas?|limpez\w+|lavage\w+|instal\w+|mont\w+|inspec\w+|verificac\w+|testes?|encomend\w+|entreg\w+|abastec\w+|pedid[oa]s?|sacos?|quilos?|kgs?|euros?|cust\w+|preco|plano|semanas? em que|proxim[oa]s?|fichas?|pastilhas?|garraf\w+|botij\w+|litros)\b/;
const READING=/\b(?:valor(?:es)?|leituras?|temperaturas?|contagem|contagens|contador(?:es)?|nivel|niveis)\b/;
/* Pergunta → resposta, ou null quando não é sobre os valores da folha. key: pergunta sem acentos.
   previous: a pergunta estruturada anterior do mesmo painel, para «e em novembro?». */
export function answerSheetQuestion(key,rows=[],{now=new Date(),readPeriods=null,previous=null}={}){
 const text=String(key||'').replace(/[?!;,]/g,' ').replace(/\s+/g,' ').trim(),{found,flags,rest}=readSheetSubjects(text),today=isoOf(now);
 let metric=readSheetMetric(rest)||(/\bquantos (?:kwh|m3|metros cubicos)\b/.test(text)?'consumption':null),items=found,report=/\brelatorios?\b/.test(rest);
 const read=(readPeriods||(q=>readSingleMonth(q,now)))(rest);let periods=read.periods||[];
 const day=!periods.length&&rest.match(/\bdia (\d{1,2})\b/);
 if(day&&+day[1]>=1&&+day[1]<=31){let y=now.getFullYear(),m=now.getMonth()+1;if(+day[1]>now.getDate()){m-=1;if(!m){m=12;y-=1;}}const iso=`${y}-${two(m)}-${two(+day[1])}`;periods=[{unit:'day',from:iso,to:iso,label:`em ${iso}`}];}
 const follow=previous&&/^e\b/.test(text)&&!OTHER_TOPIC.test(rest)&&(items.length||metric||periods.length);
 const asked=metric; // «e a última leitura?» procura em todos os anos, mesmo que a pergunta anterior fosse de um só
 if(follow){if(!items.length&&!report){items=previous.items;report=previous.report;Object.assign(flags,previous.flags);}metric=metric||previous.metric;if(!periods.length&&!(metric==='last'&&asked==='last'))periods=previous.periods;}
 const states=metric==='nok'||metric==='countNok'||metric==='countOk',counters=items.filter(s=>COUNTER_LIMITS[s.id]);
 if(OTHER_TOPIC.test(rest)&&!states&&!(metric==='consumption'&&counters.length))return null;
 const sheets=dedupeDiaryHistory(rows).filter(r=>r.structuredData);
 const state={items,metric,periods,report,flags},wording={nok:'NOK',countNok:'quantos NOK',countOk:'quantos OK',consumption:'consumo',average:'média',min:'mais baixo',max:'mais alto',last:'última leitura'};
 // Numa pergunta de seguimento, diz-se o que foi herdado da anterior.
 const finish=answer=>({...answer,sheet:state,understood:follow?[items.map(s=>s.name).join(', ')||(report?'relatório':flags.aqs?'AQS':''),wording[state.metric],periods.map(p=>p.label).join(' e ')].filter(Boolean).join(' · '):''});
 if(!items.length&&!flags.aqs&&!states){
  if(!report||!periods.length&&metric!=='last'&&!/\b(?:folha|rotina)\b/.test(rest))return null;
  const parts=(periods.length?periods:[null]).map(period=>answerReport(sheets,period,metric));return parts.some(Boolean)?finish(joinAnswers(parts,periods.map(p=>p.label))):null;
 }
 // Sem nada pedido, só responde ao que não se confunde com os registos escritos.
 if(!metric){
  const precise=items.length&&items.every(s=>/^(?:free|combined|total|ph|vacuum|aqs\d|dish\d)$/.test(s.id)),asks=READING.test(rest)||precise&&(!rest||periods.length||/\b(?:qual|quais|quanto|como|mostra\w*|lista\w*|ver)\b/.test(rest))||items.some(s=>s.id==='fuel')&&(periods.length>0||!rest)||items.some(s=>s.id==='fuel')&&/\b(?:qual|quanto|ha|temos|tinha|estava|quais)\b/.test(rest);
  if(!asks||!items.length&&!flags.aqs)return null;
  metric=!periods.length?'last':periods.every(p=>p.unit==='day')?'value':'list';state.metric=metric;
 }else if(!states&&metric!=='consumption'&&counters.length&&!READING.test(rest)&&!follow)return null;
 if(flags.aqs&&!items.length&&!states)return finish({status:'AMBIGUOUS_SUBITEM',message:'Indica AQS 01, 02, 03 ou 04.',text:'Indica AQS 01, 02, 03 ou 04.'});
 if(read.error)return finish(insufficient(read.error));
 if(states&&!sheets.some(r=>sheetStates([r]).length))return null;
 if(periods.some(p=>p.from&&p.from>today))return finish(insufficient(`Ainda não há leituras ${periods.find(p=>p.from>today).label}: essa data ainda não chegou.`));
 let answer;
 if(states){
  const wanted=items.length?items:flags.aqs?[subject('aqs','AQS','dos AQS',null,['aqs',null])]:[null];
  answer=(period)=>wanted.map(item=>[item?.name,answerStates(sheets,item,period,metric)]);
 }else if(metric==='consumption'){
  if(!counters.length)return null;
  if(/\bmaior\b|\bmais\b|\bmenor\b|\bminim|\bmaxim/.test(rest))return finish(insufficient('Só calculo o consumo total ou a média por dia de um período. Por exemplo: «quanto gastámos de água em dezembro?».'));
  answer=period=>counters.map(item=>[item.name,answerConsumption(sheets,item,period,{perDay:/\bmedi[ao]\b|\bpor dia\b|\bdiari[oa]\b/.test(rest),today})]);
 }else{
  const readable=items.filter(s=>s.value);if(!readable.length)return null;
  answer=period=>{const all=readable.map(item=>[item.name,answerReadings(sheets,item,period,metric)]);const some=all.filter(([,a])=>a.status==='OK');return flags.anyChlorine&&some.length?some:all;};
 }
 const groups=(periods.length?periods:[null]).map(period=>({period,all:answer(period)})),flat=groups.flatMap(g=>g.all.map(([name,a])=>({name:[g.all.length>1||flags.anyChlorine?name:'',groups.length>1?g.period.label:''].filter(Boolean).join(' '),a})));
 // Sem uma única leitura deste assunto na folha, a pergunta segue para os registos escritos (menos nos AQS e nos consumos).
 if(!states&&flat.every(({a})=>a.empty)&&!items.some(s=>s.id.startsWith('aqs')))return null;
 return finish(joinAnswers(flat.map(f=>f.a),flat.map(f=>f.name)));
}
function joinAnswers(answers,names=[]){
 const list=answers.map((answer,index)=>({answer:answer||insufficient('Informação insuficiente.'),name:names[index]}));
 if(list.length===1)return list[0].answer;
 const good=list.filter(({answer})=>answer.status==='OK');
 const cap=text=>text?text[0].toUpperCase()+text.slice(1):text;
 return {...(good[0]?.answer||list[0].answer),status:good.length?'OK':'INSUFFICIENT_DATA',partial:good.length<list.length?'Falta informação para uma das partes.':good.find(({answer})=>answer.partial)?.answer.partial||'',
  text:list.map(({answer,name})=>`${cap(name)}: ${answer.text.includes('\n')?'\n'+answer.text:answer.text}`).join('\n'),message:list[0].answer.message,basis:[...new Set(list.map(({answer})=>answer.basis).filter(Boolean))].join('\n')};
}
// Entrada antiga, usada nos testes do núcleo: só trata dos AQS e só percebe um mês.
export function tryStructuredQuery(question,rows=[],{normalize=s=>String(s).toLowerCase().normalize('NFD').replace(/\p{M}+/gu,''),now=new Date()}={}){
 const q=normalize(question);return /\baqs/.test(q)?answerSheetQuestion(q,rows,{now}):null;
}
