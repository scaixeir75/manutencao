// LIGAR-DIARIO-FICHAS-001 — cada assunto do Diário e da folha 44 ligado à sua ficha, calculado ao mostrar.
// Frases inventadas e servidor simulado; nunca se contacta o site nem o Firebase.
const {test,expect}=require('@playwright/test');
const {Servidor,preparar,abrirApp}=require('../sem-rede/servidor-simulado');
const {abrir,perguntar}=require('../assistente/motor.js');
const {diario,manual}=require('../assistente/dados.js');
const frases=require('./frases.js');
test.use({trace:'off',serviceWorkers:'block',locale:'pt-PT',timezoneId:'Europe/Lisbon'});
test.setTimeout(60000);
const ler=(page,lista)=>page.evaluate(todas=>todas.map(texto=>splitLinkSubjects(texto).map(a=>a.fichas.length?a.fichas.join('+'):a.opts.length?'?'+a.opts.join(','):'-').join('|')),lista);
const folha44=(date,reportItems)=>({text:'Rotina Diária confirmada',severity:'info',fichaId:'44',fichaNome:'Rotina Diária',date,timestamp:date+'T09:00:00.000Z',source:'daily_sheet_operational_report',structuredData:{templateId:'rotina-diaria-v1',source:'assisted_form',measurements:[],checks:[],reportItems}});

test('frases inventadas: claras, com dúvida, sem ficha, vários assuntos e abreviaturas',async({page})=>{
  await abrir(page);
  for(const [grupo,lista] of Object.entries(frases))expect((await ler(page,lista.map(([texto])=>texto))).map((r,i)=>[lista[i][0],r]),grupo).toEqual(lista);
});

