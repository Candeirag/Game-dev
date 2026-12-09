# Fase 9: pendências (lojas, advogado e contador)

> **Aviso.** Este texto é um rascunho de trabalho. Não é aconselhamento jurídico nem contábil.
> Precisa de revisão por advogado antes de qualquer publicação. A pesquisa que o sustenta foi feita
> em 05/12/2026, nas páginas oficiais do governo brasileiro, da Apple e do Google. O estado do código
> foi conferido em 09/12/2026. As regras e os prazos mudam: confira cada item no dia de fazer.

Esta lista diz o que ainda falta para o jogo poder cobrar de verdade e mostrar anúncios de verdade.
Tem três partes e um calendário no fim:

1. o que falta configurar nas lojas e nas contas;
2. o que precisa de advogado;
3. o que precisa de contador.

Cada item tem o motivo ("por quê") e, quando existe, o prazo.

## Como ler as marcas

| Marca | O que quer dizer |
| --- | --- |
| `[PREENCHER: ...]` | Depende de decisão ou de dado que só o dono tem. |
| `[ADVOGADO: ...]` | Pergunta que precisa de resposta jurídica. |
| **[CONFERIR]** | A pesquisa não fechou o ponto. Confira na tela da loja ou na página oficial. |

As fontes citadas como "Pesquisa Brasil", "Pesquisa Apple", "Pesquisa Google" e "Pesquisa técnica"
são os arquivos de `docs/fase-9/trabalho/pesquisa/`. Os outros documentos da fase:

- `docs/fase-9/plataforma.md`: o que foi ligado aos projetos nativos e o passo a passo técnico;
- `docs/legal/formularios-das-lojas.md`: as respostas sugeridas para os formulários das lojas;
- `docs/legal/politica-de-privacidade.md` e `docs/legal/termos-de-uso.md`: os rascunhos dos textos.

## Onde o jogo está hoje

- **Nada é cobrado e nenhum anúncio de verdade aparece.** `STORE_MODE` é `'sandbox'`
  (`src/config/store.ts`): a loja e os anúncios são telas do próprio jogo.
- **As quatro flags estão desligadas** (`premium`, `ads`, `storeAchievements`, `shop`, em
  `src/config/featureFlags.ts`). O build de teste (`npm run build:teste`) liga `premium`, `ads` e
  `shop` só para testar.
- **Nada foi compilado nesta fase.** A máquina de trabalho não tinha o SDK do Android nem o Xcode.
  Os projetos `android/` e `ios/` foram editados e sincronizados, mas nenhum dos dois aplicativos foi
  compilado nem aberto num aparelho com os plugins novos.
- **A loja e as telas estão prontas no build de teste** (09/12/2026). A Loja, os Modos de jogo, os
  Responsáveis e Privacidade e anúncios funcionam ligados à carreira, com a loja e os anúncios
  simulados. Uma revisão adversarial conferiu compras, anúncios, código e telas; os 13 achados
  confirmados foram corrigidos, menos o perdão da dívida do estorno (2.13), que pede decisão do dono.
  Os documentos de `docs/legal/` foram alinhados ao que as telas fazem, mas continuam rascunhos.
- **Faltam 15 dados do dono no código.** `pendingStoreFields()` lista: 6 ids de anúncio
  (`AD_UNITS.live`), 2 ids de ranking (`LEADERBOARDS`) e 7 dados de contato (`SUPPORT`: nome, CPF ou
  CNPJ, endereço, e-mail, endereço da política, endereço dos termos, classificação indicativa).
  Enquanto a lista não estiver vazia, o teste `tests/storeConfig.test.ts` não deixa a loja virar
  "de verdade".
- **O jogo não tem caixas de recompensa nem item pago com resultado aleatório.** Tudo o que se
  compra mostra antes exatamente o que entrega. Essa é a base de várias respostas abaixo. Há três
  pontos de desenho que o advogado precisa olhar mesmo assim (itens 2.9 a 2.11).

---

## 1. O que falta configurar nas lojas

### 1.1 Decisões do dono que travam o resto

| O que decidir | Por quê | Prazo |
| --- | --- | --- |
| **Quem publica o jogo:** pessoa ou empresa, com nome, CPF ou CNPJ, endereço e e-mail. `[PREENCHER: SUPPORT.company, taxId, address, email]` | O Decreto 7.962/2013 (art. 2º) manda identificar o fornecedor na oferta. O Google Play pede cadastro de comerciante com CPF ou CNPJ para vender no Brasil. Os contratos das lojas e a parte fiscal dependem disso. | Antes de criar os produtos. |
| **Id definitivo do aplicativo.** Hoje é `com.apexmotorsportdynasty.app` (`capacitor.config.ts`, `android/app/build.gradle` e o projeto do iPhone). `[PREENCHER: manter ou trocar]` | Os produtos, os blocos de anúncio, os rankings e as conquistas são cadastrados para esse id. **[CONFERIR]** nas lojas se o id pode mudar depois de publicado (a pesquisa não tratou). | Antes de criar o aplicativo nas lojas. |
| **Em que países vender.** `[PREENCHER: só Brasil ou mais]` | Toda a pesquisa é sobre o Brasil. Vender só na vitrine brasileira evita regras de outros países que ninguém conferiu (Pesquisa Apple, alertas). | Antes de enviar para revisão. |
| **Preço final de cada produto.** Os preços de `PRODUCTS` são provisórios (premium R$ 24,90; visual de R$ 3,90 a R$ 6,90; coleção R$ 12,90; pacotes R$ 19,90, R$ 34,90 e R$ 59,90). `[PREENCHER: preços]` | Na loja de verdade vale o preço cadastrado na loja. O do código só aparece no modo de teste. O preço depende das taxas e dos impostos (parte 3). | Antes de criar os produtos. |
| **Publicar com ou sem anúncios.** `[PREENCHER]` | Muda os formulários de privacidade, a classificação etária e o trabalho de conta de anúncios. Os projetos nativos já trazem a biblioteca de anúncios: publicar "sem anúncios" de verdade pede tirar o plugin ou provar, com teste de rede, que ele não transmite nada (ver `formularios-das-lojas.md`, seção 0). | Antes de preencher os formulários. |
| **Público-alvo no Google Play.** `[PREENCHER: faixas]` | Incluir uma faixa infantil aciona a política de Famílias. A pesquisa recomenda declarar o público misto que o jogo de fato atrai. Ver `formularios-das-lojas.md`, seção 4, e o item 2.12. | Antes de enviar ao Google Play. |
| **Ranking e conquistas da loja: usar ou não, e com que plugin.** `[PREENCHER]` | Só existe a interface (`src/platform/gameServices.ts`). Não há plugin oficial. A opção de terceiros que cobre as duas lojas é um pacote novo, ainda na versão 0 (Pesquisa técnica, item C). A outra saída é um plugin próprio pequeno. | Antes de ligar `storeAchievements`. |
| **Estorno de pacote de dinheiro no Android.** `[PREENCHER: aceitar o risco ou criar um serviço mínimo de servidor]` | No iPhone o jogo fica sabendo do estorno e desfaz. No Android, sem servidor, o estorno de um pacote já entregue não chega ao jogo (Pesquisa técnica, item A.5). Premium e visual são desfeitos nas duas lojas. Ver também o item 2.13. | Antes de ligar `shop`. |
| **Dificuldade dos desafios do premium.** `[PREENCHER: manter ou ajustar os números de CHALLENGES]` | Nos testes com o robô, "chegar ao topo antes dos 22 anos" só foi cumprido com um piloto muito acima do "excelente", e "campeão por equipe pequena" não foi cumprido nenhuma vez. Os desafios fazem parte do que o premium vende. | Antes de ligar `premium`. |

