# Revisões do protótipo: tela Pauta

Esta é a checklist de UI da tela Pauta, tirada das seis rodadas do protótipo `pauta-do-dia` (branch `claude/prototipo-pauta-do-dia`). Ela confere só o que se vê e o que se faz na tela. As regras de funcionamento ficam no `GLOSSARY.md` e na spec.

A checklist vai inteira no briefing de cada ticket da tela. O agente marca cada item antes de subir, e o gestor confere cada um pelas capturas.

Decidido pelo usuário depois das rodadas: o recado do dia fica no topo, de ponta a ponta sobre as duas colunas; a espiada abre em 1 segundo; as peças novas estão aprovadas.

As capturas citadas ficam na branch `claude/pauta-nova-capturas`, o protótipo à esquerda e a tela à direita. "Por script" é a tela aberta no navegador com dados fictícios.

## Componentes

- [x] A tela usa as peças da vitrine (`docs/componentes.md`) sempre que o propósito é o mesmo. Prova: `docs/componentes.md` e a Vitrine; `tests/regras-de-ui.test.ts`.
- [x] As peças novas, aprovadas pelo usuário: a peça da vitrine que serve ganhou uma opção. Prova: aprovadas pelo usuário; cada uma tem a linha no catálogo e a entrada na Vitrine.
  - `ColunaDaEquipe`: lembra o `GrupoDoHoje`. Difere por não ter caixa própria e por não recolher.
  - `CartaoComFios`: lembra o cartão de grupo do Hoje. Difere pela cabeça mais baixa, sem ícone, e pela nota na ponta.
  - `BlocoDaPessoa`: lembra o bloco do editor da Pauta de hoje. Difere por servir às duas equipes, pelo horário na ponta e pela barra do turno.
  - `PessoaDaPauta`: é a `PessoaNoCard` com a bolinha neutra e a inicial do último nome para quem tem xará no dia.
  - `BolinhasQueAbrem`: lembra a `BolinhasDaArte`. Difere pelo clique, que abre o balão da pessoa.
  - `ClaqueteDaPauta`: é a claquete da Pauta de hoje em duas linhas.
  - `ClaqueteFina`: lembra a linha do painel "Designers do dia". Difere pela nota das artes.
  - `ListaParaEscalar` e `ClaqueteParaEscalar`: são a lista "Para escalar" de hoje com o dia, o designer e o clique que abre o card.
  - `PainelDeApoio`: é a caixa da coluna do Montar a pauta.
  - `TopoDaSemana`: é o `TopoDaAgenda` com as `SetasDoPeriodo` e o `VoltarParaHoje`.
  - `SanfonaComEspera`: é a `SanfonaDaSemana` com o anel da espera, o painel da espiada, os cabeçalhos presos e sem rolagem por dentro.

## Página

- [x] O título é "Pauta", também no nome da página, nas dicas e para o leitor de tela. Prova: o título, o caminho do topo e as dicas conferidos por script (a aba do navegador diz "PROMeiro" em toda tela, como antes); `e2e:pauta`.
- [x] A linha do título tem o interruptor do código das versões e, para quem monta, o "Montar a pauta". Prova: capturas `hoje-1440` e `monta-1440`.
- [x] A semana vem embaixo do que é da página, com o topo da Agenda: o título, a conta, o "voltar para hoje" e as setas. Prova: captura `hoje-1440`.
- [x] O seletor não muda de lugar quando o "voltar para hoje" aparece nem enquanto a semana é lida. Prova: `e2e:troca-de-semana` (1 px no máximo, com a semana cheia, a vazia e o servidor lento).
- [x] A busca acha pela claquete, pela atração, pelo editor e pelo designer; o campo diz "Buscar claquete, editor ou designer". Prova: capturas `busca-1440` e `busca-designer-1440`; `e2e:pauta`.
- [x] Os achados ficam em cima, num cartão por dia. O total soma os cartões e o que a lista "Para escalar" mostra. Prova: capturas `busca-1440` e `busca-designer-1440` ("11 achadas … com 1 para escalar").

## Para escalar

