# PROMeiro (TEXTAO)

A ferramenta da equipe de arte da Globo Promo: recebe os roteiros, revisa as artes e manda para produção no Trello,
com o registro no Teable (base PROMeiro). Tudo em pt-BR: textos, comentários, commits e documentos.

## O agente da conversa é o gestor do projeto

Quem conversa com o usuário **gerencia**: pergunta, decide a ordem, registra as decisões e responde. O trabalho que
muda código ou dados vai para um **subagente** novo, um ticket por vez na ordem dos bloqueios, com um briefing
completo; o gestor confere o que voltou antes de seguir e continua livre para a conversa. Consultas rápidas e
respostas ficam com o gestor. Ao delegar ou conferir, siga `docs/agents/gestao.md`.

**Quando precisar do usuário, abra a caixa de perguntas (`AskUserQuestion`), com opções prontas.** Ele não acompanha o
texto na velocidade em que os agentes trabalham: pergunta, escolha ou autorização escrita só no meio da mensagem não
vale como feita. A recomendada vem primeiro, e a pergunta se explica sozinha. O que não depende dele, o gestor decide e
segue. O texto só informa.

## n8n e Teable

Os agentes sempre têm acesso ao n8n e ao Teable de verdade, pelos segredos de rede do ambiente. Ler pode sempre, sem
pedir. Criar ou mudar (um fluxo, uma tabela, um campo, um registro) só com a autorização do usuário para aquilo. Veja
as cercas em `docs/agents/gestao.md`.

## Regras de UI

