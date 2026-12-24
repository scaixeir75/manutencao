# Matriz Genérica de Validação da IA

## Objetivo

Esta matriz serve para validar comportamentos gerais da IA do PMP, e não a resposta a frases fixas ou a exemplos isolados. Os testes devem confirmar que a IA interpreta corretamente diferentes formulações, fontes de dados, classificações e horizontes temporais.

## Princípio central

Resolver padrões, não exemplos.

Uma correção deve melhorar o mecanismo de interpretação e recuperação de dados para toda a família de pedidos relacionada, sem criar respostas especiais para uma frase específica.

## Como usar esta matriz

Para cada alteração à interpretação da IA, identificar primeiro o padrão afetado — termo, período, quantidade, classificação, origem ou horizonte temporal. Depois, selecionar ou adicionar pelo menos um caso positivo, um negativo e um ambíguo que representem esse padrão. Os exemplos deste documento são representativos e não constituem uma lista fechada de frases a testar.

## Padrões de validação

### 1. Pesquisa curta por termo + período

Validar variações naturais de um termo associado a um ano ou período:

- `[termo] em [ano]`
- `[termo] [ano]`
- `sal em 2026`
- `sala em 2026`
- `elevadores 2026`
- `garagem 2026`

### 2. Pesquisa quantitativa

Validar pedidos que exigem contagem, soma ou outra quantificação explícita:

- `quantos [unidade] de [termo] em [período]`
- `total de [termo] em [período]`
- `quantos quilos de sal em 2026`

### 3. Perguntas compostas

Validar pedidos com duas intenções relacionadas na mesma pergunta:

- `[pergunta A] e [pergunta B]`
- `quantos quilos de sal em 2026 e estão nos registos de tarefas?`

### 4. Classificação real

Validar a classificação efetivamente registada, sem inferir uma classificação a partir do texto:

- `está como Tarefa?`
- `está como Importante?`
- `está registado como [classificação]?`

### 5. Origem dos dados

Validar se a IA identifica corretamente a origem do dado:

- `onde está registado?`
- `está nos Registos Diários?`
- `está no Histórico de Fichas?`
- `está no Plano Semanal?`

### 6. Separação lexical e semântica

Validar que termos parecidos ou contextos diferentes não são confundidos:

- `sal ≠ sala`
- `sala ≠ sal`
- `água ≠ corte da relva`

### 7. Normalização técnica controlada

Validar variantes de escrita contra o vocabulário técnico disponível, sem criar equivalências universais nem escolher candidatos concorrentes:

- acentos, maiúsculas/minúsculas, hífens e espaços: `d-trex`, `d trex`, `DTREX`;
- termos unidos e pequenas variações: `dtrex`, `detrex`;
- singular/plural simples: `pêra de chamada`, `peras de chamada`;
- contexto técnico configurado: `máquina de secar roupa` e `secador`.

Uma variante só deve ser resolvida quando houver um candidato técnico forte e único. Termos isolados que possam referir entidades diferentes devem continuar ambíguos: `pêra`, `pera`, `pêras` e `peras` não devem escolher uma ficha sem contexto.

### 8. Ambiguidade

Quando houver várias interpretações plausíveis, a IA deve pedir clarificação ou sugerir reformulações. Não deve escolher silenciosamente uma interpretação que possa produzir uma resposta enganadora.

### 9. Validação por horizonte temporal

Validar que a IA consulta o conjunto de dados adequado ao horizonte temporal:

- passado: Registos Diários / Histórico de Fichas;
- presente: pendências / anomalias abertas;
- futuro: Plano Semanal / tarefas agendadas.

## Casos positivos

Os casos positivos devem cobrir diferentes formulações do mesmo padrão e confirmar que a IA encontra os dados corretos, responde à intenção completa, identifica a origem e preserva as classificações reais. Devem incluir variações de capitalização, ordem das palavras, termos equivalentes e perguntas curtas ou compostas.

## Casos negativos

Os casos negativos devem confirmar que a IA não mistura termos lexicalmente próximos, não atribui classificações inexistentes, não consulta a origem errada, não transforma ausência de dados em confirmação e não inventa valores, datas ou registos.

## Casos de ambiguidade

Os casos de ambiguidade devem confirmar que a IA reconhece pedidos incompletos ou com mais de uma interpretação plausível. O resultado esperado é uma pergunta de clarificação ou uma reformulação sugerida, com indicação clara do que falta para responder com segurança.

## Regressões críticas

Devem ser mantidas regressões para, pelo menos:

- pesquisa curta por termo e período;
- pesquisas quantitativas e totais aproximados;
- perguntas compostas;
- classificação real `Importante`/`Tarefa`;
- identificação da origem dos dados;
- distinção `sal`/`sala`;
- distinção entre água e corte da relva;
- normalização de variantes técnicas e contenção de aproximações;
- filtragem do Histórico de Fichas pelo texto real do registo, sem propagar o nome da ficha para resultados não relacionados;
- passado, presente e futuro;
- pedidos ambíguos;
- ausência de dados e prevenção de invenções.

## Compreensão por famílias (ASSISTENTE-001)

- `tests/ai-understanding.spec.js` abre o `index.html` verdadeiro com Firebase simulado.
- Cada família em `tests/assistente/familias.js` tem 5 ou mais formas da mesma pergunta e uma só resposta esperada.
- `tests/assistente/padroes.js` segue o mesmo formato, com outros dados: estado das avarias, abreviaturas nos registos e tipo de trabalho.
- `tests/assistente/frases.js`: avaria descrita com trabalho, ação certa nas somas e possível repetição. Tem também frases soltas de registo (`registos`) e somas com várias ações na mesma frase (`somas`).
- Quem diz que algo falhou nunca aparece como «só descreve um trabalho»: é avaria ou «possível avaria, confirmar».
- Um pedido, encomenda ou solicitação não é entrega nem substituição; cada quantidade é da ação da sua frase.
- Registos iguais no mesmo dia contam-se todos, com aviso e com o total alternativo.
- O número de avarias «sem correção confirmada» tem de ser igual ao de «avarias pendentes».
- Um erro novo entra como família (padrão), não como frase solta.
- Dados sempre fictícios (`tests/assistente/dados.js`); nunca copiar registos nem nomes reais de pessoas ou empresas.

## Regras para futuras correções

- nunca corrigir apenas o exemplo isolado;
- identificar causa estrutural;
- corrigir mecanismo geral;
- criar regressões positivas, negativas e ambíguas;
- não aumentar falsos positivos;
- não inventar dados;
- não usar linguagem interna como `cache`, `diaryCache` ou `LOGS`.

## Estado v0.8

v0.8 inclui, além da linha v0.4:

- Assistente IA recolhível;
- launcher ✨;
- spotlight;
- perguntas curtas;
- perguntas compostas;
- distinção sal/sala;
- total aproximado de sal;
- classificação real Importante/Tarefa;
- guard genérico de interpretação;
- normalização técnica genérica de acentos, capitalização, hífens, espaços, termos unidos e plural simples;
- aproximação limitada a candidato técnico único;
- separação entre texto do registo histórico e nome da ficha na pesquisa;
- pesquisa histórica relevante para máquina de secar/secador;
- correção de anomalias com data real;
- matriz genérica de regressão;
- tag publicada `v0.8` no commit `806ca4c`.
