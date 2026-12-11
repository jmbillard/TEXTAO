# Ver e conferir

No lugar do programa de capturas da fonte: o Playwright já instalado e os e2e do repositório. Tudo com `NODE_PATH=$(npm root -g)`, com dados fictícios e nada para a rede.

## Capturas

Cada tela e cada estado em quatro capturas: claro e escuro, computador e celular.

- Computador: viewport 1440 x 900. Celular: 390 x 844 com `isMobile` e `hasTouch`. Claro e escuro: `colorScheme` do contexto.
- Reaproveite o que `tests/e2e/temas.cjs` exporta (`montar`, que sobe o servidor e o Vite com os conectores de mentira, e `abrir(b, s, email, hash, { modo, celular })`) e o e-mail fictício `CHEFE`. Não invente outra montagem.
- `CAPTURAS=pasta NODE_PATH=$(npm root -g) npm run e2e:temas` grava as capturas (densidade 2) das Produções e do card aberto em cada tema, no computador e no celular; `SO=retro,cyber` limita os temas.
- Uma peça isolada: a Vitrine (`#/vitrine/<peça>`) mostra a peça com dados fictícios, nos cinco estilos, claro e escuro; `npm run catalogo:capturas` regenera as imagens do catálogo (`SO=Peca1,Peca2` para só algumas).
- Espere o movimento parar (`quieta(p)`, em `temas.cjs`) antes de capturar.
- Salve em pasta temporária. Captura de trabalho não entra no commit; só as imagens do catálogo (`docs/componentes/`) entram, e só quando a peça mudou.

Mexeu em estado raro (erro, vazio, texto longo, muitos itens)? Provoque-o com dados fictícios e capture; não suponha.

## Checagens que já existem

Rode as que a área tocada pede e leia o resultado, não só o código de saída.

- `npx vitest run tests/regras-de-ui.test.ts`: cor solta fora dos tokens, unha, check verde, componente em `src/ui` sem linha no catálogo. As exceções antigas ficam em `tests/ui-excecoes.ts`, com o motivo; só coisa nova falha. Não mexa nessa lista para fazer passar.
- `npx vitest run`: inclui o contraste dos tokens e a Vitrine.
- e2e de coerência: `e2e:temas` (check verde, risco reto, letra à mão, rolagem sobre canto, vazamento da página e o raio e o risco, nos 10 temas; com `E2E_MODO=visual`, também o Hoje de cada papel), `e2e:sem-sublinhado`, `e2e:botoes-de-icone`, `e2e:menus-sem-sombra`, `e2e:vitrine-fiel`, `e2e:busca-no-topo`, `e2e:demonstracao` (sem conector, nenhum nome real).
- Celular: `e2e:agenda`, `e2e:editor`, `e2e:filmes`, `e2e:escrita` (`PARTE=escrever-celular`). Computador, por área: `e2e:producoes`, `e2e:pauta`, `e2e:campanhas`, `e2e:configuracao` e os demais do `package.json`.

A checagem automática prova só o que ela mede. Hierarquia, ritmo e clareza do texto, só a captura mostra: olhe-a.

## Evidência

Cada achado cita a captura (tema, modo, tamanho) ou o teste que o sustenta. O que não pôde ser rodado o relatório diz, com o motivo.