- Nada de "unha": nenhum item, cartão, linha ou bloco leva faixa colorida na borda esquerda (`border-left` grosso, `box-shadow: inset Npx 0 0`, `border-inline-start`); o estado vai numa bolinha ou etiqueta, no fundo levemente tingido ou no texto.
- Antes de criar uma peça de UI, procure no catálogo `docs/componentes.md`: o que é reaproveitado com o mesmo propósito usa a mesma peça e se comporta igual (a variação vira opção, nunca cópia).
- Texto-botão sem sublinhado parado (#469): botão e link de texto (`botao-texto` e afins) só sublinham no hover e no foco do teclado, e o foco fica sempre à vista; a regra mora na base do `estilos.css`. Fica o sublinhado com significado (o trecho de arte, o `Riscado`, o `Rabisco`, o texto do roteiro); o `e2e:sem-sublinhado` confere.
- Nada de check verde: o estado vai na `BolinhaDeEstado`. Toda tela de lista ou agenda tem a busca na lupa do topo (`useBuscaDaTela` + `BuscaDaTela`): a `LupaDoTopo`, na barra do topo, à esquerda do perfil, no mesmo lugar em todas as telas (#209).
- Nada vaza e nenhuma barra de rolagem passa por cima de canto arredondado: texto longo quebra dentro da caixa (até no meio da palavra, se preciso), e a área que rola fica dentro do raio (a rolagem num filho interno ou com o recuo do raio), em todo lugar.
- Nunca "A" nem "V1": a letra A da chamada e a V1 do roteiro não aparecem em tela nenhuma (selo, card, histórico, linha do tempo, dica, aviso); só a partir da B e da V2. Escreva pela `letraEVersaoNaTela` / `marcaNaTela`, nunca `${letra} V${versao}`; o início se diz "a primeira". O "(A)" do código das versões da chamada é "amanhã", outra coisa.
- Seletor, abas e alternativas com ícone: a opção que não está escolhida mostra só o ícone (com o nome no `title` e no `aria-label`); a escolhida mostra o ícone e o nome. Ocupa menos espaço e segue a `AbaDaLista`.
- O `SeletorComIcones` serve para até 3 opções, juntas à esquerda. Com mais, a escolha vai na `EscolhaNoBalao` com ícones (a pílula com o ícone e o nome; o balão com cada opção); o `tests/regras-de-ui.test.ts` confere.
- Seletor só onde a pessoa precisa mesmo trocar de opção ali, e sempre com ícone (25/12/2026): o par de textos numa pílula cinza (o `segmento` sem ícone) não entra em tela nova. Não crie um seletor que o pedido não pediu; na dúvida, sem seletor, e o que são duas coisas aparece como duas coisas.
- Cada card aparece na própria linha, em toda lista e na Pauta (25/12/2026): a claquete com card do G5 e card de SP são duas linhas, cada uma com o seu dia, editor, designer, estado e contagem, e o clique abre o card dela. O nome segue a regra da praça: o de SP termina em "SP", o do G5 não leva nada. Nunca uma linha só com a troca de praça dentro do card.
- O rabisco só no topo: o risco à mão fica só no caminho aberto da barra do topo. Aba dentro da página, de cartão, de menu ou da lateral não leva risco. A aba com contador (a `AbaDaLista`) fica laranja na escolhida, com o número numa bolinha laranja e o número em `--no-ultra` (branco no claro); as outras ficam em `--tinta2`, com o número numa bolinha monocromática. O número da Fila no topo segue a mesma regra: laranja só com a Fila aberta. A aba sem contador (as `AbasDeTexto`) é sóbria: a escolhida na cor do texto e no peso, sem laranja.
- Protótipo de UI com as peças reais (#446): `npm run prototipo -- <nome>` monta `prototipos/<nome>/` com os componentes de `src/ui` num HTML único, na moldura (skill `prototype`). A peça que não existe fica em `prototipos/<nome>/novas/`, exportada com `pecaNova`, e aparece marcada como "peça nova"; a checagem da montagem barra a peça desenhada à mão fora de lá.
- Toda mudança de estado anima, para dar contexto sem chamar atenção: o que recolhe, expande, entra, sai ou muda de lugar se move até o novo estado, nas durações dos tokens (`--rapido`, `--medio`, `--suave`) e com as peças que já animam (`Vagas`, `useDeslize`, a troca FLIP do `useTrocaDoRoteiro`). Numa lista, o item que entra abre a vaga dele, o que sai fecha a vaga, e o que muda de lugar fecha a vaga de onde saiu e abre a vaga aonde chega; os vizinhos deslizam, nunca saltam. Sem quique, sem enfeite e sem movimento que atrase quem trabalha; com o movimento reduzido, troca direto.
- Nem todo conceito ganha etiqueta: o conceito vive no glossário e nas regras; na tela, só aparece o selo, a etiqueta ou a lista que ajuda alguém a decidir ou agir naquela hora. Na dúvida, sem selo.
- A checagem das regras de UI (#447) roda no `npx vitest run` (`tests/regras-de-ui.test.ts`): cor solta fora dos tokens, "unha", check verde, o `Rabisco` fora da barra do topo e componente novo em `src/ui` sem linha no catálogo. O que já existia e quebra a regra fica em `tests/ui-excecoes.ts`, com o motivo; só coisa nova falha. Cada linha do catálogo mostra a captura da peça (claro e escuro); mudou o que a peça desenha, o `tests/capturas-em-dia.test.ts` falha até gerar de novo (#642): `NODE_PATH=$(npm root -g) npm run catalogo:capturas -- velhas` (as imagens ficam em `docs/componentes/`).

## Skills dos agentes (Agent skills)

As skills do Matt Pocock, traduzidas para pt-BR, ficam em `.claude/skills/` (veja `.claude/skills/README.md`).
O fluxo do dia a dia: `/grill-with-docs` (interrogatório + glossário) → `/to-spec` → `/to-tickets` → `/implement`.

Todo texto escrito (relatório, commit, issue, documento, texto de tela, briefing) passa pela `unslop`, como o código passa pela `deslop`.

### Rastreador de issues

As issues e specs ficam nas Issues do GitHub (`jmbillard/TEXTAO`). Veja `docs/agents/issue-tracker.md`.

### Rótulos de triagem

Os cinco papéis da triagem em pt-BR (`precisa-triagem`, `precisa-info`, `pronto-para-agente`, `pronto-para-humano`,
`wontfix`). Veja `docs/agents/triage-labels.md`.

### Documentos de domínio

Contexto único: `GLOSSARY.md` e `docs/adr/` na raiz. Veja `docs/agents/domain.md`.
