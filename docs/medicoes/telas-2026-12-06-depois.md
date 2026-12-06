# Medição de peso e de abertura das telas (2026-12-06)

Ticket #497, o depois da abertura do card aberto (a leitura no toque, o painel na hora, o escondido depois). Medido só o card aberto, as Produções e a Pauta (`SO=card,producoes,pauta`); a tabela de antes e depois compara com a medição da manhã (`telas-2026-12-06.md`, em que o card era aberto por um clique do Playwright, sem o dedo). Commit medido: `4203c5a` (HEAD). Gerado por `npm run medir:telas`.

## A build

| Pedaço | Tipo | Bruto | Gzip (nível 9) | No início? |
| --- | --- | ---: | ---: | --- |
| `assets/VisorDocx-DzL3xWDt.js` | js | 5.127,2 kB | 1.529,9 kB | não |
| `assets/pdf.worker.min-yatZIOMy.mjs` | js | 1.375,8 kB | 402,9 kB | não |
| `assets/estilos-DQ5Eb4UH.css` | css | 752,9 kB | 135,4 kB | sim |
| `assets/harfbuzz-B4ha1lu0.wasm` | wasm | 426,6 kB | 174,3 kB | não |
| `assets/preparar-C1P5fhW_.js` | js | 379,5 kB | 162,6 kB | não |
| `assets/pdfjs-CftU-n3_.js` | js | 329,4 kB | 95,8 kB | não |
| `assets/index-DZOHYgua.js` | js | 328,3 kB | 101,8 kB | sim |
| `assets/Configuracao-31H9pOfu.js` | js | 289,1 kB | 81,7 kB | não |
| `assets/exportarDocx-hLzZHWXT.js` | js | 232,9 kB | 68,5 kB | não |
| `assets/extensoes-DSCkKn_H.js` | js | 230,8 kB | 69,9 kB | não |
| `assets/pecasDaPauta-OTish8FA.js` | js | 219,1 kB | 70,6 kB | sim |
| `assets/Vitrine-CtSAVmC-.js` | js | 218,1 kB | 68,1 kB | não |
| `assets/VisorDocx-DYLSvZ2M.css` | css | 174,8 kB | 27,1 kB | não |
| `assets/TelaEditor-BhF7P4po.js` | js | 124,2 kB | 42,1 kB | não |
| `assets/DescricaoDoCard-Cz7BZB92.js` | js | 121,7 kB | 52,0 kB | não |
| `assets/colunaQueCabe-DWebz06j.js` | js | 96,3 kB | 29,2 kB | não |
| `assets/jszip.min-CIiua8fH.js` | js | 95,9 kB | 28,2 kB | não |
| `assets/armazenamento-Bbaeu0kt.js` | js | 94,0 kB | 30,6 kB | sim |
| `assets/MontarPauta-BSKV7gV0.js` | js | 89,3 kB | 27,8 kB | não |
| `assets/TelaDeEscrita-DmMLyAYs.js` | js | 72,6 kB | 23,0 kB | não |
| `assets/dist-DkXz6ONa.js` | js | 63,1 kB | 18,5 kB | não |
| `assets/UTIF-JYxxeUkB.js` | js | 60,5 kB | 24,0 kB | não |
| `assets/vitrine-sQdvGsxJ.js` | js | 59,9 kB | 17,9 kB | sim |
| `assets/Producoes-BBOHGSqX.js` | js | 55,6 kB | 18,4 kB | sim |
| `assets/pecas-BDX9RVWV.js` | js | 54,5 kB | 19,1 kB | sim |
| `assets/dist-B27ankzh.js` | js | 46,1 kB | 14,4 kB | não |
| `assets/pako-KtD7Q6S-.js` | js | 45,1 kB | 14,2 kB | não |
| `assets/Filmes-CMymGtJ1.js` | js | 43,4 kB | 13,3 kB | não |
| `assets/Cadastros-B2zAS7Mr.js` | js | 42,1 kB | 11,6 kB | não |
| `assets/dist-PKZR6RSH-BMs3vE7-.js` | js | 40,9 kB | 11,1 kB | não |
| `assets/Comparar-Bd8_i1gU.js` | js | 29,7 kB | 9,6 kB | sim |
| `assets/Campanhas-CDFyrHhP.js` | js | 28,8 kB | 9,2 kB | não |
| `assets/AgendaDeFilmes-BImdh6Y2.js` | js | 24,1 kB | 8,3 kB | não |
| `assets/exportar-BDqwWrxz.js` | js | 22,6 kB | 8,6 kB | sim |
| `assets/enviar-2XRhTp02.js` | js | 22,4 kB | 8,4 kB | sim |
| `assets/linhaDoTempo-LOsw-Uqd.js` | js | 22,3 kB | 8,1 kB | sim |
| `assets/ponteiros-B55dR3VG.js` | js | 20,6 kB | 6,6 kB | sim |
| `assets/interpretar-LykQwj5Q.js` | js | 19,1 kB | 8,1 kB | não |
| `assets/src-B1X1KSza.js` | js | 17,3 kB | 7,3 kB | não |
| `assets/MeusRoteiros-ChbrNe4S.js` | js | 15,7 kB | 5,5 kB | sim |
| `assets/vocabularios-Ch94Ab7J.js` | js | 15,5 kB | 6,0 kB | sim |
| `assets/fila-BTKH8yV8.js` | js | 14,4 kB | 6,1 kB | sim |
| `assets/pdf-Kde3p3dL.js` | js | 12,5 kB | 5,6 kB | não |
| `assets/jsx-runtime-0YZlPNH3.js` | js | 12,0 kB | 4,2 kB | sim |
| `assets/ColunaDaPauta-B9Qjgd2X.js` | js | 10,8 kB | 3,8 kB | sim |
| `assets/dist-Dm9mwC-x.js` | js | 10,5 kB | 3,2 kB | não |
| `assets/importar-BdjN8zXC.js` | js | 10,3 kB | 4,5 kB | não |
| 42 pedaços pequenos (JS e CSS < 10 kB) | js | 119,1 kB | 53,0 kB | 23 deles |
| 43 arquivos de fonte (`.woff`/`.woff2`, baixados só os que a tela usa) | fonte | 718,2 kB | (já comprimidas) | só o usado |
| 5 outros (imagens, OCR em `public/ocr`, html…) | outro | 29,0 kB | 6,6 kB | não |
| **Tudo que o `index.html` carrega no início** (JS e CSS) |  | **1.826,6 kB** | **495,1 kB** | 40 arquivos |
| **Todo o JS da build** |  | **10.363,0 kB** | **3.213,6 kB** |  |

