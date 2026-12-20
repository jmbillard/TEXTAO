# Protótipo de UI

Gere **várias variações de UI radicalmente diferentes**, **montadas com as peças reais do app** (as de `src/ui`; o que não existe entra como **peça nova**, marcada), num único arquivo HTML apresentado na **moldura** ([`moldura/`](moldura/)): um protótipo que é **o app rodando** (o usuário clica nele como no app, e ele se comporta como o app), uma barra fina fixa no topo com as alternativas, o tema e o aparelho. Ao abrir, o protótipo ocupa a janela inteira, no aparelho que está rodando ("este aparelho"); escolhendo celular, tablet, computador ou "os três" (ou o tema "ambos"), aparecem os aparelhos com moldura, em escala e lado a lado. O usuário alterna entre as variantes, escolhe uma (ou rouba pedaços de cada) e depois joga o resto fora.

Se a pergunta for sobre lógica/estado, e não sobre a aparência de algo, este é o ramo errado. Use [LOGIC.md](LOGIC.md).

## Quando este é o formato certo

- "Como esta página deveria ficar?"
- "Quero ver algumas opções para este dashboard antes de me comprometer."
- "Tente um layout diferente para a tela de configurações."
- Qualquer situação em que o usuário, de outro jeito, passaria um dia escolhendo entre três mockups vagos na cabeça.

## O padrão (decidido pelo usuário, vale para todo protótipo de UI)

