# Desempenho do PROMeiro (#496)

Medido em 06/12/2026 (HEAD `43a0b93`), numa máquina compartilhada e carregada (load médio de 10 a 15 em 4 núcleos),
então os tempos absolutos da suíte oscilam; compare o tempo de CPU (`user`) e o que passou ou não.

## Onde estamos

O trabalho grande de pacote já foi feito no #477 (telas e bibliotecas pesadas sob demanda, medidas em
`docs/medicoes/telas-2026-12-04.md` e `...-depois.md`). Este ticket mediu de novo e conferiu o que sobrava.

| O que | Antes do #477 (04/12) | Hoje (06/12) |
| --- | ---: | ---: |
| JS do início (gzip) | 829,4 kB | 368,8 kB até o conteúdo do Hoje |
| Hoje: tempo até o conteúdo (celular 4x CPU, 4G) | 1.771 ms | 1.615 ms |
| Fila | 1.857 ms | 1.600 ms |
| Pauta | n/m | 2.029 ms |
| Produções | n/m | 2.002 ms |
| Card aberto (Produções, depois toque no card) | n/m | 3.267 ms (971 ms do toque ao painel) |
| Folha de escrita | n/m | 2.634 ms |
| Banco de filmes | n/m | 1.965 ms |

(n/m: a medição de antes só cobria o Hoje e a Fila.) Detalhe completo, com as rodadas e o que pesa em cada tela:
`docs/medicoes/telas-2026-12-06.md`.

O pacote inicial de hoje tem 1.072 kB bruto (359 kB gzip); a única biblioteca grande nele é o `react-dom` (282 kB bruto).
As demais (docx-editor, pdfjs, pdf-lib, docx, tiptap, yjs, markdown-it, utif, jszip) já estão em pedaços sob demanda.
Nenhum outro corte seguro apareceu: o que sobra no início é código das telas principais (Hoje, Fila, Produções, Pauta).

## A suíte do vitest

Linha de base: 385 arquivos, 4472 testes, 183 a 236 s de relógio (CPU `user` cerca de 5 min), pool `forks` com isolamento.

| Tentativa | Resultado | Decisão |
| --- | --- | --- |
| `--no-isolate` (`isolate: false`) | 44 a 48 s, mas instável: na 1a rodada verde, na 2a falharam `ouvir-producoes` (4 testes), e na 3a `sem-n8n-github-teams` e `vitrine` (o `vi.mock` e o estado de módulo vazam entre arquivos) | desistida: há testes que dependem do isolamento |
| `--pool=vmThreads` | 100+ arquivos falham ao carregar (os de servidor, em `.mjs`) | desistida |
| `--pool=threads` | verde, mas a mesma CPU (`user` 5m08 contra 5m02) e sem ganho de relógio | sem ganho, não vale mudar |

Quem quiser tentar o `isolate: false` de novo precisa primeiro isolar o estado que vaza (os `vi.mock` de `armazenamento`
em `ouvir-producoes` e `vitrine`, o `instancia.n8n` de `sem-n8n-github-teams`); o ganho possível é de uns 4x.

Observação: na primeira rodada da linha de base, `tests/vitrine.test.ts` ("monta todas as peças") estourou uma vez por
tempo sob carga e passou nas demais; é teste lento, não quebrado.

## O card aberto (#497)

Medido com a build de produção, Pixel 7, CPU 4x, 4G, 3 rodadas (a mediana), com um toque de dedo de verdade (80 ms na
tela) e o relógio a partir do `pointerdown`. A máquina estava carregada: as rodadas variam uns 150 ms.

**Onde ia o segundo** (do toque até o `section.card-aberto`, ~1,1 s antes):

| Trecho | Tempo | O quê |
| --- | ---: | --- |
| O dedo na tela | ~90 ms | o `click` só sai quando o dedo sobe; nada começava antes |
| A leitura rápida (`/api/producoes/aberta?sincronizar=0`) | ~70 ms | quase tudo é a latência da rede (60 ms); o servidor responde em poucos ms |
| A espera do #160 | até 350 ms | o clique esperava a leitura para o painel "crescer já com a altura": desde o #441 o painel tem a altura da janela, então ela não guardava mais nada |
| O desenho | ~500 a 700 ms | uma tarefa longa só: o React monta o card inteiro (as seções, os Caminhos, a linha do tempo fechada), o quadro das Produções redesenha, e o navegador calcula o estilo e o leiaute do card (forçado no meio, pelo `getAnimations` do Fogo e pelo FLIP do painel) |
| O código | 0 | nada é baixado antes do painel: o `ProducaoAberta` já está no pacote; o editor da Descrição (`extensoes`, `DescricaoDoCard`) chega depois do painel |

