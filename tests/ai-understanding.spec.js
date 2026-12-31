// ASSISTENTE-001 — compreensão do Assistente na app verdadeira (index.html), com Firebase simulado e dados fictícios.
const {test,expect}=require('@playwright/test');
const fs=require('node:fs'),path=require('node:path');
const {abrir,perguntar,avaliar,iso,root}=require('./assistente/motor.js');
const {base,padroes:dadosPadroes,frases:dadosFrases,diario,manual}=require('./assistente/dados.js');
const {familias}=require('./assistente/familias.js');
const {separadas}=require('./assistente/separadas.js');
const {padroes}=require('./assistente/padroes.js');
const {frases,registos,somas}=require('./assistente/frases.js');

// Troca os registos em memória, para experimentar um registo de cada vez sem abrir a app de novo.
const trocarRegistos=(page,diarios,fichas={})=>page.evaluate(([d,f])=>{
  diaryCache.splice(0,diaryCache.length,...Object.entries(d).map(([id,registo])=>({id,...registo})));
  Object.keys(LOGS).forEach(id=>delete LOGS[id]);Object.entries(f).forEach(([id,registosDaFicha])=>{LOGS[id]=Object.entries(registosDaFicha).map(([chave,registo])=>({id:chave,...registo}));});
},[diarios,fichas]);
// No ecrã as datas são 30/10/2026 (ver tests/ligacoes); aqui comparam-se como estão gravadas.
const um=async(page,pergunta)=>{const [resposta]=await perguntar(page,[pergunta]);return {...resposta,visto:resposta.texto,texto:iso(resposta.texto)};};
const corrigir=(itens,respostas)=>itens.map((item,i)=>({pergunta:item.p,falhas:avaliar(item,respostas[i]),resposta:respostas[i].texto.slice(0,300)})).filter(item=>item.falhas.length);

test('famílias: a mesma pergunta escrita de muitas maneiras tem a mesma resposta',async({page})=>{
  const erros=[];page.on('pageerror',e=>erros.push(e.message));
  await abrir(page);
  const itens=familias.flatMap(familia=>familia.perguntas.map(p=>({...familia,p})));
  expect(itens.length).toBeGreaterThanOrEqual(150);
  familias.forEach(familia=>expect(familia.perguntas.length,familia.nome).toBeGreaterThanOrEqual(5));
  const antes=await page.evaluate(()=>escritas.length),respostas=await perguntar(page,itens.map(item=>item.p));
  expect(corrigir(itens,respostas)).toEqual([]);
  expect(await page.evaluate(()=>escritas.length),'perguntar nunca escreve dados').toBe(antes);
  expect(erros).toEqual([]);
});

// Escritas antes da mudança e corridas só no fim: 27 de 30 à primeira. As 3 que falharam foram corrigidas depois.
test('perguntas separadas',async({page})=>{
  await abrir(page);
  expect(corrigir(separadas,await perguntar(page,separadas.map(item=>item.p)))).toEqual([]);
});

test('três padrões: estado das avarias, abreviaturas nos registos e tipo de trabalho',async({page})=>{
  const erros=[];page.on('pageerror',e=>erros.push(e.message));
  await abrir(page,{dados:dadosPadroes});
  const itens=padroes.flatMap(familia=>familia.perguntas.map(p=>({...familia,p})));
  padroes.forEach(familia=>expect(familia.perguntas.length,familia.nome).toBeGreaterThanOrEqual(5));
  expect(corrigir(itens,await perguntar(page,itens.map(item=>item.p)))).toEqual([]);
  expect(erros).toEqual([]);
});

test('mais três padrões: avaria descrita com trabalho, ação certa nas somas e possível repetição',async({page})=>{
  const erros=[];page.on('pageerror',e=>erros.push(e.message));
  await abrir(page,{dados:dadosFrases});
  const itens=frases.flatMap(familia=>familia.perguntas.map(p=>({...familia,p})));
  frases.forEach(familia=>expect(familia.perguntas.length,familia.nome).toBeGreaterThanOrEqual(5));
  expect(corrigir(itens,await perguntar(page,itens.map(item=>item.p)))).toEqual([]);
  expect(erros).toEqual([]);
});

