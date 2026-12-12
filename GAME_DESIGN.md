# Game Design: Apex Motorsport Dynasty

## Visão

Um simulador de carreira de automobilismo: o jogador vive a trajetória de um piloto, do kart regional em uma equipe modesta até o Grand Prix Mundial, e depois a de uma família inteira. A Fase 1 entregou um campeonato de kart jogável. A Fase 2 fez disso uma carreira completa, em que resultados, dinheiro, contratos, relações e eventos se influenciam. A Fase 3 acrescenta a vida fora do carro: patrimônio, família, aposentadoria, gestão de equipe, morte e sucessão.

**Pilares**

1. **Decisões que importam.** Treino, classificação, estratégia, ritmo de corrida, negociação, dinheiro e imprensa: cada escolha tem custo e benefício.
2. **Simulação crível.** Resultados nascem de atributos, equipamento, pista, clima e condição do piloto, com sorte limitada e explicável.
3. **Sistemas interligados.** Um toque na pista vira dano (conta a pagar), punição (grid da próxima etapa), rivalidade (mais risco nas disputas), investigação (decisão do jogador) e queda na confiança da equipe (contrato).
4. **Progressão conquistada.** Subir de categoria exige resultados, licença, reputação, experiência, idade, dinheiro e uma equipe interessada.
5. **A carreira é da família.** O piloto envelhece, para de correr e morre; o dinheiro, a equipe e o sobrenome passam adiante. O save não tem fim.

## Loop principal

```
Entre etapas:    decisões pendentes (eventos) → treino (foco e intensidade) →
                 finanças e investimentos → mensagens
Fim de semana:   treino livre (programa) → classificação (abordagem) →
                 estratégia de pneus → corrida (roda sozinha e pausa em 2 a 4 lances
                 decisivos; ritmo, boxes e ordens de equipe continuam à mão)
Após a etapa:    pontos → dinheiro → condição → licença → relações →
                 patrocinadores → evolução → interesse das equipes → eventos
Fim de temporada: reputação e licença → contas do ano (patrimônio e imposto) →
                 família (temporada dos filhos, relação do casal) →
                 contrato e academia → propostas e negociação →
                 mercado de pilotos → novo ano (eventos de família)

Depois das pistas (modo dirigente):
Entre etapas:    decisões de gestão → equipe técnica, instalações, pesquisa
Fim de semana:   treino e classificação dos dois pilotos → corrida simulada
Após a etapa:    caixa da equipe → pesquisa e melhorias → evolução das rivais
Fim de temporada: avaliação e prêmio → patrimônio, imposto e família →
                 pilotos e patrocinadores → cargos, compra ou fundação
A qualquer fim de ano: mortalidade → sucessão → herdeiro (piloto ou dirigente)
```

## A escada

| Degrau | Categoria          | Etapas | Corrida                                                             | Vaga por ano             | Requisitos (licença · reputação · experiência · idade) |
| ------ | ------------------ | ------ | ------------------------------------------------------------------- | ------------------------ | ------------------------------------------------------ |
| 1      | Kart Regional      | 10     | sem paradas                                                         | € 16 a 30 mil            | início da carreira                                     |
| 2      | Kart Brasileiro    | 10     | sem paradas                                                         | € 60 a 100 mil           | 2 pts · 10 · 26 · 13 anos                              |
| 3      | Kart Mundial       | 10     | sem paradas                                                         | € 300 a 480 mil          | 8 pts · 18 · 34 · 14 anos                              |
| 4      | Fórmula Júnior     | 10     | 28 min; safety car, bandeira vermelha, clima variável               | € 650 mil a 1 mi         | 12 pts · 25 · 40 · 15 anos                             |
| 5      | Fórmula Sprint     | 10     | 40 min; + safety car virtual e ordens de equipe                     | € 3 a 4,5 mi             | 18 pts · 36 · 50 · 16 anos                             |
| 6      | Fórmula Elite      | 12     | 58 min; + parada obrigatória (dois compostos) e combustível         | € 8 a 12 mi              | 25 pts · 48 · 58 · 17 anos                             |
| 7      | Grand Prix Mundial | 14     | 82 min; + três compostos, intermediário, classificação eliminatória | salário de € 0,6 a 14 mi | 60 pts · 60 · 64 · 18 anos                             |

Os nomes das categorias, dos veículos e das licenças são do próprio jogo, sem marcas reais, e saem todos de `src/domain/categoryNames.ts` (os identificadores internos `f4`, `f3`, `f2` e `f1` continuam os mesmos nos saves).

Cada categoria tem um nome só: o rótulo curto das telas é a abreviação do nome completo (Campeonato Brasileiro de Kart, Kart Brasileiro; Campeonato Mundial de Kart, Kart Mundial), e a licença leva o rótulo curto (Licença de Kart Brasileiro).

Do Kart Brasileiro é possível ir direto para a Fórmula Júnior, como na vida real. Além dos requisitos esportivos, é preciso uma proposta de uma equipe do degrau de cima e dinheiro para a vaga.

### Requisitos de promoção

- **Resultados e licença.** Cada temporada rende pontos de licença pela posição final (por exemplo, Fórmula Sprint: 30, 25, 20, 15, 12…; Fórmula Elite: 40 para os três primeiros). Vale a soma das últimas três temporadas. O Grand Prix Mundial exige 60 (eram 40 até a Fase 8: um pódio na Fórmula Elite e mais uma temporada entre os cinco primeiros, ou três temporadas entre os cinco primeiros), na lógica das licenças por pontos do automobilismo.
- **Reputação.** Prestígio de 0 a 100, ancorado ao degrau: cada temporada tem uma nota (base da categoria + bônus da posição) e a reputação anda metade do caminho até ela, mais 0,5 por vitória. Bases: 5, 15, 27, 38, 50, 62 e 74. Bônus: campeão +22, vice +18, 3º +15, até 5º +13, até 10º +6, até 15º 0, abaixo −5. Um campeão regional fica perto de 20, não de 100; quem termina sempre entre os cinco primeiros cumpre o requisito do degrau seguinte a cada ano.
- **Experiência.** O atributo cresce só competindo: +1,6 por etapa × (1 − exp/110).
- **Idade.** Mínima por categoria, contada para a temporada seguinte.
- **Finanças.** A temporada precisa se pagar (patrocínios, salário e academia cobrem vaga, custo de vida e treino) ou o saldo projetado não pode passar do limite de crédito (30% do custo líquido da vaga).
- **Proposta de equipe.** Depende do interesse (ver Mercado).

## Nascimento

Cada carreira começa com um nascimento sorteado pela semente, como num jogo de vida. No jogo grátis todos nascem numa família humilde no Brasil. A versão premium escolhe a origem da família e, em "Nascer em outro país", o país (Fase 9). A origem é escolha, não sorteio, e não é vantagem vendida: cada uma troca uma coisa por outra, todas começam no kart regional, numa equipe de estreante, e o simulador confere que todas chegam ao mesmo lugar que a família humilde, dentro do ruído da amostra (`docs/simulador/fase-9-origem-*.txt`). Os números estão em `ORIGIN_RULES`.

- **Família de piloto:** reputação inicial maior e mais interesse das equipes nas primeiras temporadas; em troca, nesse período um bom resultado rende menos reputação (a comparação com quem correu antes na família).
- **Família de empresários:** mais economias e ajuda da família por mais temporadas; em troca, enquanto a ajuda durar, a reputação sobe mais devagar e os patrocinadores ficam um porte abaixo do que o resultado atrairia.
- **Família de mecânicos:** o treino rende um pouco mais, a carreira toda, e o equipamento do kart custa menos; em troca, menos economias e uma temporada a menos de ajuda.
- **Nascer em outro país:** nasce fora e cresce no Brasil (a cidade continua sendo a do sorteio); a nacionalidade muda o símbolo da moeda, a mudança para um polo de fora do país custa menos e o comércio do bairro paga menos.

O sorteio pode ser refeito três vezes antes de começar. A versão premium mostra até sete nascimentos a mais da mesma semente e deixa escolher qualquer um dos que já apareceram (Fase 9). Recarregar a página não dá sorteio novo: o rascunho fica no aparelho até a carreira começar.

**Família.** A cidade (metade nasce num bairro da periferia de São Paulo, metade numa cidade do interior paulista), as profissões da mãe e do pai e quanto a família pode ajudar. Cada profissão tem uma faixa de renda (1 a 3); a soma das duas define:

| Renda somada | Economias (caixa inicial) | Ajuda por ano | Por quantos anos |
| ------------ | ------------------------- | ------------- | ---------------- |
| 2            | € 16 mil (±15%)           | € 20 mil      | 3                |
| 3            | € 19 mil                  | € 22 mil      | 3                |
| 4            | € 22 mil                  | € 24 mil      | 4                |
| 5            | € 25 mil                  | € 26 mil      | 4                |
| 6            | € 28 mil                  | € 28 mil      | 4                |

Antes do nascimento, todo estreante tinha € 30 mil e € 24 mil por ano durante cinco anos. A família pobre ajuda menos e por menos tempo. A ajuda por ano subiu € 4 mil na Fase 8: com os cartões de dinheiro da Fase 5, a mediana do caixa no fim do primeiro ano tinha caído de € 17 mil para € 13,7 mil.

**Interior.** Quem nasce no interior começa na equipe menor do kart regional (a única que aceita um piloto que mora longe), paga € 500 de viagens a cada etapa e treina 10% menos (menos estrutura) enquanto correr no Brasil. Depois da segunda etapa vem a **Mudança para São Paulo**: mudar com a família (€ 8 mil, −5 de moral), morar com os tios (€ 3 mil, −12 de moral) ou ficar mais um ano (a pergunta volta na temporada seguinte).

**Corpo e mente** (0 a 100, em torno de 50; dois terços dos pilotos ficam entre 35 e 65):

| Aptidão      | Ficha inicial (por ponto acima ou abaixo de 50) | Ao longo da carreira                                                                                   |
| ------------ | ----------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Reflexo      | Velocidade +0,12; ultrapassagem +0,06           | Reação na largada (dispersão até 30% menor)                                                            |
| Físico       | Concentração +0,08; chuva +0,08                 | Cansaço até 40% menor nas provas longas (nada no kart, inteiro a partir de 60 minutos); ritmo na chuva |
| Inteligência | Leitura de corrida +0,12; gestão de pneus +0,08 | -                                                                                                      |
| Frieza       | Consistência +0,10; defesa +0,08                | Disputas de posição; na última volta, disputa mais firme e até 35% menos erros                         |
| Carisma      | -                                               | Propostas de patrocínio até 20% maiores (ou menores) e satisfação dos patrocinadores                   |

A média de reflexo, físico, inteligência e frieza soma 0,3 ponto de potencial por ponto acima de 50 (e tira, abaixo de 50), até 5 pontos para cada lado: um nascimento muito bom leva o talento natural de 92 a 97, e um muito ruim deixa o piloto técnico em 81. Até a Fase 8 eram 0,1 por ponto (um ponto, raramente dois), e o potencial era quase todo do perfil escolhido.

**Talentos e defeitos ocultos.** Dezesseis no catálogo, em oito pares opostos. Cada piloto nasce com três: um talento, um defeito e um terceiro qualquer (nunca os dois de um par). Ficam como "?" na ficha e já agem desde a primeira corrida; a pista revela cada um, com uma mensagem, e o par tem o mesmo tipo de gatilho, para o jogador não saber qual dos dois tem até acontecer. As descobertas vêm aos poucos (Fase 8): no máximo uma por temporada. Se a situação de um traço acontece numa temporada que já teve a sua descoberta, ele continua oculto e aparece quando ela se repetir numa temporada seguinte; se duas situações acontecem na mesma etapa, um sorteio escolhe qual aparece. Num piloto típico, as três descobertas ficam uma em cada uma das três primeiras temporadas (a da batida pode demorar mais).

| Talento              | Defeito                | Revelado                                                             | Efeito                                                          |
| -------------------- | ---------------------- | -------------------------------------------------------------------- | --------------------------------------------------------------- |
| Gênio na chuva       | Medo de chuva          | numa corrida com pista molhada                                       | ±0,15% de tempo de volta com a pista encharcada; erros          |
| Largada fulminante   | Largada sonolenta      | numa largada com 2 posições ganhas (ou perdidas) na volta 1          | reação e 0,25 s na volta de largada                             |
| Poupa pneus          | Gasta pneus            | numa corrida completa numa pista de alto desgaste                    | desgaste −12% (ou +14%)                                         |
| Aprende rápido       | Aprende devagar        | no balanço de uma temporada                                          | treino +20% (ou −15%)                                           |
| Voa na classificação | Trava na classificação | numa classificação à frente (ou atrás) do companheiro                | ±0,1% na volta lançada                                          |
| Corpo de ferro       | Frágil                 | numa batida (abandono por batida ou colisão, ou dano forte no carro) | chance de lesão ×0,5 (ou ×1,8)                                  |
| Pilotagem limpa      | Pavio curto            | num toque com outro carro                                            | toques nas disputas ×0,7 (ou ×1,4, com ataque mais forte)       |
| Brilha nas estreias  | Nervos nas estreias    | numa estreia                                                         | ritmo e erros na primeira corrida numa categoria ou equipe nova |

Os mesmos traços entram nas chances dos lances decisivos (Fase 4; ver "Lances decisivos"): o gênio na chuva vê chances melhores com a pista molhada, a largada fulminante na largada, quem poupa pneus no overcut, a frieza na última volta, e o pavio curto toca mais quando um lance dá errado. A chuva que chega no meio da corrida também revela o gênio na chuva (ou o medo de chuva). O herdeiro de uma dinastia e as carreiras de saves anteriores não têm nascimento sorteado.

## Piloto

### Atributos (0 a 100)

| Atributo                | Efeito na simulação                                                                        |
| ----------------------- | ------------------------------------------------------------------------------------------ |
| Velocidade              | 64% da nota de ritmo no seco.                                                              |
| Consistência            | 10% do ritmo. Reduz o desvio das voltas e a chance de erro.                                |
| Ultrapassagem / Defesa  | Sucesso nas disputas de posição.                                                           |
| Concentração            | 8% do ritmo. Reduz o cansaço, melhora a largada e evita excesso de velocidade no pit lane. |
| Inteligência de corrida | 10% do ritmo. Melhora o acerto, reduz toques e faz reagir mais cedo à mudança de clima.    |
| Gestão de pneus         | Reduz o desgaste em até 30%.                                                               |
| Chuva                   | Na pista molhada, substitui até 60% da nota de ritmo.                                      |
| Experiência             | 8% do ritmo. Melhora a largada e o acerto.                                                 |

### Condição

Três indicadores de 0 a 100, neutros em 50, para o jogador e para a IA:

