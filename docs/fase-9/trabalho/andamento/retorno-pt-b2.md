# Retorno do pacote PT-B2

PT-B2 (origens premium e país de nascimento, seção 8): pronto. Não fiz commit, stash, checkout nem reset.

## Estado do repositório agora
- O ponto de salvamento `6d53f06` já contém quase todo o pacote.
- Ainda FORA de commit, meus: `ARCHITECTURE.md` (só o alinhamento de duas linhas de tabela, pelo Biome) e `docs/fase-9/trabalho/andamento/pt-b2.md` (fechamento do andamento). Precisam entrar no próximo ponto de salvamento.
- Também aparecem modificados, mas NÃO são meus: `docs/fase-9/trabalho/andamento/pt-a2.md` e `e2e/ritmo.spec.ts`.

## O que foi feito
- `origin` (opcional, padrão `humble`) em `NewCareerInput`, com validação (`originProblems`): origem inválida; `abroad` exige país que não seja o Brasil.
- `src/engine/birth/origins.ts`: `applyOrigin(birth, origin)` (transformação pura; o sorteio `drawBirth` não mudou e nenhum sorteio novo foi criado) e os leitores que o motor consulta. Todos devolvem a entrada intacta com `humble`, com herdeiro (`isHeirBirth`) e sem nascimento ativo.
- Tabela `ORIGIN_RULES` em `src/config/balance.ts`, com comentário explicando cada troca e o que a calibragem mediu.
- Ganchos no motor: reputação inicial e ganho de reputação, contatos no interesse das propostas, porte e valor de patrocinador, treino, equipamento do kart, custo de mudança para polo no exterior.
- Textos das origens em `src/data/birth.ts` reescritos para o que as regras fazem de fato, sem gênero.
- Simulador: opção `--origin`. Sem ela, o relatório não muda nem ganha linha (o cabeçalho só acrescenta ` · origem: <nome>` quando a origem não é a humilde).
- `tests/origins.test.ts` (44 testes) e atualização proposital dos testes de `tests/sim.test.ts` que fixam as opções.
- `createCareer` ficou organizado para o `mode` entrar depois: a origem é resolvida num ponto só (`applyOrigin(drawBirth(...), origin)` seguido de `originStartingReputation(birth)`).

## Valores finais de `ORIGIN_RULES`
- humble: tudo neutro.
- racer-parent: reputação inicial +6; nas 5 primeiras temporadas, +4 de interesse nas propostas e ganho de reputação ×0,7.
- business-parent: economias ×1,5; ajuda da família por +2 temporadas; enquanto a ajuda dura, patrocinador um porte acima e ganho de reputação ×0,7.
- mechanic-parent: economias ×0,75; ajuda por −1 temporada; treino ×1,02; equipamento do kart ×0,5.
- abroad: mudança para polo no exterior ×0,5; patrocinador de porte 1 vale ×0,8.

## Medidas por origem (100 carreiras, sementes 1 a 100, 15 temporadas, 1 geração, robô talento 0)

| medida | humble | racer-parent | business-parent | mechanic-parent | abroad |
|---|---|---|---|---|---|
| chegaram ao Grand Prix (topo) | 11 | 12 | 10 | 11 | 12 |
| chegaram à F. Elite | 39 | 40 | 45 | 43 | 42 |
| chegaram à F. Sprint | 81 | 74 | 81 | 84 | 81 |
| temporada média de chegada: Brasileiro | 6,8 | 6,7 | 5,9 | 7,0 | 7,2 |
| temporada média de chegada: F. Elite | 12,8 | 12,9 | 12,6 | 12,7 | 13,1 |
| temporada média de chegada: Grand Prix | 13,9 | 13,7 | 13,3 | 13,8 | 13,9 |
| degrau mais alto (média) | 5,26 | 5,23 | 5,29 | 5,34 | 5,28 |
| títulos | 71 | 72 | 78 | 80 | 78 |
| temporadas sem vaga | 100 | 93 | 111 | 104 | 102 |
| temporadas descendo | 108 | 101 | 125 | 99 | 102 |

Ressalva: o ruído entre amostras de 100 carreiras é de cerca de ±5 a 7 na chegada à F. Elite, então as diferenças acima estão dentro do ruído. Não rodei a confirmação com 200 sementes por origem.

Iterações descartadas: business com economias ×2 e ajuda ×1,25 chegava à Elite em 50/100 e ao Brasileiro mais de uma temporada antes (reduzi); mechanic com treino 1,05 e 1,03 dava Elite 43 a 50 e topo 12 a 13 (fechei em 1,02). Mechanic fica mais no vermelho na 5ª temporada (42% a 48%, contra 24% a 30% da humilde); business quase nunca (0% a 2%).

## Testes e verificações
- `npm run check:fast`: lint OK (384 arquivos), tipos OK, Vitest 52 arquivos, 1.520 passaram, 1 pulado.
- Reexecução final, depois do ponto de salvamento: `npx vitest run tests/origins.test.ts tests/sim.test.ts tests/regression.test.ts tests/balance.test.ts` → 4 arquivos, 267 passaram. `tests/regression.test.ts` passa sem golden novo (não usei `UPDATE_GOLDEN` nem `UPDATE_FIXTURES`).
- Simulador padrão (`npm run sim --silent -- --seeds 50 --seasons 15`, duas gerações): `diff` contra `docs/simulador/fase-8.txt` → vazio (IDÊNTICO).
- Playwright, só um recorte (projeto `jogo`, `-g "nascimento|fluxo"` em `e2e/telas.spec.ts` e `e2e/fluxo-principal.spec.ts`, em portas próprias): 12 passaram. O e2e completo (`npm run check`) NÃO foi rodado.
- Os cinco relatórios em `docs/simulador/` conferem byte a byte com as últimas execuções (`cmp` ok).

