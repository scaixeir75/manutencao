// VISITAS-TIPO-001 — visitas preventivas, corretivas e «só visita». Empresas e frases inventadas; nunca se contacta o site nem o Firebase.
const {test,expect}=require('@playwright/test');
const {Servidor,preparar,abrirApp}=require('./sem-rede/servidor-simulado');
const {abrir,perguntar,avaliar,iso}=require('./assistente/motor.js');
const {diario,manual}=require('./assistente/dados.js');
test.use({trace:'off',serviceWorkers:'block',locale:'pt-PT',timezoneId:'Europe/Lisbon'});
const AGORA='2026-12-22T12:00:00';
// [o que se espera para a Fictinorte, frase]. «sim:» sem tipo: a linha só diz que esteve cá.
const frases=[
  ['sim:','Fictinorte'],['sim:','A Fictinorte'],['sim:','Fictinorte e Fictisul'],['sim:preventiva','Fictinorte MP'],['sim:preventiva','Fictinorte (M.P.)'],['sim:preventiva','Fictinorte - PMP'],['sim:preventiva','FICTINORTE, P.M.P.'],
  ['sim:corretiva','Reparação do triturador (Fictinorte)'],['sim:corretiva','Substituição da pega do frigorífico. (Fictinorte)'],['sim:corretiva','Reparação da bomba - Fictinorte'],['sim:corretiva','Reparação da bomba, Fictinorte'],['sim:corretiva','Limpeza das condutas Fictinorte'],['sim:corretiva','Afinação das portas com a Fictinorte'],['sim:corretiva','Fuga de água resolvida (Fictinorte)'],['sim:corretiva','Reparação da Fictinorte'],['sim:corretiva','Fictinorte reparação do portão'],
  ['sim:preventiva','Fictinorte man prev'],['sim:preventiva','Fictinorte - man. prev.'],['sim:preventiva','Manut. preventiva Fictinorte'],['sim:preventiva','Manutenção preventiva da Fictinorte'],['sim:preventiva','Presença da Fictinorte para o plano man. preventivo'],['sim:preventiva','Presença da Fictinorte, M.P.'],['sim:preventiva','presença da fictinorte pmp'],['sim:preventiva','Presença da Fictinorte ao abrigo da PMP'],['sim:preventiva','Presença da Fictinorte ao abrigo do P.M.P.'],['sim:preventiva','Fictinorte - manutenção mensal'],['sim:preventiva','Presença da Fictinorte para a manutenção trimestral dos elevadores'],['sim:preventiva','MANUTENCAO SEMESTRAL FICTINORTE'],['sim:preventiva','Presença da Fictinorte para manutenção anual do gerador'],['sim:preventiva','Presença da Fictinorte m.p.'],['sim:preventiva','Presença da Fictinorte manutençao preventica'],['sim:preventiva+corretiva','Presença da Fictinorte (ruídos e M.P.)'],['sim:preventiva','Limpeza das caleiras pela Fictinorte ao abrigo do P.M.P.'],['sim:preventiva','Manutenção dos elevadores mensal pela Fictinorte'],
  ['sim:corretiva','Presença da Fictinorte para reparar o elevador 2'],['sim:corretiva','Manutenção corretiva pela Fictinorte'],['sim:preventiva+corretiva','Fictinorte - manutenção preventiva e corretiva'],['sim:corretiva','Fictinorte - Instalação de um exaustor'],['sim:corretiva','Presença da Fictinorte devido aos alarmes'],['sim:','Presença da Fictinorte'],['sim:','A Fictinorte esteve cá'],['sim:corretiva','Presença da Fictinorte, não fez a preventiva, reparou só a porta'],
  ['sim:visita','Auditoria Fictinorte'],['sim:visita','Auditoria da Fictinorte'],['sim:visita','Inspeção Fictinorte'],['sim:visita','Inspecção dos elevadores pela Fictinorte'],['sim:visita','Fictinorte - inspeção do gás'],['sim:visita','Presença da Fictinorte para inspeção dos extintores'],['sim:visita','Recolha de amostras de água Fictinorte'],['sim:visita','Recolha de amostras de óleo pela Fictinorte'],['sim:visita','Fictinorte: recolha de amostras'],['sim:visita','Presença da Fictinorte para recolha de amostras de água'],['sim:visita','Vistoria Fictinorte'],['sim:visita','Fictinorte, auditoria'],['sim:corretiva','Presença da Fictinorte para inspeção e reparação do quadro'],['sim:visita','Realizada auditoria pela Fictinorte'],
  ['nao','Aguardamos reparação da porta (Fictinorte)'],['nao','Pedido de reparação do forno (Fictinorte)'],['nao','Solicitação de peças Fictinorte'],['nao','Envio do comando para reparação (Fictinorte)'],['nao','Contacto Fictinorte'],['nao','Auditoria Fictinorte adiada'],['nao','Próxima auditoria Fictinorte'],['nao','Pedido de auditoria à Fictinorte'],['nao','Orçamento para reparação do telhado (Fictinorte)'],
  ['duvida','Inspeção da carrinha Fictinorte'],['duvida','Relatório da auditoria Fictinorte'],['duvida','Bomba Fictinorte com ruído'],['duvida','Avaria no elevador (Fictinorte)'],['duvida','Porta não reparada (Fictinorte)'],['duvida','Entrega de material pela Fictinorte'],
  // DIARIO-FACIL-001: empresa já conhecida, com o nome no fim e a seguir a um equipamento
  ['sim:corretiva','Reparação da bomba Fictinorte'],['sim:corretiva','Substituição da bateria Fictinorte'],['sim:corretiva','Troca do motor do portão Fictinorte'],['sim:corretiva','Limpeza da fossa Fictinorte'],['sim:corretiva','Colocação de etiquetas Fictinorte'],['nao','Pedido de reparação da bomba Fictinorte'],['duvida','Substituição da bateria da Fictinorte'],['duvida','Lavagem do carro Fictinorte'],
  // recolhas e calibrações: só visita, mesmo trimestral ou anual
  ['sim:visita','Presença da Fictinorte p/ recolha das águas (trimestral)'],['sim:visita','Recolha de águas pela Fictinorte'],['sim:visita','Fictinorte - recolha de águas anual'],['sim:visita','Presença da Fictinorte para a calibração das balanças'],['sim:visita','Calibração anual dos aparelhos pela Fictinorte'],['sim:visita','Acompanhamento da Fictinorte para calibração dos termómetros'],['sim:corretiva','Presença da Fictinorte para calibração e reparação da balança'],['sim:preventiva','Fictinorte - manutenção anual e calibração'],
  // avaria e preventiva na mesma linha
  ['sim:preventiva+corretiva','Presença da Fictinorte (fugas e M.P.)'],['sim:preventiva+corretiva','Fictinorte - M.P. e reparação da porta'],['sim:preventiva+corretiva','Presença da Fictinorte, man. prev. e substituição do motor'],['sim:preventiva','Presença da Fictinorte para M.P. e limpeza'],['sim:preventiva','Substituição de correias e molas pela Fictinorte ao abrigo da M.P.'],['sim:preventiva','Fictinorte M.P. (afinação da porta 2)'],['sim:preventiva','Fictinorte - man. prev., sem avarias'],['sim:preventiva','Presença da Fictinorte, M.P. e teste de fugas'],
  // medições comparadas
  ['nao','Calibração (Cl): meu 0,31, Fictinorte 0,29'],['nao','pH: meu 7,2 / Fictinorte 7,1'],['nao','Cloro Fictinorte 0,24 e nós 0,26'],['nao','Contador: nosso 120, Fictinorte 118'],
  ['sim:corretiva','Fictisul fez a preventiva e a Fictinorte reparou a porta'],['sim:preventiva','Fictisul reparou a porta e a Fictinorte fez a preventiva'],['sim:preventiva','Presença da Fictinorte e da Fictisul para manutenção preventiva'],['sim:preventiva','Fictisul e Fictinorte - man. prev.'],['sim:','Presença da Fictinorte. Manutenção preventiva da Fictisul.'],['sim:corretiva','Preventiva da Fictisul; Fictinorte - reparação do estore']
];
const folha=(date,...reportItems)=>({...diario(date,'info',44,'Preenchimento assistido da Rotina Diária'),fichaNome:'Rotina Diária',structuredData:{templateId:'rotina-diaria-v1',source:'assisted_form',measurements:[{section:'water',item:'ph',type:'ph',value:7.2}],checks:[],reportItems}});
const registos_diarios={
  a:folha('2026-10-05','Fictinorte - Man. Prev.','Fictinorte - Reconfiguração do quadro'),
  b:folha('2026-10-12','Presença da Fictinorte','Troca do vidro do forno. (Fictisul)'),
  c:folha('2026-10-13','Presença da Fictinorte','Fictinorte - M.P.'),
  d:folha('2026-10-20','Fictisul','Auditoria Fictilab'),
  e:diario('2026-11-03','aviso','','Presença da Fictisul para a manutenção trimestral'),
  f:folha('2026-11-10','Recolha de amostras de água Fictilab','Aguardamos a Fictisul'),
  g:folha('2026-11-12','Colocação de batentes de borracha (Fictimarca)','Inspeção da carrinha Fictimóvel','Reparação da bomba doseadora (Fictidose)'),
  h:diario('2025-03-03','aviso','','Fictinorte, PMP'),
  i:folha('2026-12-02','Reparação do estore','Avaria no elevador')
};
const dados={registos_diarios,registos_fichas:{5:{o1:manual('2026-01-05','Concluído','Manutenção preventiva do queimador',{tech:'Fictichama'}),o2:manual('2026-10-07','Concluído','Troca do bico',{tech:'Fictichama'})}},memoria_tecnica:{}};
const PREV=[/Fictinorte: 3 preventivas/,/No total: 4 visitas \(3 preventivas e 2 corretivas\)/,/2026-10-13 — [^\n]*preventiva/,/2026-10-05 — Fictinorte - Man\. Prev\. — preventiva/,/2025-03-03/];
const perguntas=[
  {nome:'total, preventivas e corretivas, com o tipo em cada linha',tem:[/Fictinorte: 4 visitas/,/Preventivas: 3 · Corretivas: 2/,/Um dia teve preventiva e corretiva: conta nos dois tipos e uma só vez no total/,/2026-10-05 — Fictinorte - Man\. Prev\. — preventiva \/ Fictinorte - Reconfiguração do quadro — corretiva/,/2026-10-12 — Presença da Fictinorte — corretiva/],nao:[/Fictisul|Por confirmar/],p:['quantas vezes a Fictinorte esteve cá','qts vezes a fictinorte esteve ca','quantas veses veio a ficti norte','preventivas e corretivas da fictinorte']},
  {nome:'quantas preventivas',tem:PREV,nao:[/2026-10-12/,/Reconfiguração/],p:['quantas preventivas fez a Fictinorte','qtas preventibas fes a fictinorte','quantas man prev fez a ficti norte','quantas PMP fez a Fictinorte','quantas manutenções preventivas é que a fictinorte fez','mostra as preventivas da Fictinorte']},
  {nome:'última preventiva',tem:[/Última preventiva: 2026-10-13\./,...PREV],nao:[/2026-10-12/],p:['quando foi a última preventiva da Fictinorte','qd foi a ultima man prev da fictinorte','quando foi a ultima preventiva q a fictinorte fez']},
  {nome:'corretivas de um mês',tem:[/4 corretivas de 2 empresas, em outubro de 2026/,/Fictinorte — 2 corretivas/,/Fictisul — 2 corretivas/,/2026-10-05 — Fictinorte - Reconfiguração do quadro — corretiva/,/Por confirmar:[\s\S]*2026-10-07/],nao:[/Man\. Prev|M\.P\.|Auditoria|2026-11/],p:['quantas corretivas houve em outubro','quantas correctivas ouve em outubro','qts corretivas houve em out']},
  {nome:'que empresas fizeram preventivas',tem:[/2 empresas com 3 preventivas, em 2026/,/Fictinorte — 2 preventivas/,/Fictisul — 1 preventiva\b/,/2026-11-03/],nao:[/Fictilab|Fictidose|Fictimarca|2025-03-03|2026-10-12/],p:['que empresas fizeram preventivas este ano','q empresas fizeram preventivas este ano','quem fez preventivas este ano','quais as empresas que fizeram preventivas em 2026']},
  {nome:'só visita: auditoria e amostras',tem:[/Fictilab: 2 visitas/,/Preventivas: 0 · Corretivas: 0 · Só visita: 2/,/Auditoria Fictilab — só visita/],p:['quantas vezes a Fictilab esteve cá']},
  {nome:'nenhuma desse tipo',tem:[/Não encontrei nenhuma visita corretiva confirmada de «Fictilab»/,/No total: 2 visitas/],p:['quantas corretivas fez a Fictilab']},
  {nome:'uma marca não é uma visita',tem:[/Não encontrei nenhuma visita confirmada/,/Por confirmar:[\s\S]*2026-11-12/],p:['quantas vezes veio a Fictimarca','quantas vezes veio a Fictimóvel']},
  {nome:'todas as empresas',tem:[/4 empresas e 9 visitas, em 2026/,/Preventivas: 3 · Corretivas: 5 · Só visita: 2/,/Fictidose — 1 visita: 1 corretiva/,/Por confirmar:[\s\S]*Fictimarca[\s\S]*Fictimóvel/],p:['que empresas estiveram cá este ano']},
  {nome:'continuar a conversa',tem:[/Fictinorte: 2 preventivas, em outubro de 2026/],nao:[/2025-03-03/],p:[['quantas vezes veio a Fictinorte','e preventivas?','e em outubro?']]},
  {nome:'continuar com o outro tipo',tem:[/Fictinorte: 2 corretivas/],p:[['quantas preventivas fez a Fictinorte','quantas foram corretivas?']]},
  {nome:'continuar com outra empresa',tem:[/Fictisul: 1 preventiva\b/],nao:[/Fictinorte/],p:[['quantas preventivas fez a Fictinorte','e a Fictisul?']]},
  {nome:'perguntas sobre equipamentos não são visitas',tem:[/Não encontrei/],nao:[/visitas?\b|empresas?\b/],p:['quantas manutenções preventivas teve o elevador','quando foi a última preventiva do gerador']}
];