### 1.2 App Store Connect e Xcode (iPhone)

| O que fazer | Por quê | Prazo |
| --- | --- | --- |
| Conferir se a conta de desenvolvedor aceitou o contrato atualizado da Apple. | A Apple pediu o aceite até 06/07/2026, por causa das mudanças no Brasil (Pesquisa Apple, alertas). | Já venceu: conferir agora. |
| Aceitar o contrato de aplicativos pagos e preencher os dados bancários e fiscais. | Sem isso a loja não vende nem repassa o dinheiro. **[CONFERIR]** na conta: a pesquisa não leu essa tela. Ver a parte 3. | Antes de criar os produtos. |
| Decidir com o contador se a conta entra no programa da Apple para pequenos desenvolvedores. | No Brasil, a comissão é de 10% para quem está no programa (e casos listados pela Apple) e de 21% para os outros, mais 5% de processamento (parte 3). **[CONFERIR]** as condições de entrada: a pesquisa não leu a página do programa. | Antes de definir os preços. |
| Criar o aplicativo com o id definitivo. | Ver 1.1. | Antes de tudo o que vem abaixo. |
| Cadastrar os **21 produtos** com os ids de `PRODUCTS[...].appleId` (o id do jogo com sublinhado, por exemplo `premium_dinastia`): 18 não consumíveis (o premium, 15 itens de visual, 2 coleções) e 3 consumíveis (os pacotes de dinheiro). Nome e descrição em português. | O jogo mostra o nome e o preço que a loja devolve. Só o pacote de dinheiro pode ser comprado mais de uma vez. | Antes de testar com produtos reais. |
| Ligar a capacidade **In-App Purchase** no alvo App (Signing & Capabilities). | Sem ela as compras não funcionam no aparelho (`plataforma.md`, "O que não foi compilado", item 7). | Na primeira compilação. |
| Abrir `ios/App/App/LojaDeTeste.storekit` no Xcode e ligar em Edit Scheme > Run > Options. | O arquivo foi escrito à mão. Serve para testar compra, restauração, reembolso e compra pendente sem conta. Se o Xcode recusar o formato, recrie pelo Xcode com os mesmos ids. | Na primeira compilação. |
| Criar contas de teste (Sandbox) e um grupo no TestFlight. | Para testar com os produtos reais antes de publicar. | Antes de publicar. |
| **Sinal de idade:** pedir à Apple a permissão especial `com.apple.developer.declared-age-range`, criar o arquivo `App.entitlements`, ligar a capacidade no identificador do aplicativo e compilar com o Xcode 26.2 ou mais novo. | A Lei 15.211/2025 (art. 14) manda o aplicativo adotar medidas para receber a faixa de idade da loja. O plugin já está instalado, mas sem a permissão a resposta é sempre "indisponível". Só funciona do iOS 26 em diante. | Antes de publicar. A ANPD prevê fiscalizar a partir de janeiro de 2027. |
| Conferir o arquivo de privacidade `ios/App/App/PrivacyInfo.xcprivacy`: aparece em "Copy Bundle Resources"? O relatório de privacidade do arquivo de envio aponta alguma API sem motivo? | O arquivo é novo e foi referenciado no projeto à mão. API sem motivo declarado gera aviso por e-mail e pode barrar a versão (Pesquisa Apple, item do manifesto). | Na primeira compilação e a cada envio. |
| Rever `NSPrivacyCollectedDataTypes` no mesmo arquivo. Hoje está vazio. | Vale enquanto o código do próprio jogo não coleta nada. Com os anúncios ligados, o relatório do Xcode junta o manifesto da biblioteca de anúncios: o resultado tem de bater com o rótulo da loja. | Antes de preencher o rótulo. |
| Trocar em `Info.plist` o id de demonstração (`GADApplicationIdentifier`) pelo id real e copiar a lista completa de `SKAdNetworkItems` da página oficial do Google no dia. | Hoje há só o id de demonstração e um identificador. A lista oficial tem cerca de 50 e muda (Pesquisa técnica, item B.4). | Antes de ligar `ads`. |
| **Não** pedir a permissão de compras externas e **não** adicionar a chave `NSUserTrackingUsageDescription`. | O jogo só vende pela compra da loja e não rastreia. O teste `tests/device.test.ts` falha se a chave de rastreamento entrar. | Sempre. |
| Preencher o rótulo de privacidade, o questionário de classificação etária, a categoria (Jogos, nunca a infantil) e o endereço da política de privacidade. | Respostas sugeridas em `docs/legal/formularios-das-lojas.md`. As respostas têm de ser verdadeiras no dia do envio (diretriz 2.3.6). | Antes de enviar para revisão. |
| Conferir a classificação que o App Store Connect calcula para o Brasil. | Declarar publicidade põe o aplicativo na faixa A12 da tabela brasileira da Apple. Um erro (por exemplo marcar caixas de recompensa) leva a 18+ e bloqueia o jogo para quem não é adulto confirmado. | Depois do questionário, antes dos textos da loja. |
| Game Center (se for usar): ligar a capacidade, cadastrar o ranking semanal e as 40 conquistas, preencher `LEADERBOARDS.weekly.gameCenter`. | O ranking do desafio semanal e as conquistas da loja dependem do cadastro. Sem ele, o jogo mostra o melhor resultado do aparelho. | Antes de ligar `storeAchievements`. |

### 1.3 Play Console e Android

