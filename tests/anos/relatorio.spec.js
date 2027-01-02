// ANOS-001, parte 3 — o relatório do ano, no ecrã e em A4. Só registos inventados (dados.js).
const fs=require('node:fs');
const {test}=require('@playwright/test');
const {pequenos,muitos,diario,ficha,folha}=require('./dados');
const {LARGURAS,CANAL,iniciar,tocar,ano,expect}=require('./apoio');
test.use(CANAL);
const HOJE='2027-01-20T10:00:00';
const secao=(page,id)=>page.locator(`.yr-ficha[data-ficha="${id}"]`),linhas=(raiz,classe)=>raiz.locator(`.${classe} tr`).evaluateAll(l=>l.map(r=>[...r.cells].map(c=>c.textContent)));
const completo=async(page,n)=>{await tocar(page.locator('#openReport'));if(n)await page.locator('#rYear').selectOption(String(n));await tocar(page.locator('#rYearFull'));await expect(page.locator('.yr-title')).toBeVisible();};

for(const {nome,...ecra} of LARGURAS)test.describe(nome,()=>{
  test.use(ecra);

  test('escolher o ano mostra só esse ano; «Este ano» e «Ano anterior» ficam',async({context})=>{
    const {page}=await iniciar(context,pequenos,HOJE);await tocar(page.locator('#openReport'));
    expect(await page.locator('#rYear option').allTextContents()).toEqual(['Escolher o ano…','2027','2026','2025','2024','2023']);
    await page.locator('#rYear').selectOption('2024');expect([await page.locator('#rDateFrom').inputValue(),await page.locator('#rDateTo').inputValue()]).toEqual(['2024-01-01','2024-12-31']);
    await expect(page.locator('#reportBody')).toContainText('Elevador 2 com porta afinada');await expect(page.locator('#reportBody')).not.toContainText('Fuga de água');
    await tocar(page.getByRole('button',{name:'Ano anterior'}));await expect(page.locator('#rYear')).toHaveValue('2026');await expect(page.locator('#reportBody')).toContainText('avaria na porta');
    await tocar(page.getByRole('button',{name:'Este ano'}));await expect(page.locator('#rYear')).toHaveValue('2027');await expect(page.locator('#reportBody')).toContainText('Sem registos neste período.');
    await tocar(page.getByRole('button',{name:'Este mês'}));await expect(page.locator('#rYear')).toHaveValue('');expect(page.erros).toEqual([]);
  });

  test('relatório completo de 2026: semanas, o que falta, o que está fora e os totais',async({context})=>{
    const {page}=await iniciar(context,pequenos,HOJE);await completo(page,2026);const r=page.locator('.yr'),e=secao(page,19);
    await expect(page.locator('.yr-title')).toHaveText('Relatório completo de 2026');await expect(r).toContainText('Só inclui o que está registado na app.');await expect(r).not.toContainText(/não feito/i);
    await expect(e.locator('.yr-weeks')).toHaveText('Semanas previstas (12): 2, 7, 11, 15, 20, 24, 28, 33, 37, 41, 46, 51.');
    // A linha do relatório da folha 44 de 10/02 conta para a semana 7 do plano de 2026.
    const [com,fora]=await e.locator('.yr-lines').evaluateAll(l=>l.map(t=>[...t.rows].map(x=>[...x.cells].map(c=>c.textContent))));
    expect(com).toEqual([['Semana 2','07/01/2026 — Concluído — Elevador 2 com revisão mensal'],['Semana 7','10/02/2026 — Concluído — Presença da Fictinorte para reparação do elevador 2']]);
    await expect(e.locator('.yr-empty')).toHaveText('Semanas 11, 15, 20, 24, 28, 33, 37, 41, 46, 51: ainda sem registo.');
    expect(fora).toEqual([['20/04/2026','Anomalia — Elevador 1 parado entre pisos, avaria na porta'],['02/06/2026','Concluído — Presença da Fictinorte para a manutenção preventiva dos elevadores'],['30/12/2026','Concluído — Elevador 1 verificado no fim do ano']]);
    await expect(secao(page,1).locator('.yr-empty')).toHaveText('Todas ainda sem registo.');await expect(secao(page,44)).toContainText('Registos diários (1): fevereiro 1.');
    const totais=Object.fromEntries(await linhas(r,'yr-sums')),plano=await page.evaluate(()=>Object.values(PLANS[2026].schedule).flat().length);
    expect(totais).toEqual({'Fichas com semanas previstas':String(await page.evaluate(()=>new Set(Object.values(PLANS[2026].schedule).flat()).size)),'Semanas previstas, somando todas as fichas':String(plano),'Semanas com registo':'2','Semanas ainda sem registo':String(plano-2),'Registos fora das semanas previstas, sem contar as folhas diárias':'3','Registos de 2026, cada um contado uma vez':'5'});
    // As visitas do ano, iguais às do Assistente.
    expect(await linhas(r,'yr-count')).toEqual([['Empresa','Visitas','Preventivas','Corretivas','Só visita'],['Fictinorte','2','1','1','0'],['Total','2','1','1','0']]);
    expect(await page.evaluate(()=>{const c=document.querySelector('.yr');return document.documentElement.scrollWidth<=innerWidth&&[...c.querySelectorAll('*')].every(x=>x.scrollWidth<=x.clientWidth+1||getComputedStyle(x).display==='inline');})).toBe(true);
    // Trocar de ano mantém o relatório completo; um ano sem plano mostra só os registos.
    await page.locator('#rYear').selectOption('2024');await expect(page.locator('.yr-title')).toHaveText('Relatório completo de 2024');await expect(r).toContainText('Não há plano deste ano na app: mostra só os registos.');await expect(r).not.toContainText('Semanas previstas');
    await expect(secao(page,19)).toContainText('Registos (2):');await expect(secao(page,'sem')).toContainText('Arrumação da oficina');expect(Object.fromEntries(await linhas(r,'yr-sums'))).toEqual({'Registos de 2024, cada um contado uma vez':'3'});
    // Uma pesquisa volta à lista normal.
    await page.locator('#q').fill('19');await expect(page.locator('.yr')).toHaveCount(0);await expect(page.locator('#reportBody')).toContainText('Elevador 2 com porta afinada');
    await tocar(page.locator('#rYearFull'));await expect(page.locator('.yr')).toBeVisible();await tocar(page.locator('#rYearFull'));await expect(page.locator('.yr')).toHaveCount(0);expect(page.erros).toEqual([]);
  });

  test('a partir do ano que se está a ver, e a atualizar sozinho',async({context})=>{
    const {page,servidor}=await iniciar(context,pequenos,HOJE);await tocar(ano(page,2026));await completo(page);await expect(page.locator('.yr-title')).toHaveText('Relatório completo de 2026');
    // O registo de 30/12/2025 conta para a semana 1 de 2026 da ficha dele, mas não é um registo de 2026.
    await servidor.outro('registos_diarios/w1',diario('2025-12-29','Bombas verificadas',ficha(1,'Bombas')));
    await expect(secao(page,1)).toContainText('29/12/2025 — Concluído — Bombas verificadas');await expect(page.locator('.yr')).toContainText('A semana 1 começa em 29/12/2025: um registo dessa semana é de 2025, e por isso não conta nos registos de 2026.');
    expect(Object.fromEntries(await linhas(page.locator('.yr'),'yr-sums'))['Registos de 2026, cada um contado uma vez']).toBe('5');
    await tocar(page.locator('#goHomeBtn'));await expect(page.locator('#yearStrip')).toContainText('Estás a ver 2026');expect(await page.evaluate(()=>document.body.classList.contains('year-report'))).toBe(false);
  });
});

