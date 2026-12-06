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
texto é medido com um `Range` só quando abriria a Dica (no hover, não na troca); a escolha do aria lê o `innerText`
só do elemento que tem `title`; o `resize` refaz essa escolha com 250 ms de folga.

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
# o perfil da CPU do toque (abre no DevTools; com `npx vite build --minify false` os nomes ficam legíveis)
SEM_BUILD=1 SO=card RODADAS=1 PERFIL=/tmp/perfil NODE_PATH=$(npm root -g) npm run medir:telas

# só o tamanho do pacote
ANALISAR=1 npx vite build                            # treemap em docs/medicoes/composicao/

# a suíte
pgrep -af vitest                                     # confira que não há outro rodando
time npx vitest run                                  # compare com: npx vitest run --no-isolate (instável hoje)
```
