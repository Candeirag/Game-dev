# Relatórios do simulador

Um relatório por fase da grande atualização, gerado por `npm run sim` com os argumentos padrão
(50 carreiras, sementes 1 a 50, 15 temporadas cada, robô sem bônus de talento). O relatório não
tem data, duração nem número de versão: enquanto nenhuma regra do jogo mudar, ele sai idêntico.

| Arquivo | Comando |
| ------- | ------- |
| `fase-0.txt` | `npm run sim -- --seeds 50 --seasons 15` (linha de base) |
| `fase-0-talento-4.txt` | o mesmo, com `--talent 4` (um bom jogador) |
| `fase-0-talento-8.txt` | o mesmo, com `--talent 8` (um jogador excelente) |
| `fase-1.txt` | `npm run sim -- --seeds 50 --seasons 15` (idêntico ao da Fase 0: só interface) |
| `fase-2.txt` | o mesmo, com o nascimento sorteado (seção 7 nova: nascença baixa, média e alta; capital e interior; dois talentos e dois defeitos) |
| `fase-2-talento-4.txt` | o mesmo, com `--talent 4` |
| `fase-2-talento-8.txt` | o mesmo, com `--talent 8` |
| `fase-3.txt` | `npm run sim -- --seeds 50 --seasons 15`, com a economia nova (seção 8 nova: portas, temporadas sem porta, resultado do ano por posição e por degrau, entrada na Fórmula Júnior) |
| `fase-3-talento-4.txt` | o mesmo, com `--talent 4` |
| `fase-3-talento-8.txt` | o mesmo, com `--talent 8` |
| `fase-4.txt` | `npm run sim -- --seeds 50 --seasons 15`, com a curva de pneus nova e os lances decisivos (seção 9 nova: lances por corrida, cada opção de cada lance, três faixas pela vantagem do piloto sobre o grid, rivalidades novas) |
| `fase-4-talento-4.txt` | o mesmo, com `--talent 4` |
| `fase-4-talento-8.txt` | o mesmo, com `--talent 8` |
| `fase-5.txt` | `npm run sim -- --seeds 50 --seasons 15`, com os eventos encadeados (seção 10 nova: cartões por etapa e por temporada, categorias, cadeias começadas e concluídas, escolhas de traço e aptidão, propostas de patrocínio e textos repetidos por carreira) |
| `fase-5-talento-4.txt` | o mesmo, com `--talent 4` |
| `fase-5-talento-8.txt` | o mesmo, com `--talent 8` |
| `fase-6.txt` | `npm run sim -- --seeds 50 --seasons 15`, com a dinastia: duas gerações por padrão (linha "Dinastia:" no cabeçalho e seção 11 nova: gerações lado a lado, comparação pela semente, herança, vaga do herdeiro, filhos e testes no kart, parentes, ano de transição, equipe da família). As seções 1 a 10 continuam medindo as 15 temporadas da 1ª geração e só diferem das da Fase 5 pelos filhos que nascem por cartões de vida pessoal |
| `fase-6-talento-4.txt` | o mesmo, com `--talent 4` |
| `fase-6-talento-8.txt` | o mesmo, com `--talent 8` |
| `fase-7.txt` | `npm run sim -- --seeds 50 --seasons 15`, com as metas da etapa e os prêmios de fim de temporada (seção 12 nova: metas oferecidas e cumpridas por tipo, prêmios do jogador, momentos marcantes, entradas no Hall da Fama e em quantas carreiras cada uma das 40 conquistas saiu, nas 15 temporadas e com a dinastia) |
| `fase-7-talento-4.txt` | o mesmo, com `--talent 4` |
| `fase-7-talento-8.txt` | o mesmo, com `--talent 8` |
| `fase-8-antes-200x20.txt` | `npm run sim -- --seeds 200 --seasons 20`: o "antes" da Fase 8 (equilíbrio). As regras ainda são as da Fase 7 (no comando padrão, as seções 1 a 12 saem idênticas às de `fase-7.txt`); o relatório ganha a seção 13, com as metas de equilíbrio medidas na amostra de referência da fase (200 carreiras de 20 temporadas, duas gerações) |
| `fase-8.txt` | `npm run sim -- --seeds 50 --seasons 15`, com tudo da Fase 8: o estilo do piloto e a IA poupando pneu, a economia do kart e as portas, as revelações espaçadas, a equipe da família na sucessão, a ultrapassagem do ano com a mesma régua, o tempo da etapa, o Grand Prix Mundial com o grid de cima menos forte e o carro pesando três vezes (era quatro) e o robô que sobe quando ficar também endivida. Todas as seções mudam; a 13 compara as metas com as faixas |
| `fase-8-talento-4.txt` | o mesmo, com `--talent 4`. Desde a Fase 8, o herdeiro recebe só a parte do potencial do bônus de talento (`heirTakesOver`): a seção 11 não se compara direto com a das fases anteriores |
| `fase-8-talento-8.txt` | o mesmo, com `--talent 8` |
| `fase-8-200x20.txt` | `npm run sim -- --seeds 200 --seasons 20`: o "depois" da Fase 8, na amostra de referência das metas (compare com `fase-8-antes-200x20.txt`, seção 13) |
| `fase-9.1.txt` | `npm run sim -- --seeds 50 --seasons 15`, com as correções da Fase 9.1: menor de idade não morre e o kart não tem acidente fatal. A seção 11 ganha a linha "Mortes antes dos 18 anos" (tem de dar zero); fora ela, sai idêntico a `fase-9.txt` (nessa amostra ninguém morria antes dos 18) |