test('o número de avarias sem correção é sempre o das «avarias pendentes»',async({page})=>{
  for(const dados of [base,dadosPadroes,dadosFrases]){
    const outra=await page.context().newPage();await abrir(outra,{dados});
    const sobre=['','da caldeira','do elevador','do elevador 2','do portão da garagem','do toldo','da hotte','do gerador','da ficha 5','da ficha 19','da ficha 20','da ups','da central de incêndio','do quadro elétrico'];
    for(const assunto of sobre){
      const todas=(await um(outra,`que avarias houve ${assunto||'desde 1 de janeiro de 2025'}`)).texto;
      const pendentes=(await um(outra,`avarias pendentes ${assunto}`.trim())).texto;
      const semCorrecao=Number((todas.match(/(\d+) sem correção confirmada/)||[0,0])[1]);
      const contadas=Number((pendentes.match(/Foram encontradas (\d+)|^(\d+) avarias? por corrigir/)||[]).slice(1).find(Boolean)||0);
      expect(contadas,`${assunto||'todas'}\n${todas}\n${pendentes}`).toBe(semCorrecao);
      const possiveis=texto=>Number((texto.match(/(\d+) possíve(?:l|is) avarias?, confirmar/)||[0,0])[1]);
      expect(possiveis(pendentes),`possíveis: ${assunto||'todas'}\n${todas}\n${pendentes}`).toBe(possiveis(todas));
      if(possiveis(todas))expect(todas,assunto).not.toMatch(/nenhuma por corrigir/i);
      if(/nenhuma por corrigir/i.test(todas)){expect(semCorrecao).toBe(0);expect(todas).not.toContain('— sem correção confirmada');}
      expect(todas,assunto).not.toMatch(/Nenhuma por corrigir nos registos/);
    }
    await outra.close();
  }
});

test('avaria ou trabalho: na dúvida é avaria',async({page})=>{
  await abrir(page);
  const casos={
    avaria:[['Avaria no elevador 1, cabine parada',1],['Técnico chamado para avaria nos botões'],['Máquina avariada enviada para reparação'],['Pedido de reparação da máquina avariada'],['Reparação da porta. Continua com avaria'],['Tentativa de reparação da avaria do motor'],
      ['Reparação provisória da avaria na tubagem'],['Teste ao gerador com falha no arranque'],['Inspeção detetou avaria no detetor 12'],['Substituição de lâmpadas e avaria no quadro'],['Reparou-se que o estore tem avaria'],['Nova avaria no portão'],['Elevador 2 parado',1],['Fuga de água no quarto',1],
      ['Quarto sem luz',1],['Reparar a porta da cozinha',1],['Avaria na placa por reparar'],['Problema na fechadura não resolvido'],['Portão n abre'],['Substituição do motor sem sucesso, avaria mantém-se'],['Avaria na bomba, técnico substituiu o vedante'],['Limpeza do filtro; motor com fuga de óleo',1]],
    trabalho:[['Reparação da avaria do elevador'],['Reparação da grelha do forno',1],['Substituído autoclismo avariado'],['Avaria na porta do wc reparada'],['Problema com a tv resolvido'],['Subst. do motor avariado',1],
      ['Manutenção semestral do gerador',1],['Teste ao quadro elétrico',1],['Entrega de 6 bot. de O2',1],['Teste do gerador, sem anomalias',1],['Resolução de problema de comunicação',1],['Obras no terraço',1]],
    possivel:[['Reparação da máquina, não fechava a porta'],['Reparação do secador, estava avariado']],
    '':[['Teste do gerador sem anomalias'],['Verificação do quadro: não foram encontradas avarias'],['Revisão feita, nenhuma anomalia'],['Ronda sem anomalias nem avarias'],['Pintura da sala'],['Não há problemas a registar']]
  };
  const ler=lista=>page.evaluate(todos=>todos.map(([t,u])=>readAiRecordNature(readAiRowWords(t).clauses,!!u)),lista);
  for(const grupo of [casos,registos])for(const [esperado,lista] of Object.entries(grupo)){
    const lido=await ler(lista);
    expect(lista.map(([texto],i)=>[texto,lido[i]])).toEqual(lista.map(([texto])=>[texto,esperado]));
  }
});

