# PROMeiro

Ferramenta de revisão de roteiros da Arte do Promo. Os roteiros chegam do Word (ou em PDF) numa fila; quem revisa confere a claquete, a atração e as artes, e manda para o Trello.

## O PROMeiro só escreve no Trello; lê do Teable

Por enquanto (ADR 0006), tudo o que o PROMeiro manda vai para o Trello como sempre (o card, a checklist, os campos,
os anexos, o card da semana dos filmes), mas o que ele **lê** vem do Teable: a produção da arte, os eventos da
Produção, as Duplicadas e as novidades das Pessoas. Do Trello ele só lê o que precisa para enviar certo: as listas,
os campos, as opções e as etiquetas do quadro (a Configuração e a conferência), o card que ele mesmo vai mudar (a versão
nova do roteiro, o card da semana dos filmes) e o card do filme da sessão, de onde o card novo copia os membros e os
campos. Ficam também, até o Teable ter o mesmo dado, o andamento dos cards de filme na aba Filmes e o checklist das
prévias no acervo do filme (os cards de filme não entram na produção da arte, ADR 0001).

**Os eventos da Produção** nascem da produção da arte: de minuto em minuto, o PROMeiro relê as linhas que o Teable
mudou (pela coluna `__last_modified_time`) e anota o que mudou em cada uma (etapa, designer que entrou ou saiu, praça,
prioridade, complexidade; a linha nova vira Produção). O log diz `[producoes] releitura do Teable`.

## Os anexos: guardados pelo PROMeiro

O PDF do roteiro que vai ao card e os pôsteres dos filmes (#90) ficam no SQLite do PROMeiro (a tabela `anexos`, que
entra no backup com o resto do banco) e são servidos por endereço fixo:

- **O PDF do roteiro:** o envio gera o PDF como sempre (o Stirling converte o Word; sem ele, `servidor/pdf.mjs`),
  anexa ao card do Trello como antes e guarda uma cópia, ligada ao card da Produção; a versão nova (V2) também, no
  mesmo card. Nenhum link do PDF vai ao Teable: o envio não escreve o campo `doc` da produção da arte, e a V2 não o
  muda (o `doc` que já está lá fica como está). Comparar com o que está na produção lê o PDF mais recente guardado
  para o card; só a Produção antiga, sem PDF guardado, ainda usa o `doc` do Teable (o endereço do PROMeiro é lido
  daqui; o link do anexo do Trello, o último recurso, baixa do Trello). A cópia é servida em
  `/api/anexos/<id>/<nome>.pdf`, só para quem está logado.
- **Os pôsteres:** `/api/filmes/poster/<filme>` serve a cópia do PROMeiro. Sem ela, busca no Teable (campo `poster`
  da tabela de filmes) e guarda a cópia; a cópia é conferida com o Teable de 6 em 6 horas (um pôster novo posto lá à
  mão a substitui; o Teable sem o arquivo não apaga a cópia). Sem os dois, 404 limpo, e o "não tem" fica guardado
  (1 hora; 5 minutos quando o Teable não respondeu), sem ir ao Teable a cada pedido. O pôster da prévia entra no
  PROMeiro no Envio da aba Filmes, junto com o do cadastro. Os pôsteres que o armazenamento do Teable já perdeu não
  voltam: só voltam se alguém puser de novo (no Teable, ou pela prévia).
