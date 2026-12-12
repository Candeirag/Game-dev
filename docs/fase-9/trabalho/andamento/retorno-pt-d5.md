# PT-D5: nascimento premium, modos de jogo e saves (retorno)

O pacote está pronto e testado. `npm run check:fast` passou. Os meus e2e passaram no projeto `loja`, nos 4 formatos. No `jogo`, um teste de corrida falhou na rodada completa e passou ao repetir.

Não fiz commit, stash, checkout nem reset. Durante o trabalho, o coordenador fez commits de "Ponto de salvamento" que já levaram a maior parte dos meus arquivos. Ainda estão sem commit:
- o meu teste novo em `e2e/loja/telas.spec.ts`;
- um texto movido para `modeTexts.ts` / `PremiumBirth.tsx`;
- `e2e/loja/premium.spec.ts`;
- a atualização do `pt-d5.md`.

## O que foi feito

**1. Nascimento (`/new`)**
- **Com premium:**
  - escolha entre as 5 origens, cada uma com vantagens e custos (textos de `src/data/birth.ts`);
  - em "Nascer em outro país", o país é obrigatório: "Continuar" fica desativado até escolher, e a ficha mostra o dinheiro na moeda do país;
  - "Ver mais um (N)" mostra mais nascimentos, e a lista "Nascimentos já vistos" deixa voltar a qualquer um;
  - o texto diz: "Ver mais não muda a sorte de nenhum deles."
- **Flag ligada, sem premium:**
  - as origens aparecem bloqueadas, com a linha "Faz parte do Dinastia…";
  - "Ver o Dinastia na Loja" e "Seguir com a família humilde" são dois botões secundários de mesma altura (o e2e confere);
  - pedir uma origem, um desafio ou o semanal pela URL volta para `/new` ou `/modos`, mas só depois de a loja ler as compras, para não expulsar quem já comprou.
- **Flag desligada:** a tela segue o código de antes. O e2e do projeto `jogo` não mudou.

**2. Modos de jogo (`/modos`)**
- A rota só existe com a flag `premium`, e há o botão "Modos de jogo" no menu principal.
- **Desafios:** objetivo, regras, prazo e "Não vale: pacote de dinheiro e recompensa de anúncio", tudo de `challengeInfo`/`challengeCatalog`.
- **Desafio semanal:**
  - a semana vem de `currentWeek()` (relógio da store), nunca do motor;
  - mostra o melhor resultado do aparelho (`useWeeklyBest`) e "Sem prêmio por jogar";
  - "Ver ranking" só aparece com a flag `storeAchievements`, um plugin com `showLeaderboard` e o id do ranking cadastrado.
- **Sem premium:** os cartões aparecem bloqueados, com a explicação e o caminho para a Loja.
- Começar leva a `/new?desafio=…` ou `/new?semanal=N`, e a carreira é criada com `mode` (ou com `weeklyChallengeInput`).

**3. Dentro do desafio**
- **Cartão no Painel** (`challengeView`): estado com ícone e palavra (Em andamento / Cumprido / Perdido), objetivo, prazo, situação, barra do degrau e o que não vale. No semanal em andamento: pontuação até aqui, posição, etapas e melhor do aparelho.
- **Aviso de fim:** um diálogo global, só na virada de estado dentro da carreira aberta. Abrir um save não dispara o aviso. Botões:
  - desafio: "Seguir na carreira";
  - semanal: "Ficar na carreira" e "Voltar ao menu principal", com o mesmo peso.
- **Semanal fechado:**
  - no Painel, o painel "Resultado da semana" (pontuação, posição, melhor do aparelho, "não há próxima") entra no lugar do fechamento da temporada;
  - a barra do pé mostra "Voltar ao menu principal";
  - nas outras telas, o passo principal vira "Resultado da semana".

**4. Saves**
- `SavesScreen` lê `usePremium()` (o espaço reservado `useExtraSaveSlots` saiu).
- Um slot a mais com carreira sempre aparece, para carregar e apagar. Exportar vale para a carreira aberta, como antes. Sem premium, aparece a nota "Espaço do Dinastia…". A store continua recusando "Salvar aqui" sem o direito.

**5. Testes**
- `tests/modes.test.ts`, 15 testes:
  - ida e volta do plano pela URL, e o que é inválido volta ao padrão;
  - o nascimento da tela é igual ao que `createCareer` grava, em todas as origens, desafios e no semanal;
  - a lista de nascimentos vistos;
  - quando o aviso abre ou não;
  - o passo principal do semanal;
  - textos sem gênero e sem apelo.
- `e2e/loja/premium.spec.ts`, 8 testes:
  - origens e modos bloqueados sem compra;
  - **ativar o premium no modo de teste pela Loja e ver as origens liberadas** (o critério do dono);
  - "Família de mecânicos": as economias da família chegam ao caixa;
  - nascida em Portugal: país obrigatório, € no caixa, "Portugal" na tela do piloto;
  - voltar ao 1º nascimento depois de ver 3, inclusive após recarregar a página;
  - desafio com o cartão no Painel;
  - semanal jogado 10 etapas com "Simular até o fim": aviso com a pontuação e o melhor do aparelho, painel, volta ao menu e o melhor aparecendo em `/modos`;
  - slots 4 a 6 só com premium, e "Salvar aqui" no Slot 4.
