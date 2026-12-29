// FOTO-FOLHA-001 — perguntas sobre os valores da folha 44, pelo botão real do Assistente. Registos fictícios.
const {test,expect}=require('@playwright/test');
const {abrir,perguntar,avaliar}=require('../assistente/motor.js');
const {base,diario}=require('../assistente/dados.js');
test.use({channel:process.env.PMP_PLAYWRIGHT_CHANNEL||(process.platform==='win32'?'msedge':undefined),trace:'off',serviceWorkers:'block',locale:'pt-PT',timezoneId:'Europe/Lisbon'});
const FOLHAS=[ // a data de «hoje» nos testes do Assistente é 24/12/2026
  ['2026-10-28',{electricity:'1000100',water:'20010',gas:'30000',ph:'6,89',freeCl:'0,28',secondCl:'0,31',vacuum:'-699',aqs1:'60',dish4:'60',generator:'4/4',generatorStatus:'OK'}],
  ['2026-11-04',{electricity:'1004100',water:'20080',gas:'30250',ph:'7,08',freeCl:'0,16',secondCl:'0,17',vacuum:'-734',aqs1:'61,9',aqs2:'60',generatorStatus:'OK'}],
  ['2026-12-01',{electricity:'1020100',water:'20350',gas:'31200',ph:'7,2',freeCl:'0,4',secondCl:'0,05',vacuum:'-720',aqs1:'60',dish1:'70',generator:'3/4',generatorStatus:'NOK',irrigationStatus:'NOK'}],
  ['2026-12-09',{electricity:'1025100',water:'20430',gas:'31500',ph:'6,95',freeCl:'0,5',secondCl:'0,06',vacuum:'-701',aqs1:'62,5',aqs3:'55',dish2:'68',generator:'2/4',generatorStatus:'NOK',reportItems:'Desentupimento do lavatório da copa\nTroca de 2 pilhas no comando'}],
  ['2026-12-22',{electricity:'1033100',water:'20561',gas:'21900',ph:'7,49',freeCl:'0,59',secondCl:'0,06',vacuum:'-720',aqs1:'60',dish4:'71',generator:'3/4',generatorStatus:'OK',reportItems:'Recolha de amostras'}]
];
let page;const erros=[];
test.beforeEach(async({page:p})=>{
  page=p;erros.length=0;page.on('pageerror',e=>erros.push(e.message));const core=await import('../../photo-ai-assisted-core.mjs');
  const folhas=Object.fromEntries(FOLHAS.map(([data,valores])=>['f'+data,{...diario(data,'info',44,'Preenchimento assistido da Rotina Diária'),structuredData:core.buildSheetData(null,{...core.sheetValues(null,data),vacuumUnit:'mbar',...valores},data)}]));
  await abrir(page,{dados:{...base,registos_diarios:{...base.registos_diarios,...folhas}}});
});
test.afterEach(()=>expect(erros).toEqual([]));
async function verificar(itens){const respostas=await perguntar(page,itens.map(i=>i.p));expect(itens.map((i,n)=>({p:i.p,falhas:avaliar(i,respostas[n]),r:respostas[n].texto})).filter(x=>x.falhas.length)).toEqual([]);}
const p=(pergunta,tem,nao=[])=>({p:pergunta,tem:[].concat(tem),nao:[].concat(nao)});

