// FOTO-FOLHA-001 — campos, contadores e montagem dos dados. Só dados fictícios.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as core from '../../photo-ai-assisted-core.mjs';
import {CAMPOS} from '../../leitor-folha44/folha44-leitor.mjs';

const base=(date,values={})=>({...core.sheetValues(null,date),...values});
const data=(date,values,old=null)=>core.buildSheetData(old,base(date,values),date);
const record=(id,date,values,extra={})=>({id,date,timestamp:`${date}T10:00:00.000Z`,fichaId:'44',structuredData:data(date,values),...extra});
const find=(d,section,item,type)=>d.measurements.find(m=>m.section===section&&m.item===item&&m.type===type);

test('os limites dos contadores são os do leitor e todos os campos do leitor têm linha',()=>{
  const list=Array.isArray(CAMPOS)?CAMPOS:Object.entries(CAMPOS).map(([id,c])=>({id,...c}));
  const max=id=>list.find(c=>c.id===id).max;
  assert.deepEqual(core.COUNTER_LIMITS,{electricity:max('eletricidade'),water:max('agua'),gas:max('gas')});
  const lines=core.sheetLines('2026-12-01');
  for(const c of list)assert.ok(lines.find(l=>l.reader===c.id&&l.input),c.id);
  assert.equal(new Set(lines.map(l=>l.reader)).size,lines.length);
});

test('segunda linha do cloro: Total até 15/11/2026, Combinado a partir de 16/11/2026, sem converter o antigo',()=>{
  const antes=data('2026-11-15',{secondCl:'0,2'}),depois=data('2026-11-16',{secondCl:'0,2'});
  assert.equal(find(antes,'water','total','chlorine').value,.2);assert.equal(find(antes,'water','combined','chlorine'),undefined);
  assert.equal(find(depois,'water','combined','chlorine').value,.2);assert.equal(find(depois,'water','total','chlorine'),undefined);
  const antigo=structuredClone(antes),novo=data('2026-11-20',{...core.sheetValues(antigo,'2026-11-20'),ph:'7'},antigo);
  assert.equal(find(novo,'water','total','chlorine').value,.2);
});

test('as três listas nunca saem vazias e o que não foi marcado fica «Não registado»',()=>{
  const d=data('2026-12-01',{ph:'7,2'});
  for(const list of [d.measurements,d.checks,d.reportItems])assert.ok(list.length>0);
  assert.deepEqual(d.reportItems,['']);
  assert.ok(d.checks.every(c=>c.status==='Não registado'));
  assert.equal(core.sheetIsEmpty(core.sheetValues(null,'2026-12-01'),'2026-12-01'),true);
  assert.equal(core.sheetValues(d,'2026-12-01').reportItems,'');
});

test('valores: vírgula, vácuo negativo sem conversão, contadores só com algarismos, nada é completado',()=>{
  const d=data('2026-12-01',{vacuum:'−720',vacuumUnit:'mbar',water:'20 561',electricity:'',ph:'7.4'});
  assert.deepEqual([find(d,'vacuum','central','pressure').value,find(d,'vacuum','central','pressure').recordedUnit],[-720,'mbar']);
  assert.equal(find(d,'counters','water','counter').value,20561);assert.equal(find(d,'counters','electricity','counter'),undefined);assert.equal(find(d,'water','ph','ph').value,7.4);
  for(const mau of ['20.561','20,5','-3','12a'])assert.equal(core.readSheetValue('water',mau).ok,false,mau);
  for(const mau of ['0x20','1e3','7,4,1'])assert.equal(core.readSheetValue('ph',mau).ok,false,mau);
  assert.throws(()=>data('2026-12-01',{ph:'sete'}),/pH/);
});

test('atualizar: só muda o que foi alterado; o resto, até o que o ecrã não conhece, fica igual',()=>{
  const old=data('2026-12-01',{ph:'7,2',aqs1:'60',aqs1Status:'OK',generatorStatus:'NOK',reportItems:'Um\nDois'});
  old.metadata={document:'ficticio'};old.checks.push({section:'outra',item:'coisa',status:'OK'});old.measurements[0].extra='fica';
  const before=structuredClone(old),values=core.sheetValues(old,'2026-12-01'),next=core.buildSheetData(old,{...values,ph:'7,3'},'2026-12-01');
  assert.deepEqual(old,before);
  assert.deepEqual(core.sheetChanges(values,{...values,ph:'7,3'},'2026-12-01').map(c=>[c.label,c.from,c.to]),[['pH','7,2','7,3']]);
  find(before,'water','ph','ph').value=7.3;assert.deepEqual(next,before);
  assert.deepEqual(core.sheetChanges(values,{...values,ph:'7.20'},'2026-12-01'),[]);
});

test('contadores anteriores: só registos estruturados, mais antigos do que a data; dias certos na mudança de hora',()=>{
  const rows=[record('a','2026-10-24',{water:'100',gas:'50'}),record('b','2026-10-26',{water:'120'}),{id:'texto',date:'2026-10-27',text:'Água 999',fichaId:'44'},record('c','2026-10-28',{ph:'7'}),record('d','2026-10-30',{water:'500'})];
  const before=core.previousCounters(rows,'2026-10-30');
  assert.deepEqual(before.water,{value:120,date:'2026-10-26',days:4});assert.deepEqual(before.gas,{value:50,date:'2026-10-24',days:6});assert.equal(before.electricity,undefined);
  assert.deepEqual(core.readerPrevious(before),{dias:4,agua:120});assert.equal(core.readerPrevious({}),null);
});

test('avisos do contador: recua, salta e limite exato por dia',()=>{
  const before={water:{value:100,date:'2026-12-01',days:3},gas:{value:100,date:'2026-12-01',days:0}};
  assert.equal(core.counterWarning('water','99',before).kind,'recua');
  assert.equal(core.counterWarning('water','190',before),null);assert.equal(core.counterWarning('water','191',before).kind,'salta');
  assert.equal(core.counterWarning('gas','170',before),null);assert.equal(core.counterWarning('electricity','5',before),null);
  assert.equal(core.counterWarning('water','',before),null);
});

test('registos da mesma data: só folhas 44 com dados, sem contar o espelho',()=>{
  const rows=[record('a','2026-12-01',{ph:'7'}),record('b','2026-12-01',{ph:'8'}),{...record('a','2026-12-01',{ph:'7'}),id:'diary_a',diaryId:'a',source:'diary'},{id:'t',date:'2026-12-01',fichaId:'44',text:'livre'},record('c','2026-12-01',{ph:'9'},{fichaId:'5'})];
  assert.deepEqual(core.sheetRecordsOn(rows,'2026-12-01').map(r=>r.id),['a','b']);
});
