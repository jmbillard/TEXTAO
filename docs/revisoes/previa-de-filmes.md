# Revisões do protótipo: prévia de filmes

Esta lista confere a tela da prévia de filmes, a partir da revisão do protótipo `ficha-do-filme-real`. O protótipo foi
montado com a grade real de janeiro de 2027 e por isso fica fora do git. Em 15/12/2026, o usuário aprovou a
alternativa C, a de uma fileira por vez. A lista cobre só o que se vê e o que se faz na tela; as regras de funcionamento
ficam no `GLOSSARY.md` (Prévia, Filme, Sessão da Tarde, Identidade própria do filme).

A lista vai inteira no briefing de cada ticket da tela. O agente marca cada item antes de subir, e o gestor confere
cada item pelas capturas.

## Componentes

- [x] A tela usa os componentes da vitrine (`docs/componentes.md`) sempre que o propósito é o mesmo.
- [x] Decisões sobre as peças do protótipo (15/12/2026):
  - O risco à mão em volta do pôster (`Circulo`) sai da prévia, no computador e no celular. No lugar dele entra um
    contorno fino, justo no pôster.
  - O `BalaoDeEscolha` ganha uma opção nova: uma faixa a evitar, com o balão abrindo ao lado dela. A ficha do filme
    usa essa opção. É uma variação da peça, não uma cópia.
  - O botão Enviar é o mesmo do editor de roteiros e passa a receber os textos como opção. A prévia de filmes usa
    "Criar cards"; o editor de roteiros continua como está. (Na implementação: o botão da prévia e o Enviar do editor
    eram peças diferentes. Os textos chegaram a virar uma opção do `ResumoDosCards`, mas só a prévia de filmes usa o
    resumo, e a opção saiu: os textos moram na peça.)
  - O título do card do filme (`Titulo`) deixa de ser editável em toda a prévia.
  - As bolinhas das páginas do topo saíram (15/12/2026): a barra da fileira, no pé, é o indicador de páginas.
  - Peça nova: a barra da fileira (`BarraDaFileira`), com anterior, contador e próxima, fixa no pé da tela.
  - O card da vaga do pôster é uma variação do card do filme (`cartao-filme`), para o pôster que ficou sem filme.
  - F8, resolvido com a alternativa A do protótipo `card-do-filme-pdf` (aprovada em 15/12/2026): o card do filme segue
    a coluna do PDF em todas as larguras. A mudança é no próprio `cartao-filme` (e na vaga do pôster, que é variação
    dele) e no card da sequência do celular, sem peça nova.

## Topo

- [x] A barra do topo é a do app (os caminhos, Filmes com o rabisco, o perfil). A prévia aberta não tem lupa.
- [x] O cabeçalho traz o título da prévia, "+ filme", "Ler página de novo" e "Criar cards". O "Ler página de novo"
  relê só a página da vez, e o nome diz isso. O topo fica igual em toda página: na página com erro de leitura ou que
  ainda não foi lida, o que não vale ali fica desligado, com o motivo na dica. Sem o indicador de páginas
  (as setas ‹ › com as bolinhas), decidido em 15/12/2026: "já temos um em baixo, fixado no rodapé". A barra da fileira
  (Anterior · Próxima) leva a todas as páginas, inclusive a com erro de leitura, e as setas do teclado também trocam de página. A troca de página anima.

## Página do PDF

- [x] O fundo é liso, sem a textura de papel.
- [x] A página aparece nua: sem moldura, sem margem e sem sombra.
- [x] O contorno do pôster tem 2 px, justo e centrado na imagem (no máximo meio pixel de folga em cada lado), com o
  tamanho da imagem e a cor do estado. Não há risco à mão.

## Fileiras (computador e tablet)

Na tela e no código, a fileira de cards da prévia se chama "fileira" (no `GLOSSARY.md`); "fila" é a Fila dos
roteiros.

