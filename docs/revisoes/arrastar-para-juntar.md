# Revisões do protótipo: arrastar um card sobre outro para juntar

Esta é a checklist de UI do Juntar pelo arrasto nas Produções (issue #608), tirada do protótipo `arrastar-para-juntar`. Na confirmação, o usuário escolheu a alternativa A, a tabela (19/12/2026). A checklist confere só o que se vê e o que se faz. As regras do Juntar (o que passa para o card que fica, o Trello, o Teable) ficam na spec e no `GLOSSARY.md`.

A checklist vai inteira no briefing de cada ticket que mexer no Juntar. O agente marca cada item antes de subir, e o gestor confere cada um pelas capturas.

## Componentes

- [x] Decisão do usuário (19/12/2026): a confirmação é a alternativa A, a tabela com um valor por card e "os dois juntos" nas listas, em que o clique no valor escolhe o que fica. A comparação com os seletores (B) e o card como vai ficar (C) não entram.
- [x] A confirmação é a peça nova `ConfirmarJuntar`, montada na `ConfirmacaoNoLugar`; ela lembra a `ConfirmarEntreCards` e difere nela pela tabela das escolhas.
- [x] As artes e as alterações de cada coluna aparecem na `ListaDasArtes` com a `ArteDaProducao`, como no card aberto: a bolinha numerada e a feita riscada.
- [x] Os designers aparecem na pílula da pessoa, a `PessoaNoCard`.
- [x] Os anexos aparecem no `AnexosDoCard` em lista, como no card aberto.
- [x] Decisão do usuário (22/12/2026): a dica curta, sem o "No teclado,", vale em todas as confirmações. As teclas com ícone também (25/12/2026). A opção `dicaCurta` da `ConfirmacaoNoLugar` deixa de existir.
- [x] Decisão do usuário (23/12/2026): em todas as confirmações, o Shift + Enter confirma com o foco em qualquer lugar da janela (ou da confirmação que abre no lugar), e também quando um clique num texto tira o foco de tudo. O foco abre no Cancelar, e o Enter ali cancela. Com o botão desligado, o Shift + Enter não faz nada.
- [x] O balão da pessoa (`PessoaNoCard`), aberto dentro de uma janela, fica por cima dela e cabe na tela: sem espaço embaixo do nome, abre em cima.
- [x] A pessoa tem a mesma cor no quadro e na tabela.
- [x] O sinal do arrasto (o contorno, a etiqueta e a conta) é a peça nova `JuntarNoArrasto`, em volta do `QuadroDasProducoes`; no app, entra no próprio quadro.

## Arrasto

- [x] Ao levantar o card, nenhum outro anda: o lugar de onde ele saiu fica aberto, do tamanho dele, sem a marca baixa ao lado da vaga.
- [x] No meio do card de baixo (a metade central da altura), nenhum card sai do lugar, venha o ponteiro de cima, de baixo ou dos lados, no Kanban e na Lista.
- [x] Depois de 0,3 s parado no meio, o card no ar encolhe para uma etiqueta com o nome dele, e o card de baixo ganha o contorno e fica legível. A etiqueta fica fora do card de baixo: sob ele no mouse, em cima dele no dedo.
- [x] Embaixo da etiqueta, a pílula "Segure para juntar" conta os 2 s num anel. Quem só passa por cima não vê sinal nenhum.
- [x] Com 2 s parado, o card no ar volta ao lugar, partindo do ponteiro, e o Juntar abre. O Esc faz a mesma volta, sem abrir nada.
- [x] Decisão do usuário (23/12/2026): solto no meio antes dos 2 s, o card cai naquela coluna, logo embaixo do card de baixo, qualquer que tenha sido o caminho.
- [x] Enquanto o ponteiro está no meio, a coluna do card de baixo fica no laranja do "cai aqui", e o lugar de onde o card saiu fica em cinza.
- [x] Nas bordas de cima e de baixo do card (um quarto da altura cada) e nos vãos, a vaga abre 0,2 s depois de o ponteiro parar ali, em `--rapido`, e muda a ordem.
- [x] Vale sempre o card que a pessoa vê embaixo do ponteiro. Com o ponteiro andando, nenhum card sai do lugar, e a vaga que já estava aberta fica como está, também quando ele para no meio de um card.
- [x] A vaga aberta é o lugar onde o card cai até o ponteiro sair dali (10 px), mesmo que um card passe por baixo dele.
- [x] Parar numa borda ou num vão, ver a vaga abrir e seguir para outro card ou outro vão acerta o que está na tela, no Kanban e na Lista, com a página rolada e com a vaga aberta em outra coluna.
- [x] Sobre um card de outra praça, depois de 2 s aparece "Só junta cards da mesma praça.", sem contorno. A partir do aviso, soltar em qualquer ponto daquele card não muda nada.
- [x] Rolar durante o arrasto tira o sinal e recomeça a conta com o card que ficou embaixo do ponteiro.
- [x] Com o movimento reduzido, tudo troca direto, e só o anel da conta anda.
- [x] Decisão do usuário (23/12/2026): no tablet, o dedo parado 2 s sobre outro card abre o Juntar; arrastar sem segurar continua sendo a rolagem. No celular (até 600 px), o arrasto só muda a ordem e a coluna, sem sinal nenhum.

## Confirmação do Juntar

- [x] Sem texto em volta da tabela: sem a frase "Você soltou … escolha o que vem de cada um.", sem a linha "Igual nos dois, fica como está" e sem a tabela do PROMeiro, do Trello e do Teable.
- [x] Ficam o título "Juntar dois cards", o par sai → fica com o "inverter", a tabela das escolhas e os botões.
- [x] A linha do nome se chama "Nome / Claquete".
- [x] Cada linha da tabela tem, antes do nome, o ícone da mesma parte no card aberto: Nome / Claquete com o da claquete, Prazo com o calendário, Descrição com o do texto, Roteiro com a folha, Artes com o do Design, Alterações com o lápis, Anexos com o arquivo e Designers com o das pessoas.
- [x] As artes de cada coluna parecem a lista das artes do card, com o estado de cada arte na bolinha (a feita riscada), sem o "· feita" escrito.
- [x] Na coluna "os dois juntos", a lista das artes se edita ali mesmo, com a edição da própria lista: o clique no nome abre o campo para renomear, e a lixeira apaga a arte.
- [x] Os designers aparecem nas pílulas das pessoas: a bolinha das iniciais e o primeiro nome.
- [x] Os anexos aparecem como no card aberto: a miniatura, o nome, quem mandou e quando.
- [x] Decisão do usuário (25/12/2026): o rodapé da confirmação em janela é o das outras janelas do app: os botões na ponta direita, o Cancelar só em texto e depois o principal, que encosta na vertical da borda direita da tabela e do ×. O fio de cima e o recuo de baixo são os do `DialogoRecriar`. A confirmação que abre no lugar, dentro do card, continua com os botões à esquerda.
- [x] Decisão do usuário (25/12/2026): a dica, à esquerda no rodapé, mostra as teclas com o ícone de cada uma (⇧ Shift e ↵ Enter), em letra do tamanho do texto da janela, e diz só o que elas fazem: "junta". Sem o "No teclado,". No celular, a dica some.
- [x] Decisão do usuário (25/12/2026): a janela tem o botão de fechar (×) no canto de cima, à direita, na linha do título. Ele faz o mesmo que o Cancelar e o Esc, e fica à vista com a tabela rolada.
- [x] O campo vazio no card que fica e preenchido no que sai vem marcado no preenchido, também depois do inverter.
- [x] Sem anexo, o "nenhum anexo" tem o tamanho e o tom dos outros vazios da tabela.
- [x] O topo e o botão dizem "entregues": "1 de 4 artes entregues" e "1 arte entregue sai do card". O número do topo é o do card na tela: as artes e as alterações juntas, e a arte de vários tipos uma vez.
- [x] A arte entregue que não fica no card aparece na coluna dela com o risco em cinza e o "sai", e o botão conta quantas saem. A arte renomeada continua no card e não conta.
- [x] A arte entregue num card e por fazer no outro aparece entregue em "os dois juntos" e na coluna escolhida.
- [x] O inverter mantém as escolhas e as artes renomeadas e apagadas.
- [x] O título, o par e os botões ficam sempre à vista, e só a tabela rola, com o cabeçalho das colunas preso. A rolagem fica dentro do recuo da janela, longe do canto arredondado.
- [x] Sem a permissão do prazo no card que fica, o prazo do outro card aparece desligado, com o motivo na dica, e o do card que fica continua escolhido.
- [x] Decisão do usuário (25/12/2026): depois de juntar, a conversa do card que fica mostra os comentários dos dois cards em ordem de data, com as respostas embaixo do comentário delas, e a janela não ganha texto novo por isso.
- [x] A arte de vários tipos aparece item a item, com o tipo no nome ("HOJE (RDP)", "HOJE (CRT)"), e cada uma se renomeia e se apaga sozinha.
- [x] No leitor de tela, cada opção diz a coluna ("do que fica", "do que sai", "os dois juntos") e se cada arte está entregue.
- [x] Se a resposta do servidor se perde, a janela confere se juntou antes de dizer qualquer coisa: juntados, ela fecha e a caixinha do Desfazer aparece.
- [x] Cada linha da tabela é uma parada do Tab, e as setas trocam a opção.
- [x] O Desfazer que para no meio, porque o Trello falhou, termina sozinho, e nenhuma arte some enquanto isso.
- [x] O comentário ou o arquivo que chega ao servidor durante o juntar vai para o card que fica.
- [x] O aviso atrasado de arquivamento, depois de um juntar que não valeu, não tira o card da tela, e o card volta no Trello.
- [x] O que o Trello recusa voltar 5 vezes vira um aviso na Manutenção das Pendências, e os dois cards ficam livres.
