// FOTO-FOLHA-001 — ecrã da folha 44 com leitor simulado e servidor simulado. Valores inventados; nunca se contacta o site nem o Firebase.
const {test,expect}=require('@playwright/test');
const {Servidor,preparar,abrirApp,confirmarFolha}=require('../sem-rede/servidor-simulado');
const {leitorSimulado,fotografia}=require('./leitor-simulado');
test.use({channel:process.env.PMP_PLAYWRIGHT_CHANNEL||(process.platform==='win32'?'msedge':undefined),trace:'off',serviceWorkers:'block',viewport:{width:390,height:844},locale:'pt-PT',timezoneId:'Europe/Lisbon'});
test.setTimeout(45000);
const HOJE='2026-12-22',AGORA=new Date(HOJE+'T10:00:00');
const CERTA={eletricidade:'1033100',agua:'20561',gas:'31900',aqs1:'60',vacuo:'-720',cloroLivre:'0,59',cloroSegundo:'0,06',ph:'7,49'};
const med=(section,item,type,value,extra={})=>({section,item,type,value,...extra});
const folha=(date,measurements,extra={})=>({text:'Preenchimento assistido da Rotina Diária',severity:'info',date,timestamp:date+'T09:00:00.000Z',fichaId:'44',fichaNome:'Rotina Diária',structuredData:{templateId:'rotina-diaria-v1',source:'assisted_form',measurements,checks:[{section:'generator',item:'unit',status:'NOK'}],reportItems:['Texto antigo']},...extra});
const contadores=(e,a,g)=>[med('counters','electricity','counter',e,{unit:'kWh'}),med('counters','water','counter',a,{unit:'m3'}),med('counters','gas','counter',g,{unit:'m3'})];

let servidor,page;
async function iniciar(context,registos={},leitura={campos:CERTA},opcoes){
  servidor=new Servidor({registos_diarios:registos});servidor.leitor=leitorSimulado(leitura,opcoes);
  await preparar(context,servidor);
  await context.addInitScript(()=>{window.pedidos=[];window.terminados=0;const W=Worker;window.Worker=class extends W{postMessage(m){window.pedidos.push({largura:m.imagem.width,altura:m.imagem.height,anterior:m.anterior});super.postMessage(m);}terminate(){window.terminados++;super.terminate();}};});
  await context.clock.setFixedTime(AGORA);page=await abrirApp(context,servidor);
  await expect(page.locator('#syncText')).toHaveText('Sincronizado');
  return page;
}
const campo=id=>page.locator(`[data-assisted="${id}"]`),botao=id=>page.locator(`[data-assisted-action="${id}"]`),linha=id=>page.locator(`[data-line="${id}"]`),erro=()=>page.locator('[data-assisted-error]'),nota=()=>page.locator('[data-assisted-reading]'),janela=()=>page.locator('#assistedRoutineModal');
const abrir=async(foto=true)=>{if(!await page.locator('#folhaFotoBtn').isVisible())await page.evaluate(()=>openModal('44'));await page.locator(foto?'#folhaFotoBtn':'#photoAiOpenBtn').click();await expect(janela()).toBeVisible();};
const fotografar=(f=fotografia())=>page.locator('[data-assisted-photo]').setInputFiles(f);
const lida=()=>expect(nota()).toContainText('Folha lida');
const gravar=async()=>{await confirmarFolha(page);await expect(janela()).toHaveCount(0);};
const valor=(r,s,i,t)=>r.structuredData.measurements.find(m=>m.section===s&&m.item===i&&m.type===t)?.value;
const estado=(r,s,i)=>r.structuredData.checks.find(c=>c.section===s&&c.item===i)?.status;
test.afterEach(()=>{expect(page.erros).toEqual([]);});