- **Fase:** média móvel (60% do valor anterior) da nota de cada corrida: 50 + 6 por posição acima ou abaixo da meta da equipe. Vale até ±0,12% no tempo de volta.
- **Confiança:** vitória +10, pódio +6, dentro da meta +2, abaixo −3, acidente por erro próprio −8; volta 10% do caminho até 50 a cada etapa. Muda a chance de erro (de −25% a +25%) e o sucesso nas disputas.
- **Moral:** reage a resultados, abandonos e eventos; volta 15% do caminho até 55. Muda a regularidade das voltas (±10%) e o rendimento do treino (de −20% a +20%).

### Treino e evolução

```
ganho = (0,6 × peso_do_foco + 0,08) × fator_idade × min(1, distância_ao_potencial / 20)
        × variação(0,75 a 1,25) × intensidade × moral × academia
```

- **Foco:** Velocidade, Disputa e estratégia, Consistência mental, Gestão de pneus, Pilotagem na chuva ou Equilibrado.
- **Intensidade:** leve (60% do ganho, custo baixo, +2 de fase por etapa), normal, ou intenso (140%, mais que o dobro do custo, −2 de fase, 1,5% de risco de lesão leve por etapa).
- **Idade:** fator 1,15 até 17 anos; 1,0 até 21; 0,85 até 25; 0,55 até 29; 0,25 depois.
- **Academia:** +10%.
- **Pré-temporada:** dois ciclos de treino.

### Lesões e recuperação

Um acidente que tira o piloto da corrida tem chance de lesão (5% no kart, 4% nos monopostos, 2% no Grand Prix Mundial). 65% são leves (1 a 2 etapas; o piloto pode correr 0,3% mais lento e com 30% mais erros, ou descansar) e 35% são graves (2 a 5 etapas fora). Quando um titular está fora, o **reserva** da equipe corre no lugar. As lesões cicatrizam na pré-temporada.

### Envelhecimento e declínio

A partir dos 31 anos, velocidade, concentração, ultrapassagem e chuva caem a cada temporada: 0,25 ponto por ano acima de 30, com variação de ±30% (cerca de 1 ponto por ano aos 34, 2 aos 38). Leitura de corrida, gestão de pneus e experiência não caem. O potencial acompanha a queda. No Grand Prix Mundial, a IA se aposenta aos 38, ou aos 34 se estiver abaixo do nível do grid.

## Fim de semana

### Treino livre

| Programa                   | Benefício                                                                |
| -------------------------- | ------------------------------------------------------------------------ |
| Trabalho de acerto         | +0,10 de qualidade de acerto (≈0,035 s por volta no fim de semana todo). |
| Simulação de classificação | ≈0,07 s na volta lançada.                                                |
| Ritmo de corrida           | 15% menos desgaste de pneus.                                             |

Qualidade do acerto: `0,2 + retorno do piloto × 0,35 + bônus do programa + ruído(σ 0,2)`. Um acerto perfeito vale 0,7% do tempo de volta.

### Classificação

- **Sessão única** (até a Fórmula Elite): três tentativas; vale a melhor.
- **Eliminatória** (Grand Prix Mundial): três fases de duas tentativas; a cada uma das duas primeiras, os cinco mais lentos são eliminados.
- **Abordagem:** segura (+0,08%, metade do risco), equilibrada, ou ataque total (−0,10%, risco × 2,2). O risco em volta lançada é 4 vezes o de corrida.
- **Punições de grid** herdadas da corrida anterior ou de investigações deslocam o punido para trás.

### Pneus

Cada composto tem o seu comportamento. O desgaste (0% = novo) soma um tanto por volta; o que muda de composto para composto é a velocidade, o quanto gasta e onde fica o **penhasco**:

| Composto      | Ritmo                                | Desgaste | Penhasco | Voltas até o penhasco | Depois do penhasco, a cada volta |
| ------------- | ------------------------------------ | -------- | -------- | --------------------- | -------------------------------- |
| Macio         | −0,6%                                | × 1,7    | 72%      | ≈13                   | +1,6 s                           |
| Médio         | referência                           | × 1,0    | 80%      | ≈25                   | +1,2 s                           |
| Duro          | +0,5%                                | × 0,68   | 88%      | ≈40                   | +1,0 s                           |
| Intermediário | ideal com pista de 15% a 65% molhada | × 1,0    | 78%      |                       |                                  |
| Chuva         | ideal acima de 50%                   | × 0,8    | 82%      |                       |                                  |
| Kart          | pneu único, sem troca                | × 1,0    | 80%      | ≈25                   | +0,6 s                           |

(Voltas em pista de desgaste médio, piloto médio e ritmo equilibrado; segundos numa volta de 90 s, e de 50 s no kart.)

O desgaste não é linear no tempo de volta. A curva tem três trechos (`TYRE_CURVE`, em `src/config/balance.ts`):

```
perda = fade × min(1, desgaste / 10%)                          perde pouco no começo (0,1% a 0,2% da volta)
      + platô × (desgaste − 10%) / (penhasco − 10%)            estabiliza: sobe devagar (mais 0,4% a 0,5%)
      + queda × (desgaste − penhasco) / (100% − penhasco)      cai do penhasco (6% a 9% com o pneu na lona)
```

- **Na tela**, o pneu do jogador aparece com o desgaste em %, uma palavra e uma cor (novo, bom, gasto, no limite, acabado), o gráfico pequeno dos tempos de volta e a **janela ideal de parada**: as quatro últimas voltas antes do penhasco. Quando o pneu cai a menos de seis voltas da bandeirada, não há janela (parar ali custa mais que arrastá-lo até o fim, a mesma conta do engenheiro automático): a tela diz em que volta ele cai e que não vale parar, o rádio não manda parar e o lance de parada por desgaste não abre (até a Fase 7, abria e as duas opções paravam).
- **Quem poupa, dura mais.** A gestão de pneus muda o desgaste em até 30% para cada lado; o talento poupa pneus gasta 12% a menos e o defeito gasta pneus, 14% a mais; o ritmo conservador gasta 20% a menos e o agressivo, 25% a mais. Tudo isso aparece na janela de parada.
- **No kart não há parada, mas o desgaste vale.** No ritmo equilibrado, o pneu chega ao fim de uma corrida de 22 voltas com cerca de 70% de desgaste. Andando no agressivo desde a largada, passa do penhasco duas voltas antes da bandeirada; numa pista abrasiva, bem antes.
- **A IA cuida do pneu**: poupa (ritmo conservador) só quando poupar fecha a conta do stint, até a próxima parada marcada ou a bandeirada, e volta ao ritmo normal assim que a conta fecha. Quando nem poupando o pneu chega e ainda dá para trocar (é a corrida que larga molhada, sem parada marcada), segue no ritmo normal e para assim que ele passa do penhasco (se ainda faltam seis voltas ou mais). Na parada, sai com o pneu certo para a pista daquele momento: quem para de pneu de chuva com a pista seca volta de pneu de seco. Até a Fase 7 a IA poupava sempre que a projeção passava do penhasco e, na corrida que larga molhada, andava no conservador quase a prova inteira.
- **Pneu errado custa caro**: pneu de seco com 30% de umidade perde 6% da volta e multiplica os erros.
- **Estratégia.** Antes da largada, o motor lista as estratégias viáveis com a perda estimada (curva de desgaste, ritmo do composto e tempo de box); no Grand Prix Mundial, uma e duas paradas ficam próximas, e a escolha depende da pista e do piloto. Na Fórmula Elite e no Grand Prix Mundial, quem não usa dois compostos em corrida seca leva 30 s: a regra não mudou.

### Corrida

A corrida roda sozinha na pista (1×, 2×, 4×, 8×, ou avançando volta por volta) e pausa nos **lances decisivos**, de 2 a 4 por corrida, sem tempo limite. Entre um lance e outro, o jogador ainda mexe em:

- **Ritmo:** conservador (+0,25%, erros × 0,6, pneus × 0,8, combustível × 0,93), equilibrado, ou agressivo (−0,15%, erros × 1,5, pneus × 1,25, combustível × 1,06, mais ataque e mais risco de toque).
- **Boxes:** as paradas planejadas acontecem sozinhas; o jogador pode parar a qualquer volta com o composto que quiser, cancelar a parada planejada ou ligar o engenheiro automático.
- **Ordens de equipe:** quando chega uma, a corrida para e espera a resposta.

**Simular direto** ("Simular até o fim") continua existindo: aí o piloto decide todos os lances pelo próprio estilo.

### Lances decisivos

O lance aparece na tarja inferior, como na TV, com a pergunta, as opções, a chance de cada uma dar certo e o que se ganha ou se perde, com a pista visível atrás. Só o piloto do jogador tem lances.

| Lance               | Quando aparece                                                            | Opção                    | Risco     | Dando certo                                                    | Dando errado                                                        |
| ------------------- | ------------------------------------------------------------------------- | ------------------------ | --------- | -------------------------------------------------------------- | ------------------------------------------------------------------- |
| **Largada**         | sempre, antes da volta 1                                                  | Arriscar por dentro      | arriscado | ganha 0,45 s e ataca melhor na volta 1 (até 2 posições)        | perde 0,2 s; pode tocar no vizinho de grid (e ser punido) ou bater  |
|                     |                                                                           | Ir por fora              | moderado  | ganha 0,3 s e ataca um pouco melhor                            | perde 0,2 s                                                         |
|                     |                                                                           | Segurar a posição        | seguro    | defende melhor e erra a metade na volta 1                      | perde 0,15 s                                                        |
| **Ataque**          | colado no carro da frente (até 0,5 s)                                     | Mergulhar na freada      | arriscado | passa o rival nesta volta                                      | perde 0,25 s; pode rodar, tocar no rival ou bater                   |
|                     |                                                                           | Esperar o erro do rival  | seguro    | o rival erra (1,4 s) e abre a porta                            | nada: segue atrás e poupa pneu                                      |
|                     |                                                                           | Usar o vácuo             | moderado  | passa na reta, sem toque                                       | perde 0,3 s e gasta um pouco mais de pneu                           |
| **Defesa**          | carro mais rápido colado atrás (até 0,5 s)                                | Fechar a porta           | arriscado | segura a posição nesta volta                                   | perde a posição e 0,2 s; pode haver toque e punição, rodada, batida |
|                     |                                                                           | Ceder para não bater     | seguro    | entrega a posição sem perder tempo, poupando o pneu            | não tem como dar errado                                             |
| **Chuva começando** | a pista passa de seca a úmida (categorias com clima variável)             | Parar para trocar o pneu | seguro    | parada limpa, meio segundo mais rápida, com o pneu de chuva    | a parada sai 3,5 s mais lenta                                       |
|                     |                                                                           | Arriscar na pista        | arriscado | por 2 voltas o pneu de seco perde só 35% do que perderia       | perde 1,5 s; roda (40% dos erros) ou bate (8%)                      |
| **Última volta**    | com um carro a até 0,6 s (ou sempre, se a corrida teve menos de 2 lances) | Tudo ou nada             | arriscado | passa o carro da frente (até 1,2 s) ou faz uma volta no limite | perde 0,3 s; pode rodar, tocar ou bater                             |
|                     |                                                                           | Garantir os pontos       | seguro    | defende melhor e quase não erra                                | um erro pequeno (0,4 s)                                             |
| **Parada**          | a até 2 voltas da parada planejada (só nas categorias com boxes, no seco) | Parar agora (undercut)   | moderado  | parada limpa e 2 voltas de saída 0,25% mais rápidas            | a parada sai 2,5 s mais lenta                                       |
|                     |                                                                           | Esticar (overcut)        | moderado  | 3 voltas a mais com 25% menos desgaste e pista livre           | 3 voltas 0,5% mais lentas até a parada                              |

Na tela, a coluna "Risco" aparece como o tamanho do prejuízo, logo abaixo da chance: "Se errar: perde pouco" (seguro), "Se errar: perde posição" (moderado) ou "Se errar: pode abandonar" (arriscado). A opção que não tem como dar errado mostra "Sem risco".

Na parada o jogador também escolhe o composto (respeitando a regra dos dois compostos).

- **A chance** é `sigmoide(base da opção + termos)`, limitada a 5%–97%, e é a mesma conta que resolve o lance. Entram: os atributos do piloto em relação ao nível do grid da categoria (e, nas disputas, os do rival), a vantagem de ritmo em pista livre (pneus, composto, dano, combustível), a dificuldade de ultrapassar e a sensibilidade a motor da pista, a diferença de motor, a equipe de box, a confiança, a umidade da pista com a nota de chuva de cada um, e os talentos e defeitos de nascença. "Esperar o erro" depende só do rival: consistência, concentração, pneus dele no limite e chuva. A tela mostra os fatores que mais pesam, em pontos percentuais.
- **Errar tem consequência.** Além do tempo perdido, parte dos erros vira rodada, toque no rival ou batida. O toque de um lance custa 1 s e dano ao jogador e 0,5 s ao rival; em 40% deles os comissários punem o jogador (5 s e 1 ponto; se o rival abandonou, 10 s, 2 pontos e 3 posições no próximo grid); 12% tiram alguém da corrida. A chance de toque cai com a leitura de corrida e sobe com a rivalidade e com o temperamento (pavio curto × 1,4; pilotagem limpa × 0,7).
- **Rivalidade.** Todo toque soma à rivalidade com o outro piloto (+15; +25 com abandono), como nas disputas de sempre. O toque num lance fica registrado no save (com quem, quando, em que lance, e se a rivalidade nasceu ali), para a Fase 5 usar; quando a rivalidade é nova, o piloto recebe a mensagem "Rivalidade nova".
- **Orçamento.** A largada sempre. No meio da corrida, no máximo dois lances de ataque ou defesa, com um intervalo de 30% da corrida entre dois lances (pelo menos 4 voltas, contadas também da largada); chuva e parada, uma vez cada. A última volta fecha a conta, inclusive numa relargada. Nunca mais de quatro, nunca dois na mesma volta, e nenhum atrás do safety car ou junto de uma ordem de equipe. Desde a Fase 8 a corrida sempre termina em bandeira verde (ver Direção de prova), então a última volta nunca se perde: toda corrida completa tem pelo menos dois lances (até a Fase 7, a que terminava atrás do safety car podia ficar só com o da largada: 21 de 7.294 corridas completas no simulador).
- **Ataque que dá certo.** O jogador passa o rival do lance naquela volta, mesmo que o rival tenha acabado de ultrapassar outro carro (aí o jogador passa os dois). Só não passa se o rival abrir mais de 1,5 s na volta; a tarja diz isso.
- **Estilo do piloto.** Vai de 0 (cauteloso) a 100 (agressivo): `50 + 0,4 × (ultrapassagem − defesa) + 0,3 × (velocidade − consistência) + 0,2 × (confiança − 50)`, mais 16 com o pavio curto, menos 12 com a pilotagem limpa, e ±12 pelo ritmo de corrida escolhido. Quando o jogador não decide (simular direto ou "Deixar com o piloto"), o piloto pega a opção mais ousada cuja chance o estilo aceita: a arriscada com 75% (cauteloso) a 45% (agressivo) de chance (ficar na pista quando a chuva começa, de 66% a 37%: dando certo, vale a parada dos outros); a moderada, que não tem toque, com 40% a 15%. Não há sorteio na escolha. Até a Fase 7 a moderada pedia de 55% a 30% e a chuva seguia o limite geral: o piloto esperava o erro do rival em 60% dos ataques e ficava na pista em 12% dos lances de chuva; desde a Fase 8, em 37% e 25% (simulador, amostra de referência das metas: 200 carreiras de 20 temporadas, talento 0). Com talento 4 e 8 (50 carreiras de 15 temporadas), esperar fica em 32% e 30% dos ataques, e ficar na pista em 25% e 37% dos lances de chuva: quem anda melhor na chuva vê chance maior.
- **Sorte.** O desfecho de cada lance tem um sorteio próprio, que não mexe na sorte dos outros carros: a mesma semente e as mesmas escolhas dão a mesma corrida.

