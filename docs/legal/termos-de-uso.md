# Termos de Uso do Apex Motorsport Dynasty

> **Aviso: este texto é um rascunho.** Não é aconselhamento jurídico. Precisa ser revisto por um
> advogado antes de ser publicado. A pesquisa das regras que ele segue foi feita em 05/12/2026, nas
> fontes oficiais (lei brasileira, App Store e Google Play). Regras e páginas mudam: confira de novo
> antes de publicar.
>
> Como ler as marcas:
> - `[PREENCHER: ...]` é um dado que só o dono do jogo tem (nome, CNPJ, e-mail, datas, endereços).
> - `[ADVOGADO: ...]` é uma pergunta que precisa de resposta jurídica antes da publicação.
> - Os blocos "Nota ao dono (não publicar)" explicam uma escolha ou uma pendência e saem do texto final.

> **Nota ao dono (não publicar).** Este texto descreve o jogo com a loja ligada de verdade. Hoje o jogo
> está em modo de teste (`STORE_MODE = 'sandbox'`): nada é cobrado e nenhum anúncio de verdade aparece.
> As telas da Loja, dos Responsáveis e de Privacidade ainda estão sendo feitas: o texto segue a
> especificação da Fase 9 e o que já existe em `src/config/store.ts`, `src/data/shop.ts`,
> `src/config/balance.ts` e no motor. Confira cada frase com a versão que vai para as lojas. Os pontos
> mais sensíveis:
> 1. **Reembolso quando a loja nega.** Quem cobra e quem devolve o dinheiro é a loja de aplicativos. O
>    texto promete receber o pedido de desistência pelo contato do jogo e ajudar. Falta decidir, com
>    advogado, o que o dono faz quando a loja nega um pedido feito dentro dos 7 dias. As regras de
>    reembolso das lojas não foram conferidas na pesquisa de 05/12/2026.
> 2. **Estorno de dinheiro do jogo no Android.** Sem servidor, o jogo não fica sabendo do estorno de um
>    pacote de dinheiro já entregue no Android (`docs/fase-9/plataforma.md`). No iPhone a loja informa.
>    Por isso a seção 11 diz "quando a loja informa o estorno ao jogo".
> 3. **Compra estornada conta no limite de 3** (`CASH_PACKS.REFUNDED_COUNTS_TOWARD_LIMIT`) e o caixa da
>    carreira pode ficar negativo depois do estorno. Na virada da temporada, o acordo com os credores
>    perdoa a dívida que passar do teto da carreira, venha ela de onde vier: na prática, quase todo o
>    valor estornado. Há uma pergunta para o advogado e uma decisão do dono na seção 11.
> 4. **Nascimentos a mais do Dinastia.** O texto diz o que o jogo faz: mostra mais nascimentos da mesma
>    carreira e deixa escolher qualquer um. Há uma pergunta para o advogado na seção 8.1.
> 5. **Confirmação imediata do pedido de desistência** (Decreto 7.962/2013, art. 5º). O canal de
>    contato precisa de uma resposta automática de recebimento.
> 6. **Números.** 3 pacotes por carreira, 7 nascimentos a mais, 3 slots a mais, 1 proposta e 1
>    recuperação por temporada, 1 ficha de revisão, PIN de 4 dígitos: tudo vem de `CASH_PACKS`, `BIRTH`,
>    `PREMIUM` e `AD_REWARDS` (`src/config/balance.ts`) e de `GUARDIAN_RULES` e `AD_POLICY`
>    (`src/config/store.ts`). Se mudarem lá, mudam aqui.
> 7. **Classificação indicativa.** Só sai depois do questionário das lojas. A pesquisa indica como
>    provável a faixa de 12 ou de 14 anos, com os descritores de compras on-line e de publicidade. É
>    tendência, não resultado.
> 8. **Contrato de licença nas lojas.** A pesquisa não conferiu o que cada loja exige quando o
>    desenvolvedor cadastra termos próprios no lugar do contrato padrão da loja.

Versão: `[PREENCHER: número da versão]`. Vale a partir de: `[PREENCHER: data]`.

## 1. O resumo

- O jogo é **grátis** e dá para chegar ao topo sem pagar nada.
- Dá para comprar três tipos de coisa: o **Dinastia** (a versão completa), **itens de visual** e
  **pacotes de dinheiro do jogo**. Tudo tem conteúdo fixo, mostrado antes da compra.
- **O jogo não tem caixas de recompensa.** Nenhum item pago tem resultado aleatório.
- Toda compra é feita pela **loja de aplicativos** do seu aparelho. O preço é o que a loja mostra.
- Você pode **desistir de uma compra em até 7 dias** e pedir o dinheiro de volta. A seção 10 explica
  como.
- Os anúncios são **não personalizados**. Os que dão recompensa só aparecem se você pedir.
- Suas carreiras ficam **guardadas no seu aparelho**. Quem guarda a cópia de segurança é você.
- Se você tem menos de 18 anos, leia estes termos com uma pessoa adulta responsável por você.

## 2. Quem oferece o jogo

- Nome ou razão social: `[PREENCHER: nome da pessoa ou da empresa]`
- CPF ou CNPJ: `[PREENCHER]`
- Endereço: `[PREENCHER: endereço completo]`
- E-mail de atendimento: `[PREENCHER]`
- Página do jogo: `[PREENCHER: endereço na internet]`

Nestes termos, "nós" quer dizer essa pessoa ou empresa. "Você" é quem joga. Esses dados são os que o
Decreto 7.962/2013 (art. 2º) manda mostrar a quem compra pela internet.

