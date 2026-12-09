# Revisões do protótipo: tela Produções

Esta é a lista das decisões que o usuário tomou ao revisar o protótipo da tela Produções, direção B "Dock" (spec #519, tickets #520, #521 e #522). Ela serve duas vezes:

1. O briefing de cada ticket da tela leva esta lista. O agente que implementa confere item por item antes de subir.
2. O gestor confere a entrega contra a lista, pelas capturas. Um item que voltou a falhar é bug da entrega, não detalhe.

Cada item é uma regra que dá para ver na tela. Quando o usuário mudar de ideia, troque o item aqui no mesmo dia e anote a data. Não deixe a regra antiga riscada.

O protótipo fica em `prototipos/producoes-leve/`, fora do git, com dados reais. Nada daqui cita dado real.

## Termos

- **Etapa:** Entrada, Produzindo, Entregue, e também Arquivada. **Status:** as etiquetas da arte, como aguardando material, em aprovação e alteração. Etapa e status não são a mesma coisa.
- **Conjunto:** um jeito salvo de montar as colunas. Tem nome, praças e agrupamento.

## Quadro e colunas

1. As colunas vêm de **conjuntos**. Cada conjunto tem nome, praças e um agrupamento: praça, etapa, designer, filmes ou atração.
2. Os conjuntos prontos são **Trello**, **PROMeiro** e **Pessoas**. O agrupamento por **atração** só aparece para quem cria o próprio conjunto, e os prontos não o usam.
3. **Filmes é uma praça** como as outras, com a sigla **FI**. Ela reúne os filmes do mês que ainda não passaram. Os pedidos das sessões ficam na G5, não na Filmes.
4. A praça Filmes entra em qualquer conjunto, junto das outras praças. No conjunto Pessoas, os cards de filme vão para as colunas dos designers. Os filmes só ficam separados nos conjuntos Trello e PROMeiro.
5. A G5 aparece sempre como **G5**, nunca como "Rede". A palavra "REDE" que chega na entrada continua sendo lida como G5.
6. INTER virou **IN**.
7. O nome "Produções" não aparece escrito na tela.
8. A contagem fica ao lado do nome da coluna, **sem parênteses** e em cinza: "Entrada 2".
9. Um clique no nome da coluna recolhe e mostra os cards dela, em qualquer coluna. O "esconder os entregues" não existe mais.
10. A Entregue começa recolhida.
11. Os **subgrupos** são o **dia** e o **status**. O subgrupo de atração não existe.
12. O subgrupo de dia é discreto: sem linha, sem peso, igual em todas as colunas. Ele recolhe com um clique.
13. A data que aparece na Produzindo é a data em que o card entrou em produção.
14. O menu **⋮** de cada coluna traz o filtro de atrações. Nos filmes, ele filtra pelas sessões.
15. A **ordem** por data, crescente ou decrescente, fica só no menu ⋮ da coluna, só quando o subgrupo de dia está ativo, e vale só para aquela coluna. Ela não aparece na Dock nem na faixa do celular, e não existe ordem geral da tela.
16. O asterisco ao lado do nome da coluna marca que a coluna tem um filtro diferente do geral. A ordem não acende o asterisco.

## Card

17. A claquete ganha o grifo da prioridade.
18. As artes aparecem como barra de progresso com a conta "2/3", sem a palavra "artes".
19. O prazo só aparece quando existe.
20. O status aparece numa pílula alongada só de cor, no topo do card.
21. As pessoas ficam no canto inferior esquerdo, com o "+" para adicionar designer. Em qualquer card em que você esteja, a sua bolinha é a primeira da fila.
22. Clicar na sua bolinha tira você do card.
23. Não há pontinho separando o prazo ou a data da atração, porque o ícone já separa.
24. O fundo diferente do card marca a prioridade, além do grifo no título.
25. O card do filme usa a mesma fonte do título dos outros cards, com o ano entre parênteses: "Título (ano)".
26. O card do filme não é exceção. Ele tem artes, o "+" e pessoas. As artes padrão do filme são o serviço básico (HOJE, AMANHÃ e o dia da semana) mais o título.
27. O pôster aparece só pequeno, como miniatura ao lado do título. Não há opção de pôster grande nem de pôster no fundo.
28. Nunca aparecem "A" nem "V1". Valem as regras do `CLAUDE.md`.
29. Nenhum card leva "unha", nem check verde.

## Arrastar e abrir

30. O card arrasta de uma coluna para outra. Com o mouse em cima, a tecla espaço abre o card.
31. No toque, a pessoa toca e segura. Depois de cerca de 400 ms o card levanta e então arrasta. O toque rápido abre o card, e deslizar sem segurar rola o quadro.
32. Ao arrastar para outra **etapa**, valem as passagens que o app já permite. A passagem proibida volta com um aviso. A troca mostra o desfazer.
33. Ao arrastar da Entrada para a Produzindo um card sem ninguém, quem arrastou entra nele.
34. Ao arrastar para outra **praça**, a praça do card muda quando ele veio do upload na Fila ou do Trello. O card que veio de um Roteiro escrito no PROMeiro tem a praça travada depois da aprovação, então volta com o aviso.
35. Ao arrastar para outra **atração**, nas colunas por atração, a atração do card muda.
36. Entre colunas de designers diferentes, o card não solta (#363).

## Dock: computador e celular deitado

37. A Dock fica à esquerda, só com ícones. Ela tem três seções: **LAYOUT** (Lista ou Kanban), **COLUNAS** (os conjuntos) e **FILTROS** (as praças entram aqui).
38. As contagens ficam embaixo dos ícones.
39. A Dock aberta mostra os nomes, os ícones dos filtros e os separadores. O topo dela fica alinhado com o topo das colunas.
40. O lápis de editar fica em cima do seletor de colunas, depois do texto. Só a Dock aberta do computador edita.
41. Não há filtro de campanhas.
42. Nos seletores, a opção não escolhida mostra só o ícone e a escolhida mostra o ícone e o nome. Os seletores são retângulos com cantos arredondados.
43. A Lista continua existindo, e a troca entre Lista e Kanban fica na Dock. Na Lista, o título dos grupos usa a fonte do título das colunas, e as linhas não repetem a propriedade do agrupamento.

## Celular em pé

44. Não há gaveta. No topo do quadro fica uma faixa horizontal compacta com as mesmas funções da Dock. Ela fica presa ao rolar, e as contagens ficam embaixo dos ícones.
45. O celular não tem balão. O toque troca na hora: numa escolha de duas opções, cada ícone fica no trilho, e numa de três ou mais, o toque passa para a próxima. Os filtros ligam e desligam com o toque.
46. No celular não há lápis nem editor de conjuntos. O menu ⋮ das colunas existe e funciona como no computador.

## Fase atual

47. Nesta fase, não entra nenhum controle novo. Use só o que já existe.