Calibragem (`npm run calibrate`, as mesmas 2.160 corridas disputadas com quatro posturas): ler os números e arriscar com 60% de chance ou mais rende 5,4 pontos por corrida; ficar sempre na opção segura, 5,3; o estilo do piloto, 5,3; arriscar sempre, 4,6, com 7% de abandonos contra 4%. Arriscar compensa quando a chance é alta, e a chance sobe com a qualidade do piloto: na opção arriscada, o acerto vai de 29% (piloto mais de 8 pontos abaixo do grid) a mais de 50% (8 pontos acima).

### Rádio do engenheiro

Uma faixa curta, só para o carro do jogador, no máximo uma mensagem por volta e nada disso vai para o save: pneu acabado ("O pneu acabou: já perdemos 0,4 s por volta, e vai piorar."), pneu no limite com a janela de parada ("Traseiro esquerdo no limite. Janela de parada: voltas 35 a 38."), rival próximo que parou ("… parou. Dá para tentar o undercut."), chuva prevista para daqui a duas voltas, janela de parada aberta e carro de trás encostando. O pneu citado é o mais exigido de cada pista; o modelo tem um desgaste só por carro.

### Transmissão da corrida

A corrida é mostrada num circuito visto de cima. O que se vê é a simulação, não uma animação à parte:

- **Circuitos.** Os 14 autódromos (usados da Fórmula Júnior ao Grand Prix Mundial) reproduzem o traçado da pista real que inspira cada um, com nome fictício: curvas, retas e proporções reais, sentido da corrida, posição da largada e boxes do lado de dentro. O Circuito do Oito cruza a si mesmo num viaduto. As duas retas mais longas são marcadas como zonas de ultrapassagem (marcação visual; a disputa em si continua sendo a do motor). Dos 20 kartódromos, 19 reproduzem o traçado de um kartódromo real (dados do OpenStreetMap), também com nome fictício e na cidade do kartódromo de referência. No Brasil: Vale do Sol (Granja Viana, Cotia), Lagoa Azul (Londrina), Vale dos Sinos (Velopark, Nova Santa Rita), Planalto (Brasília), Represas (Interlagos, São Paulo), Litoral Norte (Joinville), Triângulo (Uberlândia), Pampas (Tarumã, Viamão), Cerrado Paulista (Birigui) e Guanabara (Guapimirim). No mundial: Lonato, Genk, Le Mans, Zuera, Wackersdorf, Kristianstad, PF International (com a ponte), Portimão e Franciacorta. O Circuito do Oásis (Al Ain) não tem traçado mapeado e continua com um traçado próprio, sempre o mesmo, gerado a partir das características da pista. Nos kartódromos reais os boxes ficam do lado da reta em que há espaço (quase sempre o de fora), e não há zonas de ultrapassagem marcadas. Em todos há zebras nas curvas, brita ou asfalto de escape do lado de fora, pit lane com os boxes das equipes, linha de chegada, grid, setores, arquibancadas e árvores.
- **Veículos.** Cada categoria tem o seu, e o tamanho cresce a cada degrau: kart 4 tempos de chassi tubular (Kart Regional), kart 125 cc carenado (Kart Brasileiro), kart 125 cc com câmbio, radiador e carenagem larga (Kart Mundial), Monoposto Júnior (compacto, asas simples), Monoposto Sprint (asa dianteira de três elementos, barbatana), Monoposto Elite (asa traseira larga, pneus traseiros largos) e Monoposto Grand Prix (efeito solo, asa de quatro elementos, assoalho largo). A pintura é a cor da equipe com um desenho de contraste; nos karts, o macacão do piloto também leva a cor da equipe. O capacete tem a cor do piloto e o carro leva o número dele. É só aparência: desempenho e regras de cada categoria não mudam.
- **Movimento.** Cada carro cruza a linha no tempo que o motor calculou. Dentro da volta, todos seguem o mesmo perfil de velocidade do circuito (freiam para as curvas, aceleram nas retas); quem faz a volta mais rápida anda mais depressa em todos os pontos. A ultrapassagem acontece onde as duas trajetórias se cruzam, com os carros lado a lado.
- **Ritmo da reprodução.** A corrida inteira cabe em até 65 segundos de tela em 1× (uma corrida de kart de 22 voltas dá 2,95 s por volta; uma da Fórmula Elite, de 40, 1,6 s), sem nunca passar do ritmo natural da pista (10 s por volta num kartódromo, até 16 s num autódromo) nem ficar abaixo de 1,1 s por volta (as corridas de 60 voltas ou mais do Grand Prix Mundial somam até 76 s); em 8×, um oitavo disso. É o relógio que deixa a etapa jogada inteira (os passos do fim de semana, a corrida, de 2 a 4 lances e de 1 a 3 cartões) na meta de 2 a 4 minutos: até a Fase 8 a corrida levava 165 s e a etapa mediana, 5 minutos. O relógio da corrida, as diferenças e a velocidade em km/h são os reais.
- **Decisões.** O motor simula a volta seguinte quando o líder termina a atual. Ritmo e pedido de parada valem para a próxima volta a ser simulada; a tela diz qual é ("Entrar nos boxes no fim da volta N"). O lance decisivo vale para a volta seguinte inteira: a corrida espera a resposta parada nesse instante, e o desfecho aparece na tarja quando a volta é mostrada.
- **Eventos.** Largada parada com cinco luzes; parada com o carro entrando no pit lane e parando no box da equipe pelo tempo do serviço; rodada (o carro gira e perde o tempo que perdeu); abandono (o carro sai da pista e é recolhido); safety car à frente do líder com o pelotão em fila única; bandeira vermelha (a corrida para, os carros voltam ao grid e há relargada parada, com troca de pneus livre); chuva e pista molhada.
- **Comandos à mão.** Enquanto a corrida do jogador está valendo, uma barra fixa no rodapé traz os três ritmos de pilotagem, pausar ou continuar, a velocidade (1× a 8×) e a posição e a volta do piloto; some na bandeirada. São os mesmos comandos dos cartões da tela, que continuam lá com as explicações e a estratégia de boxes.
- **Corrida interrompida.** Se a página é recarregada durante a prova, a tela do fim de semana oferece continuar da volta que estava na tela ou ir direto ao resultado. A corrida é refeita com os comandos que o jogador já tinha dado; o que faltava, no caso de "Ver resultado", fica com o engenheiro automático.
- **Classificação.** A torre de tempos mostra a ordem e as diferenças no instante exibido. No fim, vale o resultado oficial, que soma as punições em tempo.
- **Fora do carro.** O dirigente (e o piloto que não disputa a etapa) pode assistir à corrida com os carros da equipe em destaque. Não há comandos: a corrida já foi simulada, e assistir ou simular dá o mesmo resultado.

O que é só apresentação: o lado da pista em que cada carro anda numa disputa; um recuo de até alguns carros de distância para dois carros na mesma faixa não se sobreporem (as diferenças do motor, de décimos de segundo, são menores do que um carro na escala do desenho); o ponto da volta em que um carro roda ou abandona; e o número do carro, derivado do piloto.

## Motor de corrida

### Tempo de volta

```
base   = referência da pista × fator da categoria × (1 + 9% × umidade)
perdas = (100 − nota do piloto) × 0,022%
       + (100 − nota do carro)  × 0,014% × peso do carro na categoria
       − acerto × 0,7%
       + curva do pneu (ver Pneus) + composto + pneu errado
       + combustível + dano + modo + fase do piloto
volta  = base × (1 + perdas) × (1 + N(0,1) × σ)
```
O peso do carro vai de 1 (kart) a 3 (Grand Prix Mundial): no kart, o piloto decide; no Grand Prix Mundial, o carro pesa três vezes mais. Até a Fase 8 eram quatro, e só a melhor equipe disputava o título.

### Incidentes

- **Erros:** chance por volta de `0,3% + (100 − consistência) × 0,012% + cansaço + chuva`, multiplicada pelo modo, pela confiança e pelo pneu. 72% erro leve, 25% rodada, 3% batida (60%, 34% e 6% na chuva).
- **Quebra mecânica:** `(100 − confiabilidade)² × 0,00015%` por volta.
- **Danos:** toques e rodadas danificam o carro (até 1,2% mais lento); dano total tira o carro da corrida. O reparo custa 9 s no box. Nas categorias de base, o piloto paga a conta.
- **Combustível (Fórmula Elite e Grand Prix Mundial):** o tanque leva 3% além da distância; o tanque cheio custa 2,5% de ritmo. Atacar a corrida inteira consome 6% a mais: sem neutralizações, o carro para antes do fim. A IA e o engenheiro automático poupam quando a conta aperta.

### Disputas de posição

```
logit = −0,6 + (ataque − defesa)/18 + 3,5 × vantagem_de_ritmo(s) − 3,0 × dificuldade_da_pista
        + modos + confiança
```
Uma tentativa frustrada tem risco de toque (cresce com a agressividade e com a **rivalidade** entre os dois; cai com a leitura de corrida). Um quarto dos toques tira alguém da prova.

### Direção de prova

| Incidente | Safety car | Safety car virtual | Bandeira vermelha |
| --------- | ---------- | ------------------ | ----------------- |
| Batida    | 40%        | 30%                | 2%                |
| Toque     | 50%        | 25%                | 5%                |
| Quebra    | 12%        | 40%                | -                 |
| Rodada    | -          | 6%                 | -                 |

- **Safety car** (3 a 5 voltas): o pelotão se reagrupa a 0,5 s, ninguém ultrapassa, parar custa metade do tempo; a relargada lançada facilita ultrapassagens.
- **Safety car virtual** (1 a 2 voltas): posições congeladas, parada 35% mais barata.
- **Bandeirada em bandeira verde** (Fase 8): nenhuma neutralização cobre a última volta. O safety car (ou o virtual) que sai perto do fim é recolhido a tempo (dura menos que o sorteado, e a última volta é uma relargada), e um incidente na penúltima volta fica só com bandeira amarela no local. A bandeira vermelha depois de 75% da prova continua encerrando a corrida.
- **Bandeira vermelha:** com pista encharcada, um acidente tem 25% de chance extra. Antes de 75% da prova, há relargada parada, com reparos e troca de pneus livres; depois disso, a corrida é encerrada.

### Punições

| Infração                                                             | Punição                                     |
| -------------------------------------------------------------------- | ------------------------------------------- |
| Queimar a largada                                                    | 5 s                                         |
| Causar um toque (60% de chance de culpa)                             | 5 s e 1 ponto de punição                    |
| Causar um toque que tira o rival da prova                            | 10 s, 2 pontos e 3 posições no próximo grid |
| Excesso de velocidade no pit lane, liberação insegura                | 5 s                                         |
| Limites de pista, nos monopostos (3 erros leves, e a cada 2 depois)  | 5 s                                         |
| Não usar dois compostos no seco (Fórmula Elite e Grand Prix Mundial) | 30 s                                        |

As punições em tempo entram no tempo final. Com 12 pontos de punição, o piloto é suspenso por uma etapa.

### Clima

O clima do fim de semana vem de uma frente climática com frequência igual à climatologia da pista. Nos monopostos, a pista pode mudar durante a corrida: chuva que chega (45% da chance de chuva da pista) ou pista que seca (55% das largadas molhadas). O jogador recebe uma previsão com erro de até três voltas.

### Frequências medidas (`npm run calibrate`, médias por corrida)

| Categoria          | Safety car | Virtual | Vermelha | Paradas por carro | Abandonos | Punidos |
| ------------------ | ---------- | ------- | -------- | ----------------- | --------- | ------- |
| Kart               | -          | -       | -        | -                 | 0,7       | 1,0     |
| Fórmula Júnior     | 0,5        | -       | 0,04     | 0,2               | 0,5       | 0,9     |
| Fórmula Sprint     | 0,7        | 0,6     | 0,13     | 0,2               | 0,9       | 1,2     |
| Fórmula Elite      | 1,0        | 0,7     | 0,10     | 1,0               | 1,0       | 1,6     |
| Grand Prix Mundial | 1,0        | 0,9     | 0,10     | 1,6               | 1,4       | 1,5     |

## Equipes

- **Hierarquia.** Cada equipe tem primeiro piloto, segundo piloto e reserva. O papel do jogador vem do contrato; o da IA, do valor de mercado.
- **Ordens de equipe** (Fórmula Sprint em diante): se o segundo piloto está logo à frente do primeiro (até 0,6 s) e mais lento, a equipe pede a troca, uma vez por corrida. A IA obedece em 85% dos casos. O jogador escolhe: obedecer (+5 de confiança da equipe, +4 na relação) ou ignorar (−10 nas duas, e uma reunião com o chefe).
- **Boxes.** Quando os dois carros param juntos, o de trás espera 3 s. A qualidade da equipe de box define o tempo e o risco de parada lenta.
- **Confiança da equipe.** +1 por posição acima da meta (de −5 a +6 por etapa), −5 em abandono por erro, cai com danos e punições, e volta 4% do caminho até 50. Abaixo de 18, a equipe rescinde o contrato.
- **Relação com o companheiro** e **rivalidades.** Toque: +15 de rivalidade (+25 se alguém abandona); vizinho de tabela a até 10 pontos: +3 por etapa; perde 2 por etapa. A rivalidade aumenta o risco de toque nas disputas com aquele piloto.
- **Academia.** Equipes do Grand Prix Mundial mantêm academias e convidam para avaliação quem está entre os cinco primeiros, tem até 21 anos e corre do Kart Mundial à Fórmula Elite. O piloto aprovado tem 70% da vaga paga, +10% no treino e mais interesse das equipes ligadas à academia. Duas temporadas fora dos seis primeiros e ele é dispensado.
- **Evolução.** Cada posição do campeonato de equipes tem um carro de referência (a escada original da categoria). A cada ano, a equipe anda 15% do caminho entre o carro dela e a referência da posição em que terminou (no máximo 2 pontos): quem termina acima do que o carro vale melhora; quem termina abaixo piora. Soma-se o acerto ou erro do projeto do ano (cerca de 1,5 ponto por equipe, soma zero no grid) e, a cada cinco temporadas, uma mudança de regulamento que dobra essa variação. Medido em 60 temporadas: a média dos carros não sai de 75, a distância entre o melhor e o pior se mantém, e os títulos se dividem entre 4 a 8 equipes, em eras.

