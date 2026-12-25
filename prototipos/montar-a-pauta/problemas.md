# Montar a pauta: os problemas da tela de hoje

As capturas de hoje ficam em `hoje/`, com nomes inventados. As da proposta ficam em `cenas/`. "Conserto" é o que o protótipo já mostra.

## Seletor de dias e cabeçalho

| # | Problema | Captura | Conserto |
| --- | --- | --- | --- |
| 1 | As abas dos dias são abas de pasta, com linha embaixo. Nenhuma outra tela usa isso. | `rascunho-A-1440-claro` | Saíram. Entraram as pastilhas da semana, com o período e as setas da Pauta e da Agenda. |
| 2 | O dia, o "amanhã" e o estado aparecem na linha de baixo do título e outra vez na aba. | `rascunho-A-1440-claro` | O dia fica só na pastilha, com a bolinha do estado. A palavra aparece uma vez, junto dos botões, com "guardado" ou "gravando" em cinza ao lado. |
| 3 | "rascunho" sai em letra maior e laranja no meio da linha. | `rascunho-A-1440-claro` | Uma bolinha e a palavra no tamanho do texto. |
| 4 | O rascunho tem bolinha verde no cabeçalho e laranja na aba. | `rascunho-A-1440-claro` | Uma cor por estado nos dois lugares: laranja para rascunho, verde para publicado, marrom para alterado. |
| 5 | "Pauta da edição" fica solto, mais baixo que o título e misturado com os botões do dia. | `rascunho-A-1440-claro` | Fica na linha do título, na ponta direita. É o lugar do "Montar a pauta" na Pauta nova. |
| 6 | "Colar da planilha" e "Conferir e publicar" ficam em cima dos dias, longe do dia que mudam. | `rascunho-A-1440-claro` | Foram para a barra do dia, embaixo das pastilhas. |
| 7 | A tela pula ao trocar de dia ou de semana: o cabeçalho muda de altura, "voltar para hoje" empurra as abas e o conteúdo some enquanto lê. | `vazio-A-1440-claro` e `duas-A-1440-claro` | O título, as setas e as pastilhas não mudam de lugar. O dia de antes fica esmaecido até o novo chegar. |
| 8 | No celular, as abas ficam cortadas dos dois lados e os botões ocupam duas linhas. | `rascunho-A-390-claro` | Os sete dias cabem na largura: o dia em cima e o número com a bolinha embaixo. |
| 9 | "só a coordenação vê": o glossário manda evitar "coordenação". | `rascunho-A-1440-claro` | Está na dica do estado: "só quem monta a pauta vê". |

## Avisos em cima do dia

| # | Problema | Captura | Conserto |
| --- | --- | --- | --- |
| 10 | "Ainda não chegou foto da planilha…" aparece em quase todo dia e cita o n8n. | `publicado-A-1440-claro` | A faixa da comparação só aparece quando há uma foto. |
| 11 | O recado do dia ocupa uma caixa grande mesmo vazio, com o canto de puxar à vista. | `vazio-A-1440-claro` | Vazio, é o "+ recado". Escrito, é um aviso de uma linha que cresce com o texto. |
| 12 | A faixa da publicação repete o estado, escreve "0 pendências ficaram" e joga o histórico para a segunda linha. | `alterado-A-1440-claro` | Um clique no estado abre o balão com as publicações e o Desfazer. |
| 13 | A linha de quem mais está no dia aumenta o cabeçalho e empurra a tela. | `duas-A-1440-claro` | Fica na barra do dia, ao lado do estado. |
| 14 | O dia vazio repete a data em "ainda vazio" e lista o que não há para repetir. | `vazio-A-1440-claro` | Ficou a pergunta com as opções que funcionam. |

## Coluna da esquerda

| # | Problema | Captura | Conserto |
| --- | --- | --- | --- |
| 15 | "Das Produções" vem primeiro e esconde "Para distribuir", "Sem escala", "Ausentes" e "De fora" abaixo da dobra. | `rascunho-A-1440-claro` | "Para distribuir" vem primeiro. Depois vêm Em produção, Sem escala, Ausentes e De fora. |
| 16 | "Para distribuir" mostra menos que "Das Produções", e a ação do grupo fica embaixo da lista. | `rascunho-A-1440-claro` | Os cinco grupos usam a caixa, o rótulo com a conta e o card de hoje. "Para distribuir" traz a etapa, as praças e o "no Trello", e o "Distribuir" fica na linha do rótulo. |
| 17 | A coluna termina num corte reto no meio de um card. | `rascunho-A-1440-claro` | O corte esmaece e mostra que há mais para rolar. |
| 18 | As claquetes das Produções aparecem sem o código das versões. | `rascunho-A-1440-claro` | O nome traz o código, como em "Mais Voce 26/12 (AH)". |
| 19 | "2 de fora" tem o número antes do nome. Os outros grupos têm depois. | `muitos-A-1440-claro` | "De fora" e o número. |

## Turnos e posições

