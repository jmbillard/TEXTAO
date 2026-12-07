---
name: revisao-termonuclear-qualidade
description: Revisão rígida de qualidade e manutenção do diff de uma entrega (abstração, arquivo que cresce, espaguete, camada errada). Só aponta, não muda código. Use quando o usuário pedir revisão termonuclear de qualidade ou uma auditoria dura de manutenção.
disable-model-invocation: true
---

# Revisão termonuclear de qualidade

Adaptada da skill `thermo-nuclear-code-quality-review` do Cursor (`cursor/plugins`, `thermos/skills/thermo-nuclear-code-quality-review`), licença MIT: o crédito é do Cursor, a adaptação é nossa.

Uma revisão muito rígida de implementação, manutenção, abstração e saúde do código. Ela pede **ambição estrutural**: além de achar limpezas locais, procure a **jogada de judô** (_code judo_), a reestruturação que mantém o comportamento e deixa a implementação drasticamente mais simples, menor e mais direta.

## Só revisão

Esta skill **aponta e não muda código**. Cada achado é uma sugestão com arquivo, linha e evidência, para o gestor levar ao usuário. Nada vira ticket nem refatoração sem a aprovação do usuário.

## O alvo

O **diff da entrega**: só os commits do trabalho, desde o ponto de partida que o pedido deu (`git diff <partida>..HEAD`). Fica fora o que veio antes da partida e o código que a entrega não tocou. A branch inteira contra a `main` só entra quando o usuário pedir uma rodada geral, e só no caminho que ele indicar.

## O ponto de partida

> Faça uma auditoria profunda de qualidade do diff da entrega. Repense como estruturar e implementar as mudanças para melhorar de verdade a qualidade, sem mudar o comportamento. Melhore abstrações e modularidade, reduza espaguete, ganhe concisão e legibilidade. Seja ambicioso: se há um caminho claro que reestrutura parte do código, aponte. Seja rigoroso ao extremo: meça duas vezes, corte uma.

## As regras

0. **Ambição estrutural.**
   - "Poderia ficar um pouco mais limpo" não basta.
   - Procure o reenquadramento em que ramos, helpers, modos, condicionais ou camadas inteiras somem.
   - Prefira a solução que parece inevitável depois de pronta: a que usa melhor a arquitetura que já existe.
   - Se há caminho para apagar complexidade em vez de rearrumá-la, defenda esse caminho.

1. **O arquivo que cresce.** Muitos arquivos já passam de 1.000 linhas (`servidor/app.mjs` passa de 9.000; `TelaEditor`, `Producoes`, `ProducaoAberta` e `Biblioteca` passam de 1.600). Mexer num arquivo grande não é problema. O que barra a entrega:
   - **fazer crescer** um arquivo que já passa de 1.000 linhas sem extrair nada (conte o saldo de linhas do arquivo no diff);
   - levar um arquivo de menos de 1.000 linhas para cima disso.

   Nos dois casos, pergunte o que sai para um módulo, um subcomponente ou um helper antes. Só se dispensa com um motivo estrutural forte e o arquivo ainda claramente organizado.

2. **Nada de espaguete crescendo.** Desconfie de condicional avulsa, caso especial espalhado e ramo pontual enfiado em fluxo que não é dele. "Ifs estranhos em lugares aleatórios" é problema de desenho, não de estilo. Prefira empurrar a lógica para uma abstração, um helper, uma máquina de estados ou um módulo próprio.

3. **Limpar o desenho, não só aceitar o que funciona.** Se o comportamento fica igual e a estrutura melhora muito, defenda a versão limpa. Prefira o que remove peças a o que espalha a mesma complexidade.

4. **Código direto e sem mágica.** Código frágil, ad hoc ou "mágico" é problema de qualidade. Desconfie de mecanismo genérico que esconde suposição simples sobre o formato dos dados. Aponte invólucro (_wrapper_) fino, identidade e passa-adiante que só acrescentam indireção.

5. **Tipos e fronteiras limpos.** Questione opcionalidade à toa, `unknown`, `any` e cast em excesso quando uma fronteira de tipo clara existiria. Prefira modelo tipado explícito ou contrato compartilhado a objeto ad hoc. Se um fallback silencioso encobre uma invariante obscura, pergunte se a fronteira não deveria ficar explícita.

6. **A lógica na camada canônica, com o que já existe.**
   - Lógica de uma funcionalidade vazando para caminho compartilhado, ou detalhe de implementação vazando pela API.
   - Helper sob medida onde o código já tem o canônico (`src/modelo`, `src/ui`, o `servidor/`).
   - **O catálogo `docs/componentes.md`:** peça reaproveitada com o mesmo propósito usa a mesma peça; a variação vira **opção**, nunca cópia. Peça nova em `src/ui` sem linha no catálogo também entra aqui.
   - As **regras de UI do `CLAUDE.md`** (nada de unha, check verde, cor solta fora dos tokens, texto-botão sublinhado parado, seletor com ícone) valem como padrão do projeto. A `tests/regras-de-ui.test.ts` pega parte; aponte o que a checagem não pega.
   - **O glossário `GLOSSARY.md`:** nome novo no código ou na tela que contradiz o glossário.

7. **Orquestração sequencial e atualização não atômica.** Trabalho independente serializado sem motivo: pergunte se roda em paralelo. Atualizações relacionadas que podem deixar o estado pela metade: peça uma estrutura mais atômica. Sem microotimização; só a complexidade evitável que deixa a implementação frágil.

## O que fica (estilo da casa)

