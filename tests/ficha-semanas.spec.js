// FICHA-SEMANAS-001 — semanas e registos de uma ficha no Assistente e passagem para 2027. App verdadeira, Firebase simulado, dados fictícios.
const {test,expect}=require('@playwright/test');
const {abrir,perguntar,iso}=require('./assistente/motor.js');
const {diario,manual,correcao}=require('./assistente/dados.js');
test.use({timezoneId:'Europe/Lisbon',locale:'pt-PT',viewport:{width:390,height:844},trace:'off'});

const comprido='Revisão completa do quadro de comando, com limpeza dos contactos e medição de todas as tensões. '+'Foi verificado cada piso, um a um, e anotado o tempo de abertura das portas. '.repeat(4)+'Fim da nota comprida.';
const dados={memoria_tecnica:{},registos_diarios:{
  dentro:diario('2026-02-10','info',19,'Manutenção mensal dos dois elevadores'),
  avaria:diario('2026-07-08','urgente',19,'Elevador 2 parado no piso 1'),
  fora:diario('2026-04-20','info',19,'Lâmpada da cabine 1 substituída'),
  semFicha:diario('2026-05-13','info','','Elevador 1 lubrificado'),
  viragem:diario('2027-01-02','info',19,'Ronda de ano novo ao elevador 1'),
  mudou:diario('2026-03-12','info',22,'Extintor 4 verificado'),
  fim:diario('2026-12-30','info',5,'Queimador limpo'),
  novo:diario('2027-01-13','info',19,'Primeira manutenção de 2027')
},registos_fichas:{
  19:{
    // Cópia do Diário, com texto antigo: é o mesmo registo.
    diary_dentro:manual('2026-02-10','Concluído','Manutenção mensal',{id:'diary_dentro',diaryId:'dentro',source:'diary',tech:'Registo Diário'}),
    diary_mudou:manual('2026-03-12','Concluído','Extintor 4 verificado',{id:'diary_mudou',diaryId:'mudou',source:'diary',tech:'Registo Diário'}),
    corrigida:correcao('2026-07-09','diary_avaria','Elevador 2 parado no piso 1'),
    gemeo:manual('2026-04-20','Concluído','lâmpada da cabine 1 substituída '),
    // A semana gravada (1) está errada de propósito: vale a data.
    longo:manual('2026-10-06','Concluído',comprido),
    primeira:manual('2025-12-30','Pendente','Visita de fim de ano')
  },
  22:{e:manual('2026-03-31','Concluído','Extintores contados')}
}};
// No ecrã as datas são 30/10/2026 (ver tests/ligacoes); aqui comparam-se como estão gravadas.
const um=async(page,pergunta)=>iso((await perguntar(page,[pergunta]))[0].texto);
const inteiro=async page=>iso(await page.evaluate(()=>document.querySelector('#planAiResponse .ai-ficha-view')?.fullText||''));
const completo=async(page,pergunta)=>{await perguntar(page,[pergunta]);return inteiro(page);};
const semana=(texto,numero)=>(texto.match(new RegExp(`^Semana ${numero} \\(.*(?:\\n(?:- |  ).*)*`,'m'))||[''])[0];

test('todas as formas de escrever dão a mesma resposta completa, nos dois painéis',async({page})=>{
  const erros=[];page.on('pageerror',e=>erros.push(e.message));
  await abrir(page,{dados,agora:'2026-07-08T12:00:00'});
  const certa=await completo(page,'19');
  expect(certa).toMatch(/^Ficha 19 — Elevadores\nPlano de 2026: 12 semanas previstas, 4 com registo\./);
  for(const forma of ['ficha 19','f19','f 19','ficha nº 19','fch 19','Ficha 19','FICHA 19?','F19','F 19?','f.19','f nº 19','fch19','ficha n.º 19','ficha n 19','ficha nr 19','ficha número 19','ficha19','ficha-19','ficha: 19','ficha #19','ficha dezanove','a ficha 19','mostra a ficha 19','19?','19.',' 19 ','019','19 em 2026','ficha 19 em 2026','ficha 19 este ano'])
    expect(await completo(page,forma),forma).toBe(certa);
  const diarioPainel=await page.evaluate(()=>{document.getElementById('aiDiaryInput').value='19';generateDiaryAiSuggestion();return [aiSuggestionText,document.querySelector('#aiGeneralResponse .ai-ficha-view').fullText];});
  expect(iso(diarioPainel[1])).toBe(certa);expect(diarioPainel[0]).toContain('Fim da nota comprida.');
  expect(erros).toEqual([]);
});

