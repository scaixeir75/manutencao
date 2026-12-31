const {test,expect}=require('@playwright/test');
const fs=require('node:fs'),path=require('node:path');

test.use({channel:process.env.PMP_PLAYWRIGHT_CHANNEL||(process.platform==='win32'?'msedge':undefined),trace:'off',serviceWorkers:'block',timezoneId:'Europe/Lisbon',locale:'pt-PT',viewport:{width:390,height:844}});
const root=path.resolve(__dirname,'..');
const firebase=`
 window.listeners ||= new Map();window.sequence ||= 0;
 const read=p=>p.split('/').reduce((a,k)=>a?.[k],window.testDb)??null;
 const emit=p=>{for(const [key,list] of window.listeners)if(p===key||p.startsWith(key+'/'))for(const cb of list)cb({val:()=>structuredClone(read(key))});};
 export const initializeApp=()=>({}),getDatabase=()=>({}),ref=(db,path)=>({path}),push=r=>{const key='test'+(++window.sequence);return {key,path:r.path+'/'+key};};
 export async function set(r,v){const parts=r.path.split('/');let node=window.testDb;for(const k of parts.slice(0,-1))node=node[k]||={};node[parts.at(-1)]=structuredClone(v);emit(r.path);}
 export async function runTransaction(r,update){const value=update(structuredClone(read(r.path)));if(value===undefined)return {committed:false};await set(r,value);return {committed:true};}
 export async function remove(r){const parts=r.path.split('/');const node=parts.slice(0,-1).reduce((n,k)=>n?.[k],window.testDb);if(node)delete node[parts.at(-1)];emit(r.path);}
 export const onValue=(r,cb)=>{const list=window.listeners.get(r.path)||[];list.push(cb);window.listeners.set(r.path,list);queueMicrotask(()=>cb({val:()=>structuredClone(read(r.path))}));},get=async r=>({val:()=>read(r.path)});
 const auth={currentUser:{uid:'anomaly-dates-report'}};
 export const getAuth=()=>auth,signInWithEmailAndPassword=async()=>{},signOut=async()=>{},onAuthStateChanged=(a,cb)=>{queueMicrotask(()=>cb(a.currentUser));};
`;
const files=['index.html','photo-ai-contract.js','photo-ai-config.js','photo-ai-assisted-core.mjs','photo-ai-assisted-form.mjs','diary-classification.mjs'];
const diary=(text,date,severity='info',fichaId)=>({text,severity,date,timestamp:date+'T10:00:00.000Z',...(fichaId?{fichaId,fichaNome:'Ficha de teste'}:{})});
const log=(date,status,note,extra={})=>({date,week:1,status,tech:'',note,created:Date.parse(date+'T10:00:00Z'),...extra});
const correction=(date,anomalyId,note)=>log(date,'Concluído','Anomalia marcada como corrigida: '+note,{tech:'Correção de anomalia',origin:'Correção de anomalia',resolvesAnomalyId:anomalyId,confirmation:'Confirmação humana'});

async function openLocal(page,{now,diaries={},fichas={}}){
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  await page.clock.install({time:new Date(now)});
  await page.addInitScript(db=>{window.testDb=db;},{registos_diarios:diaries,registos_fichas:fichas,memoria_tecnica:{}});
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.hostname==='www.gstatic.com')return route.fulfill({contentType:'text/javascript',body:firebase});
    const file=url.pathname==='/'?'index.html':url.pathname.slice(1);
    if(url.origin==='http://pmp.test'&&files.includes(file))return route.fulfill({contentType:file.endsWith('.html')?'text/html':'text/javascript',body:fs.readFileSync(path.join(root,file),'utf8')});
    return route.abort();
  });
  await page.goto('http://pmp.test/');
  await expect(page.locator('#loginScreen')).toHaveClass(/hidden/);
  const linked=Object.values(diaries).filter(entry=>entry.fichaId).length,manual=Object.values(fichas).reduce((n,logs)=>n+Object.keys(logs).length,0);
  await expect.poll(()=>page.evaluate(()=>[diaryCache.length,Object.values(LOGS).flat().length])).toEqual([Object.keys(diaries).length,linked+manual]);
  return errors;
}
const anomalies=page=>page.evaluate(()=>{const data=getPendingAnomalies();const text=list=>list.map(item=>item.description).sort();return {pending:text(data.pending),possible:text(data.possible),resolved:text(data.resolved)};});