- O comentário que cita issue, ADR ou decisão do usuário (`/* #508: … */`, "decisão do usuário, 04/12/2026") e o que explica o porquê de uma regra: não é lixo, não se aponta.
- As mensagens que a pessoa vê na tela.
- O estilo de módulo do servidor (`.mjs`) e o que está em `tests/ui-excecoes.ts` com motivo.
- Lixo de IA (comentário que repete o código, defesa sem motivo, `any` para calar o tipo) é da skill `deslop`; aqui só entra se for estrutural.

## Perguntas de cada mudança

- Há uma jogada de judô que a deixaria drasticamente mais simples?
- Dá para reenquadrar e precisar de menos conceitos, ramos ou camadas?
- Melhora ou piora a arquitetura local? Um módulo coeso ficou mais acoplado, mais cheio de estado ou mais difícil de ler?
- O diff acrescentou ramificação onde devia existir uma abstração? Há condicionais repetidas que sinalizam um modelo ou helper ausente?
- A lógica mora no arquivo e na camada certos? A abstração se paga, ou é só um invólucro?
- O diff trouxe cast, opcionalidade ou objeto ad hoc que escondem a invariante real?
- Um arquivo passou do limite saudável, na regra 1?

## O que apontar com força

- Implementação complicada onde um reenquadramento apagaria categorias inteiras de complexidade.
- Refatoração que muda código de lugar sem reduzir os conceitos que o leitor carrega.
- A regra 1 violada.
- Condicional nova pregada em caminho que não é dela; booleano avulso, modo anulável ou flag que complica o fluxo.
- Lógica de funcionalidade em módulo de uso geral; "mágica" genérica; invólucro que não simplifica.
- Cast, `any`, `unknown` ou parâmetro opcional que embaça o contrato.
- Lógica copiada em vez de extraída; peça de UI copiada em vez de opção.
- Tratamento de caso de borda no meio de uma função já cheia; ramo "temporário" que vira dívida.
- Helper sob medida onde há o canônico; lógica na camada errada.
- Fluxo assíncrono sequencial sem necessidade; atualização parcial menos atômica que o necessário.

## Remédios preferidos

- Apagar uma camada de indireção em vez de poli-la.
- Reenquadrar o modelo de estado para os condicionais sumirem, em vez de centralizá-los.
- Mudar a fronteira de dono para a funcionalidade virar extensão natural de uma abstração existente.
- Transformar caso especial em fluxo padrão com menos exceções.
- Extrair helper ou função pura; dividir arquivo grande em módulos focados; separar orquestração de regra de negócio.
- Trocar cadeia de condições por modelo tipado ou despachante explícito.
- Juntar ramos duplicados; reaproveitar o helper canônico; virar a cópia de peça em opção da peça.
- Paralelizar o independente quando isso também simplifica; estruturar a atualização de forma atômica.

"Talvez renomear isto" não serve quando o problema é estrutural. Uma versão mais limpa da mesma ideia bagunçada também não, se há caminho plausível para uma ideia muito mais simples.

## O tom

Direto, sério e exigente, sem ser grosseiro. Não suavize problema grande de manutenção em sugestão tímida. Se o código deixa a base mais bagunçada, diga; se a entrega perdeu uma simplificação dramática, diga também.

Frases boas (adapte ao caso):

- "isto leva o arquivo para além de 1.000 linhas. dá para decompor antes?"
- "isto acrescenta mais um caso especial num fluxo já cheio. dá para pôr atrás de uma abstração própria?"
- "funciona, mas deixa o código em volta mais espaguete. vamos manter o comportamento e reestruturar."
- "isto parece lógica de funcionalidade vazando para um caminho compartilhado. dá para isolar?"
- "esta cópia da peça devia ser uma opção da peça do catálogo."
- "acho que há uma jogada de judô aqui que simplifica muito: se reenquadrarmos, estes ramos somem."
- "esta refatoração muda a complexidade de lugar, mas não a apaga. dá para simplificar o modelo?"

## A saída

Para o gestor levar ao usuário. Cada achado traz **arquivo:linha**, a **evidência** (o trecho ou a conta de linhas do arquivo antes e depois) e a **sugestão**, em português. Nenhum vira ticket nem mudança sem a aprovação do usuário.

Ordem de prioridade:

1. Regressões estruturais de qualidade.
2. Simplificação dramática perdida (a jogada de judô).
3. Aumento de espaguete e de ramificação.
4. Problemas de fronteira, abstração e contrato de tipos.
5. Tamanho de arquivo e decomposição.
6. Modularidade, abstração e reaproveitamento do catálogo.
7. Legibilidade e manutenção.

Poucos comentários de alta convicção valem mais que uma lista longa de miudezas; não afogue o estrutural em nit.

## O critério de aprovação

Não aprove só porque o comportamento parece certo. Aprova quando o diff não tem:

- regressão estrutural clara, nem simplificação dramática óbvia que ficou de fora;
- arquivo que cresceu ou cruzou 1.000 linhas sem extrair nada;
- espaguete novo por ramificação de caso especial;
- abstração mágica ou invólucro, cast ou opcionalidade que escondem o desenho;
- vazamento de camada, duplicação de helper canônico ou cópia de peça do catálogo.

Cada um desses é bloqueio presumido, salvo justificativa clara do autor. Se nenhum se aplica, diga que aprova; se algum se aplica, deixe o achado explícito e acionável.

**Pronto quando:** cada arquivo do diff foi lido nos trechos tocados, cada achado tem arquivo, linha e evidência, e o relatório diz de que ponto de partida o diff foi tirado.