- [x] Os cards da fileira de cima da página ficam acima dela; os da fileira de baixo (a Sessão da Tarde), abaixo
  dela. Cada card fica alinhado à coluna do seu pôster.
- [x] A tela mostra uma fileira por vez. A barra fixa no pé da tela tem "‹ Anterior", "Página N · em cima" (ou "embaixo")
  com "fileira N/T", e "Próxima ›".
- [x] Trocar de fileira não move os botões da barra: dá para passar todas as fileiras clicando sempre no mesmo ponto.
- [x] A fileira que não tem card é pulada, e o contador conta só as fileiras com card.
- [x] Na última fileira, "Próxima ›" vira "Resumo ›", que abre o resumo, à vista: se o botão "Criar cards" saiu
  da tela, a página rola até o topo antes.
- [x] A fileira da vez fica inteira à vista acima da barra, com os cards e a faixa dela na página. A página rola só o
  necessário. Ao abrir, ao recarregar e numa aba nova (1440 x 900), e com 200% de zoom (720 x 450), a fileira de cima
  já aparece inteira: a conta se refaz enquanto a imagem carrega, até a pessoa mexer na página.
- [x] A outra fileira fica esmaecida por uma faixa que vai de uma borda à outra da página, do topo dos cabeçalhos ao
  pé das legendas. O limite da faixa cai no espaço entre as duas fileiras.
- [x] O título geral da página fica fora da faixa, e nenhum pôster é cortado por ela. Uma página com uma fileira só
  não tem faixa.
- [x] Os cards da fileira esmaecida ficam esmaecidos e não respondem ao clique.
- [x] O card criado e o repetido esmaecem só o pôster; o texto fica com o contraste de sempre (4,5:1 ou mais, no claro
  e no escuro).
- [x] O aviso do desfazer (depois de "Tirar da página") fica acima da barra, sem cobri-la.
- [x] Quando muda a fileira, os cards deslizam até o novo lugar e a nova largura; o card que entra surge aos poucos.
  O deslize é o FLIP do `useDeslize` (o `transform`), sem animar a posição e a largura pelo layout.

## Card do filme

- [x] O card segue a coluna do PDF (F8, alternativa A): a sessão em cima, o pôster na largura do card, o título com
  o ano embaixo e a data no pé. Na fileira de baixo (a Sessão da Tarde), a data vai em cima, como no cabeçalho da
  coluna. A sessão e a data do alto vão em Inter, em caixa-alta pequena: a mono fica para claquete, caminho e código.
- [x] O "INÉDITO" é uma pílula no pé do próprio pôster.
- [x] Os cards de uma fileira têm a mesma altura e continuam alinhados à coluna do pôster, com o deslize e a entrada
  de antes.
- [x] Em 1440, 1280, 1024 e 820 (o card estreito, com 9 colunas), nada vaza nem se corta no meio da linha: o lápis
  não cobre a pílula, a sessão longa quebra em duas linhas, e o título longo quebra e, se precisar, corta com
  reticências numa linha inteira.
- [x] O ano vem entre parênteses, logo depois do título: "SHREK (2001)". Quando o título é cortado, o ano desce para a
  linha da data.
- [x] O título não vira campo: clicar no card ou no lápis abre a ficha no balão. O título não tem sublinhado
  pontilhado.
- [x] Sem marca na quina (15/12/2026, pedido do usuário): nenhum card da prévia leva bolinha ou selo, no computador e no
  celular, nem o "criado" nem o "pronto". O card certo não mostra nada. O card com problema (sem título, sem data,
  sem sessão, repetido que pede escolha, "card não criado") fica destacado inteiro: fundo tingido na
  cor de aviso e o contorno todo nessa cor, nunca só uma borda. O texto do problema continua no card, e o nome do
  estado vai no `aria-label` do card (e no `title`, quando há problema). O filme sem sessão diz "sem sessão" no alto
  do card, no computador e no celular, e a nota embaixo do título não repete.
