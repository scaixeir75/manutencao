// DIARIO-FACIL-001 — folha 44 à vista, editar e eliminar a partir das fichas, prazo de 1 mês, caixas de texto e acertos.
// Só com toques e teclas no que está à vista, em 390 px e 1366 px. Tudo é inventado; servidor simulado; nunca se contacta o site nem o Firebase.
const {test,expect}=require('@playwright/test');
const {Servidor,preparar,abrirApp}=require('./sem-rede/servidor-simulado');
const {avaliar}=require('./assistente/motor.js');
const {diario,manual}=require('./assistente/dados.js');
const {acertos:frases}=require('./ligacoes/frases.js');
test.use({trace:'off',serviceWorkers:'block',locale:'pt-PT',timezoneId:'Europe/Lisbon'});
test.setTimeout(60000);
const HOJE='2026-12-22',AGORA=HOJE+'T10:00:00',ha=dias=>new Date(Date.parse(AGORA+'Z')-dias*864e5).toISOString();
const registo=(text,extra={})=>({text,severity:'info',date:'2026-12-10',timestamp:'2026-12-10T09:00:00.000Z',...extra});
const folha=(date,reportItems,extra={})=>({text:'Preenchimento assistido da Rotina Diária',severity:'info',date,timestamp:date+'T09:00:00.000Z',fichaId:'44',fichaNome:'Rotina Diária',structuredData:{templateId:'rotina-diaria-v1',source:'assisted_form',measurements:[{section:'water',item:'ph',type:'ph',value:7.2}],checks:[{section:'water',item:'ph',status:'OK'}],reportItems},...extra});
const direto=(id,note,extra={})=>({id,date:'2026-12-09',week:50,status:'Concluído',tech:'Fictício',note,created:Date.parse('2026-12-09T09:00:00Z'),...extra});
// DIARIO-FACIL-001 — nomes que os registos já conhecem, um nome novo a seguir a uma fossa, uma marca e medições comparadas.
const acertos={registos_fichas:{1:{z:manual('2026-01-01','Concluído','Ronda')}},memoria_tecnica:{},registos_diarios:{
  a:folha('2026-10-02',['Presença da Fictinorte para reparação do portão']),b:folha('2026-10-09',['Reparação da bomba Fictinorte']),c:folha('2026-10-16',['Presença da Fictinorte (fugas e M.P.)']),
  d:folha('2026-10-20',['Presença da Fictilab p/ recolha das águas (trimestral)','Calibração (Cl): meu 0,31, Fictilab 0,29']),e:folha('2026-10-21',['Calibração (Cl): meu 0,33, Fictilab 0,30']),
  f:folha('2026-10-27',['Limpeza da fossa Fictifossa','Reparação da bomba fictimarca','Fechadura do cacifo nº 8']),g:folha('2026-10-28',['Reparação do forno Fictiforno']),h:folha('2026-11-04',['Presença do FTI para a calibração dos aparelhos'])
}};
const perguntasAcertos=[
  {nome:'o nome no fim, a seguir a um equipamento, conta; fugas e M.P. são os dois tipos',tem:[/Fictinorte: 3 visitas/,/Preventivas: 1 · Corretivas: 3/,/2026-10-09 — Reparação da bomba Fictinorte — corretiva/,/2026-10-16 — Presença da Fictinorte \(fugas e M\.P\.\) — preventiva e corretiva/],p:['quantas vezes a Fictinorte esteve cá']},
  {nome:'recolha trimestral é só visita e as medições não contam',tem:[/Fictilab: 1 visita\b/,/Preventivas: 0 · Corretivas: 0 · Só visita: 1/,/2026-10-20 — [^\n]*recolha das águas \(trimestral\) — só visita/],nao:[/meu 0,31/],p:['quantas vezes veio a Fictilab']},
  {nome:'nome novo na limpeza da fossa',tem:[/Fictifossa: 1 visita/,/Limpeza da fossa Fictifossa — corretiva/],nao:[/Por confirmar/],p:['quando veio a Fictifossa']},
  {nome:'uma marca de aparelho continua por confirmar',tem:[/Não encontrei nenhuma visita confirmada/,/Por confirmar:[\s\S]*Fictiforno/],p:['quantas vezes veio a Fictiforno']},
  {nome:'a marca escrita em minúsculas, que os registos não têm como empresa',tem:[/Não encontrei nenhuma visita confirmada/,/Por confirmar:[\s\S]*bomba fictimarca/],p:['quantas vezes veio a fictimarca']},
  {nome:'«nº» não é uma empresa',tem:[/Fictinorte: 3 visitas/],p:['nº de visitas da fictinorte em 2026']},
  {nome:'calibração é só visita',tem:[/FTI: 1 visita/,/Só visita: 1/],p:['quantas vezes veio a FTI']}
];

