# Levantamento das baterias e2e (#549)

Levantamento das 96 baterias `e2e:*` do `package.json` e dos arquivos de `tests/e2e/`, com a proposta para elas ficarem mais rápidas e mais firmes sem perder cobertura. Nada foi mudado nas baterias: este documento é a proposta, e os tickets do fim só nascem depois da aprovação.

## Resumo

- **Hoje.** As 96 baterias, uma por vez, levaram 7.588 s (126 min) numa máquina disputada com outros agentes. 33 falham. Como a bateria que falha para no meio, a rodada inteira verde levaria uns 141 min (estimativa na seção "Os tempos").
- **Por que falham.** 26 das 33 falham no caminho até o card das Produções: 12 esperam a lista de antes (`.prod-bloco`), que o quadro do #520 tirou da tela da designer, e 14 acham o card mas não conseguem abri-lo ou não acham a coluna de antes. As outras 7 têm falhas próprias.
- **O claro, o escuro e os estilos.** 71 baterias repetem a conferência no claro e no escuro, 15 também nos 5 estilos, e 84 em mais de um aparelho. Nesta rodada, os contextos no escuro ficaram abertos 2.771 s, somados.
- **Depois.** Com a conferência só no claro e no Clássico, cerca de 85 min uma por vez; com as baterias juntadas e 3 ao mesmo tempo, cerca de 28 min numa máquina livre. O modo visual, com o claro, o escuro, os estilos, os aparelhos e as capturas, fica em cerca de 141 min e roda só nas telas mexidas, quando a mudança é visual.
- **As três maiores economias.** Rodar 3 baterias ao mesmo tempo na rodada completa, como o `e2e:producoes` já faz (de 85 para cerca de 28 min); tirar o escuro e os estilos da conferência (de 141 para 85 min, com o `menus-sem-sombra`, a `configuracao` e o `botoes-de-icone` na frente); e o helper único de chegar à tela, que conserta num lugar só as 26 baterias quebradas pelo caminho e evita a próxima quebra em grupo.
- **O que não economiza.** Subir o servidor e o Vite custa uns 6 s por bateria. Juntar baterias pequenas economiza pouco tempo (uns 3 min ao todo); vale pela manutenção, uma montagem no lugar de várias cópias.

## Como medi

- Cada bateria rodou sozinha, uma depois da outra, com `NODE_PATH=$(npm root -g) npm run -s e2e:<nome>`, no worktree de um agente, no commit `3c95501` (10/12/2026). O limite foi de 15 minutos por bateria; nenhuma chegou nele.
- A máquina tem 4 processadores e 15 GB de memória. Outros agentes rodaram e2e ao mesmo tempo durante quase toda a medida: a carga média ficou entre 3 e 20, e havia de 0 a 7 processos de e2e de outros agentes a cada começo e fim de bateria. Os tempos são, portanto, de uma máquina disputada. Medidos numa máquina livre, devem cair; a proporção entre as baterias vale mais que o número absoluto.
- O contêiner reiniciou no meio da medida. As 57 baterias já medidas ficaram; as outras 39 rodaram depois do reinício, nas mesmas condições.
- Cada bateria usou uma pasta temporária só dela (`TMPDIR`), apagada no fim da rodada, para não tocar nas pastas `promeiro-e2e-*` dos outros agentes.
- Para saber quantas vezes cada bateria abre o navegador, uma pré-carga do Node (`--require`, fora do repositório) anotou cada contexto do Playwright: o tema (`colorScheme`), a largura, se é celular e quanto tempo ficou aberto. Assim deu para medir quanto tempo cada bateria passa no escuro sem mexer nela. A pré-carga não rodou nas duas primeiras (`tour` e `folha-alinhada`).
- Bateria que falha para na primeira conferência errada: o tempo dela é o tempo até a falha, menor que o de uma rodada verde. Para o total de hoje, estimei a rodada verde dessas baterias pelo tamanho do arquivo (veja "Os tempos").

## A tabela

Colunas: o tempo de uma rodada em segundos; o resultado; as telas que visita; o que confere; as capturas que tira (todas só com `CAPTURAS=pasta`, salvo onde diz); as variações que o código repete (tema, aparelho, estilo) e o teto de vezes que uma conferência roda por causa delas; os contextos do navegador que a bateria abriu de fato nesta rodada (quantos no escuro, por aparelho); e como chega à tela e abre o card.

As colunas "Repete em" e "Chega e abre o card" saíram de uma leitura automática do código (os laços de tema e de estilo, as larguras, os aparelhos do Playwright, as funções de abrir), somada aos contextos medidos; podem errar por um aparelho numa bateria que escolhe o tamanho por um nome. "Telas" e "Confere" são o resumo do cabeçalho de cada arquivo.

