// IMPORTAR-EMPRESAS-001 — ler, validar e comparar o ficheiro de folhas 44. Só folhas inventadas.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as core from '../../photo-ai-assisted-core.mjs';
import {readImportFile,classifySheets,compareSheet,newSheetEntry} from '../../folha44-importar.mjs';

const HOJE='2026-12-22';
const folha=(data,valores={},extra={})=>({data,gasoleo:'3/4',valores:{ph:'7,2',...valores},marcas:{gerador:'OK',bastidores:''},relatorio:['Ronda feita'],avisos:[],...extra});
const ficheiro=(...folhas)=>JSON.stringify({formato:'folha44-importar-v1',folhas});
const ler=(...folhas)=>readImportFile(ficheiro(...folhas),{today:HOJE});
const registo=(data,valores,extra={})=>({...newSheetEntry(ler(folha(data,valores)).sheets[0],'Rotina'),id:'r-'+data,...extra});
const find=(d,section,item,type)=>d.measurements.find(m=>m.section===section&&m.item===item&&m.type===type);

test('ficheiro certo: ordena por data, guarda valores, vistos, relatório e avisos; vazio fica vazio',()=>{
  const {sheets,errors}=ler(folha('2026-12-02',{eletricidade:'1000',vacuo:'-720'},{avisos:['Confirmar o gás']}),folha('2026-12-01',{agua:''},{marcas:{gerador:'NOK',agua:'',_duvida:['gerador']}}));
  assert.deepEqual(errors,[]);assert.deepEqual(sheets.map(s=>s.date),['2026-12-01','2026-12-02']);
  assert.equal(sheets[0].values.water,'');assert.equal(sheets[0].values.waterStatus,'Não registado');assert.equal(sheets[0].values.generatorStatus,'NOK');assert.deepEqual(sheets[0].doubts,['gerador']);
  const {structuredData:d,...r}=newSheetEntry(sheets[1],'Rotina');
  assert.deepEqual([r.date,r.fichaId,r.severity,find(d,'counters','electricity','counter').value,find(d,'vacuum','central','pressure').value,find(d,'vacuum','central','pressure').recordedUnit,find(d,'generator','fuel','level').value],['2026-12-02','44','info',1000,-720,'mbar','3/4']);
  assert.equal(find(d,'counters','water','counter'),undefined);assert.equal(d.checks.find(c=>c.section==='racks').status,'Não registado');
  assert.deepEqual(d.reportItems,['Ronda feita']);assert.doesNotMatch(JSON.stringify(newSheetEntry(sheets[1],'Rotina')),/Confirmar o gás/);
});

test('cloro: até 15/11/2026 é Total, desde 16/11/2026 é Combinado',()=>{
  const {sheets}=ler(folha('2026-11-15',{cloroSegundo:'0,2'}),folha('2026-11-16',{cloroSegundo:'0,3'}));
  const [a,b]=sheets.map(s=>newSheetEntry(s,'').structuredData);
  assert.deepEqual([find(a,'water','total','chlorine')?.value,find(a,'water','combined','chlorine'),find(b,'water','combined','chlorine')?.value,find(b,'water','total','chlorine')],[.2,undefined,.3,undefined]);
});

