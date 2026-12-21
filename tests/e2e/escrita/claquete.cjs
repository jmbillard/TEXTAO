// Ponta a ponta do título que é a claquete (#460), rodado à parte do vitest: `PARTE=claquete npm run e2e:escrita`.
//
// Sobe o servidor e o Vite como os outros e2e (banco temporário, nada sai para a rede), com a Marina redatora num Teable
// falso. As atrações, as keys e as claquetes que já existem são inventadas e entram direto no SQLite do teste.
//
// A folha vazia mostra "COMECE" com as três saídas. No título: "vent" propõe a atração (a primeira marcada), o Tab deixa
// a key e passa à data, o "(" abre os complementos (do mais usado ao menos usado), digitar filtra, o Enter escolhe e a
// lista volta à data; "outro dia" abre o calendário. Com a atração e o complemento no título, "a partir do último"
// traz o texto, a praça e a duração do último, com a data de hoje. Escolhida a data de uma claquete que já existe, a
// lista propõe o "-2" e o final que a atração usa, nada marcado: o Enter deixa a claquete como está e vai ao texto.
//
// Aberta a claquete, os campos ficam na mesma ordem no computador e no celular (o nome, só no celular, vem antes).
//
// Com CAPTURAS=pasta (densidade 2): 1440 e 390 px, claro e escuro.
// Precisa do Playwright com o Chromium. Instalado globalmente: NODE_PATH=$(npm root -g) PARTE=claquete npm run e2e:escrita
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { visual } = require('../variantes.cjs');
const { semCheckVerde, semUnha, semRolagemDeLado } = require('../coerencia.cjs');
const { MARINA, pracaDaClaquete, subirEscrita } = require('./comum.cjs');

let chromium, devices;
try {
  ({ chromium, devices } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) PARTE=claquete npm run e2e:escrita');
  process.exit(2);
}

const CAPTURAS = process.env.CAPTURAS || '';
const VOCAB = {
  programas: [
    { nome: 'Novela do Vento', chaves: ['VENTO'], categoria: 'Novelas' },
    { nome: 'Novela das Águas', chaves: ['AGUAS'], categoria: 'Novelas' },
    { nome: 'Domingo Animado', chaves: ['DOMANI'], categoria: 'Programas' },
  ],
  redatores: [],
  editores: [],
  pauta: [],
};
const TABELAS = { tblRed: [{ id: 'recR1', fields: { redator: 'Marina Teles', email: MARINA } }], tblKeyRed: [], tblEdi: [], tblKeyEdi: [] };

/** O dia em Brasília, n dias a partir de hoje: [AAAA-MM-DD, D/M]. */
function dia(n = 0) {
  const iso = new Date(Date.now() + n * 86_400_000).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const [, m, d] = iso.split('-').map(Number);
  return [iso, `${d}/${m}`];
}
const [, HOJE] = dia(0);
const [, ANTEONTEM] = dia(-2);
const trecho = (tipo, texto) => ({ type: 'paragraph', attrs: { tipo, confirmado: true }, content: [{ type: 'text', text: texto }] });

/** As claquetes que já existem: o último da Novela do Vento com texto, as Produções que dão o uso de cada complemento e
    de cada final, e uma claquete de hoje do Domingo Animado (o "-2"). */
function semear(db) {
  const agora = new Date().toISOString();
  const roteiro = db.prepare("INSERT INTO roteiros (id, dono_email, dono_nome, meta, doc, criado_em, atualizado_em, escrito) VALUES (?, ?, 'Marina Teles', ?, ?, ?, ?, 'sendo-escrito')");
  const meta = { titulo: `VENTO(CENAS)${ANTEONTEM}`, claquete: '', programa: 'Novela do Vento', praca: 'SP', duracaoAlvoSeg: 45, duracaoModo: 'fechar' };
  const doc = { type: 'doc', content: [trecho('loc', 'NESTA SEMANA, O VENTO MUDA DE LADO.'), trecho('sonora', 'Dona Rosa: eu avisei que ia ventar.')] };
  roteiro.run('ultimo-do-vento', MARINA, JSON.stringify(meta), JSON.stringify(doc), agora, agora);
  const producao = db.prepare("INSERT INTO producoes (id, claquete, praca, atracao, etapa, criada_em, atualizada_em) VALUES (?, ?, 'G5', ?, 'entrada', ?, ?)");
  let n = 0;
  const mais = (claquete, atracao) => producao.run(`p${++n}`, claquete, atracao, agora, agora);
  for (const d of ['1/12', '3/12', '5/12']) mais(`VENTO(CENAS)${d}`, 'Novela do Vento');
  for (const d of ['2/12', '4/12']) mais(`VENTO(PROLOGO)${d}`, 'Novela do Vento');
  mais('VENTO(ELENCO)6/12', 'Novela do Vento');
  for (const d of ['1/11', '8/11', '15/11', '22/11', '29/11', '6/12']) mais(`DOMANI ${d} REDE`, 'Domingo Animado');
  mais(`DOMANI ${HOJE}`, 'Domingo Animado');
}