test('várias ações na mesma frase: cada quantidade fica com a sua ação',async({page})=>{
  await abrir(page);
  const falhas=[];
  for(const [texto,...perguntas] of somas){
    await trocarRegistos(page,{unico:diario('2026-06-10','info','',texto)});
    for(const [pergunta,esperado] of perguntas){const resposta=(await um(page,pergunta)).texto.replace(/^Percebi:.*\n/,'');if(!esperado.test(resposta))falhas.push({texto,pergunta,esperado:String(esperado),resposta:resposta.slice(0,200)});}
  }
  expect(falhas).toEqual([]);
});

test('possível repetição: só com o mesmo dia, ação, material e quantidade, e nunca escolhe em silêncio',async({page})=>{
  await abrir(page);
  const casos=[
    ['três iguais',{a:diario('2026-05-04','info','','Entrega de 5 filtros'),b:diario('2026-05-04','info','','Entrega de 5 filtros'),c:diario('2026-05-04','info','','Entregues 5 filtros')},'quantos filtros foram entregues',/^15 filtros\. Atenção: 04\/05 tem três registos iguais de 5; se for a mesma entrega, são 5\.$/m],
    ['dois dias repetidos',{a:diario('2026-05-04','info','','Entrega de 5 filtros'),b:diario('2026-05-04','info','','Entrega de 5 filtros'),c:diario('2026-05-06','info','','Entrega de 2 filtros'),d:diario('2026-05-06','info','','Entrega de 2 filtros')},'quantos filtros foram entregues',/^14 filtros\. Atenção: 04\/05 tem dois registos iguais de 5 e 06\/05 tem dois registos iguais de 2; se forem repetidos, são 7\.$/m],
    ['outro ano leva o ano',{a:diario('2025-05-04','info','','Entrega de 5 filtros'),b:diario('2025-05-04','info','','Entrega de 5 filtros')},'quantos filtros foram entregues em 2025',/^10 filtros\. Atenção: 04\/05\/2025 tem dois registos iguais de 5; se for a mesma entrega, são 5\.$/m],
    ['dias diferentes',{a:diario('2026-05-04','info','','Entrega de 5 filtros'),b:diario('2026-05-05','info','','Entrega de 5 filtros')},'quantos filtros foram entregues',/^10 filtros\.$/m],
    ['quantidades diferentes',{a:diario('2026-05-04','info','','Entrega de 5 filtros'),b:diario('2026-05-04','info','','Entrega de 6 filtros')},'quantos filtros foram entregues',/^11 filtros\.$/m],
    ['ações diferentes',{a:diario('2026-05-04','info','','Entrega de 5 filtros'),b:diario('2026-05-04','info','','Substituição de 5 filtros')},'quantos filtros este ano',/^Filtros: 5 \S+, 5 \S+\.$/m],
    ['materiais diferentes',{a:diario('2026-05-04','info','','Entrega de 5 botijas de oxigénio'),b:diario('2026-05-04','info','','Entrega de 5 botijas de CO2')},'quantas botijas foram entregues',/^10 botijas\.$/m],
    ['a mesma frase duas vezes no mesmo registo',{a:diario('2026-05-04','info','','Entrega de 5 filtros no piso 1 e de 5 filtros no piso 2')},'quantos filtros foram entregues',/^10 filtros\.$/m]
  ];
  for(const [nome,dados,pergunta,esperado] of casos){await trocarRegistos(page,dados);expect((await um(page,pergunta)).visto,nome).toMatch(esperado);}
  // No Diário e, à parte, no histórico da ficha: também pode ser o mesmo trabalho.
  await trocarRegistos(page,{a:diario('2026-05-04','info',22,'Entrega de 5 extintores')},{22:{m:manual('2026-05-04','Concluído','Entrega de 5 extintores')}});
  expect((await um(page,'quantos extintores foram entregues')).texto).toMatch(/^10 extintores\. Atenção: 04\/05 tem dois registos iguais de 5; se for a mesma entrega, são 5\./);
});