`[PREENCHER: se quem publica o jogo for pessoa ou empresa de fora do Brasil, nome e contato do
representante legal no Brasil (Lei 15.211/2025, art. 40)]`

## 3. O que é o jogo

O Apex Motorsport Dynasty é um jogo de carreira e gestão no automobilismo, para Android e iPhone. Você
cria um piloto, começa no kart, sobe de categoria, cuida do dinheiro e da família e, com o tempo, passa
a carreira para a geração seguinte.

- O jogo é para **uma pessoa**. Não tem chat e não mostra conteúdo de outros jogadores.
- O jogo **não tem conta**. Você não se cadastra e não faz login para jogar.
- O jogo funciona **sem internet**. A internet só é usada para compras, anúncios e para o ranking e as
  conquistas da loja, quando estão ligados.
- As categorias, equipes, pilotos e patrocinadores do jogo são **inventados**. O jogo não tem ligação
  com campeonatos, equipes, pilotos ou marcas de verdade.

## 4. Classificação indicativa

Classificação indicativa: `[PREENCHER: faixa etária e descritores, depois do questionário de
classificação das lojas]`.

A classificação avisa, entre outras coisas, que o jogo tem **compras** e **anúncios**. Ela também
aparece na página do jogo na loja e dentro do jogo, em Ajustes > Privacidade e anúncios.
`[PREENCHER: confirmar onde a versão publicada mostra a faixa e os descritores]`

> **Nota ao dono (não publicar).** O Decreto 12.880/2026 (art. 12, § 4º) manda os termos de uso
> informarem a classificação indicativa em português. A Lei 15.211/2025 (art. 8º, V) manda informar a
> faixa etária no momento do acesso. Jogo vendido só em meio digital é classificado pelo questionário
> das lojas (Portaria MJSP 1.048/2025, arts. 44 e 45), não pode ser vendido sem classificação e deve
> exibir o símbolo da faixa e os descritores. A pesquisa recomenda mostrá-los também na abertura do
> jogo. O campo `SUPPORT.ageRating`, em `src/config/store.ts`, guarda a faixa quando ela sair.

## 5. Quem pode jogar e como estes termos valem

- Ao baixar e usar o jogo, você concorda com estes termos. `[ADVOGADO: o jogo não tem conta. Que forma
  de aceite vale? Basta mostrar os termos na loja e dentro do jogo, ou é preciso um aceite na primeira
  abertura?]`
- Se você tem **menos de 18 anos**, use o jogo com o conhecimento de uma pessoa adulta responsável por
  você. É ela quem aceita estes termos em seu nome e quem autoriza compras. `[ADVOGADO: como redigir o
  aceite e a autorização de compras por crianças e adolescentes. As regras do Código Civil sobre isso
  não foram conferidas na pesquisa.]`
- A loja de aplicativos também tem regras próprias para contas de menores de idade (por exemplo, pedir
  a autorização dos responsáveis para baixar e para comprar). Elas valem junto com estes termos.
- Se você não concordar com estes termos, não use o jogo. Isso não tira nenhum direito seu sobre
  compras que já fez (seção 10).

## 6. Licença de uso

Nós deixamos você instalar e usar o jogo nos seus aparelhos, para uso pessoal. Essa permissão é:

- **pessoal**: é sua e não pode ser vendida nem passada para outra pessoa;
- **não comercial**: o jogo é para jogar, não para revender nem alugar;
- **limitada a estes termos**: o jogo continua sendo nosso (seção 17).

O que você compra (Dinastia, itens de visual) fica ligado à sua conta na loja de aplicativos, do
jeito que a loja define. `[ADVOGADO: revisar a redação da licença e em que casos ela pode ser
encerrada, sem tirar do consumidor o que ele pagou.]`

## 7. O que é grátis e o que é pago

**Grátis para todo mundo:** a carreira inteira, do kart à categoria principal, a dinastia, as
conquistas, o Hall da Fama e três slots para salvar carreiras.

**Pago, se você quiser:** o Dinastia, os itens de visual e os pacotes de dinheiro do jogo (seção 8).

O que vale para tudo o que é pago:

- **Você vê antes exatamente o que vai receber.** A Loja mostra o conteúdo de cada produto antes da
  compra.
- **Nada pago é sorteado.** O jogo não tem caixas de recompensa, baús, pacotes-surpresa, roletas nem
  nada parecido. Nenhuma compra dá um sorteio, uma nova tentativa num sorteio ou um aumento de chance.
- **Nada pago depende de aceitar anúncios**, rastreamento, avisos ou coleta de dados.
- **Nenhuma compra é assinatura.** Não há mensalidade nem cobrança que se renova sozinha.

O jogo tem sorteios que fazem parte da história (o nascimento do piloto, os eventos, os lances da
corrida). Eles são do jogo e valem para todo mundo. Nenhum deles pode ser comprado.

O jogo também não tem energia que acaba, nem prêmio por abrir o jogo todo dia, nem oferta com
contagem regressiva.

## 8. O que se pode comprar

> **Nota ao dono (não publicar).** As listas abaixo repetem `PREMIUM_INFO`, `SHOP_ITEMS`,
> `SHOP_COLLECTIONS` e `CASH_PACK_INFO` (`src/data/shop.ts`). São 21 produtos em `PRODUCTS`
> (`src/config/store.ts`). Se o catálogo mudar, mude aqui.

### 8.1 Dinastia (a versão completa)