| O que fazer | Por quê | Prazo |
| --- | --- | --- |
| Criar o perfil de pagamentos e fazer o cadastro de comerciante (CPF ou CNPJ). | A página do Google Play para o Brasil pede esses dados de quem vende no país (Pesquisa Google, alertas). Ver a parte 3. | Antes de ativar as compras. |
| Conferir se a conta e o pacote estão em dia com o registro ligado à verificação de desenvolvedores Android. | A página de prazos do Google Play lista esse registro para 30/09/2026 (Pesquisa Google, alertas). | Já venceu: conferir agora. |
| **Conta pessoal criada depois de 13/11/2023:** fazer um teste fechado com pelo menos 12 testadores inscritos por 14 dias seguidos. | É exigência do Google antes de publicar em produção (Pesquisa Google, alertas). | Pelo menos 14 dias antes da data de lançamento. |
| Cadastrar os **21 produtos** com os ids de `PRODUCTS[...].googleId`: 18 não consumíveis e 3 consumíveis. | O Google Play só aceita minúsculas, números, sublinhado e ponto no id. Essa regra não veio da pesquisa: **[CONFERIR]** no cadastro. Se o id ficar diferente, troca-se em `src/config/store.ts`. | Antes de testar com produtos reais. |
| Enviar um build para a faixa de teste interno e cadastrar as contas como testadoras de licença. | É o caminho documentado para testar compra aprovada, recusada, pendente e reembolso (Pesquisa técnica, item A.6). | Antes de publicar. |
| Trocar em `android/app/src/main/res/values/strings.xml` o `admob_app_id` de demonstração pelo id real. | Sem um id de aplicativo de anúncios a biblioteca fecha o aplicativo na abertura. O de demonstração não pode ir para a loja. | Antes de ligar `ads`. |
| Conferir no manifesto final (aba "Merged Manifest") que **não** existe a permissão `com.google.android.gms.permission.AD_ID` e que existe a de cobrança. | O jogo não usa o identificador de publicidade. A declaração do Play Console tem de bater com o manifesto (Pesquisa Google, item AD_ID). | Na primeira compilação e a cada atualização da biblioteca de anúncios. |
| Conferir no Google Play SDK Index o status de Famílias da versão exata da biblioteca de anúncios (linha 25.4.x). | A política de Famílias só aceita SDK de anúncios da lista autocertificada. A pesquisa abriu a página e não conseguiu ler o status por versão. | Antes de ligar `ads`. |
| Preencher: Segurança dos dados, declaração de ID de publicidade ("não usa"), "contém anúncios", público-alvo, questionário de classificação e o compromisso com a política de Famílias. | Respostas sugeridas em `docs/legal/formularios-das-lojas.md`. O formulário de dados é obrigatório mesmo para quem não coleta nada. | Antes de enviar para revisão. |
| Refazer o questionário de classificação se o Console pedir. | O Google avisa que pode ser preciso refazer para receber a classificação brasileira atualizada (Pesquisa Google, item do Brasil). | Antes de publicar. |
| **Sinal de idade:** confirmar, com um aparelho e uma conta do Brasil, que a biblioteca responde. | A biblioteca ainda é beta (0.0.6). A pesquisa não confirmou em fonte oficial que ela já devolve a faixa para contas do Brasil. Sem resposta, o jogo trata como "indisponível" e pede o PIN nas compras. | Antes de publicar. Em janeiro de 2027 o retorno passa a ser obrigatório no Brasil. |
| Decidir sobre `android:allowBackup="true"` no manifesto. `[PREENCHER: manter ou desligar]` | Com isso, o backup do próprio Android pode copiar os dados do aplicativo para a conta do jogador. A pesquisa não tratou do assunto. Ver o item 2.14. | Antes de publicar. |
| Play Jogos (se for usar): criar o projeto de serviços de jogos, o arquivo `games-ids.xml`, o ranking semanal e as 40 conquistas; preencher `LEADERBOARDS.weekly.playGames`. | O mesmo motivo do Game Center. Só usar plugin baseado na versão 2 do serviço (a versão 1 foi removida, Pesquisa técnica, alertas). | Antes de ligar `storeAchievements`. |
| Manter o alvo na API 36. | Desde 31/08/2026 o Google exige esse alvo para aplicativos novos e atualizações. O projeto já está assim. | Sempre. |

### 1.4 Conta de anúncios

| O que fazer | Por quê | Prazo |
| --- | --- | --- |
| Criar a conta, os dois aplicativos (Android e iPhone) e os quatro blocos: com recompensa e entre temporadas, um de cada por sistema. Preencher os 6 campos de `AD_UNITS.live`. | Hoje só existem os ids de demonstração do Google. `tests/device.test.ts` passa a exigir os ids reais quando a loja virar "de verdade". | Antes de ligar `ads`. |
| Marcar os aplicativos e os blocos como público infantil e classificação de conteúdo livre. | O jogo trata todo pedido de anúncio como público infantil, para todos os jogadores. A conta tem de dizer o mesmo. | Antes de ligar `ads`. |
| Bloquear as categorias de apostas, jogos de azar, loterias, álcool, tabaco e conteúdo adulto. | Lei 15.211/2025, art. 6º, IV, e Decreto 12.880/2026, art. 32: o jogo deve prevenir que menores vejam essas promoções. | Antes de ligar `ads`. |
| Não ligar outras redes nem mediação sem conferir cada uma. | Cada parceiro precisaria do mesmo tratamento de público infantil, e o Google Play só aceita SDK de anúncios da lista de Famílias (Pesquisa Brasil, regra 3; Pesquisa Google, Famílias). | Sempre. |
| Publicar o arquivo `app-ads.txt` no site do desenvolvedor, se a conta de anúncios pedir. **[CONFERIR]** | A pesquisa da fase não leu essa regra. Confira na própria conta o que ela pede e onde o arquivo precisa ficar. Depende de o jogo ter um site (o mesmo da política de privacidade serve). | Antes de ligar `ads`. |
| Cadastrar os aparelhos de teste na conta. | Clicar em anúncio de verdade durante o teste pode suspender a conta (`plataforma.md`). | Antes de testar com blocos reais. |
| Testar se o anúncio com recompensa de verdade pode ser fechado depois de 5 segundos. | Exigência da política de Famílias do Google Play para anúncio mostrado a criança. No anúncio de teste do jogo o botão de fechar está sempre visível, mas o anúncio de verdade é da rede. | Antes de publicar. |
| Testar o pedido de consentimento da biblioteca (com a região de teste da Europa) e ver se algum formulário aparece. | A pesquisa não confirmou em fonte oficial o que a biblioteca de consentimento mostra para público infantil nem para usuários no Brasil (Pesquisa técnica, item B.7). | Antes de publicar. |
| Conferir as duas linhas que atrasam a medição da biblioteca (`DELAY_APP_MEASUREMENT_INIT` no Android e `GADDelayAppMeasurementInit` no iPhone). | Não estavam na pesquisa. Foram postas para a biblioteca só começar a medir depois de o jogo a iniciar. Se atrapalharem, basta apagar (e a conferência delas em `tests/device.test.ts`). | Na primeira compilação. |
| Preencher os dados de pagamento e fiscais da conta de anúncios. | A receita de anúncios vem do exterior. Ver a parte 3. | Antes de ligar `ads`. |

### 1.5 Documentos e páginas públicas

