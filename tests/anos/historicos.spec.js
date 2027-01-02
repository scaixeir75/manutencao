// ANOS-001, parte 2 — os históricos em grupos por ano. Só registos inventados (dados.js).
const {test}=require('@playwright/test');
const {pequenos,muitos,diario,ficha}=require('./dados');
const {LARGURAS,CANAL,iniciar,tocar,ano,grupo,cabeca,aberto,expect}=require('./apoio');
test.use(CANAL);
const HOJE='2027-01-20T10:00:00';
const abrirFicha=async(page,semana,nome)=>{await tocar(page.locator(`.dot[data-w="${semana}"]`));await tocar(page.locator('#tasks .task',{hasText:nome}));await expect(page.locator('#overlay')).toHaveClass(/open/);};
const abrirDiario=async page=>{await tocar(page.locator('#tabDiary'));await tocar(page.locator('#diaryHistoryToggle'));await expect(page.locator('#diaryHistorySection')).toBeVisible();};
const nomes=raiz=>raiz.locator('.year-head').evaluateAll(l=>l.map(h=>[h.querySelector('.year-name').textContent,h.querySelector('.year-count').textContent]));
const abertos=raiz=>raiz.locator('.year-group[open]').evaluateAll(l=>l.map(g=>g.dataset.key));

