// ANOS-001, parte 1, e ANOS-002 — os anos no Plano Semanal. Só registos inventados (dados.js).
const {test}=require('@playwright/test');
const {pequenos,diario}=require('./dados');
const {LARGURAS,CANAL,iniciar,tocar,anos,ano,semFaixa,aVer,passar,expect}=require('./apoio');
test.use(CANAL);
const SO26={registos_diarios:{a26:pequenos.registos_diarios.a26},registos_fichas:{}};
const rotulo=page=>page.locator('#wlabel').textContent(),fichas=page=>page.locator('#tasks .task').count();
const abrirFicha=async(page,nome)=>tocar(page.locator('#tasks .task',{hasText:nome})),ponto=(page,w)=>page.locator(`.dot[data-w="${w}"],.dot53[data-w="${w}"]`);
// O plano à vista é mesmo o desse ano e dessa semana, sem tocar em «Consultar».
const fichasDe=async(page,n,w)=>{const nomes=await page.evaluate(([y,s])=>(PLANS[y].schedule[s]||[]).map(f=>'FICHA Nº '+f).sort(),[n,w]);expect((await page.locator('#tasks .ficha').allTextContents()).sort()).toEqual(nomes);return nomes.length;};
const MESES=[[2026,4],[2027,5]]; // semanas de janeiro em cada plano