test('número que não existe, e números que não são fichas',async({page})=>{
  await abrir(page,{dados});
  for(const [p,n] of [['99',99],['ficha 99',99],['f99',99],['0',0],['12345',12345],['99 em 2027',99]])expect(await um(page,p),p).toBe(`A Ficha ${n} não existe na app.`);
  for(const p of ['erro F12','disjuntor f19','2026','19/12','quarto 19','19 lâmpadas','elevador 19']){const texto=await um(page,p);expect(texto,p).not.toContain('SEMANAS PREVISTAS');expect(texto,p).not.toMatch(/A Ficha \d+ não existe/);}
});

test('um número sozinho responde primeiro à pergunta do Assistente',async({page})=>{
  await abrir(page,{dados:{...dados,registos_diarios:{...dados.registos_diarios,botao:diario('2026-05-05','info','','Botão do átrio trocado'),botija:diario('2026-05-06','info','','Botija trocada')}}});
  expect(await um(page,'bot trocado')).toContain('Querias dizer «botija» ou «botão»?');
  expect(await um(page,['bot trocado','1'])).toContain('Botija trocada');
  expect(await um(page,['bot trocado','2'])).toContain('Botão do átrio trocado');
  const outra=await um(page,['bot trocado','19']);
  expect(outra).toMatch(/^«19» não responde à minha pergunta\./);expect(outra).toContain('Querias dizer «botija» ou «botão»?');expect(outra).not.toContain('Elevadores');
  expect(await um(page,['bot trocado','19','2'])).toContain('Botão do átrio trocado');
  // Quem quer mesmo a ficha escreve-o; e a pergunta só vale para a frase seguinte.
  for(const conversa of [['bot trocado','ficha 19'],['bot trocado','f19'],['bot trocado','2','19'],['bot trocado','registos da ficha 22','19'],['registos da ficha 22','19']])expect(await um(page,conversa),conversa.join(' / ')).toContain('SEMANAS PREVISTAS');
  expect(await um(page,['última intervenção','19'])).toMatch(/Percebi: última vez · Ficha 19\n2027-01-13/);
  expect(await um(page,['última intervenção','99'])).toContain('A Ficha 99 não existe na app.');
  expect(await um(page,['há recorrência?','19'])).toMatch(/Percebi: repetição[^\n]*Ficha 19/);
  expect(await um(page,['quantos registos no ano','2025'])).toMatch(/^1 registo — em 2025/);
  expect(await um(page,['quantos registos no ano','25'])).toMatch(/^1 registo — em 2025/);
  expect(await um(page,['plano de 2027','19'])).toMatch(/^Semana 19 de 2027/);
  expect(await um(page,['quando é a próxima vez da fechadura','19'])).toMatch(/Semana 2 de 2027[^\n]*Ficha 19/);
  const aqs=await um(page,['qual a temperatura dos aqs','2']);expect(aqs).not.toContain('SEMANAS PREVISTAS');
  expect(await um(page,['qual a temperatura dos aqs','19'])).toMatch(/não responde à minha pergunta[\s\S]*Indica AQS 01, 02, 03 ou 04/);
});