test('cada frase: conta ou não, e de que tipo é',async({page})=>{
  await abrir(page,{agora:AGORA,dados});
  const lidas=await page.evaluate(lista=>lista.map(([,texto])=>{
    aiQuestionMemo={};
    try{
      const linha=readAiVisitLine(texto),empresas=['fictinorte','fictisul'].map(id=>({name:id,ids:[id]})),marcas=new Set();
      empresas.forEach(e=>findAiMentions(linha,e,empresas).forEach(([a,b])=>{for(let i=a;i<b;i+=1)marcas.add(i);}));
      return findAiMentions(linha,empresas[0],empresas).map(([a,b])=>{const v=judgeAiVisit(linha,a,b,i=>marcas.has(i));return v==='sim'?'sim:'+readAiVisitTypes(linha,a,b,i=>marcas.has(i)).join('+'):v;}).join();
    }finally{aiQuestionMemo=null;}
  }),frases);
  expect(lidas.map((lida,i)=>[lida,frases[i][1]])).toEqual(frases);
});
for(const caso of perguntas)test('pergunta — '+caso.nome,async({page})=>{
  const erros=[];page.on('pageerror',e=>erros.push(e.message));await abrir(page,{agora:AGORA,dados});
  const respostas=await perguntar(page,caso.p);
  expect(caso.p.map((p,i)=>({p,falhas:avaliar(caso,respostas[i]),resposta:respostas[i].texto})).filter(item=>item.falhas.length)).toEqual([]);expect(erros).toEqual([]);
});