## Como usar numa fase

1. Antes de mexer numa regra, confira que o relatório atual bate com o da fase anterior:

   ```
   npm run sim --silent > /tmp/agora.txt && diff docs/simulador/fase-0.txt /tmp/agora.txt
   ```

   Desde a Fase 6, o comando joga duas gerações por padrão, e o relatório ganha a linha "Dinastia:"
   no cabeçalho e a seção 11; a comparação de uma fase nova é com `fase-6.txt`, no comando padrão.
   Para comparar com os relatórios da Fase 0 à Fase 5, que têm uma geração só, rode com
   `--generations 1` (as seções 1 a 10 saem no formato antigo, e leva uns 30 s com um trabalhador,
   contra 2 a 3 minutos das duas gerações):

   ```
   npm run sim --silent -- --generations 1 > /tmp/agora.txt && diff docs/simulador/fase-5.txt /tmp/agora.txt
   ```

   As seções 1 a 10 do comando padrão saem iguais às de `--generations 1`: a 2ª geração só entra
   na seção 11. (As seções que vieram depois, a 12 e a 13, aparecem também com uma geração só.)

   Desde a Fase 8, o relatório termina com a seção 13 (metas de equilíbrio), que os relatórios até a
   Fase 7 não têm. Para comparar só as seções 1 a 12 com `fase-7.txt`:

   ```
   npm run sim --silent | sed -n '/^13\. METAS DE EQUILÍBRIO$/q;p' | sed '$d' | diff docs/simulador/fase-7.txt -
   ```

2. Depois da mudança, gere o relatório da fase (`--out docs/simulador/fase-N.txt`) e cole no PR
   o que mudou em relação ao anterior. Mudança que afeta as categorias de cima aparece melhor
   com `--talent 4` e `--talent 8`, em que mais carreiras chegam lá.

## Execução em paralelo (`--jobs`)

