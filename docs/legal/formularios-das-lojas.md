# Formulários das lojas: privacidade, classificação etária e público-alvo

> **Aviso.** Este texto é um rascunho de trabalho. Não é aconselhamento jurídico. Precisa de revisão
> por advogado antes de qualquer resposta ser enviada às lojas. A pesquisa que o sustenta foi feita
> em 05/12/2026, nas páginas oficiais da Apple, do Google e do governo brasileiro. O estado do código
> foi conferido em 09/12/2026. As lojas mudam os formulários com frequência: confira cada tela no dia
> de preencher.

Este documento traz as respostas sugeridas para quatro formulários:

1. o rótulo de privacidade da App Store ("App Privacy", também chamado de "Privacy Nutrition Label");
2. a seção "Segurança dos dados" do Google Play;
3. os questionários de classificação etária das duas lojas;
4. o público-alvo no Google Play e a categoria na App Store.

Quem responde é o dono do jogo. As respostas têm de ser verdadeiras no dia do envio (a Apple exige
isso na diretriz 2.3.6). Por isso cada resposta diz de onde veio e o que conferir de novo.

## Como ler as marcas

| Marca | O que quer dizer |
| --- | --- |
| **[ANÚNCIOS]** | A resposta vale quando o aplicativo publicado tem o SDK de anúncios dentro (flag `ads`). |
| **[SERVIÇOS DE JOGOS]** | A resposta vale quando as conquistas e o ranking da loja estão ligados (flag `storeAchievements`). |
| **[TRAVAMENTOS]** | A resposta vale se o relatório de travamentos for ligado. Hoje ele está desligado e não há SDK instalado. |
| **[CONFERIR]** | A pesquisa não fechou o ponto. Confira com o SDK de verdade, na versão que for publicada. |
| **[PREENCHER: ...]** | Depende de decisão ou de dado que só o dono tem. |
| **[ADVOGADO: ...]** | Precisa de validação jurídica. Também está em `docs/fase-9/pendencias.md`. |

As fontes citadas como "Pesquisa Apple", "Pesquisa Google", "Pesquisa Brasil" e "Pesquisa técnica"
são os arquivos de `docs/fase-9/trabalho/pesquisa/` (`apple.txt`, `google.txt`, `brasil.txt`,
`tecnico.txt`, com as citações e os endereços nos arquivos `.json` ao lado).

## 0. O ponto de partida: o que o jogo faz com dados

Tudo o que está abaixo vem do guia de trabalho do repositório, da especificação da Fase 9 e do
código (`src/config/store.ts`, `src/platform`, `src/persistence` e `src/store`).

**Fica só no aparelho (não é coleta, em nenhuma das duas lojas):**

- os saves das carreiras, com o nome do piloto que o jogador inventou. O save também guarda o código
  da transação de cada pacote de dinheiro do jogo aplicado naquela carreira (vai junto se o jogador
  exportar a carreira para um arquivo, o que é escolha dele);
- conquistas, capacete escolhido e Hall da Fama;
- o registro das compras (ids de transação, itens, visual equipado, pontuações do desafio semanal);
- o controle dos responsáveis (o PIN, guardado embaralhado, e as escolhas de compras e de anúncios);
- a resposta ao cartão de consentimento de anúncios;
- os ajustes (texto, daltonismo, movimento, vibração, volumes);
- as denúncias de anúncio feitas dentro do jogo (um registro de quando e de que tipo de anúncio, sem
  nada sobre o anúncio nem sobre quem joga; a tela mostra o contato para o jogador enviar);
- os avisos locais (o jogo não usa notificação enviada por servidor).

**Nem fica guardado:** a faixa de idade que a loja informar (criança, adolescente ou adulto). O jogo
lê a faixa quando precisa e a usa na hora, só para decidir se a compra pede o PIN. Ela não vai para o
save, para os anúncios nem para análise (`src/platform/ageSignal.ts`).

**O jogo não tem:** conta, login próprio, servidor próprio, chat, conteúdo criado por outros
jogadores, localização por GPS, acesso a contatos, fotos, câmera ou microfone.

**O que pode sair do aparelho, e por onde:**

| Recurso | Quem recebe | Quando | Flag |
| --- | --- | --- | --- |
| Compras (premium, visual, pacotes de dinheiro do jogo) | A loja de aplicativos (App Store ou Google Play). O jogo não vê cartão, nome nem e-mail. | Quando o jogador compra ou restaura; toda vez que o jogo abre (consulta os preços e as compras concluídas ou estornadas) e toda vez que volta a ficar visível (consulta as compras), em todo aparelho, com ou sem compra anterior. | `premium`, `shop` |
| Anúncios | O provedor de anúncios (SDK do Google). Sempre em modo não personalizado, com tratamento de público infantojuvenil, sem identificador de publicidade e sem pedido de rastreamento. | Quando um anúncio é preparado ou mostrado. Ver o alerta logo abaixo. | `ads` |
| Conquistas e ranking do desafio semanal | O serviço de jogos da loja (Game Center ou Play Jogos). | Quando o jogador entra no serviço e uma conquista ou pontuação é enviada. | `storeAchievements` |
| Sinal de idade | Ninguém. O jogo só **recebe** a faixa da loja e a usa no aparelho, para proteger. | Na abertura (sem abrir tela nenhuma) e, no iPhone, quando o jogador toca no botão da tela Responsáveis. | (sem flag; só com `STORE_MODE = 'live'`) |
| Relatório de travamentos | O serviço de relatório, se um dia for ligado. | Hoje, nunca. | (desligado) |

**Estado em 09/12/2026.**

- Todas as flags estão desligadas e `STORE_MODE` é `'sandbox'`: nada é cobrado e nenhum anúncio de
  verdade aparece. Nenhum plugin de loja é carregado, nem dentro do aplicativo.
- Os três plugins (compras, anúncios e sinal de idade) já estão nos projetos nativos, com versão fixa
  (`docs/fase-9/plataforma.md`). Nada foi compilado para Android nem para iPhone nesta fase.
- A store da loja e as telas da Loja, dos Responsáveis e de Privacidade e anúncios ainda estão em
  construção (seções 12 e 13 da especificação da fase). Onde este texto fala dessas telas, ele segue
  a especificação.
- As respostas abaixo descrevem o jogo como ele ficará quando as flags forem ligadas. Confira cada uma
  no build que for para a loja.