test('a resposta tem todas as semanas, os registos de cada uma e os que ficaram fora',async({page})=>{
  await abrir(page,{dados,agora:'2026-07-08T12:00:00'});
  const texto=await completo(page,'19');
  const plano=await page.evaluate(()=>aiWeeksOf('19',2026));
  expect([...texto.matchAll(/^Semana (\d+) \(/gm)].map(m=>Number(m[1]))).toEqual(plano);
  expect(semana(texto,2)).toBe('Semana 2 (2026-01-05 a 2026-01-11): sem registo na app');
  expect(semana(texto,7)).toBe('Semana 7 (2026-02-09 a 2026-02-15):\n- 2026-02-10 — Concluído — Manutenção mensal dos dois elevadores');
  expect(semana(texto,20)).toBe('Semana 20 (2026-05-11 a 2026-05-17):\n- 2026-05-13 — Concluído — Elevador 1 lubrificado');
  expect(semana(texto,28)).toBe('Semana 28 (2026-07-06 a 2026-07-12) — semana atual:\n- 2026-07-08 — Anomalia corrigida — Elevador 2 parado no piso 1\n- 2026-07-09 — Concluído — Anomalia marcada como corrigida: Elevador 2 parado no piso 1');
  expect(semana(texto,33)).toBe('Semana 33 (2026-08-10 a 2026-08-16) — próxima prevista');
  expect(semana(texto,37)).toBe('Semana 37 (2026-09-07 a 2026-09-13): prevista');
  expect(semana(texto,41)).toContain(comprido);
  // Dia 30/12/2025 é da semana 1 de 2026; dia 02/01/2027 é da semana 53 de 2026. O mesmo texto no Diário e no Histórico aparece uma vez.
  expect(texto.split('Fora das semanas previstas:\n')[1].split('\n\n')[0].replace('— lâmpada','— Lâmpada')).toBe('- 2025-12-30 — Pendente — Visita de fim de ano\n- 2026-04-20 — Concluído — Lâmpada da cabine 1 substituída\n- 2027-01-02 — Concluído — Ronda de ano novo ao elevador 1');
  expect(texto).not.toContain('Extintor 4');expect(texto).not.toMatch(/não (?:foi|está) feit/i);
  expect(texto).toContain('Registos de outros anos: 2027 (1).');
  expect(texto).toMatch(/Origem: Plano Semanal de 2026, Registos Diários e Histórico de Fichas\.$/);
});

test('2027, 2025, ficha sem registos e ficha fora do plano',async({page})=>{
  const rotina=Object.fromEntries(Array.from({length:40},(_,i)=>{const d=new Date(Date.UTC(2026,9,20+i)).toISOString().slice(0,10);return ['r'+i,diario(d,'info',44,`Rotina número ${i+1}`)];}));
  await abrir(page,{dados:{...dados,registos_diarios:{...dados.registos_diarios,...rotina}},agora:'2026-12-24T12:00:00'});
  const futuro=await completo(page,'ficha 19 em 2027');
  expect(futuro).toMatch(/^Ficha 19 — Elevadores\nPlano de 2027: 12 semanas previstas, 1 com registo\./);
  expect([...futuro.matchAll(/^Semana (\d+) \(/gm)].map(m=>Number(m[1]))).toEqual(await page.evaluate(()=>aiWeeksOf('19',2027)));
  expect(semana(futuro,2)).toBe('Semana 2 (2027-01-11 a 2027-01-17) — próxima prevista:\n- 2027-01-13 — Concluído — Primeira manutenção de 2027');
  expect(semana(futuro,7)).toMatch(/: prevista$/);expect(futuro).not.toContain('sem registo na app');expect(futuro).not.toContain('Ronda de ano novo');
  for(const p of ['f19 2027','19 em 2027','ficha 19/2027','ficha nº 19 de 2027'])expect(await completo(page,p),p).toBe(futuro);
  await perguntar(page,[['ficha 19','e em 2027?']]);expect(await inteiro(page)).toBe(futuro);

  const antigo=await completo(page,'ficha 41 em 2025');expect(antigo).toContain('Não tenho o plano de 2025. Só tenho os planos de 2026 e 2027.');
  const vazia=await completo(page,'33');expect(vazia).toMatch(/semanas previstas, nenhuma com registo\./);expect(vazia).toMatch(/: sem registo na app/);expect(vazia).toContain('A semana atual é a 52');

  const fora=await completo(page,'44');
  expect(fora).toContain('Ficha 44 — Rotina Diária\nEsta ficha não tem semanas previstas no plano de 2026.');expect(fora).not.toContain('Semanas previstas:');
  expect(fora.match(/Rotina número \d+/g)).toHaveLength(40);
  expect(await page.locator('.ai-week-month').evaluateAll(l=>l.map(e=>[e.querySelector('summary').textContent,e.open]))).toEqual([['outubro de 2026 (12)',false],['novembro de 2026 (28)',true]]);
  expect(await completo(page,'44 em 2027')).toContain('Não há registos desta ficha em 2027 na app.');
});

test('as outras perguntas sobre a ficha continuam como estavam',async({page})=>{
  await abrir(page,{dados,agora:'2026-07-08T12:00:00'});
  expect(await um(page,'semanas da ficha 19')).toMatch(/2026: semanas 2, 7, 11, 15, 20, 24, 28, 33, 37, 41, 46, 51\./);
  for(const p of ['registos da ficha 19','avarias da ficha 19','ficha 19 em abril','última vez da ficha 19','ficha 19 este mês','estado da ficha 19','ficha 19 pendentes',['ficha 19','e as avarias?'],['ficha 19','e em abril?']])expect(await um(page,p),String(p)).not.toContain('SEMANAS PREVISTAS');
  expect(await um(page,['ficha 19','e a 22?'])).toMatch(/Ficha 22 — Extintores[\s\S]*SEMANAS PREVISTAS/);
});

test('texto comprido abre e fecha, cabe em 390 px, «Copiar» leva tudo e nada é executado',async({page})=>{
  const mau='<img src=x onerror="window.furou=1"> '+'semespacos'.repeat(30);
  await abrir(page,{dados:{...dados,registos_diarios:{...dados.registos_diarios,mau:diario('2026-06-10','info',19,mau)}},agora:'2026-07-08T12:00:00'});
  await perguntar(page,['19']);
  const nota=page.locator('.ai-week-record',{hasText:'Revisão completa'}),botao=nota.locator('.ai-week-more');
  await expect(botao).toHaveText('Ver tudo');await expect(nota).not.toContainText('Fim da nota comprida.');
  const inicio=(await nota.locator('.ai-week-text>span').textContent()).replace(/…$/,'');expect(comprido.startsWith(inicio)).toBe(true);
  await page.evaluate(()=>{window.copiado='';Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async t=>{window.copiado=t;}}});});
  await page.locator('[data-copy-output="plan"]').click();
  await expect.poll(()=>page.evaluate(()=>window.copiado)).toContain('Fim da nota comprida.');
  expect(iso(await page.evaluate(()=>window.copiado))).toBe(await inteiro(page));
  await botao.click();await expect(nota).toContainText('Fim da nota comprida.');await expect(botao).toHaveText('Ver menos');
  await botao.click();await expect(nota).not.toContainText('Fim da nota comprida.');
  expect(await page.evaluate(()=>[window.furou||0,document.querySelectorAll('.ai-ficha-view img').length])).toEqual([0,0]);
  expect(await page.evaluate(()=>{const r=document.getElementById('planAiResponse'),b=r.getBoundingClientRect();return [r.scrollWidth<=r.clientWidth,b.left>=0,b.right<=innerWidth,[...r.querySelectorAll('*')].every(e=>e.getBoundingClientRect().right<=b.right+1)];})).toEqual([true,true,true,true]);
  // Outra pergunta a seguir copia a resposta nova, não a da ficha.
  await perguntar(page,['semanas da ficha 19']);expect(await page.evaluate(()=>aiOutputText('plan'))).toMatch(/^Ficha 19 — Elevadores:/);
});