- **O pôster para o Padeiro:** o Padeiro abre o pôster numa `<img>`, sem login. Com `POSTER_PUBLICO_TOKEN` no
  Portainer, `PROMEIRO_URL/api/publico/poster/<filme>?t=<token>` serve o mesmo pôster fora do login; precisa de uma
  aplicação no Cloudflare Access só para o caminho `/api/publico/poster`, com uma política **Bypass** (como a do aviso
  do Trello). Sem o token, ou com o errado, 404; o que mais estiver embaixo de `/api/publico/` também responde 404 e
  nunca chega às rotas com login, nem com o caminho torto (`%2e%2e`, barras repetidas, outra caixa; #145). É esse o endereço que vai nos filmes recentes do Padeiro
  (veja "Os filmes recentes do Padeiro"), no lugar do link temporário do Teable que o fluxo `filmes-recentes` do n8n
  manda.

## O banco e o backup (#205)

O banco é o SQLite `$DADOS/roteirista.db`, no volume `roteirista-dados`. Os roteiros, as versões e os originais (o
arquivo que subiu) ficam guardados para sempre, no banco. O original não vai mais ao OneDrive por SFTP: era só o
backup do fluxo antigo do n8n (as variáveis `SFTP_*` saíram; a página "Pode apagar do Portainer" as lista).

- **A limpeza:** de hora em hora, junto do backup, saem o aviso de comentário visto há mais de 30 dias, o aviso do
  Padeiro aberto há mais de 45 (o Padeiro só reenvia os dos últimos 30) e o envio do cartão do Teams com mais de 30
  dias (fica o último mandado de cada dia, que a "pauta alterada" compara). O estado da edição simultânea (`ydoc`) do
  roteiro de fora já enviado e parado há mais de 30 dias é esvaziado: ele repete o texto do roteiro, e a próxima
  abertura preenche a sala de novo a partir dele. O Roteiro escrito no PROMeiro fica de fora.
- **O backup:** uma cópia inteira por dia (`VACUUM INTO`), em `backup/` no volume, guardando os últimos `BACKUPS` dias
  (7). Com `BACKUP_FORA`, a mesma cópia vai para um destino fora da máquina, com a mesma retenção.
- **Medir:** a Configuração → Banco e backup mostra o tamanho do banco, os backups e, no "ver tudo", o tamanho de cada
  tabela e de cada chave da cópia do Teable (`GET /api/configuracao/banco`, só administradores).

**A cópia fora da máquina, no Portainer:** monte o destino (um disco de rede, um NAS, uma pasta sincronizada) num
caminho do container, no `volumes` do serviço `promeiro` (por exemplo `- /mnt/nas/promeiro-backup:/backup-fora`), e
ponha `BACKUP_FORA=/backup-fora`. A variável não é segredo: é só um caminho; a credencial do disco de rede, se houver,
fica com o Docker ou com a máquina que monta. O destino tem que existir: um caminho que não está montado não é criado
(seria uma pasta dentro do próprio container), e a Configuração diz que a cópia de fora não está em dia. Sem a
variável, o backup fica só no volume do banco, como antes, e a Configuração avisa.

## O caminho do Padeiro (a chave do Padeiro)

O Padeiro (a extensão do After Effects) roda fora do Cloudflare Access e fala com o PROMeiro por um caminho só dele,
embaixo de `/api/padeiro/` (#137). Ali só vale a **chave do Padeiro**, no cabeçalho `X-Chave-Do-Padeiro`; o login do
Access nunca é lido, e o que não é uma rota do Padeiro responde 404, sem chegar às rotas com login (vale também para
`/api/padeiros`, barras repetidas e `%2e%2e` no caminho).

- `POST /api/padeiro/cadastro` `{ usuario, computador, sistema, sigla }` (a única rota sem chave): devolve
  `201 { chave, estado: "pendente" }`. Uma chave por usuário e por computador. O cadastro de novo do mesmo par, com a
  chave pendente ou revogada, troca a chave na hora (a antiga deixa de valer). Com a chave **ligada**, ela não cai: o
  cadastro vira um **pedido novo do mesmo computador**, pendente, ao lado dela nos Cadastros › Padeiros; aprovar o
  pedido troca a chave (a de antes cai), recusar mantém a de antes. O PROMeiro guarda só o hash (SHA-256) da chave, no SQLite (a
  tabela `padeiros`, que entra no backup).
- `GET /api/padeiro/eu`, com a chave: `{ estado, usuario, computador, sigla, designer }`, com o estado `pendente`,
  `ligada` ou `revogada`. Sem a chave, ou com uma que não vale mais, `401`.
- Nos **Cadastros › Padeiros** (só administradores), a lista com usuário, computador, sigla, designer ligado e último
  aviso; ligar a um designer da tabela designers do Teable (a sigla sugere qual), trocar o designer e revogar.

Para liberar o caminho no Cloudflare Access (o passo é seu; sem ele, o Padeiro recebe a tela de login do Access e não
se cadastra, e nada mais muda):

1. **No Cloudflare Zero Trust (Access → Applications → Add an application → Self-hosted):** o mesmo domínio do
   PROMeiro, **só com o caminho `api/padeiro`** (o Access cobre o que está embaixo dele). Nome sugerido:
   "PROMeiro · Padeiro".
2. **A política:** uma só, com a ação **Bypass** e a regra **Everyone** (como a do pôster público e a do aviso do
   Trello). Não ponha outra política nessa aplicação.
3. **Confira** de fora, sem login: `curl -i https://<promeiro>/api/padeiro/eu` responde `401` com
   `{"erro":"Chave do Padeiro desconhecida…"}` (o PROMeiro respondeu); a tela de login do Access (302 ou 403) quer
   dizer que o Bypass não pegou. `curl -i https://<promeiro>/api/eu` continua pedindo o login do Access.
4. **No Padeiro:** o endereço do PROMeiro na configuração; ele pede a chave sozinho, e ela aparece pendente nos
   Cadastros › Padeiros até um administrador ligar.

**Para voltar atrás:** apague a aplicação "PROMeiro · Padeiro" no Access (Access → Applications → a aplicação →
Delete). O caminho volta para trás do login, como o resto do domínio: o Padeiro deixa de falar com o PROMeiro (e
segue pelo n8n, como antes), e as chaves continuam guardadas, sem valer para nada até o Bypass voltar. Para cortar um
Padeiro só, sem mexer no Access, revogue a chave dele nos Cadastros.

### O índice do buscar (#143)

`GET /api/padeiro/buscar`, com a chave **ligada** (a pendente e a revogada, `403 { estado }`; sem chave ou com a errada,
`401`), devolve o índice da busca do Padeiro (a busca de caminhos e a claquete) no mesmo formato do fluxo
**PROMO - BUSCAR** do n8n (`GET …/webhook/buscar`): `{ v: 2, stamp, generated, teams, trello, atracoes, filmes }`.
Com `Accept-Encoding: gzip`, vai comprimido. O `stamp` muda só quando o conteúdo muda.

- **atracoes:** o cadastro das atrações (os Cadastros): `{ name, cat, pattern, proj, out }`. As keys viram os padrões,
  e as pastas são os campos de `TEABLE_CAMPOS_CAMINHO` que começam com `projeto` e `output`; a atração sem pasta fica
  de fora.
- **trello:** as Produções do PROMeiro que entraram nos últimos 15 dias, as mais novas primeiro (`claq`, `red`, `ed`,
  `card`, `atr`, `at`, `des`, `fim`, `fil` e a `producao`). A Entregue e a arquivada vêm com `fim: true`.
- **filmes:** o cadastro dos filmes (o Postgres do Teable), um por título: `{ name, year, out }`.
- **teams:** as pastas citadas nas mensagens do Teams dos últimos 30 dias (a tabela **mensagens** da base, que o fluxo
  **PROMO: MENSAGENS NO TEAMS** grava), cada pasta uma vez. Sem a tabela na base, o `teams` vem vazio.
- Sem o cadastro das atrações, ou com o Teable fora do ar, `503`: o Padeiro fica com o webhook do n8n ou com a cópia
  que já tem.

**Para desligar o fluxo PROMO - BUSCAR do n8n** (o passo é seu, depois de conferir):

1. **Os Padeiros:** todos os computadores com a versão do Padeiro que lê o índice do PROMeiro, e todas as chaves
   **ligadas** nos Cadastros › Padeiros. O Padeiro sem chave, com a pendente, ou de antes, continua lendo o webhook do
   n8n: com o fluxo desligado, ele fica só com a última cópia do índice.
2. **Confira** com uma chave ligada: `curl -s -H 'X-Chave-Do-Padeiro: <chave>' https://<promeiro>/api/padeiro/buscar`
   responde `{"v":2,…}`, e as contagens de `atracoes`, `filmes` e `teams` batem com as do
   `curl -s https://<n8n>/webhook/buscar` (o `trello` do PROMeiro vem das Produções: pode ter outros cards).
3. **As mensagens do Teams:** o PROMO - BUSCAR chamava o **PROMO: MENSAGENS NO TEAMS** a cada busca; sem ele, as
   mensagens só entram pelo agendamento do próprio fluxo (hoje, de 3 em 3 horas). Diminua o intervalo do Schedule
   Trigger dele (por exemplo, de 15 em 15 minutos) **antes** de desligar o BUSCAR. Ele continua ligado.
4. **Desligue** o PROMO - BUSCAR no n8n (o interruptor Active do fluxo; não apague). Abra o acessorista e a claquete
   num Padeiro ligado e confira as atrações, os filmes e as pastas do Teams.

**Para voltar atrás:** ligue o fluxo de novo (o Padeiro sem a chave ligada volta a ler na hora) e, se tiver mudado,
volte o intervalo do MENSAGENS NO TEAMS.

### A janela PROMeiro do Padeiro (#146)

`GET /api/padeiro/producoes` (a lista, no formato `trello`) e `GET /api/padeiro/producoes/<id>` (a Produção aberta),
com a chave **ligada**, trazem em cada Produção o "pronto para abrir": `pronto`, `estado` (`pronto para abrir`, `sem
pasta` ou `sem atração`) e, com a pasta do projeto, `pasta`, o caminho do Windows como está no cadastro (o
`projeto_win` da atração ou a pasta do projeto do filme, pela regra do acervo, ADR 0011). Sem a pasta, o campo não
vai. O Padeiro manda essa pasta no pedido a O PROJETISTA, que a converte para o caminho do computador e abre ou cria
o projeto nela; sem ela, fica com a pasta do índice.

### O projeto criado no Padeiro (no lugar do fluxo "PROMO - PROJETO" do n8n)

`POST /api/padeiro/projeto` (#144), com a chave **ligada**, recebe o mesmo envio que o Padeiro mandava ao webhook do
projeto do n8n (o contrato fica no `docs/webhook-projeto.md` do Padeiro: `{ momento, atracao, card, designer, versao }`)
e responde do mesmo jeito, sempre `200 { itens: [{ codigo, texto }] }`. O PROMeiro grava o que o fluxo gravava, só na
base do PROMeiro e no card (`servidor/projeto-do-padeiro.mjs`):

- **o registro do projeto**, em todo envio: uma linha na tabela `projetos` (`aep`, `atracao`, `tipo`, `pasta`,
  `output`, `filme_ano`, `designer_login`, `designer_sigla`, `momento`, `card_ID`, `versao`, `data`, a hora em que
  chegou). Sem a tabela na base, o item `erro` (e o aviso no topo da Configuração);
- **a atração nova** (só no `criado`, com `atracao.nova`): a mesma pelo nome (sem acentos, símbolos nem caixa) ou pela
  pasta não é criada de novo (`atracaoJaExistia`); senão entra no cadastro das atrações com a categoria, o acervo
  próprio, as pastas (`projeto` e `output`, o caminho de rede com a barra invertida) e a key do nome
  (`atracaoCadastrada`);
- **o card da atração nova:** o link `atracao` da linha do card na produção da arte fica com ela em primeiro
  (`cardLigado`);
- **o designer no card:** o da **chave** (não o login nem a sigla do envio) entra no card, só se ainda não está
  (`designerEntrouNoCard`, `designerJaEstavaNoCard`); sem o membro do Trello no cadastro dele, `designerNaoEncontrado`.
  O designer inativo na tabela designers volta para os ativos.

Sem a chave, ou com ela pendente ou revogada, a rota recusa (401 ou 403) e o Padeiro continua mandando ao n8n.

**Para desligar o fluxo do n8n depois de conferir** (o passo é seu; o PROMeiro não mexe no n8n):

1. **Antes:** o caminho do Padeiro liberado no Access (acima) e os Padeiros da equipe atualizados, com a chave
   **ligada** nos Cadastros › Padeiros. Quem ainda está sem chave, pendente ou com a versão antiga continua mandando
   ao n8n: desligar o fluxo antes disso faz o projeto dessas pessoas não ser registrado.
2. **Confira a tabela:** a base do PROMeiro tem a tabela `projetos` com as colunas acima (é a mesma em que o fluxo
   grava hoje). O topo da Configuração avisa se ela, ou uma coluna, faltar.
3. **Confira uns dias lado a lado:** crie e abra projetos pelo Padeiro com a chave ligada (uma atração conhecida, uma
   nova, uma por card). Cada um tem de aparecer na tabela `projetos`, e o rodapé da janela de projeto mostra o que o
   PROMeiro fez. No n8n, em **Executions** do fluxo "PROMO - PROJETO", as execuções devem ficar só para quem ainda
   não tem a chave ligada; nos logs do PROMeiro, cada envio aparece como `[padeiro] projeto de …`.
4. **Desligue:** no n8n, abra o fluxo "PROMO - PROJETO" e mude o interruptor **Active** para desligado (não apague: o
   fluxo fica como referência e para voltar atrás). O endereço `/webhook/projeto` passa a responder 404, e o Padeiro
   sem a chave mostra o aviso amarelo de "o n8n não respondeu" (o projeto continua sendo criado).
5. **Para voltar atrás:** ligue o interruptor **Active** de novo. Nada no PROMeiro precisa mudar.

## Os filmes recentes do Padeiro

A claquete do Padeiro, com o campo vazio, mostra os filmes com exibição perto de hoje (#142). Com a chave do Padeiro
(pendente ou ligada), eles vêm do PROMeiro; sem a chave, com a revogada, com o Padeiro de antes ou com o PROMeiro fora
do ar, continuam vindo do fluxo `filmes-recentes` do n8n (PROMO: FILMES PARA O PADEIRO).

- `GET /api/padeiro/filmes`, com a chave: `{ atualizado_em, filmes: [...] }`, no mesmo formato do n8n. Um item por
  filme com exibição não cancelada de 2 dias atrás a 45 dias à frente (a próxima exibição; sem ela, a mais recente), os
  próximos primeiro e depois os dos últimos dias. Cada um leva `exibicao_id`, `filme_id`, `titulo`, `ano`, `pasta`
  ("TÍTULO (ANO)"), `projeto` e `output` (`{ win, mac }`, com essa pasta no último nível), `exibicao` (AAAA-MM-DD),
  `sessao`, `inedito`, `trello` (o card) e `poster`. Lê do Postgres do Teable (as tabelas `exibicoes` e `filmes`, com o
  `nome_da_pasta`); nada vem do Trello.
- **O pôster** é o endereço público do PROMeiro (`PROMEIRO_URL/api/publico/poster/<filme>?t=<POSTER_PUBLICO_TOKEN>`),
  quando o filme tem pôster no Teable ou a cópia do PROMeiro. Sem o `PROMEIRO_URL` ou sem o `POSTER_PUBLICO_TOKEN`, o
  filme vem sem pôster (`null`). O endereço é fixo: não expira como o link do Teable.
- A chave pendente também lê, porque o n8n já dava a mesma lista sem chave nenhuma. A revogada, `403`; sem a chave, ou
  com uma que não vale, `401`. Com o Postgres do Teable fora, `503`, e o Padeiro volta ao n8n.

**Para desligar o fluxo `filmes-recentes` do n8n** (o passo é seu, depois de conferir):

1. **O Padeiro novo em todos os computadores**, com o endereço do PROMeiro na configuração. Nos Cadastros ›
   Padeiros, cada computador da equipe aparece com a chave (pendente serve; revogada, não).
2. **Confira com a chave:** `curl -s -H "X-Chave-Do-Padeiro: <chave>" https://<promeiro>/api/padeiro/filmes` traz os
   mesmos filmes que `curl -s https://<n8n>/webhook/filmes-recentes` (os pôsteres em endereços diferentes, e o
   `atualizado_em`). Abra um pôster da lista do PROMeiro num navegador anônimo: a imagem abre sem login.
3. **Confira no Padeiro:** a claquete com o campo vazio mostra os filmes, com o pôster, a exibição e a etiqueta (A
   PRODUZIR ou JÁ TEM PROJETO), como antes.
4. **Confira no n8n:** em Executions, filtrando o fluxo "PROMO: FILMES PARA O PADEIRO", as chamadas param de chegar
   (o Padeiro com a chave não chama mais o webhook). As que ainda chegam são de um Padeiro sem a chave, de antes ou
   com o PROMeiro fora do ar naquela hora: atualize esse computador antes de seguir.
5. **Desligue:** no n8n, abra o fluxo, baixe uma cópia (… → Download) e desative o fluxo (o botão Active). Não apague.
   Daí em diante, o Padeiro sem a chave fica com a lista dos filmes vazia (a claquete continua funcionando, só sem os
   filmes recentes).

**Para voltar atrás:** ative o fluxo de novo no n8n. O Padeiro sem a chave volta a usar o webhook na hora; o com a
chave continua no PROMeiro (e cai no webhook quando o PROMeiro não responde).

## Os projetos recentes do Padeiro

O PROJETISTA, com um clique no campo vazio, mostra os `.aep` que a equipe criou ou abriu no After nos últimos 7 dias
(os do designer em cima, os da equipe embaixo). Com a chave do Padeiro (pendente ou ligada), a lista vem do PROMeiro;
sem ela, com a revogada ou com o PROMeiro fora do ar, do fluxo `projetos-recentes` do n8n, no mesmo formato
(`docs/webhook-projeto.md` do Padeiro).

- `GET /api/padeiro/projetos-recentes`, com a chave: `{ atualizado_em, designers, projetos: [...] }`. Um item por `.aep` (o
  registro mais novo da tabela `projetos`; o mesmo arquivo no Windows e no Mac conta uma vez), o mais novo primeiro, no
  máximo 80. Cada um leva `nome` (o `.aep` sem a extensão), `aep`, `designer`, `sigla`, `login`, `quando` (ISO) e
  `momento` (`criado`, `aberto` ou `alterado`).
- **O nome do designer** é o do cadastro: primeiro pela chave do Padeiro ligada do mesmo login (ou da mesma sigla),
  depois pelas keys dos designers (a tabela `KEY_designers` do Teable, que liga o login ou a sigla ao designer). Sem
  cadastro, vai o login da máquina.
- **`designers`** é o mapa login ou sigla (sem caixa) → nome, de todas as chaves ligadas e de todas as keys, não só das
  dos projetos da lista: o Padeiro mostra o nome no lugar do login que o `.aep` guarda (tela de informações d'O
  PROJETISTA: "criado por" e "quem salvou"). Um Padeiro antigo ignora o campo; o n8n não manda.
- Lê do Postgres do Teable (as tabelas `projetos` e `KEY_designers`; sem a segunda, só a chave do Padeiro dá o nome).
  A pendente também lê; a revogada, `403`; sem a chave, ou com uma que não vale, `401`. Com o Postgres fora ou sem a
  tabela `projetos`, `503`, e o Padeiro vai ao n8n.
- `POST /api/padeiro/projetos-recentes/sumiu` com `{ aep }`: o Padeiro viu o `.aep` sumir do disco (a pasta-mãe lê e o
  arquivo não está lá; quem confere é o Padeiro, em segundo plano, uma vez por `.aep`). Apaga da tabela `projetos` todos
  os registros desse `.aep` (a mesma chave da leitura) e responde `{ apagados }`. O servidor só confere o formato (um
  caminho que termina em `.aep`, `400` senão). A pendente também; a revogada, `403`; sem a chave, `401`; sem a tabela
  `projetos` ou sem o Teable de escrita, `503`.

## A semana lado a lado com a planilha (a foto da edição)

Durante a transição da pauta da edição (#133, ADR 0006), a coordenação monta nas duas: no PROMeiro e na planilha. O
n8n manda ao PROMeiro, de hora em hora, a **foto crua** das abas da planilha, e a tela **Montar a pauta** mostra, acima
da grade, as diferenças entre o dia montado e a foto do mesmo dia, posição por posição. O fluxo do n8n que grava a
pauta no Teable continua como está; a foto é um ramo à parte, que nunca para nem muda a pauta.

**A rota:** `POST /api/publico/edicao/foto`, fora do login, com o cabeçalho `Authorization: Bearer <EDICAO_FOTO_TOKEN>`
e o corpo JSON (até 1 MB) no **formato 1**:

```json
{
  "formato": 1,
  "origem": { "fluxo": "<id do fluxo>", "execucao": "<id da execução>" },
  "lida_em": "2026-11-27T10:15:04.120-03:00",
  "todas_as_abas": ["SEGUNDA", "TERÇA", "QUARTA", "QUINTA", "SEXTA", "SÁBADO", "DOMINGO"],
  "abas": [
    {
      "aba": "SEXTA",
      "intervalo": "'SEXTA'!A1:AD80",
      "sheetId": 0,
      "data_da_aba": "2026-11-27",
      "linhas": [["", "SEXTA", "27/11/2026"], [], ["", "EDITOR: ", "<nome>"], ["", "HORÁRIO: ", "22H AS 6H"]],
      "mesclas": [[3, 1, 4, 17]]
    }
  ]
}
```

- `linhas` é a grade como a API do Google devolve (`FORMATTED_VALUE`), célula por célula, como texto; `mesclas` vem
  em `[linha inicial, coluna inicial, linha final, coluna final)`, contando a partir de 0; `data_da_aba` é só uma
  pista (o PROMeiro lê o dia na própria grade).
- A resposta é `{ "gravadas": n, "iguais": m }`. O PROMeiro guarda no SQLite (a tabela `edicao_fotos`, que entra no
  backup) só a aba que mudou desde a última foto dela; a igual só ganha a hora da confirmação. Passados 180 dias, fica
  só a última foto de cada aba em cada dia.
- Sem o token, ou com o errado, `401`; sem `EDICAO_FOTO_TOKEN` no Portainer, a rota fica desligada (`404`); a foto
  fora do formato, `400`; maior que 1 MB, `413`. O caminho torto (`%2e%2e`, barras repetidas, outra caixa) é `404` e
  nunca chega às rotas com login.
- **A leitura:** a grade da foto vira o mesmo texto que a pessoa colaria da planilha e passa pelo leitor do **Colar da
  planilha** (#130). A comparação casa cada posição pelo editor e pelo turno (a vaga, pelo turno e pela ilha) e mostra
  o turno, a ilha, o horário, as demandas e os avisos que diferem, e quem está fora só de um lado. A grafia (`Dp` ×
  `(DP)`, caixa, acento) não é diferença.

**O seu lado** (o PROMeiro não mexe no n8n):

1. **No Portainer:** gere o token (`openssl rand -hex 24`), ponha em `EDICAO_FOTO_TOKEN` e atualize a stack.
2. **No n8n, a credencial:** Credentials → New → **Header Auth**, nome "PROMeiro - foto da edição", com o *Name*
   `Authorization` e o *Value* `Bearer <o mesmo token>`.
3. **No n8n, o ramo da foto**, no fluxo da esteira de pós dos editores, saindo do nó `Globals` (ao lado do ramo da
   pauta, que não muda). O `Globals` ganha duas constantes: `planilha_edicao` (o id da planilha, o mesmo do nó
   `Get data`) e `promeiro_foto` (`http://promeiro/api/publico/edicao/foto`). Os quatro nós, todos com
   *On Error* → **Continue** (`continueRegularOutput`); os HTTP com 3 tentativas (*Retry On Fail*) e 30 s de timeout:
   1. **`Foto: lê as abas`** (HTTP Request, GET, *Predefined Credential Type* → Google Sheets, a mesma credencial do
      `Get data`): `https://sheets.googleapis.com/v4/spreadsheets/{{ $json.constants.planilha_edicao }}/values:batchGet?majorDimension=ROWS&valueRenderOption=FORMATTED_VALUE&ranges='SEGUNDA'!A1:AD80&ranges='TERÇA'!A1:AD80&…&ranges='DOMINGO'!A1:AD80`
      (as 7 faixas numa chamada só).
   2. **`Foto: lê as mesclas`** (HTTP Request, GET, a mesma credencial):
      `https://sheets.googleapis.com/v4/spreadsheets/{{ id }}?fields=sheets(properties(sheetId,title),merges)`.
   3. **`Foto: monta o pacote`** (Code, *Run Once for All Items*): monta o JSON do formato 1 acima, com `lida_em:
      $now.toISO()`, `origem: { fluxo: $workflow.id, execucao: $execution.id }`, `todas_as_abas` (os títulos de
      `sheets`) e, para cada uma das 7 abas, `linhas` (os `values` da faixa, cada célula como texto), `mesclas` (os
      `merges` da aba, em `[startRowIndex, startColumnIndex, endRowIndex, endColumnIndex]`) e a pista `data_da_aba`.
      Sem a leitura das abas, não devolve nada (o ramo para ali).
   4. **`Foto: manda ao PROMeiro`** (HTTP Request, POST, *Generic Credential Type* → Header Auth "PROMeiro - foto da
      edição"): o endereço `{{ $('Globals').first().json.constants.promeiro_foto }}`, *Body* JSON com
      `{{ JSON.stringify($json) }}`.
4. **A rede:** o PROMeiro está na rede do n8n (`REDE_N8N`), e por ali o pedido nem passa pelo Cloudflare. Se o nome
   `promeiro` não resolver no n8n, use o endereço público (`PROMEIRO_URL/api/publico/edicao/foto`); aí é preciso uma
   aplicação no Cloudflare Access **só para o caminho `api/publico/edicao`**, com a política **Bypass** para Everyone
   (como a do pôster público).
5. **Confira** de dentro do container do n8n (ou troque o endereço pelo público), com o token no lugar de `<token>`:

   ```sh
   curl -i -X POST http://promeiro/api/publico/edicao/foto \
     -H 'Authorization: Bearer <token>' -H 'Content-Type: application/json' \
     -d '{"formato":1,"lida_em":"2026-11-27T10:15:00-03:00","abas":[{"aba":"TESTE","linhas":[["","SEXTA","27/11/2026"]],"mesclas":[]}]}'
   ```

   A resposta é `200 {"gravadas":1,"iguais":0}`; o mesmo pedido de novo dá `{"gravadas":0,"iguais":1}`. Sem o
   cabeçalho, `401`; `404` quer dizer que o `EDICAO_FOTO_TOKEN` está vazio no PROMeiro. Depois da primeira rodada do
   fluxo, a tela **Montar a pauta** mostra, acima da grade, "Lado a lado com a planilha · aba …, lida …" no dia da aba.

**Para desligar:** desligue o nó `Foto: manda ao PROMeiro` no n8n, ou esvazie o `EDICAO_FOTO_TOKEN` (a rota volta a
responder 404). As fotos guardadas ficam no SQLite; o ramo da pauta do n8n não depende delas.

## A prévia de filmes que chega por e-mail

A prévia mensal de filmes em PDF chega por e-mail ao mesmo gatilho do n8n que recebe as alterações da grade (#157). O
n8n manda o anexo ao PROMeiro, que **só guarda o arquivo**, como prévia **por preparar**: ela aparece na aba **Filmes**
como "prévia nova · chegou por e-mail", e a bolinha do Filmes no topo acende. A primeira pessoa que abrir a prévia
dispara o preparo no navegador, o mesmo da subida à mão (as páginas úteis, os pôsteres e a leitura pela IA). O aviso no
Teams sai do PROMeiro (#396, veja "O aviso no Teams: pelo PROMeiro", abaixo); antes, era do n8n.

**A rota:** `POST /api/publico/filmes/previa`, fora do login, com o cabeçalho
`Authorization: Bearer <FILMES_PREVIA_TOKEN>` e o corpo `multipart/form-data` (até 30 MB):

- `pdf`: o arquivo, com o nome original (obrigatório; tem de começar com `%PDF-`);
- `chegou_em`: a hora em que o e-mail chegou, ISO (opcional; sem ela, vale a hora da chegada ao PROMeiro).

A resposta (`200`):

```json
{ "id": "<id da prévia>", "existente": false, "correcao": false, "nome": "PRÉVIA <MÊS> <ANO>.pdf", "link": "<PROMEIRO_URL>/#/filmes" }
```

- **O mesmo PDF não se repete:** o PROMeiro calcula a impressão SHA-256 do arquivo, a mesma que o navegador calcula na
  subida à mão. O mesmo PDF de novo, por e-mail ou subido à mão, responde `"existente": true`, com o id e o nome da
  prévia que já existe, e não cria nada: o n8n só avisa no Teams quando `existente` é `false`.
- **Um PDF diferente** vira **outra prévia, ao lado**; a antiga continua. Com o mesmo nome de uma prévia que já existe
  (sem contar a caixa, os acentos, a pontuação e o "(1)" do anexo repetido), ela é a prévia corrigida do mesmo mês:
  `"correcao": true` na resposta (para o aviso do Teams dizer) e a etiqueta "correção" na aba Filmes.
- Sem o token, ou com o errado, `401`; sem o `FILMES_PREVIA_TOKEN` no Portainer, a rota fica desligada (`404`); com a
  aba Filmes desligada (sem `N8N_FILMES_LER` ou `FILMES_PASTA`), `503`; o corpo que não é multipart, sem o campo `pdf`
  ou com um arquivo que não é PDF, `400`; maior que 30 MB, `413`. O caminho torto (`%2e%2e`, barras repetidas, outra
  caixa) é `404` e nunca chega às rotas com login.
- O PDF inteiro fica em `FILMES_PASTA/<id>/previa.pdf`; a leitura das páginas é a de sempre (`N8N_FILMES_LER`).

**O seu lado** (o PROMeiro não mexe no n8n):

1. **No Portainer:** gere o token (`openssl rand -hex 24`), ponha em `FILMES_PREVIA_TOKEN` e atualize a stack. Use um
   token só desta rota (não o da foto da edição).
2. **No n8n, a credencial:** Credentials → New → **Header Auth**, nome "PROMeiro - prévia de filmes", com o *Name*
   `Authorization` e o *Value* `Bearer <o mesmo token>`.
3. **No n8n, o ramo do PDF**, no fluxo da programação de filmes, saindo do nó que separa os anexos, em paralelo ao filtro
   do `.xlsx`: um filtro (extensão `pdf`, tamanho > 0 e o nome do anexo começando com "PRÉVIA", sem ligar para caixa e
   acento) e um **HTTP Request** (POST, *Generic Credential Type* → Header Auth "PROMeiro - prévia de filmes", *Body*
   **Form-Data**: `pdf` do tipo *n8n Binary File* com o binário do anexo, e `chegou_em` com a data do e-mail). Depois,
   um IF em `existente == false` antes do cartão do Teams, com o `link` da resposta.
4. **A rede:** pelo nome interno (`http://promeiro/api/publico/filmes/previa`, na `REDE_N8N`), o pedido nem passa pelo
   Cloudflare, e não é preciso Bypass. **Só se o n8n usar o endereço público** (`PROMEIRO_URL/api/publico/filmes/previa`)
   é preciso uma aplicação no Cloudflare Access **só para o caminho `api/publico/filmes`**, com a política **Bypass**
   para Everyone (como a do pôster público e a da foto da edição).
5. **Confira** de dentro do container do n8n (ou troque o endereço pelo público), com o token no lugar de `<token>` e um
   PDF qualquer de teste no lugar de `teste.pdf`:

   ```sh
   curl -i -X POST http://promeiro/api/publico/filmes/previa \
     -H 'Authorization: Bearer <token>' \
     -F 'pdf=@teste.pdf;type=application/pdf' -F 'chegou_em=2026-11-27T09:00:00-03:00'
   ```

   A resposta é `200` com `"existente": false`; o mesmo pedido de novo dá `"existente": true`, com o mesmo `id`. Sem o
   cabeçalho, `401`; `404` quer dizer que o `FILMES_PREVIA_TOKEN` está vazio no PROMeiro. Com o endereço público, confira
   também que `curl -i PROMEIRO_URL/api/eu` continua pedindo o login. A prévia de teste aparece na aba Filmes; abri-la
   dispara o preparo e a leitura pela IA.

**Para desligar:** desligue o nó HTTP do ramo do PDF no n8n, ou esvazie o `FILMES_PREVIA_TOKEN` (a rota volta a
responder 404). As prévias que já chegaram ficam na aba Filmes, como as subidas à mão.

### O aviso no Teams: pelo PROMeiro (#396)

O aviso da prévia nova no Teams (o "cartão da prévia", que o ramo do PDF do n8n montava, #158) passa a sair do
PROMeiro, com o **mesmo template** (o 🎬, "Prévia de filmes" ou "Prévia de filmes · correção", quando o e-mail chegou,
"Chegou a prévia de <mês> · está na aba Filmes do PROMeiro" e o botão **"Abrir a aba Filmes"**) e o **mesmo gatilho**:
a prévia que chega pela rota acima e é **nova** (`existente: false`; a repetida não avisa). Ele sai pelo endereço do
**cartão dos filmes** da Configuração › Teams, que **quem tem a permissão "filmes"** muda (como uma pasta de projeto);
sem endereço, nada sai. A resposta ao n8n é a mesma e não espera o Teams; cada envio (ou o Teams que recusa, uma
tentativa só, como no n8n) vai ao Histórico da Configuração, em nome do Sistema, sem o endereço.

**O seu lado (o PROMeiro não mexe no n8n):**

1. Na **Configuração › Teams**, cole no **Cartão dos filmes** o endereço do fluxo do Power Automate que o nó "Avisar a
   prévia no Teams" usa e use "Enviar um teste".
2. **O aviso do n8n pode ser desligado:** no fluxo da programação de filmes, desative os nós **"É prévia nova?"**,
   **"Cartão da prévia"** e **"Avisar a prévia no Teams"** (ou só o último). **Não desligue** o "PROMeiro: guardar a
   prévia": é ele que traz o PDF ao PROMeiro. Enquanto o aviso do n8n estiver ligado e o endereço estiver colado aqui,
   a prévia nova avisa duas vezes.
3. **Para voltar atrás:** tire o endereço do cartão dos filmes na Configuração › Teams e religue os nós no n8n.

## A API das Produções

Uma rota **só de leitura** para um produtor da arte puxar as Produções para o dashboard dele (#185): a produção do dia a
dia, as claquetes que entram e saem no mesmo dia, com os nomes dos designers. O PROMeiro não manda nada: quem consome
puxa.

**A rota:** `GET /api/publico/producoes?de=AAAA-MM-DD&ate=AAAA-MM-DD`, fora do login, com o cabeçalho
`Authorization: Bearer <PRODUCOES_API_TOKEN>`.

- **O período:** `de` e `ate` são dias de São Paulo, os dois inclusive. Sem nenhum dos dois, vale a **semana atual**
  (de segunda a domingo). No máximo **31 dias** por pedido. Só uma das duas datas, a data que não é data, `de` depois
  de `ate` ou mais de 31 dias: `400`, com o `erro`.
- **Quais Produções:** as que entraram, estiveram em produção ou foram entregues no período (entraram antes do fim e não
  foram entregues antes do começo). As arquivadas ficam de fora. Em ordem de entrada.
- Sem o token, ou com o errado, `401`; sem o `PRODUCOES_API_TOKEN` no Portainer, a rota fica desligada (`404`); o
  caminho torto (`%2e%2e`, barras repetidas, outra caixa, a barra no fim) é `404` e nunca chega às rotas com login.
- **Desempenho:** a resposta vai em gzip quando o pedido aceita (`Accept-Encoding: gzip`; o `curl --compressed`
  manda). Até **30 pedidos por minuto** com o token certo; passados eles, `429`, com o `Retry-After` em segundos até o
  minuto virar.

A resposta (`200`):

```json
{
  "periodo": { "de": "2026-11-23", "ate": "2026-11-29" },
  "gerado_em": "2026-11-27T14:00:00-03:00",
  "producoes": [
    {
      "id": "<id da Produção>",
      "claquete": "Show da Noite 28/11 SP",
      "letra_e_versao": "B V2",
      "atracao": "Show da Noite",
      "praca": "SP",
      "campanhas": [{ "id": "<id da campanha>", "nome": "Lançamento de Verão" }],
      "etapa": "entregue",
      "entrou_em": "2026-11-26T09:40:00-03:00",
      "pegou_em": "2026-11-26T10:02:00-03:00",
      "entregue_em": "2026-11-26T15:20:00-03:00",
      "prazo": "2026-11-26T16:00:00-03:00",
      "ao_ar": "2026-11-28",
      "designers": ["Ana Souza"],
      "artes": { "total": 3, "feitas": 2, "fogo": { "baixa": 1, "media": 1, "alta": 1 } },
      "tempo_em_producao_min": 318,
      "diarias": 0.59,
      "trello": "https://trello.com/c/<id do card>",
      "descricao": "Atenção ao **logo novo**\n\n- usar a versão clara"
    }
  ]
}
```

**Os campos:**

- `periodo`: o período respondido (`de` e `ate`, AAAA-MM-DD); `gerado_em`: a hora da resposta.
- `id`: o id da Produção no PROMeiro (não muda; serve de chave no dashboard).
- `claquete`: o nome da claquete, como na produção da arte.
- `letra_e_versao`: a letra da chamada e a versão do roteiro ("A V1", "B V2"); `null` sem Roteiro ligado.
- `atracao`: a atração (a escolhida no card aberto; senão, a do Roteiro ligado, o título do filme ou a da claquete); `null`
  sem nenhuma.
- `praca`: a sigla da praça (G5, SP, RJ…); `null` sem praça.
- `etapa`: `entrada`, `produzindo` ou `entregue`.
- `entrou_em`, `pegou_em`, `entregue_em`: tirados da linha do tempo. **Entrou**: o card que entrou; sem o evento, a
  entrada da produção da arte. **Pegou**: a primeira vez que um designer entrou ou que a etapa foi para Produzindo (a
  que vier antes); `null` quando ninguém pegou ou o PROMeiro não sabe (as Produções de antes dos eventos). **Entregue**:
  a última ida para Entregue, só na Produção que está Entregue (a que voltou para a produção fica `null`).
- `prazo`: o deadline da Produção (#222), definido no PROMeiro (o dono do valor; o due do card no Trello só recebe o
  mesmo), com a hora de São Paulo; `null` sem prazo. Não é a
  exibição: a Produção atrasou quando o prazo passou sem a entrega.
- `ao_ar`: o dia em que vai ao ar (AAAA-MM-DD): o da exibição ligada; sem ela, a data da claquete; `null` sem nenhuma.
- `designers`: os nomes dos designers da Produção.
- `artes`: `total` (cada arte uma vez), `feitas` (marcadas no checklist) e a contagem por `fogo` (`baixa`, `media`,
  `alta`: a complexidade da arte; sem marca, baixa).
- `tempo_em_producao_min`: os minutos de `pegou_em` a `entregue_em`; `null` sem um dos dois.
- `diarias`: os dias trabalhados na peça pela escala da arte, de `pegou_em` a `entregue_em` (na peça em andamento, até
  agora), com duas casas. Conta por peça: no dia em que dois designers dela trabalharam, conta uma vez. O dia do começo
  e o do fim contam só as horas dentro do turno (4h30 de um turno de 9h: 0,5); folga, férias e o dia fora da escala
  não contam. `null` sem `pegou_em`, sem designer da peça na escala da arte, ou quando nenhum designer dela tem a
  escala (padrão ou exceção) em nenhum dia do período (o "sem escala", #366: o `0` é só para quando havia escala). Sai
  da escala de agora: se a escala muda, as diárias mudam.
- `trello`: o link do card no Trello; `null` sem card.
- `descricao`: a Descrição do card (#253), em markdown, escrita no PROMeiro (não é a descrição do card no Trello);
  `""` sem descrição.
- `campanhas`: as campanhas em que a Produção está (`id` e `nome`, a primeira ligada primeiro); `[]` sem nenhuma.

As horas vão em ISO, no fuso de São Paulo (`-03:00`).

**O seu lado:**

1. **No Portainer:** gere o token (`openssl rand -hex 24`), ponha em `PRODUCOES_API_TOKEN` e atualize a stack. Use um
   token só desta rota.
2. **No Cloudflare Access:** uma aplicação **só para o caminho `api/publico/producoes`**, com a política **Bypass** para
   Everyone (como a do pôster público). Nada mais do `/api/publico` precisa dela.
3. **Passe ao produtor** o endereço e o token (por um canal seguro), com o exemplo:

   ```sh
   curl -s --compressed 'https://<PROMEIRO_URL>/api/publico/producoes?de=2026-11-01&ate=2026-11-30' \
     -H 'Authorization: Bearer <token>'
   ```

   Sem as datas, vem a semana atual. Confira também que `curl -i <PROMEIRO_URL>/api/eu` continua pedindo o login.

**Para revogar:** troque o `PRODUCOES_API_TOKEN` (o token antigo passa a dar `401`) ou esvazie (a rota volta a
responder `404`) e atualize a stack.

## A API da escala da arte

Para o produtor do design ler e ajustar a **escala da arte** pelo lado dele (#385), do mesmo jeito que puxa as Produções
pela [API das Produções](#a-api-das-produções): os padrões, as exceções e a supervisão do plantão de um período, e a
escrita das exceções e da supervisão. A API **não mexe** em padrões, papéis nem permissões (isso continua na tela).

**Os tokens:**

- **Ler:** o `PRODUCOES_API_TOKEN` (o mesmo da API das Produções) ou o de escrita.
- **Escrever:** só o `ESCALA_DA_ARTE_API_TOKEN`, um token próprio. O token de leitura na escrita é `401`.
- Sem o token, ou com o errado, `401`. Sem nenhum dos dois no Portainer, a API fica desligada (`404`); sem o
  `ESCALA_DA_ARTE_API_TOKEN`, só a escrita fica desligada (`404`). O caminho torto (`%2e%2e`, barras repetidas, outra
  caixa, a barra no fim) é `404` e nunca chega às rotas com login; o método que não é do caminho, `405`.
- Até **30 pedidos por minuto** (contados à parte dos da API das Produções); passados eles, `429`, com o `Retry-After`.

**As regras são as da tela:** cada escrita passa pelas mesmas conferências da Configuração › Arte (a pessoa tem de ser
da arte; quem não bate ponto não troca de turno; a troca diz um turno da arte; o plantão, um turno de plantão ou o
horário escrito; a supervisão só com quem é da arte, e a troca dela só com quem está no rodízio) e devolve o mesmo
`erro` (`400`; `404` para quem não é da arte). A exceção de um dia troca a que a pessoa já tinha no mesmo dia, como na
tela. **Cada escrita vai ao Histórico da Configuração** com quem mudou **"API"** e a hora.

**Quem está mudando (#396):** toda escrita aceita no corpo o campo opcional **`por`**, o e-mail de quem está mudando
(também no `DELETE`, que pode levar o corpo `{ "por": "…" }`). Com ele, o Histórico mostra **"Nome (pela API)"** (e a
confirmação do plantão, "por Nome (pela API)"); sem ele, continua **"API"**. O e-mail tem de ser de **uma pessoa do
PROMeiro** (Configuração › Pessoas); se não for, `400` e nada muda. A escrita com o `por` continua sendo da API (ela
confirma o plantão, como abaixo).

### Ler: `GET /api/publico/escala-da-arte?de=AAAA-MM-DD&ate=AAAA-MM-DD`

O período segue a regra da API das Produções: dias de São Paulo, os dois inclusive; sem nenhum dos dois, a **semana
atual** (de segunda a domingo); até **31 dias**; o período errado, `400`.

```json
{
  "periodo": { "de": "2026-12-01", "ate": "2026-12-07" },
  "gerado_em": "2026-12-02T14:00:00-03:00",
  "pessoas": [
    { "email": "ana@exemplo.com", "nome": "Ana Souza", "bate_ponto": true },
    { "email": "caio@exemplo.com", "nome": "Caio Prates", "bate_ponto": false }
  ],
  "turnos": [{ "id": "manha", "nome": "Manhã", "horario": "7h às 16h" }],
  "turnos_de_plantao": [{ "id": "plantao-12h", "nome": "Plantão 12h", "horario": "12h às 21h" }],
  "padroes": [
    { "email": "ana@exemplo.com", "turno": "manha", "dias": [1, 2, 3, 4, 5], "bate_ponto": true },
    { "email": "caio@exemplo.com", "turno": null, "dias": [1, 3, 5], "bate_ponto": false }
  ],
  "excecoes": [
    { "id": "<id da exceção>", "email": "ana@exemplo.com", "tipo": "plantao", "de": "2026-12-05", "ate": "2026-12-05",
      "turno": "plantao-12h", "horario": "12h às 21h", "observacao": "" }
  ],
  "supervisao": {
    "rodizio": { "ordem": ["ana@exemplo.com", "caio@exemplo.com"], "inicio": "2026-11-28" },
    "trocas": [{ "id": "<id da troca>", "dia": "2026-12-08", "email": "caio@exemplo.com" }],
    "dias": [
      { "dia": "2026-12-05", "email": "caio@exemplo.com", "motivo": "rodizio" },
      { "dia": "2026-12-06", "email": "caio@exemplo.com", "motivo": "rodizio" }
    ]
  }
}
```

- `pessoas`: as pessoas da arte (o papel Designer ou um que herda dele), com o `bate_ponto` do papel.
- `padroes`: o padrão de cada uma: o `turno` (o id de `turnos`; `null` em quem não bate ponto, que tem só os dias) e os
  `dias` da semana (`0` domingo … `6` sábado), com o `bate_ponto`.
- `excecoes`: as que tocam o período, na ordem em que foram marcadas. `tipo`: `folga`, `ferias`, `troca` ou `plantao`;
  `de` e `ate` (iguais, menos nas férias); o `turno` da troca e do plantão (`null` nos outros e no plantão com o
  horário escrito); o `horario` do plantão (`null` nos outros).
- `supervisao`: o `rodizio` (as pessoas na ordem e o dia de `inicio`), as `trocas` à mão do período (o fim de semana
  guardado no sábado, ou o feriado) e, em `dias`, quem supervisiona cada sábado, domingo e feriado do período, com o
  `motivo` (`rodizio` ou `troca`; `email` e `motivo` `null` sem ninguém).

### Escrever (só com o `ESCALA_DA_ARTE_API_TOKEN`)

| Pedido | Corpo | Resposta |
| --- | --- | --- |
| `POST /api/publico/escala-da-arte/excecoes` | `{ email, tipo, de, ate?, turno?, horario?, observacao? }` | `201` `{ excecao, substituidas }` |
| `PUT /api/publico/escala-da-arte/excecoes/<id>` | o mesmo; sem `email`, vale o da exceção | `200` `{ excecao, substituidas, antes }` |
| `DELETE /api/publico/escala-da-arte/excecoes/<id>` | — | `200` `{ ok: true }` |
| `PUT /api/publico/escala-da-arte/supervisao` | `{ ordem: [e-mails], inicio }` | `200` `{ rodizio, antes }` |
| `POST /api/publico/escala-da-arte/supervisao/trocas` | `{ dia, email }` | `201` `{ troca, substituidas }` |
| `DELETE /api/publico/escala-da-arte/supervisao/trocas/<id>` | — | `200` `{ ok: true }` |

- **Mudar uma exceção** tira a de antes e marca a nova: a nova tem **outro `id`**, e a de antes vem em `antes` (e em
  `substituidas`). A exceção que não existe, ou que já foi tirada, é `404`.
- `ferias` leva o `ate` (o último dia, até 366 dias); a `troca` leva o `turno` (um id de `turnos`); o `plantao` leva o
  `turno` (um id de `turnos_de_plantao`) ou o `horario` escrito ("9 às 18").
- A troca da supervisão num sábado ou domingo vale para o fim de semana inteiro (fica no sábado); num dia de semana, é
  o supervisor do feriado. A do mesmo dia é trocada.
- **A escrita confirma o plantão (#389):** marcar, mudar ou tirar um `plantao`, e marcar ou tirar a troca da
  supervisão, confirmam o plantão do dia (o fim de semana, ou o feriado). Só o plantão confirmado vai ao Teams no
  cartão do plantão. As outras escritas (a folga, as férias, a troca de turno e o rodízio) não confirmam nada.

```sh
curl -s 'https://<PROMEIRO_URL>/api/publico/escala-da-arte/excecoes' \
  -H 'Authorization: Bearer <token de escrita>' -H 'content-type: application/json' \
  -d '{ "email": "ana@exemplo.com", "tipo": "folga", "de": "2026-12-09", "observacao": "consulta", "por": "pri@exemplo.com" }'
```

**O seu lado:**

1. **No Portainer:** gere o token de escrita (`openssl rand -hex 24`, diferente do `PRODUCOES_API_TOKEN`), ponha em
   `ESCALA_DA_ARTE_API_TOKEN` e atualize a stack. É um segredo: fica no Portainer (ADR 0007), e a Configuração › Sistema ›
   Portainer o mostra entre os que ficam.
2. **No Cloudflare Access:** uma aplicação **só para o caminho `api/publico/escala-da-arte`**, com a política **Bypass**
   para Everyone (como a da API das Produções). Ela cobre os caminhos de baixo (`/excecoes`, `/supervisao`).
3. **Passe ao produtor** o endereço e o token (por um canal seguro). Confira também que `curl -i <PROMEIRO_URL>/api/eu`
   continua pedindo o login.

**Para revogar:** troque o `ESCALA_DA_ARTE_API_TOKEN` (o antigo passa a dar `401`) ou esvazie (a escrita volta a
responder `404`; a leitura segue com o `PRODUCOES_API_TOKEN`) e atualize a stack.

## Os endereços do Teams: na Configuração, um por cartão (#388)

Os cartões que o PROMeiro manda ao Teams saem pelo endereço do fluxo do Power Automate de cada um: o **cartão da
pauta**, o **cartão dos filmes** e o **cartão do plantão**. Os três ficam na **Configuração › Teams**, guardados no
banco do PROMeiro (entram no backup), e não mais no Portainer.

- **Quem muda:** o da pauta, quem monta a pauta; o do plantão, quem cuida da escala da arte; o dos filmes, quem tem a
  permissão "filmes" (#396; ela vem na base de todo mundo, como a pasta de projeto). O administrador muda os três. Vale na hora e entra no Histórico da Configuração (sem o endereço).
- **O endereço é quase um segredo** (quem o tem posta no canal): depois de salvo, a tela mostra só que há um, quem
  salvou e quando. Ele nunca volta pela API, nunca vai a um log e sai de toda mensagem de erro.
- **"Enviar um teste"** posta um cartão de prova no canal ("TESTE DO PROMEIRO · CARTÃO DA PAUTA", com a hora) e diz
  se o Teams recebeu.
- **A migração:** na primeira subida com esta versão, o valor da antiga `TEAMS_PAUTA_URL` do Portainer, se houver, vai
  para o cartão da pauta, uma vez só. Depois disso vale a tela: mudar ou esvaziar a variável não muda nada, e a página
  "Pode apagar do Portainer" a lista entre as que podem sair.

**O seu lado:** suba a versão nova com a `TEAMS_PAUTA_URL` ainda no stack, abra a Configuração › Teams e confira que o
cartão da pauta diz "salvo por Portainer (TEAMS_PAUTA_URL)". Use "Enviar um teste" e confira no canal. Depois, apague a
variável do Portainer. O cartão dos filmes e o do plantão ficam vazios até alguém colar os endereços deles.

### O cartão do plantão (#389)

O card oficial do plantão da arte, que antes ia à mão: **na véspera, às 14h** (a hora muda na Configuração › Teams,
no cartão do plantão), pelo endereço do cartão do plantão. Leva o título "Plantão" com o fim de semana (ou o feriado),
o supervisor e, a cada dia, "De 8h às 17h – Nome" de quem está no plantão.

- **Só o plantão confirmado sai:** a escrita pela API da escala confirma (veja acima), e quem cuida da escala confirma
  pela tela ("Confirmar plantão", no balão da linha "Supervisão do plantão" da escala da arte). Sem confirmação na hora,
  o card não sai: o Sistema acende com o aviso e o Histórico registra. Confirmado ainda dentro da meia hora, ele sai.
- **A confirmação atrasada (#396):** confirmado depois da meia hora, o card sai **na hora em que confirmam**, desde que
  antes de o plantão começar (até o fim da véspera, no relógio de São Paulo). Confirmado já no primeiro dia, não sai.
- **O plantão emendado (#396):** dias de plantão seguidos (um feriado colado no fim de semana, ou dois feriados
  seguidos) vão **num card só**, mandado na véspera do primeiro dia ("PLANTÃO - 24 A 27/12"), com todos os dias. Ele
  sai quando **todas as partes** estão confirmadas; se a supervisão muda de uma parte para outra, o card diz a de cada
  uma ("Supervisão: Ana (25/12) · Bia (26 e 27/12)").
- **"Plantão atualizado":** se o plantão muda depois de o card sair (e antes de acabar), sai o card com o que mudou,
  quando a escala fica dois minutos sem mudar.
- Cada envio (ou falha, ou a falta de confirmação) vai ao Histórico da Configuração, em nome do **Sistema**. O Teams
  que recusa é tentado de novo, até 3 vezes, dentro da meia hora.

**O seu lado:** cole o endereço do fluxo do plantão na Configuração › Teams e use "Enviar um teste".

## A virada da pauta: o PROMeiro grava no Teable

Passada a semana lado a lado (#134, ADR 0006), a pauta da edição passa a sair do PROMeiro: publicar grava o dia na
tabela da pauta da edição (`EDICAO_producao`) da base do PROMeiro, e o fluxo do n8n que lê a planilha é desligado. Quem
decide a hora é a **chave da virada**, na Configuração (só administradores), que vem **desligada**: desligada, publicar
fica só no PROMeiro e nada vai ao Teable.

**O que o PROMeiro grava**, pela API do Teable (o mesmo `TEABLE_TOKEN` dos Cadastros), no formato que o n8n grava hoje:
uma linha por demanda, com `claquete`, `editor` (o link para o cadastro de editores, pelo nome), `data` (00:00 do dia em
São Paulo), `expediente_inicio` e `expediente_fim` (o horário da posição; sem eles, se o PROMeiro não entendeu o
horário), `anotacao` e `alterado_em`. Os avisos de cada posição vão como linhas com a caixinha `anotacao` marcada, com
o editor e o expediente da posição; o recado do dia, como uma linha com a caixinha marcada, sem editor e sem expediente.

- **Republicar** ajusta as linhas do dia, sem duplicar: o PROMeiro guarda no SQLite (a tabela `pauta_no_teable`, que
  entra no backup) o vínculo de cada item publicado com o registro do Teable. Cria o item novo, muda só o que mudou (o
  `alterado_em` vai junto, só nele), apaga o que saiu. O registro que alguém apagou à mão no Teable é criado de novo.
- **O rascunho nunca vai.** Só publicar e desfazer mexem no Teable.
- **Desfazer** a publicação volta o Teable para a publicação anterior; desfeita a única, as linhas do dia saem.
- **O dia publicado é do PROMeiro:** na primeira vez, as linhas que o n8n tinha gravado da planilha naquele dia são
  apagadas (lidas do Postgres do Teable; sem ele, ficam, e a tela avisa). Os outros dias não são tocados.
- **Na Pauta da edição**, no dia que o PROMeiro gravou vale o publicado, e as linhas do Teable daquele dia (o espelho)
  não entram de novo. O dia que ninguém publicou, e os de antes da virada, continuam vindo do Teable.
- **Com o Teable fora do ar**, a publicação vale no PROMeiro (a Pauta já mostra o dia publicado) e a tela de montar diz
  "Não gravei no Teable…". Publicar de novo termina o que faltou, sem duplicar.
- Desligada a chave, o PROMeiro não toca mais no Teable (nem ao desfazer), e a Pauta volta à junção de antes.

**O passo a passo** (o PROMeiro não mexe no n8n):

1. **Antes:** confira, na semana lado a lado, que a pauta montada no PROMeiro bate com a planilha, e que a
   Configuração › Conexões acha a tabela `EDICAO_producao` na base (sem ela, a chave não liga).
2. **No n8n, desative o fluxo que lê a planilha:** no fluxo **PROMO: ESTEIRA PÓS - EDITORES**, desligue o gatilho
   "updates regulares" e o ramo que grava a pauta (o `Get data` da planilha, o "Compare DEMANDAS" e os POST, PATCH e
   DELETE na `EDICAO_producao`, e a criação dos editores "(sem ID)*"). Se o cartão do Teams já sai pelo PROMeiro (#135,
   o endereço do cartão da pauta na Configuração › Teams, #388), desligue também os gatilhos "MANHÃ" e "NOITE". O que o fluxo faz fora da planilha (o campo
   editor dos cards do Trello, os cards de filme) fica a seu critério; se ninguém mais precisa, desative o fluxo
   inteiro (o botão *Active*). Salve e confira em *Executions* que a rodada seguinte (no minuto 15) não grava mais.
3. **No PROMeiro, ligue a chave:** Configuração › **Pauta no Teable** › "Ligar a gravação no Teable…" › "Já desativei:
   ligar". Vale na hora e entra no Histórico da Configuração. Ligar não grava nada: só a próxima publicação vai.
4. **Publique de novo** os dias de hoje em diante (Montar a pauta › Conferir e publicar › Publicar de novo). Cada dia
   vai ao Teable e a tela mostra "gravada no Teable às …"; um erro aparece no lugar, com o motivo.
5. **Confira** no Teable, na tabela `EDICAO_producao`, as linhas do dia (uma por demanda, os avisos e o recado com a
   caixinha marcada) e, na Pauta da edição, o dia como foi publicado.
6. **Depois:** o ramo da foto (a semana lado a lado) já não é preciso; desligue o nó `Foto: manda ao PROMeiro` ou
   esvazie o `EDICAO_FOTO_TOKEN`.

**Para voltar atrás:** desligue a chave (Configuração › Pauta no Teable › "Desligar a gravação no Teable") e reative
o fluxo do n8n. As linhas que o PROMeiro gravou ficam no Teable, e o n8n as acerta pela planilha na rodada seguinte.

## O acesso pela rede local

Pelo Cloudflare, nada muda, mas o `ACCESS_TEAM_DOMAIN` e o `ACCESS_AUD` são **obrigatórios**: o PROMeiro só aceita o
login do Access com a assinatura conferida (o cabeçalho de e-mail sozinho não vale, porque qualquer um na rede o
forjaria). Direto pela rede (pelo IP ou pelo nome da máquina), só o administrador entra, com o e-mail e a senha que ele
define em Configuração › Pessoas. A sessão dura 12 horas (renovadas ao usar) e reiniciar o container desloga. O
`PERFIL_LOCAL` não vale mais em produção: pode sair do Portainer (ADR 0010).

## A instância de demonstração (#428)

Para mostrar o PROMeiro a quem não é da equipe, ele sobe como **demonstração**: o PROMeiro sem conectores (ADR 0013),
com dados fictícios e um "recomeçar". Liga só com `DEMO=1`. É um **segundo container, com volume próprio**: o stack
`docker-compose.demo.yml`, à parte do stack de verdade.

**As variáveis** (só estas; ficam no Portainer, nunca no repositório):

| Variável | O que é |
|---|---|
| `DEMO` | `1` liga a demonstração. Qualquer outro valor (ou vazia) é o PROMeiro de sempre. |
| `DEMO_SENHA` | 🔒 A senha da demonstração, com 10 caracteres ou mais. Sem ela (e sem o Access), ninguém entra. Gere com `openssl rand -base64 18`. |
| `PORTA_DEMO` | A porta do container na máquina (padrão 8081). |
| `ACCESS_TEAM_DOMAIN`, `ACCESS_AUD` | Opcionais: a demonstração atrás do Cloudflare Access. Quem passa por ele não digita a senha (só escolhe a pessoa). |
| `PROMEIRO_URL` | Opcional: o endereço da demonstração. |

**Subir no Portainer:**

1. Stacks → **Add stack**, com o nome `promeiro-demo`.
2. **Repository**: o endereço deste repositório, a branch, e em **Compose path** `docker-compose.demo.yml`.
3. Em **Environment variables**: `DEMO_SENHA` (a senha que você vai passar a quem assiste) e, se a 8081 estiver ocupada,
   `PORTA_DEMO`. Não ponha nenhuma variável de Trello, Teable, n8n ou Redis: a demonstração as ignora (o log diz quais).
4. **Deploy the stack**. O log da partida começa com `DEMO=1: esta é a instância de DEMONSTRAÇÃO` e termina com
   `dados de partida: 10 atrações, 13 pessoas…`.
5. Abra `http://MAQUINA:8081` (ou o hostname que você apontar para ela no túnel). Digite a senha da demonstração e
   escolha uma pessoa.

**O que ela tem.** Tudo inventado: dez atrações com as pastas, treze pessoas (três redatores, a coordenadora de promo
que aprova, a produtora do design e três designers, a produtora da edição e três editores, e o administrador), a
escala da arte, a pauta da edição dos últimos dias publicada e a de amanhã no rascunho, roteiros em todos os estados
(sendo escritos, em aprovação, para corrigir, aprovados) e Produções na Entrada, em Produzindo e Entregues, com a
linha do tempo, a conversa e as alterações. As datas são contadas a partir do dia em que a demonstração começa. Os
dados entram pelo próprio PROMeiro (as mesmas rotas das telas), não por conectores falsos.

**O que ela não mostra (#436).** Sem conector, nada fala dele: nenhuma tela cita o Trello ou o Teable, e o Sistema não
avisa por falta deles (vale em qualquer instância sem conector, não só nesta). Nenhum nome real aparece: o tipo de
arte do logo se chama "Logo da emissora" só na demonstração. Os Filmes (a agenda e o banco vêm do Teable; a prévia, do
n8n) não aparecem.

**Entrar.** A senha da demonstração e, depois, a escolha de uma das pessoas fictícias ("Quem você vai ser?"). Cada
navegador é uma pessoa; para mostrar duas pessoas ao mesmo tempo (dois redatores escrevendo juntos), use duas janelas
anônimas ou dois navegadores. **Trocar de pessoa** fica no menu do perfil, sem a senha de novo. A sessão é a mesma do
acesso pela rede local (o cookie `HttpOnly`, 12 horas, na memória, com o limite de tentativas na senha). Nada disso
existe sem `DEMO=1`: as rotas `/api/demo/*` respondem 404.

**O tour de cada tela (#434).** Para quem assiste se virar sozinho, cada tela tem um tour curto (de 3 a 6 passos, com
o que a pessoa escolhida vê e pode fazer), que o "Tour desta tela" abre (no menu do perfil e no cartão dos atalhos). Só o do Hoje começa sozinho, na
primeira visita do visitante, e não volta depois de visto ou pulado (Esc). O visto é do visitante, guardado no navegador
dele, e não da pessoa fictícia (#579): dois visitantes que escolhem a mesma pessoa veem o tour, e o visitante que troca
de pessoa não o vê de novo. O recomeçar zera o do navegador de quem recomeçou. No PROMeiro de verdade, o tour não começa
sozinho (fica só no "Tour desta tela"), e o visto fica no servidor, por pessoa.

**Recomeçar.** Em Configuração › Sistema › Demonstração, só para o administrador (o Bento Aguiar): apaga o que foi
feito e põe os dados de partida de novo, com as datas contadas a partir de hoje. Leva alguns segundos, e quem está
dentro continua dentro. Reiniciar o container **não** recomeça: a demonstração segue de onde parou. Como as datas são
relativas ao dia da partida, recomece antes de cada apresentação.

**O que protege o PROMeiro de verdade.** A demonstração guarda tudo em `/dados/demonstracao/demonstracao.db`: mesmo
que alguém ligue `DEMO=1` por engano no stack de verdade, o `roteirista.db` não é aberto nem apagado. Só passam para o
app as variáveis da tabela acima: nenhum token, endereço ou ID de conector chega a ele, o `CADASTRO_ADMINS` do stack
não vale (o administrador é o da demonstração), e o `DESENVOLVIMENTO`/`PERFIL_LOCAL` são ignorados. A demonstração não
faz backup nem registra webhook.

## O aviso do Trello: ligado

O aviso do Trello (#87, o webhook do quadro, e a recuperação das ações do quadro, #88) está **ligado por padrão**
(#375): sem `TRELLO_AVISO`, o webhook é registrado, as ações do quadro são recuperadas e a rota `/api/trello/aviso`
responde. É a única fonte dos eventos da Produção (#322): a releitura do Teable não roda. Para desligar, é preciso pedir
explicitamente, com `TRELLO_AVISO=0` (ou `não`, `no`, `false`, `off`, `desligado`, com ou sem maiúsculas): aí nenhum webhook é registrado, nada do quadro
é lido, a rota responde 404 e os eventos voltam a nascer da releitura do Teable. O aviso precisa de:

1. **No Portainer:** `TRELLO_SEGREDO` com o "Secret" da mesma API key do `TRELLO_KEY` (no admin de
   Power-Ups do Trello, a chave → Secret) e `PROMEIRO_URL` com o endereço público. O quadro é o da Configuração ›
   Conexões. O membro do Trello dono do token (#399: a ação
   dele e a das automações aparecem na linha do tempo como "automação do Trello") o PROMeiro pergunta ao próprio token
   (`members/me`) na subida; `TRELLO_MEMBRO_DO_TOKEN`, no ambiente, passa por cima (não está no compose: não precisa).
2. **No Cloudflare Zero Trust (Access → Applications):** uma aplicação self-hosted no mesmo domínio, **só com o
   caminho `/api/trello/aviso`**, e uma política **Bypass** para Everyone. Deixe `ACCESS_TEAM_DOMAIN` e `ACCESS_AUD`
   preenchidas: com elas o PROMeiro confere a assinatura do login, e um cabeçalho de e-mail forjado por quem passou
   pelo Bypass não vale. O que estiver embaixo do caminho (`/api/trello/aviso/…`) responde 404.
3. **Reinicie** o container. Sem o `TRELLO_SEGREDO` ou o `PROMEIRO_URL`, o log diz `[aviso do trello] ligado, sem o webhook: falta
   …`, a Configuração › Sistema mostra "Aviso do Trello: ligado, sem o webhook" com o que falta (#386) e nenhum
   webhook é registrado. O PROMeiro não volta a ler do Teable por isso. Na subida (e de hora em hora) o PROMeiro confere o webhook do quadro e recupera o que
   faltou (as ações do quadro desde o último evento, no máximo 30 dias e 10 páginas de 1000), sem duplicar. O log diz
   `[aviso do trello]`. Só o aviso assinado pelo Trello (`X-Trello-Webhook`) é aceito; o resto recebe 401.

## Os testes ponta a ponta das Produções (#456)

A bateria da tela das Produções (`tests/e2e/producoes.e2e.cjs`) é um conjunto de **partes por assunto**, na pasta
`tests/e2e/producoes/`, que rodam **ao mesmo tempo**, cada uma num processo, com o seu servidor de teste (banco
temporário, Vite, Teable e Trello falsos), o seu navegador e as suas portas. Rodada inteira, com o Playwright instalado
globalmente:

```
NODE_PATH=$(npm root -g) npm run e2e:producoes
```

No fim ela diz quanto cada parte levou, quantos "ok" saíram no total e, se alguma falhou, qual. Antes de uma entrega que
mexe nas Produções, esta é a rodada que vale; as partes são independentes, então uma falha numa não esconde as outras.

| Variável | O que faz |
| --- | --- |
| `PARALELO=n` | Quantas partes ao mesmo tempo. O padrão é o número de processadores menos um (a máquina precisa respirar: cada parte tem servidor, Vite e navegador); `PARALELO=1` é a fila de antes. Em máquina dividida com outras rodadas, menos partes ao mesmo tempo dão menos falhas por lentidão. |
| `PARTE=nome` | Só aquela parte (um arquivo de `tests/e2e/producoes/`, por exemplo `PARTE=botoes`). |
| `DESDE=passo` | A parte que tem o passo roda a partir dele, para repetir depois de uma falha (por exemplo `DESDE=aLinhaDoTempo`). |
| `SO=nome` | Só um pedaço, num servidor só: o nome de um passo ou um dos atalhos de `producoes/atalhos.cjs` (`SO=botoes`, `SO=recolher`, `SO=c3`…). |
| `CAPTURAS`, `VIDEO`, `GRAVACOES`, `FOTOS_*`, `CAPTURAS_*`, `ANTES=1` | As capturas e os vídeos, como antes (cada passo diz a dele no comentário de cima). |

Como a bateria é feita:

- **`producoes/comum.cjs`** é a montagem comum: a Produção da arte fictícia, as datas, os ajudantes (`abrir`, `cardDe`,
  `quieta`, `assentou`…) e a `montar()`, que sobe o servidor, o Teable e o Trello falsos e o navegador. O que só uma
  parte usa fica no arquivo dela.
- **Cada parte** (`telas`, `botoes`, `tamanhos`, `filtros`, `card-aberto`, `pedido`…) exporta os `passos` na ordem em que
  rodam (o nome do passo é o do `DESDE=`). **Cada parte arruma o próprio palco**: um passo nunca depende do que o passo
  de outra parte deixou no banco, porque cada parte começa de um banco novo.
- **Passo novo:** escreva a função na parte do assunto dele e ponha o nome e a chamada na lista `passos` do fim do
  arquivo. Parte nova: um arquivo em `producoes/` e o nome na lista de `producoes/partes.cjs` (as mais demoradas
  primeiro).
- **Esperas:** em vez de `waitForTimeout(n)`, espere pelo que o passo precisa ver: o elemento (`waitFor`), a condição
  (`waitForFunction`) ou a tela assentar (`assentou(p)`, que espera as animações e transições com fim). Espera fixa só
  onde o que se mede é o próprio tempo (a caixinha do desfazer que dura 8 s, o card lido que espera a vez de ler o
  Trello).
- Cada passo escreve `ok: …` ao terminar e o tempo que levou (`passo nome: 12,3 s`).

## Manutenção: a data dos roteiros que já estavam na fila

Os roteiros importados antes da correção do "D-M-V" (o "5-12-2" lido como 12/02) podem estar na fila com a data
errada. No Portainer, abra o console do container `promeiro` (`/bin/sh`) e rode
`node --experimental-strip-types servidor/corrigir-datas.mjs`: ele usa o banco da variável `DADOS`
(`$DADOS/roteirista.db`) e só lista cada roteiro com a claquete, a data gravada, a data nova e a claquete com a barra,
quando ela muda. Conferida a lista, rode o mesmo comando com `--aplicar` para gravar só esses. Ficam de fora os já
enviados ao Trello, os sem data na claquete, os com a data mudada depois da importação e os com a data tirada do
texto do roteiro. A fila é avisada pelo Redis; sem ele, as datas novas aparecem ao recarregar. Rode com os roteiros
listados fechados no editor: quem estiver com um aberto pode gravar a data antiga de volta.

Para achar o ano errado da virada ("26/12" escrito em janeiro e gravado no dezembro seguinte), rode no mesmo console
`node --experimental-strip-types servidor/conferir-exibicoes.mjs`: ele só lê o banco e lista as Produções com a exibição
gravada (a delas ou a do Roteiro ligado) a mais de 9 meses da criação. Não corrige nada.

## Licença

O PROMeiro é licenciado sob a PolyForm Noncommercial 1.0.0: uso pessoal, de estudo ou de hobby e de entidades sem fins lucrativos é grátis; uso comercial precisa de licença paga à parte. Veja [LICENSE.md](LICENSE.md) e [COMMERCIAL.md](COMMERCIAL.md).