for(const [nome,ecra] of [['390 px, com o dedo',{viewport:{width:390,height:844},hasTouch:true,isMobile:true}],['1366 px, com o rato',{viewport:{width:1366,height:768}}]])test.describe(nome,()=>{
  test.use(ecra);
  test('perguntar nos dois painéis, só com toques, e nada muda nos registos',async({context})=>{
    const antes=structuredClone(registos_diarios),servidor=new Servidor({registos_diarios:structuredClone(registos_diarios)});
    await preparar(context,servidor);await context.clock.setFixedTime(new Date(AGORA));const page=await abrirApp(context,servidor);await expect(page.locator('#syncText')).toHaveText('Sincronizado');
    const tocar=alvo=>ecra.hasTouch?alvo.tap():alvo.click();
    const casos=[['quantas vezes a Fictinorte esteve cá',[/4 visitas/,/Preventivas: 3 · Corretivas: 2/]],['qtas preventivas fez a fictinorte',[/3 preventivas/]],['quando foi a última preventiva da Fictinorte',[/Última preventiva: 2026-10-13/]],['quantas corretivas houve em outubro',[/4 corretivas de 2 empresas/]],['que empresas fizeram preventivas este ano',[/2 empresas com 3 preventivas/]]];
    const limparPergunta=async alvo=>{if(await alvo.isVisible())await tocar(alvo);};
    const correr=async (limpar,caixa,enviar,resposta)=>{
      for(const [pergunta,certo] of casos){
        await limparPergunta(page.locator(limpar));await tocar(page.locator(caixa));await page.keyboard.type(pergunta);await tocar(page.locator(enviar));
        const texto=iso(await page.locator(resposta).innerText());for(const parte of certo)expect(texto,pergunta).toMatch(parte);
        expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
      }
    };
    await tocar(page.locator('#planAiHelper .ai-helper-toggle'));await correr('#planAiClearBtn','#planAiInput','#planAiGenerateBtn','#planAiResponse');
    // O painel aberto tapa os separadores: recolhe-se primeiro.
    await tocar(page.locator('#planAiHelper .ai-helper-toggle'));await tocar(page.getByRole('button',{name:'REGISTOS DIÁRIOS',exact:true}));await tocar(page.locator('#diaryView .ai-helper-toggle'));await correr('#aiClearBtn','#aiDiaryInput','#aiGenerateBtn','#aiGeneralResponse');
    expect(servidor.dados.registos_diarios).toEqual(antes);expect(Object.keys(servidor.dados.memoria_tecnica)).toEqual([]);expect(page.erros).toEqual([]);
  });
});