for(const [nome,ecra] of [['390 px, com o dedo',{viewport:{width:390,height:844},hasTouch:true,isMobile:true}],['1366 px, com o rato',{viewport:{width:1366,height:768}}]])test.describe(nome,()=>{
  test.use(ecra);
  let servidor,page,contexto;
  const antigos={
    velho:{text:'Troca de lâmpada no WC do piso 1. Reparação da torneira do hall.',severity:'info',date:'2026-11-03',timestamp:'2026-11-03T09:00:00.000Z'},
    folha:folha44('2026-11-05',['Desentupimento do lavatório','Pintura do corredor','Avaria na máquina de lavar']),
    escolhido:{text:'Fechadura do gabinete',severity:'info',date:'2026-11-06',timestamp:'2026-11-06T09:00:00.000Z',fichaId:'18',fichaNome:'Controlo de Acessos'},
    urgente:{text:'Avaria na caldeira 2. Troca de lâmpada no hall.',severity:'urgente',date:'2026-11-07',timestamp:'2026-11-07T09:00:00.000Z'}
  };
  const tocar=alvo=>ecra.hasTouch?alvo.tap():alvo.click(),botao=(texto,onde=page)=>onde.getByRole('button',{name:texto,exact:true});
  const entrar=async()=>{page=await abrirApp(contexto,servidor);await expect(page.locator('#syncText')).toHaveText('Sincronizado');};
  // Fechar a meio de uma escrita na fila pode deixá-la trancada pelo navegador cerca de um minuto (secção 23 do contexto): espera-se que acabe.
  const fechar=async()=>{await expect.poll(()=>page.evaluate(()=>countOutbox())).toBe(0);await page.close();};
  const diarioAberto=async()=>{await tocar(botao('REGISTOS DIÁRIOS'));};
  const historico=async()=>{if(!await page.locator('#diaryHistorySection').isVisible())await tocar(page.locator('#diaryHistoryToggle'));};
  const cartao=texto=>page.locator('.diary-entry',{hasText:texto});
  const fichas=onde=>onde.locator('.link-change');
  const escrever=async texto=>{await tocar(page.locator('#diaryText'));await page.locator('#diaryText').fill(texto);};
  // Ficha aberta como uma pessoa a abre: a semana em que está no plano e um toque nela.
  const abrirFicha=async ficha=>{
    const semana=await page.evaluate(f=>Object.keys(SCHEDULE).find(w=>SCHEDULE[w].map(String).includes(f)),ficha);
    if(await page.locator('#diaryView').isVisible())await tocar(botao('PLANO SEMANAL'));
    await tocar(page.locator(`#calendar .dot[data-w="${semana}"]`));await tocar(page.locator('.task',{hasText:new RegExp(`FICHA Nº ${ficha}(?!\\d)`)}));await expect(page.locator('#overlay')).toHaveClass(/open/);
  };
  test.beforeEach(async({context})=>{
    contexto=context;servidor=new Servidor({registos_diarios:structuredClone(antigos)});await preparar(context,servidor);await context.clock.setFixedTime(new Date('2026-12-22T10:00:00'));await entrar();
  });
  test.afterEach(()=>{
    expect(page.erros).toEqual([]);
    // Ligar nunca escreve nos registos nem cria cópias nas fichas.
    for(const [id,registo] of Object.entries(antigos))expect(servidor.dados.registos_diarios[id]).toEqual(registo);
    expect(Object.entries(servidor.dados.registos_fichas).flatMap(([ficha,lista])=>Object.keys(lista).map(id=>ficha+'/'+id)).sort()).toEqual(['18/diary_escolhido','44/diary_folha']);
  });
  const cabe=()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&[...document.querySelectorAll('.link-chips button')].filter(b=>b.offsetParent).every(b=>{const r=b.getBoundingClientRect(),px=v=>Math.round(v*100)/100;return px(r.height)>=44&&px(r.width)>=44&&r.left>=0&&r.right<=innerWidth;}));

  test('ao escrever: liga, pergunta, deixa sem ficha, e grava sempre da mesma maneira',async()=>{
    await diarioAberto();const ligacoes=page.locator('#diaryLinks');await expect(ligacoes).toBeHidden();
    await escrever('Troca de lâmpada no WC. Avaria na máquina de lavar. Pintura do corredor.');
    await expect(ligacoes.locator('.link-item')).toHaveCount(3);
    expect(await ligacoes.locator('.link-item').evaluateAll(l=>l.map(e=>e.dataset.link))).toEqual(['claro','duvida','sem']);
    await expect(fichas(ligacoes)).toHaveText([/28 — Iluminação/]);await expect(ligacoes.locator('.link-option')).toHaveText([/^20 — /,/^21 — /]);expect(await cabe()).toBe(true);
    // As ligações mudam com a própria letra: o botão de gravar não foge depois, debaixo do dedo.
    const saltos=await page.evaluate(async()=>{const caixa=document.getElementById('diaryText'),texto=caixa.value,topo=()=>document.getElementById('diarySave').getBoundingClientRect().top;caixa.value='';caixa.dispatchEvent(new Event('input',{bubbles:true}));caixa.value=texto;caixa.dispatchEvent(new Event('input',{bubbles:true}));const logo=topo();await new Promise(f=>setTimeout(f,600));return topo()-logo;});
    expect(saltos).toBe(0);
    // Com a dúvida por responder, grava na mesma e o registo leva só o texto.
    await tocar(botao('GUARDAR REGISTO'));await expect.poll(()=>servidor.diario.length).toBe(5);
    const novo=servidor.diario.find(r=>r.text.startsWith('Troca de lâmpada no WC. Avaria'));expect(Object.keys(novo).sort()).toEqual(['date','id','severity','text','timestamp']);
    await expect(ligacoes).toBeHidden();expect(Object.keys(servidor.dados.memoria_tecnica)).toEqual([]);
    // A ficha escolhida à mão manda sempre.
    await escrever('Troca de lâmpada');await expect(fichas(ligacoes)).toHaveCount(1);await page.locator('#diaryFicha').selectOption('41');
    await expect(ligacoes).toContainText('Escolheste a ficha 41');await expect(fichas(ligacoes)).toHaveCount(0);
  });

  test('corrigir uma ligação, fechar, abrir: ficou, e serve para um texto parecido',async()=>{
    await diarioAberto();await historico();
    // Dúvida respondida com um toque.
    const folha=cartao('Rotina Diária confirmada');await expect(folha.locator('.link-title')).toHaveText('Relatório da folha');await expect(folha.locator('.link-text')).toHaveText(['Desentupimento do lavatório','Pintura do corredor','Avaria na máquina de lavar']);
    expect(await cabe()).toBe(true);await tocar(folha.locator('.link-option',{hasText:'21 — '}));await expect(fichas(folha)).toHaveText([/29 — /,/21 — /]);
    // Trocar pela lista.
    const velho=cartao('Reparação da torneira do hall');await tocar(fichas(velho).filter({hasText:'29 — '}));const janela=page.getByRole('dialog',{name:'Escolher a ficha deste assunto'});await expect(janela).toContainText('«Reparação da torneira do hall.»');
    await janela.getByRole('combobox').selectOption('20');await tocar(botao('Ligar a esta ficha',janela));await expect(janela).toHaveCount(0);await expect(fichas(velho)).toHaveText([/28 — /,/20 — /]);
    // Retirar com um toque.
    await tocar(botao('Retirar a ficha 28 — Iluminação Geral Edificio (Interior e Exterior)',velho));await expect(velho.locator('.link-none')).toHaveText('Sem ficha');
    await expect.poll(()=>Object.keys(servidor.dados.memoria_tecnica).length).toBe(3);
    for(const [id,m] of Object.entries(servidor.dados.memoria_tecnica)){expect(id).toMatch(/^ligacao_/);expect([m.id,m.status,m.approvedByHuman,m.version,m.source]).toEqual([id,'approved',true,1,'ai_suggestion']);}
    await fechar();await entrar();await diarioAberto();await historico();
    await expect(fichas(cartao('Reparação da torneira do hall'))).toHaveText([/20 — /]);await expect(fichas(cartao('Rotina Diária confirmada'))).toHaveText([/29 — /,/21 — /]);
    const ligacoes=page.locator('#diaryLinks');
    for(const [texto,certa] of [['Máquina de lavar avariada outra vez',/21 — /],['Torneira do hall: reparação',/20 — /],['Reparação da torneira do WC 3',/29 — /],['Troca de lâmpada no corredor',/28 — /]]){await escrever(texto);await expect(fichas(ligacoes),texto).toHaveText([certa]);}
    // Mudar de ideias: vale a escolha mais recente.
    await escrever('Avaria na máquina de lavar');await expect(fichas(ligacoes)).toHaveText([/21 — /]);await tocar(fichas(ligacoes));const outra=page.getByRole('dialog',{name:'Escolher a ficha deste assunto'});await outra.getByRole('combobox').selectOption('20');await tocar(botao('Ligar a esta ficha',outra));
    await expect(fichas(ligacoes)).toHaveText([/20 — /]);await expect(fichas(cartao('Rotina Diária confirmada'))).toHaveText([/29 — /,/20 — /]);await expect(page.locator('#diaryText')).toHaveValue('Avaria na máquina de lavar');
  });

  test('histórico e relatório de cada ficha: só o assunto dela, com a data e a origem, uma vez',async()=>{
    await abrirFicha('29');const linhas=page.locator('#logList .logentry');
    await expect(linhas).toHaveCount(2);await expect(linhas.nth(0)).toContainText('05/11/2026');await expect(linhas.nth(0).locator('.lt')).toHaveText('da folha diária');await expect(linhas.nth(0).locator('.ln')).toHaveText('Desentupimento do lavatório');
    await expect(linhas.nth(1).locator('.lt')).toHaveText('do diário');await expect(linhas.nth(1).locator('.ln')).toHaveText('Reparação da torneira do hall.');await expect(linhas.locator('.del')).toHaveText(['🗑 Eliminar','🗑 Eliminar']);await expect(page.locator('#logList .resolve-anomaly')).toHaveCount(0);
    await tocar(page.locator('#mClose'));
    // «Importante» só é anomalia no assunto da avaria; a lâmpada do mesmo registo não.
    await abrirFicha('28');await expect(page.locator('#logList .ln')).toHaveText(['Troca de lâmpada no hall.','Troca de lâmpada no WC do piso 1.']);await expect(page.locator('#logList .status')).toHaveText(['CONCLUÍDO','CONCLUÍDO']);await tocar(page.locator('#mClose'));
    await abrirFicha('5');await expect(page.locator('#logList .status')).toHaveText(['ANOMALIA']);await expect(botao('Corrigir')).toHaveCount(1);
    await tocar(page.locator('#mGoReport'));const relatorio=page.locator('#reportBody .logentry');await expect(relatorio).toHaveCount(1);await expect(relatorio).toContainText('Avaria na caldeira 2.');await expect(relatorio.locator('.lt')).toHaveText('do diário');await expect(relatorio).not.toContainText('lâmpada');
    await page.locator('#q').fill('44');await expect(relatorio).toHaveCount(1);
    await page.locator('#q').fill('18');await expect(relatorio).toHaveCount(1);await expect(relatorio).toContainText('Fechadura do gabinete');
    await page.locator('#q').fill('47');await expect(relatorio).toHaveCount(0);
  });

  test('sem rede: o registo e a correção ficam no telemóvel e seguem uma só vez',async()=>{
    await diarioAberto();await servidor.cortar();await contexto.setOffline(true);await expect(page.locator('#syncText')).not.toHaveText('Sincronizado');
    await escrever('Avaria no portão');await tocar(page.locator('#diaryLinks .link-option',{hasText:'7 — '}));await expect(fichas(page.locator('#diaryLinks'))).toHaveText([/^📋 7 — /]);
    await tocar(botao('GUARDAR REGISTO'));await expect(page.locator('#diaryText')).toHaveValue('');await expect(page.locator('.outbox-item')).toHaveCount(2);await expect(page.locator('.outbox-item',{hasText:'Ligação corrigida'})).toContainText('Ficha 7');
    expect([servidor.diario.length,Object.keys(servidor.dados.memoria_tecnica).length]).toEqual([4,0]);
    // Continua a valer sem rede para outro texto parecido.
    await escrever('Portão não fecha');await expect(fichas(page.locator('#diaryLinks'))).toHaveText([/7 — /]);await escrever('');
    await contexto.setOffline(false);await servidor.repor();await expect(page.locator('.outbox-item')).toHaveCount(0,{timeout:20000});
    await expect.poll(()=>[servidor.diario.filter(r=>r.text==='Avaria no portão').length,Object.keys(servidor.dados.memoria_tecnica).length]).toEqual([1,1]);
    await fechar();await entrar();await diarioAberto();await historico();await expect(fichas(cartao('Avaria no portão'))).toHaveText([/7 — /]);
  });

  test('Assistente: o assunto certo, sem contar duas vezes, com as datas em dia/mês/ano',async()=>{
    await tocar(page.locator('#planAiHelper .ai-helper-toggle'));const limparPergunta=async alvo=>{if(await alvo.isVisible())await tocar(alvo);};const pergunta=async texto=>{await limparPergunta(page.locator('#planAiClearBtn'));await page.locator('#planAiInput').fill(texto);await tocar(page.locator('#planAiGenerateBtn'));return page.locator('#planAiResponse').innerText();};
    const lavatorio=await pergunta('registos da ficha 29');expect(lavatorio).toContain('2 registos');expect(lavatorio).toContain('05/11/2026');expect(lavatorio).toContain('03/11/2026');expect(lavatorio).not.toMatch(/lâmpada|Pintura|\d{4}-\d{2}-\d{2}/);
    expect(await pergunta('quantos registos há em novembro de 2026')).toMatch(/\b4 registos/);
    const ficha=await pergunta('ficha 28');expect(ficha).toContain('07/11/2026');expect(ficha).toContain('Troca de lâmpada no hall');expect(ficha).not.toMatch(/caldeira|torneira|\d{4}-\d{2}-\d{2}/);
    expect(await pergunta('avarias da ficha 28')).toMatch(/Não encontrei/);
  });
});