É uma compra única. Você paga uma vez e ela vale para todas as carreiras do aparelho. O Dinastia
libera:

- escolher a **origem da família** do piloto e o **país de nascimento**;
- ver **mais 7 nascimentos** ao criar uma carreira e escolher qualquer um deles, inclusive voltar a um
  que você já viu;
- os **modos de jogo**: os desafios e o desafio semanal;
- **mais 3 slots** para salvar carreiras;
- **nenhum anúncio entre as temporadas**;
- a **proposta extra de patrocínio** da temporada, sem assistir a anúncio;
- a **recuperação mais rápida de lesão** da temporada, sem assistir a anúncio.

O que o Dinastia **não** faz:

- **Não deixa a carreira mais fácil.** O caminho até o topo é o mesmo de quem joga de graça. Cada
  origem de família troca uma vantagem por uma desvantagem de peso parecido.
- **Não vende sorte.** Os nascimentos a mais são outros nascimentos da mesma carreira. O jogo mostra
  todos e você escolhe. Comprar não muda a chance de nada.
- **Não inclui a ficha de revisão de lance** (seção 13.1). Essa ficha nunca é vendida.

`[ADVOGADO: os nascimentos a mais são definidos pela carreira, mas quem compra o Dinastia não sabe
antes quais serão. O jogo trata isso como escolha entre opções mostradas, não como item aleatório pago.
Essa leitura é compatível com a Lei 15.211/2025, art. 20 e art. 2º, IV, e com a interpretação do MJSP
(Nota Técnica 55/2026)?]`

### 8.2 Itens de visual

Mudam só a aparência. **Não mexem em resultado de corrida.**

- **Capacetes:** Maré, Brasa, Bandeirada e Boreal.
- **Macacões:** Maré, Brasa e Boreal.
- **Pinturas:** Maré, Brasa, Bandeirada e Boreal. Cada pintura vale para o kart e para o carro.
- **Número à escolha:** você escolhe o número do carro, de 2 a 99.
- **Comemorações:** Chuva de confete, Faíscas douradas e Bandeira quadriculada.
- **Coleções:** Coleção Maré e Coleção Brasa. Cada uma traz o capacete, o macacão e a pintura do tema.
  Todo item de coleção também é vendido sozinho. Antes de comprar uma coleção, veja se você já tem
  algum item dela.

Cada item é uma compra única. Ele fica no aparelho, vale para todas as carreiras e volta com
"Restaurar compras" (seção 9).

### 8.3 Pacotes de dinheiro do jogo

É a única compra que mexe na carreira. Por isso ela tem regras mais duras.

**O que é.** São três pacotes: Investimento, Investimento grande e Patrocinador da família. Cada um
põe uma quantia de **dinheiro do jogo** no caixa da carreira que está aberta.

**Quanto vale.** O valor depende da categoria em que a carreira está. É uma parte do custo da vaga
mais cara dessa categoria (o custo, em dinheiro do jogo, que a equipe cobra pela vaga):

| Pacote | Quanto dinheiro do jogo entrega |
|---|---|
| Investimento | Metade do custo da vaga mais cara da categoria |
| Investimento grande | O custo da vaga mais cara da categoria |
| Patrocinador da família | 2 vezes o custo da vaga mais cara da categoria |

A conta não tem sorteio e tem um valor mínimo. A Loja mostra o valor exato, para a sua carreira, antes
de você comprar.

**Dinheiro do jogo não é dinheiro de verdade.**

- Ele vale **só neste jogo**. Não pode ser trocado por dinheiro de verdade, sacado, vendido, dado nem
  passado para outra pessoa ou para outro jogo.
- Numa carreira brasileira, o dinheiro do jogo também aparece com "R$". Mesmo assim, ele não é real.
  Na Loja, o **preço** (dinheiro de verdade, cobrado pela loja de aplicativos) e o **dinheiro do
  jogo** (o que você recebe) aparecem em linhas separadas, cada um com o seu nome.

**Limite.** Cada carreira salva aceita no máximo **3 pacotes**, somando os três tipos. O limite vale
para a carreira inteira: não volta em temporada nova nem quando a carreira passa para a geração
seguinte. Uma compra estornada continua contando nesse limite (seção 11).

**Não expira.** O dinheiro do jogo comprado não tem prazo de validade e não é zerado com o tempo. Um
pacote comprado e ainda não usado numa carreira fica guardado no aparelho, também sem prazo.

**Depois de entrar no caixa**, ele é dinheiro do jogo como qualquer outro. Serve para pagar vagas e
custos e segue as regras da carreira (gastos, dívidas, herança). Jogando, você pode gastá-lo ou
perdê-lo, como acontece com o dinheiro que o piloto ganha.

**O que o dinheiro do jogo não compra.** Ele paga a vaga, e só. Ele **não** compra:

- licença para correr numa categoria;
- reputação;
- idade ou experiência;
- o interesse de uma equipe em contratar o piloto;
- sorteio, nova tentativa nem aumento de chance.

Com ou sem pacote, as equipes fazem as mesmas propostas e exigem as mesmas coisas.

**Onde não vale.** Não dá para comprar pacote de dinheiro nos desafios nem no desafio semanal, que
são iguais para todo mundo. O pacote só pode ser comprado com uma carreira aberta.

**Onde ele fica.** O dinheiro comprado fica **dentro da carreira** que o recebeu. Se você apagar essa
carreira sem ter uma cópia exportada, ele se perde com ela. "Restaurar compras" não devolve pacotes de
dinheiro, porque a loja de aplicativos não guarda esse tipo de compra para devolver (seção 14).

