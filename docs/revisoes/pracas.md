# Revisões do protótipo: as praças editáveis

Esta é a checklist de UI das praças editáveis na Configuração (issue #560), tirada da alternativa A do protótipo
`pracas-editaveis`, que o usuário aprovou. Ela confere só o que se vê e o que se faz. As regras ficam no verbete
**Praça** do `GLOSSARY.md`.

## Decisões do usuário

- [x] Entra a alternativa A: o nome, o ícone e as letras se editam no editor que abre embaixo da linha da praça, numa
  linha em cima da regra. A alternativa B (o nome e as letras na própria linha) não entra.
- [x] As duas letras são um campo à parte. A sigla continua sendo a chave e não muda em lugar nenhum (Trello, n8n,
  banco, pessoas e preferências). Cada praça do JSON `PRACAS` ganha `letras` e `icone`; o `nome` passa a ser editável.
- [x] As letras e o ícone de fábrica: G5 (tela), FI (filme), VT (câmera), RJ (pino), SP (pino), IN (megafone). O JSON
  salvo sem os campos novos ganha as letras e o ícone de fábrica pela sigla (ou as duas primeiras letras da sigla e o
  pino). Nenhuma migração de dados.
- [x] A praça internacional vem só do campo Praça do card no Trello: a regra "pelo campo do card". A claquete que
  termina em INTER ou INTERNACIONAL não decide mais nada. O card sem o campo preenchido fica na praça padrão.
- [x] A IN (ou a INTER) já salva com a regra pela claquete ("termina em" ou "começa com") é lida "pelo campo do card".
  O que está guardado não muda; ao salvar de novo, já sai certo. As palavras da regra antiga passam ao "também lida
  como".
- [x] A praça "pelo campo do card" não pode ser a padrão: o editor dela não tem o "tornar padrão", e a padrão não
  oferece "pelo campo do card". Se um JSON antigo marcou essa praça como padrão, a padrão volta à de fábrica (G5).
- [x] No "o que muda", o ícone aparece desenhado (o de antes → o de depois), com o nome no `title` e no `aria-label`.

## Linha da praça

- [x] O quadrado da praça mostra o ícone e as letras (o `SeloDaPraca`), no lugar da sigla.
- [x] O nome da praça vem antes da regra; no computador, o clique nele abre o editor.
- [x] O exemplo da claquete termina nas letras ("FESTA 3/11 + FILMES → FI").
- [x] A praça "pelo campo do card" mostra o logo do Trello e "a praça do campo Praça do card no Trello", sem o
  "também" e sem o exemplo.
- [x] As exceções dizem a praça pelas letras ("G5 usa as listas do RJ").

## Editor

- [x] O editor abre e fecha na `Dobra`, e o fundo da linha aberta muda devagar; com o movimento reduzido, troca direto.
- [x] Na linha de cima: o nome, o ícone, as letras no card e o "no card", que mostra o selo como fica no card leve.
- [x] O ícone é a pílula `escolha-no-balao` (a `EscolhaNoBalao` com `grade`), que abre o `BalaoDeEscolha` com a grade
  dos ícones. O escolhido fica no fundo levemente tingido, sem check, com o nome no `title`.
- [x] O campo das letras aceita só duas, em maiúsculas, e avisa embaixo: "são duas letras" ou "Rio já usa RJ". A
  conferência recusa as letras repetidas.
- [x] A escolha da regra ganha "pelo campo do card" na praça do Trello (a sem opção no Trello segue com "tem a
  etiqueta"); escolhida, o campo das palavras dá lugar à explicação.
- [x] A praça nova ganha o campo das letras, que segue a sigla até ser mexido.
- [x] No celular, a tela continua só de consulta: sem editor.

## Onde o selo aparece

- [x] O card leve das Produções (`prod-leve-sigla`), a linha da praça do card resumido e do card aberto (`cu-praca`)
  e o quadrado da praça na Configuração.
- [x] Os títulos dos blocos das Produções e a Dock mostram as letras no lugar da sigla (a Dock com o pino de sempre).
- [x] O `SeletorDePraca` ficou como estava (mostra a sigla).
- [x] O editor da praça IN (INTER) não oferece "termina em", "começa com" nem "sem regra": a regra é o texto fixo "pelo campo do card" (a mesma regra do `pracaSalva`, `soPeloCampo`). Pedido do usuário em 11/12/2026.

## Pedido do usuário em 12/12/2026

- [x] O filtro das praças das Produções mostra as letras do selo (VT), não o nome (VTs). A fonte é a mesma do selo do
  card (`pracaNoFiltro`, que usa o `seloDaPraca`).
- [x] A escolha Letras · Ícone (o `SeletorComIcones`, "No filtro das Produções") é de cada praça, no editor dela, junto
  do nome, do ícone e das letras; vale também na praça nova. Não há mais a linha global no fim da lista (correção do
  usuário em 15/12/2026: o aprovado é a Filmes com o ícone de filme no lugar das letras FI, e as outras com as letras).
  Fica no campo `noFiltro` da praça (dentro da `PRACAS`), com a linha "VTS: no filtro das Produções" no "o que muda" e
  no Histórico. Com o ícone, "Praça VTs (VT)" vai no `title` e no `aria-label`. Padrão: as letras; a Filmes de fábrica
  nasce com o ícone. Migração: a `PRACAS_NO_FILTRO` de antes (global) é lida e vale como `noFiltro` de toda praça salva
  sem a escolha dela (quem tinha o ícone passa a ter o ícone em todas); ao salvar a seção Praças, a chave antiga sai.
  No celular, sem o editor, não há a escolha.
- [x] Antes, a Filmes era a única com ícone (o filme vinha escrito no código das Produções). Agora, de fábrica, ela
  mostra o ícone de filme e as outras as letras; cada praça pode trocar (a SP e o RJ, os dois com o pino de fábrica, só
  se distinguem pela dica).
- [x] As palavras da regra e o "também lida como" viram chips (os `Chips`): "VT" e "RIO VT" são dois. O Enter, a
  vírgula e sair do campo criam o chip; o × e o Backspace no campo vazio tiram; colar com vírgulas cria vários. O
  salvo já era uma lista (o JSON `PRACAS`), e cada item vira um chip: nada a migrar. O campo de texto de antes juntava a
  lista com espaços e, ao mexer, separava "RIO VT" em duas palavras; isso acabou.
- [x] A regra (termina em, começa com, tem a etiqueta ou pelo campo do card, sem regra) é um balão de escolha
  (`EscolhaNoBalao`), também na praça nova. Na padrão, "pelo campo do card" fica desligado, com a nota "não na padrão".
  A IN continua com o texto fixo "pelo campo do card".
- [x] No "o que muda" e no Histórico, o antes vazio mostra só o "—" apagado, sem o risco solto no meio da linha.
