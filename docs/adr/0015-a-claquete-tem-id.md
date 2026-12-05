# A Claquete tem id; o texto é o nome dela

Decisão do usuário (05/12/2026). A **Claquete** passa a ser uma coisa do PROMeiro com **id próprio**, criado quando ela
nasce, como o Trello faz com o card. O texto (`Chef(Fut)3/11`) vira o **nome da claquete**, uma propriedade. O
roteiro, as letras (A, B…) e a Produção apontam para o id, e o **apelido** mora nele. Este ADR
substitui a chave do apelido do #154 (o apelido guardado pelo texto da claquete no padrão): uma revisão futura não deve
propor a volta da chave pelo texto.

## Contexto

O nome da claquete não tem ano. `Chef(Fut)3/11` de 2026 e a de 2027 têm o mesmo texto. Quase tudo no PROMeiro já procura
pelo texto **perto de uma data**, e a repetição não mistura nada: a leitura da data (7 dias atrás até 92 à frente), o
cruzamento da Pauta com as Produções (as que entraram perto do dia), as **Duplicadas** (só no período) e o
"provavelmente editada" (os 7 dias seguintes). O roteiro e a Produção já tinham id.

A exceção era o apelido: o #154 o tirou do roteiro e o guardou pelo texto da claquete no padrão, para valer em todas as
praças, na claquete sem roteiro e nas linhas da Pauta. Sem data na chave, a claquete do ano seguinte herdaria o apelido
e as versões à mão do ano anterior.

## Decisão

1. **A Claquete tem id.** Nasce com o primeiro roteiro ou a primeira Produção que a tem. O nome da claquete é uma
   propriedade dela; o id não depende do texto. Mostra o nome do roteiro mais novo (o V2 pode corrigir o nome).
2. **Só no PROMeiro.** O id fica no banco do PROMeiro. O Teable e o Trello não mudam e continuam com o nome da claquete
   original.
3. **Uma praça por Claquete.** Cada roteiro e cada card têm uma praça só (a G5 é a praça que cobre todas) (`Chef(Fut) 3/11`, `Chef(Fut) 3/11 SP` e
   `RIO Chef(Fut) 3/11` são três). A Claquete junta o roteiro (todas as versões), as letras da chamada (a B, a C… são a
   mesma Claquete da A: "a chamada vira letra"), as Produções dela e o **apelido** com as versões à mão. Pode ter
   **mais de uma Produção** (mais de um card), sempre da mesma praça: o card novo de uma arte pedida depois (item 8).
4. **Quem entra numa Claquete que já existe:**
   - o roteiro que cai numa Produção que já existe (o V2, o reenvio, a releitura do card) entra na Claquete dela;
   - a letra nova (B, C…) entra na Claquete da letra anterior: o mesmo nome sem a letra, na mesma praça, a Claquete mais
     recente que nasceu até 92 dias antes;
   - fora disso, o roteiro que abre Produção nova nasce numa **Claquete nova, sem apelido**. A do ano seguinte, com o
     mesmo nome, não herda nada.
5. **As praças não se juntam.** A outra praça da mesma chamada (com ou sem roteiro) é outra Claquete, com o
   próprio apelido. Não existe juntar praças.
6. **A Pauta continua pelo texto.** A planilha da edição só traz o nome da claquete: o cruzamento com as Produções segue
   pelo nome, perto do dia, e a linha mostra o apelido da Claquete da Produção que casou. A linha sem Produção mostra o
   nome como veio da planilha, sem apelido.
7. **Sem migração.** Os apelidos que já existem (guardados pelo nome) são descartados: quem quiser dá de novo.

8. **Associar e juntar cards.** O card novo da mesma claquete e praça (criado à mão no Trello, ou o pedido avulso
   que virou Produção nova) se **associa** à mão à Claquete do outro: os dois cards continuam, ligados à mesma
   Claquete, com o mesmo apelido. Ver os cards associados **lado a lado** ou **separados** é preferência de cada
   pessoa, uma chave só para todas as claquetes. Quem quiser um card só **junta**: as artes passam para o outro card e
   o novo é arquivado no Trello. As duas ações ficam no card aberto e nas Duplicadas.

## Consequências

- O apelido não vaza para o ano seguinte, e duas claquetes de mesmo nome em anos diferentes nunca se misturam.
- O apelido dado numa praça não aparece mais nas outras: cada praça tem o seu.
- O "Chamada" ficou de fora como nome porque já está em **letra da chamada** e **versões da chamada**; "peça" e
  "demanda" também, porque já são usados (a arte, a Produção, a peça de interface, a demanda do Montar a pauta).