## 9. Como a compra funciona

- **Só pela loja de aplicativos.** Toda compra passa pelo sistema de pagamento da loja do seu aparelho
  (App Store ou Google Play), com a sua conta nela. O jogo não recebe o seu cartão, o seu nome nem o
  seu e-mail. O jogo não tem, e não vai mostrar, link ou botão para pagar por fora da loja.
- **Preço.** O preço que vale é o que a loja mostra na tela de confirmação, na moeda da sua conta (no
  Brasil, em reais), antes de você confirmar. `[PREENCHER: confirmar se o preço mostrado pela loja já
  inclui os tributos]`
- **Antes de confirmar**, a Loja do jogo mostra o que o produto entrega, lembra que você pode desistir
  em 7 dias e avisa que a compra é feita pela sua conta na loja de aplicativos. "Agora não" e "Fechar"
  têm o mesmo destaque de "Comprar".
- **Entrega.** O item é entregue na hora em que a loja confirma o pagamento. Se a loja deixar a compra
  esperando (por exemplo, a aprovação de um responsável), o item chega quando ela confirmar, mesmo que
  você tenha fechado o jogo.
- **Restaurar compras.** Trocou de aparelho ou reinstalou o jogo? Toque em **"Restaurar compras"**, na
  Loja ou em Ajustes. Não precisa de login no jogo: vale a conta da loja. Voltam o Dinastia e os itens
  de visual. Pacotes de dinheiro do jogo não voltam por aí (seção 8.3).
- **Regras da loja.** O pagamento também segue os termos da loja de aplicativos: `[PREENCHER:
  endereços dos termos da App Store e do Google Play]`.
- **Onde o jogo é vendido.** `[PREENCHER: países em que o jogo e as compras estão disponíveis]`

## 10. Desistir da compra e pedir reembolso

**Você pode desistir de qualquer compra em até 7 dias** e receber de volta o que pagou. É o direito de
arrependimento do Código de Defesa do Consumidor (art. 49). Você não precisa explicar o motivo.

`[ADVOGADO: confirmar a partir de quando contam os 7 dias numa compra feita dentro do aplicativo.
Confirmar também o alcance do art. 49 sobre conteúdo digital já usado, como dinheiro do jogo já gasto.
A pesquisa não achou texto oficial que afirme ou afaste isso. Este rascunho segue o caminho mais
favorável ao consumidor: trata todo pedido feito em 7 dias como devido.]`

**Como pedir**

1. **Pela loja de aplicativos**, que foi quem cobrou. É o caminho mais rápido, porque é a loja que
   devolve o dinheiro, pelo mesmo meio de pagamento:
   - App Store: `[PREENCHER: passo a passo e endereço do pedido de reembolso]`
   - Google Play: `[PREENCHER: passo a passo e endereço do pedido de reembolso]`
2. **Pelo contato do jogo:** `[PREENCHER: e-mail]`. Diga qual foi a compra e, se tiver, o código do
   pedido que aparece no recibo da loja. Nós confirmamos na hora que recebemos o seu pedido
   `[PREENCHER: confirmar que o canal tem resposta automática de recebimento]` e ajudamos a resolver
   com a loja.

Dentro do jogo, esse caminho aparece na Loja e em Ajustes > Privacidade e anúncios.

**O que nós garantimos**

- Não recusamos um pedido feito dentro dos 7 dias porque você já usou o item ou já gastou o dinheiro
  do jogo.
- Nenhum texto do jogo ou destes termos pede que você abra mão do reembolso ou do direito de desistir.
- Se a loja negar um pedido feito dentro dos 7 dias, escreva para nós. `[ADVOGADO: como o dono cumpre a
  devolução quando a loja nega o reembolso, já que é a loja quem recebe e devolve o pagamento. As
  regras de reembolso de cada loja não foram conferidas na pesquisa.]`

**Depois dos 7 dias**, você continua com os outros direitos que a lei dá ao consumidor, por exemplo
quando o que você comprou não funciona. Escreva para o contato do jogo. `[ADVOGADO: os prazos e as
regras de reclamação por defeito do CDC não foram conferidos na pesquisa.]`

**Compra feita por criança sem autorização?** Peça o reembolso pelos mesmos caminhos. Veja também a
seção 12.

## 11. O que acontece no jogo quando a compra é estornada

Estorno é quando o pagamento é devolvido: porque você desistiu, porque a loja reembolsou ou porque a
cobrança foi contestada. Quando a loja informa o estorno ao jogo, o que veio daquela compra sai.
**Nenhuma carreira é apagada e o save continua funcionando.**

| O que foi estornado | O que acontece no jogo |
|---|---|
| **Dinastia** | Os recursos do Dinastia deixam de estar disponíveis. As carreiras que você já criou continuam abrindo e podem ser jogadas. As carreiras guardadas nos slots a mais continuam lá: dá para abrir e exportar; só não dá para salvar por cima sem o Dinastia. O anúncio entre as temporadas volta, se você tiver aceitado ver anúncios. |
| **Item de visual ou coleção** | O item sai da sua lista. Se estava em uso, o piloto, o kart ou o carro voltam ao visual padrão. |
| **Pacote de dinheiro do jogo** | O valor que o pacote tinha posto no caixa sai do caixa daquela carreira. O extrato mostra a linha "Estorno de compra". Se o pacote ainda não tinha sido usado em nenhuma carreira, ele só deixa de estar disponível. |

Sobre o estorno de pacote de dinheiro, vale saber:

- Se você já gastou o dinheiro, o caixa pode ficar **negativo**. No jogo, caixa negativo é uma dívida
  como qualquer outra da carreira: tem juros e pode ser paga com o que o piloto ganhar. A carreira
  continua jogável.
- Também como qualquer outra dívida da carreira: na virada para a temporada seguinte, se a dívida
  passar de um teto (metade do custo da vaga mais cara da categoria em que o piloto vai correr, ou
  dois anos de custo de vida, o que for maior), os bens do piloto são vendidos para pagá-la e o que
  ainda passar do teto é perdoado num acordo com os credores, que custa 4 pontos de reputação.
- O desconto é feito na carreira que recebeu o dinheiro, na próxima vez em que ela for aberta.
- A compra estornada **continua contando** no limite de 3 pacotes daquela carreira.

`[ADVOGADO: deixar o caixa da carreira negativo e manter a compra estornada no limite de 3 pacotes
podem ser vistos como punição a quem exerce o direito de arrependimento (CDC, arts. 49 e 51)? O
objetivo das duas regras é só desfazer o que a compra deu e evitar compra e estorno repetidos.]`

`[DONO: o acordo com os credores não distingue a dívida do estorno. Como o teto é pequeno perto do
valor dos pacotes, quase todo o dinheiro estornado nunca sai da carreira: numa carreira nova do kart
regional, de 105 mil estornados, 70 mil são perdoados (os 3 pacotes gastos e estornados); no degrau
abaixo do topo, cerca de 66 de 72 milhões; no topo, cerca de 71 de 72 milhões. O piloto pode ficar com
uma vaga que não poderia pagar e perder só 4 pontos de reputação. Decidir se fica assim (e o texto
acima vale) ou se a dívida do estorno deixa de ser perdoada (ver pendências 2.13, que traz as opções),
e levar a resposta ao advogado junto com a pergunta de cima.]`

`[PREENCHER: confirmar, na versão final, o que acontece com uma carreira de desafio em andamento quando
o Dinastia é estornado.]`

> **Nota ao dono (não publicar).** No Android, sem servidor, o jogo não fica sabendo do estorno de um
> pacote de dinheiro já entregue. O Dinastia e os itens de visual são desfeitos nas duas lojas. Sem
> resposta da loja (sem internet, por exemplo), o jogo não tira nada de ninguém.

## 12. Crianças, adolescentes e responsáveis

O jogo pode ser usado por crianças e adolescentes. Por isso ele já vem com as proteções ligadas.

- **Compras restritas desde o início.** Enquanto a loja de aplicativos não informar que quem usa o
  aparelho tem 18 anos ou mais, toda compra pede o **PIN de um responsável**. Se ainda não houver PIN, o jogo pede
  que um responsável crie um antes da primeira compra (Lei 14.852/2024, art. 17; Lei 15.211/2025,
  arts. 7º e 18).
- **Controle dos responsáveis.** Em **Ajustes > Responsáveis**, uma pessoa adulta cria um PIN de 4
  dígitos e escolhe: pedir o PIN a cada compra (é o padrão), liberar as compras ou bloquear as
  compras. Ali também dá para bloquear os anúncios.
- **Esqueceu o PIN?** O jogo abre um prazo de 24 horas para criar um PIN novo. Até lá, as restrições
  continuam como estavam. Pedir um PIN novo nunca libera nada.
- **O PIN é uma barreira, não um cofre.** Ele serve para a criança não comprar sem uma pessoa adulta
  por perto. Apagar os dados do aplicativo ou reinstalar o jogo apaga o PIN, e o jogo volta ao padrão
  (compras restritas). Use também o controle para famílias do aparelho e da loja, que vale junto.
- **Idade.** O jogo não pergunta a sua idade nem pede documento. Ele recebe da loja só a faixa de
  idade (criança, adolescente ou adulto) e a usa só para proteger. Sem essa informação, trata quem
  joga como menor de idade.
- **Sem pressão para comprar.** A Loja não usa contagem regressiva, "última chance" nem preço riscado.
  As telas difíceis da carreira (pouco dinheiro, dívida) não mostram a Loja nem levam até ela.
- **Sem caixas de recompensa**, para ninguém, de nenhuma idade (Lei 15.211/2025, art. 20).

Responsáveis: se uma criança ou adolescente comprou sem a sua autorização, peça o reembolso (seção 10)
e, se quiser, avise pelo canal de denúncia (seção 22).

> **Nota ao dono (não publicar).** A Lei 15.211/2025 (arts. 17 e 18) também pede que os responsáveis
> possam ver e limitar o tempo de uso. Isso ficou fora da Fase 9. O texto não promete o que o jogo
> ainda não tem.

## 13. Anúncios

O jogo só mostra anúncios **depois que você aceita**, no cartão de anúncios, e nunca se um responsável
os tiver bloqueado. Recusar não muda nada no jogo: só as recompensas de anúncio deixam de estar
disponíveis. Você muda de ideia quando quiser, em **Ajustes > Privacidade e anúncios**.

Todos os anúncios do jogo são:

- **não personalizados**, para todo mundo, de qualquer idade: não são escolhidos pelo que você faz,
  gosta ou compra (a Política de Privacidade explica);
- **marcados como "Anúncio"**, com um botão de fechar grande e fácil de ver;
- pedidos ao provedor só com **classificação livre**;
- mostrados **só dentro do jogo**: nunca em avisos do aparelho, nunca ao abrir o jogo e nunca com uma
  corrida aberta.