test('fotografar, conferir, corrigir e gravar: certo, duvidoso, corrigido, NOK, sem marca e traço',async({context})=>{
  await iniciar(context,{},{campos:{...CERTA,ph:{valor:'9,49',duvida:true,motivos:['valor-fora-do-habitual']},gas:{valor:'',duvida:true,motivos:['sem-leitura']}},marcas:{gerador:'NOK',agua:'OK',lava2:'OK',caldeiras:'OK',_duvida:['caldeiras']}});
  await abrir();await expect(campo('date')).toHaveValue(HOJE);await fotografar();await lida();
  // Dúvidas primeiro, com o motivo; os outros também mostram o recorte.
  await expect(page.locator('[data-assisted-doubts] [data-line]')).toHaveCount(3);await expect(linha('ph')).toContainText('fora dos valores habituais');await expect(linha('gas')).toContainText('Não consegui ler');await expect(linha('caldeiras')).toContainText('OK e NOK');
  await expect(linha('agua').locator('canvas')).toBeVisible();await expect(campo('water')).toHaveValue('20561');
  await expect(page.locator('[data-assisted-nok]')).toContainText('Grupo Gerador');await expect(linha('gerador')).toHaveClass(/nok/);
  await expect(campo('racksStatus')).toHaveValue('Não registado');await expect(campo('racksStatus').locator('option:checked')).toHaveText('Sem marca');
  await expect(campo('dish2Status')).toHaveValue('Não registado');await expect(campo('generator')).toHaveValue('Não registado');
  // Sem data confirmada ou com dúvidas por ver, não grava.
  await confirmarFolha(page);await expect(erro()).toContainText('Confirma primeiro a data');await expect(erro()).toBeInViewport();await botao('date').click();
  await confirmarFolha(page);await expect(erro()).toContainText('Falta confirmar 3 valores');await expect(erro()).toBeInViewport();expect(servidor.diario).toEqual([]);
  await campo('ph').fill('7,49');await linha('gas').locator('[data-seen]').click();await linha('caldeiras').locator('[data-seen]').click();
  await campo('generator').selectOption('3/4');await campo('reportItems').fill('Lâmpada trocada\nFiltro limpo');await gravar();
  await expect.poll(()=>servidor.diario.length).toBe(1);const [r]=servidor.diario;
  expect(r).toMatchObject({date:HOJE,fichaId:'44'});expect(valor(r,'water','ph','ph')).toBe(7.49);expect(valor(r,'counters','water','counter')).toBe(20561);expect(valor(r,'vacuum','central','pressure')).toBe(-720);
  expect(valor(r,'counters','gas','counter')).toBeUndefined();expect(valor(r,'generator','fuel','level')).toBe('3/4');expect(estado(r,'generator','unit')).toBe('NOK');expect(estado(r,'racks','it')).toBe('Não registado');
  expect(r.structuredData.reportItems).toEqual(['Lâmpada trocada','Filtro limpo']);expect(r.photos).toBeUndefined();expect(JSON.stringify(servidor.dados)).not.toMatch(/data:image|blob:|folha\.bmp/);
  await expect.poll(()=>servidor.ficha('44').length).toBe(1);
});

test('logótipo: a fotografia nunca aparece no ecrã, nem com a folha encontrada nem sem ela',async({context})=>{
  await iniciar(context);await page.evaluate(()=>{window.urls=0;const c=URL.createObjectURL.bind(URL);URL.createObjectURL=b=>{window.urls++;return c(b);};});
  await abrir();await fotografar();await lida();await expect(janela().locator('img')).toHaveCount(0);
  await expect(page.locator('[data-assisted-table]')).toBeHidden();expect(await page.evaluate(()=>window.urls)).toBe(0);
  const tamanhos=await janela().locator('canvas').evaluateAll(l=>l.map(c=>[c.width,c.height]));expect(tamanhos.every(([w,h])=>w===0&&h===0||w===60&&h===20)).toBe(true);
  await botao('cancel').click();await page.locator('#confirmOk').click();await expect(janela()).toHaveCount(0);await expect(page.locator('canvas:visible')).toHaveCount(0);
});

for(const [recusa,texto] of [['nao-encontrada','Não encontrei a folha. Tira outra fotografia com a folha toda visível.'],['desfocada','A fotografia está tremida. Tira outra.']])test('fotografia rejeitada ('+recusa+'): explica e deixa preencher à mão',async({context})=>{
  await iniciar(context,{},{erro:recusa});await abrir();await fotografar();await expect(nota()).toContainText(texto);await expect(page.locator('.folha-ver')).toBeHidden();
  await campo('ph').fill('7,1');await botao('date').click();await gravar();expect(valor(servidor.diario[0],'water','ph','ph')).toBe(7.1);
});

test('leitor que não carrega: a app e o preenchimento à mão continuam',async({context})=>{
  await iniciar(context);servidor.leitor='';await abrir();await fotografar();await expect(nota()).toContainText('Não consegui carregar o leitor');
  await campo('aqs1').fill('61');await botao('date').click();await gravar();expect(servidor.diario).toHaveLength(1);
});

