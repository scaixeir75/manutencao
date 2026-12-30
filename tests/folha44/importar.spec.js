// IMPORTAR-EMPRESAS-001 — ecrã «Importar folhas» com servidor simulado. Folhas inventadas; nunca se contacta o site nem o Firebase.
const {test,expect}=require('@playwright/test');
const {Servidor,preparar,abrirApp}=require('../sem-rede/servidor-simulado');
test.use({channel:process.env.PMP_PLAYWRIGHT_CHANNEL||(process.platform==='win32'?'msedge':undefined),trace:'off',serviceWorkers:'block',viewport:{width:390,height:844},locale:'pt-PT',timezoneId:'Europe/Lisbon'});
test.setTimeout(45000);
const HOJE='2026-12-22',AGORA=new Date(HOJE+'T10:00:00');
const folha=(data,valores={},extra={})=>({data,gasoleo:'3/4',valores:{ph:'7,2',aqs1:'60',...valores},marcas:{gerador:'OK',aqs1:'OK',bastidores:''},relatorio:['Ronda feita'],avisos:[],...extra});
const ficheiro=(...folhas)=>({name:'folhas.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({formato:'folha44-importar-v1',folhas}))});
const med=(section,item,type,value,extra={})=>({section,item,type,value,...extra});
const gravada=(date,ph,extra={})=>({text:'Preenchimento assistido da Rotina Diária',severity:'info',date,timestamp:HOJE+'T08:00:00.000Z',fichaId:'44',fichaNome:'Rotina Diária',structuredData:{templateId:'rotina-diaria-v1',source:'assisted_form',measurements:[med('generator','fuel','level','3/4'),med('water','ph','ph',ph,{unit:'pH'}),med('aqs','01','temperature',60,{unit:'°C'}),med('aqs','01','check',null,{status:'OK'})],checks:[{section:'generator',item:'unit',status:'OK'}],reportItems:['Ronda feita']},...extra});
let servidor,page;
async function iniciar(context,registos={}){
  servidor=new Servidor({registos_diarios:registos});await preparar(context,servidor);await context.clock.setFixedTime(AGORA);
  page=await abrirApp(context,servidor);await expect(page.locator('#syncText')).toHaveText('Sincronizado');
}
const acao=id=>page.locator(`[data-import-action="${id}"]`),item=data=>page.locator(`[data-import-sheet="${data}"]`),progresso=()=>page.locator('[data-import-progress]'),campo=id=>page.locator(`[data-assisted="${id}"]`),botao=id=>page.locator(`[data-assisted-action="${id}"]`),formulario=()=>page.locator('#assistedRoutineModal');
const abrir=async(...folhas)=>{if(!await page.locator('#folhaImportarBtn').isVisible())await page.evaluate(()=>openModal('44'));await page.locator('#folhaImportarBtn').click();await expect(page.locator('#folhaImportar')).toBeVisible();if(folhas.length)await page.locator('[data-import-file]').setInputFiles(ficheiro(...folhas));};
const estado=(data,texto)=>expect(item(data).locator('.folha-item-estado')).toHaveText(texto);
const gravarProntas=async()=>{await acao('save-all').click();await page.locator('#confirmOk').click();};
const valor=(r,s,i,t)=>r.structuredData.measurements.find(m=>m.section===s&&m.item===i&&m.type===t)?.value;
test.afterEach(()=>{expect(page.erros).toEqual([]);});

test('o botão só existe na Ficha 44, abrir o ficheiro não grava e um ficheiro errado explica o motivo',async({context})=>{
  await iniciar(context);await page.evaluate(()=>openModal('41'));await expect(page.locator('#folhaImportarBtn')).toBeHidden();await page.evaluate(()=>openModal('44'));
  await abrir(folha('2026-12-01'),folha('2026-12-02',{ph:'sete'}));await expect(page.locator('[data-import-errors]')).toContainText('Folha de 02/12/2026: pH: «sete» não é um valor válido');await expect(page.locator('[data-import-sheet]')).toHaveCount(0);await expect(acao('save-all')).toBeHidden();
  await page.locator('[data-import-file]').setInputFiles(ficheiro(folha('2026-12-01'),folha('2026-12-02')));await expect(page.locator('[data-import-errors]')).toBeHidden();await estado('2026-12-01','Pronta');await expect(acao('save-all')).toHaveText('Gravar as prontas (2)');
  expect(servidor.diario).toEqual([]);expect(servidor.pedidos).toEqual([]);await acao('close').click();await expect(page.locator('#folhaImportar')).toHaveCount(0);
});

test('gravar as prontas: pede confirmação, mostra o fim, deixa as outras e usa a data de cada folha',async({context})=>{
  await iniciar(context,{igual:gravada('2026-12-03',7.2),outra:gravada('2026-12-04',7.4)});
  await abrir(folha('2026-11-15',{cloroSegundo:'0,2'}),folha('2026-11-16',{cloroSegundo:'0,3'}),folha('2026-12-02',{},{avisos:['Confirmar o pH']}),folha('2026-12-03'),folha('2026-12-04'));
  await estado('2026-12-02','Com avisos');await estado('2026-12-03','Já existe, igual');await estado('2026-12-04','Já existe, diferente');await expect(item('2026-12-04')).toContainText('pH: 7,4 → 7,2');await expect(item('2026-12-02')).toContainText('Confirmar o pH');
  await acao('save-all').click();await expect(page.locator('#confirmMsg')).toContainText('2 folhas novas');await page.locator('#confirmCancel').click();expect(servidor.diario).toHaveLength(2);
  await gravarProntas();await expect(progresso()).toContainText('Gravadas: 2. Ignoradas: 3 (já existiam ou têm avisos). Falhadas: 0.');await estado('2026-11-15','Gravada');
  expect(servidor.diario).toHaveLength(4);const [a,b]=['2026-11-15','2026-11-16'].map(d=>servidor.diario.find(r=>r.date===d));
  expect([a.id,a.fichaId,a.severity,valor(a,'water','total','chlorine'),valor(a,'water','combined','chlorine')]).toEqual(['folha44_2026-11-15','44','info',.2,undefined]);expect(valor(b,'water','combined','chlorine')).toBe(.3);expect(valor(b,'water','total','chlorine')).toBeUndefined();
  expect(JSON.stringify(servidor.dados)).not.toContain('Confirmar o pH');expect(valor(servidor.diario.find(r=>r.id==='outra'),'water','ph','ph')).toBe(7.4);
  await expect.poll(()=>servidor.ficha('44').length).toBe(4);await expect(acao('save-all')).toBeHidden();
});

test('folha com avisos: só se grava aberta e confirmada; tudo se pode corrigir',async({context})=>{
  await iniciar(context);await abrir(folha('2026-12-02',{agua:'500'},{avisos:['Confirmar o pH'],marcas:{gerador:'NOK',_duvida:['gerador']}}));
  await expect(acao('save-all')).toBeHidden();await item('2026-12-02').click();await expect(page.locator('[data-assisted-notices]')).toContainText('Confirmar o pH');await expect(page.locator('.folha-foto')).toHaveCount(0);
  await expect(campo('date')).toHaveValue('2026-12-02');await expect(campo('water')).toHaveValue('500');await expect(campo('generator')).toHaveValue('3/4');await expect(campo('racksStatus').locator('option:checked')).toHaveText('Sem marca');await expect(campo('reportItems')).toHaveValue('Ronda feita');
  await botao('confirm').click();await expect(page.locator('[data-assisted-error]')).toContainText('Falta confirmar 1 valor');expect(servidor.diario).toEqual([]);
  await page.locator('[data-seen="gerador"]').click();await campo('ph').fill('7,6');await campo('reportItems').fill('Ronda feita\nFiltro limpo');await botao('confirm').click();await expect(formulario()).toHaveCount(0);await estado('2026-12-02','Gravada');
  const [r]=servidor.diario;expect(valor(r,'water','ph','ph')).toBe(7.6);expect(r.structuredData.reportItems).toEqual(['Ronda feita','Filtro limpo']);expect(r.structuredData.checks.find(c=>c.section==='generator').status).toBe('NOK');expect(JSON.stringify(r)).not.toContain('Confirmar o pH');
});

test('fechar uma folha sem mexer não pergunta nada; depois de mexer, pergunta',async({context})=>{
  await iniciar(context);await abrir(folha('2026-12-02'));await item('2026-12-02').click();await botao('cancel').click();await expect(formulario()).toHaveCount(0);
  await item('2026-12-02').click();await campo('ph').fill('8');await page.keyboard.press('Escape');await expect(page.locator('#confirmMsg')).toContainText('Fechar sem gravar');await page.locator('#confirmOk').click();await expect(formulario()).toHaveCount(0);await expect(page.locator('#folhaImportar')).toBeVisible();expect(servidor.diario).toEqual([]);
});

test('já existe e é diferente: mostra antigo → novo, o vazio não apaga e só atualiza se confirmar',async({context})=>{
  const antes=gravada('2026-12-04',7.4);antes.structuredData.measurements.push(med('counters','water','counter',900,{unit:'m3'}));await iniciar(context,{outra:antes});
  await abrir(folha('2026-12-04',{},{relatorio:['Filtro limpo']}));await item('2026-12-04').click();
  await expect(page.locator('[data-assisted-changes]')).toContainText('pH: 7,4 → 7,2');await expect(page.locator('[data-assisted-target]')).toContainText('fica o que já estava gravado: Água, linhas do relatório');expect(valor(servidor.diario[0],'water','ph','ph')).toBe(7.4);
  await botao('confirm').click();await expect(formulario()).toHaveCount(0);await estado('2026-12-04','Atualizada');
  expect(servidor.diario).toHaveLength(1);const [r]=servidor.diario;expect([r.id,valor(r,'water','ph','ph'),valor(r,'counters','water','counter'),r.structuredData.reportItems.join('|')]).toEqual(['outra',7.2,900,'Ronda feita|Filtro limpo']);expect(r.editedAt).toBeTruthy();
});

test('já existe e passou o prazo: diz que não pode ser alterada e não grava',async({context})=>{
  await iniciar(context,{velha:gravada('2026-12-04',7.4,{timestamp:'2026-12-04T09:00:00.000Z'})});await abrir(folha('2026-12-04'));
  await estado('2026-12-04','Já existe, diferente (bloqueada)');await expect(item('2026-12-04')).toContainText('passou o prazo de 7 dias');await expect(acao('save-all')).toBeHidden();
  await item('2026-12-04').click();await botao('confirm').click();await expect(page.locator('[data-assisted-error]')).toContainText('passou o prazo');expect(servidor.gravacoes.filter(g=>g.path.startsWith('registos_diarios'))).toEqual([]);expect(valor(servidor.diario[0],'water','ph','ph')).toBe(7.4);
});

test('dois toques e nova importação: nunca há duplicados',async({context})=>{
  await iniciar(context);const folhas=['01','02','03'].map(d=>folha('2026-12-'+d));await abrir(...folhas);
  await acao('save-all').dblclick();await page.locator('#confirmOk').dblclick();await expect(progresso()).toContainText('Gravadas: 3.');expect(servidor.diario).toHaveLength(3);
  await acao('close').click();await abrir(...folhas);for(const d of ['01','02','03'])await estado('2026-12-'+d,'Já existe, igual');await expect(acao('save-all')).toBeHidden();
  // Uma só folha, com dois toques em «Confirmar e gravar».
  await page.locator('[data-import-file]').setInputFiles(ficheiro(folha('2026-12-05')));await item('2026-12-05').click();await botao('confirm').dblclick();await expect(formulario()).toHaveCount(0);await estado('2026-12-05','Gravada');expect(servidor.diario).toHaveLength(4);
});

test('a rede cai a meio, com a resposta perdida: diz o que falta e continua sem repetir',async({context})=>{
  await iniciar(context,{antiga:gravada('2026-10-01',7)});const antes=structuredClone(servidor.dados.registos_diarios.antiga),folhas=['01','02','03'].map(d=>folha('2026-12-'+d));
  await abrir(...folhas);servidor.proximoCriar=['','cai-depois'];await gravarProntas();
  await expect(progresso()).toContainText('Gravadas: 1.',{timeout:15000});await expect(progresso()).toContainText('Falhadas: 1');await expect(progresso()).toContainText('Falta gravar');await estado('2026-12-02','Falhou');
  await acao('save-all').click();await expect(progresso()).toContainText('Sem rede');expect(await page.evaluate(()=>outboxItems.length)).toBe(0);
  await servidor.repor();await expect(page.locator('#syncText')).toHaveText('Sincronizado');await acao('close').click();
  await abrir(...folhas);await estado('2026-12-02','Já existe, igual');await gravarProntas();await expect(progresso()).toContainText('Gravadas: 1.');
  expect(servidor.diario.map(r=>r.date).sort()).toEqual(['2026-10-01','2026-12-01','2026-12-02','2026-12-03']);expect(servidor.dados.registos_diarios.antiga).toEqual(antes);
});

test('fechar a meio e parar: o que falta grava-se depois com o mesmo ficheiro',async({context})=>{
  await iniciar(context);const folhas=['01','02','03','04'].map(d=>folha('2026-12-'+d));await abrir(...folhas);
  let soltar;servidor.proximoCriar=['',{espera:new Promise(f=>soltar=f)}];await gravarProntas();await expect(progresso()).toContainText('A gravar 2 de 4');await expect(item('2026-12-03')).toBeDisabled();
  await acao('close').click();await expect(page.locator('#confirmMsg')).toContainText('Parar e fechar');await page.locator('#confirmOk').click();await expect(page.locator('#folhaImportar')).toHaveCount(0);soltar();
  await expect.poll(()=>servidor.diario.length).toBe(2);await page.waitForTimeout(400);expect(servidor.diario).toHaveLength(2);
  await abrir(...folhas);await estado('2026-12-02','Já existe, igual');await expect(acao('save-all')).toHaveText('Gravar as prontas (2)');
  servidor.proximoCriar=[{espera:new Promise(f=>soltar=f)}];await gravarProntas();await expect(progresso()).toContainText('A gravar 1 de 2');await expect(acao('save-all')).toHaveText('Parar');await acao('save-all').click();soltar();
  await expect(progresso()).toContainText('Parado. Gravadas: 1.');await gravarProntas();await expect(progresso()).toContainText('Gravadas: 1.');expect(servidor.diario).toHaveLength(4);
});

test('outro aparelho grava a mesma data a meio: não cria uma segunda folha',async({context})=>{
  await iniciar(context);await abrir(folha('2026-12-01'),folha('2026-12-02'));let soltar;servidor.proximoCriar=[{espera:new Promise(f=>soltar=f)}];await gravarProntas();await expect(progresso()).toContainText('A gravar 1 de 2');
  await servidor.outro('registos_diarios/doutro',gravada('2026-12-02',7.9));soltar();await expect(progresso()).toContainText('Gravadas: 1. Ignoradas: 1');
  expect(servidor.diario).toHaveLength(2);await estado('2026-12-02','Já existe, diferente');
});

test('o servidor recusa: a folha fica por gravar, sem passar para «Por enviar», e as outras seguem',async({context})=>{
  await iniciar(context);await abrir(folha('2026-12-01'),folha('2026-12-02'));servidor.proximoCriar=['recusa','recusa'];await gravarProntas();
  await expect(progresso()).toContainText('Gravadas: 1.');await expect(progresso()).toContainText('Falhadas: 1');await estado('2026-12-01','Falhou');expect(await page.evaluate(()=>outboxItems.length)).toBe(0);expect(servidor.diario.map(r=>r.date)).toEqual(['2026-12-02']);
});

test('sem rede não se importa; sair da sessão fecha tudo',async({context})=>{
  await iniciar(context);await abrir(folha('2026-12-01'));await servidor.cortar();await item('2026-12-01').click();await expect(progresso()).toContainText('Sem rede');await expect(formulario()).toHaveCount(0);await acao('close').click();
  await page.locator('#folhaImportarBtn').click();await expect.poll(()=>page.avisos.join()).toContain('só dá para importar');await expect(page.locator('#folhaImportar')).toHaveCount(0);
  await servidor.repor();await expect(page.locator('#syncText')).toHaveText('Sincronizado');await abrir(folha('2026-12-01'));await item('2026-12-01').click();await page.evaluate(()=>window.__sdk.entrar(null));await expect(page.locator('#folhaImportar,#assistedRoutineModal')).toHaveCount(0);expect(servidor.diario).toEqual([]);
});

test('contador que recua: assinalado nessa folha, confirmado à mão, e as seguintes ficam prontas',async({context})=>{
  await iniciar(context);await abrir(...[['01','1000'],['02','900'],['03','1020'],['04','1040']].map(([d,agua])=>folha('2026-12-'+d,{agua})));
  await estado('2026-12-02','Com avisos');await expect(item('2026-12-02')).toContainText('Água: O contador recua');for(const d of ['01','03','04'])await estado('2026-12-'+d,'Pronta');
  await item('2026-12-02').click();await botao('confirm').click();await expect(page.locator('[data-assisted-error]')).toContainText('Confirmo este contador');await page.locator('[data-seen="agua"]').click();await botao('confirm').click();await expect(formulario()).toHaveCount(0);
  for(const d of ['01','03','04'])await estado('2026-12-'+d,'Pronta');await gravarProntas();await expect(progresso()).toContainText('Gravadas: 3.');expect(servidor.diario).toHaveLength(4);
  await acao('close').click();await page.evaluate(()=>openAssistedRoutineForm('44'));await campo('water').fill('1300');await expect(page.locator('[data-line="agua"] .folha-aviso')).toBeHidden();
});

test('mudar a data de uma folha: pede confirmação, grava nessa data, e a nova importação avisa',async({context})=>{
  await iniciar(context);const f=folha('2026-12-01',{eletricidade:'1000',agua:'100',gas:'50'});await abrir(f);await item('2026-12-01').click();await campo('date').fill('2026-12-02');await botao('confirm').click();await expect(page.locator('[data-assisted-error]')).toContainText('Confirma primeiro a data');
  await botao('date').click();await botao('confirm').click();await expect(formulario()).toHaveCount(0);await expect(item('2026-12-01')).toContainText('Gravada com a data 02/12/2026');expect(servidor.diario.map(r=>[r.id,r.date])).toEqual([['folha44_2026-12-02','2026-12-02']]);
  await acao('close').click();await abrir(f);await estado('2026-12-01','Com avisos');await expect(item('2026-12-01')).toContainText('já gravada em 02/12/2026');
  // Se alguém mudar a data do registo, o ID da data antiga fica ocupado, mas a data fica livre.
  await servidor.outro('registos_diarios/folha44_2026-12-02',{...servidor.dados.registos_diarios['folha44_2026-12-02'],date:'2026-12-09'});
  await page.locator('[data-import-file]').setInputFiles(ficheiro(folha('2026-12-02')));await gravarProntas();await expect(progresso()).toContainText('Gravadas: 1.');expect(servidor.diario.map(r=>[r.id,r.date]).sort()).toEqual([['folha44_2026-12-02','2026-12-09'],['folha44_2026-12-02_2','2026-12-02']]);
});

test('no telemóvel estreito e no computador, nada sai para fora do ecrã',async({context})=>{
  await iniciar(context,{outra:gravada('2026-12-04',7.4)});await abrir(folha('2026-12-02',{},{avisos:['Confirmar o último algarismo do contador da água, que não se lê bem na folha']}),folha('2026-12-04'));
  for(const largura of [390,1100]){await page.setViewportSize({width:largura,height:844});const [w,c]=await page.locator('.folha-box').evaluate(e=>[e.scrollWidth,e.clientWidth]);expect(w).toBeLessThanOrEqual(c);await expect(acao('close')).toBeInViewport();}
});
