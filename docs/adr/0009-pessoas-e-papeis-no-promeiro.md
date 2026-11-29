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

**Papéis incrementais (#215):** um papel pode ter um **papel de base**: tem tudo o que a base tem, e mais as permissões
a mais dele ("tudo o que o editor pode e mais tal, tal, tal", nas palavras do usuário). A herança é resolvida no
servidor, ao ler o papel da pessoa, e o `pode()` confere a lista já resolvida; a tabela papeis guarda só as a mais e a
base (`herda`). A volta é recusada, o Administrador e o Convidado ficam fora da herança, e a base de outro não se apaga.
Trocar ou tirar a base nunca tira acesso: o que vinha da base de antes fica como a mais, até o administrador desligar.
O Produtor virou dois: o **Produtor da edição** (o Editor, e mais a pauta, as ilhas, escrever nos roteiros da equipe e
os roteiros de todos) e o **Produtor do design** (o Designer, e mais os filmes, os cadastros, o acervo, a manutenção,
apagar, excluir do arquivo e os roteiros de todos), os dois protegidos. No banco que já existia, a migração roda uma
vez (enquanto não há o Produtor da edição): o Produtor vira o Produtor do design (o id `produtor` fica), quem já era
Produtor continua nele com tudo o que podia, e o Produtor da edição nasce vazio. Daqui em diante, a semeadura e a marca
"produtor" nos Editores dos Cadastros dão o Produtor da edição, que é o papel de quem monta a pauta (a coordenação de
antes); numa instalação nova, quem era da coordenação deixa de criar campanhas e de começar um Roteiro (são do Redator).

**O ajuste do #218:** remover e juntar ilhas saem do "apagar" e passam para a permissão **ilhas** (quem cuida das
ilhas cuida delas inteiras), e o Produtor da edição ganha as **campanhas**. A migração roda uma vez (marcada na tabela
`papeis_migracoes`) e não tira acesso de ninguém: o papel que apagava, e por isso removia ilhas, ganha as ilhas; o
Produtor da edição ganha as campanhas. O banco novo já nasce com os iniciais certos.

**O prazo da Produção (#222):** definir, mudar e tirar o prazo (o deadline da Produção, de que o PROMeiro é o dono; o due do card no Trello só recebe) é a
permissão nova **prazo**, com praça como mexer nas Produções. Nasce nos dois Produtores e no administrador; quem criou a
Produção também define o dela, sem a permissão. A migração roda uma vez (`papeis_migracoes`) e não tira acesso de
ninguém: antes, quem atribuía arte mudava o prazo no card aberto, e o papel que atribui arte (o Designer, no banco que já
existia) ganha o prazo também, até o administrador desligar. O banco novo já nasce com o Designer sem o prazo.

**A escala da arte (#224):** mudar o padrão e as exceções da escala da arte é a permissão nova **escala-arte**, sem
praça (a escala é uma só). Nasce no Produtor do design e no administrador. A migração roda uma vez
(`papeis_migracoes`) e não tira acesso de ninguém, porque antes ninguém mudava a escala da arte. Ver a escala é de todos.

**O pedido avulso (#211):** pedir arte sem roteiro, na Entrada das Produções (juntar a uma Produção ou criar o card
novo), é a permissão nova **pedir arte**, com praça. Nasce no Designer, no Editor (e por isso nos dois Produtores, que
herdam deles) e no administrador; o Redator continua pela Fila. A migração roda uma vez (`papeis_migracoes`) e não tira
acesso de ninguém, porque antes ninguém pedia arte sem roteiro: no banco que já existia, ganha o papel que atribui arte
ou edita chamadas (também os criados pelo administrador) e o administrador, as bases antes de quem herda delas.
