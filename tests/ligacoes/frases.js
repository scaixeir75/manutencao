// Frases inventadas. Para cada uma, o que se espera por assunto:
// '29' liga à ficha 29; '29+47' liga às duas; '?20,21' pergunta entre essas; '-' fica sem ficha.
module.exports={
  // DIARIO-FACIL-001: acertos pedidos pelo titular.
  acertos:[
    ['Troca da pega da panela da sopa','20'],['Panela da sopa a verter','20'],['Lâmina nova no robot de cozinha','20'],['Robô de cozinha parado','20'],['Micro-ondas da copa avariado','20'],['Reparação da batedeira','20'],['Torradeira queimada','20'],['Arca congeladora com gelo','20'],['Limpeza da fritadeira e do grelhador','20'],['Varinha mágica partida','20'],
    ['Limpeza da fossa','4'],['Fossa séptica cheia','4'],['Esgoto entupido na garagem','4'],['Caixa de esgoto do pátio','4'],['Esgoto do duche entupido','29'],['Bomba da fossa parada','?1,4'],
    ['Troca de 3 botijas na rampa direita','13'],['Rampa de botijas com fuga','13'],['Concentrador de O2 do quarto 4','13'],['Concentrador novo','13'],['Botija de gás do fogareiro vazia','?13,20'],['Rampa da entrada partida','-'],['Vácuo com ruído','?13'],
    ['Bip da chamada de enfermeira sem bateria','14'],['Entrega do bip da chamada de enfermagem','14'],['Bip avariado','?14'],['Fissura no muro do terraço','17'],['Reparação do muro terraço do 3º piso','17'],['Pintura do muro da rua','-'],
    ['Fechadura BM12','-'],['Subst. de fechadura BM 7','-'],['Chave BM nº 21 partida','-'],['Fechadura BM-9 encravada','-'],['Fechadura da porta BM','47'],['Fechadura do gabinete 12','47'],
    ['Reparação de tomada no Q8','?41'],['Tomada elétrica solta','?41'],['Tomada de água do pátio','-'],['Troca de tomada e lâmpada','?41|28'],['Ventilador avariado','?29,23'],['Ventilador do WC avariado','29']
  ],
  // VISITAS-TIPO-001: as regras que o titular reviu.
  revistas:[
    ['Fechadura do cacifo 12 trocada','-'],['Subst. de fechadura de cacifo nº 8','-'],['Porta do cacifo empenada','-'],['Chave do cacifo partida','-'],['Cacifo 4 - fechadura encravada','-'],['Cacifos novos no vestiário','-'],['Reparação da porta do vestiário','47'],['Fechadura da porta do gabinete','47'],
    ['Torneira da cozinha a pingar','20'],['Chuveiro da cozinha partido','20'],['Lavatório da copa entupido','20'],['Cozinha - torneira a pingar','20'],['Torneira na copa do piso 2','20'],['Troca do chuveiro do lavatório nº 3 da cozinha','20'],['Torneira do WC junto à cozinha','29'],['Torneira do quarto 3','29'],['Chuveiro do balneário','29'],['Lavatório do gabinete entupido','29'],['Lâmpada da cozinha','28'],['Autoclismo do WC da cozinha','29'],
    ['Teste de água potável: Cl 0,2 e pH 7,4','-'],['Teste água potável no bebedouro 2 (cloro 0,3)','-'],['Teste à água potável do refeitório','-'],['Teste água potável','-'],['Máquina de água sem pressão','31'],
    ['Válvula de esquadro trocada','29'],['Subst. de 3 válvulas de esquadria no vestiário','29'],['Válvula de esquadro da cozinha','29'],['Válvula da caldeira','5'],
    ['Tubagem de escoamento nos banhos do piso 1','29'],['Troca do tubo de esgoto do duche','29'],['Tubagem de esgoto do WC 4 rota','29'],['Esgoto do WC entupido','29'],['Tubagem de esgoto da garagem','4'],['Tubagem de escoamento da cadeira de banho','-'],
    ['Quarto 7 (placa)','27'],['Q7 e WC 9, placas novas','27'],['WC 12 - placa','27'],['Q12, placa nova','27'],['Placa Q9','27'],['Troca de placa no Q9','?27'],['Placa do fogão avariada','20'],['Placa da cozinha avariada','20'],['Subst. da placa da cozinha','20'],['Placa da copa partida','?20'],['Placa de sinalização do piso 1','-'],['Placa do elevador 1','19'],['Placa do bloco autónomo do Q3','27'],['Placa caída','-'],['Placa de gesso no quarto 4','-'],
    ['CDI - avaria no módulo de gás 12','11+12'],['Alarme no CDI módulo de gás 14','11+12'],['Avaria do módulo de gás','11'],['CDI em alarme','12'],['Avaria na CDI e substituição do módulo de gás','12|11'],['Alarme na CDI, módulo de gás 14 e detetor 7','11+12'],
    ['Troca de pera e pintura da parede','14|-'],['Pintura da parede e troca de pera','-|14'],['Troca de lâmpada e arrumação da sala','28|-'],['Subst. de autoclismo e válvula de enchimento','29'],['Troca de lâmpada e fechadura','28|47'],['Reparação da torneira e da cadeira','29|-'],['Avaria na lâmpada e na porta do salão','28|47'],['Troca de peras no Q1 cama 2 e Q5 cama 1','14'],['Lâmpada do WC e da cozinha','28'],['Reparação da porta e pintura da porta','47'],['Pera do quarto 2 e cadeira de rodas do quarto 3','14|-'],['Reparação de porta e fechadura do elevador','47+19'],['Troca de borracha e vidro do forno','20'],['Reparei o estore e pintei a parede','47|-'],['Fuga na torneira e no autoclismo','29'],['Troca de lâmpada e casquilho','28'],['Reparação da porta e pintura','47'],['Troca da lâmpada no corredor e fechadura','28+47'],['Limpeza da caleira e do terraço','6'],['Troca de 2 lâmpadas e 3 fechaduras','28|47'],['Reparação de cama e cadeira','-'],['Avaria na caldeira e no elevador 2','5|19'],['Troca do estore e montagem de um armário','47|-']
  ],
  claras:[
    ['Purga da caldeira 2','5'],['Limpeza do depósito de inércia','5'],['Limpámos os algerozes do bloco norte','6'],['Caleira entupida no telhado','6'],['Ralo da garagem desentupido','6'],
    ['Teste à central de gás','11'],['Substituição do módulo de gás','11'],['CDI com avaria na zona 3','12'],['Reset à central de incêndio','12'],['Troca do detetor de incêndio do piso 1','12'],['Subst. DET 45','12'],['Substituição de DET. térmico na copa','12'],
    ['Entrega de 3 garrafas de O2','13'],['Verificação dos gases medicinais','13'],['Troca de 2 peras no quarto 12','14'],['Chamada de enfermeira do quarto 8 não toca','14'],
    ['Limpeza dos filtros do ar condicionado','15'],['Mudei o A.C. para frio','15'],['Alteração dos códigos das portas','18'],['Reparação do intercomunicador da entrada','18'],
    ['Reparação do forno','20'],['Marmita sem aquecer','20'],['Frigorífico da copa com gelo','20'],['Máquina de lavar loiça não escoa','20'],['Avaria na máquina de lavar roupa','21'],['Correia nova na secadora','21'],
    ['Limpeza da chaminé','23'],['Exaustor da cozinha com ruído','23'],['Troca de baterias nos blocos autónomos','27'],['Bloco autónomo do corredor sem luz','27'],
    ['Troca de lâmpada no corredor','28'],['Subst. de foco de led na entrada','28'],['Fixação do candeeiro do quarto 5','28'],['Iluminária partida na sala de estar','28'],
    ['WC 12 entupido','29'],['Sanita solta no quarto 4','29'],['Troca de autoclismo','29'],['Lavatório entupido','29'],['Torneira a pingar no hall','29'],['Suporte de chuveiro partido','29'],['Ventilador do WC parado','29'],['WC 7 a verter','29'],
    ['Relva do pátio cortada','30'],['Manutenção do jardim','30'],['Programei a rega para as 7h','46'],
    ['Porta do gabinete não fecha','47'],['Troca de fechadura','47'],['Manípulo partido na porta do quarto 9','47'],['Estore encravado','47'],['Afinação da porta do salão','47'],['UPS em alarme','48'],
    ['Elevador 1 parado no piso 2','19'],['Recarga de 4 extintores','22'],['Gerador em teste','25'],['Disjuntor disparou no piso 3','41'],['Infiltração na varanda','17'],['Bomba de incêndio em teste','2'],['Hidropressora com fuga','1']
  ],
  especificas:[
    ['Porta corta-fogo do piso 2 não fecha','36'],['Afinei a porta corta fogo','36'],['Porta do elevador encravada','19'],['Elevador 2: a porta não fecha','19'],['Máquina de lavar a loiça com fuga','20'],['Bloco autónomo fundido','27'],
    ['Ventilador novo no WC','29'],['Exaustor da cozinha parado','23'],['Lâmpada no WC','28'],['Lâmpada fundida no elevador','28'],['Lâmpada do frigorífico','28'],['Porta do WC empenada','47'],['Porta do forno partida','20'],['Fechadura do quadro elétrico','41'],
    ['Detetor de gás da cozinha em alarme','11'],['Detetor de CO da garagem','10'],['Detetor de monóxido de carbono','10'],['Detetor na sala da bomba','12'],['Torneira da cozinha','20'],['Sensor de iluminação em frente ao elevador','28'],['Troca de lâmpada na sala da caldeira','28'],
    ['Mangueira do forno','20'],['Correias para a secadora','21'],['Assento de sanita','29'],['Máquina de lavar na lavandaria parada','21'],['Rega do jardim avariada','46'],['Candeeiro do jardim','28'],['Pera da cama 2 sem som','14'],['Portão corta-fogo','38'],['Janela da cozinha','47']
  ],
  semFicha:[
    ['Reparação da cama do quarto 3','-'],['Grade de cama solta','-'],['Troca de cabeceira','-'],['Roda da cadeira de rodas','-'],['Cadeira de banho partida','-'],['Arrumação das cadeiras do jardim','-'],['Reparação de uma cadeira do salão','-'],['Pintura do corredor','-'],['Pintei a sala','-'],['Reparação de paredes no WC','-'],['Termoacumulador novo','-'],
    ['Recolha de amostras de água','-'],['Auditoria interna','-'],['Formação da equipa','-'],['Armário novo no WC','-'],['Colocação de prateleira na cozinha','-'],['Corte de luz às 14h','-'],['Mudança de uma mesa','-'],['Grade da cama porta','-'],['Reunião com a direção','-'],['Teste da água: pH 7,2 e cloro 0,3','-']
  ],
  duvidas:[
    ['Avaria na máquina de lavar','?20,21'],['Portão não abre','?7,39'],['Avaria no quadro','?41'],['Ventilador com ruído','?29,23'],['Fuga na cozinha','?20'],['Bomba da caldeira parada','?1,5'],['Avaria na lavandaria','?21'],['Porta do armário caiu','?47']
  ],
  varios:[
    ['Troca de lâmpada no corredor. Reparação da torneira da copa.','28|20'],['Substituí o autoclismo do quarto 3 e reparei a fechadura do gabinete','29|47'],['Algerozes limpos; relva aparada; pintura do muro','6|30|-'],
    ['Lâmpada fundida no hall, torneira a pingar no WC','28|29'],['Reparação de torneira e fechadura no quarto 2','29|47'],['Caldeira 1 parou. Não arranca e tem erro.','5'],['Elevador 1 com avaria.\nTroquei uma lâmpada.\nReunião com a direção.','19|28|-'],
    ['Reparação e afinação da porta do salão','47'],['Avaria na caldeira e avaria no elevador 1','5|19'],['Subst. de sanita. Man. Prev. ao gerador','29|25'],['Reparação da cama 2 e troca da pera','-|14'],['Autoclismo e torneira do quarto 1','29'],['Troca de borracha e vidro do forno','20'],['Montagem de armário e reparação do estore','-|47'],['Batentes novos nas portas do piso 2. Ø 20mm','47']
  ],
  abreviaturas:[
    ['cdi - avaria','12'],['C.D.I. em alarme','12'],['det 12 sujo','12'],['Dets. novos no piso 3','12'],['Cx. do extintor solta','22'],['Lâmpada do gab. da direção','28'],['Porta da enferm. do piso 2','47'],['Man. Prev. do elevador','19'],['MAN PREV caldeiras','5'],['Lavatório dos Res. Alim. entupido','29'],['Porta dos res hosp','47'],['Res. por arrumar','-'],['Chegaram 2 bot. de O2','13']
  ]
};