const maus=[
  ['não é json','{"formato":',/formato \.json/],['outro formato',JSON.stringify({formato:'x',folhas:[]}),/não é de folhas 44/],['lista em vez de objeto','[]',/não é de folhas 44/],['sem folhas',ficheiro(),/não tem folhas/],
  ['campo a mais no ficheiro',JSON.stringify({formato:'folha44-importar-v1',folhas:[folha('2026-12-01')],outro:1}),/campo desconhecido/],
  ['data impossível',ficheiro(folha('2026-02-30')),/Folha n\.º 1: a data «2026-02-30» não é válida/],['sem data',ficheiro({...folha('2026-12-01'),data:undefined}),/n\.º 1: a data falta/],['data futura',ficheiro(folha('2026-12-23')),/23\/12\/2026: essa data ainda não chegou/],['data antiga',ficheiro(folha('0206-01-01')),/demasiado antiga/],
  ['data repetida',ficheiro(folha('2026-12-01'),folha('2026-12-01')),/01\/12\/2026: há duas folhas com esta data \(n\.º 1 e n\.º 2\)/],
  ['valor desconhecido',ficheiro(folha('2026-12-01',{piscina:'3'})),/01\/12\/2026: «piscina» não é um valor/],['id herdado',ficheiro(folha('2026-12-01',{constructor:'3'})),/«constructor»/],['valor de linha sem valor',ficheiro(folha('2026-12-01',{caldeiras:'3'})),/«caldeiras»/],
  ['contador com ponto',ficheiro(folha('2026-12-01',{agua:'20.561'})),/Água: «20\.561» não é um valor válido/],['texto no pH',ficheiro(folha('2026-12-01',{ph:'sete'})),/pH: «sete»/],['número sem aspas',ficheiro(folha('2026-12-01',{ph:7})),/pH: «7»/],['número enorme',ficheiro(folha('2026-12-01',{ph:'7'.repeat(40)})),/pH/],['gasóleo inventado',ficheiro(folha('2026-12-01',{},{gasoleo:'5/4'})),/Gasóleo/],
  ['marca desconhecida',ficheiro(folha('2026-12-01',{},{marcas:{gerador:'SIM'}})),/Grupo Gerador: a marca «SIM»/],['linha desconhecida',ficheiro(folha('2026-12-01',{},{marcas:{porta:'OK'}})),/«porta» não é uma linha/],['dúvida desconhecida',ficheiro(folha('2026-12-01',{},{marcas:{_duvida:['porta']}})),/por confirmar/],
  ['relatório não é lista',ficheiro(folha('2026-12-01',{},{relatorio:'texto'})),/Relatório: tem de ser uma lista/],['linha não é texto',ficheiro(folha('2026-12-01',{},{relatorio:[1]})),/não é texto/],['linha comprida',ficheiro(folha('2026-12-01',{},{relatorio:['a'.repeat(601)]})),/601 letras/],['linha partida',ficheiro(folha('2026-12-01',{},{relatorio:['a\nb']})),/quebras/],['linhas a mais',ficheiro(folha('2026-12-01',{},{relatorio:Array(61).fill('a')})),/61 linhas/],
  ['falta um campo',ficheiro((({avisos,...f})=>f)(folha('2026-12-01'))),/falta «avisos»/],['campo a mais',ficheiro(folha('2026-12-01',{},{foto:'x'})),/«foto» não é um campo/],['folha vazia',ficheiro({data:'2026-12-01',gasoleo:'',valores:{},marcas:{},relatorio:[],avisos:[]}),/não tem nada preenchido/],['folhas a mais',ficheiro(...Array(401).fill(folha('2026-12-01'))),/401 folhas/]
];
for(const [nome,texto,motivo] of maus)test('ficheiro inválido — '+nome,()=>{const r=readImportFile(texto,{today:HOJE});assert.deepEqual(r.sheets,[]);assert.match(r.errors.join('\n'),motivo);});
test('uma folha errada entre certas: não se aproveita nenhuma, e diz qual e porquê',()=>{
  const r=ler(folha('2026-12-01'),folha('2026-12-02',{ph:'x'}),folha('2026-12-03'));assert.deepEqual(r.sheets,[]);assert.equal(r.errors.length,1);assert.match(r.errors[0],/^Folha de 02\/12\/2026: pH/);
});

