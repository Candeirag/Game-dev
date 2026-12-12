# Valores gravados da simulação

`simulation.json` guarda o resumo numérico das carreiras de referência (ver
`tests/regression/digest.ts`): depois de cada etapa e de cada virada de
temporada, o resultado da corrida, os pontos, as finanças, a reputação e um
hash do estado inteiro da carreira, sem os textos por extenso e sem o número
da versão do save. O rótulo de cada ponto leva o id da categoria, não o nome.
Assim, rebatizar um campeonato ou subir a versão do save não mexe neste
arquivo: se ele mudar, é porque o jogo mudou.

`tests/regression.test.ts` joga as mesmas carreiras e compara com este arquivo.
Se um número mudar sem querer, o teste aponta o primeiro ponto que divergiu.

## Quando regravar

Só quando a mudança de comportamento for proposital (uma regra nova, um ajuste
de balanceamento, um campo novo no estado da carreira):

```
UPDATE_GOLDEN=1 npx vitest run tests/regression.test.ts
```

Explique no PR o que mudou e por quê.

## Conferência da reformulação visual

Em 14/11/2026 o mesmo resumo foi rodado em três versões do código, com as
mesmas sementes: `d5a0199` (antes da rodada de usabilidade), `39c9e0d` (antes
da reformulação visual) e a versão com o Painel novo. Foram 87 pontos de
conferência em cinco categorias (kart regional, nacional e internacional, e
as hoje chamadas Fórmula Júnior e Fórmula Elite), e nenhum número diferiu. Os
valores gravados aqui são os dessa conferência.

## Fase 0 (16/11/2026): rótulos e hash

Na Fase 0 os rótulos passaram a usar o id da categoria e o hash deixou de
incluir a versão do save. Só essas duas colunas mudaram nos 65 pontos; caixa,
patrimônio, reputação, posição, pontos, classificações, resultado da última
corrida e totais do ano ficaram idênticos. O arquivo foi regravado com o
código da `main` (`ffc04a9`) mais essa mudança do resumo, e depois disso a
troca dos nomes das categorias e o save na versão 4 não o alteraram.

## Fase 2 (17/11/2026): nascimento

A regra mudou de propósito: toda carreira nova nasce com um sorteio (aptidões que mexem nos
atributos e no potencial, traços que mudam a corrida, dinheiro da família), então a carreira A
mudou inteira e o arquivo foi regravado. Para continuar passando do kart regional à Fórmula
Júnior, a carreira A usa agora o quarto sorteio da mesma semente (`birthAttempt: 3`). A carreira C
(save de Fórmula Elite da Fase 2, sem nascimento) deu os mesmos resultados, pontos, finanças e
reputação nos 10 pontos de conferência; só o hash mudou, porque o estado ganhou o campo
`birth: null`.

## Fase 4 (21/11/2026): corrida com lances e pneus

As regras da corrida mudaram de propósito, e com elas todos os resultados. O arquivo foi regravado
inteiro (65 pontos, como antes). O que mudou:

- **Curva de pneus para todos os carros.** O pneu agora aguenta, cai aos poucos e despenca no
  penhasco (`TYRE_CURVE`), e a IA passou a poupar pneu. O ritmo do pelotão inteiro é outro, do kart
  à Fórmula Elite.
- **Lances decisivos do jogador** (`RACE_MOMENTS`): até quatro por corrida, a largada sempre. O
  robô das carreiras de referência não responde a eles, e o piloto decide pelo estilo, como em
  "simular até o fim". O desfecho de um lance pode custar posição, dano, punição ou a corrida.
- **Estado novo da carreira.** Cada corrida guardada leva `race.moments` e as relações levam
  `rivalryLog`, o registro dos toques em lances que criaram rivalidade. Os dois entram no hash.

O resumo ganhou uma coluna, `lastMoments` (volta, lance, opção e desfecho de cada lance da última
corrida), para uma mudança nos lances aparecer pelo nome e não só pelo hash.

**Carreira A: semente e sorteio novos.** Com a semente de antes (`20260311`) nenhum sorteio de
nascimento, do primeiro ao décimo primeiro, mantinha o caminho do kart regional à Fórmula Júnior. O
quarto (`birthAttempt: 3`, o das Fases 2 e 3) passou a subir pelo kart internacional e só chega à
Fórmula Júnior na última virada, sem disputar nenhuma corrida de monoposto; os que disputam uma
temporada de Fórmula Júnior (0, 2, 5 e 6) sobem em seguida para a Fórmula Sprint, que o teste não
espera na lista. A carreira A usa agora a semente `20260321` no terceiro sorteio (`birthAttempt: 2`,
dentro dos sorteios gratuitos): duas temporadas no kart regional (5º e 2º), uma no kart nacional
(3º) e duas na Fórmula Júnior (14º e 11º), a segunda fechando com o caixa no vermelho. Em relação à
Fase 3 (duas no regional, duas no nacional, uma na Fórmula Júnior), há uma temporada a mais de
monoposto. Em cinco temporadas a carreira A tem dois toques em lances, os dois no `rivalryLog`.