- [x] Para quem monta, uma lista só, em cima da semana: as claquetes do dia aberto primeiro, depois as dos outros dias e, por fim, as sem dia. Prova: capturas `hoje-1440` e `sabado-1440`; `tests/dia-da-pauta.test.ts`.
- [x] A claquete que já tem dia mostra o dia. Com dia ou sem, o clique abre o card. Prova: captura `hoje-1440`; `e2e:pauta-sem-teable`.
- [x] A claquete vai para um editor pelo arrasto ou pelo "Pôr em…", com o desfazer. Prova: captura `arrasto`; `e2e:pauta-sem-teable`; `tests/pauta-mover-servidor.test.ts`.
- [x] Solta num dia sem editor ou na coluna Design, a claquete volta ao lugar e um aviso diz por quê. Prova: captura `recusa`; conferido por script nos dois casos.
- [x] O dia que passou recebe claquete como os outros, no dia aberto, na espiada e no "Pôr em…". Prova: conferido por script: o "Pôr em…" no dia aberto que passou e o arrasto na espiada dele.
- [x] Para o editor, as claquetes sem editor ficam no fim da coluna Edição. O designer e quem só lê não as veem. Prova: capturas `editor-1440`, `designer-1440` e `le-1440`; `e2e:pauta` (`SO=sobrou`).
- [x] Pedido do usuário de 25/12/2026: nada na Pauta cita o Trello. A linha da claquete fica com o dia, a etapa, a falta do designer e a praça ("Produzindo · G5"). Aqui a tela difere do protótipo de propósito. Prova: `e2e:pauta` (`SO=rosto`).

## Dia aberto

- [x] O recado do dia vai de ponta a ponta, em cima das duas colunas. Prova: captura `dia-cheio-1440-escuro`.
- [x] À esquerda fica a Edição e à direita o Design, cada uma com o ícone, o título e a conta de claquetes, na mesma altura. Prova: captura `hoje-1440`; medição de alinhamento (0 px entre os topos).
- [x] Sem largura para as duas (abaixo de 1240 px e no painel da espiada), a Edição vem em cima e o Design embaixo. Prova: capturas `dia-cheio-1024-claro`, `dia-cheio-390-claro` e `espiada-1440`.
- [x] O ícone de cada título fica no eixo das bolinhas, e o texto, na vertical dos nomes das pessoas. Prova: medição de alinhamento: 0 px nas seis larguras, claro e escuro.
- [x] Dentro de cada coluna, um cartão por turno, na ordem do dia, com as pessoas separadas por um fio reto. Prova: captura `dia-cheio-1440-escuro`.
- [x] No turno, as pessoas seguem a ordem do horário, também quem está sem claquete. Prova: captura `so-design-1440`; `tests/dia-da-pauta.test.ts`.
- [x] A conta do cartão é o número de claquetes que ele mostra, também as do rascunho. A claquete de dois designers conta uma vez. Prova: captura `dia-cheio-1440-escuro` (6 na Manhã, com a de dois designers uma vez); `tests/dia-da-pauta.test.ts`.
- [x] A dica da conta do dia separa as claquetes: "7 com editor, 3 para escalar". Prova: conferido por script ("7 com editor, 3 para escalar").
- [x] A Minha pauta do editor é o primeiro cartão da Edição, e o editor não se repete no turno. A cabeça dela tem a altura das outras, com a conta numa linha. Prova: captura `editor-1440`; `e2e:pauta` (`SO=dia`).
- [x] No Design, quem olha vem primeiro no turno dele, com o nome na cor de destaque. Prova: captura `designer-1440`.
- [x] O designer com claquete e sem escala no dia fica no "Sem turno", o último cartão do Design, sem relógio nem horário. Prova: captura `hoje-1440` (Caio).
- [x] Os ausentes ficam no fim da coluna da equipe deles, com o título "Ausentes" em cima dos nomes. O motivo aparece só para o administrador. Prova: capturas `dia-cheio-1440-escuro` (administrador) e `le-1440` (sem o motivo); `e2e:montar-pauta`.
- [x] O designer ausente que ainda tem claquete aparece só no "Sem turno", com "ausente" no lugar do horário (para o administrador, o motivo). Prova: captura `ausente-1440` (Victor P.).
- [x] A equipe sem ninguém no dia mantém o título e uma frase no lugar dos turnos. Prova: capturas `so-edicao-1440` e `so-design-1440`.
- [x] O dia sem nada nas duas equipes mostra uma frase só. O dia que passou fica em branco. Prova: captura `vazio-1440`; o dia que passou, conferido por script.

## Pessoa no turno

- [x] O editor e o designer usam a mesma peça: a bolinha, o primeiro nome e, na ponta direita, o relógio e o horário ("6h às 15h"). Prova: captura `hoje-1440`.
- [x] Quem tem xará no dia, em qualquer das duas equipes, leva a inicial do último nome ("Victor L."). Se a inicial também se repete, leva o último nome inteiro ("Lara Pires"). Prova: capturas `apertado-1440` e `so-design-1440`; `tests/dia-da-pauta.test.ts`.
- [x] O nome aparece sempre inteiro: se não cabe ao lado do horário, o horário desce para a linha da ilha, ainda na ponta direita. Prova: capturas `apertado-1240` e `apertado-736`.
- [x] Quem está no turno agora tem o horário mais forte e a barra embaixo dele, da largura exata do horário, cheia até a hora de agora. Prova: captura `hoje-1440`; a barra e o horário com a mesma largura, por script.
- [x] A dica e o leitor de tela dizem "no turno agora". Prova: conferido por script; `e2e:pauta` (`SO=dia`).
- [x] A barra só aparece no dia de agora. Depois da meia-noite, ela segue no turno que começou na véspera. Prova: conferido por script com o relógio às 2h (só o turno das 22h às 6h aceso).
- [x] A ilha e as marcas ficam embaixo do nome do editor. Prova: captura `hoje-1440`.
- [x] Quem está no turno sem claquete aparece só para quem monta a pauta, com "fila vazia", nas duas equipes. O designer que olha sempre se vê no turno dele, em primeiro, também sem claquete. Prova: capturas `so-design-1440`, `designer-1440` e `le-1440`.
- [x] O "fila vazia" fica à mesma distância que a primeira claquete do que vem em cima: o nome, a ilha ou o aviso da ilha dividida. Prova: captura `dia-cheio-1440-escuro`; por script, 8 a 9 px nos dois casos.