- [x] Decidido em 15/12/2026 ("Clique abre a ficha"): o clique em qualquer card, com ou sem pergunta ou erro, abre a
  ficha do filme, no computador e no celular; o lápis continua abrindo a ficha. O balão da pergunta saiu. A pergunta
  (qual filme?, ano diferente, qual sessão?, não achado) ou o aviso (sem título, sem data, o card não foi criado) aparece
  dentro da ficha (a `PerguntaDoFilme`). Toda pergunta que o balão resolvia se resolve na ficha; quem acaba de subir da
  Sessão da Tarde abre a ficha com a pergunta. O card de um filme que já foi criado segue sem abrir a ficha.
- [x] Sem lista repetida na ficha (decidido em 15/12/2026): a pergunta que tem campo na ficha é respondida no próprio
  campo, em destaque (fundo tingido e contorno todo na cor de aviso, sem faixa num lado só, com o foco): "qual sessão?"
  na Sessão, já aberta com as sessões; sem título no Título; sem data na Data; "ano diferente" no Ano. O topo só diz o
  que é. "Qual filme?" e "não achado" não têm campo: as opções ficam no topo, e o erro ao criar é só o aviso. As teclas
  1, 2, 3… escolhem onde há lista.
- [x] No celular, as opções da pergunta ficam só no card da sequência: o toque no card abre a ficha sem repetir as
  opções, com o campo correspondente em destaque (sem abrir a lista e sem levar o foco).
- [x] A página do PDF com erro de leitura (sem fileira) é uma parada da barra do pé: Próxima e Anterior param nela
  ("Página N · com erro de leitura", e "sem fileira" no lugar do contador), com o aviso e o "Ler de novo" à vista. O
  aviso não cita o n8n: "Não deu para ler esta página. Vale tentar de novo." O detalhe técnico fica no log.
- [x] O card que já tem card criado mostra o "Abrir o card" em texto, sem bolinha: no alto do pôster, no computador; embaixo,
  no celular.
- [x] Os números dos pôsteres na página do PDF não levam bolinha na quina; o pôster com problema segue com o contorno
  de destaque.

## Pôster sem filme

- [x] O pôster numerado que ficou sem filme na leitura ganha um card na posição dele, com o pôster, "sem título" e a
  data da coluna.
- [x] O clique nesse card abre "Acrescentar filme" com a sessão e a data da coluna já preenchidas.
- [x] A sessão em logotipo (sem texto acima do pôster) vem do filme que a leitura pôs no pôster ou, sem ele, das
  sessões da página que nenhuma coluna usa, na ordem da leitura. Quando não dá para saber, o card diz "sem sessão" e
  a ficha pede a escolha.
- [x] O pôster de um filme tirado da página não ganha esse card; o filme que volta (pelo desfazer) e cujo pôster
  outro filme pegou volta sem pôster.

## Ficha no balão

- [x] No computador e no tablet (1440, 1024 e 820), o balão abre ao lado do filme, sem cobrir o card, o pôster, a
  legenda nem o cabeçalho da coluna. A ficha estreita fica em duas colunas: Sessão e Data lado a lado, o Ano embaixo.
- [x] A ficha para 8 px acima da barra da fileira e rola por dentro quando falta altura (em 820, nada fica por baixo
  da ficha).
- [x] A lista da Sessão abre logo abaixo da pílula, alinhada à esquerda e dentro da ficha: a ficha cresce para caber a
  lista, que não cobre a Data, o card nem sai da ficha. É uma opção do `BalaoDeEscolha` (`dentro`), não uma cópia.
- [x] Com a lista aberta, o Tab sai para o campo seguinte da ficha (e o Shift+Tab volta à pílula) e fecha a lista sem
  escolher; o Esc fecha só a lista e devolve o foco à pílula; o segundo Esc fecha a ficha. O contorno do foco da
  opção fica dentro da lista.