for(const {nome,...ecra} of LARGURAS)test.describe(nome,()=>{
  test.use(ecra);

  test('ficha: um grupo por ano, o mais recente aberto, um toque abre ou fecha',async({context})=>{
    const {page,servidor}=await iniciar(context,pequenos,HOJE);await tocar(ano(page,2026));await abrirFicha(page,2,'FICHA Nº 19');const lista=page.locator('#logList');
    expect(await nomes(lista)).toEqual([['2026','5 registos'],['2025','2 registos'],['2024','2 registos'],['2023','1 registo']]);expect(await abertos(lista)).toEqual(['2026']);
    await expect(cabeca(lista,2026).locator('.year-note')).toHaveText('⚠ 1 por corrigir');await expect(lista.locator('.logentry')).toHaveCount(5);
    await tocar(cabeca(lista,2024));await expect(grupo(lista,2024).locator('.logentry')).toHaveCount(2);await expect(grupo(lista,2024)).toContainText('29/02/2024');
    await tocar(cabeca(lista,2026));expect(await abertos(lista)).toEqual(['2024']);
    // Um registo que chega não mexe no que a pessoa abriu e fechou; um ano novo fica aberto por ser o mais recente.
    await servidor.outro('registos_diarios/novo',diario('2027-01-18','Elevador 1 com ruído estranho',ficha(19,'Elevadores')));
    await expect(grupo(lista,2027)).toBeVisible();expect(await abertos(lista)).toEqual(['2027','2024']);
    for(const altura of await lista.locator('.year-head').evaluateAll(l=>l.map(h=>h.offsetHeight)))expect(altura).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(()=>{const c=document.querySelector('.modal');return c.scrollWidth<=c.clientWidth;})).toBe(true);expect(page.erros).toEqual([]);
  });

  test('ficha: editar não fecha o grupo, e um registo que muda de ano leva-o aberto',async({context})=>{
    const dados=structuredClone(pequenos);dados.registos_fichas[19]={m1:{date:'2025-08-08',week:32,status:'Concluído',tech:'',note:'Registo antigo escrito agora',created:Date.parse('2027-01-19T10:00:00Z')}};
    const {page,servidor}=await iniciar(context,dados,HOJE);await tocar(ano(page,2026));await abrirFicha(page,2,'FICHA Nº 19');const lista=page.locator('#logList');
    await tocar(cabeca(lista,2025));const cartao=grupo(lista,2025).locator('.logentry',{hasText:'Registo antigo escrito agora'});
    await tocar(cartao.getByRole('button',{name:'Editar'}));await page.locator('#logList .de-editbox textarea').fill('Registo antigo corrigido');
    // Chega outro registo a meio: a edição e o grupo ficam como estavam.
    await servidor.outro('registos_diarios/x',diario('2026-08-08','Outro registo do elevador 1',ficha(19,'Elevadores')));await expect(cabeca(lista,2026)).toContainText('6 registos');
    await expect(page.locator('#logList .de-editbox textarea')).toHaveValue('Registo antigo corrigido');expect(await aberto(lista,2025)).toBe(true);
    // Mesmo com o grupo fechado a meio, a alteração não se perde.
    await tocar(cabeca(lista,2025));await servidor.outro('registos_diarios/y',diario('2026-08-09','Mais um registo do elevador 1',ficha(19,'Elevadores')));await expect(cabeca(lista,2026)).toContainText('7 registos');expect(await aberto(lista,2025)).toBe(false);
    await tocar(cabeca(lista,2025));await expect(page.locator('#logList .de-editbox textarea')).toHaveValue('Registo antigo corrigido');await expect(page.locator('#logList .de-editbox')).toHaveCount(1);
    await tocar(page.locator('#logList .de-save'));await expect(grupo(lista,2025)).toContainText('Registo antigo corrigido');expect(await aberto(lista,2025)).toBe(true);
    await tocar(grupo(lista,2025).locator('.logentry',{hasText:'Registo antigo corrigido'}).getByRole('button',{name:'Editar'}));await page.locator('#logList .de-editbox input[type="date"]').fill('2023-08-08');await tocar(page.locator('#logList .de-save'));
    await expect(grupo(lista,2023)).toContainText('Registo antigo corrigido');expect(await aberto(lista,2023)).toBe(true);expect(servidor.ficha(19).find(r=>r.id==='m1').date).toBe('2023-08-08');expect(page.erros).toEqual([]);
  });

  test('Diário: grupos por ano, «Ver mais» em cada um, e a pesquisa abre os anos onde encontra',async({context})=>{
    const {page}=await iniciar(context,pequenos,HOJE);await abrirDiario(page);const lista=page.locator('#diaryList');
    expect(await nomes(lista)).toEqual([['2026','5 registos'],['2025','3 registos'],['2024','3 registos'],['2023','2 registos']]);expect(await abertos(lista)).toEqual(['2026']);
    await tocar(cabeca(lista,2024));await expect(grupo(lista,2024).locator('.diary-entry')).toHaveCount(3);await tocar(cabeca(lista,2024));expect(await abertos(lista)).toEqual(['2026']);
    await tocar(page.locator('#diarySearchToggle'));await page.locator('#diaryQuery').fill('revisão');await expect(page.locator('#diaryCount')).toHaveText('2 de 13 registo(s)');
    expect(await nomes(lista)).toEqual([['2026','1 registo'],['2023','1 registo']]);expect(await abertos(lista)).toEqual(['2026','2023']);
    // Fechar um grupo da pesquisa também fica como a pessoa quis.
    await tocar(cabeca(lista,2026));expect(await abertos(lista)).toEqual(['2023']);await page.locator('#diaryQuery').fill('');await expect(page.locator('#diaryCount')).toHaveText('');expect(await abertos(lista)).toEqual(['2026']);
    await page.locator('#diaryFrom').fill('2024-01-01');await page.locator('#diaryTo').fill('2025-12-31');await expect(page.locator('#diaryCount')).toHaveText('6 de 13 registo(s)');expect(await abertos(lista)).toEqual(['2025','2024']);
    await tocar(page.locator('#diaryResetFilters'));await page.locator('#diaryFilter').selectOption('urgente');expect(await nomes(lista)).toEqual([['2026','1 registo']]);expect(page.erros).toEqual([]);
  });

  test('Diário: editar não fecha o grupo nem perde o texto; um registo novo antigo abre o seu ano',async({context})=>{
    const dados=structuredClone(pequenos);dados.registos_diarios.r25={...diario('2025-02-02','Ronda antiga escrita agora'),timestamp:'2027-01-19T10:00:00.000Z'};
    const {page,servidor}=await iniciar(context,dados,HOJE);await abrirDiario(page);const lista=page.locator('#diaryList');
    await tocar(cabeca(lista,2025));await tocar(grupo(lista,2025).locator('.diary-entry',{hasText:'Ronda antiga'}).getByRole('button',{name:'Editar'}));await lista.locator('textarea').fill('Ronda antiga corrigida');
    await servidor.outro('registos_diarios/z',diario('2026-03-03','Chegou de outro aparelho'));await expect(cabeca(lista,2026)).toContainText('6 registos');await expect(lista.locator('textarea')).toHaveValue('Ronda antiga corrigida');expect(await aberto(lista,2025)).toBe(true);
    await tocar(lista.locator('.de-save'));await expect(grupo(lista,2025)).toContainText('Ronda antiga corrigida');expect(await aberto(lista,2025)).toBe(true);
    await page.locator('#diaryText').fill('Registo de outro tempo');await page.locator('#diaryDate').fill('2022-04-04');await tocar(page.locator('#diarySave'));
    await expect(grupo(lista,2022)).toContainText('Registo de outro tempo');expect(await aberto(lista,2022)).toBe(true);expect(page.erros).toEqual([]);
  });

  test('3000 registos em 5 anos: continua rápido',async({context})=>{
    const {page}=await iniciar(context,muitos(),HOJE);await page.waitForFunction(()=>diaryCache.length===3000);
    await abrirDiario(page);const lista=page.locator('#diaryList');expect(await nomes(lista)).toEqual([2027,2026,2025,2024,2023].map(a=>[String(a),'600 registos']));
    // Só se desenham 10 de cada ano aberto.
    await expect(lista.locator('.diary-entry')).toHaveCount(10);await tocar(lista.locator('.diary-more'));await expect(lista.locator('.diary-entry')).toHaveCount(20);await tocar(cabeca(lista,2023));await expect(lista.locator('.diary-entry')).toHaveCount(30);
    const ms=await page.evaluate(()=>{const medir=f=>{const t=performance.now();f();return performance.now()-t;},q=document.getElementById('diaryQuery');const r={diario:medir(renderDiary)};q.value='elevador';r.pesquisa=medir(()=>q.dispatchEvent(new Event('input')));r.plano=medir(()=>{render();paintCalendar();});return r;});
    expect(ms.diario).toBeLessThan(400);expect(ms.pesquisa).toBeLessThan(600);expect(ms.plano).toBeLessThan(1500);
    expect(await abertos(lista)).toEqual(['2027','2026','2025','2024','2023']);await expect(lista.locator('.diary-entry')).toHaveCount(50);
    await tocar(page.locator('#tabPlano'));await tocar(ano(page,2026));const t=Date.now();await tocar(ano(page,2025));await expect(page.locator('#yearView')).toContainText('600 registos de 2025.');expect(Date.now()-t).toBeLessThan(4000);expect(page.erros).toEqual([]);
  });
});