test('situação: pronta, com avisos, igual, diferente e fora do prazo',()=>{
  const {sheets}=ler(folha('2026-12-01'),folha('2026-12-02',{},{avisos:['Ver']}),folha('2026-12-03'),folha('2026-12-04',{ph:'7,5'}),folha('2026-12-05',{},{marcas:{gerador:'OK',_duvida:['gerador']}}));
  const records=[registo('2026-12-03'),registo('2026-12-04')];
  const s=classifySheets(sheets,{records});assert.deepEqual(s.map(x=>x.state),['pronta','avisos','igual','diferente','avisos']);
  assert.deepEqual(s[3].changes.map(c=>[c.label,c.from,c.to]),[['pH','7,2','7,5']]);assert.equal(s[3].locked,false);
  assert.equal(classifySheets(sheets,{records,canEdit:()=>false})[3].locked,true);
  assert.equal(classifySheets(sheets,{waiting:d=>d==='2026-12-01'})[0].state,'avisos');
  // O espelho no histórico da ficha e um texto livre da mesma data não são folhas.
  assert.equal(classifySheets(sheets.slice(0,1),{records:[{id:'t',date:'2026-12-01',fichaId:'44',text:'livre'}]})[0].state,'pronta');
});

test('o vazio do ficheiro nunca apaga o que já estava gravado, e o relatório junta-se sem repetir',()=>{
  const [sheet]=ler(folha('2026-12-03',{ph:''},{relatorio:['Ronda feita','Filtro limpo']})).sheets,record=registo('2026-12-03',{agua:'500'}),c=compareSheet(record,sheet);
  assert.deepEqual(c.changes.map(x=>x.label),['Relatório']);assert.equal(c.after.water,'500');assert.equal(c.after.reportItems,'Ronda feita\nFiltro limpo');assert.deepEqual(c.kept,['Água','pH']);
  assert.equal(classifySheets(ler(folha('2026-12-03',{ph:''})).sheets,{records:[record]})[0].state,'igual');
});
test('unidade do vácuo: não aparece como diferença quando o valor é o mesmo',()=>{
  const record=registo('2026-12-03',{vacuo:'-700'});find(record.structuredData,'vacuum','central','pressure').recordedUnit='Bar';
  assert.equal(classifySheets(ler(folha('2026-12-03',{vacuo:'-700'})).sheets,{records:[record]})[0].state,'igual');
});
test('data corrigida à mão: reconhece a mesma folha gravada noutro dia',()=>{
  const v={eletricidade:'1000',agua:'100',gas:'50'},s=classifySheets(ler(folha('2026-12-03',v)).sheets,{records:[registo('2026-12-02',v)]});
  assert.equal(s[0].state,'avisos');assert.match(s[0].notices.join(),/já gravada em 02\/12\/2026/);
});

const agua=(...lista)=>lista.map(([d,v])=>registo('2026-12-'+d,{agua:String(v)}));
test('contador que recua: fica assinalado e não estraga as folhas seguintes',()=>{
  const {sheets}=ler(...[['01','1000'],['02','1010'],['03','900'],['04','1025'],['05','1030']].map(([d,v])=>folha('2026-12-'+d,{agua:v})));
  const s=classifySheets(sheets);assert.deepEqual(s.map(x=>x.state),['pronta','pronta','avisos','pronta','pronta']);assert.match(s[2].notices.join(),/recua: a leitura anterior é 1010, em 02\/12\/2026/);
  const dois=agua(['01',1000],['02',900],['03',905]);assert.equal(core.previousCounters(dois,'2026-12-04').water.value,1000);
  assert.equal(core.counterWarning('water','1015',core.previousCounters(dois,'2026-12-04')),null);assert.equal(core.counterWarning('water','910',core.previousCounters(dois,'2026-12-04')).kind,'recua');
});
test('contador que salta: a folha seguinte não é assinalada, tenha sido erro ou subida verdadeira',()=>{
  const antes=core.previousCounters(agua(['01',1000],['02',9000]),'2026-12-03');assert.equal(antes.water.value,9000);
  assert.equal(core.counterWarning('water','1010',antes),null);assert.equal(core.counterWarning('water','9010',antes),null);assert.equal(core.counterWarning('water','5000',antes).kind,'recua');
  assert.equal(core.previousCounters(agua(['01',1000],['02',9000],['03',9010]),'2026-12-04').water.value,9010);
});
test('contador novo: ao fim de três leituras certas entre si, volta a comparar com a última',()=>{
  const novo=agua(['01',9000],['02',3],['03',8],['04',15]);assert.equal(core.previousCounters(novo,'2026-12-05').water.value,15);assert.equal(core.counterWarning('water','20',core.previousCounters(novo,'2026-12-05')),null);
});