## Claquete

- [x] Na Edição, a claquete tem o nome com o código e, embaixo, a produção à esquerda e os designers e as versões à direita. Prova: captura `hoje-1440`.
- [x] Os designers e as versões ficam sempre alinhados à direita, sem se cobrir. Na coluna estreita, o "editando · falta H" vai para uma linha dele. Prova: capturas `apertado-736` e `dia-cheio-390-claro`.
- [x] A etapa só aparece por extenso quando falta fazer. Prova: captura `dia-cheio-1440-escuro`.
- [x] A praça que é de todas as claquetes do turno vai uma vez na cabeça do cartão. Prova: captura `dia-cheio-1440-escuro` (G5 na cabeça da Manhã; a Madrugada, com duas praças, em cada claquete).
- [x] No Design, a claquete é só a bolinha de estado e o nome com o código. A claquete de mais de um designer diz quantas artes são da pessoa. Prova: captura `dia-cheio-1440-escuro`; `tests/pauta-mover-servidor.test.ts` e `tests/dia-da-pauta.test.ts`.
- [x] No Design, a data e o código da claquete ficam juntos na mesma linha ("31/12 (NAH)"). O "· 2 artes" pode descer. Prova: capturas `apertado-1240` e `dia-cheio-390-claro`.
- [x] Com o mouse ou o foco numa claquete, a mesma claquete acende na outra coluna. Prova: captura `espelho`.
- [x] O apelido fica no clique direito e no segurar. Prova: conferido por script no clique direito e no segurar com o dedo.
- [x] Pedido do usuário de 25/12/2026: a claquete da coluna Edição (no dia aberto, na Minha pauta, na espiada e na busca) e a do "Para escalar" abrem o card da edição, seja quem for que clicou. A da coluna Design abre pelo papel de quem usa, como antes. Quem não edita vê o card da edição, mas só faz o que já podia. Prova: `e2e:pauta` (`SO=rosto`), com designer, editor e administrador nas duas colunas.
- [x] Pedido do usuário de 25/12/2026: cada card aparece na própria linha. A claquete com card do G5 e card de SP são duas, cada uma com o dia, o editor, a etapa e a entrega dela, e o seletor "G5 | SP" saiu do card. A de SP termina em "SP", mesmo quando o card não o traz no nome; a do G5 não leva nada. O card de SP que não está na pauta fica no "Para escalar", mesmo com o do G5 num dia. A linha "PRACAS" vira uma por card, com o mesmo editor. O mesmo card nunca fica em duas claquetes. Prova: `tests/pauta-uma-linha-por-card.test.ts` e `tests/pauta-uma-linha-por-card-servidor.test.ts`; `e2e:pauta` (`SO=rosto`).
- [x] Revisão de 25/12/2026: ler a Pauta, gravar o Montar sem mexer, publicar e ler de novo dá a mesma pauta, com o Teable ou com o PROMeiro mandando no dia. A marca de editada e as etiquetas acompanham a claquete que muda de nome, e nenhuma info some. Prova: `tests/pauta-ida-e-volta-servidor.test.ts` (a tabela de casos) e `tests/nome-com-a-praca.test.ts`.

## Semana e espiada

- [x] O dia fechado mostra a bolinha de cada editor e, sempre ao lado dela, os pontos das etapas das claquetes. Prova: captura `apertado-736`.
- [x] Com o mouse parado sobre um dia fechado, um anel se fecha em volta da conta dele e o dia abre num painel. Ao sair, o anel se abre antes de o painel fechar. Prova: capturas `anel` e `espiada-1440`; `e2e:pauta` (`SO=sanfona`).
- [x] O painel fica no vão entre o dia aberto e a borda da janela, sem cobrir o dia aberto. Se o vão tem menos de 240 px, ele fica com 240 px e cobre só o que falta. Prova: captura `espiada-1440`; por script, a 1240 e 1440 px.
- [x] O painel não muda nenhuma coluna de lugar nem de largura. Prova: `e2e:pauta` (`SO=sanfona`).
- [x] O dia vazio não abre painel. Prova: conferido por script.
- [x] Com uma claquete na mão, a espiada funciona igual, e o painel recebe a claquete. Prova: captura `painel-recebe`.
- [x] O clique fixa o dia. A claquete clicada no painel abre o card e deixa aquele dia aberto. Prova: conferido por script.

