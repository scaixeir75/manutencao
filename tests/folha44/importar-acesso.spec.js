// IMPORTAR-ACESSO-001 — chegar à importação como uma pessoa chega: só com toques no que está à vista, sem chamar funções da app.
// Servidor simulado e folhas inventadas; nunca se contacta o site nem o Firebase.
const {test,expect}=require('@playwright/test');
const {Servidor,preparar,abrirApp}=require('../sem-rede/servidor-simulado');
test.use({channel:process.env.PMP_PLAYWRIGHT_CHANNEL||(process.platform==='win32'?'msedge':undefined),trace:'off',serviceWorkers:'block',locale:'pt-PT',timezoneId:'Europe/Lisbon'});
test.setTimeout(45000);
const folha=(data,avisos=[])=>({data,gasoleo:'3/4',valores:{ph:'7,2'},marcas:{gerador:'OK'},relatorio:['Ronda feita'],avisos});
const ficheiro={name:'folhas.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({formato:'folha44-importar-v1',folhas:[folha('2026-12-01'),folha('2026-12-02'),folha('2026-12-03',['Confirmar o pH'])]}))};
const antigo={text:'Filtro limpo',severity:'info',date:'2026-12-10',timestamp:'2026-12-10T09:00:00.000Z'};

for(const [nome,ecra] of [['390 px, com o dedo',{viewport:{width:390,height:844},hasTouch:true,isMobile:true}],['1366 px, com o rato',{viewport:{width:1366,height:768}}]])test.describe(nome,()=>{
  test.use(ecra);
  let servidor,page;
  const tocar=alvo=>ecra.hasTouch?alvo.tap():alvo.click(),botao=nome=>page.getByRole('button',{name:nome,exact:true});
  const abrirPainel=async()=>{await tocar(botao('Abrir Assistente IA'));await expect(page.getByRole('dialog').filter({has:page.locator('#diaryOcrSimulateBtn')})).toBeVisible();};
  test.beforeEach(async({context})=>{
    servidor=new Servidor({registos_diarios:{antigo}});await preparar(context,servidor);await context.clock.setFixedTime(new Date('2026-12-22T10:00:00'));
    page=await abrirApp(context,servidor);await expect(page.locator('#syncText')).toHaveText('Sincronizado');await tocar(botao('REGISTOS DIÁRIOS'));
  });
  test.afterEach(()=>{expect(page.erros).toEqual([]);});

  test('Registos Diários → ✨ → «Importar folhas» → ficheiro → gravar → fechar, e a app continua a funcionar',async()=>{
    await abrirPainel();const importar=botao('Importar folhas');await importar.scrollIntoViewIfNeeded();await expect(importar).toBeInViewport({ratio:1});
    const [a,b,painel]=await Promise.all([page.locator('#diaryOcrSimulateBtn').boundingBox(),importar.boundingBox(),page.locator('#diaryOcrSimulateBtn').locator('..').boundingBox()]);
    expect(b.x+b.width).toBeLessThanOrEqual(painel.x+painel.width+1);expect(Math.abs(b.y-a.y)).toBeLessThanOrEqual(a.height+12); // ao lado, ou na linha seguinte se não couber
    await tocar(importar);const janela=page.getByRole('dialog',{name:'Importar folhas 44'});await expect(janela).toBeVisible();
    const [escolha]=await Promise.all([page.waitForEvent('filechooser'),tocar(botao('Escolher ficheiro'))]);await escolha.setFiles(ficheiro);
    await tocar(botao('Gravar as prontas (2)'));await tocar(page.locator('#confirmOk'));await expect(janela).toContainText('Gravadas: 2. Ignoradas: 1');
    await tocar(janela.getByRole('button',{name:/03\/12\/2026/}));await tocar(botao('Confirmar e gravar'));await expect(janela.getByRole('button',{name:/03\/12\/2026/})).toContainText('Gravada');
    expect(servidor.diario.map(r=>r.date).sort()).toEqual(['2026-12-01','2026-12-02','2026-12-03','2026-12-10']);expect(servidor.dados.registos_diarios.antigo).toEqual(antigo);
    await tocar(janela.getByRole('button',{name:'Fechar'}));await expect(page.getByRole('dialog')).toHaveCount(0);
    // Nada ficou preso: a página desliza, os botões respondem e guarda-se um registo normal.
    expect(await page.evaluate(()=>getComputedStyle(document.body).overflowY)).not.toBe('hidden');await expect(page.locator('.ai-helper.is-open,.confirm-overlay.open,.overlay.open')).toHaveCount(0);
    await page.locator('#diaryText').fill('Lâmpada trocada');await tocar(botao('GUARDAR REGISTO'));await expect.poll(()=>servidor.diario.filter(r=>r.text==='Lâmpada trocada').length).toBe(1);
    await tocar(botao('PLANO SEMANAL'));await expect(page.locator('#diaryView')).toBeHidden();await tocar(botao('REGISTOS DIÁRIOS'));
    await abrirPainel();await tocar(botao('Importar folhas'));await expect(janela).toBeVisible();await tocar(janela.getByRole('button',{name:'Fechar'}));await expect(janela).toHaveCount(0);
  });

  test('«Folha 44: fotografar ou preencher» continua a abrir a folha e a gravar',async()=>{
    await abrirPainel();await tocar(botao('Folha 44: fotografar ou preencher'));const formulario=page.locator('#assistedRoutineModal');await expect(formulario).toBeVisible();await expect(page.locator('.folha-foto')).toHaveCount(1);await expect(page.locator('#folhaImportar')).toHaveCount(0);
    await tocar(page.locator('[data-assisted-action="date"]'));await page.locator('[data-assisted="ph"]').fill('7,4');await tocar(botao('Confirmar e gravar'));await tocar(botao('Gravar assim'));await expect(formulario).toHaveCount(0);
    await expect.poll(()=>servidor.diario.filter(r=>r.fichaId==='44').map(r=>r.date)).toEqual(['2026-12-22']);
  });
});

test('sem rede: diz que é preciso ligação e não abre nada',async({context})=>{
  const servidor=new Servidor({registos_diarios:{antigo}});await preparar(context,servidor);await context.clock.setFixedTime(new Date('2026-12-22T10:00:00'));const page=await abrirApp(context,servidor);
  await expect(page.locator('#syncText')).toHaveText('Sincronizado');await page.getByRole('button',{name:'REGISTOS DIÁRIOS'}).click();await servidor.cortar();await context.setOffline(true);await expect(page.locator('#syncText')).toHaveText('Sem rede');
  await page.getByRole('button',{name:'Abrir Assistente IA'}).click();await page.getByRole('button',{name:'Importar folhas',exact:true}).click();
  await expect.poll(()=>page.avisos).toEqual(['Sem rede: só dá para importar quando houver ligação.']);await expect(page.getByRole('dialog')).toHaveCount(0);expect(page.erros).toEqual([]);
});