/* ANOS-001 — folhas de outros anos */
const luz=(...pares)=>pares.map(([data,v])=>registo(data,{agua:String(v)}));
test('qualquer ano passado serve, e antes de 16/11/2026 o cloro é sempre Total',()=>{
  const {sheets,errors}=ler(...['2009-03-02','2018-12-31','2023-11-20','2025-11-16'].map(d=>folha(d,{cloroSegundo:'0,4'})));assert.deepEqual(errors,[]);
  for(const sheet of sheets){const d=newSheetEntry(sheet,'').structuredData;assert.equal(find(d,'water','total','chlorine')?.value,.4,sheet.date);assert.equal(find(d,'water','combined','chlorine'),undefined,sheet.date);}
});
test('contadores: uma folha de outro ano com um engano, ou de um contador trocado, não estraga a comparação',()=>{
  const antes=core.previousCounters(luz(['2024-05-05',90000],['2026-12-01',600],['2026-12-02',610]),'2026-12-03');
  assert.deepEqual([antes.water.value,antes.water.date,antes.water.days],[610,'2026-12-02',1]);assert.equal(core.counterWarning('water','620',antes),null);assert.equal(core.counterWarning('water','60',antes).kind,'recua');
  // Sem nada por perto, serve a leitura mais próxima que houver antes.
  assert.equal(core.previousCounters(luz(['2024-05-05',500]),'2026-12-03').water.value,500);
});
test('contadores: uma folha antiga compara-se com a leitura mais próxima, mesmo que seja a seguinte',()=>{
  const gravadas=luz(['2024-01-10',100],['2025-06-11',5000]),junto=core.previousCounters(gravadas,'2025-06-10');
  assert.deepEqual([junto.water.date,junto.water.next.date,junto.water.next.days],['2024-01-10','2025-06-11',1]);
  assert.equal(core.counterWarning('water','4990',junto),null);assert.equal(core.counterWarning('water','5001',junto).kind,'passa');assert.equal(core.counterWarning('water','4500',junto).kind,'falta');
  // Com a mesma distância para os dois lados vale a anterior; só com leituras depois, não há contadores anteriores para o leitor.
  assert.equal(core.previousCounters(luz(['2025-06-09',4980],['2025-06-11',5000]),'2025-06-10').water.next,undefined);
  const sem=core.previousCounters(luz(['2025-06-11',5000]),'2025-06-10');assert.equal(core.readerPrevious(sem),null);assert.equal(core.counterWarning('water','4990',sem),null);
  // A leitura seguinte é que está errada: a folha certa não fica assinalada.
  const torta=core.previousCounters(luz(['2025-06-11',60],['2025-06-12',5010],['2025-06-13',5020]),'2025-06-10');assert.equal(torta.water.next.date,'2025-06-12');assert.equal(core.counterWarning('water','4990',torta),null);
});
test('importar por partes: o segundo ficheiro não repete o primeiro, seja de que ano for',()=>{
  const ano=Array.from({length:60},(_,i)=>folha(new Date(Date.UTC(2023,0,1+i)).toISOString().slice(0,10),{agua:String(100+i)})),gravadas=ler(...ano.slice(0,40)).sheets.map((s,i)=>({...newSheetEntry(s,'Rotina'),id:'g'+i}));
  const estados=classifySheets(ler(...ano).sheets,{records:[...gravadas,...luz(['2026-12-01',9000])]}).map(s=>s.state);assert.deepEqual(estados,[...Array(40).fill('igual'),...Array(20).fill('pronta')]);
});
