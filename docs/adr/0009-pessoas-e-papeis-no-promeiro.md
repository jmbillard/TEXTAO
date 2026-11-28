# Pessoas e papéis no PROMeiro, independentes do Teable

Quem podia o quê estava espalhado: o administrador vinha do CADASTRO_ADMINS e da lista salva na Configuração, a
coordenação de uma marca nos Cadastros, e o designer, o redator e o editor das tabelas do Teable, pelo e-mail, lidas a
cada pedido. Cada rota conferia "é admin?" ou "é coordenação?" à mão, e ninguém mudava isso sem mexer no código.

Agora as pessoas e os papéis ficam no SQLite do PROMeiro (entram no backup): uma tabela de pessoas (a de quem entrou,
pelo e-mail, com o papel, o OK e as praças) e uma de papéis (cada um com as permissões). Toda checagem passa por uma
**permissão** de uma lista fixa, e o administrador cria, renomeia e apaga **papéis** e marca o que cada um pode, na
Configuração. Uma pessoa tem um papel só; o papel diz o que ela pode, e a **praça** dela diz onde, só no que muda as
coisas (montar e publicar a pauta, mexer nas Produções, ligar campanhas). Ver nunca se limita.

O Teable é lido **uma vez só**, na **semeadura**: o administrador salvo fica Administrador, a coordenação vira Produtor
(o topo: tudo, menos a Configuração), quem está numa só das tabelas designers, editores e redatores ganha o papel dela, e
quem está em duas ou mais fica só com o OK, para o administrador escolher. Depois, o Teable nunca mais é consultado para
pessoas ou papéis: sair de uma tabela lá não muda nada aqui. Quem entra pela primeira vez é **Convidado**: sem o OK, só
vê a tela de espera; com ele, vê tudo sem mexer.

O administrador nunca se tranca fora: o papel de Administrador não se apaga, não perde a Configuração, sempre sobra um,
ninguém muda o próprio papel, e o CADASTRO_ADMINS continua valendo como reserva (a chave-mestra).

**Consequências:** a Configuração › Pessoas é o único lugar onde se diz quem é quem; os fluxos que rodam no Teable e no
n8n continuam com as tabelas de lá, que o PROMeiro ainda lê para outras coisas (o membro do Trello do designer, o nome do
cadastro nos roteiros). O Administrador pode tudo, também montar a pauta, e o Produtor ganhou o que antes era só do
administrador, menos a Configuração: os dois ganhos foram decididos; ninguém perdeu acesso, a não ser quem não era nada
(vira Convidado sem OK) e quem estava em duas tabelas (fica com o OK até ganhar um papel).
