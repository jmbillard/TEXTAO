# Capturas do Juntar pelo arrasto (#608)

Do código em `ab3cd458` da `claude/608-juntar-no-arrasto`. Tudo fictício. O nome diz a largura, o tema e o estado; `retro-` é
o estilo Retrô, `lista-` a Lista, `tablet-` o dedo, `computador-` e `celular-` o card aberto (3) e as Duplicadas (6), e
`prototipo-` o protótipo aprovado, para comparar. Os anexos de teste são imagens de um pixel, por isso a miniatura cinza.

Os itens são os de `docs/revisoes/arrastar-para-juntar.md`, na ordem de cada seção. Onde está escrito "e2e", quem prova é o
`e2e:arrastar-para-juntar`: a captura parada não mostra o movimento.

## Componentes

| Item | O que prova |
| --- | --- |
| 1 a 5: a tabela e as peças do card aberto | `1440-claro-04`, `1440-escuro-04`, `prototipo-1440-04` |
| 6: a dica curta com as teclas em ícone | `1440-claro-04`, `docs/componentes/ConfirmacaoNoLugar-*.png` |
| 7: Shift + Enter em qualquer lugar da janela | e2e (`asEscolhas`) |
| 8: o balão da pessoa por cima | `1440-claro-11`, `390-claro-11` |
| 9: a cor da pessoa | `1440-claro-01` ao lado de `1440-claro-04` |
| 10: o sinal `JuntarNoArrasto` | `1440-claro-01`, `lista-claro-01` |

## Arrasto

| Item | O que prova |
| --- | --- |
| 1: ao levantar, nenhum card anda | `1440-claro-02`, e2e (`noMouse`) |
| 2: no meio, nenhum card sai do lugar | `1440-claro-01`, `lista-claro-01`, e2e (`noMouse`) |
| 3 e 4: a etiqueta, o contorno e a conta | `1440-claro-01` (embaixo, no mouse), `tablet-claro-01` (em cima, no dedo) |
| 5 e 6: os 2 s, o Esc e soltar antes | e2e (`noMouse`) |
| 7: o laranja do "cai aqui" e o cinza do lugar | `1440-claro-01`, `1440-escuro-01` |
| 8: a vaga na borda | `1440-claro-03`, `lista-claro-03` |
| 9 a 11: vale o card embaixo do ponteiro, com a página rolada e a vaga aberta | e2e (`noMouse`) e um roteiro avulso, no Kanban e na Lista |
| 12: outra praça | `1440-claro-02`, `1440-escuro-02` |
| 13 e 14: rolar recomeça a conta; o movimento reduzido | roteiro avulso, no Kanban e na Lista |
| 15: o tablet junta, o celular não | `tablet-claro-01`, `tablet-claro-04`, e2e (`noDedo`) |

## Confirmação do Juntar

| Item | O que prova |
| --- | --- |
| 1 a 5, 7, 8 e 10: os textos, os ícones e as peças | `1440-claro-04`, `1024-claro-04`, `768-claro-04`, `390-claro-04` |
| 6: a lista se edita ali | `1440-claro-09a`, `1440-claro-09b`; no toque, `390-claro-09-editando-no-toque` |
| 9: o rodapé das outras janelas | `rodape-ao-lado-do-recriar-e-do-arquivo`, `1440-claro-06`, `390-claro-06`, `768-claro-07` |
| 11: o × à vista com a tabela rolada | `1366-claro-05`, `390-claro-05`; as outras janelas em `docs/componentes/Dialogo*.png` |
| 12 e 17: o campo preenchido e o inverter | `1440-claro-04` ao lado de `1440-claro-07` |
| 13: "nenhum anexo" | `1440-claro-04` |
| 14 e 15: "entregues" e a arte que sai | `1440-claro-06`, `1440-claro-07` |
| 16: entregue num card e por fazer no outro (DOMINGO) | `1440-claro-04`, `1440-claro-06` |
| 18: só a tabela rola, com o cabeçalho preso | `1366-claro-05`, `1024-claro-05`, `1366-escuro-05` |
| 19: sem a permissão do prazo | `1440-claro-13` |
| 20: o Tab e as setas | e2e (`asEscolhas`) |

Fora da lista: o card que mudou com a janela aberta (`1440-claro-12`) e a caixinha de desfazer (`1440-claro-08`).