| Bateria | s | Resultado | Telas | Confere | Capturas | Repete em | Contextos medidos | Chega e abre o card |
| --- | --: | --- | --- | --- | --- | --- | --- | --- |
| `tour` | 53 | passa | Fila | o tour da revisão inteiro, o tour visto no servidor, o recomeço e a vaga da ficha que sai | nenhuma | claro; computador (até 1x) | não anotado | direto no teste |
| `folha-alinhada` | 87 | passa | Roteiros, folha | as bordas da faixa da aprovação alinhadas com a folha e as artes, em várias larguras | 1 no código, só com CAPTURAS | claro; computador, tablet, celular (até 3x) | não anotado | abrir() próprio |
| `texto-no-card` | 53 | falha | Produções, card | o texto do roteiro no card: versões, arte renomeada, marca antiga, sem unha | 1 no código, só com CAPTURAS | claro e escuro; computador, celular (até 4x) | 2 (0 no escuro; 1 computador, 1 celular) | abrir() próprio |
| `texto-pronto` | 41 | falha | Produções, card (editor) | o roteiro grande no card: o servidor manda só a versão nova, a seção recolhida abre rápido | nenhuma | claro; computador (até 1x) | 1 (0 no escuro; 1 computador) | direto no teste |
| `volta-da-revisao` | 70 | falha | Produções, card, revisão | com 750 Produções: a primeira leitura medida, abrir o card, ir à revisão e voltar ao mesmo lugar | nenhuma | claro; computador (até 1x) | 1 (0 no escuro; 1 computador) | direto no teste; espera .prod-bloco (1x) |
| `rolagem-do-card` | 37 | falha | Produções, card | a cabeça do card encolhe e abre quadro a quadro com a roda e o dedo, em 4 aparelhos e 2 visões | nenhuma | claro; computador, tablet, celular (até 3x) | 1 (0 no escuro; 1 computador) | direto no teste |
| `texto-largo` | 39 | falha | Produções, card | o roteiro largo (.docx inventado) não alarga o card no celular; nada vaza | 1 no código, só com CAPTURAS | claro e escuro; computador, tablet, celular (até 6x) | 2 (0 no escuro; 1 computador, 1 celular) | abrirCard próprios |
| `ao-vivo` | 72 | falha | Produções, card, Hoje, revisão, Fila | o aviso do Trello atualiza duas telas abertas em até 2 s, sem recarregar | 1 no código, só com CAPTURAS | claro; computador (até 1x) | 4 (0 no escuro; 4 computador) | abrir() próprio |
| `agenda` | 260 | passa | Fila, Agenda | a sanfona da semana, o gesto de lado, o card compacto, o resumo, o banco; muitas capturas | 21 no código, só com CAPTURAS | claro e escuro; computador, tablet, celular (até 6x) | 36 (5 no escuro; 21 computador, 3 tablet, 12 celular) | abrirNoCelular, abrirAAgenda, abrirODiaDaAgenda próprios |
| `editor` | 37 | falha | revisão (celular) | a ordem da página da revisão no celular, a ficha, a lista das artes, a barra; tocar como a pessoa | 1 no código, só com CAPTURAS | claro; computador, tablet, celular (até 3x) | 5 (0 no escuro; 1 tablet, 1 computador, 3 celular) | abrirEditor próprios |
| `claquete-sem-sobrepor` | 15 | passa | revisão | nenhum texto da claquete cruza outro nem sai da caixa | 1 no código, só com CAPTURAS | claro e escuro; computador, celular (até 4x) | 4 (2 no escuro; 2 computador, 2 celular) | direto no teste |
| `card-tela-cheia` | 35 | falha | Produções, card | o botão de tela cheia ao lado do X, o clique, o Esc, o celular sem botão | 1 no código, só com CAPTURAS | claro; computador, tablet, celular (até 3x) | 1 (0 no escuro; 1 computador) | abrir() e cardDe() do producoes/comum.cjs; espera .prod-bloco (2x) |
| `conversa-no-card` | 35 | falha | Produções, card, conversa | a conversa começa e termina onde o card começa; a gaveta no tablet | 2 no código, só com CAPTURAS | claro e escuro; computador, celular (até 4x) | 1 (0 no escuro; 1 computador) | abrir() e cardDe() do producoes/comum.cjs; espera .prod-bloco (4x) |
| `imagem-na-conversa` | 34 | falha | Produções, card, conversa | colar e soltar imagem, a miniatura em quem já estava com a conversa aberta | 8 no código, só com CAPTURAS | claro e escuro; computador, celular (até 4x) | 1 (0 no escuro; 1 computador) | abrir() e cardDe() do producoes/comum.cjs; espera .prod-bloco (2x) |
| `voz-na-conversa` | 35 | falha | Produções, card, conversa | gravar, ouvir, mandar e descartar a voz; o microfone negado | 2 no código, só com CAPTURAS | claro e escuro; computador, celular (até 4x) | 1 (0 no escuro; 1 computador) | abrir() e cardDe() do producoes/comum.cjs; espera .prod-bloco (2x) |
| `conversa-com-teclado` | 34 | falha | Produções, card, conversa (celular) | o campo e a última mensagem acima do teclado imitado, ao abrir, tocar e girar | 1 no código, só com CAPTURAS | claro; computador, celular (até 2x) | 1 (0 no escuro; 1 celular) | abrir() e cardDe() do producoes/comum.cjs; espera .prod-bloco (2x) |
| `transcricao-da-voz` | 34 | falha | Produções, card, conversa | a transcrição chega do n8n falso no lugar, sem refazer o player; o n8n fora | 2 no código, só com CAPTURAS | claro e escuro; computador, celular (até 4x) | 1 (0 no escuro; 1 computador) | abrir() e cardDe() do producoes/comum.cjs; espera .prod-bloco (2x) |
| `descricao-acima-do-roteiro` | 42 | falha | Produções, card | a Descrição acima do texto e a barra do roteiro recolhido | 1 no código, só com CAPTURAS | claro; computador, tablet, celular (até 3x) | 3 (0 no escuro; 1 computador, 1 tablet, 1 celular) | abrir() próprio |
| `sem-arquivo-no-card` | 43 | falha | Produções, card | nenhum card mostra o arquivo de roteiro | 1 no código, só com CAPTURAS | claro; computador, celular (até 2x) | 3 (0 no escuro; 2 computador, 1 celular) | abrir() próprio |
| `cadeado` | 37 | passa | revisão | o texto travado, o cadeado abre, salva, e o colega na sala vê; quem só lê não abre | 2 no código, só com CAPTURAS | claro e escuro; computador, celular (até 4x) | 7 (3 no escuro; 6 computador, 1 celular) | abrir() próprio |
| `faixa-de-leitura` | 11 | passa | revisão | a faixa "Roteiro de" com o nome do cadastro, o raio e o respiro; nada vaza | 1 no código, só com CAPTURAS | claro e escuro; computador, celular (até 4x) | 4 (2 no escuro; 2 computador, 2 celular) | direto no teste |
| `entrar` | 28 | passa | entrar pela rede local, Configuração › Sistema | a senha do administrador, a tela de entrar, a senha errada, a sessão | 2 no código, só com CAPTURAS | claro e escuro; computador, celular (até 4x) | 6 (3 no escuro; 4 computador, 2 celular) | direto no teste |
| `enviar` | 20 | passa | Roteiros, folha, Fila | o Enviar do escrito vira aprovação; a redatora e o designer sem cadastro | 1 no código, só com CAPTURAS | claro e escuro; computador, celular (até 4x) | 5 (3 no escuro; 3 computador, 2 celular) | entrar() próprio |
| `proximo` | 10 | passa | revisão | o próximo da fila pula o roteiro que outra pessoa está revisando | nenhuma | claro; computador, celular (até 2x) | 2 (0 no escuro; 2 computador) | abrirComo próprios |
| `visor` | 25 | passa | revisão (Original) | as bordas das tabelas do .docx no visor, em três larguras | 1 no código | claro; computador, celular (até 2x) | 5 (0 no escuro; 1 celular, 4 computador) | direto no teste |
| `ficha` | 56 | passa | Configuração › Atrações, card | a ficha da atração com o acervo de artes do Postgres falso | 1 no código, só com CAPTURAS | claro e escuro; computador, celular (até 4x) | 15 (7 no escuro; 13 computador, 2 celular) | abrir() próprio |
| `duplicadas` | 24 | passa | Cadastros › Duplicadas | a aba com a contagem, o caso aberto, só da produção, sem pedido ao Trello | 1 no código, só com CAPTURAS | claro e escuro; computador, celular (até 4x) | 6 (2 no escuro; 4 computador, 2 celular) | abrir() próprio |
| `filmes` | 22 | falha | Filmes (celular) | subir a prévia em PDF e acompanhar a ficha, em iPhone e Android | 8 no código, só com CAPTURAS | claro e escuro; computador, tablet, celular (até 6x) | 3 (0 no escuro; 2 celular, 1 computador) | abrirNoCelular, abrirPaginaInteira próprios |
| `filmes-agenda` | 76 | passa | Filmes, Fila | a área de soltar, a faixa da Fila, a agenda dos filmes no computador e no celular | 2 no código, só com CAPTURAS | claro e escuro; computador, celular (até 4x) | 9 (1 no escuro; 5 computador, 4 celular) | direto no teste |
| `banco-de-filmes` | 29 | passa | Filmes | o banco como terceira forma da agenda, a grade agrupada, a escolha lembrada | 1 no código, só com CAPTURAS | claro e escuro; computador, tablet, celular (até 6x) | 3 (0 no escuro; 1 computador, 1 tablet, 1 celular) | abrirFicha próprios |
| `banco-de-atracoes` | 33 | passa | Fila, Agenda | o banco de atrações como aba da Agenda, a ficha, a busca | 1 no código, só com CAPTURAS | claro e escuro; computador, tablet, celular (até 6x) | 3 (0 no escuro; 1 computador, 1 tablet, 1 celular) | abrirOBanco, abrirFicha próprios |
| `configuracao` | 590 | passa | Configuração (todas as seções) | cada seção da Configuração: praças, Trello, Teable, pessoas, pauta, andamento, salvar vale na hora | 2 no código, só com CAPTURAS | claro e escuro; computador, tablet, celular (até 6x) | 124 (61 no escuro; 86 computador, 34 celular, 4 tablet) | abrir() próprio |
| `cadastros-sem-teable` | 21 | passa | Configuração › Pessoas, Produções | o cadastro de designer sem o Teable e o efeito nas Produções | 1 no código, só com CAPTURAS | claro e escuro; computador, celular (até 4x) | 6 (3 no escuro; 4 computador, 2 celular) | abrir() próprio |
| `demonstracao` | 40 | falha | quase todas | o servidor de verdade com DEMO=1: o tour que começa sozinho, nenhum pedido para fora, o card | 2 no código, só com CAPTURAS | claro e escuro; computador, celular (até 4x) | 7 (7 no escuro; 6 computador, 1 celular) | abrir() próprio |
| `tour-das-telas` | 43 | falha | Hoje, Fila, Produções, Pauta, Cadastros | nada começa sozinho; o tour de cada tela pelo cartão de atalhos | nenhuma | claro; computador (até 1x) | 1 (0 no escuro; 1 computador) | direto no teste |
| `areas` | 141 | passa | Fila, Roteiros, Pauta, Filmes, revisão | as áreas de trabalho por papel, o menu de cada área, a revisão em cada uma | 1 no código, só com CAPTURAS | claro e escuro; computador, tablet, celular (até 6x) | 39 (17 no escuro; 19 computador, 16 celular, 4 tablet) | entrar() próprio |
| `roteiros` | 60 | passa | Roteiros, revisão | o roteiro sendo escrito aparece em Roteiros para quem deve, com o estado | 1 no código, só com CAPTURAS | claro e escuro; computador, celular (até 4x) | 10 (4 no escuro; 7 computador, 3 celular) | entrar() próprio |
| `artes-recolher` | 55 | passa | Roteiros, folha | a lista das artes recolhe; o /comentario pergunta qual dos dois | 1 no código, só com CAPTURAS | claro e escuro; computador, celular (até 4x) | 6 (2 no escuro; 4 computador, 2 celular) | entrar() próprio |
| `escrever` | 42 | passa | Roteiros, folha | escrever: o tipo adivinhado, o Tab, o /, os atalhos, o salvar | 1 no código, só com CAPTURAS | claro e escuro; computador, celular (até 4x) | 4 (2 no escuro; 2 computador, 2 celular) | entrar() próprio |
| `escrever-celular` | 92 | passa | Roteiros, folha (celular) | escrever com o teclado imitado: a barra, a margem, o salvar | 1 no código, só com CAPTURAS | claro e escuro; computador, celular (até 4x) | 8 (4 no escuro; 8 celular) | entrar() próprio |
| `comecar` | 40 | passa | Roteiros, folha | começar o roteiro de fora: importar .docx e colar | 1 no código, só com CAPTURAS | claro e escuro; computador, celular (até 4x) | 5 (2 no escuro; 3 computador, 2 celular) | abrirPeloBotao próprios |
| `escrever-juntos` | 34 | passa | Roteiros, folha | duas pessoas no mesmo roteiro ao vivo, a presença e o texto das duas | 1 no código, só com CAPTURAS | claro e escuro; computador, tablet (até 4x) | 3 (1 no escuro; 3 computador) | abrir() próprio |
| `colunas` | 59 | passa | Roteiros, folha | Texto | Colunas, a Folha e o .docx igual ao que se vê | 1 no código, só com CAPTURAS | claro e escuro; computador, celular (até 4x) | 8 (4 no escuro; 5 computador, 3 celular) | abrir() próprio |
| `revisao-do-bbb` | 123 | falha | revisão, Produções, card | o roteiro do BBB: as 9 artes, a marca com pontuação, os 5 estilos | 1 no código, só com CAPTURAS | claro e escuro; computador, celular, 5 estilos (até 20x) | 14 (4 no escuro; 10 computador, 4 celular) | abrir() próprio |
| `comentarios` | 32 | passa | Roteiros, folha | comentar um trecho, a resposta, o resolver, quem só lê | 1 no código, só com CAPTURAS | claro e escuro; computador, celular (até 4x) | 4 (2 no escuro; 2 computador, 2 celular) | entrar() próprio |
| `sugestoes` | 34 | passa | Roteiros, folha, Fila | a revisão volta como sugestão para a redatora | 1 no código, só com CAPTURAS | claro e escuro; computador, celular (até 4x) | 6 (3 no escuro; 4 computador, 2 celular) | entrar() próprio |
| `aprovacao` | 48 | passa | Roteiros, folha | mandar para aprovar, aprovar, o texto que muda depois volta para aprovação | 1 no código, só com CAPTURAS | claro e escuro; computador, celular (até 4x) | 7 (3 no escuro; 4 computador, 3 celular) | abrir() próprio |
| `pauta` | 338 | passa | Pauta (dia, semana), card, Campanhas | a Pauta da edição sobre o Postgres falso; o SO=abrir-o-card abre o card pela Pauta | 4 no código, só com CAPTURAS | claro e escuro; computador, tablet, celular (até 6x) | 78 (25 no escuro; 49 computador, 23 celular, 6 tablet) | abrir() próprio |
| `pauta-sem-teable` | 10 | passa | Pauta, Montar a pauta | a pauta montada e publicada sem nenhum conector | 1 no código, só com CAPTURAS | claro; computador, celular (até 2x) | 3 (3 no escuro; 2 computador, 1 celular) | abrir() próprio |
| `nascimento-da-producao` | 26 | falha | Roteiros, Pauta, Produções | a Produção nasce na aprovação, sem conector | 1 no código, só com CAPTURAS | claro; computador (até 1x) | 2 (2 no escuro; 2 computador) | abrir() próprio |
| `linha-do-tempo-da-escrita` | 45 | falha | Roteiros, revisão, Produções | a linha do tempo desde a primeira letra até a Produção | 1 no código, só com CAPTURAS | claro e escuro; computador, celular (até 4x) | 3 (3 no escuro; 3 computador) | abrir() próprio |
| `textura` | 30 | passa | Roteiros, folha, perfil | a textura do papel liga e desliga e fica guardada | 1 no código, só com CAPTURAS | claro e escuro; computador, celular (até 4x) | 5 (2 no escuro; 3 computador, 2 celular) | abrir() próprio |
| `temas` | 38 | falha | Produções, card, Fila, Pauta, Roteiros, folha, Campanhas, perfil | as 10 combinações de estilo e tema, com a coerência, e o topo de 1800 a 900 px | 6 no código, só com CAPTURAS | claro e escuro; computador, tablet, celular, 5 estilos (até 30x) | 7 (0 no escuro; 3 computador, 4 celular) | abrir() próprio |
| `vitrine-fiel` | 11 | falha | Vitrine | cada peça da Vitrine com o mesmo CSS do app (o rabisco, a etiqueta) | nenhuma | claro e escuro; computador, celular (até 4x) | 1 (0 no escuro; 1 computador) | direto no teste |
| `menus-sem-sombra` | 640 | passa | Vitrine | os itens de menu sem sombra em todo estado, nos 5 estilos | nenhuma | claro e escuro; computador, celular, 5 estilos (até 20x) | 20 (10 no escuro; 10 computador, 10 celular) | direto no teste |
| `sugestoes-fundo` | 40 | passa | Vitrine | o fundo suave da opção apontada das SugestoesEmBotoes (#638) | nenhuma | claro; computador (até 1x) | 2 (0 no escuro; 2 computador) | direto no teste |
| `sem-sublinhado` | 69 | passa | Vitrine, telas principais | nenhum texto-botão com sublinhado parado; o foco à vista | nenhuma | claro; computador, celular (até 2x) | 17 (0 no escuro; 9 computador, 8 celular) | direto no teste |
| `dica` | 52 | falha | Produções, card | a Dica no lugar do title: o atraso, o vizinho seco, o chip, o teclado | 1 no código, só com CAPTURAS | claro; computador, celular (até 2x) | 1 (0 no escuro; 1 computador) | abrir() e cardDe() do producoes/comum.cjs; espera .prod-bloco (3x) |
| `raio-e-risco` | 38 | falha | Produções, card, Pauta, Configuração › Pessoas | o raio e o risco de cada estilo, no claro e no escuro | nenhuma | claro e escuro; computador, 5 estilos (até 10x) | 1 (0 no escuro; 1 computador) | direto no teste |
| `roteiro-pela-pauta` | 91 | passa | Pauta, revisão, Produções | a edição abre o roteiro escrito pela Pauta | 1 no código, só com CAPTURAS | claro e escuro; computador, tablet, celular (até 6x) | 11 (4 no escuro; 7 computador, 4 celular) | abrirFicha próprios |
| `correcoes` | 54 | passa | Correção de grafia, Configuração | a Correção de grafia sobre a pauta de vários meses | 1 no código, só com CAPTURAS | claro e escuro; computador, celular (até 4x) | 11 (2 no escuro; 8 computador, 3 celular) | abrir() próprio |
| `producoes` | 816 | falha | Produções, card e mais 20 telas | 16 partes: quadro, botões, arrastar, card universal, filtros, visões, campanhas, filmes, prazo, pedido | 25 no código, só com CAPTURAS | claro e escuro; computador, tablet, celular, 5 estilos (até 30x) | 263 (114 no escuro; 153 computador, 104 celular, 6 tablet) | abrir() e cardDe() do producoes/comum.cjs; espera .prod-bloco (79x) |
| `quadro-das-producoes` | 106 | passa | Produções (quadro) | o quadro do #520: as opções PROMeiro e Trello, as colunas, o subgrupo, a ordem | 2 no código, só com CAPTURAS | claro e escuro; computador, tablet, celular (até 6x) | 18 (5 no escuro; 9 celular, 9 computador) | abrir() e cardDe() do producoes/comum.cjs |
| `apagar-do-card` | 22 | falha | Produções, card, Produções da edição | o Apagar no fim do card, a confirmação e a marca "fora do Trello" | 2 no código, só com CAPTURAS | claro e escuro; computador, celular (até 4x) | 1 (0 no escuro; 1 computador) | abrirOSP, abrirCard próprios; espera .prod-bloco (5x) |
| `usabilidade` | 46 | passa | Hoje, Fila, Produções, card | correções rápidas: o topo largo, o card, a fila | 2 no código, só com CAPTURAS | claro; computador, celular (até 2x) | 10 (0 no escuro; 8 computador, 2 celular) | abrir() próprio |
| `inicio` | 115 | passa | Hoje | a Designer cai no Hoje: os blocos dela, os 5 estilos, a coerência | 2 no código, só com CAPTURAS | claro e escuro; computador, celular, 5 estilos (até 20x) | 38 (14 no escuro; 31 computador, 7 celular) | abrir() próprio |
| `hoje-do-editor` | 36 | passa | Hoje | os blocos do Editor; os 5 estilos e a coerência | 1 no código, só com CAPTURAS | claro e escuro; computador, celular, 5 estilos (até 20x) | 15 (5 no escuro; 14 computador, 1 celular) | abrir() próprio |
| `hoje-do-redator` | 62 | passa | Hoje, Roteiros | os blocos do Redator; os 5 estilos e a coerência | 1 no código, só com CAPTURAS | claro e escuro; computador, celular, 5 estilos (até 20x) | 13 (5 no escuro; 12 computador, 1 celular) | abrir() próprio |
| `hoje-do-produtor-do-design` | 41 | passa | Hoje | os blocos do Produtor do design; os 5 estilos e a coerência | 1 no código, só com CAPTURAS | claro e escuro; computador, celular, 5 estilos (até 20x) | 14 (5 no escuro; 13 computador, 1 celular) | abrir() próprio |
| `hoje-escala` | 58 | passa | Hoje | a Minha escala (21 dias, até o domingo); os 5 estilos e a coerência | 1 no código, só com CAPTURAS | claro e escuro; computador, celular, 5 estilos (até 20x) | 18 (5 no escuro; 16 computador, 2 celular) | abrir() próprio |
| `hoje-do-produtor-da-edicao` | 47 | passa | Hoje, Montar a pauta | os blocos do Produtor da edição; os 5 estilos e a coerência | 1 no código, só com CAPTURAS | claro e escuro; computador, celular, 5 estilos (até 20x) | 18 (7 no escuro; 15 computador, 3 celular) | abrir() e cardDe() do producoes/comum.cjs |
| `hoje-do-administrador` | 69 | passa | Hoje, Configuração › Pessoas | o Hoje do Administrador e do Convidado; os 5 estilos e a coerência | 1 no código, só com CAPTURAS | claro e escuro; computador, celular, 5 estilos (até 20x) | 20 (5 no escuro; 18 computador, 2 celular) | abrir() próprio |
| `ver-como` | 95 | passa | Produções, Roteiros, Configuração | o administrador vê o app como Designer, Editor e Redator | 4 no código, só com CAPTURAS | claro; computador (até 1x) | 8 (0 no escuro; 8 computador) | direto no teste |
| `producoes-da-edicao` | 43 | passa | Produções da edição, card, Pauta | o menu do editor, as Produções das claquetes da pauta, o card do editor | 4 no código, só com CAPTURAS | claro e escuro; computador, celular (até 4x) | 9 (4 no escuro; 5 computador, 4 celular) | abrir() e cardDe() do producoes/comum.cjs; espera .prod-bloco (13x) |
| `cards-de-filme` | 35 | falha | Produções | os cards de filme lidos do Trello falso, na praça e no bloco dos filmes | 6 no código, só com CAPTURAS | claro e escuro; computador, celular (até 4x) | 1 (0 no escuro; 1 computador) | abrir() próprio; espera .prod-bloco (9x) |
| `campanhas` | 30 | passa | Campanhas, card | a lista e a página da campanha, ligar Produções | 1 no código, só com CAPTURAS | claro e escuro; computador, celular (até 4x) | 8 (2 no escuro; 6 computador, 2 celular) | abrir() próprio |
| `gantt` | 25 | passa | Campanhas | o Gantt das peças: os números do topo, as barras, o tablet e o celular | 1 no código, só com CAPTURAS | claro e escuro; computador, tablet, celular (até 6x) | 4 (2 no escuro; 2 computador, 2 celular) | abrir() próprio |
| `montar-pauta` | 129 | passa | Montar a pauta, Pauta, Configuração | o papel, montar o dia, publicar, o rascunho no SQLite | 4 no código, só com CAPTURAS | claro e escuro; computador, tablet, celular (até 6x) | 31 (6 no escuro; 24 computador, 6 celular, 1 tablet) | abrir() próprio |
| `montar-pauta-juntos` | 14 | passa | Montar a pauta | duas pessoas no mesmo dia ao vivo | 1 no código, só com CAPTURAS | claro; computador (até 1x) | 2 (0 no escuro; 2 computador) | abrir() próprio |
| `padeiros` | 22 | passa | Cadastros › Padeiros | a chave do Padeiro pela rota de verdade, a aba e a liberação | 1 no código, só com CAPTURAS | claro e escuro; computador, celular (até 4x) | 6 (2 no escuro; 5 computador, 1 celular) | abrir() próprio |
| `busca-do-card` | 28 | passa | Fila, Produções | a lupa acha o card pela claquete, apelido, atração, keys e caminhos | 1 no código, só com CAPTURAS | claro; computador (até 1x) | 2 (0 no escuro; 2 computador) | abrir() próprio |
| `busca-no-topo` | 39 | passa | 14 telas | a lupa no mesmo lugar (1 px) em todas as telas, no computador, tablet e celular | 1 no código, só com CAPTURAS | claro e escuro; computador, tablet, celular (até 6x) | 6 (1 no escuro; 3 computador, 2 celular, 1 tablet) | abrir() próprio |
| `minimapa` | 86 | passa | revisão | o minimapa à esquerda da folha, curto e longo | 1 no código, só com CAPTURAS | claro e escuro; computador, tablet, celular (até 6x) | 7 (2 no escuro; 5 computador, 1 tablet, 1 celular) | abrir() próprio |
| `troca-do-original` | 50 | passa | revisão | a troca Marcações ⇄ Original nos 5 estilos | nenhuma | claro e escuro; computador, 5 estilos (até 10x) | 10 (5 no escuro; 10 computador) | direto no teste |
| `botoes-de-icone` | 218 | passa | Fila, card | o ícone no centro do BotaoQueSeExpande fechado, nos 5 estilos | 2 no código, só com CAPTURAS | claro e escuro; computador, celular, 5 estilos (até 20x) | 30 (15 no escuro; 20 computador, 10 celular) | direto no teste |
| `enfeites` | 95 | passa | Hoje, Produções, revisão | os enfeites de fim de ano com o relógio fixo, ligar e desligar | nenhuma | claro e escuro; computador, celular, 5 estilos (até 20x) | 14 (0 no escuro; 11 computador, 3 celular) | abrir() próprio |
| `perfil` | 25 | passa | Roteiros, perfil | Tema, Textura e Estilo no SeletorComIcones | 1 no código, só com CAPTURAS | claro e escuro; computador, celular (até 4x) | 4 (2 no escuro; 2 computador, 2 celular) | abrir() próprio |
| `revisao-no-topo` | 30 | passa | revisão, Produções | a barra do topo do app em cima da barra da revisão | 1 no código, só com CAPTURAS | claro e escuro; computador, celular (até 4x) | 4 (2 no escuro; 2 computador, 2 celular) | abrir() próprio |
| `historico` | 37 | passa | revisão | o histórico do texto na linha do tempo e o baixar original | 1 no código, só com CAPTURAS | claro e escuro; computador, celular (até 4x) | 4 (2 no escuro; 2 computador, 2 celular) | abrir() próprio |
| `lista-reescreve` | 497 | passa | revisão, Produções, card | a lista das artes reescreve o roteiro; o card feito à mão | 2 no código, só com CAPTURAS | claro e escuro; computador, celular (até 4x) | 20 (10 no escuro; 10 computador, 10 celular) | abrir() próprio |
| `arte-do-trello` | 31 | falha | Produções, card, revisão, Roteiros | do Trello ao card pelo aviso e a cópia das artes; nada volta ao roteiro | 2 no código, só com CAPTURAS | claro e escuro; computador, tablet, celular (até 6x) | 1 (0 no escuro; 1 computador) | abrirCard próprios; espera .prod-bloco (2x) |
| `fora-do-texto` | 38 | falha | revisão, Produções, card | o "+ arte" para a arte fora do texto | 1 no código, só com CAPTURAS | claro e escuro; computador, celular (até 4x) | 2 (0 no escuro; 2 computador) | entrar() próprio; espera .prod-bloco (4x) |
| `designer-do-card` | 82 | falha | Produções, card, revisão | a designer do card mexe na lista sem a permissão de atribuir | 2 no código, só com CAPTURAS | claro e escuro; computador, celular (até 4x) | 4 (0 no escuro; 4 computador) | abrir() próprio |
| `seletor-do-card` | 48 | falha | Produções, card, Vitrine | o clique no botão que abriu fecha o seletor; Esc e clique fora | nenhuma | claro; computador, celular (até 2x) | 1 (0 no escuro; 1 computador) | abrir() e cardDe() do producoes/comum.cjs; espera .prod-bloco (4x) |
| `abrir-o-card` | 81 | falha | Produções, Hoje, Campanha, Fila, Pauta | o card abre de toda tela, sem o "Lendo a Produção…" para sempre | 4 no código, só com CAPTURAS | claro e escuro; computador, tablet, celular (até 6x) | 3 (0 no escuro; 3 computador) | abrir() e cardDe() do producoes/comum.cjs |
| `prototipo` | 29 | passa | protótipo de exemplo | a montagem do protótipo e a moldura nos três aparelhos | 2 no código | claro; computador, celular (até 2x) | 8 (0 no escuro; 6 computador, 2 celular) | direto no teste |

### As partes da bateria das Produções

O `e2e:producoes` sobe 16 partes, cada uma num processo com o seu servidor, 3 ao mesmo tempo (o número de processadores menos um). A rodada levou 816 s de relógio; somadas, as partes levam 2.295 s.

| Parte | s | Resultado |
| --- | --: | --- |
| `prioridade-e-tempo` | 263 | passa |
| `card-universal` | 259 | passa |
| `atracao-por-cima` | 213 | passa |
| `prazo` | 179 | passa |
| `campanhas` | 176 | passa |
| `card-aberto` | 142 | passa |
| `pedido` | 140 | passa |
| `producoes350-e-c3` | 137 | passa |
| `botoes` | 129 | passa |
| `caminhos-e-conversa` | 127 | passa |
| `filmes` | 120 | passa |
| `cadastros` | 115 | passa |
| `visoes` | 103 | passa |
| `filtros` | 97 | passa |
| `telas` | 65 | falha |
| `espaco` | 30 | passa |

### Os arquivos que não são bateria

Os ajudantes comuns:

| Arquivo | O que tem | Quem usa |
| --- | --- | --- |
| `tour.e2e.cjs` | o `subir()`: o servidor com banco temporário, o Vite, os falsos do Trello, Teable, GitHub, Teams e n8n; e o `contexto()` | 82 arquivos |
| `coerencia.cjs` | as conferências de coerência: check verde, unha e nada vaza para o lado (`semCheckVerde`, `semUnha`, `semRolagemDeLado`, #558), lupa no lugar, sobreposição, risco reto, rolagem nos cantos, vagas, letra à mão, texto inclinado, sublinhado parado, menu do card | 66 arquivos |
| `producoes/comum.cjs` | o `montar()` das Produções fictícias e o `abrir()`, `cardDe()`, `coluna()` e `abrirAsPracas()` | as 16 partes e mais 10 baterias do card |
| `producoes/partes.cjs`, `producoes/atalhos.cjs` | a lista das partes e os atalhos do `SO=` | `producoes.e2e.cjs` |
| `producoes/por-no-card.cjs` | o "pôr no card" de um arquivo da conversa | `imagem-na-conversa`, `voz-na-conversa` |
| `temas.cjs` | o `montar()` com a Lia, o Bruno e a Rita, e o `abrir()`; também é a bateria `e2e:temas` | 5 baterias da Vitrine e dos estilos |
| `inicio.cjs` | os dados do Hoje; também é a bateria `e2e:inicio` | `enfeites` |
| `agenda-celular.e2e.cjs` | a semeadura da Agenda e o `levarAteAAgenda()`; também é a bateria `e2e:agenda` | `abrir-o-card`, `botoes-de-icone` |
| `aprovado.cjs` | um roteiro aprovado de exemplo | 6 baterias da escrita |
| `docx-inventado.cjs` | o .docx fictício das capturas | `comecar`, `data-fim-de-semana` |
| `tours-das-telas.cjs` | os passos dos tours de cada tela | `demonstracao`, `tour-das-telas` |

Cinco arquivos `*.e2e.cjs` não têm script no `package.json` e não rodam em rodada nenhuma: `cadastros-complementos` (#432), `data-fim-de-semana` (#405), `linha-do-tempo-sobe` (#465), `rubrica-da-revisao` (#405) e `troca-da-folha` (#393). Não os medi, porque o briefing pede a rodada pelo `npm run`.

## O que falha hoje

33 baterias falham hoje, contando o `e2e:producoes` (a parte `telas`) e o `e2e:abrir-o-card`. Agrupadas pela causa:

| Causa | Baterias | O erro |
| --- | --- | --- |
| Esperam a lista de antes nas Produções da designer | `card-tela-cheia`, `conversa-no-card`, `imagem-na-conversa`, `voz-na-conversa`, `conversa-com-teclado`, `transcricao-da-voz`, `dica`, `apagar-do-card`, `cards-de-filme`, `arte-do-trello`, `fora-do-texto`, `seletor-do-card` | `locator('.prod-bloco')` (ou `.prod-bloco[data-praca="FILMES"]`) não aparece em 30 s |
| Clicam no card do quadro e o painel não abre | `texto-no-card`, `texto-pronto`, `rolagem-do-card`, `texto-largo`, `descricao-acima-do-roteiro`, `sem-arquivo-no-card`, `revisao-do-bbb` | `getByRole('dialog').locator('.cu')` (ou `.cu-pe-tempo`, ou o link "abrir a revisão") não aparece |
| Não acham o card no quadro | `volta-da-revisao`, `ao-vivo`, `demonstracao`, `nascimento-da-producao`, `linha-do-tempo-da-escrita`, `designer-do-card`, `abrir-o-card` | `.prod-card[data-producao=…]`, `.prod-coluna[data-coluna="entrada"] .prod-card` ou `.prod-atracao` dentro do card não aparecem |
| Falhas próprias | `editor` | `versoesEApelido`: um `waitForFunction` estoura em 5 s |
| | `filmes` | "iPhone, a sequência: alvos menores que 44px" |
| | `tour-das-telas` | o balão do tour (`.tour-balao .tour-pe[data-passo]`) não aparece |
| | `temas` | "classico-claro computador designer: Produções: nenhum texto de botão cortado (#348)" |
| | `vitrine-fiel` | "nada passa da caixa do cartão (claro, computador)" |
| | `raio-e-risco` | `getComputedStyle` recebe algo que não é elemento: o seletor de uma peça não acha nada |
| | `producoes`, parte `telas` | "computador: Produções de novo: os quadros medidos" |

Não investiguei cada causa: o levantamento não muda baterias. As três primeiras linhas são do caminho até a tela e o card, o que o helper único resolve num lugar só. As falhas próprias viram um ticket de diagnóstico.

A medida dessas 33 é o tempo até a falha. Em 27 delas, a falha vem no primeiro minuto, antes da maior parte das conferências.

## Os tempos

- **Uma por vez, como medi.** 7.588 s, 126 min. As cinco mais longas: `producoes` 816 s (16 partes, 3 ao mesmo tempo; somadas, 2.295 s), `menus-sem-sombra` 640 s, `configuracao` 590 s, `lista-reescreve` 497 s (medida com a carga em 34, a mais alta da rodada) e `pauta` 338 s.
- **Verde, estimado.** Para as 33 que falham, estimei a rodada verde pelo tamanho do arquivo: a mediana das que passam é 0,135 s por linha de código, e a estimativa é o maior entre o tempo medido e as linhas vezes 0,135. Dá 8.443 s, uns 141 min. É uma estimativa grosseira: o tempo de uma bateria depende mais de quantos contextos ela abre que do número de linhas.
- **O escuro.** Os contextos no escuro somaram 2.771 s nas baterias medidas, contados pela pré-carga. Na mediana das que passam e repetem no escuro, o escuro é 33 % do tempo.
- **O custo fixo.** Do começo do processo ao fim do primeiro contexto, menos um contexto típico, a mediana é 6 s por bateria: o servidor, o Vite com o cache vazio na pasta temporária e a primeira compilação das telas.
- **Como rodar:** `npm run e2e:tudo` roda todas as baterias com 3 ao mesmo tempo, cada uma com a pasta temporária dela, e imprime a tabela com o tempo, o ok e a linha do erro de cada uma. `E2E_SO=conversa` filtra por nome (vários, separados por vírgula), `E2E_JUNTAS=n` muda quantas rodam juntas e `E2E_ECO=1` repete a saída de cada bateria. O orquestrador é o `tests/e2e/orquestrador.cjs`, o mesmo do `e2e:producoes`.

## As baterias em partes

O `tests/e2e/em-partes.cjs` é o que as baterias juntas têm em comum com as Produções (#456). Cada bateria tem um arquivo de entrada (`card-texto.e2e.cjs`, `conversa.e2e.cjs`, `escrita.e2e.cjs`, `fila.e2e.cjs`, `cadastros.e2e.cjs`) e uma pasta com um arquivo por parte, que exporta `rodar()`.

- Sem nada, cada parte roda num processo, com o servidor e o Vite dela, no máximo `PARALELO=n` ao mesmo tempo (o padrão é o número de processadores menos um), e no fim sai a tabela com o tempo e o ok de cada uma. Dentro do `e2e:tudo`, a bateria roda uma parte de cada vez (`PARALELO=1`), como o `producoes`.
- `PARTE=nome` roda só aquela parte, no processo atual: `PARTE=escrever-celular npm run e2e:escrita`. Cada parte é uma das baterias de antes, inteira, com o mesmo nome; as partes de `card-texto`, `conversa` e `escrita` ficam em `tests/e2e/<bateria>/<parte>.cjs`.
- O que sai do `package.json`: `e2e:texto-no-card`, `texto-pronto`, `texto-largo`, `descricao-acima-do-roteiro`, `sem-arquivo-no-card`, `rolagem-do-card`, `conversa-no-card`, `imagem-na-conversa`, `voz-na-conversa`, `conversa-com-teclado`, `transcricao-da-voz`, `escrever`, `escrever-celular`, `comecar`, `escrever-juntos`, `colunas`, `comentarios`, `sugestoes`, `aprovacao`, `enviar`, `artes-recolher`, `roteiros`, `textura`, `perfil`, `cards-de-filme` e `cadastros-sem-teable`. Entram `e2e:card-texto`, `e2e:conversa`, `e2e:escrita`, `e2e:fila` e `e2e:cadastros`. O `e2e:tudo` acha todos pelo `package.json`, e o `E2E_SO=escrita` filtra a bateria.
- O orquestrador passou a contar também as linhas que começam com `✔`, não só com `ok`: várias baterias contam o que passou assim, e o `e2e:tudo` mostrava 0 para elas.

Antes e depois, rodadas com a máquina disputada (carga média de 12 a 20):

| Bateria | Antes (ok, s somados) | Depois (ok, s) |
| --- | --- | --- |
| `card-texto` | 11 ok (5 das 7 falhavam), 565 s | 16 ok, 415 s |
| `conversa` | 19 ok na rodada, 22 com a `transcricao-da-voz` sozinha, 382 s | 19 ok na rodada, 22 com ela sozinha, 369 s |
| `escrita` | 87 ok, 703 s | 87 ok (72 na rodada, mais `comecar` e `troca-da-folha` sozinhas), 603 s |
| `fila` | 10 ok, 32 s | 10 ok, 30 s |
| `cadastros` | 18 ok, 95 s | 18 ok, 109 s |
| `producoes` | 48 ok, 1.592 s | 50 ok, 1.591 s |

A soma dos tempos quase não muda: cada parte ainda sobe o servidor dela. O ganho é de manutenção: a Produção do texto do card e o cadastro da escrita deixaram de ter uma cópia por bateria, e o `PARTE=` roda uma parte sem a bateria inteira. O `package.json` perdeu 26 scripts e ganhou 5.

## As repetições

Cada caso diz o que se repete, a proposta e o que se perde. "Nada" quer dizer que outra bateria, ou a parte que fica, continua conferindo a mesma coisa na mesma tela.

### 1. O claro e o escuro repetem a conferência

71 baterias repetem a conferência inteira no claro e no escuro. Fora as que existem para conferir o tema (`temas`, `raio-e-risco`, `vitrine-fiel`, `menus-sem-sombra`, `textura`, `perfil`), a conferência no escuro confere o mesmo DOM, o mesmo texto e o mesmo comportamento; muda só a cor, e a cor solta já é barrada pelo `tests/regras-de-ui.test.ts` no vitest. Nesta rodada, as baterias passaram 2.771 s com contextos no escuro abertos.

Proposta: no modo de conferência, só o claro. O escuro vai para o modo visual (seção "Conferência e capturas"). Perde-se: na rodada de conferência, nada. O que só aparece no escuro, como um contraste ou um token do escuro, passa a ser pego só quando o modo visual roda: pelo `temas`, que passa pelas 10 combinações nas telas principais (hoje ele falha; veja "O que falha hoje"), e pelas capturas.

### 2. Os 5 estilos repetidos no Hoje

`inicio` e os seis `hoje-*` passam a mesma lista de conferências de coerência (check verde, risco reto, letra à mão, texto inclinado, rolagem nos cantos, nada vaza, unha, sobreposição) na mesma tela, o Hoje, nos 5 estilos e nos 2 temas: 10 contextos por bateria, 70 ao todo. O que muda entre elas é a pessoa (e, portanto, os blocos do Hoje), não a tela.

Proposta: tirar o laço dos estilos das sete baterias e pôr o Hoje na volta do `temas`, uma vez por papel (Designer, Editor, Redator, Produtor do design, Produtor da edição, Administrador), no modo visual. As sete viram uma bateria só, `e2e:hoje`, em partes como a das Produções, com um servidor por parte. Perde-se: nada; cada papel continua com o Hoje dele conferido nas 10 combinações, uma vez.

### 3. Os estilos repetidos fora do `temas`

`raio-e-risco`, `menus-sem-sombra`, `botoes-de-icone`, `troca-do-original`, `revisao-do-bbb`, `enfeites` e três partes das Produções (`atracao-por-cima`, `producoes350-e-c3`, `visoes`) têm cada uma o seu laço dos 5 estilos no claro e no escuro. O `raio-e-risco` monta o mesmo app do `temas` (`require('./temas.cjs')`) e passa pelas mesmas telas (Produções, card, Pauta).

Proposta: o `raio-e-risco` vira uma conferência a mais dentro da volta do `temas` (o mesmo contexto já aberto em cada combinação). Os outros laços ficam só no modo visual. Perde-se: nada; o raio e o risco continuam conferidos nas mesmas 10 combinações, e cada peça continua com os 5 estilos no modo visual.

### 4. A lupa conferida em 20 baterias

O `busca-no-topo` existe para conferir que a lupa fica no mesmo lugar em 14 telas, no computador, no tablet e no celular. Outras 20 baterias chamam o `lugarDaLupa` de novo na tela delas.

Proposta: o `busca-no-topo` ganha as telas que só as outras conferem (o Hoje, os Filmes, a Correção de grafia, o banco de atrações), e as 20 deixam de chamar o `lugarDaLupa`. Perde-se: nada, desde que a lista de telas do `busca-no-topo` cubra todas; a checagem passa a morar num lugar só.

### 5. A unha e o check verde na tela e no vitest

O `tests/regras-de-ui.test.ts` barra, no CSS e no TSX, a unha e o check verde novos. Mesmo assim, 20 baterias têm a sua cópia de uma conferência de unha (`semUnha` e afins), 59 arquivos medem `borderLeftWidth`, e o `checksVerdes` roda em 53 arquivos, 71 chamadas.

Proposta: a conferência na tela fica só na varredura do modo visual (o `temas` e o `sem-sublinhado` já passam pelas telas principais) e sai das baterias de comportamento. Perde-se: só a unha que nasce de um estilo montado no JavaScript, sem CSS nem `style` no TSX, que o vitest não lê; a varredura do modo visual continua pegando essa.

### 6. O "nada vaza para o lado", os erros da página e o cookie

52 arquivos conferem à mão que nada vaza para o lado, 83 juntam os erros da página (`pageerror`), 66 põem o cookie `e2e-email` e 72 ligam a densidade 2 com `CAPTURAS`. Não é conferência repetida (cada uma confere na sua tela), é código repetido.

Proposta: tudo isso entra no helper único de chegar à tela (abaixo): ele junta os erros da página e o confere no fim, e o "nada vaza" vira uma opção da conferência dele. Perde-se: nada.

### O que já está feito (#558)

Os casos 4, 5 e 6 foram para um lugar só. Nenhuma conferência saiu nem afrouxou: o que mudou foi onde ela mora.

- **A lupa (caso 4).** O `busca-no-topo` passou a ter 18 telas (entraram a Correção de grafia e os Filmes; os Filmes sem nenhum filme não têm busca e guardam o lugar da lupa, como a fila vazia). As baterias da agenda, dos bancos de atrações e de filmes, das Campanhas, da campanha (Gantt), dos Filmes, da Correção de grafia, do Hoje (as sete), do Montar a pauta, da Pauta (as duas), das Produções da edição e dos Roteiros deixaram de chamar o `lugarDaLupa`. Fica no `coerencia.cjs` só a função, usada pelo `busca-no-topo`.
- **A unha e o check verde (caso 5).** O `semCheckVerde` e o `semUnha` moram no `coerencia.cjs`; as cópias locais da unha com o mesmo critério (borda esquerda de 3 px ou mais com cor diferente da do topo, ou `inset` de 3 px ou mais) saíram das baterias e cada uma passa o seletor da tela dela. O `temas` ganhou a unha, ao lado do check verde que já tinha. **Não sai da conferência**: a proposta pedia a unha e o check verde só no modo visual, e isso ficou de fora porque afrouxaria a rodada de conferência; fica como decisão do gestor (é uma linha em cada função). Ficaram locais, com o critério próprio, as unhas que medem outra coisa (`cadeado`, `entrar`, `campanhas`, os dois bancos, `cards-de-filme`, `pauta`, as do card das Produções e as que contam `borderLeftWidth` direto).
- **O nada vaza e os erros (caso 6).** O `semRolagemDeLado` mora no `coerencia.cjs` (23 cópias idênticas saíram), e o `abrirTela` devolve `semRolagemDeLado()` para a bateria que chega pelo helper. Os erros da página e o cookie `e2e-email` já estavam no `chegar.cjs` desde o #550; as baterias que montam o contexto à mão (a maioria) seguem com o seu `pageerror` e o seu cookie, a migrar quando cada uma passar a chegar pelo helper. Ficaram locais os `semRolagemDeLado` estritos (sem a folga de 1 px) do `banco-de-atracoes`, `banco-de-filmes`, `editor-celular`, `filmes-celular` e `filmes`.

### 7. As baterias do card com a mesma Produção

`texto-no-card`, `texto-pronto`, `texto-largo`, `descricao-acima-do-roteiro`, `sem-arquivo-no-card`, `rolagem-do-card` e o órfão `linha-do-tempo-sobe` montam a mesma Produção fictícia ("SUPERCHEF 5/12 SP", com o roteiro ligado), cada uma com o seu servidor. O `sem-arquivo-no-card` confere uma coisa só (nenhum card mostra o arquivo do roteiro) que cabe como uma linha a mais no `texto-no-card`.

Proposta: juntar em `e2e:card-texto`, em partes como a das Produções; o `sem-arquivo-no-card` vira uma conferência dentro do `texto-no-card`. Perde-se: nada; o que muda é o número de servidores e de Vites frios.

**Feito (#556).** O `e2e:card-texto` tem sete partes em `tests/e2e/card-texto/`: `texto-no-card`, `texto-pronto`, `texto-largo`, `descricao-acima-do-roteiro`, `sem-arquivo-no-card`, `rolagem-do-card` e `linha-do-tempo-sobe`. A Produção "SUPERCHEF 5/12 SP" (a lista de artes, os designers, os eventos e o `semear` do roteiro) mora no `card-texto/comum.cjs`, e as partes só dizem as versões que guardam. O `sem-arquivo-no-card` ficou como parte própria, e não como passo do `texto-no-card`: ele semeia versões que vieram de arquivo, e o `texto-no-card` confere a linha da versão com outras versões, então os dois não cabem no mesmo roteiro. Cinco partes (`texto-pronto`, `texto-largo`, `descricao-acima-do-roteiro`, `sem-arquivo-no-card` e `linha-do-tempo-sobe`) falhavam antes, porque clicavam no meio do card do quadro e o painel não abria; passaram a abrir pelo `abrirCard`.

### 8. As baterias da conversa do card

`conversa-no-card`, `imagem-na-conversa`, `voz-na-conversa`, `conversa-com-teclado` e `transcricao-da-voz` usam o `montar()` das Produções e abrem o mesmo card, cada uma com o seu servidor. A parte `caminhos-e-conversa` das Produções também confere a conversa.

Proposta: juntar as cinco em `e2e:conversa`, em partes. Conferir se o passo `aConversa` da parte `caminhos-e-conversa` repete o `conversa-no-card` (os dois medem a conversa dentro do card) e, se repetir, ficar só com um. Perde-se: nada.

**Feito (#556).** O `e2e:conversa` tem cinco partes em `tests/e2e/conversa/`: `conversa-no-card`, `imagem-na-conversa`, `voz-na-conversa`, `conversa-com-teclado` e `transcricao-da-voz`; cada uma sobe o `montar()` das Produções com as opções que precisa (o microfone falso, o n8n falso). O `aConversa` não repete o `conversa-no-card`: um confere o painel ao lado do card, de 360 px, a menção com @, a resposta e o aviso do Edu; o outro, a gaveta por dentro do card, no mesmo topo e no mesmo pé, o campo de uma linha e as janelas estreitas do computador. Os dois ficam.

### 9. A escrita com os mesmos cadastros

`escrever`, `escrever-celular`, `comecar`, `escrever-juntos`, `colunas`, `comentarios`, `sugestoes`, `aprovacao`, `enviar`, `artes-recolher`, `roteiros`, `textura` e `perfil` sobem cada uma um servidor com os mesmos Cadastros sobre o Teable falso (a Marina redatora, o Davi designer sem cadastro, a Bia da coordenação), cada uma com a sua cópia da montagem.

Proposta: uma montagem só (`escrita/comum.cjs`), como a `producoes/comum.cjs`, e as treze como partes de `e2e:escrita`. As conferências continuam todas. Perde-se: nada.

**Feito (#556).** O `e2e:escrita` tem 14 partes em `tests/e2e/escrita/` (as treze e a `troca-da-folha`, que era órfã). O `escrita/comum.cjs` tem o que era igual nas treze cópias: as variáveis do cadastro, a leitura do Teable falso (que só responde a leituras) e o `subirEscrita(tabelas)`. As tabelas de pessoas ficam em cada parte, porque cada uma tem as suas (a Marina e o Davi, a Bia da coordenação, o Júlio). As partes mantêm os nomes dos scripts de antes: `PARTE=escrever-celular`, `PARTE=comecar`, `PARTE=colunas`, `PARTE=roteiros`, `PARTE=textura`, `PARTE=perfil` e assim por diante.

### 10. Os filmes nas Produções

O `cards-de-filme` (#239) confere os cards de filme nas Produções, nos blocos de antes (`.prod-bloco[data-praca="FILMES"]`). A parte `filmes` das Produções confere os filmes e o pôster no card, já no quadro.

Proposta: levar ao `filmes` das Produções o que o `cards-de-filme` tem e ele não tem (o card lido da lista dos filmes no Trello falso e gravado como Produção, o legado sem designer) e apagar o `cards-de-filme`. Perde-se: nada, depois da passagem; antes dela, a leitura do Trello dos filmes.

**Feito (#556), em parte.** O `cards-de-filme` virou o passo `cards-de-filme` da parte `filmes` das Produções (`producoes/cards-de-filme.cjs`), e o script `e2e:cards-de-filme` saiu. Ele não foi fundido nos dados do `producoes/comum.cjs`: o Trello falso dos filmes (a lista, o separador, o IGNORAR, a sessão ligada ao filme) mudaria a contagem de cards das outras 15 partes. Por isso o passo sobe o servidor dele (`servidorProprio` na lista de passos), e a parte `filmes` roda os dois. Rodar só ele: `SO=cards-de-filme npm run e2e:producoes`.

### 11. Os órfãos

Os cinco arquivos sem script não rodam. Proposta: o `linha-do-tempo-sobe` entra no `e2e:card-texto` (caso 7); o `rubrica-da-revisao` e o `data-fim-de-semana` entram numa bateria da Fila; o `troca-da-folha` entra na da escrita (caso 9); o `cadastros-complementos` entra junto do `cadastros-sem-teable`. Cada um precisa de uma rodada verde antes; o que estiver velho demais para valer a pena se apaga, com o que perde escrito no ticket.

**Feito (#556).** Os cinco rodaram verdes (o `linha-do-tempo-sobe` depois de abrir o card pelo `abrirCard`) e entraram: `linha-do-tempo-sobe` no `e2e:card-texto`, `troca-da-folha` no `e2e:escrita`, `rubrica-da-revisao` e `data-fim-de-semana` no novo `e2e:fila` e `cadastros-complementos` com o `cadastros-sem-teable` no novo `e2e:cadastros` (partes `sem-teable` e `complementos`). Nenhum foi apagado.

### 12. As baterias de duas pessoas

`proximo`, `montar-pauta-juntos`, `escrever-juntos` e `ao-vivo` são de duas pessoas ao mesmo tempo e precisam de dois contextos no mesmo servidor, o que já fazem. Não há repetição aqui; ficam como estão.

## O helper único para chegar à tela e abrir o card

### O problema

Hoje há 49 funções `abrir()` em 49 arquivos, com cerca de 40 assinaturas diferentes, e mais 14 `entrar()`. Cada uma monta o contexto (o cabeçalho do Access, o cookie `e2e-email`, o tema, o tamanho, a densidade das capturas), vai ao endereço e espera um seletor que ela mesma escolheu. Para abrir o card, cada bateria clica num lugar diferente do card e espera outro seletor (`.cu`, `.cu-pe-tempo`, `#prod-aberta-titulo`, `.card-aberto`). Quando o #520 trocou a lista das Produções pelo quadro, cada bateria quebrou do seu jeito: hoje 12 ainda esperam `.prod-bloco` nas Produções da designer, que não existe mais nessa tela (ele ficou só nas Produções da edição), e outras 14 não acham o card no quadro ou clicam nele e o painel não abre.

### A interface

Um módulo, `tests/e2e/chegar.cjs` (#550), com três funções e duas tabelas:

```js
const { abrirTela, abrirCard, fecharCard } = require('./chegar.cjs');

// Um contexto novo, já na tela, pronta para conferir.
const tela = await abrirTela(navegador, servidor, 'producoes', {
  pessoa: LIA,            // o e-mail; padrão: a Lia
  tema: 'claro',          // 'claro' | 'escuro'; padrão: 'claro'
  aparelho: 'computador', // 'computador' | 'largo' | 'tablet' | 'celular' | 'deitado'
  id,                     // para as telas de um item: a 'campanha'
  preferencias,           // o que a pessoa guardou (o quadro, o estilo), gravado pela API antes de abrir
  vocab,                  // o vocabulário servido no lugar do do servidor
  contexto,               // opções do Playwright por cima do aparelho e do tema (reducedMotion, timezoneId…)
  antes,                  // async ({ ctx, p }) antes de ir ao endereço: um relógio, uma rota
});
// tela = { nome, p, ctx, erros, pedidosAoTrello, fechar() }

// O card de uma Produção, aberto nessa tela: espera sair o "Lendo a Produção…" e a claquete no título.
const painel = await abrirCard(tela, { claquete: 'Festa na Praça' }); // ou { producao: id }; a claquete pode ser RegExp
await fecharCard(tela);
await tela.fechar(); // fecha o contexto e confere que não houve erro na página nem pedido ao Trello
```

- `abrirTela` esconde: o cabeçalho e o cookie da pessoa; o tamanho de cada aparelho (uma tabela `APARELHOS` só, com o iPhone 13 do Playwright no celular e o iPad Mini no tablet); a densidade 2 quando há `CAPTURAS`; o tour visto; o endereço de cada tela; a espera pelo sinal de pronta de cada tela; e a espera das animações (o `assentou`, que mora aqui e o `producoes/comum.cjs` reexporta). Junta os erros da página e os pedidos ao Trello, e o `fechar()` confere que não houve nenhum (`fechar({ conferir: false })` só fecha, para a bateria que espera algum).
- No lugar do nome, `abrirTela` aceita um endereço `#/…` fora das tabelas: monta o contexto do mesmo jeito e só vai até lá, sem esperar sinal nenhum. Sobrou para as telas ainda sem nome (a Configuração, os Roteiros, as Campanhas, o `producoes/comum.cjs` das partes que pedem um endereço), até as baterias delas migrarem (o #551 migrou as do card e da escrita).
- `abrirCard` sabe, para cada tela que abre a `ProducaoAberta` (as Produções, as Produções da edição, o Hoje, a Agenda da Fila, a página da campanha, a Pauta), onde está o card daquela Produção, como abrir a coluna ou o bloco recolhido em que ele está e onde clicar. Devolve o painel já aberto. Recebe a tela do `abrirTela` ou a página aberta de outro jeito (a tela sai do endereço dela). O `cardDe(tela, alvo)` devolve o card sem abrir: o `cardDe` do `producoes/comum.cjs` é ele, na tela das Produções.
- Erros: quando a tela não fica pronta ou o card não abre, a mensagem diz a tela, o seletor esperado e o tempo ("Produções: não ficou pronta (esperava .quadro-coluna) em 30 s"). Antes, cada bateria estourava com o seletor dela, e não dava para saber de cara se o problema era a tela ou o teste.
- A tabela `TELAS` (nome, endereço, sinal de pronta, onde está o card e onde clicar) é o único lugar a mudar quando o desenho de uma tela muda. No caso do #520, seria uma linha. As telas: `producoes`, `producoes-da-edicao`, `hoje`, `agenda`, `campanha` e `pauta`. A tabela `PAGINAS` tem o mesmo desenho para as telas que só se chega a elas, sem card: `fila`, `vitrine`, `revisao` (`id`), `revisao-do-editor` (`id`), `roteiro` (`id`, o roteiro na escrita), `pauta-do-dia` e `pauta-da-semana` (`id` é o dia). Duas opções para a bateria que precisa: `pessoa: null` (sem o cabeçalho do Access nem o cookie, para a demonstração, que entra pela rota com a senha) e `tour: false` (não grava o tour visto nem finge a rota dele, para quem confere o tour).

### Onde mora e como se testa

Em `tests/e2e/chegar.cjs`, ao lado do `coerencia.cjs`. A costura é o servidor que o `subir()` ou o `montar()` devolvem (`{ url, api }`): o helper não sobe servidor nem semeia dados, só chega. O teste dele é o `e2e:abrir-o-card`, que percorre a tabela `TELAS` e chama `abrirCard` em cada uma; falha se uma tela da tabela ficar sem passo. A Pauta e as Produções da edição, que leem a pauta da edição, têm o passo no `pauta.e2e.cjs` (`SO=abrir-o-card`), que o `e2e:abrir-o-card` também roda. Ele roda primeiro sempre que o helper ou uma tela da tabela muda.

Pelo teste da exclusão: apagar o `chegar.cjs` devolveria essa complexidade a cerca de 60 arquivos, então o módulo fica.

### Quem passa a usar

- Todas as que definem um `abrir()` ou `entrar()` próprio (o `abrir()` delas some, ou vira uma linha que chama o `abrirTela`): `ao-vivo`, `apagar-do-card`, `aprovacao`, `areas`, `arte-do-trello`, `artes-recolher`, `busca-do-card`, `busca-no-topo`, `cadastros-sem-teable`, `cadeado`, `campanhas`, `cards-de-filme`, `colunas`, `comecar`, `comentarios`, `configuracao`, `correcoes`, `demonstracao`, `descricao-acima-do-roteiro`, `designer-do-card`, `duplicadas`, `enfeites`, `enviar`, `escrever`, `escrever-celular`, `escrever-juntos`, `ficha`, `folha-alinhada`, `fora-do-texto`, `gantt`, `historico`, `hoje-do-administrador`, `hoje-do-editor`, `hoje-do-produtor-da-edicao`, `hoje-do-produtor-do-design`, `hoje-do-redator`, `hoje-escala`, `inicio`, `linha-do-tempo-da-escrita`, `lista-reescreve`, `minimapa`, `montar-pauta`, `montar-pauta-juntos`, `nascimento-da-producao`, `padeiros`, `pauta`, `pauta-sem-teable`, `perfil`, `producoes-da-edicao`, `revisao-do-bbb`, `revisao-no-topo`, `roteiro-pela-pauta`, `roteiros`, `sem-arquivo-no-card`, `sugestoes`, `temas`, `texto-no-card`, `textura`, `usabilidade`, e os órfãos `cadastros-complementos`, `linha-do-tempo-sobe` e `troca-da-folha` (59 baterias e 3 órfãos).
- Todas as que abrem o card: `abrir-o-card`, `agenda`, `ao-vivo`, `apagar-do-card`, `arte-do-trello`, `banco-de-atracoes`, `banco-de-filmes`, `botoes-de-icone`, `campanhas`, `card-tela-cheia`, `cards-de-filme`, `configuracao`, `conversa-com-teclado`, `conversa-no-card`, `demonstracao`, `descricao-acima-do-roteiro`, `designer-do-card`, `dica`, `editor`, `enviar`, `ficha`, `filmes-agenda`, `fora-do-texto`, `gantt`, `hoje-do-editor`, `hoje-escala`, `imagem-na-conversa`, `inicio`, `linha-do-tempo-da-escrita`, `lista-reescreve`, `nascimento-da-producao`, `pauta`, `producoes-da-edicao`, `raio-e-risco`, `revisao-do-bbb`, `rolagem-do-card`, `roteiro-pela-pauta`, `sem-arquivo-no-card`, `seletor-do-card`, `temas`, `texto-largo`, `texto-no-card`, `texto-pronto`, `transcricao-da-voz`, `usabilidade`, `volta-da-revisao`, `voz-na-conversa` (47 baterias).
- As partes das Produções, pelo `producoes/comum.cjs`, cujo `abrir()` e `cardDe()` passam a chamar o helper.
- Já no #550: o `abrir()` e o `cardDe()` do `producoes/comum.cjs` chamam o helper; o `card-do-quadro.cjs` e o `atracaoDe` saíram, e as 15 baterias que os usavam abrem o card pelo `abrirCard`. 
- Já no #551: chegam à tela pelo `abrirTela` (com o nome da tela) as baterias da conversa (`conversa-no-card`, `imagem-na-conversa`, `voz-na-conversa`, `conversa-com-teclado`, `transcricao-da-voz`), do texto do card (`texto-no-card`, `texto-largo`, `texto-pronto`, `sem-arquivo-no-card`, `descricao-acima-do-roteiro`, `rolagem-do-card`, `cabeca-elastico`), as outras do card (`card-tela-cheia`, `dica`, `seletor-do-card`, `apagar-do-card`, `arte-do-trello`, `fora-do-texto`, `designer-do-card`, `volta-da-revisao`, `ao-vivo`, `sem-rolagem-lateral`, `pauta`) e a escrita (`demonstracao`, `nascimento-da-producao`, `linha-do-tempo-da-escrita`, `revisao-do-bbb`). O `abrir()` do `producoes/comum.cjs` recebe o nome da tela (o padrão é `producoes`). O endereço solto continua: ainda o usam a `agenda-celular` (muitas aberturas com o `contexto()` do `tour.e2e.cjs`), a Configuração, os Roteiros, as Campanhas e o resto das baterias da lista acima, que migram no #4 (os laços de tema e aparelho) e depois dele.

## Conferência e capturas

### Os dois modos

- **Conferência** (o padrão): cada conferência roda uma vez, no claro, no estilo Clássico, e no aparelho em que ela faz sentido. A bateria declara quais aparelhos são de comportamento: a que confere uma diferença do celular (o card não se arrasta, o teclado, os 44 px de toque) continua conferindo no celular; a que só repete no celular o que já conferiu no computador deixa o celular para o modo visual.
- **Visual** (`E2E_MODO=visual`, ou `CAPTURAS=pasta`, que liga o visual): tudo o que roda hoje, o claro e o escuro, os 5 estilos onde a bateria os tem, todos os aparelhos, a varredura da coerência e as capturas.

### Como a bateria escolhe

Um módulo pequeno, `tests/e2e/variantes.cjs`, com uma função:

```js
const { variantes } = require('./variantes.cjs');

for (const v of variantes({ temas: ['claro', 'escuro'], aparelhos: ['computador', 'celular'], estilos: ESTILOS, sempre: { aparelhos: ['celular'] } })) {
  const tela = await abrirTela(navegador, servidor, 'hoje', { ...v, pessoa: TEO });
  // …
}
```

No modo de conferência, `variantes` devolve só o claro, o Clássico e os aparelhos de `sempre` (sem `sempre`, o primeiro da lista). No visual, devolve todas as combinações. Os laços `for (const tema of ['light', 'dark'])` de hoje viram essa chamada; a bateria não lê `CAPTURAS` nem `E2E_MODO` por conta própria.

### O que já está feito (#553)

- `tests/e2e/variantes.cjs` tem o `variantes`, o `modo` e, para a bateria que só repete o tema, o `temasDaRodada()` (`claro`, `escuro`) e o `esquemasDaRodada()` (`light`, `dark`, o nome do Playwright). `E2E_MODO=visual` ou `CAPTURAS=pasta` liga o visual; `E2E_MODO=conferencia` desliga, mesmo com `CAPTURAS`. Qualquer outro valor de `E2E_MODO` dá erro. O teste é o `tests/variantes-e2e.test.ts`.
- O `abrirTela` aceita `estilo` (grava `tema.estilo` nas preferências da pessoa) e o `{ tema, aparelho, estilo }` de uma variante inteiro: `abrirTela(navegador, servidor, 'hoje', { ...v, pessoa })`.
- Os laços só de tema (`['light', 'dark']`, `['claro', 'escuro']`) de 56 arquivos, entre eles as 15 partes do `producoes/`, a Pauta, a Agenda, o Montar a pauta, a ficha, os cadastros e a conversa do card, passaram a usar `temasDaRodada()` ou `esquemasDaRodada()`. Na conferência rodam só no claro; no visual, nos dois. Onde o laço também varia o aparelho (`for celular of [false, true]`), os dois aparelhos ficam nos dois modos.
- O Hoje (as 7 baterias: `inicio`, `hoje-do-editor`, `hoje-do-redator`, `hoje-do-produtor-do-design`, `hoje-escala`, `hoje-do-produtor-da-edicao`, `hoje-do-administrador`): o laço dos 5 estilos por tema virou `variantes({ temas, estilos: ESTILOS })`, e os do celular em claro e escuro, `variantes({ temas, aparelhos: ['celular'] })`. Na conferência o Hoje roda no claro e no Clássico, no computador e no celular; o visual roda os 5 estilos nos dois temas.
- A `configuracao`: os 38 laços de tema viraram `esquemasDaRodada()`, e a `cabecaDosPapeis` roda só o Clássico nas três larguras (os outros 4 estilos ficam no visual). Cada seção já monta o próprio palco: o `secaoCard` começa por `recomecarCard`, e o `noCelular`, o `cardNoCelular` e o `filmesNoCelular` têm o palco em `PALCOS`. Rodei o `secaoCard` sozinho nos dois modos e dentro da rodada completa só no claro, e passou; o "1 não achado" da primeira tentativa não voltou. Duas conferências só existiam na volta do escuro e passaram para a volta do claro: o pacote de pôsteres sobre filmes que já têm pôster (agora um segundo envio do mesmo pacote, depois de gravar) e o Ignorar de uma key sem atração (o claro liga a JOGO e ignora a BAILE; o escuro, que reinicia a carga, só ignora a BAILE, e por isso a rodada apaga também a `keys_ignoradas`).
- O `botoes-de-icone` mede o Clássico no claro, no computador e no celular; os 5 estilos nos dois temas ficam no visual. O `enfeites` roda só os estilos da rodada e o tema da revisão da rodada. Os laços de estilo de `producoes/atracao-por-cima.cjs`, `visoes.cjs` e `producoes350-e-c3.cjs` usam `variantes` (o nome longo do #350 mantém os dois aparelhos nos dois modos).
- Os laços `['light', 'dark']` que sobravam: `comentarios`, `escrever`, `roteiros-escritos`, `comecar-de-fora`, `artes-recolher`, `aprovacao`, `cadastros-complementos`, `linha-do-tempo-sobe`, `cadeado`, e as listas de aparelho com tema do `gantt` (o celular claro fica; o computador escuro e o celular escuro vão para o visual) e do `escrever-celular` (iPhone e Pixel ficam no claro). Onde o escuro era o único a ter uma conferência (o Novo roteiro no celular e o iPhone das abas do `roteiros-escritos`), a conferência passou para a última volta da rodada. O `variantes.cjs` ganhou `esquemaDe` e `paresDaRodada`.
- Medido nesta máquina, com outras rodadas ao mesmo tempo (os números variam): `configuracao` 585 s antes, 272 s na conferência; `botoes-de-icone` 215 s antes, 25 s; `enfeites` 82 s e 49 s; `escrever-celular` 90 s e 37 s; `artes-recolher` 75 s e 40 s; `cadastros-complementos` 60 s e 29 s; `comentarios` 54 s e 28 s; `comecar-de-fora` 53 s e 27 s; `roteiros-escritos` 65 s e 42 s; `cadeado` 42 s e 26 s; `aprovacao` 58 s e 40 s; `escrever` 44 s e 32 s; `gantt` 30 s e 19 s; o `e2e:producoes` inteiro, 430 s na conferência.
- Fica para os próximos lotes: o `linha-do-tempo-sobe` (sem script no `package.json` e já quebrado antes: espera um `.cu-pe-tempo` que o card não tem mais), o `revisao-do-bbb`, e as baterias que existem para conferir o tema (`temas`, `raio-e-risco`, `vitrine-fiel`, `menus-sem-sombra`, `textura-do-papel`, `perfil-seletores`), que ficam nos dois temas de propósito. O `enfeites` tem um varal que pisca de um pixel ("o varal aparece já no lugar") e falha de vez em quando, com ou sem esta mudança.

### O que já está feito (#554)

- **O `e2e:hoje`.** As sete baterias do Hoje viraram sete partes de uma bateria só: `designer` (o antigo `inicio`), `editor`, `redator`, `produtor-do-design`, `produtor-da-edicao`, `administrador` e `escala`, em `tests/e2e/hoje/`. Cada parte tem o servidor, o Teable e o Trello de mentira e as pessoas dela, como antes; nenhum passo saiu. `tests/e2e/hoje.e2e.cjs` sobe cada parte num processo, 3 ao mesmo tempo (`PARALELO=n` muda), pelo orquestrador do #555, e imprime a tabela de tempos. Os scripts `e2e:inicio` e `e2e:hoje-*` saíram do `package.json`; a lista das partes é `tests/e2e/hoje/partes.cjs`, e o `enfeites` busca o `montar` em `hoje/designer.cjs`.
- **Rodar só uma parte.** `PARTE=editor npm run e2e:hoje`, ou várias separadas por vírgula (`PARTE=designer,escala`). Cada arquivo também roda sozinho (`node tests/e2e/hoje/editor.cjs`). O `SO=antes` e o `CAPTURAS=pasta` de cada parte continuam como estavam.
- **Os estilos saíram das partes.** O laço dos 5 estilos por tema virou `hoje/estilos.cjs` (`percorrerOsEstilos`). Dentro da parte roda só o Clássico no claro, no ponto em que o laço estava. As 10 combinações do Hoje de cada papel rodam na volta do `e2e:temas`, no modo visual: cada parte exporta `rodar({ soOsEstilos: true })`, que monta o palco dela e vai direto à volta completa. A `designer` tem dois laços (o Hoje e o Hoje com a marca "mudou"); o segundo precisa da Lia ter aberto o card antes de a Dora mexer, e a volta do `temas` faz isso. As conferências e as capturas por estilo são as mesmas de antes. A diferença: a volta do `temas` monta o palco e não repassa o roteiro todo da parte; o estado é o da montagem (com o nome do Téo e da Rita gravados nos cards, no `editor`, e com a marca "mudou", na `designer`), sem o que os passos anteriores deixaram no banco.
- **O `raio-e-risco` dentro do `temas`.** O arquivo virou `tests/e2e/raio-e-risco.cjs`, com a função `raioERisco(b, s, estilo, modo)`, que o `temas` chama em cada uma das 10 combinações, no servidor que ele já montou e depois das telas. Nada do que ele conferia saiu (o risco do topo e das abas, e no Retrô o "nada arredondado" nas Produções, no card aberto, na Pauta, na Configuração e com os enfeites de Natal). O script `e2e:raio-e-risco` saiu: é `PARTE=raio npm run e2e:temas`.
- **As partes do `temas`.** `PARTE=topo,telas,raio,hoje` (e `hoje-editor`, `hoje-escala`… para um papel só). Sem `PARTE`, rodam `topo`, `telas` e `raio`, e `hoje` quando a rodada é visual (`E2E_MODO=visual npm run e2e:temas`, ou com `CAPTURAS`). O `SO_TOPO=1` de antes é `PARTE=topo`; `SO=retro,cyber` continua limitando os estilos da volta das telas e do `raio`, e não os do `hoje`.
- **Os outros laços de estilo.** O `menus-sem-sombra`, o `troca-do-original` e a volta `nosEstilos` do `revisao-do-bbb` ainda tinham os 5 estilos fixos; passaram a pedir as combinações ao `variantes`. Na conferência rodam só o Clássico no claro (o `menus-sem-sombra`, nos dois aparelhos); os 5 estilos nos dois temas ficam no modo visual. O `botoes-de-icone`, o `enfeites` e as três partes das Produções já estavam assim desde o #553. Rodadas nesta máquina, na conferência: `menus-sem-sombra` 130 s (a tabela acima dava 640 s), `troca-do-original` 43 s (50 s), `revisao-do-bbb` 185 s (falhava; passa).
- **O mapa (#557).** No `tests/e2e/mapa.cjs`, `hoje` ocupa o lugar das sete baterias do Hoje, e `temas` o do `raio-e-risco`. O arquivo `raio-e-risco.cjs` entra em `MODULOS_DE_BATERIA`: mexer nele roda o `temas`, e não a rodada completa.
- **A contagem de `ok`.** O orquestrador passou a contar também a linha de cada passo conferido (`✓`), além da que começa com `ok`: sem isso a tabela do `e2e:hoje` mostrava 1 `ok` por parte.
- Medido nesta máquina, com outras rodadas ao mesmo tempo (os números variam): as sete baterias do Hoje, uma por vez, levaram 239 s e 100 `ok`; o `e2e:hoje`, 3 ao mesmo tempo, 127 s e 100 `ok` (167 s pelo `e2e:tudo`, com a máquina mais ocupada); no modo visual, 155 s e 101 `ok`. O `raio-e-risco` levava 88 s (10 `ok`) e o `temas` 968 s (41 `ok`); o `temas` com o `raio` dentro leva 871 s e 51 `ok`. O Hoje de cada papel nas 10 combinações, na volta do `temas` em modo visual (`PARTE=hoje`), leva 298 s, uma parte depois da outra.

### Quando roda cada um

O modo visual roda quando a mudança mexe no que se vê: `src/**/*.css`, `src/ui/**`, `src/estilosNaOrdem.ts`, as fontes, ou quando o ticket pede capturas. Fora isso, a conferência basta.

### O tempo antes e depois

| Rodada | Hoje | Depois |
| --- | --: | --: |
| Completa, uma por vez, medida (33 param na falha) | 126 min | |
| Completa, uma por vez, verde (estimada) | 141 min | 85 min, só a conferência |
| Completa, com as baterias juntadas | | 82 min |
| Completa, 3 ao mesmo tempo (`e2e:tudo`), máquina livre | | cerca de 28 min |
| Modo visual, tudo | 141 min | o mesmo, mas só nas telas mexidas e só com mudança visual |

Como estimei o "depois": de cada bateria tirei o tempo dos contextos no escuro que a pré-carga mediu (para as que falham, os 33 % da mediana); nas que têm os 5 estilos, tirei também os 4 estilos que sobram no claro, contados como 80 % do escuro e no máximo metade do que restava; e deixei pelo menos os 6 s do custo fixo. Os aparelhos ficaram todos, por cautela: muitas baterias conferem no celular um comportamento que só existe nele. Juntar as baterias dos casos 2, 7, 8 e 9 tira uns 30 custos fixos de 6 s. A divisão por 3 vale numa máquina com 4 processadores livres; com outros agentes rodando ao mesmo tempo, o ganho é menor.

Exemplos da rodada curta, uma por vez e depois 3 ao mesmo tempo:

| Mudança em | Baterias | Hoje (verde, estimado) | Conferência | 3 ao mesmo tempo |
| --- | --: | --: | --: | --: |
| o card aberto | 19 | 35 min | 21 min | cerca de 7 min |
| a revisão | 14 | 19 min | 10 min | cerca de 3 min |
| o Hoje | 9 | 9 min | 6 min | cerca de 2 min |

## A rodada curta por mudança e a completa antes do push

### O mapa de tela para baterias

Um arquivo `tests/e2e/mapa.cjs` diz, para cada tela da tabela `TELAS`, os arquivos de `src/` que a desenham e as baterias que a visitam:

```js
module.exports = {
  producoes: { fontes: ['src/ui/Producoes.tsx', 'src/ui/QuadroDasProducoes.tsx', 'src/ui/DockDasProducoes.tsx'], baterias: ['producoes', 'quadro-das-producoes', 'card-texto', 'conversa'] },
  card: { fontes: ['src/ui/ProducaoAberta.tsx', 'src/ui/CardAberto.tsx', 'src/ui/ConversaDoCard.tsx', 'src/ui/TextoDoCard.tsx'], baterias: ['abrir-o-card', 'card-texto', 'conversa', 'producoes:card-universal'] },
  // …
};
```

As baterias de cada tela saem da tabela deste documento (a coluna "Telas") e do endereço que cada uma pede ao `abrirTela`. Um teste do vitest confere o mapa: toda bateria do `package.json` está em ao menos uma tela, e todo arquivo de `src/ui` está nas fontes de ao menos uma. Um arquivo que não está em tela nenhuma (um hook comum, o `estilos.css`) leva à rodada completa.

### Os dois comandos

- `npm run e2e:mexidas`: lê `git diff --name-only` desde o ponto de partida do ticket, acha as telas pelo mapa e roda as baterias delas no modo de conferência, 3 ao mesmo tempo (o orquestrador do `e2e:producoes`, tirado para um módulo comum). Se o diff mexe no visual, roda as mesmas no modo visual. Se mexe no helper `chegar.cjs`, começa pelo `abrir-o-card`.
- `npm run e2e:tudo`: todas as baterias no modo de conferência, 3 ao mesmo tempo, com a tabela de tempos no fim, como o `e2e:producoes` já faz. É a rodada antes do push.

### O que já está feito (#557)

O `mapa.cjs`, o teste dele e o `e2e:mexidas` existem. O que a proposta deixou em aberto ficou assim:

- **O mapa.** `tests/e2e/mapa.cjs` tem a tabela `TELAS` (hoje, producoes, card, revisao, escrita, fila, pauta, montar-a-pauta, campanhas, filmes, configuracao, vitrine, topo-e-perfil, enfeites, prototipo). Cada tela diz as `fontes` (arquivos de `src/ui`, ou pastas terminadas em `/`, como `src/tour/`) e as `baterias`. O `ui('Hoje')` acha `Hoje.tsx` e `hoje.css` pelo nome sem extensão. Um arquivo e uma bateria podem estar em mais de uma tela. `demonstracao` e `tour-das-telas` passam por quase tudo e só rodam na completa (`TRANSVERSAIS`).
- **O que leva à completa.** Os arquivos de `COMUNS` (balões, ícones, `util`, `vagas`…), qualquer arquivo de `src/` fora de `src/ui`, o `servidor/`, o `index.html` e as ajudas de `tests/e2e/` (`chegar.cjs`, `variantes.cjs`, `coerencia.cjs`, `aprovado.cjs`, `docx-inventado.cjs`, `tours-das-telas.cjs`). Mexeu no `chegar.cjs`: o `abrir-o-card` roda primeiro, sozinho, e a rodada só segue se ele passar. Documentos, vitest, `package.json`, as ferramentas do próprio e2e e os cinco arquivos órfãos não pedem bateria nenhuma. Arquivo que o mapa não conhece vai para a completa: na dúvida, roda mais.
- **O modo visual.** Roda se o diff tem um `.css`, um `.tsx` de `src/`, fontes ou `public/`. Lógica pura (um `.ts` de `src/modelo`) fica só na conferência.
- **O teste.** `tests/mapa-e2e.test.ts`, no `npx vitest run`: toda bateria do mapa existe no `package.json`; toda bateria do `package.json` está numa tela ou nas `TRANSVERSAIS`; toda fonte existe; todo arquivo de `src/ui` está numa tela ou em `COMUNS`; todo `.cjs` de `tests/e2e/` é bateria, ajuda, ferramenta ou órfão declarado. Quem renomear ou apagar uma bateria, ou criar um componente, vê a falha e acerta o `mapa.cjs` no mesmo commit.

Como rodar (com `NODE_PATH=$(npm root -g)` na frente, como as outras):

```sh
npm run e2e:mexidas                      # o que mudou desde o HEAD (commits novos entram pelo ponto de partida, abaixo)
npm run e2e:mexidas -- <sha>             # desde o ponto de partida do ticket (o mesmo que E2E_DESDE=<sha>)
npm run e2e:mexidas -- <sha> --escolher  # só mostra as baterias escolhidas e por quê, sem rodar
E2E_JUNTAS=3 E2E_ECO=1 npm run e2e:mexidas   # como no e2e:tudo
```

O `e2e:mexidas` junta os commits desde o ponto de partida, o que está na árvore de trabalho e os arquivos novos sem commit. Sem argumento, só vê o que ainda não foi commitado: depois de commitar, passe o SHA de partida. A saída lista, por motivo, os arquivos que pesaram, as baterias escolhidas e, por modo, a tabela de tempos do orquestrador. O `e2e:tudo` e o `e2e:mexidas` montam os itens pelo mesmo `tests/e2e/itens.cjs`.

### Onde isso entra no `docs/agents/gestao.md`

Sem editar o arquivo agora, a proposta é acrescentar, depois da aprovação:

- no item 7 do briefing ("Como trabalhar"): "durante o trabalho, `npm run e2e:mexidas`; antes do push, `npm run e2e:tudo`. Com mudança visual, as capturas do modo visual das telas mexidas";
- em "Ao receber a entrega": "o `e2e:tudo` verde no branch atualizado, com a tabela de tempos no relatório";
- na conferência do card ("o card tem atenção redobrada"): as capturas da designer e do editor saem do modo visual da bateria do card, e não de um script à parte.

## Os tickets propostos

Cada fatia entra verde: a suíte e2e não fica pior do que estava antes dela.

1. **O helper `chegar.cjs` e o `abrir-o-card` como teste dele.** O `abrirTela`, o `abrirCard`, as tabelas `TELAS` e `APARELHOS`; o `abrir-o-card` passa a percorrer a tabela e volta a passar. O `producoes/comum.cjs` passa a chamar o helper no `abrir()` e no `cardDe()`. Entra verde porque o `abrir-o-card`, que hoje falha, passa, e nenhuma outra bateria muda. Bloqueado por: nada. Bloqueia: 2, 4, 9.
2. **As baterias do card voltam a passar pelo helper.** As 12 que esperam `.prod-bloco` e as 14 que não abrem ou não acham o card trocam o caminho próprio pelo `abrirTela` e o `abrirCard`. Fatias que entram verdes, cada uma com as suas baterias passando: a conversa (5), o texto do card (6), as outras do card nas Produções (`card-tela-cheia`, `dica`, `seletor-do-card`, `apagar-do-card`, `arte-do-trello`, `fora-do-texto`, `designer-do-card`, `volta-da-revisao`, `ao-vivo`), e a escrita que chega às Produções (`demonstracao`, `nascimento-da-producao`, `linha-do-tempo-da-escrita`, `revisao-do-bbb`). O `cards-de-filme` fica para o ticket 7. Bloqueado por: 1.
3. **As falhas próprias.** Diagnosticar e consertar `editor`, `filmes`, `tour-das-telas`, `temas`, `vitrine-fiel`, `raio-e-risco` e a parte `telas` das Produções; cada uma pode ser bug do app, e não do teste, e aí vira issue própria. Bloqueado por: nada (o `raio-e-risco` pode depender do 1). Bloqueia: 5.
4. **Os modos de conferência e visual.** O `variantes.cjs`, o `E2E_MODO` e o `CAPTURAS` ligando o visual; o `abrirTela` recebe a variante. Migrar os laços de tema, aparelho e estilo em lotes que entram verdes: o Hoje (7), o card (pelo `producoes/comum.cjs`), a escrita, a Pauta, o resto. Bloqueado por: 1. Bloqueia: 5, 8.
5. **O Hoje numa bateria e os estilos no `temas`** (feito no #554). Os casos 2 e 3: o `e2e:hoje` em partes, o Hoje de cada papel na volta do `temas`, o `raio-e-risco` como conferência do `temas`, os laços de estilo das outras só no modo visual. Bloqueado por: 3 e 4.
6. **O orquestrador comum e o `e2e:tudo`.** Tirar o orquestrador do `producoes.e2e.cjs` para um módulo comum e criar o `e2e:tudo`, 3 ao mesmo tempo, com a tabela de tempos. Entra verde porque só soma um comando; as baterias continuam as mesmas. Bloqueado por: nada (rende mais depois do 2). Bloqueia: 7, 8.
7. **Juntar as baterias com a mesma montagem.** Os casos 7, 8, 9, 10 e 11: `e2e:card-texto`, `e2e:conversa`, `e2e:escrita` em partes; o `sem-arquivo-no-card` dentro do `texto-no-card`; o `cards-de-filme` levado à parte `filmes`; os órfãos ligados ou apagados. Cada junção é uma fatia verde. Bloqueado por: 2 e 6. Entregue no #556: veja a seção "As baterias em partes".
8. **O mapa de tela para baterias e o `e2e:mexidas`.** O `mapa.cjs`, o teste do mapa no vitest e o comando da rodada curta, com o modo visual quando o diff mexe no visual. Bloqueado por: 4 e 6. Bloqueia: 10.
9. **A coerência num lugar só.** Os casos 4, 5 e 6: o `busca-no-topo` com todas as telas e as outras sem o `lugarDaLupa`; a unha e o check verde só na varredura do modo visual; o "nada vaza" e os erros da página dentro do helper. Bloqueado por: 1 e 4.
10. **O `gestao.md` e o briefing.** Acrescentar as três linhas da seção "Onde isso entra no `docs/agents/gestao.md`". Bloqueado por: 8.
