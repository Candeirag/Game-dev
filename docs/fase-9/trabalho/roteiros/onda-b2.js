export const meta = {
  name: 'fase9-onda-b',
  description: 'Fase 9, onda B: regras do motor (pacotes de dinheiro, origens, recompensas de anúncio, desafios)',
  phases: [
    { title: 'Motor 1', detail: 'pacotes de dinheiro e estorno; origens e país' },
    { title: 'Motor 2', detail: 'recompensas de anúncio e revisão de lance; desafios e desafio semanal' },
  ],
}

const BASE = `Você trabalha no repositório /home/user/Game-dev (jogo "Apex Motorsport Dynasty": React + TypeScript + Capacitor; todo texto, comentário e teste em português do Brasil). É a FASE 9 — MONETIZAÇÃO E LOJA (issue #32), implementada em pacotes de trabalho (PT) por vários agentes na MESMA árvore de trabalho. A fundação já está pronta: save v13 (\`career.shop\`, \`career.mode\`, chave de extrato \`'store-investment'\`), tabelas \`PREMIUM\`, \`CASH_PACKS\`, \`AD_REWARDS\` em \`src/config/balance.ts\`, \`emptyShop\` em \`src/engine/shop/state.ts\`, \`src/config/store.ts\` e \`src/data/shop.ts\`.

ANTES DE TUDO, leia por inteiro:
1. /home/user/Game-dev/CLAUDE.md (as regras do projeto valem todas);
2. /tmp/claude-0/s/765227279595/scratchpad/fase9-spec.md (a especificação da fase: é o contrato entre os pacotes; a seção 0 tem as regras de convivência: NÃO faça commit, não mexa em arquivo de outro pacote, formate só os seus arquivos).

Trabalhe com cuidado de engenharia: leia o código que vai tocar antes de mudar, siga os padrões que já existem ao lado, escreva os testes no mesmo passo, rode-os e só termine com tudo o que é seu passando. Não invente API: confira assinaturas no código. Comentários de código explicam o porquê, em português. Sem \`any\`. Nada de nome de modelo de IA em lugar nenhum. O motor (\`src/engine\`) é puro e determinístico: nada de relógio, \`Math.random\`, flags ou \`src/config/store.ts\`; sorteio novo = nome novo em \`hashSeed\` (e a lista de nomes de sorteio em ARCHITECTURE.md ganha a linha). Número de equilíbrio só em \`src/config/balance.ts\`.

REGRA DE OURO DESTA ONDA: quem não usa a novidade não pode perceber diferença. O relatório do simulador tem de sair IDÊNTICO ao de referência: rode \`npm run sim -- --seeds 50 --seasons 15 > /tmp/claude-0/s/765227279595/scratchpad/sim-<seu-pt>.txt\` (2 a 3 minutos) e \`diff docs/simulador/fase-8.txt /tmp/claude-0/s/765227279595/scratchpad/sim-<seu-pt>.txt\`. \`tests/regression.test.ts\` não pode precisar de golden novo.

O TRABALHO PODE SER INTERROMPIDO A QUALQUER MOMENTO (limite de uso da sessão). Por isso: avance em passos pequenos que deixem a árvore compilando (\`npx tsc -b --noEmit\`) e, a cada passo concluído, atualize o arquivo \`docs/fase-9/trabalho/andamento/<seu-pt>.md\` (por exemplo \`pt-b1.md\`) com três listas curtas: o que já está pronto e testado, o que está pela metade (com o arquivo), o que falta. Se esse arquivo já existir quando você começar, outro agente foi interrompido no mesmo pacote: leia-o, confira o que ele diz contra o código e continue de onde parou, sem refazer o que está pronto. Um coordenador grava pontos de salvamento no git de tempos em tempos: você continua SEM fazer commit.

Seu retorno final (texto, em português) é lido pelo coordenador, que não vai reler os arquivos: diga o que fez, liste TODOS os arquivos criados e alterados, os comandos de teste que rodou com o resultado (números), o resultado do diff do simulador, o que ficou pendente ou em dúvida e qualquer decisão sua que fuja da especificação. Se algo não deu certo, diga com clareza: não esconda falha.

SEU PACOTE: `