test.describe('Anomalias: só a correção humana resolve',()=>{
  const now='2026-12-23T10:00:00Z';

  test('um trabalho concluído parecido não fecha a avaria; fica como correção possível',async({page})=>{
    await openLocal(page,{now,diaries:{
      c1:diary('Avaria na caldeira 1','2026-12-10','urgente','5'),c2:diary('Limpeza de filtros da caldeira concluída','2026-12-15','info','5'),
      e1:diary('Avaria no elevador 1','2026-12-01','urgente','19'),e2:diary('Elevador 2: teste mensal concluído','2026-12-05','info','19'),
      b1:diary('Avaria na bomba 3','2026-12-02','urgente','1'),b2:diary('Pintura da parede concluída','2026-12-06','info','1')
    }});
    expect(await anomalies(page)).toEqual({pending:['Avaria na bomba 3','Avaria na caldeira 1','Avaria no elevador 1'],possible:['Avaria na caldeira 1','Avaria no elevador 1'],resolved:[]});
  });

  test('corrigir uma avaria não fecha as outras da mesma ficha',async({page})=>{
    await openLocal(page,{now,fichas:{5:{a:log('2026-11-01','Anomalia','Fuga no permutador'),b:log('2026-11-02','Anomalia','Ruído no ventilador'),c:log('2026-12-10','Anomalia','Fuga na válvula')}}});
    await page.evaluate(()=>openModal(5));
    await expect(page.locator('#logList .resolve-anomaly')).toHaveCount(3);
    await page.locator('#logList .logentry',{hasText:'Fuga no permutador'}).locator('.resolve-anomaly').click();
    await page.getByRole('button',{name:'Confirmar'}).click();
    await expect(page.locator('#logList .resolve-anomaly')).toHaveCount(2);
    expect(await anomalies(page)).toEqual({pending:['Fuga na válvula','Ruído no ventilador'],possible:[],resolved:['Fuga no permutador']});
  });

  test('correções já gravadas continuam a resolver a sua avaria',async({page})=>{
    await openLocal(page,{now,diaries:{m1:diary('Avaria no forno','2026-12-01','urgente','20')},fichas:{20:{fix:correction('2026-12-03','diary_m1','Avaria no forno')}}});
    expect(await anomalies(page)).toEqual({pending:[],possible:[],resolved:['Avaria no forno']});
    expect(await page.evaluate(()=>hasPendingAnomalyForFicha(20))).toBe(false);
  });

  test('avaria corrigida aparece como corrigida no histórico e no relatório',async({page})=>{
    const errors=await openLocal(page,{now,diaries:{r:diary('reparação da anomalia do elevador 1','2026-08-25','urgente','19'),x:diary('avaria no elevador 1','2026-08-21','urgente','19')},fichas:{19:{fix:correction('2026-08-25','diary_r','reparação da anomalia do elevador 1')}}});
    const before=await page.evaluate(()=>structuredClone(testDb));
    const badge=(list,text)=>page.locator(list+' .logentry').filter({has:page.locator('.ln',{hasText:text})}).locator('.status');
    await page.evaluate(()=>openModal(19));
    await expect(badge('#logList',/^reparação/)).toHaveText('ANOMALIA CORRIGIDA');await expect(badge('#logList',/^reparação/)).toHaveClass('status Concluído');
    await expect(badge('#logList',/^avaria/)).toHaveText('ANOMALIA');await expect(badge('#logList',/^avaria/)).toHaveClass('status Anomalia');
    await expect(badge('#logList',/^Anomalia marcada/)).toHaveText('CONCLUÍDO');
    await page.locator('#mGoReport').click();
    await expect(badge('#reportBody',/^reparação/)).toHaveText('ANOMALIA CORRIGIDA');
    await expect(badge('#reportBody',/^avaria/)).toHaveText('ANOMALIA');
    expect(await page.evaluate(()=>testDb)).toEqual(before);
    await page.evaluate(()=>openModal(19));await page.locator('#logList .resolve-anomaly').click();await page.getByRole('button',{name:'Confirmar'}).click();
    await expect(badge('#logList',/^avaria/)).toHaveText('ANOMALIA CORRIGIDA');
    // Apagar a correção devolve a avaria a pendente
    await page.locator('#logList .logentry',{hasText:'marcada como corrigida: reparação'}).locator('.del').click();
    await page.locator('#confirmOk').click();
    await expect(badge('#logList',/^reparação/)).toHaveText('ANOMALIA');
    await expect(page.locator('#logList .resolve-anomaly')).toHaveCount(1);
    expect(errors).toEqual([]);
  });

  test('avaria de elevador sem ficha associada pode ser corrigida na Ficha 19',async({page})=>{
    const errors=await openLocal(page,{now,diaries:{x:diary('Avaria no elevador do piso 2','2026-12-01','urgente'),y:diary('Elevador limpo','2026-12-02')}});
    await page.evaluate(()=>openModal(19));
    // Os dois assuntos aparecem, com a origem; só o que o registo já dava como avaria se pode corrigir.
    await expect(page.locator('#logList .logentry')).toHaveCount(2);
    await expect(page.locator('#logList .logentry .lt')).toHaveText(['do diário','do diário']);
    await expect(page.locator('#logList .resolve-anomaly')).toHaveCount(1);
    await page.locator('#logList .resolve-anomaly').click();
    await page.getByRole('button',{name:'Confirmar'}).click();
    await expect(page.locator('#logList .resolve-anomaly')).toHaveCount(0);
    expect((await anomalies(page)).pending).toEqual([]);
    expect(await page.evaluate(()=>[Object.keys(testDb.registos_diarios).length,hasPendingAnomalyForFicha(19)])).toEqual([2,false]);
    expect(errors).toEqual([]);
  });
});

