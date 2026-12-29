# Revisões do protótipo: tela Produções

Esta é a checklist de UI da tela Produções (spec #519, tickets #520, #521 e #522), tirada da revisão do protótipo. Ela confere só o que se vê e o que se faz na tela. As regras de funcionamento do app ficam no `GLOSSARY.md` e nas specs.

A checklist vai inteira no briefing de cada ticket da tela. O agente marca cada item antes de subir, e o gestor confere cada um pelas capturas. Quando o usuário mudar uma regra, o item muda no mesmo dia.

## Componentes

- [ ] A tela usa os componentes da vitrine (`docs/componentes.md`) sempre que o propósito é o mesmo.
- [ ] Toda peça que não bate com a vitrine foi aprovada pelo usuário antes de subir. Na aprovação ele decide se o componente existente muda ou se ganha uma variação nova.
- [ ] O que é do Trello (o "Abrir no Trello") usa o logo de verdade do Trello; o ícone de linha do quadro fica para o que não é do Trello, como o layout Kanban (#538).
- [ ] As barras de rolagem (do quadro, das colunas e da Dock) têm a mesma aparência das do resto do app e somem sempre que não há interação.
- [ ] Decisões do usuário sobre as peças do protótipo (10/12/2026):
  - **Mudam a peça do app:** o Kanban das Produções passa a ser o quadro dos conjuntos; o `CardDaTela` das Produções passa a ser o card leve; o `NomeDaClaquete` leva a regra sem A e sem V1; o `ArtesDoCard` abre pela barra das artes, em qualquer etapa; o `GenteDoCard` põe a sua bolinha primeiro e o clique nela tira você do card; a `DivisoriaRecolhivel` perde o fio em todo o app; os `GruposDasProducoes` saem e a Lista passa a ser o quadro em linhas.
  - **Variações de peças que existem:** coluna dos Filmes, coluna com etapas e coluna da etapa (da coluna do Kanban); topo da coluna, com o asterisco do filtro e o ícone da coluna de origem (da `CabecaQueRecolhe`); alça da ordem (da alça do `useArrastar`, uma alça só no app); marca do lugar e vaga de chegada (das `Vagas`); aviso do arrasto (da `BalaoDaDica`, aberto pelo código); pílula do status (da `EtiquetaDoCard`, só cor); pôster com a capa reserva (do `PosterDoFilme`); escolha só com ícone na faixa do celular (do `SeletorComIcones`; os botões laranja do SUBGRUPO saíram com ele da Dock, 12/12/2026); botão quadrado da Dock (da `PilulaDeFiltro`); botão de recolher (do `botao-icone`); linha do card na Lista do celular (densidade do card leve).
  - **Peças novas, entram no catálogo:** Dock (aberta, recolhida e faixa do celular); menu ⋮ da coluna, que substitui o `BotaoDoTamanho` (o botão do tamanho sai); ordenar pela data (ação, dentro do ⋮); barra das artes; ligação dos associados; marca do alvo; ícone das opções de colunas (a marca do PROMeiro em tamanho de ícone pode ir para a `Marca` como opção).
  - **Não entra:** o card aberto simplificado do protótipo; o card abre no `ProducaoAberta`.
  - **Exceção aprovada:** na faixa do celular, os seletores mostram só o ícone, também na opção escolhida.

## Movimento

- [ ] Toda mudança de estado anima, curta e sem enfeite: a coluna inteira e o subgrupo recolhendo e expandindo, a Dock abrindo e fechando, o card mudando de coluna, a coluna que aparece e a que some.
- [ ] Na coluna e na lista, o card que entra abre a vaga, o que sai fecha a vaga, e o que muda de lugar (outra coluna, outra ordem) fecha a vaga de onde saiu e abre a vaga aonde chega. Os vizinhos deslizam, sem salto.
- [ ] Com o movimento reduzido, tudo troca direto.
- [ ] A troca entre Kanban e Lista anima: as colunas e os cards deslizam de onde estavam até o lugar novo, e a coluna cresce até a largura nova; com o movimento reduzido, troca direto (pedido do usuário, 12/12/2026, da auditoria da tela).
- [ ] Ao começar a busca, o topo dos achados abre a vaga dele e o quadro desce junto, sem pular (pedido do usuário, 12/12/2026, da auditoria da tela).

## Topo da coluna

- [ ] A tela não mostra o título "Produções".
- [ ] Entre a barra do topo e o quadro não sobra faixa vazia: o quadro e a Dock começam logo abaixo do topo, no computador e no celular (pedido do usuário, 12/12/2026, da auditoria da tela).
- [ ] Ao rolar a coluna longa, o topo dela (o nome, a contagem, o "+ pedido" e o ⋮) fica preso no alto da tela (pedido do usuário, 12/12/2026, da auditoria da tela).
- [ ] No toque, o "+ pedido", a alça e o ⋮ têm alvo de 44 px, sem mudar o desenho (pedido do usuário, 12/12/2026, da auditoria da tela).
- [ ] A contagem fica ao lado do nome, em cinza e sem parênteses: "Entrada 2".
- [ ] Um clique no nome recolhe os cards da coluna, e outro clique mostra de novo.
- [ ] A Entregue começa recolhida.
- [ ] O asterisco ao lado do nome marca a coluna com um filtro diferente do geral.
- [ ] O topo de cada coluna tem uma alça para arrastar e mudar a ordem; a coluna separada em etapas muda de lugar com as três colunas juntas. Os vizinhos deslizam. A ordem fica guardada por pessoa e vale também na Lista.
- [ ] O topo das colunas fica sempre alinhado com o topo da Dock, também quando a praça está separada em etapas.
- [ ] Na coluna separada nas três etapas, o topo de cada coluna de etapa mostra só o ícone da coluna de origem (o de filme na Filmes, o dos filtros de praça na Praças), sem o nome, antes do título; não há rótulo acima das colunas.
- [ ] A coluna Filmes usa o ícone de filme, e a coluna Praças usa o ícone dos filtros de praça. No filtro de praça da Dock, a Filmes aparece com o ícone de filme no lugar das letras FI.
- [ ] As colunas do quadro têm o mesmo fundo neutro, sem tinta por etapa; a etapa aparece só na bolinha ao lado do nome (decisão do usuário, 11/12/2026). O `e2e:temas` confere.

## Colunas que aparecem

- [ ] A 1440 px, com a Dock aberta, todas as colunas aparecem inteiras, sem rolar de lado: a coluna aperta de 300 até 264 px para caber. Quando nem assim cabem, o quadro rola de lado dentro dele (a página não rola), e a borda do lado que ainda tem coluna esmaece, para avisar que há mais (auditoria do card, 12/12/2026).
- [ ] Coluna sem card não aparece, com ou sem filtro. A exceção são as colunas de etapa (Entrada, Produzindo e Entregue) do conjunto separado em etapas, que aparecem sempre, mesmo vazias, para receber o card arrastado.

## Menu ⋮ da coluna

- [ ] Tem o filtro de atrações da coluna.
- [ ] Com o subgrupo de dia, tem a ordem por data, crescente ou decrescente.
- [ ] Na Produzindo, no design e na edição, no Kanban e na Lista, os cards vão da data mais antiga para a mais nova, com os vencidos na frente. Os dias de mais de uma semana ficam recolhidos numa divisória só, "dias anteriores", que abre com os dias dentro. No menu, essa ordem é a "Crescente" e vem escolhida; a "Decrescente" começa no prazo mais longe. Quem já tinha escolhido uma ordem fica com ela (decisão do usuário, 29/12/2026, #645).
- [ ] Na opção PROMeiro, as praças ficam juntas numa coluna só, com a etiqueta da praça no card; a Filmes fica na coluna dela. O menu ⋮ das duas tem a opção "Separar em etapas automaticamente", ligada de início. Ligada, a coluna fica inteira enquanto todos os cards dela estão na Entrada e se separa sozinha em Entrada, Produzindo e Entregue (as praças misturadas) quando algum card está em Produzindo ou Entregue; volta a uma coluna quando isso deixa de valer. Desligada, fica numa coluna só. A troca anima.
- [ ] Tem o subgrupo da coluna (pedido do usuário, 12/12/2026: "na tela de produções também precisamos migrar os subgrupos para dentro do menu ... das colunas e acrescentar a opção de etapa quando separar em etapas automaticamente não estiver ligado."). Com "Nenhum", a coluna fica numa lista só.
- [ ] O subgrupo do menu ⋮ é uma pílula (a `EscolhaNoBalao`, desde que passou a ter mais de 3 opções com a Atração): o ícone e o nome do escolhido e a setinha, só na largura do que tem, e o balão com cada opção e o ícone dela. Antes era um seletor em segmento, que ocupava só a largura das opções (pedido do usuário, 12/12/2026: "não gosto do espaço enorme vazio").
- [ ] No menu ⋮, o subgrupo e o "Ordenar pela data" ficam lado a lado, cada um com o rótulo pequeno em cima. O "Ordenar pela data" tem a escolhida no fundo tingido do tom de ação, com ícone e nome, a outra só o ícone, com o nome no `title` e no `aria-label`, ocupa só a largura das opções e nada pula na troca. Se o menu for estreito, os dois quebram em duas linhas, sem vazar (pedido do usuário, 12/12/2026: "colocar o ordenar pela data do lado, com o modelo que ficava no Dock").
- [ ] Ao abrir o menu, a seta do "Crescente" já aparece virada para cima, sem virar depois (bug relatado em 12/12/2026). O pulinho do ícone escolhido só acontece quando a escolha muda, nunca ao abrir.
- [ ] Funciona igual no computador e no celular.
- [ ] Pelo teclado, o Enter no ⋮ leva o foco para dentro do menu, o Tab circula só dentro dele e o Esc fecha e devolve o foco ao ⋮; o ⋮ diz que abre um menu (`aria-haspopup`). Vale para todo `BalaoDeEscolha` (pedido do usuário, 12/12/2026, da auditoria da tela).

## Subgrupos

- [ ] Cada coluna tem o seu subgrupo, guardado por pessoa (12/12/2026). Quem já tinha escolhido um subgrupo na Dock continua com ele em todas as colunas, até mudar o de uma delas.
- [ ] As opções são Nenhum (a coluna numa lista só), o Dia, o Status, a Etapa e a Atração. A Etapa só aparece com o "Separar em etapas automaticamente" desligado e agrupa os cards da coluna pela etapa (Entrada, Produzindo e Entregue, nessa ordem, só as que têm card). Ligado o automático, a opção some e a coluna que estava na Etapa volta ao subgrupo padrão (o que valia para a tela toda; de fábrica, o Dia).
- [ ] A Atração agrupa os cards pela atração do card, os grupos de A a Z sem contar acento nem caixa, com o "Sem atração" no fim; o "Ordenar pela data" só muda a ordem dos cards dentro de cada grupo (pedido do usuário, 23/12/2026).
- [ ] Trocar o subgrupo anima: os cards fecham a vaga de onde saem e abrem a vaga aonde chegam, e os vizinhos deslizam.

- [ ] Sem subgrupo, o card se arrasta para qualquer lugar da coluna, e essa ordem fica guardada por pessoa (vale também na Lista). No ⋮, "ordem pela data" (crescente ou decrescente) reordena a coluna por data uma vez e a ordem continua livre: dá para mover os cards de novo em seguida.
- [ ] O subgrupo de dia tem o texto discreto, sem linha, e fica igual em todas as colunas.
- [ ] Um clique recolhe o subgrupo.

## Card

- [ ] No topo, uma pílula alongada só com a cor do status.
- [ ] O nome do status aparece no hover da pílula e no toque longo nela (pedido do usuário, 12/12/2026, da auditoria da tela).
- [ ] A etiqueta da praça aparece no card sempre que a coluna não é só daquela praça; na coluna de uma praça só, ou nas etapas de uma praça só, ela não aparece.
- [ ] A claquete leva o grifo da prioridade.
- [ ] O card prioritário tem o fundo diferente.
- [ ] As artes aparecem numa barra de progresso com a conta "2/3".
- [ ] Um clique (ou toque) na barra de progresso mostra a lista das artes dentro do card, sem abrir o card; outro clique esconde. A lista abre e fecha com animação e não fica guardada: ao recarregar, o card volta fechado.
- [ ] O prazo aparece só quando existe.
- [ ] O ícone separa o prazo da atração, sem pontinho.
- [ ] Sem atração, o card não mostra a linha "sem atração"; o card aberto continua com o "ligar uma atração" (pedido do usuário, 12/12/2026, da auditoria da tela).
- [ ] Na coluna que mistura as etapas (sem "Separar em etapas"), a `BolinhaDeEstado` da etapa fica ao lado da claquete; na coluna de uma etapa só, não aparece (pedido do usuário, 12/12/2026, da auditoria da tela).
- [ ] O "sem card" é um ícone pequeno com a dica, e o pé do card cabe numa linha (pedido do usuário, 12/12/2026, da auditoria da tela).
- [ ] O card sem nada no pé (sem pessoas, sem "+" e sem prazo) não guarda o vão do pé (pedido do usuário, 12/12/2026, da auditoria da tela).
- [ ] No toque, a barra das artes tem alvo de 44 px de altura (pedido do usuário, 12/12/2026, da auditoria da tela).
- [ ] Para o leitor de tela, o card é um botão com o nome "claquete · etapa · prazo", e a dica do Enter, do espaço e das setas vem na descrição (pedido do usuário, 12/12/2026, da auditoria da tela).
- [ ] As pessoas ficam no canto inferior esquerdo, com o "+" para adicionar designer.
- [ ] A sua bolinha é a primeira da fila.
- [ ] Um clique na sua bolinha tira você do card.
- [ ] O "+" do card põe só você e some quando você já está no card. Aparece também no Entregue: ali ele põe você como designer e o card continua no Entregue, sem mudar de etapa nem de arte (decisão de 11/12/2026).
- [ ] O card e a coluna têm uma largura máxima: na tela larga, não esticam.
- [ ] Quando o quadro passa da largura e rola de lado, a borda do lado que ainda tem coluna esmaece, para avisar que há mais (a 1440, com a Dock aberta, a Entregue recolhida) (pedido do usuário, 12/12/2026, da auditoria da tela).

## Card do filme

- [ ] O título usa a fonte dos outros cards, com o ano entre parênteses: "Título (ano)".
- [ ] Mostra as artes, o "+" e as pessoas, como qualquer card.
- [ ] O pôster aparece pequeno, ao lado do título.
- [ ] Enquanto a imagem do pôster carrega, aparece a capa reserva, nunca a imagem quebrada, também na troca para a Lista (pedido do usuário, 12/12/2026, da auditoria da tela).

## Arrastar e abrir

- [ ] Com o mouse, o card arrasta de uma coluna para outra.
- [ ] Com o mouse em cima do card, a tecla espaço abre o card.
- [ ] No toque, segurar por cerca de 400 ms levanta o card, e aí ele arrasta.
- [ ] No toque, um toque rápido abre o card, e deslizar sem segurar rola o quadro.
- [ ] Quando a troca não é permitida, o card volta ao lugar com um aviso.
- [ ] O aviso da troca recusada fica abaixo do card que voltou (acima, se não couber), sem cobrir o card (pedido do usuário, 12/12/2026, da auditoria da tela).
- [ ] A troca feita pelo arrastar mostra o desfazer.
- [ ] O realce da coluna aparece inteiro, sem corte no contorno.
- [ ] A sombra do card aparece inteira, sem corte, também depois de ele mudar de coluna e voltar.
- [ ] Durante o arrasto, o lugar de onde o card saiu fica indicado por uma marca discreta, menor que o card, até ele ser largado; aí a vaga fecha. Com o card sobre outra coluna que o aceita, a vaga de onde saiu fecha, e a marca volta quando ele sai dessa coluna. No toque, o card continua no dedo depois que a vaga de origem fecha (auditoria do card, 12/12/2026).
- [ ] Com o card arrastado sobre uma coluna, abre-se nela uma vaga do tamanho do card, no lugar onde ele vai cair, e os vizinhos deslizam para dar espaço; a vaga acompanha o card enquanto ele se move e fecha quando ele sai da coluna. Na coluna com subgrupo, a vaga abre no subgrupo do card (o do dia dele, por exemplo), que abre se estiver recolhido. Ao largar, o card desce de onde estava no ar até essa vaga, sem passar pelo lugar de onde saiu. Com o movimento reduzido, a vaga aparece direto (auditoria do card, 12/12/2026).
- [ ] O Esc durante o arrasto cancela: o card volta pelo ar ao lugar de onde saiu, e nada muda nem vai ao servidor (nem a etapa, nem a ordem). Soltar depois do Esc não larga o card (auditoria do card, 12/12/2026).
- [ ] Com o card no ar, a dica aberta pelo hover não fica por cima do quadro.
- [ ] Com o card arrastado em cima de uma coluna recolhida, ela abre.
- [ ] Largar na Entregue um card vindo direto da Entrada risca as artes pendentes e, se o card não tinha designer, põe a bolinha de quem arrastou. Se as artes já estavam todas feitas, só muda de coluna.

## Card aberto (auditoria de 12/12/2026)

- [ ] No toque (`pointer: coarse`), o copiar, o lápis e o "+" dos caminhos, o título de cada seção, a bolinha da arte, o "+ descrição", o "+ arte" e o "+ alteração" têm alvo de 44 px, sem mudar o desenho nem a altura das linhas (F8).
- [ ] O aviso de quem ainda não está ligado a um designer diz, para quem administra, "Ligue o seu e-mail a um designer em Configuração · Pessoas", com o link; para os outros, pede a um administrador, sem o "seu" repetido (F9).
- [ ] O número da conta do subgrupo recolhido e o número da arte passam de 4,5:1 em todos os estilos, no claro e no escuro; o `e2e:temas` confere (F11).
- [ ] O card sem atração mostra uma linha, "Ligue uma atração para ver os caminhos", com o botão de ligar e o "digitar à mão", no lugar das três caixas vazias; os campos só aparecem quando pedidos (S6).
- [ ] O "Output" não leva fundo tingido: o destaque é só o peso e o tom de ação do rótulo, porque o rosado lia como erro (S9).

## Card (auditoria de 12/12/2026)

Os achados da auditoria do card (o leve, nas Produções e nas Demandas do Hoje, e o aberto). O `e2e:temas` confere o contraste, o hover, a cor e o foco em todos os estilos, no claro e no escuro; o `e2e:producoes` e o `e2e:quadro-das-producoes` medem os alvos de toque num iPhone 13, pela área de verdade (o `elementFromPoint`, que conta o `::after` e desconta o vizinho por cima).

- [ ] A pílula do topo é só a cor da etiqueta, sem o nome, e passa de 3:1 contra o card em todos os estilos: o tom puxado para a tinta (`color-mix` com 15% de `--tinta`), no Careta a `--tinta3`. O nome fica no hover e no toque longo (S1).
- [ ] A mesma pessoa tem a mesma bolinha nas Produções e no Hoje: a cor vem do e-mail do cadastro dos designers, que o servidor manda nas duas telas (`PessoasNasProducoes`), sem uma segunda conta (F2).
- [ ] No Hoje, o anel de foco do card fica inteiro dentro do grupo, sem corte nas laterais (F3).
- [ ] A campanha do card tem área de clique na altura da linha; no toque, 44 px de altura, sem mudar o desenho (F4).
- [ ] No toque, a sua bolinha (o "sair do card") tem 44 px de área de verdade, acima da bolinha vizinha; a barra das artes já tinha 44 (F5).
- [ ] No card aberto, o número e a gota da complexidade não ficam apagados: o número passa de 4,5:1 e a gota de 3:1, também na arte feita, que vai para a `--tinta3` em vez da opacidade (F6).
- [ ] O número da bolinha de marcar passa de 4,5:1 no claro: o fundo é o destaque puxado 8% para a tinta (F7).
- [ ] No computador, o card leve sobe para a sombra colada no hover; no Retrô e no Cyberpunk, com o contorno de cada estilo (F8).
- [ ] O feito da barra das artes passa de 3:1 contra o trilho e contra o card, parcial (o destaque puxado para a tinta) e cheio (o `--ok` puxado para a tinta; no Careta, a tinta) (F9).
- [ ] No toque, cada alvo do card aberto tem 44 px de área de verdade: o menu da etapa, o "+ descrição", o "+ arte", as bolinhas de marcar, a pessoa da arte (o desenho segue no círculo de 28 px), a complexidade, a IA e o "digitar à mão" (F1).
- [ ] Na linha da Lista do celular, o card sem a conta (o entregue) guarda o lugar dela: as bolinhas ficam na mesma coluna em todas as linhas (S4).

## Cards associados e juntados

- [ ] Para quem vê os associados lado a lado, os cards da mesma claquete ficam um embaixo do outro, com a ligação à vista, e se movem como um bloco: no arrasto, na marca do lugar de origem e nas vagas.
- [ ] Para quem vê os associados separados, cada card arrasta sozinho.
- [ ] Soltar um card em cima de outro só troca de coluna ou de ordem: juntar e associar ficam no card aberto e nas Duplicadas.
- [ ] Juntar fecha a vaga do card que sai, que some do quadro e das contagens, e a contagem de artes do card de destino muda no lugar. O desfazer reabre a vaga.
- [ ] Associar dois cards lado a lado leva o segundo até o primeiro, fechando a vaga antiga e abrindo a nova. Desassociar faz o caminho de volta.

## Dock (computador e celular deitado)

- [ ] Fica à esquerda, só com ícones.
- [ ] Tem as seções LAYOUT (Lista ou Kanban) e FILTROS. O SUBGRUPO saiu da Dock (da aberta, da recolhida e da faixa do celular) e foi para o menu ⋮ de cada coluna (12/12/2026).
- [ ] Não tem seletor de colunas: o quadro é sempre o do PROMeiro (a coluna Filmes e a Praças, com as etapas automáticas), na Dock aberta, na recolhida e na faixa do celular em pé. O layout Trello (uma praça em cada coluna, nas três etapas) saiu a pedido do usuário (11/12/2026); quem o tinha guardado vê o PROMeiro, sem erro.
- [ ] Os filtros das praças acompanham o quadro: ficam ligadas as praças que estão nele; com todas no quadro, todas ligadas.
- [ ] Os seletores não mostram contagem; só os filtros mostram o número de cards.
- [ ] No celular deitado, a Dock fica sempre recolhida.
- [ ] Os filtros ligados (as praças e os demais) aparecem como pílulas pretas, na Dock aberta e na recolhida; na recolhida, sem a contagem dos cards.
- [ ] Quando os filtros não deixam nada à vista, um aviso diz isso no lugar do quadro.
- [ ] Aberta, mostra os nomes, os ícones dos filtros e os separadores.
- [ ] Aberta, não tem título em cima; só o botão de recolher, que não cobre nada da Dock, nem no hover nem com a dica à vista.
- [ ] Recolhida, tem os mesmos separadores entre as seções que a aberta.
- [ ] O topo fica alinhado com o topo das colunas.
- [ ] O anel de foco do "Recolher a Dock" aparece inteiro (pedido do usuário, 12/12/2026, da auditoria da tela).

## Seletores

- [ ] A opção escolhida mostra o ícone e o nome, e as outras só o ícone.
- [ ] Os seletores são retângulos com cantos arredondados.

## Busca

- [ ] A busca sem resultado mostra o `NadaNaBusca` no lugar do quadro, com a Dock ao lado (pedido do usuário, 12/12/2026, da auditoria da tela).

## Lista

- [ ] A Lista rola até o fim, como o quadro.
- [ ] Os grupos da Lista seguem a ordem das colunas do Kanban, e o topo de cada grupo tem a mesma alça para mudar a ordem; a ordem mudada na Lista vale também no Kanban (as três etapas de uma coluna separada se movem juntas). Os vizinhos deslizam.
- [ ] Na Lista, a linha de um card se arrasta de um grupo para outro, com o mesmo efeito de levar o card de uma coluna para outra no Kanban e os mesmos avisos. A linha abre a vaga no grupo de destino, fecha a vaga de onde saiu, e os vizinhos deslizam.
- [ ] A Lista tem os mesmos subgrupos do Kanban (o escolhido no ⋮ de cada grupo, que recolhem igual) e tudo o que a coluna tem: o menu ⋮ do grupo com as mesmas opções (etapas automáticas, ordem, filtros), o "+ pedido", os cards associados e juntados, os filtros da Dock e a etiqueta da praça.
- [ ] No celular, a linha da Lista é mais compacta que o card do Kanban: menos altura, o pôster pequeno ou nenhum, e só o que ajuda a decidir naquela hora. As possibilidades continuam as mesmas (abrir, arrastar, os associados).
- [ ] O título dos grupos usa a fonte do título das colunas.
- [ ] As linhas não repetem a propriedade do agrupamento.

## Faixa do celular em pé

- [ ] Fica no topo do quadro, com as funções da Dock.
- [ ] Fica presa no topo quando o quadro rola.
- [ ] Não há números: nem nos seletores nem nos filtros.
- [ ] Um toque troca a escolha na hora, sem balão.
- [ ] Os filtros ligam e desligam com um toque.

## A escolha de uma Produção (o "Juntar a outro card" e o "Juntar a uma Produção" do + pedido)

- [ ] Cada opção é o card leve, o mesmo do quadro, com a etapa no fim do pé (a bolinha e o nome). O clique em qualquer ponto do card escolhe, também na barra das artes. A escolhida fica no fundo levemente tingido (28/12/2026).
- [ ] A opção mostra os nomes das artes e, quando houver, o redator e a campanha, para distinguir as parecidas.

## O arrasto que não leva

- [ ] Só muda de etapa ou de ordem o card que a pessoa levou, no dedo, na caneta e no mouse, no Kanban e na Lista. Solto a até 10 px de onde subiu, nada muda, mesmo que a tela tenha rolado pela borda (29/12/2026). Só a roda do mouse, girada com o card no ar, tira essa proteção.
- [ ] Ao levantar, o lugar do card fica do tamanho dele: as colunas não andam. A coluna que chega sozinha embaixo do ponteiro parado (o Tempo real) não recebe o card, e o vizinho que entra ou sai sozinho não muda a ordem: vale o lugar que a pessoa levou.
- [ ] A tela só rola sozinha quando o ponteiro está, na direção da borda, a 24 px ou mais de onde o card subiu. O card que subiu já perto da borda tem de chegar a 6 px dela (e andar pelo menos 11 px): um escorregão de 12 ou 16 px não rola. Quem foi e voltou não faz a tela rolar.
- [ ] Na Lista e no celular, a coluna que o card deixou fica da altura que tinha até ele ser solto: a de baixo (a Entregue recolhida) não sai de baixo do ponteiro. A coluna acesa no instante de soltar é onde o card cai.

## Produções da edição

- [ ] É a mesma tela do design (a Dock, o quadro, a Lista e o card leve), sem os blocos por praça (pedido do usuário, 28/12/2026).
- [ ] As três etapas ficam sempre à vista, também no dia sem claquete, e o "+ pedido" fica na Entrada; o menu ⋮ não tem o "Separar em etapas automaticamente".
- [ ] Na Produzindo, os vencidos ficam na frente, como no design (#645).
- [ ] No card, a bolinha é a do editor; os designers ficam pequenos ao lado, cada nome inteiro na sua linha; com 3 ou mais, o primeiro e o "+N", com os outros na dica.
- [ ] O Produzir fica escrito; o "Entregar →" fica escrito quando cabe na linha de quem está no card (sem lugar, só a seta), e a volta é só a seta, à esquerda dele e antes dele no Tab, com "Voltar para a Entrada" para o leitor de tela. No toque, os botões têm 44 px.
- [ ] O seu card tem o fundo tingido e o fio da cor de destaque em volta, aqui e nas Produções do design (#171); o prioritário que é seu tem o fundo da prioridade e o mesmo fio.
- [ ] Na Lista do celular, a segunda linha do card tem a bolinha e o nome do editor, os designers e os botões da etapa.
- [ ] Depois de um botão da etapa, o foco vai ao card seguinte da coluna (ou ao anterior; sem nenhum, ao nome da coluna).
- [ ] A coluna aberta sem nenhum card tem a altura da recolhida.
- [ ] Quem vê uma praça só não tem o filtro das praças na Dock, o selo da praça no card nem o ícone da praça no topo das colunas.
- [ ] O "+ pedido" abre na praça ligada quando só uma está ligada na Dock e a pessoa pede arte nela.
- [ ] Quem não tem praça no cadastro vê, no lugar do quadro vazio, o que falta e a quem pedir.
- [ ] O layout, os filtros, as praças desligadas, as colunas recolhidas, os subgrupos e a ordem dos cards ficam guardados à parte dos do design.

## Nesta fase

- [ ] Nenhum controle novo: só o que já existe.
- [ ] O filtro de Campanha sai das Produções (decisão de 10/12/2026).
- [ ] O título de cada seção do card aberto (o ícone, o texto e a setinha de Design, Caminhos, Anexos e as outras) na cor de destaque (pedido do usuário em 12/12/2026); a contagem ao lado fica como está. Vale para o card do designer, o do editor, o resumido da Agenda e o Pedido avulso, porque é a mesma `Secao`.
