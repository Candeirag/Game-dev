Fase 9 da grande atualização: **monetização e loja**. Tudo em modo de teste: nada cobra de verdade até as contas das lojas serem configuradas. Branch `claude/fase-9-monetizacao-loja-67cakw` (a sessão de trabalho só envia para esse nome), um PR só, com base em `fase-8-equilibrio` (a Fase 8, PR #31, ainda não foi mesclada; a Fase 9 parte dela e o save passa de v12 para v13).

Princípio: vender identidade, conveniência e conteúdo. O caminho até o topo é grátis para todos. A única venda que mexe em resultado é o dinheiro do jogo, caro e com regras.

## Escopo

1. **Premium "Dinastia"** (compra única): escolher a origem e o país de nascimento (as origens bloqueadas da Fase 2, que hoje são só texto e cadeado: ganham regra no motor), modos de jogo, sem anúncios, 3 saves a mais e os nascimentos a mais.
2. **Modos de jogo** (só premium): desafios ("chegar ao topo antes dos 22 anos", "nascer com pouco e ser campeão por uma equipe pequena", "sem nunca fechar o ano no vermelho") e um desafio semanal igual para todos, com ranking pelo Game Center e pelo Google Play Games.
3. **Loja de visual**: capacete, macacão, pintura do kart e do carro, número, comemoração no pódio e coleções.
4. **Anúncios com recompensa**, sempre opcionais e com o resultado escrito antes: mais uma proposta de patrocínio, voltar de lesão uma etapa antes, rever um lance que deu errado.
5. **Anúncio curto entre temporadas**, nunca com a corrida aberta; some no premium.
6. **Dinheiro do jogo** ("investimento" e "patrocinador da família"): paga a vaga, mas não substitui licença, reputação, idade nem interesse da equipe; no máximo 3 compras por save; fica quieto na loja (nenhuma tela de aperto mostra ou leva até ele).
7. **Controle dos responsáveis** (PIN) em Ajustes, que bloqueia compras e anúncios, preparado para o sinal de idade das lojas; privacidade e consentimento fáceis de achar.
8. **Técnico**: compras por plugin do Capacitor com "Restaurar compras"; anúncios não personalizados; preços num arquivo de configuração (valores provisórios, a definir pelo dono); tudo atrás de feature flags; estorno retira o item ou o dinheiro sem quebrar o save.
9. **Regra 12**: a transmissão da corrida deixa de redesenhar a tela quando nada muda (teto de quadros, parada com a página oculta), medida antes e depois.
10. **Documentos**: rascunho de Política de Privacidade e de Termos de Uso com `[PREENCHER]`, texto para os formulários de privacidade da Apple e do Google, lista do que falta configurar nas lojas e do que precisa de advogado ou contador.

## As 12 regras: o que a conferência nas fontes oficiais achou (05/12/2026)

Conferi as regras nas páginas oficiais (Planalto, ANPD, MJSP, Apple e Google Play). **Confirmadas, com estas diferenças para as notas de 03/12/2026:**

- **Regra 1 (caixas de recompensa).** Confere (Lei 15.211/2025, art. 20 e art. 2º, IV; vigência em 17/03/2026 pela Lei 15.352/2026; Decreto 12.880/2026, art. 23, § 1º). Duas precisões: a lei fala em jogos "direcionados a crianças e adolescentes ou de acesso provável por eles", e a ANPD presume acesso provável para todo jogo eletrônico; e o MJSP (Nota Técnica 55/2026, de 15/10/2026) entende que pagar com moeda do jogo comprada também é pagamento. Consequência no desenho: nada que se compra dá sorteio, nova tentativa de sorteio ou aumento de chance. Por isso (a) o premium não "vende sorteios": mostra mais nascimentos da mesma semente e deixa escolher qualquer um deles, e (b) a revisão de lance (que é uma nova tentativa) só vem do anúncio opcional, nunca de item pago.
- **Regra 3 (compras).** Confere (Lei 14.852/2024, art. 17). O artigo fala em "crianças"; para adolescentes vale a ferramenta de supervisão do ECA Digital (art. 18, II). Há regulamento novo do Marco Legal (Decreto 13.138, de 14/10/2026), que só remete ao Decreto 12.880. O ECA Digital também pede que o responsável veja e limite o **tempo de uso** (arts. 17 e 18): não está nas 12 regras e ficou de fora desta fase (ver "Fica de fora").
- **Regra 6 (pagar só pela loja).** **Mudou como regra da Apple**: desde 18/06/2026, por causa do acordo com o Cade, a App Store no Brasil permite pagamento alternativo e oferta externa, de forma opcional e com condições (proibida para menores de 18 a oferta em site). Para quem usa só a compra da loja nada muda, e é o que a fase faz: a frase continua valendo como escolha do jogo. As comissões da Apple no Brasil também mudaram (10% ou 21%, mais 5% de processamento).
- **Regra 9.** O conteúdo confere; a numeração mudou: a 3.2.2(vi) está vazia, e a regra mora na 5.1.2(i) e na 5.1.1(ii).
- **Pedido de rastreamento no iPhone.** Como os anúncios são não personalizados para todos e o jogo não rastreia, o pedido de rastreamento (ATT) **não deve aparecer**: a Apple só o exige para rastrear, e pedi-lo sem necessidade vai contra a 5.1.1(iv). A fase deixa a ponte preparada e desligada, sem a chave `NSUserTrackingUsageDescription`.
- **Regra 10.** Confere. Complemento: declarar publicidade põe o app na faixa A12 da tabela brasileira da Apple.
- **Classificação indicativa.** A norma vigente é a Portaria MJSP 1.048/2025 (a 502/2021 foi revogada). Com o eixo "interatividade", em vigor para aplicativos desde 17/03/2026, anúncio dentro do jogo tende a 12 anos e compra com dinheiro real a 14. O jogo provavelmente não sai como "livre".
- **Sinal de idade.** A lei manda o aplicativo receber o sinal de idade das lojas (art. 14). Apple: Declared Age Range API, no Brasil desde 24/02/2026, só quando o usuário ou o responsável aceita compartilhar. Google: Play Age Signals em beta, retorno obrigatório no Brasil a partir de janeiro de 2027. A ANPD prevê fiscalizar a partir de janeiro de 2027.
- **Google Play.** Para jogo no Brasil a regra 6 confere (os programas de cobrança alternativa do Google não alcançam jogos no Brasil). Novidades: (a) os parâmetros de público infantil que as notas citavam (tratamento infantil e menor de idade de consentimento) foram **descontinuados** em favor do "tratamento por idade"; o plugin de anúncios da linha do Capacitor 8 ainda só expõe os antigos, que continuam aceitos; (b) a política de Famílias pede que anúncio com recompensa mostrado a criança possa ser fechado depois de 5 segundos e proíbe anúncio de tela cheia ao abrir o jogo ou no começo de uma etapa; (c) o Google **não** exige botão próprio de denúncia de anúncio (a Apple exige: a fase mantém); (d) o preço mostrado no jogo tem de ser o que a loja informa, e o dinheiro de verdade tem de ficar bem separado do dinheiro do jogo (a carreira brasileira usa "R$" para os dois); (e) a Play Billing Library 7 venceu: o plugin escolhido usa a 9; (f) novo modelo de taxas do Google previsto para o resto do mundo em 30/09/2027.
- **Versões.** O Capacitor 9 saiu em 01/12/2026 e os plugins "mais recentes" já pedem a 9: a fase fixa a linha 8 (`@capgo/native-purchases@8.11.2`, `@capacitor-community/admob@8.5.1`). O SDK de anúncios clássico do Google entrou em modo de manutenção (encerra em 30/06/2028).
- **Estorno sem servidor.** No iPhone o estorno aparece no aparelho (inclusive de pacote de dinheiro). No Android, premium e visual somem da consulta de compras, mas o estorno de pacote de dinheiro já consumido **não é detectável sem servidor**: fica como pendência.
- **Arrependimento (regra 4).** O texto do CDC confere; não há texto oficial dizendo se o art. 49 alcança conteúdo digital já consumido. A fase trata todo estorno como devido. Ponto para advogado.

## Decisões de desenho que o dono pode querer rever

- **Valor dos pacotes**: parte do preço da vaga mais cara da categoria atual do piloto (0,5×, 1× e 2×), mostrado antes da compra, sem sorteio. Compra estornada continua contando no limite de 3.
- **Origens**: cada origem troca uma coisa por outra de peso parecido; nenhuma pode levar mais longe, em média, do que a família humilde (calibrado no simulador). "Nascer em outro país" escolhe o país; a escada continua a mesma (o texto "outra escada" será reescrito para o que a regra faz).
- **Compras nascem restritas**: sem sinal de idade de adulto, a primeira compra pede que um responsável crie o PIN.
- **Anúncios**: cartão próprio antes do primeiro anúncio; quem recusa não vê anúncio (nem o do intervalo). É a leitura mais cautelosa; virar "só aviso" é uma chave de configuração.
- **Premium e recompensas**: o premium recebe a proposta extra e a recuperação sem assistir; a revisão de lance continua pedindo o anúncio opcional (regra 1).
- **Desafios e desafio semanal**: sem pacote de dinheiro e sem recompensa de anúncio.

## Plano

1. **Fundação**: flags (`shop` nova; build de teste), configuração da loja, tabelas em `balance.ts`, save v13 com migração e fixtures. Em paralelo, a regra 12 (transmissão).
2. **Motor**: pacotes de dinheiro e estorno; origens e país; recompensas de anúncio e revisão de lance; desafios e desafio semanal. Cada um com testes.
3. **Aparelho e plataforma**: compras do aparelho (fora do save), responsáveis e consentimento; pontes de compras (loja simulada e plugin), anúncios, sinal de idade e ranking; configuração dos projetos nativos.
4. **Store e telas**: Loja, Modos de jogo, Responsáveis, Privacidade, nascimento com premium, anúncio de teste, corrida; componentes novos no kit e no catálogo.
5. **Conferência**: testes de navegador no build de teste, prints, documentos legais e de loja, revisão, `npm run check`, simulador (seções 1 a 13 idênticas às da Fase 8) e PR.

## Fica de fora

- Energia que acaba e trava o jogo, recompensa diária por abrir, caixas pagas com prêmio aleatório (nem agora, nem depois).
- Cobrança de verdade: produtos, preços, contratos, ids de anúncio e rankings nas lojas (lista no PR).
- Plugin nativo do sinal de idade e do ranking (as pontes ficam prontas; os plugins dependem das contas e de compilação no Mac).
- Visão e limite de tempo de jogo para os responsáveis, canal de denúncia com atendimento e avaliação de riscos para crianças (ECA Digital): anotados como pendência jurídica.
- Compilação dos projetos Android e iOS (o ambiente de trabalho não tem o SDK do Android nem o Xcode).

## Pronto quando

- Dá para ativar o premium em modo de teste e ver as origens liberadas.
- Testes das regras do dinheiro do jogo (limite de 3; licença, reputação, idade e interesse continuam valendo).
- Teste de "nenhum item pago com resultado aleatório".
- Nenhum anúncio durante a corrida; anúncios sempre em modo não personalizado.
- Controle dos responsáveis bloqueando compras e anúncios.
- Estorno remove o item ou o dinheiro sem quebrar o save.
- Saves das versões 1 a 12 abrindo e jogáveis; v13 com migração e degrau testado.
- Relatório do simulador idêntico ao da Fase 8 (seções 1 a 13) e relatórios das origens.
- `npm run check` passando; PR com como testar no modo de teste, prints, a tabela das 12 regras, o que falta configurar nas lojas e o que precisa de advogado ou contador. O dono joga e aprova; sem merge.
