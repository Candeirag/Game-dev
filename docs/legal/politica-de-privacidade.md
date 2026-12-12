# Política de Privacidade do Apex Motorsport Dynasty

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
> está em modo de teste: nada é cobrado e nenhum anúncio de verdade aparece. Antes de publicar, confira
> se cada frase bate com a versão que vai para as lojas. Os pontos mais sensíveis:
> 1. **Anúncios antes do aceite.** O texto diz que o jogo só pede anúncios depois do aceite no cartão.
>    Confirme, com a versão final do componente de anúncios e uma captura de rede, que ele não se
>    comunica com o provedor antes disso (inclusive a consulta de consentimento do próprio componente).
>    Se houver comunicação, descreva na seção 4.2.
> 2. **Sinal de idade.** A ponte e o componente que lê o sinal das lojas estão instalados, mas falta a
>    permissão que a Apple precisa conceder ao aplicativo, e a pesquisa não confirmou que as duas lojas
>    já respondem para contas do Brasil (ver `docs/fase-9/plataforma.md`). No iPhone, o sistema só
>    informa a faixa depois de perguntar a quem usa o aparelho, e o jogo só faz essa pergunta quando
>    alguém toca no botão da tela Responsáveis. Sem resposta, o jogo trata a pessoa como "idade
>    desconhecida" (o mais protetivo). As seções 4.4 e 7 descrevem esses casos.
> 3. **Cópia de segurança do aparelho.** O projeto Android está com `android:allowBackup="true"`, e o
>    iPhone também costuma incluir os dados dos aplicativos na cópia de segurança. A seção 4.7 conta
>    isso ao jogador. Decida se quer manter ou desligar e ajuste o texto.
> 4. **Endereço público.** As duas lojas pedem a política numa página pública da internet (o Google
>    Play não aceita PDF nem página bloqueada por região), com o endereço no cadastro da loja e dentro
>    do jogo (`SUPPORT.privacyUrl`, em `src/config/store.ts`).
> 5. **Tempo de uso.** A Lei 15.211/2025 (arts. 17 e 18) também pede que os responsáveis vejam e limitem
>    o tempo de uso. Isso ficou fora da Fase 9. O texto não promete o que o jogo ainda não tem.
> 6. **Números do PIN.** Quatro dígitos, cinco tentativas, o bloqueio que cresce (1 minuto, 5 minutos,
>    15 minutos e, daí em diante, 1 hora) e 24 horas de espera vêm de `GUARDIAN_RULES`
>    (`src/config/store.ts`). Se mudarem lá, mudam aqui.
> 7. **Modelo de aceite dos anúncios.** O texto vale para `AD_POLICY.CONSENT_MODEL = 'opt-in'` (nenhum
>    anúncio antes do aceite), que é o que o jogo faz hoje. Se o dono trocar para só um aviso, as
>    seções 4.2, 5 e 9 e o resumo do fim precisam ser reescritos, com orientação jurídica.
> 8. **Nomes das telas.** O texto usa os nomes que o jogo mostra hoje ("Saves", "Ajustes", "Loja") e os
>    que a especificação da Fase 9 prevê para as telas novas ("Responsáveis", "Privacidade e
>    anúncios"). Confira com a versão final.

Versão: `[PREENCHER: número da versão]`. Vale a partir de: `[PREENCHER: data]`.

## 1. O resumo

- O jogo **não tem conta** e **não tem servidor próprio**. Você joga sem dar nome verdadeiro, e-mail,
  telefone ou localização.
- Suas carreiras, conquistas, compras e ajustes ficam **guardados no seu aparelho**. Nós não recebemos
  esses dados.
- Alguns dados saem do aparelho em três situações: quando você **compra** algo (vai para a loja de
  aplicativos), quando você **aceita ver anúncios** (vai para o provedor de anúncios) e quando você
  **entra no serviço de jogos da loja** para usar ranking e conquistas.
- Os anúncios são **não personalizados**, para todo mundo, de qualquer idade. O jogo não monta perfil
  de ninguém e não usa o identificador de publicidade do aparelho.
- Responsáveis têm um controle com **PIN**, em Ajustes, que bloqueia compras e anúncios.
- Para apagar tudo, basta apagar os dados do aplicativo ou desinstalar o jogo.

## 2. Quem responde pelos seus dados

O jogo é oferecido por:

- Nome ou razão social: `[PREENCHER: nome da pessoa ou da empresa]`
- CPF ou CNPJ: `[PREENCHER]`
- Endereço: `[PREENCHER: endereço completo]`
- E-mail de contato: `[PREENCHER]`

Nesta política, "nós" quer dizer essa pessoa ou empresa. Pela lei de proteção de dados (LGPD, Lei
13.709/2018), ela é a controladora dos dados que o jogo trata.

`[PREENCHER: se quem publica o jogo for pessoa ou empresa de fora do Brasil, nome e contato do
representante legal no Brasil (Lei 15.211/2025, art. 40)]`

`[ADVOGADO: a loja de aplicativos, o provedor de anúncios e o serviço de jogos tratam dados por conta
própria. Qual é o papel de cada um perante a LGPD (controlador independente, operador ou controlador
conjunto) e como dizer isso aqui?]`

## 3. O que o jogo guarda no seu aparelho

Tudo o que está nesta lista fica **só no aparelho**. O jogo não envia nada disto para nós nem para
outra empresa.

| O que | O que tem dentro | Para que serve |
|---|---|---|
| **Carreiras salvas (saves)** | O nome e o sobrenome que você inventou para o piloto, o país escolhido para ele, e todo o andamento da carreira (corridas, dinheiro do jogo, família, escolhas). Se você comprou dinheiro do jogo para essa carreira, o save guarda também o código dessa compra e o valor recebido. | Continuar jogando de onde parou. Não creditar a mesma compra duas vezes e desfazer o crédito se a compra for estornada. |
| **Cópia do save antigo** | Quando uma atualização muda o formato do save, o jogo guarda no aparelho a cópia original, sem mexer nela. | Segurança: se a conversão der errado, a carreira não se perde. |
| **Conquistas e Hall da Fama** | As conquistas liberadas, o capacete escolhido e os pilotos que entraram no Hall da Fama. Valem para todas as carreiras do aparelho. | Guardar o que você já alcançou, mesmo se apagar um save. |
| **Compras do aparelho** | O código de cada compra (o identificador que a loja dá à transação), o produto, a data, se a compra está ativa ou foi estornada e, no caso de dinheiro do jogo, qual carreira recebeu. Também o visual que você equipou e as pontuações do desafio semanal. | Saber o que você comprou, sem conta e sem servidor. Não conceder a mesma compra duas vezes. Retirar o que foi estornado. |
| **Controle dos responsáveis** | O PIN (guardado embaralhado, não o número em si), as escolhas de compras e de anúncios, e a contagem de tentativas erradas. | Deixar uma pessoa adulta decidir sobre compras e anúncios. |
| **Sua escolha sobre anúncios** | Se você aceitou, recusou ou ainda não respondeu. | Só mostrar anúncio a quem aceitou. |
| **Ajustes** | Tamanho do texto, modo para daltonismo, menos movimento, vibração, volumes e avisos. | Deixar o jogo do seu jeito. |
| **Denúncias de anúncio** | Quando você toca em "Denunciar anúncio", em Ajustes > Privacidade e anúncios, o jogo anota a denúncia no aparelho e mostra o nosso contato. A anotação guarda só a data e o tipo do anúncio (entre temporadas ou com recompensa); ficam as 20 mais recentes. `[PREENCHER: conferir na versão final]` | Ajudar você a nos contar o que viu. A denúncia só chega até nós se você mandar a mensagem. |

Três coisas que vale saber:

- **O nome do piloto é você quem escolhe.** Não precisa ser o seu nome verdadeiro. Sugerimos que não
  seja.
- **Avisos do jogo** (por exemplo, "uma proposta está esperando") são criados e mostrados pelo próprio
  aparelho. Não passam por servidor. O jogo só avisa se você deixar, e nenhuma recompensa depende disso.
- **Faixa de idade.** Quando a loja de aplicativos informa a sua faixa de idade (seção 7), o jogo usa só
  a faixa (criança, adolescente ou adulto). Ele não recebe a sua data de nascimento, não guarda a faixa
  (pergunta de novo à loja quando precisa), não a põe no save e não a envia para ninguém.

## 4. O que sai do aparelho, para quem e para quê

| Quando | Para quem vai | O que vai | Para quê |
|---|---|---|---|
| Você compra algo ou toca em "Restaurar compras". Também toda vez que o jogo é aberto (pergunta os preços e as compras) e toda vez que você volta para ele (pergunta as compras), mesmo que você nunca tenha comprado nada | A loja de aplicativos do seu aparelho (App Store, da Apple, ou Google Play, do Google) | O pedido de preço, de compra ou de consulta das suas compras neste jogo. A loja cuida do pagamento com os dados da sua conta nela. | Mostrar o preço, fazer a compra, entregar uma compra aprovada depois (pagamento pendente, aparelho novo), devolver o que você já comprou e saber de estornos. |
| Você aceitou ver anúncios e um anúncio é pedido | O provedor de anúncios (AdMob, do Google) | Dados técnicos do aparelho e do aplicativo (lista na seção 4.2). **Não vai** nome, idade, faixa de idade, save nem histórico de jogo. | Mostrar um anúncio não personalizado, medir se ele foi exibido e evitar fraude. |
| Você entra no serviço de jogos da loja | Game Center (Apple) ou Google Play Jogos (Google) | As conquistas liberadas e a pontuação do desafio semanal. | Mostrar conquistas e ranking na sua conta da loja. |
| Você nos escreve | Nós | O seu endereço de e-mail e o que você escrever. | Responder, tratar pedido de reembolso, de privacidade ou denúncia. |

Fora dessas situações, o jogo funciona sem internet e não envia nada.

### 4.1 Compras

- Toda compra é feita pelo sistema de pagamento da loja de aplicativos. O jogo **não vê** o seu cartão,
  o seu nome, o seu e-mail nem o seu endereço. Esses dados são da sua conta na loja e seguem a política
  de privacidade dela: `[PREENCHER: endereço da política de privacidade da Apple]` e `[PREENCHER:
  endereço da política de privacidade do Google]`.
- A loja devolve ao jogo só o necessário: qual produto foi comprado, o código da transação e se ela
  está valendo ou foi estornada. O jogo guarda isso no aparelho (seção 3).
- O jogo não envia o seu histórico de compras para nós nem para outra empresa.

### 4.2 Anúncios

O jogo só pede e mostra anúncios **depois que você aceita** no cartão de anúncios, e nunca se um
responsável tiver bloqueado os anúncios com o PIN. `[PREENCHER: confirmar, com a versão final do
componente de anúncios, que não há comunicação com o provedor antes do aceite; se houver, descrever
aqui o que é enviado]`

Como os anúncios são configurados, para **todos os jogadores, de qualquer idade**:

- **Não personalizados.** O anúncio não é escolhido pelo que você faz, gosta ou compra.
- **Tratamento de público infantojuvenil.** O jogo avisa o provedor que os anúncios devem seguir as
  regras de proteção de crianças e adolescentes.
- **Só conteúdo de classificação livre** (a faixa mais baixa que o provedor oferece).
- **Sem identificador de publicidade.** No Android, o jogo retira a permissão que daria acesso a esse
  identificador. No iPhone, o jogo não pede permissão de rastreamento e, por isso, não tem acesso a ele.
- **Sem perfil.** O jogo não cria perfil de comportamento e não passa ao provedor nenhum dado seu que
  esteja no jogo (nome do piloto, idade, faixa de idade, andamento, compras).
- **Nada seu escolhe o anúncio.** Nenhum dado pessoal é usado para decidir qual anúncio você vê.

Mesmo assim, para um anúncio chegar ao aparelho, o componente do provedor de anúncios troca dados
técnicos com os servidores dele. Pelas páginas oficiais do provedor, consultadas em 05/12/2026, esses
dados podem incluir:

- o endereço IP do aparelho, que permite estimar a região aproximada em que ele está (o jogo não usa o
  GPS nem pede permissão de localização);
- interações com o anúncio e com o aplicativo (abertura, toques, exibição do vídeo);
- dados de diagnóstico (falhas, tempo de abertura, travamentos);
- identificadores técnicos do aparelho ou do aplicativo que **não são** o identificador de publicidade
  (por exemplo, um identificador que vale só para os aplicativos do mesmo desenvolvedor).

O provedor diz usar esses dados para publicidade, análise e prevenção de fraude, e trata o que recebe
conforme a política dele: `[PREENCHER: endereço da política de privacidade e da página de dados do
provedor de anúncios]`.

`[PREENCHER: conferir esta lista na página de divulgação de dados do componente de anúncios, na versão
que for publicada, e no relatório de privacidade gerado pelo Xcode. A partir de certa versão, a coleta
de localização aproximada vem ligada por padrão no iPhone: dizer aqui se foi desligada.]`

`[ADVOGADO: os identificadores técnicos e o endereço IP que o provedor recebe, usados para anúncio não
personalizado, medição e prevenção de fraude, são compatíveis com a proibição de perfilamento da Lei
15.211/2025 (arts. 22 e 26; definição no art. 2º, V) e com a LGPD, art. 14? A lei e o decreto não falam
de publicidade contextual: não a proíbem nem a autorizam de forma expressa.]`

### 4.3 Ranking e conquistas da loja

- Só acontece se você **entrar** no serviço de jogos do seu aparelho (Game Center ou Google Play
  Jogos). Sem entrar, o jogo mostra só o melhor resultado guardado no aparelho.
- O jogo envia as conquistas liberadas e a pontuação do desafio semanal. O apelido e a imagem que
  aparecem no ranking são os da sua conta nesse serviço. O jogo não guarda esses dados.
- O serviço também coleta dados por conta própria (identidade do jogador, análise e diagnóstico),
  conforme a política dele: `[PREENCHER: endereços]`.
- `[PREENCHER: dizer se esta função está ligada na versão publicada. Hoje ela está preparada e
  desligada.]`

### 4.4 Sinal de idade das lojas

A lei manda as lojas de aplicativos informarem ao jogo a **faixa de idade** de quem usa o aparelho, e
manda o jogo receber essa informação (Lei 15.211/2025, arts. 12 e 14). Esse dado **entra** no jogo; ele
**não sai**. O que o jogo faz com ele está na seção 7.

- A loja informa só a faixa. Ela não informa a data de nascimento nem quem você é (Decreto
  12.880/2026, art. 25, § 1º).
- No iPhone, o sistema pergunta antes, a você ou ao seu responsável, se a faixa pode ser
  compartilhada. O jogo só faz essa pergunta quando alguém toca no botão da tela Responsáveis.
- `[PREENCHER: confirmar, na versão publicada, em que momentos o jogo consulta a faixa em cada loja e
  se as lojas já respondem para contas do Brasil]`

### 4.5 Relatório de travamentos

Está **desligado**. Hoje, quando o jogo dá erro, os detalhes ficam só na memória do aparelho, para a
tela de erro mostrar, e somem quando o jogo fecha. Se um dia o relatório for ligado, esta política
muda antes, e o relatório nunca levará o conteúdo do save nem o nome do piloto: só a versão do jogo, a
tela aberta e o ponto da carreira (categoria e etapa).

### 4.6 Quando você nos escreve

Se você mandar um e-mail (dúvida, pedido de reembolso, pedido sobre privacidade ou denúncia),
recebemos o seu endereço de e-mail e o que você escrever. Usamos só para responder e para cumprir
obrigações legais. Para achar uma compra, podemos pedir o código da transação, que aparece no recibo
da loja.

### 4.7 Cópia de segurança do aparelho

Se a cópia de segurança do seu aparelho estiver ligada, o sistema pode incluir os dados do jogo (saves,
conquistas, compras do aparelho, ajustes) na cópia guardada na **sua** conta da Apple ou do Google.
Quem faz e guarda essa cópia é o sistema do aparelho, não o jogo, e nós não temos acesso a ela. Você
liga e desliga isso nas configurações do aparelho. `[PREENCHER: confirmar se a cópia de segurança do
sistema fica permitida na versão publicada; se for desligada, apagar esta seção]`

### 4.8 Arquivos que você exporta ou compartilha

Você pode exportar uma carreira para um arquivo e compartilhar imagens do jogo (o cartão de um momento
marcante). O arquivo da carreira leva o que está no save: o nome do piloto e, se você comprou dinheiro
do jogo para ela, o código dessa compra. Depois de exportado, ele está nas suas mãos: você decide onde
guardar e com quem dividir.

## 5. Para que usamos e com que base legal

A LGPD pede que cada uso de dado tenha uma base legal. Esta é a nossa proposta. `[ADVOGADO: revisar a
tabela inteira. Os artigos da LGPD citados nesta seção (arts. 7º, 18, 33 e 41) não foram reabertos na
pesquisa de 05/12/2026.]`

| Uso | Base legal sugerida |
|---|---|
| Guardar saves, conquistas, compras e ajustes no aparelho | Execução do contrato: é o que faz o jogo funcionar (LGPD, art. 7º, V). `[ADVOGADO: dado que fica só no aparelho, sem que a empresa tenha acesso, conta como tratamento feito pela empresa?]` |
| Fazer a compra pela loja, restaurar compras e tratar estornos | Execução do contrato (art. 7º, V). Para registros fiscais e de consumo, cumprimento de obrigação legal (art. 7º, II). `[ADVOGADO: confirmar, com o contador, que registros o dono precisa manter quando quem cobra é a loja]` |
| Mostrar anúncios não personalizados | Consentimento (art. 7º, I): o jogo só mostra anúncio a quem aceitou, e o aceite pode ser retirado a qualquer momento. `[ADVOGADO: para criança, a LGPD (art. 14, § 1º) pede consentimento específico e em destaque de um dos pais ou responsável. Hoje o cartão de anúncios é mostrado a quem está jogando, e o responsável pode bloquear os anúncios com o PIN. Quando a faixa de idade for de criança ou desconhecida, o aceite precisa ser dado por um responsável (por exemplo, pedindo o PIN)? Ou cabe outra base legal para anúncio contextual, à luz do melhor interesse?]` |
| Enviar conquistas e pontuação ao serviço de jogos da loja | Consentimento (art. 7º, I): só acontece se você entrar no serviço. `[ADVOGADO: para menores, vale a mesma pergunta da linha de cima]` |
| Receber a faixa de idade da loja e usá-la para proteger | Cumprimento de obrigação legal (art. 7º, II; Lei 15.211/2025, art. 14). O dado só pode ser usado para essa finalidade (Lei 15.211/2025, art. 13). |
| Controle dos responsáveis (PIN, bloqueios) | Cumprimento de obrigação legal e proteção de crianças e adolescentes (Lei 15.211/2025, arts. 17 e 18; Lei 14.852/2024, art. 17). Fica só no aparelho. |
| Responder a contatos, pedidos de reembolso, pedidos de privacidade e denúncias | Cumprimento de obrigação legal (art. 7º, II; Decreto 7.962/2013, arts. 4º e 5º; Lei 15.211/2025, art. 28) e exercício regular de direitos (art. 7º, VI). |

## 6. O que o jogo não faz

- Não pede cadastro, login, nome verdadeiro, e-mail, telefone, data de nascimento ou documento.
- Não usa GPS, câmera, microfone, contatos nem fotos.
- Não tem chat, não mostra conteúdo de outros jogadores e não põe você em contato com ninguém.
- Não monta perfil de comportamento e não faz publicidade direcionada.
- Não vende nem aluga dados.
- Não usa a faixa de idade para escolher anúncio, para estatística ou para qualquer coisa que não seja
  proteger.
- Não condiciona nada do jogo a você entregar mais dados do que o necessário (LGPD, art. 14, § 4º).
  Nenhuma compra e nenhuma recompensa depende de aceitar anúncios personalizados, rastreamento ou
  avisos.
- **Não tem caixas de recompensa.** Nenhum item pago do jogo tem resultado aleatório.

## 7. Crianças e adolescentes

Este jogo pode ser usado por crianças e adolescentes. Por isso ele segue a LGPD (art. 14) e o ECA
Digital (Lei 15.211/2025 e Decreto 12.880/2026). Na prática:

- **Melhor interesse e mínimo de dados.** Dá para jogar tudo sem informar dado pessoal nenhum.
- **Sem perfilamento.** O jogo não cria perfil de crianças e adolescentes para direcionar publicidade
  (Lei 15.211/2025, arts. 22 e 26). Os anúncios são não personalizados para todos, sem perguntar idade.
- **O mais protetivo vem ligado.** As compras nascem restritas: enquanto a loja não informar que quem
  usa o aparelho tem 18 anos ou mais, toda compra pede o PIN de um responsável (e, se ainda não houver PIN, pede
  que um responsável crie um). Nenhum anúncio aparece antes do aceite. Os avisos do jogo vêm desligados
  até você decidir (Lei 15.211/2025, art. 7º).
- **Faixa de idade só para proteger.** Quando a loja informa a faixa, o jogo a usa para uma coisa só:
  decidir se as compras ficam restritas. Se a loja não informar, ou se você ou o seu responsável
  preferir não compartilhar, o jogo usa a opção mais protetiva: trata você como menor de idade. Na
  dúvida entre duas faixas, vale a mais nova. É a mesma lógica que o Decreto 12.880/2026 (art. 25,
  § 4º) manda seguir quando as informações de idade não batem. O jogo não pede documento, foto nem
  data de nascimento, e não libera nada só porque alguém disse a própria idade.
- **Sem caixas de recompensa** (Lei 15.211/2025, art. 20). Por isso o jogo não precisa verificar a sua
  idade com documento (Decreto 12.880/2026, art. 23, § 1º).
- **Anúncios adequados.** O jogo pede ao provedor só anúncios de classificação livre.
  `[PREENCHER: confirmar que, na conta de anúncios, estão bloqueadas as categorias de apostas, jogos de
  azar, loterias, álcool, tabaco e conteúdo adulto (Lei 15.211/2025, art. 6º, IV; Decreto 12.880/2026,
  art. 32)]`
- **Informação para responsáveis.** Esta política, o controle dos responsáveis e o canal de denúncia
  ficam em Ajustes, juntos e fáceis de achar.

Se você é responsável por uma criança ou adolescente, pode pedir informações ou exercer os direitos
dela pelos canais da seção 16.

`[ADVOGADO: o resumo público da avaliação de impacto à segurança e à saúde de crianças e adolescentes
(Decreto 12.880/2026, art. 47) deve ficar junto desta política? Se sim: [PREENCHER: endereço do
resumo].]`

## 8. Controle dos responsáveis

Em **Ajustes > Responsáveis**, uma pessoa adulta pode:

- criar e trocar um **PIN** de 4 dígitos;
- escolher o que vale para **compras**: pedir o PIN a cada compra (é o padrão), liberar ou bloquear;
- **permitir ou bloquear os anúncios**;
- ver a faixa de idade que a loja informou ao jogo, quando houver.

Mudar qualquer uma dessas escolhas pede o PIN. Sem PIN criado, e sem a loja informar que quem usa o
aparelho tem 18 anos ou mais, o jogo não deixa comprar: primeiro um responsável precisa criar o PIN.

Como o PIN funciona:

- Depois de 5 tentativas erradas, o jogo espera 1 minuto antes de aceitar outra. Se errar de novo
  5 vezes sem acertar no meio, a espera cresce: 5 minutos, depois 15 minutos e, daí em diante, 1 hora.
  Acertar o PIN volta a espera para 1 minuto.
- Em "Esqueci o PIN", o jogo abre um prazo de 24 horas para criar um PIN novo. Enquanto o PIN novo não
  for criado, as restrições continuam como estavam. Pedir um PIN novo nunca libera nada.
- O PIN e as escolhas ficam só no aparelho. O PIN é guardado embaralhado, não como o número digitado.
- O PIN é uma barreira para a criança não comprar sem uma pessoa adulta por perto. Ele não é uma senha de
  segurança forte: escolha um número que a criança não conheça.
- Apagar os dados do aplicativo ou reinstalar o jogo apaga o PIN e as escolhas. O jogo volta ao
  padrão: compras restritas e nenhum anúncio antes do aceite. Para uma proteção mais firme, use
  também o controle para famílias do aparelho e da loja.

As lojas de aplicativos e o sistema do aparelho também têm controles para famílias (por exemplo,
aprovar compras da conta de um menor). Eles valem junto com os do jogo.

## 9. Anúncios: aceitar, recusar e mudar de ideia

- Antes do primeiro anúncio, o jogo mostra um cartão explicando como os anúncios funcionam. "Aceitar" e
  "Recusar" têm o mesmo tamanho e o mesmo destaque. Não há prêmio por aceitar.
- **Se você recusar**, não vê anúncio nenhum: nem os opcionais, com recompensa, nem o anúncio curto
  entre as temporadas. O jogo continua igual. Só as recompensas de anúncio deixam de estar disponíveis.
- **Para mudar de ideia**, vá em **Ajustes > Privacidade e anúncios**. Retirar o aceite leva um toque e
  vale na hora.
- Um responsável pode bloquear os anúncios com o PIN. Aí nenhum anúncio aparece, mesmo que alguém
  já tenha aceitado antes.
- Retirar o aceite não pede PIN nem espera.
- Os anúncios aparecem só dentro do jogo, marcados como "Anúncio" e com botão de fechar. Nunca vêm em
  avisos do aparelho.
- Nada que é pago depende de aceitar anúncios. Quem comprou o Dinastia não vê o anúncio entre as
  temporadas.
- O jogo não pede permissão de rastreamento e nenhuma recompensa exige ligar rastreamento ou avisos.
- Viu um anúncio impróprio? Use **"Denunciar anúncio"**, em Ajustes > Privacidade e anúncios, ou
  escreva para o canal da seção 17. O anúncio é uma tela do provedor de anúncios e não tem botão do
  jogo; por isso a denúncia fica nos Ajustes.

## 10. Seus direitos e como usar

A LGPD (art. 18) dá a você, entre outros, estes direitos: saber se tratamos dados seus, ver esses
dados, corrigir, pedir que sejam apagados, levar os dados para outro lugar, saber com quem foram
compartilhados, retirar um consentimento e reclamar à autoridade (ANPD).

Como o jogo não tem conta, **nós não sabemos quem você é** e não temos seus dados em servidor. Por isso
quase tudo se resolve no próprio aparelho:

| Direito | Como fazer |
|---|---|
| Ver os dados | Estão no jogo: Saves, Conquistas, Hall da Fama, Loja e Ajustes. |
| Corrigir | Os ajustes mudam na hora. O nome do piloto faz parte da carreira. `[PREENCHER: dizer se o jogo permite trocar o nome do piloto depois de criada a carreira]` |
| Levar os dados | Na tela Saves, use "Exportar carreira" para gerar um arquivo. |
| Apagar | Veja a seção 11. |
| Retirar o aceite dos anúncios | Ajustes > Privacidade e anúncios. |
| Sair do ranking e das conquistas da loja | Saia do serviço de jogos nas configurações do aparelho ou da sua conta na loja. |
| Dados que estão com a loja ou com o provedor de anúncios | Peça diretamente a eles, pelos canais das políticas citadas na seção 4. Se precisar de ajuda, escreva para nós. |
| Dados dos e-mails que você nos mandou | Escreva para o contato da seção 16. |

Respondemos em `[PREENCHER: prazo de resposta]`. `[ADVOGADO: confirmar o prazo legal de resposta aos
pedidos do titular]`

Se achar que não resolvemos, você pode reclamar à Autoridade Nacional de Proteção de Dados (ANPD):
`[PREENCHER: endereço do canal de atendimento da ANPD]`.

## 11. Como apagar seus dados

**No jogo**

- Para apagar uma carreira: Saves > escolha o slot > Apagar.
- Apagar uma carreira **não apaga** as conquistas, o Hall da Fama, as compras do aparelho, os ajustes
  nem a cópia original de um save antigo convertido. Isso é de propósito, para você não perder o que
  comprou ou conquistou por engano.

**No aparelho (apaga tudo)**

- Apague os dados do aplicativo nas configurações do aparelho, ou desinstale o jogo. Isso remove saves,
  cópias antigas, conquistas, Hall da Fama, compras do aparelho, PIN, escolhas e ajustes.
- Se a cópia de segurança do aparelho estiver ligada, apague também a cópia do jogo na sua conta
  (seção 4.7).
- Arquivos de carreira que você exportou continuam onde você os guardou. Apague-os lá.

**Antes de apagar, saiba**

- O Dinastia e os itens de visual voltam com **"Restaurar compras"**, porque a loja guarda o registro
  dessas compras na sua conta.
- O **dinheiro do jogo comprado** fica dentro da carreira que o recebeu. Se você apagar essa carreira
  sem ter uma cópia exportada, ele se perde com ela: a loja não devolve esse tipo de compra em
  "Restaurar compras". Os Termos de Uso explicam isso e o seu direito a reembolso.
- Um pacote de dinheiro do jogo **comprado e ainda não usado** numa carreira fica anotado nas compras
  do aparelho. Ele não vence, mas some se você apagar os dados do aplicativo ou desinstalar o jogo.
  Use o crédito, ou peça o reembolso, antes de apagar.

**O que não está no aparelho**

- **Loja de aplicativos:** o histórico de compras fica na sua conta da loja. Nós não conseguimos
  apagá-lo. Use as ferramentas de privacidade da própria loja.
- **Provedor de anúncios:** os dados técnicos que ele recebeu ficam com ele, pelo prazo da política
  dele. Como o jogo não envia nada que diga quem você é, nós não conseguimos localizar nem apagar esses
  dados por você. Retirar o aceite faz o jogo parar de pedir anúncios.
- **Serviço de jogos da loja:** conquistas e pontuações enviadas ficam na sua conta desse serviço. Você
  as apaga pelas configurações dele.
- **E-mails:** apagamos as mensagens que você nos mandou quando você pedir, salvo o que a lei mandar
  guardar.

## 12. Por quanto tempo os dados ficam guardados

- **No aparelho:** até você apagar (seção 11). O jogo não apaga nada sozinho por tempo.
- **Conosco:** só os e-mails que você mandar, por `[PREENCHER: prazo]`. `[ADVOGADO: por quanto tempo
  guardar pedidos de consumidores, pedidos de titulares, denúncias e os registros de como foram
  tratados]`
- **Com a loja, o provedor de anúncios e o serviço de jogos:** pelo prazo que as políticas deles
  definem.

## 13. Segurança

- Seus dados de jogo não trafegam pela internet por iniciativa do jogo: ficam no aparelho, na área
  reservada ao aplicativo.
- As comunicações com a loja de aplicativos e com o provedor de anúncios são feitas pelos componentes
  oficiais deles, com conexão criptografada.
- O jogo confere se um save está íntegro ao abrir. Isso evita arquivo corrompido, mas não é uma
  proteção contra quem tem acesso ao aparelho.
- Quem pega o seu aparelho desbloqueado vê o seu jogo. Use o bloqueio de tela.
- Se soubermos de um problema de segurança que possa trazer risco a você, avisaremos como a lei manda.
  `[ADVOGADO: como comunicar um incidente a titulares que o jogo não consegue identificar]`

## 14. Dados fora do Brasil

A loja de aplicativos, o provedor de anúncios e o serviço de jogos são de empresas que podem tratar
dados em outros países. `[ADVOGADO: como informar a transferência internacional e qual o fundamento
(LGPD, art. 33)]`

## 15. Mudanças nesta política

Podemos mudar esta política quando o jogo mudar (por exemplo, se o relatório de travamentos for
ligado). Quando isso acontecer:

- a data e o número da versão no topo mudam;
- se a mudança for importante, avisamos dentro do jogo `[PREENCHER: confirmar como a versão publicada
  mostra esse aviso]`;
- nada que dependa do seu aceite passa a valer sem você aceitar de novo.

As versões anteriores ficam em `[PREENCHER: endereço]`.

## 16. Contato e encarregado

- E-mail: `[PREENCHER]`
- Endereço: `[PREENCHER]`
- Encarregado pelo tratamento de dados pessoais: `[PREENCHER: nome e contato]`
  `[ADVOGADO: o dono precisa indicar encarregado (LGPD, art. 41) ou se enquadra em alguma dispensa para
  agentes de pequeno porte? Mesmo com dispensa, que canal de contato é obrigatório?]`

O atendimento é gratuito e em português. Confirmamos o recebimento da sua mensagem em `[PREENCHER:
prazo]`.

## 17. Canal de denúncia

Se você achar que o jogo, uma compra ou um anúncio desrespeitou os direitos de uma criança ou de um
adolescente, avise:

- pelo e-mail `[PREENCHER: e-mail do canal de denúncia]`;
- dentro do jogo, em **Ajustes > Privacidade e anúncios**, onde esse contato aparece;
- no caso de anúncio, também pelo botão **"Denunciar anúncio"**, no mesmo lugar.

Serve, por exemplo, para: anúncio impróprio para a idade, cobrança que você não reconhece, compra feita
por criança sem autorização e problema de privacidade.

O canal é gratuito. Você não precisa se identificar além do necessário para recebermos a resposta.
Registramos o que chega, confirmamos o recebimento, respondemos em `[PREENCHER: prazo]` e, quando for o
caso, avisamos as autoridades (Lei 15.211/2025, art. 28; Decreto 12.880/2026, art. 41, parágrafo único).

A ANPD também recebe denúncias sobre o ECA Digital: `[PREENCHER: endereço do canal da ANPD]`.

> **Nota ao dono (não publicar).** O canal precisa existir de verdade antes do lançamento: um e-mail
> lido com frequência, um registro do que chegou e do que foi feito, e um prazo de resposta. A Fase 9
> deixou o "canal de denúncia com atendimento" como pendência.

---

## Versão resumida, para mostrar dentro do jogo

> **Nota ao dono (não publicar).** Este é o texto de "Privacidade e anúncios", dentro do jogo
> (`src/data/legal.ts`). Cabe em uma tela com rolagem curta. Os dados de contato vêm de `SUPPORT`
> (`src/config/store.ts`). O texto fala com "você" e não usa gênero.

**Privacidade em uma página**

**O que fica no aparelho.** O jogo não tem conta nem servidor próprio. Carreiras, conquistas, Hall da
Fama, compras, ajustes e o PIN de responsáveis ficam guardados só neste aparelho. Ninguém recebe esses
dados.

**O que sai do aparelho.**
- Compras: o pedido vai para a loja de aplicativos, que cuida do pagamento. O jogo não vê cartão, nome
  nem e-mail.
- Anúncios: só se você aceitar. São não personalizados para todo mundo, sem identificador de
  publicidade e sem perfil. O provedor de anúncios recebe dados técnicos do aparelho, como o endereço
  IP. Não recebe nome, idade nem nada do seu jogo.
- Ranking e conquistas da loja: só se você entrar no serviço de jogos do aparelho.

**O que o jogo não faz.** Não pede nome verdadeiro, e-mail, data de nascimento nem localização. Não
monta perfil. Não tem chat. Não tem caixas de recompensa: nada que se compra tem resultado aleatório.

**Crianças e adolescentes.** As compras nascem restritas e pedem o PIN de uma pessoa adulta
responsável. A faixa de idade que a loja informa serve só para proteger. Ela não escolhe anúncio e não
vai para o save.

**Suas escolhas.**
- Anúncios: aceite ou recuse aqui, quando quiser. Um toque basta. Nada que é pago depende disso.
- Responsáveis: em Ajustes > Responsáveis, o PIN bloqueia compras e anúncios.
- Levar seus dados: na tela Saves, "Exportar carreira".
- Apagar: apague a carreira na tela Saves. Para apagar tudo, apague os dados do aplicativo nas
  configurações do aparelho ou desinstale o jogo. Isso apaga também o PIN.

**Reembolso.** Você pode desistir de uma compra em até 7 dias. Peça pelo reembolso da loja de
aplicativos ou pelo contato abaixo. Os Termos de Uso explicam o que acontece no jogo.

**Fale com a gente.** Dúvidas, pedidos sobre seus dados e denúncias (anúncio impróprio, cobrança
indevida, problema de privacidade): `[PREENCHER: e-mail]`. O atendimento é gratuito.

**Quem responde pelo jogo.** `[PREENCHER: nome]`, `[PREENCHER: CPF ou CNPJ]`, `[PREENCHER: endereço]`.

Política completa: `[PREENCHER: endereço da política]`. Termos de Uso: `[PREENCHER: endereço dos
termos]`. Classificação indicativa: `[PREENCHER: faixa e descritores]`.

---

## Leis e normas citadas

- Lei 13.709/2018 (LGPD), em especial o art. 14.
- Lei 15.211/2025 (ECA Digital), em vigor desde 17/03/2026: arts. 6º, 7º, 12, 13, 14, 17, 18, 20, 22,
  26, 28 e 40.
- Decreto 12.880/2026 (regulamento do ECA Digital): arts. 23, 25, 32, 41 e 47.
- Fontes e citações da pesquisa: `docs/fase-9/trabalho/pesquisa/`.
- Lei 14.852/2024 (Marco Legal dos Jogos Eletrônicos): art. 17.
- Lei 8.078/1990 (Código de Defesa do Consumidor) e Decreto 7.962/2013 (comércio eletrônico).
