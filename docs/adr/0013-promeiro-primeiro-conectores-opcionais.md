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
- **O roteiro que chega de fora vira Produção no Enviar da revisão** (#584). Com o Trello conectado, o Enviar cria o
  card lá e guarda a referência, como sempre. Sem o Trello, o Enviar cria a Produção no PROMeiro, ligada ao roteiro,
  na Entrada da praça, com as artes do texto revisado: o mesmo nascimento da aprovação, sem card e sem aviso.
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

**A demonstração (#428).** Sobe com `DEMO=1`, num banco à parte (`demonstracao/demonstracao.db`), e só as variáveis
dela passam para o app: nenhuma de conector chega, mesmo preenchida. Os dados de partida entram pelas rotas das telas
(cada pedido como uma das pessoas fictícias, com o relógio andando para a linha do tempo ficar crível), e o recomeçar
troca o banco por um novo. **O acesso** é a exceção à ADR 0010, só com `DEMO=1`: a senha da demonstração (`DEMO_SENHA`,
ou o JWT do Access conferido no lugar dela) e, depois, a escolha de uma das pessoas fictícias; a sessão é a mesma da
rede local (cookie `HttpOnly`, `SameSite=Strict`, na memória, com o limite de tentativas). Na demonstração, a entrada
da rede local e o modo de teste não valem; fora dela, as rotas `/api/demo/*` não existem. Um seletor de pessoas sem
senha, ou o `PERFIL_LOCAL`, foram descartados: abririam a demonstração a qualquer um na rede.

**O acabamento (#436).** "Nada falha nem avisa por falta dele" vale também para o texto: sem o Trello ou sem o Teable
configurados (pelas variáveis: a chave e o token do Trello; o endereço e o token, ou o Postgres, do Teable), o servidor
diz quais conectores há (`conectores`, no `/api/eu` e nas Conexões) e nenhuma tela cita o que falta: o ciclo do roteiro
diz "na produção", a revisão só a etapa, a página das praças é "Praças" (sem o Card), e o Sistema fica sem as seções
de conector e não acende por elas. Vale em qualquer instância, não só na demonstração; com os conectores, nada muda.
Só na demonstração, os nomes embutidos que trazem nome real ganham um nome neutro (o tipo de arte "Logo da emissora"):
o vocabulário do PROMeiro de verdade não muda. **Os Filmes** dependem do Teable (a agenda e o banco) e do n8n (a
prévia): semear filmes fictícios pediria um conector falso, que esta decisão rejeita, então a tela não aparece sem os
dois (nem pelo endereço, que leva ao Hoje), e a página Filmes da Configuração sai junto quando também não há o Trello.

**O n8n, o GitHub e o Teams (#437).** A mesma peça (`conectores`) diz também o n8n (o endereço da leitura dos filmes
ou o token da foto da planilha), o GitHub (o token e o repositório do Andamento) e o Teams. Sem o n8n, o Montar a pauta
não fala da foto da planilha que ninguém manda; sem o GitHub, o Andamento fica no Sistema com o aviso do que falta, e
só a demonstração, que ignora as variáveis do stack, o tira (a seção e a página; #448, decisão do usuário); sem o Teams, saem a página Teams da Configuração e o Cartão do Teams da Edição. O Teams não tem
variável: os endereços ficam na Configuração › Teams (#388), e é nela que ele se liga, então a página existe em toda
instância de verdade e só a demonstração, que ignora os conectores, fica sem. Pelo mesmo motivo (ela ignora as
variáveis do stack), a demonstração não mostra o "Pode apagar do Portainer" nem diz onde a chave-mestra mora.

**O botão principal da revisão (#485).** O Enviar, o Atualizar e o Próximo saem de um núcleo só,
`src/modelo/botaoDaRevisao.ts`, que guarda esta decisão no botão: o Enviar existe com o envio ao Trello ligado, no
exemplo do tour e na versão que herdou a Produção (#426), mesmo sem o Trello; sem o Trello configurado, nem a barra do
polegar nem o aviso do envio falam dele.

**O Enviar sem o Trello (#584).** Deixa de valer a regra de cima de que o Enviar só existe com o envio ao Trello ligado
ou com a Produção herdada. Agora o Enviar existe também em toda instância sem o Trello configurado, e cria a Produção
no PROMeiro (o servidor responde "enviado", sem card). Por isso, sem o Trello, a revisão do roteiro de fora não fica
mais em "Na revisão, ainda sem card" com o Próximo no lugar do Enviar: o estado diz só "Na revisão", o botão não leva o
logo do Trello e a dica fala da Produção. O Trello configurado sem a lista do envio continua no Próximo, com o aviso do
que falta. Vale para o app inteiro; a demonstração, sem conectores, ganha o mesmo Enviar.

**A Fila e o card que já existe (#571).** O roteiro aprovado continua virando card e entrando na Fila ao mesmo tempo
(#426). O que muda: ele deixa de contar na Fila (e de ser o próximo da tecla R) quando a Produção dele é entregue. A
revisão que falta não some: o roteiro fica na lista da Fila, e o card mostra "falta revisar" no Chegou e no card
aberto, com o caminho para a revisão, enquanto o envio do roteiro estiver "herdado". O Produzir continua livre antes da
revisão. As opções recusadas pelo usuário: o Produzir só depois da revisão (prende a arte ao revisor) e deixar como
estava (o número da Fila parado, lido como ruído nos testes).

**A demonstração só mostra telas com dado e função (#583).** Sem o Teable, as Duplicadas e os Padeiros e a Correção de
grafia não têm o que manter; os Roteiros do editor ficam vazios para todos. Na demonstração, essas telas saem do menu
do perfil, do topo e da página Edição da Configuração, e o endereço delas leva ao Hoje com um aviso curto. Os dados de
partida ganham o que faltava: uma campanha com Produções e um roteiro de fora na Fila, com atração, data, redator,
editor e artes. Fora da demonstração, nada muda. As opções recusadas: dar dado a todas as telas (custa mais e muda de
onde vem o editor do roteiro).

**O cadastro de atrações se edita só no PROMeiro (16/12).** A atração (o nome, a categoria e as pastas de output e de
projeto) mora no PROMeiro, como as pessoas. O Teable recebe uma cópia do que muda no PROMeiro, mas só manda dados ao
PROMeiro na carga inicial de cada tabela. Por isso uma edição feita direto no Teable nunca chega, e o card continua com
os caminhos antigos. Decisão do usuário: a atração se edita na Configuração › Atrações, e a tabela de atrações do
Teable serve só para leitura. A opção recusada foi trazer do Teable o que mudou lá, relendo sob pedido ou avisando a
diferença.
