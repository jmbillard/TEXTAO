# PROMeiro

A ferramenta da equipe de arte da Globo Promo para receber os roteiros (claquetes), revisar as artes pedidas e
mandar cada um para produção no Trello, com o registro no banco (Teable, base PROMeiro).

## Roteiro e revisão

**Classificação indicativa**:
O selo da faixa etária da obra, no padrão estabelecido por lei (o quadrado na cor da faixa com a letra e a idade, ex.: "A12"
no amarelo). O editor marca o selo na edição (por exemplo, "na 1ª cena"). Ele deveria vir no texto do roteiro, mas nem
sempre vem: quem escreve reaproveita a edição que já tem o arquivo e não indica (04/12/2026). O PROMeiro mostra o selo só
dentro do roteiro.
_Evitar_: selo (sozinho), etiqueta

**Claquete**:
A chamada que pede arte, com **id próprio** no PROMeiro, criado quando ela nasce (ADR 0015): junta o roteiro (todas as
versões), as **letras da chamada** (A, B…), a Produção e o **apelido**. A praça é do card, não da
Claquete: cada praça nasce como outra Claquete, e cards de praças diferentes (o filme e a sessão que o passa) podem
ser **associados** à mesma Claquete. O **nome da claquete** é
o texto que a identifica para as pessoas: o nome da atração (ou a key dela) e, quase sempre, a data (`Chef(Fut)3/11`).
O nome não tem ano e pode se repetir de um ano para o outro; o id não. O ano da data é o do dia de
referência (o da entrada da Produção ou, sem ele, hoje); a data que ficaria mais de 9 meses à frente é do ano anterior, e a
que passou há mais de 6 meses, do seguinte. "26/12" lido em 1º de janeiro é do dezembro que passou; "5/12" lido em maio, do
dezembro que vem. Na pauta, vale o ano mais perto do dia da linha. Fora do PROMeiro (Teable, Trello) só existe o
nome. Onde o texto abaixo fala da claquete lida, escrita ou casada, é o nome.
Ganhar claquete própria é o que faz de algo uma atração. Do nome do arquivo que entra na Fila, o PROMeiro tira só a
data, a **letra da chamada** e a **versão do roteiro** (o versionamento: "D", "B V2"); nada mais vira dado (#334): nem
as **versões da chamada** (o código entre parênteses no fim só aparece nas telas, como está escrito), nem o ano, nem letras ou números soltos (CCXP, 2026, VT2). O nome continua aparecendo como
está. A data do nome é lida **pelo contexto** (#342): quando os números permitem mais de uma leitura de dia e mês, vale
a que cai mais perto de hoje (no relógio de Brasília), numa janela de 7 dias atrás até 92 dias à frente, e o número
que sobra é a versão do roteiro. "26_12_2", lido em dezembro, é 26/12, versão 2; "CCXP_26_3_12" é 3/12 em dezembro e
26/3, versão 12, em março. Sem leitura na janela, a data fica vazia, sem chute (nem a data da redação): a Fila diz
"data a confirmar" e pede "Confirme a data", com as leituras possíveis como botões ("26/12?", "12/2?", #346; um toque
confirma) e o seletor de data. O nome continua como está ("5 6" fora da janela aparece como "5/6"). O **período**
"26_12 a 10_1" (também com "-", "até" ou "_a_") fica inteiro na claquete ("26/12 A 10/1") e vira o ano; o do mesmo mês,
"8 A 20/9", também é período ("28 A 3/1", com o dia do começo maior que o do fim, começa no mês de antes, em 28/12), e o dos dias ligados por "e" também (#405): "FDS(ESPORTE)5 E 6/12" (também "5e6/12" ou
"5 e 6/12") é o período de 5/12 a 6/12, e "5, 6 E 7/12" vai do primeiro ao último dia. O período vale se qualquer parte
dele cruza a janela, e não só pelo começo (#346: com hoje em 1/12, "20_11 a 20_12" vale). Ele aparece como período na Fila, na revisão e no card, e com "até 20/9" junto do dia na
agenda e na pauta; para ordenar e cruzar com a pauta e as Produções, vale o começo.
O roteiro aberto de fora sem atração reconhecida tem como título o nome do arquivo escrito como claquete (#461): as
palavras coladas se separam, o prólogo solto vira o complemento e a data ganha a barra (`NovelaPrologo11_4.docx` →
"Novela(Prologo)11/4"); o "(PRO)" das versões vem da pauta, nunca do nome. A claquete que a Fila tira do mesmo nome
continua como era.
_Evitar_: título, nome do roteiro

**Estrutura da claquete** (decisão do usuário, 03/12/2026):
A claquete tem duas partes de nome, mais os dados:
- A **cabeça** é o que fica fora do parêntese, no início: a atração ou o quadro de um programa (`Fant`, `S.Tarde`,
  `Domingao`, `Vert`). É a parte mais importante, e é nela que a **key** é procurada primeiro.
- O **complemento** é a informação secundária, entre parênteses, logo depois da cabeça: `Domingao(dp Fut)` é a chamada
  do Domingão que avisa que ele passa depois do futebol; `Vert(Quem Ama/F1)` é uma vertical que chama a novela Quem Ama
  e a corrida de F1.
- Depois vêm a data, a letra da chamada, a versão do roteiro, o código das **versões da chamada** e a praça.

O reconhecimento da atração segue a prioridade de fora para dentro. Vale a key da cabeça, mesmo quando uma key mais
longa atravessaria o parêntese (`Fut(Brasileirao)` é do Futebol, pela key FUT). Sem key na cabeça, vale o nome da
atração escrito nela. Sem nada na cabeça, o PROMeiro procura dentro do complemento, e assim por diante. O que acha lá
dentro é só **sugerido**: a claquete fica sem atração, com a de dentro em primeiro na escolha, até alguém confirmar. A
key que começa na cabeça e entra no parêntese (`Falas(Negras)`, key FALAS NEGRAS) também só é sugerida, antes das de
dentro. A praça escrita na frente não é cabeça: em `Rio Fut(Brasileirao)` a cabeça é `Fut`, e em `Rio(Chef)Manut`,
em que a cabeça é só a praça, o primeiro parêntese vale como cabeça (#448).

A cabeça pode trazer **mais de uma atração**. Como o nome do arquivo não aceita barra, elas vêm separadas por espaço,
traço ou underline (`Tempo Nostra`, `Tempo-Nostra`, `Tempo_Nostra`; a barra só aparece no que é digitado). `Tempo/Nostra` chama as duas novelas do Vale a Pena
Ver de Novo (Além do Tempo e Terra Nostra). A Produção fica ligada às duas, como no Teable. As pastas, a categoria e o
resto vêm das duas: quando são iguais (o caminho de Além do Tempo é o de Terra Nostra), aparecem uma vez só. Como o espaço também separa as palavras de uma atração só (`Encontro com…`), o PROMeiro acha as
keys na cabeça pela mais longa primeiro, e o que sobra sem key não vira atração.

O complemento é parte do nome e diferencia as peças. `Domingao(dp Fut) 6/12` e `Domingao 6/12` são duas claquetes, com
duas Produções, da mesma atração. O mesmo vale para `Fant(Interpol)` e `Gala 6/12 (Making Maes)`. O complemento só deixa
de ser nome quando é um código do **universo dos códigos de versão** (#442), como `(AH)`, ou quando parece um, feito
só de letras soltas e grafias desse universo (`(A/H)`, `(AH DP)`, `(DIA / P)`): aí ele é o código das **versões da
chamada** e sai do nome, da chave dos cruzamentos e do caminho das pastas. Palavra e abreviação fora do universo
(`(Trailer)`, `(INST)`, `(GERAL)`, `(PIL)`, `(TEASER)`, `(Dai)`, `(Making Maes)`) são complemento (#448).
_Evitar_: subtítulo, versão (para o complemento)

**Apelido** (da claquete):
O nome que o PROMeiro mostra no lugar do nome da claquete, em todas as telas, e as **versões** que a claquete sabe. Um
por **Claquete** (pelo id, ADR 0015), com ou sem roteiro no PROMeiro: vale para o roteiro, as letras e a Produção
dela e para as linhas da pauta que casam com essas Produções (a linha
sem Produção mostra o nome da planilha). O roteiro que cai numa
Produção que já existe e a letra nova usam o apelido que já existe; o roteiro que abre Produção nova, com o mesmo nome
(a do ano seguinte), nasce sem apelido.
Dado por qualquer pessoa logada. Vale só dentro do PROMeiro: o Trello e o Teable continuam com a claquete original,
que aparece ao passar o mouse e na ficha, com "voltar ao original". As versões ficam no apelido como dado, com a
origem: as da **planilha da edição** (o código da claquete na linha da pauta) valem sobre tudo, porque a pauta manda
(#442); sem elas, as feitas à mão (as versões à mão e, sem elas, o código digitado no fim do nome do apelido, que conta
como à mão) e, sem nada disso, as **versões lidas** do roteiro (#334). O código no apelido não vence a pauta. O código entre parênteses no nome da claquete aparece em toda lista quando a planilha e o posto à mão não dizem, e vale sobre o do roteiro (a letra ou o código solto no nome, não). "Voltar ao inicial" tira as
feitas à mão. Editar as versões à mão ("dar as versões") está escondido em todas as telas até a coordenação esclarecer o
assunto; as já guardadas continuam valendo. No card da agenda, o apelido se dá pelo **lápis** ao lado da claquete (com
o mouse; no celular, sempre, no card aberto) e pelo menu do clique direito, sem o link de texto. O apelido pode ter
só as versões, sem nome novo (a claquete fora da planilha e sem versão no roteiro, ou sem roteiro, recebe as dela assim).
Os apelidos guardados pelo nome, de antes do ADR 0015, foram descartados (sem migração).
_Evitar_: alias, nome novo, key (a key é da atração)

**Roteiro**:
O texto da chamada com a claquete, o redator, a data e as artes sublinhadas. Chega de fora (Word, RTF, PDF ou colado)
ou nasce **escrito no PROMeiro** pelo redator; nos dois casos é o mesmo Roteiro e, depois do **Enviar**, segue igual
para a fila.
_Evitar_: script, documento, rascunho

**Roteiro aberto** (#478, #482):
O Roteiro enquanto alguém o tem aberto para ler ou mudar, na escrita ou na revisão: o texto e a meta de agora, quem
mais está nele (a sala ao vivo, quando há servidor) e o que falta gravar. Ele se grava sozinho: um instante depois da
última mudança e, com algo por gravar, de uma vez quando a pessoa sai. Só quem mudou alguma coisa assina o Roteiro;
abrir para ler, o que chega dos colegas e o que o app atualiza sozinho não assinam. Os **marcos** do histórico
(exportou, restaurou a versão, desfez a volta) vão com a gravação, e nenhum marco toma o lugar de outro que ainda não
foi gravado. Restaurar uma versão do texto e desfazer a volta são do Roteiro aberto. Restaurar não desfaz a troca de nome
da atração: a versão volta com o nome que a atração dela tem agora, e a que era de outra atração volta com a outra.
Enquanto o texto não chegou da sala, nada se grava (a folha ainda vazia nunca vai por cima do texto). Sem a sala (sem o servidor, ou quem só lê o
Roteiro que nunca teve sala) é o mesmo Roteiro aberto, com as mesmas regras.
_Evitar_: documento aberto, sessão de edição, rascunho

**Sendo escrito**:
O Roteiro escrito no PROMeiro antes de ir para a **aprovação do roteiro** (o **Mandar para aprovar**, #425) e, depois
dela, até o primeiro **Enviar**: ainda não está na fila nem na pauta. O roteiro mandado continua sendo escrito para o
Enviar, mas o ciclo o mostra no passo da aprovação (em aprovação, para corrigir, aprovado). Pode ser visto pela
equipe ou só por quem escreve, à escolha do redator; quem aprova lê o mandado, mesmo fechado. Cada Enviar seguinte do mesmo Roteiro é uma **versão do roteiro**
nova (ou uma **letra** nova, se a chamada já foi liberada para exibição). O autor **descarta** o próprio Roteiro sendo
escrito (na lixeira do item em "Roteiros" e no menu do roteiro, na folha), com o desfazer; depois do Enviar, quem o
apaga é o administrador (quem apaga o Roteiro de outra pessoa), que apaga qualquer um. O Roteiro **em branco** (sem
título e sem texto nenhum) some sozinho quando o autor sai dele; o servidor confere que ainda está em branco.
_Evitar_: rascunho, documento novo, excluir (o Roteiro sendo escrito se descarta)

**Folha** (a exibição da escrita):
Uma das três exibições do Roteiro escrito no PROMeiro, no seletor da folha de escrita (**Texto · Colunas · Folha**):
só a folha, com a cara dos .docx de hoje, na visão de agora (em colunas, a tabela de bordas pretas). O .docx baixado
sai igual a ela. Não confundir com a **folha de escrita**, que é a tela inteira.
_Evitar_: modo limpo, limpo (o nome de antes)

**Dock** (#612):
A coluna de controles à esquerda da folha de escrita e das Produções: só o que muda o jeito de ver e o que aparece
(o **Workspace**, o layout, a folha, as listas, os filtros), sem informação. Fica aberta, com os nomes, ou recolhida,
só com os ícones, lembrada no aparelho; sem espaço ao lado, abre por cima. No celular em pé, vira uma faixa.
_Evitar_: barra lateral, menu lateral, painel

**Workspace** (#612):
O arranjo da folha de escrita para uma etapa do trabalho, escolhido na **Dock** (ou com Alt+1, Alt+2, Alt+3):
**Decupagem** (as Colunas, os Arquivos e a Decupagem), **Escrita** (o texto, a claquete, o tempo e as artes) e
**Revisão** (as páginas e os comentários). O último escolhido vale para os próximos roteiros. O nome fica em inglês,
como aparece na tela.
_Evitar_: modo (o **modo Folha** é outra coisa), perfil, área de trabalho

**Lista da lateral** (#612):
Cada cartão à direita da folha de escrita: a claquete, os Arquivos (o Material, na edição), o tempo, as artes e a
Decupagem. A **Dock** mostra ou esconde cada uma; à vista, ela ainda pode ficar recolhida (só o título).
_Evitar_: painel, aba, widget

**Gaveta** (das listas, #612):
As **listas da lateral** quando a janela não tem espaço ao lado da folha (a grade média): ficam fechadas e abrem por
cima da folha, pelos ícones da **Dock**. O Esc e o clique fora fecham a gaveta.
_Evitar_: lateral flutuante, drawer

**Pino** (o comentário na folha, #612):
O comentário preso a um ponto da folha de escrita: um trecho inteiro do texto ou um ponto de uma imagem colada. Liga-se
no Comentar na folha da **Dock**; o próximo clique na folha diz onde fica.
_Evitar_: alfinete, marcador

**Textura do papel** (#262):
O que as folhas do PROMeiro levam por cima do papel: na folha de escrita e na folha da revisão, os **pontos** finos na grade do
texto (#460: o passo é a entrelinha, e cada linha cai numa fileira); nas outras (a ficha da fila, a tira de rascunho, a
prévia), as fibras e o grão.
Cada pessoa escolhe **com** ou **sem** em Configuração › Preferências, junto do tema; fica lembrada no servidor e vem **com** de fábrica. Sem
a textura, a folha fica **lisa**: o mesmo fundo claro e a mesma sombra. Vale no **estilo** Clássico; nos outros, a folha
é lisa.
_Evitar_: fundo de papel, granulado

**Estilo** (o tema visual, #265):
A pele do PROMeiro, escolhida por pessoa em Configuração › Preferências, ao lado do **tema** (claro ou escuro) e da **textura do papel**:
**Clássico** (o de sempre e o de fábrica), **Gradientes**, **Careta**, **Retrô 8-bit** e **Cyberpunk**. Fica lembrado no
servidor. O estilo muda as cores, as letras e a forma das peças, nunca o layout das telas. Fora do Clássico, a folha fica
lisa. Cada estilo funciona no claro e no escuro: são as 10 combinações.
_Evitar_: tema (que é o claro e o escuro), skin, pele

**Enviar** (o roteiro):
O momento em que o Roteiro escrito no PROMeiro ganha a **claquete** conferida e entra na fila, para a arte revisar, e na
pauta, para a edição. Guarda como o texto estava em cada envio. Desde o #425, o botão da folha antes da aprovação é o
**Mandar para aprovar**, no mesmo lugar (e na barra do polegar, no celular). Desde o #426, o Enviar é parte da
aprovação: o aprovado vai sozinho para a fila, com a claquete que o painel proporia (a arte confere na revisão), e a
Produção nasce. O botão Enviar (e a rota) fica só para o escrito enviado antes da aprovação existir.
_Evitar_: publicar, mandar para o Trello

**Mandar para aprovar** (o botão):
O botão da folha de escrita, no lugar do Enviar, que leva o roteiro sendo escrito (ou o para corrigir) à **aprovação do
roteiro**. Qualquer redator do roteiro manda (quem escreve nele). Espera o texto salvo; o roteiro em branco não vai.
Desde o #433, o roteiro só vai com o **título** e com a **praça**: sem um deles, o botão fica apagado, o clique diz o
motivo ("Falta a praça…", "Falta o título…") e leva ao que falta, e o servidor recusa (`faltaParaMandar`). Com o título
obrigatório, nenhum card nasce "SEM CLAQUETE".
O balão que ele abre também avisa, sem barrar, quantos trechos **parecem arte e não estão sublinhados** (o **Palpite de
arte** que ninguém confirmou nem recusou, #645); o clique leva ao primeiro.
_Evitar_: enviar para aprovação, submeter

**Aprovação do roteiro**:
O passo em que o Roteiro escrito no PROMeiro é aprovado ou reprovado pelo **aprovador**. Os estados: **sendo escrito**
→ **em aprovação** (qualquer redator do roteiro manda) → **para corrigir** (reprovado; os redatores corrigem e mandam
de novo) → **aprovado**. Ao reprovar, o aprovador pode deixar **comentários** presos aos trechos, um motivo geral ou
nada. A aprovação faz a **Produção** nascer, ligada ao roteiro: na Entrada da arte e na Pauta, **para escalar**; com o
Trello conectado, o card nasce lá também. O texto mudado depois de aprovado vira uma versão nova, que pede aprovação
de novo, e a Produção continua onde está. O roteiro que chega de fora não passa por ela (ADR 0013): a Produção dele
nasce no Enviar da revisão, com o card no Trello quando há o Trello, e só no PROMeiro quando não há (#584).
No servidor (#426), aprovar põe a cópia na fila (o roteiro que a arte revisa, "herdado": a Produção já existe, e a
revisão leva as artes a ela, ao card quando há) e faz a Produção nascer na Entrada da praça do roteiro, com as artes do
texto aprovado. Com o Trello, o card nasce na lista de entrada da praça (o envio de sempre) e a ligação fica guardada;
sem ele, nada falha nem avisa. A reaprovação troca a cópia pela versão seguinte (a V2), sem outra Produção nem outro
card; a linha do tempo da Produção conta o aprovou, o texto mudado e a versão nova aprovada.
Desde o #433: a **praça** se escolhe na folha, a qualquer momento até a aprovação (veja **Praça**), e o aprovador a
vê e pode trocá-la antes de aprovar; a Produção nasce na Entrada dessa praça. A **reaprovação** (o texto mudou depois
de aprovado) pergunta **"já foi liberada para exibição?"**, a mesma pergunta e a mesma regra do Enviar: não, é a versão
seguinte (V2); sim, a letra seguinte (B). Nos dois casos a Produção e o card continuam os mesmos, e a praça não muda.
Quando o Trello responde **"duplicado"** (a claquete já entrou hoje por outro caminho), o roteiro aprovado se liga à
Produção do card que já existe, em vez de nascer outra sem card: a Produção sem roteiro fica com ele; a que já tem o
dela continua com ele, e a cópia da fila fica com o card. Sem essa Produção no PROMeiro, nasce sem card, com o aviso.
A claquete proposta pelo título não repete a data ("Show da Tarde 3/12" vira "SHOW DA TARDE 3/12").
A linha do tempo da Produção conta também a escrita e os outros passos (#427: veja **Linha do tempo**).
Na página (#425), a **faixa da aprovação** no topo da folha mostra o estado (a `BolinhaDeEstado`), quem mandou e
quando, se é a **primeira ida** ou a **volta** (corrigido, ou o texto mudado depois de aprovado) e o motivo da
reprovação; para o aprovador, o **Aprovar** e o **Reprovar**. Mudar o texto de um aprovado (não o título, nem as marcas
e os comentários) o volta sozinho para "em aprovação", por quem mudou. Os avisos ficam no PROMeiro: o **Para aprovar** e
o **Voltou para você** do Hoje e a bolinha laranja no caminho dos Roteiros e no item da lista. Depois de aprovar ou
reprovar, o aprovador volta para a tela de onde abriu o roteiro (#645); por link direto, fica na folha. A regra é
`src/modelo/aprovacao.ts`; os passos ficam no SQLite (`servidor/aprovacao-do-roteiro.mjs`).
_Evitar_: revisão (é da arte), validação, liberar

**Para aprovar** (no Hoje):
O bloco do Hoje de quem tem "aprovar roteiro" (#425): os roteiros em aprovação, do que espera há mais tempo para o mais
novo, com quem mandou, há quanto tempo e se é a primeira ida ("primeira ida"), a volta corrigida ("voltou corrigido") ou
o texto mudado depois de aprovado. O toque abre a folha, com a faixa da aprovação.
_Evitar_: fila de aprovação, pendências (as **Pendências** são a tela do Administrador)

**Locação**:
O lugar ou cenário onde a cena se passa, marcado no Roteiro; agrupa os trechos que vêm depois dele.
_Evitar_: lugar, cena

**Tipo do trecho**:
O que cada trecho (parágrafo) do Roteiro é: locução, sonora, trilha, para o locutor, arte, edição, produção, locação,
Design, o recado para o design (o tipo `comentario`; até 19/12/2026, "recado para a arte") ou texto (sem tipo). Fica guardado no trecho, com o **palpite** pelo texto (caixa alta é locução, "Nome, de
onde:" é sonora, "TRILHA/BG" é trilha; o **contato da produção**, o **caminho do MC**, os arquivos, as **avulsas** e a
**duração da chamada** são produção, e o cabeçalho das colunas sozinho, "ILUSTRA" ou "TEXTO", fica sem tipo, #461) marcado como não confirmado, com "?", até a pessoa confirmar ou trocar. O
Roteiro que chega de fora não guarda tipo: vale a arte ou a etiqueta que cobre o trecho inteiro e, sem elas, o palpite.
Nas colunas, cada tipo tem a sua: vídeo (arte, edição, produção, recado), áudio (locução, sonora, trilha, para o
locutor, texto) e a locação na linha inteira.
_Evitar_: estilo, formato, bloco

**Recado** (no Roteiro):
Um aviso dentro do texto do Roteiro para a edição, a produção ou a arte. Não é lido (fica fora da locução e do tempo) e
vai junto no **Enviar**: a fila recebe o recado como a etiqueta da revisão, a mesma dos roteiros que chegam de fora. O
recado para a edição é o trecho de edição, e o recado para a produção, o trecho de produção (as orientações que elas já
leem); o recado para o design (o Design, até 19/12/2026 "recado para a arte") é o tipo de trecho `comentario`, que na
revisão é a etiqueta "recado" (Ctrl+Shift+M). Na folha, o `/comentario` pergunta qual: "Recado para… edição / produção
/ design" ou "Comentário sobre o texto" (o **Comentário**). Decidido pelo usuário em 28/11/2026; o nome Design, em
19/12/2026.
_Evitar_: nota, observação, comentário (o comentário é a conversa)

**Comentário** (no Roteiro escrito):
A conversa presa a um trecho do Roteiro escrito no PROMeiro: o comentário, as respostas e o resolver (que se desfaz).
Toda pessoa que lê o roteiro comenta, também quem só lê o texto. Fica fora do texto e acha o trecho pelo que ele diz
(a âncora), mesmo com o texto reescrito em volta. O **@nome** chama alguém dos cadastros, e quem foi chamado (e o redator,
quando comentam no roteiro dele) ganha o **aviso**, a bolinha laranja em "Roteiros" e no comentário, que some quando a
pessoa vê. Não vai no **Enviar**. Não é o **recado** (o aviso dentro do texto, que vai), nem a etiqueta de recado do
roteiro que chega de fora.
_Evitar_: nota, observação, anotação

**Conversa do card**:
Os comentários da Produção no card aberto universal, no painel ao lado do card (#246), da arte e da edição, que todos
veem. O fio é o do **comentário** da escrita (responder, o @nome), sem trecho. Quem escreveu edita ("editado") e apaga
a qualquer momento; o administrador também apaga o dos outros; o apagar se desfaz. Quem foi chamado com @ ganha o
**aviso** na bolinha das Produções do topo, que leva ao card com a conversa aberta. Os **novos** são os dos outros desde
a última vez que a pessoa abriu a conversa daquele card: o balão do cabeçalho sacode e mostra "N novos" (não é a
bolinha da etapa), e a conversa abre sozinha. O texto escrito e não enviado continua no campo quando a conversa ou o
card fecham, até recarregar a página (#645). Fica só no PROMeiro: não vai ao Trello nem entra na linha do tempo.
_Evitar_: chat, mensagens, comentários do Trello

**Arquivo da conversa**:
O arquivo que vai junto de um comentário da **conversa do card** (#526, #527, #529): qualquer arquivo até 30 MB, colado
(Ctrl+V), solto na conversa ou escolhido no clipe ao lado do campo (no celular, também a câmera). O texto fica opcional.
A imagem aparece em miniatura no comentário, e o toque nela abre a tela cheia, com as setas para as outras imagens da
conversa (#528). O resto aparece num cartão com o nome e o tamanho. O PDF abre numa aba nova, como no anexo do card; o
resto baixa com o nome original. O SVG, o HTML, os scripts e o tipo desconhecido só baixam: nunca abrem na página. O
PROMeiro guarda no banco, como o **anexo** (entra no backup), com o tipo da conversa: sozinho, não vai ao Trello. O
"pôr no card" (#530), de quem mexe nos anexos do card, copia o arquivo para os anexos do card, com quem pôs, e a cópia
vai ao Trello como os outros; o anexo guarda de que arquivo veio, a mensagem mostra "no card" e pôr de novo não
duplica. Apagar o comentário apaga o arquivo, com o mesmo desfazer (a cópia posta no card fica); o aviso da menção diz o que veio ("uma
imagem", "roteiro.pdf", "mensagem de voz, 0:42: “Oi, tudo bem…”", "uma imagem e dois arquivos"). A **mensagem de voz** (#529) é o áudio
gravado no microfone ao lado do clipe, até 5 minutos, com a duração guardada junto; ela e todo áudio aparecem num
player, que toca na página. A **transcrição** (#531) é o texto da mensagem de voz: o PROMeiro manda o áudio a um fluxo
do n8n (`N8N_VOZ_TRANSCREVER`) e grava o que volta junto do arquivo; aparece embaixo do player ("Transcrição a
caminho…" até chegar) e o aviso da menção mostra o começo dela. Sem o fluxo, ou com o n8n fora, a voz fica sem ela.
_Evitar_: anexo (é o do card), mídia

**Bloco de decupagem**:
Uma linha do Roteiro que aponta um trecho do bruto para a edição: o bloco e o timecode de entrada (HH:MM:SS:FF) e, se
houver, o de saída e a observação (`BL 01 - 00:08:23:18 - 00:08:29:20`, `BL 03 - 00:03:39:26 no palco`). Vale "BL1",
"BL 01", hífen ou travessão, com ou sem a saída. No roteiro aberto para ler (#228), os blocos viram a lista da lateral,
na ordem do texto, cada timecode com o copiar e o clique que leva à linha. Na **Decupagem**, cada bloco é um TC.
_Evitar_: corte, take, minutagem

**Decupagem**:
A lista dos TCs do texto do Roteiro, na ordem do material: cada TC uma vez por material, com o que é (a imagem, ou a
fala e quem fala), a origem, a saída quando há e as vezes que se repete. O mesmo TC em materiais diferentes (dois
capítulos) são dois TCs. É uma só (#460): de 1000 px para cima, o último cartão da lateral da escrita e da vista da
edição, e a seção embaixo do texto na tela do roteiro; abaixo disso e no celular, na folha que sobe pelo "···". Na
vista Folha, ela vem depois do texto, nas páginas. O clique leva ao trecho; quem escreve arrasta o TC para o texto para
repeti-lo.
O "aos 1'20''" do texto também é um TC (16/12/2026): entra na lista como o redator escreveu, na ordem do tempo com os
outros. Sem o "aos", 1'20'' é a duração da chamada e fica fora.
Quem decupa cola a decupagem na folha (#592), de um documento ou de uma planilha, e cada linha com TC vira um trecho
que entra na lista. `01:50 Seu Arlindo: Eu treinei…` é a sonora de Seu Arlindo; `00:02 Fogo acendendo` é a imagem. No
intervalo (`00:08:23:18 - 00:08:29:20 Plano aberto`), o segundo TC é a saída. A origem com o ponto sozinha na linha
(`(Cap.77/bl03) 03.59`) vale para a fala de baixo. Cada linha da planilha que abre com TC vira uma linha de texto: o TC
(com a saída, quando a segunda coluna é outro TC), quem fala, os dois-pontos e a fala.
_Evitar_: lista de takes, minutagem

**TC**:
O ponto no material bruto (o **timecode** da **ficha do texto**) onde a edição pega a imagem ou a fala. Só é TC o que
tem a forma de timecode e está onde o TC vai: a ficha, a sonora, a linha do bloco de decupagem. O número no começo de
uma locução ou de uma arte (`10.000 PESSOAS`, `20.50 REAIS`) é texto.
_Evitar_: minutagem, tempo, take

**Ficha do texto** (timecode, arquivo na rede e corte da edição):
O timecode ou o arquivo na rede que o texto do Roteiro vira sozinho, na folha de escrita e no roteiro que chega de fora
(só aparência: o texto fica como foi escrito; o clique abre o balão com o copiar). **Timecode**: `00:12:41:08`,
`00:12`, "aos 1'20''"; com ponto só quando o contexto diz que é o ponto no material (#461): a **avulsa** com o ponto
(`Av1 no Tc: 01.08`, também só `TC: 01.08`) e a origem entre parênteses com o ponto (`(Cap.77/bl03) 13.35`: o
capítulo, o bloco e o ponto; o nome e os dois-pontos depois são a sonora de quem fala). O número com ponto solto (preço,
versão, hora) não é timecode, nem a **duração da chamada**. Decidido em 04/12/2026: a edição na Globo é em .mxf 50 Mbps a 29,97 quadros, então os quadros (FF) vão de 00 a 29 e o ponto com dois números no material (`01.08`, `13.35`, `20.50`) é sempre minutos e segundos (MM.SS), lido como `00:MM:SS:00`, sem palpite. **Arquivo**: o caminho (`\\servidor\pasta`, `/Volumes/…`,
`smb://`), o **caminho do MC** e o nome do arquivo de vídeo ou de som (.mov, .mxf, .wav, .mp4, .aif); a ficha mostra
o nome, sem as pastas. O nome que o MC grava, com espaço antes do sublinhado (`NOVELA FICTICIA_NF077161_v2.mxf`: o
programa, o código e a versão), é um nome só quando está em caixa alta e começa a linha ou vem depois dos dois-pontos;
no meio da frase, o espaço separa as palavras.
_Evitar_: chip, link

**Corte da edição** (`/edit/`):
A marca `/edit/` no meio da sonora: ali a edição corta para outro trecho do material (#462). Vira a ficha do corte (a
tesoura, na cor da edição), no texto escrito no app e no roteiro que chega de fora. O que vem depois é outro pedaço:
mais fala (`… a horta... /edit/ e quem cuida dela…`) ou o ponto seguinte com a imagem (`/edit/ 03.59 Fulana e Beltrana
se olham`). O ponto logo depois do corte vira a ficha de timecode e leva, no balão, a origem da sonora (o capítulo e o
bloco: "(Cap.77/bl03) 03.59"). A **indicação da imagem** (o que vem depois da última frase com "+", como
`Palmas + Carão Sicrana` ou `+ Abraço`, e a descrição depois do ponto do corte) fica separada da fala: não é fala, não
conta no tempo da sonora nem como locução. O `/edit/` também sai da fala.
_Evitar_: barra, corte (sozinho, que é o da arte), take

**Avulsa** (no roteiro de novela):
Um dos arquivos do material que o roteiro lista, numerado (`Av1`, `Av2`), com o ponto onde a cena está
(`Av1 no Tc: 01.08`). Vira a ficha de timecode e o trecho é de produção (#461).
_Evitar_: arquivo solto

**Caminho do MC** (o material na rede):
Onde o material da chamada está na Mídia Central: "MATERIAL DISPONÍVEL NO MC, CAMINHO:" e, embaixo (ou depois dos
dois-pontos), as pastas separadas por " / ", com espaço nos nomes (`Projects / Main / PROMOCOES / … / CAP_077`). O
caminho, de `Projects` até o fim da linha, vira a ficha de arquivo; o rótulo, o caminho, os "Arquivos:" e as avulsas são
trechos de produção, nunca locução, mesmo em caixa alta (#461).
_Evitar_: link, pasta

**Ponto de montagem** (do MC):
Onde a Mídia Central está montada no computador de quem edita (`/Volumes/PROMO_MC` no Mac, `M:\` no Windows). A edição
responde uma vez, no Material da folha (#460), e a resposta fica naquele computador (cada ilha monta num lugar). O
copiar do **caminho do MC** leva o ponto na frente, na barra do sistema; o caminho que já diz onde está (o servidor, o
volume, a letra) fica como foi escrito.
_Evitar_: raiz, unidade

**Contato da produção**:
A linha `PRODUÇÃO: nome / telefone / e-mail` do roteiro: quem da produção responde pelo material. É um trecho de
produção (o tipo que já existe; não ganhou tipo próprio), nunca locução, mesmo em caixa alta. Onde ele aparece no card
fica para o protótipo #459 (decidido no #461).
_Evitar_: produtor, locução

**Duração da chamada**:
O tempo que a chamada tem de durar, no cabeçalho do Roteiro (`duracaoAlvoSeg`): "FECHAR COM 30''", "MÁX 30''",
"TEMPO: 30''", também com asteriscos na frente (`**tempo: 30”`, #461). No roteiro que chega de fora, a linha sai do
texto e vai para o cabeçalho; escrita na folha, é um trecho de produção, nunca locução. Não é timecode.
_Evitar_: minutagem, tempo de leitura (o tempo de leitura é a estimativa pelo texto)

**Voltar** (do roteiro aberto):
O voltar do roteiro aberto para ler leva para de onde a pessoa veio (a Pauta no mesmo dia, na mesma visão e na mesma
rolagem, com a ficha aberta se ela estava; as Produções; a campanha; a lista de Roteiros), e o rótulo diz o destino.
O mesmo mecanismo para toda tela que abre o roteiro; só o link aberto direto, sem origem, cai em Roteiros (#228).

**Referência**:
Uma imagem de inspiração presa ao Roteiro (a foto de um ator, um frame, um print). Vai junto no **Enviar**, mas não é
arte a produzir e não entra na lista de artes.
_Evitar_: arte, anexo

**Cadeado** (do texto, na revisão):
Na revisão, o texto do Roteiro fica como chegou (travado): só se marcam e classificam as artes. O cadeado, no canto da
folha (antes dos seletores **Coluna · Página** e **Marcações · Original**, na altura deles), destrava a edição do
texto para quem pode editar, só para quem o abriu e só enquanto está no roteiro: ao sair, volta a travar. A mudança
chega aos colegas pela sala ao vivo. Fica fora do celular, onde o texto é só de leitura.
_Evitar_: modo de edição, desbloquear

**Letra da chamada** (A, B, C…):
A letra que a chamada ganha quando volta para ajuste **depois de liberada para exibição** (a exibição já gravou o id,
e a versão não pode mais mudar): a chamada "vira letra", da A para a B, depois a C, e volta para avaliação. A claquete
começa sem letra, que vale como A. A **versão do roteiro** recomeça na V1 a cada letra nova (B, B V2, B V3…). "A gente
versiona a claquete quando a chamada ainda não foi entregue para exibição e precisa de ajuste. A chamada vira letra
quando já foi liberada pra exibição e precisa ser ajustada" (um produtor da Promo, em 27/11/2026). Não é uma das
letras do código das **versões da chamada** ((A) amanhã, (H) hoje): um "D" ou um "B V2" no nome do arquivo é a letra
(a chamada que já trocou até a D) e a versão do roteiro, nunca a versão da chamada D (dia). Por isso a planilha da
edição escreve a versão dia por extenso, "(DIA)" (#334). No nome do arquivo e da Produção, toda letra sozinha no fim é a
letra da chamada, também M, P, N e H: no card, na chave e na pasta ("Luta 25/10 N", nunca "Luta 25/10 (N)"). A letra A
logo depois da data (também com o ano, "-2", "V2", "Manut" ou a praça antes dela) sai do nome ("Luta 25/10 A" é "Luta 25/10"); noutro lugar ela é do nome
("Copa 28/12 Serie A"). Na pauta, o D sozinho também é a letra, como o B e o C; M, P, N, A e H
sozinhos são o código.
_Evitar_: versão (sozinha), opção

**Versão do roteiro** (V1, V2…):
Quantas vezes a chamada foi ajustada **antes de ser liberada para exibição**, dentro da mesma **letra da chamada**. O
ciclo: a claquete começa sem letra e sem versão (vale como A V1, que não aparece); um ajuste antes de liberar sobe a
versão (V2, V3…); liberada, um ajuste faz a chamada virar letra (B) e a versão volta à V1; um ajuste antes de liberar
de novo segue na letra (B V2, B V3…). A troca de trecho (AMANHÃ que vira HOJE, o filme que já passou) também é ajuste.
No PROMeiro, o ajuste é a **versão nova** que substitui a anterior na fila: "Substituir a anterior" pergunta "Essa
chamada já foi liberada para exibição?"; sim, a letra seguinte com a V1; não, a versão seguinte na mesma letra. A
resposta e a letra e a versão da anterior ficam guardadas no roteiro, e o card aberto da agenda deixa corrigir a
resposta (a letra e a versão são refeitas). O roteiro respondido "é v2" (o que atualiza o card que já estava na
produção da arte) é a V2: ao mandar, a Produção do card passa para ele, como no "herdar" da Fila (#515). A pergunta ("já está na produção: é uma v2?") olha primeiro as **Produções** do PROMeiro
(#355: a claquete pela chave e pela grafia comparável, nos últimos 3 meses, a mais nova primeiro), e o Teable só de
reserva. Os roteiros de antes, com a versão e sem letra, valem como A. O título e a claquete (no card, na agenda, nas Produções, na
Pauta, na Fila, na revisão e no editor) só mostram o que não é o início, e o card aberto também, no **selo da versão**, depois do nome e do
código das versões: "B", "V2", "B V2"; nunca "A V1". Regra revista em 07/12/2026 (#508; a de antes, "não de novo se o
nome já diz", saiu): o selo sempre aparece, e a letra e a versão escritas no fim do nome ("VEM AI 2027 V2", "… B",
"… B V2") saem do texto do nome na tela e ficam só no selo ("VEM AI 2027" + V2). É só a exibição: o nome guardado não
muda. O selo é a letra e a versão guardadas no roteiro; sem elas (a A V1, ou o roteiro que entrou como novo e só o nome
diz a versão), a que o nome diz. **Exportar não cria versão**: a versão do roteiro só muda pelo ciclo acima; as cópias
do texto que o PROMeiro guarda (a cada edição, envio ou restauração; exportar sem mudar o texto não guarda cópia) contam
só na linha do tempo da revisão, e o card mostra a versão do roteiro, a mesma do título ("V2 · qui 17:47 · 30''"; sem
nada na V1). Tudo que muda a versão do roteiro (a versão nova, a letra nova, a correção da resposta "já foi liberada?")
aparece na linha do tempo do card, com quem e quando ("Lia passou o roteiro para a V2", "Lia corrigiu a versão do
roteiro: V2 → B"). Não são as **versões da chamada** (o código "(AH)" no fim do nome).
**Regra (08/12/2026): a letra A e a V1 nunca aparecem na tela**, em lugar nenhum (selo, card, histórico dos envios, linha do tempo, dicas, avisos): só a partir da segunda, "B", "V2", "B V2". O início se diz "a primeira" ("Lia corrigiu a versão do roteiro: a primeira → B"). Vale só para a letra da chamada e a versão do roteiro: o "(A)" do código das **versões da chamada** é "amanhã" e continua aparecendo.
_Evitar_: revisão, histórico de versões (o que o editor guarda a cada mudança); "v3" da cópia do texto no card

**Selo da versão** (#508):
A pastilha no fim do título e da claquete que diz a **versão do roteiro** ("B", "V2", "B V2"; nada na A V1), em todo
lugar onde eles aparecem. Sempre com o complemento: o **selo** sozinho é o da faixa etária. A letra e a versão escritas
no fim do nome vão só nele, nunca no texto do nome.
_Evitar_: chip, marca da versão, selo (sozinho)

**Texto do roteiro** (no card):
O roteiro lido dentro do card aberto (e a barra dele, recolhida): o texto da revisão, as artes marcadas, a versão, quem
mudou, o quê e quando. Decidido em 04/12/2026: o roteiro é sempre embutido; os cards não mostram o arquivo de roteiro
(#472). Nenhum card (o aberto do design, o da edição, a Pauta, as fichas da claquete e a linha do tempo do card) mostra
o nome de um .docx, .rtf ou .pdf nem "do arquivo": a versão do texto diz só quem fez e o quê ("Lia enviou o texto"). É
só a exibição: o motivo e o original continuam guardados, e a revisão segue mostrando o original (o "Original" e o
"Baixar o original"), porque ela não é card. Os arquivos do **material** (.mxf, caminhos) não são roteiro e ficam.
_Evitar_: "do arquivo X.docx" no card

**Arte**:
Um trecho sublinhado do roteiro que vira uma peça a produzir (cartão, rodapé, lettering…), com um ou mais tipos.
O sublinhado é a regra principal para dizer o que é arte (decisão do usuário, 04/12/2026), em qualquer roteiro: escrito
no PROMeiro ou chegado de fora (PDF, Word ou RTF, na Fila), até existir o sistema de metadados.
O trecho sublinhado de novo é a mesma arte quando o texto bate sem caixa, acento e pontuação ("AO VIVO!" e "Ao vivo";
"AOVIVO" é outra): a lista, as contas e o checklist levam cada arte uma vez, na ordem da primeira aparição.
O endereço é uma coisa só (#343): a marca que toca um endereço (site, @ ou e-mail) pega o endereço inteiro, e as marcas
no mesmo endereço são uma arte só ("CONSULTE O REGULAMENTO EM EXEMPLO.COM" e "/BBB" são "CONSULTE O REGULAMENTO EM
EXEMPLO.COM/BBB"); vale no envio novo e na leitura de um roteiro já marcado, e o card já enviado não muda sozinho.
O ⌘U e o importador não partem o endereço (#345); com o endereço e as **versões** na mesma marca ("VEJA EM
EXEMPLO.COM/BBB AMANHÃ/HOJE"), partem só nas barras das versões, e cada versão leva o endereço inteiro: "VEJA EM
EXEMPLO.COM/BBB AMANHÃ" e "VEJA EM EXEMPLO.COM/BBB HOJE" (#367). A marca da versão continua só "HOJE": renomear a arte
inteira muda, na cópia do card, só a versão (#487: o roteiro não é reescrito), e a leitura de antes (a versão sem o endereço) não é mudança no card (#369).
A marca que começa ou termina em ponto, vírgula, dois-pontos, traço ou espaço tem a **pontuação sobrando**: a revisão
avisa na arte e na marca, para quem revisa acertar; nada se limpa sozinho.
**Arte feita é riscada** (#343), um padrão só em todo o PROMeiro: a pronta e a que já existe (✓) aparecem riscadas à
mão na lista da revisão, no card aberto, no Hoje e na marca do texto do roteiro, que acompanha na hora quem marca.
**Entregue vale como pronto** (#382): o card entregue conta todas as artes como prontas, marcadas ou não, porque a
equipe muitas vezes arrasta o card para Entregue sem marcar nada. A regra é só da leitura do PROMeiro: entregar não
marca nada, nem aqui nem no checklist do card no Trello, e o card que sai de Entregue (o **Reabrir**, também o da
alteração nova, #568) conta de novo o que foi de fato marcado. A exceção é o arrasto direto da **Entrada para a Entregue**, nas Produções (decisão do usuário, 09/12/2026): ele marca como feitas todas as artes pendentes, como marcar à mão (no PROMeiro e no checklist do card no Trello), e põe quem arrastou como designer se o card não tem nenhum. Se todas as artes já estavam feitas, o card só muda de coluna: não marca nada e não põe designer. A **conta das artes** ("N de M") aparece só enquanto o card não foi entregue, um contador
só para o app todo (`contaAsProntas`): no card, na revisão, no Hoje, nas Produções e na Pauta ("Arte OK"). A
**Arquivada** também vale como pronto, como a Entregue (#395). No card entregue, sem o contador, o "N no texto · M a
produzir" fica no title do rótulo "Artes" (#395).
_Evitar_: GC, letreiro (no código), item

**Conta das artes** (#248, #569):
Quantas artes do card estão prontas, um número só em toda tela, com as artes do pedido e as alterações juntas, escrito
sempre "N de M": "3 de 5". Onde o texto traz a palavra, ela concorda com o total ("0 de 1 arte", "3 de 5 artes"). É a
mesma no quadro, no card leve, no card aberto, na revisão, na Fila, no Chegou, na Pauta e na linha do tempo, e uma função
só a escreve (`contaDasArtes`, `src/modelo/alteracoes.ts`). No card aberto e na revisão, a conta de todas fica na cabeça
das artes, e cada lista (as artes do pedido e as Alterações) mostra a parte dela no rótulo, embaixo. No card entregue e
no arquivado não há conta (#382: Entregue vale como pronto): a barra do card leve fica cheia e sem o número, e onde vai a
palavra fica só o total ("5 artes").
_Evitar_: "3/5", "N de M prontas", "#4 artes" (as escritas de antes)

**Palpite de arte** (#464):
O trecho da escrita que parece arte e não foi sublinhado. Só sugere: o sublinhado continua sendo a regra, e o palpite
não conta como arte (nem na lista, nem no Enviar) enquanto o redator não sublinha. Aparece com um tracejado na cor da
arte; o Tab dentro dele ou o **Sublinhar** do balão (o clique) sublinha; o **Não é arte** o tira, e a recusa fica
guardada no trecho: o palpite não volta ali, mesmo mexendo no texto. Os termos, sem caixa e sem acento, em palavra
inteira: **LOGO**, **ASSINA**, **ASSINATURA**, **CARTELA**, **LETTERING**, **GC** e **ARTE:** (só com os dois-pontos).
Dentro de um parêntese (simples ou duplo, a instrução que não é lida), o termo em qualquer lugar: a arte vai do termo
ao fim do parêntese (`((Encerra Logo Programa))` sugere "Logo Programa"). Fora do parêntese, só a linha que começa
com o termo, até o fim da frase, e na dúvida não sugere: **ASSINA** e **ASSINATURA** só valem dentro do parêntese
("ASSINATURA ANUAL COM DESCONTO" é locução) e o **LOGO** fora dele só com o verbo da edição ("BATE LOGO") ou com os
dois-pontos ("LOGO: …"); CARTELA, LETTERING, GC e ARTE: continuam valendo no começo da linha. O palpite vive só na
escrita: a revisão da Fila não recebe palpite (será repensada quando esse sistema estiver valendo, porque metade do
que se revisa virá pronto). O verbo da edição antes do termo (bate, encerra, fecha, abre, entra, com ou sem "com")
e o rótulo com dois-pontos ("LETTERING: …", "GC: …", "Cartela: …") ficam fora do sublinhado. Não é palpite (falsos
positivos decididos): o "logo" advérbio fora do parêntese ("LOGO MAIS, NA NOVELA", "logo depois", "logo após",
"Logo, …"), o termo no meio da fala ("VOLTE LOGO", "FAÇA SUA ASSINATURA", "ela assina o contrato"), a palavra maior
("logotipo", "logomarca"), o trecho do tipo arte e o que já tem arte sublinhada. O trecho continua com o tipo dele (o
`((…))` segue nota de edição); só o pedaço sublinhado vira arte. Para quem escreve, o balão do Mandar para aprovar diz
"N trechos parecem arte e não estão sublinhados" (#645), pela mesma regra do tracejado.
_Evitar_: arte automática, arte sugerida

**Artes a produzir**:
As artes do checklist do Trello: cada arte uma vez (a de vários tipos também), menos a que já existe (✓ ou do acervo
da atração) e a que não vai ser produzida (✕). É o "N artes" da fila, da agenda, do editor e de "Muitas artes", e bate
com a contagem da produção da arte no Teable (`quantasAProduzir`).
_Evitar_: total de artes (a lista do editor mostra todas, com as riscadas)

**Tipo da arte**:
A forma da arte (cartão, rodapé, lettering, foto…), guardada no acervo pela sigla (`CRT`, `RDP`…).

**Hoje**:
A tela inicial de todos (#269, a spec #268), na raiz (`#/`), no lugar da Fila como entrada; quem não tem o OK continua
na tela de espera. "Hoje" é o primeiro caminho do topo, com o calendário, e o logo leva a ele. A tela mostra os
**blocos do Hoje**, escolhidos pelas permissões da pessoa (nunca pelo nome do papel), no **Hoje em colunas**
(hoje-colunas, depois da linha de cabeças do #561, em todas as vistas): o trabalho da pessoa | o que chega | os
**Avisos** (#270) no computador, o trabalho e, ao lado, os Avisos em cima do que chega no tablet, e uma coluna só no
celular, cada bloco num cartão de grupo. O topo do celular mostra só os caminhos que o papel usa (os outros ficam no
computador). Os do Designer (de quem atribui arte): **Demandas** e **Chegou**. A lupa do topo busca nos blocos. A
**Fila** não mora no corpo do Hoje: é o número na aba "Fila" do topo (ver **Fila**). A data do título abre a **Sua
semana**.
_Evitar_: início, dashboard, painel, tela inicial (como nome da tela)

**Bloco Pendências** (no Hoje):
O bloco de quem cuida da Configuração no Hoje (#276, #595; era o "Precisa de você"), antes de todos: uma linha por
assunto, só os que têm algo. Primeiro as listas da tela **Pendências** com itens (só para o Administrador de verdade,
fora do "ver como" e da demonstração), contadas como a tela conta, com os primeiros títulos e o "Ver →" que abre a tela
naquela aba; depois as pessoas **esperando o seu OK**, as **com OK, sem função**, quem tem um papel que mistura o
**Redator** (#326, ver **Papel**), as **novidades nas Pessoas** e o **sistema** (o Teable ou o Trello fora do ar, desde
quando, e os **Recusados pelo Teable**: quantos cadastros ele recusou e quais, sem contar os que só esperam por um deles;
ver **Cadastro do PROMeiro**), com o "Ver →" para a página da Configuração que resolve. Não confundir com o "Precisa de
você" do topo da aba Pessoas, de onde vêm as pessoas.
_Evitar_: Precisa de você (no Hoje), alertas

**Ver como**:
O seletor ao lado do logo ("PROMeiro / administrador ▾"), **só do Administrador** (#276): troca o **app inteiro** (#404:
o Hoje, os caminhos do topo, a Fila, as Produções, a Pauta, os Roteiros, a revisão, o card aberto, as Campanhas, os
Filmes e a Configuração) para a visão de outro papel (Designer, Editor, Redator, os Produtores, os papéis criados depois
e o **Convidado** com o OK), sem trocar o perfil. A lista tem só o ícone e o nome de cada papel (#326). Só a visão muda:
valem as permissões que ele tem e o papel visto também tem, nunca uma a mais, e as praças dele; cada pedido (e o tempo
real) leva o papel e o servidor confere, responde e age como o papel visto. As ações são de verdade e ficam com o nome
dele. Com um papel escolhido, o seletor mostra o nome do papel e fica marcado (o fundo tingido); a escolha fica lembrada
no navegador ao recarregar, até ele voltar para "Administrador". As **preferências** que ele muda vendo como um papel
(a exibição dos roteiros, as seções do card, o agrupar da linha do tempo...) valem só na tela, sem gravar no servidor nem
no navegador; ao voltar (ou recarregar), valem as de antes (#410). Nenhum outro papel vê o seletor, e o servidor recusa
o papel visto de quem não é Administrador.
_Evitar_: personificar, impersonar, logar como

**No ar hoje**:
O bloco do **Convidado** com o OK no Hoje (#276), de quem vê o PROMeiro e não tem bloco de trabalho: as Produções que
vão ao ar hoje (o dia da claquete), as que ainda esperam a arte primeiro, cada uma com a etapa, só para ler (sem botão).
O Convidado sem o OK continua na tela de espera.
_Evitar_: grade de hoje, exibição

**Bloco do Hoje**:
Um assunto do Hoje, no cartão das Produções: o título, o que ele é ao lado ("Entrada") e a contagem; os itens nas
Vagas, cada um o card da Produção na forma de item (a bolinha da etapa, a claquete e a atração, as artes e o prazo,
os botões à direita). Clicar no item abre o card aberto universal.
_Evitar_: widget, seção

**Avisos do Hoje**:
A coluna dos avisos da pessoa no Hoje (#270), o lugar único da lista do que muda nos cards dela (#572): as
**menções** na conversa do card (vistas ou não), as **alterações pedidas** por outra pessoa nos cards em que ela é
designer (as pedidas de uma vez, um aviso só) e a **versão nova do roteiro** que ficou com um desses cards (a V2
aprovada, a letra B: "Helena passou o roteiro para a V2"; a primeira nunca é aviso), dos últimos 14 dias, o mais novo
primeiro. A marca no card (o "mudou", a alteração aberta) só aponta para cá. Cada aviso diz quem, quando e o card; o clique leva ao card (a menção, com a conversa aberta). O
aviso continua ali mesmo com o card na tela e depois de a conversa ser vista: sai só no ×, com o desfazer, e a escolha
fica lembrada por pessoa. O aviso ao designer do pedido avulso não repete a alteração que ele trouxe. Sem nenhum, o
bloco fecha a vaga e a coluna some (no celular, os Avisos vêm antes dos blocos).
_Evitar_: notificação, alerta. Não é a bolinha do **aviso** no topo (que some quando a pessoa vê).

**Meus cards** (no Hoje):
O bloco das Produções em que a pessoa é designer, ainda por entregar, pelo prazo: as artes (marcar e desmarcar com um
toque), o prazo, o copiar do output e o **Entregar**, com a caixinha do desfazer de sempre. Entregue, o card sai
do bloco. Não confundir com o filtro **meus cards** das Produções (a mesma ideia, numa tela de todos os cards).

**Demandas** (no Hoje):
Os seus cards no Hoje do designer (#561), no lugar dos Meus cards: as Produções em que a pessoa é designer, ainda por
entregar, como o card leve das Produções, empilhados direto no fundo da tela, na primeira coluna. Sem o Entregar no card: marcar as artes,
copiar o output e entregar ficam no card aberto. O Produzir do Chegou traz o card para as Demandas.
_Evitar_: tarefas, pendências (as **Pendências** são a tela do Administrador)

**Chegou** (no Hoje):
O bloco da Entrada sem designer, nas praças em que a pessoa pega, pelo prazo, com quando cada card chegou e o
**Produzir**: o card vai para os Meus cards, com o desfazer. Na vista do designer, para as **Demandas**.

**Minha pauta** (no Hoje):
O bloco do Editor (#272) com o **hoje do editor**: a **união** das claquetes dele na pauta do dia (na ordem da pauta)
com as Produções em que ele é o **editor gravado** (o editor do Roteiro ligado), sem repetir o card. A Produção só com o
nome dele entra pelo dia em que vai ao ar (hoje; sem o dia ou num dia que passou, enquanto a arte não foi entregue).
Na cabeça, o turno e a ilha de hoje ("14:00–22:00 · AVID 3"); em cada item, a etapa da arte como a Pauta escreve
("Arte OK", "Produzindo") e, na arte pronta, o copiar do **output** (de onde a edição pega as artes para importar). A regra é `pautaDoEditor` (`src/modelo/hoje.ts`).
Não confundir com a "Minha pauta" da Pauta (a mesma ideia, só com a pauta, dia a dia).

**Próximos dias** (no Hoje):
O bloco do Editor (#272) com as claquetes dele na pauta dos próximos seis dias e as Produções com o nome dele que vão
ao ar neles, pelo dia ("na pauta amanhã", "vai ao ar qua 2/12"), sem o que já está na Minha pauta.

**Panorama**, **A equipe hoje** e **Sem designer** (no Hoje):
Os blocos do Produtor do design (#274), de quem atribui arte e cuida da escala da arte (as permissões `producoes` e
`escala-arte`), ao lado dos Meus cards. **Panorama**: os números da **equipe inteira** (as atrasadas, as sem designer,
as em Produzindo e as **entregues hoje**) e, embaixo, as atrasadas, a mais atrasada primeiro; o card que já está
inteiro noutro bloco da pessoa vira a **linha curta** ("seu", "sem designer"), e o toque nela abre o card (#573), como
no item inteiro; o card de quem está ausente hoje diz isso. O número "sem designer" leva às Produções com o filtro "sem
designer" ligado (#573). **A equipe hoje**: as pessoas da arte pela **escala da arte** de hoje (o turno com as horas, a
troca e o plantão valendo; a folga, as férias), com o **trabalho** de cada uma (#573, no lugar do "em andamento" do
#274: os cards **na Entrada** à parte dos **produzindo**, as atrasadas, a conta das artes, "2 de 5 artes", e a barrinha
das Produções); o card com dois designers conta para cada um, e a linha diz com quem ("1 card com Duda"). Em cima, o
**total da equipe**, com cada card uma vez (o dividido também), que fecha com o "produzindo" do Panorama. Quem está
ausente hoje com card atrasado vem primeiro. **Sem designer**: a Entrada
sem designer (o Chegou do Designer, no lugar dele), com o **Atribuir** (o balão do "+" dos designers do card aberto,
com o dia e a carga de cada um) e o **Produzir** lado a lado, os dois com o desfazer. As regras são `panoramaDoDia`,
`equipeDoDia` e `trabalhoDaEquipe` (`src/modelo/hoje.ts`).

**Hoje na edição**, **Amanhã** e **Ausências** (no Hoje):
Os blocos do Produtor da edição (#275), de quem monta a pauta (a permissão `pauta`), ao lado da Minha pauta (que ele
vê como qualquer editor). **Hoje na edição**: a **arte atrasada** do que a edição faz hoje (as claquetes da pauta de
hoje, de qualquer editor, e as que vão ao ar hoje, com o prazo da arte vencido), com quem edita ("com Téo Barreto" ou
"sem editor") e "no ar hoje"; o card que já está inteiro noutro bloco da pessoa vira a **linha curta** ("sua pauta",
"seu", "no Panorama"); embaixo, o que **sobrou sem editor** hoje, com o **Distribuir** (o Montar a pauta de hoje; pôr a claquete num editor é
pauta, não escala, #370).
**Amanhã**: a pauta de amanhã como está no Montar (o estado do dia, as claquetes, as sem editor e quantos estão
ausentes),
com o **Montar**, e as **claquetes sem Produção** (as de fora no Teable e as do rascunho que não casam), com o **Ver**.
Os atalhos do Montar só aparecem para quem monta a pauta (#286). **Ausências** (que chegaram): as ausências marcadas
por outra pessoa nos últimos 7 dias, que ainda valem, com o motivo, o período, a observação e quem marcou. As regras são
`edicaoDoDia`, `pautaDeAmanha` e `ausenciasQueChegaram` (`src/modelo/hoje.ts`).

**Sua semana** (no Hoje):
A escala de 21 dias da pessoa numa tabela (#561, hoje-colunas), que abre pela data do título do Hoje
("sexta, 4 de dezembro · 14h–23h"): de ontem em diante (hoje é sempre o segundo dia), uma linha por pessoa, a sua
primeiro e a da equipe embaixo, recolhida de início. O plantão e a folga em destaque; o filtro "só folgas e plantões"
deixa só eles. Montada como a Agenda (a pastilha do dia e a coluna de cada dia); quantos dias cabem por tela sai da
largura (14 no computador, 7 no tablet e no celular), com as setas. Ontem vem da escala da equipe (a Minha escala
começa hoje). Embaixo, os **próximos plantões** (com a supervisão), as **próximas folgas** e as **férias** nos dias da
Minha escala, e o **Escala da equipe**. Quem é das duas equipes vê a primeira (a da arte); a outra, no Escala da
equipe. Sem escala, a data aparece sem o turno e não abre. O endereço `#/semana` abre o Hoje com ela já aberta: é o link do botão "Abrir a sua semana" do cartão do plantão no Teams.

**Minha escala** (no Hoje):
Os dias de quem é da arte ou da edição (#320), que a **Sua semana** mostra (o bloco do mesmo nome saiu do Hoje): os
**21 dias** da pessoa a partir de hoje (#323), até o domingo da última semana (#328), com o turno, as horas e a ilha, a
folga e a ausência, e os **próximos plantões** nesses mesmos 21 dias (a virada do mês não esconde plantão), pela
**escala da arte** (de quem é da arte) e pela **escala da edição** (a da Pauta, com as ausências, do editor ligado). O
**Escala da equipe** abre a escala da equipe por cima do Hoje: a semana pessoa × dia, você primeiro, com as setas e a
busca; quem é das duas equipes vê as duas, em abas. A regra é `minhaEscala` (`src/modelo/minhaEscala.ts`).

**Plantão** (na escala):
O dia trabalhado no sábado ou no domingo (o mesmo **plantão** do prazo), o **plantão** marcado na escala da arte
(trabalhar num dia fora do padrão, num dos **turnos de plantão** ou num horário à mão, #384) e o turno especial de plantão e lançamento: o das 10h às 19h e o das 18h às 3h
(contados por um produtor da edição; o das 16h à 0h é especial, mas diário), ou o turno que se chama "Plantão" ou
"Lançamento". O dia é aquele em que o turno começa, em São Paulo. A planilha e a escala publicada não marcam o plantão
da edição: ele sai do dia e do horário. A regra é `ehDiaDePlantao` (`src/modelo/minhaEscala.ts`).
_Evitar_: escala da edição (o plantão é um dia dela, não ela)

**Escrevendo**, **Voltou para você** e **O resto do ciclo** (no Hoje):
Os blocos do Redator (#273), de quem escreve roteiros (a permissão `escrever`), dos "Meus roteiros" do Redator, cada
roteiro uma vez. **Escrevendo**: os Roteiros dele **sendo escritos**, o mexido por último primeiro, com o **Continuar**
(abre a folha de escrita) e, no pé, o **Novo roteiro** (a mesma peça da lista de "Roteiros"); a folha aberta pelo Hoje
volta ao Hoje. **Voltou para você**: os já enviados com um **comentário** ainda não visto no Roteiro escrito (o mais novo:
quem, quando e o que disse; sai quando ele vê os comentários) ou com **alterações** pedidas por outra pessoa na Produção
do roteiro, dos últimos 14 dias e ainda por fazer (saem quando a alteração é feita), e os reprovados na **aprovação do
roteiro** (#425), com a marca **Para corrigir** (o estado), quem pediu, quando e o motivo (sai quando é mandado de
novo). São do redator os roteiros dele, os em que é convidado a escrever e os que ele já mandou para aprovação. **O resto do ciclo**: os outros a
caminho do ar (Em revisão, Produzindo, Entregue), pela ordem do ciclo; começa **recolhido** a cada vez que o Hoje abre
(a cabeça abre e fecha; com a busca, mostra o que achou); o Exibido sai. O clique abre o roteiro (o escrito, na folha).
A regra é `roteirosDoRedator` (`src/modelo/hoje.ts`).

**Produzir** (o botão):
O botão que leva o card da Entrada para Produzindo: quem clica entra como designer (no card do Trello também) e, no
Hoje, o card vai para os Meus cards. A caixinha do desfazer diz "Produzindo <claquete>". Na edição, leva a claquete para
editando. Fica no card resumido, no card aberto e no Chegou do Hoje; o espaço com o mouse sobre o card faz o mesmo. Os
botões das etapas ficam no infinitivo (#302); a linha do tempo continua narrando no passado ("pegou", "entregue").
_Evitar_: Peguei, Pegar

**Entregar** (o botão):
O botão que leva o card para Entregue: na arte, o card vai para a saída da praça, sem aviso de arte faltando (#382:
Entregue vale como pronto); na edição, marca a claquete como editada (depois, "Desmarcar editada"). No card resumido e no
Hoje é a seta "Entregar →"; no card aberto, o botão escrito.
_Evitar_: Entreguei, Editei

**Sair do card** (o botão):
Tira só quem clicou do card em produção (no card do Trello também), no pé do card aberto, ao lado do Entregar (#567).
Os outros designers ficam, e o card fica em Produzindo com eles; sem mais ninguém, o card volta para a Entrada (a regra
da etapa). É o mesmo do clique na sua bolinha do card (#520). Não aparece no card entregue. No pé, é o botão de texto,
para não parecer o "cancelar" do Entregar ao lado. A caixinha diz "Você saiu de <claquete>"; o desfazer põe você de
volta. No card leve, a seta para trás.
_Evitar_: Voltar para a Entrada, na arte (o nome antigo, que fazia o Sair do card e o Reabrir juntos, #110; nas
Produções da edição, a volta do estado continua com esse nome)

**Reabrir** (o botão):
Volta o card entregue ao trabalho (#567): a Produção vai para a Entrada (no Trello, o card volta para a entrada da
praça) com todos os designers no lugar, e o card reaparece nas Demandas deles. É o único botão do pé do card entregue.
A caixinha diz "Você reabriu <claquete>"; o desfazer devolve o card à Entregue, com a entrega de antes. A mesma regra
reabre o card entregue que recebe uma **Alteração** nova (#568).
_Evitar_: Voltar para a Entrada, na arte

**Mudou** (a marca, no Hoje):
A etiqueta "mudou" no card dos blocos do Hoje (#271) que outra pessoa mudou (ou o aviso do Trello) depois
da última vez que a pessoa abriu o card ou, no card dela que ela nunca abriu, depois que ela entrou nele como designer
(#572: pelo Produzir, pelo Atribuir ou pelo "+"): o PROMeiro guarda, por pessoa, quando ela abriu cada card (o card
aberto universal, de qualquer tela, ao abrir e ao fechar), e conta as mudanças da linha do tempo pelo instante em que
soube delas. O que a própria pessoa mudou não conta, abrir o projeto no After também não, e o card em que ela nunca
entrou nem abriu não tem marca. Abrir o card (pela claquete ou pelo aviso) tira a marca. É a mesma etiqueta do "novo" (a `EtiquetaDeNovo`), no
mesmo lugar. Fica só no Hoje. (A arte que mudou no Trello ou no card já usou a mesma marca na revisão, #364; saiu no
#487: a **Mudança de arte** não marca mais "mudou", e o legado não aparece.)
_Evitar_: atualizado, alterado (a **alteração** é o pedido de mudança na arte)

**Fila**:
A lista de roteiros por dia de exibição para revisar e mandar ao Trello. Só roteiros: os filmes da grade não entram.
É também o nome do caminho do topo que abre a tela (antes "No Trello"); na mesma tela, embaixo, fica a **Agenda**.
Para quem revisa, a aba "Fila" do topo leva o número de roteiros para revisar, em todas as telas (hoje-colunas), com a
frase na dica ("3 roteiros para revisar · o mais antigo chegou há 2 h"); com a fila vazia, o número some.
Desde o #571, a conta (e a tecla R) deixa de fora o roteiro que herdou a Produção (#426) quando ela já foi entregue: ele
continua na lista da Fila, e o card diz **falta revisar** (no Chegou do Hoje e no card aberto), com o caminho para a
revisão. O Produzir continua livre antes da revisão.

**Agenda**:
A seção de baixo da tela da Fila: os cards da semana, dia a dia, pelo **critério da agenda** (antes "No Trello").
Mostra todas as Produções, e não só as dos roteiros enviados pelo PROMeiro (a mesma tabela da tela Produções), sem
repetir o card, e de todas as praças, como a tela Produções. Cada Produção é um card: a mesma claquete no G5 e em SP
são dois, e o nome segue a regra da praça: o de SP termina em " SP", o do Rio começa com "RIO ", o do G5 não leva nada.
Os "dias anteriores" listam só os cards dos roteiros enviados daqui. A lixeira (tirar da fila) só existe no card do
roteiro sem Produção: no card com Produção, ela apagaria o roteiro e o card continuaria ali.
Sempre na forma reduzida (#285): o card só com a claquete e a bolinha da etapa; o resto fica no card aberto. Não há
mais a escolha entre a forma grande e a reduzida. Desde o #379, a semana é a **sanfona da semana**, a mesma peça da
Pauta, e o card leva o designer (as iniciais; o primeiro nome quando cabe). A coluna **Design** fica só na Pauta.
"No Trello" continua só onde diz o estado de verdade do card no Trello (o card aberto da Agenda, o lado do card que
já existe na comparação, o link do card na revisão).
_Evitar_: No Trello (como nome da tela ou da seção)

**Próximo para revisar**:
O roteiro que o Enviar do editor e a tecla R da fila abrem: o que pede revisão, que ninguém revisou e que nenhuma outra
pessoa está com aberto agora. O Enviar vai para o seguinte ao atual, na ordem em que a pessoa via a Fila, e dá a volta no
fim; o R, na Fila, abre o primeiro. Sem nenhum, volta para a fila. Quem abriu o roteiro com uma busca ou um filtro na Fila
segue só pelos que via, e quem entrou nele por outra tela não leva a busca de antes (#645). O Enviar abre o próximo só para quem chegou pela Fila: quem
veio do Hoje ou do card volta para onde estava, e quem abriu por link fica no roteiro. Abrir à mão o roteiro de um colega
continua livre (é a edição simultânea), com o aviso "Fulana está revisando este roteiro.".
_Evitar_: "o seguinte" sozinho (é o da seta, que anda pela fila sem pular ninguém)

**Pendência** (do roteiro):
Algo que impede ou pede atenção antes do envio (sem data, claquete repetida…; o editor não é pendência, é da Pauta); algumas são dispensáveis.
No singular e sempre de um roteiro. Não confundir com as **Pendências**, a tela.
_Evitar_: Pendências (é a tela)

**Pendências** (a tela):
A tela do Administrador (#593, #594), em `#/pendencias`, aberta ao lado da coluna da Configuração, que junta o que espera alguém resolver nos dados, em cinco
abas: **Atrações** (as do cadastro sem key ou sem categoria, #600), **Produções** (sem atração ou sem redator, #597,
#598), **Duplicadas** (os casos de **duplicada** dos últimos 90 dias, fora os que a tela antiga ignorou; o endereço
antigo, `#/cadastros/duplicadas`, leva a ela, #604), **Manutenção** (a Produção fora do Trello, o apagar que parou,
#602, e o juntar que o Trello não aceitou voltar, #608) e **Resolvidos**. A praça, acima das abas, vale para todas; a
aba sem nada mostra só o ícone, sem o zero. Nas Duplicadas, cada caso abre só no clique (no computador, no painel ao
lado; no celular, dentro do cartão) com a tabela
dos cards, o que difere em negrito, e a lixeira de cada card ("Apagar o card X"), com a confirmação embaixo dele: o
Enter nunca apaga, o foco abre no Cancelar e a arte entregue que sai pede o visto. Antes de apagar, o PROMeiro confere
no Trello o card que sai e o que fica: o que não existe mais lá ganha a marca **fora do Trello** e nada se apaga (com o
Trello fora do ar, apaga sem conferir e diz). O card apagado sai do Trello ao fim do Desfazer (60 s); o caso fecha
quando sobra um card. Sempre no plural. As portas (#595), só do Administrador de verdade: o **bloco Pendências** do
Hoje e o item Pendências no alto da coluna da Configuração, com a bolinha de quantos itens há.
_Evitar_: Pendência (no singular, é do roteiro), alertas

**Falta** (nas Pendências):
O que um item das Pendências ainda não tem e um seletor ou um campo resolve (o acervo, a categoria, a atração, o redator,
a key, o projeto e o output). A
falta mostra só a resposta, na pílula que abre o seletor; sem resposta, a cor de falta.
_Evitar_: erro, pendência

**Palpite firme** · **Palpite incerto** (nas Pendências):
A sugestão para uma **falta**. O firme é a resposta inteira e certa, e leva o check na mesma linha para aceitar. O
incerto só vai até onde é certo (o caminho até a pasta da categoria, `…\ESPORTES\`) e leva o "?": não se aceita com um
clique, só depois que a pessoa completa. Onde não há parte certa, não há palpite.
_Evitar_: sugestão automática, confira

**Marcar** (nas Pendências):
Escolher várias Produções da lista para resolver juntas: o clique no círculo do cartão (no celular, o toque longo
começa). Marcado, o círculo fica cheio, sem check. A tela nunca junta itens sozinha.
_Evitar_: selecionar, check

**Produções marcadas**:
O bloco no alto da aba Produções das **Pendências** com duas ou mais marcadas ("N Produções marcadas"): uma linha por
Produção e um seletor só para cada **falta**; a escolha grava em todas as marcadas que têm aquela falta. Desmarcar uma
linha a devolve à lista; "Desmarcar todas" desfaz o bloco.
_Evitar_: seleção, lote

**Resolvidos** (nas Pendências):
A aba do que a pessoa resolveu hoje (o dia de São Paulo) nas **Pendências**, um passo por cartão, com a lista e a hora.
Cada ação da tela é um passo guardado no banco do PROMeiro, com os registros que mexeu, e também o **Apagar (no card)**
com o Trello; o desfazer vale até o fim do dia (a caixinha do apagar, até o fim dos 60 s dela, mesmo virando o dia),
para o passo inteiro ou para um registro, se o registro não mudou desde o passo. A aba conta só os passos que
ainda se desfazem. Não confundir com as **Resolvidas** da tela antiga das Duplicadas (os casos ignorados), que saiu
(#604).
_Evitar_: histórico, concluídos

**Palpite do redator**:
Quando o roteiro chega sem redator, o nome que o PROMeiro sugere, à mão e com "?", no lugar do "???": pelo texto (a
assinatura no fim, o cabeçalho, o resto) ou pelas últimas claquetes da atração (3 das últimas 5, na mesma praça, em 60
dias). Vale o texto; o outro fica no topo do Escolher. Só redatores ativos. Nunca é preenchido sozinho: um toque aceita,
o × recusa, e a recusa fica guardada no roteiro. O autor do arquivo que não é redator cadastrado não vira o redator.
_Evitar_: redator automático, preenchimento

**Já existe (✓)**:
A arte confirmada como já produzida: sai do checklist, vai na linha JÁ EXISTEM do card e, no envio, entra no acervo.
_Evitar_: concluída, repetida

**Complexidade da arte**:
BAIXA, MÉDIA ou ALTA (1, 2, 3), marcada na revisão para cada arte a produzir; a não marcada é BAIXA. O card leva a
maior complexidade das artes dele, na mesma escala do campo do Trello e da produção da arte, e a arte entra no acervo
com a sua. A arte que já existe (✓) fica com a complexidade que o acervo já tem. Nas Produções (o card aberto, a
janela do After), o **fogo** é essa complexidade, em toda arte, com ou sem roteiro (#174): com Roteiro ligado, fica nele;
sem roteiro, fica na própria Produção, e passa para o Roteiro quando ele for ligado (o que o Roteiro já marcou vale).
_Evitar_: dificuldade, peso

**Uso de IA da arte**:
Quanto da arte foi feito com IA, de 0 a 4: 0 é sem IA (a não marcada); de 1 a 4, as faixas do campo do Trello e do
`uso_IA` do Teable (05% - 20%, 25% - 45%, 50% - 75%, 80% - 100%). Segue a complexidade (#548): qualquer um do card
marca, no card aberto ou na janela do After, e o clique sobe um nível (depois do 4, volta a sem IA); com Roteiro ligado,
fica nele; sem roteiro, fica na Produção e passa para o Roteiro quando ele for ligado. O card leva o maior nível das
artes ao Trello e à produção da arte só no envio e na versão nova, e a arte entra no acervo com o dela. Na tela, a
**estrelinha** com o número do nível ao lado; a linha do tempo e o controle dizem a mesma escala, "nível 3 de 4" (as faixas ficam no Trello e no Teable).
_Evitar_: porcentagem de IA, nível de IA

**Não produzir (✕)**:
A arte que sai do checklist sem dizer que existe.

**Tour da revisão**:
O passeio curto e interativo pela revisão, da chegada do roteiro ao envio, com o roteiro de exemplo: sete passos, e
cada um só segue quando a pessoa faz a ação dele. O convite aparece na primeira entrada; terminar, pular ou dizer
"Agora não" fica guardado no servidor, por pessoa, e o convite não volta.
_Evitar_: tutorial, onboarding

**Tour da tela**:
O passeio curto de uma tela (#434), de 3 a 6 passos: cada passo aponta para um elemento de verdade da tela, com uma
frase, e pode pedir uma ação, mas não segura a tela (diferente do **tour da revisão**, que só segue com a ação e tem o
roteiro de exemplo). Tem o seu cada uma destas: Hoje, Roteiros, a folha de escrita, a Fila, a revisão, as Produções,
o card aberto, a Pauta, o Montar a pauta, os Filmes e a Configuração. Segue o papel: a pessoa só recebe os passos do
que vê e pode fazer. O **"Tour desta tela"** reabre: um botão só (#436), no "?" da tela e no menu do perfil (que vale
também no celular, onde o "?" não aparece); na Fila e na revisão do computador, ele abre o **tour da revisão**. Fora da
**demonstração**, nenhum começa sozinho, e o visto fica guardado no servidor, por pessoa e por tela. Na demonstração
(#579), só o do Hoje começa sozinho, uma vez por visitante: o visto é do visitante, guardado no navegador dele, e vale
para todas as pessoas fictícias que ele escolher; o recomeçar zera o do navegador de quem recomeçou.
_Evitar_: tutorial, onboarding, ajuda

**Roteiro de exemplo**:
O roteiro fictício e fixo do tour da revisão. Vive só na memória do navegador de quem faz o tour: não é gravado, não
aparece na fila de mais ninguém e nunca vai ao Trello. O id tem o prefixo reservado `tour-`, que o servidor recusa ao
salvar e ao enviar. O "card de exemplo" da agenda é só a aparência simulada dele, não um card do Trello.
_Evitar_: roteiro de teste, roteiro fake

## Atrações e filmes

**Atração**:
Tudo o que ganha claquete própria: programa, novela, show, VT, lançamento de filme (A Clínica, Antártida, Marta).
Tem keys, categoria e as pastas de projeto e de output.
O nome vive na ficha. Quando ele muda, ou quando duas atrações se juntam, muda junto em todo card que o mostra (também
nos entregues e nos arquivados), no roteiro, nas regras do acervo e no resto que acha a atração pelo nome. A claquete, a
descrição e o texto do roteiro ficam como estão. O card que só mostra a atração pelo título do filme acompanha a ficha da
**categoria de filmes**; fora dela, o título igual é coincidência de nome, e o card fica como está. O card em que alguém
escolheu a atração muda sempre. Renomear de volta não leva os cards que já tinham o outro nome. A linha
do tempo do card conta a troca, sem marcar o card como mudado no Hoje.
_Evitar_: programa (quando for o conceito geral), produção

**Key**:
O começo da claquete que aponta a atração (`CLINICA`, `PREMIO 2026`), na tabela KEY_atracoes. Cada key aponta para
uma atração só (#220): a mesma key em duas é um **conflito**, avisado no topo da página Atrações da Configuração com o
"fica com…" (a key sai das outras). Até alguém resolver, o PROMeiro não escolhe pela key: a claquete pergunta qual das
atrações é. As keys e os apelidos das pessoas (redatores, editores, designers) ficam só no Teable: o PROMeiro só lê.
A key vem de quem cadastra pela tela (o "Cadastrar «nome»" e a Configuração); a atração nova do **projeto do Padeiro**
nasce sem key (decisão do usuário, 10/12/2026, a mesma regra do fluxo do n8n).
_Evitar_: padrão, apelido

**Categoria da atração**:
O gênero da atração (Novela, Esporte, Filme, Variedades…), a coluna `categoria` da tabela de atrações do Teable, lida e
mudada na ficha da atração (Configuração › Atrações), com o filtro por categoria e o grupo "sem categoria". Entra no
caminho da **base da edição**: sem ela, o caminho aparece com "CATEGORIA?" marcado e não se copia. Não é o **acervo da
atração** (dentro de uma categoria há os três acervos). A atração nova do projeto do Padeiro leva uma categoria que já
existe (sem caixa, acentos, espaços nem símbolos: "  séries " liga a SERIES): a do tipo de projeto, que o Padeiro manda
no envio (FIM DE ANO → INSTITUCIONAL), e, sem ela entre as opções, a que bate com o tipo; sem nenhuma, fica sem
categoria e nenhuma opção nova nasce. A atração que já existe não muda de categoria.
_Evitar_: tipo da atração, gênero (no código)

**Base da edição**:
A pasta onde a edição deixa uma **prévia da base** para o design trabalhar (o editor não trabalha nela: o projeto do
AVID fica em outro servidor), pela regra `EDIT RJ / CATEGORIA / ATRAÇÃO /
CLAQUETE` (#220), escrita com os **tokens do caminho** (#244): `{edit}\{categoria}\{atracao}\{claquete}`. A praça da
claquete decide EDIT SP (a SP) ou EDIT RJ (as outras); a categoria e a atração saem como o Padeiro escreve as pastas (em
maiúsculas, sem acento); a claquete, sem o que o Windows recusa (a barra da data vira hífen) e sem o **código das
versões** (#233: igual em todo lugar), mas com o complemento (#448: `GALA 6-12 (MAKING MAES)`).
O PROMeiro mostra o caminho certo para copiar, em "Bases da edição", na
**card aberto universal** ("Bases · EDIT RJ": o editor põe, o designer pega) e um exemplo nos Caminhos da ficha da atração
(na pasta da praça de quem olha: EDIT SP para quem só tem a SP); não cria pastas, e as antigas ficam como estão. Das **pastas por área** da atração, é a da edição, e o design
acessa: o Projeto é só do design, o Output do design e da edição, e cada área muda só as dela.
_Evitar_: pasta da edição (sozinho), material, bruto

**Tokens do caminho**:
As partes de um caminho que o PROMeiro troca na hora de mostrar (#244), com o mesmo vocabulário e o mesmo significado
dos **tipos de projeto** do Padeiro: `{atracao}`, `{ano}`, `{mes}`, `{mes_extenso}`, `{proximo_mes}`,
`{proximo_mes_num}`, `{ano_proximo_mes}`, `{ano_producao}`, `{letra}`, `{o_que_e}`, `{tipo}` e `{categoria}` (o
mesmo que `{tipo}`; no PROMeiro, a categoria da atração). Só o PROMeiro tem `{claquete}`, `{praca}` e `{edit}` (EDIT RJ
ou EDIT SP). Valem nas pastas da atração, na regra das bases da edição e nas pastas dos filmes; o card aberto e a ficha
mostram o caminho já resolvido, e o campo mostra os tokens em pílulas. O token que não se sabe (o card sem atração) fica
tracejado e o caminho não se copia. A regra fica em `src/modelo/tokensDoCaminho.ts`, testada com os casos do Padeiro.
_Evitar_: variável, placeholder, curinga

**Sessão de filme**:
A atração que exibe filmes da grade (Tela Quente, Supercine, Corujão…). A arte dela é do filme daquele dia: o acervo
dela é "do filme". A sessão sem etiqueta própria no quadro (nenhuma com o nome dela) não pede nada na Configuração: o
card de filme dela sai só com a etiqueta de todos (#232). O card que só separa as sessões na lista dos filmes (a
etiqueta IGNORAR, ou só o nome da sessão, sem a data) não entra em lugar nenhum.

**Identidade própria do filme**:
A arte feita para aquele filme (título, cartão…), com um card para cada exibição. É o caso das sessões de filme, menos a
Sessão da Tarde. Na prévia, é a fileira de cima.

**Sessão da Tarde**:
A sessão de filme cuja arte é um template vertical, sem identidade própria do filme: os filmes da semana viram um card
só. Na prévia, é a fileira de baixo; um filme lido ali por engano é arrastado para a fileira de cima. As artes
produzidas para cada filme (o título no template) entram no acervo dele como as de qualquer atração. O **acervo da
atração** dela é "próprio": o card dela ligado ao filme do dia continua com as pastas dela nos **caminhos da arte**,
não as do filme (#390, ADR 0011).

**Filme**:
Um título da grade que passa numa sessão, sem claquete própria; mora na tabela `filmes`. Lançamento com claquete
própria é atração, não filme. Nas Produções (#282), o **card de filme** é o que a **prévia** gera no começo do mês, com
a etiqueta Filmes no Trello: fica no bloco dos **Filmes** (uma praça sem opção no Trello) em todas as etapas, com ou sem
designer. **Só a etiqueta decide** (#365): card de filme é o que tem a etiqueta FILMES, em **qualquer lista**, no aviso,
na recuperação e na leitura de 5 em 5 minutos (que lê os cards do quadro, não a lista dos filmes); sem ela, nem na lista
dos filmes. A etiqueta posta depois (pelo FilmeBOT) **converte** a Produção comum do card em card de filme, a mesma
Produção; na conversão, o prazo que veio do due do Trello sai, e o posto à mão no PROMeiro (no card aberto ou no Pedido
avulso) fica (#366). FILMES (como FILME) não é etiqueta de trabalho: não leva a Produção para Produzindo, e não aparece
na escolha das etiquetas (#366). O card de **atração da sessão** (o que chega pelo IBMS: Supercine, Sessão de Sábado, S.TARDE…) é a atração
que vai passar o filme, não o filme: fica na praça da exibição, mostra a atração da sessão (reconhecida pelo começo da
claquete), e o filme é só o vínculo (dá o pôster). O vínculo vem de como a equipe liga os dois no Trello: o **card do
filme anexado** ao card da atração (#283). O PROMeiro lê o anexo na leitura do card que já faz (o card aberto e a
releitura do checklist) e guarda o filme da Produção do card do filme; nada vira anexo no PROMeiro e nada muda no
Trello. O **pôster** é de um **filme só**: o card com vários filmes (a semana da Sessão da Tarde, com os títulos na
lista) fica sem filme e sem pôster; o card de filme não ganha o vínculo de outro card.
_Evitar_: filme (para o card da sessão)

**Caminhos do filme**:
O Projeto e o Output de um filme, os mesmos na ficha, no card e no que o Padeiro lê (#312, #518). O **automático** é a
regra dos caminhos dos filmes (Configuração › Filmes, com os **tokens do caminho**) aplicada ao título e ao ano de
agora: mudar o título muda o caminho na hora. O **à mão** é o que alguém escreve na ficha, cada caminho por si: vale até
ser apagado e não muda com o título; apagá-lo (o campo vazio) volta ao automático. Só no PROMeiro: nada vai ao Teable, e
o PROMeiro não cria nem renomeia pastas no servidor. O à mão guarda o que foi escrito, com os tokens; a ficha mostra o
caminho resolvido. A letra (`{letra}`) é a mesma do Padeiro (o "AN" é artigo, como lá).
Na migração, o caminho gravado igual à regra virou automático, e o diferente ficou à mão. O filme cujo título tinha
mudado direto no cadastro ficou com a pasta de antes, à mão, com um **asterisco** na ficha (a pasta mantida do título
antigo) até alguém mexer no caminho.
_Evitar_: caminho gravado (o caminho não é mais gravado uma vez), caminho fixo

**VT**:
A peça exibida para acionistas, em reuniões e em eventos (#217). Reconhecido pela claquete, pela regra da praça **VTs**
(#282, sem opção no Trello): começa com "VT" ou "RIO VT" ("VT Upfront 2027", "RIO VT Convenção"); o "vt" no meio de uma
palavra ("VTV", "Convite") ou fora do começo não conta. Nas Produções, fica no bloco dos VTs em todas as etapas, não na
praça; o card no Trello fica com a praça que a claquete diz.
_Evitar_: vídeo, institucional (quando for o VT)

**Exibição**:
Um filme numa sessão num dia, com o card do Trello dele e as artes do card. É o registro de cada card de filme.
_Evitar_: produção (a exibição é o filme na grade; o trabalho da arte do card dele é a Produção)

**Prévia**:
O PDF mensal da programação de filmes, lido na aba Filmes, que vira os cards de filme. Chega **subida à mão** ou **por
e-mail** (a origem dela); o mesmo PDF (a mesma impressão SHA-256) é sempre a mesma prévia, e um PDF diferente do mesmo
mês (a **prévia corrigida**, reconhecida pelo mesmo nome) é outra prévia, ao lado, marcada como correção.

**Filme repetido**:
O mesmo filme lido duas vezes na prévia, na mesma página ou em duas: o mesmo título, no mesmo dia e na mesma sessão.
Vale o primeiro (ou o que já foi enviado); o repetido fica marcado e não vai no Enviar.

**Prévia por preparar**:
A prévia que chegou por e-mail (o n8n mandou o PDF ao PROMeiro) e que nenhum navegador preparou ainda: o PROMeiro só
guardou o arquivo. A primeira pessoa que abre prepara, pela mesma subida da mão. Ela aparece como "prévia nova · chegou
por e-mail" e acende a bolinha do Filmes no topo.
_Evitar_: prévia pendente (pendente é a que ainda tem filme por revisar ou mandar)

**Fileira**:
Na prévia aberta no computador e no tablet, os cards de uma fileira de pôsteres da página: a **fileira de cima**
(os filmes de identidade própria), acima da página, e a **fileira de baixo** (a Sessão da Tarde), abaixo dela. A tela
mostra uma fileira por vez; a barra do pé passa de uma à outra ("Página 2 · em cima", "fileira 3/9"), pulando a
fileira sem card. A outra fileira da página fica esmaecida.
_Evitar_: fila (a Fila é a lista de roteiros)

**Sequência de filmes**:
A prévia aberta no celular: os filmes um atrás do outro, sem paginar o PDF, cada um com a página ampliada no pôster
dele em cima e o card embaixo, em que se responde a pergunta do !. A ordem: primeiro os de sessão própria por data,
depois os da Sessão da Tarde por data; no mesmo dia, a ordem da página. Ela é montada quando a prévia abre; o que muda
durante a revisão atualiza o filme no lugar (o que sai fica riscado), e o filme novo (de uma página lida depois) vai
para o fim. A ordem nova só vale quando a prévia é aberta de novo. Respondida a pergunta, a sequência anda sozinha para
o próximo, se a pessoa ainda estiver naquele filme.
_Evitar_: fila (a fila é a das claquetes), conferido (não existe: passar pela sequência é a conferência)

**Aba Filmes**:
A tela do PROMeiro que lê a prévia, confere cada filme com o banco e cria os cards de filme.
_Evitar_: FilmeBOT (o site avulso que ela substitui)

**Agenda de filmes**:
A parte de baixo da aba Filmes, com o título só **Agenda** na tela (igual à agenda da Fila): os filmes com exibição de
hoje em diante, com os pôsteres (no card do app, com um eco do cartaz colado, #264), por data de exibição ou por sessão (a escolha fica lembrada por pessoa).
Lê as exibições e o cadastro de filmes, nunca o Trello; um clique abre o card do filme no centro, com o pôster normal,
as exibições, as pastas e a Produção de cada card. Quem tem a permissão de filmes **edita o filme pela ficha** (#216):
o título ali mesmo, e com o Editar o ano, o título original (quando o cadastro tem a coluna), o pôster (escolher, colar
ou soltar) e o filme de cada exibição (buscado no cadastro, para o cadastro repetido). Os dados vão para o Teable, onde
mora o cadastro dos filmes; o pôster vai também para a cópia do PROMeiro; cada mudança tem o desfazer e fica no
**histórico do filme**, com quem mudou e quando.
Cada exibição mostra o **estado do card** numa bolinha (o nome no `title`): sem card, o card sem Produção ou a etapa da
Produção ligada (Entrada, Produzindo, Entregue, Arquivada), a mesma da ficha. O sem card que ainda vai passar é o que
falta fazer: a bolinha da falta, e o topo conta "N sem card" junto das exibições e das inéditas (só quando há). O que já
passou sem card não conta.
_Evitar_: grade (a grade é a programação da emissora; a agenda é o recorte dela que a arte acompanha)

**Banco de filmes**:
O cadastro dos filmes inteiro, na tela: a terceira forma de ver da agenda de filmes ("por data · por sessão · banco",
#420), também lembrada por pessoa. Os filmes ficam numa grade compacta, agrupados pela pasta dos **caminhos do filme**
(a pasta da letra, `…\_{letra}_\…`, do Projeto ou do Output; ADR 0011), não por uma letra recalculada do título:
o filme fica onde o arquivo está (#518: o automático segue o título; o à mão, a pasta escrita). A pasta `#` aparece como **0–9**, e o filme sem caminho (ou com um caminho sem a pasta
da letra) fica em **Sem pasta**, no fim. Dentro da pasta, a ordem é pelo título sem o artigo, como a letra da pasta.
Cada pasta recolhe. A lupa busca no banco inteiro (o título, o ano e a sessão), e o clique abre a mesma ficha da agenda,
com as exibições de perto de hoje (as que a agenda lê) e o **ver todas**, que lê o histórico inteiro das exibições do
filme só quando a pessoa pede e abre as outras no lugar (na ficha aberta pela agenda também).
_Evitar_: acervo (o acervo é o das artes entregues), tabela dos filmes (a do PROMeiro guarda só as pastas gravadas)

## Produção e acervo

**Card**:
O cartão no Trello de uma claquete (ou de um filme), com o checklist das artes.

**Praça**:
Para quem é a claquete (G5, SP, RJ, IN) e, por isso, para onde vai o card: cada praça tem a sua entrada, a sua
saída e a sua opção no campo Praça. O **G5** é o comum a todas as praças (na tela, sempre "G5", nunca "Rede"); a **RJ** é só do
Rio e a **SP** só de São Paulo (a edição do G5 continua em EDIT RJ). A praça é dado, não código: cada uma diz como aparece no nome da claquete (termina
em " SP"; começa com "RIO " e um separador) e como pode vir escrita (o **também lida como**: "REDE" é a G5). A ordem
das praças decide quando duas regras batem ("RIO SHOW SP" é do Rio) e uma é a **praça padrão**, a que vale quando
nenhuma bate. Sem nada salvo na Configuração, valem as **praças de fábrica** (as de sempre). A sigla vale antes do
"também lida como" de outra praça: criada a MG, "MG" é da MG, mesmo com a G5 ainda lendo MG.
Na revisão, a praça só se escolhe no roteiro que veio do upload ou do colar do Word; o que chega pela redação (o
Roteiro escrito no PROMeiro, com a praça) já traz a praça, e ela fica travada (#240).
No **Roteiro escrito no PROMeiro** (#433), a praça se escolhe na folha de escrita, no mesmo seletor da claquete, a
qualquer momento até a aprovação, por quem escreve; ela é obrigatória para mandar para aprovar, e o aprovador a vê e
pode trocá-la antes de aprovar. Aprovado, a Produção nasce na Entrada dela e a praça fica travada, também na folha.
A **praça nova** nasce na Configuração (sigla, nome, regra; entrada e saída ligadas pelo nome ou à mão): antes de
salvar, a conferência conta as **claquetes recentes** (as da fila do PROMeiro e as da produção da arte, nos últimos 90
dias) que mudariam de praça; ao salvar, o PROMeiro cria a opção dela no campo Praça do Trello (se o Trello recusa, nada
é salvo). Os fluxos do n8n têm as praças escritas dentro: a tela avisa quais ajustar.
A **praça sem opção no Trello** (#282: os **Filmes** e os **VTs**) é só o bloco das Produções, com regra, ordem e
"também lida como" como as outras: não cria opção no campo Praça nem lista (usa as listas que já existem, escolhidas na
Configuração, como a G5 usa as do RJ; sem elas, as da praça do card), não diz a praça da claquete (o card no Trello
continua com a praça dele) e nunca é a padrão. Além de "termina em" e "começa com", ela pode ter a regra **tem a
etiqueta** (a do card no Trello, que o PROMeiro sabe pelo status da produção da arte, pelo card de filme e pelo pedido;
o card da prévia conta mesmo sem a etiqueta). A ordem decide também aqui: os VTs antes do RJ, para "RIO VT …" ser VT.
A **praça Filmes** fica **marcada** como a dos filmes (#365), uma só: o card que a regra dela põe no bloco é card de
filme, e o card da prévia fica nela; outra praça com regra de etiqueta não vira filme. A coleção salva antes da marca a
ganha na praça FILMES sem opção no Trello com a regra "tem a etiqueta".
Na tela, a criação mostra "sem opção no Trello"; no Pedido avulso, elas vêm no seletor depois das praças.
As **letras** da praça (#560) são as duas letras do selo, com o ícone que o admin escolhe: aparecem no card, na
Configuração e nos títulos das Produções. São outra coisa que a **sigla**, a chave da praça no Trello, no banco, nas
pessoas e no n8n, que não muda: a FILMES tem as letras FI. Duas praças não têm as mesmas letras. O nome, o ícone e as
letras se editam na Configuração; quem não escolheu fica com os de fábrica. O filtro das Produções mostra as letras
de cada praça (VT, não o nome VTs) ou, se a Configuração escolher, o ícone; a escolha vale para todos e, sem ela, são as
letras. Cada palavra da regra e do "também lida como" é uma só, mesmo com espaço ("RIO VT").
A regra **pelo campo do card** (#560, a praça internacional): a claquete não diz a praça, que vem só da opção do campo
Praça do card no Trello. O card sem a opção fica na praça padrão. Só a praça do Trello tem essa regra, e essa praça
não pode ser a padrão. A IN salva antes com a regra pela claquete é lida assim.
_Evitar_: região, emissora; bloco a mais (os Filmes e os VTs são praças)

**Configuração**:
A tela, no menu do perfil, em páginas por assunto (#218): as **Preferências** são de cada pessoa (a primeira página, aberta a todos que entram, também ao Convidado, que só vê ela), as Atrações (#220) são de todos que cadastram, a Edição e
o **Design** (eram a Pauta e escala, #368; o Design se chamava Arte até 12/12/2026, pedido do usuário, e o endereço
antigo `#/configuracao/arte` leva a ele) de quem monta a pauta ou cuida das ilhas, da Escala da edição ou da escala da
arte, e o resto só de administradores; nelas, cada seção muda pela sua permissão (os turnos da edição pela Escala da
edição, os da arte pela escala da arte, o cartão do Teams pela pauta, #373); as duas seções de turnos aparecem para
quem tem a pauta, a Escala da edição ou a escala da arte, e a que não é sua fica só para ler (#380). É onde se muda o que antes só mudava no Portainer: onde as coisas
estão no Trello e no Teable, e as praças. O que é salvo nela vale por cima do Portainer e vale na hora; salvar passa
sempre pela **conferência** (a lista existe e não está arquivada, a opção existe, o campo é do tipo certo) e, com
erro, nada é salvo. Segredos e infraestrutura ficam no Portainer. No celular, só consulta. Toda gravação (de qualquer
seção, também as ações de Pessoas e a troca do quadro ou da base) entra no **histórico**: quem, quando, o antigo → o
novo pelos nomes. **Voltar** a uma linha aplica na hora os valores de antes dela, depois da mesma conferência; o que
não passa (a lista antiga foi arquivada) fica travado, com o porquê.
A migração do Portainer é gradual (ADR 0007): o valor salvo na tela vale; sem ele, vale o do Portainer, e na primeira
vez a tela começa com os valores de lá. A página **Pode apagar do Portainer** (no rodapé) separa as variáveis que o
Portainer ainda tem em três grupos: **pode apagar** (o valor já está salvo na tela, ou o PROMeiro não lê mais; com
"Copiar os nomes"), **ainda não** (sem valor salvo: a do Portainer continua valendo) e **ficam** (segredos,
infraestrutura e a chave-mestra CADASTRO_ADMINS).
_Evitar_: ajustes, painel de controle

**Andamento** (do projeto):
O painel da meta (#242), em Configuração › Sistema e só do admin, lido ao vivo das issues do GitHub: a **trilha** das
6 etapas do ADR 0006 com a **etapa atual** (a primeira que não está pronta), os **critérios de saída** da etapa atual
com os tickets que apoiam cada um, o que espera o usuário (`precisa-info`, `precisa-triagem`, `pronto-para-humano`),
o que está em andamento (`em-andamento`) e os próximos da etapa, e o que fechou nos últimos 7 dias. A **etapa** de um
ticket é o rótulo `etapa:*`; sem ele, o ticket fica em "sem etapa". Os **critérios de saída** são a lista de tarefas da
issue de cada etapa (a da etapa 1 é a #243): o item marcado no GitHub é um critério feito, e uma etapa está **pronta**
quando todos os critérios dela estão marcados, nunca pelos tickets. Um ticket **apoia o critério N** quando o corpo
dele diz isso. O servidor lê o GitHub com um token só de leitura (GITHUB_TOKEN, segredo do Portainer) e guarda a
resposta alguns minutos ("Ler de novo" vai ao GitHub); sem token ou com o GitHub fora, a página diz isso e mostra a
última leitura guardada. Na demonstração, sem o GitHub, o Andamento não aparece (#448). No celular, só consulta.
_Evitar_: dashboard, roadmap

**Fora do ar** (na Configuração):
O Trello ou o Teable que não responde. A seção que depende dele mostra o que está salvo com os nomes da **última
leitura** (o PROMeiro guarda no SQLite cada leitura do quadro, com as listas, os campos, as opções e as etiquetas, e
cada descoberta das tabelas), diz numa linha desde quando ele não responde e fica **travada**: sem ler, nada é
conferido, e sem conferir, nada é salvo (a API recusa). Com o Trello fora, travam Praças, Card, Filmes e trocar o
quadro; com o Teable fora, trocar a base (as novidades das Pessoas leem do PROMeiro desde o #423; só a carga inicial dos designers espera ele voltar). O resto continua (os administradores, o histórico). Quando ele volta, a próxima leitura destrava.
_Evitar_: offline, indisponível

**Ligado pelo nome**:
O PROMeiro procura no quadro o que tem o nome esperado (sem caixa, acento e pontuação: a lista "SP ENTRADA", o campo
de lista "Praça", a opção "SP") e guarda o id: renomear depois não quebra. Achou um só, liga ("achado pelo nome");
não achou, ou achou mais de um, é uma **exceção**, e alguém escolhe à mão ("ligado à mão", que também aparece como
exceção, com "desfazer"). Um id guardado que some do quadro (ou cuja lista foi arquivada) também é exceção. A tela
mostra só as exceções; o resto fica no "ver tudo". Um campo só liga com o tipo certo (lista, texto, data, caixa de
marcar). A opção é sempre do campo dela (ALTA e MÉDIA da Prioridade; BAIXA, MÉDIA e ALTA da Complexidade): trocar o
campo limpa as opções que não são do campo novo, e o nome liga de novo as que acha. Nos cards de filme, a lista com
FILME no nome, a etiqueta "FILME" e a etiqueta de cada **sessão de filme** pelo nome dela (Corujão → "CORUJAO"); a
sessão sem etiqueta também é exceção. A praça dos cards de filme não é pelo nome: é escolhida entre as praças.
_Evitar_: mapeamento, vínculo automático

**Exceção** (na Configuração):
O que precisa de alguém numa seção: o que o nome não achou, o que achou em dobro, o id guardado que sumiu do quadro (ou
cuja lista foi arquivada) e o que foi **ligado à mão**. É o que a seção mostra; o que foi achado pelo nome fica no "ver
tudo", e a linha de estado diz "tudo ligado" quando não há nenhuma.
_Evitar_: erro, pendência (a **Pendência** é do roteiro; as **Pendências**, a tela)

**Conexões**:
O quadro do Trello e a **base** do Teable em que o PROMeiro trabalha, recolhidos no fim da **Configuração**. Trocar um
ou outro pede o nome do novo, digitado; depois o PROMeiro liga tudo de novo pelo nome (no quadro novo, as listas, os
campos, as opções e as etiquetas; na base nova, as tabelas). As tabelas do Teable (atracoes, ARTE_producao, filmes…)
são achadas pelo nome na base, e o nome delas no Postgres vem do próprio Teable; a que falta, ou a coluna que o
código usa e a tabela não tem, aparece num aviso no topo da Configuração. Com o Teable fora do ar, valem as tabelas
da última leitura. O redator ou editor guardado com a opção do quadro antigo ganha a opção no quadro novo quando vai
para um card.
_Evitar_: integrações, credenciais

**Conector**:
O Trello e o Teable, cada um uma ligação opcional do PROMeiro (ADR 0013). O PROMeiro é a fonte: com o Trello conectado,
o Trello ganha quando os dois discordam; sem ele, o PROMeiro é a única fonte. As pessoas vivem no PROMeiro, e o Teable
conectado recebe uma cópia. As **Conexões** dizem qual quadro e qual base.
_Evitar_: integração, fonte (sozinha), dependência

**Demonstração** (instância de demonstração):
O PROMeiro sem conectores (#428, ADR 0013), para mostrar a quem não é da equipe: sobe com `DEMO=1`, num container e
num banco à parte, com os **dados de partida** (atrações, pessoas, escala, roteiros em todos os estados, Produções em
todas as etapas e a Pauta), todos inventados e postos pelo próprio PROMeiro, nunca por conectores falsos. As datas e a
escala da arte contam a partir do dia em que ela começa (#581): em qualquer dia da semana há gente da arte trabalhando,
uma pessoa de folga e uma de plantão. Entra-se com
a **senha da demonstração** e a escolha de uma das **pessoas fictícias**; a etiqueta "demonstração" fica no topo de
toda tela, e embaixo da barra do topo fica o **roteiro da demonstração** (#578): a ordem do fluxo, do roteiro escrito
ao recomeçar, uma pessoa por passo, com o botão que troca para ela e abre a tela do passo (não é um roteiro do
PROMeiro; o visitante fecha e reabre). **Recomeçar** (Configuração › Sistema e o menu do perfil, só o administrador, também no celular) volta aos
dados de partida; quem está dentro em outra janela lê o aviso de que ela recomeçou antes de a tela mudar (#586). Nenhum nome real
aparece nela (#436): o tipo de arte do logo se chama "Logo da emissora" só ali (o vocabulário do PROMeiro de verdade
não muda), e os **Filmes** não aparecem (a agenda e o banco de filmes vêm do Teable; a prévia, do n8n).
_Evitar_: sandbox, staging, homologação, ambiente de teste

**Sem conector, nada fala dele**:
A regra das telas na instância sem o Trello ou sem o Teable configurados (#436, ADR 0013), demonstração ou não: nenhum
texto cita o conector que falta, nenhuma seção dele aparece e nada avisa por falta dele (a bolinha do Sistema não
acende). O passo Produzindo do **ciclo do roteiro** diz "na produção" (com o Trello, "no Trello"); a revisão diz só a
etapa; a página "Trello e praças" é só "Praças"; o Sistema fica sem as Conexões, a Pauta no Teable, o Aviso do Trello
e a carga das Produções. O conector conta como configurado pelas variáveis (o Trello: a chave e o token; o Teable: o
endereço e o token, ou o Postgres); fora do ar, continua configurado, e aí o aviso vale. Com os conectores, tudo fica
como sempre.
_Evitar_: modo offline, modo sem Trello

**Cadastro do PROMeiro**:
Os designers, os editores, os redatores e as atrações (com as keys), no SQLite do PROMeiro (#423, ADR 0013). O e-mail
do login liga a pessoa ao cadastro (o designer só pega um card com ele), e o **membro do Trello** escolhido na linha do
designer (só com o Trello conectado) é o que o Pegar põe no card (#432). Com o Teable conectado, a **carga inicial** é
feita uma vez: a tabela vazia recebe a de lá; a já preenchida junta pelo nome (os campos daqui mandam, e o que só um
lado tem passa para o outro). Cada mudança vai para lá como cópia; a que falha entra na **fila de reenvio** e vai
sozinha quando o Teable volta, e a presa acende o Sistema (#432). A mudança **recusada** (o Teable respondeu, mas não
aceitou o dado, como uma key que lá já é de outra atração) fica na fila com o motivo e não segura as outras: só espera
por ela o que depende dela (o mesmo cadastro, ou a key da atração recusada). O PROMeiro a tenta de novo a cada ciclo, e
o Sistema diz qual é e por quê. O que muda no Teable por fora não volta. Remover um
designer o tira do PROMeiro; lá, ele só fica inativo. Juntar atrações e o reconhecimento seguem o cadastro, com o
Teable ou sem ele. As **pastas da atração** no Windows e no Mac (projeto_win, projeto_mac, output_win, output_mac)
(e o ano de cada uma) são calculadas pelo PROMeiro a partir das digitadas (`projeto` e `output`), com a mesma regra das
fórmulas do Teable: o que vem até `\VFX\`, `\promo_ber\` ou `_PLACE\` vira o servidor da configuração
(`PASTAS_SERVIDOR_VFX` e `PASTAS_SERVIDOR_PROMO_BER`; sem ela, o servidor que mais atrações
usam em cada volume e, no empate, o da ficha mudada por último) no Windows e o volume em `/Volumes/` no Mac; os **tokens do
caminho** ficam no valor. No Teable, só vão para os campos de texto (as fórmulas de lá ficam como estão). Os
cadastros de antes da fila que nunca chegaram ao Teable entram nela uma vez, na primeira subida com ele (a varredura). Na Configuração, a aba **Cadastros** de Pessoas e
papéis (as atrações, na página Atrações).
_Evitar_: tabela designers (como fonte), cadastro do Teable

**Demonstração**:
A instância do PROMeiro sem nenhum conector, com dados fictícios, um **recomeçar** na Configuração e a marca
"demonstração" na tela. Nunca usa conectores falsos (ADR 0013). Não é o **roteiro de exemplo** do tour.
Nela, só o **tour da tela** do Hoje começa sozinho, uma vez por visitante (#434, #579); os outros, pelo "?".
_Evitar_: demo, ambiente de teste, sandbox, conector falso

**Administrador**:
O papel do topo da Configuração: pode tudo, também mudar os papéis e as pessoas. Não se apaga, não perde a
Configuração e sempre sobra um. Quem está no CADASTRO_ADMINS do Portainer é sempre administrador (a **chave-mestra**,
só sai por lá). Ninguém muda o próprio papel.
_Evitar_: admin (na tela, só em botões curtos), superusuário

**Papel**:
O que uma pessoa pode fazer no PROMeiro: um nome e as **permissões** marcadas. Cada pessoa tem um papel só. Os
iniciais são Administrador, **Produtor da edição**, **Produtor do design**, Designer, Redator, Editor, **Convidado**,
**Coordenador de promo** e **Diretor de promo** (os dois do **Aprovador**, #431) e **Coordenador de design** (#438);
o administrador cria outros ("Designer 4"), renomeia e apaga (quem tinha volta a Convidado). Um papel pode ter um
**papel de base**. Fica no PROMeiro, não no Teable.
**Supervisão do plantão** (#384): quem supervisiona o plantão da arte de cada fim de semana (o sábado e o domingo).
É um **rodízio** entre as pessoas com a marca **"Supervisiona plantão"** (na pessoa, na escala da arte; hoje, o Designer
IV e o Produtor do design; a marca não mexe nos papéis): uma pessoa por fim de semana, na ordem que quem cuida da escala
definiu, a partir de uma data de início (o primeiro fim de semana a partir dela). Por cima do rodízio, as **exceções à
mão**: a troca do supervisor de um fim de semana e o supervisor de um **feriado** (um dia fora do fim de semana). O
rodízio continua depois da exceção, sem se deslocar. **O rodízio não pula sozinho** (#394): quando o supervisor da vez
está de folga ou de férias no dia, a linha da supervisão avisa ("de folga", "de férias", com a bolinha da falta) para
alguém trocar à mão. **Supervisionar num dia de folga** (o dia fora do padrão, a folga marcada ou sem padrão; nas férias,
não) **conta como dia trabalhado** (#394): sem turno nem horário, com a marca "supervisão", e entra nas **diárias**; no
cartão do plantão, o supervisor vai no cabeçalho, não entre quem trabalha. Muda quem tem a permissão `escala-arte`. A escala da arte mostra
quem supervisiona cada fim de semana; a Minha escala, os plantões em que a pessoa supervisiona. A regra é
`supervisaoNoDia` (`src/modelo/supervisaoDoPlantao.ts`).
_Evitar_: escala do plantão, plantonista (o plantão é o dia trabalhado; a supervisão é outra coisa)

**Plantão emendado** (#396): dias de plantão seguidos, de partes diferentes (um feriado colado no fim de semana, ou
dois feriados seguidos), que vão ao Teams num **card do plantão só**, na véspera do primeiro dia. Cada parte continua
com a sua chave, a sua supervisão e a sua confirmação; o card sai com todas confirmadas. A regra é `plantaoEmendado`
(`servidor/cartao-do-plantao.mjs`).
_Evitar_: plantão longo, feriadão (o feriadão é do calendário; o emendado é o card)

**Turnos de plantão** (#384): os horários do plantão da arte, uma lista da Configuração › Design como os turnos (a
`ListaDosTurnos`), de quem tem a escala da arte. No plantão, cada pessoa tem um **horário próprio no dia** (no mesmo
sábado, uma das 8h às 17h e outra das 12h às 21h): escolhe um da lista ou, enquanto o padrão não fecha, escreve o
horário à mão. **Ainda não há padrão**: os horários estão em teste, na transição para a 5x2; a lista nasce com os
horários em teste hoje e, quando o padrão fechar, basta ajustá-la, sem mudar código. Nenhuma regra depende de um
horário específico. O plantão guarda o horário de quando foi marcado: o turno de plantão que sai da lista não muda os
plantões já marcados. Não são os **turnos da arte** (os do padrão e da troca de turno).

**Bate ponto** (#383): a marca do papel que diz se quem o tem bate ponto (tem turno com horário). Algumas funções da
arte não batem ponto (o Designer IV, o Produtor do design, o estagiário): na **escala da arte**, só os dias, e nas
**diárias**, cada dia trabalhado conta 1 inteiro. A marca fica no papel, e não na pessoa, porque é como a empresa faz
(e leva o cargo ao Microsoft 365 depois). Os papéis nascem batendo ponto e os de antes seguem batendo; o administrador
liga e desliga por papel, no editor de Papéis. É do próprio papel: não vem do **papel de base**. Uma migração única
(#394) desligou a marca no Produtor do design e no Designer IV (o papel chamado "Designer IV" ou "Designer 4", se
existe); depois dela, o administrador liga e desliga à vontade.
No **plantão**, quem não bate ponto tem o **horário total do plantão do dia** (#394): do primeiro início ao último fim
entre quem bate ponto e está de plantão no dia (o plantão marcado; no fim de semana, quem trabalha). Aparece na escala da
arte, na Minha escala e no **cartão do plantão**; sozinho no plantão, fica sem horário.

**Faz plantão** (#394): a marca do papel, ao lado de **Bate ponto** (no tema "Ponto e plantão" dos Papéis), que diz se
quem o tem fica de plantão. Nasce ligada em todos os papéis; o administrador a desliga (no Estagiário, por exemplo).
Desligada, a escala da arte não oferece o plantão a quem tem o papel e o servidor recusa o plantão (pela tela e pela
**API da escala da arte**); a folga, as férias e o que já estava marcado continuam. É do próprio papel, como o ponto.
_Evitar_: escala de plantão, plantonista
**O Redator não se mistura** (#326): ninguém é Redator (escrever roteiros) e Editor (editar chamadas), nem Redator e
Designer (atribuir arte). Nenhum papel junta essas permissões, nem pela base; o Editor e o Designer juntos, sim. Os
Produtores herdam só os da sua equipe, e o Administrador continua com tudo. Em Configuração › Pessoas e papéis, o
interruptor e a base que misturariam ficam travados com o motivo, e o servidor recusa. O papel que já misturava antes
fica como está, com quem o tem (nada muda sozinho): a cabeça dele diz "junta Redator e Editor", ele não se dá a mais
ninguém, e as pessoas dele aparecem no "Precisa de você" das Pessoas e no **bloco Pendências** do Hoje até o administrador escolher um
papel só ou desligar uma das permissões.
_Evitar_: perfil, cargo (no PROMeiro, o cargo da empresa é o papel), grupo

**Papel de base**:
O papel de que outro **herda** (#215): "tudo o que o Editor pode, e mais…". O papel que herda tem tudo o que a base
tem e mais as **permissões a mais** dele; se a base ganha ou perde uma, ele ganha ou perde junto. Na tela, "Tudo do
Editor, e mais:", com as que vêm da base ligadas e travadas ("vem do Editor"). A base da base também vale; a volta (o
Editor herdar de quem herda dele) é recusada. O Administrador e o Convidado não herdam nem servem de base, e a base de
outro papel não se apaga. Trocar ou tirar a base não tira nada de ninguém: o que vinha da base de antes fica como a
mais, até o administrador desligar.
_Evitar_: papel pai, modelo, herança (sozinha, na tela)

**Permissão**:
Uma coisa que um papel pode fazer, de uma lista fixa (ver o PROMeiro, revisar e enviar roteiros, escrever roteiros,
atribuir arte, montar e publicar a pauta, cadastrar, apagar, a Configuração…). As que mudam as coisas numa praça
(montar e publicar a pauta, mexer nas Produções, ligar campanhas) valem só nas **praças** da pessoa: o papel diz o
quê, a pessoa diz onde ("todas", ou uma lista). Ver nunca se limita.
Na tabela dos papéis, as permissões vêm em **temas**: Roteiros, Filmes e produção, **Pauta**, **Escala**, Cadastros,
Arquivo e manutenção e Configuração (`TEMAS_DAS_PERMISSOES`). A Pauta é o que cada um faz (montar e publicar a pauta);
a Escala, quando e onde cada um trabalha (as ilhas, a **Escala da edição** e a escala da arte), #370. Montar e publicar
a pauta é só o que cada editor edita (as claquetes, as infos, os avisos, o recado do dia, distribuir e publicar); a
permissão **Escala da edição** (#373) é a escala do dia, que se monta no mesmo Montar a pauta: as posições (o editor, o
turno, a ilha e o horário), as ausências, o Repetir e os turnos da edição. Quem tem uma só entra no Montar e mexe na
sua parte (a outra fica para ler); o Colar da planilha, que traz as duas, pede as duas. O servidor recusa o resto. Na
troca, todo papel que montava a pauta ganhou as duas. Confirmado pelo usuário (#380): tirar uma pessoa do dia publicado
exige só a Escala da edição; os avisos e o recado do dia ficam com a pauta; o Colar da planilha pede as duas.
_Evitar_: direito, acesso (sozinho); "Pauta e escala" (são dois temas)

**Aprovador**:
A pessoa com a permissão **"aprovar roteiro"**: aprova ou reprova o Roteiro escrito no PROMeiro, na **aprovação do
roteiro**. A permissão nasce no Administrador e nos dois papéis de fábrica dos aprovadores (#431), o **Coordenador de
promo** e o **Diretor de promo**: o Redator (de base) e mais o aprovar roteiro, escrever nos roteiros da equipe e os
roteiros de todos. O administrador dá a permissão a outros papéis na Configuração.
_Evitar_: revisor (a revisão é da arte), diretor, coordenador (sozinho; o nome do papel é "Coordenador de promo" ou
"Diretor de promo")

**Designer do card**:
Quem está entre os designers de uma Produção (pelo nome do cadastro de designer ligado ao e-mail). Regra geral (#395):
**o designer do card mexe em tudo o que é do card**, mesmo sem a permissão de atribuir arte e fora das praças dele: as
artes e as alterações (marcar, renomear, incluir, apagar e devolver, o fogo, a nota), o "qual arte é esta?", a atração
ligada, a etapa (pegar, voltar, entregar e o desfazer), o Status (as
etiquetas da arte), os anexos, os caminhos e a descrição, no card aberto e na lateral da revisão. O que não é só do
card continua com quem tem a permissão: os designers do card, o prazo, a prioridade, as campanhas e apagar o card. O
servidor confere em cada rota.
_Evitar_: dono do card, responsável

**Designer da arte**:
Quem foi posto numa arte do card (decisão do usuário, 10/12/2026). Uma arte pode ter várias pessoas, e quem tem uma arte
é designer do card: entra sozinho nas bolinhas do card, vê o card no **Meus cards** e no **Chegou** (quem já era
designer do card não recebe de novo) e aparece na coluna dele nas Produções. Tirar a última arte da pessoa não a tira
do card; tirar a pessoa do card tira dela as artes. A arte sem ninguém vale para todos os designers do card, então o
"sem designer" e o Panorama continuam contando pelo card, e a barra e a conta "2/3" são do card inteiro em todo lugar.
As permissões são as do **Designer do card**; põe e tira o designer da arte quem atribui arte (nas praças dele) e o
designer do card, no card aberto. O arrasto direto da Entrada para a Entregue não mexe nas artes. No Trello, a
primeira pessoa da arte é o membro do item do checklist (o checklist avançado; o item aceita um membro só); se ela sai,
a próxima vai para o item. O PROMeiro lê de volta quem foi posto no item pelo Trello; quem não tem cadastro de designer
fica só no Trello.
_Evitar_: responsável pela arte, dono da arte

**Convidado**:
O papel de quem não tem outro, como quem entra pela primeira vez. Sem o **OK**, vê só a tela de espera (com o nome dele,
o aviso de que o pedido chegou ao administrador e a musiquinha de espera), que troca sozinha quando o acesso chega; com
o OK, vê tudo e não mexe em nada. O administrador dá o OK, escolhe o papel ou ignora, em Configuração › Pessoas, onde
ele aparece "esperando o seu OK" ou "com OK, sem função"; também pode adicionar alguém pelo e-mail antes de entrar.
_Evitar_: visitante, sem papel

**Acesso local**:
Abrir o PROMeiro direto pela rede (pelo IP ou pelo nome da máquina), sem o Cloudflare Access. Só o **Administrador**
entra, com o e-mail e a **senha da rede local**, numa tela de entrar que é o elevador da espera; quem entra fica numa
sessão de 12 horas, renovada ao usar, e o Sair a encerra. Pelo Cloudflare, nada muda (ADR 0010).
_Evitar_: login local (sozinho), acesso offline

**Senha da rede local**:
A senha que o administrador define, troca (com a atual) e apaga em Configuração › Pessoas, para o **acesso local**. O
PROMeiro guarda só o hash, nunca o texto. Não serve pelo Cloudflare Access, que usa a conta da empresa.
_Evitar_: senha do PROMeiro, senha do Access

**Semeadura**:
A passagem de uma vez só, na troca para os papéis: quem o PROMeiro reconhecia antes ganha o papel correspondente (o
administrador salvo, a coordenação que vira Produtor da edição, e quem está numa só das tabelas de pessoas do Teable); quem está
em duas ou mais fica só com o OK, para o administrador escolher. Depois dela, o Teable não é mais lido para pessoas ou
papéis (ADR 0009).
_Evitar_: migração (sozinha), importação

**Designers da produção**:
As pessoas de cada linha da produção da arte, lidas do campo de lista ou de link (o link para a tabela designers, que a
descoberta das tabelas acha). O texto com os nomes juntados por vírgula (a coluna `designers`, feita para o Metabase,
que não lia listas) só vale de reserva, para a linha com a lista vazia, e se separa por pessoa (vírgula, ponto e
vírgula e "e"). Cada pessoa aparece uma vez, pelo nome sem caixa e acento.
_Evitar_: a coluna designers (como se fosse uma pessoa)

**Novidade nas Pessoas**:
Na seção **Pessoas**: quem aparece na produção da arte (os **designers da produção** das linhas dos últimos 60 dias) e
não está na tabela designers do Teable nem é administrador ("apareceu na produção", cada pessoa uma vez, com quantas
vezes apareceu: tornar administrador ou ignorar, que a tiram da lista) e o designer ativo que não aparece em nenhuma
produção desses 60 dias, a não ser o cadastrado depois disso ("sem produção há 60 dias": tirar de administrador ou
ignorar). Cadastrar como designer e marcar inativo **saíram do PROMeiro** (#219): a tabela designers só se muda no
Teable, e a novidade leva o "Abrir no Teable" (o `TEABLE_LINK`, o endereço do Teable no navegador, ou o `TEABLE_URL`).
Fica no "Precisa de você", no topo da aba Pessoas. O designer é a pessoa pelo nome (sem caixa, acento e
pontuação). O PROMeiro olha ao abrir a Configuração e uma vez por dia; havendo novidade, os administradores veem um
pontinho no menu do perfil. **Ignorar** vale até desfazer nas "ignoradas", no pé da aba. Nada do Trello (ADR 0006): antes, a fonte
eram os membros do quadro.
_Evitar_: membro novo, alerta, novidade no quadro

**Duplicada**:
Duas ou mais linhas da produção da arte (ARTE_producao), cada uma de um card, com a mesma claquete (pela key, sem
acento, caixa e pontuação), a mesma praça (a da coluna da linha; sem ela, a que a claquete indica) e a mesma versão: um
reenvio, um card criado à mão em cima de outro. Versões diferentes (-2, V2, B, Opção N) não são duplicadas. Só contam
as linhas com card_ID, que não são de filme e que entraram nos últimos 90 dias (data_entrada), abertas e arquivadas:
nada é lido do Trello para montar a lista (ADR 0006), e um card qualquer do quadro, que não é de roteiro, não é
duplicada. A lista lê as **Produções** do PROMeiro (#355); o Teable fica de reserva. O **código do card** é o fim do
card_ID (os 4 últimos caracteres, o fim do link; o número do card só o Trello tem).
Cada grupo é um **caso**, na aba Duplicadas das **Pendências**. Os casos que a tela antiga das Duplicadas ignorou (ela
saiu no #604) continuam fora enquanto não entra card novo no grupo.
**Apagar**, pela lixeira das Pendências, tira um card do grupo por vez: a Produção sai na hora e o card sai do Trello
ao fim do Desfazer, pelo mesmo caminho do **Apagar (no card)**, e as artes do acervo e o roteiro guardado passam ao card
que fica. A linha da produção sai pelo n8n.
**Cópia** (do card): o que o PROMeiro guarda do card antes de ele sair do Trello (a linha da produção inteira e o que o
PROMeiro tem do card, com o card que fica). **Recriar** (o desfazer dos **Resolvidos** depois que o card saiu do Trello,
#596; uma vez por cópia) faz um card novo da cópia, com outro código e link, pelo caminho do envio (o card na entrada
da praça, a checklist das artes, os campos e o PDF guardado) e sem ler o Trello: a descrição editada à mão, as
etiquetas, os comentários e os membros não voltam. A linha da produção nasce como no envio (a que o n8n já criou
vale); as artes do acervo, o roteiro guardado e o PDF voltam ao card novo, e o card que tinha ficado ganha um
comentário. A cópia passa a **recriado**.
_Evitar_: card repetido, claquete duplicada (no envio, "duplicado" é a claquete que já tinha entrado hoje na produção:
desde o #355, uma Produção do PROMeiro com a entrada de hoje; o Teable, de reserva); Registro, Resolvidas, Ignorar e
Reabrir (da tela antiga, que saiu no #604)

**Associar e juntar cards** (decisão do usuário, 05/12/2026; ADR 0015, item 8):
Quando a mesma chamada acaba com dois cards, na mesma praça ou em praças diferentes (o card do filme, na praça
Filmes, e o da sessão que passa o filme). O caso de sempre: o roteiro de uma atração teve as artes produzidas e,
depois, a edição pediu uma arte nova que foi feita num card novo (criado à mão no Trello, ou um **pedido avulso** que
virou Produção nova em vez de ser juntado). Duas ações, no **card aberto** do card novo e nas **Duplicadas**; o Juntar
abre também pelo arrasto, nas Produções:
- **Associar**: os dois cards continuam, ligados à mesma **Claquete** (o mesmo apelido). Cada pessoa escolhe, no
  perfil, uma vez para todas as claquetes, se vê os cards associados **lado a lado** (nas listas, um embaixo do outro
  com a ligação; no card aberto, um de cada vez, com o atalho para o outro) ou **separados**, como cards soltos.
  Lado a lado, o arrasto entre as colunas das Produções leva os associados juntos (decisão do usuário, 09/12/2026);
  separados, cada um vai sozinho. Soltar um card em cima de outro só muda a coluna e a ordem: não junta nem associa. O que
  abre o Juntar é parar o card 2 s sobre o outro, e o Juntar ainda pede a confirmação.
- **Juntar** (só na mesma praça): fica um card só. Abre de três lugares: o card aberto do card novo, as **Duplicadas**
  e o arrasto nas Produções. No arrasto, a pessoa para o card arrastado sobre o **meio** de outro card: os cards ficam no
  lugar e, depois de 2 s, a confirmação abre. Solto no meio antes dos 2 s, o card cai naquela coluna, logo embaixo do
  outro, sem juntar (decisão do usuário, 23/12/2026). As bordas de cima e de baixo do card mudam a ordem, como sempre.
  Sobre um card de outra praça, os 2 s mostram o aviso "Só junta cards da mesma praça." e, ao soltar, nada muda (decisão
  do usuário, 22/12/2026). O arrasto junta no computador e no tablet (decisão do usuário, 23/12/2026); no celular (o
  aparelho em que o lado menor da tela tem até 600 px, também deitado), o arrasto não junta: lá, o Juntar é pelo card
  aberto (decisão do usuário, 18/12/2026).
  Fica o **card de baixo**, aquele sobre o qual o outro foi parado; a confirmação tem o **inverter**, que troca o card que
  fica pelo que sai. Na confirmação, a pessoa escolhe **por parte**:
  - as listas (artes, alterações, anexos e designers) juntam, ou ficam só as de um dos cards; o padrão é juntar;
  - os campos (nome e claquete, atração, prazo, descrição e roteiro) vêm de um card só. O padrão é o card que fica; o
    campo vazio nele e preenchido no que sai vem do que sai. A pessoa pode trocar.
  A arte de outro tipo é outra arte ("HOJE (RDP)" e "HOJE (CRT)"): cada uma tem o nome, a escolha e a entrega dela.
  A mesma arte nos dois cards, pelo nome, conta uma vez. Entregue num deles e por fazer no outro, fica entregue, seja
  qual for o card que fica (decisão do usuário, 23/12/2026). A arte entregue que não fica no card aparece riscada na
  coluna dela, e o botão de juntar diz quantas saem ("1 arte entregue sai do card"); a renomeada continua no card e não
  conta. O card que fica, quando está Entregue e recebe arte por fazer, reabre por causa dela, e as artes dele continuam
  entregues (decisão do usuário, 25/12/2026). Trocar o prazo do card que fica pede a permissão do prazo (ou ter criado a
  Produção), como no card aberto: sem ela, fica o prazo dele, e a outra opção aparece desligada. As escolhas valem igual
  nos três lugares, e a regra no servidor é uma só.
  Os anexos passam para o card que fica, só no PROMeiro: o espelho no Trello continua no card arquivado. A **conversa** do
  card que sai passa inteira para o que fica, em ordem de data, com o autor, as respostas e os arquivos (decisão do
  usuário, 25/12/2026): ninguém ganha aviso novo, o lido continua lido, e o aviso antigo leva ao card que fica. O desfazer
  devolve cada comentário ao card dele; o escrito depois de juntar fica no card que fica. As campanhas do card que sai não
  passam.
  Depois de juntar, as artes que ficam entram nas **Artes do card** que fica (com quem fez e o estado), a linha do tempo
  registra, e o card que sai é arquivado no Trello com um comentário apontando para o que fica. No PROMeiro, a Produção
  do card que sai é **apagada**, não arquivada, para não contar duas vezes nos dados da produção (decisão do usuário,
  09/12/2026); o desfazer (60 s) a devolve, como no Apagar, e devolve o card que ficou como era.
  O desfazer que começa vai até o fim: se o Trello falha no meio, o PROMeiro continua tentando, e até terminar o checklist
  do Trello não muda os dois cards. O juntar que não vale volta do mesmo jeito. O que o Trello recusa 5 vezes seguidas fica
  como está lá: os dois cards ficam livres, e a Manutenção das Pendências avisa, com "Tentar de novo" e "Deixar assim".
As duas têm desfazer e a mesma permissão de atribuir arte na praça.
_Evitar_: merge, mesclar, fundir

**Apagar (no card)**:
O **Apagar** no fim de todo card aberto (#297), para quem mexe nos cards daquela praça (a mesma permissão de atribuir
arte, na praça da Produção; o servidor recusa os outros). A confirmação fica no próprio card, com **também no Trello**
(desligado de início; só quando o card ainda está no Trello). Apagada, a Produção sai na hora das Produções, do Hoje,
da Pauta e das contagens, e a caixinha do desfazer fica 60 s: o desfazer devolve tudo igual. Só no PROMeiro, a linha da
produção da arte fica no Teable: o PROMeiro guarda que a Produção foi apagada e não a mostra mais. Com o Trello, o card
sai de lá só **depois** que a caixinha some: o PROMeiro guarda a **cópia** e apaga o card no Trello, sem card que fica
(nada é religado nem comentado). O apagar com o Trello vira um passo nos **Resolvidos** de quem apagou: até o fim do
dia, o desfazer de lá devolve a Produção ou, com o card já fora do Trello, o **Recriar** faz um card novo da cópia.
_Evitar_: excluir, arquivar (arquivar é no Trello)

**Fora do Trello**:
O card de uma Produção que foi apagado ou arquivado direto no Trello (#297). O PROMeiro descobre só nas leituras que já
faz do card (ao abrir o card e na releitura dos checklists), sem webhook, lista, campo ou automação nova. O botão do
Trello fica **desativado** (o mesmo ícone, parado, sem link), com "Fora do Trello" só no `title`, no card aberto e no
resumido; o card continua nas Produções até alguém apagar, e o Apagar então é só no PROMeiro. O card que volta ao
quadro (desarquivado) volta a ter o botão ativo na leitura seguinte.
_Evitar_: card perdido, card órfão

**Produção**:
**O objeto do trabalho da arte**: o card, as artes, a etapa, os designers, a linha do tempo, a revisão e a pauta giram
em torno dela. A **claquete** é o nome que a liga ao **Roteiro** e à **Pauta** (uma Produção por praça); a **escala** é
das pessoas e fica ao lado.
O trabalho da arte de uma claquete numa praça (ou de um card de filme), com **id próprio do PROMeiro**, guardado no
PROMeiro. Tem claquete, praça, **etapa**, marcador, designers,
artes, as datas (entrada, entrega, exibição), o Roteiro e o filme ligados quando houver, e se está arquivada. O card do
Trello e o registro da produção da arte no Teable são só **referências** dela, as duas opcionais (ADR 0006): trocar ou
apagar o card não deixa nada órfão. Quem a mantém em dia é o **aviso do Trello** (veja Evento), a única fonte; o
PROMeiro não lê do Teable para atualizá-la.
A **carga** lê a produção da arte inteira (abertas e arquivadas, com e sem card,
filmes incluídos; nada do Trello, que tem muito lixo) e faz uma Produção por linha, pela chave do registro do Teable:
rodar de novo atualiza, não duplica. Serve para **começar do zero**: roda na subida, quando não há nenhuma Produção, e
quando um administrador pede "recarregar", também só com o PROMeiro vazio (#375: com Produções guardadas, é recusado); as Produções carregadas entram com o estado de agora, sem eventos passados.
O Roteiro liga pelo envio
(o card para onde ele foi); o filme, pela linha ou pela exibição do card. O **card de filme** não entra na produção da arte (ADR 0001): o
PROMeiro lê a lista dos filmes no Trello e grava a Produção de cada card de filme ativo (#239), ligado à tabela de filmes
pela exibição (o card criado pelo PROMeiro) ou pelo nome "SESSÃO DD/MM - TÍTULO" (o card legado do FilmeBOT), sem
IGNORAR e sem ser separador, na Entrada ou em Produzindo, de ontem em diante. Leva a etapa, os membros como designers, o
checklist como artes e a praça do campo do card; o due não é prazo: o filme fica sem prazo até alguém
definir no card aberto, e daí o prazo vai ao due, como nas outras Produções; depois, acompanha o card de 5 em 5 minutos. O card
que a produção da arte já tem fica com ela, sem duplicar.
_Evitar_: demanda, job, card (o card é só onde a Produção está no Trello)

**Prioridade** (#247):
Com ou sem: **não existe MÉDIA** (ela só servia aos filmes do começo do mês que ainda não tinham arte; o dado guardado
com MÉDIA continua lá e se lê como "sem prioridade", também na linha do tempo). Tem uma cara só em todo o app: o
**grifo** (o marca-texto) na claquete, onde quer que ela apareça (a Fila, a agenda e o card resumido, as Produções, a
Pauta, o card aberto, a revisão, as buscas), sem texto nem pílula. Vem da **lista da prioridade que chega por e-mail**:
o fluxo **PROMO: PRIORIDADE** do n8n lê a lista da planilha anexada ao e-mail (o .xlsx, desde 10/12/2026) ou, sem
anexo, da tabela no corpo, e grava cada lista na tabela prioridade (uma por dia, a claquete já exibida sai), e
o PROMeiro lê dali pela chave da claquete; nas Produções, pela coluna da produção da arte que a lista preenche. O
**ajuste à mão**: o clique direito no título (no toque, segurar o dedo) abre "Com prioridade" / "Sem prioridade", para
quem tem "Atribuir arte e mudar a prioridade" (na praça; o servidor confere), com a caixinha do desfazer e a frase na
linha do tempo. Ele **vale mais que a lista até a lista seguinte mudar aquela claquete** (ela entra ou sai da lista):
aí vale a lista. O Roteiro e as Produções dele mudam juntos (a claquete é uma só), e o card no Trello espelha no campo
Prioridade que já tem: a ALTA ou vazio. O filtro **"prioridades N"** (#285) é a conta e o filtro, não um texto
na claquete: a mesma pílula de "sem designer" e "meus cards", na Agenda da fila e nas Produções (do design e da edição).
Liga e desliga sem animação e não fica lembrado. Sem prioridade à vista, continua ligado, e a tela diz "nenhuma
prioridade" com o desligar (#317, o aviso dos filtros que escondem tudo).
_Evitar_: MÉDIA, prioridade alta (na tela), urgência

**Etapa** (da Produção):
Onde a Produção está no fluxo: **Entrada** → **Produzindo** → **Entregue**, mais **Arquivada**. A **regra da etapa**:
arquivada vence tudo; entregue (ou o status FINALIZADO) é Entregue; com designer ou status de trabalho, Produzindo;
senão, Entrada. A Entregue conta todas as artes como prontas, só na leitura (veja **Arte**, #382). O status detalhado (aguardando material, em aprovação, pedido de alteração…) não é etapa: é o
**marcador** dentro de Produzindo.
Pelo **aviso do Trello**, a fonte (ADR 0006, #322), a lista para onde o card foi diz a etapa: as entradas (das praças,
a reserva, a do VT, a dos filmes) são Entrada; as saídas das praças e a dos entregues, Entregue; qualquer outra lista do
quadro, Produzindo. O membro e a etiqueta seguem a regra da etapa: o designer leva a Produzindo, como o **Produzir**.
Na **carga** (o começo do zero), a regra da etapa é aplicada à produção da arte do Teable.
Na **Pauta** (a do dia, a da semana e a do Montar), a etapa Entregue se escreve **Arte OK** (#227): lá,
"Entregue" fazia o editor achar que a chamada é que foi entregue. Produções, o card aberto da Produção e as outras telas
continuam com Entregue.
_Evitar_: status, coluna, lista (a lista é do Trello); "Entregue" na Pauta

**Evento** (da Produção):
O que aconteceu com a Produção, anotado no PROMeiro, com quando e, se a fonte diz, quem. O Trello fala direto com o
PROMeiro: o **aviso do Trello**, ligado, é a **única fonte** do que muda no quadro (ADR 0006, #322); o Padeiro e
as ações feitas no próprio PROMeiro anotam os delas. O Teable não é fonte: é um **registro que o PROMeiro escreve**
(veja Produção da arte), e a **releitura do Teable** (a fonte de antes) não roda. Os tipos:
- **criada**: o card novo vira Produção. Um "criada" que chega para
  uma Produção que já existe (o aviso do card que o envio já criou, a leitura dos cards de filme, a recuperação) só
  confirma: conta como repetido, sem outro evento (#354, #355). A exceção é a volta do card movido para outro quadro
  (#324), que anota de novo;
- **mudou de etapa** (antes → depois): pela regra da etapa (veja Etapa);
- **arquivada** e **desarquivada**;
- **designer entrou** e **designer saiu**: mudam os designers da Produção;
- **campo mudado** (antes → depois): a **praça** (muda a praça da Produção), a **prioridade** e a **complexidade**
  (pelo nome do nível: BAIXA, MÉDIA, ALTA).
O mesmo aviso recebido duas vezes não duplica. As Produções da carga não têm eventos passados.
**O aviso do Trello** (#87, #88, #322), ligado: o webhook do quadro, que chama o PROMeiro direto, com a assinatura do
Trello, e a **recuperação** das ações do quadro desde o último evento (na subida e de hora em hora). O quem é o membro
do Trello, o quando é a data da ação, a mesma ação não repete. O que ele traz (#322, em dia com as Produções):
- o **card novo** vira Produção (pelo aviso ao vivo; a recuperação cria só a do card do PROMeiro, o do envio, e a do
  card criado numa lista de entrada, #354), já com as etiquetas, os membros e o
  checklist com que nasceu (lidos do card), o Roteiro do envio para o card e as **artes do envio** (#324: a lista e a
  quantidade que o envio do roteiro guarda na Produção na hora, sem ler de volta a coluna do Teable; o Pedido avulso já
  nasce com elas). O **envio** cria a Produção do card na hora (#354), pela mesma tradução, com as artes, os designers e
  a praça do envio: o aviso do card, quando chega, só confirma (um "criada" só);
- o **card de filme** novo (#355), criado na lista dos filmes pelo FilmeBOT ou pelo PROMeiro: pelo aviso e pela
  recuperação, nasce na hora já como card de filme, com as regras dele (o due não é prazo, a praça vem do campo, só o
  ativo de ontem em diante), pela mesma leitura dos cards de filme. Quem é card de filme é a **regra das praças** (a
  praça Filmes, a marcada, #365), pela etiqueta do card, em qualquer lista, não a lista. A etiqueta posta depois num
  card que já é Produção comum pede a mesma leitura, que a converte. A leitura de 5 em 5 minutos fica de reserva e não
  duplica;
- o **filme** do card de atração da sessão (#324): o card novo e o que muda de nome são ligados ao filme pela **grade**
  (as exibições da sessão no dia da claquete), com a regra do anexo: um filme só, sem ambiguidade. O **card do filme
  anexado** manda sobre a grade; **tirar o anexo** desliga o pôster;
- a **lista** diz a etapa (veja Etapa); a **entrega** concluída é Entregue; **arquivar** arquiva e marca **fora do
  Trello**, e desarquivar tira a marca; o card **apagado** lá, ou **movido para outro quadro** (#324), ganha a marca fora
  do Trello (o evento "apagou o card no Trello" ou "moveu o card para outro quadro"), e a Produção fica;
- o **membro** que entra ou sai é o **designer entrou** ou **saiu**; a **etiqueta** posta ou tirada fica nas etiquetas
  do card da Produção (a FILMES leva ao bloco Filmes na hora) e vira o **marcador**. Depois de um membro ou de uma
  etiqueta, vale a regra da etapa da produção da arte: com designer ou etiqueta de trabalho, Produzindo; sem nada,
  Entrada; FINALIZADO, Entregue (a Entregue e a Arquivada não voltam assim);
- a **arte marcada** e **desmarcada** (o item do checklist); o checklist mudado de forma (item novo, renomeado,
  apagado) é lido do card, como no checklist do card (#255);
- o **card do filme anexado** liga o pôster (#283);
- o **nome** do card é a claquete; a **prioridade**, a **complexidade** e a **praça** (os campos ligados) mudam a
  Produção; o **due** do card fica só na linha do tempo ("prazo do card"): o prazo é do PROMeiro.
O aviso atrasado (mais velho que o último da mesma família: a etapa, o mesmo designer, a mesma arte, o mesmo campo, a
mesma etiqueta) fica no histórico sem mudar a Produção. O aviso que só repete o último evento da família (o **espelho**:
o Trello devolvendo o que o próprio PROMeiro fez) e o due igual ao prazo não viram evento de novo. Quando o aviso muda
alguma Produção, as telas abertas (as Produções, o Hoje, a Pauta) releem sozinhas.
A **correção feita à mão no Teable** (na linha da produção da arte) **não chega** ao PROMeiro (#324): o certo é
corrigir no card do Trello (o nome, a etiqueta, o membro, o checklist, o anexo do filme), que avisa.
**O aviso do Padeiro** (#139) grava os eventos com a origem "Padeiro", o quando da abertura do projeto e, como quem, o
designer da chave: a etapa e o **designer entrou** do Produzir, ou, na Produção Entregue, só **abriu o projeto**. O
atrasado segue a mesma regra da família.
As ações da janela do After (#147) também: o **fogo** da arte (o nível de antes e o de depois; a família é a mesma
arte; a janela manda o nível pedido, e a ação repetida não muda o nível de novo), a entrega, a volta (o **designer
saiu** e, sem ninguém, a etapa volta para a Entrada) e o desfazer, que grava o contrário da última ação da chave,
marcado com o que desfez.
_Evitar_: log, atividade, ação (a ação é do Trello)

**Linha do tempo** (da Produção):
Os eventos da Produção em frases curtas do dia a dia, em ordem, separadas por "·": "entrou 26/11 9h40 · Rafael pegou
10h02 · em produção 10h03 · 3 de 5 artes · entregue 15h20". O dia só aparece na primeira frase e quando muda; as
marcações de arte seguidas viram uma frase só, com a conta até ali (sem o total, "3 artes marcadas"); a volta de
etapa é "voltou para a produção" ou "voltou para a entrada"; os campos são "prioridade alta", "sem prioridade",
"praça SP", "prazo 27/11 18h00". A Produção que já estava lá antes do primeiro evento começa por "na produção desde
20/11"; sem eventos, mostra só o estado atual (desde quando está na produção e, se saiu, a entrega), e sem nada, nada.
Aparece, discreta e só de leitura, no card aberto da Agenda, também no celular, lida só quando o card abre. Na lateral da revisão (#343, #371) aparece
sempre, com e sem a Produção: os eventos do card, as versões do texto (no modo privado, também para quem revisa, sem o
restaurar, #377) e o "chegou" do roteiro; aberta no computador e,
no celular, recolhida como a do card, com o último evento. Os eventos vêm do aviso do Trello (com quem
fez, o membro do Trello), do Padeiro e do próprio PROMeiro. Só o **eco** se junta (#390, #397, #399, confirmado pelo
usuário em 03/12): o mesmo evento (o tipo, o campo, o antes e o depois) no mesmo minuto, feito pelo PROMeiro ou pelo
Padeiro e chegando de novo pelo aviso do Trello, aparece uma vez, com a linha de quem fez aqui; o autor que vem do
Trello não conta (o Trello devolve com o dono do token ou com a automação), como no servidor; cada eco junta com um
evento só, e o PROMeiro e o Padeiro não são eco um do outro. A **autoria do Trello** (#399): a ação do Trello feita pelo
membro dono do token ou por uma automação (o Butler) nunca mostra o nome do dono; mostra quem fez de verdade, quando o
PROMeiro sabe (a mesma ação, o tipo, o campo e o valor, gravada pelo PROMeiro ou pelo Padeiro até um minuto antes ou
depois; o due do card é o prazo), ou, senão, "automação do Trello", e o evento leva a marca de **automação** (para a
tela mostrar diferente). A ação do Trello de uma pessoa mostra o **nome do cadastro** dela (#408), casada pelo id do
membro do Trello (o designer_ID da tabela designers), não o nome que o Trello manda; sem o id no cadastro, o do Trello.
A mesma regra, uma só, vale no "quem" da mudança de arte do card (#418; o roteiro não é mais reescrito, #487). São dois sinais, e qualquer um basta: o **app** que fez a ação (o Trello diz, no appCreator,
quando foi o Butler ou outro app; o aviso e a recuperação guardam no evento) e o **membro dono do token**. O membro do
token vem da configuração (TRELLO_MEMBRO_DO_TOKEN) ou, sem ela, do próprio token, na subida. A regra é da leitura: os
eventos já gravados aparecem do mesmo jeito (os antigos, sem o app guardado, só pelo membro do token); vale na linha do
tempo, nas Produções da API, no "marcada por" da janela do After, no "quem" das artes renomeadas no card e na lista de
mudanças da API (com a marca da automação). Aprovado pelo usuário: o que o dono do token faz à mão também aparece
como automação, e quando há uma pessoa real ela aparece sem a marca. As ações
repetidas da própria pessoa aparecem todas (voltar, desfazer e voltar de novo são três linhas), e o que só o Trello
mandou, também. No card aberto e na revisão (#403), cada evento traz **quem fez** à parte da ação, sempre que o
PROMeiro sabe (também na prioridade, na praça, na complexidade, na etapa e no prazo do card; aprovado pelo usuário em
02/12). O evento gravado só com o nome, sem o id de quem fez, mostra o nome com as iniciais na cor neutra; o traço fica
só para o que não tem autor (o "chegou", a etiqueta automática). Cada evento traz também a **etapa em que aconteceu**, tirada das
mudanças de etapa: a mudança abre a etapa nova; antes da primeira mudança, a etapa de onde ela saiu; sem nenhuma, a de
agora; o arquivar não abre etapa. Na revisão, o "chegou" e as versões do texto de antes do card ficam em **Na
revisão**, e os de depois, na etapa do card naquela hora.
A linha vai **desde a primeira letra** (#427): a Produção que nasceu de um Roteiro escrito no PROMeiro mostra, no card
e na revisão, as versões guardadas do escrito ("começou o texto", "editou o texto", "corrigiu o texto") e os passos da
aprovação que ela mesma não anota ("mandou para aprovação", "reprovou o roteiro", com a conta dos comentários que quem
reprovou deixou naquela ida e o motivo, e "reenviou para aprovação"), lidos do roteiro escrito quando a Produção abre
(`eventosDaEscrita`), sem gravar nada nela. O que veio antes do card, e a aprovação que o fez nascer, ficam no grupo
**Escrita e aprovação**, antes da Entrada (o último, na ordem de trás para a frente); o que acontece depois (o texto
mudado, a volta pela aprovação) fica na etapa do card naquela hora. A primeira versão do escrito é a da **primeira
letra digitada** no texto, de quem digitou; o roteiro criado vazio (ou só com o título) não tem versão. A primeira
edição depois de uma reprovação fica guardada na hora, como "corrigiu", sem esperar os 5 minutos das versões.
A linha do tempo agrupa por etapa ou por data (a escolha de
cada pessoa) e filtra por quem fez. Qualquer pessoa logada lê (é o trabalho que a
equipe toda já vê no card do Trello), sem os ids do Trello; as Produções inteiras continuam só para administradores.
_Evitar_: histórico (na tela), log, atividade. Não confundir com a linha do tempo das edições, no editor do roteiro
(as versões dele).

**Prazo** (da Produção):
O deadline de verdade da Produção (#222): o dia e a hora (de São Paulo) em que a arte tem de estar pronta, definido
por alguém no PROMeiro. **Não é a exibição** (o dia em que vai ao ar, que vem à parte e menor: "exibe qua 2/12") nem a
data da claquete. O PROMeiro é o dono (guarda no SQLite) e o `due` do card no Trello só recebe o mesmo dia e hora
(tirar o prazo limpa o due; o Trello que recusa não desfaz nada, só avisa); nada vai ao Teable. Define, muda e tira quem tem a
permissão **prazo** (nasce nos dois Produtores e no administrador; vale só na praça da pessoa) ou quem criou a
Produção (quem mandou o card pelo PROMeiro). Na tela: "prazo seg 30/11 · 15h", ou "sem prazo", discreto; o clique abre o
balão do prazo (o `BalaoDeEscolha`, com as horas sugeridas e os próximos dias), com a `CaixinhaDoDesfazer`. Cada mudança
é um evento na **linha do tempo** ("definiu o prazo", "mudou o prazo para", "tirou o prazo"). A Produção **atrasou**
quando o prazo passou e ela não foi entregue: só o prazo diz, e sem prazo nunca atrasa. O prazo de antes (só o dia, que
ia ao Trello às 18h) virou o dia às 18h.
_Evitar_: prazo de entrega (o `due` do card do Trello, que só aparece na linha do tempo), "ao ar" ou exibição como prazo

**Prazo sugerido**:
A proposta de prazo que o PROMeiro faz ao card sem prazo (#293): o **dia de exibição** menos a **folga típica**, às 18h
de São Paulo. A folga é quantos dias (de São Paulo) a entrega veio antes da exibição; a típica é a mediana das folgas
dos cards entregues nos últimos 180 dias **parecidos** (a mesma praça, a mesma complexidade e o número de artes na mesma
faixa: 1, 2–3, 4–6, 7 ou mais); com menos de 3 parecidos, vale a praça; com menos de 3 da praça, todos. A folga que não
faz sentido (depois de ir ao ar, ou mais de 30 dias antes) fica fora; no número par, a maior das duas do meio. O dia
que cai no **plantão** volta para a sexta, e nunca fica antes de hoje. Sem exibição (ou com ela já passada), sem
histórico, com prazo ou na entregue, não há sugestão. É só uma proposta: até alguém aceitar (um toque, com o desfazer),
o card **não tem prazo** (não conta nas listas, no Hoje nem no Trello); aceita, é o prazo de sempre, e vai ao due. No
Pedido avulso, a exibição é a da claquete que a pessoa escreveu. A regra pura: `src/modelo/prazoSugerido.ts`.
_Evitar_: prazo automático, prazo padrão

**Plantão** (no prazo):
O sábado e o domingo no balão do prazo (#293): a marca discreta "plantão" ao lado do dia. O prazo sugerido nunca cai
nele (volta para a sexta); a pessoa pode escolher o dia do plantão à mão.

**API das Produções**:
A rota só de leitura (`GET /api/publico/producoes?de=AAAA-MM-DD&ate=AAAA-MM-DD`, #185) de onde um produtor da arte
puxa as Produções para o dashboard dele, fora do login, com o token dela (`PRODUCOES_API_TOKEN`, que se revoga trocando
ou esvaziando). Sem datas, a semana atual (de segunda a domingo); até 31 dias por pedido. Entram as Produções que
entraram, estiveram em produção ou foram entregues no período, sem as arquivadas, com os nomes dos designers, as campanhas e o
**prazo** (#222, com a hora de São Paulo; separado do `ao_ar`, que é a exibição). Os tempos
saem da **linha do tempo**: **entrou** (o card que entrou; sem ele, a entrada da produção da arte), **pegou** (o primeiro
designer, ou a primeira ida para Produzindo) e **entregue** (a última ida para Entregue, só na Entregue); o **tempo em
produção** é de pegou a entregue, em minutos. Cada Produção traz também as **diárias** (#225), contadas na hora do
pedido pela escala da arte de agora. As horas vão no fuso de São Paulo.
_Evitar_: exportação, relatório (não é um arquivo; é a rota que o dashboard puxa)

**API da escala da arte**:
A rota fora do login (`/api/publico/escala-da-arte`, #385) por onde o produtor do design lê e ajusta a **escala da
arte** pelo lado dele, como puxa as Produções pela **API das Produções**. A leitura (`GET`, o período como o da API das
Produções) traz os padrões, com a marca **bate ponto**, as exceções e a **supervisão do plantão** (o rodízio, as trocas
à mão e quem supervisiona cada fim de semana e feriado). A escrita cria, muda e apaga as exceções e define a
supervisão (a ordem, o início e as trocas); não mexe em padrões, papéis nem permissões. Lê com o token da API das
Produções ou com o de escrita; escreve só com o token próprio (`ESCALA_DA_ARTE_API_TOKEN`, um segredo do Portainer).
A escrita passa pelas mesmas regras da tela, e cada uma vai ao histórico da Configuração com a **origem "API"** no
lugar de quem mudou.
_Evitar_: integração, sincronização (o PROMeiro continua o dono da escala; a API só pede)

**Diárias** (de uma Produção):
Os dias trabalhados na peça (#225), do **pegou** ao **entregue** (na peça em andamento, até agora), pela **escala da
arte**. Conta por peça, não por pessoa: em cada dia, vale a maior fração entre os designers da peça (os de agora e os
que já passaram por ela), e dois designers no mesmo dia contam uma vez. A fração de um dia é a parte do turno que cai
dentro do período da peça: os dias inteiros do meio contam 1; o do começo e o do fim, só as horas dentro do turno
(pegou e entregou no mesmo dia, com 4h30 dentro de um turno de 9h: 0,5). A folga, as férias e o dia fora do padrão não
contam; o plantão conta. A Noite conta no dia em que começou. Sai com duas casas, e é null sem pegou ou sem designer da
peça na escala. Quando nenhum designer da peça tem a escala da arte (o padrão com turno ou uma exceção) em nenhum dia do
período, é **sem escala**, e não 0 (#366): o 0 é só para quando havia escala (a folga, as férias, o dia fora do padrão,
ou o período fora do turno). O card mostra "sem escala" como texto de apoio, com os nomes de quem está sem escala no
title; a API das Produções, que só dá número, dá null. Quem não **bate ponto** (#383, ver **Papel**) não tem horário:
cada dia que ele trabalha (o do padrão e o do plantão) e que toca o período da peça conta 1 inteiro, sem fração de
hora; a folga e as férias não contam, e com outros designers vale, em cada dia, a maior fração. **A ponta** (#394): o
dia sem horário que a peça não ocupa inteiro (o primeiro ou o último) só conta se a peça ficou nele ao menos meio dia
(12 horas); quando nenhum dia conta assim, conta 1, o dia em que ela mais ficou (das 23h50 à 0h10 dá 1 diária, não 2).
A mesma regra vale para o dia da **supervisão do plantão** num dia de folga, que conta como trabalhado. **Quem pegou e
saiu** (#394): o designer que já saiu da peça e ficou nela menos de 1 hora, somando as idas, não entra nas diárias nem
no "sem escala"; quem ainda está na peça entra sempre. Não fica guardada: mudou a escala, mudam as diárias. A regra é
`diariasDaPeca` (`src/modelo/diarias.ts`).
_Evitar_: dias corridos, tempo em produção (que é em minutos, do relógio)

**Tela de produções**:
A tela das Produções abertas por etapa, para qualquer designer (ADR 0006, interrogatório de 27/11): um **bloco da
praça** por praça, cada um com as colunas Entrada · Produzindo · Entregue dentro. No computador, os blocos ficam lado
a lado na largura toda (#119); no celular, um embaixo do outro. Mudar a etapa (arrastando ou com um botão)
move o card no Trello; ao marcar Entregue, entrega sem aviso de arte faltando (#382: Entregue vale como pronto). Se o PROMeiro e o Trello discordam,
vale o último que aconteceu, e os dois viram evento na linha do tempo. Cada bloco se recolhe numa coluna estreita, só
com a sigla e a contagem de cada coluna, e o PROMeiro lembra os recolhidos por pessoa (#113). No máximo 3 praças
ficam abertas: abrir a quarta fecha a aberta há mais tempo; a fechada mostra o nome na vertical (#159). A pessoa arruma
a ordem das praças arrastando pela faixa do nome, e o PROMeiro lembra a ordem por pessoa (#159). A Produzindo vazia
fica fina quando falta largura na praça (com espaço, divide a largura com as outras, #167) e se abre com um card no ar; o Entregue se divide por dia da entrega (#159). Um clique no card abre a
Produção na própria tela, no **card aberto** (#160): um painel de 720 px no centro, sobre um véu leve, que cresce do card
clicado e volta para ele ao fechar (no celular, a tela toda). Ali ficam a versão do roteiro (V1 sem versão nova, só no
detalhe), o apelido pelo lápis, a atração (a busca do cadastro), o **prazo** (#222, para quem tem a permissão do
prazo) e os designers (atribuir e tirar), que gravam na hora, vão ao Trello (o due do card, o membro) e viram evento; as artes no esquema da janela do After (a bolinha
numerada, a feita riscada, o fogo), que se marcam, apagam (com desfazer) e incluem, com o checklist do card espelhando;
e a linha do tempo, fechada num link. A atração escolhida vai ao link `atracao` da linha do card na produção da arte
do Teable (#173), não ao Trello (o card não tem o campo). Fica ao lado da Agenda (da tela da Fila), que continua, com a mesma
linha do logo, parada entre as telas (#159).
#210: cada praça rola sozinha (a área dos blocos só rola para o lado), e com espaço os cards de uma coluna ficam em
grade. A tela abre com **o que couber** expandido (no máximo 3): primeiro as que a pessoa não recolheu e, com lugar
sobrando, as recolhidas também (nunca abre toda fechada). O card mostra o **redator** e o **editor** do Roteiro ligado
(a meta dele; sem o Roteiro, nada). O **prazo** do card é só o definido (#222), com dia e hora; sem ele, "sem
prazo", discreto, e quem define clica ali mesmo. A **exibição nunca é prazo**: vem à parte e menor ("exibe qua 2/12"),
e o "atrasou" vem só do prazo. Os cards seguem o prazo e, sem prazo, a exibição (só para a ordem). O "Entregar" e a volta
(o **Sair do card** ou o **Reabrir**, #567) são setas para os lados, na mesma linha; o "Produzir" continua escrito.
#217, #282: os blocos dos **Filmes** e dos **VTs** vêm das praças sem opção no Trello, na ordem das praças, com as
mesmas colunas, a mesma grade e a mesma rolagem (só abrem com lugar sobrando depois das outras). Cada card fica num
bloco só, com ou sem designer: o card da prévia nos Filmes, o VT nos VTs, o resto na praça (o Produzir não muda o bloco). Os
filtros **sem designer** e **meus cards** (as pílulas ao lado do da campanha) valem na tela inteira e ficam lembrados por
pessoa; ligados juntos, mostram os de um ou de outro. "Meus cards" acha a Produção para todos os designers dela. No
card, a volta e a entrega são "← Sair do card" (ou "← Reabrir", no entregue) e "Entregar →"; o prazo só aparece quando existe, e a exibição fica só no card
aberto. Os designers vêm com o ícone de pessoa.
#350: os Filmes e os VTs são **praças**: só no agrupamento por praça têm o bloco (e o grupo) deles; por designer, o
card de filme ou de VT vai para o designer que pegou (sem designer, para o Sem designer), e por atração, para a
categoria da atração dele. A **lupa** filtra a visualização escolhida, sem trocar a tela por uma lista: no Kanban e na
Lista, as mesmas praças, colunas e grupos, só com os cards que batem (as entregues há mais tempo que a busca acha entram
na coluna Entregue); o Esc limpa e a visualização fica.
#363: no agrupamento **por designer** (no Kanban e na Lista), a Produção de dois ou mais designers aparece no bloco de
**cada um** deles (o card diz "com" os outros), e a contagem de cada bloco a conta uma vez; abrir, arrastar e as vagas
valem igual em qualquer das cópias (o arrasto solta só no bloco de onde saiu). Por praça e por atração, cada card fica
num bloco só. Na Lista, durante a busca, o rodapé dos entregues diz "+ N entregues" (sem o "nos últimos dias": a busca
traz as entregues de qualquer tempo).
#236: as **Produções da edição**, na área Editor (`#/editor/producoes`): a mesma tela, com as claquetes da pauta da
edição no lugar das Produções. Entram só as claquetes com Produção, da praça de quem edita (a da Produção da claquete),
de todos os editores dessa praça; o Produtor da edição (e quem é de todas as praças) vê todas. Cada posição da pauta é
um card. As colunas são o **estado da edição** da claquete naquela posição: na pauta é a Entrada (de hoje em diante),
editando é Produzindo, editada é Entregue (os últimos 3 dias). "Produzir", "← Entrada" e "Entregar →" mudam o estado
(o "Entregar →" é o "Entregar" do card aberto); "meus cards" são as claquetes do próprio editor; as visões são a Lista e
Por atração; a lupa busca nas claquetes lidas. O clique abre o card aberto universal, no ponto de vista do editor. A
regra é `telaDaEdicao` (`src/modelo/producoesDaEdicao.ts`).
_Evitar_: quadro, kanban, board (o quadro é do Trello); faixa da praça (o nome de antes do #119); "ao ar" como prazo

**Subgrupo** (de uma coluna das Produções):
O que divide os cards dentro de uma coluna da tela de produções do designer: o **dia**, o **status**, a **etapa** ou a
**atração** (os grupos de A a Z, o "Sem atração" no fim; no card de filme, a atração é a **sessão de filme**);
sem subgrupo, a coluna é uma lista só, na ordem que a pessoa deixou. Cada coluna tem o dela, escolhido no menu ⋮ da
coluna e lembrado por pessoa (pedido de 12/12/2026; antes era um só para a tela toda, na Dock, e essa escolha antiga
vale em toda coluna que ainda não tem a dela). A etapa só existe com o "Separar em etapas automaticamente" desligado
(a coluna inteira, com as três etapas juntas); ligado, as etapas já são colunas e a coluna volta ao subgrupo padrão.

**Campanha**:
Um conjunto de **Produções** com um nome ("Lançamento Avenida Carona"), para ver junto as peças de um mesmo esforço
(as chamadas de elenco, a AESP, o lançamento de uma novela nova). Não tem tipo, período nem lista de peças previstas: o
conjunto basta. Uma Produção pode estar em várias campanhas (o lançamento e uma AESP). Mora no SQLite do PROMeiro (no
backup); nada vai ao Trello nem ao Teable. Criam, ligam e tiram Produções o administrador, o **Produtor** (o produtor
da edição), os designers e os redatores; os outros só veem. O nome não se repete (sem caixa, acento e pontuação: criar
uma que já existe liga a que existe). Ligar e tirar entram na **linha do tempo** da Produção, com quem fez ("ligou à
campanha X", "tirou da campanha X"). Aparece como a **etiqueta da campanha**, um componente só em todas as telas: a
pílula com a bolinha no tom da campanha (o mesmo tom para a mesma campanha); no card de Produções, a primeira ligada e
"+N" das outras; no card aberto, todas, com a busca para ligar, "+ Nova campanha" e tirar com a caixinha de desfazer
(#178). O clique na etiqueta abre a página da campanha, em todas as telas, também no card de Produções (#171). Em
Produções, o **filtro por campanha** (#179): o botão "Campanha" na ponta da linha do título (a mesma busca da campanha do card
aberto) escolhe a campanha, e as praças de sempre mostram só as Produções
dela, com as contagens acompanhando; ao lado do título, "só" e a etiqueta, com o × que tira; o Esc também tira. Fica
lembrado por pessoa, como as outras preferências.
A página da campanha é o topo (os números e o pôster) e o **Gantt das peças** (#256): cada Produção é uma barra da entrada à entrega, com o prazo, a
exibição e a linha de hoje; a aberta vai cheia até hoje e tracejada até o prazo, e o atraso (depois do prazo) fica em
vermelho, também na entregue. As **atrasadas** do topo da página são só as abertas com o prazo vencido. O Gantt agrupa
por praça, por atração ou por pessoa (designer, redator e editor, com a **carga do dia**: quantas peças a pessoa tem
em andamento em cada dia). A campanha pode ter um **pôster** (uma imagem), que aparece no topo da página e como o ícone
dela na lista; sem pôster, o megafone.
_Evitar_: grupo, pacote, projeto (o projeto é do After), tag; cronograma (é o Gantt das peças)

**Aviso do Padeiro**:
O Padeiro avisando o PROMeiro direto, sem o n8n, quando o designer abre ou cria o projeto pelo card, pela Produção ou
pelo filme. Faz o mesmo que o Produzir: o designer entra no card do Trello e na Produção, com a origem "Padeiro". Se a
Produção já tem designer, o novo é somado; se já está Entregue, a etapa não muda e o aviso só fica registrado. Sem
rede, o aviso fica guardado e é enviado depois, com a hora certa da abertura. Vem pela **chave do Padeiro**.
_Evitar_: webhook do projeto (é a rota do n8n de hoje). Não confundir com o **aviso** da pauta nem com o aviso do Trello.

**Registro do projeto**:
A linha da tabela `projetos` da base PROMeiro para cada projeto criado, aberto ou alterado pelo Padeiro: o `.aep`, a
atração, as pastas, o designer, o momento e o card. Vem pelo **projeto do Padeiro** (`/api/padeiro/projeto`, com a
chave ligada), que também cadastra a atração nova, liga o card a ela e põe o designer da chave no card, como o fluxo
"PROMO - PROJETO" do n8n fazia. Não é o **aviso do Padeiro** (o Produzir): o registro não muda a etapa da Produção.
_Evitar_: log do projeto

**Caminhos da arte**:
O **output** (de onde a edição pega o render) e o **projeto** (o `.aep`) de uma Produção, no sistema
de quem vê (#233: sem a troca Windows / Mac; sem saber o sistema, o Windows), com o copiar, no roteiro aberto. Saem do
**registro do projeto** pelo card da Produção; com vários registros, vale o mais novo de cada caminho. O caminho que
chegou do Mac ganha o do Windows pelo servidor do mesmo volume visto em outro registro. Sem projeto registrado, nada
aparece. No **card aberto universal**, os caminhos são três (as bases, o **output** e o projeto, só a pasta,
#349) e vêm das
pastas da atração no cadastro; no card do filme e no card ligado a um filme cuja atração tem o **acervo da atração**
"do filme", o output e o projeto são os **caminhos do filme** (#312). Com o acervo "próprio" (a **Sessão da Tarde**) ou
"sem acervo", ficam as pastas da atração, mesmo com o filme ligado (#390, ADR 0011). A regra é uma só, no servidor; a
tela segue o que ele manda.
_Evitar_: path

**Caminhos do filme** (#312):
O **Projeto** e o **Output** de um filme, os mesmos da ficha, gravados na **tabela dos filmes** do PROMeiro (o cadastro
dos filmes continua no Teable). Saem da **regra dos caminhos dos filmes** (Configuração › Filmes), escrita com os
**tokens do caminho** como o tipo de projeto FILME do Padeiro (`…\FILMES\TITULOS\_{letra}_\{atracao} ({ano_producao})`).
Os filmes que já existiam foram gravados uma vez pelo que a ficha mostrava (a pasta deles já existe); o filme que chega
depois sai pela regra; mudar a regra só completa o filme sem pasta. O card do filme e o card da sessão ligado ao filme
mostram esses caminhos (o projeto é a pasta do filme, sem o `.aep` da claquete), e a atração do card é a da sessão: o
filme nunca é a atração, só o vínculo. O card da sessão só os mostra quando o **acervo da atração** é "do filme" (Tela
Quente, Supercine, Sessão de Sábado); a **Sessão da Tarde** (acervo próprio) ligada ao filme pela grade fica com as
pastas dela, e o filme continua ligado só pelo pôster (#390, ADR 0011). A ficha, a lista do Padeiro (filmes-recentes) e o "pronto para abrir" leem os
mesmos, pelo canal de sempre. O "pronto para abrir" do Padeiro segue a mesma regra do acervo (#397): na Sessão da
Tarde ligada ao filme, confere a pasta do projeto da atração, e não a do filme; na de acervo "do filme" e no card do
próprio filme, a do filme.
O que o PROMeiro grava vale: o Teable é **espelho** (#315). Com os dois campos de texto da tabela filmes do Teable
ligados pelo nome na Configuração › Filmes (o **espelho no Teable**: o campo existe e é de texto; os de projeto e
output de lá são fórmulas e não mudam), toda gravação dos caminhos (a primeira carga, o filme novo, o título ou o ano
mudado pela ficha, completar pela regra) vai também para eles, e ligar manda todos os filmes uma vez. Sem os campos
ligados, nada é espelhado; o Teable que falha não muda nada no PROMeiro.
_Evitar_: pastas da atração (no card do filme)

**Output** (no card aberto universal, #233):
A pasta onde a arte fica e de onde a edição pega as artes para importar no projeto dela: o campo de output da atração
no cadastro. Vem em destaque (o fundo
tingido), entre as bases e o projeto (a pasta de projetos da atração; #349: só a pasta, sem o nome do arquivo `.aep`,
no que se vê e no que se copia).
Sem atração, o pedaço que falta aparece tracejado ("atração"), depois da pasta de cima mais comum entre as atrações, e o
card convida a ligar a atração; ligada, os caminhos entram. O editor vê as bases e o output, não o projeto (não tem
acesso à pasta).
Desde o #249, o output tem uma **base** (a pasta) e, embaixo, **subpastas** com rótulo (SERVIÇO, CRÉDITOS…),
cada uma com o caminho inteiro e o seu copiar; o **output solto** é um caminho inteiramente diferente, com o rótulo.
No cartão, o caminho fica numa linha só, truncado no início ("… \ FESTA NA PRAÇA \ …"), e o inteiro está no lápis e
no copiar (#254). A ficha da atração tem os mesmos **Caminhos** (Bases, Output e Projeto), cada um num campo só e
com o caminho inteiro, em quantas linhas precisar; o que se muda ali é o padrão da atração, não o ajuste de um card. A subpasta entra por um campo só (#254): `/NOME DA PASTA` e Enter, com o rótulo no nome da pasta; o caminho inteiro
(`\\servidor…`, `/Volumes/…`) vira o output solto. As
subpastas vêm da atração, como padrão (o "+" do Output na ficha dela, guardadas no PROMeiro), e os tokens valem nelas. O
índice do buscar do Padeiro manda a base no `out`, como sempre, e as subpastas inteiras em `outs`.
_Evitar_: saída da arte, pasta de saída

**Caminho ajustado à mão** (no card aberto universal, #249):
A exceção de um card: as bases, o output, o projeto ou as subpastas do output mudados só naquela Produção (o
**ajuste**, guardado nela), valendo sobre os da atração, que não muda. O cartão não leva etiqueta (#254): para quem mexe
na Produção, o "voltar ao da atração" aparece no modo de edição (o lápis), só no caminho ajustado; a mudança tem o
desfazer e entra na linha do tempo. O editor só lê. Nada vai ao
Trello.
_Evitar_: override, caminho personalizado

**Chave do Padeiro**:
O que identifica o Padeiro no PROMeiro: uma chave por usuário e por computador. O Padeiro se cadastra com o usuário do
computador e a sigla do designer; o cadastro fica **pendente** até um administrador ligar a chave ao designer. A chave
pode ser revogada. Se o mesmo usuário, no mesmo computador, se cadastra de novo com a chave já ligada, ela não cai: o
cadastro vira um **pedido novo**, pendente, e a chave ligada vale até um administrador aprovar o pedido (aí ela é
trocada) ou recusá-lo (aí ela fica). Com a chave pendente ou revogada, o cadastro novo a troca na hora.
_Evitar_: token de serviço, senha, login

**Índice do buscar**:
O que a busca do Padeiro (o acessorista e a claquete) procura: as atrações com as pastas e os padrões, as Produções
recentes, os filmes e as pastas citadas no Teams, num JSON só (`{ v: 2, … }`). Vinha do fluxo PROMO - BUSCAR do n8n;
com a **chave do Padeiro** ligada, vem do PROMeiro (`/api/padeiro/buscar`, #143), no mesmo formato.
_Evitar_: índice de caminhos (é o antigo, do path-search), índice local (o das pastas de um computador, no Padeiro)

**Anexo** (guardado pelo PROMeiro):
Um arquivo que o PROMeiro guarda no próprio banco (entra no backup) e serve por endereço fixo, sem depender do Trello
nem do Teable (#90): o **PDF do roteiro** que vai ao card no envio (ligado ao card da Produção, servido em
`/api/anexos/<id>/<nome>.pdf`; nenhum link dele vai ao Teable) e o **pôster do filme** (`/api/filmes/poster/<filme>`, a cópia do que estava no Teable
ou do que a prévia pôs no cadastro). O card do Trello continua recebendo o PDF, e o cadastro do filme, o pôster: o
PROMeiro guarda a cópia. O **anexo do card aberto** (#235) é o arquivo colado (Ctrl+V) ou solto no card: a
imagem, o PDF ou outro documento (até 30 MB, os tipos da regra em `src/modelo/anexosDoCard.ts`), ligado à Produção,
com quem incluiu, servido no mesmo `/api/anexos/<id>/<nome>` e **espelhado** nos anexos do card no Trello (o Trello
que falha deixa o anexo só no PROMeiro, com o "tentar de novo"; tirar tira o espelho junto). A **miniatura** de um
arquivo dos Arquivos da escrita (21/12/2026) é um JPEG pequeno guardado pelo conteúdo (a mesma imagem, o mesmo anexo),
servido em `/api/anexos/<id>/miniatura.jpg`; a meta do roteiro guarda só esse endereço. A miniatura antiga, em data
URL dentro da meta, o servidor troca pelo endereço (ao abrir o roteiro ou a sala e na manutenção de hora em hora); a que
nenhum roteiro, versão ou sala aberta cita sai depois de um dia. O **pôster público** (`/api/publico/poster/<filme>?t=<token>`) é o mesmo pôster aberto sem
login, para o Padeiro.
_Evitar_: anexo do card (é o do Trello), link temporário (o do Teable, que vence)

**Produção da arte (ARTE_producao)**:
A tabela do Teable com o registro de cada card (status, designers, entrega). É um **registro que o PROMeiro escreve**
(a linha nasce no envio, e as artes seguem as da Produção); o andamento (status, designers, entrega) o n8n ainda
escreve, a partir do Trello. Não é fonte: o PROMeiro não lê dela para se atualizar (ADR 0006, #322). Só serve à
**carga**, para começar do zero, em que cada linha vira uma Produção.
_Evitar_: demanda; fonte (dos eventos ou das Produções)

**Critério da agenda**:
O que decide o dia de cada card na Agenda. É um de três; a escolha fica no navegador:
- **exibição** (o padrão): o dia em que vai ao ar; o card sem data de exibição só aparece na busca;
- **entrada**: o dia em que entrou na produção (data_entrada); a semana termina hoje;
- **entrega**: o dia em que saiu (data_entrega); o card que ainda não saiu fica, tracejado, no dia do **prazo** da
  Produção dele (#222, pelo card do envio ou pelo Roteiro) ou, sem Produção ou sem prazo, no dia da exibição.
_Evitar_: filtro, ordenação

**Acervo**:
As artes que uma atração (ou um filme) já tem prontas, na tabela ARTES_acervo. A arte do roteiro que bate com o
acervo vem riscada. De onde ela veio (#401) é a claquete do vínculo da linha e quando: a entrega da produção dessa
claquete (data_entrega de ARTE_producao) ou, sem ela, a criação da linha no acervo.
_Evitar_: banco de artes, biblioteca

**Acervo da atração**:
Como o acervo de uma atração funciona. É um de três valores; sem valor, vale "próprio":
- **próprio**: as artes prontas são da própria atração (o caso comum);
- **do filme**: a sessão de filme; as artes prontas são do filme daquele dia, em qualquer sessão;
- **sem acervo**: a atração genérica (VTs, EVENTOS, Shows Diversos…), que não guarda arte; o que tem linguagem própria
  ganha atração própria.
O acervo também decide os **caminhos da arte** do card ligado a um filme (#390, ADR 0011): só o "do filme" usa os
**caminhos do filme**; o "próprio" e o "sem acervo" ficam com as pastas da atração. Veja **Sessão da Tarde**.
Não é a categoria: a categoria diz o gênero (novela, show, filme…), e dentro de uma categoria há os três acervos.
_Evitar_: tipo da atração, Genérica, Atração (como valor)

**Ficha da atração**:
O card aberto de uma atração na Configuração › Atrações (#220; antes, o painel dos Cadastros, que saíram): o nome, as
keys (a em conflito diz "também em…"), a categoria, as **pastas por área** (o Projeto e o Output, cada um com o copiar e
os campos da área de quem vê, e a **base da edição** de exemplo) e o acervo (o total de artes prontas, a divisão por
tipo com "sem tipo" em destaque e "Ver as N"). É ali que ficam a importação do acervo e o novo pacote. O PROMeiro grava
no Teable só nos campos da atração e nas keys dela. No celular, só consulta.
_Evitar_: página da atração, detalhe

**Importação do acervo**:
O CSV da pasta de output de uma atração (`nome;caminho;criado em`) que vira artes do acervo dela, conferido antes de
gravar, na ficha da atração. Só administradores e só atração de acervo próprio. Cada arquivo vira uma arte: o prefixo
"SIGLA - " é o tipo da arte (a sigla mais longa primeiro) e `_alfa`/`_alpha` é lettering. Cada linha vem com um estado:
- **nova**: a arte não está no acervo da atração;
- **completa o acervo**: a mesma arte está lá sem tipo, e só ganha o tipo;
- **corrige o acervo**: o nome do acervo é que estava errado (quase igual ao do arquivo): a mesma linha do acervo é
  renomeada, com o mesmo id;
- **já no acervo**: a mesma arte (pela chave) com o mesmo tipo; não muda nada;
- **cópia** (o filtro "Versões e cópias"): o arquivo copiado ("- Copy", "(1)"), a versão da mesma arte (D/E, VERT,
  6S…) ou a mesma arte repetida no CSV; conta uma vez e não é gravada;
- **fora**: a pasta, o nome sem "SIGLA - ", ou a linha que quem confere tirou ou decidiu deixar fora;
- **para decidir**: a pergunta que a conferência faz antes de gravar, na própria linha: o nome parecido com um do
  acervo ("é a mesma: erro no arquivo", "o do acervo está errado: corrigir" ou "é outra arte"), o acento sugerido pelas
  palavras das fontes (o sugerido ou como está), o tipo tirado do começo do nome sem "SIGLA - " (confirmar ou fica
  fora), a sigla que não é tipo, como COMP (fica fora ou ganha um tipo do campo, nunca uma opção nova) e o rodapé
  composto (dois nomes num rodapé). Nome e tipo também se editam na linha, e o estado é recalculado pela chave; em
  lote: aceitar os acentos sugeridos, deixar fora as de uma sigla, dar um tipo às marcadas e tirar as marcadas. O
  Gravar só libera sem decisão pendente ("Faltam N decisões"), e o servidor também recusa.
As **regras de conversão** escrevem a arte como o roteiro escreve, e cada linha mostra o "antes → depois · regra": a hora
("2 10" → "2:10", com o dia junto e o período no texto), PROX → PRÓXIMO (PRÓXIMA antes do dia da semana), os acentos de
um dicionário fechado (NAO → NÃO) e a grafia da primeira fonte que tem a arte: o acervo da atração, os roteiros dela,
os roteiros de todas, o acervo de todas.
Gravar relê o acervo, cria as novas, dá o tipo às que completam e renomeia as que corrigem o acervo; o resultado é o
total "antes → depois". Cada arte gravada leva o **caminho** do arquivo (o campo `caminho` de ARTES_acervo; a que só
ganha o tipo ou o nome leva o caminho quando ainda não tem um).
Os **avisos** da conferência: os caminhos fora da **pasta de output** da atração (a do cadastro, o mesmo Output do card;
sem ela, a pasta mais comum dos caminhos já gravados no acervo dela) pedem a confirmação "É de … mesmo" para gravar, ou
levam o CSV para a atração em cuja pasta eles estão; o arquivo **já importado** (o mesmo nome ou os mesmos caminhos numa
importação não desfeita, ou os caminhos já gravados no acervo) diz quando, sem travar; com os caminhos na pasta e o
arquivo novo, o aviso é verde.
Cada importação gravada fica em **Importações**, na ficha (a data, o arquivo, quem e +N), e pode ser **desfeita** por
7 dias: logo depois pela caixinha preta e, até o prazo, pelo histórico. Desfazer apaga as artes criadas e devolve o tipo
e o nome antigos das que mudaram; a linha que alguém mexeu no Teable depois (a data de modificação dela mudou) não volta,
e o PROMeiro diz qual. A gravação **interrompida** (um lote que falhou) fica registrada até onde foi e pode ser desfeita
ou **retomada** (os lotes que faltaram, sem duplicar o que o lote sem resposta já tinha criado).
Com **lembrar as decisões** (marcado por padrão, no pé da conferência), as decisões viram **regras desta atração**, no
formato das regras das cargas à mão (trocas, ignorar, versões, cópias, semSigla e tipos), e a próxima prévia da mesma
atração já vem com elas: a linha diz "regra desta atração". Vira regra o padrão que a decisão nomeia (a sigla que não é
tipo, a abreviação da casa como DP → DAQUI A POUCO, a versão própria como " B" no fim, o nome escrito errado) ou o
próprio arquivo, que volta no próximo CSV da pasta de output (a linha tirada, o tipo decidido). A ficha mostra as regras
aos administradores, para apagar a lembrada errada.
_Evitar_: carga, upload, sincronizar, reverter

**Pacote gráfico novo**:
Quando a atração troca a identidade: as artes do acervo dela deixam de valer (zerar o acervo).

**Correção de grafia**:
A troca de uma grafia antiga pelo padrão nos dados que o PROMeiro não gravou (a pauta da edição, as atrações, o
acervo), numa página da **Configuração** ao lado da Edição (#267, #368), de quem tem a manutenção: lista as correções "de → para" para conferir, aplica no Teable
e guarda o valor antigo para desfazer. Na entrada não precisa: o PROMeiro aceita qualquer grafia e grava sempre no
padrão. Na pauta da edição, é a única escrita do PROMeiro além do **publicar** do Produtor, e só na base do
PROMeiro (a tabela da pauta de outra base só mostra as propostas). A linha que mudou no Teable depois da proposta não é
gravada ("mudou desde a proposta"). Cada correção aplicada fica no registro (o que era, o que ficou, quem, quando) e
pode ser desfeita, se a linha não mudou desde então. A correção que daria (M) espera a fórmula nova da key no Teable.
Nas atrações, a correção é **juntar**: o administrador escolhe a ficha que fica e o nome final; as artes do acervo, as
keys, as regras e as ligações (roteiros e filmes) das outras passam para ela, e as outras são apagadas. Desfazer recria
a ficha que saiu (com outro id) e religa a ela o que tinha passado.
_Evitar_: normalização, limpeza, saneamento

## Pauta

**Pauta**:
**O que fazer**: o que cada editor vai editar em cada dia. "Pauta é o que fazer. Escala é quando fazer." (o
usuário). São as claquetes que casam com uma **Produção** (ADR 0008), com as **infos**
delas, e os **avisos** de cada **posição** da **escala**, mais o **recado do dia**. A **tarefa** e a claquete sem
Produção ficam no Teable, fora da tela (o que fica **de fora**). Mora no PROMeiro (ADR 0013, #424): o **Produtor**
monta e publica a pauta no **Montar a pauta**, no lugar da planilha da edição, e o dia publicado é o que a Pauta mostra.
Sem o Teable conectado, a Pauta é só do PROMeiro: os dias publicados e o que a **carga inicial** trouxe do Teable (a
pauta recente dele, copiada uma vez, na primeira subida com o Postgres conectado). Com o Teable conectado, ele é um
conector: a tabela EDICAO_producao (quem edita cada claquete, em que dia e em que turno, a planilha que o n8n grava)
continua lida, e depois da **Virada** recebe a cópia do dia publicado. A **correção de grafia** também escreve nela.
Quem monta a pauta vê, no alto, o **Para escalar**. É também a página do PROMeiro,
aberta a qualquer pessoa logada, na **sanfona da semana** (#378): os 7 dias lado a lado com o dia escolhido largo. O dia
aberto mostra o **recado do dia** em cima e, embaixo, as duas equipes: a **Edição** e o **Design**, cada uma com um
cartão por **turno** (o nome do turno da escala do dia; sem
ele, o dos **Turnos da edição** que começa na hora do editor ou, sem nenhum, o período em que o turno começa; veja
**Turno**), um bloco por pessoa e os **Ausentes** no fim. O primeiro cartão da Edição é o **Minha pauta** de quem é
editor, com a **contagem do dia** (as claquetes com a arte entregue). No Teable, cada linha é uma claquete, uma **tarefa**, uma **info** ou
um **aviso**; na tela, só a claquete que casa, a info e o aviso. A claquete sem editor aparece só para o **Produtor** (na
lista **Para escalar**) e para os editores (no fim da Edição). Cada pessoa tem o horário dela ao lado do nome.
Confirmado pelo usuário (#392): a **ilha** aparece ao lado do editor, no bloco dele, e não na linha da claquete; a
claquete com dois designers aparece com cada um no **Design**; o editor ausente que tem claquetes no dia continua no
turno dele e também aparece em **Ausentes**; o "hoje" da Pauta vira às 6h (a **régua** do dia); e hoje aparece em
`--ultra-tinta`.
_Evitar_: Pauta da edição (o nome antigo da tela), escala (a escala é quando e onde: o dia, o turno e a ilha; a pauta é o que fazer), grade da edição

**Sanfona da semana**:
A peça das telas por dia da semana (#378; a Pauta e, desde o #379, a Agenda da Fila): os 7 dias lado a lado, o dia
escolhido largo e os outros fechados, com o resumo deles. No computador (a partir de 1240 px), o cabeçalho de cada dia
leva a data e a **Conta**, e o mouse parado sobre um dia fechado faz a **espiada**: um anel se fecha em volta da conta
em 1 segundo e o dia abre num painel por cima dos vizinhos, sem mudar nenhuma coluna de lugar; o clique fixa. Só a
página rola, com os cabeçalhos dos dias presos no alto;
no tablet (701 a 1239 px), o **seletor** (uma célula por dia) fica preso no alto, cada célula em cima da coluna do seu
dia; no celular (até 700 px), o seletor e só o dia escolhido. A data e a contagem de cada dia aparecem num lugar só.
Na **forma em colunas** (#455, a Agenda da Fila; desfaz a forma empilhada do #413), no tablet e no computador, cada
dia do seletor tem a sua coluna logo abaixo, as 7 da mesma largura e todas abertas; a célula do seletor é o cabeçalho
da coluna, hoje (o de Brasília) fica marcado nela, e cada coluna rola sozinha. Nada muda de largura (sem a espiada).
No celular, o seletor e só o dia escolhido. A Pauta continua lado a lado.
_Evitar_: régua (era o nome no protótipo), abas dos dias, fita

**Design** (na Pauta):
A coluna da equipe de design no dia aberto da Pauta, ao lado da **Edição** (embaixo dela, quando o dia é estreito): os
designers da escala da arte, por turno, com as claquetes do dia em que cada um tem arte. A claquete na Entrada que já
tem designer vai para ele, e a de mais de um designer aparece com cada um e diz quantas artes são da pessoa. O designer
com claquete e sem escala no dia fica no **Sem turno**, o último cartão. Quem está no turno sem claquete ("fila vazia")
aparece só para quem monta a pauta e para o próprio designer.
_Evitar_: Designers do dia (o painel antigo), sem designer (a falta fica na claquete, do lado da Edição)

**Conta da Pauta** (do dia, da equipe e do turno):
Quantas claquetes a tela mostra a quem olha, também as que estão só no rascunho. A claquete de mais de um designer conta
uma vez em cada cartão e uma vez no total do **Design**.
_Evitar_: contagem do dia (o "N de M" do editor)

**Contagem do dia**:
O "N de M" do editor na Pauta: quantas das claquetes dele naquele dia já têm a arte entregue (ou
arquivada), com uma bolinha por claquete. Só contam as claquetes que casam com uma Produção (as que estão na tela); a
tarefa e o aviso não contam.
_Evitar_: editadas (a contagem é da arte entregue; a **editada** é outra marca)

**Provavelmente editada** (na Pauta, #207):
A estimativa de cada claquete dos dias que passaram (nunca hoje nem os dias futuros), pela pauta lida: a que volta na
pauta de um dos 7 dias seguintes foi repassada ("voltou na pauta de ter 1/12"); a que não volta provavelmente foi
editada. É a mesma claquete pela chave da Pauta (sem as versões e sem a praça), com a mesma **letra da chamada** (a letra
nova é outra chamada e não conta) e alguma versão da chamada em comum; a **versão do roteiro** nova (V2) conta, é a mesma
chamada repassada. Sem todos os dias seguintes lidos, a tela não estima a editada. A **editada** marcada à mão vale mais
que a estimativa, e a **contagem do dia** continua contando a arte entregue. O texto diz sempre que é estimativa.
_Evitar_: editada (sozinha, como se fosse certo), feita, concluída

**Etiqueta** (no card, #237):
A pílula no tom de uma cor, junto do estado do card. Na **arte**, as do card da Produção no Trello (só as que já existem
no quadro, sem o IGNORAR e sem as da etapa): o PROMeiro guarda as postas e as tiradas, e o card do Trello recebe; a
leitura do card continua trazendo as que forem postas lá. Na **edição**, as do PROMeiro, por claquete e posição da
Pauta, de uma lista que a Configuração › Edição edita (nasce com Aguardando arte, Aguardando locução, Em
aprovação e Alteração). Cada troca tem o desfazer e entra na linha do tempo. Na tela, as etiquetas da arte se chamam
**Status** (#349: o botão e o balão do card aberto); a **etapa** continua sendo a Entrada · Produzindo · Entregue. As da
edição aparecem só para quem edita (o editor e a produção da edição), não no card do designer.
_Evitar_: label, tag, marcador (o marcador é o status lido do Trello)

**Etiqueta automática** (#237):
A etiqueta que aparece e some pela regra (src/modelo/etiquetas.ts), com o raio (o mesmo sinal da automação na linha do tempo): **Alteração** (arte e edição)
enquanto alguma alteração não está pronta; **Em aprovação** (arte) com todas as artes e alterações marcadas, antes da
Entregue; **Aguardando arte** (edição) enquanto alguma arte da Produção não está marcada. Não se põe nem se tira à mão;
na arte, vai ao card do Trello quando existe no quadro, e a linha do tempo registra quando entrou e saiu. #391: seguem o
contador (#382): no card Entregue tudo conta como pronto e nenhuma aparece, na tela e no Trello.
Decidido em 04/12/2026: automático é sempre o raio (a etiqueta automática e a automação na linha do tempo).

**Seção Em aprovação** (#402):
O grupo no topo da coluna Produzindo das Produções com os cards que estão com a etiqueta **Em aprovação** (a automática
ou a do Trello), com o rótulo e a contagem; os outros cards da Produzindo seguem embaixo, com as divisórias por dia. Só
aparece com card nela. É só leitura: o status muda pelo card, e soltar um card na seção não o põe em aprovação.

**Pedido avulso** (#211):
O pedido de arte feito direto nas Produções, sem roteiro, por quem é da arte, da edição ou Produtor (ex.: os chromas
de uma atração, um ajuste pedido pela edição). Começa como rascunho, com a claquete, a praça e ao menos uma arte, e é
**Arte nova** ou **Alteração**. Ao salvar, ou é **juntado a uma Produção** que já existe, da mesma atração e da mesma praça
(a Arte nova vai para as artes do pedido, a Alteração para a lista de Alterações; a entregue é reaberta, pela regra do
**Reabrir**), ou vira uma Produção nova, com o card no Trello. A claquete igual à de uma Produção aberta na mesma praça só pode ser juntada.
O rascunho não se perde (#289): é guardado por pessoa (com os anexos já enviados) e volta igual depois de sair das
Produções; some quando o card é criado ou juntado, ou quando a pessoa o **descarta** (com o desfazer).
A praça do pedido pode ser também uma sem opção no Trello (#282: **Filmes** e **VTs**, depois das praças no seletor),
com a regra do bloco: o de filme nasce com a etiqueta Filmes que já existe no quadro; o de VT ganha o "VT" na frente da
claquete que não começa com ele. Os dois ficam no Trello com a praça que a claquete diz.
_Evitar_: pedido na Entrada, demanda, correção

**Alteração** (no card aberto universal, #234):
O pedido de mudança numa Produção, numa lista própria ("Alterações"), separada das artes do pedido, com a parte dela
na **conta das artes** ("0 de 2"), a marca de pronta (com o desfazer) e uma **nota** opcional, escrita no mesmo balão de comentário da escrita.
Não tem ligação com a arte alterada. Inclui quem atribui arte e quem edita as chamadas (o editor só inclui alteração, e edita o texto só da que ele incluiu, #605).
No Trello, é um item do checklist das artes com "ALTERAÇÃO: " na frente, e é por esse prefixo que a leitura de volta a
mantém na lista; o PROMeiro é o dono, e o Trello que falha só traz o aviso. O texto fica na caixa em que foi escrito, em todo caminho (também o Pedido avulso), e
se edita na lista como o nome da arte (#605); a marca de pronta, o fogo, a IA e a nota vão junto com o texto novo. Na API das Produções, vem à parte das artes.
Toda alteração nova num card entregue o volta para a Entrada pela regra do **Reabrir** (#568), por qualquer caminho: o
"+ alteração" do card, o da Pauta e o **Pedido avulso** juntado. Os designers ficam, o card reaparece nas Demandas
deles com o aviso da alteração, e a alteração nova fica aberta, sem riscar. No card que não está entregue, a etapa não
muda. A alteração **aberta** (pedida e ainda sem marcar) aparece no card leve como a etiqueta "alteração" ("2
alterações"), só no card que tem (#572); o pedido em si fica nos **Avisos do Hoje**.
_Evitar_: refação, correção (a **Correção de grafia** é outra coisa), arte nova (a arte do pedido é outra coisa)

**Mudança de arte** (#337, #338, #339, #347, #487, ADR 0014):
A arte do card é uma **cópia com nome de origem**: o card tem a própria cópia das artes (nome, tipo, fogo, feita e as
alterações, as **Artes do card**), e cada arte guarda o **nome de origem**, que é o nome dela no roteiro. O card, o
Trello e o Teable seguem a cópia; **o roteiro não é reescrito** (ADR 0014, que substitui as regras de volta ao roteiro
do #364, #367, #371, #377 e #387). Toda mudança passa por uma operação só no servidor, que recebe **de onde** ela veio
(o roteiro, a lista ou o Trello), **quem** mudou, o **tipo** (alteração ou acerto do texto, perguntado na hora: o #341)
e o antes e o depois; dela saem a Produção, a linha do tempo ("Ana Souza mudou a arte no card: AO VIVO HOJE XYZ (BBB) →
AO VIVO HOJE"), o nome do item no checklist do Trello (nada novo no fluxo) e a coluna das artes com a quantidade no
Teable. A mudança feita no card, por qualquer pessoa, ou no item do checklist do Trello muda só a cópia. Quando o item
do Trello e a cópia discordam (o nome corrigido no Trello, o que veio diferente pelo n8n), **vence quem mudou por
último**, pela hora (a do Trello é a da ação no card, com o membro que fez: "Juliana mudou a arte no Trello"): a arte é
achada na cópia pelo nome que já teve ou pela mais parecida, só quando ela é claramente a mais parecida; na dúvida entre
duas ou mais, não casa, e o card pergunta "qual arte é esta?" (com o desfazer e a linha do tempo). Na revisão, só quem
pode mexer nas artes do card responde o "qual arte é esta?" (#347), e o designer do card também (#395); os outros só a
veem. A resposta é "apontou a arte" na linha do tempo. O eco da própria ação do PROMeiro não vira mudança (#340). O
**fogo** acompanha o nome novo (na lista e no Trello). Os **itens irmãos** da arte de vários tipos ("HOJE (RDP)" e
"HOJE (CRT)") mudam juntos, no card e no Trello. A coluna das artes do Teable leva só as artes do pedido, sem as
alterações.
**Aviso de leitura**: na revisão e na escrita, a arte cujo nome no card é diferente do nome no roteiro mostra só a dica
de leitura, discreta: "no card: HOJE 22H". Não é marca nem sugestão, não pede ação, e some quando o roteiro passa a ter o
mesmo nome.
**A descida do roteiro para o card** (revisão, V2 ou letra): a cópia nova assume a Produção do card na hora, mas só o
vínculo: as artes vão ao card e ao Trello quando a revisão envia, com o nome de quem enviou (#347); a revisão que envia
a versão nova ao card que já existe anexa o PDF dela e comenta "V2 enviada por Fulano", como o fluxo antigo (#340). Cada
arte desce pela regra dela:
- a **intocada** (ninguém mexeu no card: o nome da cópia ainda é o de origem) atualiza sozinha para o nome do roteiro;
- a **mexida** (o nome no card é diferente do de origem) fica com o nome do card; a linha do tempo avisa "o roteiro
  mudou esta arte para X", com o **"usar a do roteiro"**, que troca o nome do card pelo do roteiro;
- a **nova** da V2 entra sozinha, com a marca de nova e a linha do tempo, como no reenvio de antes;
- a que **saiu** do roteiro: se já foi produzida (**feita**), fica no card, e a linha do tempo diz "saiu do roteiro na
  V2", sem selo na lista; se **não foi feita**, some do card.
O legado (#487): os riscados e as marcas "mudou" já gravados param de aparecer, sem migração; os dados ficam guardados e
os roteiros já enviados não mudam.
_Evitar_: reescrever o roteiro (a mudança no card nunca volta ao texto), riscado do nome de antes, marca "mudou" na
revisão, sugestão ao redator ("Mudou a arte no Trello", "na lista do card"), "só no card" (as regras de volta que o ADR
0014 substitui)

**Artes do card** (#478, #479, #480, #481, #487, ADR 0014):
A **cópia das artes do card**, com o nome de origem (o nome da arte no roteiro) em cada uma: a lista das artes de um card como o navegador a vê e muda, as artes do pedido, as alterações e as perguntas "qual arte
é esta?". Toda tela que mostra as artes de um card (o card aberto, a lateral da revisão e os Meus cards do Hoje) usa as mesmas
Artes do card, uma só por card, dividida entre as telas abertas. Elas cuidam da **Mudança de arte** do lado de quem usa, sem nunca reescrever o roteiro:
marcar e desmarcar, apagar e devolver, renomear, apontar a dúvida, incluir a arte e a alteração, e o fogo (o designer e
o prazo não entram). A lista muda na hora e o pedido vai ao servidor numa fila: **o último pedido vence** (#289), e a
Produção que volta com a resposta do último pedido vale; a recusa volta a lista ao que era e dá o aviso, sempre no mesmo
formato ("Não apagou a arte: …"). O desfazer da última mudança desfazível (apagar, renomear, apontar, a alteração pronta)
mora nelas, e são elas que dizem quem **pode mexer** (marcar e renomear: quem atribui arte ou o designer do card) e quem
**pode mudar** (apagar, o fogo, incluir, apontar). Sem o servidor (o modo navegador) e nos testes, a lista vive em
memória, com as mesmas regras.
_Evitar_: checklist (é o espelho no Trello)
**A lista é a cópia** (#339, #487): renomear a arte na lista (da revisão ou do card aberto; o clique no texto dela) muda
só a cópia do card, e vai ao Trello e ao Teable pela mesma operação, com o desfazer; o roteiro não muda, e a revisão e a
escrita mostram a dica "no card: X". No card sem roteiro (criado à mão no Trello), a lista é a fonte, e o checklist
espelha. Renomeiam e marcam quem atribui arte na praça (o administrador também, sem a ligação de designer) e o designer
do card (#364; #395: o **designer do card** também apaga, inclui e sobe o fogo, mesmo sem a permissão de atribuir arte).
_Evitar_: sincronização, atualização das artes

**Arte fora do texto** (#372):
A arte que a equipe de arte produz sem estar no texto do roteiro (um QR Code para um site, uma
proposta da arte), incluída pelo **"+ arte"** da lista da revisão (a mesma peça e o mesmo caminho do "+ arte" do card).
É arte do pedido: vai ao checklist do Trello e à coluna das artes do Teable, e não é alteração. É a arte do card que
nenhuma arte do texto acha pela regra que acha a arte do card (o nome, o que ela já teve, a claramente mais parecida).
Não some na releitura nem no reenvio. Na revisão sem Produção, fica guardada no roteiro e vai junto no envio que cria o
card. Inclui quem inclui no card. **Na tela, não leva marca** (#414): aparece como as outras, sem etiqueta e sem
riscado, na lista da revisão e no card; #418, #487: o servidor também não a marca mais (saiu o `soNoCard` das artes do
card, e com ele o aviso "só no card").
**A arte que saiu do texto** (#255, #414, #487): a regra é a da descida do roteiro para o card (**Mudança de arte**,
ADR 0014): a feita continua no card, sem marca, sem selo e sem pergunta (a linha do tempo diz "saiu do roteiro na V2"); a
não feita some do card. A arte fora do texto (a incluída à mão) não é essa: não some na releitura nem no reenvio.
_Evitar_: arte só no card, arte extra

**Acerto do texto** (#337, #345, #367):
A mudança no texto de uma arte que já estava certa: muda em todo lugar, sem marca, sem aviso e sem contar como
alteração; fica só uma linha discreta no histórico e na linha do tempo ("acertou o texto da arte"). O contrário da
**Alteração**, que muda o que a arte diz. A marca acertada na revisão só na pontuação que sobrava nas pontas (#345), no
acento ou na caixa (#367: "AMANHA" → "AMANHÃ") leva o nome certo ao card, ao Trello e ao Teable como acerto; a regra
que acha a arte (sem acento, sem caixa) não muda, só o nome mostrado acompanha.
_Evitar_: correção (a **Correção de grafia** é outra coisa)

**Editada** (na Pauta, #233):
A claquete daquela posição da Pauta (o dia e a claquete) que quem editou marcou no card aberto universal, pelo "Entregar"
(com a caixinha do desfazer; depois, "Desmarcar editada"). Fica no PROMeiro e entra na linha do tempo da Produção; na
Pauta, a claquete diz "editada", sem o "provavelmente": a marca vale mais que a estimativa. Marca quem edita chamadas;
o servidor confere. Na claquete com **versões montadas** a marcar (#407), a editada depende delas: só fica editada
quando todas as versões estão montadas.
_Evitar_: provavelmente editada (é a estimativa), feita, concluída

**Transformação** (#406, #407, ADR 0012):
A versão seguinte da mesma chamada, feita a partir da arte que já existe: a edição começa pela primeira versão que vai
ao ar (a N, por exemplo) e, depois da aprovação, transforma nas outras (a A, a H). **Uma Produção, várias versões**: a
arte é uma só, e as versões são transformações dentro da mesma Produção, não Produções novas. O designer produz as artes
de todas as versões que o roteiro indica (na lista de artes, com as marcas de versão, #367/#369); o editor monta e
substitui. Quando o roteiro diz uma versão e a planilha outra, também é transformação, não divergência (#406); o
**Enviar** também não avisa quando as artes dizem uma versão e a claquete outra (#418).
_Evitar_: versão divergente, conflito de versões, Produção nova (para a outra versão)

**Versão montada** (na Pauta, #407):
Cada letra das **versões da chamada** da claquete (as da planilha, ou as feitas à mão, e as lidas do roteiro, juntas e
sem repetir, na ordem de exibição; o MNT e o código desconhecido não contam) que o editor já montou. Na Pauta, a
claquete mostra uma letra por versão: a montada no fundo levemente tingido, a que falta só com o contorno, e antes da
letra a bolinha da **arte daquela versão** (pronta ou a fazer). A arte da versão é a que diz a versão, pela mesma
leitura das versões do roteiro ("…HOJE" é a H, "…AMANHÃ" é a A), junto com as artes comuns (as que não dizem versão,
que contam para todas as letras); sem nenhuma das duas, a letra vai sem a bolinha; o card entregue ou arquivado conta
todas como prontas. O editor da claquete (e quem monta a pauta, na praça; a mesma permissão da editada) marca e
desmarca com um toque na letra, com a caixinha do desfazer; cada letra vira um item na linha do tempo da Produção
("montou a versão H", e o desfazer dela). Fica no PROMeiro, por Produção e versão (a versão montada num dia continua
montada quando a claquete volta na pauta de outro dia); nada vai ao Trello nem ao Teable. A claquete só fica
**editada** com todas montadas; enquanto falta alguma, "editando · falta H", e a editada da posição acompanha. O
"Entregar" do card aberto na Pauta monta todas as versões, e o "Desmarcar editada" desmarca todas. O desfazer de um e
de outro (#418) devolve cada letra como estava antes: só as que ele mudou voltam, e a linha do tempo conta o desfazer de
cada uma ("desfez a versão H montada").
_Evitar_: versão editada, versão pronta (a pronta é a arte)

**Card aberto**:
O painel de 720 px no centro, sobre um véu leve, que cresce do card clicado e volta para ele ao fechar; no celular,
ocupa a tela toda. A tela de Produções, a Pauta, os Filmes e o card da Agenda abrem nele (#171); as
Pendências também (a Produção com falta e a Produção fora do Trello da Manutenção), sem sair da lista. No celular, o
voltar do aparelho fecha o que está por cima, um por gesto (o balão, a conversa, a linha do tempo, o card), e só sem
card aberto sai da tela (#645). No computador, o voltar do navegador troca de tela.

**Card aberto universal** (#233):
O card aberto de uma Produção, o mesmo na Pauta (cada linha abre o card dela; o card não troca de praça) e nas Produções, no lugar da ficha da claquete e do card aberto de antes. No computador, 1060 px em duas
colunas: a larga leva as seções da **função** de quem olha (o designer: Artes, Alterações e Anexos; o editor: Edição e
editor, Caminhos e Roteiro) e a estreita, a ficha (Atração, Campanhas, Designers) e o resto; no tablet e no celular, uma
coluna. A função sai do papel (quem edita chamadas e não atribui arte é da edição; quem atribui e não edita, da arte;
quem faz os dois, pela área em que está), e o card guarda, por pessoa e por função, as seções abertas e fechadas. Em
cima, o estado (um controle: para a arte, a etapa da Produção; para a edição, o estado da edição da claquete, com
Entrada = na pauta, Produzindo = editando e Entregue = **editada**; os dois com o desfazer e na linha do tempo), a
prioridade, a claquete (o clique edita o **apelido**), a versão só a partir da V2 ou de uma letra, e numa linha a praça,
o prazo, "vai ao ar", as **diárias** da peça (só para a arte e a coordenação), o tempo e o selo do roteiro. O editor vê a ficha só para ler, sem o fogo, sem
o projeto, sem o Trello, sem o próprio turno, e tem o "Entregar" da edição no lugar do "Entregar" da arte.
Quem abre o card pode escolher o **rosto** dele, o **card da arte** ou o **card da edição**, no lugar do da função de quem
olha. Na Pauta, a claquete da coluna Edição, da busca e do **Para escalar** abre o card da edição para todos; a da
coluna Design abre pela função. O rosto muda o que se vê, nunca o que cada um pode fazer.
_Evitar_: ficha da claquete (a de antes), modal

**Card resumido** (#241):
O card aberto da **Agenda da fila**: o card aberto universal reduzido ao resumo, com as mesmas peças (600 px no
computador). Em cima, o estado; a claquete (grifada quando tem prioridade, sem texto) e, logo depois, a rubrica
de quem revisou ("rev. você" quando foi a própria pessoa); numa linha, a praça, quando entrou e quando foi entregue. O
que não saiu não diz "entregue": com prazo, mostra o prazo e quanto falta ("faltam 2 dias", "falta 1 dia", "hoje" ou
"atrasou"). As pessoas em três seções, Redator(es), Editor(es) e Designer(s), no plural só com mais de uma; o Redator
leva também o roteiro, com o dia e o "Ver o roteiro". No pé, o ícone de expandir, sempre à vista, que alarga o card
no lugar até o card completo, e o botão do Trello; no completo, "Voltar ao resumo" encolhe de volta. O card completo é o
universal da Produção do card; sem Produção, o universal com o que houver: as artes do roteiro, as pessoas, o roteiro,
os caminhos pela atração e a linha do tempo do card no Trello.
_Evitar_: ficha do card no Trello (a de antes), balão do card

**Caixinha do desfazer**:
A caixinha preta embaixo, no meio da janela, depois de uma ação que dá para voltar: a frase do que aconteceu, o
"Desfazer" sublinhado e o × que fecha. Uma só em todas as telas (#171), por cima do card aberto, com o prazo de 8 s
em toda parte e o trilho do tempo, um fio claro que encolhe até o fim.
O Enviar da revisão, o Mandar para aprovar e o Reprovar também se desfazem (#645). A caixinha continua à vista na tela
seguinte, uma por roteiro, e o Desfazer leva de volta ao roteiro dela. O Enviar espera no servidor
(`servidor/envio-segurado.mjs`): nada vai ao Trello nem à Produção antes do prazo, e fechar a aba não perde o envio. Vai
o roteiro da hora do Enviar; o que alguém mexe na espera desce para o card depois, como em todo roteiro já enviado. A
versão nova que chega na espera herda o card da anterior, e as artes dela descem para ele. Se o servidor cai no meio do
envio, do Aprovar ou do reenvio, o roteiro volta à Fila com o aviso, e enviar de novo completa o mesmo card; sem saber se
o card nasceu, a Fila manda conferir no Trello. Sem rede, o Desfazer tenta de novo até o fim do prazo. Quando a resposta
do Enviar, do Mandar ou do Reprovar se perde, a tela pergunta ao servidor como ficou e, sem conseguir, diz que não sabe. O
Mandar para aprovar e o Reprovar valem na hora, e o Desfazer tira o passo (só quem fez, e só enquanto é o último). O
Aprovar não tem Desfazer: a Produção já nasceu.
_Evitar_: toast, snackbar
_Evitar_: modal, popup

**Escala da edição**:
**Quando e onde fazer**: o dia, o turno e a ilha de cada editor, e quem está ausente: as **posições** do dia e as
**ausências**. "Pauta é o que fazer. Escala é quando fazer." (o usuário): a escala diz quando e onde cada um está; a
pauta, o que cada um edita. Muda quem tem a permissão "Escala da edição" (#373), no Montar a pauta (as posições, o
Repetir e as ausências) e na Configuração › Edição (os turnos da edição).
_Evitar_: pauta (a pauta é o que fazer), plantão

**Posição** (na escala):
O lugar de um editor num turno do dia, com ilha e horário próprios. É a ela que se prendem as claquetes (com as infos)
e os avisos do dia.
_Evitar_: vaga, slot

**Ilha**:
A sala de edição, com tipo (AVID, VDI…), número e nome opcional. Fica na Configuração › Edição (guardada no PROMeiro). "AVID 46",
"ILHA 46" e só "46" são a mesma sala. A VDI 5 é uma ilha remota, usada por um editor temporário. A ilha em branco na
escala é esquecimento ou ilha ainda por definir, nunca "a de sempre" (confirmado por um produtor da edição, em
27/11/2026). A **ilha de costume** do editor é a que mais se repete nas posições dele nas oito semanas antes do dia; a
ilha está **ocupada** quando outra posição do mesmo turno já está nela. Na Pauta, a ilha de cada editor no dia aparece
ao lado do horário e do turno ("06:00–15:00 · AVID 22 · manhã"); a ocupada aparece como a **ilha dividida** ("AVID 22
também com Fulano, das 6h às 15h", com a bolinha da falta). Enquanto a montagem vem da planilha, a ilha, o turno e
quem está ausente na Pauta saem da foto da planilha que o n8n manda (a mesma leitura do colar da planilha); no dia
publicado que vale, da escala publicada.
_Evitar_: sala, estação; "ilha de sempre" para a ilha em branco

**Ausência**:
O período em que uma pessoa não trabalha: férias, folga, **dispensa médica** (o "DM" no horário da planilha) ou
licença. Na tela da Pauta, quem tem ausência no dia aparece em **Ausentes**; todos veem só isso, o motivo (na Pauta e
na Minha escala) e o bloco Ausências do Hoje, só quem monta a pauta ou tem a Escala da edição (#380). O "fora" fica para o que é **de fora** (da Pauta) e o card **fora do Trello**.
O período das férias não fica na planilha da pauta, e sim noutra
planilha; a da pauta tem, além dos dias, as abas "escala do mês" e "controle de férias". (Confirmado por um produtor
da edição, em 27/11/2026.)
_Evitar_: falta, afastamento, fora, "Fora no dia"

**Produtor**:
Desde o #215, são dois papéis, os dois protegidos (não se apagam):
- o **Produtor da edição**: o Editor, e mais montar e publicar a pauta, a Escala da edição (#373), as ilhas (cadastrar, juntar e remover, #218),
  as campanhas (#218), escrever nos roteiros da equipe e os roteiros de todos. É quem monta e publica a pauta (antes, a **coordenação**; a marca "produtor" nos Editores dos
  Cadastros dá este papel);
- o **Produtor do design**: o Designer, e mais revisar filmes, cuidar dos cadastros, o acervo, a manutenção, apagar,
  excluir do arquivo e os roteiros de todos. É o Produtor de antes do #215, que nascia no topo (tudo, menos a
  Configuração).
Os dois podem ser limitados a uma ou mais praças, na pessoa. "O Produtor", sozinho, só quando vale para os dois.
_Evitar_: coordenação (o nome de antes), coordenador (sozinho; o **Coordenador de design** é outro papel, #438), chefia

**Coordenador de design**:
O papel de fábrica (#438) no mesmo nível do **Produtor do design**: nasce com ele de **papel de base** e sem nenhuma
permissão a mais, isto é, "tudo do Produtor do design"; o administrador liga o que quiser a mais na tabela dos papéis.
Não é protegido (o administrador apaga). No banco que já existe, a migração `coordenador-de-design-438` o cria uma vez
só, no fim da lista; o apagado não volta, e o papel do mesmo nome criado à mão fica, sem o de fábrica. Também nas
marcas fica igual ao Produtor do design (decisão do usuário): não bate ponto, e o plantão segue o do Produtor do design.
As marcas continuam do papel (não vêm da base): ele nasce com elas, e no banco em que já tinha nascido batendo ponto e
fazendo plantão a migração `ponto-do-coordenador-de-design-438` as acerta uma vez só, menos quando alguém já as mexeu à
mão (o histórico da Configuração tem a mudança); depois, o administrador liga e desliga à vontade.
_Evitar_: coordenador (sozinho), coordenação, Produtor do design (é outro papel, ainda que com as mesmas permissões)

**Tarefa** (da pauta):
A linha da pauta que não tem a forma de claquete (o nome da atração e a data), não é aviso nem **info**: o trabalho que
ocupa o editor, como COMUNICAÇÃO, CALHAUS, PROJETO CALHAUS ou uma peça sem data. O que veio de um roteiro nunca é
tarefa (#515): a linha com o nome de uma claquete cuja Produção está ligada a um **Roteiro** é claquete, com ou sem data
no nome ("Festival Fict 2027 V2"). A **tarefa fixa** é a que se repete
toda semana na mesma posição. Saiu da Pauta e do Montar a pauta (ADR 0008): a que está no Teable fica lá, **de fora**,
e publicar não a apaga.

**Info** (da pauta):
A linha da pauta que é uma instrução para o editor, e não trabalho, sem a caixinha de anotação do aviso: "TRANSFORMAR
DA A B", "REDATOR VAI ACOMPANHAR", "ENTRA SÁBADO". O PROMeiro a reconhece porque começa por um verbo (ou tem "vai",
"vem", "deve" logo depois do sujeito) ou por uma palavra que continua a frase de cima. Vai com a claquete de antes, na
mesma posição; sem claquete antes, fica na posição. Não é item da pauta: fica escondida no balão (o balão de fala,
laranja quando tem texto), e o clique abre o texto ali mesmo. A info da claquete que fica **de fora** sai com ela. No
Montar a pauta, é texto no card da claquete, aberto pelo botão de balão de fala dela; a que o PROMeiro não leria como info grava com "OBS:" na
frente, para não virar tarefa.
_Evitar_: instrução (o rótulo na tela é "info"), observação

**De fora** (da Pauta):
O que o Teable tem no dia e não aparece na Pauta, porque não casa com uma Produção: a **tarefa** e a claquete sem
Produção, com as infos delas (ADR 0008). Nada é apagado; o Montar a pauta mostra o grupo "De fora", com o número e a lista, só para a
**Produtor**, e o colar da planilha mostra riscado o que fica de fora.
_Evitar_: escondido, ignorado, descartado

**Aviso** (da pauta):
Um recado do Produtor para o editor de uma **posição**, preso a ela; não é um item da pauta. No Teable, é a linha
com a caixinha de anotação marcada. Na Pauta, só o ⚑ com o número, ao lado da pílula do editor (e no Minha pauta); o
texto abre ao passar o mouse ou ao tocar. O recado para todos é o **recado do dia**. O que o Produtor
põe de recado na pauta é para um editor (o aviso), para todo mundo (o recado do dia) ou são as observações da reunião
com a gestão da Promo (confirmado por um produtor da edição, em 27/11/2026).
_Evitar_: nota, observação

**Recado do dia**:
Um aviso para todos naquele dia, sem posição.
_Evitar_: aviso geral, mural

**Rascunho** e **Publicar** (da pauta):
A pauta que o Produtor monta fica em rascunho, que só ele vê, até publicar; publicar é o que a equipe passa a ver.
Publica-se mesmo com **pendências** da conferência: elas avisam, não travam (ADR 0006; confirmado por um produtor da
edição, em 27/11/2026).
Cada dia está **vazio** (nada montado), em **rascunho** (montado e não publicado), **publicado** ou **alterado**
(publicado e mudado depois, à espera de publicar de novo).
_Evitar_: salvar, enviar, liberar

**Virada** (da pauta):
Só com o Teable conectado: o momento em que o Teable passa a receber a cópia da pauta publicada no PROMeiro. Um
administrador liga a chave da virada na Configuração, e publicar passa a copiar o dia para o Teable (o fluxo do n8n que
lê a planilha é desligado). No dia publicado vale o PROMeiro; o Teable é o espelho. Antes da virada, a pauta do Teable
vale e o publicado entra junto. Sem o Teable (ADR 0013, #424), não há virada: o PROMeiro é a única fonte, e o dia
publicado vale inteiro.
_Evitar_: migração, corte

**Para escalar** (na Pauta):
A lista do que ainda está sem editor, em cima da semana da Pauta, só para quem monta a pauta (#424). Tem duas partes. As
claquetes que já têm dia, de hoje em diante, e estão sem editor (na pauta ou no rascunho): primeiro as do dia aberto,
depois as dos outros dias; cada uma mostra o dia. E, no fim, as sem dia (veja **Aprovação do roteiro**): as
Produções que entraram nos últimos 14 dias, sem as arquivadas, que nenhuma linha da pauta casa (o rascunho, o "Para distribuir", os dias publicados e a pauta lida), uma
por claquete e praça, com a mesma lista "Em produção" do Montar a pauta (o nome com o **sufixo das versões**, das mesmas fontes da
tela de produções; a que não tem versão fica só com o nome). Arrastar (ou o "Pôr em…") para o bloco de um editor, em
qualquer dia, também o que passou, põe a claquete no fim da posição dele, só no rascunho (decisão do usuário): a
publicação, o histórico e o Teams não mudam. A que já tem dia sai do lugar de antes. Quem monta a pauta a vê no bloco do
editor, marcada "no rascunho", com a caixinha do desfazer "No rascunho · publique no Montar a pauta", que a devolve ao
lugar de antes; quem não monta vê só o publicado. Sem o Teable, os escalados do dia aberto sem nada aparecem vazios ("fila vazia") para
receber.
O clique em qualquer uma abre o **card da edição**; a sem dia abre sem o que depende da posição na pauta. A lista não
diz se a claquete tem card no Trello.
_Evitar_: sem dia, para distribuir, pendente

**Sala do dia** (de montar a pauta):
A edição simultânea do rascunho de um dia: duas pessoas com o papel de Produtor montam o mesmo dia ao mesmo tempo, cada uma vê
a outra e o campo em que ela está, e as mudanças aparecem para as duas. Ninguém trava nada: o que cada uma muda é
juntado campo por campo com o que a outra gravou; no mesmo campo, vale quem gravou por último.
_Evitar_: trava, bloqueio, sessão

**Cartão da pauta** (no Teams):
O resumo da pauta publicada que o PROMeiro manda ao canal da edição no Teams, nos horários da Configuração: a pauta do
dia por turno (editor, ilha, horário, claquetes e avisos), o recado do dia e o link para a Pauta. Republicar um dia que
já foi ao Teams manda a **pauta alterada**, com o que mudou desde o último cartão daquele dia.
_Evitar_: mensagem, notificação, card (card é o do Trello)

**Endereço do Teams** (de um cartão):
O endereço do fluxo do Power Automate pelo qual um cartão vai ao canal no Teams. Um por cartão (o da pauta, o dos
filmes e o do plantão), guardado na Configuração › Teams; depois de salvo, a tela só mostra que existe (#388).
_Evitar_: webhook (na tela), URL, link

**Cartão do plantão** (no Teams, #389):
O card oficial do **plantão** da arte que o PROMeiro manda ao canal pelo **endereço do Teams** do plantão, **na
véspera, às 14h** (a hora muda na Configuração › Teams): o título "Plantão" com o fim de semana (ou o feriado), o
supervisor e, a cada dia, "De 8h às 17h – Nome" de quem está no plantão (a regra do plantão: no fim de semana, quem
trabalha; no feriado, quem está de plantão). Só sai o **plantão confirmado**; sem confirmação, não sai e o Sistema
avisa. A mudança depois do envio manda o **plantão atualizado**, com o que mudou. Cada envio (ou falha) vai ao
Histórico da Configuração, em nome do Sistema.
_Evitar_: escala do plantão (no Teams), mensagem

**Plantão confirmado** (#389):
O plantão da arte de um fim de semana (ou de um feriado) que pode ir ao Teams. Fica confirmado quando os dados chegam
pela **API da escala da arte** (o plantão marcado, mudado ou tirado, ou a troca da supervisão daquele dia) ou quando
quem tem a escala da arte toca em "Confirmar plantão" (no balão da linha "Supervisão do plantão"; o desfazer tira). Até
lá, é **rascunho**: a equipe acompanha pela escala da arte e pela Minha escala, sem selo. Confirmado, continua
confirmado mesmo que a escala mude depois (a mudança vai no plantão atualizado).
_Evitar_: aprovado, publicado (publicar é da pauta)

**Repetir** (a escala):
Copiar para outros dias a escala de um dia (a ilha, o editor e o horário); nunca as claquetes, que mudam todo dia, nem
as tarefas fixas, que saíram da Pauta (ADR 0008).
_Evitar_: duplicar, clonar

**Turno** (da edição):
O início e o fim do expediente do editor num dia da pauta, no horário de São Paulo. Os turnos da edição são uma lista
na **Configuração** (a seção "Turnos da edição", de quem tem a Escala da edição, #373), cada um com o seu horário padrão; são os da escala, do Montar a pauta
e da Pauta, e cada **posição** pode ter o seu horário. O que passa da meia-noite (22–06) conta no dia em que começou. O bloco das 20h às 2h, sem nome na planilha, é a **noite** (confirmado por um
produtor da edição, em 27/11/2026). O **turno de costume** é o que mais se repete na semana: é a ordem dos editores
da semana na leitura da pauta. A **régua** do dia vai das 6h às 6h do dia seguinte: antes das 6h, "hoje" ainda é o dia anterior. Na Pauta
(#378), os editores se agrupam pelo nome do turno da escala do dia. Sem escala (#392, #399, pedido pelo usuário), o
início do editor se casa com a lista dos Turnos da edição: vale primeiro o turno que **contém** a hora de início (do
início do horário padrão, incluído, ao fim, excluído; a volta da meia-noite conta): quem começa às 4h cai na Madrugada
(22h às 6h), e quem começa às 22h também. Com mais de um turno que contém a hora, vale o que começou por último (21h
está na Tarde, das 14h, e na Noite, das 20h: vai para a Noite); no empate, o primeiro da lista. Só quando a hora não cai
em nenhum turno vale o turno de início **mais próximo** no relógio (#397); no empate, o que já começou. O **colar da planilha** usa a mesma regra para o bloco sem rótulo de turno, no lugar das faixas
fixas. Só sem nenhum turno com horário na lista vale o **período** fixo em que o turno começa: manhã (6h–12h), tarde
(12h–18h), noite (18h–0h) e madrugada (0h–6h). Turnos com o mesmo nome são o mesmo cartão (confirmado pelo usuário em
03/12). Não é o **turno da arte**.
_Evitar_: turno da arte (é outro)

**Turno da arte**:
O expediente da equipe de arte, que é outro: a Manhã, das 7h às 16h, e a Noite, das 16h às 0h30, que vira o dia
(confirmado pelo usuário em 27/11/2026). É uma segunda lista na **Configuração** (a seção "Turnos da arte"), com as
mesmas regras e a mesma edição dos turnos da edição, guardada à parte, que muda quem tem a permissão "escala da arte"
(#373; antes, a pauta). É o turno da **escala da arte**. Na tela, a seção se chama "Turnos do design" (antes
"Turnos da arte"), na página Design.
_Evitar_: turno da edição, período

**Escala da arte**:
**Quando fazer**, na arte: quais dias e em que **turno da arte** cada pessoa da arte trabalha (#224); o que cada uma
faz são as Produções. As pessoas da arte são as do papel Designer e
as de um papel que herda dele (o Produtor do design). Cada uma tem um **padrão** fixo (o turno e os dias da semana) e,
por cima dele, as **exceções** por data: a **folga** (não trabalha num dia do padrão), as **férias** (um período), a
**troca** de turno (trabalha no dia, em outro turno) e o **plantão** (trabalha num dia fora do padrão). A exceção de um
dia vale por cima das férias, e as férias por cima do padrão. Uma função só responde "trabalhou no dia D? em que turno,
de que hora a que hora?" (`turnoDaArteNoDia`), e é ela que as diárias usam; a Noite começa no dia D e termina 0h30 do
dia seguinte, e conta no dia em que começou. Fica na Configuração › Design (antes Arte), guardada no PROMeiro; na
tela, a seção e a permissão se chamam "Escala do design"; todos veem, e
muda quem tem a permissão "escala da arte" (o Produtor do design e o administrador). Quem tem um papel que não **bate
ponto** (#383, ver **Papel**) tem o padrão só com os dias, sem turno e sem horário; a folga, as férias e o plantão (sem
turno) continuam, e a troca de turno não existe para ela. Na escala e na Minha escala, o dia dela aparece sem horário
("trabalha"). Não é a **escala da edição**.
_Evitar_: escala da edição, pauta (a pauta é o que fazer), plantão (no sentido da edição)

**Versões da chamada** (o código de dia, na pauta):
É assim que a equipe chama o código de dia (AH, NAH, PNAH): o código no fim da claquete da pauta, entre parênteses ou, depois da data, sem eles, em qualquer caixa e com ou sem
acento (o D sozinho, sem parênteses, é a **letra da chamada**). Cada letra é uma versão: A amanhã, H hoje, N nesta <dia da semana>, P próxima <dia da
semana>, D dia X, M em <mês> (AH = amanhã e hoje). O PROMeiro as lê, mostra, guarda no padrão e compara sempre na
**ordem de exibição**, M D P N A H, qualquer que seja a ordem escrita ("(HA)" é "(AH)", "(NAHP)" é "(PNAH)"; #280). DIA (= D), MES/MÊS (= M), MNT (manutenção da grade) e PRO (o prólogo) são
inteiros. O prólogo é uma versão da edição: a claquete mantém o "(Prólogo)" no nome, como complemento, e a pauta traz
o código (`Terra(Prólogo)3/12 (PRO)`). O dia da semana, o número e o mês saem da data da claquete; sem ela, do dia da linha. O padrão, para onde a
**correção de grafia** leva as outras grafias, é uma letra por versão, maiúscula, na ordem de exibição, entre parênteses ("(DP)", "(M)"), e
(MNT). MANUT é outra grafia do MNT: a correção de grafia a leva para (MNT). A claquete sempre sabe as versões dela (as do **apelido**, #334): as da
**planilha da edição** (o código da claquete na linha da pauta com a mesma chave, "(DIA)", "(MÊS)", "NAH" depois
da data, pela leitura da pauta), senão as feitas à mão (o código digitado no apelido conta como à mão), senão as do
roteiro (#442: o código no apelido não vence mais a pauta). O código entre parênteses no fim do nome da claquete
("(AH)") aparece em toda lista quando a pauta e o posto à mão não dizem, antes do roteiro (decisão do usuário); "CCXP",
"(2027)", "D", "N" ou "B" no nome não viram código. O card e a Produção ficam com o nome como veio ("25/10 Dp", nunca
"25/10 (DP)"), e o código solto de mais de uma letra só sai da chave e da pasta. "25/10 Dp", "25/10 Manut" e "25/10 N" são outras
Produções, e não a "25/10": a pergunta de V2 não oferece uma pela outra, e as duas cabem no mesmo dia da pauta. A ordem
(#439, decisão do usuário): a pauta da edição manda; no máximo, o texto do roteiro preenche quando a pauta não traz o
código (a chamada de tempo: hoje, amanhã, em janeiro, quarta); do título, só o código entre parênteses no fim. Em todo o PROMeiro (a pauta, a montagem e o dia publicado, a agenda, a tela de produções, a revisão e o
editor), o código aparece como o **sufixo das versões**: colado no fim do nome, uma vez só e no padrão
("CHAMADA_CODIGO_27/11 (AH)"; o código entre parênteses que o nome já trazia sai dele, e a praça no fim fica antes do
sufixo; nas listas da pauta, o código solto depois da data, "27/11 AH", também sai quando há sufixo; a letra, a versão
do roteiro e o código que o PROMeiro não conhece ficam no nome, e o D sozinho, como toda letra sozinha no nome da
Produção, é a letra da chamada); o que ele quer dizer e de onde veio ficam na dica ao passar o mouse ("amanhã e hoje, das artes do roteiro", "da planilha da edição"). Cada pessoa liga ou
desliga o sufixo em Configuração › Preferências ("Mostrar o código das versões", lembrada por pessoa, começa ligada); desligado,
só o nome. Nunca há etiqueta separada embaixo do nome. O que está entre parênteses e o PROMeiro não conhece
("Fant(Making Maes)") é do título, não é versão (#439): fica no nome, como está, sem sufixo, sem a Versão do card e sem
ir à rota do Padeiro; sem a pauta e sem a chamada no texto, a claquete fica sem versão. Ele é **complemento** (veja
Estrutura da claquete, #448): fica na chave dos cruzamentos ("Gala 6/12 (Making Maes)" não cruza com "Gala 6/12"), no
caminho das pastas e fora da **correção de grafia**, que só aponta como código não reconhecido o que parece código
(as letras soltas e as grafias do universo, "(A/H)"). A claquete guardada e o que vai ao Trello e ao Teable continuam como estão, e a rota da
Produção do Padeiro manda o código como dado.
As **versões lidas** do roteiro saem das artes marcadas na revisão que dizem quando o programa vai ao ar ("NESTA
QUARTA" é N, "AMANHÃ, 22H30" é A, "DIA 28" é D, "EM JANEIRO" é M), na ordem de exibição, com o dia da semana conferido
pela data da claquete. Só o dia ("SÁBADO, 22H") é N se a data da claquete cai nos próximos 7 dias e P se cai depois,
com um "?" para conferir; o horário sozinho não é versão. Quando o roteiro diz uma versão e a planilha outra (o
roteiro em (D), a planilha em (H)), não é divergência, é uma **transformação**: a arte que chegou numa versão é
aproveitada e transformada na outra, no dia a dia da edição (um produtor da edição, #406). Nenhuma tela avisa; vale a
da planilha (ou a feita à mão), a mais nova, e o roteiro continua guardando a dele.
Trocar o código (de (A) para (H)), virar a **letra da chamada** (B, C) e subir a **versão do roteiro** (V2, V3) são três
coisas diferentes: as letras do código "servem para diferenciar as versões das chamadas" (um produtor da edição, em
27/11/2026); a letra da chamada e a versão do roteiro contam os ajustes, depois e antes de liberar para exibição. Na
tela, o código vem primeiro, colado no nome, e a letra e a versão depois ("… (AH) B V2").
**O universo dos códigos de versão** (#442, ADR 0016, decisão do usuário: "a pauta manda, mas escolhe desse universo de
possibilidades pré-setados"): a lista dos códigos que valem, cada um com o que quer dizer, fica na Configuração ›
Edição (seção Códigos de versão). Todos da página leem; só o admin cria, muda e tira, e a mudança entra no histórico.
Os de fábrica são M, D, P, N, A, H, MNT e PRO. A pauta e o texto do roteiro só produzem versões do universo: o que está
fora dele é nome, nunca versão. As seis letras do dia combinam entre si; o código criado pelo admin é inteiro, mesmo
com uma letra só. DIA, MÊS e MANUT valem enquanto o D, o M e o MNT estão no universo. Nas letras N, P, D e M, o
significado de fábrica sai da data ("nesta sex", "dia 28"); mudado, vale o texto escrito.
_Evitar_: tipo da chamada; "sufixo" sozinho (é o sufixo das versões, só na tela); "referência de dia" (descartado:
confunde com o dia em que a chamada vai ao ar)

**Ficha da claquete** (na pauta):
O que abre por cima da pauta com um clique numa claquete: as linhas da mesma atração com versões diferentes juntas (a
mesma chave, sem a versão e com a praça), os dias e turnos em que ela aparece na semana e a Produção dela. Na
própria claquete ficam a etapa, as artes a produzir (sem repetir), os designers, a praça e o marca-texto da prioridade
ALTA da produção da arte, ou "sem card". O cruzamento é pela chave da claquete, com a tolerância da busca do editor:
a exata, sem a versão no fim, sem a praça; só as Produções que entraram perto do dia da linha.
**Cada card na própria linha** (decisão do usuário, 25/12/2026): a claquete com card do G5 e card de SP são duas linhas da
Pauta, cada uma com o dia, o editor, os designers, a etapa, as artes e a entrega dela, e conta por duas. O nome segue a
regra da praça na Configuração: a de SP termina em "SP" ("Feira 28/12 SP (AH)"), a do Rio leva "RIO" na frente, a do G5
não leva nada, mesmo quando o card não traz a praça no nome. A linha escrita com "SP" é do card de SP; a sem praça, ou com
"Rede", é do card do G5. Sem o card da praça da linha, vale o que existir, mas no mesmo dia o card nunca fica em duas claquetes: se
o dia também tem a linha da praça dele, a outra continua na Pauta como está escrita, "sem card". Só o próprio dia conta: a
mesma claquete em dois dias tem o card nos dois, e publicar um dia nunca muda outro. O card de nome igual ao da linha ganha
do que só é igual sem o "RJ" do fim.
Ao publicar, a linha do card de SP é gravada com "SP" quando não há dúvida: nenhuma outra linha da pauta quer aquele card, em
nenhum dia em que ele cabe, e ela não escreve outra praça ("Rede"). Na dúvida, fica gravada como está escrita, e a Pauta
mostra o "SP" do mesmo jeito. Com a virada ligada, publicar tira do Teable a linha que a publicada substitui e a que
quem monta a pauta viu no dia e tirou; a que o PROMeiro nunca mostrou fica.
A linha **"PRACAS"** ("Feira 28/12 PRACAS") diz que aquele editor faz todas: vira uma linha por card, no mesmo dia e com o
mesmo editor, com as infos repetidas, e nenhuma vai para o **Para escalar**. A que também está escrita à parte no dia fica
só com a escrita à parte. Mover uma, trocar o editor dela, mudar o dia no Montar a pauta ou publicar grava cada uma com o próprio nome.
A Produção de código solto ou de letra M, P, N ou H no nome ("28/12 AH", "28/12 N") casa com a linha no padrão
("28/12 (AH)", "28/12 (N)") só com o nome e o código iguais: é assim que a pauta a grava. O "(Mm)" do nome não é código.
Se outra Produção da mesma praça também serve, ganha a não arquivada e, na mesma situação, a de nome igual ao gravado.
Como no mock-up aprovado, a ficha diz também onde a claquete está ("Na pauta de X · AVID 30 · 14:00–22:53", com a
**ilha dividida**, se houver), a **atração** da Produção e quando a claquete vai ao ar (a data escrita nela), as artes
prontas, as **artes** de cada Produção (a mesma peça do card aberto de Produções, com o fogo, só para ler), os caminhos
da arte, o roteiro (o escrito no PROMeiro abre o último envio; o anexado pela redação, o que chegou à fila, abre o
Roteiro aberto do Editor) e, nos avisos, a info da claquete ("info da coordenação"), que no card fica no balão. Na
claquete, as artes com as prontas no texto do card de Produções ("1 de 3 artes"). Desde o #233, o clique abre o **card
aberto universal**.
_Evitar_: detalhe, modal

**Ligação pelo e-mail** (pessoa e cadastro):
O e-mail do login guardado no cadastro de redator ou de editor (no Teable): é ele que diz que quem entra no PROMeiro é
aquele redator ou editor. Desde o #220, fica só no Teable (o PROMeiro só lê). Antes, o administrador preenchia à mão nos Cadastros ou pela **sugestão "É Fulana, dos
redatores?"** (ou "dos editores?", sem gênero): quem já entrou no PROMeiro e tem o nome parecido com o de um cadastro
sem e-mail (sem caixa, acento e "da/de/dos"; o primeiro nome e o sobrenome batem, com até uma letra de diferença nas
palavras de 4 letras ou mais; um nome de uma palavra só não sugere). "É" grava na hora, com desfazer, e a caixinha diz
"… agora está ligado a Fulana, dos redatores"; "Não é" fica guardado e a sugestão não volta. Um e-mail fica em um só
cadastro de cada tipo.
_Evitar_: vínculo, mapeamento de usuário

**Área de trabalho**:
Uma visão do mesmo PROMeiro, com o mesmo login: **Designer** (a fila, a agenda, os filmes e a revisão), **Redator** e
**Editor** ("meus roteiros": os roteiros em que a pessoa é o redator ou o editor, pelo nome do cadastro ligado pela
**ligação pelo e-mail**). Todo mundo tem a Designer; o cadastro de redator dá a Redator e o de editor, a Editor; o
administrador tem as três. Não é permissão: qualquer pessoa logada abre qualquer endereço. Cada área tem o seu
endereço (o **seletor de área** da linha do logo virou o **ver como** do Administrador, #276); a raiz é o **Hoje** (#269: o "abrir na última área usada" saiu). No Redator e no Editor, a pessoa escolhe no topo da lista a
**exibição** de "meus roteiros": **por dia** (pela data de exibição), **quadro** (uma coluna por estado do ciclo) ou
**por estado** (uma lista agrupada, boa no celular), lembrada por pessoa e por área, sem aviso. O administrador vê no
Editor os roteiros **de todos**, com o filtro **"de quem"** (uma pessoa, pelo nome do cadastro). Em **"Roteiros"** (o
Redator), as abas são duas: **Meus** (só os roteiros da pessoa: os que ela escreve e aqueles em que é a redatora, sem o
"de quem") e **Todos** (o ciclo de todo mundo, com o "de quem"; só para quem lê os roteiros de todos: quem tem a
permissão "roteiros de todos" e a equipe de arte, que atribui arte e só lê). Quem vê a Todos e não tem roteiro seu
entra direto nela, depois de a lista carregar; quem tem, na Meus. O que antes eram
as abas "da equipe", "sendo escritos" e "enviados" vem dos estados do ciclo (que filtram ao toque) e do filtro
**escritos no PROMeiro**. Na linha do logo, os
**caminhos do topo**, na mesma ordem em todas as áreas (#231): **Fila · Produções · Filmes · Roteiros · Campanhas**,
a bolinha e o resto (**Pauta**; o **Montar a pauta** não é caminho do topo, #286: entra pelo "Montar a
pauta →" na cabeça da Pauta, só para quem monta a pauta) (a bolinha de
depois de Filmes fica laranja quando há filme esperando revisão na aba Filmes ou prévia por preparar); no Redator e no Editor, a Pauta da
edição. A Configuração (que inclui os Padeiros e, na primeira página, as Preferências) fica no menu do perfil, fora das áreas; quem só tem as Preferências vê "Preferências" no lugar dela; as Duplicadas saíram de lá
e são uma aba das **Pendências** (#604).
_Evitar_: perfil, papel, permissão, De todo mundo (o grupo que virou os caminhos do topo)

**Ciclo do roteiro**:
O estado de um roteiro do ponto de vista de quem escreve ou edita, num ciclo único: Escrevendo (o roteiro **sendo
escrito**) → **Em aprovação** → **Para corrigir** (reprovado; corrigido, volta a Em aprovação) → **Aprovado** (os três
passos da **aprovação do roteiro**, só para os escritos no PROMeiro; o que chega de fora não passa por eles, e o
aprovado de primeira pula o Para corrigir; no Redator, nos Roteiros, são estados de verdade desde o #425) →
**Em revisão** (chegou à fila) → **Produzindo** (foi enviado;
a Produção, se já existe, está em Entrada ou Produzindo) → **Entregue** (a Produção está Entregue ou arquivada) →
**Exibido** (a data da claquete já passou; sem data, o roteiro fica no último estado conhecido). Cada passo tem a sua
data ("chegou 26/11, 9h40 · no Trello 26/11, 11h02 · entregue 27/11, 16h20 · foi ao ar 3/12"). Sai do que o PROMeiro
já sabe (o roteiro, o envio e a Produção), nada do Trello. Não confundir com a **etapa** da Produção.
_Evitar_: status, fase

**Roteiro aberto**:
O roteiro aberto de qualquer lugar (o card aberto, o card resumido, a Fila, a Pauta, as Produções da edição, "meus
roteiros", com endereço próprio, `#/redator/r/<id>`): desde o #248, é a mesma tela da **revisão**, só com o que cada um
pode fazer: quem revisa edita; quem é da edição e quem não pode editar só lê ("só leitura"). A lateral fica à direita,
com a claquete preta (o nome, a exibição, a atração, a praça e o redator), a Produção, as **Artes** num bloco só ("Do pedido" e "Alterações", a pronta
riscada, a **conta das artes** "3 de 5"), os caminhos e os blocos de decupagem. O título mostra a claquete inteira, com o código das
versões. O voltar leva para de onde a pessoa veio.
_Evitar_: tela do roteiro, detalhe, leitura (a tela é uma só)

**Preferências** (a página):
A primeira página da **Configuração**, que toda pessoa vê (até o Convidado e sem servidor): o tema, o estilo, a textura
do papel, o código das versões, os enfeites, a cor e o cursor de quem usa. Cada escolha fica guardada num lugar: o
tema, os enfeites e o cursor só neste navegador; a textura, o estilo e o código das versões nas **preferências da
pessoa**; a cor no servidor, à parte (`/api/eu/cor`). O menu do perfil tem só o tema e um caminho até ela: a **Configuração** ou, para quem não vê outra página, **Preferências**.
_Evitar_: configurações (a Configuração é a tela; as Preferências, uma página dela)

**Preferências da pessoa**:
O que o PROMeiro lembra por pessoa no servidor e vale em qualquer aparelho: a última área usada, a **exibição** de cada
área, a visão da Pauta, os blocos recolhidos da tela de produções, a coluna da Configuração recolhida, a
textura do papel, o estilo e o código das versões. No SQLite, uma chave por linha, gravada pela rota de quem está
logado. Não confundir com a página **Preferências**, onde algumas delas se escolhem.
_Evitar_: configurações