- Em `e2e/loja/telas.spec.ts`, um teste novo nos 4 formatos com as telas:
  - `loja-nascimento-bloqueado`, `loja-modos-bloqueados`, `loja-modos`;
  - `loja-nascimento-semanal`, `loja-piloto-semanal`, `loja-nascimento-desafio`, `loja-nascimento-premium`;
  - `loja-painel-desafio`, `loja-painel-semanal-fechado`, `loja-saves-premium`.
- Olhei os prints em `test-results/telas/`: sem sobreposição nem corte. Nos prints de página inteira, a barra fixa e o aviso de importação ficam desenhados por cima do conteúdo, como nas outras telas.

## Comandos rodados
- `npx tsc -b --noEmit`: sem erros.
- `npx biome check` nos meus arquivos: 21 arquivos, sem erros (antes, `--write` só nos meus).
- `npm run check:fast`: lint ok (462 arquivos), tipos ok, Vitest com 64 arquivos, 1898 aprovados e 1 pulado.
- `npx playwright test --project=loja --workers=4`, nas portas 4347/4348 com `dist-e2e-d5`/`dist-e2e-d5-loja`: **59 aprovados** (todos os specs da pasta, inclusive os do outro pacote).
- `npx playwright test --project=jogo --workers=4`: **126 aprovados, 1 falhou, 28 pulados**.
  - A falha foi em `e2e/telas.spec.ts`, "corrida com lances decisivos", 1180×820: "nenhum lance de Ataque|Defesa abriu em 90 s", com o teste levando 1,8 min e a máquina com carga ~6.
  - Repetido sozinho, passou nos 4 formatos em cerca de 31 s cada. Parece instabilidade de carga; não mexi em corrida.
- Desliguei os meus servidores no fim.

## Arquivos criados
- `src/ui/modes/modeRoutes.ts`, `src/ui/modes/modeTexts.ts`, `src/ui/modes/ModeCards.tsx`, `src/ui/modes/modeOutcome.ts`
- `src/ui/birth/PremiumBirth.tsx`, `src/ui/birth/birthSeen.ts`
- `src/ui/screens/ModesScreen.tsx`
- `tests/modes.test.ts`
- `e2e/loja/premium.spec.ts`
- `e2e/loja/saves/desafio-em-andamento.json`, `e2e/loja/saves/desafio-semanal-fechado.json`: gerados pelo motor (v13) com um script de rascunho fora do repositório e formatados pelo Biome.
- `docs/fase-9/trabalho/andamento/pt-d5.md`

## Arquivos alterados
- `src/ui/screens/BirthScreen.tsx`: roteador e `FreeBirth`. Saiu o export `allowedBirthRerolls`; agora vale `useAllowedBirthRerolls`.
- `src/ui/screens/NewCareerScreen.tsx`
- `src/ui/screens/DashboardScreen.tsx`: 3 inserções pequenas.
- `src/ui/layout/chrome.tsx`: um ramo em `primaryAction`.
- `src/ui/App.tsx`: rota `/modos` e `<ModeOutcomeHost />`.
- `src/ui/screens/MainMenuScreen.tsx`: botão.
- `src/ui/screens/SavesScreen.tsx`
- `src/ui/kit/Secret.tsx`: `LockedCard` ganhou a prop `note`; o padrão continua o mesmo.
- `src/ui/components/BirthSheet.tsx`: `BirthFamily` ganhou a prop opcional `currency`.
- `e2e/loja/telas.spec.ts`: só acrescentei um teste; o outro pacote também mexe aqui.

## Decisões que se afastam do pedido
1. **"Flag desligada: nada aparece" contra "byte a byte como hoje".** Mantive o build normal exatamente como era. O cartão "Outras origens" bloqueado que já existia continua lá, com o mesmo texto. Com a flag ligada, ele vira a versão "Faz parte do Dinastia".
2. **O plano vai na URL** (`?origem=`, `?pais=`, `?desafio=`, `?semanal=`), sem mexer no save nem na store. A store confere o premium de novo ao criar a carreira.
3. **Nascimentos já vistos ficam numa anotação do aparelho** (`birthSeen`, presa à semente), porque o rascunho só guarda o nascimento escolhido.
4. **Semanal e desafios nascem sempre no Brasil, família humilde**, como o motor exige. O semanal não tem nascimentos a mais.
5. **Os cartões do modo aparecem com qualquer flag**: um save de desafio aberto num build sem premium ainda mostra o objetivo.
6. **Saves de e2e novos ficam em `e2e/loja/saves/`**, e não em `tests/fixtures`, para não mexer nos fixtures.

## Pendências e dúvidas (fora do meu pacote; não mexi)
- **Tela Carreira, no fechamento do semanal:** ainda oferece as propostas com "Assinar". O motor recusa com "O desafio semanal dura uma temporada.". O ideal seria esconder essas propostas no semanal fechado.
- **Fim de semana com o semanal fechado:** mostra "Todas as etapas foram disputadas… Ver propostas", o que engana. Vale um ajuste em `WeekendScreen` (pacote da corrida/fim de semana).
- **"Semana nº 2970"** é o número absoluto da semana desde 1970, igual ao que o motor usa nos textos. Pode valer trocar pelas datas da semana.
- **Cartão de decisão pendente depois da última etapa do semanal:** a barra do Painel mostra "Voltar ao menu principal", mas a linha da esquerda continua dizendo "Uma decisão espera por você no Painel".