## Contratos e mercado

### Interesse das equipes

Cada equipe avalia o jogador pelo que ela mesma espera (0 a 100):

```
45% desempenho  (posição no campeonato comparada à meta da equipe)
30% nível       (nota geral comparada ao nível dos pilotos dela)
15% reputação · 10% juventude
```
Uma posição vale seis posições a menos no degrau de cima. A equipe atual pondera a confiança no piloto; equipes ligadas à academia do jogador somam 15. O interesse anda 35% do caminho até o alvo a cada etapa e é visível na tela Carreira.

### Propostas

No fim do ano, fazem proposta as equipes com interesse suficiente (52 na mesma categoria, 50 para promoção, 40 no degrau de baixo); de cada grupo ficam as três mais fortes. Uma **rede de segurança** (vaga sem custo na equipe mais fraca do degrau de baixo) impede que a carreira trave.

- **Custo da vaga:** tabela da categoria pela força da equipe, com desconto de até 45% conforme o interesse.
- **Bolsa de promoção:** campeão, vice e terceiro ganham 60%, 35% e 20% de desconto na vaga do degrau de cima.
- **Duração:** 1 ano, ou 2 com interesse alto (com cláusula de desempenho).
- **Cláusulas:** multa rescisória; cláusula de desempenho (a equipe rescinde se o piloto terminar abaixo da posição combinada).

### Negociação

Cada pedido custa pontos de interesse; a margem é `interesse − 45 − concessões`.

| Pedido                                                 | Custo |
| ------------------------------------------------------ | ----- |
| Reduzir a vaga em 12% / aumentar o salário em 12%      | 8     |
| Melhorar os bônus em 25%                               | 5     |
| Status de primeiro piloto                              | 15    |
| Contrato mais curto / retirar a cláusula de desempenho | 4 / 8 |

Um pedido recusado gasta paciência (três recusas e a proposta é retirada).

### Renovação e rescisão

Contrato no fim: a equipe propõe renovar se ainda confia no piloto. Contrato vigente: o jogador pode cumpri-lo ou sair pagando a multa. A equipe rescinde pela cláusula de desempenho ou por quebra de confiança.

### Mercado de pilotos da IA

Entre as temporadas: os três melhores da IA sobem de categoria (no Grand Prix Mundial, os veteranos se aposentam); quem saiu de contrato, os reservas e o segundo piloto que superou o primeiro (insatisfeito) ficam livres; chegam estreantes; e as equipes escolhem, da mais forte para a mais fraca, o melhor piloto livre. Quando o jogador sobe, os melhores rivais sobem junto.

## Economia

Os valores deste documento estão em euros, a moeda de referência do balanceamento. No jogo, o símbolo segue o país do piloto: brasileiros veem R$ e os demais, €, com os mesmos números (não há conversão).

| Receitas                                                             | Despesas                                                |
| -------------------------------------------------------------------- | ------------------------------------------------------- |
| Salário (parcelas por etapa)                                         | Custo da vaga (parcelas por etapa)                      |
| Patrocínios e bônus de pódio                                         | Custo de vida e estrutura                               |
| Bônus de contrato (vitória, pódio, pontos, título)                   | Treino (pela intensidade)                               |
| Apoio da academia (70% da vaga)                                      | Conta de danos (categorias de base)                     |
| Apoio da família (do nascimento: € 20 a 28 mil por ano, 3 ou 4 anos) | Impostos, juros, multas, taxas de eventos               |
| Dividendos, aluguéis, lucro de empresas                              | Formação e carreira dos filhos, parcelas de empréstimos |

- **Patrocinadores.** Três cotas. O porte de quem procura o piloto vem dos resultados (entre os três primeiros: grande; entre os oito: médio) e da fama. Pagam 20%, 36% ou 60% do valor de referência da categoria e esperam top 15, top 10 ou top 5. A satisfação sobe e desce a cada etapa; abaixo de 35 há pressão (evento), e só renovam com 60 ou mais. Ao mudar de categoria, o valor acompanha a nova vitrine.
- **Impostos.** Progressivo sobre a renda da temporada (salário, bônus e patrocínios menos o custo da vaga, mais dividendos, aluguéis e lucro das empresas): isento até € 40 mil, 15% até 300 mil, 27,5% até 3 milhões, 37% acima.
- **Investimentos.** Renda fixa (2,5% ao ano) e fundo de ações (4% em média, desvio de 15%, pode perder). O rendimento entra no fechamento do ano. O jogo não tem inflação, então estes são retornos reais: em 40 temporadas, a renda fixa multiplica o valor por 2,7; o fundo, por 3,4 no caso típico, com um caso em dez abaixo de 1,0 e um em dez acima de 9,5.
- **Dívida.** Caixa negativo paga 14% ao ano. Uma dívida maior que metade da vaga mais cara da categoria seguinte é cobrada: primeiro os credores executam os bens do piloto (aplicações, ações, imóveis, empresas e participações, nessa ordem); só o que continuar acima do teto é perdoado, ao custo de 4 pontos de reputação. Quem tem patrimônio não tem dívida perdoada. O valor dos pacotes de dinheiro estornados (Fase 9) soma ao teto: a dívida que um estorno deixa nunca é perdoada.

A economia é uma restrição real: um piloto de meio de grid atrai só patrocinadores pequenos e não sustenta por muito tempo uma categoria cara; quem vence atrai cotas grandes, bolsa e academia.

## Patrimônio pessoal

Além do caixa, da renda fixa e do fundo de ações, o jogador pode montar um patrimônio. Cada classe de ativo tem um papel diferente:

| Ativo                                     | Como rende                                                                                  | Risco e custo                                                                                                                             |
| ----------------------------------------- | ------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Ações (6 empresas)                        | Preço muda a cada etapa; dividendos de 0% a 3,5% no fim do ano                              | Retorno total médio de 3,5% a 6% ao ano, com volatilidade de 13% a 36%; metade do movimento é do mercado inteiro                          |
| Imóveis (5)                               | Aluguel de 3% a 7% ao ano, em parcelas por etapa; valorização média de 1% a 2,5%            | Manutenção de 1% a 3%, imposto anual de 0,6%, corretagem de 5% na venda                                                                   |
| Empresas (4)                              | Lucro anual = base × nível × (0,4 + reputação/60) × sorte do ano (0,7 a 1,3)                | Exigem reputação mínima; com fama baixa, mal se pagam; na venda valem 60% do investido mais dois anos de lucro (não dão lucro na revenda) |
| Participações em equipes (5%, 10% ou 25%) | Dividendo pela posição da equipe: de 6% do valor (campeã) a −1,2% (última, que pede aporte) | O valor da fatia acompanha a posição no campeonato; uma equipe que deixa de ser acompanhada volta, aos poucos, para a força original dela |

- **Uso próprio dos imóveis.** Em vez de alugar, o jogador pode usar o imóvel: o apartamento e a casa de campo dão moral a cada etapa (a casa também melhora a relação com a família); o galpão vira oficina e barateia o treino em 20%; o kartódromo corta pela metade o custo da formação dos filhos e a faz render 25% mais; a cobertura em Mônaco é residência fiscal e reduz o imposto de renda em 25%.
- **Empréstimos.** Juros de 9% ao ano, prazos de 2, 4 ou 6 temporadas, parcelas iguais pagas a cada etapa. Contratado no meio do ano, só paga juros pela parte que falta. O limite é 40% dos ativos mais 1,5 vez a renda anual contratada. É mais barato que o caixa negativo (14%) e mais caro que qualquer aplicação: serve para atravessar um ano caro ou comprar uma equipe, não para investir.
- **Padrão de vida.** Simples (custo de vida normal), confortável (1,8×; +0,4 de moral por etapa; +2 na relação por ano) ou luxo (3,5×; +0,8; +4). Viver com simplicidade desgasta o relacionamento (−1 por ano).
- **Impostos.** Dividendos, aluguéis e lucro das empresas somam-se à renda tributável do ano. Vender com lucro ações, imóveis, empresas, participações ou a própria equipe paga 15% sobre o ganho.
- **Patrimônio líquido** = caixa + aplicações + ações + imóveis + empresas + participações − empréstimos (mais o valor da equipe própria, se houver).

O que acontece com € 100 milhões em 40 temporadas, por estratégia (`npm run calibrate`, quatro sementes, com custo de vida de ex-piloto do Grand Prix Mundial e um investidor que mantém o caixa positivo):

| Estratégia                                 | Resultado típico                                        | Faixa                                                 |
| ------------------------------------------ | ------------------------------------------------------- | ----------------------------------------------------- |
| Só caixa                                   | 0,9×                                                    | 0,9×                                                  |
| Renda fixa                                 | 2,5×                                                    | 2,5×                                                  |
| Fundo de ações                             | 3,4× (400 sementes)                                     | 1,0× a 9,5×                                           |
| As seis ações, em partes iguais            | 3,6×                                                    | 1,4× a 19×                                            |
| Só Grid Tech (a mais arriscada)            | 1,6×                                                    | 0,9× a 15×                                            |
| Empréstimo máximo aplicado em ações        | 3,2×                                                    | 0,7× a 26×                                            |
| 25% da melhor equipe do Grand Prix Mundial | 1,7×                                                    | 1,6× a 1,8×                                           |
| 25% da pior equipe do Grand Prix Mundial   | 1,0×                                                    | 0,9× a 1,2×                                           |
| Dono passivo de uma equipe                 | lucro médio de −0,5% a +2,3% do preço da equipe por ano | e a equipe desvaloriza, porque o carro fica para trás |

Antes da auditoria, o fundo e a carteira de ações multiplicavam o dinheiro por 12 a 16 no mesmo prazo, e as caudas passavam de 100×: depois de uma geração, o dinheiro deixava de importar.

## Família e dinastia

No começo de cada temporada, a família pode trazer decisões (eventos da categoria "Família"):

| Evento             | Quando                                                                                                                                  | O que está em jogo                                                                                                                                   |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Conhecer alguém    | A partir dos 21 anos, solteiro: 35% de chance por ano                                                                                   | Namorar custa um pouco de fase agora; dá moral                                                                                                       |
| Casamento          | Relação 65 ou mais, depois de um ano juntos                                                                                             | Festa (0,8 custo de vida anual) ou cerimônia simples; a relação se desgasta menos; em um divórcio, o cônjuge leva 30% do patrimônio                  |
| Filho              | Relação 55 ou mais, até os 48 anos (o parceiro até os 45), no máximo quatro filhos e nenhum nascido na temporada: 40% de chance por ano | A família cresce; recusar esfria a relação                                                                                                           |
| Crise              | Relação abaixo de 35                                                                                                                    | Terapia, viagem ou ignorar (50% de chance de separação)                                                                                              |
| Kart               | Um filho faz 8 anos                                                                                                                     | Programa completo (€ 28 mil por ano), de fim de semana (€ 9 mil, rende 60%) ou nada                                                                  |
| Teste no kart      | Um filho tem 12 anos (ou 13, se ainda não fez o teste)                                                                                  | Teste completo (€ 3 mil, revela dois talentos ou defeitos), rápido (€ 900, revela um) ou não levar (o vínculo cai 4 pontos)                          |
| Início de carreira | Um filho faz 14 anos e quer correr (vontade 40 ou mais)                                                                                 | Apoio total, parcial ou nenhum; ou proibir                                                                                                           |
| Maus investimentos | Da 2ª geração em diante, com dinheiro em caixa e patrimônio líquido de 20 custos de vida anuais ou mais: 30% de chance por ano          | Um conhecido oferece um negócio que pede 15% do caixa: entrar (65% de chance de perder 70% da aposta, 35% de ganhar 30%; na média, perde) ou recusar |

Filhos também nascem por **cartões de vida pessoal**, raros, com as mesmas condições do evento de família (parceiro, relação de 55 ou mais, as idades, menos de quatro filhos, nenhum nascido na temporada) e no máximo um por etapa. Cada cartão tem uma escolha sem filho.

- **Parceiro.** Tem uma origem (automobilismo, negócios, artes, saúde ou mídia) que dá um benefício: mais aptidão para os filhos, empresas 10% mais lucrativas, moral, uma etapa a menos de recuperação de lesões ou +1 de reputação por ano. A relação muda a cada ano com o padrão de vida, o calendário (mais de 12 etapas: −3), o treino intenso (−2), o casamento (+1) e o tempo em casa (dirigente: +2). Relação de 70 ou mais dá moral a cada etapa; abaixo de 35, tira.
- **Filhos.** Cada um nasce com um ou dois traços de personalidade (determinado, talentoso, frio, agressivo, carismático, rebelde, estudioso, intuitivo), que mexem na evolução, no teto, na vontade de correr, na relação com o jogador, na regularidade e na atração de patrocinadores.
- **Talentos e defeitos de nascença (Fase 6).** Cada filho nasce também com três traços de nascença, os mesmos do nascimento sorteado (um talento, um defeito e um terceiro qualquer, sem os dois lados de um par), todos ocultos. Cada traço do pai ou da mãe passa com 40% de chance (em média, 1,2 dos três: o "gênio na chuva" costuma aparecer na família, e o "pavio curto" também); o resto é sorteado. Aprender rápido ou devagar já mexe na evolução do filho antes de alguém saber.
- **Talento herdado.** O teto de desenvolvimento do filho = 55% do melhor nível do jogador + 20% da aptidão do parceiro + 25% de acaso (média 78, desvio 9), mais um desvio individual de 4 pontos e o bônus dos traços de personalidade, entre 55 e 97. Desde a Fase 8, o talento excepcional não se herda inteiro: do nível do jogador acima de 92, só metade entra na conta (um teto 98 conta como 95). Até a Fase 6, os pesos eram 50%, 20% e 30%, com média 72: quem cresce numa família de pilotos (kart desde os 8 anos, boxes em casa) puxa mais do pai ou da mãe e menos da média. Filhos de um campeão (teto 96) ficam em média 13 pontos acima dos de um piloto mediano (teto 72), mas as duas distribuições se sobrepõem. Os dois melhores atributos do jogador viram pontos fortes do filho.
- **Formação no kart (8 aos 13 anos).** Cada ano bem feito vale cerca de 2 pontos em todos os atributos na estreia e mantém a vontade de correr. Seis anos completos deixam o filho no nível em que o próprio jogador começou; sem formação, ele estreia cerca de 12 pontos abaixo.
- **Teste no kart (12 anos).** A diferença para o tempo de referência é de 0,6 s, mais 0,04 s por ponto de teto abaixo de 90 (acima de 90, tira), menos 0,08 s por ano de formação no kart, com um acaso de 0,12 s: um teto 90 com seis anos de kart fica a cerca de 0,1 s; um teto 70 sem kart, a 1,4 s. O veredito dos instrutores: "Impressionante" até 0,2 s, "Bom ritmo" até 0,45 s, "Dentro da média" até 0,8 s e "Ainda longe" acima disso. Cada filho faz o teste uma vez.
- **Carreira própria.** Aos 14, o filho estreia no kart regional. A temporada dele é estimada por fora do campeonato do jogador: a nota competitiva (média entre velocidade e nota geral) mais a vantagem do carro da equipe dele é comparada às 19 outras vagas do grid, com um acaso de 2,5 pontos. Ele ganha pontos de licença e reputação pelas mesmas tabelas do jogador, evolui pela mesma função e só sobe se cumprir os mesmos requisitos e terminar até o 8º lugar. Cada temporada de carreira própria tem 50% de chance de revelar mais um traço de nascença.
- **Dinheiro.** A vaga custa o preço de tabela da equipe, menos bolsa (três primeiros) e academia (metade). Os patrocinadores do próprio filho cobrem 20% mais reputação/250 (mais 20% se for carismático); a família paga o resto até o limite do apoio (total: tudo; parcial: metade; nenhum: nada). Sem dinheiro para subir, ele fica; sem dinheiro nem para ficar, corre de favor na pior equipe e, depois de dois anos assim, abandona a carreira. Quem passa da idade da categoria sem subir também para.
- **Avaliação.** O teto de um filho não aparece como número antes de ele correr. Depois de meio ano de kart, os treinadores dão uma avaliação: pouco potencial (teto abaixo de 76), sem destaque, promessa (82 ou mais), grande promessa (86 ou mais) ou fora de série (90 ou mais). Os rótulos valem para filhos e filhas, sem adjetivo com gênero. Na escolha do herdeiro, o jogador vê para cada filho a avaliação, o teste no kart e os talentos e defeitos já revelados (e quantos continuam ocultos).
- **Dinastia na tela.** A tela da dinastia (a partir de Vida e de Família) mostra a árvore da família, com cada geração, o parceiro, os filhos, os parentes e quem está vivo, e o placar: período, melhor categoria, títulos, vitórias, pódios, equipes em que correu e que dirigiu, reputação máxima e patrimônio deixado de cada geração, com o total da família.