| O que fazer | Por quê | Prazo |
| --- | --- | --- |
| Publicar a Política de Privacidade numa página pública, que não seja PDF e que abra em qualquer país. Preencher `SUPPORT.privacyUrl`. | Exigência do Google Play, mesmo sem coleta de dado pessoal. A Apple também exige o endereço. O link aparece nas lojas e em Ajustes > Privacidade e anúncios. | Antes de enviar para revisão. |
| Publicar os Termos de Uso e preencher `SUPPORT.termsUrl`. | Os termos têm de informar a classificação indicativa em português (Decreto 12.880/2026, art. 12, § 4º) e como pedir o reembolso (Decreto 7.962/2013, art. 5º). | Antes de enviar para revisão. |
| Pôr a identificação do fornecedor na página da loja, nos termos e na política: nome, CPF ou CNPJ, endereço e e-mail. | Decreto 7.962/2013, art. 2º. | Antes de publicar. |
| Criar o e-mail de contato e de denúncia, com resposta automática de recebimento. Preencher `SUPPORT.email`. | O contato aparece em "Denunciar anúncio" e em "Privacidade e anúncios". O Decreto 7.962/2013 (art. 5º) manda confirmar de imediato o recebimento do pedido de arrependimento. Ver o item 2.6. | Antes de publicar. |
| Depois dos questionários, gravar a classificação indicativa em `SUPPORT.ageRating` e usá-la nos termos e na página da loja. | Ver o item 2.8. | Depois dos questionários. |
| Fechar todos os `[PREENCHER]` e `[ADVOGADO]` dos dois rascunhos de `docs/legal/` (39 e 13 na política; 42 e 13 nos termos, sem contar a legenda, na contagem de 09/12/2026). | Nenhum dos dois textos pode ser publicado como está. | Antes de publicar. |
| Incluir os avisos de licença dos plugins numa tela de créditos ou de licenças. | As licenças MIT, MPL-2.0 e Apache-2.0 pedem o aviso de autoria (`plataforma.md`, "Licenças de terceiros"). | Antes de publicar. |
| Guardar as evidências: respostas dos questionários, configuração dos anúncios, telas da área dos responsáveis, relatórios de teste. | A Pesquisa Brasil (regra 7f) recomenda guardar para apresentar se a ANPD pedir. | A partir de agora. |

### 1.6 Compilar e testar no aparelho

Nada disto foi feito na fase. A lista completa está em `docs/fase-9/plataforma.md`.

| O que fazer | Por quê | Prazo |
| --- | --- | --- |
| Compilar o Android (API mínima 24, alvo 36) com as três bibliotecas novas. | Nunca foi compilado com elas. A biblioteca do sinal de idade nem pôde ser baixada para inspeção. | Primeiro passo. |
| Compilar o iPhone: o Xcode resolve os pacotes? O projeto abre sem reclamar do `project.pbxproj`, que foi editado à mão? | O mesmo motivo. | Primeiro passo. |
| Abrir o aplicativo com os anúncios desligados, nos dois sistemas. | A biblioteca de anúncios inicia junto com o aplicativo no Android. Sem o id de aplicativo ela fecha o jogo na abertura. | Primeira compilação. |
| Rodar `npm run app:sync:teste` e jogar o build de teste no aparelho: comprar, restaurar, estornar, PIN, anúncio de teste, consentimento. | É o mesmo jogo com a monetização ligada e nada cobrado. | Antes de qualquer teste com as lojas. |
| iPhone: testar com o `LojaDeTeste.storekit`, depois com Sandbox e TestFlight. | Cobre compra, restauração, reembolso e compra pendente. | Antes de publicar. |
| Android: testar compra aprovada, recusada, pendente e reembolso com contas testadoras. | Para testadoras, a compra não fechada pelo jogo é devolvida em 3 minutos (3 dias para o público). É assim que se vê se o jogo está fechando as compras. | Antes de publicar. |
| Conferir que o reembolso tira o premium e o visual nas duas lojas, e o pacote de dinheiro no iPhone, sem quebrar o save. | É critério de pronto da fase e é o que os termos prometem. | Antes de publicar. |
| Fazer um teste de rede: o que sai do aparelho com as flags desligadas, com o consentimento recusado, com os anúncios bloqueados pelo PIN e com o premium? | As respostas dos formulários dependem disso (`formularios-das-lojas.md`, seção 6). | Antes de preencher os formulários. |
| Gerar o relatório de privacidade do Xcode com as bibliotecas de verdade. | É dele que sai a resposta sobre rastreamento no rótulo da App Store, que a pesquisa deixou em aberto. | Antes de preencher o rótulo. |

### 1.7 Virar a chave (por último)

| O que fazer | Por quê | Prazo |
| --- | --- | --- |
| Concluir a store e as telas da fase e conferir de novo `docs/legal/` e esta lista contra elas. | Os documentos e os formulários têm de bater com o que o jogo faz de fato. Hoje, nos pontos de tela, eles seguem a especificação. | Antes da troca. |
| Deixar `pendingStoreFields()` vazio. | É a trava do código: com dado faltando, o teste não deixa a loja ser de verdade. | Antes da troca. |
| Trocar `STORE_MODE` para `'live'` em `src/config/store.ts`. | Passa da loja simulada para os plugins das lojas. `tests/device.test.ts` passa a exigir os ids reais e a recusar os de demonstração. | Só depois de tudo o que está acima. |
| Ligar as flags que forem entrar (`premium`, `shop`, `ads`, `storeAchievements`) em `src/config/featureFlags.ts` e atualizar `tests/featureFlags.test.ts` de propósito. | Cada flag muda formulários e classificação (`formularios-das-lojas.md`, seção 5). | Uma de cada vez, se o dono preferir. |
| Rodar `npm run check`, `npm run app:sync` e compilar de novo. | O que vai para a loja é o build normal, não o de teste. | Antes de enviar. |
| Refazer os dois formulários de privacidade e reler o questionário de classificação. | Toda mudança de flag ou de biblioteca muda as respostas. | A cada envio. |

### 1.8 Manutenção depois do lançamento

| O que acompanhar | Por quê | Prazo |
| --- | --- | --- |
| Trocar as duas marcações antigas de público infantil dos anúncios pelo "tratamento por idade". | O Google descontinuou as antigas. Elas seguem aceitas, e o plugin da linha 8 não oferece a nova (Pesquisa técnica, item B.5). | Sem data. Acompanhar. |
| Subir para o Capacitor 9 e para a biblioteca nova de anúncios do Android. | A biblioteca clássica (linha 25.x) está em manutenção. A nova só vem com a linha 9 do plugin. Antes de migrar, confirmar que a nova está na lista de Famílias: a pesquisa não achou. | Descontinuada em 30/06/2027; encerrada em 30/06/2028. |
| Quando a biblioteca de anúncios do iPhone subir para a 13.12.0 ou mais nova, desligar a coleta de localização aproximada e o identificador próprio do editor. | Vêm ligados por padrão (Pesquisa Apple, alertas). O plugin de hoje fixa a 13.11.0. | Na atualização. |
| Acompanhar a versão da biblioteca de cobrança do Google. | O plugin usa a 9.1.0. | A versão 9 vale até 31/08/2028. |
| Reconferir as páginas das lojas e da ANPD. | Ver o calendário. | Janeiro de 2027 e a cada envio. |