## Arquivos criados
- `/home/user/Game-dev/src/engine/birth/origins.ts`
- `/home/user/Game-dev/tests/origins.test.ts`
- `/home/user/Game-dev/docs/simulador/fase-9-origem-humble.txt`
- `/home/user/Game-dev/docs/simulador/fase-9-origem-racer-parent.txt`
- `/home/user/Game-dev/docs/simulador/fase-9-origem-business-parent.txt`
- `/home/user/Game-dev/docs/simulador/fase-9-origem-mechanic-parent.txt`
- `/home/user/Game-dev/docs/simulador/fase-9-origem-abroad.txt`
- `/home/user/Game-dev/docs/fase-9/trabalho/andamento/pt-b2.md`

(Os relatórios são de 50 sementes, 15 temporadas, `--generations 1`; a tabela acima soma as sementes 1 a 100.)

## Arquivos alterados
- `/home/user/Game-dev/src/config/balance.ts` (só a seção `ORIGIN_RULES`, depois de `AD_REWARDS`)
- `/home/user/Game-dev/src/engine/birth/index.ts`
- `/home/user/Game-dev/src/engine/birth/effects.ts`
- `/home/user/Game-dev/src/engine/career/createCareer.ts`
- `/home/user/Game-dev/src/engine/career/economy.ts`
- `/home/user/Game-dev/src/engine/career/contracts.ts`
- `/home/user/Game-dev/src/engine/career/paths.ts`
- `/home/user/Game-dev/src/engine/career/hubs.ts`
- `/home/user/Game-dev/src/engine/career/market.ts`
- `/home/user/Game-dev/src/engine/career/offseason.ts`
- `/home/user/Game-dev/src/engine/career/sponsors.ts`
- `/home/user/Game-dev/src/engine/economy/summary.ts`
- `/home/user/Game-dev/src/engine/story/sponsorOffer.ts`
- `/home/user/Game-dev/src/engine/story/effects.ts`
- `/home/user/Game-dev/src/data/birth.ts`
- `/home/user/Game-dev/sim/run.ts`
- `/home/user/Game-dev/sim/parallel.ts`
- `/home/user/Game-dev/sim/report.ts`
- `/home/user/Game-dev/sim/cli.ts`
- `/home/user/Game-dev/tests/sim.test.ts`
- `/home/user/Game-dev/ARCHITECTURE.md`
- `/home/user/Game-dev/GAME_DESIGN.md`

Não toquei em `src/engine/shop/cashPacks.ts`, `src/persistence/integrity.ts`, `tests/cashPacks.test.ts`, `src/data/shop.ts` nem `CLAUDE.md`.

## Decisões que fogem da especificação (ou a interpretam)
1. `ORIGIN_RULES` tem o mesmo formato para as cinco origens e um conceito de "janela" (`WINDOW: 'none' | 'seasons' | 'support'`): contatos, ganho de reputação e porte de patrocinador só valem nas N primeiras temporadas ou enquanto existe a ajuda da família.
2. Mecânicos, "aprende acerto": não existe atributo de acerto, então virou fator geral de treino ×1,02.
3. Outro país, "patrocinador local demora mais": virou valor ×0,8 no patrocinador de porte 1, não um atraso.
4. Empresários: números finais menores que a proposta inicial; a ajuda por temporada não aumenta, só dura mais.
5. `seasonRunningCosts` ganhou um terceiro argumento opcional (`equipmentFactor = 1`) e `sponsorValueFactor` ganhou `tier` opcional; sem eles, o resultado é o de antes.
6. A saída `--json` do simulador passa a ter `origin` em `options` (dois testes de `tests/sim.test.ts` atualizados de propósito). O relatório em texto padrão segue idêntico.
7. O simulador usa o país fixo `'PT'` para `--origin abroad` (`SIM_ABROAD_NATIONALITY`).
8. Só `abroad` valida o país; as outras origens continuam aceitando qualquer nacionalidade da lista, como hoje.
9. `applyOrigin` lança erro se receber nascimento de herdeiro ("A origem só se escolhe para o fundador da família.").
10. Constantes de módulo em minúsculas (`defaultOrigin`, `rulesByOrigin`), porque `tests/balance.test.ts` proíbe constantes novas em maiúsculas em `src/engine`.

## Pendências e dúvidas para o coordenador (fora deste pacote)
- `CLAUDE.md`: a lista de opções do simulador não cita `--origin`.
- README (linha 40) e o texto da tela de nascimento ainda dizem que as origens estão travadas / "ainda não há compra" (pacotes de tela, PT-D).
- A store precisa conferir o direito de compra logo antes de chamar `createCareer` com origem premium (PT-D1); o motor não confere compra.
- `sim/policy.ts`: a estimativa de custo do robô (`engine.seasonRunningCosts(category.id, hub)`) não passa o fator de equipamento, então o robô superestima um pouco os custos no kart com `mechanic-parent`. Não mexi para não alterar o comportamento do robô fora do escopo.
- Confirmação da calibragem com 200 sementes por origem não foi rodada; vale rodar antes de fechar a fase.
- E2E completo não rodado por mim.
