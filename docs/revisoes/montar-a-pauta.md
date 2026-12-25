# Revisões do protótipo: Montar a pauta

Esta é a checklist de UI das telas Montar a pauta, Conferir antes de publicar e a pauta publicada, tirada da Proposta do protótipo `montar-a-pauta`, que o usuário aprovou com três mudanças (25/12/2026): os botões na linha do título, o voltar acima do título e o texto "Pauta". Ela confere só o que se vê e o que se faz. As regras (quem pode, a gravação, a troca de dia) ficam no `GLOSSARY.md` e nos testes `e2e:montar-pauta`, `e2e:montar-pauta-juntos` e `e2e:montar-pauta-troca`.

A checklist vai inteira no briefing de cada ticket que mexer no Montar a pauta. O agente marca cada item antes de subir, e o gestor confere cada um pelas capturas.

## Componentes

- [x] O voltar é o `BotaoDeVoltar`, sozinho, à esquerda, acima do título, como na `TelaDaEtapa`, nas três telas.
- [x] A pessoa é a `PessoaNoCard` com a opção `neutra`: a bolinha das iniciais em cinza e o nome curto.
- [x] Dois editores com o mesmo primeiro nome levam a inicial do último nome (opção `xara`).
- [x] A info e o aviso usam o `CampoQueQuebra`.
- [x] O recado e o recado da publicada usam o `CartaoDeAviso`.
- [x] O "+ recado", o "+ posição", o "+ aviso" e o "+ marcar ausência" são o `BotaoDeIncluir`.
- [x] O balão do "Mover para…", o do "Pôr em…" e o da pessoa abrem alinhados à esquerda do botão, e para cima quando falta espaço: é opção do `BalaoDeEscolha`, e não um balão novo.
- [x] Peça nova `SeletorDeDias`: o topo da Agenda com as setas e uma pastilha por dia, com a bolinha do estado.
- [x] Peça nova `EstadoDoDia`: a palavra do estado e o balão das publicações.
- [x] Peça nova `CartaoComFios`: o cartão do turno, da conferência e da publicada, com o título, o número e um fio entre os itens.
- [x] Peça nova `PosicaoDoDia`: uma posição do dia.

## Cabeçalho

- [x] Os botões ficam na linha do título, na ponta direita: "+ recado", o estado, quem mais está no dia, "Colar da planilha" e "Conferir e publicar".
- [x] Embaixo das pastilhas não há linha de botões: vem o dia.
- [x] No tablet e no celular, os botões descem juntos para baixo do título.
- [x] O voltar do Montar diz "Pauta"; o do Conferir e o da publicada dizem "Montar a pauta".
- [x] O estado é uma bolinha e uma palavra do tamanho do texto: "Rascunho" (laranja), "Publicada" (verde) ou "Alterada" (marrom), a mesma cor da pastilha do dia.
- [x] Ao lado do estado, em cinza, "guardado", "gravando" ou "não gravou", no mesmo lugar.
- [x] O clique no estado de um dia já publicado abre o balão com as publicações e o "Desfazer a publicação".
- [x] Quem mais está no dia aparece na linha dos botões, sem empurrar a tela.
- [x] O dia vazio guarda o lugar dos botões: o seletor não sobe nem desce.

## Seletor de dias

- [x] Os dias são sete pastilhas da mesma largura; a escolhida leva o contorno e o fundo laranja claros.
- [x] A data e o estado não se repetem em texto embaixo do título.
- [x] No celular, os sete dias cabem na largura: o dia da semana em cima e o número com a bolinha embaixo.
- [x] O título, as setas e as pastilhas não mudam de lugar ao trocar de dia ou de semana.
- [x] Enquanto o dia pedido não chega, o de antes fica na tela, esmaecido.

## Avisos em cima do dia

- [x] A faixa "Lado a lado com a planilha" só aparece no dia que tem foto.
- [x] Sem recado, há só o "+ recado". Escrito, ele é um aviso de uma linha que cresce com o texto, com o rótulo "Recado do dia" ao lado (no celular, em cima).
- [x] O dia vazio mostra a pergunta e as opções que funcionam, sem o "ainda vazio" e sem a lista do que não há para repetir.

## Coluna do que falta pôr

- [x] A ordem é Para distribuir, Em produção, Sem escala, Ausentes e De fora, com o número depois do nome.
- [x] As claquetes de "Para distribuir" e de "Em produção" são o mesmo card: o nome com o código das versões e, embaixo, a etapa com a bolinha, as praças e o "no Trello".
- [x] O "Distribuir" fica na linha do rótulo do grupo.
- [x] A coluna que continua para baixo termina esmaecendo.

## Turnos e posições

- [x] O turno mostra só o nome e o número de claquetes.
- [x] O "+ posição" fica na linha do turno, também no celular.
- [x] Todos os turnos do dia têm as mesmas colunas: quatro a partir de 1440, três a 1280, duas a 1024, uma a 768 e a 390.
- [x] As bolinhas, os nomes, os horários e os cards começam e terminam nas mesmas verticais em todos os turnos.
- [x] O horário fica sozinho à direita, com o relógio, e termina na borda direita do card da claquete.
- [x] A ilha fica embaixo do nome; a ocupada diz "ocupada: Nome" na mesma linha.
- [x] A claquete é um card com a alça e o "Mover para…"; as infos ficam dentro dele.
- [x] Embaixo da claquete não se repete a atração nem a data; "sem data" continua à vista.
- [x] A info e o aviso compridos aparecem inteiros, e cada um tem o "×" na ponta.
- [x] Apagar uma info, um aviso ou uma posição mostra o "Desfazer".
- [x] A posição sem claquete tem um lugar tracejado só, "sem claquete".
- [x] O "+ aviso" fica embaixo das claquetes, à esquerda; a lixeira fica na outra ponta, na posição sob o mouse (no toque, sempre).
- [x] A tela não tem rodapé com os atalhos do teclado.

## Conferir e publicada

- [x] O dia aparece numa linha de texto: "8 claquetes, 5 posições, 4 editores, 2 avisos".
- [x] A palavra "demanda" não aparece na conferência: a pendência se chama "Claquete sem editor".
- [x] Sem pendência, há uma frase só, "Nada para olhar.", junto do botão de publicar.
- [x] A publicada mostra a linha do estado, "Publicada às…", e só os turnos que têm alguém.
- [x] No celular, os dois botões da publicada ocupam a largura toda.