test('cancelar a leitura: o ecrã fica livre e nada chega depois',async({context})=>{
  await iniciar(context,{},{campos:CERTA},{espera:1200});await abrir();await campo('aqs2').fill('58');await fotografar();await expect(nota()).toContainText('A ler a folha…');
  await campo('aqs3').fill('57');await botao('stop').click();await expect(nota()).toContainText('Leitura cancelada');expect(await page.evaluate(()=>window.terminados)).toBe(1);
  await page.waitForTimeout(1500);await expect(campo('water')).toHaveValue('');await expect(campo('aqs2')).toHaveValue('58');await expect(campo('aqs3')).toHaveValue('57');
});

test('o que escrevi não é trocado pela leitura; uma segunda fotografia substitui a primeira',async({context})=>{
  await iniciar(context);await abrir();await campo('ph').fill('6,8');await fotografar();await lida();await expect(campo('ph')).toHaveValue('6,8');await expect(campo('water')).toHaveValue('20561');
  servidor.leitor=leitorSimulado({campos:{...CERTA,agua:'20999'}});await fotografar();await expect(campo('water')).toHaveValue('20999');await expect(campo('ph')).toHaveValue('6,8');
});

test('mudar a data: contadores anteriores, avisos, nova leitura e campo do cloro',async({context})=>{
  await iniciar(context,{a:folha('2026-11-10',contadores(1000000,19000,30000)),b:folha('2026-12-20',contadores(1032000,20540,31850)),t:{text:'Água 99999',severity:'info',date:'2026-12-21',timestamp:'2026-12-21T09:00:00.000Z',fichaId:'44'}});
  await abrir();await fotografar();await lida();await botao('date').click();
  expect(await page.evaluate(()=>window.pedidos.at(-1).anterior)).toEqual({dias:2,eletricidade:1032000,agua:20540,gas:31850});
  await expect(linha('cloroSegundo')).toContainText('CL Combinado');await expect(page.locator('[data-assisted-doubts]')).toBeHidden();
  await campo('date').fill('2026-11-15');await expect(botao('date')).toBeVisible();await expect(linha('cloroSegundo')).toContainText('CL Total');
  await expect.poll(()=>page.evaluate(()=>window.pedidos.at(-1).anterior)).toEqual({dias:5,eletricidade:1000000,agua:19000,gas:30000});await lida();
  await expect(linha('agua')).toContainText('Subiu 1561');
  await confirmarFolha(page);await expect(erro()).toContainText('Confirma primeiro a data');
});

test('cloro: 15/11/2026 grava Total e 16/11/2026 grava Combinado',async({context})=>{
  await iniciar(context);
  for(const [data,item,outro] of [['2026-11-15','total','combined'],['2026-11-16','combined','total']]){
    await abrir(false);await campo('date').fill(data);await botao('date').click();await campo('secondCl').fill('0,2');await gravar();
    const r=servidor.diario.find(x=>x.date===data);expect(valor(r,'water',item,'chlorine')).toBe(.2);expect(valor(r,'water',outro,'chlorine')).toBeUndefined();
  }
});

test('contador que recua ou salta: avisa, volta a verificar ao corrigir e só grava depois de confirmado',async({context})=>{
  await iniciar(context,{b:folha('2026-12-20',contadores(1032000,20540,31850))},{campos:{...CERTA,agua:'20040',gas:'39900'}});
  await abrir();await fotografar();await lida();await botao('date').click();
  await expect(linha('agua')).toContainText('O contador recua');await expect(linha('gas')).toContainText('mais do que o normal para 2 dias');
  await campo('water').fill('20561');await expect(linha('agua').locator('.folha-aviso')).toBeHidden();
  await campo('water').fill('30000');await expect(linha('agua')).toContainText('mais do que o normal');await linha('agua').locator('[data-seen]').click();await campo('water').fill('30001');
  await linha('gas').locator('[data-seen]').click();await confirmarFolha(page);await expect(erro()).toContainText('Falta confirmar 1 valor');
  await linha('agua').locator('[data-seen]').click();await gravar();expect(valor(servidor.diario.find(r=>r.date===HOJE),'counters','water','counter')).toBe(30001);
});

