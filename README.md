# Capturas da Pauta nova

A tela da branch `claude/pauta-nova` ao lado do protótipo aprovado (`claude/prototipo-pauta-do-dia`). Em `lado-a-lado/`, o protótipo fica à esquerda e a tela real, à direita. Em `gestos/`, só a tela real. Todos os dados são fictícios.

## O que difere por causa dos dados

- **"AVID 22 também com…"** aparece no protótipo e não na tela: lá os dados fingem duas pessoas na mesma ilha em turnos diferentes, e a regra só avisa no mesmo turno.
- **"alterada às…"** só aparece com a pauta que vem do Teable, e a cena é só do PROMeiro.
- **Rumo Certo 28/12** não está no Para escalar porque, nestes dados, ela já tem dia.
- **"(AH)"** falta nas claquetes sem dia porque a cena não tem a planilha nem o roteiro delas.
- **Domingueira e Vale Prata** aparecem com outro designer: a mesma claquete se repete no protótipo com dados diferentes.

## Cada item da lista e a prova


### Componentes

- A tela usa as peças da vitrine (`docs/componentes.md`) sempre que o propósito é o mesmo. Prova: `docs/componentes.md` e a Vitrine; `tests/regras-de-ui.test.ts`.
- As peças novas, aprovadas pelo usuário: a peça da vitrine que serve ganhou uma opção. Prova: aprovadas pelo usuário; cada uma tem a linha no catálogo e a entrada na Vitrine.

### Página

- O título é "Pauta", também no nome da página, nas dicas e para o leitor de tela. Prova: o título, o caminho do topo e as dicas conferidos por script (a aba do navegador diz "PROMeiro" em toda tela, como antes); `e2e:pauta`.
- A linha do título tem o interruptor do código das versões e, para quem monta, o "Montar a pauta". Prova: capturas [`hoje-1440`](lado-a-lado/hoje-1440.png) e [`monta-1440`](lado-a-lado/monta-1440.png).
- A semana vem embaixo do que é da página, com o topo da Agenda: o título, a conta, o "voltar para hoje" e as setas. Prova: captura [`hoje-1440`](lado-a-lado/hoje-1440.png).
- O seletor não muda de lugar quando o "voltar para hoje" aparece nem enquanto a semana é lida. Prova: `e2e:troca-de-semana` (1 px no máximo, com a semana cheia, a vazia e o servidor lento).
- A busca acha pela claquete, pela atração, pelo editor e pelo designer; o campo diz "Buscar claquete, editor ou designer". Prova: capturas [`busca-1440`](lado-a-lado/busca-1440.png) e [`busca-designer-1440`](lado-a-lado/busca-designer-1440.png); `e2e:pauta`.
- Os achados ficam em cima, num cartão por dia. O total soma os cartões e o que a lista "Para escalar" mostra. Prova: capturas [`busca-1440`](lado-a-lado/busca-1440.png) e [`busca-designer-1440`](lado-a-lado/busca-designer-1440.png) ("11 achadas … com 1 para escalar").

### Para escalar

- Para quem monta, uma lista só, em cima da semana: as claquetes do dia aberto primeiro, depois as dos outros dias e, por fim, as sem dia. Prova: capturas [`hoje-1440`](lado-a-lado/hoje-1440.png) e [`sabado-1440`](lado-a-lado/sabado-1440.png); `tests/dia-da-pauta.test.ts`.
- A claquete que já tem dia mostra o dia e abre o card. Prova: captura [`hoje-1440`](lado-a-lado/hoje-1440.png); `e2e:pauta-sem-teable`.
- A claquete vai para um editor pelo arrasto ou pelo "Pôr em…", com o desfazer. Prova: captura [`arrasto`](gestos/arrasto.png); `e2e:pauta-sem-teable`; `tests/pauta-mover-servidor.test.ts`.
- Solta num dia sem editor ou na coluna Design, a claquete volta ao lugar e um aviso diz por quê. Prova: captura [`recusa`](gestos/recusa.png); conferido por script nos dois casos.
- O dia que passou recebe claquete como os outros, no dia aberto, na espiada e no "Pôr em…". Prova: conferido por script: o "Pôr em…" no dia aberto que passou e o arrasto na espiada dele.
- Para o editor, as claquetes sem editor ficam no fim da coluna Edição. O designer e quem só lê não as veem. Prova: capturas [`editor-1440`](lado-a-lado/editor-1440.png), [`designer-1440`](lado-a-lado/designer-1440.png) e [`le-1440`](lado-a-lado/le-1440.png); `e2e:pauta` (`SO=sobrou`).