O `claquetes.acertar()` (#492) não está no caminho do card (a leitura só acerta a Produção sem Claquete), mas roda antes
de cada lista de roteiros e de cada leitura dos apelidos e lia todos os roteiros e Produções: ~1 ms a cada mil Produções
(20 ms com 20 mil). Agora ele só refaz quando o banco mudou desde o último acerto (`total_changes()` e `data_version`):
0,00 ms sem mudança, o mesmo resultado (`tests/claquetes-acertar-barato.test.ts`).

**Os ganhos** (do toque, em ms; "inteiro" é até as artes lidas no card):

| Medição | Toque até o painel | Toque até o card inteiro |
| --- | ---: | ---: |
| Antes (`3eb8456`) | 1.132 | 1.132 |
| a + b: a leitura no toque e o painel na hora (`ecf793d`) | 661 | 1.250 |
| c: o escondido depois de o corpo aparecer (`4203c5a`) | 548 | 1.031 |

- **a. A leitura no toque** (`src/ui/adiantarProducao.ts`): o `pointerdown` no card das Produções, do Hoje e da Pauta
  (e o mouse parado sobre ele por 120 ms) já pede a leitura rápida; o card aberto pega a mesma promessa e a toma (o card
  aberto de novo lê outra vez).
- **b. O painel na hora**: sem a espera; o card abre em tempos: a cabeça e o pé com o que o card da tela já sabe
  (claquete, praça, prazo, designers, o expandir e o fechar) no primeiro desenho; o corpo logo depois, já com a leitura;
  sem ela em 350 ms, o "Lendo as artes…" por cima das linhas do card da tela, escondidas, que guardam a altura. Nada à
  vista muda de lugar: o corpo mora embaixo da cabeça, num painel da altura da janela.
- **c. O escondido depois**: o corpo das seções recolhidas e a linha do tempo fechada entram depois de o corpo
  aparecer; o Fogo dos níveis 1 e 2 não pergunta mais as animações.

O card inteiro ficou parecido (o trabalho é o mesmo, agora em partes): o ganho é ver o painel, a cabeça e os botões na
metade do tempo. A aparência final é a mesma (capturas comparadas pixel a pixel: só muda a hora da linha do tempo).
O quadro das Produções e a Pauta não mudaram de código; os números novos estão em `docs/medicoes/telas-2026-12-06-depois.md`.

Tentado e deixado: o editor rico da Descrição só ao editar (o texto parado com o markdown simples não fica igual ao do
editor, e a aparência final mudaria); os Caminhos abertos depois do desenho (aparecem na tela, então piscariam).

## A Dica (#502)

A Dica põe um `MutationObserver` no `body` (só o atributo `title` e os nós novos) e uma escuta em captura no documento.
Para ser barata: o nó novo só é varrido (`querySelectorAll('[title]')`) quando tem filhos; o `title` que só repete o
texto é medido com um `Range` só quando abriria a Dica (no hover, não na troca); o `resize` refaz a escolha do aria
com 250 ms de folga.

#533: a escolha do aria lia o `innerText` de cada elemento novo no meio da montagem, e cada leitura forçava o estilo e
o layout. Agora a troca escolhe pelo `textContent`, que não mede nada, e um lote acerta a escolha pelo texto à vista
quando o navegador fica ocioso (`requestIdleCallback`; no Safari, depois do quadro seguinte): lê todos e depois escreve.
O leitor de tela tem o nome na hora; só o texto que o CSS esconde (o celular) troca de descrição para nome no lote.
Trace no Chromium (iPhone 13 emulado, CPU 4x, mediana de 3), leituras forçadas com a Dica na pilha:

| Nas Produções (44 elementos com dica) | Antes | Depois |
| --- | ---: | ---: |
| Trocar para "por designer" | 7 (8 ms) | 0 |
| Voltar para "por praça" | 18 (7 ms) | 0 |
| Largar um card (computador) | 2 (0 ms) | 0 |

Numa das rodadas, o lote achou o layout sujo no ócio e forçou um (2 eventos, 9 ms): um por lote, fora da montagem.

Medido em 06/12/2026 com `npm run medir:telas`, as duas rodadas uma depois da outra, com a máquina quieta (load ~1,5):

| Tela (celular, mediana de 3) | Antes (`fcbe5cc`) | Com a Dica |
| --- | ---: | ---: |
| JS do início (gzip) | 359,8 kB | 362,3 kB (+2,5 kB) |
| Hoje: até o conteúdo | 1.592 ms | 1.833 ms |
| Fila | 1.575 ms | 1.671 ms |
| Pauta | 1.940 ms | 1.874 ms |
| Produções | 2.297 ms | 1.960 ms |
| Card aberto: do toque ao painel | 623 ms | 584 ms |
| Card aberto: do toque ao card inteiro | 1.320 ms | 1.077 ms |
| Folha de escrita | 2.688 ms | 2.752 ms |
| Banco de filmes | 2.219 ms | 2.136 ms |

As diferenças vão para os dois lados e ficam dentro da variação entre rodadas (as rodadas de uma mesma tela variam
de 200 a 500 ms): a Dica não mudou a abertura das telas de forma que a medida veja. O custo certo é o pacote (+2,5 kB).

## O deslize das Produções (#535)

Trocar o agrupamento ou a visualização das Produções desliza cada card do lugar de antes para o novo (o `useDeslize` de
`src/ui/movimentoDasProducoes.ts`, com `maximo: Infinity`). O trace mostrava a tarefa do toque com três leituras forçadas,
cada uma recalculando o estilo da tela inteira (~5.700 elementos):

1. a primeira leitura depois da troca: o estilo e o layout do quadro novo. Esse custo é da troca e aconteceria de qualquer
   jeito antes de pintar;
2. e 3. as seguintes (a segunda chamada do deslize e o `useRolagemDosBlocos`), forçadas pelo que o deslize escreveu.

A conta de cada escrita, num card só (CPU 4x): pôr ou tirar a classe `deslizando` custava de 75 a 185 ms; o `animate` e o
`position: relative`, de 2 a 5 ms. A causa era a regra `.prod-coluna:has(.prod-card.deslizando) { overflow: visible }`:
com o `:has()`, cada card que começava ou acabava de deslizar recalculava o estilo da tela toda. Com 246 cards, o fim do
deslize também travava (de novo, ao tirar a classe).

O que mudou:

- a coluna deixa de cortar pela classe `sem-corte`, que o `useDeslize` põe e tira (a opção `semCorte`), sem `:has()`;
- o que fica longe da tela (o caminho todo a mais de meia tela da janela) troca direto, sem animação. No iPhone 13, a troca
  para "por designer" anima 8 elementos em vez de 251; no computador, 93.

As caixas ainda são lidas todas (a posição nova de um card que estava fora decide se ele entra na tela deslizando). Com o
layout limpo, ler as 246 caixas custa 4 a 6 ms com a CPU 4x; o custo estava nas escritas, não nas leituras. Um
`IntersectionObserver` não sabe aonde vai um card que estava fora, e o corte das colunas (`overflow: clip`) e a rolagem
de cada praça o marcariam como fora: o card que sobe da borda de baixo da coluna pularia em vez de deslizar.

Trace no Chromium (iPhone 13 emulado, CPU 4x, 246 cards, servidor de teste com o Vite), leituras forçadas com o
`movimentoDasProducoes` na pilha, mediana de 3 rodadas alternadas:

| Troca | Antes | Depois |
| --- | ---: | ---: |
| Agrupamento: praça → designer | 599 ms (3 recálculos da tela toda) | 236 ms (1) |
| Agrupamento: designer → praça | 534 ms (3) | 242 ms (1) |
| Visualização: kanban → lista | 238 ms | 209 ms |
| Visualização: lista → kanban | 374 ms | 211 ms |

O que sobra é a primeira leitura (o quadro novo); as outras viraram recálculos de 1 a 8 elementos (2 a 4 ms). Os quadros
do deslize, parados nos mesmos instantes (0, 40, 90, 150 e 230 ms), saem iguais antes e depois no computador e no iPhone
13 (só 1 px de arredondamento num quadro do celular).

Anotado e não mexido: o `useDeslize` de `src/ui/vagas.tsx` (Pauta, Biblioteca, Gantt, Configuração) segue o mesmo
desenho (lê todos, anima até 30) e não tem a regra do `:has()`; o `useRolagemDosBlocos` lê a rolagem e as caixas a cada
renderização das Produções, no efeito, e força o layout se algo escreveu antes dele.

## As artes do card: o aviso do Trello e a abertura (#499)

O usuário viu as artes adicionadas no Trello levarem uns 3 s para aparecer no card aberto, e a lista de artes demorar a
aparecer ao abrir o card. Três mudanças:

**1. O tempo de cada trecho no log** (`servidor/tempos.mjs`). A `/api/producoes/aberta` (a rápida e a inteira), o aviso do
Trello (da chegada até o "mudou" sair) e a leitura do card que o aviso pede escrevem uma linha `[tempo]` quando passam
do limite. O `PROMEIRO_TEMPOS` diz qual: vazio, 300 ms; `sempre`; `nunca`; ou o limite em ms (no `stack.env.exemplo` e no
compose). Os trechos que correm juntos (o `Promise.all` da abertaNaTela) dizem cada um o seu: a soma passa do total.

```
[tempo] /aberta 912 ms (rápida): caminhos 4, vocabulario 1, atracoes 2, pessoas 3, quemE 1, pastasConhecidas 2, campanhas 0, pastas 3, pauta 880, aberta 912
[tempo] /aberta 2100 ms (inteira): trello 1150, sincronizar 1160, ..., aberta 940
[tempo] aviso createCheckItem 15 ms: fila 9, anotar 1, artes 4, mudou 1
[tempo] leitura do card pelo aviso 2600 ms (nada mudou): espera 1500, teable 400, trello 700
```

O que procurar em produção: na `/aberta` lenta, o trecho maior (a `pauta` é o Postgres do Teable; `trello` é o checklist
do card; `atracoes`, `pessoas` e `quemE` são os cadastros); no aviso, a `fila` (os avisos esperam um ao outro) e se a
linha diz `artes` (foi direto) ou só a leitura do card depois (sem o visto, ou o eco do próprio PROMeiro); a linha
`[checklist] a leitura do card de … ainda não mostra N ação(ões) do aviso` mostra o Trello devolvendo o card velho.

**2. O item do checklist vai direto às artes.** A ação do aviso (`createCheckItem`, `updateCheckItem`, `deleteCheckItem`)
traz o item: o checklist visto com a ação aplicada passa pelo mesmo caminho da leitura do card (`mudancasDoChecklist`,
`doChecklist`) e o "mudou" sai na hora, sem esperar o Trello nem o Teable (que ficam para depois, fora da fila). A
leitura do card vira conferência, 1,5 s depois do primeiro aviso (os avisos seguidos do mesmo card entram nela); a
leitura que ainda não mostra as ações não desfaz nada e relê uma vez 4 s depois. O card aberto relê pela leitura rápida
quando o "mudou" chega (antes, a inteira, que ia ao Trello de novo). Antes, o "mudou" esperava a leitura do card no
Trello e a escrita no Teable, e os avisos seguidos esperavam um ao outro na fila.

**3. A lista das artes leve.** A leitura rápida espera as leituras de rede da abertaNaTela; a lista das artes, do SQLite,
esperava junto. Agora `/api/producoes/aberta?so=artes` devolve só as artes e o que fica em volta delas (a Descrição, o
Roteiro ligado, o designer de quem pede) em poucos ms, adiantada no toque como a rápida (#497). O card mostra a lista
assim que ela chega; para o designer (as Artes logo embaixo da Descrição), o corpo já aparece com ela. A rápida e a
inteira vêm por cima com as mesmas artes: nada pisca nem muda de lugar (as capturas do card inteiro, de antes e de
depois, são iguais para a designer e o editor, no computador e no celular; só muda a hora na linha do tempo).

**A medida.** O servidor de mentira do medidor respondia na hora às leituras de rede; o `LATENCIA=ms` atrasa cada uma (o
Teable, o Postgres dele, os cadastros e o Trello). Com `LATENCIA=800 SO=card DETALHE=1`, duas séries de 3 rodadas
alternadas (antes, `35c5ba7`; depois, `3af1dcb`), a máquina com load 4 a 5:

| Medição | Toque até o painel | Toque até o card inteiro (as artes) |
| --- | ---: | ---: |
| Antes | 634 / 761 / 575 / 802 / 604 / 614 (mediana 624) | 1.483 / 1.629 / 1.780 / 1.651 / 1.527 / 1.957 (mediana 1.640) |
| Depois | 649 / 820 / 786 / 593 / 523 / 745 (mediana 697) | 1.113 / 1.184 / 1.182 / 951 / 891 / 1.284 (mediana 1.148) |

A lista leve chega uns 100 ms depois do toque (60 ms são a rede 4G simulada), contra 850 ms da rápida. O que sobra até o
card inteiro é o desenho (as tarefas longas da CPU 4x). Sem a latência (`LATENCIA` vazio), nada piora: 1.042 a 1.573 ms
antes, 1.183 a 1.431 ms depois. O painel não muda (a variação é a da máquina).

O aviso: no e2e ao vivo (`e2e:ao-vivo`, sem latência no Trello de mentira), os três itens novos aparecem no card aberto
como antes (o primeiro em ~1,2 s, contado depois dos três avisos); a diferença de verdade é em produção, onde o "mudou"
deixa de esperar a leitura do card no Trello e a escrita no Teable.

## O pôster em % e a rolagem no Safari (#537)

No protótipo das Produções, o pôster com `width: 100%; height: 100%` numa caixa com `aspect-ratio` travava a rolagem
no WebKitGTK (o motor do Safari) por segundos. O app tinha o mesmo padrão em quatro imagens: o pôster da grade do banco
(`.poster-filme-capa img`), a `CapaDoBanco` sozinha (`.capa-do-banco img`), o pôster da busca dos filmes
(`.filme-achado-capa img`) e o da ficha do filme (`.ficha-filme-capa img`).

No app, a trava é menor que no protótipo, mas existe e passa dos 50 ms. Ela só acontece quando o pôster `loading="lazy"`
carrega durante a rolagem: com todos já carregados, o gesto custa o mesmo que sem imagem. Com a imagem solta na caixa
(`position: absolute; inset: 0`, mantidos os 100%), a trava some e o desenho fica igual.

Medido no WebKitGTK 2.52.6 (MiniBrowser pelo WebKitWebDriver, no Xvfb), janela de 447 × 844, servidor de teste com o Vite
e 150 filmes fictícios com pôster PNG de 300 × 450. Cada gesto é uma roda de 700 px pelo WebDriver; a conta é o maior
intervalo entre dois `requestAnimationFrame` no 1,5 s depois do gesto. Mediana e pior de 10 gestos (20 na última rodada
de depois):

| Onde | Antes | Depois |
| --- | ---: | ---: |
| Grade do banco (3 colunas, pôster de 133 px) | 107 ms (pior 164) | 20 a 23 ms (pior 27 a 63, um gesto só acima de 50) |
| Busca dos filmes (lista, pôster de 40 px) | 69 a 71 ms (pior 76) | 25 a 27 ms (pior 37) |
| Grade sem nenhuma imagem (o piso) | 18 ms (pior 38) | não muda |

Outras variantes na grade, para comparar: tamanho fixo em px na imagem, 23 ms; `position: absolute` com `width/height:
auto` e `min-*: 100%`, 22 ms. Na busca, a caixa com altura fixa em px e a imagem em % ficaram no meio (36 a 40 ms): o %
custa algo mesmo com a caixa em px, mas abaixo dos 50 ms. Por isso as imagens em caixa de tamanho fixo
(`.atracao-achado-icone`, `.camp-icone`, `.cu-anexo-miniatura`, `.conversa-para-mandar`) ficaram como estavam: cada
lista delas tem poucas imagens à vista, e a caixa em px não travou.

O `tests/regras-de-ui.test.ts` barra o padrão: imagem com `width` e `height` em 100% sob uma classe que tem
`aspect-ratio`, sem `position: absolute` na mesma regra. As capturas de antes e depois (Chromium e WebKitGTK, claro e
escuro) saem iguais; só os pixels da borda arredondada do pôster mudam, até 6 de 255 em cada canal.

O WebKitGTK não é um iPhone: a confirmação final é no aparelho.

## O banco de atrações e o cálculo do Sem cadastro

Abrir o banco pela Fila ficou mais lento na medição de `91b8f5ab` contra `c5562a8b` (295 → 440 ms no computador). O
cálculo do Sem cadastro sempre prendeu o servidor de uma vez (uns 190 ms com a massa e a máquina carregada). Antes, a
grade (`/api/cadastros`) já tinha saído quando ele começava. Com o gzip feito fora da linha do Node, a resposta pronta
passou a esperar por ele: sem `accept-encoding`, os mesmos dois pedidos juntos não esperavam. Além disso, os
`caminhosDeRede` liam as pastas de todos os filmes a cada pedido.

- O Sem cadastro calcula em fatias de 4 ms (`passosDoSemCadastro`) e compara as keys por um conjunto, sem passar por
  todas em cada claquete. O resultado é igual ao de antes nas 8 mil claquetes da massa.
- As pastas dos cards e dos filmes e as redes ficam guardadas até a próxima escrita no banco
  (`criarLeituraDoBancoInteiro`).
- No Montar, as claquetes das Produções são pedidas assim que o dia chega, e não depois de a grade se desenhar.

Só o servidor, com a massa, os pedidos juntos em gzip e load de 17 a 26 (medianas de 7, em 2 rodadas; o maior trecho preso é de 4 pedidos):

| | `91b8f5ab` | antes do conserto (`ad91bbd2`) | depois |
| --- | ---: | ---: | ---: |
| `/cadastros` com o `sem-cadastro` junto | 2 ms | 218 a 250 ms | 42 a 43 ms |
| `/cadastros` sozinho | 2 a 5 ms | 25 a 29 ms | 6 a 7 ms |
| CPU do `sem-cadastro` | 117 a 126 ms | 112 a 116 ms | 45 a 52 ms |
| Maior trecho preso no `sem-cadastro` | — | 181 a 197 ms | 15 a 27 ms |

## Gargalos anotados (não mexidos)

- O que resta no card aberto: o quadro das Produções redesenha inteiro ao abrir o card (o estado do card aberto mora na
  tela), uns 100 ms com a CPU 4x; e o cálculo de estilo do card com o CSS do início (753 kB).
- A Pauta baixa 646 kB de JS (gzip) até 2,5 s, a maior parte adiantada no ócio; o `pecasDaPauta` (217 kB bruto, quase
  tudo `ProducaoAberta`, `CaminhosDaArte` e peças do card) está no início por causa da Pauta e das Produções.
- `armazenamento.ts` pesa 94 kB bruto no início.

## Como medir de novo

```
# o pacote e a abertura das telas (build com o relatório, Pixel 7, CPU 4x, 4G; grava docs/medicoes/telas-AAAA-MM-DD.md)
NODE_PATH=$(npm root -g) npm run medir:telas        # RODADAS=3, SO=hoje,pauta, SEM_BUILD=1, DEPOIS=1 ANTES=<relatório>

# só o card aberto: o toque até o painel e até o card inteiro, com os pedidos e as tarefas longas depois do toque
SEM_BUILD=1 SO=card DETALHE=1 NODE_PATH=$(npm root -g) npm run medir:telas
# com a latência de rede simulada no servidor de mentira (o Teable, o Postgres dele, os cadastros, o Trello), #499
LATENCIA=800 SEM_BUILD=1 SO=card DETALHE=1 NODE_PATH=$(npm root -g) npm run medir:telas
# o tempo de cada trecho no log do servidor (#499): toda leitura, não só as que passam de 300 ms
PROMEIRO_TEMPOS=sempre
# o perfil da CPU do toque (abre no DevTools; com `npx vite build --minify false` os nomes ficam legíveis)
SEM_BUILD=1 SO=card RODADAS=1 PERFIL=/tmp/perfil NODE_PATH=$(npm root -g) npm run medir:telas

# as jornadas (trocar de tela, abrir card, digitar, buscar, trocar de semana, arrastar) com uma massa grande de dados
# (scripts/massa: 8.000 Produções, 16.000 linhas de pauta, 24.000 artes, 3.000 filmes, nomes inventados)
npx vite build && JORNADAS=1 SEM_BUILD=1 RODADAS=5 NODE_PATH=$(npm root -g) npm run medir:telas

# duas versões do app lado a lado, alternando A e B a cada rodada; cada worktree com o seu `npm ci`
NODE_PATH=$(npm root -g) RODADAS=9 npm run medir:comparar -- <worktree A> <worktree B>
# antes de confiar num "pronto" novo: a tela no pronto e no fim, em cada versão (não vale como medida)
CAPTURAS=/tmp/capturas RODADAS=1 SO=card NODE_PATH=$(npm root -g) npm run medir:comparar -- <worktree A> <worktree B>
# o .json sai a cada rodada; JUNTAR soma medidas das mesmas versões num relatório só
SEM_BUILD=1 JUNTAR=um.json,outro.json SAIDA=junto.md NODE_PATH=$(npm root -g) npm run medir:comparar -- <worktree A> <worktree B>

# a trava do peso, à mão: falha se o JS ou o CSS do início passar do teto; com TELAS=1, também os pedidos à API por tela
npx vite build && npm run checar:peso
NODE_PATH=$(npm root -g) TELAS=1 npm run checar:peso

# só o tamanho do pacote
ANALISAR=1 npx vite build                            # treemap em docs/medicoes/composicao/

# a suíte
pgrep -af vitest                                     # confira que não há outro rodando
time npx vitest run                                  # compare com: npx vitest run --no-isolate (instável hoje)
```