test('última leitura, valor num dia, média, mínimo e máximo de todos os valores',async()=>verificar([
  p('qual foi o pH mais baixo este mês?',[/6,95/,/2026-12-09/],/7,2\b/),p('qual foi o ph mais baxo este mes',/6,95/),p('ph máximo em dez',[/7,49/,/2026-12-22/]),
  p('última leitura do vácuo',[/-720 mbar/,/2026-12-22/]),p('valor do vacu dia 9',/-701 mbar/),p('vácuo no dia 4/11',/-734 mbar/),
  p('média do cloro livre em dezembro',/^0,5\b/m),p('cloro combinado mais alto',/0,06/),p('cl livre dia 1/12',/0,4/),
  p('temperatura do AQS 1 no dia 9',/62,5 °C/),p('média aqs 1 em dezembro',/60,83 °C/),p('mínimo do AQS 03',/55 °C/),p('temperatura média do aqs em dezembro',/Indica AQS 01, 02, 03 ou 04/),
  p('temperatura máxima da lava-loiça em dezembro',[/71 °C/,/2026-12-22/]),p('lava loiça semana 4',/71 °C/),p('última temperatura do lava-louça',/71 °C/),
  p('leitura da água no dia 9/12',/20430 m³/),p('gasóleo no dia 9',/2\/4/),p('qual é o nível de gasóleo do gerador',/3\/4/)
]));
test('CL Total e CL Combinado nunca se misturam',async()=>verificar([
  p('cloro total em novembro',/0,17/,/0,16|combinado/i),p('cloro total dia 1/12',/Não há leituras do cloro total/,/0,05/),p('cloro combinado em novembro',/Não há leituras do cloro combinado/,/0,17/),
  p('média do cloro total',/0,24/),p('cloro no dia 22',[/Cloro livre: 0,59/,/Cloro combinado: 0,06/],/total/i)
]));
test('consumos: diferença entre leituras, com datas e valores; diz o que falta e nunca estima nem dá negativo',async()=>verificar([
  p('quanto gastámos de água em dezembro?',[/^211 m³/m,/20350 em 2026-12-01/,/20561 em 2026-12-22/,/Falta leitura no fim/]),p('qto gastamos d agua em dez',/211 m³/),p('quantos kwh em dezembro',/13000 kWh/),p('quanto gastámos de luz em dezembro',/13000 kWh/),
  p('consumo de gás entre 28/10 e 1/12',[/^1200 m³/m],/Falta/),p('consumo de gás em dezembro',[/recua/,/31500/,/21900/],/-9600|9300 m³/),
  p('consumo de água em novembro',/Só há uma leitura/),p('quanto gastámos de água em setembro',[/Não há leituras/,/2026-10-28/]),p('quanto gastámos de água em fevereiro de 2027',/ainda não chegou/),
  p('consumo médio de eletricidade por dia em dezembro',/619,05 kWh por dia/)
]));
test('NOK por equipamento e período, e texto do relatório',async()=>verificar([
  p('que dias teve o gerador NOK?',[/2026-12-01/,/2026-12-09/],/2026-12-22/),p('quantos NOK teve a rega em dezembro',/^1x/m),p('que NOK houve em dezembro',[/Grupo Gerador/,/Rega do jardim/]),p('caldeiras nok este ano',/Não há estados OK ou NOK das caldeiras/),p('gerador nok em novembro',/Nenhum NOK do gerador/),
  p('o que diz o relatório de 9 de dezembro',[/Desentupimento do lavatório/,/pilhas/],/amostras/),p('quando desentupi o lavatório da copa?',/2026-12-09/)
]));
test('perguntas de seguimento dizem o que foi percebido e voltam aos registos escritos quando muda o assunto',async()=>verificar([
  p(['qual foi o pH mais baixo em dezembro?','e em novembro?'],[/7,08/,/Percebi: pH · mais baixo · em novembro/]),p(['quanto gastámos de água em dezembro','e de luz?'],/13000 kWh/),
  p(['qual foi o pH mais baixo em dezembro?','e as avarias do elevador 2?'],/[Ee]levador 2/,/pH/)
]));
test('perguntas sobre trabalhos continuam a usar os registos escritos',async()=>verificar([
  p('manutenção do gerador',/gerador/i,/3\/4/),p('quando foi o corte de água',/2026-08-19/),p('quando mudei o óleo do gerador',/2026-09-30/),p('avarias da caldeira',/2026-11-25/)
]));
