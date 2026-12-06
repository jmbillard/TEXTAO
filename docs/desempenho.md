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

## Gargalos anotados (não mexidos)

- O card aberto é a abertura mais lenta (3,3 s, 1,3 s a mais que o quadro das Produções): vem do `ProducaoAberta.tsx`
  (35,7 kB no pacote inicial) mais o que o card puxa depois (a Descrição com o editor rico, `extensoes` com 231 kB). Fica
  para depois do #492.
- A Pauta baixa 646 kB de JS (gzip) até 2,5 s, a maior parte adiantada no ócio; o `pecasDaPauta` (217 kB bruto, quase
  tudo `ProducaoAberta`, `CaminhosDaArte` e peças do card) está no início por causa da Pauta e das Produções.
- `armazenamento.ts` pesa 94 kB bruto no início.

## Como medir de novo

```
# o pacote e a abertura das telas (build com o relatório, Pixel 7, CPU 4x, 4G; grava docs/medicoes/telas-AAAA-MM-DD.md)
NODE_PATH=$(npm root -g) npm run medir:telas        # RODADAS=3, SO=hoje,pauta, SEM_BUILD=1, DEPOIS=1 ANTES=<relatório>

# só o tamanho do pacote
ANALISAR=1 npx vite build                            # treemap em docs/medicoes/composicao/

# a suíte
pgrep -af vitest                                     # confira que não há outro rodando
time npx vitest run                                  # compare com: npx vitest run --no-isolate (instável hoje)
```
