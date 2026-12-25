# Revisões do protótipo: tela Pauta

Esta é a checklist de UI da tela Pauta, tirada das seis rodadas do protótipo `pauta-do-dia` (branch `claude/prototipo-pauta-do-dia`). Ela confere só o que se vê e o que se faz na tela. As regras de funcionamento ficam no `GLOSSARY.md` e na spec.

A checklist vai inteira no briefing de cada ticket da tela. O agente marca cada item antes de subir, e o gestor confere cada um pelas capturas.

Ainda em escolha pelo usuário:

- o recado do dia (o lugar e a forma);
- a espera antes de espiar um dia (0,7 s, 1 s ou 1,5 s; o protótipo abre em 1 s).

## Componentes

- [ ] A tela usa as peças da vitrine (`docs/componentes.md`) sempre que o propósito é o mesmo.
- [ ] As peças novas esperam a decisão do usuário, uma por uma: a peça da vitrine muda ou ganha uma variação.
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

- [ ] O título é "Pauta", também no nome da página, nas dicas e para o leitor de tela.
- [ ] A linha do título tem o interruptor do código das versões e, para quem monta, o "Montar a pauta".
- [ ] A semana vem embaixo do que é da página, com o topo da Agenda: o título, a conta, o "voltar para hoje" e as setas.
- [ ] O seletor não muda de lugar quando o "voltar para hoje" aparece nem enquanto a semana é lida.
- [ ] A busca acha pela claquete, pela atração, pelo editor e pelo designer; o campo diz "Buscar claquete, editor ou designer".
- [ ] Os achados ficam em cima, num cartão por dia. O total soma os cartões e o que a lista "Para escalar" mostra.

## Para escalar

- [ ] Para quem monta, uma lista só, em cima da semana: as claquetes do dia aberto primeiro, depois as dos outros dias e, por fim, as sem dia.
- [ ] A claquete que já tem dia mostra o dia e abre o card.
- [ ] A claquete vai para um editor pelo arrasto ou pelo "Pôr em…", com o desfazer.
- [ ] Solta num dia sem editor ou na coluna Design, a claquete volta ao lugar e um aviso diz por quê.
- [ ] O dia que passou recebe claquete como os outros, no dia aberto, na espiada e no "Pôr em…".
- [ ] Para o editor, as claquetes sem editor ficam no fim da coluna Edição. O designer e quem só lê não as veem.

## Dia aberto

- [ ] O recado do dia vai de ponta a ponta, em cima das duas colunas.
- [ ] À esquerda fica a Edição e à direita o Design, cada uma com o ícone, o título e a conta de claquetes, na mesma altura.
- [ ] Sem largura para as duas (abaixo de 1240 px e no painel da espiada), a Edição vem em cima e o Design embaixo.
- [ ] O ícone de cada título fica no eixo das bolinhas, e o texto, na vertical dos nomes das pessoas.
- [ ] Dentro de cada coluna, um cartão por turno, na ordem do dia, com as pessoas separadas por um fio reto.
- [ ] No turno, as pessoas seguem a ordem do horário, também quem está sem claquete.
- [ ] A conta do cartão é o número de claquetes que ele mostra, também as do rascunho. A claquete de dois designers conta uma vez.
- [ ] A dica da conta do dia separa as claquetes: "7 com editor, 3 para escalar".
- [ ] A Minha pauta do editor é o primeiro cartão da Edição, e o editor não se repete no turno. A cabeça dela tem a altura das outras, com a conta numa linha.
- [ ] No Design, quem olha vem primeiro no turno dele, com o nome na cor de destaque.
- [ ] O designer com claquete e sem escala no dia fica no "Sem turno", o último cartão do Design, sem relógio nem horário.
- [ ] Os ausentes ficam no fim da coluna da equipe deles, com o título "Ausentes" em cima dos nomes. O motivo aparece só para o administrador.
- [ ] O designer ausente que ainda tem claquete aparece só no "Sem turno", com "ausente" no lugar do horário (para o administrador, o motivo).
- [ ] A equipe sem ninguém no dia mantém o título e uma frase no lugar dos turnos.
- [ ] O dia sem nada nas duas equipes mostra uma frase só. O dia que passou fica em branco.

## Pessoa no turno

