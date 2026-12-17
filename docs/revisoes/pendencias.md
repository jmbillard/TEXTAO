# Revisões do protótipo: as Pendências

Esta é a lista de revisões de UI das Pendências, tirada do protótipo `revisao`. Ela confere só o que se vê e o que se
faz na tela. Onde ela e a spec discordam, vale a lista.

## Decisões do usuário (17/12/2026)

- [x] Primeiro o básico. A lista tem um item por Produção, com o seletor ao lado. Escolheu, gravou. O que for além disso
  entra depois, em cima do básico aprovado.
- [x] A sugestão só vai até onde é certa. Os nomes, as keys e as pastas de hoje são falhos, então o palpite inteiro
  sai errado (os palpites de pasta de ESPORTES eram todos de futebol, que tem pasta própria dentro de esporte, e nenhum
  servia). Num caminho, a sugestão para na pasta da categoria (`…\ESPORTES\`), e em seguida vem um "?" pequeno, que
  mostra que o caminho está incompleto e precisa ser completado.
- [x] A sugestão incompleta não se aceita com um clique. O check só aparece depois que a pessoa completa. Quem vê um
  caminho que parece certo clica, e a tela o levou ao erro. A tela deve levar a pessoa a organizar e pôr o caminho certo.
- [x] Onde não há uma parte certa, não há sugestão. Nas Produções, o seletor de atração vem sem palpite. A sugestão que
  o seletor do card já mostra por conta própria fica como no card.
- [x] Agrupar é escolha de quem usa. A tela não junta itens sozinha. No futuro, a pessoa poderá marcar vários itens, e
  só então eles se condensam num bloco para resolver juntos. Isso não entra agora.

- [x] O mesmo dado aparece uma vez só por vista. Quando ele se repete, fica o que está no lugar onde a pessoa age. O
  cabeçalho não tem o andamento "0 de N em dia" nem a barra: a contagem fica na bolinha da aba.

## Componentes

- [x] A atração da Produção usa o seletor de atração do card aberto (`SeletorDeAtracao`), com o mesmo botão que o abre
  no card ("ligar uma atração").
- [ ] O card aberto não tem seletor de redator. No protótipo, o redator usa o mesmo botão e as peças do balão do card
  (`SeletorFlutuante` com o `MenuLigar`). Falta a decisão do usuário sobre essa peça.
- [x] O ícone da aba Produções é o que o app já usa para Produções no seletor de área (`colunas`).

## Aba Atrações

- [x] A ficha da atração mostra só o que a linha não mostra: sem a categoria, que já vem ao lado do nome, e sem as
  propriedades que faltam, que já são os campos da linha.

- [ ] Os caminhos seguem as decisões das sugestões acima. Isso entra na rodada seguinte, depois da aprovação das
  Produções.

## Topo

- [x] O cabeçalho tem o título e a frase de quem vê. A contagem de cada lista aparece só na bolinha da aba.

## Aba Produções

- [x] Os filtros de cima continuam: o dropdown de praça, "sem atração" e "sem redator".
- [x] Cada item mostra a claquete, a praça, a entrega e um "Abrir no Trello" discreto. Ao lado, o seletor do que falta.
  Com "sem atração", o seletor é o de atração. Com "sem redator", o de redator.
- [x] O item resolvido sai da lista, e os vizinhos deslizam.
- [x] A aba não tem grupo por key, "Ligar as N", "Cadastrar…" fora do seletor, "não precisa", palpite, check de aceitar,
  ficha que abre, "Também: está num caso de Duplicadas", seleção de vários, conferência em lote nem painel de contexto.
- [x] Uma camada só: a lista em `--papel` sobre a `--mesa`, com os itens separados por fio. Nenhum fundo dentro de outro.

## Aba Duplicadas

- [x] Na linha do caso firme vem só "sairia o card tal". O motivo aparece uma vez, no caso aberto.
- [x] O caso aberto não repete a praça, a certeza nem "caso N de M". No computador, o painel ao lado leva só o título.
- [x] O card só mostra a claquete quando ela difere do título do caso ou da claquete dos outros cards.

## Aba Resolvidos

- [x] A frase de cima diz quantos registros foram mexidos. O número de passos fica só na bolinha da aba.