async function entrar(navegador, url, id, { tema = 'light', celular = false } = {}) {
  const aparelho = celular ? devices['iPhone 13'] : { viewport: { width: 1440, height: 900 } };
  const ctx = await navegador.newContext({ ...aparelho, colorScheme: tema, extraHTTPHeaders: { 'cf-access-authenticated-user-email': MARINA }, ...(CAPTURAS ? { deviceScaleFactor: 2 } : {}) });
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(MARINA), url }]);
  await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
  await ctx.route((u) => u.pathname === '/api/eu/tour', (r) => r.fulfill({ json: { ok: true } }));
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(`${url}#/roteiros/${id}`);
  await p.waitForSelector('.folha-escrita:not(.chegando) .comecar-na-folha .convite-da-folha');
  return { ctx, p, erros };
}
const capturar = async (p, nome) => {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  await p.waitForTimeout(400);
  await p.screenshot({ path: join(CAPTURAS, `${nome}.png`) });
};
/** As opções da lista, com ">" na marcada. */
const opcoes = (p) => p.locator('.lista-da-claquete li[role="option"]').evaluateAll((lis) => lis.map((li) => `${li.classList.contains('marcado') ? '>' : ' '}${li.querySelector('.nome-da-opcao')?.textContent ?? li.textContent}${li.querySelector('.nota') ? ` · ${li.querySelector('.nota').textContent}` : ''}`));
const titulo = (p) => p.inputValue('.folha-escrita-titulo');
const novo = (api, id) => fetch(`${api}/roteiros-escritos`, { method: 'POST', headers: { 'cf-access-authenticated-user-email': MARINA, 'content-type': 'application/json' }, body: JSON.stringify({ id }) });

async function naFolhaVazia(navegador, s, { tema, sufixo, celular }) {
  const id = `vento-${sufixo}`;
  assert.equal((await novo(s.api, id)).status, 201);
  const { ctx, p, erros } = await entrar(navegador, s.url, id, { tema, celular });
  const convite = await p.locator('.convite-da-folha').innerText();
  assert.match(convite, /Comece[\s\S]*em branco, escrevendo aqui[\s\S]*de um arquivo ou do texto colado[\s\S]*a partir do último: escolha a atração e o complemento no título/i);
  assert.equal(await p.locator('.folha-escrita-titulo').getAttribute('placeholder'), 'Claquete (ex.: NOVELA 11/4)');
  await semUnha(p, 'a folha vazia', '.folha-escrita *');
  await semCheckVerde(p, 'a folha vazia');
  if (celular) await semRolagemDeLado(p, 'a folha vazia no celular');
  await capturar(p, `01-folha-vazia-${sufixo}`);

  // a atração, pela key, sem acento; a primeira marcada
  await p.click('.folha-escrita-titulo');
  await p.keyboard.type('vent', { delay: 30 });
  await p.waitForSelector('.lista-da-claquete');
  assert.deepEqual((await opcoes(p))[0], '>Novela do Vento · VENTO');
  assert.equal(await p.locator('.lista-da-claquete').innerText().then((t) => /atração|complemento|etapa/i.test(t)), false, 'a lista não diz em que parte da claquete se está');
  await capturar(p, `02-titulo-atracao-${sufixo}`);

  // o Tab deixa a key e passa à data, com hoje marcado
  await p.keyboard.press('Tab');
  assert.equal(await titulo(p), 'VENTO');
  assert.deepEqual((await opcoes(p)).slice(0, 2), [`>${HOJE} · hoje`, ` ${dia(1)[1]} · amanhã`]);
  assert.ok(await p.evaluate(() => document.activeElement?.matches('.folha-escrita-titulo')), 'o foco fica no título');
  await capturar(p, `03-titulo-data-${sufixo}`);

  // o "(" abre os complementos da atração, do mais usado ao menos usado; digitar filtra
  await p.keyboard.type('(', { delay: 30 });
  // (o CENAS conta o último e os roteiros começados nas rodadas de antes)
  const complementos = await opcoes(p);
  assert.match(complementos.join('\n'), /^>\(CENAS\) · \d+ vezes nesta atração\n \(PROLOGO\) · 2 vezes nesta atração\n \(ELENCO\) · usado há pouco nesta atração$/);
  await p.keyboard.type('ce', { delay: 30 });
  assert.deepEqual(await opcoes(p), [complementos[0]]);
  await capturar(p, `04-titulo-complemento-${sufixo}`);
  await p.keyboard.press('Enter');
  assert.equal(await titulo(p), 'VENTO(CENAS)');
  assert.match((await opcoes(p))[0], new RegExp(`^>${HOJE} · hoje`));

  // "outro dia" abre o calendário
  const n = (await opcoes(p)).length;
  for (let i = 0; i < n - 1; i++) await p.keyboard.press('ArrowDown');
  await p.keyboard.press('Enter');
  await p.waitForSelector('.lista-da-claquete.calendario');
  assert.equal(await p.locator('.lista-da-claquete.calendario li.hoje').count(), 1);
  await capturar(p, `05-titulo-calendario-${sufixo}`);
  await p.keyboard.press('Escape');
  await p.waitForSelector('.lista-da-claquete', { state: 'detached' });

  // com a atração e o complemento, "a partir do último" diz qual é e traz o texto, a praça e a duração, com a data de hoje
  await p.waitForSelector('.convite-da-folha .a-partir-do-ultimo');
  assert.match(await p.locator('.a-partir-do-ultimo').innerText(), new RegExp(`a partir do último, VENTO\\(CENAS\\)${ANTEONTEM}`));
  await capturar(p, `06-a-partir-do-ultimo-${sufixo}`);
  await p.click('.a-partir-do-ultimo');
  await p.waitForSelector('.comecar-na-folha', { state: 'detached' });
  assert.equal(await titulo(p), `VENTO(CENAS)${HOJE}`);
  assert.deepEqual(await p.locator('.texto-escrita > p').allInnerTexts(), ['NESTA SEMANA, O VENTO MUDA DE LADO.', 'Dona Rosa: eu avisei que ia ventar.']);
  assert.match(await (await pracaDaClaquete(p)).innerText(), /SP/);
  // a mesma ordem dos campos no celular e no computador (decisão do usuário): a atração em cima, nunca no fim
  const ordem = await p.locator('.claquete-da-escrita .claquete-campos > .campo-c').evaluateAll((l) =>
    l
      .map((c) => ({ rotulo: c.querySelector('small').textContent.trim(), caixa: c.getBoundingClientRect() }))
      .sort((a, b) => a.caixa.top - b.caixa.top || a.caixa.left - b.caixa.left)
      .map((c) => c.rotulo),
  );
  assert.deepEqual(ordem, [...(celular ? ['Claquete'] : []), 'Atração', 'Exibição', 'Redator', 'Praça', 'Duração', 'Classificação'], `${sufixo}: os campos na ordem do computador`);
  await capturar(p, `07-a-partir-do-ultimo-feito-${sufixo}`);
  assert.deepEqual(erros, []);
  await ctx.close();
}