Medido (2.000 filhos por caso, parceiro de aptidão 68): com um pai de teto 96, os filhos têm teto médio de 86,5, 57% chegam a 86 e 27% a 90 (até a Fase 7, sem o teto da herança: 87,6, 66% e 35%); com um pai de teto 86, a média é 82, 25% chegam a 86 e 6% a 90; com um pai de teto 72, 74. Antes da Fase 6, eram 85, 45% e 19% (pai de 96) e 80 e 3% a 90 (pai de 86). A dinastia ainda volta para a média, mas mais devagar e para uma média mais alta: geração após geração, o teto esperado tende a cerca de 78 (antes, 74). Ter mais filhos, formar no kart e escolher bem o herdeiro continuam fazendo diferença. Com o robô, a 2ª geração vai mais longe que a 1ª sem ganhar tudo (ver "Fase 6: dinastia", em Equilíbrio).

### Da 2ª geração em diante

- **Sobrenome.** O herdeiro piloto começa com a maior reputação entre a dele e 35% da melhor reputação da família (era 20% até a Fase 6). O peso do sobrenome vai de 0 (o antecessor mais famoso teve reputação máxima de até 30) a 1 (100). Com peso 1, as equipes têm 10 pontos a mais de interesse (contatos); uma queda de reputação no fechamento pesa 60% mais; terminar na metade de trás do campeonato custa até 3 pontos de reputação; cada etapa fora dos 10 primeiros (ou com abandono) custa até 2 de moral; e, em 25% das etapas, a imprensa compara com o que o antecessor fazia na mesma idade. Na 1ª geração, o peso é zero e nada disso existe.
- **Equipe da família e favorecimento.** Com 100% de uma equipe ao alcance, ela sempre faz proposta ao herdeiro piloto, com interesse máximo e sem cobrar a vaga. Correr por ela tem preço: cada etapa atrás do companheiro custa 1,5 de moral (e a imprensa fala em favorecimento em 30% delas); no fechamento, terminar atrás dele custa 2 de reputação, e terminar à frente rende 1. O dirigente que escala um filho na própria equipe perde 0,3 de reputação da equipe por etapa em que o filho fica atrás do companheiro e, no fechamento, 3 da equipe e 2 da dele; à frente, ganha 1. Dois filhos na mesma dupla não são comparados entre si.
- **Cartões.** A imprensa e o sobrenome têm cartões próprios (de carreira), o favorecimento também (de pista), e os cartões que presumem pais pobres e anônimos ficam só na 1ª geração.

## Morte e continuidade

- **Mortalidade.** Sorteio anual no fechamento de cada temporada: 0,1% dos 18 aos 49 anos, 0,5% dos 50 aos 59, 1,5% dos 60 aos 69, 5% dos 70 aos 79, 14% dos 80 aos 89 e 30% dos 90 aos 99; ninguém passa dos 100. Uma lesão grave em corrida tem 2% de chance de ser fatal, só nas fórmulas. Menor de idade (abaixo de 18 anos, `FAMILY.ADULT_AGE`) não morre, nem de causa natural nem em acidente, e no kart não há acidente fatal em idade nenhuma (Fase 9.1): a lesão grave continua valendo. Vale para o personagem e para o herdeiro que assume. Quem passou o comando em vida tem o mesmo sorteio, com semente própria; o parceiro, os filhos e os parentes não morrem.
- **Sucessão.** A morte (ou a passagem de comando em vida, possível no fechamento de uma temporada como dirigente) abre a escolha do herdeiro. Entram os filhos, o parceiro e dois parentes: um jovem que corre no kart regional e um adulto. Nada avança até a escolha.
- **Caminhos.** _Nas pistas_: um filho ou parente com carreira vira o piloto do jogador, com a licença e a reputação dele (ou 35% da maior reputação da família, se for maior). O filho e o parente jovem levam para a pista três talentos e defeitos de nascença (os do filho, com o que já foi revelado; os do parente jovem, sorteados), que agem na corrida, no treino e nos cartões como os do fundador, e aptidões de corpo e mente que vêm metade das do antecessor, com um desvio de 10 pontos. _Nos negócios_: um herdeiro com 18 anos ou mais assume o patrimônio e a equipe. Filhos menores precisam de um tutor (o parceiro ou o parente adulto) até crescer; os filhos continuam na família do tutor.
- **Vaga do herdeiro piloto.** Três opções: a equipe em que ele já corria; uma equipe da frente (a segunda mais forte da categoria), com ágio de 25% sobre a tabela, paga na hora com a herança, se ela cobrir a vaga e mais um ano de custo de vida (não existe onde as vagas não são vendidas nem para quem já corre numa das duas melhores); ou a equipe da família, se ela for da categoria do herdeiro ou de um degrau vizinho (Fase 8: um degrau abaixo, sempre; um degrau acima, se o herdeiro já cumprir os requisitos de entrada da categoria), sem pagar vaga; o herdeiro corre a primeira temporada na categoria da equipe. Só herdeiros podem começar numa equipe boa: o fundador sempre começa numa equipe pequena.
- **Herança.** O patrimônio (com a equipe própria) paga 8% de imposto sobre o que passa de € 100 mil; a doação em vida paga 4%. Se o herdeiro é um dos filhos, cada irmão (até três) recebe 15% do dinheiro líquido da família depois do imposto (caixa, renda fixa e fundo de ações; sai do caixa e, se faltar, das aplicações). A equipe, os imóveis e as empresas ficam inteiros com quem herda, e a parte dos irmãos nunca deixa o herdeiro devendo. Quando o parceiro ou um parente herda, os filhos não recebem parte e continuam na família.
- **Parentes.** Os irmãos do herdeiro escolhido deixam as pistas e seguem caminho próprio, pela personalidade e pelo que já correram: engenharia (estudioso, intuitivo), negócios (carismático, rebelde) ou direção esportiva (frio, determinado ou quem já correu); no empate, sorteio. Cada um tem um nível no ofício de 35 + 40% do teto de piloto, com acaso de 8 pontos. Dos 22 aos 68 anos, eles aparecem no mercado de profissionais da equipe da família (engenharia: engenheiro-chefe e diretor técnico; direção esportiva: diretor esportivo) por 70% do salário de mercado, com contratos de duas temporadas renovados enquanto estiverem em idade de trabalho; quem trabalha na engenharia ou na direção esportiva abre portas (+3 de interesse das equipes por parente, até +6); e quem foi para os negócios patrocina o herdeiro piloto com 12% do custo da vaga por temporada, durante quatro temporadas, se o vínculo for de 40 ou mais.
- **Quem passou o comando em vida** segue vivo, com um papel: dono da equipe que comandava (que vira participação de 100% quando o herdeiro vai para as pistas), investidor (cuida da maior participação da família) ou aposentado. Envelhece, tem o sorteio anual de mortalidade e não volta a ser jogável.
- **Equipe da família.** Com um herdeiro dirigente, ela continua sob comando dele. Com um herdeiro piloto, vira uma participação de 100% com gestores contratados e paga dividendos; ele pode correr por ela, na sucessão ou depois, pela proposta que ela sempre faz quando está ao alcance. O cargo de chefe contratado não é herdado.
- **Acidente no meio da temporada.** O reserva assume o carro, a temporada é arquivada como está (com a equipe, a posição e as vitórias de quem saiu) e o herdeiro piloto começa no ano seguinte.

## Aposentadoria e vida de dirigente

"Pendurar o capacete" (tela Carreira) encerra a vida de piloto do personagem, mas não a carreira.

### Ano de transição (Fase 6)

O primeiro ano fora do carro não é mais um ano vazio assistindo: o personagem escolhe um papel, que vale pela temporada seguinte (quem para no fechamento) ou pelo resto da temporada (quem para no meio do ano, com pelo menos metade do calendário pela frente; depois disso, o papel fica para o fechamento). Vale uma vez por personagem. Cada papel paga um cachê por etapa, em custos de vida anuais de referência (os do prestígio do personagem), tem cinco eventos próprios (45% de chance depois de cada etapa, cada um uma vez) e deixa um legado:

| Papel                       | Cachê por etapa                                   | Reputação mínima | No fechamento                                                                                                | Legado                                                                                                                                                                                              |
| --------------------------- | ------------------------------------------------- | ---------------- | ------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Mentoria de um jovem piloto | 4% do custo de vida                               | nenhuma          | +2 de reputação se o pupilo terminar entre os 5 primeiros; relação com o parceiro e vínculo com os filhos +2 | O pupilo (um filho que corre ou um jovem titular do grid, até 21 anos) treina meio ciclo a mais por etapa (o filho, 12% mais no ano) e aceita a equipe do ex-mentor com 15 pontos a mais de atração |
| Comentários na TV           | 5%, mais 0,04% por ponto de reputação acima de 30 | 15               | +2 de reputação; relação e vínculo −2                                                                        | +6 de prestígio nas propostas de cargo do fechamento desse ano                                                                                                                                      |
| Imagem de uma marca         | 6%, mais 0,08% por ponto de reputação acima de 30 | 30               | +1 de reputação; relação e vínculo −4                                                                        | A marca patrocina quem da família herdar a carreira nas pistas: 15% do custo da vaga por temporada, durante três temporadas                                                                         |

Os cachês foram recalibrados na Fase 8 (eram 6% + 0,1% na TV e 8% + 0,2% na marca): com reputação 100 numa temporada de 14 etapas, a mentoria paga pouco mais de meio ano de custo de vida, a TV cerca de um ano e a marca um ano e meio. Antes, um comentarista famoso recebia perto de dois anos, e o cachê decidia sozinho; agora o legado pesa: cada papel é o melhor em alguma situação (a mentoria para quem tem um filho nas pistas ou vai ter equipe própria, a TV para quem vai procurar um cargo de chefe de equipe, a marca para quem quer o maior cachê e, com um filho que vai correr, o patrocínio dele). No simulador, o robô passou a escolher pelo que cada papel rende, e os três aparecem (com o robô mediano: TV em 13 de 50 carreiras, marca em 20, mentoria em 16; antes, a TV em 49).

No ano de transição, a reputação não cai o ponto do ano sem cargo. No fechamento desse ano, o jogador escolhe virar dirigente como antes. "Seguir sem equipe" continua existindo, e nos anos seguintes é o ano sem cargo de sempre.

### Fechamento como dirigente

No fechamento da temporada, aparecem:

- **Propostas para chefiar uma equipe.** Cada equipe exige um prestígio mínimo (reputação mais o retrospecto das três últimas temporadas no comando: +4 por meta cumprida, −3 por meta perdida): base da categoria + 1,5 por posição na ordem de forças − 8. Um campeão do Grand Prix Mundial recebe propostas do Grand Prix Mundial; um piloto desconhecido, só do kart. Salário de € 8 mil (pior equipe do kart regional) a € 4 milhões (melhor do Grand Prix Mundial).
- **Equipes à venda.** Em cada categoria, as duas mais fracas e uma do meio do grid: de cerca de € 60 mil (a pior do kart regional) a cerca de € 140 milhões (meio do grid do Grand Prix Mundial). O preço pedido varia até 5% para cima ou para baixo a cada temporada e inclui o caixa com que a equipe é entregue. As equipes de ponta não ficam à venda. Quem já é sócio paga só a parte que falta.
- **Fundar uma equipe.** Custa 75% do valor da mais fraca da categoria, mais o caixa inicial. A equipe nova ocupa a inscrição da mais fraca e herda o equipamento dela, um pouco pior, sem instalações, sem equipe técnica e com reputação 22.
- **Revenda.** O valor de uma equipe é o valor de mercado da posição dela × (0,55 + reputação/200), mais um quarto do custo das instalações e o caixa. Fica abaixo do preço de compra até a equipe subir na tabela ou ganhar reputação: comprar ou fundar para revender em seguida dá prejuízo (conferido em todas as categorias).
- **Ficar sem equipe.** O jogador vive do patrimônio, acompanha o campeonato e a família; a reputação cai 1 ponto por ano.
- **Custo de vida.** Fora das pistas, acompanha o prestígio do personagem (o da categoria mais alta cuja nota-base de reputação ele alcança), não a categoria que ele acompanha.
- **Insolvência.** Dívida pessoal acima de dois anos de custo de vida, no fechamento do ano: os credores executam os bens; se não bastar, a equipe própria é vendida à força por 90% do valor; e só o que ainda sobrar é perdoado, com 4 pontos de reputação a menos.