test.describe('impressão em A4',()=>{
  test.use({viewport:LARGURAS[0].viewport,hasTouch:true,isMobile:true});
  test('nada fica cortado, sem botões nem cabeçalho da app',async({context})=>{
    const dados=muitos(1500),comprido='Substituição de peças com uma descrição muito comprida, '.repeat(9)+'e a referência '+'ABC123'.repeat(20)+' FIM-DA-LINHA';
    dados.registos_diarios.comprido=diario('2026-08-12',comprido,ficha(19,'Elevadores'));dados.registos_diarios.folha=folha('2026-08-13',{agua:1,linhas:[comprido.replace('FIM','OUTRO')]});
    const {page}=await iniciar(context,dados,HOJE);await completo(page,2026);
    await page.emulateMedia({media:'print'});for(const id of ['tabPlano','syncbar','rYear','printReport','logoutBtn'])await expect(page.locator('#'+id)).toBeHidden();
    // Na largura útil de uma folha A4 (186 mm), nada sai para fora.
    await page.setViewportSize({width:703,height:1000});
    expect(await page.evaluate(()=>{const limite=document.querySelector('.yr').getBoundingClientRect();return [...document.querySelectorAll('.yr *')].filter(x=>{const r=x.getBoundingClientRect();return r.right>limite.right+1||r.left<limite.left-1;}).length+(document.documentElement.scrollWidth>703?1:0);})).toBe(0);
    expect(await page.locator('.yr').evaluate(x=>[getComputedStyle(x).color,getComputedStyle(x).backgroundColor])).toEqual(['rgb(0, 0, 0)','rgb(255, 255, 255)']);
    const pdf=await page.pdf({preferCSSPageSize:true});if(process.env.PMP_PDF)fs.writeFileSync(process.env.PMP_PDF,pdf);
    const paginas=pdf.toString('latin1').match(/\/MediaBox\s*\[[^\]]*\]/g);expect(paginas.length).toBeGreaterThan(3);
    for(const caixa of paginas){const [, ,l,a]=caixa.match(/[\d.]+/g).map(Number);expect([Math.round(l),Math.round(a)]).toEqual([595,842]);}
    await expect(page.locator('.yr')).toContainText('FIM-DA-LINHA');await expect(page.locator('.yr')).toContainText('OUTRO-DA-LINHA');
  });
});
