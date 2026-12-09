export const meta = {
  name: 'fase9-kit-e-documentos',
  description: 'Fase 9: componentes novos do kit; depois Termos de Uso, revisão da Política de Privacidade, formulários das lojas e lista de pendências',
  phases: [
    { title: 'Kit', detail: 'Dialog, PinPad, PriceTag, ShopCard, tarja de teste, piloto desenhado' },
    { title: 'Documentos', detail: 'rascunhos legais e de loja' },
  ],
}

const BASE_K = `Você trabalha no repositório /home/user/Game-dev (jogo "Apex Motorsport Dynasty": React + TypeScript + Capacitor; todo texto, comentário e teste em português do Brasil). É a FASE 9 — MONETIZAÇÃO E LOJA (issue #32), implementada em pacotes de trabalho (PT) por vários agentes na MESMA árvore de trabalho.

JÁ ESTÁ PRONTO (leia o código antes de usar; não refaça): save v13 (\`career.shop\` e \`career.gameMode\`: ATENÇÃO, o modo de jogo no save é \`gameMode\`; \`career.mode\` é piloto/dirigente; na criação a entrada é \`NewCareerInput.mode\`); tabelas em \`src/config/balance.ts\`; \`src/config/store.ts\` (modo da loja, produtos, política de anúncios, regras do PIN, contatos) e \`src/data/shop.ts\` (itens de visual); flag \`shop\` e build de teste (\`npm run build:teste\`, \`.env.sandbox\`, projeto \`loja\` do Playwright em \`e2e/loja/\`); motor: \`src/engine/shop/cashPacks.ts\` e \`adRewards.ts\`, \`src/engine/birth/origins.ts\`, \`src/engine/challenges/\`; regra 12 (\`src/ui/race/frameLoop.ts\`). AINDA EM ANDAMENTO por outros agentes (não dependa deles): \`src/persistence/entitlements.ts\`, \`guardian.ts\`, \`src/platform\`, \`src/store/shopStore.ts\`. O que cada pacote entregou, com as funções exportadas, as decisões e as PENDÊNCIAS DEIXADAS PARA A STORE E PARA AS TELAS, está em \`docs/fase-9/trabalho/andamento/retorno-pt-*.md\`: leia os dos pacotes de que o seu depende antes de começar (por exemplo, o roteiro de \`retryMoment()\` está em \`retorno-pt-b3.md\`; como criar um desafio e o semanal, em \`retorno-pt-b4.md\`; os ids de produto por loja, em \`retorno-pt-a1b.md\`).

ANTES DE TUDO, leia por inteiro:
1. /home/user/Game-dev/CLAUDE.md (as regras do projeto valem todas; para interface, as regras 6 e 7 e a parte do "muro dos boxes");
2. /home/user/Game-dev/docs/fase-9/trabalho/especificacao.md (a especificação da fase: é o contrato entre os pacotes; seção 0 = convivência: NÃO faça commit, não mexa em arquivo de outro pacote, formate só os seus arquivos; seções 12, 13 e 16 = store, interface e os achados da pesquisa que mandam nos textos e no comportamento);
3. os mapas \`docs/fase-9/trabalho/mapas/mapa-fluxo-store-telas.md\` e \`mapa-design-ui-testes.md\` (como a store grava, as rotas, a moldura, o kit, os tokens e as travas de teste: \`tests/designSystem.test.ts\`, \`e2e/telas.spec.ts\`).

Trabalhe com cuidado de engenharia: leia o código que vai tocar antes de mudar, siga os padrões que já existem ao lado, escreva os testes no mesmo passo, rode-os e só termine com tudo o que é seu passando. Não invente API: confira assinaturas no código. Comentários de código explicam o porquê, em português. Sem \`any\`. Nada de nome de modelo de IA em lugar nenhum.

Regras de interface que valem para toda tela e componente novo: só tokens de \`src/ui/tokens.css\` e componentes de \`@/ui/kit\` (nada de cor, tamanho de texto ou sombra soltos); ícones só do Lucide, nada de emoji; tela deitada 844×390 como referência e também 390×844, 1180×820 e 1366×768; área de toque de 44 px com 8 px entre vizinhas; contraste 4,5:1; nenhuma informação só por cor; espaçamento em passos pares do Tailwind (o passo 3 não pode crescer); textos sem gênero para "você"; sem marcas reais; dinheiro do jogo por \`formatMoney\`/\`formatMoneyFull\`; "reduzir movimento" respeitado; vibração e som só por \`feedback(...)\`. O preço de verdade (em reais, da loja) e o dinheiro do jogo nunca aparecem na mesma frase sem dizer qual é qual. Nenhuma contagem regressiva de oferta, "última chance", preço riscado ou apelo; recusar e fechar com o mesmo peso de aceitar. As telas e os fluxos da monetização só existem com as flags ligadas (build de teste): no build normal, o jogo fica exatamente como era, e os e2e atuais (\`e2e/*.spec.ts\`) não podem mudar de resultado.

Testes no navegador: vários agentes rodam o Playwright ao mesmo tempo. Use SEMPRE portas e pastas próprias, pelas variáveis que o \`playwright.config.ts\` aceita (cada pacote diz as suas), por exemplo: \`E2E_PORT=4327 E2E_DIST=dist-e2e-d3 E2E_LOJA_PORT=4328 E2E_LOJA_DIST=dist-e2e-d3-loja npx playwright test e2e/loja/loja.spec.ts --project loja --trace off\`. O servidor reconstrói o build quando sobe; se você mudou o código e um servidor seu ficou de pé, derrube-o antes (\`pkill -f "port 4327"\` etc.). O Chromium já está instalado: NÃO rode \`playwright install\`. Olhe as suas telas: tire prints (os specs de telas gravam em \`test-results/telas/\`) e abra-os com a ferramenta de leitura de imagem para conferir o resultado visual antes de terminar.

O TRABALHO PODE SER INTERROMPIDO A QUALQUER MOMENTO (limite de uso da sessão). Por isso: avance em passos pequenos que deixem a árvore compilando (\`npx tsc -b --noEmit\`) e, a cada passo concluído, atualize o arquivo \`docs/fase-9/trabalho/andamento/<seu-pt>.md\` (por exemplo \`pt-d3.md\`) com três listas curtas: o que já está pronto e testado, o que está pela metade (com o arquivo), o que falta. Se esse arquivo já existir quando você começar, outro agente foi interrompido no mesmo pacote: leia-o, confira o que ele diz contra o código e continue de onde parou, sem refazer o que está pronto. Um coordenador grava pontos de salvamento no git de tempos em tempos: você continua SEM fazer commit.

Seu retorno final (texto, em português) é lido pelo coordenador, que não vai reler os arquivos: diga o que fez, liste TODOS os arquivos criados e alterados, os comandos de teste que rodou com o resultado (números), o que ficou pendente ou em dúvida e qualquer decisão sua que fuja da especificação. Se algo não deu certo, diga com clareza: não esconda falha.

SEU PACOTE: `