test('mesma data: atualiza o registo, mostra o que muda e conserva o que o leitor não leu',async({context})=>{
  const antigo=folha(HOJE,[...contadores(1033100,20555,31900),med('aqs','02','temperature',59,{unit:'°C'}),med('water','ph','ph',7.1)],{text:'Texto meu',origin:'fica'});
  await iniciar(context,{x:antigo},{campos:{...CERTA,ph:''}});await abrir();await expect(page.locator('[data-assisted-target]')).toContainText('Já há uma folha gravada em 22/12/2026');
  await fotografar();await lida();await botao('date').click();await expect(campo('ph')).toHaveValue('7,1');await expect(campo('aqs2')).toHaveValue('59');
  await expect(page.locator('[data-change="water"]')).toHaveText('Água: 20555 → 20561');await expect(page.locator('[data-change="ph"]')).toHaveCount(0);
  await gravar();expect(servidor.diario).toHaveLength(1);const [r]=servidor.diario;
  expect(r).toMatchObject({id:'x',text:'Texto meu',origin:'fica'});expect(r.editedAt).toBeTruthy();expect(valor(r,'water','ph','ph')).toBe(7.1);expect(valor(r,'aqs','02','temperature')).toBe(59);expect(valor(r,'counters','water','counter')).toBe(20561);
  expect(estado(r,'generator','unit')).toBe('NOK');expect(r.structuredData.reportItems).toEqual(['Texto antigo']);
});

test('dois registos na mesma data: pergunta qual; prazo de 1 mês respeitado',async({context})=>{
  await iniciar(context,{x:folha(HOJE,contadores(1033100,20555,31900)),y:folha(HOJE,contadores(1033100,20556,31900),{timestamp:HOJE+'T09:30:00.000Z'}),velho:folha('2026-11-20',contadores(1020000,20300,31000))});
  await abrir(false);await botao('date').click();await campo('ph').fill('7,3');await confirmarFolha(page);await expect(erro()).toContainText('Escolhe qual');
  await page.locator('[data-assisted-choose]').selectOption('y');await gravar();expect(servidor.diario).toHaveLength(3);
  expect(valor(servidor.diario.find(r=>r.id==='y'),'water','ph','ph')).toBe(7.3);expect(valor(servidor.diario.find(r=>r.id==='x'),'water','ph','ph')).toBeUndefined();
  await abrir(false);await campo('date').fill('2026-11-20');await expect(page.locator('[data-assisted-target]')).toContainText('prazo de 1 mês');await botao('date').click();await campo('ph').fill('7');await confirmarFolha(page);await expect(erro()).toContainText('prazo de 1 mês');
});

test('dois toques e repetição depois de falhar: um só registo e nada se perde',async({context})=>{
  await iniciar(context);await abrir(false);await botao('date').click();await campo('ph').fill('7,2');servidor.proximo.push('recusa','recusa');
  await confirmarFolha(page);await expect(erro()).toContainText('continua neste ecrã');await expect(campo('ph')).toHaveValue('7,2');
  await page.evaluate(()=>{const b=document.querySelector('[data-assisted-action="confirm"]');b.click();b.click();});await page.getByRole('button',{name:'Gravar assim'}).click();await expect(janela()).toHaveCount(0);
  await expect.poll(()=>servidor.diario.length).toBe(1);await expect(page.locator('#syncText')).toHaveText('Sincronizado');expect(servidor.diario).toHaveLength(1);
});

test('sem rede: lê, grava no telemóvel e segue uma só vez quando a rede volta',async({context})=>{
  await iniciar(context);await servidor.cortar();await abrir();await fotografar();await lida();await botao('date').click();await gravar();
  await expect(page.locator('#syncText')).toContainText('1 por enviar');expect(servidor.diario).toEqual([]);
  // A mesma data não cria uma segunda folha enquanto a primeira espera.
  await abrir(false);await botao('date').click();await campo('ph').fill('7');await confirmarFolha(page);await expect(erro()).toContainText('por enviar neste telemóvel');await botao('cancel').click();await page.locator('#confirmOk').click();
  await servidor.repor();await expect.poll(()=>servidor.diario.length).toBe(1);await expect(page.locator('#syncText')).toHaveText('Sincronizado');expect(valor(servidor.diario[0],'counters','water','counter')).toBe(20561);
});

