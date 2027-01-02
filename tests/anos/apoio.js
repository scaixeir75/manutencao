// ANOS-001 — abrir a app com o servidor simulado, numa data escolhida, e tocar como uma pessoa. Nunca se contacta o site nem o Firebase.
const {expect}=require('@playwright/test');
const {Servidor,preparar,abrirApp}=require('../sem-rede/servidor-simulado');
const LARGURAS=[{nome:'390 px',viewport:{width:390,height:844},hasTouch:true,isMobile:true},{nome:'1366 px',viewport:{width:1366,height:900},hasTouch:false,isMobile:false}];
const CANAL={channel:process.env.PMP_PLAYWRIGHT_CHANNEL||(process.platform==='win32'?'msedge':undefined),trace:'off',serviceWorkers:'block',locale:'pt-PT',timezoneId:'Europe/Lisbon'};
async function iniciar(context,dados,agora){
  const servidor=new Servidor(structuredClone(dados));await preparar(context,servidor);await context.clock.install({time:new Date(agora)});
  const page=await abrirApp(context,servidor);await expect(page.locator('#syncText')).toHaveText('Sincronizado');
  return {servidor,page};
}
// Um toque no telemóvel, um clique no computador: nunca um evento inventado.
const tocar=async alvo=>{if(await alvo.page().evaluate(()=>navigator.maxTouchPoints>0))await alvo.tap();else await alvo.click();};
const anos=page=>page.locator('#yearTabs .year-tab').allTextContents();
const ano=(page,n)=>page.locator(`#yearTabs .year-tab[data-year="${n}"]`);
// ANOS-002: não há faixa. O que vem a seguir aos botões de ano fica logo por baixo deles, sem espaço vazio.
async function semFaixa(page,quando=''){
  await expect(page.locator('#planoArea'),quando).not.toContainText(/Estás a ver|Voltar a \d/);
  expect(await page.evaluate(()=>{const fim=document.getElementById('yearTabs').getBoundingClientRect().bottom,seguinte=[...document.querySelectorAll('#planoArea > :not(#yearTabs)')].map(e=>e.getBoundingClientRect()).filter(r=>r.height).map(r=>r.top);return Math.round(Math.min(...seguinte)-fim);}),quando).toBe(12);
}
// O ano aceso e a semana escolhida.
async function aVer(page,n,semana,quando=''){await expect(page.locator('#yearTabs .sel'),quando).toHaveText(String(n));await expect(page.locator('#weekInput'),quando).toHaveValue(String(semana));await semFaixa(page,quando);}
const grupo=(raiz,n)=>raiz.locator(`.year-group[data-key="${n}"]`);
const cabeca=(raiz,n)=>grupo(raiz,n).locator('summary');
const aberto=(raiz,n)=>grupo(raiz,n).evaluate(g=>g.open);
const passar=async(page,quando)=>{await page.clock.setSystemTime(new Date(quando));await page.clock.runFor(61000);};
module.exports={LARGURAS,CANAL,iniciar,tocar,anos,ano,semFaixa,aVer,grupo,cabeca,aberto,passar,expect};
