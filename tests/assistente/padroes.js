// Três padrões encontrados com o uso real: estado das avarias, abreviaturas nos registos e tipo de trabalho.
// Mesmo formato de ./familias.js, com o conjunto de dados «padroes» de ./dados.js.
const NADA_POR_CORRIGIR=/nenhuma (avaria )?por corrigir/i;
// Tem de o dizer antes de mostrar qualquer registo (nenhuma data antes da frase).
const SEM_MANUTENCAO=/^\D*Não encontrei nenhum registo que diga «manutenção»/;
const padroes=[
  // 1. Estado das avarias
  {nome:'avaria sem ficha não está corrigida',tem:[/1 sem correção confirmada/i,/2026-10-05/],nao:[NADA_POR_CORRIGIR],perguntas:[
    'avarias do toldo','houve avarias no toldo do terraço?','avrs toldo','problemas no toldo este ano','que avarias teve o toldo']},
  {nome:'avaria registada como visita ou tarefa',tem:[/1 sem correção confirmada/i,/2026-11-12/],nao:[NADA_POR_CORRIGIR],perguntas:[
    'avarias do estore','ha avarias nos estores?','avarias no estore da sala','q avarias tiveram os estores','problemas com o estore']},
  {nome:'todas com correção confirmada',tem:[NADA_POR_CORRIGIR,/correção confirmada/i,/2026-08-03/,/1 avaria\b/],nao:[/\d sem correção/i],perguntas:[
    'avarias do portão da garagem','houve avarias no portao da garagem?','avarias na garagem','problemas no portão da garagem este ano','q avarias teve o portao da garagem']},
  {nome:'umas corrigidas e outras não',tem:[/2 avarias/,/1 sem correção confirmada/i,/2026-09-14/,/2026-11-03/],nao:[NADA_POR_CORRIGIR,/3 avarias/],perguntas:[
    'avarias da caldeira','que avarias houve nas caldeiras','avarias na kaldeira','problemas da caldeira este ano','houve avarias na caldeira?']},
  {nome:'um trabalho não é uma avaria',tem:[/não encontrei avarias/i],nao:[/\b1 avaria/i,NADA_POR_CORRIGIR],perguntas:[
    'avarias da televisão','houve avarias na televisao?','problemas com a tv','avarias da televisão este ano','q avarias teve a televisão']},
  {nome:'trabalho marcado como importante não é avaria',tem:[/não encontrei avarias/i],nao:[/\d avarias?\b/i,NADA_POR_CORRIGIR],perguntas:[
    'avarias da hotte','houve avarias na hotte?','avarias pendentes na hotte este ano','problemas na hotte este ano','q avarias teve a hotte']},
  {nome:'pendentes: contam todas as que não têm correção',tem:[/\b6\b/],nao:[/\b[0-57-9] anomalia/i],perguntas:[
    'avarias pendentes','quantas avarias pendentes existem?','anomalias pendentes','qts avarias estao por resolver','avarias por corrigir','q avarias n foram resolvidas']},
  {nome:'está tudo corrigido?',tem:[/\b6\b/],nao:[NADA_POR_CORRIGIR],perguntas:[
    'está tudo corrigido?','tá tudo resolvido?','esta tudo reparado','já está tudo arranjado?','as avarias estão todas resolvidas?']},
  {nome:'avarias: o mesmo número que as pendentes',tem:[/8 avarias/,/6 sem correção confirmada/i],nao:[NADA_POR_CORRIGIR],perguntas:[
    'avarias de 2026','avarias este ano','que avarias houve este ano','avarias em 2026','problemas este ano']},
  {nome:'estado: não diz que está tudo bem',tem:[/1 (avaria )?sem correção confirmada/i,/2026-11-03/],nao:[NADA_POR_CORRIGIR],perguntas:[
    'estado da caldeira','como está a caldeira','em q estado esta a caldeira','situação das caldeiras','a caldeira está operacional?']},
  {nome:'estado: tudo com correção confirmada',tem:[NADA_POR_CORRIGIR,/correção confirmada/i],nao:[/\d (avarias? )?sem correção/i],perguntas:[
    'estado do portão da garagem','como está o portao da garagem','situação do portão da garagem','em que estado está o portão da garagem','qual o estado do portao da garagem']},
  {nome:'«n funciona» escrito no registo é uma avaria',tem:[/1 sem correção confirmada/i,/2026-12-10/],perguntas:[
    'avarias do chuveiro','houve avarias no chuveiro?','problemas no chuveiro','avarias nos chuveiros este ano','avarias no chuveiro do balneario']},
  // 2. Abreviaturas nos registos
  {nome:'subs, subst. e substituição',tem:[/2026-04-09/,/2026-10-12/,/2026-06-02/],perguntas:[
    'substituições de focos led','subs de focos de led','subst focos led','quando substituí focos led','focos de led trocados','troca de focos led']},
  {nome:'quantas substituições',tem:[/\b3x/],perguntas:[
    'quantas vezes substituí focos led','qts vezes troquei focos led','quantas vezes foram substituídos focos led este ano','quantas vezes mudei focos led','qtas vezes se trocaram focos de led em 2026']},
  {nome:'bot. de O2 são botijas de oxigénio',primeira:'2026-07-07',tem:[/2026-07-07/],perguntas:[
    'última entrega de botijas de oxigénio','ult entrega de bot de o2','quando foi a ultima entrega de oxigenio','qd chegaram botijas de oxigénio pela ultima vez','última entrega de bot. O2']},
  {nome:'bot de chamada é botão',tem:[/2026-05-27/],nao:[/2026-07-07/,/2026-03-03/],perguntas:[
    'botão de chamada do quarto 118','bot de chamada do quarto 118','botão de chamada do qto 118','quando troquei o botao de chamada do 118','botao de chamada do q118']},
  {nome:'bat. é bateria',tem:[/2026-05-05/],nao:[/2026-03-18/],perguntas:[
    'bateria do comando da cancela','bat do comando da cancela','quando troquei a bateria do comando da cancela','baterias do comando da cancela','mudança da bat. do comando da cancela']},
  {nome:'maq. é máquina',tem:[/2026-05-19/],nao:[/2026-11-24/],perguntas:[
    'limpeza da máquina de lavar','limpeza da maq de lavar','quando limpei a máquina de lavar','qd foi limpa a maq. de lavar','limpezas das máquinas de lavar']},
  {nome:'ilum. é iluminação',tem:[/2026-02-17/],nao:[/2026-10-12/],perguntas:[
    'iluminação do jardim','ilum do jardim','registos da iluminação do jardim','o que foi feito na ilum. do jardim','iluminaçao do jardim em 2026']},
  {nome:'q205 é o quarto 205',tem:[/2026-08-21/],nao:[/2026-10-12/,/2026-02-25/],perguntas:[
    'quarto 205','q205','q 205','qto 205','registos do quarto 205','o q se fez no q205','porta do qto. 205']},
  {nome:'qto 204 e quarto 310',tem:[/2026-10-12/,/2026-02-25/],nao:[/2026-08-21/],perguntas:[
    'registos do quarto 204 e do quarto 310','registos do qto 204 e do qto 310','o que se fez no quarto 204 e no quarto 310','registos do q204 e do q310','quarto 204 e quarto 310']},
  {nome:'w.c., casa de banho e wc',tem:[/2026-04-28/,/2026-06-23/],perguntas:[
    'registos dos wc','registos das casas de banho','registos do w.c.','casas de banho em 2026','o que se fez nos wcs este ano']},
  // 3. Tipo de trabalho
  {nome:'manutenção do gerador primeiro',primeira:'2026-06-10',tem:[/2025-12-04/],perguntas:[
    'qd foi a manutenção do gerador','quando foi a manutenção do gerador?','quando fizeram manutençao ao gerador','manutenções do gerador','manut. do gerador']},
  {nome:'última manutenção do gerador',primeira:'2026-06-10',nao:[/^[\s\S]{0,40}2026-11/],perguntas:[
    'última manutenção do gerador','ult manut do gerador','qd foi a ultima manutençao do gerador','quando foi a última vez que se fez manutenção ao gerador','qual foi a última manutenção feita ao gerador']},
  {nome:'reparação do gerador',primeira:'2026-08-27',perguntas:[
    'qd foi a reparação do gerador','quando foi reparado o gerador','reparações do gerador','ultima reparaçao do gerador','quando arranjaram o gerador']},
  {nome:'teste do gerador',primeira:'2026-11-26',nao:[/^[\s\S]{0,60}2026-06-10/],perguntas:[
    'qd foi o teste do gerador','testes do gerador','quando testaram o gerador','ultimo teste do gerador','teste ao gerador em 2026']},
  {nome:'substituição: o que ainda se aguarda não conta como feito',primeira:'2026-03-18',perguntas:[
    'qd foi a substituição no gerador','substituições no gerador','quando se substituiu alguma coisa no gerador','ultima substituiçao no gerador','subst no gerador']},
  {nome:'entrega: uma visita não é uma entrega',primeira:'2026-09-09',perguntas:[
    'qd foi a entrega para o gerador','entregas para o gerador','ultima entrega para o gerador','quando entregaram gasoleo para o gerador','entrega de gasóleo do gerador']},
  {nome:'sem manutenção: di-lo antes de mostrar outros',tem:[SEM_MANUTENCAO,/2026-11-19/],perguntas:[
    'qd foi a manutenção da hotte','manutenções da hotte','última manutenção da hotte','quando fizeram manutenção à hotte','quantas manutenções teve a hotte este ano']},
  {nome:'sem reparação: di-lo antes de mostrar outros',tem:[/^Não encontrei nenhum registo que diga/,/2026-11-19/],perguntas:[
    'qd foi a reparação da hotte','reparações da hotte','última reparação da hotte','quando foi reparada a hotte','quando arranjaram a hotte']},
  {nome:'manutenção preventiva é manutenção',primeira:'2026-06-10',nao:[/não encontrei/i],perguntas:[
    'manutenção preventiva do gerador','qd foi a manutenção preventiva do gerador','manutençoes preventivas do gerador','última manutenção preventiva ao gerador','manut preventiva gerador']},
  {nome:'dois tipos de trabalho na mesma pergunta',tem:[/1\)[\s\S]*2\)/,/2026-06-10/,/2026-11-26/],perguntas:[
    'quando foi a manutenção e o teste do gerador','qd foi o teste e a manutençao do gerador','última manutenção e teste do gerador','ultimo teste e ultima manutenção do gerador','manutenções e testes do gerador']},
  {nome:'sem esse tipo no período: não diz que não há registos',tem:[/Não encontrei nenhum registo que diga «entregas?»/,/2026-10-12/],nao:[/Não encontrei registos/],perguntas:[
    'entregas em outubro','que entregas houve em outubro','houve entregas em outubro?','entregas do mês de outubro','quais as entregas de outubro de 2026']},
  {nome:'seguimento: mantém o tipo de trabalho',tem:[SEM_MANUTENCAO,/2026-11-19/],perguntas:[
    ['qd foi a manutenção do gerador','e da hotte?'],['última manutenção do gerador','e a da hotte?'],['manutenções do gerador','e na hotte?'],['quando foi a manutenção do gerador','então e da hotte'],['manut do gerador','e a hotte?']]}
];
module.exports={padroes};