O **chefe contratado** recebe salário por etapa e bônus de 20% por meta cumprida. Ficar duas ou mais posições abaixo da meta, ou fechar o ano no vermelho, rende advertência; com duas seguidas, é demitido. Os donos retiram o lucro acumulado. O **dono** aporta e retira dinheiro (a retirada é renda tributável e a equipe precisa manter uma reserva), cobre o prejuízo do ano com o próprio bolso e pode vender a equipe no fechamento.

No fim de semana, o dirigente escolhe o programa de treino e a abordagem de classificação dos dois pilotos; a corrida é disputada pelo motor, com os pilotos decidindo ritmo e paradas.

## Gestão de equipe

| Decisão                                                            | Efeito                                                                                                                             |
| ------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------- |
| Diretor técnico                                                    | Maior peso na velocidade da pesquisa                                                                                               |
| Engenheiro-chefe                                                   | Pesquisa e confiança dos pilotos a cada etapa                                                                                      |
| Diretor esportivo                                                  | Receita de patrocínio (cerca de ±10%) e poder de convencer pilotos                                                                 |
| Chefe dos mecânicos                                                | Equipe de box                                                                                                                      |
| Chefe de equipe (só o dono contrata; senão vale a nota do jogador) | Ganho de reputação da equipe e moral dos pilotos                                                                                   |
| Engenharia (nível 1 a 5)                                           | Um ponto-base de pesquisa por etapa por nível (e o custo proporcional)                                                             |
| Mecânicos (nível 1 a 5)                                            | +7 nos boxes por nível                                                                                                             |
| Simulador, túnel de vento, fábrica (nível 0 a 5)                   | +6% de pesquisa e +4% na evolução dos pilotos; +10% em aerodinâmica; +10% em fabricação, −3% no custo da pesquisa e boxes melhores |

- **Mercado de profissionais.** Dois candidatos por função a cada temporada; o nível deles segue a reputação da equipe. O salário cresce com a nota (elevada a 2,5) e volta ao valor de mercado a cada renovação. Trocar alguém custa meio ano de salário de indenização. Quem tem contrato vencido e nota muito acima da reputação da equipe pode ir embora. Uma função vaga é ocupada por um interino fraco, que também recebe salário.
- **Pilotos.** No fechamento, a lista traz os atuais, os que ficam livres, três estreantes e os filhos do jogador. Cada piloto é medido contra o grid atual: no Grand Prix Mundial, o melhor pede € 14 milhões e o pior, € 600 mil; nas categorias de base é o piloto que paga, de 105% (o mais fraco) a 65% (o melhor) do preço de tabela da vaga. Um piloto só aceita se a reputação da equipe estiver à altura da ambição dele (os atuais são mais tolerantes), e quem chega à idade-limite não renova. O contrato pedido vale uma ou duas temporadas, com a mesma chance, por sorteio. Entre si, os pilotos da IA também assinam por uma ou duas temporadas, e três em cada quatro contratos são de duas. Um filho corre pela equipe da família sem salário e sem pagar.
- **Patrocinadores da equipe.** Três cotas, que dividem o total que o mercado paga (40%, 33% e 27%): a base da categoria × (0,25 + reputação/60). A cota maior exige uma posição melhor que a meta da equipe. Quem vê a equipe mais de duas posições abaixo do combinado rompe o contrato, e cada rompimento tira 2 pontos da reputação da equipe.
- **Caixa.** Receitas (patrocínios, vagas pagas pelos pilotos, prêmio pela posição do ano anterior) e despesas (pilotos, equipe técnica, operação, instalações, pesquisa) entram em parcelas por etapa; os danos dos dois carros são cobrados na hora. Com o caixa negativo, a pesquisa para.
- **Reputação da equipe.** A cada ano, anda 40% do caminho até a nota da posição final (92 para a campeã, 8 a menos por posição), mais depressa com um bom comando.
- **Eventos de gestão** (35% de chance por etapa): ação promocional de patrocinador, rival sondando a direção técnica, diretriz técnica da federação, briga entre os pilotos, atraso na fábrica, bônus de pódio. Cada tipo sai no máximo uma vez por temporada e tem seis variantes de texto inteiro; como nos cartões da carreira, cada variante sai uma vez só para o mesmo dirigente, e o tipo que ficou sem variante nova deixa de aparecer para ele (com seis por tipo, os eventos rareiam depois de umas dez temporadas no comando).

Com a estrutura padrão, o resultado previsto do ano vai de 0,3% a 8% do valor da equipe (`npm run calibrate`): a pior de cada categoria empata, e as do meio do grid rendem de 3% a 6%. Não é dinheiro fácil: em 40 temporadas, o lucro médio de um dono que só deixa a equipe rodar ficou entre −0,5% e +2,3% do preço dela por ano (menos que a renda fixa), e a equipe ainda desvaloriza, porque o carro fica para trás. O ganho está em subir na tabela (prêmio e patrocínio maiores) e em vender uma equipe melhor do que a que comprou.

## Desenvolvimento técnico

A pesquisa gera pontos a cada etapa: capacidade da engenharia (2 pontos mais 0,6 por nível) × ritmo (contido 0,5; normal 1; agressivo 1,6, a 1,9 vez o custo) × pessoas (0,55 + diretor técnico/200 + engenheiro-chefe/400) × simulador. O jogador distribui o esforço entre cinco áreas. A primeira melhoria de uma área na temporada custa 9 pontos, e cada seguinte, 35% a mais. A pesquisa em andamento não se perde na virada do ano.

| Área                            | Cada melhoria dá                 | Kart              | Fórmula Júnior, Sprint e Elite | Grand Prix Mundial |
| ------------------------------- | -------------------------------- | ----------------- | ------------------------------ | ------------------ |
| Aerodinâmica                    | chassi +0,6; motor +0,2          | fechada           | fechada                        | livre              |
| Chassi                          | chassi +0,7                      | livre             | fechada                        | livre              |
| Motor                           | motor +0,8                       | fechada (lacrado) | fechada                        | livre              |
| Suspensão                       | chassi +0,4; confiabilidade +0,2 | livre             | livre                          | livre              |
| Fabricação                      | confiabilidade +1                | livre             | livre                          | livre              |
| Limite por área e por temporada |                                  | 2                 | 2                              | 5                  |

- **Grand Prix Mundial.** Teto de gastos com desenvolvimento de € 30 milhões por temporada: ao atingi-lo, a pesquisa para até o ano seguinte. As horas de túnel de vento dependem da posição no campeonato anterior: 70% para a campeã, 5 pontos percentuais a mais por posição.
- **Concorrência.** Todas as rivais evoluem o mesmo durante o ano: 2 pontos de carro no Grand Prix Mundial, 0,6 no kart e 0,25 nas categorias monomarca. Na virada do ano, essa evolução é descontada de todos, e o que a equipe do jogador ganhou acima dela perde 30%. Quem não acompanha anda para trás.

Quanto o carro evolui por temporada com a estrutura padrão e o esforço dividido por igual (`npm run calibrate`):

| Categoria                      | Rivais | Melhor equipe (normal / agressivo)  | Equipe do meio            | Pior equipe               |
| ------------------------------ | ------ | ----------------------------------- | ------------------------- | ------------------------- |
| Grand Prix Mundial             | 2,00   | 2,46 / 3,47                         | 1,55 a 1,79 / 2,23 a 2,80 | 1,01 / 1,45               |
| Fórmula Júnior, Sprint e Elite | 0,25   | 0,40 / 0,40 (limite do regulamento) | 0,30 a 0,40 / 0,40        | 0,25 a 0,30 / 0,30 a 0,40 |
| Kart                           | 0,60   | 1,10 / 1,10                         | 0,55 a 0,83 / 0,83 a 1,10 | 0,55 / 0,69               |

No Grand Prix Mundial, só a equipe de ponta acompanha o grid no ritmo normal; as do meio precisam do ritmo agressivo, e a pior não acompanha nem assim sem ampliar a engenharia, contratar gente melhor e concentrar o esforço.

Medido em quatro temporadas à frente da pior equipe do Grand Prix Mundial: com estrutura e pesquisa no máximo, o carro ganha mais de 2 pontos sobre o grid em relação a uma gestão que só mantém o ritmo contido.

## Tutorial e primeiros passos

O painel mostra uma lista de oito passos até ser concluída ou dispensada: conhecer o piloto, disputar uma etapa, tomar uma decisão, ver a equipe, cuidar do dinheiro, planejar a subida, fechar uma temporada e pensar na dinastia. Cada passo é marcado por algo que o jogador fez de verdade. A tela "Como jogar" repete a lista e resume as regras por assunto.

## Eventos dinâmicos

Desde a Fase 5, os eventos são **cartões rápidos**: uma situação curta, duas ou três escolhas claras e o efeito mostrado só **depois** da escolha. O desfecho aparece com o texto e a lista do que mudou; cada linha tem ícone, rótulo, seta e sinal, e nenhuma informação fica só na cor. O jogador resolve os cartões antes do próximo fim de semana. Os cartões que ficam sem resposta na virada do ano passam para a temporada seguinte. Escolhas com desfecho incerto (marcadas "Incerto") são sorteadas pela semente da carreira.

### Quantos e de que tipo

- **De 1 a 3 cartões por etapa**, inclusive nas etapas em que o piloto não corre. A média é de 1,4. O começo da temporada traz a proposta de patrocínio (se o piloto atrai uma) e um cartão de pré-temporada ou um passo de cadeia agendado para a virada.
- O sorteio escolhe primeiro a categoria e depois o evento:

  | Categoria    | Peso | Do que trata                                                                               |
  | ------------ | ---- | ------------------------------------------------------------------------------------------ |
  | Pista        | 40   | toques, comissários, punições, largadas, peça nova, vistoria técnica, acerto, pneus, chuva |
  | Carreira     | 24   | imprensa, rivais, companheiro, chefe de equipe, propostas, academias                       |
  | Dinheiro     | 16   | dívidas, investimentos, golpes, patrocinador cobrando, aportes, propostas de patrocínio    |
  | Saúde        | 12   | lesões, virose, treino físico, sono, calor, cabeça                                         |
  | Vida pessoal | 8    | escola, família, amizades, namoro, filhos, saudade de casa                                 |

  Dentro da categoria, pesam a frequência do evento (rara, normal ou comum) e o que acabou de acontecer: o evento que reage à etapa (um toque, uma vitória, um abandono) pesa três vezes mais. O mesmo evento só volta, com outro texto, depois de algumas etapas.

### Sem repetição

Cada evento tem variantes de texto inteiro, e **cada variante sai no máximo uma vez por personagem**. A memória do save guarda as que já saíram, sem corte. Os patrocinadores vêm de **perfis**, cada um com nome, ramo, porte, valor, meta e personalidade:

- o valor vai de baixo a premium;
- a meta é folgada, normal ou dura;
- a personalidade pode ser paciente, exigente, vaidosa, discreta, fiel ou impulsiva. Ela muda o quanto o patrocinador tolera resultado ruim: o paciente e o fiel sentem menos a queda de satisfação, o exigente e o impulsivo sentem mais, e o vaidoso comemora mais o pódio. Ela também muda o tom dos textos.

Nenhum perfil volta na mesma carreira. Os eventos de família e a mudança para São Paulo seguem a mesma regra: a cada vez, um texto novo; acabadas as variantes, a pergunta não volta.

### Encadeados, com memória

A memória (`story`, no save) guarda:

- os textos já vistos;
- as **marcas** deixadas pelas escolhas;
- as **pessoas** lembradas: nome, papel, o que pensam do piloto (de −100 a 100), onde e quando ele as conheceu e a idade que ele tinha;
- as **cadeias** em andamento: o próximo passo e a partir de quando ele pode sair.

Uma cadeia começa como um evento comum. Cada desfecho diz qual é o passo seguinte e o prazo (a etapa seguinte, algumas etapas, a próxima temporada, ou "quando a condição valer"). Um passo só sai com o prazo vencido e a condição valendo. No máximo um passo de cadeia sai por etapa, e no máximo quatro cadeias ocupam espaço ao mesmo tempo; a cadeia que espera algo de longo prazo, como chegar ao topo, não ocupa. Algumas cadeias atravessam categorias:

- **o chefe de equipe do kart** com quem você brigou reaparece como diretor de uma equipe nas fórmulas e mexe no interesse dela por você;
- **a padaria** que patrocinou você aos 15 anos pede retribuição quando você chega ao topo;
- **o rival do kart**, inclusive o nascido de um toque num lance decisivo, acompanha a carreira: quando você sobe de categoria, ele entra no grid junto. Se ainda estava no grid, vem como está; se tinha sumido, volta com o mesmo nome e o nível de um piloto do meio do grid.

A lista completa das cadeias está no PR da Fase 5 e em `src/data/events/cadeias/`.

### Talentos e defeitos

Algumas escolhas só aparecem com um traço de nascença **já revelado** ou com uma aptidão alta (ou baixa), e a tela mostra qual:

- com pavio curto, aparece "partir para cima";
- com pilotagem limpa, dá para explicar a manobra com calma aos comissários;
- o gênio da chuva, o corpo de ferro, o talento de poupar pneus e os outros traços também têm as suas;
- o **carismático** (carisma alto) tem respostas melhores para a imprensa: um desfecho certo e bom, onde os outros arriscam.

Os eventos de família (no começo de cada temporada) e os de gestão (depois das etapas, no modo dirigente) estão descritos nas seções deles. Todo evento altera estado de jogo: nenhum é só texto. Os números (cartões por etapa, pesos, tamanho de cada efeito, chances, prazos, faixas) estão em `STORY_EVENTS` e `SPONSOR_PROFILE_RULES` (`src/config/balance.ts`).

## Metas, prêmios e conquistas (Fase 7)

O jogador sempre sabe o que está em jogo: o Painel mostra as metas em três tempos.

- **Esta etapa.** A equipe espera um resultado (a posição que ela pede no campeonato). Às vezes há mais: o rival com quem a rivalidade é forte (terminar à frente dele levanta a moral e a confiança; ficar atrás, derruba a moral), um olheiro de uma equipe do degrau de cima (umas três vezes por temporada; quem impressiona ganha o interesse daquela equipe nas propostas do fim do ano) e um patrocinador pedindo pódio ou pontos (a satisfação sobe ou cai um pouco). No máximo três metas por etapa. Os efeitos são pequenos de propósito: uma meta cumprida ajuda, mas não decide a temporada.
- **Esta temporada.** A meta da equipe, a licença e os requisitos do degrau de cima, o patrocinador mais exigente (que rompe se a meta não vier), o contrato no último ano, a academia. Tudo já existia; agora fica num lugar só.
- **Longo prazo.** Chegar ao topo, o título (o primeiro, depois o do Grand Prix Mundial), comprar uma equipe e o placar da dinastia. O dirigente tem as dele.