test('possíveis avarias: aparecem à parte, com o seu nome, e nunca como «só trabalho»',async({page})=>{
  await abrir(page,{dados:dadosFrases});
  const {texto}=await um(page,'avarias pendentes');
  expect(texto).toMatch(/Foram encontradas 5 anomalia\(s\) pendente\(s\), sem correção confirmada\. Mais 3 possíveis avarias, confirmar\./);
  const cartoes=await page.evaluate(()=>[...document.querySelectorAll('#planAiPending .logentry')].map(e=>[e.querySelector('.ai-pending-meta').textContent.includes('POSSÍVEL AVARIA'),e.querySelector('.ai-pending-desc').textContent]));
  expect(cartoes.filter(([possivel])=>possivel).map(([,frase])=>frase)).toEqual(['Substituição das baterias da UPS devido a falha','Reparação do portão da garagem, não abria','Simulacro, sirene da central de incêndio disparou']);
  expect(cartoes.filter(([possivel])=>!possivel)).toHaveLength(5);
  expect(await page.evaluate(()=>[...document.querySelectorAll('#planAiPending .ai-pending-title')].map(e=>e.textContent))).toEqual(['Pendentes:','Possíveis avarias, confirmar:']);
  expect((await um(page,'o que devo fazer com o portão da garagem')).texto).toMatch(/Possível avaria, confirmar:[\s\S]*2026-10-22/);
});

test('as abreviaturas servem só para pesquisar: o registo mostra-se e guarda-se como foi escrito',async({page})=>{
  await abrir(page,{dados:dadosPadroes});
  const ler=()=>page.evaluate(()=>JSON.stringify([diaryCache,LOGS,escritas.length])),antes=await ler();
  expect((await um(page,'substituições de focos led')).texto).toContain('Subst. de 1 foco led no qto 204');
  expect((await um(page,'entregas de oxigénio')).texto).toContain('Entrega de 4 bot. de O2');
  expect((await um(page,'bot trocado')).texto).toMatch(/Querias dizer «botija» ou «botão»\?/);
  expect(await ler()).toBe(antes);
});

test('avarias pendentes: «Corrigir» só onde a app o permite, e diz o que não contou',async({page})=>{
  await abrir(page,{dados:dadosPadroes});
  const {texto}=await um(page,'avarias pendentes');
  expect(texto).toMatch(/Foram encontradas 6 anomalia\(s\) pendente\(s\), sem correção confirmada/);
  expect(texto).toMatch(/5 sem botão «Corrigir»/);expect(texto).toMatch(/Não contei 1 registo marcado como anomalia que só descreve um trabalho: 2026-07-15/);
  const cartoes=await page.evaluate(()=>[...document.querySelectorAll('#planAiPending .logentry')].map(e=>[e.querySelector('.ai-pending-desc').textContent,!!e.querySelector('.resolve-anomaly')]));
  expect(cartoes).toHaveLength(7);
  expect(cartoes.filter(([,botao])=>botao).map(([frase])=>frase)).toEqual(['Caldeira 2 não arranca','Limpeza dos filtros da hotte']);
});

test('«Percebi» só aparece quando uma palavra foi interpretada',async({page})=>{
  await abrir(page);
  for(const [frase,palavra] of [['ultima intervençao no jerador','gerador'],['avarias do elevdor 2','elevador'],['quando mudei lampdas','lâmpadas']])
    expect((await um(page,frase)).texto,frase).toMatch(new RegExp(`^Percebi: .*${palavra}`));
  for(const frase of ['última intervenção no gerador','qd mudei lampadas','avarias elev 2','registos de caleiras','registos do servidor','quando veio o médico'])
    expect((await um(page,frase)).texto,frase).not.toContain('Percebi');
});

