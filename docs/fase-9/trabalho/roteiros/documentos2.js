export const meta = {
  name: 'fase9-documentos',
  description: 'Fase 9: rascunhos de Política de Privacidade e Termos de Uso, formulários das lojas e lista de pendências',
  phases: [{ title: 'Documentos', detail: 'rascunhos legais e de loja, a partir da pesquisa e da especificação' }],
}

const BASE = `Você trabalha no repositório /home/user/Game-dev (jogo "Apex Motorsport Dynasty": jogo de carreira e gestão no automobilismo, React + TypeScript + Capacitor, para Android e iPhone; todo texto em português do Brasil). É a FASE 9 — MONETIZAÇÃO E LOJA (issue #32). Seu trabalho é só de DOCUMENTOS em \`docs/\`: não edite código, não rode testes, NÃO faça commit.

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

Confira os dois textos contra as 12 regras da especificação (seção 1) antes de terminar.`

const E2B = `FORMULÁRIOS DE PRIVACIDADE DAS LOJAS E LISTA DE PENDÊNCIAS.

Crie:
1. \`docs/legal/formularios-das-lojas.md\`: (a) texto e respostas sugeridas para o rótulo de privacidade da App Store ("Privacy Nutrition Label"): tipo de dado por tipo de dado, coletado ou não, finalidade, vinculado ao usuário ou não, usado para rastrear ou não, separando o que vem do SDK de anúncios, das compras e do serviço de jogos; (b) o mesmo para a seção "Segurança dos dados" do Google Play (coletado, compartilhado, finalidade, opcional ou obrigatório, criptografia em trânsito, exclusão de dados); (c) as respostas sugeridas para os questionários de classificação etária (compras dentro do jogo: sim; anúncios: sim; caixas de recompensa: não; controles dos responsáveis: sim; verificação de idade) e o que esperar da classificação indicativa no Brasil; (d) público-alvo no Google Play e o que NÃO marcar na App Store (categoria infantil). Diga, em cada resposta, de onde ela vem na pesquisa e o que precisa ser conferido de novo com o SDK de verdade (por exemplo o relatório de privacidade do Xcode e a página de divulgação de dados do SDK de anúncios na versão usada). Marque as respostas que mudam se uma flag for ligada ou desligada (anúncios, conquistas e ranking da loja, relatório de travamentos).
2. \`docs/fase-9/pendencias.md\`, em três partes, cada item com uma linha de "por quê" e, quando houver, o prazo:
   - **O que falta configurar nas lojas** (App Store Connect, Play Console, conta de anúncios, serviços de jogos): produtos e preços, contratos e dados fiscais, testadores, ids reais de aplicativo e de bloco de anúncio, \`app-ads.txt\`, rankings e conquistas, capacidade de compra no Xcode, entitlement do sinal de idade, arquivo de privacidade do iOS, questionários, política de privacidade em página pública, identificação do fornecedor, teste fechado do Google para conta pessoal nova, id definitivo do aplicativo, compilar e testar no aparelho (nada foi compilado nesta fase), e a troca de \`STORE_MODE\` para a loja de verdade.
   - **O que precisa de advogado**: cada ponto em aberto da pesquisa (alcance do art. 49 do CDC sobre conteúdo digital já consumido; suficiência do PIN como consentimento dos responsáveis; se o sinal de idade da loja basta para o art. 14 do ECA Digital; base legal dos anúncios não personalizados para crianças e o modelo de consentimento; visão e limite de tempo de uso para os responsáveis, que a fase não implementou; canal de denúncia e avaliação de impacto do Decreto 12.880, art. 47; representante legal se a conta de desenvolvedor for estrangeira; classificação indicativa e exibição da faixa na abertura; se "mais nascimentos" no premium e a revisão de lance por anúncio cabem fora da definição de caixa de recompensa; textos finais da política e dos termos).
   - **O que precisa de contador**: comissões e taxas das lojas no Brasil (as da Apple mudaram em 2026: 10% ou 21% mais 5% de processamento; o novo modelo do Google está previsto para 30/09/2027), impostos sobre a venda de bens digitais e sobre a receita de anúncios vinda do exterior, emissão de nota, enquadramento da empresa, cadastro de comerciante nas lojas (CPF ou CNPJ), preço final em reais.
   Feche com um calendário curto dos prazos que a pesquisa achou (fiscalização da ANPD e retorno obrigatório do sinal de idade do Google em janeiro de 2027; encerramento do SDK clássico de anúncios; prazo da biblioteca de cobrança do Google).`

phase('Documentos')
const out = await parallel([
  () => agent(BASE + E2A, { label: 'docs:politica-e-termos', phase: 'Documentos' }).then(text => ({ key: 'politica-termos', text })),
  () => agent(BASE + E2B, { label: 'docs:formularios-pendencias', phase: 'Documentos' }).then(text => ({ key: 'formularios-pendencias', text })),
])
return out.filter(Boolean)
