// ANOS-001, parte 1 — os anos no Plano Semanal. Só registos inventados (dados.js).
const {test}=require('@playwright/test');
const {pequenos,diario}=require('./dados');
const {LARGURAS,CANAL,iniciar,tocar,anos,ano,faixa,passar,expect}=require('./apoio');
test.use(CANAL);
const SO26={registos_diarios:{a26:pequenos.registos_diarios.a26},registos_fichas:{}};
const rotulo=page=>page.locator('#wlabel').textContent(),fichas=page=>page.locator('#tasks .task').count();
const MESES=[[2026,4],[2027,5]]; // semanas de janeiro em cada plano

for(const {nome,...ecra} of LARGURAS)test.describe(nome,()=>{
  test.use(ecra);

  test('abre no ano do plano atual em cada data da passagem de ano',async({context})=>{
    const {page}=await iniciar(context,SO26,'2026-12-31T10:00:00');
    for(const [quando,esperado] of [['2026-12-31T10:00:00',[2026,'53']],['2027-01-01T09:00:00',[2026,'53']],['2027-01-03T23:30:00',[2026,'53']],['2027-01-04T08:00:00',[2027,'1']],['2028-01-03T08:00:00',[2028,'1']]]){
      await page.clock.setSystemTime(new Date(quando));await page.reload();await expect(page.locator('#syncText')).toHaveText('Sincronizado');
      await expect(page.locator('#yearTabs .sel'),quando).toHaveText(String(esperado[0]));await expect(page.locator('#weekInput'),quando).toHaveValue(esperado[1]);await expect(faixa(page),quando).toBeHidden();
    }
    // Em 2028 ainda não há plano: diz-se, e os outros anos continuam à mão.
    await expect(page.locator('#yearView')).toContainText('Não há plano deste ano na app.');await expect(page.locator('#yearView')).toContainText('Também ainda não há registos de 2028.');
    expect(await anos(page)).toEqual(['2026','2027','2028']);await tocar(ano(page,2027));await expect(faixa(page)).toContainText('Estás a ver 2027');expect(await rotulo(page)).toContain('2027');
    expect(page.erros).toEqual([]);
  });

  test('trocar de ano muda o calendário, as semanas, as fichas e a impressão; «Semana Actual» volta',async({context})=>{
    const {page}=await iniciar(context,pequenos,'2027-02-10T10:00:00');
    expect(await anos(page)).toEqual(['2023','2024','2025','2026','2027']);await expect(faixa(page)).toBeHidden();
    const janeiro=()=>page.locator('.month').first().locator('.dot').count();expect(await janeiro()).toBe(MESES[1][1]);
    const antes=await ano(page,2026).boundingBox();await tocar(ano(page,2026));
    // O botão em que se tocou não foge de debaixo do dedo.
    expect(Math.round((await ano(page,2026).boundingBox()).y)).toBe(Math.round(antes.y));
    await expect(faixa(page)).toContainText('Estás a ver 2026');expect(await janeiro()).toBe(MESES[0][1]);await expect(page.locator('.dot53')).toHaveCount(1);expect(await rotulo(page)).toMatch(/2026$/);
    // As semanas com registos são as de 2026 (30/12/2025 é a semana 1 de 2026) e as fichas são as do plano de 2026.
    expect(await page.locator('.has-log').evaluateAll(l=>l.map(d=>+d.dataset.w))).toEqual([1,2,7,17,23,53]);
    await tocar(page.locator('.dot[data-w="2"]'));expect(await fichas(page)).toBe(await page.evaluate(()=>PLANS[2026].schedule[2].length));
    // A impressão leva o ano e deixa de fora os botões.
    await page.emulateMedia({media:'print'});await expect(page.locator('#wlabel')).toBeVisible();await expect(page.locator('#yearTabs')).toBeHidden();await expect(faixa(page)).toBeHidden();await page.emulateMedia({media:null});
    await tocar(page.locator('#hoje'));await expect(faixa(page)).toBeHidden();await expect(page.locator('#weekInput')).toHaveValue('6');expect(await rotulo(page)).toMatch(/2027$/);
    await tocar(ano(page,2026));await tocar(page.locator('#yearBackBtn'));await expect(page.locator('#yearTabs .sel')).toHaveText('2027');await expect(page.locator('#weekInput')).toHaveValue('6');
    expect(page.erros).toEqual([]);
  });

  test('a faixa fica sempre à vista, sem tapar o botão do Assistente',async({context})=>{
    const {page}=await iniciar(context,pequenos,'2027-02-10T10:00:00');await tocar(ano(page,2026));
    await page.mouse.move(200,400);await page.mouse.wheel(0,900);await expect.poll(()=>page.evaluate(()=>scrollY)).toBeGreaterThan(300);
    await expect(page.locator('#yearBackBtn')).toBeInViewport({ratio:1});
    const caixas=await page.evaluate(()=>['yearBackBtn','yearStripText'].map(id=>document.getElementById(id).getBoundingClientRect()).concat(document.querySelector('#planAiHelper .ai-helper-toggle').getBoundingClientRect()).map(r=>[r.left,r.top,r.right,r.bottom]));
    const cruza=(a,b)=>a[0]<b[2]&&b[0]<a[2]&&a[1]<b[3]&&b[1]<a[3];expect(cruza(caixas[0],caixas[2])||cruza(caixas[1],caixas[2])).toBe(false);
    await tocar(page.locator('#yearBackBtn'));await expect(faixa(page)).toBeHidden();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  });

  test('ficha aberta a partir de outro ano: propõe hoje e avisa; em 2026 não avisa',async({context})=>{
    const {page,servidor}=await iniciar(context,pequenos,'2027-02-10T10:00:00');
    await tocar(page.locator('#tasks .task').first());await expect(page.locator('#fichaYearNote')).toBeHidden();await tocar(page.locator('#mClose'));
    await tocar(ano(page,2026));await tocar(page.locator('.dot[data-w="2"]'));await tocar(page.locator('#tasks .task',{hasText:'FICHA Nº 19'}));
    await expect(page.locator('#fData')).toHaveValue('2027-02-10');await expect(page.locator('#fichaYearNote')).toHaveText('⚠️ Estás a ver 2026, mas este registo fica com a data de hoje, 10/02/2027. Se for de 2026, muda a data.');
    // A faixa fica por baixo da ficha.
    expect(await page.evaluate(()=>{const r=document.getElementById('yearStrip').getBoundingClientRect();return document.getElementById('overlay').contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));})).toBe(true);
    await page.locator('#fData').fill('2026-03-05');await expect(page.locator('#fichaYearNote')).toBeHidden();
    await page.locator('#fObs').fill('Cabine limpa');await tocar(page.locator('#logForm .savebtn'));await expect.poll(()=>servidor.ficha(19).filter(r=>r.note==='Cabine limpa').map(r=>r.date)).toEqual(['2026-03-05']);
    await tocar(page.locator('#mClose'));await expect(faixa(page)).toContainText('Estás a ver 2026');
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
    await expect(page.locator('#yearView')).toContainText('Também ainda não há registos de 2022.');await tocar(page.locator('#yearBackBtn'));await expect.poll(()=>anos(page)).toEqual(['2026','2027']);
    // Uma data impossível não cria um ano.
    await servidor.outro('registos_diarios/torto',{...diario('2026-02-02','Data trocada'),date:'0206-02-02'});await page.waitForTimeout(200);expect(await anos(page)).toEqual(['2026','2027']);expect(page.erros).toEqual([]);
  });

  test('passagem de ano com a app aberta: quem está no atual passa; quem consulta outro fica',async({context})=>{
    const {page}=await iniciar(context,pequenos,'2026-12-31T23:50:00');const outra=await context.newPage();
    await outra.close();await passar(page,'2027-01-01T00:01:00');await expect(page.locator('#yearTabs .sel')).toHaveText('2026');await expect(page.locator('#weekInput')).toHaveValue('53');
    await passar(page,'2027-01-04T00:01:00');await expect(page.locator('#yearTabs .sel')).toHaveText('2027');await expect(page.locator('#weekInput')).toHaveValue('1');await expect(faixa(page)).toBeHidden();
    await tocar(ano(page,2024));await passar(page,'2028-01-03T00:01:00');await expect(page.locator('#yearTabs .sel')).toHaveText('2024');await expect(faixa(page)).toContainText('Estás a ver 2024');await expect(page.locator('#yearBackBtn')).toHaveText('Voltar a 2028');
    await tocar(page.locator('#yearBackBtn'));await expect(page.locator('#yearTabs .sel')).toHaveText('2028');await expect(page.locator('#yearView')).toContainText('Não há plano deste ano na app.');
  });

  test('com muitos anos a linha desliza, não cresce em altura e mostra o ano escolhido',async({context})=>{
    const registos=Object.fromEntries(Array.from({length:22},(_,i)=>['m'+i,diario(`${2004+i}-05-05`,'Ronda '+i)]));
    const {page}=await iniciar(context,{registos_diarios:registos,registos_fichas:{}},'2027-02-10T10:00:00');const linha=page.locator('#yearTabs');
    expect((await anos(page)).length).toBe(24);expect((await linha.boundingBox()).height).toBeLessThan(50);await expect(ano(page,2027)).toBeInViewport({ratio:.99});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    const y=await page.evaluate(()=>scrollY);await ano(page,2004).scrollIntoViewIfNeeded();await tocar(ano(page,2004));await expect(ano(page,2004)).toBeInViewport({ratio:.99});await expect(faixa(page)).toContainText('2004');expect(await page.evaluate(()=>scrollY)).toBe(y);
    for(const b of await page.locator('.year-tab').evaluateAll(l=>l.map(x=>[x.offsetWidth,x.offsetHeight])))expect(Math.min(...b)).toBeGreaterThanOrEqual(44);
  });

  test('sem rede: os anos continuam, e um registo antigo cria o seu quando segue',async({context})=>{
    const {page,servidor}=await iniciar(context,SO26,'2027-02-10T10:00:00');await servidor.cortar();
    await tocar(ano(page,2026));await expect(faixa(page)).toContainText('Estás a ver 2026');await tocar(page.locator('.dot[data-w="2"]'));await tocar(page.locator('#tasks .task',{hasText:'FICHA Nº 19'}));
    await expect(page.locator('#logList')).toContainText('Elevador 2 com revisão mensal');await page.locator('#fData').fill('2021-08-08');await page.locator('#fObs').fill('Escrito sem rede');await tocar(page.locator('#logForm .savebtn'));
    await expect(page.locator('#logList')).toContainText('Escrito sem rede');await tocar(page.locator('#mClose'));expect(servidor.ficha(19).filter(r=>r.date==='2021-08-08')).toHaveLength(0);
    await servidor.repor();await expect.poll(()=>anos(page),{timeout:20000}).toEqual(['2021','2026','2027']);await expect(faixa(page)).toContainText('Estás a ver 2026');expect(page.erros).toEqual([]);
  });
});
