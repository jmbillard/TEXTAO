# Revisões do protótipo: arrastar um card sobre outro para juntar

Esta é a checklist de UI do Juntar pelo arrasto nas Produções (issue #608), tirada do protótipo `arrastar-para-juntar`. Na confirmação, o usuário escolheu a alternativa A, a tabela (19/12/2026). A checklist confere só o que se vê e o que se faz. As regras do Juntar (o que passa para o card que fica, o Trello, o Teable) ficam na spec e no `GLOSSARY.md`.

A checklist vai inteira no briefing de cada ticket que mexer no Juntar. O agente marca cada item antes de subir, e o gestor confere cada um pelas capturas.

## Componentes

- [ ] Decisão do usuário (19/12/2026): a confirmação é a alternativa A, a tabela com um valor por card e "os dois juntos" nas listas, em que o clique no valor escolhe o que fica. A comparação com os seletores (B) e o card como vai ficar (C) não entram.
- [ ] A confirmação é a peça nova `ConfirmarJuntar`, montada na `ConfirmacaoNoLugar`; ela lembra a `ConfirmarEntreCards` e difere nela pela tabela das escolhas.
- [ ] As artes e as alterações de cada coluna aparecem na `ListaDasArtes` com a `ArteDaProducao`, como no card aberto: a bolinha numerada e a feita riscada.
- [ ] Os designers aparecem na pílula da pessoa, a `PessoaNoCard`.
- [ ] Os anexos aparecem no `AnexosDoCard` em lista, como no card aberto.
- [ ] A dica da `ConfirmacaoNoLugar` ganhou a opção `dicaCurta`, sem o "No teclado,". O Juntar usa a opção; as outras confirmações ficam como estão.

## Confirmação do Juntar

- [ ] Sem texto em volta da tabela: sem a frase "Você soltou … escolha o que vem de cada um.", sem a linha "Igual nos dois, fica como está" e sem a tabela do PROMeiro, do Trello e do Teable.
- [ ] Ficam o título "Juntar dois cards", o par sai → fica com o "inverter", a tabela das escolhas e os botões.
- [ ] A linha do nome se chama "Nome / Claquete".
- [ ] Cada linha da tabela tem, antes do nome, o ícone da mesma parte no card aberto: Nome / Claquete com o da claquete, Prazo com o calendário, Descrição com o do texto, Roteiro com a folha, Artes com o do Design, Alterações com o lápis, Anexos com o arquivo e Designers com o das pessoas.
- [ ] As artes de cada coluna parecem a lista das artes do card, com o estado de cada arte na bolinha (a feita riscada), sem o "· feita" escrito.
- [ ] Na coluna "os dois juntos", a lista das artes se edita ali mesmo, com a edição da própria lista: o clique no nome abre o campo para renomear, e a lixeira apaga a arte.
- [ ] Os designers aparecem nas pílulas das pessoas: a bolinha das iniciais e o primeiro nome.
- [ ] Os anexos aparecem como no card aberto: a miniatura, o nome, quem mandou e quando.
- [ ] Ao lado dos botões, a dica diz só "Shift + Enter junta.", sem o "No teclado,".