## O pacote inicial por dentro

_O relatório de composição não foi gerado (rode sem `SEM_BUILD`)._


## As telas no celular

Build de produção servida por um servidor próprio (gzip como na produção), com os dados fictícios dos e2e. Celular emulado: Pixel 7 (412x839, toque), CPU 4x mais lenta (`Emulation.setCPUThrottlingRate`), rede 4G simulada (`Network.emulateNetworkConditions`: 9 Mbps de descida, 1,5 Mbps de subida, 60 ms de latência). 3 rodadas por tela, cada uma num contexto novo (cache vazio); a tabela traz a mediana. Tempos contados desde o início da navegação.

| Tela | FCP | Até o conteúdo | JS até o conteúdo (gzip) | JS baixado (gzip) | JS descomprimido | Arquivos JS |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Pauta | 1.456 ms | 1.931 ms | 369,3 kB | 609,5 kB | 1.768,6 kB | 55 |
| Produções | 1.344 ms | 1.769 ms | 369,3 kB | 601,0 kB | 1.744,5 kB | 54 |
| Card aberto | 1.332 ms | 3.378 ms | 369,3 kB | 658,1 kB | 1.917,1 kB | 60 |

"JS até o conteúdo" é o que já tinha chegado quando o conteúdo apareceu; "JS baixado" soma o que chega até 2,5 s depois (com as telas que se adiantam no ócio do navegador).

## Antes e depois

O pacote inicial (o que o `index.html` carrega, JS e CSS, gzip): 494,5 kB antes, 495,1 kB agora (só o JS: 359,7 kB).

| Tela | FCP antes | FCP depois | Conteúdo antes | Conteúdo depois | JS antes (gzip) | JS até o conteúdo depois | JS baixado depois |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Pauta | 1.560 ms | 1.456 ms | 2.029 ms | 1.931 ms | 368,8 kB | 369,3 kB | 609,5 kB |
| Produções | 1.484 ms | 1.344 ms | 2.002 ms | 1.769 ms | 368,8 kB | 369,3 kB | 601,0 kB |
| Card aberto | 1.320 ms | 1.332 ms | 3.267 ms | 3.378 ms | 368,8 kB | 369,3 kB | 658,1 kB |

O "conteúdo" de cada tela, o seletor que se espera visível (com tamanho maior que zero):

- **Pauta**: `.pauta-item` (o primeiro item da pauta do dia).
- **Produções**: `.prod-card` (o primeiro cartão do quadro).
- **Card aberto**: `section.card-aberto` (o painel do card), depois de abrir as Produções e tocar no card. O cartão do quadro aparece em 1.853 ms; abrir o card depois leva 548 ms do toque (o dedo descendo) até o painel e 1.031 ms até o card inteiro (as artes lidas).

### Rodadas (para ver a variação)

| Tela | FCP | Conteúdo | JS gzip |
| --- | ---: | ---: | ---: |
| Pauta | 1852 / 1456 / 1404 ms | 2280 / 1931 / 1702 ms | 609,5 kB / 657,7 kB / 600,7 kB |
| Produções | 1300 / 1344 / 1424 ms | 1769 / 1732 / 1877 ms | 609,5 kB / 601,0 kB / 601,0 kB |
| Card aberto | 1304 / 1332 / 1348 ms | 3378 / 3360 / 3555 ms | 658,1 kB / 658,1 kB / 658,1 kB |