**Carreira C** (o mesmo save de Fórmula Elite da Fase 2, sem nascimento): o save aberto tem os
mesmos números, e só o hash muda (o estado ganhou `moments: []` nas corridas guardadas e
`rivalryLog: []`). Dali em diante as nove corridas são outras: o piloto termina o ano de novo em 2º,
com 136 pontos em vez de 143, e com o caixa em 979 mil em vez de 2,10 milhões. A diferença de caixa
aparece nas etapas em que o carro sofre dano (7, 8, 10 e 11): o estilo desse piloto escolhe a linha
de dentro em oito das nove largadas, e a etapa 8 termina num abandono no lance da largada (dano
total, 406 mil a menos no caixa numa etapa só). O lance da parada (`pit`) aparece em três das nove
corridas.

## Fase 5 (23/11/2026): eventos encadeados

Os eventos mudaram de propósito, e com eles as carreiras. O arquivo foi regravado inteiro (65
pontos, como antes). O que mudou:

- **De 1 a 3 cartões por etapa, sorteados dos dados** (`src/data/events`), no lugar do catálogo
  antigo (até dois "garantidos" e um sorteado com 45% de chance). O robô continua escolhendo
  sempre a primeira opção, mas os cartões são outros e mexem em moral, confiança, dinheiro,
  patrocínio e rivalidades de outro jeito.
- **Patrocinadores por perfil**, com valor, meta e personalidade. A personalidade muda a satisfação
  por etapa (`SPONSOR_PROFILE_RULES`).
- **Estado novo da carreira.** A memória das histórias (`story`: textos vistos, marcas, pessoas e
  cadeias) entra no hash, e os cartões pendentes ganharam `storyKey`, `chain` e `speaker`.

A carreira A continua na semente `20260321`, no terceiro sorteio. Ela agora faz duas temporadas no
kart regional (8º e 2º) e uma no kart nacional (2º), sobe para a Fórmula Júnior (11º) e volta ao
kart nacional (5º). Antes eram duas na Fórmula Júnior. O caminho que o teste exige continua coberto
(a Fórmula Elite vem da carreira C).

## Fase 6 (26/11/2026): dinastia

O arquivo foi regravado três vezes nesta fase, e nas três só a coluna `hash` mudou nos 65 pontos:
resultados, pontos, finanças, reputação, posições e classificações ficaram idênticos. O hash muda
porque o estado da carreira ganhou campos da versão 10 do save:

- `f4af321`: os dados da dinastia e do ano de transição (`birthTraits` e `kartTest` em cada filho;
  `traits`, `partnerName` e `path` em cada geração da linhagem; os parentes e o personagem anterior
  vivo na dinastia; `transition`);
- `b901103`: o personagem anterior vivo deixou de ser um campo só (`elder: null`) e virou a lista
  `elders: []`;
- `7822722`: `retiredSeason`, a temporada em que o personagem parou de correr.

Nas duas últimas, antes de regravar, o arquivo antigo foi conferido com o campo novo ignorado no
resumo, e passou sem mudança. As regras que mudam a 1ª geração de propósito (filhos que nascem por cartões de
vida pessoal, o teste no kart aos 12 anos e o ano de transição na aposentadoria) não aparecem nas
carreiras de referência, que não têm um filho por cartão, um filho na idade do teste nem uma
aposentadoria; as regras da 2ª geração em diante (sobrenome, imprensa, maus investimentos) não valem
nelas. A calibragem do fim da fase (a herança de talento, a partilha da herança, os cartões de filho
mais raros e o robô da dinastia) também não mexeu no arquivo. Quem mede a dinastia é a seção 11 do
simulador (`docs/simulador/fase-6*.txt`).

## Fase 7 (30/11/2026): metas da etapa e prêmios

Duas regras novas mexem no jogo, de propósito, e o arquivo foi regravado (65 pontos, como antes):

- **Metas da etapa.** O rival vencido sobe a moral e a confiança (e o perdido derruba a moral), o
  patrocinador ganha ou perde satisfação, e o olheiro que gostou do que viu soma interesse daquela
  equipe nas propostas do fechamento. O sorteio das metas (`round-goals`) é novo e separado: não
  consome número de nenhum outro.
- **Prêmios de fim de temporada.** Os do jogador somam reputação e interesse das equipes nas
  propostas do mesmo fechamento.

Na carreira A, até a etapa 7 da temporada 2 só o `hash` mudou (o estado ganhou as metas, os
prêmios e os momentos); a partir da etapa 8 os pontos, a classificação e as finanças divergem, e no
fim da amostra o piloto de referência chega também à Fórmula Sprint (o teste confere os degraus
visitados). A carreira C (o save de Fórmula Elite) deu os mesmos resultados, pontos, finanças e
reputação nos 10 pontos; só o `hash` mudou.

