// ANOS-001, partes 4 e 5 — o Assistente por ano e a importação de folhas de anos antigos. Só dados inventados (dados.js).
const {test}=require('@playwright/test');
const {pequenos,diario,ficha,folha}=require('./dados');
const {LARGURAS,CANAL,iniciar,tocar,anos,grupo,cabeca,expect}=require('./apoio');
test.use(CANAL);
const HOJE='2027-01-20T10:00:00';
const resposta=async(page,pergunta)=>{
  if(!await page.locator('#planAiHelper').evaluate(p=>p.classList.contains('is-open')))await tocar(page.locator('#planAiHelper .ai-helper-toggle'));
  await page.locator('#planAiInput').fill(pergunta);await tocar(page.locator('#planAiGenerateBtn'));return (await page.locator('#planAiResponse').innerText()).replace(/\u00a0/g,' ');
};
const SAL={registos_fichas:{},registos_diarios:{
  s24:diario('2024-03-03','Coloquei 25 kg de sal no descalcificador',ficha(20,'Equipamentos de Cozinha')),s25:diario('2025-04-04','Coloquei 50 kg de sal no descalcificador',ficha(20,'Equipamentos de Cozinha')),s26:diario('2026-05-05','Coloquei 75 kg de sal no descalcificador',ficha(20,'Equipamentos de Cozinha')),
  f1:folha('2024-06-01',{agua:1000,gas:100,luz:10000}),f2:folha('2024-12-20',{agua:1400,gas:160,luz:19000}),f3:folha('2025-12-20',{agua:2100,gas:300,luz:38000}),f4:folha('2026-12-20',{agua:3000,gas:420,luz:59000}),
  e24:diario('2024-02-02','Elevador 1 parado, avaria na porta',{...ficha(19,'Elevadores'),severity:'urgente'}),e25:diario('2025-02-02','Elevador 1 parado, avaria no quadro',{...ficha(19,'Elevadores'),severity:'urgente'}),e26:diario('2026-02-02','Elevador 1 parado, avaria no botão',{...ficha(19,'Elevadores'),severity:'urgente'}),
  v1:diario('2025-03-01','Presença da Fictinorte para a manutenção preventiva'),v2:diario('2026-03-01','Técnico da Fictinorte reparou a bomba 2'),v3:diario('2026-09-01','Presença da Fictinorte para a manutenção preventiva')}};

for(const {nome,...ecra} of LARGURAS)test.describe(nome,()=>{
  test.use(ecra);

  test('sem ano procura em todos e diz o número de cada um; com ano fica nesse',async({context})=>{
    const {page}=await iniciar(context,SAL,HOJE);
    expect(await resposta(page,'quantas vezes coloquei sal?')).toMatch(/^3x\nPor ano: 2024: 1 · 2025: 1 · 2026: 1\./);
    expect(await resposta(page,'quantos kg de sal coloquei?')).toMatch(/^150 kg\.\nPor ano: 2024: 25 kg · 2025: 50 kg · 2026: 75 kg\./);
    for(const [p,n] of [['quantos kg de sal coloquei em 2025?',50],['quantos kg de sal coloquei no ano passado?',75],['quantos kg de sal coloquei em 2024?',25]]){const r=await resposta(page,p);expect(r,p).toContain(`${n} kg`);expect(r,p).not.toContain('Por ano');}
    expect(await resposta(page,'quantas vezes coloquei sal este ano?')).toMatch(/Não encontrei/);
    // Visitas, folha 44 e fichas.
    const visitas=await resposta(page,'quantas vezes veio a Fictinorte?');expect(visitas).toContain('Fictinorte: 3 visitas');expect(visitas).toContain('Por ano: 2025: 1 visita · 2026: 2 visitas.');
    const de26=await resposta(page,'quantas vezes veio a Fictinorte em 2026?');expect(de26).toContain('Fictinorte: 2 visitas');expect(de26).not.toContain('Por ano');
    expect(await resposta(page,'quanto gastámos de água?')).toContain('Por ano: 2024: 400 m³ · 2025: 700 m³ · 2026: 900 m³.');
    expect(await resposta(page,'quanto gastámos de água em 2026?')).toMatch(/Só há uma leitura|2026/);
    expect(await resposta(page,'Ficha 20 em 2026')).toContain('Plano de 2026');
    const estado=await resposta(page,'estado do elevador em 2025');expect(estado).toContain('em 2025');expect(estado).not.toMatch(/\/2026|\/2024/);
    const repete=await resposta(page,'há recorrência nos elevadores em 2025?');expect(repete).toContain('em 2025');expect(repete).not.toMatch(/\/2026|\/2024/);
  });

  test('«última vez» procura sempre em todos os anos, mesmo depois de uma pergunta de um só ano',async({context})=>{
    const {page}=await iniciar(context,SAL,HOJE);
    expect(await resposta(page,'última vez que coloquei sal')).toContain('05/05/2026');
    expect(await resposta(page,'quantas vezes coloquei sal em 2024?')).toMatch(/^1x/);expect(await resposta(page,'e quando foi a última vez?')).toContain('05/05/2026');
    expect(await resposta(page,'quantas vezes veio a Fictinorte em 2025?')).toContain('1 visita');expect(await resposta(page,'e a última vez?')).toContain('01/09/2026');
    // Estar a ver outro ano no Plano não muda as respostas.
    const antes=await resposta(page,'plano da semana 3');await tocar(page.locator('#planAiHelper .ai-helper-toggle'));await tocar(page.locator('#yearTabs [data-year="2026"]'));expect(await resposta(page,'plano da semana 3')).toBe(antes);expect(antes).toContain('Semana 3 de 2027');
  });
});