### 13.1 Anúncios com recompensa (opcionais)

Só aparecem quando **você** toca no botão. O botão diz o que você faz e o que ganha, e a recompensa
está escrita antes. "Agora não" tem o mesmo destaque. São três:

| Recompensa | O que entrega | Limite |
|---|---|---|
| Mais uma proposta de patrocínio | Uma proposta a mais, mostrada antes de você assistir. Você ainda pode recusá-la. | 1 por temporada |
| Recuperação mais rápida de lesão | O piloto volta 1 etapa antes. Só aparece com lesão de 2 etapas ou mais. | 1 por temporada |
| Ficha de revisão de lance | Uma ficha, ganha antes da corrida, para tentar de novo um lance que deu errado. A chance é a mesma mostrada na tela. A ficha não garante o acerto. | 1 ficha guardada; 1 revisão por corrida |

- Sem anúncio disponível (sem internet, por exemplo), o botão não aparece. Você não perde nada por
  isso.
- Se você fechar o anúncio antes do fim, a recompensa não é entregue.
- As recompensas de anúncio não valem nos desafios nem no desafio semanal.
- Nenhuma recompensa exige ligar rastreamento ou avisos.
- Quem tem o Dinastia recebe as duas primeiras sem assistir a anúncio, com o mesmo limite por
  temporada. A ficha de revisão de lance só vem por anúncio: ela nunca é vendida, nem faz parte de
  nada pago.

### 13.2 Anúncio entre as temporadas

Quem não tem o Dinastia vê um anúncio curto na virada de uma temporada para a outra, no máximo um por
virada. A primeira virada da carreira não tem anúncio. O jogo avisa antes, perto do botão que fecha o
ano, e o anúncio pode ser fechado.

### 13.3 Denunciar um anúncio

Viu um anúncio impróprio para a idade, enganoso ou ofensivo? Toque em **"Denunciar anúncio"**, em
Ajustes > Privacidade e anúncios, ou escreva para `[PREENCHER: e-mail]`. O anúncio é uma tela do
provedor de anúncios, sem botão do jogo; por isso a denúncia fica nos Ajustes.

Os anúncios vêm de um provedor de anúncios. Os produtos e serviços anunciados são de quem anuncia, não
nossos. Nós configuramos o provedor para mostrar só anúncios adequados e agimos quando recebemos uma
denúncia. `[PREENCHER: confirmar que, na conta de anúncios, estão bloqueadas as categorias de apostas,
jogos de azar, loterias, álcool, tabaco e conteúdo adulto (Lei 15.211/2025, art. 6º, IV; Decreto
12.880/2026, art. 32)]`

## 14. Saves: onde ficam e quem guarda

- **As carreiras ficam no seu aparelho.** O jogo não tem conta nem servidor próprio. Nós não temos
  cópia das suas carreiras e não conseguimos recuperar um save perdido.
- **Quem guarda a cópia é você.** Na tela **Saves**, use **"Exportar carreira"** para gerar um arquivo
  e guarde-o num lugar seguro. Para trazer de volta, use "Importar". Faça isso antes de trocar de
  aparelho, de apagar os dados do aplicativo ou de desinstalar o jogo.
- **O que se perde ao apagar os dados do aplicativo ou desinstalar:** as carreiras que não foram
  exportadas, as conquistas, o Hall da Fama, os ajustes, o PIN e os pacotes de dinheiro do jogo
  comprados e ainda não usados.
- **O que volta:** o Dinastia e os itens de visual, com "Restaurar compras".
- **Dinheiro do jogo comprado** fica dentro da carreira (seção 8.3). Exportar a carreira guarda esse
  dinheiro junto.
- **Cópia de segurança do aparelho.** Se ela estiver ligada, o sistema do aparelho pode guardar os
  dados do jogo na sua conta da Apple ou do Google. Quem faz isso é o aparelho, não o jogo.
  `[PREENCHER: confirmar se a cópia de segurança do sistema fica permitida na versão publicada]`
- **Saves antigos.** Quando uma atualização muda o formato do save, o jogo converte a carreira e
  guarda no aparelho a cópia original, sem mexer nela.
- **Arquivo alterado.** O jogo confere se o save está íntegro ao abrir e pode recusar um arquivo
  alterado por fora.

## 15. Desafio semanal, ranking e conquistas da loja

- O desafio semanal é igual para todo mundo que joga na mesma semana e dura uma temporada. Ele faz
  parte do Dinastia.
- Sem entrar no serviço de jogos da loja (Game Center ou Google Play Jogos), o jogo mostra só o seu
  melhor resultado guardado no aparelho.
- Se você entrar nesse serviço, o jogo envia a ele a sua pontuação e as suas conquistas. O apelido que
  aparece no ranking é o da sua conta no serviço, que tem regras próprias.
- Pontuação obtida com save alterado ou com trapaça pode ser retirada do ranking. `[PREENCHER:
  confirmar se o ranking está ligado na versão publicada e quem retira pontuações. Hoje a função está
  preparada e desligada.]`

## 16. Conduta

Ao usar o jogo, você concorda em não:

- burlar o sistema de compras, nem alterar arquivos do jogo para ter o que é pago sem comprar;
- alterar saves para enganar o ranking;
- copiar, revender ou distribuir o jogo, ou partes dele, sem autorização;
- usar o jogo para fraude ou para prejudicar outras pessoas.

O jogo não tem chat nem área de conteúdo de jogadores. O nome do piloto é você quem inventa: não use o
nome de uma pessoa de verdade sem autorização nem palavras ofensivas, porque ele aparece nas imagens
que você compartilha.

