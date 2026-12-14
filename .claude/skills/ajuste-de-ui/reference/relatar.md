# Relatar: auditar e criticar

Só relatam. Nenhum arquivo do app muda; o relatório sai em `achados.json` + capturas + `relatorio.html` (veja a `SKILL.md`) e vai ao gestor, que o leva ao usuário antes de qualquer ticket. Cada achado leva ID (`F1`, `F2`…), severidade, lugar (arquivo e linha, ou tela, tema, modo e tamanho), o que está errado, por que importa e a correção concreta. Um achado por defeito: sem agrupar para encurtar. Poucos P3: uma cauda longa enterra o que importa. Não dê a mesma nota a tudo.

Severidade: **P0** bloqueia a tarefa; **P1** dificulta muito ou quebra acessibilidade (contraste, teclado, nome); **P2** incômodo com contorno; **P3** acabamento.

Fecha com os pontos positivos (o que está certo e deve ser mantido), os padrões sistêmicos (o mesmo defeito em vários lugares é um achado de sistema, não vários de peça) e os comandos que resolveriam cada achado, só os desta skill. O relatório não pergunta nada ao usuário e não abre issue.

Falso positivo: confirme cada achado automático no contexto antes de relatar. Uma checagem limpa não prova hierarquia nem ritmo.

## auditar

Qualidade técnica medida no código e na tela, não opinião de desenho. Nota de 0 a 4 por dimensão, com o achado que mais pesa em cada uma.

1. **Acessibilidade**: contraste (4,5:1 texto, 3:1 grande); foco visível e ordem do Tab; nome acessível em botão de ícone; campo sem rótulo; semântica (botão é `button`, título em ordem); `prefers-reduced-motion` com alternativa que preserva o estado, não um corte que apaga o retorno; armadilha de teclado.
2. **Desempenho**: animação de propriedade de layout; efeito sem limite (desfoque, filtro, sombra); `will-change` espalhado; re-render sem necessidade; imagem sem tamanho (salto de layout). `docs/desempenho.md` e `docs/medicoes/` têm o que já foi medido.
3. **Tokens e temas**: cor solta fora dos tokens, token errado para o papel, valor que não muda com o tema, quebra no escuro, nos cinco estilos. A base é `tests/regras-de-ui.test.ts` e `tests/ui-excecoes.ts`: separe o que já é exceção conhecida do que é novo.
4. **Telas**: largura fixa que estoura no celular; alvo de toque menor que 44 x 44 px (o mínimo da WCAG AA é 24 x 24, com as exceções de espaçamento e de texto corrido); rolagem horizontal; gesto que falha no toque (arrastar sem `touch-action`, estado preso ao cancelar); texto ampliado que quebra o layout.
5. **Integridade**: as regras do `CLAUDE.md` (unha, check verde, texto-botão sublinhado parado, lupa fora do lugar, rolagem sobre canto arredondado, seletor sem a regra do ícone, peça copiada em vez de opção do catálogo, selo ou etiqueta sem pedido). Roda as checagens de [conferir](conferir.md) e cita o resultado.

Total de 0 a 20 e a faixa: 18 a 20 excelente, 14 a 17 bom, 10 a 13 aceitável, 6 a 9 ruim, até 5 crítico. Comece o relatório pelo veredito de integridade (passa ou falha, com a evidência).

## criticar

Olhar de direção de arte sobre o uso: a pessoa consegue fazer a tarefa e confiar na tela? Veja a tela renderizada antes de opinar ([conferir](conferir.md)); só o código esconde a hierarquia.

- **Especificidade**: o desenho nasce desta ferramenta, ou serviria a qualquer produto? Na ferramenta de trabalho, a resposta certa é a familiaridade merecida; o defeito é a estranheza sem propósito.
- **Hierarquia e agrupamento**: o teste do olho semicerrado mostra o primário, o secundário e os grupos, nessa ordem?
- **Carga cognitiva**: mais de 4 opções visíveis numa decisão, algo que a pessoa precisa lembrar entre telas, navegação escondida, jargão, ruído, o mesmo padrão feito de dois jeitos, uma tarefa que exige duas coisas ao mesmo tempo.
- **Heurísticas**: nota de 0 a 4 em cada uma das dez (estado do sistema visível, linguagem do mundo real, controle e liberdade, consistência e padrões, prevenção de erro, reconhecer em vez de lembrar, eficiência para quem domina, desenho mínimo, recuperar de erro, ajuda). Sem forçar nota onde não se aplica: `n/a` com o motivo, e o total sobre o máximo aplicável. Quase toda interface real fica entre 20 e 32 de 40; um 4 é excelência de fato. Cada nota abaixo de 4 nomeia os achados que a fariam subir.
- **Pessoas**: a Fila e as Produções do dia, de quem faz muito e rápido; a primeira vez de quem entra; quem usa teclado ou leitor de tela; o celular na mão. Percorra a ação principal de cada uma e liste o que quebra, por nome de elemento.
- **Estados**: vazio, carregando, erro, sucesso e permissão, no caminho inteiro.

Termine com 2 a 3 forças, os achados, e perguntas que abram saída ("e se a ação principal fosse mais evidente?"). As perguntas são para o gestor levar ao usuário, não para você fazer.
