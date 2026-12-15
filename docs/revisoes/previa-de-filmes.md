# Revisões do protótipo: prévia de filmes

Esta lista confere a tela da prévia de filmes, a partir da revisão do protótipo `ficha-do-filme-real`. O protótipo foi
montado com a grade real de janeiro de 2027 e por isso fica fora do git. Em 15/12/2026, o usuário aprovou a
alternativa C, a de uma fila por vez. A lista cobre só o que se vê e o que se faz na tela; as regras de funcionamento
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
    eram peças diferentes; os textos viraram a opção `rotulos` do `ResumoDoEnvio`, com o `CRIAR_CARDS`.)
  - O título do card do filme (`Titulo`) deixa de ser editável em toda a prévia.
  - As bolinhas das páginas da prévia mudam na própria peça: a da página atual fica grande, as outras pequenas, e
    nenhuma tem anel em volta.
  - Peça nova: a barra da fila, com anterior, contador e próxima, fixa no pé da tela.
  - O card da vaga do pôster é uma variação do card do filme (`cartao-filme`), para o pôster que ficou sem filme.

## Topo

- [x] A barra do topo é a do app (os caminhos, Filmes com o rabisco, o perfil). A prévia aberta não tem lupa.
- [x] O cabeçalho traz o título da prévia, "+ filme", as bolinhas das páginas, "Ler de novo" e "Criar cards".
- [x] A bolinha da página atual é grande e as outras são pequenas, sem anel. A troca anima.

## Página do PDF

- [x] O fundo é liso, sem a textura de papel.
- [x] A página aparece nua: sem moldura, sem margem e sem sombra.
- [x] O contorno do pôster tem 2 px, justo e centrado na imagem (no máximo meio pixel de folga em cada lado), com o
  tamanho da imagem e a cor do estado. Não há risco à mão.

## Filas (computador e tablet)

- [x] Os cards da fileira de cima da página ficam numa fila acima dela; os da fileira de baixo (a Sessão da Tarde),
  numa fila abaixo dela. Cada card fica alinhado à coluna do seu pôster.
- [x] A tela mostra uma fila por vez. A barra fixa no pé da tela tem "‹ Anterior", "Página N · em cima" (ou "embaixo")
  com "fila N/T", e "Próxima ›".
- [x] Trocar de fila não move os botões da barra: dá para passar todas as filas clicando sempre no mesmo ponto.
- [x] A fila que não tem card é pulada, e o contador conta só as filas com card.
- [x] Na última fila, "Próxima ›" vira "Resumo ›", que abre o resumo.
- [x] A fila da vez fica inteira à vista acima da barra, com os cards e a faixa dela na página. A página rola só o
  necessário.
- [x] A outra fileira fica esmaecida por uma faixa que vai de uma borda à outra da página, do topo dos cabeçalhos ao
  pé das legendas. O limite da faixa cai no espaço entre as duas fileiras.
- [x] O título geral da página fica fora da faixa, e nenhum pôster é cortado por ela. Uma página com uma fileira só
  não tem faixa.
- [x] Os cards da fila esmaecida ficam esmaecidos e não respondem ao clique.

## Card do filme

- [x] Todo card mostra a miniatura do pôster, inclusive os da fila de cima (com 8 colunas).
- [x] O ano vem entre parênteses, logo depois do título: "SHREK (2001)". Quando o título é cortado, o ano desce para a
  linha da data.
- [x] A linha de baixo traz só a data e o "inédito".
- [x] O título não vira campo: clicar no card ou no lápis abre a ficha no balão. O título não tem sublinhado
  pontilhado.
- [x] O card que já tem card criado mostra a bolinha vazada do card (a `BolinhaDeEstado` "card"), sem o selo azul do
  Trello. O clique na bolinha abre o card; no celular, o "Abrir o card" fica embaixo, em texto, sem o ícone.

## Pôster sem filme

- [x] O pôster numerado que ficou sem filme na leitura ganha um card na posição dele, com a miniatura do pôster,
  "sem título" e a data da coluna.
- [x] O clique nesse card abre "Acrescentar filme" com a sessão e a data da coluna já preenchidas.

## Ficha no balão

- [x] No computador e no tablet (1440, 1024 e 820), o balão abre ao lado do filme, sem cobrir o card, o pôster, a
  legenda nem o cabeçalho da coluna.
- [x] Na janela estreita e no celular, o balão fica preso ao pé da tela e o título do card continua à vista. A
  rolagem fica dentro do raio.

## Criar cards

- [x] O botão do topo diz "Criar cards", sem o ícone do Trello. Enquanto cria, diz "Criando cards…".
- [x] O resumo diz quantos cards serão criados (por exemplo, "32 cards de filme e 4 da semana da Sessão da Tarde"),
  mostra "nenhum criado ainda" ou "N já criados", e termina no botão "Criar N cards", que conta cards, não filmes.
- [x] Quem fica de fora aparece com "ficam para a próxima vez que criar os cards".
- [x] O botão "+ filme" substitui o "+ Acrescentar filme". O balão que ele abre continua com o título
  "Acrescentar filme".
- [x] O andamento da criação: depois do "Criar N cards", a prévia sai de cena e a tela fica só com os cards que vão
  nascer, no desenho do card do quadro, com a capa do pôster, o título com o ano, a sessão e o dia. A semana da
  Sessão da Tarde é um card só. O card que espera fica esmaecido e passa a inteiro quando o servidor o cria; o que dá
  erro mostra o motivo no próprio card. No topo, "Criando cards · 3 de 8". No fim, o fecho ("7 cards criados · 1 com
  erro") e o "Voltar para a prévia". Recarregar no meio volta à mesma tela. No celular, uma coluna. A tela não fala do
  Trello; só o motivo do erro, que vem do servidor, pode citá-lo.

## Celular

- [x] A sequência continua mostrando um filme por vez, com "Corrigir" e "+ filme".
- [x] A página ampliada mostra inteiros o cabeçalho da coluna (data e sessão), o pôster e a legenda.
- [x] O contorno fica justo no pôster também no celular.
- [x] O card mostra o ano entre parênteses, e o título não é editável.
- [x] A tela final termina em "Criar N cards".
