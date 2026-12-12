# Retorno do pacote PT-A1B

PT-A1b (configuração da loja e catálogo de visual, seção 15) está pronto e testado. Não fiz commit. O `npm run check:fast` teve uma falha, fora do meu pacote: um teste de `tests/broadcast.test.ts` estourou o tempo com a máquina carregada e passa quando rodado sozinho.

## O que fiz

**`src/data/shop.ts` (novo)**
- 15 itens de visual: 4 capacetes, 3 macacões, 4 pinturas (valem para o kart e o carro), o "Número à escolha" e 3 comemorações.
- Quatro temas, cada um com paleta e padrão próprios: Maré (`halves`), Brasa (`flame`), Bandeirada (`checker`) e Boreal (`stripe`).
- 2 coleções (`colecao-mare`, `colecao-brasa`), cada uma com capacete, macacão e pintura do tema.
- O desenho é dado puro: `ShopItem` é uma união por `kind` (pintura com `pattern` e `colors`; número com `min`/`max`; comemoração com `effect` e `colors`).
- Exporta `SHOP_ITEM_KINDS`, `SHOP_ITEM_IDS`, `SHOP_PATTERNS`, `SHOP_CELEBRATION_EFFECTS`, `SHOP_ITEMS`, `SHOP_COLLECTION_IDS`, `SHOP_COLLECTIONS`, `shopItem(id)`, `shopCollection(id)`, `PREMIUM_INFO` e `CASH_PACK_INFO`.
- Os números dos textos saem de `BIRTH`, `PREMIUM`, `AD_REWARDS` e `CASH_PACKS.SEAT_SHARE`, para o texto não prometer outra coisa.

**`src/config/store.ts` (novo, puro)**
- `STORE_MODE = 'sandbox'`, `isSandboxStore()`.
- `PRODUCT_IDS` com 21 produtos: `premium-dinastia`, os 15 itens, as 2 coleções e os 3 pacotes de dinheiro. O id do produto de um item, coleção ou pacote é o próprio id dele.
- `ProductGrant`, `Product` e `PRODUCTS`, com preços de referência provisórios e o aviso de que o dono define.
- `AD_PRIVACY`, `AD_POLICY`, `GUARDIAN_RULES`, `LEADERBOARDS` e `SUPPORT` como na especificação, com `[PREENCHER]`.
- `AD_UNITS.test` com os ids de demonstração do Google listados na pesquisa, por plataforma e formato; `AD_UNITS.live` todo `[PREENCHER]`.
  - Android: app `~3347511713`, intersticial `/1033173712`, premiado `/5224354917`.
  - iOS: app `~1458002511`, intersticial `/4411468910`, premiado `/1712485313`.

**`tests/storeConfig.test.ts` (novo, 39 testes)**
- Cobre a trava da regra 1 no catálogo e as conferências da seção 15.
- Os campos de cada concessão ficam num `Record<ProductGrant['kind'], …>`: uma variante nova não compila sem entrar na lista de determinísticas.
- Confere ainda que o motor, os dados, o domínio e o simulador não importam `config/store`.

**`tests/balance.test.ts` (alterado)**
- Só o trecho de `NOT_BALANCE`: as 9 constantes de `src/data/shop.ts`, com a explicação de que são aparência e textos.

## Arquivos

- Criados: `src/config/store.ts`, `src/data/shop.ts`, `tests/storeConfig.test.ts`, `docs/fase-9/trabalho/andamento/pt-a1b.md`.
- Alterado: `tests/balance.test.ts`.

## Comandos e resultados

- `npx tsc -b --noEmit`: limpo.
- `npx biome check --error-on-warnings` nos quatro arquivos do pacote: limpo. Usei `--write` só nos três arquivos novos.
- `npx vitest run tests/storeConfig.test.ts`: 39 de 39.
- Junto com `balance`, `names`, `determinism`, `offline` e `featureFlags`: 6 arquivos, 102 testes passando.
- `npm run check:fast`: Biome limpo em 381 arquivos, tipos limpos, 1432 testes passando, 1 pulado e 1 falha.
  - A falha é `tests/broadcast.test.ts`, "toda pista do jogo tem um traçado fechado…", com tempo esgotado de 5000 ms. A carga da máquina estava em 17 por causa dos outros agentes.
  - Rodado sozinho logo depois, o arquivo passou. Vale rodar a suíte de novo com a máquina livre.

