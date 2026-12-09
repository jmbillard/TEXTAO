---
name: revisoes-de-prototipo
description: Lista de revisões de uma tela que passou por protótipo (`docs/revisoes/<tela>.md`). Use quando o usuário revisar um protótipo, ao escrever o briefing de implementação dessa tela e ao conferir a entrega dela.
---

# Revisões de protótipo

O usuário revisa a tela no protótipo, e a implementação tem de chegar com todas essas correções. Elas ficam numa **lista de revisões** por tela, em `docs/revisoes/<tela>.md`. A lista é a fonte única: onde ela e a spec discordam, vale a lista. Motivo (pedido do usuário, 09/12/2026): correções feitas no protótipo voltavam a falhar na implementação.

## O que entra na lista

- **Só UI**: o que se vê e o que se faz na tela. Cada item é uma frase objetiva que uma captura confirma ou desmente.
- **A regra de funcionamento fica fora**: ela vai para o `GLOSSARY.md` ou para a spec. Exemplo: em que praça uma sessão fica é regra; a coluna da praça mostrar a contagem sem parênteses é UI.
- **Só o que ficou**: o item que entrou numa rodada e saiu em outra some da lista, sem rastro.
- **Por área ou componente**, com títulos (`## Topo da coluna`, `## Card`, `## Dock`…).
- **Componentes**: toda lista abre com a seção `## Componentes`. A tela usa as peças da vitrine (`docs/componentes.md`) sempre que o propósito é o mesmo. Uma peça que não bate com a vitrine só sobe depois que o usuário aprovar, e ele decide se o componente existente muda ou se ganha uma variação nova. Quando ele decidir, registre a decisão de cada peça como item dessa seção.

## Passos

### 1. Durante o protótipo

A cada revisão do usuário, atualize a lista no mesmo dia, commit e push. Quando ele mudar de ideia, troque o item em vez de acrescentar outro. Na entrega de cada rodada, o agente do protótipo lista as peças de `prototipos/<nome>/novas/`, cada uma com o componente da vitrine que ela lembra e no que difere, e o gestor leva essa lista ao usuário.

Feito quando: cada nota da rodada virou um item na lista ou uma linha no glossário ou na spec, e nenhum item contradiz a última palavra do usuário.

### 2. Ao fechar o protótipo

Ponha no topo da spec da tela (a issue-mãe) o aviso que aponta para a lista e diz que ela vale onde as duas discordam. Confira que toda peça nova da seção Componentes tem a decisão do usuário.

Feito quando: a spec aponta para a lista, e nenhuma peça nova está sem decisão.

### 3. No briefing da implementação

A lista vai **inteira** no briefing de cada ticket da tela, junto com as decisões sobre as peças. O agente marca cada item antes de subir e diz, no relatório, qual captura prova cada um.

Feito quando: o briefing traz a lista completa e pede as capturas que cobrem todos os itens (claro e escuro; computador e celular quando o item vale nos dois).

### 4. Na conferência da entrega

O gestor confere a lista item por item, pelas capturas. O item que voltou a falhar volta para o agente com o número da linha. A peça que difere da vitrine e não foi aprovada também volta.

Feito quando: todo item da lista tem uma captura que o confirma.
