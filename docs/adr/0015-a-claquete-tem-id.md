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
3. **A Claquete nasce numa praça.** Cada roteiro e cada card têm uma praça só (`Chef(Fut) 3/11`, `Chef(Fut) 3/11 SP` e
   `RIO Chef(Fut) 3/11` são três). A Claquete junta o roteiro (todas as versões), as letras da chamada (a B, a C… são a
   mesma Claquete da A: "a chamada vira letra"), a Produção e o **apelido** com as versões à mão.
4. **Quem entra numa Claquete que já existe:**
   - o roteiro que cai numa Produção que já existe (o V2, o reenvio, a releitura do card) entra na Claquete dela;
   - a letra nova (B, C…) entra na Claquete da letra anterior: o mesmo nome sem a letra, na mesma praça, a Claquete mais
     recente que nasceu até 92 dias antes;
   - fora disso, o roteiro que abre Produção nova nasce numa **Claquete nova, sem apelido**. A do ano seguinte, com o
     mesmo nome, não herda nada.
5. **As praças se juntam à mão.** A outra praça da mesma chamada (com ou sem roteiro) nasce na própria Claquete. Para o
   apelido valer nas duas, alguém junta a outra praça na mesma Claquete, no card aberto ("é a mesma claquete de…"); o
   PROMeiro não junta sozinho pelo texto. Juntadas, as praças têm o mesmo apelido; separar de volta é possível.
6. **A Pauta continua pelo texto.** A planilha da edição só traz o nome da claquete: o cruzamento com as Produções segue
   pelo nome, perto do dia, e a linha mostra o apelido da Claquete da Produção que casou. A linha sem Produção mostra o
   nome como veio da planilha, sem apelido.
7. **Os apelidos que já existem** (guardados pelo nome sem a praça, e por isso valendo em todas as praças) vão para a
   Claquete mais recente daquele nome **em cada praça** que entrou até 92 dias depois de o apelido ser dado, juntadas
   numa Claquete só, como se alguém as tivesse juntado à mão. Sem nenhuma, o apelido vai para o log.

## Consequências

- O apelido não vaza para o ano seguinte, e duas claquetes de mesmo nome em anos diferentes nunca se misturam.
- O apelido dado numa praça não aparece mais sozinho nas outras: vale só depois de juntar. Os apelidos de hoje continuam
  valendo nas praças que já têm, pela migração.
- O "Chamada" ficou de fora como nome porque já está em **letra da chamada** e **versões da chamada**; "peça" e
  "demanda" também, porque já são usados (a arte, a Produção, a peça de interface, a demanda do Montar a pauta).