- **Montado com as peças reais do app (#446).** O protótipo é React, com os componentes de `src/ui` e os dados fictícios da Vitrine (`src/ui/vitrine/dadosFicticios.ts`). Antes de desenhar, ache a peça na Vitrine (`#/vitrine`) e no catálogo `docs/componentes.md`. Nada de redesenhar peça a partir de captura.
- **A peça que não existe é peça nova, marcada.** Ela mora em `prototipos/<nome>/novas/`, e todo export de lá passa por `pecaNova('Nome', Componente)` (`prototipos/base/PecaNova.tsx`): na tela, ela leva o contorno tracejado e o selo "peça nova · Nome", sempre à vista (o alternador "marcar peças novas" da moldura, Alt+N, ligado por padrão e lembrado no navegador, esconde a marcação sem mudar o layout). Por dentro, a peça nova reaproveita as peças reais; o CSS dela fica em `novas/`, com classes `pr-` e só tokens.
- **A checagem garante a regra.** O `npm run prototipo` roda antes o `scripts/checar-prototipo.mjs`, que falha quando um arquivo fora de `novas/` importa de fora de `src/ui` (o `import type` pode vir de `src`), traz CSS, `style`, `<svg>` ou `className` com classe que não existe no CSS do app, ou quando um export de `novas/` não passa por `pecaNova`.
- **Sempre na moldura.** O conteúdo não tem barra, faixa nem botão de tema próprios: a barra do topo da moldura é o único seletor (alternativas, tema, aparelho). O claro e o escuro (`data-theme`, aplicado pela moldura). A moldura tem dois modos:
  - **"este aparelho"** (o padrão): sem moldura de aparelho, sem escala e sem grade. O conteúdo roda num iframe do tamanho da janela, abaixo da barra (38 px), na largura real: no celular é app de celular, no computador é app de computador, e girar ou redimensionar faz o layout responder de verdade. O foco do teclado vai para o conteúdo (digitar, colar, arrastar e baixar funcionam como no app) e Alt+`[` `]` `T` chegam à barra mesmo assim (os atalhos da barra pedem o Alt: sem ele, as letras e os números são do protótipo, que no teste de uso de 19/12/2026 trocavam a vista no meio da digitação). No celular a barra cabe numa linha: título, alternativas e um menu (⋯) com tema e aparelho.
  - **Com moldura** ("celular", "tablet", "computador", "os três" ou o tema "ambos"): celular 390, tablet 820, computador 1440 px, cada um num iframe da largura real, em escala e lado a lado. O botão ⟳ ("Girar 90°", Alt+`R`) troca largura e altura do aparelho em foco (com "os três", de todos): o iframe recebe o tamanho novo de verdade e os `@media` do app respondem como num celular deitado (844×390). Em "este aparelho" o botão fica desligado: vale a janela real.
  - A escolha vai para o endereço (`foco=este|celular|tablet|computador|todos`, mais `tema`, `alt` e `girar=0|1`) e fica lembrada no navegador; o endereço manda.
- **Encoste no app.** O cabeçalho de verdade, os vizinhos de verdade, a densidade de verdade. Uma tela solta no vácuo faz toda variante parecer boa.
- **Dados fictícios.** Nomes, e-mails `@exemplo.com`, claquetes e listas inventados. Nada copiado do Trello, do Teable ou do n8n.
- **Um app rodando, não uma sequência de telas.** **Tela** é uma rota do app (passa por `ir('card/c2')` e os três aparelhos vão juntos); todo o resto (menu aberto, aba, filtro, campo digitado) é estado local do componente (`useState`) e nunca passa por `ir`. Na dúvida: se o app mudaria o endereço, é tela. O estado sem caminho natural ("com erro", "fora do ar") vira uma **alternativa**.
- **Nada de "unha", nada de check verde**, texto-botão sem sublinhado parado: as regras de UI do `CLAUDE.md` valem no protótipo, também na peça nova.
- **Fora do git.** O protótipo mora em `prototipos/<nome>/`, que o `.gitignore` deixa de fora (no repositório ficam só `prototipos/base/` e o exemplo). O HTML montado vai para o scratchpad da sessão.

## Processo

### 1. Declare a pergunta e escolha N

Por padrão, **3 alternativas**. Mais de 5 deixa de ser radicalmente diferente e vira ruído. Anote a pergunta num comentário no topo do `main.tsx`.

### 2. Escreva o protótipo

Copie `prototipos/exemplo/` para `prototipos/<nome>/` e escreva em cima dele:

- `manifesto.json`: `nome`, `telas` (`[{ id, rotulo }]`: as **rotas**; a primeira é a inicial), `cenas` quando houver (`[{ id, tela, rotulo }]`: uma tela com um estado local já preparado, só para o hash e as capturas) e `alternativas` (`[{ id: 'A', rotulo }]`).
- `main.tsx`: o ponto de entrada (React no `#raiz`). `useMoldura()` (`prototipos/base/moldura.ts`) dá a `tela`, a `cena` do começo e a `alt`; `ir(tela)` troca a tela. Marque o corpo com `data-corpo` (a troca de tela anima só ele). Só peças de `src/ui` e classes do app, escritas por extenso.
- `novas/`: as peças novas, cada uma exportada com `pecaNova`.

As **alternativas** discordam sobre a estrutura: layout, hierarquia de informação, affordance principal, e não só cores. Se duas saírem parecidas demais, refaça uma.

### 3. Monte

```sh
npm run prototipo -- <nome> <scratchpad>/<nome>/prototipo.html
```

Confere as regras, empacota o `main.tsx` com o Vite (o que o app carrega sob demanda, como o visor do .docx, o PDF e o OCR, fica fora) e passa pelo [`moldura/montar.mjs`](moldura/montar.mjs), que injeta o runtime da moldura, o `src/estilos.css` e as fontes: sai um HTML único (cerca de 2 MB), que abre com dois cliques, inclusive no celular. Sem a saída, grava `prototipos/<nome>/prototipo.html`.

Antes de capturar, percorra o protótipo clicando, a partir da tela inicial, e confira que chega a todas as telas e cenas do manifesto.

### 4. Capture e confira

```sh
node .claude/skills/prototype/moldura/capturar.cjs <pasta>/prototipo.html <pasta>/capturas --moldura
```

O script usa o Playwright já instalado (`require('playwright')`; nunca `playwright install`) e grava `<aparelho>/<nn>-<tela ou cena>[-<alt>]-<tema>.png` para cada tela e cena × alternativa × aparelho × tema, em tamanho real e `deviceScaleFactor` 2, mais a própria moldura em `moldura/`: o modo "este aparelho" em 390×844 e em 1440×900, e a visão com moldura (os três aparelhos, "ambos", um aparelho, a moldura num celular). `--telas=`, `--alts=` e `--so-moldura` encurtam a volta enquanto você itera. `--girar` gira os aparelhos 90° (celular deitado, 844×390): as pastas ganham o sufixo `-girado`; use nas telas que mudam de layout na horizontal.

A conferência termina quando:

- o script diz **"sem erros e nada vazando"** (erros de JavaScript e elementos que passam da largura do aparelho);
- você abriu (Read) toda captura de celular e de computador, nos dois temas, e as de tablet de cada tela que muda de layout entre 700 e 1000 px, e não há texto cortado, sobreposição, contraste ruim no escuro nem fonte trocada, que o script não pega.

### 5. Entregue

Mande o caminho absoluto do HTML montado e as capturas da moldura, e diga quais peças são novas. Para apontar um estado, use o hash: `prototipo.html#tela=redator&cena=de-quem&tema=escuro&foco=celular` (sem `foco`, abre em "este aparelho"; `foco=todos` abre os três). O usuário navega clicando no protótipo. Na moldura, sempre com o Alt: `[` `]` trocam a alternativa, `T` o tema, `R` gira 90°, `0` este aparelho, `1`–`3` celular, tablet e computador, `4` os três e `Esc` volta a este aparelho; o `↗` de cada aparelho (só na visão com moldura) abre só o conteúdo em outra aba. Num visualizador restrito (sandbox, `srcdoc`) o hash e a memória do navegador não são usados e o `↗` some; o resto funciona em memória. O retorno interessante costuma ser **"quero o cabeçalho da B com a barra lateral da C"**, que é o design que ele de fato quer.

### 6. Registre a resposta

Depois que uma alternativa vencer, registre a resposta (qual alternativa, por quê, e a pergunta que ela resolveu) do jeito que a [SKILL](SKILL.md) descreve, e reescreva a vencedora direito no código real. O protótipo continua no scratchpad.

## Antipadrões

- **Uma tela por clique.** Abrir um menu, um balão ou uma seção com `ir`: o protótipo vira uma sequência de slides e deixa de mostrar o app.
- **Peça inventada.** Pílula, botão de etiqueta, seletor ou "editar" que o app não tem, desenhados como se existissem: ou é a peça do app, ou é peça nova marcada.

- **Alternativas que só diferem em cor ou texto.** Isso é um ajuste, não um protótipo. Alternativas de verdade discordam sobre a estrutura.
- **Compartilhar código demais entre alternativas.** Um cabeçalho compartilhado tudo bem; um layout compartilhado anula o propósito. Cada alternativa deve ter liberdade para jogar fora o layout.
- **Ligar o protótipo a dados ou serviços reais.** A pergunta é "como isso deveria ficar", não "o backend funciona".
- **Promover o protótipo direto para produção.** O código foi escrito sob as restrições de protótipo (sem testes, tratamento de erros mínimo). Reescreva-o direito quando for incorporá-lo.
