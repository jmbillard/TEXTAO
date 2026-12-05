# A Claquete tem id; o texto é o nome dela

Decisão do usuário (05/12/2026). A **Claquete** passa a ser uma coisa do PROMeiro com **id próprio**, criado quando ela
nasce, como o Trello faz com o card. O texto (`Chef(Fut)3/11`) vira o **nome da claquete**, uma propriedade. O
roteiro, as letras (A, B…) e as Produções de todas as praças apontam para o id, e o **apelido** mora nele. Este ADR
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
   propriedade dela; o id não depende do texto.
2. **Só no PROMeiro.** O id fica no banco do PROMeiro. O Teable e o Trello não mudam e continuam com o nome da claquete
   original.
3. **O que pertence à Claquete:** o roteiro (todas as versões), as letras da chamada (a B, a C… são a mesma Claquete da
   A: "a chamada vira letra"), as Produções de todas as praças e o **apelido** com as versões à mão.
4. **Quem entra numa Claquete que já existe:**
   - o roteiro que cai numa Produção que já existe (o V2, o reenvio, a releitura do card) entra na Claquete dela;
   - a letra nova (B, C…) entra na Claquete da letra anterior: o mesmo nome sem a letra, a Claquete mais recente na
     janela da data (92 dias);
   - fora disso, o roteiro que abre Produção nova nasce numa **Claquete nova, sem apelido**. A do ano seguinte, com o
     mesmo nome, não herda nada.
5. **Produção sem roteiro** (card feito à mão, uma por praça): cada uma nasce na própria Claquete. Juntar as praças é
   **à mão**, no card aberto ("é a mesma claquete de…"); o PROMeiro não junta sozinho pelo texto.
6. **A Pauta continua pelo texto.** A planilha da edição só traz o nome da claquete: o cruzamento com as Produções segue
   pelo nome, perto do dia, e a linha mostra o apelido da Claquete da Produção que casou.
7. **Os apelidos que já existem** (guardados pelo texto) vão para a Claquete mais recente daquele nome que entrou até
   92 dias depois de o apelido ser dado. Sem nenhuma, o apelido vai para o log.

## Consequências

- O apelido não vaza para o ano seguinte, e duas claquetes de mesmo nome em anos diferentes nunca se misturam.
- Dar o apelido numa praça de Claquete com roteiro vale para todas as praças. Na Produção sem roteiro, só vale para as
  praças juntadas à mão.
- O "Chamada" ficou de fora como nome porque já está em **letra da chamada** e **versões da chamada**; "peça" e
  "demanda" também, porque já são usados (a arte, a Produção, a peça de interface, a demanda do Montar a pauta).