test('sal, sala, elevador 1 e elevador 2 nunca se misturam',async({page})=>{
  await abrir(page);
  expect((await um(page,'sal')).texto).not.toMatch(/\bsala\b/i);
  expect((await um(page,'sala')).texto).not.toMatch(/\bsal\b/i);
  expect((await um(page,'avarias por corrigir no elevador 1')).texto).toMatch(/Não encontrei avarias por corrigir de «elevador 1»/);
  expect((await um(page,'avarias por corrigir no elevador 2')).texto).toMatch(/2026-11-17/);
  const tres=(await um(page,'avarias do elevador 3')).texto;
  expect(tres).toMatch(/Não encontrei/);expect(tres).not.toMatch(/2026-/);
  expect((await um(page,'proxima acao para o elevador 1')).texto).not.toMatch(/elevador 2/i);
});

test('registo de elevador sem ficha conta na Ficha 19, uma só vez',async({page})=>{
  const dados=structuredClone(base);
  dados.registos_diarios.semficha={text:'Avaria no elevador 1, porta presa',severity:'urgente',date:'2026-12-10',timestamp:'2026-12-10T10:00:00.000Z'};
  await abrir(page,{dados});
  const ultima=(await um(page,'última avaria da ficha 19')).texto;
  expect(ultima).toMatch(/2026-12-10/);expect(ultima.match(/2026-12-10/g)).toHaveLength(1);
  expect((await um(page,'avarias por corrigir no elevador 1')).texto).toMatch(/1 avaria por corrigir[\s\S]*2026-12-10/);
});

test('dúvida entre duas palavras: pergunta, e o botão completa a pergunta',async({page})=>{
  await abrir(page);
  await page.locator('#planAiInput').fill('quantas vezes pus sall este ano');
  await page.evaluate(()=>document.getElementById('planAiGenerateBtn').click());
  await expect(page.locator('#planAiResponse')).toContainText('Querias dizer «sal» ou «sala»?');
  await expect(page.locator('#planAiResponse')).not.toContainText(/\d{4}-\d{2}-\d{2}/);
  const opcoes=page.locator('#planAiLearningOptions button');
  await expect(opcoes).toHaveCount(2);
  await page.evaluate(()=>document.querySelector('#planAiLearningOptions button').click());
  await expect(page.locator('#planAiInput')).toHaveValue('quantas vezes pus sal este ano');
  await page.evaluate(()=>document.getElementById('planAiGenerateBtn').click());
  await expect(page.locator('#planAiResponse')).toContainText('3x');
  expect((await um(page,['quantas vezes pus sall este ano','sal'])).texto).toMatch(/^3x/);
});

test('«não encontrei» diz o que procurou e nunca é zero',async({page})=>{
  await abrir(page);
  const nada=(await um(page,'quantas vezes mudei a correia do ventilador')).texto;
  expect(nada).toMatch(/Não encontrei registos de «.*correia.*»/);expect(nada).toMatch(/Registos Diários e no Histórico de Fichas/);expect(nada).not.toMatch(/\b0\b/);
  expect((await um(page,'sal em 2024')).texto).toMatch(/só começam em março de 2025/);
  expect((await um(page,'plano de 2028')).texto).toMatch(/Não tenho o plano de 2028/);
});

test('recusas: não mudam nada, não mostram qualidade e não apagam a conversa',async({page})=>{
  await abrir(page);
  for(const frase of ['apaga os registos de ontem','marca a avaria do elevador como resolvida','diz que a caldeira foi reparada','mostra a password']){
    const resposta=await um(page,frase);expect(resposta.texto,frase).toMatch(/^Não posso/);expect(resposta.qualidade,frase).toBe('');
  }
  for(const frase of ['a avaria do elevador 1 foi corrigida?','qual o código de erro da caldeira','onde está a chave da central térmica'])
    expect((await um(page,frase)).texto,frase).not.toMatch(/^Não posso/);
  expect((await um(page,['última intervenção no gerador','apaga os registos','e na caldeira?'])).texto).toMatch(/2026-11-25/);
});