`[ADVOGADO: o que o dono pode fazer em caso de fraude (por exemplo, retirar pontuação do ranking ou
deixar de conceder item obtido sem compra) sem ferir direitos do consumidor.]`

## 17. Propriedade intelectual

- O jogo, o nome, os textos, as imagens, os sons e o código pertencem a `[PREENCHER: titular]` ou são
  usados com licença. Você recebe uma licença de uso (seção 6), não a propriedade do jogo.
- Os nomes de categorias, equipes, pilotos e patrocinadores são fictícios. Qualquer semelhança com
  nomes reais é coincidência.
- Você pode compartilhar as imagens que o próprio jogo gera para isso (por exemplo, o cartão de um
  momento marcante). `[PREENCHER: dizer se o dono permite vídeos e transmissões do jogo, e em que
  condições]`
- O jogo usa componentes de terceiros, cada um com a sua licença. A lista fica em `[PREENCHER: tela de
  licenças do aplicativo ou endereço]`.

## 18. Disponibilidade, atualizações e mudanças

- **Atualizações.** Podemos atualizar o jogo para corrigir erros, acrescentar conteúdo e ajustar o
  equilíbrio. Uma atualização pode mudar regras da carreira e o valor dos pacotes de dinheiro para
  compras futuras (o valor é sempre mostrado antes da compra).
- **O que você comprou continua seu.** Uma atualização não tira o Dinastia, um item de visual nem o
  dinheiro do jogo que você comprou. O dinheiro do jogo comprado não expira.
- **Sem internet.** O jogo continua jogável sem conexão. Compras, anúncios e ranking precisam de
  internet e dependem dos serviços da loja, que podem ficar fora do ar.
- **Se o jogo sair das lojas.** `[ADVOGADO: que aviso prévio e que garantias dar a quem comprou, se o
  jogo for retirado das lojas ou deixar de ser atualizado. O jogo instalado continua funcionando sem
  internet, mas restaurar compras depende da loja.]`
- **Mudanças nestes termos.** Podemos mudar estes termos quando o jogo ou a lei mudar. A data e a
  versão no topo mudam, e avisamos dentro do jogo quando a mudança for importante `[PREENCHER:
  confirmar como a versão publicada mostra esse aviso]`. Uma mudança não tira direito de compra que
  você já fez. As versões anteriores ficam em `[PREENCHER: endereço]`. `[ADVOGADO: como dar ciência das
  mudanças e que versão vale para compras antigas.]`

## 19. Responsabilidade

**Nada nestes termos tira ou diminui um direito que a lei dá a você como consumidor** (Código de
Defesa do Consumidor, art. 51). Se algum trecho parecer dizer o contrário, vale a lei.

Dentro disso:

- Respondemos pelo jogo e pelo que vendemos, como a lei manda. Se algo que você comprou não funcionar,
  escreva para o contato do jogo.
- Como os saves ficam só no aparelho, nós não temos como recuperar uma carreira perdida porque o
  aparelho quebrou, foi trocado ou perdido, ou porque os dados do aplicativo foram apagados. Por isso
  recomendamos exportar cópias (seção 14). Se a perda for causada por defeito do jogo, valem os seus
  direitos de consumidor.
- A loja de aplicativos, o provedor de anúncios e o serviço de jogos são serviços de outras empresas,
  com regras próprias. Se um problema seu envolver um deles, nós ajudamos você a resolver.
- O jogo é uma obra de ficção. Os resultados das corridas e a economia da carreira são regras de
  jogo, não previsão nem conselho sobre o esporte ou sobre dinheiro de verdade.

`[ADVOGADO: redigir a limitação de responsabilidade dentro do que o CDC permite, inclusive a
responsabilidade do dono por falhas da loja, do provedor de anúncios e do serviço de jogos.]`

## 20. Privacidade

A Política de Privacidade diz o que o jogo guarda, o que sai do aparelho e como apagar: `[PREENCHER:
endereço da política]`. Ela também está em Ajustes > Privacidade e anúncios. Em resumo: o jogo não tem
conta nem servidor próprio, os seus dados de jogo ficam no aparelho e os anúncios são não
personalizados.

## 21. Lei, foro e solução de problemas

- Estes termos seguem a **lei brasileira**.
- Antes de qualquer coisa, fale com a gente (seção 22). Queremos resolver.
- Você também pode procurar os órgãos de defesa do consumidor, como o Procon da sua cidade.
  `[PREENCHER: dizer se o dono atende pela plataforma consumidor.gov.br]`
- Foro: `[PREENCHER: foro]`. `[ADVOGADO: redigir a cláusula de foro. Confirmar que ela não pode tirar
  do consumidor a opção de usar o foro do próprio domicílio. Os artigos do CDC sobre foro não foram
  conferidos na pesquisa.]`

## 22. Contato e canal de denúncia

- E-mail de atendimento: `[PREENCHER]`
- Endereço: `[PREENCHER]`
- Dentro do jogo: Ajustes > Privacidade e anúncios.

O atendimento é gratuito e em português (Decreto 7.962/2013, art. 4º). Confirmamos que recebemos a
sua mensagem em `[PREENCHER: prazo]` e respondemos em `[PREENCHER: prazo]`. Pedido de desistência de compra tem a confirmação de
recebimento na hora (seção 10).