test('sem rede e outro aparelho gravou a mesma data: não duplica, compara e atualiza',async({context})=>{
  await iniciar(context);await servidor.cortar();await abrir();await fotografar();await lida();await botao('date').click();await gravar();
  servidor.escrever('registos_diarios/outro',folha(HOJE,[...contadores(1033100,20550,31900),med('aqs','02','temperature',59,{unit:'°C'})]));await servidor.repor();
  await expect(page.locator('#syncText')).toContainText('recusado');expect(servidor.diario).toHaveLength(1);
  await page.evaluate(()=>{closeModal();switchView('diary');});
  const cartao=page.locator('#outboxList .outbox-item');await expect(cartao).toContainText('JÁ EXISTE');await expect(cartao).toContainText('Água: 20561');
  await cartao.getByRole('button',{name:'Comparar e atualizar'}).click();await expect(page.locator('[data-change="water"]')).toHaveText('Água: 20550 → 20561');
  await botao('date').click();await gravar();await expect(page.locator('#outboxList .outbox-item')).toHaveCount(0);
  expect(servidor.diario).toHaveLength(1);expect(valor(servidor.diario[0],'counters','water','counter')).toBe(20561);expect(valor(servidor.diario[0],'aqs','02','temperature')).toBe(59);await expect(page.locator('#syncText')).toHaveText('Sincronizado');
});

test('sem rede com um registo já existente: diz que precisa de rede e não perde nada',async({context})=>{
  await iniciar(context,{x:folha(HOJE,contadores(1033100,20555,31900))});await servidor.cortar();await abrir(false);await botao('date').click();await campo('ph').fill('7,3');
  await confirmarFolha(page);await expect(erro()).toContainText('só dá para a atualizar com ligação');await expect(campo('ph')).toHaveValue('7,3');await servidor.repor();await gravar();expect(servidor.diario).toHaveLength(1);
});

test('fotografia grande (mais de 8 MB) é reduzida a 2200 px e a orientação do telemóvel é corrigida',async({context})=>{
  await iniciar(context);await abrir();const grande=fotografia(2600,1300);expect(grande.buffer.length).toBeGreaterThan(8*1024*1024);
  await fotografar(grande);await lida();expect(await page.evaluate(()=>{const p=window.pedidos.at(-1);return [p.largura,p.altura];})).toEqual([2200,1100]);
  const jpeg=Buffer.from(await page.evaluate(()=>{const c=document.createElement('canvas');c.width=120;c.height=70;c.getContext('2d').fillRect(0,0,9,9);return c.toDataURL('image/jpeg').split(',')[1];}),'base64');
  const exif=Buffer.from('ffe1002245786966000049492a00080000000100120103000100000006000000000000000000','hex').subarray(0,36);
  await fotografar({name:'deitada.jpg',mimeType:'image/jpeg',buffer:Buffer.concat([jpeg.subarray(0,2),exif,jpeg.subarray(2)])});
  await expect.poll(()=>page.evaluate(()=>{const p=window.pedidos.at(-1);return [p.largura,p.altura];})).toEqual([70,120]);
});

test('editar uma folha gravada pelo Diário: data fixa e só muda o que mudei',async({context})=>{
  const antigo=folha('2026-12-20',[...contadores(1032000,20540,31850),med('water','total','chlorine',.2)]);await iniciar(context,{x:antigo});
  await page.evaluate(()=>switchView('diary'));await page.locator('#diaryHistoryToggle').click();await page.getByRole('button',{name:'Dados da folha'}).click();
  await expect(campo('date')).toBeDisabled();await campo('aqs1').fill('60');await gravar();
  const depois=servidor.diario[0];expect(valor(depois,'water','total','chlorine')).toBe(.2);expect(valor(depois,'aqs','01','temperature')).toBe(60);expect(valor(depois,'counters','water','counter')).toBe(20540);
});

test('ecrã de telemóvel: nada sai da largura e o botão de gravar está sempre à vista',async({context})=>{
  await iniciar(context,{},{campos:{...CERTA,ph:{valor:'9,49',duvida:true,motivos:['valor-fora-do-habitual']}},marcas:{gerador:'NOK'}});
  for(const width of [320,390]){await page.setViewportSize({width,height:740});await abrir();await fotografar();await lida();
    expect(await page.locator('.folha-box').evaluate(e=>e.scrollWidth<=e.clientWidth)).toBe(true);await expect(botao('confirm')).toBeInViewport();
    expect(await janela().locator('.folha-valores input:visible').evaluateAll(l=>l.filter(e=>e.scrollWidth>e.clientWidth).map(e=>e.dataset.assisted))).toEqual([]); // nenhum número cortado
    expect(await janela().locator('input:visible,select:visible,button:visible').evaluateAll(l=>l.filter(e=>{const r=e.getBoundingClientRect();return r.left<0||r.right>innerWidth||r.height<44||r.width<44;}).map(e=>e.outerHTML.slice(0,90)))).toEqual([]);
    await botao('cancel').click();await page.locator('#confirmOk').click();await expect(janela()).toHaveCount(0);}
});