const B1 = `PT-B1 — PACOTES DE DINHEIRO DO JOGO E ESTORNO (seção 6 da especificação).

Leia também /tmp/claude-0/s/765227279595/scratchpad/mapas/mapa-economia-vagas.md (como a vaga é paga, os requisitos de uma proposta, \`post\`, os modelos \`launchCrowdfund\`/\`signInvestor\`) e mapa-saves-schema.md (integridade).

Faça \`src/engine/shop/cashPacks.ts\` com a API da seção 6 (exportada por \`src/engine/index.ts\`), o limite e as conferências em \`src/persistence/integrity.ts\` (não mais que \`CASH_PACKS.MAX_PER_SAVE\`, contando como manda \`REFUNDED_COUNTS_TOWARD_LIMIT\`), e \`tests/cashPacks.test.ts\` com todos os testes listados na seção 6. O valor de cada pacote sai de \`CASH_PACKS\` e do preço da vaga da categoria em que o piloto está (descubra o acessor certo para a categoria atual do piloto e para quem virou dirigente; categoria sem vaga paga usa a referência da de baixo; piso \`MIN_AMOUNT\`); ajuste a tabela se precisar de mais um número e explique no comentário. Rótulos de extrato sem gênero. Critérios de aceite do dono que os seus testes provam: "limite de 3" e "requisitos continuam valendo" (licença, reputação, idade e interesse da equipe não mudam com o dinheiro comprado; só o dinheiro muda). O pacote não vale em desafio nem no desafio semanal (\`career.mode.kind !== 'career'\`).

Ao mesmo tempo, outro agente faz as origens (\`src/engine/birth\`, \`src/engine/career/createCareer.ts\`, ganchos em reputação/patrocínio/custos, \`sim/\`, \`src/data/birth.ts\`): não toque nesses arquivos.`

const B2 = `PT-B2 — ORIGENS PREMIUM E PAÍS DE NASCIMENTO (seção 8 da especificação).

Leia por inteiro /tmp/claude-0/s/765227279595/scratchpad/mapas/mapa-nascimento-origens.md (o que existe, as listas que entram em sorteio, as travas de teste e as armadilhas) e mapa-economia-vagas.md.

Faça tudo o que a seção 8 pede: \`origin\` em \`NewCareerInput\` (e validação), \`src/engine/birth/origins.ts\` (\`applyOrigin\` e os leitores dos efeitos que duram), a tabela \`ORIGIN_RULES\` em \`src/config/balance.ts\` (com comentário explicando cada troca), os ganchos nos pontos do motor em que cada efeito age (com \`humble\` e com herdeiro o resultado é byte a byte o de hoje), os textos de \`src/data/birth.ts\` reescritos para o que as regras fazem de verdade (sem gênero; \`tests/birth.test.ts\` confere), a opção \`--origin\` do simulador (sem ela o relatório não muda e não ganha linha; atualize de propósito os testes de \`tests/sim.test.ts\` que fixam as opções) e \`tests/origins.test.ts\`.

Calibre: rode o simulador para cada origem (\`npm run sim -- --seeds 50 --seasons 15 --generations 1 --origin <id>\`, cerca de 30 s cada) e para a humilde com as mesmas opções, compare o alcance de cada degrau e as temporadas até cada um, e ajuste \`ORIGIN_RULES\` até nenhuma origem levar mais longe que a humilde de forma consistente e nenhuma ser claramente pior (a diferença tem de ser de caminho, não de destino). Guarde os relatórios finais em \`docs/simulador/fase-9-origem-<id>.txt\` (e \`fase-9-origem-humble.txt\` com as mesmas opções, para comparar) e devolva uma tabela curta com as medidas principais de cada origem. Para o país de "Nascer em outro país", o motor valida a forma (país em \`NATIONALITIES\`, diferente de BR quando a origem é \`abroad\`; \`abroad\` exige país); quem confere o direito de compra é a store, não o motor.

Ao mesmo tempo, outro agente faz os pacotes de dinheiro (\`src/engine/shop/cashPacks.ts\`, \`src/persistence/integrity.ts\`, \`tests/cashPacks.test.ts\`): não toque nesses arquivos. Depois de você, outro agente vai acrescentar \`mode\` ao \`NewCareerInput\`: deixe o \`createCareer\` organizado para isso.`