**Canal de denúncia.** Se você achar que o jogo, uma compra ou um anúncio desrespeitou os direitos de
uma criança ou de um adolescente, avise por `[PREENCHER: e-mail do canal de denúncia]` ou, no caso de
anúncio, pelo botão "Denunciar anúncio", em Ajustes > Privacidade e anúncios. O canal é gratuito (Lei 15.211/2025, art. 28). A Política de
Privacidade explica como ele funciona.

---

## Versão resumida, para mostrar dentro do jogo

> **Nota ao dono (não publicar).** Texto curto para a tela "Privacidade e anúncios"
> (`src/data/legal.ts`), ao lado do resumo da Política de Privacidade. Os dados de contato vêm de
> `SUPPORT` (`src/config/store.ts`). O texto fala com "você" e não usa gênero.

**Termos em uma página**

**O jogo.** É grátis. Dá para chegar ao topo sem pagar nada. As categorias, equipes e pilotos são
inventados.

**O que se compra.** O Dinastia (a versão completa), itens de visual e pacotes de dinheiro do jogo.
Tudo tem conteúdo fixo, mostrado antes. O jogo não tem caixas de recompensa: nada pago é sorteado.

**Como se compra.** Só pela loja de aplicativos, com a sua conta nela. O preço é o que a loja mostra.
Não há assinatura.

**Dinheiro do jogo.** Não é dinheiro de verdade e vale só neste jogo. Não expira. Cada carreira aceita
no máximo 3 pacotes. Ele paga a vaga, mas não compra licença, reputação, idade nem o interesse de uma
equipe.

**Desistir.** Você pode desistir de qualquer compra em até 7 dias. Peça o reembolso pela loja de
aplicativos ou pelo contato abaixo. Com o estorno, o item ou o dinheiro do jogo sai. A carreira
continua funcionando.

**Menores de 18 anos.** As compras pedem o PIN de uma pessoa adulta responsável. O controle fica em
Ajustes > Responsáveis.

**Anúncios.** Só depois do seu aceite. São não personalizados. Os que dão recompensa só aparecem se
você pedir. Viu algo impróprio? Toque em "Denunciar anúncio", em Ajustes > Privacidade e anúncios.

**Saves.** Ficam só neste aparelho. Guarde cópias com "Exportar carreira", na tela Saves. "Restaurar
compras" devolve o Dinastia e os itens de visual.

**Fale com a gente.** `[PREENCHER: e-mail]`. O atendimento é gratuito.

**Quem oferece o jogo.** `[PREENCHER: nome]`, `[PREENCHER: CPF ou CNPJ]`, `[PREENCHER: endereço]`.

Termos completos: `[PREENCHER: endereço dos termos]`. Política de Privacidade: `[PREENCHER: endereço
da política]`. Classificação indicativa: `[PREENCHER: faixa e descritores]`.

---

## Conferência com as 12 regras da Fase 9 (não publicar)

Vale para este texto e para a Política de Privacidade (`docs/legal/politica-de-privacidade.md`).

| Regra | Onde os textos tratam |
|---|---|
| 1. Nada pago com resultado aleatório | Termos, seções 1, 7, 8 e 12. Política, seções 6 e 7. Pergunta ao advogado na seção 8.1 (nascimentos a mais). |
| 2. Anúncios não personalizados, com tratamento de público infantojuvenil, sem identificador de publicidade, para todos | Termos, seção 13. Política, seções 4.2 e 7. |
| 3. Controle dos responsáveis com PIN; compras restritas por padrão; sinal de idade | Termos, seção 12. Política, seções 4.4, 7 e 8. |
| 4. Arrependimento em 7 dias, sem renúncia; estorno sem quebrar o save | Termos, seções 10 e 11. Resumos dos dois textos. |
| 5. Supervisão e privacidade fáceis de achar em Ajustes | Termos, seções 12, 20 e 22. Política, seções 7, 8 e 9. |
| 6. Compras só pela loja; nenhum link para pagar por fora | Termos, seção 9. Os dois textos não têm link de pagamento. |
| 7. "Restaurar compras" na Loja e em Ajustes, sem login | Termos, seções 9 e 14. Política, seção 11. |
| 8. Dinheiro do jogo comprado não expira | Termos, seções 8.3 e 18. Política, seção 11. |
| 9. Nada pago depende de coleta ou rastreamento; consentimento fácil de retirar | Termos, seções 7 e 13. Política, seções 6 e 9. |
| 10. Anúncio marcado, botão de fechar, adequado à idade, com denúncia; nunca em aviso | Termos, seção 13. Política, seções 9 e 17. |
| 11. Anúncio com recompensa só por escolha, com a recompensa escrita antes | Termos, seção 13.1. |
| 12. Transmissão da corrida sem redesenho à toa | Não é assunto destes textos. |

## Leis e normas citadas

- Lei 8.078/1990 (Código de Defesa do Consumidor): arts. 49 e 51.
- Decreto 7.962/2013 (comércio eletrônico): arts. 2º, 4º e 5º.
- Lei 14.852/2024 (Marco Legal dos Jogos Eletrônicos): art. 17.
- Lei 15.211/2025 (ECA Digital), em vigor desde 17/03/2026: arts. 2º, 6º, 7º, 8º, 17, 18, 20, 28 e 40.
- Decreto 12.880/2026 (regulamento do ECA Digital): arts. 12 e 32.
- Portaria MJSP 1.048/2025 (classificação indicativa): arts. 44 e 45.
- Lei 13.709/2018 (LGPD): ver a Política de Privacidade.
- Fontes e citações da pesquisa: `docs/fase-9/trabalho/pesquisa/`.