const D2 = `PT-D2 — COMPONENTES NOVOS DO KIT E O PILOTO DESENHADO (seção 13 da especificação, primeira parte). Sem telas e sem store.

Leia \`src/ui/kit\` inteiro (cada componente e o \`index\`), o catálogo (\`#/dev/catalogo\`), \`src/ui/tokens.css\`, \`src/data/shop.ts\` (o desenho de cada item: paleta e padrão) e \`src/data/cosmetics.ts\` + onde o capacete das conquistas é desenhado hoje (procure por \`HELMET_DESIGNS\` e \`setPlayerHelmet\`).

Faça, no kit (\`src/ui/kit\`, exportados pelo \`index\`) e no catálogo:
1. \`Dialog\`: modal acessível (\`role="dialog"\`, \`aria-modal\`, título ligado, foco preso e devolvido ao fechar, fecha com Esc e pelo botão; sem fechar por toque fora quando \`dismissable={false}\`), camada por token novo em \`tokens.css\`, entrada só com esmaecer no "reduzir movimento", botões de ação no pé com o mesmo peso para confirmar e recusar. Variante de tela cheia para o anúncio de teste.
2. \`PinPad\`: teclado numérico de PIN (alvos de 44 px com 8 px, dígitos escondidos com pontos, apagar, mensagem de erro e de bloqueio por texto e ícone, funciona com teclado físico, sem \`autofocus\` que role a página).
3. \`PriceTag\`: preço de verdade com rótulo "Preço" (texto vindo da loja ou o de referência no modo de teste) separado do que se recebe; nunca usa \`formatMoney\` do jogo para o preço.
4. \`ShopCard\`: cartão de produto (prévia, nome, o que entrega em lista fixa, \`PriceTag\`, estado: à venda, comprado, equipado, bloqueado pelos responsáveis; ação principal e secundária).
5. \`SandboxBanner\`: a tarja "Modo de teste: nada é cobrado" (usa a tarja do kit, se couber).
6. \`PilotFigure\`: o piloto desenhado pelo jogo em SVG (capacete, macacão) e prévias de pintura (kart e carro) a partir do desenho puro dos itens (paleta + padrão com nome); com \`null\`, o padrão do jogo. Nada de imagem externa. Deve ficar bom pequeno (48 px) e grande (160 px).
7. Catálogo: uma seção para cada componente novo, com os estados. Teste de componente onde o projeto já testa o kit (procure os testes existentes do kit e siga o padrão) e confira \`tests/designSystem.test.ts\`.
8. Tire prints do catálogo (servidor de desenvolvimento, \`npm run dev -- --port 4391\`, com um script Playwright seu na pasta temporária) em 844×390 e 390×844, olhe as imagens e ajuste. No fim, \`npx tsc -b --noEmit\`, \`npx biome check\` nos seus arquivos e \`npm run check:fast\`.

Ao mesmo tempo, outro agente escreve \`src/store/shopStore.ts\` e mexe no \`gameStore\`: não toque em \`src/store\`. Seus componentes não importam a store: recebem tudo por propriedades.`

