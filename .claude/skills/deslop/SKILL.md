---
name: deslop
description: Tira do diff da própria entrega o lixo de código gerado por IA (comentário que repete o código, defesa sem motivo, cast para any, aninhamento fundo). Use antes de subir, em todo trabalho que muda código, ou quando o usuário pedir para "limpar" ou "deslopar".
---

# Tirar o lixo de IA

Adaptada da skill `deslop` do Cursor (`cursor/plugins`, `cursor-team-kit/skills/deslop`), licença MIT: o crédito é do Cursor, a adaptação é nossa.

O alvo é o **diff da sua entrega**: só os commits do próprio trabalho, desde o ponto de partida que o briefing deu (`git diff <partida>..HEAD`). Esta branch acumula uma rodada inteira; o que veio antes da partida fica como está.

## O que sai

- Comentário que só repete o código, o que narra a sessão e o de "agora/antes eu mudei…".
- `try/catch` e checagem defensiva em caminho confiável, que engolem erro sem motivo.
- Cast para `any` só para calar o tipo.
- Aninhamento fundo que um retorno antecipado achata.
- Qualquer padrão que destoa do arquivo e do código em volta.

## O que fica

- Comentário no estilo da casa: o que cita issue, ADR ou decisão do usuário (`/* #508: … */`, "decisão do usuário, 04/12/2026") e o que explica o porquê de uma regra.
- `try/catch` que mostra o erro à pessoa ("Não deu para…") ou que protege o servidor de um conector fora do ar.
- Mensagens que a pessoa vê na tela.
- `tests/ui-excecoes.ts`, as checagens das regras de UI e os e2e já existentes: não mexa.
- O estilo de módulo do servidor (`.mjs`): não reescreva.

## Guarda

- O comportamento fica igual, salvo bug claro.
- Edição mínima e focada, nunca reescrita larga.

**Pronto quando:** `npx tsc --noEmit -p .`, `npx vitest run` e os e2e que a entrega rodou passam como passavam antes da limpeza, e o diff da entrega não tem mais nada da lista "O que sai".

## Resumo

Uma a três frases, no relatório da entrega: o que a skill tirou.