test('Assistente: as abreviaturas valem na pergunta e nos registos',async({page})=>{
  await abrir(page,{agora:'2026-12-22T12:00:00',dados:{registos_diarios:{a:diario('2026-11-02','info','','CDI em alarme'),b:diario('2026-11-03','info','','Troca de DET 7 na enferm. 2'),c:diario('2026-11-04','info','','Man. Prev. ao gerador'),d:diario('2026-11-05','info','','Cx. nova no gab. da direção'),e:diario('2026-11-06','info','','Porta dos Res. Hosp. afinada')},registos_fichas:{33:{x:manual('2026-01-05','Concluído','Pavimento lavado')}},memoria_tecnica:{}}});
  for(const [perguntas,dia] of [[['registos da central de deteção de incêndio','registos da CDI','registos da cdi','registos da C.D.I.'],'02/11/2026'],[['quando foi trocado o detetor','quando foi trocado o DET','qd foi trocado o det.'],'03/11/2026'],[['quando foi a manutenção preventiva do gerador','quando foi a man. prev. do gerador','qd foi a Man Prev do gerador'],'04/11/2026'],[['registos de caixa no gabinete','registos de cx. no gab.','registos de cx no gab'],'05/11/2026'],[['registos dos resíduos hospitalares','registos dos Res. Hosp.','registos dos res hosp'],'06/11/2026']]){
    const respostas=await perguntar(page,perguntas);respostas.forEach((resposta,i)=>expect(resposta.texto,perguntas[i]).toContain(dia));
  }
});

