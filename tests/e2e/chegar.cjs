// O caminho único até a tela e até o card aberto (#550, a proposta em docs/testes/levantamento-e2e.md). A bateria pede
// a tela pelo nome e o card pela claquete; o endereço, o sinal de pronta, onde fica o card e onde clicar moram na tabela
// TELAS, o único lugar a mudar quando o desenho de uma tela muda. O helper não sobe servidor nem semeia dados: recebe o
// `{ url, api }` que o `subir()` ou o `montar()` devolvem. O teste dele é o `e2e:abrir-o-card`, que percorre a tabela.
//
//   const tela = await abrirTela(navegador, servidor, 'producoes', { pessoa: LIA, tema: 'escuro', aparelho: 'celular' });
//   const painel = await abrirCard(tela, { claquete: 'Festa na Praça' });
//   await fecharCard(tela);
//   await tela.fechar();
const assert = require('node:assert/strict');
const { ehPedidoAoTrello, semRolagemDeLado } = require('./coerencia.cjs');

let devices;
try {
  ({ devices } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:<bateria>');
  process.exit(2);
}

const LIA = 'lia.moraes@exemplo.com';

const CAPTURAS = process.env.CAPTURAS || '';

/** As opções do contexto do Playwright para cada aparelho. */
const APARELHOS = {
  computador: { viewport: { width: 1440, height: 900 } },
  largo: { viewport: { width: 1920, height: 1000 } },
  tablet: devices['iPad Mini'],
  celular: devices['iPhone 13'],
  deitado: devices['iPhone 13 landscape'],
};

const TEMAS = { claro: 'light', escuro: 'dark' };

/* Cada tela que abre a ProducaoAberta: o nome que a bateria lê na mensagem de erro, o endereço (com o `id` das telas de
   um item), o sinal de pronta, o card de uma Produção, onde está a claquete dentro dele (null: no próprio card) e onde
   clicar para abrir. */
const CARD_DO_QUADRO = '.prod-card:not(.saindo .prod-card)';
const TELAS = {
  producoes: { rotulo: 'Produções', endereco: () => '#/designer/producoes', casa: /^#\/designer\/producoes\b/, pronta: '.quadro-coluna', card: CARD_DO_QUADRO, claquete: '.prod-claquete', alvo: '.prod-atracao, .prod-claquete-texto' },
  // a tela da edição ainda tem os blocos das praças
  'producoes-da-edicao': { rotulo: 'Produções da edição', endereco: () => '#/editor/producoes', casa: /^#\/editor\/producoes\b/, pronta: '.prod-bloco', card: CARD_DO_QUADRO, claquete: '.prod-claquete', alvo: '.prod-atracao, .prod-claquete-texto' },
  hoje: { rotulo: 'Hoje', endereco: () => '#/', casa: /^#?\/?$/, pronta: '.hoje-grupo', card: '.hoje-lista .prod-card, .grade-de-cards .prod-card', claquete: '.prod-claquete', alvo: '.prod-atracao, .prod-claquete-texto' },
  // a Agenda da Fila: o card compacto (a Produção nas Produções) ou o minicard (a Produção arquivada)
  agenda: { rotulo: 'Agenda da Fila', endereco: () => '#/designer', casa: /^#\/designer\/?$/, pronta: '.secao-trello .sanfona', card: '.secao-trello .sanfona [data-card]', claquete: null, alvo: '.prod-card, .card-semana-abrir' },
  campanha: { rotulo: 'página da campanha', endereco: (id) => `#/campanhas/${id}`, casa: /^#\/campanhas\/[^/]+/, pronta: '.camp-numeros', card: '.gantt-peca', claquete: '.gantt-claq', alvo: '.gantt-barra' },
  pauta: { rotulo: 'Pauta', endereco: () => '#/pauta', casa: /^#\/pauta\b/, pronta: '.pauta-sanfona', card: '.pauta-claquete-botao', claquete: null, alvo: null },
};

/* As páginas a que só se chega (não abrem a ProducaoAberta): o mesmo que a tabela TELAS, sem o card. */
const PAGINAS = {
  // a Fila (os roteiros para revisar; a Agenda dela é a tela `agenda`, que depende do Trello)
  fila: { rotulo: 'Fila', endereco: () => '#/designer', pronta: '.pagina' },
  vitrine: { rotulo: 'Vitrine', endereco: () => '#/vitrine', pronta: '.vitrine-cabeca' },
  // a revisão de um roteiro (o `id` dele) e o roteiro aberto na escrita
  revisao: { rotulo: 'revisão', endereco: (id) => `#/r/${id}`, pronta: '.corpo .texto' },
  'revisao-do-editor': { rotulo: 'revisão do editor', endereco: (id) => `#/editor/r/${id}`, pronta: '.corpo .texto' },
  'pauta-da-semana': { rotulo: 'Pauta da semana', endereco: (dia) => `#/pauta/semana/${dia}`, pronta: '.pauta-sanfona' },
  'pauta-do-dia': { rotulo: 'Pauta do dia', endereco: (dia) => `#/pauta/dia/${dia}`, pronta: '.pauta-sanfona' },
  roteiro: { rotulo: 'roteiro na escrita', endereco: (id) => `#/roteiros/${id}`, pronta: '.texto-escrita' },
};

/** Espera um seletor e, se ele não vem, diz a tela, o seletor e o tempo. */
async function esperar(local, { estado = 'visible', timeout, onde, oQue }) {
  try {
    await local.waitFor({ state: estado, timeout });
  } catch {
    throw new Error(`${onde}: ${oQue} em ${timeout / 1000} s`);
  }
}

/**
 * Espera a tela assentar (#456): dois quadros (a ação vira estilo e a transição começa) e, enquanto houver animação ou
 * transição com fim (as que não acabam nunca e o trilho do desfazer ficam de fora), espera por ela.
 */
const assentou = (p) =>
  p.evaluate(async () => {
    const quadros = () => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
    const correndo = () => document.getAnimations().filter((a) => a.timeline === document.timeline && a.effect?.getComputedTiming().endTime !== Infinity && a.playState === 'running' && !a.effect?.target?.classList?.contains('desfazer-trilho'));
    await quadros();
    for (let i = 0; i < 20 && correndo().length; i++) {
      await Promise.all(correndo().map((a) => a.finished.catch(() => {})));
      await quadros();
    }
  });

/**
 * Faz a `acao` (trocar o endereço) e espera os pedidos que ela abriu acabarem e a tela assentar. O `waitForLoadState`
 * não serve: na troca de rota do app, o documento já está carregado. O WebSocket do ao vivo não conta como pedido.
 */
const depoisDosPedidos = async (p, acao) => {
  const emVoo = new Set();
  const entra = (r) => emVoo.add(r);
  const sai = (r) => emVoo.delete(r);
  p.on('request', entra);
  p.on('requestfinished', sai);
  p.on('requestfailed', sai);
  try {
    await acao();
    const limite = Date.now() + 30000;
    do {
      assert.ok(Date.now() < limite, `pedidos sem fim: ${[...emVoo].map((r) => r.url()).join(', ')}`);
      await assentou(p);
    } while (emVoo.size);
  } finally {
    p.off('request', entra);
    p.off('requestfinished', sai);
    p.off('requestfailed', sai);
  }
};

/**
 * A claquete (#460) parada no estado pedido: o `data-recolhida` certo e a dobra dos campos sem transição correndo, com
 * altura só quando aberta. Para depois do toque na cabeça, no lugar de esperar um tempo fixo.
 */
const claqueteParada = (p, { aberta }) =>
  p.waitForFunction(
    (aberta) => {
      const claquete = document.querySelector('.claquete');
      const dobra = claquete?.querySelector('.quadro > .artes-dobra');
      return !!dobra && claquete.hasAttribute('data-recolhida') !== aberta && !dobra.getAnimations().length && dobra.getBoundingClientRect().height > 0 === aberta;
    },
    aberta,
    { timeout: 5000 },
  );

/**
 * Um contexto novo do navegador, já na tela e pronto para conferir.
 *
 * `{ tema, aparelho, estilo }` é uma variante do `variantes.cjs` (`abrirTela(…, { ...v, pessoa })`).
 *
 * `tela` é um nome da tabela TELAS (espera o sinal de pronta e as animações) ou um endereço `#/…` fora dela (só vai até
 * ele; quem chama espera o que precisa). `contexto` são opções do Playwright por cima do aparelho e do tema; `vocab`, o
 * vocabulário servido no lugar do do servidor; `antes({ ctx, p })` roda antes de ir ao endereço (um relógio, uma rota).
 * `pessoa: null` abre sem o cabeçalho do Access nem o cookie (a demonstração entra pela rota, com a senha); `tour: false`
 * não grava o tour visto nem finge a rota dele (quem confere o tour). `tela` também pode ser um nome de PAGINAS.
 * Devolve `{ nome, p, ctx, erros, pedidosAoTrello, semRolagemDeLado, fechar }`; o `fechar()` confere que a página não teve
 * erro nem pediu nada ao Trello (`fechar({ conferir: false })` só fecha), e o `semRolagemDeLado()` que nada vaza para o
 * lado (#558).
 */
async function abrirTela(navegador, servidor, tela, { pessoa = LIA, tour = true, tema = 'claro', aparelho = 'computador', estilo, id, preferencias, vocab, contexto = {}, antes } = {}) {
  const daTabela = TELAS[tela] ?? PAGINAS[tela];
  assert.ok(daTabela || tela.startsWith('#'), `abrirTela: "${tela}" não está nas tabelas TELAS e PAGINAS nem é um endereço #/…`);
  assert.ok(APARELHOS[aparelho], `abrirTela: o aparelho "${aparelho}" não está na tabela APARELHOS`);
  // o estilo da variante (variantes.cjs) vai como preferência da pessoa, como a tela de Perfil grava
  const gravar = estilo ? { 'tema.estilo': estilo, ...preferencias } : preferencias;
  if (gravar) {
    const r = await fetch(`${servidor.api}/eu/preferencias`, { method: 'PUT', headers: { 'cf-access-authenticated-user-email': pessoa, 'content-type': 'application/json' }, body: JSON.stringify(gravar) });
    assert.equal(r.status, 200, `abrirTela: as preferências de ${pessoa}`);
  }
  // o tour já visto: nas telas da tabela, gravado no servidor para a pessoa (sem isso, a Fila mostra o convite do tour)
  if (daTabela && pessoa && tour) await fetch(`${servidor.api}/eu/tour`, { method: 'POST', headers: { 'cf-access-authenticated-user-email': pessoa } });
  const ctx = await navegador.newContext({ ...(pessoa ? { extraHTTPHeaders: { 'cf-access-authenticated-user-email': pessoa } } : {}), ...APARELHOS[aparelho], ...(CAPTURAS ? { deviceScaleFactor: 2 } : {}), colorScheme: TEMAS[tema], ...contexto });
  if (pessoa) await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(pessoa), url: servidor.url }]);
  if (vocab) await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: vocab }));
  // e a página não grava o tour de novo
  if (tour) await ctx.route((u) => u.pathname === '/api/eu/tour', (r) => r.fulfill({ json: { ok: true } }));
  const p = await ctx.newPage();
  const erros = [];
  const pedidosAoTrello = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  // o pedido ao Trello é pelo endereço dele (o módulo TrelloEPracasDaConfiguracao.tsx, do Vite, não conta)
  p.on('request', (r) => ehPedidoAoTrello(r.url()) && pedidosAoTrello.push(r.url()));
  await antes?.({ ctx, p });
  await p.goto(`${servidor.url}${daTabela ? daTabela.endereco(id) : tela}`, { timeout: 60000 });
  const nome = daTabela ? tela : telaDoEndereco(tela);
  if (daTabela) {
    await esperar(p.locator(daTabela.pronta).first(), { timeout: 30000, onde: daTabela.rotulo, oQue: `não ficou pronta (esperava ${daTabela.pronta})` });
    await assentou(p);
  }
  return {
    nome,
    p,
    ctx,
    erros,
    pedidosAoTrello,
    semRolagemDeLado: (onde = (TELAS[nome] ?? PAGINAS[nome])?.rotulo ?? tela) => semRolagemDeLado(p, onde),
    async fechar({ conferir = true } = {}) {
      await ctx.close();
      if (!conferir) return;
      const onde = (TELAS[nome] ?? PAGINAS[nome])?.rotulo ?? tela;
      assert.deepEqual(erros, [], `${onde}: erros na página`);
      assert.deepEqual(pedidosAoTrello, [], `${onde}: a página pediu ao Trello`);
    },
  };
}

/** O nome da tela da tabela pelo endereço (o hash), ou undefined. */
function telaDoEndereco(endereco) {
  const hash = endereco.includes('#') ? endereco.slice(endereco.indexOf('#')) : '';
  return Object.keys(TELAS).find((nome) => TELAS[nome].casa.test(hash));
}

/** A tela de quem chama: a que o `abrirTela` devolveu ou, para a página aberta de outro jeito, a do endereço dela. */
function telaDe(telaOuPagina) {
  if (telaOuPagina.nome) return telaOuPagina;
  // a tela de um endereço solto ou a página: a tela é a do endereço em que a página está agora
  const p = telaOuPagina.p ?? telaOuPagina;
  const nome = telaDoEndereco(p.url());
  assert.ok(nome, `o endereço ${p.url()} não é de nenhuma tela da tabela TELAS`);
  return { nome, p };
}

/** O card de uma Produção na tela, pela `claquete` (o texto ou uma RegExp) ou pela `producao` (o id), sem a cópia que
    sai da vaga. */
function cardDe(telaOuPagina, { claquete, producao }) {
  const { nome, p } = telaDe(telaOuPagina);
  const { card, claquete: ondeEstaAClaquete } = TELAS[nome];
  if (producao) return p.locator(`${card}[data-producao="${producao}"]`);
  return ondeEstaAClaquete ? p.locator(card, { has: p.locator(ondeEstaAClaquete, { hasText: claquete }) }) : p.locator(card, { hasText: claquete });
}

/** A coluna e o dia recolhidos do quadro só montam os cards quando abrem: sem o card na tela, abre um por um até ele
    aparecer (a coluna recolhida de fábrica é a Entregue). */
async function abrirOQueEstaRecolhido(p, c) {
  if (await c.waitFor({ state: 'attached', timeout: 1500 }).then(() => true, () => false)) return;
  const recolhidos = p.locator('.quadro-coluna[data-recolhida] .quadro-coluna-nome, .quadro-coluna:not([data-recolhida]) .prod-dia[data-recolhido] .prod-dia-botao');
  while (!(await c.count()) && (await recolhidos.count())) await recolhidos.first().click();
}

/**
 * Abre o card de uma Produção na tela (`{ claquete }` ou `{ producao }`): acha o card, abre a coluna ou o bloco
 * recolhido em que ele está, clica onde a tela abre o card e espera o painel sair do "Lendo a Produção…" com a claquete
 * no título. Aceita a tela do `abrirTela` ou a página (a tela sai do endereço). Devolve o painel.
 */
async function abrirCard(telaOuPagina, alvo, { timeout = 30000 } = {}) {
  const tela = telaDe(telaOuPagina);
  const { p } = tela;
  const { rotulo, card: seletor, alvo: ondeClicar } = TELAS[tela.nome];
  const quem = alvo.claquete instanceof RegExp ? String(alvo.claquete) : `"${alvo.claquete ?? alvo.producao}"`;
  const c = cardDe(tela, alvo).first();
  if (tela.nome === 'producoes') await abrirOQueEstaRecolhido(p, c);
  await esperar(c, { estado: 'attached', timeout, onde: rotulo, oQue: `o card de ${quem} não apareceu (esperava ${seletor})` });
  if (!(await c.isVisible())) {
    // a coluna e o dia recolhidos do quadro (a Entregue começa assim) ou, na tela da edição, o bloco recolhido da praça
    const coluna = c.locator('xpath=ancestor::section[contains(@class,"quadro-coluna")]');
    if (await coluna.count()) {
      if ((await coluna.getAttribute('data-recolhida')) !== null) await coluna.locator('.quadro-coluna-nome').click();
      // o dia recolhido do subgrupo (na Entregue, os dias de mais de dois dias atrás começam assim)
      const dia = c.locator('xpath=ancestor::div[contains(@class,"quadro-subgrupo")]/div[contains(@class,"prod-dia")][@data-recolhido]');
      if (await dia.count()) await dia.locator('.prod-dia-botao').click();
    } else await c.locator('xpath=ancestor::*[contains(@class,"prod-bloco") and contains(@class,"recolhido")]').click();
    await esperar(c, { timeout, onde: rotulo, oQue: `o card de ${quem} não ficou à vista` });
  }
  await c.scrollIntoViewIfNeeded();
  await (ondeClicar ? c.locator(ondeClicar).first() : c).click();
  // o ponteiro fica onde clicou, e o card aberto cobre aquele ponto: sem sair dele, o hover abriria a dica de algo no card
  await p.mouse.move(0, 0);
  const painel = p.locator('.card-aberto');
  await esperar(painel, { timeout, onde: rotulo, oQue: `o card de ${quem} não abriu (esperava .card-aberto)` });
  await esperar(painel.locator('.cu-titulo-lendo'), { estado: 'detached', timeout, onde: rotulo, oQue: `o card de ${quem} ficou no "Lendo a Produção…"` });
  if (alvo.claquete) {
    const titulo = (await painel.locator('#prod-aberta-titulo').textContent()).replace(/\s+/g, ' ');
    const comAClaquete = alvo.claquete instanceof RegExp ? alvo.claquete.test(titulo) : titulo.toLowerCase().includes(alvo.claquete.toLowerCase());
    assert.ok(comAClaquete, `${rotulo}: o card abre com a claquete ${quem} (${titulo})`);
  }
  return painel;
}

/** Fecha o card aberto (o Esc) e espera o painel sair. */
async function fecharCard(telaOuPagina) {
  const { nome, p } = telaDe(telaOuPagina);
  await p.keyboard.press('Escape');
  await esperar(p.locator('.card-aberto-camada'), { estado: 'detached', timeout: 5000, onde: TELAS[nome].rotulo, oQue: 'o card não fechou' });
}

module.exports = { abrirTela, abrirCard, abrirOQueEstaRecolhido, fecharCard, cardDe, assentou, claqueteParada, depoisDosPedidos, TELAS, PAGINAS, APARELHOS };