const importar=(...folhas)=>({name:'folhas.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({formato:'folha44-importar-v1',folhas}))});
const velha=(data,valores,relatorio=[])=>({data,gasoleo:'3/4',valores,marcas:{gerador:'OK'},relatorio,avisos:[]});
const medida=(r,...chave)=>r.structuredData.measurements.find(m=>[m.section,m.item,m.type].join()===chave.join())?.value;
test.describe('importar folhas antigas',()=>{
  test.use({viewport:LARGURAS[0].viewport,hasTouch:true,isMobile:true});
  test('vários ficheiros, de anos diferentes, sem repetir nem estragar os contadores',async({context})=>{
    const {page,servidor}=await iniciar(context,{registos_diarios:{hoje:folha('2027-01-19',{agua:9000,gas:900,luz:90000})},registos_fichas:{}},HOJE);
    expect(await anos(page)).toEqual(['2026','2027']);await tocar(page.locator('#tabDiary'));await tocar(page.locator('#aiHelper .ai-helper-toggle'));await tocar(page.locator('#diarySheetImportBtn'));
    const estado=data=>page.locator(`[data-import-sheet="${data}"]`),gravar=async n=>{await tocar(page.locator('[data-import-action="save-all"]'));await tocar(page.locator('#confirmOk'));await expect(page.locator('[data-import-progress]')).toContainText(`Gravadas: ${n}.`);};
    const de24=[velha('2024-03-04',{agua:'1000',eletricidade:'10000',gas:'100',cloroSegundo:'0,4'},['Elevador 1 com porta afinada']),velha('2024-03-05',{agua:'1010',eletricidade:'10300',gas:'104'})];
    await page.locator('[data-import-file]').setInputFiles(importar(...de24));await expect(estado('2024-03-04')).toHaveAttribute('data-state','pronta');await gravar(2);
    // O mesmo ficheiro outra vez, com mais uma folha: só entra a nova.
    await page.locator('[data-import-file]').setInputFiles(importar(...de24,velha('2012-06-06',{agua:'5'})));await expect(estado('2024-03-04')).toHaveAttribute('data-state','igual');await expect(estado('2012-06-06')).toHaveAttribute('data-state','pronta');await gravar(1);
    // 2026: a linha do relatório conta para a semana 2 do plano de 2026. Um valor maior do que o da folha seguinte fica assinalado.
    await page.locator('[data-import-file]').setInputFiles(importar(velha('2026-01-07',{agua:'5000'},['Elevador 2 com botão trocado']),velha('2027-01-18',{agua:'9500'})));
    await expect(estado('2026-01-07')).toHaveAttribute('data-state','pronta');await expect(estado('2027-01-18')).toContainText('É mais do que a leitura seguinte, que é 9000, em 19/01/2027.');await gravar(1);
    await tocar(page.locator('[data-import-action="close"]'));
    expect(servidor.diario.map(r=>r.date).sort()).toEqual(['2012-06-06','2024-03-04','2024-03-05','2026-01-07','2027-01-19']);
    const a=servidor.diario.find(r=>r.date==='2024-03-04');expect([medida(a,'water','total','chlorine'),medida(a,'water','combined','chlorine')]).toEqual([.4,undefined]);
    await tocar(page.locator('#tabPlano'));expect(await anos(page)).toEqual(['2012','2024','2026','2027']);
    await tocar(page.locator('#yearTabs [data-year="2026"]'));await expect(page.locator('.dot[data-w="2"]')).toHaveClass(/has-log/);
    await tocar(page.locator('.dot[data-w="2"]'));await tocar(page.locator('#tasks .task',{hasText:'FICHA Nº 19'}));const lista=page.locator('#logList');await expect(grupo(lista,2026)).toContainText('Elevador 2 com botão trocado');
    await tocar(cabeca(lista,2024));await expect(grupo(lista,2024)).toContainText('Elevador 1 com porta afinada');await tocar(page.locator('#mClose'));
    await tocar(page.locator('#openReport'));await tocar(page.locator('#rYearFull'));await expect(page.locator('.yr-ficha[data-ficha="19"]')).toContainText('07/01/2026 — Concluído — Elevador 2 com botão trocado');
    await expect(page.locator('.yr-ficha[data-ficha="19"] .yr-empty')).toContainText('Semanas 7, 11,');expect(page.erros).toEqual([]);
  });
});