---

## 2. O que precisa de advogado

Cada item diz o que o jogo faz hoje, a pergunta e o motivo. Os mesmos pontos aparecem marcados
dentro dos rascunhos de `docs/legal/`.

**Prazo geral:** todas as respostas antes de publicar. A ANPD prevê ações de fiscalização do ECA
Digital a partir de janeiro de 2027.

### 2.1 Direito de arrependimento e conteúdo digital já usado

- **Hoje:** o jogo e os termos tratam todo pedido feito em 7 dias como devido. Nenhum texto pede
  para abrir mão do reembolso. O pedido é feito pela loja de aplicativos ou pelo contato do jogo.
  Quando a loja informa o estorno, o item ou o dinheiro do jogo sai e o save continua funcionando.
- **Pergunta:** `[ADVOGADO: o art. 49 do CDC alcança conteúdo digital já consumido, como dinheiro do
  jogo já gasto? A partir de quando contam os 7 dias numa compra feita dentro do aplicativo? O que o
  dono deve fazer quando a loja nega um reembolso pedido no prazo, já que é a loja quem recebe e
  devolve o pagamento?]`
- **Por quê:** o art. 49 não fala em internet nem em conteúdo digital, e a pesquisa não achou texto
  oficial que afirme ou afaste a aplicação. O art. 51 torna nula a cláusula de renúncia. As regras de
  reembolso de cada loja não foram conferidas.

### 2.2 O PIN como consentimento dos responsáveis

- **Hoje:** em Ajustes > Responsáveis há um PIN de 4 dígitos que bloqueia compras e anúncios. Sem
  faixa de idade de adulto vinda da loja, toda compra pede o PIN. Na primeira compra, quem está com o
  aparelho cria o PIN: o jogo não tem como confirmar que é um adulto. O PIN é uma barreira, não uma
  proteção de segurança (cinco erros bloqueiam por 60 segundos; "esqueci o PIN" espera 24 horas e
  não libera nada nesse tempo). Toda compra ainda passa pela conta da loja, que tem as aprovações
  dos responsáveis nas contas de menores.
- **Pergunta:** `[ADVOGADO: o PIN, somado à aprovação de compra da conta da loja, basta como
  "consentimento dos responsáveis" do art. 17 da Lei 14.852/2024 e como ferramenta de supervisão do
  art. 18, II, da Lei 15.211/2025? Basta como "esforço razoável" de verificação do consentimento
  (LGPD, art. 14, § 5º)? O fato de a própria criança poder criar o PIN na primeira vez derruba a
  resposta?]`
- **Por quê:** a lei pede compras restritas por padrão para crianças e consentimento do responsável,
  mas não diz que mecanismo basta.

### 2.3 O sinal de idade das lojas

- **Hoje:** o jogo não pergunta a idade a ninguém. Está preparado para receber a faixa da loja e a
  usa só para proteger (compras). Sem sinal, com recusa ou com dúvida, vale o tratamento mais
  protetivo. No iPhone falta a permissão especial da Apple e o recurso só existe do iOS 26 em
  diante. No Android a biblioteca é beta. A faixa "criança" do jogo vai até 12 anos, porque as lojas
  não separam os 12 dos 11.
- **Pergunta:** `[ADVOGADO: receber o sinal de idade da loja basta para cumprir o art. 14 da Lei
  15.211/2025? O que fazer nos aparelhos em que o sinal não existe (iPhone anterior ao iOS 26) ou em
  que o usuário recusa compartilhar? Tratar quem tem 12 anos como criança, e não como adolescente,
  traz algum problema?]`
- **Por quê:** a Apple diz que o desenvolvedor continua responsável e manda consultar advogado. O
  art. 26 do Decreto 12.880/2026 diz que receber o sinal não isenta o fornecedor. A ANPD ainda não
  publicou a orientação definitiva sobre aferição de idade.
- **Prazo:** o Google passa a devolver a faixa de forma obrigatória no Brasil em janeiro de 2027.

### 2.4 Anúncios não personalizados para crianças e o modelo de consentimento

- **Hoje:** os anúncios são sempre não personalizados, com tratamento de público infantil, sem
  identificador de publicidade e sem pedido de rastreamento, para todos os jogadores. Nenhum anúncio
  aparece antes de o jogador aceitar num cartão próprio (`AD_POLICY.CONSENT_MODEL = 'opt-in'`).
  Aceitar e recusar têm o mesmo peso, e o aceite pode ser retirado a um toque. O responsável pode
  bloquear os anúncios com o PIN. O cartão é mostrado a quem está jogando, seja qual for a idade.
- **Pergunta:** `[ADVOGADO: qual é a base legal para mostrar anúncio não personalizado a crianças e
  adolescentes? Quando a faixa de idade for de criança ou desconhecida, o aceite precisa ser dado por
  um responsável (por exemplo, pedindo o PIN), por causa do art. 14, § 1º, da LGPD? O modelo "só
  aviso" (CONSENT_MODEL = 'notice') seria aceitável? O endereço IP e os identificadores técnicos que
  o provedor de anúncios recebe contam como perfilamento vedado pelos arts. 22 e 26 da Lei
  15.211/2025?]`
- **Por quê:** a lei veda o perfilamento para publicidade a menores, mas não autoriza nem proíbe
  expressamente o anúncio contextual. A pesquisa escolheu a leitura mais cautelosa.

### 2.5 Tempo de uso: visão e limite para os responsáveis (não implementado)

- **Hoje:** o jogo **não** mostra o tempo de uso nem deixa o responsável pôr limite. A fase deixou
  isso de fora. O jogo não tem energia que acaba, recompensa diária nem prêmio por tempo de jogo, e
  os avisos locais são opcionais (um aviso só, ao sair do jogo).
- **Pergunta:** `[ADVOGADO: o jogo precisa oferecer aos responsáveis a visão e o limite do tempo de
  uso (Lei 15.211/2025, art. 17, IV, e art. 18, IV) antes de ser publicado? As ferramentas do próprio
  aparelho e da loja suprem essa obrigação para um jogo sem conta? A modulação por porte do art. 39
  se aplica aqui?]`
- **Por quê:** é obrigação da lei que não estava nas 12 regras da fase. Se a resposta for "precisa",
  vira trabalho de código antes do lançamento.

### 2.6 Canal de denúncia

- **Hoje:** "Denunciar anúncio" fica em Ajustes > Privacidade e anúncios, com um botão para o anúncio
  entre temporadas e outro para o anúncio com recompensa (registra no aparelho e mostra o contato). O
  anúncio de verdade é uma tela do provedor, sem botão do jogo; só o anúncio simulado do build de
  teste tem o próprio "Denunciar anúncio". O e-mail ainda não existe (`[PREENCHER: e-mail]`). Não há
  atendimento montado.
