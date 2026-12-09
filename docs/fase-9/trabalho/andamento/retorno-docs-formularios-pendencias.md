# Retorno: formulários e pendências

Os dois documentos foram conferidos e completados. Não mexi em código, não rodei testes e não fiz commit. `docs/fase-9/pendencias.md` já existia (uma tentativa anterior o gravou em 06/12), ao contrário do que dizia a tarefa: continuei a partir dele.

## Arquivos

### 1. `/home/user/Game-dev/docs/legal/formularios-das-lojas.md` (existia; conferido e completado, 670 linhas)
- **Rótulo de privacidade da App Store:** separado por quem coleta (SDK de anúncios, compras, Game Center, relatório de travamentos, e o que nunca é coletado). Cada tipo de dado diz se é coletado, a finalidade, se é vinculado ao usuário e se serve para rastrear, com a fonte e o que conferir no relatório de privacidade do Xcode.
- **Segurança dos dados do Google Play:** coletado, compartilhado, finalidade e opcional ou obrigatório. Ganhou uma tabela própria de compras. Traz também criptografia em trânsito, exclusão de dados, ID de publicidade, "contém anúncios" e sinal de idade.
- **Questionários de classificação (Apple e IARC) e público-alvo:** respostas sugeridas, a faixa esperada no Brasil (12 ou 14 anos), o público-alvo do Google Play e o que não marcar na App Store. As respostas que mudam com uma flag (anúncios, conquistas e ranking da loja, relatório de travamentos) estão marcadas, e há uma tabela-resumo por flag.

Correções feitas:
- A faixa de idade não é guardada: o código a lê na hora (`src/platform/ageSignal.ts`). O texto dizia que ficava no aparelho.
- O plugin do sinal de idade já está instalado. O texto dizia "falta instalar o plugin"; o que falta é a permissão da Apple e a confirmação de que as lojas respondem no Brasil.
- Data do estado do código: 09/12/2026.
- Duas frases sem apoio na pesquisa foram tiradas, entre elas a de que "o relatório do Xcode é organizado como o rótulo".
- As citações ao `CLAUDE.md` viraram "guia do repositório".

O que entrou de novo:
- O save guarda o código da transação de cada pacote de dinheiro.
- As linhas que atrasam a medição do SDK de anúncios (`DELAY_APP_MEASUREMENT_INIT`, `GADDelayAppMeasurementInit`) não vieram da pesquisa.
- As notas para a revisão da Apple dependem de telas que ainda não existem.

### 2. `/home/user/Game-dev/docs/fase-9/pendencias.md` (existia; conferido e completado, 468 linhas)
- **O que falta configurar nas lojas e contas:** todos os itens pedidos, cada um com o porquê e o prazo, terminando na troca de `STORE_MODE`. Entraram três itens novos:
  - o programa de pequenos desenvolvedores da Apple (decidir com o contador);
  - concluir a store e as telas e conferir os documentos de novo antes da troca;
  - o aviso, em "Onde o jogo está hoje", de que a store e as telas ainda estão em construção.
- **O que precisa de advogado:** 18 itens, todos os pontos pedidos. Entraram:
  - tempo de guarda de pedidos e denúncias;
  - como avisar um incidente a quem não se consegue identificar;
  - revisão da tabela de bases legais da LGPD;
  - prazos de reclamação por defeito, aceite sem conta e compras por menores;
  - perda do crédito ainda não aplicado ao apagar os dados do aplicativo.

  Cada pergunta dos rascunhos de política e termos agora aponta para um item. As contagens foram corrigidas: 13 `[ADVOGADO]` em cada rascunho, sem contar a legenda.
- **O que precisa de contador e calendário:** taxas (Apple 10% ou 21% mais 5% de processamento; Google com o modelo novo previsto para 30/09/2027), impostos, nota fiscal, enquadramento, cadastro de comerciante e preço final. O calendário vai do que já venceu (agora com 01/11/2026, fim da extensão da Play Billing 7) até 2028.

## Onde fiquei em dúvida ou a pesquisa não sustentava
- **Rastreamento na App Store:** não dá para afirmar "não rastreia" nem "não vinculado" com o SDK de anúncios em modo infantil. O manifesto do SDK não foi aberto; a resposta depende do relatório do Xcode.
- **SDK de anúncios antes do aceite:** no Android ele inicia com o aplicativo. Se as linhas de atraso de medição bastam para ele não transmitir nada, só um teste de rede diz. Por isso "obrigatório" e não "opcional" no Google Play.
- **Game Center e plugins:**
  - o "nada a declarar" do Game Center vem só da regra geral, sem a documentação específica;
  - não se sabe o que os plugins de compras e de sinal de idade transmitem por conta própria;
  - não se sabe se o Console pede declaração do uso da API de sinal de idade;
  - não se sabe se a criptografia em trânsito vale para o Play Jogos.
- **Questionários:** a pesquisa só confirmou as perguntas Loot Boxes, Advertising, Parental Controls e Age Assurance da Apple, sem as definições. A lista do IARC não foi lida. As linhas de conteúdo (violência, álcool, linguagem) vêm de uma busca rápida nos textos do jogo: "aposta" e "loteria" aparecem só em sentido figurado; há champanhe no pódio e patrocinadores inventados de bebidas. O dono precisa conferir.
- **Fora da pesquisa, marcados `[CONFERIR]`:** `app-ads.txt`, o formato dos ids de produto do Google Play, a tela "contém anúncios", a pergunta sobre atrair crianças e o backup do Android (`allowBackup`).
- **Taxa atual do Google Play no Brasil:** a pesquisa não a leu. Que o Brasil entre no modelo novo é leitura de quem pesquisou.
- **Telas:** Loja, Responsáveis, Privacidade e anúncios e onde fica "Denunciar anúncio" ainda não existem. As frases sobre elas seguem a especificação e estão sinalizadas.

Outros agentes mexeram ao mesmo tempo em `docs/fase-9/trabalho/andamento/pt-d1.md` e `src/store/shopStore.ts` (aparecem no `git status`). Não toquei neles.