const BASE_DOC = `Você trabalha no repositório /home/user/Game-dev (jogo "Apex Motorsport Dynasty": jogo de carreira e gestão no automobilismo, React + TypeScript + Capacitor, para Android e iPhone; todo texto em português do Brasil). É a FASE 9 — MONETIZAÇÃO E LOJA (issue #32). Seu trabalho é só de DOCUMENTOS em \`docs/\`: não edite código, não rode testes, NÃO faça commit.

Leia primeiro, por inteiro:
1. /home/user/Game-dev/CLAUDE.md (o que o jogo é e como guarda os dados: saves e progresso no aparelho, sem conta, sem servidor próprio);
2. /tmp/claude-0/s/765227279595/scratchpad/fase9-spec.md (o que a fase implementa: premium "Dinastia", loja de visual, pacotes de dinheiro do jogo com limite de 3 por save, anúncios não personalizados com recompensa e no intervalo entre temporadas, controle dos responsáveis com PIN, consentimento de anúncios, sinal de idade das lojas, ranking do desafio semanal, estorno);
3. a pesquisa das regras, feita em 05/12/2026 nas fontes oficiais: /root/.claude/projects/-home-user-Game-dev/f5d5f436-90f4-5208-865f-ebc186b614d6/tool-results/bmriduuah.txt (lei brasileira: ECA Digital, Marco Legal dos Jogos, CDC, LGPD, classificação indicativa), /tmp/claude-0/s/765227279595/scratchpad/mapas/apple.txt (App Store), /tmp/claude-0/s/765227279595/scratchpad/mapas/google.txt (Google Play) e /tmp/claude-0/s/765227279595/scratchpad/mapas/tecnico.txt (plugins de compras e anúncios e o que eles coletam). Os JSON com as citações e os endereços estão ao lado (pesquisa-brasil.json, pesquisa-apple.json, pesquisa-google.json, pesquisa-tecnico.json).

4. o que já está implementado: \`src/config/store.ts\` (produtos, política de anúncios, contatos a preencher), \`src/data/shop.ts\` (o que o premium e cada produto entregam) e os retornos dos pacotes em \`docs/fase-9/trabalho/andamento/retorno-pt-*.md\` (o que foi decidido e o que ficou pendente). Os documentos têm de bater com o que o jogo faz de fato.

O trabalho pode ser interrompido a qualquer momento: grave cada arquivo assim que tiver uma versão completa dele e melhore depois; se o arquivo já existir quando você começar, continue a partir dele.

Regras de escrita:
- Português do Brasil simples e direto, que um adolescente e os responsáveis entendam. Frases curtas. Sem juridiquês desnecessário, sem travessões longos, sem tom de propaganda.
- Só afirme o que a pesquisa e a especificação sustentam. O que depende de decisão do dono ou de dado que só ele tem (nome da empresa, CNPJ, endereço, e-mail, foro, datas, ids, valores) vai como \`[PREENCHER: o que falta]\`. O que precisa de validação jurídica vai marcado \`[ADVOGADO: a pergunta]\` no próprio texto, além de entrar na lista de pendências.
- Nenhum texto pede para o consumidor "abrir mão" de reembolso ou do direito de arrependimento (CDC, art. 49 e art. 51): diga como pedir o reembolso (pela loja de aplicativos e pelo contato do jogo) e o que acontece no jogo quando a compra é estornada (o item ou o dinheiro do jogo sai; o save continua funcionando).
- O jogo não tem caixas de recompensa nem item pago com resultado aleatório: diga isso com todas as letras onde couber.
- Cite lei e artigo quando ajudar o dono a conferir (por exemplo "Lei 15.211/2025, art. 20"), sem transformar o texto em parecer.
- Nada de nome de modelo de IA nem menção a ferramenta de IA. Sem marcas além das estritamente necessárias (os nomes das lojas e dos serviços delas, quando o documento precisa dizer quem trata o dado).
- Cada arquivo começa com um aviso curto: é rascunho, não é aconselhamento jurídico, precisa de revisão por advogado antes de publicar, e a data da pesquisa (05/12/2026).

Seu retorno final: a lista dos arquivos criados, um resumo de três linhas de cada um e os pontos em que você teve dúvida ou em que a pesquisa não sustentava uma afirmação.

SEU PACOTE: `

