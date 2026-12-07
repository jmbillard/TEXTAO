# O piso da UI de ferramenta

Leia antes de editar. É o que a fonte chama de "craft floor" e "Operate", sem o que é de página de venda. A regra do PROMeiro vence qualquer linha daqui.

## Conferir no renderizado

Tudo numa mesma captura em lote ([conferir](conferir.md)), não em idas separadas:

- **Contraste**: texto e placeholder 4,5:1, texto grande 3:1, nos cinco temas, claro e escuro (`tests/contraste-dos-tokens.test.ts` guarda os tokens). Texto sobre fundo colorido leva o tom do fundo, nunca cinza.
- **Espaço**: grupos juntos, separação generosa, mais espaço acima do título que abaixo. Leia os valores calculados.
- **Texto**: linha de prosa em 65 a 75 caracteres; dado e tabela podem ser mais densos. Escala fixa em rem, sem fluida: a ferramenta é vista sempre no mesmo tamanho. Passos de 1,125 a 1,2. A mono é só claquete, caminho e código; o número do app segue o catálogo (Inter 600 tabular).
- **Estados**: toda peça interativa tem repouso, hover, foco, ativo, desligado, carregando e erro. Some o vazio e o conteúdo real longo. Carregando é esqueleto, não roda no meio do conteúdo; vazio ensina o que fazer, não diz "nada aqui".
- **Teclado**: foco sempre à vista (o contorno do `:focus-visible`), ordem do Tab igual à da tela, nome acessível em todo botão só de ícone.
- **Movimento**: só para estado (mudança, retorno, carga, revelação). Use os tokens `--rapido` e `--medio` e a curva `--suave`; respeite `semMovimento()`. Sem entrada orquestrada de página.
- **Camadas**: menu, balão e lista que abre escapam do contêiner (nada absoluto dentro de um `overflow` que corta). Modal só quando a tarefa pede interrupção; o padrão é inline.
- **Textos**: a língua do produto; o controle diz a ação, o erro diz o problema e a saída.
- **Cobertura**: tudo que o pedido citou está presente e se acha em segundos.

## Recusar

Padrões de caminho fácil. Achou, reescreva o elemento; não suavize.

- Cartões iguais de ícone, título e texto como estrutura da página; cartão dentro de cartão, sempre errado.
- Número grande com rótulo pequeno e estatísticas de apoio como modelo de painel.
- Rótulo pequeno acima de título (kicker) e numeração de seção sem sequência que informe.
- Texto em degradê; vidro e desfoque como enfeite; sombra dura sem desfoque.
- Cor cheia ou saturada em estado inativo; destaque que não é ação, seleção ou estado.
- Fonte de título em rótulo, botão ou dado; mono como fantasia de "técnico".
- Afordância reinventada para tarefa comum (controle de formulário diferente, barra de rolagem de enfeite).
- Emoji ou glifo no lugar de ícone: o ícone é desenhado, de uma família só, no mesmo traço. O ✓ só marca a opção escolhida num menu ou seletor.
- Peça desenhada à mão que o catálogo já tem.

## O que o PROMeiro acrescenta e vence

- **Unha** (faixa na borda esquerda, `border-inline-start`, `box-shadow: inset Npx 0 0`): o estado vai na bolinha, na etiqueta, no fundo tingido ou no texto.
- **Check verde**: o estado vai na `BolinhaDeEstado`.
- **Texto-botão**: sublinhado só no hover e no foco; o `Riscado`, o `Rabisco` e o texto do roteiro mantêm o sublinhado que significa algo.
- **Busca**: toda lista ou agenda tem a `LupaDoTopo`.
- **Nada vaza**: texto longo quebra dentro da caixa, e nenhuma barra de rolagem passa por cima de canto arredondado.
- **Seletor com ícone**: a opção não escolhida só com o ícone (nome no `title` e no `aria-label`).
- **Cor e sombra**: só por token (as cinco sombras do catálogo).
- **Etiqueta**: "nem todo conceito ganha etiqueta"; na dúvida, sem selo.
- **Conectores**: sem conector, nada fala dele (`temConector`).
