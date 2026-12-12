# Fase 8: verificação manual no aparelho

Roteiro para jogar e aprovar a Fase 8 (equilíbrio, correções e desempenho) no celular, com a tela
deitada. Leva uns 40 minutos. Marque cada caixa; o que não passar, anote no fim (tela, passo e o que
aconteceu) e mande junto com o print.

**Antes de começar**

- [ ] Instale o build da fase no aparelho (`npm run app:sync` e o projeto do Android ou do iPhone).
- [ ] Antes de atualizar, exporte um save da versão que está no aparelho (Saves → "Exportar
      carreira (.json)"), ou
      tenha à mão um arquivo de `tests/fixtures/v11` (por exemplo `dinastia-segunda-geracao.json`,
      uma carreira de 41 temporadas). Ele é usado no passo 10.
- [ ] Jogue com o aparelho deitado. Nenhum texto deve ficar cortado, sobreposto ou escondido atrás
      da barra do pé da tela, e todo botão tem de ser fácil de acertar com o polegar.

## 1. Abrir o jogo e avançar sem travar

- [ ] Abrir o jogo até o menu leva poucos segundos e o menu responde ao primeiro toque.
- [ ] Com um save longo no slot automático, "Continuar" leva ao Painel sem a tela congelar.
- [ ] Em qualquer etapa, cada toque (treino, classificação, largada, "Concluir etapa e salvar",
      voltar ao Painel) muda a tela na hora. A gravação vem depois: o indicador do topo mostra
      "Salvando" e logo "Salvo em …", sem prender a tela.
- [ ] Tocar rápido em dois botões seguidos (duas decisões, por exemplo) funciona e o save fica com
      a última escolha (saia para o menu e entre de novo para conferir).

Referência medida no computador, com a CPU 4× mais lenta (perto de um celular médio):
`npm run perf` (veja `scripts/medir-desempenho.mjs`). No aparelho, o que vale é a sensação: nenhum
toque deixa a tela parada por mais de meio segundo.

## 2. Começar uma carreira

- [ ] Menu → "Nova carreira": a tela **Nascimento** sorteia a origem e a ficha se revela aos poucos
      (com "menos movimento" ligado em Ajustes, só esmaece).
- [ ] "Sortear de novo" refaz o sorteio e mostra quantos sorteios restam; voltar ao menu e entrar de
      novo não devolve sorteios nem muda o nascimento.
- [ ] "Continuar" leva a **Crie seu piloto**: identidade, perfil de piloto, pontos livres e equipe
      de estreia; o nascimento sorteado aparece aplicado.
- [ ] A carreira começa no **Kart Regional**, no Painel, com as metas da etapa, da temporada e de
      longo prazo preenchidas.

## 3. A primeira etapa inteira

Cronometre: **uma etapa jogada inteira (sem "Simular até o fim") leva de 2 a 4 minutos.** Anote o
tempo das três primeiras etapas.

- [ ] Cartões de decisão no Painel: um por vez, com o contador ("Decisão 1 de 2"). A escolha
      resolve na hora e o desfecho diz o que mudou, com ícone, texto e seta (não só cor).
- [ ] Fim de semana → "Iniciar fim de semana" → treino livre (escolha o programa) → classificação
      (escolha a abordagem) → grid de largada com a previsão do tempo.
- [ ] "Ir para a largada": a corrida começa pelo lance da largada. Cada opção mostra a chance e o
      que se perde se der errado; "Deixar com o piloto" deixa o estilo dele decidir.
- [ ] Durante a corrida, os lances decisivos (ataque, defesa, chuva, última volta, parada) param a
      transmissão e esperam a resposta; o desfecho aparece em palavras ("Deu certo", "Deu errado").
- [ ] O rádio do engenheiro aparece na faixa de baixo (pneu caindo, carro chegando, janela de
      parada) e some sozinho.
- [ ] O painel de pneus (gaveta "Piloto") mostra o desgaste em número e palavra e até quando o pneu
      aguenta; nos monopostos, a janela ideal de parada.
- [ ] "Simular até o fim": os lances que faltam ficam com o piloto e o resultado diz "Decidido pelo
      piloto" em cada um.
- [ ] O resultado lista os lances com a chance de cada um; "Concluir etapa e salvar" volta ao fim de
      semana da próxima etapa sem travar.

## 4. Várias etapas seguidas

- [ ] Jogue 4 ou 5 etapas seguidas (algumas inteiras, outras com "Simular até o fim"). A partir da
      segunda, o jogo continua rápido: nada fica mais lento com o save crescendo.
- [ ] Os cartões novos aparecem depois de cada etapa; nenhum texto de cartão se repete na mesma
      carreira.

## 5. Nomes das categorias de kart e das pistas

- [ ] Na barra do topo aparecem **Kart Regional**, **Kart Brasileiro** e **Kart Mundial** (com o
      ano), inteiros, e os mesmos nomes no contrato (Equipe → Contrato) e nas propostas (Carreira).
- [ ] Os nomes por extenso são "Campeonato Regional de Kart", "Campeonato Brasileiro de Kart" e
      "Campeonato Mundial de Kart". Nenhum "Kart Nacional" ou "Kart Internacional" em tela nenhuma.
- [ ] Frases com nome de pista usam a preposição certa: "no Kartódromo …", "na Pista …", "no
      Autódromo …" (cartões, notícias, momento marcante, histórico).

## 6. Fechamento do ano e propostas

- [ ] A última etapa termina em "Temporada encerrada" sem a tela congelar.
- [ ] Momento marcante (primeira vitória, primeiro título): a tela aparece no lugar do Painel;
      "Salvar imagem" funciona (no aparelho, abre o compartilhamento) e "Continuar" volta ao jogo.
- [ ] Os avisos de conquista e de Hall da Fama aparecem no canto e saem sozinhos.
- [ ] **Cerimônia de premiação** (link no Painel): Piloto do ano, Revelação, Ultrapassagem do ano e
      Equipe do ano, com o seu marcado. A Ultrapassagem do ano não conta as disputas dos lances
      decisivos.
- [ ] Carreira: as propostas com a categoria, a equipe e o que cada uma exige; "Negociar" e
      "Assinar" (ou "Cumprir o contrato"). Assinar abre a temporada nova na Etapa 1.

## 7. Portas na tela Caminhos

Abra Caminhos pelo Painel ("Ver caminhos"), no meio do ano e no fechamento.

- [ ] Sempre há pelo menos uma porta aberta; quando o ano fecha sem nenhuma, aparece o aviso "Sem
      porta" e, no fechamento seguinte, o investidor de último recurso.
- [ ] **Academia** ("Entrar na academia") e **vaquinha** ("Fazer a vaquinha", com o valor): agora
      abrem com mais facilidade que antes.
- [ ] **Investidor**: ficou mais caro; o valor aparece no botão ("Pagar esta vaga com o investidor
      (…)") e pede confirmação.
- [ ] Trabalho paralelo: dá para trocar a qualquer hora; o dinheiro por etapa entra no caixa e o
      treino rende menos enquanto ele durar.

## 8. Talentos e defeitos ao longo das temporadas

- [ ] Piloto → Nascimento: os traços começam "Oculto" e vão sendo revelados com as temporadas,
      **no máximo um por temporada**.
- [ ] Uma escolha de cartão liberada por traço só aparece com o traço já revelado, marcada com ele.

## 9. Ano de transição, sucessão e dinastia

- [ ] Carreira → "Pendurar o capacete" no meio do ano: o Painel avisa que a proposta vale até a
      próxima etapa; Carreira mostra o ano de transição (Mentoria, Comentários na TV, Imagem de uma
      marca), com os cachês novos. Uma opção indisponível diz o motivo por escrito.
- [ ] No fechamento logo depois de parar, o ano de transição vale pela temporada inteira.
- [ ] Sucessão ("Quem assume a família?"): o que se sabe de cada herdeiro; para um filho piloto, as
      vagas Mesma força, Equipe da frente (paga pela herança) e Equipe da família, que pode estar
      um degrau acima ou abaixo da categoria de agora.
- [ ] Vida → Dinastia: a árvore com as gerações e o placar.

## 10. Abrir um save antigo

- [ ] Importe o save de versão anterior (menu → "Importar save (.json)", ou Saves → "Importar
      arquivo"): ele abre e continua jogável do ponto em que estava, com os nomes de hoje.
- [ ] Depois da primeira gravação, Saves mostra "Cópias de formatos anteriores" com o save original;
      "Exportar cópia (.json)" baixa o arquivo como era.
- [ ] Apagar o slot não apaga essa cópia.

## 11. Ajustes (rápido)

- [ ] Texto muito grande: as telas principais continuam cabendo e tocáveis.
- [ ] Menos movimento: nada desliza nem dá zoom, só esmaece; a câmera da corrida fica parada.
- [ ] Modo para daltônicos: as cores trocam e nenhuma informação fica só na cor.

## Resultado

- [ ] Aprovado.

Problemas encontrados (tela · passo · o que aconteceu):

-