const E2A = `POLÍTICA DE PRIVACIDADE E TERMOS DE USO.

Crie:
1. \`docs/legal/politica-de-privacidade.md\`: quem é o responsável (\`[PREENCHER]\`), o que o jogo guarda e onde (saves, conquistas, compras do aparelho, ajustes, PIN dos responsáveis: tudo no aparelho; o jogo não tem conta nem servidor próprio), o que sai do aparelho e para quem (loja de aplicativos nas compras; provedor de anúncios, em modo não personalizado e com tratamento de público infantojuvenil, sem identificador de publicidade e sem perfil; serviço de jogos da loja no ranking e nas conquistas, se o jogador entrar; relatório de travamentos, hoje desligado), para que serve cada tratamento e a base legal sugerida (com \`[ADVOGADO]\` onde a base não for óbvia), crianças e adolescentes (LGPD art. 14; ECA Digital: sem perfilamento, padrões protetivos, sinal de idade das lojas usado só para proteger), controle dos responsáveis, consentimento de anúncios e como retirá-lo, direitos do titular e como exercê-los, como apagar os dados (apagar saves e dados do aplicativo; o que fica com a loja e com o provedor de anúncios), retenção, segurança, mudanças na política, contato e encarregado (\`[PREENCHER]\`), canal de denúncia (ECA Digital, art. 28). Inclua no fim uma versão resumida ("em uma página") para ser mostrada dentro do jogo.
2. \`docs/legal/termos-de-uso.md\`: quem oferece o jogo (\`[PREENCHER]\`, com os dados que o Decreto 7.962/2013 pede), o que é o jogo e a classificação indicativa (\`[PREENCHER]\` até sair do questionário das lojas; Decreto 12.880/2026, art. 12, § 4º), licença de uso, compras (o que é o premium, os itens de visual e os pacotes de dinheiro do jogo; tudo com conteúdo fixo e mostrado antes; compra só pela loja de aplicativos; preço informado pela loja; dinheiro do jogo comprado não expira, vale só neste jogo e não é convertido em dinheiro de verdade; limite de 3 pacotes por carreira salva; o que o dinheiro do jogo não compra: licença, reputação, idade, interesse da equipe), direito de arrependimento em 7 dias e como pedir o reembolso, o que acontece no estorno, menores de idade e responsáveis (compras restritas por padrão, PIN), anúncios (opcionais os com recompensa; curto entre temporadas para quem não tem o premium; não personalizados; como denunciar um anúncio), saves no aparelho (o jogador é quem guarda cópia; exportar), conduta, propriedade intelectual, disponibilidade e mudanças, limitação de responsabilidade nos limites do CDC (sem cláusula que retire direito do consumidor), lei e foro (\`[PREENCHER]\`/\`[ADVOGADO]\`), contato.

Confira os dois textos contra as 12 regras da especificação (seção 1) antes de terminar.

JÁ EXISTE \`docs/legal/politica-de-privacidade.md\` (escrita por um agente interrompido): leia, confira contra o que o jogo faz e contra a pesquisa, corrija o que precisar, veja se a versão resumida do fim existe, e escreva \`docs/legal/termos-de-uso.md\`, que ainda não existe.`