test('uma correção guarda só as palavras do assunto: sem nomes, sem números',async({page})=>{
  await abrir(page);
  const guardar=t=>page.evaluate(texto=>splitLinkSubjects(texto,{lines:true})[0].pattern,t);
  expect(await guardar('Reparação da porta P9Z99 pela fictiporta')).toBe('reparação da porta pela');expect(await guardar('Presença da Fictisul Lda para troca do portão 3')).toBe('presença da para troca do portão');expect(await guardar('Subst. da mola da porta do Q904')).toBe('substituição da mola da porta do quarto');
});

test('as correções do titular mandam nas regras novas, também num texto que agora se divide',async({page})=>{
  await abrir(page);
  const ler=(lista,textos)=>page.evaluate(([l,t])=>{linkSaved=l.map(([text,fichas],i)=>({id:'ligacao_'+i,at:`2026-12-0${i+1}`,text,fichas}));return t.map(x=>readLinkSubjects(x,{lines:true}).map(a=>a.fichas.join('+')||'-').join('|'));},[lista,textos]);
  expect(await ler([],['Torneira da cozinha a pingar','Troca de pera e pintura da parede','Troca de pera'])).toEqual(['20','14|-','14']);
  expect(await ler([['torneira da cozinha a pingar',['29']],['fechadura do cacifo',['47']],['quarto placa',[]]],['Torneira da cozinha a pingar','Fechadura do cacifo','Quarto 7 (placa)'])).toEqual(['29','47','-']);
  // Corrigido quando ainda era um só assunto: vale para os dois juntos, e não para «troca de pera» sozinha.
  expect(await ler([['troca de pera e pintura da parede',['47']]],['Troca de pera e pintura da parede','Troca de pera'])).toEqual(['47|47','14']);
});

