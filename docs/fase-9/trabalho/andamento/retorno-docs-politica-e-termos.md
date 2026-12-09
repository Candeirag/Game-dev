# Retorno do pacote DOCS-POLITICA-E-TERMOS

PACOTE: POLÍTICA DE PRIVACIDADE E TERMOS DE USO (Fase 9, issue #32). Só documentos; nenhum código, teste ou commit.

## Arquivos

1. `/home/user/Game-dev/docs/legal/politica-de-privacidade.md` (já existia; conferida e corrigida; 526 linhas, 40 `[PREENCHER]`, 13 `[ADVOGADO]`)
   - Diz quem responde pelos dados, o que fica só no aparelho (saves, cópia do save antigo, conquistas e Hall da Fama, compras do aparelho, PIN e escolhas dos responsáveis, aceite de anúncios, ajustes, denúncias de anúncio) e o que sai (loja nas compras, provedor de anúncios em modo não personalizado, serviço de jogos se a pessoa entrar, relatório de travamentos desligado).
   - Traz a base legal sugerida por uso, crianças e adolescentes (LGPD art. 14; ECA Digital), controle dos responsáveis, aceite de anúncios e retirada, direitos, como apagar, retenção, segurança, mudanças, contato, encarregado e canal de denúncia (art. 28).
   - A versão resumida "Privacidade em uma página" existe no fim, e há a lista de leis citadas.

2. `/home/user/Game-dev/docs/legal/termos-de-uso.md` (novo; 630 linhas, 43 `[PREENCHER]`, 13 `[ADVOGADO]`)
   - 22 seções: quem oferece (Decreto 7.962/2013), o que é o jogo, classificação indicativa, aceite, licença, grátis e pago, os três tipos de compra, como a compra funciona, desistência em 7 dias, o que acontece no estorno, menores e responsáveis, anúncios, saves, ranking, conduta, propriedade intelectual, mudanças, responsabilidade, lei e foro, contato e canal de denúncia.
   - Afirma com todas as letras que não há caixas de recompensa nem item pago sorteado; o dinheiro do jogo não expira, vale só no jogo, tem limite de 3 pacotes por carreira e não compra licença, reputação, idade, experiência nem interesse de equipe; nenhum trecho pede renúncia a reembolso.
   - No fim: "Termos em uma página" para dentro do jogo, a tabela de conferência dos dois textos contra as 12 regras (não publicar) e as leis citadas.

## O que corrigi na política já existente

- Nome da tela: o jogo chama de "Saves" (não "Carreiras salvas"); botões "Exportar carreira" e "Apagar".
- Nota do sinal de idade estava errada: o plugin já está instalado; falta a permissão da Apple e a confirmação de que as lojas respondem no Brasil. No iPhone a faixa só vem depois de o sistema perguntar, e o jogo só pergunta por toque na tela Responsáveis. Acrescentei isso na seção 4.4.
- Art. 25, § 4º do Decreto 12.880 trata de divergência entre sinais; o texto o citava como base para "sem sinal = menor". Reescrevi sem atribuir ao artigo o que ele não diz.
- O save guarda o código da compra do pacote de dinheiro (vai junto no arquivo exportado): estava omitido.
- O jogo também consulta a loja ao abrir e ao voltar à tela (estornos): estava omitido.
- Acrescentei: apagar dados ou reinstalar apaga o PIN; pacote comprado e ainda não aplicado some se os dados do aplicativo forem apagados; retirar o aceite não pede PIN; anúncio nunca em aviso do aparelho; nenhum dado pessoal escolhe o anúncio; a faixa de idade não é guardada.
- Troquei promessas de interface ainda não construída por `[PREENCHER]` (o que a denúncia de anúncio anota; como o jogo avisa mudança da política).
- Notas novas ao dono: o texto pressupõe `AD_POLICY.CONSENT_MODEL = 'opt-in'`; nomes das telas novas vêm da especificação.

## Dúvidas e pontos que a pesquisa não sustenta

1. **Nascimentos a mais do Dinastia (regra 1).** O premium dá mais 7 nascimentos sorteados pela semente, que quem compra não conhece antes. Descrevi como "ver e escolher qualquer um" e deixei `[ADVOGADO]` (Lei 15.211, art. 20 e art. 2º, IV; Nota Técnica MJSP 55/2026). É o ponto de maior tensão com a regra 1.
2. **Ficha de revisão de lance.** É uma nova tentativa com sorteio, ganha só por anúncio. O texto diz que a chance é a mostrada e que não garante acerto. A pesquisa recomenda "por prudência" recompensa de anúncio fixa; vale revisão.
3. **Reembolso quando a loja nega.** Quem devolve é a loja. As regras de reembolso das lojas não foram pesquisadas. Os passos e endereços estão como `[PREENCHER]`; a obrigação do dono, como `[ADVOGADO]`.
4. **Art. 49 do CDC sobre conteúdo digital já usado e início dos 7 dias:** sem texto oficial. O rascunho trata todo pedido em 7 dias como devido.
5. **Estorno de pacote no Android não é detectado sem servidor.** O texto público diz "quando a loja informa o estorno ao jogo"; a nota ao dono explica.
6. **Compra estornada conta no limite de 3 e o caixa pode ficar negativo:** `[ADVOGADO]` (risco de parecer punição ao arrependimento).
7. **Fora da pesquisa, marcados no texto:** aceite sem conta e compras por menores (Código Civil), foro (CDC), prazos de reclamação por defeito, artigos 7º, 18, 33 e 41 da LGPD, requisitos das lojas para termos próprios, papel de cada empresa na LGPD, transferência internacional, encarregado, prazo de resposta ao titular. A menção ao Procon e ao consumidor.gov.br também não vem da pesquisa.
8. **Anúncio antes do aceite:** pelo código, a consulta de consentimento do componente do Google só roda depois do cartão do jogo; pede confirmação com captura de rede.
9. **Telas ainda não existem** (`shopStore`, Loja, Responsáveis, Privacidade, `src/data/legal.ts`): as frases sobre elas seguem a especificação. Fica por confirmar: onde a classificação indicativa aparece, o que acontece com carreira de desafio em andamento se o Dinastia for estornado, se o ranking está ligado.
10. **Tempo de uso** (Lei 15.211, arts. 17 e 18) ficou fora da fase; os textos não prometem.
11. **`android:allowBackup="true"`:** os dois textos contam a cópia de segurança do sistema ao jogador; decisão do dono manter ou desligar.
12. **Classificação indicativa:** `[PREENCHER]`. A tendência de 12 ou 14 anos está só em nota ao dono.
13. `docs/fase-9/pendencias.md` é de outro pacote e ainda não existe: os 26 `[ADVOGADO]` dos dois textos precisam entrar lá.
