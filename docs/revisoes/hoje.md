# Revisões do protótipo: tela Hoje

Esta é a checklist de UI da tela Hoje, tirada da revisão do protótipo `hoje-repaginado` (arranjo 1, "Linha de cabeças", #561). Ela confere só o que se vê e o que se faz na tela. As regras de funcionamento ficam no `GLOSSARY.md` (Hoje, Demandas, Chegou, Sua semana) e nas specs.

A checklist vai inteira no briefing de cada ticket da tela. O agente marca cada item antes de subir, e o gestor confere cada um pelas capturas. Por enquanto ela vale para a vista do designer; as outras vistas (editor, redator, produtor do design, produtor da edição, administrador) continuam na mesa de blocos.

## Componentes

- [ ] A tela usa os componentes da vitrine (`docs/componentes.md`) sempre que o propósito é o mesmo.
- [ ] Toda peça que não bate com a vitrine foi aprovada pelo usuário antes de subir.
- [ ] Decisões sobre as peças do protótipo (#561):
  - **Peças novas, no catálogo:** o `GrupoDoHoje` (junta o título com a letra, o grupo só para saber e a caixa do protótipo), o `ArranjoDoHoje`, a `GradeDeCards`, a `LinhaParaSaber` e a `DataDaSuaSemana` com a `SuaSemana`.
  - **Variações de peças que existem:** o aviso numa linha é o `AvisoNoHoje` com `curto`; o card das Demandas é o `CardDaTela` na forma `leve`, com a praça e a marca "mudou".
  - **Saem da vista do designer:** o `BlocoDoHoje` dos Meus cards, do Chegou, dos Avisos e da Fila, e o `BlocoDaMinhaEscala` (continuam nas outras vistas).

## Cabeça

- [ ] A data do título é um texto-botão: "sexta, 4 de dezembro · 14h–23h" e a setinha. Sem escala, a data aparece sem o turno e sem a setinha, e não abre.
- [ ] A cabeça não mostra o resumo ("3 cards seus · 1 com prazo hoje").

## Sua semana

- [ ] A data abre e fecha os 7 dias a partir de hoje, hoje em destaque, com a folga e o plantão escritos, e o "Escala da equipe" no fim, que abre a escala da equipe por cima do Hoje.
- [ ] Abrindo, os dias deslizam do lugar de hoje até a sua coluna, nos tokens, sem quique; fechando, voltam. Com o movimento reduzido, troca direto.
- [ ] No celular (390 px), os 7 dias cabem sem rolar de lado, com o plantão no fundo tingido.

## Linha de cabeças

- [ ] As Demandas ficam em cima: os seus cards como o card leve das Produções, com a praça, numa grade direto no fundo, com o título e a setinha de recolher.
- [ ] O Chegou fica embaixo das Demandas: a lista dentro da caixa (com o Produzir), o título fora dela, com a setinha de recolher.
- [ ] O card das Demandas não tem o Entregar; marcar as artes, copiar a saída e entregar ficam no card aberto.
- [ ] O Produzir leva o card do Chegou para as Demandas: a vaga dele fecha no Chegou e abre nas Demandas, acima, e os vizinhos deslizam.
- [ ] À direita, sem caixa: os Avisos (cada um numa linha, cortado no fim, com o ×) e a Fila (uma linha, com o Revisar, só para quem revisa).
- [ ] Os quatro títulos na mesma letra, com a contagem no texto ("Chegou · 2"), na mesma altura, com o mesmo intervalo entre os grupos e o mesmo recuo por dentro.
- [ ] Abaixo de 900 px, uma coluna só: Demandas, Chegou, Avisos, Fila. Nada rola para o lado a 390 px.

## Decisões

- Demandas em cima, Chegou embaixo (pedido do usuário em 11/12/2026). A coluna da direita não muda.