**Prêmios do ano.** Em cada temporada, na categoria disputada: piloto do ano (não é só o campeão: pesa o que o piloto tirou acima do carro), revelação (o melhor entre os seis mais jovens), ultrapassagem do ano (a corrida de recuperação mais bonita, com bônus para a chuva e o pódio; desde a Fase 8, só as posições ganhas na pista, em ultrapassagens, e sem as disputas dos lances decisivos, que só o piloto do jogador tem) e equipe do ano. A cerimônia é curta (os quatro prêmios aparecem em sequência, em menos de um segundo) e, por decisão do dono, não tem botão de pular. Ganhar entra no currículo, dá reputação (de 1 a 3 pontos) e interesse das equipes nas propostas do mesmo fechamento.

**Momentos marcantes.** A primeira vitória, o primeiro título, a estreia, a primeira vitória e o título no Grand Prix Mundial, e o primeiro título da equipe do dirigente ganham uma tela própria, uma vez por personagem, que pode ser salva como imagem e compartilhada. Enquanto o momento está na tela, os avisos passageiros (save importado, conquistas, Hall da Fama) esperam: aparecem quando o jogador o fecha, sem cobrir o card.

**Conquistas.** São 40: carreira, superação (chegar ao topo nascendo pobre, vencer com o pior equipamento do grid, ganhar na chuva saindo do fundo), dinastia (pais e filhos campeões, três gerações no topo), dirigente (levar uma equipe fundada ao título, revelar um campeão) e cinco secretas. Ficam no aparelho, não no save: valem para todas as carreiras. Seis delas liberam capacetes, pintados no carro do piloto do jogador. Há uma camada pronta para Game Center e Google Play Games, desligada.

**Hall da Fama.** Os pilotos lendários do mundo do jogo, inclusive os da família, entram por títulos, vitórias e prêmios (um título do Grand Prix Mundial basta; só o kart não leva ninguém). Também fica no aparelho, visível entre carreiras, e sobrevive a apagar um save.

**Ritmo.** O jogo salva a cada passo e "Continuar" volta à tela em que o jogador estava. No aplicativo, um aviso local só quando algo importante espera uma decisão (uma proposta, a sucessão), e só depois de o jogador permitir. Não há recompensa por abrir o jogo.

## Versão premium, loja e anúncios (Fase 9)

O jogo grátis é o jogo inteiro: a carreira, a dinastia, a gestão e todas as conquistas. O que se vende é escolha, visual e conveniência, nunca resultado de pista. Tudo está pronto e desligado: aparece só no build de teste, com a loja simulada, até as contas das lojas existirem.

- **Premium "Dinastia"** (compra única). Escolher a origem da família e, em "Nascer em outro país", o país (ver "Nascimento"); ver até sete nascimentos a mais da mesma semente e escolher um deles; os modos de jogo; nenhum anúncio entre temporadas; três slots de save a mais (de três para seis); a proposta de patrocínio a mais e a etapa a menos de lesão sem assistir ao anúncio. Um save gravado num slot extra continua abrindo sem o premium; só gravar nele pede a compra.
- **Modos de jogo** (só no premium). Desafios com objetivo e prazo ("No topo antes dos 22", "Título com equipe pequena", "Sem entrar no vermelho") e o desafio semanal: a mesma temporada de kart para todo mundo durante a semana, com pontuação e, quando as lojas estiverem ligadas, ranking no Game Center e no Play Games. Nos modos não há pacote de dinheiro nem recompensa de anúncio, e no semanal não há anúncio nenhum.
- **Visual.** Capacetes, macacões, pinturas do kart e do carro, número escolhido e comemorações de pódio, mais duas coleções temáticas que entregam exatamente os itens listados. Cada item é comprado pelo nome, sempre o mesmo: não existe caixa, roleta ou item sorteado. O visual aparece na transmissão, no desenho do carro, na tela do piloto e no pódio.
- **Anúncios com recompensa** (sempre por escolha, com o resultado escrito antes): uma proposta de patrocínio a mais por temporada, uma etapa a menos numa lesão de duas etapas ou mais por temporada, e uma ficha para rever um lance que deu errado, uma vez por corrida. A ficha é ganha entre etapas e gasta na corrida, porque nenhum anúncio aparece com o fim de semana aberto. Rever um lance é tentar de novo, com sorteio próprio; por isso nunca vem do premium.
- **Anúncio entre temporadas.** Curto, na virada do ano, nunca no meio de uma etapa, e não aparece na primeira virada nem para quem tem o premium. Antes do primeiro anúncio o jogo pergunta se pode mostrar anúncios (aceitar e recusar têm o mesmo peso, e aceitar não dá prêmio). O anúncio diz que é anúncio, tem "Fechar" sempre visível e "Denunciar anúncio", e é o mesmo para todos: não personalizado e próprio para crianças.
- **Pacotes de dinheiro do jogo** ("Investimento", "Investimento grande" e "Patrocinador da família"). São caros e valem uma parte da vaga mais cara da categoria em que o piloto está (meia temporada, uma e duas), então nunca viram troco nem fortuna fora de hora. Pagam a vaga, mas não substituem licença, reputação, idade, experiência nem o interesse da equipe. No máximo três por save, contando os estornados; o dinheiro comprado não expira. O estorno tira o valor do caixa, mesmo que ele fique negativo, e essa dívida não é perdoada na virada. A loja fica quieta: nenhuma tela de aperto (finanças, caminhos, fim de semana, cartões de história) oferece pacote, e o jogo nunca oferece dinheiro na hora difícil.
- **Responsáveis.** Em Ajustes, um PIN bloqueia ou pede autorização para compras e bloqueia os anúncios. Quando a loja informar a faixa de idade, ela entra na mesma regra. Privacidade e anúncios (o que fica no aparelho, o que sai, como apagar, o consentimento, que se retira com um toque) também ficam em Ajustes.
- **Fora de propósito.** Não há energia, recompensa por entrar todo dia, nem caixa paga com item sorteado. Nenhuma recompensa depende de aceitar rastreamento ou notificações.

Os preços de referência estão em `src/config/store.ts` e são provisórios: o dono define os definitivos no cadastro das lojas.

## Equilíbrio

`npm run calibrate` simula 12 carreiras de 14 temporadas com um robô que joga de forma simples. O "talento" soma pontos aos atributos e representa um jogador que decide melhor:

| Robô                  | Onde chega em 14 temporadas                                                     |
| --------------------- | ------------------------------------------------------------------------------- |
| Mediano (talento 0)   | Fórmula Sprint ou Fórmula Elite                                                 |
| Bom (talento 4)       | Grand Prix Mundial aos 26 ou 27 anos, no meio do grid                           |
| Excelente (talento 8) | Grand Prix Mundial aos 24 a 28 anos; em parte das carreiras, vitórias e títulos |

Essas faixas foram medidas de novo depois da auditoria: com a regra nova de evolução das equipes, três das quatro carreiras do robô bom chegam ao Grand Prix Mundial (aos 24 a 28 anos) e uma das quatro do mediano também.

**Mundo no longo prazo** (60 temporadas acompanhadas de fora, por categoria): o nível médio dos pilotos sobe de 4 a 5 pontos nas primeiras temporadas e fica estável (kart regional 73, Fórmula Sprint 82 a 83, Grand Prix Mundial 89 a 91, para níveis projetados de 68, 78 e 85; medido antes da Fase 8, que baixou o do Grand Prix Mundial para 83); as idades ficam estáveis (Grand Prix Mundial: média de 31 a 33 anos, máximo de 38); a média dos carros fica em 75; há de 2 a 7 pilotos campeões diferentes por década no Grand Prix Mundial.

O mesmo comando simula quatro vidas de 70 temporadas (piloto até os 36 anos, depois dirigente, com sucessões) e confere a integridade do estado a cada passo. Nessas vidas: um campeão do Grand Prix Mundial aposenta-se com cerca de € 180 milhões e recebe proposta da melhor equipe do Grand Prix Mundial; um piloto que parou na Fórmula Sprint ou na Fórmula Elite recebe proposta de uma equipe do fundo da Fórmula Elite; as mortes aconteceram aos 60, 64 e 73 anos (um personagem chegou vivo aos 84); e os herdeiros que assumiram tinham de 16 a 22 anos: dois filhos, um no kart regional e outro na Fórmula Júnior, e um parente, porque os filhos daquele personagem já tinham largado as pistas.

### Linha de base do simulador (Fase 0 da grande atualização)

`npm run sim -- --seeds 50 --seasons 15` joga 50 carreiras de 15 temporadas com o robô e imprime o relatório que cada fase compara com o da anterior (os relatórios completos ficam em `docs/simulador/`). Diferente do `calibrate`, o piloto de cada semente tem perfil, idade (14 a 17 anos) e equipe de estreia próprios, e o robô joga tudo no equilíbrio (treino de acerto, classificação e corrida equilibradas, primeira opção em cada evento).

| Robô                  | Chegam ao Grand Prix Mundial | Idade média ao chegar | Chegada ao Kart Brasileiro | Títulos por carreira | Temporadas sem vaga por carreira | Caixa mediano na 15ª temporada |
| --------------------- | ---------------------------- | --------------------- | -------------------------- | -------------------- | -------------------------------- | ------------------------------ |
| Mediano (talento 0)   | 4%                           | 29,5 anos             | aos 20,9 anos              | 0,34                 | 2,08                             | R$ 94.330                      |
| Bom (talento 4)       | 26%                          | 28,7 anos             | aos 19,5 anos              | 0,54                 | 1,48                             | R$ 460 mil                     |
| Excelente (talento 8) | 62%                          | 27,0 anos             | aos 18,4 anos              | 0,80                 | 0,86                             | R$ 11,96 mi                    |

"Sem vaga" é a temporada em que o piloto não tinha nenhuma proposta que pudesse aceitar e só correu pela rede de segurança (ninguém fica um ano sem correr: essa vaga sempre existe). O motivo quase sempre é dinheiro: das 104 temporadas sem vaga do robô mediano, em 94 havia proposta de equipe e faltou caixa para bancar a vaga; em 10 nenhuma equipe fez proposta. Com talento 4 e 8, todas as temporadas sem vaga são por dinheiro. O robô mediano chega ao kart nacional, em média, na sexta temporada (5,4 temporadas no kart regional antes de subir): é o retrato do jogo de hoje com um jogador que não aproveita nenhuma decisão, e o ponto de partida para as próximas fases.

### Fase 2: nascimento

Com o nascimento, as 50 carreiras da linha de base nascem diferentes (aptidões, traços e família) e mais pobres. Os relatórios completos estão em `docs/simulador/fase-2*.txt`; a seção 7 de cada um compara as carreiras pela nota de nascença.

| Robô                  | Chegam ao Grand Prix Mundial | Títulos por carreira | Temporadas sem vaga por carreira | Chegada ao Kart Brasileiro |
| --------------------- | ---------------------------- | -------------------- | -------------------------------- | -------------------------- |
| Mediano (talento 0)   | 10% (Fase 1: 4%)             | 0,48 (0,34)          | 2,70 (2,08)                      | aos 21,5 anos (20,9)       |
| Bom (talento 4)       | 40% (26%)                    | 0,74 (0,54)          | 1,80 (1,48)                      | -                          |
| Excelente (talento 8) | 70% (62%)                    | 1,14 (0,80)          | 1,10 (0,86)                      | -                          |

Mais carreiras chegam ao topo porque os nascimentos espalham os pilotos: a média das aptidões continua 50, mas os bem-nascidos vão mais longe do que os mal-nascidos ficam para trás. As temporadas sem vaga sobem porque a família ajuda menos e por menos tempo. Com o robô mediano, a nascença alta chega em média ao degrau 5,4 (19% ao topo, 1,6 temporada sem vaga) e a baixa ao 4,5 (0% ao topo, 3,9 sem vaga); com 200 sementes, 5,35 contra 4,45.

### Fase 4: corrida com lances e pneus

A curva de pneus vale para todos os carros e os lances, só para o piloto do jogador; o robô do simulador não responde aos lances, então o estilo do piloto decide por ele. Os relatórios completos estão em `docs/simulador/fase-4*.txt`; a seção 9 de cada um mede os lances (quantos por corrida, acerto por tipo e por faixa de qualidade do piloto).

| Robô                  | Chegam ao Grand Prix Mundial | Títulos por carreira | Temporadas sem vaga por carreira | Lances por corrida completa | Chance na opção arriscada (faixa baixa → alta) | Lances arriscados vencidos por corrida (baixa → alta) |
| --------------------- | ---------------------------- | -------------------- | -------------------------------- | --------------------------- | ---------------------------------------------- | ----------------------------------------------------- |
| Mediano (talento 0)   | 8% (Fase 3: 8%)              | 0,34 (0,38)          | 0,42 (0,60)                      | 3,36                        | 40% → 54%                                      | 0,42 → 0,97                                           |
| Bom (talento 4)       | 38% (24%)                    | 0,58 (0,40)          | 0,50 (0,42)                      | 3,32                        | 43% → 56%                                      | 0,51 → 1,06                                           |
| Excelente (talento 8) | 74% (58%)                    | 1,12 (0,74)          | 0,20 (0,26)                      | 3,23                        | 46% → 59%                                      | 0,57 → 1,16                                           |

As faixas são terços das corridas pela vantagem do piloto sobre o grid (nota geral menos o nível da categoria). Piloto melhor vê chances maiores e vence mais lances arriscados; por isso os lances pesam mais para quem joga bem: com talento 0 o topo fica onde estava, e com talento 4 e 8 mais carreiras chegam lá e ganham títulos (perto do que era na Fase 2, antes de a economia apertar). A "taxa de acerto geral" quase não muda entre as faixas (56% a 63%), porque o estilo do piloto escolhe opções seguras quando a chance é baixa. No padrão, 54% das corridas completas têm 4 lances, 28% têm 3 e 18% têm 2; 10 de 7.206 terminam atrás do safety car e ficam só com o da largada. Cada carreira ganha em média 3 rivalidades novas em 15 temporadas, e há menos de 1 toque a cada 100 lances.

### Fase 5: eventos encadeados

O robô escolhe sempre a primeira opção de cada cartão, a "natural": segue a cadeia e assina com o patrocinador. Os relatórios completos estão em `docs/simulador/fase-5*.txt`, e a seção 10 de cada um mede os eventos.

| Robô                  | Chegam ao Grand Prix Mundial | Títulos por carreira | Temporadas sem vaga por carreira | Cartões por etapa | Etapas sem cartão | Cadeias começadas / concluídas por carreira | Textos repetidos |
| --------------------- | ---------------------------- | -------------------- | -------------------------------- | ----------------- | ----------------- | ------------------------------------------- | ---------------- |
| Mediano (talento 0)   | 16% (Fase 4: 8%)             | 0,22 (0,34)          | 0,50 (0,42)                      | 1,42              | 2 de 7.672        | 6,92 / 5,40                                 | 0                |
| Bom (talento 4)       | 46% (38%)                    | 0,56 (0,58)          | 0,46 (0,50)                      | 1,42              | 0 de 7.902        | 6,38 / 5,30                                 | 0                |
| Excelente (talento 8) | 72% (74%)                    | 1,18 (1,12)          | 0,16 (0,20)                      | 1,42              | 0 de 8.280        | 5,90 / 5,14                                 | 0                |