- [x] O campo com foco tem o anel de foco à vista (o do campo em destaque na cor de aviso).
- [x] Fechar a ficha (Esc ou o fechar) devolve o foco ao lápis do card.
- [x] A data não fica vazia: apagada, volta à data lida do PDF (a da coluna) ao sair do campo.
- [x] Decidido em 15/12/2026: o balão pode cobrir os cards vizinhos; só não cobre o próprio filme.
- [x] Na janela estreita e no celular, o balão fica preso ao pé da tela e o título do card continua à vista. A
  rolagem fica dentro do raio.

## Criar cards

- [x] O botão do topo diz "Criar cards", sem o ícone do Trello. Enquanto cria, diz "Criando cards…".
- [x] O resumo diz quantos cards serão criados (por exemplo, "32 cards de filme e 4 da semana da Sessão da Tarde"),
  mostra "nenhum criado ainda" ou "N já criados", e termina no botão "Criar N cards", que conta cards, não filmes.
  A lista da prévia, o resumo, o botão e o celular contam a mesma coisa: cards. A semana da Sessão da Tarde que já
  tem card não entra na conta.
- [x] O topo do resumo conta na mesma unidade do botão: "8 cards prontos · 2 filmes com pergunta".
- [x] Quem fica de fora aparece na lista "Ficam de fora", com o toque que leva ao card. O pôster sem filme entra nela
  ("sem título", "pôster sem filme"), sem contar nos cards. O pé diz "Os filmes com pergunta ficam para o próximo
  Criar cards."
- [x] O aviso do sem data diz só o que é: "sem data · sem ela, o filme fica de fora dos cards". A saída é o campo
  Data, em destaque.
- [x] O card que deu erro ao criar diz "card não criado", no card e no título do aviso da ficha.
- [x] O botão "+ filme" substitui o "+ Acrescentar filme". O balão que ele abre continua com o título
  "Acrescentar filme".
- [x] O andamento da criação: depois do "Criar N cards", a prévia sai de cena e a tela fica só com os cards que vão
  nascer, no desenho do card do quadro, com a capa do pôster, o título com o ano, a sessão e o dia. A semana da
  Sessão da Tarde é um card só. O card que espera esmaece só a capa (o texto fica legível) e passa a inteira quando o servidor o cria; o que dá
  erro diz "O card não foi criado. Vai de novo no próximo Criar cards." (o motivo técnico fica só no `title` e no
  log; não há botão de tentar de novo, o filme continua pronto e vai no próximo Criar cards). No topo, "Criando cards · 3 de 8". No fim, o fecho ("7 cards criados · 1 com
  erro") e o "Voltar para a prévia". Recarregar no meio volta à mesma tela. No celular, uma coluna. A tela não fala do
  Trello. A mesma frase vale para o erro no resumo, no balão da prévia e na sequência do celular. No fim, o foco vai
  ao "Voltar para a prévia".

## Celular

- [x] A sequência continua mostrando um filme por vez, com "Corrigir" e "+ filme". O pé do card (o "Corrigir" e o
  "+ filme") fica preso embaixo enquanto o card rola: no iPhone com as barras do Safari (390 x 664), os dois ficam à
  vista.
- [x] Na ficha do celular, a pílula da Sessão tem 44 px de altura, o alvo do toque.
- [x] O pôster que ficou sem filme é um passo da sequência, como no computador: "sem título", "pôster sem filme", a
  sessão e a data da coluna, e o "+ filme", que abre a ficha com elas e põe o filme naquele pôster.
- [x] A página ampliada mostra inteiros o cabeçalho da coluna (data e sessão), o pôster e a legenda.
- [x] O contorno fica justo no pôster também no celular.
- [x] O card mostra o ano entre parênteses, e o título não é editável.
- [x] O card da sequência tem o mesmo desenho da fileira (F8, alternativa A): a sessão, o pôster no meio, o título com
  o ano embaixo (em Inter 600, como no computador) e a pílula do "INÉDITO" no pôster.
- [x] A tela final termina em "Criar N cards".
- [x] Na lista das prévias, o andamento diz "1 card criado" ou "N cards criados", sem citar o Trello.
