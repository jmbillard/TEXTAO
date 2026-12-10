# Revisões do protótipo: designer por arte no card aberto

Esta é a checklist de UI do designer por arte no card aberto (spec #539, protótipo #540, ticket #541), tirada da alternativa A do protótipo, que o usuário aprovou. Ela confere só o que se vê e o que se faz. As regras (quem entra no card, quem pode, o Trello) ficam no verbete **Designer da arte** do `GLOSSARY.md`.

A checklist vai inteira no briefing de cada ticket que mexe no designer por arte. O agente marca cada item antes de subir, e o gestor confere cada um pelas capturas.

## Componentes

- [ ] Decisão do usuário (10/12/2026): entra a alternativa A, as bolinhas na própria linha da arte. A alternativa B (`ArtesComPessoas`, as pessoas embaixo do nome) não entra.
- [ ] A linha continua sendo a `ArteDaProducao`; as bolinhas da arte vão no `extra` dela, entre o nome e as colunas CPX e IA.
- [ ] Peça nova `BolinhasDaArte` (a `ArtesComBolinhas` do protótipo), que lembra as bolinhas do `GenteDoCard`: usa a mesma `Bolinha` e o mesmo limite do `bolinhasDosDesigners` (até 3; com 4 ou mais, 2 e o "+N"). Difere em três pontos: as bolinhas ficam lado a lado, sem sobrepor; o "+" é o ícone solto, sem o círculo tracejado; e o clique abre o balão de pôr e tirar, não o balão da pessoa.
- [ ] O balão de pôr e tirar é o `BalaoDeEscolha` com `varios`, sem a busca, preso às bolinhas da arte.
- [ ] A bolinha que entra e a que sai usam as `Vagas` no eixo x.
- [ ] O desfazer de tirar a pessoa do card é a `CaixinhaDoDesfazer`.

## Linha da arte

- [ ] Cada arte do card aberto mostra, na própria linha, as bolinhas das pessoas dela, à direita, antes do fogo (CPX) e da IA.
- [ ] A arte sem ninguém mostra só o "+" para quem pode pôr; para quem só vê, não mostra nada.
- [ ] A arte com uma pessoa mostra uma bolinha; com duas ou três, as bolinhas lado a lado; com quatro ou mais, duas bolinhas e o "+N".
- [ ] Parado o mouse sobre as bolinhas, a dica dá os nomes das pessoas da arte; sobre o "+", "Pôr um designer".
- [ ] Para quem só vê o card, as bolinhas aparecem sem clique e sem o "+".
- [ ] No celular, a linha é a mesma: as bolinhas entre o nome e o fogo, sem empurrar o fogo e a IA para fora.

## Balão da arte

- [ ] O clique nas bolinhas, ou no "+", abre o balão preso a elas; outro clique fecha.
- [ ] O título é "Designers da arte", com o nome da arte no canto direito.
- [ ] A lista traz primeiro os designers do card e depois os outros designers, cada um destes com a nota "entra no card". A sua linha leva a nota "você".
- [ ] Cada pessoa tem a caixa de marcar: as que estão na arte vêm marcadas. Marcar põe a pessoa, desmarcar tira, e o balão continua aberto para marcar outras.
- [ ] O balão não tem busca.
- [ ] No celular, o balão cabe na tela, sem vazar pelos lados.

## Bolinhas do card

- [ ] Pôr numa arte alguém que não estava no card põe a pessoa também entre os designers do card, no topo, na hora.
- [ ] Tirar a última arte de uma pessoa não a tira dos designers do card.
- [ ] O "Tirar da Produção" do balão da pessoa, no topo, tira a pessoa do card e das bolinhas de todas as artes dela.
- [ ] Depois de tirar do card, a caixinha diz "Tirou **Nome** do card e de 2 artes" ("de 1 arte" com uma; sem arte, só "do card"), com o Desfazer, que devolve a pessoa ao card e às artes que ela tinha.

## Movimento

- [ ] Pôr alguém numa arte abre a vaga da bolinha, e as vizinhas deslizam; tirar fecha a vaga.
- [ ] O "+" da arte que ficou sem ninguém entra depois que a última vaga fecha; a primeira bolinha toma o lugar do "+".
- [ ] Com o movimento reduzido, tudo troca direto.