As carreiras não dependem umas das outras, então o simulador roda várias ao mesmo tempo, cada uma num
trabalhador (`sim/parallel.ts`). `--jobs N` diz quantas: o padrão é o número de núcleos da máquina, até
4; `--jobs 1` simula uma de cada vez, no próprio processo, como era até a Fase 7. O processo principal
entrega as sementes em ordem, guarda cada amostra na posição da semente dela e só então monta o
relatório: **o relatório e o `--json` saem idênticos com qualquer valor de `--jobs`** (um teste monta o
simulador e compara `--jobs 1` com `--jobs 2`, letra por letra). O que muda é o tempo e a ordem das
linhas de progresso, que vão para a saída de erro, junto com a linha final ("… em 81,1 s, 4 ao mesmo
tempo"). Se uma carreira quebrar, o comando para com o erro da menor semente que falhou, como na
execução de uma em uma.

O ganho depende da máquina: os trabalhadores só rendem o que os núcleos entregam de verdade. Tempos
de referência, numa máquina virtual de 4 núcleos (dezembro de 2026): a amostra de referência da Fase 8
(`--seeds 200 --seasons 20`, duas gerações) levou 5 min 52 s com quatro trabalhadores, e o comando
padrão (50 × 15), 1 min 21 s. A mesma amostra medida das duas formas, uma depois da outra: 16 × 15 em
80 s com `--jobs 1` e em 42 s com `--jobs 4`. Com a máquina dividida com outro processo pesado, o
ganho cai (24 × 20 em 98 s contra 71 s). Com duas gerações, o tempo muda pouco com `--seasons`: cada
carreira vai até o fim da 2ª geração de qualquer jeito.

## Como ler

- O robô joga de forma simples (treino de acerto, classificação e corrida equilibradas, primeira
  opção em cada evento, melhor proposta aceitável). Ele é mais fraco que um jogador atento: o
  que importa é a comparação entre fases, não o número absoluto.
- "Sem vaga" é a temporada em que o piloto não tinha nenhuma proposta que pudesse aceitar e só
  correu pela rede de segurança (a vaga gratuita na equipe mais fraca do degrau de baixo ou, para
  quem já está no primeiro degrau, do próprio kart regional). O relatório separa o motivo: nenhuma equipe fez proposta, havia proposta e faltou dinheiro, ou
  faltou outro requisito. No jogo de hoje ninguém fica um ano inteiro sem correr.
- As decisões que a última etapa deixa pendentes são resolvidas depois do fechamento do ano e
  antes de medir o caixa e de escolher a proposta, como faz o jogador. O jogo registra a posição
  final no fechamento e, desde a Fase 8, nada mexe nos pontos depois dele: a vistoria que pode
  tirar os pontos da etapa não sai na última, e um ajuste de pontos que chegue com o ano fechado
  (cartão de save antigo) não vale. Até a Fase 7, um evento da última etapa podia tirar pontos
  depois do fechamento e deixar a tabela final diferente da posição registrada.
- "Chegar" a um degrau é subir até ele: quem pula um degrau por um atalho e depois cai nele não
  entra na linha desse degrau.
- A população da amostra é fixa (`SIM_POPULATION` em `sim/run.ts`): se o jogo ganhar um perfil ou
  uma equipe de entrada, os 50 pilotos da linha de base continuam os mesmos.
- Se uma carreira quebrar, o comando para com código 1 e diz a semente e a temporada.
- Cada semente tem um piloto diferente (perfil, idade de 14 a 17 anos e equipe de estreia), sempre
  o mesmo para a mesma semente. Desde a Fase 2, cada piloto tem também o nascimento da semente (o
  primeiro sorteio, sem refazer); quem nasce no interior começa na equipe menor do regional.
- Na seção 11, a linha "Eventos de gestão do dirigente" (Fase 8) conta os eventos que a 1ª geração
  viu no comando de uma equipe e os textos (título, corpo, rótulo de escolha ou desfecho) que o mesmo
  dirigente leu mais de uma vez: tem de dar zero. Até a Fase 7 cada tipo de evento tinha um texto só.
- A seção 8 (Fase 3) mede a economia e as portas. "Porta" é uma vaga, fora a de aluguel, que o
  piloto consegue aceitar com o que tem, pela academia, com a vaquinha ou com um investidor; desde a
  Fase 8, para quem terminou no pódio do campeonato e tem proposta de um degrau acima (com os
  requisitos esportivos), só uma vaga de cima conta. A maior sequência de temporadas sem porta numa
  carreira não pode passar de 2. "Resultado do ano" é a soma dos lançamentos da temporada: nas
  piores posições do kart tem de ser negativo (terminar mal custa dinheiro). O robô da Fase 3 usa as
  portas e pega trabalho paralelo quando o caixa não cobre o ano; ele também passou a preferir a
  vaga que não o deixa devendo. Desde a Fase 8 ele não desce de degrau por prudência (a vaga do
  degrau em que já corre, que a equipe aceita, conta como segura), sobe quando ficar também o deixa
  devendo e a vaga de cima endivida menos (antes ficava, e um campeão do kart regional sem dinheiro
  ganhou ali 14 títulos seguidos), usa a academia e a vaquinha
  também quando elas deixam a subida mais em conta e só fecha com o investidor na terceira
  temporada seguida ao alcance dele sem conseguir subir, ou com o de último recurso.
- A seção 7 (Fase 2) separa as carreiras pela nota de nascença, a média das cinco aptidões, em três
  grupos do mesmo tamanho. É ali que se confere que nascer melhor rende carreira melhor. Desde a
  Fase 8, a terceira tabela conta as revelações dos talentos e defeitos ocultos em cada uma das
  cinco primeiras temporadas (por carreira, em média; quantas carreiras tiveram nenhuma, uma ou mais
  de uma; e quantos traços continuavam ocultos no fechamento). A meta da fase é cerca de uma por
  temporada nas três primeiras (de 0,7 a 1,3 em cada uma), com pelo menos um traço ainda oculto no
  fim da primeira na grande maioria das carreiras; até a Fase 7, quase todas saíam na primeira.
- A Fase 4 muda todas as corridas, e com elas todas as seções: a curva de pneus nova (o pneu perde
  pouco no começo, estabiliza e cai do penhasco no fim da vida) vale para todos os carros, do kart
  ao topo, e os lances decisivos mexem no resultado do piloto do jogador. Não espere o relatório da
  Fase 4 igual ao da Fase 3 em nenhuma tabela.
- A seção 9 (Fase 4) mede os lances decisivos. Só o piloto do jogador tem lances; os rivais
  continuam disputando posição pela regra de sempre. O robô padrão não responde a nenhum: quem
  escolhe é o estilo do piloto, como em "simular até o fim" (com `--moments safe` ou `--moments
  bold` ele responde a todos com a opção mais segura ou com a mais arriscada, para comparar; a
  linha "Política:" avisa). O que conferir:
  - cada corrida completa (o piloto termina e a prova não é encerrada por bandeira vermelha) tem de
    2 a 4 lances, e a primeira linha diz quantas ficaram fora da faixa;
  - na tabela das opções, "deu certo" e "chance mostrada" têm de andar juntas: a chance que a tela
    exibe é a que resolve o lance;
  - na tabela das três faixas, as corridas são separadas em grupos do mesmo tamanho pela vantagem
    do piloto sobre o grid na hora da corrida (a nota geral dele menos o nível médio dos pilotos da
    categoria; a nota sozinha se confunde com a categoria, porque quem melhora sobe de degrau). É
    ali que se confere o critério da fase, "pilotos melhores vencem mais lances": da faixa baixa
    para a alta, a chance mostrada na opção arriscada e os lances arriscados vencidos por corrida
    têm de crescer. "Saldo" é lances vencidos menos perdidos por corrida; o registro do lance não
    diz quantas posições ele valeu, e o relatório não estima;
  - "rivalidade nova" é o toque num lance com um piloto que ainda não era rival.
- A seção 11 (Fase 6) mede a dinastia. Desde a Fase 6, a linha de comando joga duas gerações por
  padrão (`--generations 2`): depois das temporadas pedidas, cada carreira continua com o mesmo
  robô. A 1ª geração corre até os 36 anos, faz o ano de transição (desde a Fase 8, no papel que
  mais rende para o robô: o cachê do ano e o legado que serve ao que vem depois; até a Fase 7, o
  primeiro da lista, e a TV saía em quase todas as carreiras), vira dirigente (compra uma
  equipe se o caixa permitir, aceita um cargo ou acompanha de fora) e passa o comando em vida quando
  um filho com carreira de piloto chega aos 18 anos, mas espera enquanto um filho mais novo, que já
  corre ou quer correr, parecer mais promissor (pela avaliação dos treinadores, pelo teste no kart e
  pelos talentos e defeitos revelados). Aos 60 anos, a espera acaba: passa o comando ao filho piloto
  ou, sem filho piloto, ao parente jovem (morrer antes também abre a sucessão). O robô escolhe o
  herdeiro entre os filhos que já correm, sobretudo pela avaliação dos treinadores e pelo teste no
  kart (o degrau em que corre, os talentos e defeitos revelados e a idade também contam); o parente
  jovem só herda quando nenhum filho corre. Desde a Fase 8, o robô também espera, até os 22 anos do
  herdeiro, enquanto ele não alcança a equipe da família (a categoria dela ou um degrau vizinho), se
  ela corre acima dele. A vaga: a da família, quando está ao alcance; senão, uma equipe da frente, se
  o patrimônio cobrir; senão, a equipe em que já corria (até a Fase 7, a da frente vinha antes). A 2ª
  geração corre até os 36 anos ou 22 temporadas e, no fim de cada uma, fica com a proposta da
  equipe da família quando ela está no degrau mais alto ao alcance (senão, a equipe mais forte,
  como o robô de sempre). O bônus de talento (`--talent`) vale para o piloto de cada geração: o
  da semente o recebe na criação; o herdeiro, ao assumir o carro, só a parte do potencial (desde a
  Fase 8: no piloto da semente, os pontos de atributo do bônus somem no teto do desenvolvimento antes
  do topo; no herdeiro, que assume perto dele, eram anos de treino de graça, e com o talento 8 a 2ª
  geração era campeã em cerca de 30% das temporadas). As seções 1 a 10
  continuam medindo só as temporadas pedidas da 1ª geração: com `--generations 1`, o relatório
  traz só as seções 1 a 10, como até a Fase 5, e leva uns 30 s; com as duas gerações, cerca de
  2 min (quase 3 com `--talent 8`, em que as carreiras vão mais longe). Com as duas gerações,
  `--seasons` vai até 20: a 1ª geração corre todas as temporadas pedidas e quem estreia aos 17 chega
  aos 36 na 20ª; mais que isso, ela correria depois dos 36 e a comparação deixaria de ser justa
  (para amostras mais longas, `--generations 1`).
  O que conferir:
  - na tabela das gerações, a 1ª conta a vida de piloto inteira (até parar), e não só as
    temporadas da amostra; o critério da fase é a 2ª geração chegar mais longe em média ("degrau
    mais alto", "monopostos", "topo" e a comparação pela semente) sem ganhar tudo ("não ganha
    tudo": a parcela das temporadas da 2ª geração com título e o máximo numa carreira);
  - as linhas "2ª: filho herdeiro" e "2ª: parente jovem" separam a 2ª geração por quem herdou. O
    parente jovem nasce na sucessão, com potencial próprio, sem herança de traços nem teste no
    kart: são os filhos herdeiros que medem as regras da dinastia;
  - a comparação pela semente é uma tabela de quatro medidas (degrau mais alto, títulos, vitórias
    e temporadas no topo), com todas as carreiras e só as de filho herdeiro. Com `--talent 8`,
    quase toda carreira chega ao topo e o degrau mais alto empata: aí valem as outras medidas;
  - a herança por quem herdou (patrimônio deixado, imposto, parte dos irmãos e o que ficou com o
    herdeiro; quando o parente herda, os filhos não recebem parte), a vaga do herdeiro, o que se
    sabia do filho herdeiro na escolha, os filhos por família, os testes no kart, os traços
    revelados antes da escolha, os parentes por caminho, o papel do ano de transição e as
    temporadas pela equipe da família;
  - em cada fechamento da dinastia o simulador confere a integridade da carreira e o formato do
    save: um estado inválido para o comando com a semente e a temporada.
- A seção 13 (Fase 8) põe as medidas ao lado das metas de equilíbrio. As faixas e os cortes estão em
  `BALANCE_TARGETS` (`src/config/balance.ts`) e as contas, em `sim/targets.ts`: mexer na tabela muda o
  que o relatório chama de "dentro" e "fora", não o jogo (as seções 1 a 12 não dependem dela). A
  amostra de referência das metas é `npm run sim -- --seeds 200 --seasons 20`: em 15 temporadas menos
  carreiras chegam ao topo, e com 50 sementes os grupos ficam pequenos. O que conferir:
  - a tabela-resumo traz, para cada meta, a faixa, o que a amostra mediu e a situação por escrito:
    "dentro", "fora" ou "sem dados" (a amostra não tem como medir: nenhuma carreira no grupo, ou uma
    geração só, com `--generations 1`);
  - as três metas de chegar ao topo e a grade de renda × talento contam as carreiras da 1ª geração
    nas temporadas da amostra, como a seção 4. "Talento" é o potencial do piloto na criação (o do
    perfil mais o bônus do nascimento; o bônus de `--talent` não conta) e "renda", a soma das faixas
    de renda da mãe e do pai (de 2 a 6; "pobre" é o corte da conquista de quem nasce pobre e chega
    ao topo). O perfil dá a base do potencial e o nascimento soma ou tira até 5 pontos (desde a
    Fase 8): a linha "carreiras por potencial" e a tabela dos perfis mostram como a amostra se divide
    pelos cortes;
  - a nota × resultado conta as temporadas de piloto das duas gerações (a 1ª com a vida de piloto
    inteira), pela nota geral no começo da temporada e pela vantagem sobre o grid (a nota menos o
    nível médio dos pilotos da categoria). A meta de atributos olha a vantagem: a posição média tem
    de melhorar a cada faixa com temporadas bastantes, e a correlação de postos (Spearman) entre a
    vantagem e a posição final tem de ser forte e negativa. A meta "nota 90+" é a parcela das
    temporadas de elite que terminam com o título, e "nunca automático", que nenhuma carreira com
    cinco ou mais temporadas assim tenha levado o título em todas;
  - as temporadas seguidas sem porta e a 2ª geração repetem as medidas das seções 8 e 11, com a
    faixa ao lado;
  - o tempo de uma etapa jogada é uma estimativa para cada etapa disputada nas temporadas da
    amostra: os passos do fim de semana, a corrida na tela em 1× com as voltas que ela teve, a
    decisão de cada lance e a leitura de cada cartão (`playedRoundSeconds`, em
    `src/ui/race/pacing.ts`, com os segundos de cada passo em `ROUND_PACING`). A tabela por
    categoria mostra os percentis, a parcela na faixa e a média de cada parcela: é por ela que se vê
    onde cortar.
- O `--json` guarda o que a seção 13 usa: por carreira, `creation` (potencial e renda na criação);
  por temporada, `overallStart` (a nota geral no começo dela); por corrida, `time` (o tempo estimado
  da etapa, as parcelas, as voltas e os cartões); e, no resumo, `targets`.
