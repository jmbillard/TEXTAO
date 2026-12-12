# Revisões do protótipo: tela Hoje

Esta é a checklist de UI da tela Hoje, tirada da revisão dos protótipos `hoje-repaginado` (#561) e `hoje-colunas`
(rodada 2). Ela confere só o que se vê e o que se faz na tela. As regras de funcionamento ficam no `GLOSSARY.md` (Hoje,
Demandas, Chegou, Sua semana, Fila) e nas specs.

A checklist vai inteira no briefing de cada ticket da tela. O agente marca cada item antes de subir, e o gestor confere cada um pelas capturas. Por enquanto ela vale para a vista do designer; as outras vistas (editor, redator, produtor do design, produtor da edição, administrador) continuam na mesa de blocos.

## Componentes

- [ ] A tela usa os componentes da vitrine (`docs/componentes.md`) sempre que o propósito é o mesmo.
- [ ] Toda peça que não bate com a vitrine foi aprovada pelo usuário antes de subir.
- [ ] Decisões sobre as peças do protótipo (#561):
  - **Peças novas, no catálogo:** o `GrupoDoHoje` (junta o título com a letra, o grupo só para saber e a caixa do protótipo), o `ArranjoDoHoje`, a `GradeDeCards` e a `DataDaSuaSemana` com a `SuaSemana`.
  - **Variações de peças que existem:** o aviso numa linha é o `AvisoNoHoje` com `curto`; o card das Demandas é o `CardDaTela` na forma `leve`, com a praça e a marca "mudou".
  - **Saem da vista do designer:** o `BlocoDoHoje` dos Meus cards, do Chegou, dos Avisos e da Fila, e o `BlocoDaMinhaEscala` (continuam nas outras vistas, menos a Fila).
- [ ] Decisões sobre as peças do `hoje-colunas` (pedido do usuário em 12/12/2026):
  - O `ArranjoEmColunas` do protótipo é o `ArranjoDoHoje`, trocado: as colunas no lugar da pilha principal e da do lado.
  - A `FilaNaAba` e a `ContaNaAba` são o `CaminhosDoTopo` com o número da Fila: a `Conta` real, sem peça nova. A `FilaNoTitulo` não entra. A `LinhaParaSaber` sai (era só da Fila).
  - A `SemanaComAEquipe` deu lugar à tabela dos 21 dias: a `SuaSemana` monta a `GradeDaEscala` (a grade da `SemanaDaEscala`, separada dela, com a opção `equipe` para o divisor e a `DivisoriaRecolhivel`, e a `pastilhas` para o cabeçalho). Os próximos plantões são os `ProximosPlantoes`, a mesma lista do `BlocoDaMinhaEscala`.
  - A tabela copia a Agenda (pedido do usuário em 12/12/2026, com os prints dela): o cabeçalho dos dias é a `CabecaDoDia` deitada (no celular, a célula do seletor, `empilhada`), sem a `Conta`, e cada dia tem o fundo arredondado da coluna da Agenda (a `GradeDaEscala` com `pastilhas`).
  - O topo da tabela é o `TopoDaAgenda` (com a opção `icone`, sem as abas), com as `SetasDoPeriodo` (as setas da Agenda, tiradas da `Biblioteca`) e a `PilulaDeFiltro` "só folgas e plantões".
  - Os títulos dos grupos são o `TituloDaAgenda` (o ícone e a serifa do "Agenda"), tirado do `TopoDaAgenda`, também na `CabecaQueRecolhe` (a opção `icone`). Os ícones: Demandas `colunas` (o das Produções), Chegou `baixar` e Avisos `comentario` (o da conversa do card).
- [ ] Decisões sobre o cartão de grupo (pedido do usuário em 12/12/2026, o modelo aprovado na Configuração nova, rodada 3):
  - O Chegou e os Avisos são o `GrupoDoHoje` com `corpo="cartao"`: a classe `.cartao-do-grupo`, a mesma regra do `BlocoDoHoje` (`.hoje-bloco`), sem CSS copiado.
  - A seta na ponta é a opção `seta="na-ponta"` da `CabecaQueRecolhe`; o padrão continua `antes`.
  - O título do cartão de grupo é de 24 px (22 px no celular), nos três; o `TituloDaAgenda` da Agenda segue em 30/26 px (pedido do usuário em 12/12/2026).
  - As Demandas entram no mesmo padrão (o `GrupoDoHoje` com `corpo="cards"`, que trocou o `solto`; o `linhas` trocou o `cartao`): os cards como são, dentro do corpo do cartão, o primeiro na mesma linha vertical do título. Os Avisos ganham a seta e recolhem como o Chegou (`recolheDoBloco('avisos')`).

## Cabeça

- [ ] A data do título é um texto-botão: "sexta, 4 de dezembro · 14h–23h" e a setinha. Sem escala, a data aparece sem o turno e sem a setinha, e não abre.
- [ ] A cabeça não mostra o resumo ("3 cards seus · 1 com prazo hoje").

## Fila no topo

- [ ] A Fila sai do corpo do Hoje (em todas as vistas): é um número na aba "Fila" do topo, em todas as telas, só para quem revisa.
- [ ] O número é a `Conta`, na cor de destaque. Com os nomes à vista, ele vai logo depois de "Fila"; só com os ícones (e no celular), no canto do ícone.
- [ ] A frase "N roteiros para revisar · o mais antigo chegou há X" vai na dica da aba, também com os nomes à vista.
- [ ] Com a fila vazia, o número some.

## Sua semana

- [ ] A data abre e fecha a tabela dos 21 dias, na `Dobra`: uma linha por pessoa, uma coluna por dia.
- [ ] Os 21 dias começam ontem: hoje é sempre a segunda coluna, em qualquer dia da semana.
- [ ] O cabeçalho dos dias é a pastilha da Agenda, numa linha só ("SEX 11"), de 32 px, larga, ocupando a coluna; no celular, a célula do seletor da Agenda (o dia da semana em cima do número). Hoje na pastilha tingida, com o fio de destaque.
- [ ] Embaixo de cada pastilha, a coluna do dia no fundo arredondado da Agenda (raio de 12 px, 6 px abaixo da pastilha, 8 px entre as colunas; 4 px no celular); a coluna de hoje tingida, com o fio. As células de turno ficam dentro das colunas, sem fio entre as linhas.
- [ ] O topo é o da Agenda, inteiro: o fio em cima, o ícone do calendário, o título "Escala" em serifa de 24 px (22 no celular), a pílula "só folgas e plantões" com a conta e, à direita, as setas com o período no meio ("11 – 24 de dezembro"), sempre à vista; sem página para passar, a seta fica apagada.
- [ ] A primeira coluna é a pessoa: a `Bolinha` e o nome.
- [ ] A primeira linha é você. Ao abrir, só ela aparece; o divisor (fio forte e "Equipe" com a conta) abre as linhas do resto da equipe, que abrem a vaga delas. Com o movimento reduzido, troca direto.
- [ ] O seu plantão: a borda e as horas na cor de destaque, sobre o fundo tingido, e a palavra "plantão" no computador.
- [ ] A sua folga: a borda tracejada, sem fundo e com o texto apagado. Nas linhas da equipe, a mesma marcação, mais discreta.
- [ ] O filtro "só folgas e plantões": ligado, os outros turnos esvaziam (as férias e as ausências ficam), e a troca anima.
- [ ] Quantos dias por tela sai da largura (a pastilha deitada pede 60 px por coluna): 14 a 1440 px, 7 no tablet e no celular. As setas passam de 7 em 7, com o "voltar para hoje"; a coluna das pessoas fica. Nada rola para o lado a 390 px.
- [ ] Embaixo da tabela, os próximos plantões (com a marca da supervisão), as próximas folgas e, quando há, as férias.
- [ ] O "Escala da equipe" fica no fim e abre a escala da equipe por cima do Hoje.

## Colunas

- [ ] No computador (a partir de 1280 px), três colunas: Demandas | Chegou | Avisos.
- [ ] No tablet (768 a 1279 px), duas colunas: as Demandas e, na outra, os Avisos em cima e o Chegou embaixo.
- [ ] No celular (abaixo de 768 px), uma coluna: Demandas, Chegou, Avisos. Nada rola para o lado a 390 px.
- [ ] Nenhuma coluna estica: cada uma cresce só até o conteúdo dela.
- [ ] As Demandas são os cards leves das Produções, com a praça, empilhados, como são, dentro do corpo de um cartão de grupo, com o título e a setinha de recolher na cabeça dele.
- [ ] As Demandas, o Chegou e os Avisos são cartões de grupo: a superfície do bloco do Hoje (o fio, o raio de 14 px, o fundo do cartão e a sombra), com a cabeça dentro.
- [ ] A cabeça do cartão: o ícone, o título na serifa, na mesma letra nos três (24 px no computador e no tablet, 22 px no celular), e a `Conta`; nos três, a setinha de recolher na ponta direita da linha, não antes do título. Os Avisos recolhem como o Chegou: animado e lembrado por pessoa.
- [ ] O título e o primeiro item começam na mesma linha vertical nos três (a borda esquerda do ícone do título é a da bolinha do item e a do card das Demandas).
- [ ] Dentro do cartão, os itens são linhas separadas pelo fio, sem caixa dentro de caixa. O Chegou leva o Produzir em cada linha.
- [ ] O card das Demandas não tem o Entregar; marcar as artes, copiar a saída e entregar ficam no card aberto.
- [ ] O Produzir leva o card do Chegou para as Demandas: a vaga dele fecha no Chegou e abre nas Demandas, acima, e os vizinhos deslizam.
- [ ] Os Avisos: cada um numa linha, cortado no fim, com o ×. Sem avisos, o cartão fecha a vaga, e no tablet o Chegou sobe sem pular.
- [ ] Os títulos no esquema da Agenda: o ícone à esquerda e a serifa do "Agenda", com a `Conta` ao lado (a mesma das cabeças das Produções) e a setinha na ponta; na mesma altura no computador, no tablet e no celular, com o mesmo intervalo entre os grupos e as colunas e o mesmo recuo por dentro.

## Decisões

- Demandas em cima, Chegou embaixo (pedido do usuário em 11/12/2026). Trocada pelas colunas em 12/12/2026.
- Hoje do designer em colunas (pedido do usuário em 12/12/2026, protótipo `hoje-colunas`, rodada 2): 3, 2 ou 1 coluna (no tablet, a variante 2, com os Avisos em cima do Chegou); a Fila sai do corpo e vira o número na aba do topo; a Sua semana com as bolinhas da equipe, o plantão e a folga em destaque e o resumo; e, de volta, os próximos plantões, as próximas folgas e as férias.
- Sua semana em tabela (pedidos do usuário em 12/12/2026): os 21 dias numa tabela, a pessoa com a bolinha na primeira coluna, a sua linha separada e a equipe recolhida de início; com paginação. O cabeçalho dos dias e o topo são os da Agenda, com o filtro "só folgas e plantões". Hoje é sempre a segunda coluna. Os títulos de Demandas, Chegou e Avisos seguem o esquema da Agenda (o ícone e a serifa).
- A tabela da escala igual à Agenda (retorno do usuário em 12/12/2026, com os prints da Agenda): a mesma barra, a pastilha do dia numa linha, a coluna de cada dia no fundo arredondado e hoje tingido. Com a pastilha deitada, a 1440 px cabem 14 dias (os 21 em páginas de 7 em 7) e no tablet 7.
- O Chegou e os Avisos no cartão de grupo (pedido do usuário em 12/12/2026: "pode atualizar o hoje do designer com esse modelo também no chegou e avisos", o modelo da Configuração nova, rodada 3): a cabeça dentro do cartão, a seta na ponta e os itens em linhas com o fio. As Demandas ficam como estavam. (Depois, no mesmo dia, as Demandas entraram no cartão de grupo e os Avisos passaram a recolher; veja as decisões acima.)