### Dia aberto

- O recado do dia vai de ponta a ponta, em cima das duas colunas. Prova: captura [`dia-cheio-1440-escuro`](lado-a-lado/dia-cheio-1440-escuro.png).
- À esquerda fica a Edição e à direita o Design, cada uma com o ícone, o título e a conta de claquetes, na mesma altura. Prova: captura [`hoje-1440`](lado-a-lado/hoje-1440.png); medição de alinhamento (0 px entre os topos).
- Sem largura para as duas (abaixo de 1240 px e no painel da espiada), a Edição vem em cima e o Design embaixo. Prova: capturas [`dia-cheio-1024-claro`](lado-a-lado/dia-cheio-1024-claro.png), [`dia-cheio-390-claro`](lado-a-lado/dia-cheio-390-claro.png) e [`espiada-1440`](lado-a-lado/espiada-1440.png).
- O ícone de cada título fica no eixo das bolinhas, e o texto, na vertical dos nomes das pessoas. Prova: medição de alinhamento: 0 px nas seis larguras, claro e escuro.
- Dentro de cada coluna, um cartão por turno, na ordem do dia, com as pessoas separadas por um fio reto. Prova: captura [`dia-cheio-1440-escuro`](lado-a-lado/dia-cheio-1440-escuro.png).
- No turno, as pessoas seguem a ordem do horário, também quem está sem claquete. Prova: captura [`so-design-1440`](lado-a-lado/so-design-1440.png); `tests/dia-da-pauta.test.ts`.
- A conta do cartão é o número de claquetes que ele mostra, também as do rascunho. A claquete de dois designers conta uma vez. Prova: captura [`dia-cheio-1440-escuro`](lado-a-lado/dia-cheio-1440-escuro.png) (6 na Manhã, com a de dois designers uma vez); `tests/dia-da-pauta.test.ts`.
- A dica da conta do dia separa as claquetes: "7 com editor, 3 para escalar". Prova: conferido por script ("7 com editor, 3 para escalar").
- A Minha pauta do editor é o primeiro cartão da Edição, e o editor não se repete no turno. A cabeça dela tem a altura das outras, com a conta numa linha. Prova: captura [`editor-1440`](lado-a-lado/editor-1440.png); `e2e:pauta` (`SO=dia`).
- No Design, quem olha vem primeiro no turno dele, com o nome na cor de destaque. Prova: captura [`designer-1440`](lado-a-lado/designer-1440.png).
- O designer com claquete e sem escala no dia fica no "Sem turno", o último cartão do Design, sem relógio nem horário. Prova: captura [`hoje-1440`](lado-a-lado/hoje-1440.png) (Caio).
- Os ausentes ficam no fim da coluna da equipe deles, com o título "Ausentes" em cima dos nomes. O motivo aparece só para o administrador. Prova: capturas [`dia-cheio-1440-escuro`](lado-a-lado/dia-cheio-1440-escuro.png) (administrador) e [`le-1440`](lado-a-lado/le-1440.png) (sem o motivo); `e2e:montar-pauta`.
- O designer ausente que ainda tem claquete aparece só no "Sem turno", com "ausente" no lugar do horário (para o administrador, o motivo). Prova: captura [`ausente-1440`](lado-a-lado/ausente-1440.png) (Victor P.).
- A equipe sem ninguém no dia mantém o título e uma frase no lugar dos turnos. Prova: capturas [`so-edicao-1440`](lado-a-lado/so-edicao-1440.png) e [`so-design-1440`](lado-a-lado/so-design-1440.png).
- O dia sem nada nas duas equipes mostra uma frase só. O dia que passou fica em branco. Prova: captura [`vazio-1440`](lado-a-lado/vazio-1440.png); o dia que passou, conferido por script.

### Pessoa no turno

