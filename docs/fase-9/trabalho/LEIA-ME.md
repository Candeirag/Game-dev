# Fase 9: material de trabalho

Esta pasta guarda o que orienta a implementação da Fase 9 (issue #32) enquanto ela está em andamento.
Não faz parte do jogo. Pode ser apagada depois que o PR da fase for aprovado.

- `especificacao.md`: o contrato entre os pacotes de trabalho (save v13, tabelas, motor, compras do
  aparelho, pontes de plataforma, store, telas).
- `pesquisa/`: a conferência das 12 regras nas fontes oficiais, feita em 05/12/2026 (lei brasileira,
  App Store, Google Play e os plugins de compras e de anúncios), com as citações e os endereços nos JSON.
- `mapas/`: como o código estava antes da fase (nascimento, saves, economia, store e telas, sistema de
  design, visual e conquistas, transmissão, projetos nativos).
- `roteiros/`: os roteiros das rodadas de implementação (motor e plataforma).
- `issue-32.md`: o corpo da issue.

## Andamento

- [x] Save v13 (`career.shop`, `career.mode`), migração, saves de exemplo, tabelas `PREMIUM`,
      `CASH_PACKS`, `AD_REWARDS`, `BROADCAST_RENDER`.
- [x] Flag `shop`, build de teste (`npm run build:teste`), projeto `loja` do Playwright.
- [x] `src/config/store.ts`, `src/data/shop.ts`, `tests/storeConfig.test.ts` (seção 15).
- [x] Regra 12: `src/ui/race/frameLoop.ts` e a medição (seção 14).
- [x] Motor: pacotes de dinheiro, origens, recompensas de anúncio, desafios (seções 6 a 9).
- [ ] Compras do aparelho, responsáveis e slots (seção 10); pontes de plataforma e nativo (seção 11).
- [ ] Store (seção 12) e telas (seção 13).
- [ ] Política de Privacidade, Termos de Uso, formulários das lojas e lista de pendências.
- [ ] Testes de conformidade, e2e do build de teste, prints, simulador, PR.
