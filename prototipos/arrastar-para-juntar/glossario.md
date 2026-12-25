# Proposta para o verbete "Juntar" (#608), rodada 4

Onde entra: no `GLOSSARY.md`, no verbete **Associar e juntar cards**. São três trocas; o resto do verbete fica igual.

## 1. A abertura do verbete

Sai:

> Duas ações, no **card aberto** do card novo e nas **Duplicadas**:

Entra:

> Duas ações, no **card aberto** do card novo e nas **Duplicadas**; o Juntar abre também pelo arrasto, nas Produções:

## 2. A última frase do item Associar

Sai:

> Soltar um card em cima de outro não junta nem associa.

Entra:

> Soltar um card em cima de outro só muda a coluna e a ordem: não junta nem associa. O que abre o Juntar é parar o card
> 2 s sobre o outro, e o Juntar ainda pede a confirmação.

## 3. O item Juntar inteiro

- **Juntar** (só na mesma praça): fica um card só. Abre de três lugares: o card aberto do card novo, as **Duplicadas**
  e o arrasto nas Produções. No arrasto, a pessoa para o card arrastado sobre o **meio** de outro card: os cards ficam no
  lugar e, depois de 2 s, a confirmação abre. Solto no meio antes dos 2 s, o card cai naquela coluna, logo embaixo do
  outro, sem juntar (decisão do usuário, 23/12/2026). As bordas de cima e de baixo do card mudam a ordem, como sempre.
  Sobre um card de outra praça, os 2 s mostram o aviso "Só junta cards da mesma praça." e, ao soltar, nada muda (decisão
  do usuário, 22/12/2026). O arrasto junta no computador e no tablet (decisão do usuário, 23/12/2026); no celular (até
  600 px), o arrasto não junta: lá, o Juntar é pelo card aberto (decisão do usuário, 18/12/2026).
  Fica o **card de baixo**, aquele sobre o qual o outro foi parado; a confirmação tem o **inverter**, que troca o card que
  fica pelo que sai. Na confirmação, a pessoa escolhe **por parte**:
  - as listas (artes, alterações, anexos e designers) juntam, ou ficam só as de um dos cards; o padrão é juntar;
  - os campos (nome e claquete, atração, prazo, descrição e roteiro) vêm de um card só. O padrão é o card que fica; o
    campo vazio nele e preenchido no que sai vem do que sai. A pessoa pode trocar.
  A mesma arte nos dois cards, pelo nome, conta uma vez. Entregue num deles e por fazer no outro, fica entregue, seja
  qual for o card que fica (decisão do usuário, 23/12/2026). A arte entregue que não fica no card aparece riscada na
  coluna dela, e o botão de juntar diz quantas saem ("1 arte entregue sai do card"); a renomeada continua no card e não
  conta. As escolhas valem igual nos três lugares, e a regra no servidor é uma só.
  Depois de juntar, as artes que ficam entram nas **Artes do card** que fica (com quem fez e o estado), a linha do tempo
  registra, e o card que sai é arquivado no Trello com um comentário apontando para o que fica. No PROMeiro, a Produção
  do card que sai é **apagada**, não arquivada, para não contar duas vezes nos dados da produção (decisão do usuário,
  09/12/2026); o desfazer (60 s) a devolve, como no Apagar.

_Evitar_ continua: merge, mesclar, fundir.

## Para a implementação

- "Arte entregue" e "arte feita" são a mesma coisa no card (a marcada, `feita`). O verbete usa "entregue", como a
  confirmação.
- O servidor de hoje (`plano`, em `servidor/juntar-cards.mjs`) guarda o estado da arte do card que fica. A regra da arte
  entregue num dos dois muda na implementação.