- O editor e o designer usam a mesma peça: a bolinha, o primeiro nome e, na ponta direita, o relógio e o horário ("6h às 15h"). Prova: captura [`hoje-1440`](lado-a-lado/hoje-1440.png).
- Quem tem xará no dia, em qualquer das duas equipes, leva a inicial do último nome ("Victor L."). Se a inicial também se repete, leva o último nome inteiro ("Lara Pires"). Prova: capturas [`apertado-1440`](lado-a-lado/apertado-1440.png) e [`so-design-1440`](lado-a-lado/so-design-1440.png); `tests/dia-da-pauta.test.ts`.
- O nome aparece sempre inteiro: se não cabe ao lado do horário, o horário desce para a linha da ilha, ainda na ponta direita. Prova: capturas [`apertado-1240`](lado-a-lado/apertado-1240.png) e [`apertado-736`](lado-a-lado/apertado-736.png).
- Quem está no turno agora tem o horário mais forte e a barra embaixo dele, da largura exata do horário, cheia até a hora de agora. Prova: captura [`hoje-1440`](lado-a-lado/hoje-1440.png); a barra e o horário com a mesma largura, por script.
- A dica e o leitor de tela dizem "no turno agora". Prova: conferido por script; `e2e:pauta` (`SO=dia`).
- A barra só aparece no dia de agora. Depois da meia-noite, ela segue no turno que começou na véspera. Prova: conferido por script com o relógio às 2h (só o turno das 22h às 6h aceso).
- A ilha e as marcas ficam embaixo do nome do editor. Prova: captura [`hoje-1440`](lado-a-lado/hoje-1440.png).
- Quem está no turno sem claquete aparece só para quem monta a pauta, com "fila vazia", nas duas equipes. O designer que olha sempre se vê no turno dele, em primeiro, também sem claquete. Prova: capturas [`so-design-1440`](lado-a-lado/so-design-1440.png), [`designer-1440`](lado-a-lado/designer-1440.png) e [`le-1440`](lado-a-lado/le-1440.png).
- O "fila vazia" fica à mesma distância que a primeira claquete do que vem em cima: o nome, a ilha ou o aviso da ilha dividida. Prova: captura [`dia-cheio-1440-escuro`](lado-a-lado/dia-cheio-1440-escuro.png); por script, 8 a 9 px nos dois casos.

### Claquete

- Na Edição, a claquete tem o nome com o código e, embaixo, a produção à esquerda e os designers e as versões à direita. Prova: captura [`hoje-1440`](lado-a-lado/hoje-1440.png).
- Os designers e as versões ficam sempre alinhados à direita, sem se cobrir. Na coluna estreita, o "editando · falta H" vai para uma linha dele. Prova: capturas [`apertado-736`](lado-a-lado/apertado-736.png) e [`dia-cheio-390-claro`](lado-a-lado/dia-cheio-390-claro.png).
- A etapa só aparece por extenso quando falta fazer. Prova: captura [`dia-cheio-1440-escuro`](lado-a-lado/dia-cheio-1440-escuro.png).
- A praça que é de todas as claquetes do turno vai uma vez na cabeça do cartão. Prova: captura [`dia-cheio-1440-escuro`](lado-a-lado/dia-cheio-1440-escuro.png) (G5 na cabeça da Manhã; a Madrugada, com duas praças, em cada claquete).
- No Design, a claquete é só a bolinha de estado e o nome com o código. A claquete de mais de um designer diz quantas artes são da pessoa. Prova: captura [`dia-cheio-1440-escuro`](lado-a-lado/dia-cheio-1440-escuro.png); `tests/pauta-mover-servidor.test.ts` e `tests/dia-da-pauta.test.ts`.
- No Design, a data e o código da claquete ficam juntos na mesma linha ("31/12 (NAH)"). O "· 2 artes" pode descer. Prova: capturas [`apertado-1240`](lado-a-lado/apertado-1240.png) e [`dia-cheio-390-claro`](lado-a-lado/dia-cheio-390-claro.png).
- Com o mouse ou o foco numa claquete, a mesma claquete acende na outra coluna. Prova: captura [`espelho`](gestos/espelho.png).
- O apelido fica no clique direito e no segurar. Prova: conferido por script no clique direito e no segurar com o dedo.

### Semana e espiada

- O dia fechado mostra a bolinha de cada editor e, sempre ao lado dela, os pontos das etapas das claquetes. Prova: captura [`apertado-736`](lado-a-lado/apertado-736.png).
- Com o mouse parado sobre um dia fechado, um anel se fecha em volta da conta dele e o dia abre num painel. Ao sair, o anel se abre antes de o painel fechar. Prova: capturas [`anel`](gestos/anel.png) e [`espiada-1440`](lado-a-lado/espiada-1440.png); `e2e:pauta` (`SO=sanfona`).
- O painel fica no vão entre o dia aberto e a borda da janela, sem cobrir o dia aberto. Se o vão tem menos de 240 px, ele fica com 240 px e cobre só o que falta. Prova: captura [`espiada-1440`](lado-a-lado/espiada-1440.png); por script, a 1240 e 1440 px.
- O painel não muda nenhuma coluna de lugar nem de largura. Prova: `e2e:pauta` (`SO=sanfona`).
- O dia vazio não abre painel. Prova: conferido por script.
- Com uma claquete na mão, a espiada funciona igual, e o painel recebe a claquete. Prova: captura [`painel-recebe`](gestos/painel-recebe.png).
- O clique fixa o dia. A claquete clicada no painel abre o card e deixa aquele dia aberto. Prova: conferido por script.