const E2B = `FORMULÁRIOS DE PRIVACIDADE DAS LOJAS E LISTA DE PENDÊNCIAS.

Crie:
1. \`docs/legal/formularios-das-lojas.md\`: (a) texto e respostas sugeridas para o rótulo de privacidade da App Store ("Privacy Nutrition Label"): tipo de dado por tipo de dado, coletado ou não, finalidade, vinculado ao usuário ou não, usado para rastrear ou não, separando o que vem do SDK de anúncios, das compras e do serviço de jogos; (b) o mesmo para a seção "Segurança dos dados" do Google Play (coletado, compartilhado, finalidade, opcional ou obrigatório, criptografia em trânsito, exclusão de dados); (c) as respostas sugeridas para os questionários de classificação etária (compras dentro do jogo: sim; anúncios: sim; caixas de recompensa: não; controles dos responsáveis: sim; verificação de idade) e o que esperar da classificação indicativa no Brasil; (d) público-alvo no Google Play e o que NÃO marcar na App Store (categoria infantil). Diga, em cada resposta, de onde ela vem na pesquisa e o que precisa ser conferido de novo com o SDK de verdade (por exemplo o relatório de privacidade do Xcode e a página de divulgação de dados do SDK de anúncios na versão usada). Marque as respostas que mudam se uma flag for ligada ou desligada (anúncios, conquistas e ranking da loja, relatório de travamentos).
2. \`docs/fase-9/pendencias.md\`, em três partes, cada item com uma linha de "por quê" e, quando houver, o prazo:
   - **O que falta configurar nas lojas** (App Store Connect, Play Console, conta de anúncios, serviços de jogos): produtos e preços, contratos e dados fiscais, testadores, ids reais de aplicativo e de bloco de anúncio, \`app-ads.txt\`, rankings e conquistas, capacidade de compra no Xcode, entitlement do sinal de idade, arquivo de privacidade do iOS, questionários, política de privacidade em página pública, identificação do fornecedor, teste fechado do Google para conta pessoal nova, id definitivo do aplicativo, compilar e testar no aparelho (nada foi compilado nesta fase), e a troca de \`STORE_MODE\` para a loja de verdade.
   - **O que precisa de advogado**: cada ponto em aberto da pesquisa (alcance do art. 49 do CDC sobre conteúdo digital já consumido; suficiência do PIN como consentimento dos responsáveis; se o sinal de idade da loja basta para o art. 14 do ECA Digital; base legal dos anúncios não personalizados para crianças e o modelo de consentimento; visão e limite de tempo de uso para os responsáveis, que a fase não implementou; canal de denúncia e avaliação de impacto do Decreto 12.880, art. 47; representante legal se a conta de desenvolvedor for estrangeira; classificação indicativa e exibição da faixa na abertura; se "mais nascimentos" no premium e a revisão de lance por anúncio cabem fora da definição de caixa de recompensa; textos finais da política e dos termos).
   - **O que precisa de contador**: comissões e taxas das lojas no Brasil (as da Apple mudaram em 2026: 10% ou 21% mais 5% de processamento; o novo modelo do Google está previsto para 30/09/2027), impostos sobre a venda de bens digitais e sobre a receita de anúncios vinda do exterior, emissão de nota, enquadramento da empresa, cadastro de comerciante nas lojas (CPF ou CNPJ), preço final em reais.
   Feche com um calendário curto dos prazos que a pesquisa achou (fiscalização da ANPD e retorno obrigatório do sinal de idade do Google em janeiro de 2027; encerramento do SDK clássico de anúncios; prazo da biblioteca de cobrança do Google).

JÁ EXISTE \`docs/legal/formularios-das-lojas.md\` (escrito por um agente interrompido): leia, confira e complete o que faltar; depois escreva \`docs/fase-9/pendencias.md\`, que ainda não existe. Leia também \`docs/fase-9/plataforma.md\`, se já existir.`

phase('Kit')
const k = await agent(BASE_K + D2.replace('Ao mesmo tempo, outro agente escreve', 'Mais tarde, outro agente escreve'), { label: 'pt-d2:kit', phase: 'Kit' })
phase('Documentos')
const a = await agent(BASE_DOC + E2A, { label: 'docs:politica-e-termos', phase: 'Documentos' })
const b = await agent(BASE_DOC + E2B, { label: 'docs:formularios-pendencias', phase: 'Documentos' })
return [{ key: 'd2', text: k }, { key: 'politica-termos', text: a }, { key: 'formularios-pendencias', text: b }]