| # | Problema | Captura | Conserto |
| --- | --- | --- | --- |
| 20 | A grade tem quatro colunas em toda largura. A 1024, os nomes quebram em pedaços. | `rascunho-A-1440-claro` | Uma grade só para o dia, com as mesmas colunas em todos os turnos: quatro a partir de 1440, três a 1280, duas a 1024, uma a 768 e a 390. Uma claquete por linha, na largura toda da posição. O turno com um editor deixa o resto da linha vazio, para as colunas baterem. |
| 21 | O nome, a ilha, o horário e a duração ocupam quatro linhas à esquerda, sem ícone. | `rascunho-A-1440-claro` | A pílula da pessoa, a ilha embaixo e o horário sozinho à direita, com o relógio. O "+ aviso" fica embaixo das claquetes, à esquerda, onde o aviso aparece; a lixeira, na outra ponta dessa linha, só na posição sob o mouse. Quem só escala tem a lixeira na linha da ilha. A duração e o "vira o dia" ficam na dica e, com o toque no horário, num balão embaixo dele. |
| 22 | O turno mostra o horário e "N posições". | `rascunho-A-1440-claro` | Só o nome e o número de claquetes, o mesmo da Pauta. O horário do turno aparece ao criar a posição: na dica do "+ posição" e no aviso ao arrastar uma pessoa. |
| 23 | Embaixo de cada claquete, a atração e a data repetem o nome. | `rascunho-A-1440-claro` | Foi para a dica; o dia da semana também está no menu "Mover para…". "sem data" continua à vista. |
| 24 | A claquete distribuída é texto solto. Nada diz que ela se arrasta. | `rascunho-A-1440-claro` | Um card com a alça, igual ao da coluna. As infos ficam dentro dele. |
| 25 | A info e o aviso compridos são cortados. | `comprida-A-1440-claro` | O campo cresce com o texto e ocupa a largura do card. O "grava OBS: …" saiu: o texto já muda para o padrão ao sair do campo. |
| 26 | A posição vazia tem duas linhas tracejadas seguidas. | `rascunho-A-1440-claro` | Um lugar tracejado, "sem claquete". |
| 27 | No celular, "+ posição" cai para a segunda linha. | `rascunho-A-390-claro` | Fica na linha do turno. |
| 32 | A info e o aviso só se apagam com Backspace no campo vazio. No toque, nada diz isso. | `rascunho-A-1440-claro` | Um "×" na ponta de cada um, com Desfazer. O que fica vazio some ao sair do campo. |
| 33 | O rodapé com os atalhos do teclado ocupa duas linhas. | `rascunho-A-1440-claro` | Saiu. Os atalhos continuam, e a dica de cada campo diz o dele. No toque não há dica. |

### Altura dos turnos

Do topo da Madrugada ao pé da Noite, em px, com os dados do print, com 14 posições e com textos compridos. A 768 e a 390, com o toque ligado.

| Largura | Print: hoje | Print: proposta | 14 posições: hoje | 14 posições: proposta | Compridos: hoje | Compridos: proposta |
| --- | --- | --- | --- | --- | --- | --- |
| 1920 | 1007 | 740 | 1366 | 1092 | 598 | 516 |
| 1440 | 993 | 775 | 1584 | 1164 | 584 | 588 |
| 1024 | 1041 | 954 | 1736 | 1498 | 633 | 516 |
| 768 | 1656 | 1590 | 2760 | 2726 | 700 | 790 |
| 390 | 2327 | 1590 | 4356 | 2924 | 1022 | 826 |

A 768 os textos compridos perdem para hoje porque a coluna fica ao lado dos turnos, e não em cima. A página inteira termina antes nas três cenas. A 1440 eles ficam 4 px mais altos: a coluna tem 241 px, e os nomes compridos quebram.

O x das colunas, igual em todos os turnos: a pessoa, a claquete e o "+ aviso" começam em 353, 618,5, 884 e 1149,5 a 1440; 473, 798,5, 1124 e 1449,5 a 1920; 353 e 676 a 1024. O horário termina na borda direita da claquete.

## Conferir e publicada

| # | Problema | Captura | Conserto |
| --- | --- | --- | --- |
| 28 | A volta fica em cima do título, com uma seta diferente da usada no Montar. | `conferir-A-1440-claro` | No mesmo lugar e com a mesma peça das outras telas. |
| 29 | Sem pendência, a tela diz três vezes que está certo: "Para olhar · 0", "nada para olhar!" e "tudo conferido". | `conferir-A-1440-claro` | Uma frase, junto do botão de publicar. |
| 30 | Os números grandes ocupam uma faixa e dizem "demandas", termo que o glossário evita. | `conferir-A-1440-claro` | Uma linha: "3 claquetes, 2 posições, 2 editores". |
| 31 | A tela publicada tem "publicada!" em verde, três caixas de números e turnos com "ninguém". | `publicada-A-1440-claro` | A linha do estado e os turnos que têm alguém, nos cartões da Pauta. |

## Fora do protótipo

- A lista de editores mostra como "livre" quem está ausente no dia. É regra, não desenho, e existe hoje.
- "Demanda sem editor" e "demanda esperando um editor" vêm da regra da conferência. O texto muda na implementação.
- O período usa o mês com 3 letras. O protótipo repete o formato em `novas/SeletorDeDias.tsx`; na implementação, vale a função da branch `claude/periodo-curto`.
- A claquete duplica no app: `src/ui/MontarPauta.tsx`, linha 452, limpa todas as escolhidas numa releitura, mesmo com outra escolha a caminho. `servidor/distribuir.mjs`, linhas 70 a 84, aceita a mesma claquete duas vezes.
- O `BalaoDeEscolha` só abre para baixo e se alinha pela direita. Por isso o balão da pessoa e o do "Pôr em…" cobriam a coluna e saíam pelo pé da janela. O protótipo resolve com `BalaoPreso`: alinhado à esquerda do botão, para cima quando falta espaço. Na implementação, isso vira opção do `BalaoDeEscolha`, e a `EscolhaNoBalao` e o `BalaoDaPessoa` ganham junto.
- A `CampoDaIlha` escreve "ocupada: Nome Sobrenome na manhã" numa linha extra e empurra as claquetes. O protótipo esconde essa linha e escreve "ocupada: Nome" ao lado da ilha, com o texto inteiro na dica.
- A `EscolherDestino` escreve o turno duas vezes em cada linha. No protótipo, a linha é o editor e, à direita, o turno.