for(const {nome,...ecra} of LARGURAS)test.describe(nome,()=>{
  test.use(ecra);

  test('abre no ano civil de hoje em cada data da passagem de ano, e «Semana Actual» também',async({context})=>{
    const {page}=await iniciar(context,SO26,'2026-12-31T10:00:00');
    for(const [quando,n,w] of [['2026-12-31T10:00:00',2026,53],['2027-01-01T00:00:30',2027,1],['2027-01-03T23:30:00',2027,1],['2027-01-04T08:00:00',2027,1],['2027-12-31T23:30:00',2027,52],['2028-01-01T00:00:30',2028,1],['2028-01-03T08:00:00',2028,1],['2029-12-31T08:00:00',2030,1],['2030-01-01T08:00:00',2030,1]]){
      await page.clock.setSystemTime(new Date(quando));await page.reload();await expect(page.locator('#syncText')).toHaveText('Sincronizado');await aVer(page,n,w,quando);
      if(n<2028)await fichasDe(page,n,w);else await expect(page.locator('#yearView'),quando).toContainText('Não há plano deste ano na app.');
      // Ir a outro ano e voltar pelo botão do ano deixa na semana atual; «Semana Actual» também, a partir de qualquer ano.
      const outro=n===2026?2027:2026;await tocar(ano(page,outro));await semFaixa(page,quando);await tocar(ano(page,n));await aVer(page,n,w,quando);
      await tocar(ano(page,outro));await tocar(ponto(page,20));await aVer(page,outro,20,quando);await tocar(page.locator('#hoje'));await aVer(page,n,w,quando);
    }
    // Em 2030 não há plano nem registos: diz-se, e os outros anos continuam à mão.
    await expect(page.locator('#yearView')).toContainText('Também ainda não há registos de 2030.');expect(await anos(page)).toEqual(['2026','2027','2030']);
    expect(page.erros).toEqual([]);
  });

  test('nos primeiros dias de janeiro o registo fica com a data e a semana de sempre',async({context})=>{
    const {page,servidor}=await iniciar(context,pequenos,'2027-01-02T10:00:00');await aVer(page,2027,1);
    await abrirFicha(page,'FICHA Nº 22');await expect(page.locator('#fData')).toHaveValue('2027-01-02');await expect(page.locator('#fichaYearNote')).toBeHidden();
    await page.locator('#fObs').fill('Extintores vistos no sábado');await tocar(page.locator('#logForm .savebtn'));
    await expect.poll(()=>servidor.ficha(22).filter(r=>r.note==='Extintores vistos no sábado').map(r=>[r.date,r.week])).toEqual([['2027-01-02',52]]);
    await expect(page.locator('#logList .logentry',{hasText:'Extintores vistos no sábado'}).locator('.lw').first()).toHaveText('Semana 53');await tocar(page.locator('#mClose'));
    // No calendário conta para a semana 53 de 2026, não para a semana 1 de 2027.
    await tocar(ponto(page,10));await expect(ponto(page,1)).not.toHaveClass(/has-log/);await tocar(ano(page,2026));await aVer(page,2026,10);await expect(ponto(page,53)).toHaveClass(/has-log/);
    // A partir de 2026, o registo de hoje avisa: 2026 já é outro ano.
    await abrirFicha(page,'FICHA Nº 22');await expect(page.locator('#fichaYearNote')).toHaveText('⚠️ Estás a ver 2026, mas este registo fica com a data de hoje, 02/01/2027. Se for de 2026, muda a data.');
    expect(page.erros).toEqual([]);
  });

  test('ao mudar de ano: semana 1 no futuro, a mesma no passado, a atual no corrente, e as fichas logo à vista',async({context})=>{
    const {page}=await iniciar(context,pequenos,'2026-06-10T10:00:00');await aVer(page,2026,24);
    await tocar(ano(page,2027));await aVer(page,2027,1);expect(await fichasDe(page,2027,1)).toBeGreaterThan(0);
    await tocar(ponto(page,30));await aVer(page,2027,30);await tocar(ano(page,2026));await aVer(page,2026,24);expect(await fichasDe(page,2026,24)).toBeGreaterThan(0);
    await page.clock.setSystemTime(new Date('2028-02-16T10:00:00'));await page.reload();await expect(page.locator('#syncText')).toHaveText('Sincronizado');await aVer(page,2028,7);
    await tocar(ano(page,2027));await aVer(page,2027,7);expect(await fichasDe(page,2027,7)).toBeGreaterThan(0);
    await tocar(ponto(page,35));await tocar(ano(page,2026));await aVer(page,2026,35);expect(await fichasDe(page,2026,35)).toBeGreaterThan(0);
    // A semana 53 só existe em 2026: em 2027 fica a última.
    await tocar(ponto(page,53));await aVer(page,2026,53);await tocar(ano(page,2027));await aVer(page,2027,52);expect(await fichasDe(page,2027,52)).toBeGreaterThan(0);
    // Passar por um ano sem plano não muda a semana.
    await tocar(ponto(page,20));await tocar(ano(page,2025));await expect(page.locator('#yearView')).toContainText('4 registos de 2025.');await tocar(ano(page,2026));await aVer(page,2026,20);
    // Uma semana escrita na caixa e, logo a seguir, outro ano.
    await tocar(page.locator('#weekWrap'));await page.locator('#weekInput').fill('12');await tocar(ano(page,2027));await aVer(page,2027,12);await fichasDe(page,2027,12);
    expect(page.erros).toEqual([]);
  });

  test('no Assistente «esta semana» é a de calendário e, sem fichas, indica a próxima que as tem',async({context})=>{
    const {page}=await iniciar(context,SO26,'2026-12-31T10:00:00');
    const perguntar=async texto=>{await tocar(page.locator('#planAiHelper .ai-helper-toggle'));await page.locator('#planAiInput').fill(texto);await tocar(page.locator('#planAiGenerateBtn'));const r=(await page.locator('#planAiResponse').innerText()).replace(/\u00a0/g,' ');await tocar(page.locator('#planAiHelper .ai-helper-toggle'));return r;};
    const em=async quando=>{await page.clock.setSystemTime(new Date(quando));await page.reload();await expect(page.locator('#syncText')).toHaveText('Sincronizado');return perguntar('o que está no plano desta semana?');};
    for(const quando of ['2026-12-31T10:00:00','2027-01-01T10:00:00','2027-01-03T10:00:00']){
      const r=await em(quando);expect(r,quando).toMatch(/Não há fichas previstas: é a semana 53 de 2026/);expect(r,quando).toContain('Próxima semana com fichas: semana 1 de 2027 (04/01/2027 a 10/01/2027): fichas 1, 3, 8, 13, 22, 43.');
    }
    const r=await em('2027-01-04T10:00:00');expect(r).toMatch(/Semana 1 de 2027/);expect(r).not.toContain('Próxima semana com fichas');
    // 01/01/2028 ainda é da semana 52 de 2027, que tem fichas; depois dela já não há plano.
    const fim=await em('2028-01-01T10:00:00');expect(fim).toMatch(/Semana 52 de 2027/);expect(fim).not.toContain('Próxima semana com fichas');
    expect(await em('2028-01-03T10:00:00')).toContain('Não tenho o plano de 2028');expect(page.erros).toEqual([]);
  });

  test('trocar de ano muda o calendário, as semanas, as fichas e a impressão; «Semana Actual» volta',async({context})=>{
    const {page}=await iniciar(context,pequenos,'2027-02-10T10:00:00');
    expect(await anos(page)).toEqual(['2023','2024','2025','2026','2027']);await semFaixa(page);
    const janeiro=()=>page.locator('.month').first().locator('.dot').count();expect(await janeiro()).toBe(MESES[1][1]);
    const antes=await ano(page,2026).boundingBox();await tocar(ano(page,2026));
    // O botão em que se tocou não foge de debaixo do dedo.
    expect(Math.round((await ano(page,2026).boundingBox()).y)).toBe(Math.round(antes.y));
    await aVer(page,2026,6);expect(await janeiro()).toBe(MESES[0][1]);await expect(page.locator('.dot53')).toHaveCount(1);expect(await rotulo(page)).toMatch(/2026$/);
    // As semanas com registos são as de 2026 (30/12/2025 é a semana 1 de 2026) e as fichas são as do plano de 2026.
    expect(await page.locator('.has-log').evaluateAll(l=>l.map(d=>+d.dataset.w))).toEqual([1,2,7,17,23,53]);
    await tocar(page.locator('.dot[data-w="2"]'));expect(await fichas(page)).toBe(await page.evaluate(()=>PLANS[2026].schedule[2].length));
    // A impressão leva o ano e deixa de fora os botões.
    await page.emulateMedia({media:'print'});await expect(page.locator('#wlabel')).toBeVisible();await expect(page.locator('#yearTabs')).toBeHidden();await page.emulateMedia({media:null});
    await tocar(page.locator('#hoje'));await aVer(page,2027,6);expect(await rotulo(page)).toMatch(/2027$/);
    await tocar(ano(page,2026));await tocar(ponto(page,40));await tocar(ano(page,2027));await aVer(page,2027,6);
    expect(page.erros).toEqual([]);
  });

  test('ficha aberta a partir de outro ano: propõe hoje e avisa; em 2026 não avisa',async({context})=>{
    const {page,servidor}=await iniciar(context,pequenos,'2027-02-10T10:00:00');
    await tocar(page.locator('#tasks .task').first());await expect(page.locator('#fichaYearNote')).toBeHidden();await tocar(page.locator('#mClose'));
    await tocar(ano(page,2026));await tocar(page.locator('.dot[data-w="2"]'));await tocar(page.locator('#tasks .task',{hasText:'FICHA Nº 19'}));
    await expect(page.locator('#fData')).toHaveValue('2027-02-10');await expect(page.locator('#fichaYearNote')).toHaveText('⚠️ Estás a ver 2026, mas este registo fica com a data de hoje, 10/02/2027. Se for de 2026, muda a data.');
    await page.locator('#fData').fill('2026-03-05');await expect(page.locator('#fichaYearNote')).toBeHidden();
    await page.locator('#fObs').fill('Cabine limpa');await tocar(page.locator('#logForm .savebtn'));await expect.poll(()=>servidor.ficha(19).filter(r=>r.note==='Cabine limpa').map(r=>r.date)).toEqual(['2026-03-05']);
    await tocar(page.locator('#mClose'));await aVer(page,2026,2);
  });

  test('um ano sem plano mostra os registos por mês e por ficha',async({context})=>{
    const {page}=await iniciar(context,pequenos,'2027-02-10T10:00:00');await tocar(ano(page,2025));const vista=page.locator('#yearView');
    await expect(vista).toContainText('Não há plano deste ano na app.');await expect(vista).toContainText('4 registos de 2025.');
    for(const id of ['calendar','tasks','empty'])await expect(page.locator('#'+id)).toBeHidden();await expect(page.locator('.selector')).toBeHidden();
    expect(await vista.locator('.year-name').allTextContents()).toEqual(['dezembro','junho','março','19 — Elevadores','22 — Extintores','29 — Instalações Sanitárias']);
    const junho=vista.locator('.year-group[data-key="2025-06"]');await expect(junho.locator('.year-count')).toHaveText('2 registos');await expect(junho.locator('.year-line')).toHaveCount(0);
    await tocar(junho.locator('summary'));await expect(junho.locator('.year-line')).toHaveCount(2);await expect(junho).toContainText('Extintores com vinheta nova');
    const elevadores=vista.locator('.year-group[data-key="2025-f19"]');await tocar(elevadores.locator('summary'));await expect(elevadores.locator('.year-line')).toHaveCount(2);
    await tocar(elevadores.locator('.year-open'));await expect(page.locator('#mNome')).toHaveText('Elevadores');await tocar(page.locator('#mClose'));
    // Ao fechar a ficha, os grupos continuam como estavam.
    expect(await junho.evaluate(g=>g.open)).toBe(true);
    // Impresso, o ano sem plano leva tudo; depois volta ao que estava.
    const abertos=()=>vista.locator('.year-group[open]').count();await page.evaluate(()=>dispatchEvent(new Event('beforeprint')));expect(await abertos()).toBe(6);await page.evaluate(()=>dispatchEvent(new Event('afterprint')));expect(await abertos()).toBe(2);
  });

  test('um ano novo aparece sozinho, sem mudar o que se está a ver',async({context})=>{
    const {page,servidor}=await iniciar(context,SO26,'2026-12-31T10:00:00');expect(await anos(page)).toEqual(['2026','2027']);
    await servidor.outro('registos_diarios/novo',diario('2022-07-07','Registo antigo que chegou agora'));
    await expect.poll(()=>anos(page)).toEqual(['2022','2026','2027']);await expect(page.locator('#yearTabs .sel')).toHaveText('2026');
    await tocar(ano(page,2022));await expect(page.locator('#yearView')).toContainText('1 registo de 2022.');
    await servidor.outro('registos_diarios/novo',null);
    // O registo foi apagado noutro aparelho: a vista diz que já não há nada e ninguém é empurrado para outro ano.
    await expect(page.locator('#yearView')).toContainText('Também ainda não há registos de 2022.');await tocar(ano(page,2026));await aVer(page,2026,53);await expect.poll(()=>anos(page)).toEqual(['2026','2027']);
    // Uma data impossível não cria um ano.
    await servidor.outro('registos_diarios/torto',{...diario('2026-02-02','Data trocada'),date:'0206-02-02'});await page.waitForTimeout(200);expect(await anos(page)).toEqual(['2026','2027']);expect(page.erros).toEqual([]);
  });

  test('meia-noite com a app aberta: quem está na semana atual passa para o ano novo',async({context})=>{
    const {page}=await iniciar(context,pequenos,'2026-12-31T23:59:30');await aVer(page,2026,53);
    await passar(page,'2027-01-01T00:00:10');await aVer(page,2027,1);await fichasDe(page,2027,1);expect(await rotulo(page)).toMatch(/JAN 2027$/);
    await passar(page,'2027-01-04T00:00:10');await aVer(page,2027,1);
    await passar(page,'2027-12-31T23:58:00');await aVer(page,2027,52);await passar(page,'2028-01-01T00:00:10');await aVer(page,2028,1);await expect(page.locator('#yearView')).toContainText('Não há plano deste ano na app.');
    await passar(page,'2029-12-30T23:58:00');await aVer(page,2029,52);await passar(page,'2029-12-31T00:00:10');await aVer(page,2030,1);await passar(page,'2030-01-01T00:00:10');await aVer(page,2030,1);
    expect(page.erros).toEqual([]);
  });

  test('meia-noite com a app aberta: quem consulta outra semana ou outro ano fica onde está',async({context})=>{
    const {page}=await iniciar(context,pequenos,'2026-12-31T23:59:30');await tocar(ponto(page,30));
    await passar(page,'2027-01-01T00:00:10');await aVer(page,2026,30);await fichasDe(page,2026,30);
    // Na segunda-feira também não é levado; «Semana Actual» é que o traz.
    await passar(page,'2027-01-04T00:00:10');await aVer(page,2026,30);await tocar(page.locator('#hoje'));await aVer(page,2027,1);
    await tocar(ano(page,2024));await passar(page,'2028-01-01T00:00:10');await expect(page.locator('#yearTabs .sel')).toHaveText('2024');await semFaixa(page);
    await tocar(ano(page,2028));await aVer(page,2028,1);expect(page.erros).toEqual([]);
    // Um toque logo a seguir à meia-noite, antes de a app se acertar sozinha, conta com a semana que estava à vista.
    await page.clock.setSystemTime(new Date('2027-12-31T23:59:50'));await page.reload();await expect(page.locator('#syncText')).toHaveText('Sincronizado');await aVer(page,2027,52);
    await page.clock.setSystemTime(new Date('2028-01-01T00:00:05'));await tocar(ano(page,2026));await aVer(page,2026,52);
  });

  test('meia-noite com uma ficha aberta: nada do que se escreveu se perde',async({context})=>{
    const {page,servidor}=await iniciar(context,pequenos,'2026-12-31T23:58:00');await tocar(ponto(page,52));await tocar(page.locator('#tasks .task').first());
    await page.locator('#fObs').fill('Escrito antes da meia-noite');await passar(page,'2027-01-01T00:00:10');
    await expect(page.locator('#fObs')).toHaveValue('Escrito antes da meia-noite');await expect(page.locator('#fData')).toHaveValue('2026-12-31');await expect(page.locator('#fichaYearNote')).toBeHidden();
    const ficha=Number(await page.locator('#mBadge').textContent());await tocar(page.locator('#logForm .savebtn'));
    await expect.poll(()=>servidor.ficha(ficha).filter(r=>r.note==='Escrito antes da meia-noite').map(r=>[r.date,r.week])).toEqual([['2026-12-31',52]]);
    await tocar(page.locator('#mClose'));await aVer(page,2026,52);
  });

  test('com muitos anos a linha desliza, não cresce em altura e mostra o ano escolhido',async({context})=>{
    const registos=Object.fromEntries(Array.from({length:22},(_,i)=>['m'+i,diario(`${2004+i}-05-05`,'Ronda '+i)]));
    const {page}=await iniciar(context,{registos_diarios:registos,registos_fichas:{}},'2027-02-10T10:00:00');const linha=page.locator('#yearTabs');
    expect((await anos(page)).length).toBe(24);expect((await linha.boundingBox()).height).toBeLessThan(50);await expect(ano(page,2027)).toBeInViewport({ratio:.99});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    const y=await page.evaluate(()=>scrollY);await ano(page,2004).scrollIntoViewIfNeeded();await tocar(ano(page,2004));await expect(ano(page,2004)).toBeInViewport({ratio:.99});await expect(page.locator('#yearTabs .sel')).toHaveText('2004');await semFaixa(page);expect(await page.evaluate(()=>scrollY)).toBe(y);
    for(const b of await page.locator('.year-tab').evaluateAll(l=>l.map(x=>[x.offsetWidth,x.offsetHeight])))expect(Math.min(...b)).toBeGreaterThanOrEqual(44);
  });

  test('sem rede: os anos continuam, e um registo antigo cria o seu quando segue',async({context})=>{
    const {page,servidor}=await iniciar(context,SO26,'2027-02-10T10:00:00');await servidor.cortar();
    await tocar(ano(page,2026));await aVer(page,2026,6);await tocar(page.locator('.dot[data-w="2"]'));await tocar(page.locator('#tasks .task',{hasText:'FICHA Nº 19'}));
    await expect(page.locator('#logList')).toContainText('Elevador 2 com revisão mensal');await page.locator('#fData').fill('2021-08-08');await page.locator('#fObs').fill('Escrito sem rede');await tocar(page.locator('#logForm .savebtn'));
    await expect(page.locator('#logList')).toContainText('Escrito sem rede');await tocar(page.locator('#mClose'));expect(servidor.ficha(19).filter(r=>r.date==='2021-08-08')).toHaveLength(0);
    await servidor.repor();await expect.poll(()=>anos(page),{timeout:20000}).toEqual(['2021','2026','2027']);await aVer(page,2026,2);expect(page.erros).toEqual([]);
  });
});