test('registos por enviar ou por carregar: a resposta avisa',async({page})=>{
  await abrir(page,{dados});
  await page.evaluate(()=>{outboxItems=[{fichaId:'19',entry:{date:'2026-12-24',note:'x'}}];});
  expect(await completo(page,'19')).toContain('1 registo desta ficha está por enviar e ainda não aparece aqui.');
  await page.evaluate(()=>{outboxItems=[];fichasLoaded=false;});
  const texto=await completo(page,'19');expect(texto).toContain('a lista pode estar incompleta');expect(texto).toContain('registos por carregar');expect(texto).not.toContain('sem registo na app');
});

const plano=page=>page.evaluate(()=>({semana:week,ano:PLAN_YEAR,caixa:document.getElementById('weekInput').value,rotulo:document.getElementById('wlabel').textContent,fichas:document.querySelectorAll('#tasks .task').length,vazio:getComputedStyle(document.getElementById('empty')).display==='none'?'':document.getElementById('empty').textContent,meses:[...document.querySelectorAll('.month')].map(m=>m.querySelectorAll('.dot').length),marcadas:[...document.querySelectorAll('.has-log')].map(d=>+d.dataset.w)}));

test('a marca «semana com registos» compara também o ano',async({page})=>{
  await abrir(page,{dados,agora:'2026-07-08T12:00:00'});
  // Sem tocar em nada: as marcas aparecem quando os registos chegam. 28 é a semana escolhida; 1 é o registo de 30/12/2025; 53 é o de 30/12/2026 e 02/01/2027.
  // 20 é um registo do Diário sem ficha escolhida, ligado pelo texto: já se vê no histórico da ficha.
  expect((await plano(page)).marcadas).toEqual([1,7,11,14,17,20,41,53]);
  const outra=await page.context().newPage();await abrir(outra,{dados,agora:'2027-03-03T12:00:00'});
  expect((await plano(outra)).marcadas).toEqual([2]);
  // No histórico da ficha, a semana também sai da data e não do número gravado.
  // ANOS-001: cada ano é um grupo; no telemóvel de 2027, o de 2026 abre com um toque.
  await outra.locator('#planAiHelper .ai-helper-toggle').click(); // o motor deixa o Assistente aberto, por cima de tudo
  await outra.evaluate(()=>openModal(19));const ano2026=outra.locator('#logList .year-group[data-key="2026"]');
  if(!await ano2026.evaluate(group=>group.open))await ano2026.locator('summary').click();
  expect(await outra.locator('#logList .logentry',{hasText:'Revisão completa'}).locator('.lw').first().textContent()).toBe('Semana 41');
  expect(await outra.locator('#logList .logentry',{hasText:'Ronda de ano novo'}).locator('.lw').first().textContent()).toBe('Semana 53');
});

