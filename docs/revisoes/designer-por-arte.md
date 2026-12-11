# Revisões do protótipo: designer por arte no card aberto

Esta é a checklist de UI do designer por arte no card aberto (spec #539, protótipo #540, ticket #541), tirada da alternativa A do protótipo, que o usuário aprovou. Ela confere só o que se vê e o que se faz. As regras (quem entra no card, quem pode, o Trello) ficam no verbete **Designer da arte** do `GLOSSARY.md`.

A checklist vai inteira no briefing de cada ticket que mexe no designer por arte. O agente marca cada item antes de subir, e o gestor confere cada um pelas capturas.

## Componentes

- [x] Decisão do usuário (10/12/2026): entra a alternativa A, as bolinhas na própria linha da arte. A alternativa B (`ArtesComPessoas`, as pessoas embaixo do nome) não entra.
- [x] A linha continua sendo a `ArteDaProducao`; as bolinhas da arte vão na opção `pessoas` dela (dentro da linha, não no `extra`, para ficar na coluna do nome), entre o nome e as colunas CPX e IA.
- [x] Peça nova `BolinhasDaArte` (a `ArtesComBolinhas` do protótipo), que lembra as bolinhas do `GenteDoCard`: usa a mesma `Bolinha` e o mesmo limite do `bolinhasDosDesigners` (até 3; com 4 ou mais, 2 e o "+N"). Difere em três pontos: as bolinhas ficam lado a lado, sem sobrepor; a arte sem ninguém mostra o ícone das pessoas (o mesmo da cabeça do card aberto), no lugar do "+" solto (decisão de 11/12/2026: o "+" não diz a ação); e o clique abre o balão de pôr e tirar, não o balão da pessoa.
- [x] O balão de pôr e tirar é o `BalaoDeEscolha` com `varios` e a opção `pessoa` (a bolinha no lugar da caixa de marcar), sem a busca, preso às bolinhas da arte. O "+" dos designers do topo do card usa o mesmo balão e o mesmo comportamento: todos os designers, os do card no fundo tingido, um toque põe ou tira.
- [x] A bolinha que entra e a que sai usam as `Vagas` no eixo x.
- [x] O desfazer de tirar a pessoa do card é a `CaixinhaDoDesfazer`.

## Linha da arte

- [x] Cada arte do card aberto mostra, na própria linha, as bolinhas das pessoas dela, à direita, antes do fogo (CPX) e da IA.
- [x] A arte sem ninguém mostra só o ícone das pessoas para quem pode pôr; para quem só vê, não mostra nada.
- [x] A arte com uma pessoa mostra uma bolinha; com duas ou três, as bolinhas lado a lado; com quatro ou mais, duas bolinhas e o "+N".
- [x] Parado o mouse sobre as bolinhas, a dica dá os nomes das pessoas da arte; sobre o ícone das pessoas, "Pôr designer nesta arte".
- [x] Para quem só vê o card, as bolinhas aparecem sem clique e sem o ícone.
- [x] No celular, a linha é a mesma: as bolinhas entre o nome e o fogo, sem empurrar o fogo e a IA para fora.

## Balão da arte

- [x] O clique nas bolinhas, ou no ícone das pessoas, abre o balão preso a elas; outro clique fecha.
- [x] O título é "Designers da arte", com o nome da arte no canto direito.
- [x] A lista traz primeiro os designers do card e depois os outros designers, cada um destes com a nota "entra no card". A sua linha leva a nota "você".
- [x] Decisão do usuário (10/12/2026): cada linha mostra a bolinha da pessoa (a `Bolinha`, com as iniciais na cor dela, como no `GenteDoCard`) e o nome, com a nota à direita. Sem caixa de marcar: quem está na arte fica no fundo levemente tingido, sem check e sem faixa na borda. Um toque põe ou tira, e o balão continua aberto. O fundo anima na duração dos tokens; com o movimento reduzido, troca direto. Cada opção segue com `aria-pressed` e o teclado de antes.
- [x] O balão não tem busca.
- [x] No celular, o balão cabe na tela, sem vazar pelos lados.

## Bolinhas do card

- [ ] Pôr numa arte alguém que não estava no card põe a pessoa também entre os designers do card, no topo, na hora. (Por enquanto entra no topo quando o servidor responde, não na hora.)
- [x] Tirar a última arte de uma pessoa não a tira dos designers do card.
- [ ] Na lista das artes do card do quadro das Produções, cada arte mostra a bolinha do designer dela, a mesma peça do card aberto, só para ler (sem balão); a arte sem designer próprio fica sem bolinha, como no card aberto para quem só vê (decisão de 11/12/2026).
- [x] O "Tirar da Produção" do balão da pessoa, no topo, tira a pessoa do card e das bolinhas de todas as artes dela.
- [x] Depois de tirar do card, a caixinha diz "Tirou **Nome** do card e de 2 artes" ("de 1 arte" com uma; sem arte, só "do card"), com o Desfazer, que devolve a pessoa ao card e às artes que ela tinha.

## Movimento

- [x] Pôr alguém numa arte abre a vaga da bolinha, e as vizinhas deslizam; tirar fecha a vaga.
- [x] O ícone da arte que ficou sem ninguém entra depois que a última vaga fecha; a primeira bolinha toma o lugar do ícone.
- [x] Com o movimento reduzido, tudo troca direto.