test.describe('Datas no calendário local',()=>{
  const days=['2026-06-30','2026-07-01','2026-07-12','2026-07-13','2026-07-14','2026-07-15','2026-07-19','2026-07-20','2026-07-31','2026-08-01'];
  const diaries=Object.fromEntries(days.map(day=>['d'+day,diary('Registo '+day,day)]));
  const range=page=>page.evaluate(()=>[$('diaryFrom').value,$('diaryTo').value,document.querySelectorAll('#diaryList .diary-entry').length]);

  test('atalhos do Diário e do relatório no horário de verão',async({page})=>{
    const errors=await openLocal(page,{now:'2026-07-15T10:00:00Z',diaries,fichas:{5:{a:log('2026-07-31','Concluído','fim de julho'),b:log('2026-06-30','Concluído','fim de junho')}}});
    await page.locator('#tabDiary').click();await page.locator('#diaryHistoryToggle').click();await page.locator('#diarySearchToggle').click();
    await page.locator('[data-range="today"]').click();expect(await range(page)).toEqual(['2026-07-15','2026-07-15',1]);
    await page.locator('[data-range="week"]').click();expect(await range(page)).toEqual(['2026-07-13','2026-07-19',4]);
    await page.locator('[data-range="month"]').click();expect(await range(page)).toEqual(['2026-07-01','2026-07-31',8]);
    await page.locator('#tabPlano').click();await page.locator('#openReport').click();
    await page.locator('[data-rrange="month"]').click();
    expect(await page.evaluate(()=>[$('rDateFrom').value,$('rDateTo').value])).toEqual(['2026-07-01','2026-07-31']);
    await expect(page.locator('#reportBody .logentry')).toHaveCount(1);
    await expect(page.locator('#reportBody')).toContainText('fim de julho');
    await expect(page.locator('[data-rsort="date-desc"]')).toHaveClass(/active/);
    await page.locator('[data-rsort="date-asc"]').click();
    expect(errors).toEqual([]);
  });

  for(const [label,now,day] of [['verão','2026-07-14T23:30:00Z','2026-07-15'],['inverno','2026-12-23T00:30:00Z','2026-12-23'],['fim de ano','2026-12-31T23:30:00Z','2026-12-31']]){
    test(`data proposta perto da meia-noite: ${label}`,async({page})=>{
      await openLocal(page,{now});
      await page.locator('#tabDiary').click();await expect(page.locator('#diaryDate')).toHaveValue(day);
      await page.locator('#diaryText').fill('Registo noturno');await page.locator('#diarySave').click();
      await expect.poll(()=>page.evaluate(()=>Object.values(testDb.registos_diarios).map(entry=>entry.date))).toEqual([day]);
      await expect(page.locator('#diaryDate')).toHaveValue(day);
      await page.evaluate(()=>openModal(2));await expect(page.locator('#fData')).toHaveValue(day);
    });
  }
});