## A linha e o card

- [x] A linha escrita por alguém nunca some por causa de outra: se o card é de outra linha do dia, ela aparece como está escrita, sem card. Prova: `tests/pauta-sorteada-servidor.test.ts`, com 300 pautas sorteadas em cada modo (carga inicial, Teable e virada).
- [x] Publicar um dia não muda o que se via nos outros, e publicar de novo não muda nada. O dia e a semana mostram o mesmo. Prova: o mesmo teste.
- [x] O nome só ganha a praça na gravação quando a linha é, sem dúvida, a dona do card. Prova: o mesmo teste e `tests/pauta-ida-e-volta-servidor.test.ts`, com 1, 20, 21, 22 e 28 dias entre as duas linhas, nos dois sentidos.
- [x] Com o dia já publicado e o Teable mandando, dar editor à claquete que estava sem editor a tira da vaga. Prova: `tests/pauta-ida-e-volta-servidor.test.ts`.
- [x] A marca de editada e as etiquetas de uma "PRACAS" só valem nas linhas que saíram dela. Prova: o mesmo teste.
- [x] O cartão do Teams não anuncia como mudança a "PRACAS" que se separou nem a linha que ganhou o "SP". Prova: `tests/montar-pauta-teams-servidor.test.ts`.

## Rolagem

- [x] Só a página rola: o dia aberto, os fechados e o painel da espiada têm a altura inteira do conteúdo, em toda largura. Prova: `e2e:pauta` (`SO=sanfona`): nenhum bloco de dentro rola, no computador, no tablet e no celular.
- [x] No computador, os cabeçalhos dos dias ficam presos no alto da janela. No tablet e no celular, fica preso o seletor dos dias. Prova: capturas `rolada-1440` e `rolada-768`; `e2e:pauta`.
- [x] O fundo dos cabeçalhos só aparece com eles presos, e continua o fundo da página, em todos os estilos. Prova: captura `rolada-retro-1440`; por script, invisível com a página no alto e visível com os cabeçalhos presos.
- [x] A espiada com a página rolada abre logo embaixo do cabeçalho preso, e a página rola até o fim do painel. Prova: conferido por script.
- [x] Rolar com o mouse parado não fecha o painel. Quando ele fecha, a página volta deslizando. Prova: conferido por script, quadro a quadro.
- [x] O dia escolhido com a página rolada aparece do começo, com a página deslizando, no computador, no tablet e no celular. Prova: conferido por script a 1440, 1024 e 390 px.
- [x] Na troca de semana, com a seta à vista, a rolagem não muda e a seta fica embaixo do mouse, também quando a semana nova é mais curta. Com a seta fora da janela, a semana nova aparece do começo, com o cabeçalho dos dias parado. A altura que segurava a página sai quando a pessoa rola para cima, sem salto. Prova: `e2e:troca-de-semana`, quadro a quadro, com a seta, o teclado e o gesto.
- [x] A claquete solta onde não pode volta para a lista com o aviso do porquê. Prova: `e2e:pauta-sem-teable`, com a animação ligada.
- [x] Na borda da janela, o arrasto rola a página, e a claquete cai em quem está embaixo do mouse. Prova: conferido por script.
- [x] O foco do teclado nunca fica embaixo do cabeçalho preso. Prova: conferido por script, com 110 passos de Tab e Shift+Tab.

## Para o glossário

Regra que mudou com esta tela, já no `GLOSSARY.md`.

- **Conta da Pauta** (do dia, da equipe e do turno): conta as claquetes que a tela mostra a quem olha, também as que estão só no rascunho. Antes, a claquete que estava só no rascunho não contava. A claquete de mais de um designer conta uma vez em cada cartão e uma vez no total do Design.

## Para a implementação

O protótipo não faz isto; a tela real faz.

- [x] Duas trocas de dia seguidas, com até 0,3 s entre os cliques, não dão salto no computador. No protótipo, a página salta de 322 a 383 px, porque o segundo clique chega com a animação de altura do primeiro ainda correndo. Prova: por script, quadro a quadro, com 60, 150 e 300 ms entre os cliques: a página desliza, com 159 px no maior passo de um quadro.
- [x] No Design, quando o "· 2 artes" desce sozinho para a linha de baixo, ele perde o "·" e fica "2 artes". Prova: capturas `apertado-1240` e `dia-cheio-390-claro`.