test('corrigir uma avaria ligada: fica corrigida nessa ficha, mesmo que a ligação mude depois',async({page})=>{
  await abrir(page,{agora:'2026-12-22T12:00:00',dados:{registos_diarios:{a:diario('2026-11-02','urgente','','Avaria na caldeira e avaria no elevador 1')},registos_fichas:{33:{x:manual('2026-01-05','Concluído','Pavimento lavado')}},memoria_tecnica:{}}});
  const estado=()=>page.evaluate(()=>['5','19'].map(f=>hasPendingAnomalyForFicha(f)));expect(await estado()).toEqual([true,true]);
  expect(await page.evaluate(()=>getAiPendingFaults({fichaId:'',equipment:[],terms:[],units:[],excluded:[]}).pending.length)).toBe(1);
  await page.evaluate(()=>{LOGS[5]=[{id:'c',date:'2026-11-03',status:'Concluído',tech:'Correção de anomalia',note:'x',created:1,resolvesAnomalyId:'diary_a'}];});
  expect(await estado(),'corrigir a caldeira não corrige o elevador').toEqual([false,true]);
  await page.evaluate(()=>{delete LOGS[5];LOGS[19]=[{id:'c',date:'2026-11-03',status:'Concluído',tech:'Correção de anomalia',note:'x',created:1,resolvesAnomalyId:'diary_a'}];linkSaved=[...linkSaved,{id:'ligacao_z',at:'2026-12-01',text:'avaria no elevador',fichas:['47']}];});
  expect(await page.evaluate(()=>['19','47'].map(f=>hasPendingAnomalyForFicha(f)))).toEqual([false,false]);
});

