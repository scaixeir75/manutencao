// Dados fictícios para os testes do Assistente. Nenhum registo real.
const diario=(date,severity,fichaId,text)=>({text,severity,date,timestamp:date+'T10:00:00.000Z',...(fichaId?{fichaId:String(fichaId),fichaNome:'Ficha '+fichaId}:{})});
const manual=(date,status,note,extra={})=>({date,week:1,status,tech:'',note,created:Date.parse(date+'T10:00:00Z'),...extra});
const correcao=(date,resolvesAnomalyId,note)=>manual(date,'Concluído','Anomalia marcada como corrigida: '+note,{tech:'Correção de anomalia',origin:'Correção de anomalia',resolvesAnomalyId,confirmation:'Confirmação humana'});

const registos_diarios={
  sal1:diario('2025-03-14','info',20,'Coloquei 25 kg de sal no descalcificador da cozinha'),
  sal2:diario('2025-11-20','info',20,'Reposição de sal no descalcificador, 25 kg'),
  sal3:diario('2026-02-12','info',20,'Colocação de 25 kg de sal no descalcificador'),
  sal4:diario('2026-06-18','info',20,'Coloquei 50 kg de sal no descalcificador'),
  sal5:diario('2026-10-09','info',20,'Foi colocado sal no descalcificador, 25 kg'),
  sala1:diario('2026-05-06','info','','Pintura da sala de convívio'),
  sala2:diario('2026-10-15','aviso','','Arrumação da sala de reuniões'),
  elev1:diario('2026-03-05','urgente',19,'Avaria no elevador 1, cabine parada entre pisos'),
  elev2:diario('2026-07-21','urgente',19,'Elevador 2 não funciona, porta da cabine não fecha'),
  elev3:diario('2026-08-11','info',19,'Manutenção mensal dos elevadores pela Fictilift'),
  elev4:diario('2026-11-17','urgente',19,'Elevador 2 avariado, botão do piso 3 preso'),
  elev5:diario('2026-11-18','aviso',19,'Técnico da Fictilift reparou o elevador 2, botão substituído'),
  pcf1:diario('2026-04-22','info',36,'Afinação das portas corta-fogo do piso 1'),
  pcf2:diario('2026-09-08','urgente',36,'Avaria na porta corta-fogo do piso 2, mola partida'),
  agua1:diario('2026-08-19','aviso','','Corte de água geral entre as 9h e as 12h'),
  relva1:diario('2026-05-20','info',30,'Corte da relva no jardim'),
  luz1:diario('2026-10-28','aviso',41,'Falha de energia no quadro do piso 0, disjuntor disparou'),
  cald1:diario('2026-01-15','info',5,'Limpeza do queimador da caldeira'),
  cald2:diario('2026-11-25','urgente',5,'Caldeira com código de erro E04, queimador bloqueado'),
  chave1:diario('2026-04-02','info','','Chave da central térmica entregue à receção'),
  ext1:diario('2026-06-30','aviso',22,'Extintor 12 de pó químico enviado para carregamento'),
  ger1:diario('2026-09-30','info',25,'Mudança de óleo e filtros do gerador'),
  ger2:diario('2026-12-02','info',25,'Teste mensal do gerador em carga, sem anomalias'),
  wc1:diario('2026-11-10','urgente',29,'Fuga de água no lavatório do quarto 302'),
  prev1:diario('2026-12-15','aviso',12,'Visita técnica à central de incêndio'),
  prev2:diario('2026-12-16','info',29,'Desentupimento da sanita do quarto 304'),
  jan1:diario('2026-12-22','info',47,'Janela do quarto 111 com fecho novo'),
  ont1:diario('2026-12-23','info',29,'Autoclismo do quarto 209 reparado, boia trocada'),
  ont2:diario('2026-12-23','info',28,'Substituição de 3 lâmpadas no corredor do piso 1'),
  oxi1:diario('2026-08-05','info',13,'Entrega de quatro botijas de oxigénio'),
  oxi2:diario('2026-10-21','info',13,'Entrega de 6 botijas de oxigénio')
};
const registos_fichas={
  1:{bomba:manual('2026-07-08','Anomalia','Bomba 2 com ruído')},
  5:{insp:manual('2026-10-06','Concluído','Inspeção à caldeira 2')},
  19:{c1:correcao('2026-03-06','diary_elev1','Avaria no elevador 1, cabine parada entre pisos'),c2:correcao('2026-07-23','diary_elev2','Elevador 2 não funciona, porta da cabine não fecha')},
  25:{rev:manual('2026-05-14','Concluído','Revisão anual do gerador')},
  40:{pt:manual('2026-03-25','Concluído','Limpeza do posto de transformação')},
  41:{term:manual('2025-12-10','Concluído','Termografia aos quadros elétricos')}
};
// Segundo conjunto: estado das avarias, abreviaturas escritas nos registos e tipo de trabalho.
const padroes={memoria_tecnica:{},registos_diarios:{
  // Avarias: sem ficha, com ficha, corrigidas e por confirmar
  toldo:diario('2026-10-05','urgente','','Avaria no toldo do terraço, não fecha'),
  estore:diario('2026-11-12','aviso','','Estore da sala de convívio avariado'),
  cald1:diario('2026-09-14','urgente',5,'Avaria na caldeira 1, não aquece'),
  cald2:diario('2026-11-03','urgente',5,'Caldeira 2 não arranca'),
  secar:diario('2026-11-24','info',21,'Máquina de secar com erro F12'),
  gelo:diario('2026-12-01','aviso',20,'Máquina de gelo avariada, aguarda reparação'),
  portao:diario('2026-08-03','urgente',39,'Avaria no portão da garagem, não abre'),
  chuveiro:diario('2026-12-10','info','','Chuveiro do balneário n funciona'),
  // Só trabalho: não são avarias
  tv:diario('2026-10-20','urgente','','Resolução de problema com a televisão da sala de estar'),
  cald3:diario('2026-09-16','info',5,'Reparação da avaria da caldeira 1, válvula nova'),
  portao2:diario('2026-08-04','info',39,'Subst. do motor avariado do portão da garagem'),
  hotte1:diario('2026-07-15','urgente',23,'Limpeza dos filtros da hotte'),
  hotte2:diario('2026-11-19','info',23,'Limpeza da hotte e das condutas'),
  // Abreviaturas
  foco1:diario('2026-04-09','info',28,'Subs de focos de led no corredor'),
  foco2:diario('2026-10-12','info',28,'Subst. de 1 foco led no qto 204'),
  foco3:diario('2026-06-02','info',28,'Substituição de 2 focos LED no quarto 118'),
  oxi1:diario('2026-07-07','info',13,'Entrega de 4 bot. de O2'),
  oxi2:diario('2026-03-03','info',13,'Entrega de 3 botijas de oxigénio'),
  bot1:diario('2026-05-27','info','','Bot de chamada do quarto 118 trocado'),
  bat1:diario('2026-05-05','info','','Troca da bat. do comando da cancela'),
  maq1:diario('2026-05-19','info',21,'Limpeza da maq. de lavar'),
  ilum1:diario('2026-02-17','info',28,'Ilum. do jardim com temporizador novo'),
  q1:diario('2026-08-21','info','','Afinação da porta do q205'),
  q2:diario('2026-02-25','info','','Pintura do qto 310'),
  wc1:diario('2026-04-28','info','','Limpeza do ralo do w.c. da receção'),
  wc2:diario('2026-06-23','info',29,'Casa de banho do piso 1 com torneira nova'),
  // Tipos de trabalho no mesmo equipamento
  ger1:diario('2026-06-10','info',25,'Manutenção semestral do gerador'),
  ger2:diario('2026-11-26','info',41,'Teste ao quadro elétrico com o gerador em carga'),
  ger3:diario('2026-03-18','info',25,'Substituição da bateria do gerador'),
  ger4:diario('2026-08-27','info',25,'Reparação da junta do gerador'),
  ger5:diario('2026-09-09','info',25,'Entrega de gasóleo para o gerador'),
  ger6:diario('2025-12-04','info',25,'Manut. anual do gerador'),
  ger7:diario('2026-11-30','info',25,'Técnico veio ver o gerador, aguarda substituição do filtro')
},registos_fichas:{
  39:{c1:correcao('2026-08-04','diary_portao','Avaria no portão da garagem, não abre')},
  5:{c2:correcao('2026-09-16','diary_cald1','Avaria na caldeira 1, não aquece')}
}};
// Terceiro conjunto: avaria descrita com trabalho, várias ações na mesma frase e registos que podem estar repetidos.
const frases={memoria_tecnica:{},registos_diarios:{
  // Dizem que algo falhou, mesmo falando também de trabalho ou de uma empresa
  bomba:diario('2026-09-10','aviso',1,'Visita técnica à hidropressora, a bomba 2 não arrancou'),
  forno:diario('2026-10-07','info',20,'Limpeza do forno da cozinha. O forno não funciona no modo vapor'),
  quadro:diario('2026-08-12','aviso',41,'Teste mensal ao quadro elétrico, disjuntor do piso 3 disparou'),
  rega:diario('2026-07-14','aviso',46,'Técnico da Fictirega presente, problemas no programador da rega'),
  cctv:diario('2026-11-04','info',45,'Substituição da câmara 4 do CCTV e erro no gravador'),
  hotte:diario('2026-03-11','urgente',23,'Manutenção da hotte, motor não arranca'),
  // Só trabalho
  cancela:diario('2026-06-16','info',7,'Reparação da anomalia da cancela'),
  ac:diario('2026-05-21','info','','Resolução do problema do ar condicionado da receção'),
  // Dúvida: dizem que algo falhou e que se mexeu nisso
  garagem:diario('2026-10-22','info',39,'Reparação do portão da garagem, não abria'),
  ups:diario('2026-11-16','info',48,'Substituição das baterias da UPS devido a falha'),
  sirene:diario('2026-09-24','info',12,'Simulacro, sirene da central de incêndio disparou'),
  // Quantidades: cada uma é da ação da sua frase
  oxi1:diario('2026-04-14','info',13,'Entrega de 10 botijas de oxigénio'),
  oxi2:diario('2026-06-17','info',13,'Entrega de 8 botijas de oxigénio'),
  oxi3:diario('2026-06-17','info',13,'Entregues 8 botijas de oxigénio'),
  oxi4:diario('2026-05-12','info',13,'Substituição de 4 botijas, encomenda de 8 bot'),
  oxi5:diario('2026-07-22','info',13,'Solicitação de entrega de 6 botijas de oxigénio'),
  oxi6:diario('2026-08-26','info',13,'5 botijas substituídas e 3 encomendadas'),
  lamp1:diario('2026-02-10','info',28,'Substituição de 12 lâmpadas no piso 2, pedido de 20 lâmpadas para stock'),
  lamp2:diario('2026-10-20','info',28,'Encomenda de 15 lâmpadas para substituição nos corredores'),
  lamp3:diario('2026-11-10','info',28,'Substituídas 2 lâmpadas no quarto 210'),
  lamp4:diario('2026-11-10','info',28,'Substituição de 2 lâmpadas na copa'),
  sal1:diario('2026-03-20','info',20,'Colocação de 25 kg de sal no descalcificador, pedido de 100 kg de sal'),
  sal2:diario('2026-09-16','info',20,'Coloquei 25 kg de sal no descalcificador'),
  sal3:diario('2026-09-16','info',20,'Sal no descalcificador, 25 kg'),
  filtro1:diario('2026-01-20','info',15,'Troca de 6 filtros do chiller e limpeza de 2 condutas; aguarda entrega de 4 filtros'),
  ext1:diario('2026-12-03','info',22,'Recolha de 5 extintores para carregamento e entrega de 3 extintores')
},registos_fichas:{
  23:{c1:correcao('2026-03-12','diary_hotte','Manutenção da hotte, motor não arranca')}
}};
module.exports={base:{registos_diarios,registos_fichas,memoria_tecnica:{}},padroes,frases,diario,manual,correcao};
