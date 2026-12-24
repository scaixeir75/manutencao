// Mais três padrões encontrados com o uso real: avaria descrita com trabalho, ação certa nas somas e possível repetição.
// Mesmo formato de ./familias.js, com o conjunto de dados «frases» de ./dados.js.
const NADA_POR_CORRIGIR=/nenhuma (avaria )?por corrigir/i,SO_TRABALHO=/só descreve/i,POSSIVEL=/possíve(l|is) avarias?/i,ATENCAO=/Atenção/;
const frases=[
  // 1. Avaria descrita com trabalho
  {nome:'«não arrancou» numa visita técnica é avaria',tem:[/1 avaria\b/,/1 sem correção confirmada/i,/2026-09-10/],nao:[SO_TRABALHO,NADA_POR_CORRIGIR],perguntas:[
    'avarias da hidropressora','houve avarias na hidropressora?','problemas na hidropressora este ano','que avarias teve a hidropressora','avrs da hidropressora']},
  {nome:'«não funciona» com limpeza é avaria',tem:[/1 avaria\b/,/1 sem correção confirmada/i,/2026-10-07/],nao:[SO_TRABALHO,NADA_POR_CORRIGIR],perguntas:[
    'avarias do forno','houve avarias no forno?','problemas com o forno','avarias no forno da cozinha','q avarias teve o forno este ano']},
  {nome:'«disparou» com teste é avaria',tem:[/1 avaria\b/,/1 sem correção confirmada/i,/2026-08-12/],nao:[SO_TRABALHO,NADA_POR_CORRIGIR],perguntas:[
    'avarias do quadro elétrico','houve avarias no quadro eletrico?','problemas no quadro elétrico este ano','avarias do disjuntor','que avarias teve o quadro elétrico']},
  {nome:'«problemas no…» com empresa presente é avaria',tem:[/1 avaria\b/,/1 sem correção confirmada/i,/2026-07-14/],nao:[SO_TRABALHO,NADA_POR_CORRIGIR],perguntas:[
    'avarias da rega','houve avarias na rega?','problemas na rega','avarias no programador da rega','q avarias teve a rega este ano']},
  {nome:'«erro» com substituição é avaria',tem:[/1 avaria\b/,/1 sem correção confirmada/i,/2026-11-04/],nao:[SO_TRABALHO,NADA_POR_CORRIGIR],perguntas:[
    'avarias do cctv','houve avarias no cctv?','problemas no cctv','avarias do gravador','que avarias teve o cctv este ano']},
  {nome:'avaria com trabalho e correção confirmada',tem:[/1 avaria\b/,NADA_POR_CORRIGIR,/2026-03-11/],nao:[SO_TRABALHO,POSSIVEL],perguntas:[
    'avarias da hotte','houve avarias na hotte?','problemas na hotte este ano','que avarias teve a hotte','avarias do motor da hotte']},
  {nome:'«Reparação da anomalia» continua a ser trabalho',tem:[/não encontrei avarias/i,SO_TRABALHO,/2026-06-16/],nao:[/\b1 avaria/i,POSSIVEL,NADA_POR_CORRIGIR],perguntas:[
    'avarias da cancela','houve avarias na cancela?','problemas na cancela','avarias da cancela este ano','que avarias teve a cancela']},
  {nome:'reparação do que «não abria»: possível avaria, confirmar',tem:[/1 possível avaria, confirmar/i,/2026-10-22/],nao:[SO_TRABALHO,/\b1 avaria\b/,NADA_POR_CORRIGIR,/não encontrei avarias (registadas )?de/i],perguntas:[
    'avarias do portão da garagem','houve avarias no portao da garagem?','problemas no portão da garagem','avarias na garagem este ano','que avarias teve o portão da garagem']},
  {nome:'substituição devido a falha: possível avaria, confirmar',tem:[/1 possível avaria, confirmar/i,/2026-11-16/],nao:[SO_TRABALHO,NADA_POR_CORRIGIR],perguntas:[
    'avarias da ups','houve avarias na ups?','problemas na ups','falhas da ups este ano','que avarias teve a ups']},
  {nome:'sirene que disparou num simulacro: possível avaria, confirmar',tem:[/1 possível avaria, confirmar/i,/2026-09-24/],nao:[SO_TRABALHO,NADA_POR_CORRIGIR],perguntas:[
    'avarias da central de incêndio','houve avarias na central de incendio?','problemas na central de incêndio','avarias da sirene','avarias na central de incêndio este ano']},
  {nome:'pendentes: 5 avarias e, à parte, 3 possíveis',tem:[/\b5\b/,/3 possíveis avarias, confirmar/i,/2026-09-10/,/2026-10-07/,/2026-10-22/,/2026-11-16/],nao:[/\b[0-46-9] anomalia/i,/\b8\b/,NADA_POR_CORRIGIR],perguntas:[
    'avarias pendentes','quantas avarias pendentes existem?','anomalias por resolver','q avarias n foram resolvidas','está tudo corrigido?']},
  {nome:'todas as avarias do ano: o mesmo número que as pendentes',tem:[/6 avarias/,/5 sem correção confirmada/i,/3 possíveis avarias, confirmar/i],nao:[NADA_POR_CORRIGIR],perguntas:[
    'avarias de 2026','avarias este ano','que avarias houve este ano','problemas este ano','quais as avarias de 2026?']},
  {nome:'estado: diz a possível avaria',tem:[/1 possível avaria, confirmar/i,/2026-10-22/],nao:[NADA_POR_CORRIGIR,/não há avarias registadas/i],perguntas:[
    'estado do portão da garagem','como está o portao da garagem','situação do portão da garagem','em q estado está o portão da garagem','qual é o estado do portão da garagem?']},
  // 2. Ação certa nas somas
  {nome:'botijas substituídas: sem as encomendadas',tem:[/^9 botijas\b/],nao:[ATENCAO],perguntas:[
    'quantas botijas foram substituídas este ano?','qts botijas substituí este ano','quantas botijas troquei em 2026','quantas botijas se mudaram este ano','quantas botijas foram trocadas este ano']},
  {nome:'botijas encomendadas: pedidos e solicitações',tem:[/^17 botijas\b/],nao:[ATENCAO],perguntas:[
    'quantas botijas foram encomendadas este ano?','qts botijas encomendei este ano','quantas botijas pedi em 2026','quantas botijas foram solicitadas este ano','quantas botijas se pediram este ano']},
  {nome:'botijas entregues: um pedido não é uma entrega',tem:[/^26 botijas\b/],nao:[/\b(32|34|40|43) botijas/],perguntas:[
    'quantas botijas foram entregues este ano?','qts botijas entregaram este ano','quantas botijas chegaram em 2026','quantas botijas recebemos este ano','quantas botijas de oxigénio foram entregues este ano']},
  {nome:'sem dizer a ação: mostra cada uma, sem as somar',tem:[/9 substituídas/,/17 encomendadas/,/26 entregues/],nao:[/\b52\b/],perguntas:[
    'quantas botijas este ano?','qts botijas em 2026','número de botijas este ano','total de botijas este ano','quantas botijas houve este ano']},
  {nome:'lâmpadas substituídas: sem as pedidas para stock',tem:[/^16 lâmpadas\b/],nao:[/\b(36|51) lâmpadas/],perguntas:[
    'quantas lâmpadas foram substituídas este ano?','qts lampadas troquei este ano','quantas lâmpadas substituí em 2026','quantas lâmpadas mudei este ano','qtas lampadas se trocaram em 2026']},
  {nome:'lâmpadas encomendadas',tem:[/^35 lâmpadas\b/],perguntas:[
    'quantas lâmpadas foram encomendadas este ano?','qts lampadas pedi este ano','quantas lâmpadas encomendei em 2026','quantas lampadas foram pedidas este ano','quantas lâmpadas se encomendaram este ano']},
  {nome:'sal colocado: sem os quilos pedidos',tem:[/^75 kg/],nao:[/\b175\b/],perguntas:[
    'quanto sal coloquei este ano?','quantos kg de sal pus este ano','qt sal meti em 2026','quantos quilos de sal foram colocados este ano','quanto sal foi posto este ano']},
  {nome:'sal pedido',tem:[/^100 kg/],nao:[/\b(125|175)\b/],perguntas:[
    'quanto sal foi pedido este ano?','quantos kg de sal encomendei este ano','qt sal pedi em 2026','quantos quilos de sal foram encomendados este ano','quanto sal se pediu este ano']},
  {nome:'uma encomenda para substituição não é uma substituição',tem:[/2026-02-10/,/2026-11-10/],nao:[/2026-10-20/],perguntas:[
    'quando foram substituídas lâmpadas','substituições de lâmpadas','em que datas troquei lampadas','quando mudei lâmpadas','lâmpadas substituídas este ano']},
  {nome:'filtros trocados e condutas limpas na mesma frase',tem:[/^6 filtros\b/],nao:[/\b(8|10|12) filtros/],perguntas:[
    'quantos filtros foram trocados este ano?','qts filtros troquei este ano','quantos filtros substituí em 2026','quantos filtros se mudaram este ano','quantos filtros do chiller foram trocados este ano']},
  {nome:'o que ainda se aguarda não foi entregue',tem:[/^Não encontrei nenhum registo que diga/],nao:[/^\d/],perguntas:[
    'quantos filtros foram entregues este ano?','qts filtros chegaram este ano','quantos filtros entregaram em 2026','entregas de filtros','quando foram entregues os filtros']},
  {nome:'extintores entregues: sem os recolhidos',tem:[/^3 extintores\b/],nao:[/\b8 extintores/],perguntas:[
    'quantos extintores foram entregues este ano?','qts extintores entregaram este ano','quantos extintores chegaram em 2026','quantos extintores recebemos este ano','quantos extintores foram entregues em dezembro']},
  {nome:'extintores recolhidos',tem:[/^5 extintores\b/],nao:[/\b8 extintores/],perguntas:[
    'quantos extintores foram recolhidos este ano?','qts extintores recolheram este ano','quantos extintores se recolheram em 2026','quantos extintores recolhemos este ano','quantos extintores foram recolhidos em dezembro']},
  {nome:'seguimento: outra ação sobre o mesmo material',tem:[/^17 botijas\b|\n17 botijas\b/],nao:[/\b26 botijas/],perguntas:[
    ['quantas botijas foram substituídas este ano','e encomendadas?'],['quantas botijas foram substituídas este ano','e quantas foram encomendadas?'],['qts botijas troquei este ano','e quantas encomendei?'],['quantas botijas substituí este ano','e pedidas?'],['quantas botijas foram trocadas este ano','então e encomendadas']]},
  // 3. Possível repetição
  {nome:'entregas iguais no mesmo dia: avisa e dá os dois totais',tem:[/^26 botijas\. Atenção: 17\/06 tem dois registos iguais de 8; se for a mesma entrega, são 18\./],perguntas:[
    'quantas botijas foram entregues este ano?','quantas botijas entregaram em 2026','qts botijas chegaram este ano','botijas entregues este ano, quantas foram','quantas botijas de oxigenio recebemos este ano']},
  {nome:'substituições iguais no mesmo dia',tem:[/^16 lâmpadas\. Atenção: 10\/11 tem dois registos iguais de 2; se for a mesma substituição, são 14\./],perguntas:[
    'quantas lâmpadas foram substituídas este ano?','quantas lâmpadas troquei em 2026','qts lampadas mudei este ano','quantas lampadas substituímos este ano','quantas lâmpadas se trocaram este ano']},
  {nome:'quilos iguais no mesmo dia',tem:[/^75 kg\. Atenção: 16\/09 tem dois registos iguais de 25 kg; se for a mesma colocação, são 50 kg\./],perguntas:[
    'quanto sal coloquei este ano?','quantos kg de sal meti este ano','qt sal pus em 2026','quantos quilos de sal foram colocados em 2026','quanto sal se colocou este ano']},
  {nome:'quantas entregas: avisa que duas podem ser a mesma',tem:[/\b3\b/,/Atenção: 17\/06 tem dois registos iguais de 8[\s\S]*são 2\b/],perguntas:[
    'quantas entregas de botijas houve este ano?','quantas vezes entregaram botijas este ano','qts entregas de botijas de oxigénio este ano','quantas vezes chegaram botijas em 2026','n de entregas de botijas este ano']},
  {nome:'sem repetição não há aviso',tem:[/^10 botijas\b/],nao:[ATENCAO],perguntas:[
    'quantas botijas foram entregues em abril?','qts botijas entregaram em abril','quantas botijas chegaram em abril de 2026','botijas entregues em abril, quantas foram','quantas botijas recebemos no mês de abril']},
  // «k» por «q»
  {nome:'«k» por «q» no início da palavra',tem:[/^(Percebi:[^\n]*\n)?9 botijas\b/],perguntas:[
    'kuantas botijas foram substituídas este ano','kuantas botijas troquei em 2026','kntas botijas troquei este ano','ktas botijas substituí este ano','kuantas botijas foram trocadas este ano?']},
  {nome:'kuando, kual, kuem',primeira:'2026-06-17',perguntas:[
    'kuando foi a última entrega de botijas','kual foi a ultima entrega de botijas','kd foi a ultima entrega de botijas','kuando entregaram botijas pela última vez','kuando é k foi a ultima entrega de botijas']},
  {nome:'kuarto e kuadro',tem:[/2026-11-10/],nao:[/2026-02-10/],perguntas:[
    'registos do kuarto 210','kuarto 210','lampadas do kuarto 210','k se fez no kuarto 210','o ke se fez no kuarto 210']}
];
// O que é cada registo. O 1 marca os que foram gravados como «Importante».
const registos={
  avaria:[
    ['Inspeção anual da Fictilift, elevador 2 não arrancou'],['Mudança de óleo do gerador; gerador não pega'],['Bomba 1 deixou de funcionar, técnico avisado'],
    ['Limpeza do chiller, dá erro E12'],['O alarme de incêndio disparou às 3h'],['Disparo do diferencial da cozinha'],
    ['Montagem de prateleira. Problemas no estore da sala'],['Presença da Fictilift, a cabine não fechou a porta'],['Reparação da bomba 1. Bomba 2 não arranca'],
    ['Substituído o disjuntor, voltou a disparar'],['Reparação do portão sem sucesso'],['Fuga de água na copa, chamado o canalizador'],
    ['Máquina de lavar não está a aquecer'],['Gerador sem arranque'],['Mau funcionamento do exaustor, visita da Fictiar'],
    ['Entrega de material. Autoclismo do 204 não enche'],['Fictilift no local. Elevador 1 parou no piso 2'],['Visita da Fictiar, chiller 2 em avaria'],
    ['Problema na bomba de esgoto, contactada a empresa'],['Colocação de lâmpada; interruptor não liga'],['Solicitação de técnico, autoclave com erro'],
    ['Mudança de filtros da hotte. Motor deixou de trabalhar'],['Portão não respondeu ao comando'],['O quadro disparou e foi religado'],
    ['Erros na central após atualização'],['Rutura no tubo da copa'],['Anomalia no detetor 14, visita da Fictifogo'],
    ['Máquina de lavar não centrifuga nem descarrega, não abre a porta'],['Aguarda reparação da anomalia do estore'],['Pedido de reparação do portão, não fecha'],
    ['Reparação da anomalia da bomba, continua com problemas'],['Lavagem do depósito, bomba falhou no arranque'],['Televisão do quarto 12 n funciona, entregue comando novo'],
    ['Limpeza dos ralos, sanita entupiu de novo'],['Porta da câmara fria solta',1],['Elevador 2 voltou a parar entre pisos'],
    ['Disjuntor disparou, reparado o circuito e resolvido'],['Fictilift chamada, elevador 1 não sobe'],['Arrumação da oficina. Compressor não arrancou'],
    ['Bomba de calor em erro, limpeza do filtro'],['Verificação do alarme, problema na sirene'],['Substituição da fechadura e problema no trinco']],
  possivel:[
    ['Reparação da bomba que não arrancava'],['Substituição do contactor, a bomba não ligava'],['Arranjo do estore, estava avariado'],
    ['Troca da placa por erro de comunicação'],['Teste ao alarme, sirene não disparou'],['Fecho solto na janela do 111'],
    ['Ruído na bomba 2 durante a visita'],['Torneira a pingar no 305'],['Substituição da resistência, o forno não aquecia'],
    ['Reparação do elevador com problemas na porta'],['Afinada a porta, estava presa'],['Vidro partido na sala'],
    ['Quarto 210 sem luz'],['Barulho estranho no gerador'],['Reparação da rega, os aspersores não abriam'],
    ['Substituição do relé por avaria'],['Interruptor partido']],
  trabalho:[
    ['Reparação da anomalia do elevador 2'],['Reparadas as avarias do estore'],['Resolvido problema no quadro da copa'],
    ['Correção do erro da central'],['Reparação de duas anomalias no telhado'],['Substituição do vidro partido da porta'],
    ['Reparação da fuga de água da copa'],['Avaria do portão resolvida'],['Reparação da anomalia do chiller',1],
    ['Reparada anomalia na rega'],['Reparação de anomalia na fechadura do 101'],['Resolução das anomalias da inspeção'],
    ['Reparada avaria no portão pela Fictiporta'],['Reparação do estore avariado'],['Substituição da lâmpada fundida do hall'],
    ['Anomalia corrigida no quadro 2'],['Reparações de avarias diversas'],['Corrigida a anomalia da rega'],
    ['Reparação da anomalia da UPS pela Fictivolt'],['Resolvida a avaria do secador']],
  '':[
    ['Teste do alarme, não houve falhas'],['Visita da Fictilift sem problemas'],['Não ligar o quadro da cave'],
    ['Caldeira parada para manutenção'],['Verificado o gerador, arrancou bem'],['Portão a funcionar'],
    ['Não foi detetado qualquer erro'],['Pintura da porta partilhada'],['Entrega de relatório da Fictilift'],
    ['Ensaio do gerador, tudo a funcionar'],['Formação sobre extintores'],['Sem anomalias na ronda da noite'],
    ['Limpeza das caleiras'],['Substituição de 4 pilhas do comando'],['Não mexer no termóstato da sala'],
    ['Verificados os detetores, nenhum com defeito'],['Colocação de sinalética nova'],['Mudança de sala da biblioteca'],
    ['Verificação do alarme, sem erros'],['Não abrir a válvula 3']]
};
// Somas com um só registo na app: [registo, [pergunta, como começa a resposta], …].
const somas=[
  ['Entrega de 6 botijas e recolha de 4 vazias',['quantas botijas foram entregues',/^6 botijas/],['quantas botijas foram recolhidas',/^4 botijas/]],
  ['Substituídas 3 botijas e pedidas mais 5',['quantas botijas foram substituídas',/^3 botijas/],['quantas botijas foram pedidas',/^5 botijas/]],
  ['Pedido de 10 filtros, montados 2',['quantos filtros foram pedidos',/^10 filtros/],['quantos filtros foram montados',/^2 filtros/]],
  ['Encomenda de 8 botijas entregue',['quantas botijas foram entregues',/^8 botijas/]],
  ['Chegou a encomenda de 12 lâmpadas',['quantas lâmpadas chegaram',/^12 lâmpadas/]],
  ['Pedido de entrega e substituição de 4 filtros',['quantos filtros foram substituídos',/^Não encontrei/]],
  ['Solicitação à Fictigás da entrega de 6 botijas',['quantas botijas foram entregues',/^Não encontrei/],['quantas botijas foram solicitadas',/^6 botijas/]],
  ['Encomendadas 20 lâmpadas e substituídas 8',['quantas lâmpadas foram substituídas',/^8 lâmpadas/],['quantas lâmpadas foram encomendadas',/^20 lâmpadas/]],
  ['Substituí 4 e encomendei 6 filtros',['quantos filtros substituí',/^4 filtros/],['quantos filtros encomendei',/^6 filtros/]],
  ['Entrega de 4 botijas de oxigénio e 2 de CO2',['quantas botijas de oxigénio foram entregues',/^4 botijas/],['quantas botijas foram entregues',/^6 botijas/]],
  ['Coloquei 25 kg de sal e 10 kg de cloro',['quanto sal coloquei',/^25 kg/]],
  ['Encomenda de 50 kg de sal; colocados 25 kg',['quanto sal coloquei',/^25 kg/],['quanto sal foi encomendado',/^50 kg/]],
  ['Lâmpadas: 6 substituídas, 10 pedidas',['quantas lâmpadas foram substituídas',/^6 lâmpadas/],['quantas lâmpadas foram pedidas',/^10 lâmpadas/]],
  ['Aguarda entrega de 5 filtros',['quantos filtros foram entregues',/^Não encontrei/]],
  ['Subst. de duas botijas, solicitação de três',['quantas botijas substituí',/^2 botijas/],['quantas botijas solicitei',/^3 botijas/]],
  ['Necessário substituir 4 focos',['quantos focos foram substituídos',/^Não encontrei/]],
  ['Limpeza de 3 filtros e troca de 1 filtro',['quantos filtros foram trocados',/^1 filtro/],['quantos filtros foram limpos',/^3 filtros/]],
  ['Solicitação de 6 botijas de O2 e substituição de 2',['quantas botijas foram substituídas',/^2 botijas/],['quantas botijas foram solicitadas',/^6 botijas/]],
  ['Substituição de 2 bot. e solicitação de mais 6',['quantas botijas pedi',/^6 botijas/]],
  ['Colocação de 3 focos no hall, 2 no corredor',['quantos focos coloquei',/^5 focos/]],
  ['Colocação de 3 focos no hall, encomendados 10',['quantos focos coloquei',/^3 focos/]],
  ['Receção de 12 filtros, colocados 4',['quantos filtros coloquei',/^4 filtros/]],
  ['Trocadas 2 pilhas do comando e 1 lâmpada',['quantas pilhas foram trocadas',/^2 pilhas/],['quantas lâmpadas foram trocadas',/^1 lâmpada/]],
  ['Substituição de vinte e cinco lâmpadas',['quantas lâmpadas substituí',/^25 lâmpadas/]],
  ['Pedido à Fictigás: 6 botijas de oxigénio',['quantas botijas foram pedidas',/^6 botijas/],['quantas botijas foram entregues',/^Não encontrei/]],
  ['A Fictigás entregou 6 botijas e levou 5 vazias',['quantas botijas foram entregues',/^6 botijas/]],
  ['Substituição de 1 extintor no piso 2 e 3 no piso 4',['quantos extintores foram substituídos',/^4 extintores/],['quantos extintores foram substituídos no piso 4',/^3 extintores/]],
  ['Encomenda de 10 lâmpadas, já chegou',['quantas lâmpadas chegaram',/^10 lâmpadas/]],
  ['Encomenda de 10 lâmpadas, falta chegar',['quantas lâmpadas chegaram',/^Não encontrei/]],
  ['Recebidas as 10 lâmpadas encomendadas',['quantas lâmpadas recebemos',/^10 lâmpadas/]],
  ['Coloquei 2 sacos de sal, 50 kg',['quanto sal coloquei',/^50 kg/]],
  ['Coloquei 25kg de sal e pedi 200kg',['quanto sal pedi',/^200 kg/],['quanto sal coloquei',/^25 kg/]],
  ['Reposição de 12,5 kg de sal',['quanto sal repus',/^12.5 kg/]],
  ['Substituição de 3 lâmpadas no quarto 204 e quarto 206',['quantas lâmpadas foram substituídas',/^3 lâmpadas/]],
  ['Substituição de lâmpadas nos quartos 204, 205 e 206',['quantas lâmpadas foram substituídas',/^Os registos não dizem/]],
  ['Montagem de 4 prateleiras e pintura de 2 portas',['quantas portas foram pintadas',/^2 portas/],['quantas prateleiras montei',/^4 prateleiras/]],
  ['Pedido de orçamento para substituição de 5 janelas',['quantas janelas foram substituídas',/^Não encontrei/]],
  ['Chamado técnico para reparação de 2 estores',['quantos estores foram reparados',/^Não encontrei/]],
  ['Limpeza de 8 filtros; substituição de 2 filtros; encomenda de 4 filtros',['quantos filtros foram limpos',/^8 filtros/],['quantos filtros este ano',/8 limpos, 2 substituídos, 4 encomendados/]],
  ['Entrega de 6 botijas às 14h do dia 12',['quantas botijas foram entregues',/^6 botijas/]],
  ['Substituição e encomenda de 4 filtros',['quantos filtros foram encomendados',/^4 filtros/]],
  ['4 extintores enviados para recarga, recebidos 4 de substituição',['quantos extintores foram enviados',/^4 extintores/]],
  ['Levantadas 3 botijas vazias, entregues 3 cheias',['quantas botijas foram entregues',/^3 botijas/]],
  ['Troca de 2 baterias da UPS e 4 do gerador',['quantas baterias foram trocadas',/^6 baterias/]],
  ['Substituição das câmaras 2, 5 e 7',['quantas câmaras foram substituídas',/^Os registos não dizem/]],
  ['Substituição de 2 lâmpadas no quarto 204 e 3 no 206',['quantas lâmpadas foram substituídas',/^5 lâmpadas/]],
  ['Troca de lâmpadas nos pisos 1, 2 e 3',['quantas lâmpadas foram trocadas',/^Os registos não dizem/]],
  ['Recarga dos extintores 12 e 15',['quantos extintores foram carregados',/^Os registos não dizem/]],
  ['Quarto 204, 2 lâmpadas trocadas',['quantas lâmpadas foram trocadas',/^2 lâmpadas/]],
  ['Entrega de 3 botijas, quarto 118',['quantas botijas foram entregues',/^3 botijas/]],
  ['Entrega de botijas: 4 de oxigénio, 2 de CO2',['quantas botijas de oxigénio foram entregues',/^4 botijas/],['quantas botijas foram entregues',/^6 botijas/]],
  ['Colocadas 6 lâmpadas (2 no hall e 4 na copa)',['quantas lâmpadas foram colocadas',/^6 lâmpadas/]],
  ['Solicitação de 10 filtros em 12/05',['quantos filtros foram solicitados',/^10 filtros/]],
  ['Colocação de sal, 2 sacos de 25 kg',['quantos sacos coloquei',/^2 sacos/]],
  ['Foram pedidas 6 botijas e chegaram 4',['quantas botijas chegaram',/^4 botijas/],['quantas botijas foram pedidas',/^6 botijas/]],
  ['Substituição do filtro 3 da hotte',['quantos filtros foram substituídos',/^Os registos não dizem/]],
  ['Reposição de 3 extintores após recarga',['quantos extintores foram repostos',/^3 extintores/]],
  // Número colado à palavra e duas ações seguidas, com ou sem vírgula
  ['Solicitação de 8bot de O2 à Fictigás substituição de quatro botijas de O2',['quantas botijas foram substituídas',/^4 botijas/],['quantas botijas foram solicitadas',/^8 botijas/],['quantas botijas este ano',/8 encomendadas, 4 substituídas/]],
  ['Solicitação de 8bot de O2, substituição de quatro botijas de O2',['quantas botijas foram substituídas',/^4 botijas/],['quantas botijas foram encomendadas',/^8 botijas/]],
  ['Solicitação de 8 bot de O2 e realizada a substituição de quatro botijas de O2',['quantas botijas foram substituídas',/^4 botijas/],['quantas botijas foram encomendadas',/^8 botijas/]],
  ['Substituição de 4bot de O2 solicitação de 8bot',['quantas botijas foram substituídas',/^4 botijas/],['quantas botijas foram pedidas',/^8 botijas/]],
  ['Pedido de 10filtros com substituição de um filtro',['quantos filtros foram substituídos',/^1 filtro/],['quantos filtros foram pedidos',/^10 filtros/]],
  ['Trocadas 6lâmpadas no corredor e 2bat do comando',['quantas lâmpadas foram trocadas',/^6 lâmpadas/],['quantas baterias foram trocadas',/^2 baterias/]],
  ['Substituídas 2x botijas no piso 1',['quantas botijas foram substituídas',/^2 botijas/]],
  ['Solicitação de 8bot de O2 para substituição de 4 botijas',['quantas botijas foram substituídas',/^Não encontrei/]],
  ['Pedido à Fictigás substituição de 4bot de O2',['quantas botijas foram substituídas',/^Não encontrei/]],
  ['Colocados 25kg de sal e 12,5kg de cloro',['quanto sal coloquei',/^25 kg/],['quanto cloro coloquei',/^12.5 kg/]],
  ['Colocados 25kgs de sal',['quanto sal coloquei',/^25 kg/]],
  ['Medida a tensão de 230vac em 3 quadros',['quantos quadros este ano',/^(?!230)/]],
  ['Limpeza de 2 filtros, 3x por semana',['quantos filtros foram limpos',/^2 filtros/]]
];
module.exports={frases,registos,somas};