test('3000 registos inventados: a app continua rápida',async({page})=>{
  const textos=Object.values(frases).flat().map(([texto])=>texto),registos={};
  for(let i=0;i<3000;i+=1){const dia=new Date(Date.UTC(2024,0,1+i%1080)).toISOString().slice(0,10);registos['r'+i]=i%10?diario(dia,i%17?'info':'urgente','',`${textos[i%textos.length]} (nota ${i})`):{...folha44(dia,[textos[i%textos.length],textos[(i*7)%textos.length],`Ronda ${i}`]),timestamp:dia+'T09:00:00.000Z'};}
  await abrir(page,{agora:'2026-12-22T12:00:00',dados:{registos_diarios:registos,registos_fichas:{33:{x:manual('2026-01-05','Concluído','Pavimento lavado')}},memoria_tecnica:{}}});
  const tempos=await page.evaluate(()=>{
    const medir=f=>{const t=performance.now();f();return Math.round(performance.now()-t);};
    const primeira=medir(()=>{linkTexts.clear();linkIndexCache=null;getLinkIndex();});
    const novo=medir(()=>{diaryCache=[{id:'novo',text:'Troca de lâmpada',severity:'info',date:'2026-12-22',timestamp:'2026-12-22T10:00:00.000Z'},...diaryCache];getLinkIndex();});
    const correcao=medir(()=>{linkSaved=Array.from({length:60},(_,i)=>({id:'ligacao_'+i,at:'2026-12-01T00:00:'+String(i).padStart(2,'0'),text:`coisa${'abcdefghijklmnop'[i%16]} número ${i} na copa`,fichas:['20']}));getLinkIndex();});
    return {primeira,novo,correcao,plano:medir(()=>render()),ficha:medir(()=>openModal(28)),diario:medir(()=>renderDiary())};
  });
  console.log('3000 registos (ms):',JSON.stringify(tempos));
  expect(tempos.primeira).toBeLessThan(4000);expect(tempos.novo).toBeLessThan(400);expect(tempos.correcao).toBeLessThan(1500);expect(tempos.plano).toBeLessThan(1500);expect(tempos.ficha).toBeLessThan(1000);expect(tempos.diario).toBeLessThan(500);
});