test.describe('Relatório',()=>{
  const now='2026-12-23T10:00:00Z';
  const fichas={5:{a:log('2026-12-01','Concluído','Caldeira verificada'),b:log('2025-03-01','Concluído','Caldeira ano passado')},25:{c:log('2026-11-01','Concluído','Gerador testado')}};
  const cards=page=>page.locator('#reportBody .rficha .badge').allTextContents();

  test('botão Relatório da ficha abre os registos dessa ficha',async({page})=>{
    await openLocal(page,{now,fichas});
    await page.evaluate(()=>openModal(25));await page.locator('#mGoReport').click();
    await expect(page.locator('#overlay')).not.toHaveClass(/open/);
    expect(await cards(page)).toEqual(['25']);await expect(page.locator('#reportBody')).toContainText('Gerador testado');
    await page.evaluate(()=>openModal(2));await page.locator('#mGoReport').click();
    await expect(page.locator('#reportBody')).toHaveText('Esta ficha ainda não tem registos.');
  });

  test('relatório geral explica o que falta e responde aos períodos',async({page})=>{
    await openLocal(page,{now,fichas});
    await page.locator('#openReport').click();
    await expect(page.locator('#reportBody')).toHaveText('Escolhe um período ou pesquisa um equipamento para ver os registos.');
    await page.locator('[data-rrange="year"]').click();expect((await cards(page)).sort()).toEqual(['25','5']);
    await page.locator('[data-rrange="lastyear"]').click();expect(await cards(page)).toEqual(['5']);
    await expect(page.locator('#reportBody .logentry')).toHaveCount(1);
    await page.locator('#rDateFrom').fill('2020-01-01');await page.locator('#rDateTo').fill('2020-12-31');
    await expect(page.locator('#reportBody')).toHaveText('Sem registos neste período.');
    await page.locator('#rDateClear').click();
    await expect(page.locator('#reportBody')).toHaveText('Escolhe um período ou pesquisa um equipamento para ver os registos.');
  });

  test('pesquisa sem resultados não mostra tudo e o ✕ limpa só a pesquisa',async({page})=>{
    await openLocal(page,{now,fichas});
    await page.locator('#openReport').click();
    await page.locator('#q').fill('gerador');expect(await cards(page)).toEqual(['25']);
    await page.locator('#q').fill('zzzz');
    await expect(page.locator('#reportBody')).toHaveText('Nenhum equipamento com registos corresponde à pesquisa.');
    await page.locator('[data-rrange="year"]').click();expect(await cards(page)).toEqual([]);
    await page.locator('#clearBtn').click();
    await expect(page.locator('#reportView')).toBeVisible();await expect(page.locator('#planView')).toBeHidden();
    await expect(page.locator('#q')).toHaveValue('');await expect(page.locator('#clearBtn')).toBeHidden();
    expect((await cards(page)).sort()).toEqual(['25','5']);
    await page.locator('#q').fill('5');await page.locator('#rFilterChips .rchip').click();
    await expect(page.locator('#q')).toHaveValue('');expect((await cards(page)).sort()).toEqual(['25','5']);
  });
});