async function depoisDaData(navegador, s, { tema, sufixo, celular }) {
  const id = `domani-${sufixo}`;
  assert.equal((await novo(s.api, id)).status, 201);
  const { ctx, p, erros } = await entrar(navegador, s.url, id, { tema, celular });
  await p.click('.folha-escrita-titulo');
  await p.keyboard.type('domani', { delay: 30 });
  await p.keyboard.press('Tab');
  await p.keyboard.press('Enter');
  assert.equal(await titulo(p), `DOMANI ${HOJE}`);
  // a claquete já existe: o -2 e o final que a atração usa, nada marcado
  assert.deepEqual(await opcoes(p), [` -2 · já existe DOMANI ${HOJE}`, ' REDE · 6 vezes nesta atração']);
  await capturar(p, `08-titulo-depois-da-data-${sufixo}`);
  // o Enter sem nada marcado deixa a claquete como está e vai ao texto
  await p.keyboard.press('Enter');
  await p.waitForSelector('.lista-da-claquete', { state: 'detached' });
  assert.equal(await titulo(p), `DOMANI ${HOJE}`);
  await p.waitForFunction(() => document.activeElement?.closest('.texto-escrita') !== null);
  assert.deepEqual(erros, []);
  await ctx.close();
}

async function principal() {
  const s = await subirEscrita(TABELAS);
  semear(s.db);
  const navegador = await chromium.launch();
  const rodadas = [
    { tema: 'light', sufixo: '1440-claro', celular: false },
    { tema: 'light', sufixo: '390-claro', celular: true },
    ...(visual()
      ? [
          { tema: 'dark', sufixo: '1440-escuro', celular: false },
          { tema: 'dark', sufixo: '390-escuro', celular: true },
        ]
      : []),
  ];
  try {
    for (const r of rodadas) {
      await naFolhaVazia(navegador, s, r);
      console.log(`✔ ${r.sufixo}: a folha vazia com as três saídas; a atração, a data, o "(" e o calendário no título; a partir do último`);
      await depoisDaData(navegador, s, r);
      console.log(`✔ ${r.sufixo}: depois da data, o "-2" e o final da atração, nada marcado; o Enter vai ao texto`);
    }
  } finally {
    await navegador.close();
    await s.descer();
  }
}

module.exports = { rodar: principal };
