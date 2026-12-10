# Revisões do protótipo: tela Produções

Esta é a checklist de UI da tela Produções (spec #519, tickets #520, #521 e #522), tirada da revisão do protótipo. Ela confere só o que se vê e o que se faz na tela. As regras de funcionamento do app ficam no `GLOSSARY.md` e nas specs.

A checklist vai inteira no briefing de cada ticket da tela. O agente marca cada item antes de subir, e o gestor confere cada um pelas capturas. Quando o usuário mudar uma regra, o item muda no mesmo dia.

## Componentes

- [ ] A tela usa os componentes da vitrine (`docs/componentes.md`) sempre que o propósito é o mesmo.
- [ ] Toda peça que não bate com a vitrine foi aprovada pelo usuário antes de subir. Na aprovação ele decide se o componente existente muda ou se ganha uma variação nova.
- [ ] O que é do Trello (a opção de colunas Trello e o "Abrir no Trello") usa o logo de verdade do Trello; o ícone de linha do quadro fica para o que não é do Trello, como o layout Kanban (#538).
- [ ] As barras de rolagem (do quadro, das colunas, da Dock e do editor) têm a mesma aparência das do resto do app e somem sempre que não há interação.

## Movimento

- [ ] Toda mudança de estado anima, curta e sem enfeite: a coluna inteira e o subgrupo recolhendo e expandindo, a Dock abrindo e fechando, o card mudando de coluna, a coluna que aparece e a que some.
- [ ] Na coluna e na lista, o card que entra abre a vaga, o que sai fecha a vaga, e o que muda de lugar (outra coluna, outra ordem) fecha a vaga de onde saiu e abre a vaga aonde chega. Os vizinhos deslizam, sem salto.
- [ ] Com o movimento reduzido, tudo troca direto.

## Topo da coluna

- [ ] A tela não mostra o título "Produções".
- [ ] A contagem fica ao lado do nome, em cinza e sem parênteses: "Entrada 2".
- [ ] Um clique no nome recolhe os cards da coluna, e outro clique mostra de novo.
- [ ] A Entregue começa recolhida.
- [ ] O asterisco ao lado do nome marca a coluna com um filtro diferente do geral.
- [ ] O topo de cada coluna tem uma alça para arrastar e mudar a ordem: a coluna de um designer, de uma praça ou de uma atração, e o grupo das três etapas de uma praça, que muda de lugar inteiro. Os vizinhos deslizam, e a ordem nova é a mesma do editor das colunas.
- [ ] O topo das colunas fica sempre alinhado com o topo da Dock, também quando a praça está separada em etapas.
- [ ] Na praça separada nas três etapas, as duas letras da praça ficam dentro do topo de cada coluna, antes do título com o ícone; não há rótulo da praça acima das colunas.

## Colunas por atração ou designer

- [ ] Coluna sem card não aparece, em qualquer agrupar e com ou sem filtro. A exceção são as colunas de etapa (Entrada, Produzindo e Entregue), que aparecem sempre, mesmo vazias, para receber o card arrastado.
- [ ] Todo agrupar tem a coluna dos cards que não têm aquela propriedade ("Sem designer", "Sem atração", "Sem praça"), e ela segue a mesma regra: some quando fica vazia.
- [ ] Pôr no card uma atração ou um designer sem coluna faz a coluna aparecer na hora.

## Menu ⋮ da coluna

- [ ] Tem o filtro de atrações da coluna.
- [ ] Com o subgrupo de dia, tem a ordem por data, crescente ou decrescente.
- [ ] Funciona igual no computador e no celular.

## Subgrupos

- [ ] O subgrupo de dia tem o texto discreto, sem linha, e fica igual em todas as colunas.
- [ ] Um clique recolhe o subgrupo.

## Card

- [ ] No topo, uma pílula alongada só com a cor do status.
- [ ] A etiqueta da praça aparece no card sempre que a coluna não é só daquela praça (por designer, por atração, etapas com praças juntas, Trello); na coluna de uma praça só, ou nas etapas de uma praça só, ela não aparece.
- [ ] A claquete leva o grifo da prioridade.
- [ ] O card prioritário tem o fundo diferente.
- [ ] As artes aparecem numa barra de progresso com a conta "2/3".
- [ ] Um clique (ou toque) na barra de progresso mostra a lista das artes dentro do card, sem abrir o card; outro clique esconde. A lista abre e fecha com animação e não fica guardada: ao recarregar, o card volta fechado.
- [ ] O prazo aparece só quando existe.
- [ ] O ícone separa o prazo da atração, sem pontinho.
- [ ] As pessoas ficam no canto inferior esquerdo, com o "+" para adicionar designer.
- [ ] A sua bolinha é a primeira da fila.
- [ ] Um clique na sua bolinha tira você do card.
- [ ] O card e a coluna têm uma largura máxima: na tela larga, não esticam.

## Card do filme

- [ ] O título usa a fonte dos outros cards, com o ano entre parênteses: "Título (ano)".
- [ ] Mostra as artes, o "+" e as pessoas, como qualquer card.
- [ ] O pôster aparece pequeno, ao lado do título.

## Arrastar e abrir

- [ ] Com o mouse, o card arrasta de uma coluna para outra.
- [ ] Com o mouse em cima do card, a tecla espaço abre o card.
- [ ] No toque, segurar por cerca de 400 ms levanta o card, e aí ele arrasta.
- [ ] No toque, um toque rápido abre o card, e deslizar sem segurar rola o quadro.
- [ ] Quando a troca não é permitida, o card volta ao lugar com um aviso.
- [ ] A troca feita pelo arrastar mostra o desfazer.
- [ ] O realce da coluna aparece inteiro, sem corte no contorno.
- [ ] A sombra do card aparece inteira, sem corte, também depois de ele mudar de coluna e voltar.
- [ ] Durante o arrasto, o lugar de onde o card saiu fica indicado por uma marca discreta, menor que o card, até ele ser largado; aí a vaga fecha.
- [ ] Com o card arrastado sobre uma coluna, abre-se nela uma vaga do tamanho do card, no lugar onde ele vai cair, e os vizinhos deslizam para dar espaço; a vaga acompanha o card enquanto ele se move. Ao largar, o card ocupa essa vaga.
- [ ] Com o card arrastado em cima de uma coluna recolhida, ela abre.
- [ ] Largar na Entregue um card vindo direto da Entrada risca as artes pendentes e, se o card não tinha designer, põe a bolinha de quem arrastou. Se as artes já estavam todas feitas, só muda de coluna.

## Cards associados e juntados

- [ ] Para quem vê os associados lado a lado, os cards da mesma claquete ficam um embaixo do outro, com a ligação à vista, e se movem como um bloco: no arrasto, na marca do lugar de origem e nas vagas.
- [ ] Para quem vê os associados separados, cada card arrasta sozinho.
- [ ] Soltar um card em cima de outro só troca de coluna ou de ordem: juntar e associar ficam no card aberto e nas Duplicadas.
- [ ] Juntar fecha a vaga do card que sai, que some do quadro e das contagens, e a contagem de artes do card de destino muda no lugar. O desfazer reabre a vaga.
- [ ] Associar dois cards lado a lado leva o segundo até o primeiro, fechando a vaga antiga e abrindo a nova. Desassociar faz o caminho de volta.

## Dock (computador e celular deitado)

- [ ] Fica à esquerda, só com ícones.
- [ ] Tem as seções LAYOUT (Lista ou Kanban), COLUNAS e FILTROS.
- [ ] Na seção COLUNAS, todas as opções (Trello, PROMeiro, Designers e as que a pessoa cria no editor) são botões no estilo laranja, sem seletor. Um toque num deles escolhe essa opção; a opção recém-criada aparece ali na hora.
- [ ] A opção de colunas por designer se chama "Designers".
- [ ] A seção SUBGRUPO usa os mesmos botões no estilo laranja das colunas.
- [ ] Os filtros das praças acompanham as colunas escolhidas: ficam ligadas as praças que estão no layout; com todas no layout, todas ligadas.
- [ ] As contagens ficam embaixo dos ícones, menos nos filtros.
- [ ] Os filtros ligados (as praças e os demais) aparecem como pílulas pretas, na Dock aberta e na recolhida; na recolhida, sem a contagem dos cards.
- [ ] Quando os filtros não deixam nada à vista, um aviso diz isso no lugar do quadro.
- [ ] Aberta, mostra os nomes, os ícones dos filtros e os separadores.
- [ ] Aberta, não tem título em cima; só o botão de recolher, que não cobre nada da Dock, nem no hover nem com a dica à vista.
- [ ] Recolhida, tem os mesmos separadores entre as seções que a aberta.
- [ ] O topo fica alinhado com o topo das colunas.
- [ ] O lápis de editar fica em cima do seletor de colunas, depois do texto.
- [ ] Só a Dock aberta do computador edita.

## Editor das colunas

- [ ] Na opção PROMeiro, cada praça (a Filmes também) fica numa coluna só enquanto todos os cards dela estão na Entrada; quando algum card da praça está em Produzindo ou Entregue, ela se separa sozinha nas três colunas de etapa, e volta a uma coluna quando isso deixa de valer. A troca anima.
- [ ] Trello e PROMeiro aparecem marcadas como opções fixas, que não se editam, e ocupam bem menos espaço que as editáveis. O editor não mexe nelas; com uma delas escolhida, o que muda são os filtros, na Dock.
- [ ] A "opção nova" fica no topo, fechada, e só abre depois de clicar no controle que cria a opção.
- [ ] Só a parte da edição rola: o cabeçalho fica fixo e o botão de fechar fica sempre à vista.
- [ ] Incluir um conjunto abre a vaga dele, e remover fecha a vaga; os vizinhos deslizam.
- [ ] Cada coluna, ou grupo de colunas (as etapas Entrada, Produzindo e Entregue de uma praça), tem uma alça para arrastar e mudar a ordem; os vizinhos deslizam.
- [ ] O "Agrupar por" tem só três opções: praça, designer e atração. Não tem Filmes (é agrupar por praça e escolher a praça Filmes) nem Etapa (é o "Separar em etapas").
- [ ] Todo conjunto, qualquer que seja o agrupar, tem a linha ETAPAS com um seletor de três opções:
  - "Juntas": uma coluna por praça (ou designer, ou atração), com as etapas misturadas;
  - "Separadas": três colunas, Entrada, Produzindo e Entregue, com todos os cards do conjunto juntos (G5, RJ e SP dão as três colunas com os cards das três praças);
  - "Separadas por praça" (ou designer, ou atração): três grupos, Entrada, Produzindo e Entregue, e dentro de cada um uma coluna por praça; a alça move o grupo da etapa inteiro.
- [ ] Para ver as etapas de cada praça, a pessoa cria um conjunto por praça, com as etapas "Separadas".
- [ ] O nome da opção de colunas (as que a pessoa cria e a Designers) pode ser mudado no editor; Trello e PROMeiro não.
- [ ] Cada coluna listada em COLUNAS, no conjunto, pode ganhar um nome; o quadro mostra esse nome no topo da coluna.

## Seletores

- [ ] A opção escolhida mostra o ícone e o nome, e as outras só o ícone.
- [ ] Os seletores são retângulos com cantos arredondados.

## Lista

- [ ] O título dos grupos usa a fonte do título das colunas.
- [ ] As linhas não repetem a propriedade do agrupamento.

## Faixa do celular em pé

- [ ] Fica no topo do quadro, com as funções da Dock.
- [ ] Fica presa no topo quando o quadro rola.
- [ ] As contagens ficam embaixo dos ícones.
- [ ] Um toque troca a escolha na hora, sem balão.
- [ ] Numa escolha de três ou mais opções, o toque passa para a próxima.
- [ ] Os filtros ligam e desligam com um toque.

## Nesta fase

- [ ] Nenhum controle novo: só o que já existe.
