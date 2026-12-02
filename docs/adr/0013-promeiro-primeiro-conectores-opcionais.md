# O PROMeiro primeiro, conectores opcionais

Até aqui, o PROMeiro dependia do Trello para existir: a Produção só nascia de um card, o **aviso do Trello** era a
única fonte do que muda nela (ADR 0006, seções "O aviso do Trello volta como a única fonte (#322)" e "Ligado por
padrão (#375)"), os designers e os editores vinham do Teable, e a Pauta da edição lia do Teable. Sem essas conexões, o
roteiro escrito no PROMeiro nunca virava trabalho para a arte e para a edição, e não havia como mostrar o fluxo
inteiro rodando sozinho. Decisão do usuário (02/12, spec #421): **o PROMeiro é a fonte, e o Trello e o Teable são
conectores opcionais.** Esta decisão substitui, em parte, aquelas duas seções da ADR 0006: o aviso do Trello deixa de
ser a única fonte e passa a ser a fonte só quando o Trello está conectado.

- **Com o Trello conectado, o Trello ganha.** O aviso dele continua atualizando a Produção, e o que nasce no Trello (o
  pedido avulso feito lá, a prévia dos filmes, o que vem do n8n) continua entrando pelo aviso.
- **Sem o Trello, o PROMeiro é a única fonte.** Nada falha nem avisa por falta dele.
- **A Produção nasce no PROMeiro**, na **aprovação do roteiro** escrito nele, ligada ao roteiro e ao texto aprovado:
  na Entrada da arte e na Pauta, "para escalar". Com o Trello conectado, a aprovação cria o card lá também, guardado
  como referência. É o mesmo padrão do pedido avulso: tenta o Trello e, sem ele, a Produção fica no PROMeiro, sem
  aviso.
- **As pessoas vivem no PROMeiro.** Os designers e os editores ficam sempre no cadastro do PROMeiro; o Teable, quando
  conectado, recebe uma cópia.
- **A demonstração é o PROMeiro sem conectores**, com dados fictícios e um "recomeçar" na Configuração, nunca com
  conectores falsos.

**Opções consideradas.** Manter o Trello como a única fonte (como no #322) deixaria o PROMeiro sem funcionar sem ele e
a demonstração impossível sem um quadro. Montar a demonstração com conectores falsos foi rejeitado pelo usuário: ela
mostra o PROMeiro como ele roda sozinho.

**Consequências.** Continua a direção da ADR 0006 (a unidade é a Produção, e o card do Trello e o registro do Teable
são referências opcionais dela) e da ADR 0009 (as pessoas e os papéis no PROMeiro). O que o PROMeiro ainda lê do
Teable (a lista da seção "Ligado por padrão" da ADR 0006) e a Pauta da edição, que mora no Teable, passam a ter de
funcionar sem ele; cada ponto muda no ticket dele.