test('31/12, 01/01, 03/01 e 04/01 com a app sempre aberta',async({page})=>{
  const erros=[];page.on('pageerror',e=>erros.push(e.message));
  await abrir(page,{dados,agora:'2026-12-31T23:50:00'});
  const aviso='A semana 53 de 2026 (28/12/2026 a 03/01/2027) não tem fichas previstas: o plano só tem 52 semanas. O plano de 2027 começa na semana 1, em 04/01/2027.';
  const meses2026=await page.evaluate(()=>MONTHS_2026.map(([,a,b])=>b-a+1)),meses2027=await page.evaluate(()=>MONTHS_2027.map(([,a,b])=>b-a+1));
  expect(meses2026).not.toEqual(meses2027);
  const semana53={semana:53,ano:2026,caixa:'53',rotulo:'SEMANA DO ANO · DEZ 2026',fichas:0,vazio:aviso,meses:meses2026};
  expect(await plano(page)).toMatchObject(semana53);
  const so53=/Não há fichas previstas: é a semana 53 de 2026[^\n]*\nPróxima semana com fichas: semana 1 de 2027 \(2027-01-04 a 2027-01-10\): fichas 1, 3, 8, 13, 22, 43\./;
  expect(await um(page,'plano desta semana')).toMatch(so53);
  // ANOS-002: o Plano passa para 2027 logo no dia 1; «esta semana» no Assistente continua a ser a de calendário.
  const semana1={semana:1,ano:2027,caixa:'1',rotulo:'SEMANA DO ANO · JAN 2027',vazio:'',meses:meses2027};
  for(const dia of ['2027-01-01T09:00:00','2027-01-03T23:50:00']){
    await page.clock.setSystemTime(new Date(dia));await page.clock.runFor(61000);
    expect(await plano(page),dia).toMatchObject(semana1);expect(await um(page,'plano desta semana'),dia).toMatch(so53);
    expect(await completo(page,'19'),dia).toContain('Plano de 2026');
    expect(await completo(page,'19'),dia).toContain('A semana atual é a 53 (2026-12-28 a 2027-01-03) e não está prevista para esta ficha.');
  }
  // Passa a meia-noite sem ninguém tocar no telemóvel.
  await page.clock.setSystemTime(new Date('2027-01-04T00:00:30'));await page.clock.runFor(61000);
  const depois=await plano(page);
  expect(depois).toMatchObject(semana1);
  expect(depois.fichas).toBe(await page.evaluate(()=>SCHEDULE_2027[1].length));
  expect(await completo(page,'19')).toMatch(/Plano de 2027: 12 semanas previstas/);
  expect(await um(page,'plano desta semana')).toMatch(/^Semana 1 de 2027/);
  expect(await um(page,'plano da semana 3')).toMatch(/^Semana 3 de 2027/);
  await page.evaluate(()=>{selectWeek(60);});expect((await plano(page)).semana).toBe(52);
  await page.evaluate(()=>document.getElementById('hoje').click());expect((await plano(page)).semana).toBe(1);
  expect(erros).toEqual([]);
});