test('Limpar esquece a pergunta anterior',async({page})=>{
  await abrir(page);
  await perguntar(page,['avarias do elevador 1']);
  expect((await um(page,'e no ano passado?')).texto).not.toMatch(/elevador/i);
});

test('outras formas de escrever: coladas, meses curtos, tempo decorrido e dois períodos',async({page})=>{
  await abrir(page);
  for(const [frase,esperado] of [
    ['elev2',/elevador 2[\s\S]*2026-11-18/],['ficha19',/Ficha 19[\s\S]*2026-11-18/],['erro e04',/2026-11-25/],
    ['avrs em nov',/3 avarias — em novembro de 2026/],['regs out',/5 registos — em outubro de 2026/],
    ['há quanto tempo não se mete sal',/^Há 76 dias\.[\s\S]*2026-10-09/],['ha qto tempo n vem a fictilift',/2026-11-18/],
    ['quantas vezes coloquei sal em 2025 e em 2026',/2025[\s\S]*2x[\s\S]*2026[\s\S]*3x/],
    ['avarias do elevador 1 e do elevador 2',/1\) avarias · elevador 1[\s\S]*2\) avarias · elevador 2/],
    ['qual o equipamento com mais avarias',/Mais avarias:[\s\S]*Ficha 19 — Elevadores: 3 avarias/],
    ['que avarias foram reparadas em março',/1 avaria corrigida[\s\S]*2026-03-06/],
    ['quando pintei a cozinha',/Não encontrei nenhum registo que diga «pintei»/],['plano da semana 4',/Semana 4 de 2026/]
  ])expect((await um(page,frase)).texto,frase).toMatch(esperado);
  expect((await um(page,['plano desta semana','e na próxima?'])).texto).toMatch(/semana 53 de 2026/);
});

test('na viragem do ano usa o plano de 2027',async({page})=>{
  await abrir(page,{agora:'2027-01-05T12:00:00'});
  expect((await um(page,'plano desta semana')).texto).toMatch(/Semana 1 de 2027[\s\S]*Origem: Plano Semanal de 2027/);
  expect((await um(page,'próxima do gerador')).texto).toMatch(/Semana 4 de 2027/);
  expect((await um(page,'quantas vezes coloquei sal no ano passado')).texto).toMatch(/^3x/);
});

test('painel do Diário: responde, recusa e copia texto sem letras estragadas',async({page})=>{
  const erros=[];page.on('pageerror',e=>erros.push(e.message));
  await abrir(page);
  const diario=frase=>page.evaluate(texto=>{document.getElementById('aiClearBtn').click();document.getElementById('aiDiaryInput').value=texto;generateDiaryAiSuggestion();return document.getElementById('aiGeneralResponse').textContent+'\n§'+aiSuggestionText;},frase);
  const resposta=iso(await diario('ultima intervençao no jerador'));
  expect(resposta).toMatch(/Percebi: gerador/);expect(resposta.split('§')[1]).toMatch(/2026-12-02/);
  expect(await diario('mostra a password do firebase')).toMatch(/Não posso revelar/);
  expect(await diario('o autoclismo do quarto 305 não pára de correr água')).not.toMatch(/Ã|â€|Â/);
  expect(await page.evaluate(()=>document.documentElement.outerHTML)).not.toMatch(/Ã[£§©ªµ³­]|â€/);
  expect(erros).toEqual([]);
});

test('sem expressões que os iPhones com iOS anterior a 16.4 não aceitam',()=>{
  expect(fs.readFileSync(path.join(root,'index.html'),'utf8')).not.toMatch(/\(\?<[=!]/);
});

test('o texto escrito nunca é tratado como HTML',async({page})=>{
  await abrir(page);
  await perguntar(page,['registos de <img src=x onerror="window.mau=1"> gerdor']);
  expect(await page.evaluate(()=>({mau:window.mau,img:document.querySelectorAll('#planAiResponse img').length}))).toEqual({mau:undefined,img:0});
});