## Fase 8 (01/12/2026): correções e limpeza (pendências 14 a 19)

O arquivo foi regravado a cada correção que muda a sorte das carreiras, sempre com os mesmos 65
pontos.

- **Pendência 14, campeonato fechado não muda.** A vistoria que pode tirar os pontos da etapa não
  sai mais na última etapa (o vínculo `roundPoints` não existe nela), e um ajuste de pontos que
  chegue com o ano fechado não entra na tabela. Na carreira A, a última etapa da temporada 4 (Fórmula
  Júnior) sorteava a vistoria; agora sai outro cartão. 52 pontos ficaram idênticos e 2 mudaram só o
  `hash` (a etapa 10 da temporada 4 e a virada para a 5: outro cartão na fila e na memória). Nos 11
  da temporada 5, a reputação fica 1 ponto abaixo (o cartão que saiu no lugar tem outro efeito) e, da
  etapa 8 em diante, os resultados das corridas, os pontos e a classificação também divergem. Caixa,
  patrimônio, totais do ano e a posição do piloto no campeonato são os mesmos nos 65. A carreira C
  não mudou.
- **Pendência 15, duração dos contratos pelo gerador com semente.** O contrato novo de um piloto da
  IA (`contract-years`), o que um candidato pede ao dirigente (`deal-years`) e o preço de uma equipe
  à venda (`listing-price`) deixaram de sair do resto da divisão de um hash. Nos 65 pontos, 43
  ficaram idênticos e 22 mudaram só o `hash` (o fim de contrato de pilotos da IA, a partir da
  primeira virada de ano); resultados, pontos, classificações, finanças e reputação são os mesmos.
  Nas carreiras de referência o piloto troca de campeonato quase todo ano, e o grid novo não depende
  desses contratos; o efeito aparece em quem fica vários anos no mesmo campeonato (relatório do
  simulador). O arquivo foi regravado duas vezes: primeiro com a chance de dois anos em 0,5 e
  depois em 0,75, que é o que a conta antiga dava na prática (ver `AI_MARKET.TWO_YEAR_CHANCE`); da
  primeira para a segunda, 11 pontos mudaram só o `hash`.
- **Pendências 16 a 19: o arquivo não muda.** Os números que ganharam nome (16) têm o mesmo valor; os
  eventos de gestão em variantes (17) só existem no modo dirigente, que as carreiras de referência não
  têm; os nomes do kart (18) e o gênero das pistas (19) são texto, que fica fora do `hash`; e o número
  da versão do save (12) também fica fora dele.

## Fase 8 (02/12/2026): equilíbrio do talento e da economia

Ajustes de equilíbrio que mudam as carreiras de propósito. O arquivo foi regravado a cada um, sempre
com os mesmos 65 pontos.

- **O nascimento pesa mais no potencial** (`APTITUDE_EFFECTS.POTENTIAL_PER_POINT` de 0,1 para 0,3,
  até 5 pontos para cada lado). A carreira A mudou inteira: o potencial do piloto de referência é
  outro, e com ele a evolução e os resultados. **Carreira A: sorteio novo.** No terceiro sorteio da
  semente `20260321` (`birthAttempt: 2`, o das Fases 4 a 7) o piloto passou a nascer com potencial
  mais baixo e ficava no kart (três temporadas no regional, uma no Brasileiro e a volta ao regional),
  sem disputar nenhuma corrida de monoposto. A carreira A usa agora o primeiro sorteio da mesma
  semente (`birthAttempt: 0`): duas temporadas no kart regional (4º e 2º), uma no kart nacional
  (2º) e duas na Fórmula Júnior (5º e 6º), subindo para a Fórmula Sprint na última virada, que é o
  caminho que o teste confere. A carreira C (o save de Fórmula Elite, sem nascimento) não mudou.
- **A economia do kart e o robô das portas.** O apoio da família por ano subiu R$ 4 mil, o comércio
  do bairro passou a pagar valor de Brasileiro no Brasileiro, a vaga do Brasileiro ficou mais
  barata (de R$ 140 a 80 mil para R$ 100 a 60 mil), e o robô deixou de descer de degrau por
  prudência e passou a usar a academia e a vaquinha quando elas deixam a subida mais em conta. A
  carreira A mudou inteira. **Carreira A: sorteio novo.** No primeiro sorteio o robô passou a ficar
  na Fórmula Júnior na última virada (com a vaga da Fórmula Júnior na mão, ele não sobe para a
  Fórmula Sprint terminando o ano devendo). A carreira A usa agora o sexto sorteio da mesma semente
  (`birthAttempt: 5`): duas temporadas no kart regional (4º e 2º), uma no Brasileiro (3º) e duas na
  Fórmula Júnior (9º e 6º), subindo para a Fórmula Sprint na última virada. A carreira C não mudou.
