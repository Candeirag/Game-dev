PT-D1 (store da loja, política de anúncios e integração com a carreira) está pronto. `npm run check:fast` passou inteiro, e o e2e do build normal rodou sem nenhuma falha. Não fiz commit. Fora do meu pacote não mexi em nenhum arquivo, e em `src/ui` também não. A formatação foi aplicada só nos meus arquivos (`npx biome check --write`).

ARQUIVOS
Os quatro primeiros e o `raceResume.ts` já estão no ponto de salvamento c3e0be5, feito pela coordenação.
- Criados pelo pacote:
  - `src/store/adPolicy.ts`: sem mudança nesta retomada.
  - `src/store/adLog.ts`
  - `src/store/shopStore.ts`: ajustado nesta retomada.
  - `tests/adPolicy.test.ts`: nesta retomada, só formatação (3 linhas).
  - `tests/shopStore.test.ts`: novo, ainda não rastreado pelo git.
- Alterados:
  - `src/store/gameStore.ts`
  - `src/persistence/raceResume.ts`: campo `pendingRetry`, já no commit c3e0be5.
  - `docs/fase-9/trabalho/andamento/pt-d1.md`: com as três listas, atualizado.

COMANDOS E NÚMEROS
- `npx vitest run tests/shopStore.test.ts`: 31 testes passando.
- `tests/adPolicy.test.ts`: 19 testes passando.
- Arquivos vizinhos: `npx vitest run` com shopStore, adPolicy, autosave, achievements, hallOfFame, determinism, usability, offline, featureFlags e save. Deu 10 arquivos e 356 testes passando.
- `npx tsc -b --noEmit`: limpo.
- `npm run check:fast`:
  - lint: 414 arquivos, nenhum aviso;
  - tipos: limpos;
  - Vitest: 60 arquivos, 1816 passando, 1 pulado. O teste de regressão (golden) passou, então a simulação não mudou.
- e2e, com portas e pastas próprias (`E2E_PORT=4617`, `E2E_LOJA_PORT=4618`, builds e resultados no scratchpad):
  - projeto `jogo`, com `fluxo-principal`, `ritmo` e `movimento`: 14 passando;
  - projeto `loja`, com `abertura`: 2 passando.
  - Não rodei `telas.spec` nem os `prints-fase-*`: eles gravam os prints em `test-results/telas`, pasta fixa e compartilhada com os outros pacotes.

O QUE `tests/shopStore.test.ts` COBRE
Usa pontes falsas: a loja e os anúncios de teste, mais um plugin AdMob falso no iPhone.
- **Build normal:** não lê o armazenamento nem chama ponte nenhuma; tudo volta `flag-off`. Um premium registrado no aparelho, sem a flag, não vale nada, e a carreira nasce como antes.
- **Premium:** liberado, abre origem, país, desafios, desafio semanal, os sorteios a mais e os slots extras. A flag sozinha não libera nada. Com o premium estornado, o rascunho do nascimento volta para um sorteio grátis.
- **Responsáveis:**
  - sem PIN e com idade desconhecida, `needs-setup`, e a folha de compra nem abre;
  - com PIN, pede o PIN; errado é recusado, certo compra;
  - compras bloqueadas: nem com o PIN certo, nem com o adulto confirmado;
  - anúncios bloqueados: nenhum aparece, mesmo com o consentimento dado.
- **Anúncios:**
  - consentimento antes do primeiro anúncio, e retirá-lo vale;
  - nada com corrida aberta (`live-race`) nem com corrida à espera de ser retomada (`race-resume`);
  - o anúncio entre temporadas pula as primeiras viradas, aparece um por virada e nunca no premium;
  - o gancho da virada (`startNextSeason`) chama o anúncio, e outras ações não chamam;
  - nunca se pede rastreamento;
  - nem a loja nem a política importam notificações;
  - um comprovante forjado ou reaproveitado é recusado.