// Microfone inventado: cada «fala» chega primeiro incompleta e depois certa, como no telemóvel.
const microfone=()=>{window.SpeechRecognition=window.webkitSpeechRecognition=class{
  start(){window.ouvinte=this;setTimeout(()=>{this.onstart?.();this.onaudiostart?.();},0);}stop(){const eu=this;setTimeout(()=>eu.onend?.(),0);if(window.ouvinte===this)window.ouvinte=null;}
};window.falar=(...partes)=>{const eu=window.ouvinte;partes.forEach(texto=>eu?.onresult?.({results:[[{transcript:texto}]]}));eu?.onend?.();return !!eu;};};

for(const [nome,ecra] of [['390 px, com o dedo',{viewport:{width:390,height:844},hasTouch:true,isMobile:true}],['1366 px, com o rato',{viewport:{width:1366,height:768}}]])test.describe(nome,()=>{
  test.use(ecra);
  let servidor,page,contexto;
  const tocar=alvo=>ecra.hasTouch?alvo.tap():alvo.click(),botao=(texto,onde=page)=>onde.getByRole('button',{name:texto,exact:true});
  const iniciar=async(context,dados={},{agora=AGORA,relogio=false}={})=>{
    contexto=context;servidor=new Servidor(structuredClone(dados));await preparar(context,servidor);await context.addInitScript(microfone);
    if(relogio)await context.clock.install({time:new Date(agora)});else await context.clock.setFixedTime(new Date(agora));
    page=await abrirApp(context,servidor);await expect(page.locator('#syncText')).toHaveText('Sincronizado');
  };
  const verDiario=()=>tocar(botao('REGISTOS DIÁRIOS')),historico=async()=>{if(!await page.locator('#diaryView').isVisible())await verDiario();if(!await page.locator('#diaryHistorySection').isVisible())await tocar(page.locator('#diaryHistoryToggle'));};
  const cartao=texto=>page.locator('.diary-entry',{hasText:texto}),linhas=()=>page.locator('#logList .logentry'),linha=texto=>page.locator('#logList .logentry',{hasText:texto});
  const semana={29:4,47:9,28:5,20:3,5:3};
  const abrirFicha=async ficha=>{
    if(!await page.locator('#planoArea').isVisible())await tocar(botao('PLANO SEMANAL'));
    await tocar(page.locator(`#calendar .dot[data-w="${semana[ficha]}"]`));await tocar(page.locator('.task',{hasText:new RegExp(`FICHA Nº ${ficha}(?!\\d)`)}));await expect(page.locator('#overlay')).toHaveClass(/open/);
  };
  const fecharFicha=async()=>{await tocar(page.locator('#mClose'));await expect(page.locator('#overlay')).not.toHaveClass(/open/);};
  const naFicha=async(ficha,textos)=>{await abrirFicha(ficha);await expect(page.locator('#logList .ln')).toHaveText(textos);await fecharFicha();};
  const formulario=()=>page.locator('#assistedRoutineModal'),campo=id=>page.locator(`[data-assisted="${id}"]`),hoje=()=>page.locator('#sheetToday'),caixa=()=>page.locator('.de-editbox');
  const copias=()=>Object.entries(servidor.dados.registos_fichas).flatMap(([ficha,lista])=>Object.keys(lista).map(id=>ficha+'/'+id)).sort();
  const cabe=async()=>expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  const grandes=async seletor=>expect(await page.locator(seletor).evaluateAll(l=>l.filter(b=>b.offsetParent).filter(b=>{const r=b.getBoundingClientRect();return r.height<44||r.left<0||r.right>innerWidth;}).map(b=>b.textContent))).toEqual([]);
  test.afterEach(()=>{expect(page.erros).toEqual([]);});

  /* ── Parte 1: a folha 44 à vista ── */
  test('folha de hoje: fotografar com um toque, preencher à mão, gravada, e outro toque altera a mesma',async({context})=>{
    await iniciar(context);await verDiario();await expect(hoje()).toContainText('Folha 44 de hoje');await expect(hoje()).toContainText('22/12/2026');
    expect(await page.evaluate(()=>document.getElementById('sheetToday').getBoundingClientRect().bottom<=document.getElementById('diaryDate').getBoundingClientRect().top)).toBe(true);await cabe();await grandes('#sheetToday button');
    const [escolha]=await Promise.all([page.waitForEvent('filechooser'),tocar(botao('📷 Fotografar'))]);
    expect(await escolha.element().getAttribute('capture')).toBe('environment');await expect(formulario()).toBeVisible();await tocar(botao('Cancelar',formulario()));await expect(formulario()).toHaveCount(0);
    let abriu=0;page.on('filechooser',()=>{abriu+=1;});
    await tocar(botao('📝 Preencher à mão'));await expect(campo('date')).toHaveValue(HOJE);await tocar(botao('Confirmar data'));await campo('ph').fill('7,4');await campo('reportItems').fill('Ronda feita');await tocar(botao('Confirmar e gravar'));await expect(formulario()).toHaveCount(0);
    await expect(botao('✓ Folha de hoje gravada')).toBeVisible();await expect(botao('📷 Fotografar')).toBeHidden();expect(abriu).toBe(0);
    await tocar(botao('✓ Folha de hoje gravada'));await expect(campo('ph')).toHaveValue('7,4');await campo('ph').fill('7,5');await tocar(botao('Confirmar e gravar'));await expect(formulario()).toHaveCount(0);
    await expect.poll(()=>servidor.diario.map(r=>[r.date,r.structuredData.measurements.find(m=>m.item==='ph').value])).toEqual([[HOJE,7.5]]);
    // A importação continua no ✨.
    await tocar(page.locator('#diaryView .ai-helper-toggle'));await expect(botao('Importar folhas')).toBeVisible();
  });
  test('folha de hoje: já gravada noutro aparelho, apagada, e com duas pergunta qual',async({context})=>{
    await iniciar(context,{registos_diarios:{ontem:folha('2026-12-21',['Ronda'])}});await verDiario();await expect(botao('📷 Fotografar')).toBeVisible();
    await servidor.outro('registos_diarios/x',folha(HOJE,['Ronda']));await expect(botao('✓ Folha de hoje gravada')).toBeVisible();
    await servidor.outro('registos_diarios/y',folha(HOJE,['Ronda 2'],{timestamp:HOJE+'T09:30:00.000Z'}));await tocar(botao('✓ 2 folhas de hoje gravadas'));await expect(formulario()).toContainText('Há 2 folhas gravadas');await tocar(botao('Cancelar',formulario()));
    await servidor.outro('registos_diarios/x',null);await servidor.outro('registos_diarios/y',null);await expect(botao('📷 Fotografar')).toBeVisible();
  });
  test('folha de hoje sem rede: «Por enviar», segue uma vez e passa a gravada',async({context})=>{
    await iniciar(context);await verDiario();await servidor.cortar();await context.setOffline(true);await expect(page.locator('#syncText')).toHaveText('Sem rede');
    await tocar(botao('📝 Preencher à mão'));await tocar(botao('Confirmar data'));await campo('ph').fill('7,4');await campo('reportItems').fill('Ronda feita');await tocar(botao('Confirmar e gravar'));await expect(formulario()).toHaveCount(0);
    await expect(botao('📤 Por enviar')).toBeVisible();await tocar(botao('📤 Por enviar'));await expect(page.locator('#outboxPanel')).toBeInViewport();
    await context.setOffline(false);await servidor.repor();await expect(botao('✓ Folha de hoje gravada')).toBeVisible();expect(servidor.diario).toHaveLength(1);
  });
  test('passagem da meia-noite: passa sozinha para a folha do novo dia',async({context})=>{
    await iniciar(context,{registos_diarios:{x:folha(HOJE,['Ronda'])}},{agora:HOJE+'T23:59:20',relogio:true});await verDiario();await expect(botao('✓ Folha de hoje gravada')).toBeVisible();
    await page.clock.runFor(30000);await expect(hoje()).toContainText('22/12/2026');await page.clock.runFor(12000);
    await expect(hoje()).toContainText('23/12/2026');await expect(botao('📷 Fotografar')).toBeVisible();await tocar(botao('📝 Preencher à mão'));await expect(campo('date')).toHaveValue('2026-12-23');
  });

  /* ── Parte 2: alterar dos dois lados ── */
  test('editar um registo do Diário a partir da ficha: é o mesmo dos dois lados',async({context})=>{
    await iniciar(context,{registos_diarios:{a:registo('Reparação da torneira do hall'),m:registo('Revisão geral',{fichaId:'29',fichaNome:'Instalações Sanitárias'})}});
    await expect.poll(copias).toEqual(['29/diary_m']);await abrirFicha('29');await expect(linhas()).toHaveCount(2);await grandes('#logList button');await cabe();
    await tocar(botao('✏️ Editar',linha('torneira')));await expect(caixa().getByLabel('Ficha')).toHaveValue('29');await cabe();
    await caixa().getByLabel('Texto do registo').fill('Reparação da torneira do pátio');await caixa().getByLabel('Data do registo').fill('2026-12-08');await caixa().getByLabel('Tipo de registo').selectOption('aviso');await tocar(botao('GUARDAR'));
    await expect(linha('torneira do pátio')).toContainText('08/12/2026');await expect(linha('torneira do pátio')).toContainText('PENDENTE');await expect(caixa()).toHaveCount(0);
    expect(servidor.dados.registos_diarios.a).toMatchObject({text:'Reparação da torneira do pátio',date:'2026-12-08',severity:'aviso',timestamp:'2026-12-10T09:00:00.000Z'});expect(servidor.dados.registos_diarios.a.fichaId).toBeUndefined();
    await tocar(botao('✏️ Editar',linha('Revisão geral')));await caixa().getByLabel('Texto do registo').fill('Revisão completa');await tocar(botao('GUARDAR'));await expect(linha('Revisão completa')).toHaveCount(1);
    await expect.poll(()=>servidor.dados.registos_fichas[29].diary_m.note).toBe('Revisão completa');await fecharFicha();
    // Agora ao contrário: do Diário para a ficha.
    await historico();await expect(cartao('Reparação da torneira do pátio')).toHaveCount(1);await tocar(botao('✏️ Editar',cartao('Revisão completa')));await page.locator('.de-editbox textarea').fill('Revisão final');await tocar(botao('GUARDAR'));await expect(cartao('Revisão final')).toHaveCount(1);
    await naFicha('29',['Revisão final','Reparação da torneira do pátio']);expect(servidor.diario).toHaveLength(2);expect(copias()).toEqual(['29/diary_m']);
  });
  test('mudar de ficha: não fica nada na antiga nem em duplicado; num registo com vários assuntos muda só um',async({context})=>{
    await iniciar(context,{registos_diarios:{a:registo('Reparação da torneira do hall'),m:registo('Revisão geral',{fichaId:'29',fichaNome:'Instalações Sanitárias',severity:'urgente'}),v:registo('Troca de lâmpada no WC. Autoclismo a verter.')},
      registos_fichas:{29:{c:direto('c','Anomalia marcada como corrigida: Revisão geral',{tech:'Correção de anomalia',origin:'Correção de anomalia',resolvesAnomalyId:'diary_m',confirmation:'Confirmação humana'})}}});
    await abrirFicha('29');await expect(linhas()).toHaveCount(4);
    for(const texto of ['torneira','Autoclismo']){await tocar(botao('✏️ Editar',linha(texto)));await caixa().getByLabel('Ficha').selectOption('47');await tocar(botao('GUARDAR'));await expect(linha(texto)).toHaveCount(0);}
    // Com a correção da sua anomalia, numa só escrita.
    await tocar(botao('✏️ Editar',linha('Registo Diário')));await caixa().getByLabel('Ficha').selectOption('47');await tocar(botao('GUARDAR'));await expect(linhas()).toHaveCount(0);await fecharFicha();
    await expect.poll(copias).toEqual(['47/c','47/diary_a','47/diary_m']);
    await abrirFicha('47');await expect(linhas()).toHaveCount(4);await expect(linha('Registo Diário').filter({hasText:'Revisão geral'})).toContainText('ANOMALIA CORRIGIDA');await expect(linha('Autoclismo a verter')).toHaveCount(1);await fecharFicha();
    await naFicha('28',['Troca de lâmpada no WC.']);expect(servidor.dados.registos_diarios.v.text).toBe('Troca de lâmpada no WC. Autoclismo a verter.');expect(servidor.diario).toHaveLength(3);
  });
  test('registos feitos diretamente numa ficha: editar tudo, mudar de ficha e eliminar',async({context})=>{
    await iniciar(context,{registos_fichas:{29:{d:direto('d','Avaria no autoclismo',{status:'Anomalia'}),c:direto('c','Anomalia marcada como corrigida: autoclismo',{date:'2026-12-11',tech:'Correção de anomalia',origin:'Correção de anomalia',resolvesAnomalyId:'d',confirmation:'Confirmação humana'})}}});
    await abrirFicha('29');await tocar(botao('✏️ Editar',linha('marcada como corrigida')));
    // A correção pertence à sua anomalia: só o texto e a data.
    await expect(caixa().getByLabel('Ficha')).toHaveCount(0);await expect(caixa().getByLabel('Tipo de registo')).toHaveCount(0);await tocar(botao('Cancelar',caixa()));await expect(caixa()).toHaveCount(0);
    await tocar(botao('✏️ Editar',linha('Avaria no autoclismo')));await caixa().getByLabel('Texto do registo').fill('Avaria na descarga');await caixa().getByLabel('Data do registo').fill('2026-12-07');await caixa().getByLabel('Técnico').fill('Outro Fictício');await tocar(botao('GUARDAR'));
    await expect(linha('Avaria na descarga')).toContainText('07/12/2026');expect(servidor.dados.registos_fichas[29].d).toMatchObject({id:'d',note:'Avaria na descarga',date:'2026-12-07',week:50,tech:'Outro Fictício',status:'Anomalia',created:Date.parse('2026-12-09T09:00:00Z')});
    await tocar(botao('✏️ Editar',linha('Avaria na descarga')));await caixa().getByLabel('Ficha').selectOption('5');await tocar(botao('GUARDAR'));await expect(linhas()).toHaveCount(0);await fecharFicha();expect(copias()).toEqual(['5/c','5/d']);
    await abrirFicha('5');await expect(linha('Avaria na descarga')).toContainText('ANOMALIA CORRIGIDA');await tocar(botao('🗑 Eliminar',linha('marcada como corrigida')));await tocar(botao('Cancelar',page.locator('#confirmOverlay')));expect(copias()).toHaveLength(2);
    await tocar(botao('🗑 Eliminar',linha('marcada como corrigida')));await tocar(page.locator('#confirmOk'));await expect(linhas()).toHaveCount(1);expect(copias()).toEqual(['5/d']);
  });
  test('folha 44 a partir de uma ficha: editar abre a folha, e o relatório muda dos dois lados',async({context})=>{
    await iniciar(context,{registos_diarios:{f:folha('2026-12-10',['Desentupimento do lavatório','Pintura do corredor'])}});await abrirFicha('29');
    await tocar(botao('✏️ Editar',linha('Desentupimento')));await expect(campo('ph')).toHaveValue('7,2');await campo('reportItems').fill('Desentupimento da sanita\nPintura do corredor');await tocar(botao('Confirmar e gravar'));await expect(formulario()).toHaveCount(0);
    await expect(page.locator('#logList .ln')).toHaveText(['Desentupimento da sanita']);
    await tocar(botao('📋 Trocar ficha',linha('sanita')));const janela=page.getByRole('dialog',{name:'Trocar a ficha deste registo'});await janela.getByRole('combobox').selectOption('20');await tocar(botao('Passar para esta ficha',janela));await expect(linhas()).toHaveCount(0);await fecharFicha();
    await naFicha('20',['Desentupimento da sanita']);expect(servidor.diario).toHaveLength(1);expect(servidor.dados.registos_diarios.f.fichaId).toBe('44');await historico();await expect(page.locator('.diary-entry .link-change')).toHaveText([/20 — /]);
  });
  test('eliminar a partir da ficha: um assunto apaga; vários ou folha 44 avisam e deixam retirar só daqui',async({context})=>{
    await iniciar(context,{registos_diarios:{a:registo('Torneira do hall reparada'),v:registo('Troca de lâmpada no WC. Autoclismo a verter.'),m:registo('Revisão do lavatório',{fichaId:'29',fichaNome:'Instalações Sanitárias'}),f:folha('2026-12-11',['Chuveiro partido','Pintura do corredor'])}});
    await abrirFicha('29');await expect(linhas()).toHaveCount(4);const pergunta=page.locator('#confirmOverlay'),mensagem=page.locator('#confirmMsg');
    await tocar(botao('🗑 Eliminar',linha('Torneira')));await expect(mensagem).toContainText('desaparece dos dois lados');await expect(botao('Retirar só desta ficha',pergunta)).toBeHidden();await tocar(botao('Apagar',pergunta));await expect(linha('Torneira')).toHaveCount(0);await expect.poll(()=>Object.keys(servidor.dados.registos_diarios).sort()).toEqual(['f','m','v']);
    // Vários assuntos: retirar não apaga nada.
    await tocar(botao('🗑 Eliminar',linha('Autoclismo')));await expect(mensagem).toContainText('tem outros assuntos');await expect(mensagem).toContainText('apaga o registo inteiro');await grandes('#confirmOverlay button');await tocar(botao('Retirar só desta ficha',pergunta));await expect(linha('Autoclismo')).toHaveCount(0);expect(servidor.dados.registos_diarios.v.text).toContain('Autoclismo');
    await tocar(botao('🗑 Eliminar',linha('Chuveiro')));await expect(mensagem).toContainText('apaga a folha inteira');await tocar(botao('Cancelar',pergunta));await expect(linha('Chuveiro')).toHaveCount(1);
    await tocar(botao('🗑 Eliminar',linha('Chuveiro')));await tocar(botao('Retirar só desta ficha',pergunta));await expect(linha('Chuveiro')).toHaveCount(0);expect(servidor.dados.registos_diarios.f.structuredData.reportItems).toEqual(['Chuveiro partido','Pintura do corredor']);
    // Escolhida à mão e retirada na edição: o texto não a volta a ligar.
    await tocar(botao('✏️ Editar',linha('Revisão do lavatório')));await caixa().getByLabel('Ficha').selectOption({label:'— Nenhuma ficha —'});await tocar(botao('GUARDAR'));await expect(linhas()).toHaveCount(0);await fecharFicha();await expect.poll(copias).toEqual(['44/diary_f']);
    await abrirFicha('28');await tocar(botao('🗑 Eliminar',linha('lâmpada')));await tocar(botao('Apagar o registo inteiro',pergunta));await expect(linhas()).toHaveCount(0);await fecharFicha();
    await historico();await expect(page.locator('.diary-entry')).toHaveCount(2);expect(Object.keys(servidor.dados.registos_diarios).sort()).toEqual(['f','m']);
  });
  test('sem rede e a meio: avisa, o texto não se perde e fechar pergunta',async({context})=>{
    await iniciar(context,{registos_diarios:{a:registo('Reparação da torneira do hall')},registos_fichas:{29:{d:direto('d','Limpeza do sifão')}}});await abrirFicha('29');await servidor.cortar();await context.setOffline(true);await expect(page.locator('#syncText')).toHaveText('Sem rede');
    for(const texto of ['torneira','sifão']){
      await tocar(botao('🗑 Eliminar',linha(texto)));
      await tocar(botao('✏️ Editar',linha(texto)));await caixa().getByLabel('Texto do registo').fill('Texto novo '+texto);await tocar(botao('GUARDAR'));await expect(caixa()).toContainText('ainda não foram guardadas');await expect(caixa().getByLabel('Texto do registo')).toHaveValue('Texto novo '+texto);
      if(texto==='torneira'){await tocar(page.locator('#mClose'));await expect(page.locator('#confirmMsg')).toContainText('alteração por guardar');await tocar(botao('Cancelar',page.locator('#confirmOverlay')));await expect(caixa()).toHaveCount(1);await tocar(botao('Cancelar',caixa()));}
    }
    expect(page.avisos.filter(a=>a.startsWith('Sem rede: só dá para eliminar'))).toHaveLength(2);expect(page.avisos.filter(a=>a.includes('NÃO foram guardadas'))).toHaveLength(2);
    // Com a rede de volta guarda o que ficou no ecrã, mesmo que entretanto tenha chegado outro registo.
    await context.setOffline(false);await servidor.repor();await servidor.outro('registos_diarios/n',registo('Sanita solta'));await expect(linha('Sanita solta')).toHaveCount(1);await expect(caixa().getByLabel('Texto do registo')).toHaveValue('Texto novo sifão');await tocar(botao('GUARDAR'));await expect.poll(()=>servidor.dados.registos_fichas[29].d.note).toBe('Texto novo sifão');
    expect(servidor.dados.registos_diarios.a.text).toBe('Reparação da torneira do hall');
  });

  /* ── Parte 3: prazo de 1 mês ── */
  test('registos com 6, 29 e 32 dias: os dois primeiros mudam-se; ao último só se troca a ficha',async({context})=>{
    const d={},f={};for(const n of [6,29,32]){const quando={timestamp:ha(n),date:ha(n).slice(0,10)};d['a'+n]=registo(`Torneira do hall, caso ${n}`,quando);d['m'+n]=registo(`Revisão, caso ${n}`,{...quando,fichaId:'29',fichaNome:'Instalações Sanitárias'});d['f'+n]=folha(quando.date,[`Sanita solta, caso ${n}`],quando);f['d'+n]=direto('d'+n,`Limpeza, caso ${n}`,{date:quando.date,created:Date.parse(quando.timestamp)});}
    await iniciar(context,{registos_diarios:d,registos_fichas:{29:f}});await abrirFicha('29');await expect(linhas()).toHaveCount(12);
    await expect(linhas().filter({has:page.getByRole('button',{name:'✏️ Editar'})})).toHaveCount(8);await expect(linhas().filter({hasText:'Bloqueado (mais de 1 mês)'})).toHaveCount(4);await expect(linhas().filter({hasText:'caso 32'}).getByRole('button',{name:'✏️ Editar'})).toHaveCount(0);await expect(linhas().filter({hasText:'caso 32'}).getByRole('button',{name:'🗑 Eliminar'})).toHaveCount(4);
    for(const texto of ['Torneira do hall, caso 29','Limpeza, caso 29','Revisão, caso 6']){await tocar(botao('✏️ Editar',linha(texto)));await caixa().getByLabel('Texto do registo').fill(texto+' revisto');await tocar(botao('GUARDAR'));await expect(linha(texto+' revisto')).toHaveCount(1);}
    const janela=page.getByRole('dialog',{name:'Trocar a ficha deste registo'}),mudar=async texto=>{await tocar(botao('📋 Trocar ficha',linha(texto)));await expect(janela).toBeVisible();await grandes('#linkPicker button');await janela.getByRole('combobox').selectOption('47');await tocar(botao('Passar para esta ficha',janela));await expect(linha(texto)).toHaveCount(0);};
    const antes=structuredClone(servidor.dados);await mudar('Revisão, caso 32');await mudar('Limpeza, caso 32');
    expect(servidor.dados.registos_diarios.m32).toMatchObject({text:antes.registos_diarios.m32.text,date:antes.registos_diarios.m32.date,fichaId:'47'});expect(servidor.dados.registos_fichas[47].d32).toEqual(antes.registos_fichas[29].d32);await expect.poll(copias).not.toContain('29/diary_m32');await fecharFicha();
    await historico();await expect(cartao('Revisão, caso 32')).toContainText('Bloqueado (mais de 1 mês)');await expect(botao('✏️ Editar',cartao('Revisão, caso 29'))).toBeVisible();
    // Os valores da folha 44 seguem o mesmo prazo.
    await expect(page.getByRole('button',{name:'📝 Dados da folha'})).toHaveCount(2);await tocar(botao('📋 Trocar ficha',cartao('Revisão, caso 32')));await janela.getByRole('combobox').selectOption('28');await tocar(botao('Passar para esta ficha',janela));await expect(cartao('Revisão, caso 32')).toContainText('Ficha 28');expect(servidor.dados.registos_diarios.m32.text).toBe('Revisão, caso 32');
  });

  /* ── Parte 4: caixas de texto ── */
  const experimentar=async(texto,onde)=>{
    const ferramentas=onde.locator('.box-tools',{has:texto}),ditar=ferramentas.locator('.box-mic'),tudo=botao('Selecionar tudo',ferramentas),apagar=botao('Apagar tudo',ferramentas),anular=botao('Anular',ferramentas),falar=(...p)=>page.evaluate(partes=>window.falar(...partes),p);
    await expect(ditar).toHaveAttribute('aria-label','Ditar');await expect(tudo).toBeHidden();await expect(apagar).toBeHidden();await expect(anular).toBeHidden();
    await texto.fill('Primeira linha\n');await expect(tudo).toBeVisible();await cabe();await grandes('.box-tools button');
    // Ditar junta ao que está escrito, sem mexer nas linhas nem repetir, e continua até se parar.
    await tocar(ditar);await expect(ditar).toHaveAttribute('aria-label','Parar de ditar');await falar('troca da','troca da torneira');await expect(texto).toHaveValue('Primeira linha\nTroca da torneira');await falar('no hall');await expect(texto).toHaveValue('Primeira linha\nTroca da torneira no hall');
    await tocar(ditar);await expect(ditar).toHaveAttribute('aria-label','Ditar');expect(await falar('fora')).toBe(false);
    await tocar(tudo);expect(await texto.evaluate(e=>e.value.slice(e.selectionStart,e.selectionEnd))).toBe('Primeira linha\nTroca da torneira no hall');
    await tocar(apagar);await expect(texto).toHaveValue('');await expect(tudo).toBeHidden();await expect(ditar).toBeVisible();await tocar(anular);await expect(texto).toHaveValue('Primeira linha\nTroca da torneira no hall');await expect(anular).toBeHidden();
    // Apagar a meio do ditado: o que ainda chega do microfone não volta a escrever.
    await tocar(ditar);await tocar(apagar);expect(await falar('tarde')).toBe(false);await expect(texto).toHaveValue('');await texto.fill('Outro texto');await tocar(anular);await expect(texto).toHaveValue('Primeira linha\nTroca da torneira no hall\nOutro texto');
    return {apagar,anular};
  };
  test('descrição do Diário: ditar, selecionar tudo, apagar tudo e anular',async({context})=>{
    await iniciar(context);await verDiario();await page.locator('#diaryFicha').selectOption('29');const {apagar,anular}=await experimentar(page.locator('#diaryText'),page.locator('.diary-form'));
    // Limpa só esta caixa, e «Anular» sai sozinho passados alguns segundos.
    await tocar(apagar);await expect(page.locator('#diaryFicha')).toHaveValue('29');await expect(anular).toBeVisible();await page.waitForTimeout(5000);await expect(anular).toBeVisible();await expect(anular).toBeHidden({timeout:6000});
    await tocar(page.locator('#micBtn'));await page.evaluate(()=>window.falar('lâmpada fundida'));await tocar(botao('GUARDAR REGISTO'));await expect.poll(()=>servidor.diario.map(r=>r.text)).toEqual(['Lâmpada fundida']);await expect(page.locator('#diaryText')).toHaveValue('');await expect(page.locator('#micBtn')).toHaveAttribute('aria-label','Ditar');
  });
  test('relatório da folha 44: as mesmas ações, e pergunta antes de gravar vazio',async({context})=>{
    await iniciar(context);await verDiario();await tocar(botao('📝 Preencher à mão'));await tocar(botao('Confirmar data'));await campo('ph').fill('7,4');const {apagar}=await experimentar(campo('reportItems'),formulario());
    await tocar(apagar);await expect(campo('ph')).toHaveValue('7,4');await tocar(botao('Confirmar e gravar'));await expect(page.locator('#confirmMsg')).toHaveText('O relatório está vazio. Gravar assim?');await tocar(botao('Cancelar',page.locator('#confirmOverlay')));await expect(campo('reportItems')).toBeFocused();expect(servidor.diario).toEqual([]);
    await tocar(botao('Confirmar e gravar'));await tocar(botao('Gravar assim'));await expect(formulario()).toHaveCount(0);await expect.poll(()=>servidor.diario.length).toBe(1);
    // Com o relatório escrito, não pergunta.
    await tocar(botao('✓ Folha de hoje gravada'));await tocar(formulario().locator('.box-mic'));await page.evaluate(()=>window.falar('ronda feita'));await tocar(botao('Confirmar e gravar'));await expect(formulario()).toHaveCount(0);await expect.poll(()=>servidor.diario[0].structuredData.reportItems).toEqual(['Ronda feita']);
  });
  test('sem microfone no navegador: «Ditar» continua à vista e explica',async({context})=>{
    await iniciar(context);await verDiario();await page.evaluate(()=>{window.SpeechRecognition=window.webkitSpeechRecognition=undefined;});await tocar(page.locator('#micBtn'));await expect(page.locator('.box-tools',{has:page.locator('#diaryText')}).locator('.text-status')).toContainText('não está disponível');
  });

  /* ── Parte 5: acertos ── */
  test('ligações: cada frase, escrita na descrição do Diário',async({context})=>{
    await iniciar(context);await verDiario();const lidas=[];
    for(const [texto] of frases){await page.locator('#diaryText').fill(texto);lidas.push([texto,await page.locator('#diaryLinks').evaluate(e=>[...e.querySelectorAll('.link-item')].map(i=>{const n=s=>[...i.querySelectorAll(s)].map(b=>b.textContent.match(/\d+/)[0]);return i.dataset.link==='claro'?n('.link-change').join('+'):i.dataset.link==='duvida'?'?'+n('.link-option').join(','):'-';}).join('|'))]);}
    expect(lidas).toEqual(frases);
  });
  test('visitas: perguntas ao Assistente',async({context})=>{
    await iniciar(context,acertos);const antes=structuredClone(servidor.dados.registos_diarios);await tocar(page.locator('#planAiHelper .ai-helper-toggle'));
    const limparPergunta=async alvo=>{if(await alvo.isVisible())await tocar(alvo);};
    for(const caso of perguntasAcertos)for(const pergunta of caso.p){
      await limparPergunta(page.locator('#planAiClearBtn'));await tocar(page.locator('#planAiInput'));await page.keyboard.type(pergunta);await tocar(page.locator('#planAiGenerateBtn'));
      const texto=await page.locator('#planAiResponse').innerText();expect({pergunta,falhas:avaliar(caso,{texto,qualidade:''}),texto:''}).toEqual({pergunta,falhas:[],texto:''});await cabe();
    }
    expect(servidor.dados.registos_diarios).toEqual(antes);
  });
});
