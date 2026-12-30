// IMPORTAR-EMPRESAS-001 — visitas de empresas no Assistente, na app verdadeira, com Firebase simulado e empresas inventadas.
const {test,expect}=require('@playwright/test');
const {abrir,perguntar,avaliar}=require('./assistente/motor.js');
const {diario,manual}=require('./assistente/dados.js');
const {frases,dados,perguntas,correntes}=require('./assistente/visitas.js');
test.use({channel:process.env.PMP_PLAYWRIGHT_CHANNEL||(process.platform==='win32'?'msedge':undefined),trace:'off',serviceWorkers:'block'});
// A app só fica pronta com algum registo de fichas.
const OUTRA={5:{o1:manual('2026-01-05','Concluído','Limpeza do filtro')}};
const AGORA='2026-12-22T12:00:00';

test('cada frase: esteve cá, não conta ou fica por confirmar',async({page})=>{
  await abrir(page,{agora:AGORA,dados});
  const vereditos=await page.evaluate(lista=>lista.map(([,texto])=>{
    aiQuestionMemo={};
    try{
      const linha=readAiVisitLine(texto),empresas=['fictinorte','fictisul','fictilar'].map(id=>({name:id,ids:[id]})),marcas=new Set();
      empresas.forEach(e=>findAiMentions(linha,e,empresas).forEach(([a,b])=>{for(let i=a;i<b;i+=1)marcas.add(i);}));
      return findAiMentions(linha,empresas[0],empresas).map(([a,b])=>judgeAiVisit(linha,a,b,i=>marcas.has(i))).join();
    }finally{aiQuestionMemo=null;}
  }),frases);
  expect(frases.map(([esperado,texto],i)=>({texto,esperado,veredito:vereditos[i]})).filter(item=>item.veredito!==item.esperado)).toEqual([]);
});
test('frases correntes não inventam empresas',async({page})=>{
  await abrir(page,{agora:AGORA,dados:{registos_diarios:Object.fromEntries(correntes.map((texto,i)=>['c'+i,diario('2026-12-'+String(i%20+1).padStart(2,'0'),'info','',texto)])),registos_fichas:OUTRA,memoria_tecnica:{}}});
  const [resposta]=await perguntar(page,['que empresas estiveram cá em dezembro?']);
  expect(resposta.texto).toContain('Não encontrei nenhuma visita confirmada de uma empresa em dezembro de 2026');expect(resposta.texto).not.toMatch(/Antunes|Ramiro|João|Escadas/);
});
test('os textos dos registos nunca são lidos como código',async({page})=>{
  await abrir(page,{agora:AGORA,dados:{registos_diarios:{h:diario('2026-12-01','info','','Presença da Ficti<img src=x onerror="window.mau=1"> hoje')},registos_fichas:OUTRA,memoria_tecnica:{}}});
  await perguntar(page,['que empresas estiveram cá em dezembro?','quantas vezes veio a ficti']);expect(await page.evaluate(()=>window.mau)).toBeUndefined();
});
for(const caso of perguntas)test('pergunta — '+caso.nome,async({page})=>{
  const erros=[];page.on('pageerror',e=>erros.push(e.message));await abrir(page,{agora:AGORA,dados});
  const respostas=await perguntar(page,caso.p);
  expect(caso.p.map((p,i)=>({p,falhas:avaliar(caso,respostas[i]),resposta:respostas[i].texto})).filter(item=>item.falhas.length)).toEqual([]);
  expect(await page.evaluate(()=>escritas.filter(p=>!p.startsWith('registos_fichas')))).toEqual([]);expect(erros).toEqual([]);
});