## Decisões que fogem da especificação

1. **Ids nas lojas com sublinhado.** `appleId` e `googleId` são `storeProductId(id)`, que troca hífen por sublinhado (`premium_dinastia`), e não iguais ao id do jogo. O motivo é que o Google Play só aceita minúsculas, números, sublinhado e ponto no id de produto. Isso vem do que eu sei da regra do Play Console; a pesquisa da fase não trata do formato, então confirme na hora do cadastro. O PT-C2 (plugin, arquivo `.storekit`) deve ler `PRODUCTS[id].appleId` e `googleId`, nunca supor que são iguais ao id do jogo.
2. **Sem item exclusivo de coleção.** Todo item de coleção também é vendido avulso, e o teste exige isso. É mais estrito que o "ou é exclusivo declarado" da especificação; se um dia houver exclusivo, entra um campo novo e o teste muda de propósito.
3. **Exportações além da seção 15.**
   - Em `store.ts`: `PREMIUM_PRODUCT_ID`, `storeProductId`, `isProductId`, `productName`, `PLACEHOLDER`, `isFilled`, `GOOGLE_TEST_AD_PUBLISHER`, `AD_PLATFORMS`, `adUnits(platform)` e `pendingStoreFields()`.
   - Em `shop.ts`: `PREMIUM_INFO` e `CASH_PACK_INFO`.
   - `productName` dá o título do produto para a loja simulada; `adUnits` devolve os ids de teste enquanto a loja for sandbox; `pendingStoreFields` lista os 15 campos ainda `[PREENCHER]`, e o teste exige a lista vazia para a loja deixar de ser sandbox.
4. **Paleta com campos nomeados** (`base`, `accent`, `detail: string | null`) em vez de tupla.
5. **Travas a mais no teste:** coleção não custa mais que a soma dos itens avulsos; pacote de dinheiro maior custa mais; nenhum endereço `http` no catálogo; palavras proibidas ampliadas com "ficha", "revisão", "lance", "tentativa", "chance", "sorteio", "tempo limitado", "imperdível" e "últimas unidades".

## Pendências e dúvidas

- **Preços provisórios, para o dono definir:**

  | Produto | Preço de referência |
  |---|---|
  | Premium | R$ 24,90 |
  | Capacete, macacão | R$ 4,90 |
  | Pintura | R$ 6,90 |
  | Número, comemoração | R$ 3,90 |
  | Coleção | R$ 12,90 |
  | Pacotes de dinheiro | R$ 19,90 / 34,90 / 59,90 |

- **`AD_PRIVACY` tem `CHILD_DIRECTED` e `UNDER_AGE_OF_CONSENT` ligados**, como na seção 15. O comentário no arquivo registra o que a seção 16 pede: o primeiro vai na inicialização, o segundo só no pedido de consentimento, nunca os dois na configuração dos pedidos de anúncio. Quem aplica é o PT-C2.
- **Texto do premium a rever se algo mudar.** `PREMIUM_INFO.includes` lista origem e país, mais 7 nascimentos para ver e escolher, modos de jogo, mais 3 slots, nenhum anúncio entre temporadas e as duas recompensas de resultado certo sem anúncio. Se um PT posterior mudar o que o premium entrega, essa lista precisa acompanhar.
- **Faixa do número à escolha (2 a 99)** repete a de `assignCarNumbers`, que tem os números soltos no motor. O teste amarra as duas; não mexi no motor.
- **Marcas e gênero** foram conferidos à mão, porque nenhum teste pega marca nova. Evitei nomes que o jogo já usa ("Aurora" é equipe e patrocinador) e combinações de cores de pinturas famosas.
- **`docs/fase-9/trabalho/LEIA-ME.md`** continua com a caixa deste pacote desmarcada; não mexi, é do coordenador.
- Os ids de anúncio vêm da pesquisa da fase (`pesquisa-tecnico.json`, item B.3); não reabri a documentação do Google.
