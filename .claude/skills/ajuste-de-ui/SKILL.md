---
name: ajuste-de-ui
description: Avalia e refina a UI da ferramenta (auditar, criticar, acabamento, robustez, telas, textos, layout, simplificar, acalmar) sem mudar o visual, os textos e o comportamento fora do escopo pedido. Só roda quando o usuário pedir um ajuste ou uma avaliação de UI.
disable-model-invocation: true
argument-hint: "[auditar | criticar | acabamento | robustez | telas | textos | layout | simplificar | acalmar] [alvo]"
---

# Ajuste de UI

Adaptada da skill `impeccable` (`pbakaus/impeccable`, licença Apache 2.0, copyright do autor no `LICENSE` da fonte): o crédito é do autor. **Modificada por nós**: tradução para pt-BR, só o modo de ferramenta de trabalho (a fonte chama de "Operate"), comandos condensados e as regras de UI do PROMeiro no lugar das da fonte. O programa baixado, os modos de página de venda e de leitura e o que é só da fonte foram retirados. A `NOTICE.md` da fonte só cobre material que não entrou aqui, então não há texto a acrescentar. Mantenha este bloco ao editar.

O PROMeiro é uma ferramenta de trabalho: a pessoa está numa tarefa e a tela some dentro dela. O padrão é a **familiaridade merecida**: quem usa confia na hora, sem parar em cada peça estranha. Estranheza sem propósito (botão enfeitado, controle fora do padrão, movimento decorativo, afordância inventada para tarefa comum) é o defeito a achar.

## Onde valem as regras

Onde esta skill e as regras do PROMeiro divergirem, valem as do PROMeiro. As fontes de verdade, que você lê no repositório e não copia:

- **Regras de UI**: a seção "Regras de UI" do `CLAUDE.md` (unha, catálogo, texto-botão, check verde, lupa do topo, nada vaza, seletor com ícone, protótipo, "Nem todo conceito ganha etiqueta").
- **Peças**: `docs/componentes.md` (o catálogo) e `src/ui/`.
- **Tokens**: `src/estilos.css` e `src/estilosVisuais.css` (cinco temas, claro e escuro).
- **Checagens**: `tests/regras-de-ui.test.ts`, `tests/ui-excecoes.ts` e os e2e (`npm run e2e:*`).

Regras da casa para este trabalho: nenhuma peça nova fora do catálogo; nenhum selo nem etiqueta novo sem pedido; a variação de uma peça vira opção dela, nunca cópia.

## Comandos

| Comando | Faz | Muda código? | Referência |
|---|---|---|---|
| `auditar [alvo]` | Qualidade técnica medida: acessibilidade, desempenho, tokens e temas, telas | Não, só relata | [relatar](reference/relatar.md) |
| `criticar [alvo]` | Crítica de UX: hierarquia, carga cognitiva, heurísticas, estados, textos | Não, só relata | [relatar](reference/relatar.md) |
| `acabamento [alvo]` | Última passada: o que destoa do sistema e dos vizinhos | Só se pedido | [refinar](reference/refinar.md) |
| `robustez [alvo]` | Texto longo, vazio, erro, muitos itens, teclado e leitor de tela | Só se pedido | [refinar](reference/refinar.md) |
| `telas [alvo]` | Computador e celular (o `adapt` da fonte) | Só se pedido | [refinar](reference/refinar.md) |
| `textos [alvo]` | Rótulos, erros, vazios e ajudas (o `clarify` da fonte) | Só se pedido | [refinar](reference/refinar.md) |
| `layout [alvo]` | Agrupamento, ritmo, hierarquia e densidade | Só se pedido | [refinar](reference/refinar.md) |
| `simplificar [alvo]` | Tirar o que não ajuda (o `distill` da fonte) | Só se pedido | [refinar](reference/refinar.md) |
| `acalmar [alvo]` | Menos peso, cor e movimento (o `quieter` da fonte) | Só se pedido | [refinar](reference/refinar.md) |

Sem comando, pergunte qual serve; nunca rode um por conta própria. Carregue só a referência do comando pedido.

## Duas famílias, duas regras

**Relatar** (`auditar`, `criticar`): só relatam, nunca corrigem. Os achados voltam ao gestor, que os leva ao usuário antes de qualquer ticket. Nada vira issue, correção nem código aplicado sem a aprovação do usuário.

A saída é sempre a mesma, nunca um `achados.md`: o `achados.json`, as capturas (Playwright, `deviceScaleFactor` 2) e o `relatorio.html` gerado por `node .claude/skills/ajuste-de-ui/relatorio/montar.mjs achados.json --capturas <pasta> --saida <pasta>`. O formato do JSON está em [`relatorio/achados.exemplo.json`](relatorio/achados.exemplo.json): `{tela, modo, data, base, itens:[{id, tipo:"bug"|"sugestao", gravidade:"alta"|"media"|"baixa", titulo, onde, oque, regra, sugestao, capturas:[arquivo]}], aParte?, naoRodou?}`. O `montar.mjs` escreve o `relatorio.html`, copia as capturas para `img/` e grava o `arquivos.json`, o mapa `files` do Artifact. O visual é o neutro da moldura de protótipo; não o refaça à mão.

Quem publica é o gestor: Artifact com `capabilities: {db: {}}`, o `relatorio.html` como página e o `arquivos.json` em `files`. Em cada achado o usuário escolhe Ignorar, Seguir a sugestão ou Outra opção (nota obrigatória), e a página guarda na coleção `escolhas`, um documento por id, `{opcao, nota, quando}`. O gestor lê de volta com `ArtifactData` (`list` em `escolhas`) e só então age. Comentário no artifact pode não chegar à sessão: o usuário avisa pelo chat. Só dados fictícios no repositório; o relatório real fica fora dele.

**Refinar** (os outros sete): só quando o usuário pedir, só dentro do escopo pedido. Preserve o visual, os textos e o comportamento atuais: refinar é cirurgia, não redesenho. Se o conceito estiver errado, diga isso no relatório e pare; não troque o visual por baixo do nome de acabamento. Dúvida de escopo ou de texto factual vai para o gestor, não para o usuário.

## Antes de editar qualquer UI

1. Leia as regras do `CLAUDE.md`, a linha da peça no catálogo e os tokens que ela usa. Peça existente é reaproveitada com o mesmo comportamento; precisa de variação, vira opção.
2. Veja a tela como ela é hoje, em claro e escuro, no computador e no celular ([conferir](reference/conferir.md)). O que você não viu renderizado não foi avaliado.
3. Leia o [piso](reference/piso.md) antes de mexer, até numa mudança pequena.

## Pronto quando

- **Relatar**: cada achado tem arquivo, linha, severidade (P0 e P1 viram `alta` no JSON, P2 `media`, P3 `baixa`; P0 bloqueia a tarefa, P1 dificulta muito ou quebra acessibilidade, P2 incômodo com contorno, P3 acabamento), por que importa e o comando que o resolveria; os pontos positivos também entram; a captura ou o teste que sustenta cada achado está citado; o `relatorio.html` foi gerado e conferido com a captura dele (claro e escuro, 1440 e 400 px).
- **Refinar**: o diff fica dentro do escopo pedido; `npx vitest run tests/regras-de-ui.test.ts` passa; os e2e da área passam como antes; as capturas de antes e depois (claro e escuro, computador e celular) mostram só a mudança pedida; a captura da peça mudada no catálogo foi regenerada no mesmo commit (`npm run catalogo:capturas`).

O relatório da entrega diz o que ficou de fora de propósito.
