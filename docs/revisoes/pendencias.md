# Revisões do protótipo: as Pendências

Esta é a lista de revisões de UI das Pendências, tirada do protótipo `revisao`. Ela confere só o que se vê e o que se
faz na tela. Onde ela e a spec discordam, vale a lista.

Os itens que terminam com (F1) a (F16) vieram da crítica de 17/12/2026, com a saída que o usuário escolheu para cada
achado.

## Decisões do usuário (17/12/2026)

- [x] Primeiro o básico. A lista tem um item por Produção, com o seletor ao lado. Escolheu, gravou. O que for além disso
  entra depois, em cima do básico aprovado.
- [x] A sugestão só vai até onde é certa. Os nomes, as keys e as pastas de hoje são falhos, então o palpite inteiro
  sai errado (os palpites de pasta de ESPORTES eram todos de futebol, que tem pasta própria dentro de esporte, e nenhum
  servia). Num caminho, a sugestão para na pasta da categoria (`…\ESPORTES\`), e em seguida vem um "?" pequeno, que
  mostra que o caminho está incompleto e precisa ser completado.
- [x] A sugestão incompleta não se aceita com um clique. O check só aparece depois que a pessoa completa. Quem vê um
  caminho que parece certo clica, e a tela o levou ao erro. A tela deve levar a pessoa a organizar e pôr o caminho certo.
- [x] Onde não há uma parte certa, não há sugestão. Nas Produções, o seletor de atração vem sem palpite. A sugestão que
  o seletor do card já mostra por conta própria fica como no card.
- [x] Agrupar é escolha de quem usa. A tela não junta itens sozinha. A pessoa marca vários itens, e só então eles se
  condensam num bloco para resolver juntos (aba Produções).

- [x] Cada item numa superfície própria; o fio entre itens vira espaço. Nada de lista numa caixa só. Uma Atração, uma
  Produção, um caso de Duplicadas, um aviso de Manutenção e um passo resolvido são, cada um, um cartão com o visual da
  seção da Configuração (`--papel`, borda `--regua`, raio de 18 px), com espaço sobre a `--mesa` entre eles. O bloco
  das Produções marcadas é outra superfície, separada da lista. O item que sai fecha a vaga, e os vizinhos deslizam.
- [x] Marcar várias Produções junta todas num cartão só, o bloco das marcadas. Dentro dele, um fio separa uma Produção
  da outra, e esse é o único lugar em que o fio entre itens continua. Ao marcar a segunda, os cartões saem da lista e
  entram no bloco com a animação da vaga. Ao desmarcar, cada uma volta a ser um cartão separado na lista.
- [x] A falta que um seletor resolve (acervo, categoria) mostra só a resposta, na pílula que abre o seletor. O lápis
  e a frase do motivo saíram. O palpite firme leva o check na mesma linha, ao lado da resposta. O palpite incerto leva
  o "?" do caminho, sem check.
- [x] Dentro de um item há uma camada só, sem fundo dentro de fundo. As faltas de uma Atração (keys, projeto, output)
  ficam juntas no cartão dela. Dentro do item ainda há fio em três lugares: entre os cards de um caso de Duplicadas,
  entre as linhas de um passo resolvido com vários registros e acima do botão "Tirar a linha repetida".
- [x] O mesmo dado aparece uma vez só por vista. Quando ele se repete, fica o que está no lugar onde a pessoa age. O
  cabeçalho não tem o andamento "0 de N em dia" nem a barra: a contagem fica na bolinha da aba.

## Componentes

- [x] A atração da Produção usa o seletor de atração do card aberto (`SeletorDeAtracao`), com o mesmo botão que o abre
  no card ("ligar uma atração").
- [x] O redator da Produção se escolhe só nas Pendências, com o mesmo botão do card aberto (`ValorDoSeletor`, "escolher
  o redator") e o balão dele (`SeletorFlutuante`), com a lista de nomes da revisão (`ListaDeNomes`). O card aberto
  continua sem seletor de redator (decisão do usuário, 17/12/2026).
- [x] No celular, o seletor do card abre como folha no pé da tela, com o nome da Produção no título, e não cobre o
  item (a opção `tituloNoPe` do `SeletorFlutuante` e do `SeletorDeAtracao`). (F8)
- [x] O "?" do caminho incompleto vem logo depois do texto, dentro do campo (a opção `depois` do `CampoDeCaminho`). (F1)
- [x] O autocompletar do caminho é o do `CampoDeCaminho`, com duas opções novas: `primeiras` (as pastas que vêm no alto
  da lista) e `sugerirNoFoco` (a lista abre quando o campo ganha o foco).
- [x] O bloco das marcadas (`pr-marcadas`) e o círculo de marcar (`pr-circulo`) são peças novas do protótipo. O app
  não tinha marcação por toque longo nem por Ctrl + clique. No app, são as peças genéricas `BlocoDasMarcadas` e
  `CirculoDeMarcar` (com o `useMarcar`), em `marcar.tsx` (#599).
- [x] Apagar um card usa o ícone de lixeira do app (`lixo`) num `botao-icone`, e o desfazer usa a
  `CaixinhaDoDesfazer`. (F2)
- [x] O ícone da aba Produções é o que o app já usa para Produções no seletor de área (`colunas`).

## Topo

- [x] O cabeçalho tem só o título e, ao lado dele, a praça. A frase de quem vê saiu. A contagem de cada lista aparece
  só na bolinha da aba. (F9)
- [x] A praça fica acima das abas e vale para todas. As bolinhas das abas contam a praça escolhida. Nenhuma aba tem
  dropdown de praça dentro dela. (F3)
- [x] As pílulas de filtro ficam embaixo das abas. No celular, elas ficam numa linha só, que rola de lado. (F9)
- [x] As pílulas são só filtros do que falta. Nenhuma aba tem a pílula "desde ontem".
- [x] No fim de uma lista com praça escolhida, quando há itens em outras praças, o botão é "Ver todas as praças". Sem
  nada em praça nenhuma, fica só a frase. O botão que leva a outra aba não tem número. (F4)
- [x] A linha escolhida se marca pelo peso do nome. Ela não ganha fundo. (F10)

## Aba Atrações

- [x] A ficha da atração mostra só o que a linha não mostra. Ela não traz a categoria, que já vem ao lado do nome, nem
  as propriedades que faltam, que já são os campos da linha.
- [x] No projeto e no output, a sugestão para na pasta da categoria (`…\ESPORTES\`), seguida de um "?" pequeno. O
  check de gravar só aparece depois que a pessoa completa o caminho. Sem parte certa, o campo vem vazio. (F1)
- [x] Embaixo do caminho não há frase em nenhum estado (parado, com "?", completo, no computador e no celular). Só
  aparece ali o aviso do caminho recusado, na cor de falta, depois que a pessoa tenta gravar.
- [x] O campo de caminho tem o autocompletar do app (`CampoDeCaminho`), com as pastas dos caminhos de todas as
  atrações. Ao ganhar o foco, o cursor vai para o fim do texto e a lista abre.
- [x] A primeira sugestão depois da pasta da categoria é a pasta com o nome da própria atração, escrita como as pastas
  vizinhas (caixa, acento e o que separa as palavras). Escolhida, o "?" some e o check de gravar aparece.
- [x] A key sem palpite mostra só o campo, sem a linha "sem palpite" embaixo. (F12)
- [x] Sem linha escolhida, não há painel ao lado, e a lista usa a largura toda. Vale também para as Duplicadas, onde o
  caso só abre ao clicar. A ficha não traz a frase do ano. (F13)
- [x] O rótulo de cada campo (keys, projeto, output) vai na fonte do texto e em `--tinta2`. (F16)

## Aba Produções

- [x] As pílulas são "sem atração" e "sem redator". (F7)
- [x] Cada item mostra a claquete, a praça, a entrega e um "Abrir no Trello" discreto. Ao lado, o seletor do que falta.
  Com "sem atração", o seletor é o de atração. Com "sem redator", o de redator.
- [x] O item resolvido sai da lista, e os vizinhos deslizam.
- [x] Marcar não usa caixinha. No celular, o toque longo num cartão começa a seleção e marca esse cartão. Daí em
  diante, o toque simples marca e desmarca. No computador, Ctrl + clique (Cmd no Mac) marca e desmarca, e
  Shift + clique marca o intervalo. Ao passar o mouse, um círculo aparece no cartão, e o clique nele marca. Com algum
  item marcado, o círculo aparece em todos e o clique simples no cartão marca.
- [x] O cartão marcado mostra o círculo preenchido, sem check. Desmarcar o último, o Esc e o "Desmarcar todas"
  encerram a seleção. O clique no seletor, no "Abrir no Trello" e num campo nunca marca.
- [x] No teclado, os círculos são uma parada só do Tab, as setas passam de um ao outro, o Espaço marca e desmarca, e o
  `aria-pressed` do círculo diz o estado. No celular, o círculo tem alvo de 44 px e o lugar dele sempre, como no
  computador: com um item marcado, nenhum cartão sai do lugar, nem de lado.
- [x] Com dois ou mais marcados, eles saem da lista e se juntam num bloco no alto, com "N Produções marcadas", uma
  linha por Produção e um seletor só para cada falta (atração e redator, ou só o do filtro ligado). Nada se junta
  sozinho, e não há sugestão de grupo.
- [x] Desmarcar uma linha do bloco devolve o item à lista. "Desmarcar todas" desfaz o bloco.
- [x] A escolha no seletor do bloco grava em todas as marcadas que têm aquela falta. Elas saem com animação, e o
  Desfazer da caixinha devolve o grupo inteiro, ainda marcado.
- [x] No celular, a caixinha, as linhas do bloco e os botões têm alvos de 44 px, e o seletor do bloco abre como folha
  no pé, com o título "Produções marcadas".
- [x] A lista tem no máximo 860 px de largura. O seletor fica em colunas fixas depois do nome, com a atração sempre na
  primeira e o redator na segunda. (F5)
- [x] Duas Produções com a mesma claquete mostram o código do card ao lado do nome, na lista e nos Resolvidos. (F6)
- [x] A lista vem na ordem da entrega, da mais antiga para a mais nova. As sem data ficam no fim. (F14)
- [x] A aba não tem grupo por key, "Ligar as N", "Cadastrar…" fora do seletor, "não precisa", palpite, check de aceitar,
  ficha que abre, "Também: está num caso de Duplicadas", conferência em lote nem painel de contexto.

## Aba Duplicadas

- [x] Todos os casos ficam numa fila só, sem classificação. Não há pílulas nem etiqueta de certeza ("palpite firme",
  "confira", "sem palpite").
- [x] A linha do caso mostra o título, a praça e a quantidade de cards. (F15)
- [x] O caso só sai da lista pela lixeira, quando sobra um card. Não há botão "Não é duplicada" nem "Os outros ficam".
  Com três cards ou mais, o aviso diz "São N cards. O caso fecha quando sobra um."
- [x] O caso aberto não repete a praça, a certeza nem "caso N de M". No computador, o painel ao lado leva só o título.
- [x] O card só mostra a claquete quando ela difere do título do caso ou da claquete dos outros cards.
- [x] Não há "fica" nem "sai", coluna "sai?", dica nem palpite de qual card sai. Nenhum card vem marcado. (F2)
- [x] Cada card tem uma lixeira, com o título "Apagar o card X". O clique abre embaixo do card a confirmação, que diz
  qual card vai ser apagado e qual fica, e que o card também sai do Trello ("Apaga a Produção X e o card do Trello.").
  A caixinha diz que o card sai do Trello ao fim do Desfazer. Depois de confirmar, o card sai com animação, e a caixinha oferece Desfazer.
  (F2)
- [x] A tabela dos cards não tem borda nem raio, só o fio entre os cards. O aviso é um texto na cor de falta, sem
  fundo. A confirmação do apagar não tem caixa própria. (F10)
- [x] O bloco das artes se chama "Artes de cada card". Os nomes das artes vão na cor do texto, e o "não tem" fica mais
  apagado. (F11)

## Aba Resolvidos

- [x] A frase de cima diz quantos registros foram mexidos. O número de passos fica só na bolinha da aba.

## Segunda crítica: simplificar (17/12/2026)

Os 22 achados da segunda crítica, com a escolha do usuário. Onde uma linha daqui contradiz uma linha de cima, vale a
daqui.

- [x] F1. Gravar um item só passa o foco ao seguinte. Nada abre sem a pessoa clicar, e a lista não muda de largura.
- [x] F2. Parado, o campo de caminho mostra só o fim (`…\ESPORTES\ ?`), com o caminho inteiro no `title`. Com o foco,
  mostra o caminho inteiro, com o cursor no fim. O que se grava não muda. O corte não depende de servidor: qualquer
  raiz vira reticências (há projetos também num servidor de SP).
- [x] F3. A decisão voltou em 17/12, depois da implementação: a aba escolhida fica laranja, com o número na bolinha
  laranja e o número branco; as outras ficam em `--tinta2`, com o número numa bolinha monocromática. Toda aba com número
  leva a bolinha. Isso vale para toda `AbaDaLista` (a opção `escolhida` da `Conta`) e para o número da Fila no topo.
- [x] F4. A aba sem nada fica só com o ícone, sem o zero. O número aparece quando há o que fazer, ou o que desfazer
  nos Resolvidos.
- [x] F5. A linha do caso de Duplicadas só diz a quantidade quando passa de 2 ("3 cards").
- [x] F6. O aviso "São 3 cards. O caso fecha quando sobra um." saiu.
- [x] F7. As artes aparecem uma vez. A coluna "artes" saiu da tabela. O bloco "Artes de cada card" fica, e só aparece
  quando mais de um card tem arte. Sem o bloco, o próprio card diz "N de M artes entregues". O card sem arte diz "sem
  artes".
- [x] F8. "Ver a linha do tempo" saiu.
- [x] F9. A frase que explica o Enter ao lado dos botões de apagar saiu. A trava do Enter continua.
- [x] F10. O código do card aparece sem a palavra "card" na frente ("ca5e"). A confirmação diz "Apaga o card ca5e e a
  Produção dele. Fica o card 9ddf."
- [x] F11. Todo rótulo vai em sans e `--tinta2` (os cabeçalhos da tabela dos cards, os rótulos da ficha, o tipo do
  aviso). O primeiro cabeçalho da tabela é só "card". Mono fica para claquete, caminho e código.
- [x] F12. Quando a categoria é uma falta, o nome da Atração fica sozinho, sem "sem categoria" ao lado.
- [x] F13. O contexto da Atração abre dentro do cartão também no computador, e o painel ao lado saiu. O bloco só tem
  o que ajuda a decidir: as keys de hoje, as claquetes que chegaram sem achar a atração e as Produções que a key liga.
  Sem nada disso, o nome não abre. Só o caso das Duplicadas, que compara cards, ainda abre ao lado no computador.
- [x] F14. A lista tem a mesma largura máxima (860 px) em todas as abas.
- [x] F15. No computador, o cartão da Produção tem uma linha só: a claquete, a praça, a entrega, o Trello e os
  seletores nas colunas. A claquete longa quebra para a segunda linha.
- [x] F16. Todo caminho, sugerido ou mostrado, passa para o sistema de quem vê (Windows ou Mac) antes de ser cortado. A
  troca é a do app (`caminhoNoSistema`, sobre o `nosDoisSistemas` de `modelo/caminhosDaArte.ts`), sem outro conversor. O
  protótipo usa a detecção do app (`ehMac`) e aceita `sistema=mac` ou `sistema=win` no endereço, para testar o outro.
- [x] F17. As keys com palpite têm o formato do acervo: os chips no campo, o check na mesma linha e nada embaixo. O
  clique no campo edita. O lápis e a frase do motivo saíram.
- [x] F18. A conferência do lote saiu do protótipo: a cena, a tela e o código.
- [x] F19. Nos Resolvidos, a bolinha de cada linha e a frase de cima saíram.
- [x] F20. As pílulas de filtro não levam número.
- [x] F21. A bolinha "Chegou desde ontem" saiu.
- [x] F22. No bloco das marcadas, os seletores ficam nas mesmas colunas dos seletores da lista, na linha do título do
  bloco. No celular, eles vão para o fim do bloco.