- **Revisão de lance:** nunca sai sem anúncio, nem no premium. Sem ficha, não faz nada. O fluxo inteiro foi testado: ficha ganha pelo anúncio, lance que deu errado, `retryMoment`, a mesma decisão reaberta, a ficha gasta e gravada, a revisão sobrevive à recarga, a resposta leva `momentRetry: 1`, e só uma revisão por corrida.
- **Pacotes de dinheiro:** entram na carreira aberta e ficam gravados. O limite de 3 vale. Não se compram em desafio, no desafio semanal nem sem carreira aberta. A compra fica no aparelho antes de entrar na carreira, e o crédito pendente sobrevive à reabertura sem ser creditado duas vezes.
- **Estornos:**
  - visual: o item sai e o equipado volta ao padrão;
  - premium: o direito sai, e o save gravado no slot extra continua abrindo e jogando;
  - pacote: sai do caixa da carreira aberta, do save gravado e de uma cópia exportada antes do estorno, uma vez só, e continua contando no limite;
  - com a corrida aberta, a carreira não é mexida; o desconto entra na abertura seguinte.
  - Em todos, o save passa pelo schema e joga mais uma etapa.
- **Restaurar compras:** devolve o premium e a coleção; o pacote não volta, e nada é cobrado de novo.
- **Desafio semanal:** guarda a melhor pontuação. Fechar o semanal na tela grava a pontuação. Sem a flag `premium`, nada é gravado.

DESVIOS E DECISÕES PARA REVISAR
1. **Recompensas pedem a flag `ads`.** Isso vale também para a recompensa que o premium recebe sem anúncio. Sem a flag, `watchRewarded` devolve `flag-off` e `rewardedView.visible` fica falso. A especificação é ambígua aqui; a descrição da flag diz "recompensas por assistir". Se o dono quiser que o premium receba essas recompensas mesmo sem anúncios no build, são duas linhas.
2. **Comprovante (`AdRewardTicket`).** A `gameStore` só entrega a recompensa contra um comprovante emitido pela `shopStore`, e cada comprovante vale uma vez. Nenhuma tela consegue entregar pulando o anúncio.
3. **Ficha de revisão só entre etapas.** A política bloqueia todo anúncio com o fim de semana aberto. Por isso o botão da ficha tem de ficar entre uma etapa e outra, não no grid antes da largada; `grantMomentRetryToken` também recusa com uma corrida aberta.
4. **Estorno não mexe na corrida aberta.** Com a corrida em andamento, `settleStoreRefunds` não faz nada; o desconto entra na próxima consulta ou abertura.
5. **Slot extra sem premium.** `saveToSlot` num slot extra sem premium mostra um aviso e não grava. Não lança erro. Carregar, exportar e apagar continuam valendo.
6. **Limite dos sorteios.** `rerollBirth` limita ao menor entre o número que a tela passa, `allowedBirthRerolls()` e o máximo do motor. Ação nova: `chooseBirthAttempt`, que volta para um sorteio grátis se o premium for estornado.
7. **Desafio semanal.** `newCareer` recusa o semanal de uma semana que não é a atual. A pontuação só vai para o aparelho na passagem para "encerrado" dentro da sessão; importar um semanal já encerrado não manda nada.
8. **País e nascimento.** Nascer fora do Brasil (nacionalidade diferente de BR) pede o premium. A tela grátis sempre manda BR, então o jogo normal não muda.
9. **Crédito do pacote.** Só é marcado como aplicado depois de o save ser gravado. O anúncio da virada espera a gravação automática terminar.

PENDENTE (fora deste pacote: são das telas)
- Ligações na interface:
  - `useAllowedBirthRerolls` na tela de nascimento: hoje ela passa o número calculado pela flag, e a store já corta;
  - `usePlayerLook`/`playerLook` no gancho do capacete de `src/ui/App.tsx`;
  - o botão "rever o lance" (`useMomentRetry` + `retryMoment`) e o da ficha entre etapas (`useRewarded('momentRetry')`);
  - o cartão de consentimento.
- Sem teste de ponta a ponta: o gancho da virada em `startExecutiveSeason`, `foundTeam` e `resolveSuccession`. Só o de `startNextSeason` foi testado; os quatro usam o mesmo `afterSeasonStart`.
- Não rodei o simulador: este pacote não mexe em regra do motor, e o golden passou no `check:fast`. Também não rodei o `telas.spec`, pelo motivo da pasta compartilhada.

Nenhuma falha ficou escondida: tudo o que rodei passou.