test('ao voltar à app muda logo, sem perder rascunhos nem fechar o que está aberto',async({page})=>{
  await abrir(page,{dados,agora:'2027-01-03T22:00:00'});
  const voltar=async quando=>{await page.clock.setSystemTime(new Date(quando));await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));};
  await page.evaluate(()=>{
    document.getElementById('diaryText').value='Rascunho por guardar';document.getElementById('diaryDate').value='2027-01-03';document.getElementById('diaryFicha').value='22';
    openModal(19);document.getElementById('fObs').value='Texto a meio';document.getElementById('fTecnico').value='Equipa A';
  });
  await voltar('2027-01-04T08:00:00');
  expect(await plano(page)).toMatchObject({semana:1,ano:2027});
  expect(await page.evaluate(()=>[document.getElementById('overlay').classList.contains('open'),String(modalFicha),...['fObs','fTecnico','fData','diaryText','diaryDate','diaryFicha'].map(id=>document.getElementById(id).value)])).toEqual([true,'19','Texto a meio','Equipa A','2027-01-03','Rascunho por guardar','2027-01-03','22']);
  await page.evaluate(()=>closeModal());
  // Quem está noutra vista fica nela; quem consulta outra semana também, mesmo que o ano mude (ANOS-001).
  await page.evaluate(()=>switchView('diary'));await voltar('2027-01-11T08:00:00');
  expect(await page.evaluate(()=>[document.getElementById('diaryView').style.display,document.getElementById('diaryText').value,week])).toEqual(['block','Rascunho por guardar',2]);
  await page.evaluate(()=>{switchView('plano');selectWeek(30);});await voltar('2027-01-18T08:00:00');
  expect((await plano(page)).semana).toBe(30);
  await page.evaluate(()=>showReport(19));await voltar('2028-01-03T08:00:00');
  expect(await page.evaluate(()=>[document.getElementById('reportView').style.display,document.getElementById('planView').style.display,PLAN_YEAR,week])).toEqual(['block','none',2027,30]);
  // Quem estava na semana atual passa para o ano novo, que ainda não tem plano.
  await page.evaluate(()=>document.getElementById('hoje').click());expect(await page.evaluate(()=>[PLAN_YEAR,week])).toEqual([2028,1]);
});

test('o número de semana gravado não muda: igual ao cálculo anterior em todos os dias de 2020 a 2035',async({page})=>{
  await abrir(page,{dados});
  expect(await page.evaluate(()=>{
    const antes=d=>{const dt=new Date(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())),day=dt.getUTCDay()||7;dt.setUTCDate(dt.getUTCDate()+4-day);const y0=new Date(Date.UTC(dt.getUTCFullYear(),0,1));return Math.min(52,Math.max(1,Math.ceil(((dt-y0)/86400000+1)/7)));};
    const diferentes=[];for(let d=new Date(2020,0,1,12);d.getFullYear()<2036;d=addAiDays(d,1))if(antes(d)!==isoWeek(d))diferentes.push(toISODate(d));return diferentes;
  })).toEqual([]);
});