- [ ] O editor e o designer usam a mesma peça: a bolinha, o primeiro nome e, na ponta direita, o relógio e o horário ("6h às 15h").
- [ ] Quem tem xará no dia, em qualquer das duas equipes, leva a inicial do último nome ("Victor L."). Se a inicial também se repete, leva o último nome inteiro ("Lara Pires").
- [ ] O nome aparece sempre inteiro: se não cabe ao lado do horário, o horário desce para a linha da ilha, ainda na ponta direita.
- [ ] Quem está no turno agora tem o horário mais forte e a barra embaixo dele, da largura exata do horário, cheia até a hora de agora.
- [ ] A dica e o leitor de tela dizem "no turno agora".
- [ ] A barra só aparece no dia de agora. Depois da meia-noite, ela segue no turno que começou na véspera.
- [ ] A ilha e as marcas ficam embaixo do nome do editor.
- [ ] Quem está no turno sem claquete aparece só para quem monta a pauta, com "fila vazia", nas duas equipes. O designer que olha sempre se vê no turno dele, em primeiro, também sem claquete.
- [ ] O "fila vazia" fica à mesma distância que a primeira claquete do que vem em cima: o nome, a ilha ou o aviso da ilha dividida.

## Claquete

- [ ] Na Edição, a claquete tem o nome com o código e, embaixo, a produção à esquerda e os designers e as versões à direita.
- [ ] Os designers e as versões ficam sempre alinhados à direita, sem se cobrir. Na coluna estreita, o "editando · falta H" vai para uma linha dele.
- [ ] A etapa só aparece por extenso quando falta fazer.
- [ ] A praça que é de todas as claquetes do turno vai uma vez na cabeça do cartão.
- [ ] No Design, a claquete é só a bolinha de estado e o nome com o código. A claquete de mais de um designer diz quantas artes são da pessoa.
- [ ] No Design, a data e o código da claquete ficam juntos na mesma linha ("31/12 (NAH)"). O "· 2 artes" pode descer.
- [ ] Com o mouse ou o foco numa claquete, a mesma claquete acende na outra coluna.
- [ ] O apelido fica no clique direito e no segurar.

## Semana e espiada

- [ ] O dia fechado mostra a bolinha de cada editor e, sempre ao lado dela, os pontos das etapas das claquetes.
- [ ] Com o mouse parado sobre um dia fechado, um anel se fecha em volta da conta dele e o dia abre num painel. Ao sair, o anel se abre antes de o painel fechar.
- [ ] O painel fica no vão entre o dia aberto e a borda da janela, sem cobrir o dia aberto. Se o vão tem menos de 240 px, ele fica com 240 px e cobre só o que falta.
- [ ] O painel não muda nenhuma coluna de lugar nem de largura.
- [ ] O dia vazio não abre painel.
- [ ] Com uma claquete na mão, a espiada funciona igual, e o painel recebe a claquete.
- [ ] O clique fixa o dia. A claquete clicada no painel abre o card e deixa aquele dia aberto.

## Rolagem

- [ ] Só a página rola: o dia aberto, os fechados e o painel da espiada têm a altura inteira do conteúdo, em toda largura.
- [ ] No computador, os cabeçalhos dos dias ficam presos no alto da janela. No tablet e no celular, fica preso o seletor dos dias.
- [ ] O fundo dos cabeçalhos só aparece com eles presos, e continua o fundo da página, em todos os estilos.
- [ ] A espiada com a página rolada abre logo embaixo do cabeçalho preso, e a página rola até o fim do painel.
- [ ] Rolar com o mouse parado não fecha o painel. Quando ele fecha, a página volta deslizando.
- [ ] O dia escolhido com a página rolada aparece do começo, com a página deslizando, no computador, no tablet e no celular.
- [ ] Na borda da janela, o arrasto rola a página, e a claquete cai em quem está embaixo do mouse.
- [ ] O foco do teclado nunca fica embaixo do cabeçalho preso.

## Para o glossário

Regra que muda com esta tela. A implementação a leva ao `GLOSSARY.md`; aqui ela não é item da checklist.

- **Conta da Pauta** (do dia, da equipe e do turno): conta as claquetes que a tela mostra a quem olha, também as que estão só no rascunho. Hoje, a claquete que está só no rascunho não conta. A claquete de mais de um designer conta uma vez em cada cartão e uma vez no total do Design.

## Para a implementação

O protótipo ainda não faz isto; a tela real faz.

- [ ] Duas trocas de dia seguidas, com até 0,3 s entre os cliques, não dão salto no computador. No protótipo, a página salta de 322 a 383 px, porque o segundo clique chega com a animação de altura do primeiro ainda correndo.
- [ ] No Design, quando o "· 2 artes" desce sozinho para a linha de baixo, ele perde o "·" e fica "2 artes".