const B3 = `PT-B3 — RECOMPENSAS DE ANÚNCIO E REVISÃO DE LANCE, NO MOTOR (seção 7 da especificação).

Leia também /tmp/claude-0/s/765227279595/scratchpad/mapas/mapa-economia-vagas.md (patrocínio: \`sponsorOfferCard\`, \`canOfferSponsor\`, \`buildContext\`, \`markSeen\`; lesão: \`recoverInjury\`; lances: \`resolveMoment\`, \`PlayerRaceInput\`, como \`resumeRace\` refaz a corrida) e o CLAUDE.md na parte da Fase 4 (as três regras dos lances que não podem quebrar) e da Fase 5 (cada variante de texto sai uma vez por personagem).

Faça \`src/engine/shop/adRewards.ts\` com as três recompensas da seção 7 (prévia determinística + resgate + contadores por temporada), o campo \`momentRetry\` em \`PlayerRaceInput\` e o sorteio de nome novo no desfecho do lance (sem o campo, byte a byte como hoje), a função que diz se o último lance do jogador pode ser revisto (desfecho ruim, ficha disponível, limite por corrida, modo da carreira), e \`tests/adRewards.test.ts\` com os testes listados. O motor não sabe o que é anúncio nem premium: recebe "o jogador resgatou". A revisão de um lance que terminou em batida tem de desfazer tudo o que a batida causou (abandono, lesão, rivalidade): prove no teste refazendo a corrida com os mesmos comandos e \`momentRetry\`. Confirme que a chance mostrada na revisão é a que resolve o lance. Leve para \`balance.ts\`, sem mudar os valores, os números soltos das regras antigas em que mexer.

Ao mesmo tempo, outro agente faz os desafios (\`src/engine/challenges\`, \`src/data/challenges.ts\`, \`mode\` no \`createCareer\`, ganchos no fechamento da etapa e da temporada): não toque nesses arquivos. Os contadores da temporada são zerados por comparação com \`shop.adRewards.season\` (sem gancho na virada do ano).`

const B4 = `PT-B4 — DESAFIOS E DESAFIO SEMANAL, NO MOTOR (seção 9 da especificação).

Leia também /tmp/claude-0/s/765227279595/scratchpad/mapas/mapa-visual-conquistas-sim.md (o modelo de critério das conquistas, \`AchievementFacts\`, o simulador) e mapa-fluxo-store-telas.md (onde a etapa e a temporada fecham).

Faça tudo o que a seção 9 pede: \`mode\` em \`NewCareerInput\` (as origens já entraram lá: veja \`src/engine/birth/origins.ts\`), \`src/data/challenges.ts\` (textos sem gênero; categoria só por \`categoryRef\`), as tabelas \`CHALLENGES\` e \`WEEKLY_CHALLENGE\` em \`src/config/balance.ts\`, \`src/engine/challenges/\` (catálogo, \`updateCareerMode\` nos pontos em que a etapa e a temporada fecham, \`challengeView\`, \`weekIndex(nowMs)\`, \`weeklyChallengeSeed\`, \`weeklyScore\`, a recusa de \`startNextSeason\` no semanal), a transformação determinística do nascimento do desafio "nascer com pouco" e \`tests/challenges.test.ts\`. Em desafio e no semanal não há pacote de dinheiro nem recompensa de anúncio (o PT-B1 e o PT-B3 já recusam por \`career.mode.kind\`: confira e teste). Desafio cumprido ou perdido não trava a carreira. Os desafios não entram em \`ACHIEVEMENT_IDS\`. Carreira normal não muda em nada (simulador idêntico).

Ao mesmo tempo, outro agente faz as recompensas de anúncio e a revisão de lance (\`src/engine/shop/adRewards.ts\`, \`src/engine/simulation/race\`, patrocínio e lesão): não toque nesses arquivos.`

phase('Motor 1')
const r1 = await parallel([
  () => agent(BASE + B1, { label: 'pt-b1:pacotes', phase: 'Motor 1' }).then(text => ({ key: 'b1', text })),
  () => agent(BASE + B2, { label: 'pt-b2:origens', phase: 'Motor 1' }).then(text => ({ key: 'b2', text })),
])
phase('Motor 2')
const r2 = await parallel([
  () => agent(BASE + B3, { label: 'pt-b3:recompensas', phase: 'Motor 2' }).then(text => ({ key: 'b3', text })),
  () => agent(BASE + B4, { label: 'pt-b4:desafios', phase: 'Motor 2' }).then(text => ({ key: 'b4', text })),
])
return [...r1, ...r2].filter(Boolean)