> **Alerta: o formulário segue o que está dentro do aplicativo, não a flag.** Nas duas lojas,
> "coletar" inclui o que os SDKs embutidos transmitem (Pesquisa Apple, item "Formulário App
> Privacy"; Pesquisa Google, item "Data safety"). A Pesquisa técnica (item B.4) registra que, no
> Android, o SDK nativo de anúncios inicia junto com o aplicativo, mesmo com a flag de anúncios
> desligada. Então: se o aplicativo for publicado com o SDK de anúncios dentro, declare o que o SDK
> coleta, mesmo que a flag `ads` esteja desligada. Só responda "não coleta" se o SDK não estiver no
> aplicativo publicado ou se um teste de rede mostrar que ele não transmite nada. **[CONFERIR]**
>
> O código do jogo só prepara os anúncios depois do aceite no cartão de consentimento e com os
> anúncios liberados pelos responsáveis. Os projetos nativos também pedem ao SDK que só comece a medir
> depois de iniciado (`DELAY_APP_MEASUREMENT_INIT` no Android, `GADDelayAppMeasurementInit` no
> iPhone). Essas duas linhas não vieram da pesquisa: só o teste de rede diz se elas bastam para o SDK
> ficar calado antes do aceite.

> **Ponto de atenção no Android.** O arquivo `android/app/src/main/AndroidManifest.xml` tem
> `android:allowBackup="true"`. Com isso, o backup do próprio Android pode copiar os dados do
> aplicativo (saves, compras do aparelho, PIN embaralhado) para a conta do jogador no Google. A
> pesquisa não tratou disso. **[CONFERIR]** se o dono quer manter o backup e
> **[ADVOGADO: o backup do sistema precisa ser citado na política de privacidade e nos formulários?]**

---

## 1. App Store: rótulo de privacidade (App Privacy)

**Regras do formulário (Pesquisa Apple, item "Formulário App Privacy"):**

- "Coletar" é transmitir o dado para fora do aparelho, de um jeito que o desenvolvedor ou os
  parceiros possam acessá-lo por mais tempo que o necessário para atender ao pedido. Dado
  processado só no aparelho não é coleta.
- O desenvolvedor declara o que ele **e os parceiros (SDKs)** coletam.
- O que a própria Apple coleta (compras pelo sistema da loja, Game Center) não é declarado pelo
  desenvolvedor. Só entra o que o aplicativo tirar desses serviços e mandar para fora do aparelho.
- Dado de pagamento digitado fora do aplicativo, que o desenvolvedor nunca vê, não é coleta.
- O endereço da política de privacidade é obrigatório.

### 1.1 Primeira pergunta: "Você ou seus parceiros coletam dados deste aplicativo?"

| Situação do aplicativo publicado | Resposta sugerida |
| --- | --- |
| Sem SDK de anúncios dentro e sem relatório de travamentos | **Não.** O rótulo fica "Dados não coletados". |
| Só com compras e Game Center **[SERVIÇOS DE JOGOS]** | **Não**, com as condições de 1.2.2 e 1.2.3. **[CONFERIR]** no relatório do Xcode. |
| Com SDK de anúncios **[ANÚNCIOS]** | **Sim.** Preencha a tabela 1.2.1. |
| Com relatório de travamentos **[TRAVAMENTOS]** | **Sim.** Acrescente a linha de 1.2.4. |

### 1.2 Tipo de dado por tipo de dado

A lista de tipos é a do formulário em 05/12/2026 (os nomes em português na tela podem variar). As
respostas vêm separadas por quem coleta: o SDK de anúncios, as compras, o serviço de jogos e o
relatório de travamentos. Para cada tipo marcado "sim", o formulário faz mais três perguntas: a
finalidade, se o dado é vinculado à identidade do usuário (ver 1.3) e se é usado para rastrear (ver
1.4).

#### 1.2.1 SDK de anúncios [ANÚNCIOS]

| Tipo de dado (nome no formulário) | Coletado? | Finalidades a marcar | Vinculado ao usuário? | Usado para rastrear? |
| --- | --- | --- | --- | --- |
| **Location > Coarse Location** | Sim (inclui a localização aproximada tirada do endereço IP) | Third-Party Advertising; Analytics | Não **[CONFERIR]** | Não **[CONFERIR]** |
| **Identifiers > Device ID** | Sim | Third-Party Advertising; Analytics | Não **[CONFERIR]** | Não **[CONFERIR]**. É o ponto mais delicado (ver 1.4). |
| **Usage Data > Product Interaction** | Sim | Third-Party Advertising; Analytics | Não **[CONFERIR]** | Não **[CONFERIR]** |
| **Usage Data > Advertising Data** | Sim | Third-Party Advertising; Analytics | Não **[CONFERIR]** | Não **[CONFERIR]** |
| **Diagnostics > Crash Data** | Sim | Third-Party Advertising; Analytics | Não **[CONFERIR]** | Não **[CONFERIR]** |
| **Diagnostics > Performance Data** | Sim | Third-Party Advertising; Analytics | Não **[CONFERIR]** | Não **[CONFERIR]** |
| **Diagnostics > Other Diagnostic Data** | Não **[CONFERIR]** | | | |

**De onde vêm as linhas marcadas "Sim".** Da página de divulgação de dados do SDK de anúncios do
Google para iOS, lida na versão 13.12.0 (Pesquisa Apple, item "Formulário App Privacy"). A página
diz que o SDK pode coletar dados de travamento, dados de desempenho, Device ID, dados de
publicidade, localização aproximada e outras interações com o produto, para publicidade de
terceiros e análise. As colunas "vinculado" e "rastrear" não vêm dessa página: são a meta do jogo,
que só vale se o relatório do Xcode confirmar (1.3 e 1.4).

**O que conferir de novo [CONFERIR]:**

1. Abra a página de divulgação de dados do SDK **na versão que o aplicativo usa**. O plugin de
   anúncios da linha 8 fixa o SDK do iOS na versão 13.11.0 (Pesquisa técnica, alertas). A página
   lida era a da 13.12.0.
2. No Xcode, gere o relatório de privacidade (Product > Archive > Generate Privacy Report) com o
   SDK de verdade e copie dele os tipos de dado. É o caminho que a pesquisa recomenda para fechar o
   rótulo, porque o relatório junta o que o manifesto de cada SDK declara.
3. Se o SDK subir para a 13.12.0 ou mais nova, desligue a coleta de localização aproximada (vem
   ligada por padrão a partir dessa versão). Mesmo desligada, a localização tirada do IP pode
   continuar valendo: só tire a linha "Coarse Location" se a página do SDK confirmar.
4. Repita a conferência a cada atualização do SDK.

#### 1.2.2 Compras (premium, visual e pacotes de dinheiro do jogo)

Ligar ou desligar as flags `premium` e `shop` não muda o rótulo.

| Tipo de dado | Coletado? | Por quê |
| --- | --- | --- |
| **Financial Info > Payment Info** | Não | O pagamento é feito na folha da loja. O jogo nunca vê os dados. |
| **Purchases > Purchase History** | Não | O jogo lê as compras no aparelho, pelo sistema de compras da loja. Guarda o id de cada transação só no aparelho (e no save, para o pacote de dinheiro), para não entregar a mesma compra duas vezes e para tratar estornos. Nada disso sai do aparelho por ação do jogo. |
| **Identifiers > User ID** | Não | O jogo não tem conta. |

- **De onde vem:** Pesquisa Apple, item "Formulário App Privacy": o que a própria Apple coleta nas
  compras não é declarado pelo desenvolvedor, e dado de pagamento que o aplicativo nunca acessa não
  é coleta. Purchase History só entra se o jogo mandar o histórico para fora do aparelho.
- **[CONFERIR]** no relatório do Xcode que o plugin de compras (`@capgo/native-purchases`) não
  declara coleta própria.

#### 1.2.3 Serviço de jogos (Game Center) [SERVIÇOS DE JOGOS]

| Tipo de dado | Coletado? | Por quê |
| --- | --- | --- |
| **User Content > Gameplay Content** | Não, com a condição abaixo | Com a flag ligada, o jogo envia ao Game Center a pontuação do desafio semanal e o desbloqueio das conquistas. Quem coleta é a Apple. |
| **Identifiers > User ID** | Não, com a condição abaixo | O jogo não guarda nem envia o identificador do jogador. |

- **Condição:** a resposta só é "não" se o jogo não ler o identificador do jogador do Game Center
  nem mandar nada dele para outro lugar.
- **De onde vem:** a regra geral da página do formulário (o que a Apple coleta não é declarado pelo
  desenvolvedor). A pesquisa **não abriu** a documentação da Apple específica do Game Center.
- **[CONFERIR]** o plugin de terceiros que fizer a ponte (ainda não escolhido) no relatório do Xcode.

#### 1.2.4 Relatório de travamentos [TRAVAMENTOS]

Hoje está desligado e não há SDK instalado. Se for ligado:

| Tipo de dado | Coletado? | Finalidade sugerida | Vinculado ao usuário? | Usado para rastrear? |
| --- | --- | --- | --- | --- |
| **Diagnostics > Crash Data** | Sim | App Functionality (corrigir falhas do jogo) **[CONFERIR]** | Não **[CONFERIR]** | Não |

- A pesquisa diz apenas "com a finalidade correspondente". **[CONFERIR]** a definição de cada
  finalidade na página do formulário e o que o SDK escolhido declara: ele pode coletar também dados
  de desempenho e identificador do aparelho.
- O código do jogo já limita o contexto enviado à versão, à tela e ao ponto da carreira, sem o save
  e sem o nome do piloto (`src/monitoring/crashReporting.ts`).
- Se o aplicativo também tiver o SDK de anúncios, o Crash Data fica com as finalidades dos dois.

#### 1.2.5 O que o jogo não coleta em nenhuma situação

| Tipo de dado | Por quê |
| --- | --- |
| **Contact Info** (nome, e-mail, telefone, endereço) | O jogo não pede nenhum. O nome do piloto é inventado e fica no save. |
| **Health & Fitness** | O jogo não acessa. |
| **Financial Info > Credit Info / Other** | O jogo não acessa. |
| **Location > Precise Location** | O jogo não pede localização. |
| **Sensitive Info** | O jogo não pede. |
| **Contacts** | O jogo não acessa. |
| **User Content > Customer Support** | O contato com o suporte é por e-mail, fora do aplicativo. **[CONFERIR]** se a tela de contato vai abrir o aplicativo de e-mail (continua fora) ou ter formulário próprio (aí muda). |
| **User Content** (fotos, vídeos, áudio, mensagens, outros) | O jogo não tem chat nem conteúdo de outros jogadores. |
| **Browsing History**, **Search History** | O jogo não acessa. |
| **Usage Data > Other Usage Data** | O jogo não tem análise própria. |
| **Surroundings**, **Body**, **Other Data** | O jogo não acessa. |

**Nota sobre o sinal de idade.** A faixa de idade que a loja informar é lida e usada só no
aparelho, para proteger (as compras pedem o PIN de um responsável enquanto a faixa não for de
adulto). Não é guardada e não vai para o save, para os anúncios nem para análise. Não é coleta.

### 1.3 "Este dado é vinculado à identidade do usuário?"

**Sugestão: "Não vinculado", se o relatório do Xcode confirmar. [CONFERIR]**

- O jogo não tem conta e não junta esses dados a nome, e-mail ou qualquer identidade.
- Mas quem coleta é o SDK de anúncios, e vale o que o manifesto de privacidade dele declara.
- A pesquisa **não abriu** esse manifesto. Não há fonte oficial conferida para esta resposta.
- Se o relatório do Xcode marcar algum tipo como vinculado, declare como vinculado. Declarar a
  mais é melhor que declarar a menos.

### 1.4 "Este dado é usado para rastrear o usuário?"

**Meta: "Não". Resposta ainda em aberto. [CONFERIR]**

- Para a Apple, "rastrear" é ligar dados do aplicativo a dados de outras empresas para publicidade
  direcionada ou medição de publicidade, ou repassá-los a corretores de dados.
- O jogo não rastreia: anúncio sempre não personalizado, tratamento de público infantil, sem
  identificador de publicidade, sem pedido de rastreamento (`AD_PRIVACY`, em `src/config/store.ts`).
  O `Info.plist` não tem a chave `NSUserTrackingUsageDescription`, e o manifesto de privacidade do
  aplicativo declara `NSPrivacyTracking = false`.
- Mas a Apple dá como exemplo de rastreamento o SDK de terceiros que combina dados entre
  aplicativos, **mesmo que o desenvolvedor não use essa função**.
- A pesquisa não conseguiu confirmar em fonte oficial se, com o SDK em modo infantil e não
  personalizado, a resposta pode ser "não". Há relatos não oficiais de que o manifesto do SDK
  declara o Device ID como usado para rastrear.

**O que fazer antes de responder:**

1. Gerar o relatório de privacidade do Xcode com o SDK de verdade.
2. Se o relatório **não** indicar rastreamento: responder "não" em todos os tipos.
3. Se indicar: ou mudar a configuração ou o SDK até não indicar, ou declarar o rastreamento e usar
   o pedido de permissão do sistema. A segunda saída contraria a regra 2 da fase (nada de
   rastreamento, para todos os jogadores) e a lei (Lei 15.211/2025, arts. 22 e 26). Para este jogo,
   o caminho é chegar a "não rastreia" de verdade.

### 1.5 Como o rótulo deve aparecer na loja

| Situação | Rótulo esperado |
| --- | --- |
| Sem anúncios e sem travamentos | "Dados não coletados" |
| Só com compras e **[SERVIÇOS DE JOGOS]** | "Dados não coletados" **[CONFERIR]** |
| **[ANÚNCIOS]** | "Dados não vinculados a você": Localização (aproximada), Identificadores, Dados de uso, Diagnóstico. Nenhum "Dados usados para rastrear você". **[CONFERIR]** |
| **[ANÚNCIOS]** + **[TRAVAMENTOS]** | O mesmo, com a finalidade do relatório de travamentos somada em Diagnóstico. |

### 1.6 Textos para os campos livres

**Endereço da política de privacidade:** `[PREENCHER: endereço público da política, o mesmo de SUPPORT.privacyUrl]`

**Resumo de privacidade para a descrição da loja (sugestão):**

> O jogo funciona sem conta e sem cadastro. As carreiras, as conquistas e as compras ficam
> guardadas no seu aparelho. Os anúncios não são personalizados: o jogo não monta perfil de quem
> joga e não usa identificador de publicidade. As compras são feitas pela loja de aplicativos. O
> jogo não tem caixas de recompensa nem item pago com resultado aleatório: tudo o que se compra
> mostra antes exatamente o que entrega. Em Ajustes ficam o controle dos responsáveis (com PIN) e
> a página de privacidade e anúncios.

Tire a frase dos anúncios se o aplicativo for publicado sem eles.

**Notas para a equipe de revisão (sugestão):**

> Compras: só pelo sistema de compras da loja. Há um botão "Restaurar compras" na Loja e em
> Ajustes, sem login. O dinheiro do jogo comprado não expira. Não há caixas de recompensa: nenhum
> produto tem resultado aleatório. Anúncios: não personalizados para todos os jogadores, com
> tratamento de público infantil e classificação máxima de conteúdo livre. O aplicativo não pede
> permissão de rastreamento porque não rastreia. Nenhum anúncio aparece antes de o jogador aceitar
> num cartão próprio. O anúncio com recompensa só começa por escolha do jogador, com a recompensa
> escrita antes. O anúncio entre temporadas aparece depois do resumo do ano, nunca ao abrir o jogo
> nem durante a corrida, e não aparece para quem tem a versão completa. "Denunciar anúncio" fica em
> [PREENCHER: onde a opção fica no build final]. Controle dos responsáveis: Ajustes > Responsáveis
> (PIN que bloqueia compras e anúncios).

Antes de colar, confira cada frase no build que vai para a revisão: as telas citadas ainda estão em
construção (ver o estado na seção 0). O anúncio de verdade vem no formato da rede de anúncios; o
jogo não desenha a peça nem o botão de fechar dela.

---

## 2. Google Play: seção "Segurança dos dados"

**Regras do formulário (Pesquisa Google, itens "User Data" e "Data safety"):**

- O formulário é obrigatório para todo aplicativo, mesmo o que não coleta nada.
- "Coletar" é transmitir o dado para fora do aparelho. Isso inclui o que as bibliotecas e os SDKs
  transmitem, para o desenvolvedor ou para terceiros. O que é processado só no aparelho não entra.
- Dado de pagamento tratado pelo sistema de cobrança do Google Play não precisa ser declarado, se
  o aplicativo nunca o acessa. O histórico de compras só entra se o jogo o enviar para fora.
- O desenvolvedor responde pelo que os SDKs embutidos fazem.
- **Ressalva da própria pesquisa:** a ligação entre o que cada SDK coleta e as caixas do
  formulário é leitura de quem pesquisou. O Google não publica uma resposta pronta por aplicativo.

### 2.1 Perguntas gerais

| Pergunta | Resposta sugerida | De onde vem / o que conferir |
| --- | --- | --- |
| O aplicativo coleta ou compartilha algum dos tipos de dado exigidos? | **Sim [ANÚNCIOS]** ou **[SERVIÇOS DE JOGOS]**. **Não**, se o aplicativo for publicado sem os dois e sem relatório de travamentos. | Ver o alerta da seção 0. |
| Os dados são criptografados em trânsito? | **Sim.** | A página de divulgação do SDK de anúncios (versão 25.5.0) informa criptografia em trânsito. O jogo em si não transmite nada. **[CONFERIR]** na versão usada (a linha 8 do plugin fixa a 25.4.x). A pesquisa não leu essa informação na página do serviço de jogos: **[CONFERIR]** lá também, se **[SERVIÇOS DE JOGOS]** estiver ligado. |
| O aplicativo permite criar conta? | **Não.** | O jogo não tem conta. A regra de exclusão de conta só vale para quem permite criar conta dentro do aplicativo. A entrada no Play Jogos é conta do Google, não conta criada no jogo (leitura da pesquisa). |
| Como o usuário pede a exclusão dos dados? | O jogo não guarda dados em servidor. O jogador apaga os saves dentro do jogo e apaga todo o resto limpando os dados do aplicativo ou desinstalando. Os dados dos SDKs são tratados pelo Google. | Pesquisa Google, item "Data safety". **[CONFERIR]** a redação da pergunta na tela e se ela pede um endereço. Se pedir, use o da política de privacidade, com a explicação de como apagar. |
| Compromisso com a política de Famílias | **Marcar**, se uma faixa infantil for declarada no público-alvo (seção 4). | Pesquisa Google, item "Data safety". |
| Política de privacidade | `[PREENCHER: endereço público]`. Tem de ser página pública, sem bloqueio por região, e **não pode ser PDF**. Também precisa de link ou texto dentro do jogo (está em Ajustes > Privacidade e anúncios). | Pesquisa Google, item "User Data". |

### 2.2 Tipo de dado por tipo de dado

Os nomes abaixo são os que a pesquisa usou. Confira o nome exato de cada caixa na tela.

**Coletados pelo SDK de anúncios [ANÚNCIOS]**

| Tipo de dado | Coletado | Compartilhado | Finalidades | Opcional ou obrigatório |
| --- | --- | --- | --- | --- |
| Localização aproximada (estimada pelo endereço IP) | Sim | Sim | Publicidade ou marketing; Análise; Prevenção de fraude, segurança e conformidade | Obrigatório **[CONFERIR]** |
| Interações com o app (abertura, toques, visualizações de vídeo) | Sim | Sim | As mesmas três | Obrigatório **[CONFERIR]** |
| Registros de falhas | Sim | Sim | As mesmas três | Obrigatório **[CONFERIR]** |
| Diagnósticos (tempo de abertura, travamentos, energia) | Sim | Sim | As mesmas três | Obrigatório **[CONFERIR]** |
| IDs do aparelho ou outros | Sim | Sim | As mesmas três | Obrigatório **[CONFERIR]** |

- **De onde vem:** página de divulgação de dados do SDK de anúncios do Google para Android, lida
  na versão 25.5.0. Ela diz que o SDK "coleta e compartilha automaticamente" esses dados, para
  publicidade, análise e prevenção de fraude (Pesquisa Google, item "Data safety").
- **Por que "IDs do aparelho" continua "sim" sem o ID de publicidade:** o jogo remove a permissão
  `com.google.android.gms.permission.AD_ID`, então o ID de publicidade não é transmitido. Mas o
  SDK usa outros identificadores (a página cita o "app set ID").
- **Por que "obrigatório" e não "opcional":** no jogo, quem não quer anúncio pode recusar no
  cartão de consentimento, os responsáveis podem bloquear os anúncios e o premium tira o anúncio
  entre temporadas. Isso sugere "opcional". Mas a Pesquisa técnica registra que o SDK nativo
  inicia junto com o aplicativo no Android. Só marque "opcional" depois de um teste de rede
  mostrar que, com o consentimento recusado, o SDK não transmite nada. Até lá, "obrigatório" é a
  resposta que não promete mais do que o jogo entrega.

**Compras (premium, visual e pacotes de dinheiro do jogo)**

Ligar ou desligar as flags `premium` e `shop` não muda este formulário.

| Tipo de dado | Coletado | Compartilhado | Por quê |
| --- | --- | --- | --- |
| Informações financeiras: dados de pagamento | Não | Não | A cobrança é do Google Play, que coleta direto do usuário. O jogo nunca vê. |
| Informações financeiras: histórico de compras | Não | Não | O jogo consulta as compras no aparelho, pela biblioteca de cobrança, e guarda os ids de transação só no aparelho (e no save, para o pacote de dinheiro). Não envia a lugar nenhum. |

- **De onde vem:** Pesquisa Google, item "Data safety": dado de pagamento tratado pelo sistema de
  cobrança do Google Play não precisa ser declarado se o aplicativo nunca o acessa; o histórico de
  compras só entra se o jogo o enviar para fora do aparelho, o que não acontece.
- **[CONFERIR]** se o plugin de compras (`@capgo/native-purchases`) transmite algo por conta própria.
  O mesmo vale para o plugin do sinal de idade (`@capawesome/capacitor-age-signals`).

**Serviço de jogos (Play Jogos) [SERVIÇOS DE JOGOS]**

| Tipo de dado | Coletado | Compartilhado | Finalidade | Opcional ou obrigatório |
| --- | --- | --- | --- | --- |
| Identificadores do jogador (apelido e avatar do Play Jogos) | Sim | **[CONFERIR]** | Funcionalidade do app | Opcional, se a entrada depender de o jogador aceitar. **[CONFERIR]** como o plugin faz a entrada. |
| Ações no jogo (conquistas, pontuações do desafio semanal) | Sim | **[CONFERIR]** | Funcionalidade do app | O mesmo. |

- **De onde vem:** página de coleta de dados do Play Games Services. Ela diz que o serviço coleta
  automaticamente a identidade do jogador, análise e diagnóstico e, conforme o uso, conquistas e
  pontuações (Pesquisa Google, item "Data safety").

**Relatório de travamentos [TRAVAMENTOS]**

| Tipo de dado | Coletado | Compartilhado | Finalidade | Opcional ou obrigatório |
| --- | --- | --- | --- | --- |
| Registros de falhas | Sim | **[CONFERIR]** conforme o serviço | Análise (corrigir falhas) | **[PREENCHER: o jogo vai pedir aceite ou só avisar?]** |

**Não coletados, em qualquer situação**

| Tipo de dado | Por quê |
| --- | --- |
| Nome, e-mail, endereço, telefone, outros dados pessoais | O jogo não pede. O nome do piloto é inventado e fica no save. |
| Dados de pagamento e histórico de compras | Ver a tabela de compras acima. |
| Localização precisa | O jogo não pede a permissão. |
| Mensagens, fotos, vídeos, áudio, arquivos, agenda, contatos | O jogo não acessa. |
| Saúde, navegação na web, apps instalados | O jogo não acessa. |
| Faixa de idade vinda da loja | É lida no aparelho, usada na hora para proteger e não é guardada. Os termos da API do Google proíbem usar o sinal para publicidade, marketing, perfil ou análise. |
| Denúncias de anúncio, PIN, escolhas dos responsáveis, aceite de anúncios, saves | Ficam só no aparelho. Nada disso é transmitido. |

### 2.3 Outras declarações do Play Console ligadas a este tema

| Declaração | Resposta sugerida | De onde vem / o que conferir |
| --- | --- | --- |
| ID de publicidade | **O aplicativo não usa.** | Pesquisa Google, item "AD_ID"; Pesquisa técnica, item B.6. **[CONFERIR]** no manifesto final gerado pelo build que a permissão `AD_ID` sumiu. A resposta tem de bater com o manifesto. |
| O aplicativo contém anúncios? | **Sim [ANÚNCIOS].** | A pesquisa não leu a tela dessa declaração. **[CONFERIR]** no Console. |
| Sinal de idade (API do Google Play) | O jogo recebe a faixa e a usa só para adequar a experiência (as compras pedem o PIN enquanto a faixa não for de adulto). | Pesquisa Google, item "Sinal de idade". O plugin já está no projeto, mas só é chamado com `STORE_MODE = 'live'`. A biblioteca do Google ainda é beta (0.0.6) e a pesquisa não confirmou que ela já responde para contas do Brasil. **[CONFERIR]** se o Console pede alguma declaração sobre o uso da API (a pesquisa não leu essa tela). Ver `docs/fase-9/pendencias.md`. |

**O que conferir de novo no Android [CONFERIR]:**

1. A página de divulgação de dados do SDK de anúncios na versão embutida (linha 25.4.x no plugin
   da linha 8).
2. No Google Play SDK Index, o status de Famílias da versão exata do SDK.
3. O manifesto final do build: sem `AD_ID`.
4. Um teste de rede com o consentimento recusado, com os anúncios bloqueados pelos responsáveis e
   com o premium: o que o SDK transmite em cada caso?
5. Refazer o formulário sempre que um SDK entrar ou sair.

---

## 3. Questionários de classificação etária

Responda com o que o jogo faz no dia do envio. Um erro aqui tira o jogo do alcance do público: na
App Store do Brasil, declarar caixas de recompensa leva o aplicativo a 18+, e aplicativos 18+ ficam
bloqueados para quem não é adulto confirmado (Pesquisa Apple, item 8b; Pesquisa Brasil, alertas).

### 3.1 As cinco respostas centrais (valem para as duas lojas)

| Pergunta | Resposta | Por quê | De onde vem | Muda com flag? |
| --- | --- | --- | --- | --- |
| Compras dentro do jogo | **Sim** | Premium "Dinastia", itens de visual e pacotes de dinheiro do jogo, pagos com dinheiro de verdade pela loja. | Especificação, seções 1 e 15. | **Sim.** Com `premium` e `shop` desligadas, não há nada à venda: responda "não" e refaça o questionário quando ligar. |
| Anúncios | **Sim [ANÚNCIOS]** | Anúncio com recompensa (por escolha do jogador) e um anúncio curto entre temporadas para quem não tem o premium. | Especificação, regras 10 e 11. | **Sim.** Com `ads` desligada e sem o SDK no aplicativo: "não". |
| Caixas de recompensa (loot boxes), itens aleatórios pagos | **Não** | O jogo não tem caixas de recompensa nem item pago com resultado aleatório. Tudo o que se compra mostra antes exatamente o que entrega. `tests/storeConfig.test.ts` falha se um produto com sorteio aparecer. | Especificação, regra 1; Lei 15.211/2025, art. 20 e art. 2º, IV. | Não. Ver os dois pontos em aberto logo abaixo. |
| Controles dos responsáveis | **Sim** | Ajustes > Responsáveis: PIN, bloqueio de compras, bloqueio de anúncios. As compras nascem restritas enquanto a idade não for de adulto. | Especificação, regra 3 e seção 10. | Não. **[CONFERIR]** a definição de "Parental Controls" na página de valores e definições de classificação da Apple: a pesquisa só confirmou que a pergunta existe. |
| Verificação de idade ("Age Assurance") | **Não, por enquanto. [CONFERIR]** | O jogo não verifica idade por conta própria (sem documento, sem data de nascimento, sem autodeclaração). Ele **recebe** a faixa de idade da loja: o plugin já está no projeto, mas no iPhone ainda falta a permissão especial da Apple, e o recurso só existe do iOS 26 em diante. | Pesquisa Apple, item "Sinal de idade", ponto 7: responder "de acordo com o que for implementado". | **Pode mudar quando o sinal de idade funcionar de verdade** (permissão da Apple concedida e testada). Aí reveja a resposta com a definição da Apple em mãos. **[ADVOGADO: receber a faixa declarada pela loja conta como "verificação de idade" para o questionário?]** |

**Dois pontos em aberto sobre a resposta "não há caixas de recompensa" [ADVOGADO]:**

1. **Nascimentos a mais no premium.** O premium deixa ver mais 7 nascimentos da mesma carreira e
   escolher qualquer um deles. O jogo trata isso como escolha, não como venda de sorte. Mas o
   comprador não conhece os nascimentos antes de comprar.
   **[ADVOGADO: isso cabe fora da definição de caixa de recompensa do art. 2º, IV, da Lei 15.211/2025?]**
2. **Dinheiro do jogo comprado e eventos com sorteio.** Os pacotes vendem dinheiro do jogo. Há
   eventos da carreira em que uma escolha custa dinheiro do jogo e o desfecho é sorteado. Para o
   MJSP (Nota Técnica 55/2026), gastar moeda comprada num sorteio é pagamento indireto.
   **[ADVOGADO: esses eventos mudam a resposta do questionário? É preciso separar o dinheiro comprado ou mudar os eventos?]**

A revisão de lance (nova tentativa de um lance da corrida) só vem de anúncio assistido, nunca de
item pago, e o premium não a recebe sem anúncio. A lei fala em pagamento. Mesmo assim o ponto está
na lista do advogado, em `docs/fase-9/pendencias.md`.

### 3.2 App Store Connect: questionário de classificação

O sistema da Apple hoje é 4+, 9+, 13+, 16+, 18+. A vitrine do Brasil usa a tabela AL, A6, A10, A12,
A14, A16, A18 (Pesquisa Apple, item 8b).

| Pergunta do questionário | Resposta sugerida | Observação |
| --- | --- | --- |
| Loot Boxes | Não | Ver 3.1. |
| Advertising | Sim **[ANÚNCIOS]** | Na tabela brasileira da Apple, publicidade aparece na faixa **A12**. |
| Parental Controls | Sim | Ver 3.1. **[CONFERIR]** a definição. |
| Age Assurance | Não, por enquanto | Ver 3.1. |
| Mensagens e chat | Não | O jogo não tem chat nem conteúdo de outros jogadores. |
| Conteúdo gerado por usuários | Não | |
| Acesso livre à internet | Não | |
| Jogos de azar e apostas, reais ou simulados | Não | O jogo não tem aposta nem cassino. A palavra "aposta" só aparece em sentido figurado em textos de corrida. |
| Violência | `[PREENCHER: o dono confere]` | O jogo tem acidentes de corrida com lesão e a possibilidade de acidente fatal do piloto, contados em texto, sem imagem de ferimento. Responda no nível que descreve isso. |
| Álcool, tabaco, drogas | `[PREENCHER: o dono confere]` | Não há tabaco nem drogas nos textos. Há menção a champanhe no pódio e patrocinadores inventados do setor de bebidas. Responda no nível que descreve isso. |
| Temas adultos, conteúdo sexual, nudez | `[PREENCHER: o dono confere]` | Os eventos de vida pessoal falam de namoro e família, em texto, sem conteúdo sexual. |
| Linguagem imprópria | `[PREENCHER: o dono confere]` | Conferir os textos de `src/data/events`. |

As linhas de conteúdo vêm de uma busca rápida nos textos do jogo, não de uma leitura completa. O
dono precisa conferir antes de responder. As perguntas exatas do questionário também devem ser
lidas na tela: a pesquisa confirmou as de Loot Boxes, Advertising, Parental Controls e Age
Assurance, não a lista inteira.

Depois de responder, **confira a classificação que o App Store Connect calcula** para o Brasil
antes de escrever os textos da loja e os termos.

### 3.3 Google Play: questionário de classificação (IARC)

| Pergunta | Resposta sugerida | Observação |
| --- | --- | --- |
| O jogo permite comprar bens digitais? | Sim | Com dinheiro de verdade, pela cobrança do Google Play. |
| O jogo tem itens aleatórios pagos (caixas de recompensa)? | Não | Ver 3.1. O Google avisa que pode ser preciso **refazer** o questionário para receber a classificação brasileira atualizada. |
| Os jogadores conversam ou trocam conteúdo entre si? | Não | |
| O jogo compartilha a localização do jogador com outros? | Não | |
| Apostas ou jogo de azar | Não | |
| Violência, linguagem, drogas, sexo | `[PREENCHER: o dono confere]` | Os mesmos pontos da tabela 3.2. |

A pesquisa não leu a lista de perguntas do questionário IARC. Os nomes acima são o sentido de cada
pergunta: leia a redação na tela. Os anúncios são declarados no Play Console em outra tela (ver 2.3).

### 3.4 O que esperar da classificação indicativa no Brasil

- **Norma:** Portaria MJSP nº 1.048/2025. Ela revogou a Portaria 502/2021. Jogo distribuído só em
  meio digital não pede classificação prévia ao Ministério, desde que seja autoclassificado pelo
  sistema IARC, que é o questionário das lojas (art. 45). Não pode ser vendido sem classificação
  (art. 44, § 3º).
- **Eixo novo:** desde 17/03/2026 a classificação pesa a "interatividade": compras, anúncios e
  mecanismos que prendem o jogador (art. 52).
- **Tendências do Guia Prático do MJSP:** publicidade dentro do aplicativo, **12 anos**; compras
  com dinheiro, **14 anos**; mecanismos de engajamento contínuo, **16 anos**; itens virtuais
  aleatórios pagos, **18 anos**.
- **O que esperar para este jogo:** faixa de **12 ou 14 anos**, com os descritores de **compras
  on-line** e **publicidade**. Na tabela brasileira da Apple, publicidade já põe o aplicativo em
  A12. São tendências: a faixa final sai do questionário. O jogo provavelmente **não sai como livre**.
- **O que evita os 16 anos:** nada de aviso insistente, oferta por tempo limitado ou prêmio por
  abrir o jogo. O jogo já segue isso (regras da fase e do projeto).
  **[ADVOGADO: o desafio semanal e os avisos locais podem ser lidos como "mecanismo de engajamento contínuo"?]**
- **Depois que a faixa sair:**
  - gravar a faixa em `SUPPORT.ageRating` (`src/config/store.ts`), hoje vazia;
  - mostrar o símbolo da faixa e os descritores na abertura do jogo (Lei 15.211/2025, art. 8º, V;
    Portaria 1.048/2025, art. 44, § 5º);
  - informar a classificação nos Termos de Uso, em português (Decreto 12.880/2026, art. 12, § 4º);
  - usar a mesma faixa na comunicação e na página da loja.
- **Ressalva de fonte:** o texto da portaria foi lido numa base de legislação de outra agência
  federal, porque o arquivo do Ministério não abriu. Confira no texto oficial.

### 3.5 Verificação de idade: o que dizer se alguém perguntar

- O jogo **não tem caixas de recompensa**. Por isso fica dispensado da verificação de idade que o
  Decreto 12.880/2026 (art. 23) exige de quem tem essa funcionalidade.
- A dispensa não é geral. O jogo ainda precisa receber o sinal de idade das lojas (Lei
  15.211/2025, art. 14) e dar experiência adequada à idade.
- O jogo não pede data de nascimento e não usa autodeclaração para liberar nada.
- Sem sinal, com recusa ou com sinais diferentes entre si, vale o tratamento mais protetivo: as
  compras pedem o PIN de um responsável.
- **[ADVOGADO: o sinal de idade da loja basta para cumprir o art. 14 da Lei 15.211/2025?]** A
  Apple diz que o desenvolvedor continua responsável.

---

## 4. Público-alvo e categoria

### 4.1 Google Play: "Público-alvo e conteúdo"

As faixas do formulário são: até 5, 6 a 8, 9 a 12, 13 a 15, 16 a 17 e 18 ou mais. Incluir qualquer
faixa infantil aciona a política de Famílias (Pesquisa Google, item "Famílias: compras e Target
audience").

**O que a pesquisa recomenda:** declarar o público com honestidade, como **público misto que
inclui a faixa infantil que o jogo de fato atrai**, e cumprir a política de Famílias para todos.

- Por quê: o piloto começa criança, no kart. Declarar só 13 anos ou mais arrisca rejeição (o
  Google pode discordar do público declarado quando as imagens têm personagens jovens) e não livra
  o jogo do ECA Digital, que vale para jogo de "acesso provável" por menores.
- O jogo já foi desenhado para isso: todo pedido de anúncio é tratado como público infantil, para
  todos os jogadores. Assim não é preciso tela de idade só para os anúncios.

**Faixas a marcar:** `[PREENCHER: decisão do dono]`. Duas saídas possíveis:

| Opção | O que marca | Consequência |
| --- | --- | --- |
| A (a da pesquisa) | 9 a 12, 13 a 15, 16 a 17 e 18 ou mais | Política de Famílias vale. O Google Play reconfirma o usuário antes de qualquer compra em jogos feitos para até 12 anos. |
| B | Só 13 a 15, 16 a 17 e 18 ou mais | Risco de rejeição se a ficha da loja mostrar personagens jovens. O ECA Digital continua valendo. |

**Dúvida que a pesquisa não resolve.** A classificação indicativa esperada é de 12 ou 14 anos.
Marcar a faixa "9 a 12" ao lado de uma classificação de 14 anos pode parecer contraditório.
**[ADVOGADO: que faixas declarar no público-alvo, dada a classificação indicativa esperada?]**

**Se a opção A for a escolhida, a política de Famílias exige (o jogo já segue):**

- só SDK de anúncios da lista autocertificada de Famílias. O SDK clássico de anúncios do Google
  está na lista a partir da versão 19.0.0. **[CONFERIR]** o status da versão exata no SDK Index. O
  SDK novo ("Next-Gen") **não** apareceu na lista: não migrar sem confirmar;
- nada de anúncio por interesse nem remarketing; nada de ID de publicidade;
- anúncio com recompensa que pode ser fechado depois de 5 segundos. **[CONFERIR]** com anúncios de verdade;
- nenhum anúncio de tela cheia ao abrir o jogo; no máximo um anúncio por tela;
- nenhuma tática de choque ou de pressão emocional para ver anúncio ou comprar;
- dinheiro do jogo sempre separado do dinheiro de verdade na tela de compra;
- as artes da ficha da loja coerentes com a faixa declarada.

Se o formulário perguntar se o jogo pode atrair crianças mesmo sem ser feito para elas, a resposta
honesta é **sim**. A pesquisa não leu essa tela. **[CONFERIR]**

### 4.2 App Store: o que NÃO marcar

- **Não** marcar "Made for Kids" nem pôr o jogo na categoria infantil (Kids).
- **Não** usar "para crianças" ou expressões parecidas no nome, no subtítulo, no ícone, nas
  capturas de tela ou na descrição (diretrizes 2.3.8 e 5.1.4).
- Por quê: na categoria infantil, publicidade e análise de terceiros são vedadas como regra. E a
  diretriz 5.1.4 diz que aplicativo voltado principalmente a crianças, mesmo fora da categoria, não
  deve ter publicidade de terceiros.
- **Posicionamento:** jogo de gestão e carreira no automobilismo, para público geral e adolescente.
- **Categoria:** Jogos. Subcategorias: `[PREENCHER: decisão do dono]`.
- **Onde vender:** se o lançamento for só no Brasil, restringir a disponibilidade à vitrine
  brasileira. Isso evita regras de outros países que a pesquisa não conferiu. `[PREENCHER: países]`

Nada disso muda o tratamento dos anúncios: eles continuam não personalizados para todos, porque a
lei brasileira presume que menores acessam jogos eletrônicos (guia da ANPD de 28/10/2026) e
declarar que o jogo é "para adultos" não afasta a lei.

---

## 5. Resumo: o que muda quando cada flag é ligada

| Flag ou recurso | Rótulo da App Store | Segurança dos dados (Google Play) | Classificação etária |
| --- | --- | --- | --- |
| `premium`, `shop` | Nada muda (a compra é da loja). | Nada muda. | "Compras dentro do jogo": sim. Descritor de compras on-line no Brasil. |
| `ads` (SDK de anúncios no aplicativo) | Passa de "Dados não coletados" para a tabela 1.2.1. Pergunta de rastreamento em aberto. | Tabela 2.2 de anúncios. Declaração "contém anúncios". | "Anúncios": sim. A12 na tabela brasileira da Apple; tendência de 12 anos. |
| `storeAchievements` (conquistas e ranking da loja) | Nada a declarar, se o jogo não tirar o identificador do jogador do aparelho (1.2.3). **[CONFERIR]** | Identificadores do jogador e ações no jogo, finalidade "Funcionalidade do app". | Nada muda. |
| Relatório de travamentos | Diagnostics > Crash Data (1.2.4). | Registros de falhas. | Nada muda. |
| Sinal de idade (quando a permissão da Apple sair e a biblioteca do Google responder) | Nada a declarar (é usado no aparelho e não é guardado). | Nada a declarar. **[CONFERIR]** se o Console pede declaração do uso da API. | Rever a pergunta "Age Assurance". |

Regra prática: **toda vez que uma flag mudar ou um SDK entrar, sair ou subir de versão, refaça os
dois formulários de privacidade e releia o questionário de classificação.**

## 6. Lista única do que conferir com o SDK de verdade

1. Relatório de privacidade do Xcode: tipos de dado, "vinculado" e "rastreamento".
2. Página de divulgação de dados do SDK de anúncios, para iOS e para Android, na versão usada.
3. Manifesto de privacidade do aplicativo (`ios/App/App/PrivacyInfo.xcprivacy`): sem rastreamento,
   com os motivos de uso de `UserDefaults` e de data de arquivo, e batendo com o rótulo.
4. Manifesto final do Android: sem a permissão `AD_ID`.
5. Status de Famílias do SDK de anúncios no Google Play SDK Index.
6. Padrões do SDK de anúncios que precisam ser desligados no iPhone: anúncios personalizados (vêm
   ligados), localização aproximada (ligada por padrão a partir da 13.12.0) e identificador próprio
   do editor (ligado por padrão).
7. Teste de rede: o que sai do aparelho com as flags desligadas, com o consentimento recusado, com
   os anúncios bloqueados pelos responsáveis e com o premium.
8. Anúncio com recompensa de verdade: dá para fechar depois de 5 segundos?
9. Plugin de compras, plugin do sinal de idade e plugin dos serviços de jogos (quando for
   escolhido): algum deles declara coleta própria?
10. Classificação calculada pelas duas lojas para o Brasil, depois dos questionários.
11. As linhas que atrasam a medição do SDK de anúncios (`DELAY_APP_MEASUREMENT_INIT` e
    `GADDelayAppMeasurementInit`): o SDK fica calado até o jogo iniciá-lo? Elas não vieram da pesquisa.
12. As telas da Loja, dos Responsáveis e de Privacidade e anúncios, quando estiverem prontas: cada
    frase das notas para a revisão da Apple (1.6) e do resumo de privacidade bate com elas?

## 7. Onde a pesquisa não sustentou uma resposta

- Se o rótulo da App Store pode dizer "não rastreia" com o SDK de anúncios em modo infantil.
- O que o manifesto de privacidade do SDK de anúncios declara como "vinculado ao usuário".
- A documentação da Apple específica sobre dados do Game Center.
- As definições das perguntas "Parental Controls" e "Age Assurance" do questionário da Apple.
- A lista completa de perguntas dos questionários de classificação das duas lojas.
- A tela "contém anúncios" e a pergunta sobre atrair crianças no Play Console.
- Se "opcional" pode ser marcado para os dados do SDK de anúncios no Google Play.
- Como os formulários tratam o backup do sistema Android (`allowBackup`).
- O formato da pergunta de exclusão de dados no Google Play.
- Se o SDK de anúncios transmite algo antes de o jogo iniciá-lo, já que no Android ele começa junto
  com o aplicativo.
- O que o plugin do sinal de idade e o plugin de compras transmitem por conta própria.
- Se o Play Console pede declaração sobre o uso da API de sinal de idade.
- Se a criptografia em trânsito vale também para o serviço de jogos do Google.

## 8. Fontes principais (lidas em 05/12/2026)

- Apple, detalhes de privacidade do aplicativo: `https://developer.apple.com/app-store/app-privacy-details/`
- Apple, privacidade e uso de dados: `https://developer.apple.com/app-store/user-privacy-and-data-use/`
- Apple, relatório e manifesto de privacidade: `https://developer.apple.com/documentation/bundleresources/describing-data-use-in-privacy-manifests`
- Apple, valores e definições de classificação etária: `https://developer.apple.com/help/app-store-connect/reference/app-information/age-ratings-values-and-definitions`
- Apple, aviso sobre o Brasil (classificação e sinal de idade): `https://developer.apple.com/news/?id=f5zj08ey`
- Apple, diretrizes de revisão: `https://developer.apple.com/app-store/review/guidelines/`
- Google, divulgação de dados do SDK de anúncios (iOS): `https://developers.google.com/admob/ios/privacy/data-disclosure`
- Google, divulgação de dados do SDK de anúncios (Android): `https://developers.google.com/admob/android/privacy/play-data-disclosure`
- Google Play, seção Segurança dos dados: `https://support.google.com/googleplay/android-developer/answer/10787469?hl=en`
- Google Play, política de dados do usuário: `https://support.google.com/googleplay/android-developer/answer/10144311?hl=en`
- Google Play, política de Famílias: `https://support.google.com/googleplay/android-developer/answer/9893335?hl=en`
- Google Play, público-alvo: `https://support.google.com/googleplay/android-developer/answer/9285070?hl=en`
- Google Play, requisitos do Brasil e classificação: `https://support.google.com/googleplay/android-developer/answer/6223646?hl=pt-BR`
- Google, dados coletados pelo serviço de jogos: `https://developer.android.com/games/pgs/data-collection`
- Google, sinal de idade e proteções regionais: `https://developer.android.com/google/play/age-signals/overview` e `https://developer.android.com/distribute/age-appropriate-experiences/regional-protections`
- Apple, garantia de idade e Declared Age Range: `https://developer.apple.com/support/age-assurance/` e `https://developer.apple.com/documentation/declaredagerange`
- Google, opções de público infantil do SDK de anúncios: `https://developers.google.com/admob/ios/targeting`
- Lei 15.211/2025 (ECA Digital): `https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2025/lei/L15211.htm`
- Decreto 12.880/2026: `https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2026/Decreto/D12880.htm`
- Guia Prático de Classificação Indicativa (MJSP): `https://www.gov.br/mj/pt-br/assuntos/seus-direitos/classificacao-1/classind-audio-visual-2025-vs-10-nova-faixa.pdf`