### Rolagem

- Só a página rola: o dia aberto, os fechados e o painel da espiada têm a altura inteira do conteúdo, em toda largura. Prova: `e2e:pauta` (`SO=sanfona`): nenhum bloco de dentro rola, no computador, no tablet e no celular.
- No computador, os cabeçalhos dos dias ficam presos no alto da janela. No tablet e no celular, fica preso o seletor dos dias. Prova: capturas [`rolada-1440`](lado-a-lado/rolada-1440.png) e [`rolada-768`](lado-a-lado/rolada-768.png); `e2e:pauta`.
- O fundo dos cabeçalhos só aparece com eles presos, e continua o fundo da página, em todos os estilos. Prova: captura [`rolada-retro-1440`](lado-a-lado/rolada-retro-1440.png); por script, invisível com a página no alto e visível com os cabeçalhos presos.
- A espiada com a página rolada abre logo embaixo do cabeçalho preso, e a página rola até o fim do painel. Prova: conferido por script.
- Rolar com o mouse parado não fecha o painel. Quando ele fecha, a página volta deslizando. Prova: conferido por script, quadro a quadro.
- O dia escolhido com a página rolada aparece do começo, com a página deslizando, no computador, no tablet e no celular. Prova: conferido por script a 1440, 1024 e 390 px.
- Na borda da janela, o arrasto rola a página, e a claquete cai em quem está embaixo do mouse. Prova: conferido por script.
- O foco do teclado nunca fica embaixo do cabeçalho preso. Prova: conferido por script, com 110 passos de Tab e Shift+Tab.

### Para a implementação

- Duas trocas de dia seguidas, com até 0,3 s entre os cliques, não dão salto no computador. No protótipo, a página salta de 322 a 383 px, porque o segundo clique chega com a animação de altura do primeiro ainda correndo. Prova: por script, quadro a quadro, com 60, 150 e 300 ms entre os cliques: a página desliza, com 159 px no maior passo de um quadro.
- No Design, quando o "· 2 artes" desce sozinho para a linha de baixo, ele perde o "·" e fica "2 artes". Prova: capturas [`apertado-1240`](lado-a-lado/apertado-1240.png) e [`dia-cheio-390-claro`](lado-a-lado/dia-cheio-390-claro.png).

## As outras cenas

- [`arrasto-desfazer`](gestos/arrasto-desfazer.png)
- [`dia-cheio-1240-claro`](lado-a-lado/dia-cheio-1240-claro.png)
- [`dia-cheio-1920-claro`](lado-a-lado/dia-cheio-1920-claro.png)
- [`dia-cheio-390-escuro`](lado-a-lado/dia-cheio-390-escuro.png)
- [`dia-cheio-768-claro`](lado-a-lado/dia-cheio-768-claro.png)
- [`dia-cheio-768-escuro`](lado-a-lado/dia-cheio-768-escuro.png)
- [`editor-390`](lado-a-lado/editor-390.png)
- [`editor-820`](lado-a-lado/editor-820.png)
- [`espiada-escuro-1440`](lado-a-lado/espiada-escuro-1440.png)
- [`hoje-1440-cyber`](lado-a-lado/hoje-1440-cyber.png)
- [`hoje-1440-gradientes`](lado-a-lado/hoje-1440-gradientes.png)
- [`hoje-1440-retro`](lado-a-lado/hoje-1440-retro.png)

## Os dois pedidos de 25/12/2026

O card da edição para todos e a Pauta sem citar o Trello. Dados fictícios.

- `card-da-edicao/designer-1440.png`: a designer clicou na coluna Edição.
- `card-da-edicao/sem-dia-1440.png`: a claquete do Para escalar que ainda não tem dia.
- `card-da-edicao/para-escalar-1440.png`: a lista sem o "no Trello". As de `lado-a-lado` foram refeitas depois, com a base nova (o recuo da barra e as iniciais centradas). O "no Trello" que aparece nelas é o do protótipo, à esquerda. As de `gestos` também foram refeitas.

Cada card tem a própria linha: em `card-da-edicao/para-escalar-1440.png`, a "Noite Sem Dia" do G5 e a de SP. O card não tem mais o seletor de praça. Nas capturas lado a lado, as claquetes do Rio levam "RIO" na frente, pela regra da praça, e o protótipo não as mostra assim.

`montar/`: o Montar a pauta com cada card na própria linha (dados fictícios).