- **Pergunta:** `[ADVOGADO: um e-mail com confirmação de recebimento e registro do que chega atende
  ao art. 28 da Lei 15.211/2025 e ao art. 41, parágrafo único, do Decreto 12.880/2026 ("acessível,
  gratuito, efetivo e amplamente divulgado")? Em que casos o dono deve oficiar às autoridades? Que
  prazo de resposta prometer?]`
- **Por quê:** a obrigação vale mesmo para jogo sem chat. Num jogo assim, serve sobretudo para
  anúncio impróprio, cobrança indevida e problema de privacidade.

### 2.7 Avaliação de impacto à segurança e à saúde de crianças

- **Hoje:** não existe. A fase anotou como pendência.
- **Pergunta:** `[ADVOGADO: que conteúdo mínimo deve ter a avaliação de impacto do art. 47 do Decreto
  12.880/2026 para este jogo (compras, anúncios, tempo de uso, dados)? Onde publicar o resumo em
  linguagem simples? Com que frequência rever?]`
- **Por quê:** vale para todo fornecedor de produto de acesso provável por menores. Um ato da ANPD
  ainda pode fixar conteúdo mínimo e periodicidade. O relatório semestral de transparência (art. 31
  da lei) não se aplica: só vale acima de um milhão de usuários menores.

### 2.8 Classificação indicativa e exibição da faixa

- **Hoje:** a faixa ainda não existe: sai dos questionários das lojas. A pesquisa espera 12 ou 14
  anos, com os descritores de compras on-line e publicidade. O código tem o campo
  (`SUPPORT.ageRating`) para mostrar a classificação em "Privacidade e anúncios" e nos documentos. A
  exibição do símbolo e dos descritores **na abertura do jogo** não está na especificação da fase.
- **Pergunta:** `[ADVOGADO: o jogo precisa mostrar o símbolo da faixa e os descritores na abertura
  (Lei 15.211/2025, art. 8º, V; Portaria MJSP 1.048/2025, art. 44, § 5º)? Em que formato? Basta a
  autoclassificação pelo questionário das lojas (art. 45 da portaria) ou é preciso algum pedido ao
  Ministério? O desafio semanal e os avisos locais podem ser lidos como "mecanismo de engajamento
  contínuo", que tende a 16 anos?]`
- **Por quê:** jogo não pode ser vendido sem classificação (art. 44, § 3º). Ressalva de fonte: o
  texto da portaria foi lido numa base de legislação de outra agência federal, porque o arquivo do
  Ministério não abriu.

### 2.9 Nascimentos a mais no premium e a definição de caixa de recompensa

- **Hoje:** o premium deixa ver mais 7 nascimentos da mesma carreira e escolher qualquer um deles,
  inclusive voltar a um anterior. O jogo trata isso como escolha entre opções mostradas, não como
  venda de sorte. Mas quem compra o premium não conhece esses nascimentos antes de comprar.
- **Pergunta:** `[ADVOGADO: ver mais nascimentos sorteados, podendo escolher qualquer um, cabe fora
  da definição de caixa de recompensa do art. 2º, IV, da Lei 15.211/2025 ("vantagens aleatórias, sem
  conhecimento prévio de seu conteúdo", obtidas "mediante pagamento")? Se não couber, o que mudar: o
  recurso sai do premium ou passa a ser grátis para todos?]`
- **Por quê:** a resposta "não há caixas de recompensa" nos questionários das lojas tem de ser
  verdadeira. Na App Store do Brasil, declarar o contrário leva a 18+. O MJSP pediu à ANPD que
  monitore jogos com caixas de recompensa (15/10/2026).

### 2.10 Revisão de lance por anúncio

- **Hoje:** rever um lance da corrida que deu errado é uma nova tentativa, com sorteio. Só vem de
  anúncio assistido por escolha do jogador, nunca de item pago. O premium não a recebe sem anúncio.
  A chance mostrada é a mesma que resolve o lance.
- **Pergunta:** `[ADVOGADO: uma nova tentativa de sorteio obtida por assistir a um anúncio, sem
  pagamento, fica fora do art. 2º, IV, da Lei 15.211/2025? Assistir a anúncio pode ser lido como
  pagamento indireto?]`
- **Por quê:** a lei fala em pagamento. A Nota Técnica 55/2026 do MJSP inclui o pagamento indireto
  com moeda comprada, mas não fala de anúncio. O Google pede que recompensa sorteada por anúncio
  seja divulgada.

### 2.11 Dinheiro do jogo comprado e eventos com sorteio

- **Hoje:** os pacotes vendem dinheiro do jogo, com valor certo e mostrado antes. Esse dinheiro
  entra no mesmo caixa da carreira. Há eventos da carreira em que uma escolha gasta dinheiro do jogo
  e o desfecho é sorteado. Não há sorteio vendido na loja.
- **Pergunta:** `[ADVOGADO: esses eventos, pagos com o caixa da carreira (que pode ter dinheiro
  comprado), entram na leitura do MJSP de "pagamento indireto" (Nota Técnica 55/2026)? É preciso
  separar o dinheiro comprado, mudar os eventos ou basta o desenho atual?]`
- **Por quê:** para o MJSP, gastar moeda comprada num sorteio é caixa de recompensa, mesmo com
  prêmio só visual. A nota é interpretação, não norma, mas orienta a fiscalização.

### 2.12 Público-alvo declarado e classificação

- **Hoje:** o piloto começa criança, no kart. A classificação esperada é de 12 ou 14 anos. A
  pesquisa recomenda declarar no Google Play um público misto que inclui a faixa "9 a 12".
- **Pergunta:** `[ADVOGADO: que faixas declarar no público-alvo do Google Play, dada a classificação
  indicativa esperada? Declarar "9 a 12" ao lado de uma classificação de 14 anos cria algum risco?]`
- **Por quê:** declarar só 13 anos ou mais arrisca rejeição no Google e não afasta o ECA Digital
  (jogo eletrônico tem presunção de acesso provável por menores, segundo o guia da ANPD de
  28/10/2026).

### 2.13 Regras do estorno e o crédito guardado no aparelho

- **Hoje:** o estorno de um pacote de dinheiro tira o valor do caixa da carreira, que pode ficar
  negativo (vira dívida comum do jogo, com juros). A compra estornada continua contando no limite de
  3 pacotes por save. No Android, sem servidor, o estorno de pacote já entregue não chega ao jogo.
  O premium e o visual estornados saem nas duas lojas, e o visual equipado volta ao padrão. Em todos
  os casos o save continua funcionando.
