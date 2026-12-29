# Gestão: delegar e conferir

O gestor é o agente que conversa com o usuário. Ele delega a implementação a subagentes e confere cada entrega. O
subagente começa do zero: o briefing é tudo o que ele sabe.

## Antes de delegar

- **O pedido tem ticket.** O que o usuário pediu vira issue (`/to-spec` e `/to-tickets` para trabalho grande, uma
  issue direta para um ajuste) ou entra numa que já existe. Decisão de domínio vai para o `GLOSSARY.md` ou para um
  ADR na hora (skill `domain-modeling`).
- **Um por vez.** Siga a ordem dos bloqueios. Só rode em paralelo quando o usuário pedir.
- **Protótipo não é ordem de implementar** (decisão do usuário, 03/12/2026). Quando a issue depende de um protótipo,
  o caminho é: protótipo → correções do usuário → protótipo revisado → aprovação. A implementação só começa quando o
  usuário disser, com as palavras dele, que pode implementar. Escolher uma alternativa ou dizer "siga o padrão" é
  pedido de revisão do protótipo, não de código.
- **O protótipo parte do que existe.** Antes de desenhar, o agente levanta o inventário da tela de hoje: cada peça,
  campo, botão e seção que o app mostra, com a captura do app real. Ele também lê o glossário, os ADRs e o catálogo da
  área. No protótipo, tudo o que existe hoje continua presente, e cada peça corresponde a uma peça do catálogo; o que
  for novo aparece marcado como "novo". O protótipo é montado com as peças reais (`npm run prototipo -- <nome>`, skill
  `prototype`): o que existe vem de `src/ui`, o que é novo mora em `prototipos/<nome>/novas/` com o selo "peça nova", e
  a montagem falha se houver peça desenhada à mão fora de lá. O catálogo `docs/componentes.md` mostra a captura de cada peça (`npm run catalogo:capturas -- velhas` regenera as velhas; a Vitrine é a fonte); a checagem `tests/regras-de-ui.test.ts` falha com cor solta, unha, check verde e componente sem linha no catálogo (#447). Mudou uma peça? Regenere as capturas no mesmo commit. O protótipo não muda nenhuma regra. Se uma regra parecer
  pedir mudança, ela vai para as flags. Antes de mandar ao usuário, o gestor confere o protótipo contra o inventário.
- **O protótipo chega ao usuário já conferido** (decisão do usuário, 24/12/2026). O usuário não é quem acha
  desalinhamento. Antes de mostrar, um agente que não fez o protótipo procura defeitos nele, e o gestor abre as capturas
  em tamanho inteiro, a 1x e a 2x. Com um defeito na lista, o protótipo volta ao autor; só vai ao usuário sem nenhum:
  - os topos das colunas vizinhas começam na mesma altura, e peças iguais têm as mesmas margens e os mesmos espaços;
  - as iniciais e os números estão no centro da bolinha, medidos em pixels da imagem;
  - cada pessoa, card, seletor e botão é a peça do catálogo, não uma parecida (a pessoa é a pílula com o primeiro nome,
    e o resto fica no clique e ao passar o mouse);
  - ao passar o mouse, focar, clicar e tocar, nada cobre, corta nem empurra o que já estava lá;
  - toda informação da tela de hoje continua presente, ou a falta dela é dita ao usuário;
  - o estado aparece por um sinal gráfico quando o app já tem um, em vez de texto a mais;
  - claro, escuro e Retrô, no celular, no tablet e no computador, com nome comprido, muitos itens e nenhum.
- **O modelo pela faixa do trabalho** (decisão do usuário, 03/12/2026). Ao chamar o subagente, o gestor escolhe o
  modelo e diz a faixa no briefing:
  - **Básico, Haiku:** buscas e leituras, textos e rótulos, documentos, capturas e conferências simples.
  - **Intermediário, Sonnet:** arremates, regras pequenas, testes instáveis, migrações simples, ajustes numa tela que
    já existe.
  - **Complexo, Opus:** o card e as telas principais, telas novas, regra de domínio, arquitetura e protótipos.

  Na dúvida entre duas faixas, use a de cima. Se o agente travar ou não entregar 100%, o gestor tenta **mais uma vez
  com o mesmo agente**, retomando-o com o que faltou em até 5 minutos, para reaproveitar o cache. Só se falhar de
  novo é que sobe para a faixa de cima, e anota o caso.

  Ao contar ao usuário que delegou, retomou ou recebeu um trabalho, o gestor sempre diz o modelo do agente
  (decisão do usuário, 03/12/2026).

## Economia de tokens

Pedido do usuário (29/12/2026): otimizar o uso ao máximo. Onde esta seção e o resto do guia se chocam, vale esta.

- **Uma revisão por entrega**, por um agente que não participou, atrás do que barra a entrada: dado perdido ou gravado
  errado, ação que a pessoa não pediu, tela quebrada. O autor corrige e o gestor confere o acerto pelo diff, pelo teste
  e pela captura. Segunda revisão só quando o acerto mexe em gravação de dados ou no envio ao Trello.
- **O que não barra vira issue**, e não outra volta do autor. Várias miudezas vão numa issue só.
- **Teste proporcional:** o arquivo tocado durante o trabalho, a suíte inteira uma vez no fim, e o e2e só da tela
  mexida. A bateria completa roda uma vez, na juntada, e não por branch.
- **Relatório de até 20 linhas:** SHA, o que mudou, o que falhou, o que não testou.
- **No máximo três agentes ao mesmo tempo**, e o modelo mais barato que dá conta. Agente com conversa longa não é
  retomado para acerto pequeno: um novo, com briefing curto, custa menos.
- **Captura:** só a tela que mudou, a 390 e 1440. O escuro, só quando a mudança mexe em cor.
- **Mensagem ao usuário** só quando algo entra no app, quando há defeito que ele precisa saber ou quando depende dele.

## O briefing

Cada briefing traz, nesta ordem:

1. **O ticket**: o número e como ler (`gh api repos/jmbillard/TEXTAO/issues/<n> --jq .body`), a spec-mãe e um resumo
   de duas ou três linhas com os critérios de aceitação.
2. **Leituras**: `CLAUDE.md`, `GLOSSARY.md`, os ADRs da área.
3. **O que já existe**: os commits e os arquivos dos tickets anteriores de que este depende, e o que pode ser
   reaproveitado (para não duplicar).
4. **O que o usuário aprovou e recusou**, quando o ticket mexe em algo já discutido (tela, regra, texto), com as
   palavras dele. É o que mais se perde entre sessões.
   Quando a tela passou por protótipo, a lista de revisões dela vai inteira no briefing: siga a skill
   `revisoes-de-prototipo`.
5. **A costura combinada** para os testes (a que a spec fixou) e o ambiente para conferir na tela quando há UI.
6. **As cercas**:
   - o repositório é público: nenhum ID real, nome de pessoa ou endereço de webhook; o que é real vira variável de
     ambiente vazia em `stack.env.exemplo` e `docker-compose.yml`;
   - n8n e Teable de verdade: ler pode sempre, sem pedir, quando o trabalho precisar; criar ou mudar um fluxo, uma
     tabela, um campo ou um registro só com a autorização do usuário para aquilo (decisão do usuário, 10/12/2026). As
     chaves vêm nos segredos de rede do ambiente da sessão, e o proxy as injeta. Nenhuma chave, endereço ou ID entra no
     repositório;
   - Trello de verdade: só com a autorização do usuário, até para ler;
   - issues: o subagente não comenta nem fecha.
7. **Como trabalhar**: skill `tdd`; `npx tsc --noEmit -p .` e os testes do arquivo com frequência, `npx vitest run`
   inteiro e `npm run lint` (oxlint, sai com 0) no fim; skill `code-review` desde o HEAD de partida; skill `deslop` no próprio diff e `unslop` nos textos da entrega (commit, relatório, documentos) antes de subir; commit em pt-BR com o rodapé de autoria e push na
   branch da sessão.
   Os testes e2e, com o Playwright (`NODE_PATH=$(npm root -g)` na frente):
   - durante o trabalho, `npm run e2e:mexidas <sha do início do ticket>`: roda só as baterias das telas mexidas, no
     modo de conferência. Não rode a bateria inteira à mão. Antes de commitar, `-- --escolher` mostra o que ele
     escolheu e por quê;
   - antes do push, `npm run e2e:tudo`: todas as baterias, com a tabela de tempos no fim, que vai no relatório. O
     `e2e:mexidas` já vira rodada completa quando o diff mexe em modelo, servidor ou ajuda compartilhada de
     `tests/e2e/`;
   - mudança visual (CSS, `.tsx`, fontes): as capturas do modo visual das telas mexidas (`E2E_MODO=visual` ou
     `CAPTURAS=pasta`);
   - nome de bateria que não existe mais ou componente novo em `src/ui`: acerte o `tests/e2e/mapa.cjs` no mesmo
     commit (o `tests/mapa-e2e.test.ts` falha até acertar);
   - na máquina cheia: `node_modules` ligado por link ao do repositório principal, não `npm ci`; nunca apague
     `/tmp/promeiro-e2e-*` com glob, que derruba a rodada de outro agente (apague só a pasta que você criou);
   - timeout sob carga não é falha de conteúdo: repita a bateria sozinha antes de concluir. A falha que se repete
     sozinha é do app ou do teste.
8. **O relatório**: os SHAs, cada critério atendido, o número de testes, os achados da revisão, o que a `deslop` e a `unslop` tiraram, as decisões tomadas
   por conta própria, as variáveis novas e as capturas de tela.

## Ao receber a entrega

A entrega está conferida quando:

- **o repositório está limpo** e o remoto tem os commits (`git status`, `git ls-remote`);
- **a suíte inteira, a checagem de tipos e o `npm run lint` estão verdes**;
- **o `npm run e2e:tudo` está verde no branch atualizado**, com a tabela de tempos no relatório. "Passou" só vale
  com a saída de quem rodou: o gestor não aceita "deve passar", nem uma bateria que o relatório não mostra rodada;
- **o diff não tem dado real**: procure IDs do Trello (24 caracteres hexadecimais), IDs do Teable (`tbl…`, `fld…`,
  `rec…`), nomes de servidor e endereços de webhook;
- **a lista de revisões da tela passa inteira**, quando ela existe: item por item, pelas capturas (skill
  `revisoes-de-prototipo`).
- **as capturas batem com o que o usuário aprovou**, quando há tela. Um desvio pequeno o gestor corrige e commita;
  um grande volta para o subagente.
- **o card tem atenção redobrada** (decisão do usuário, 29/11/2026): é a parte da UI que os designers e editores
  mais usam. Toda entrega que mexe no card aberto (`CardAberto`, `ProducaoAberta` e as seções) traz a captura
  **da designer e do editor**, lado a lado, no computador e no celular. As capturas saem do modo visual
  das baterias do card (`CAPTURAS=pasta`), não de um script à parte. O gestor confere as duas visões com
  cuidado e **manda as duas para o usuário** antes de fechar.
- **as entregas grandes passam pela revisão termonuclear.** As que vão para o Opus (card, telas principais, servidor,
  arquitetura): o gestor roda `revisao-termonuclear-qualidade` e `revisao-termonuclear` **em paralelo, em subagentes
  novos**, sobre o diff da entrega (da partida do briefing até o HEAD). As duas só apontam; o gestor leva os achados ao
  usuário e **nenhum vira ticket ou correção antes da aprovação dele**.
- **as capturas mostradas ao usuário saem do branch atualizado**, depois do merge de todos os agentes, e nunca do
  branch de um agente só. Capturas de momentos diferentes confundem: uma com a Descrição embaixo, outra em cima
  (29/11/2026). Quando vários agentes mexem na mesma tela, o gestor espera todos e tira um jogo único.

Depois, conte ao usuário: o que entrou, as decisões que o subagente tomou sozinho (para ele confirmar), as
pendências e as variáveis novas. Depois de conferir a entrega, feche a issue com um comentário que aponta os commits (o usuário prefere avançar e
corrigir depois, 29/11/2026).

## Rótulos de etapa e o Andamento

Todo ticket novo leva um rótulo `etapa:*` (a etapa da meta do ADR 0006) e diz, no corpo, qual critério de saída da issue
da etapa ele apoia ("apoia o critério N"; a etapa 1, Espelho, é a #243). Ao delegar, o gestor põe `em-andamento`; ao
fechar, tira. O painel do Andamento (#242) lê esses rótulos e a lista de tarefas da issue de cada etapa.