- Em 150 carreiras de 15 temporadas, nenhuma repetiu texto, nem nos cartões nem nos eventos de família e na mudança para São Paulo.
- Cartões por etapa: 65% das etapas têm 1, 28% têm 2 e 7% têm 3.
- Divisão por categoria: pista 35%, carreira 24%, dinheiro 20%, saúde 12% e vida pessoal 9%.
- Cada carreira recebe cerca de 9 propostas de patrocínio, de perfis sempre diferentes.

**A economia ficou mais apertada no começo.** No robô mediano:

- o caixa mediano do primeiro ano cai de R$ 17,4 mil para R$ 13,7 mil;
- as vagas pagas por investidor sobem de 128 para 206;
- o investidor de último recurso aparece em 3 fechamentos (era 0);
- a maior sequência sem porta chega ao limite de 2 temporadas.

Diminuir o tamanho dos efeitos de dinheiro dos cartões quase não muda isso. O aperto vem da troca do catálogo, com menos propostas de patrocínio do que antes e patrocinadores de personalidade exigente ou impulsiva. É um ponto para a calibragem da Fase 8 (ver a pendência do investidor).

### Fase 6: dinastia

O simulador passou a jogar duas gerações por padrão (`--generations 1` volta ao formato antigo). As seções 1 a 10 continuam medindo as 15 temporadas da 1ª geração; a seção 11 continua cada carreira: a 1ª geração corre até os 36 anos, faz o ano de transição, vira dirigente e passa o comando em vida quando um filho com carreira de piloto chega aos 18 anos (esperando enquanto um irmão mais novo que quer correr parecer mais promissor; sem filho piloto, aos 60 anos, para o parente jovem). O robô escolhe o herdeiro pelo que a tela mostra (avaliação dos treinadores, teste no kart, talentos e defeitos revelados, degrau) e a vaga pela ordem equipe da frente, da família, atual. A 2ª geração corre até os 36 anos ou 22 temporadas. Os relatórios completos estão em `docs/simulador/fase-6*.txt`.

| Robô                  | Degrau mais alto (1ª → 2ª) | Chegam ao topo (1ª → 2ª) | Títulos por carreira (1ª → 2ª) | 2ª geração foi mais longe / igual / menos | Temporadas da 2ª com título | Máximo de títulos (2ª) |
| --------------------- | -------------------------- | ------------------------ | ------------------------------ | ----------------------------------------- | --------------------------- | ---------------------- |
| Mediano (talento 0)   | 6,06 → 6,26                | 38% → 60%                | 0,36 → 0,72                    | 22 / 16 / 12                              | 4%                          | 5                      |
| Bom (talento 4)       | 6,62 → 6,82                | 74% → 88%                | 0,90 → 2,16                    | 11 / 33 / 6                               | 11%                         | 13                     |
| Excelente (talento 8) | 6,90 → 6,94                | 90% → 96%                | 1,70 → 5,22                    | 4 / 44 / 2                                | 28%                         | 16                     |

Aqui a 1ª geração conta a vida de piloto inteira (até os 36 anos), não só as 15 temporadas das seções 1 a 10.

- **A 2ª geração vai mais longe, sem ganhar tudo.** Com o robô mediano (o comando padrão), ela chega mais alto em média, chega mais vezes ao topo e ganha o dobro de títulos, mas foi campeã em 4% das temporadas, e quase uma em cada cinco carreiras (9 de 50) para antes da Fórmula Elite.
- **O que fez a diferença foi escolher bem o herdeiro.** Na primeira medição, com a passagem de comando ao primeiro filho piloto de 16 anos, a 2ª geração ia menos longe que a 1ª (degrau 4,66 contra 6,04): o herdeiro assumia no kart regional e o teto dos filhos voltava para a média. Pesaram, em ordem: esperar o filho mais promissor (pela avaliação dos treinadores e pelo teste no kart), a partilha sobre o dinheiro líquido (antes, um herdeiro dono de equipe começava com dívida de milhões ou sem dinheiro nem para a vaga no kart) e a herança de talento mais forte (55/20/25, média 78). O sobrenome sozinho (contatos e reputação) quase não mexe no degrau.
- **Com o robô excelente, a 2ª geração domina.** Ela chega ao topo aos 22 anos, em média, e fica lá umas 14 temporadas (a 1ª, umas 9), com teto e equipe à altura: 28% das temporadas com título e até 16 títulos numa carreira. Os freios do pedido (imposto, maus investimentos, imprensa) pesam no dinheiro e na reputação, não no topo. É um ponto para o dono decidir na calibragem da Fase 8.
- **A 1ª geração mudou pouco** (seções 1 a 10, contra a Fase 5): os filhos que nascem por cartões de vida pessoal custam dinheiro (formação no kart) e mudam os sorteios dos cartões: títulos de 11 para 8, sem vaga de 25 para 23 temporadas, a chegada ao topo igual (16%). Com talento 4, 54% chegam ao topo (Fase 5: 46%); com talento 8, 74% (72%).

### Fase 7: metas da etapa e prêmios

Duas regras novas mexem no jogo, com efeito pequeno de propósito: as metas da etapa (rival, patrocinador e olheiro) e os prêmios de fim de temporada (reputação e interesse nas propostas do fechamento). A seção 12 nova do relatório mede as metas, os prêmios, os momentos, as conquistas e o Hall da Fama. Os relatórios completos estão em `docs/simulador/fase-7*.txt`.

| Robô                  | Chegam ao topo (Fase 6 → 7) | Títulos por carreira (6 → 7) | Sem vaga por carreira (6 → 7) | Carreiras com prêmio | Piloto do ano / ultrapassagem do ano (carreiras) | Conquistas por carreira (com a dinastia) | Família no Hall da Fama |
| --------------------- | --------------------------- | ---------------------------- | ----------------------------- | -------------------- | ------------------------------------------------ | ---------------------------------------- | ----------------------- |
| Mediano (talento 0)   | 16% → 24%                   | 0,16 → 0,24                  | 0,46 → 0,40                   | 82%                  | 36% / 72%                                        | 9,8 (18,8)                               | 2 de 50                 |
| Bom (talento 4)       | 54% → 54%                   | 0,54 → 0,60                  | 0,42 → 0,42                   | 88%                  | 56% / 80%                                        | 11,5 (21,8)                              | 10 de 50                |
| Excelente (talento 8) | 74% → 78%                   | 1,14 → 1,26                  | 0,14 → 0,26                   | 100%                 | 70% / 90%                                        | 13,8 (24,8)                              | 23 de 50                |

- **As metas da etapa:** a da equipe é cumprida em 67% das etapas (robô mediano); o olheiro, em 56%; o patrocinador, em 56%; o rival, em 50%. Saem 1,65 metas por etapa.
- **Calibragem dos prêmios.** Na primeira medição, o peso de "acima do carro" no piloto do ano era 0,8 e o robô mediano levava o prêmio em 70% das carreiras: quem sobrava no meio do grid com um carro fraco passava o campeão. Com 0,4, o robô leva em 36% das carreiras (3% das temporadas, abaixo da parte justa de um grid de 20). A ultrapassagem do ano passou a valer só para escaladas até o pódio, mas continua frequente para o jogador (72% das carreiras, 10% das temporadas): os lances decisivos da Fase 4 dão ao piloto do jogador as ultrapassagens que decidem as corridas. **Pendência da Fase 8** (decisão do dono): calibrar a ultrapassagem do ano, que o jogador ganha em cerca de 72% das carreiras (`AWARDS`).
- **O olheiro vem do caminho principal.** Na primeira medição ele vinha de qualquer degrau de cima ao alcance; do Brasileiro, metade das vezes do Kart Mundial, e mais carreiras ficavam presas na Itália (três sem chegar à Fórmula Júnior). Agora vem do degrau mais alto ao alcance (do Brasileiro, a Fórmula Júnior); ainda há duas carreiras do robô mediano que não chegam à Fórmula Júnior em 15 temporadas (na Fase 6, nenhuma).
- **A dinastia continua igual no essencial:** a 2ª geração vai mais longe que a 1ª nos três robôs (degrau 6,10 → 6,42 com o mediano; títulos 0,44 → 0,84) e não ganha tudo (5% das temporadas com título, com o mediano).

### Fase 9: monetização

Nenhuma regra da carreira mudou: o robô do simulador nunca compra, nunca assiste a anúncio e nunca escolhe origem, e o relatório de `npm run sim -- --seeds 50 --seasons 15` saiu igual ao da Fase 8. As origens foram medidas à parte, com `--generations 1 --origin <id>`, em 100 carreiras do robô de talento 0 (sementes 1 a 100, 15 temporadas):

| Origem                 | Chegaram ao topo | Chegaram à Fórmula Elite | Degrau mais alto (média) |
| ---------------------- | ---------------: | -----------------------: | -----------------------: |
| Família humilde        |               11 |                       39 |                     5,26 |
| Família de piloto      |               12 |                       40 |                     5,23 |
| Família de empresários |               10 |                       45 |                     5,29 |
| Família de mecânicos   |               11 |                       43 |                     5,34 |
| Nascer em outro país   |               12 |                       42 |                     5,28 |

O ruído entre amostras de 100 carreiras é de cerca de 5 a 7 na chegada à Fórmula Elite: as diferenças ficam dentro dele. Cada origem troca uma coisa por outra (a de empresários chega antes ao Brasileiro e desce mais vezes; a de mecânicos fica mais no vermelho no começo). Dos desafios, dois são difíceis para o robô: "No topo antes dos 22" só foi cumprido com talento 16, e "Título com equipe pequena" não saiu nem com talento 8. Ficam para o dono decidir com partidas reais.

## Limitações conhecidas e próximos passos

- Só uma categoria é simulada por vez: a do jogador ou a da equipe que ele dirige. As outras existem como equipes, propostas e participações.
- Os filhos correm fora do campeonato do jogador (a temporada deles é estimada), a não ser quando ele os escala na própria equipe. Pai e filho não se enfrentam na pista.
- Ao escolher um herdeiro piloto, os irmãos dele saem do acompanhamento e a equipe da família passa a ser só uma participação.
- Só o personagem do jogador morre: o parceiro e os filhos não têm mortalidade própria.
- No modo dirigente, a corrida pode ser assistida, mas o dirigente não dá ordens durante a prova.
- Nos kartódromos, o traçado é o que está mapeado no OpenStreetMap, com três ressalvas. O comprimento do traçado desenhado é o real (de 805 m em Brasília a 1.695 m em Zuera) e não coincide com o comprimento da pista fictícia, que continua valendo para tempos de volta, número de voltas e velocidade em km/h; as descrições e as características de jogo de cada pista também são as de antes. Em sete kartódromos (Granja Viana, Interlagos, Uberlândia, Guapimirim, Birigui, Portimão e PF International) o mapa traz a pista em trechos e variantes: o jogo usa o percurso fechado mais longo (em Portimão, o de comprimento oficial), que pode não ser o traçado principal usado nas corridas reais. O sentido da corrida e a posição da largada (na reta mais longa) seguem o desenho do mapa e não foram conferidos pista por pista. A pista de Al Ain não foi encontrada no mapa e continua gerada por regras.
- Os autódromos usam só o traçado principal de cada pista; não há traçados alternativos em nenhuma pista. A escala do desenho é esquemática (carros ampliados em relação à pista).
- Na transmissão, a volta de saída dos boxes é mostrada em ritmo de corrida (o tempo perdido na parada aparece todo na volta de entrada), e os pneus trocados numa bandeira vermelha só aparecem na torre ao fim da volta seguinte.
- Uma corrida recarregada no meio recomeça da largada; a transmissão não é gravada.
- A mudança de regulamento a cada cinco temporadas embaralha as rivais, mas não mexe no carro da equipe que o jogador dirige (o dela é o que a pesquisa construiu).
- O equilíbrio da gestão foi medido com robôs e simulações, não com jogadores: os números de retorno e de ritmo de desenvolvimento podem pedir ajuste fino depois de partidas reais.
- Nas vidas longas, o nível dos pilotos do Grand Prix Mundial sobe alguns pontos acima do projetado; os contratos da gestão já medem cada piloto contra o grid real, mas o nível nominal da categoria não é recalibrado.
- O jogador não pode assinar como piloto reserva de uma categoria superior.
- Não há mudanças no meio da temporada (troca de equipe, demissão imediata, contratação de pilotos).
- Corridas sprint, pontuação pela metade e retardatários não são simulados.
- Áudio, retratos, garagens e paddock ficam para uma fase futura. Conquistas e Hall da Fama (Fase 7) ficam no aparelho, sem nuvem; a integração com Game Center e Google Play Games é só a camada, desligada; os prêmios saem só na categoria que o jogador disputa (as outras não são simuladas).
- As origens da versão premium (Fase 9) valem só para o fundador; "Nascer em outro país" muda a nacionalidade e o símbolo da moeda, mas a carreira começa sempre no kart regional paulista (não há escada de outro país nem cidade natal estrangeira). Herdeiros não sorteiam nascimento: o filho e o parente jovem que herdam ganham um nascimento próprio, com os traços que herdaram (Fase 6).
- Dinastia (Fase 6): o parceiro, os filhos e os parentes não morrem (só o personagem e quem passou o comando em vida); a morte de quem passou o comando não guarda o ano, então a árvore não diz quando foi; quando o parceiro ou um parente herda, os filhos de quem saiu aparecem na geração atual da árvore; os nomes dos traços de personalidade dos filhos ("Determinado", "Frio") estão no masculino; o placar conta a carreira de piloto de cada geração a partir de quando ela assumiu a família (a carreira própria do herdeiro antes disso aparece na linha dele na Família); a equipe fundada pela família só aparece num grid gerado da mesma categoria do campeonato acompanhado; o legado dos comentários na TV vale só nas propostas do fechamento do ano de transição; pai e filho não correm um contra o outro com os dois controlados pelo jogador; os traços de nascença de um filho que corre na equipe do pai dirigente agem na evolução, mas não na corrida (passam a agir quando ele herda a carreira).
- Loja (Fase 9): só foi testada com a loja simulada, no navegador e nos testes; as compras, os anúncios, o sinal de idade e o ranking de verdade dependem das contas das lojas e de um teste em aparelho. No Android, o estorno de um pacote de dinheiro (consumível) só é percebido com um servidor que consulte o Google Play; sem ele, o jogo percebe o estorno de premium e visual, não o de pacote. As pontuações do desafio semanal ficam no aparelho até o ranking ser ligado.
- O plano de escala (centenas de pilotos, várias categorias simuladas ao mesmo tempo, saves em partes) está em `docs/PLANO_ARQUITETURA_FASE3.md` e não foi executado.