- **O perdão da dívida na virada:** como dívida comum, a do estorno passa pelo acordo com os credores
  de `startNextSeason` (`settleDebts`, em `src/engine/economy/assets.ts`): os bens são vendidos e o que
  passar do teto (o maior entre metade da vaga mais cara da próxima categoria e dois anos de custo de
  vida) é perdoado, por 4 pontos de reputação. O teto é pequeno perto do valor dos pacotes, então
  quase todo o dinheiro estornado nunca sai da carreira. Numa carreira nova do kart regional com os 3
  pacotes gastos e estornados (105 mil), 70 mil são perdoados (`tests/cashPacks.test.ts`, "na virada,
  a dívida do estorno acima do teto é perdoada…"); a revisão mediu cerca de 66 de 72 milhões no degrau
  abaixo do topo e 71,3 de 72 milhões no topo, e um piloto do kart que compra os 3 pacotes, aceita uma
  vaga que sem eles não pagaria e recebe o estorno na 3ª etapa perde só 4 pontos de reputação. Comprar,
  gastar e estornar sai quase de graça (o limite de 3 por save, que conta os estornados, segura a
  repetição). O retorno do pacote B1 dizia "perdoado em parte".
- **Decisão do dono (com o advogado):** (a) deixar como está: é a regra de dívida de sempre, sem
  tratamento especial para quem desistiu da compra, e os termos (§11) já dizem isso; (b) somar ao teto
  da virada o valor dos pacotes estornados do save (`career.shop.cashPacks` com `refunded: true`): sem
  versão nova de save, com limite (3 pacotes), mas um estorno feito com o caixa positivo também sobe o
  teto; (c) um saldo de estorno separado, nunca perdoado e sem juros: pede versão nova do save e
  migração. (b) e (c) mudam regra de jogo; o simulador não muda (o robô nunca compra), mas a pergunta
  ao advogado sobre punir quem desiste (CDC, arts. 49 e 51) vale ainda mais para elas.
- **Crédito no aparelho:** o pacote comprado e ainda não aplicado a uma carreira fica guardado no
  aparelho e não expira. Mas, sem servidor, ele se perde se o jogador apagar os dados do aplicativo
  ou reinstalar o jogo: a loja não devolve consumível em "Restaurar compras". O mesmo vale para o PIN.
- **Pergunta:** `[ADVOGADO: deixar o caixa negativo e manter a compra estornada no limite de 3 podem
  ser vistos como punição a quem exerce o arrependimento (CDC, arts. 49 e 51)? E o contrário: perdoar
  a dívida do estorno na virada, como as outras, cria algum problema com as lojas? A diferença entre
  iPhone e Android no estorno do pacote traz algum risco? A perda do crédito não aplicado ao apagar os
  dados do aplicativo conflita com a regra de que o dinheiro do jogo comprado não expira (diretriz
  3.1.1 da Apple)? Basta avisar na tela de compra que o crédito fica guardado só no aparelho?]`
- **Por quê:** o objetivo das duas regras do estorno é só desfazer o que a compra deu e evitar compra
  e estorno repetidos, mas isso precisa de validação. A Pesquisa Apple (regra 8) recomenda avisar na
  tela de compra que o saldo fica no aparelho quando não há sincronização; isso é recomendação de
  quem pesquisou, não texto da Apple.

### 2.14 Privacidade: pontos da LGPD

- **Hoje:** o jogo não tem conta nem servidor. Saves, compras e ajustes ficam no aparelho. Quem
  recebe dados fora do aparelho são a loja, o provedor de anúncios e o serviço de jogos, quando
  ligados.
- **Perguntas:**
  - `[ADVOGADO: a loja, o provedor de anúncios e o serviço de jogos são operadores do dono ou
    controladores por conta própria? Como dizer isso na política?]`
  - `[ADVOGADO: o dono precisa indicar encarregado (LGPD, art. 41) ou cabe alguma dispensa?]`
  - `[ADVOGADO: como informar a transferência internacional de dados feita pelos SDKs?]`
  - `[ADVOGADO: dado que fica só no aparelho, sem acesso do dono, conta como tratamento feito por
    ele?]`
  - `[ADVOGADO: o backup do próprio Android (allowBackup) e os arquivos que o jogador exporta
    precisam aparecer na política e nos formulários das lojas?]`
  - `[ADVOGADO: que prazo de resposta prometer aos pedidos dos titulares?]`
  - `[ADVOGADO: revisar a tabela de bases legais da política. Os artigos da LGPD citados nela
    (arts. 7º, 18, 33 e 41) não foram reabertos na pesquisa.]`
  - `[ADVOGADO: por quanto tempo guardar pedidos de consumidores, pedidos de titulares, denúncias e o
    registro de como foram tratados?]`
  - `[ADVOGADO: como comunicar um incidente de segurança a titulares que o jogo não consegue
    identificar, já que não há conta nem e-mail?]`
- **Por quê:** a política de privacidade precisa responder a cada um desses pontos, e a pesquisa
  não os fechou.

### 2.15 Representante legal no Brasil

- **Hoje:** não se sabe quem vai publicar (`[PREENCHER: pessoa ou empresa, e de que país]`).
- **Pergunta:** `[ADVOGADO: se a conta de desenvolvedor ou a empresa que publica for estrangeira, é
  preciso nomear representante legal no Brasil (Lei 15.211/2025, art. 40)? Com que poderes?]`
- **Por quê:** quem publica como pessoa ou empresa brasileira já responde diretamente. O art. 40
  mira a empresa estrangeira.

### 2.16 Convite ao anúncio e categorias de anúncio

- **Hoje:** o botão do anúncio com recompensa diz só o que o jogador faz e o que ganha, com "Agora
  não" do mesmo peso. Não há contagem regressiva nem "última chance" em oferta nenhuma. As
  categorias proibidas ainda precisam ser bloqueadas na conta de anúncios (item 1.4).
- **Pergunta:** `[ADVOGADO: os textos de convite ao anúncio e das ofertas da loja estão dentro do que
  o Decreto 12.880/2026 (arts. 10 e 31) e o CDC (art. 37, § 2º) permitem? O bloqueio de categorias na
  conta de anúncios basta para o art. 32 do decreto, que a ANPD ainda vai regulamentar?]`
- **Por quê:** o jogo não controla a peça que a rede de anúncios entrega.

### 2.17 Questionários das lojas: duas respostas que dependem de leitura jurídica

- **Pergunta:** `[ADVOGADO: receber a faixa de idade declarada pela loja conta como "verificação de
  idade" (Age Assurance) no questionário da Apple? O PIN conta como "controle dos responsáveis"
  (Parental Controls)?]`
- **Por quê:** as respostas têm de ser verdadeiras, e a pesquisa só confirmou que as perguntas
  existem, não a definição de cada uma.

### 2.18 Textos finais da política e dos termos

- **Hoje:** os dois rascunhos estão em `docs/legal/`, com as perguntas marcadas no próprio texto
  (13 em cada um, na contagem de 09/12/2026). As da política estão nos itens 2.4, 2.7 e 2.14 (a dos
  registros a guardar também na parte 3); as dos termos, nos itens 2.1, 2.9, 2.13 e nesta lista.
- **Pergunta:** `[ADVOGADO: revisar e fechar os dois textos, em especial: forma de aceite sem conta
  (basta mostrar os termos na loja e dentro do jogo, ou é preciso aceite na primeira abertura?);
  aceite e autorização de compras por crianças e adolescentes (as regras do Código Civil não foram
  conferidas na pesquisa); licença de uso e quando ela pode acabar sem tirar do consumidor o que ele
  pagou; limitação de responsabilidade dentro do CDC, inclusive por falhas da loja, do provedor de
  anúncios e do serviço de jogos; prazos e regras de reclamação por defeito do CDC; foro, sem tirar
  do consumidor o foro do próprio domicílio; como avisar mudança dos termos e que versão vale para
  compras antigas; que aviso e que garantias dar a quem comprou se o jogo sair das lojas ou deixar
  de ser atualizado; e o que o dono pode fazer em caso de fraude no ranking sem ferir direitos do
  consumidor.]`
- **Por quê:** nenhum dos dois pode ser publicado sem revisão.

---

## 3. O que precisa de contador

A pesquisa da fase **não tratou de impostos**. Ela só registrou as taxas das lojas. Tudo o que está
abaixo é pergunta para o contador, não resposta.

| O que perguntar | Por quê | Prazo |
| --- | --- | --- |
| **Taxas da App Store no Brasil.** Em 2026 mudaram: comissão de 10% (programa para pequenos desenvolvedores e casos listados pela Apple) ou de 21%, mais uma taxa separada de 5% de processamento quando o pagamento é pela compra da loja. Somando, 15% ou 26% do preço pago. `[PREENCHER: em qual das duas faixas a conta se enquadra]` | A soma é conta de quem pesquisou, a partir da tabela da Apple. A mudança veio do acordo da Apple com o Cade (homologado em 23/12/2025, com vigência de três anos). | Antes de definir os preços. |
| **Taxas do Google Play no Brasil.** `[PREENCHER: taxa de hoje para a conta]` | A pesquisa não leu a taxa atual. O que ela achou: um novo modelo de taxas, anunciado em 04/03/2026, chega ao "resto do mundo" em 30/09/2027. Nos mercados em que já vale, há uma taxa de cobrança separada (hoje 5%). O Brasil cair nessa linha é leitura de quem pesquisou: a página não cita o país. | Antes de definir os preços. Rever perto de 30/09/2027. |
| **Impostos sobre a venda de bens digitais** (premium, itens de visual, pacotes de dinheiro do jogo): quais incidem, quem recolhe (o dono ou a loja) e sobre que base (o preço cheio ou o valor depois da taxa da loja). | A loja cobra do jogador e repassa ao dono. Sem saber o imposto, não dá para fechar o preço. | Antes de definir os preços. |
| **Impostos sobre a receita de anúncios** paga por empresa de fora do Brasil, e como registrar a entrada do dinheiro. | A conta de anúncios paga do exterior. | Antes de ligar `ads`. |
| **Emissão de nota fiscal:** o dono precisa emitir? Para quem: para cada jogador, para a loja, para a rede de anúncios? | Nas vendas pela loja, quem cobra do jogador é a loja. A pesquisa não tratou do assunto. | Antes da primeira venda. |
| **Enquadramento:** publicar como pessoa física ou abrir empresa? Que tipo de empresa, que atividade e que regime de tributação? | Define o CPF ou CNPJ que vai para as lojas, para os termos e para a política (`SUPPORT.taxId`). | Antes de criar as contas de comerciante. |
| **Cadastro de comerciante nas lojas:** que dados e documentos apresentar (CPF ou CNPJ), dados bancários e formulários fiscais de cada conta (Apple, Google Play, conta de anúncios). | O Google Play pede cadastro de comerciante para vender no Brasil. Sem os dados bancários e fiscais as lojas não repassam o dinheiro. | Antes de criar os produtos. |
| **Preço final em reais** de cada um dos 21 produtos, já com taxas e impostos. `[PREENCHER: tabela de preços]` | Os preços do código são só referência. O jogo mostra o preço que a loja informa. | Antes de criar os produtos. |
| **Reembolsos e estornos:** como registrar a venda desfeita e o imposto já recolhido. | O jogo trata todo pedido de reembolso em 7 dias como devido. | Antes da primeira venda. |
| **Registros a guardar** quando quem cobra é a loja, e por quanto tempo. | A política de privacidade precisa dizer por quanto tempo os registros ficam guardados. A pergunta é do contador e do advogado. | Antes de publicar a política. |

---

## 4. Calendário dos prazos que a pesquisa achou

| Quando | O que acontece | O que fazer |
| --- | --- | --- |
| **Já venceu** | 06/07/2026: aceite do contrato atualizado da Apple. 31/08/2026: alvo na API 36 do Android (o projeto já está). 30/09/2026: registro no Play Console ligado à verificação de desenvolvedores. 01/11/2026: fim da extensão da versão 7 da biblioteca de cobrança do Google (o plugin usa a 9.1.0). | Conferir nas duas contas. |
| **Até 11/12/2026** | A versão 0.0.6 da API de sinal de idade do Google passa a responder para todos os usuários. | Testar no Android com uma conta do Brasil. |
| **Janeiro de 2027** | A ANPD prevê começar as ações de fiscalização do ECA Digital. O Google Play passa a devolver o sinal de idade de forma obrigatória no Brasil. | Lançar já com o sinal de idade funcionando e com as respostas do advogado. Reler as páginas da ANPD e das lojas. |
| **30/06/2027** | A biblioteca clássica de anúncios do Google para Android (linha 25.x) é descontinuada. | Planejar a subida para o Capacitor 9 e a biblioteca nova, depois de confirmar que ela está na lista de Famílias. |
| **31/08/2027** | Vence a versão 8 da biblioteca de cobrança do Google. | Nada: o jogo usa a 9.1.0. |
| **30/09/2027** | Novo modelo de taxas do Google Play previsto para o "resto do mundo". | Refazer a conta de preços com o contador. |
| **30/06/2028** | A biblioteca clássica de anúncios é encerrada. | A migração tem de estar feita. |
| **31/08/2028** | Vence a versão 9 da biblioteca de cobrança do Google. | Atualizar o plugin de compras antes disso. |
| **Fim de 2028** | Termina a vigência de três anos do acordo da Apple com o Cade (homologado em 23/12/2025). | Rever as taxas da App Store. |
| **Sem data** | A ANPD ainda vai publicar: o guia definitivo de aferição de idade, os regulamentos de fiscalização e de sanções, o conteúdo mínimo da avaliação de impacto (Decreto 12.880/2026, art. 47) e as regras do art. 32 sobre categorias de anúncio. | Acompanhar a página do ECA Digital da ANPD. |
| **A cada envio às lojas** | As páginas das lojas mudam com frequência (as diretrizes da Apple mudaram em 16/10/2026). | Reler as regras, refazer os formulários e conferir as versões das bibliotecas. |
