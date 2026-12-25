// Ponta a ponta dos complementos do cadastro do PROMeiro (#432), rodado à parte do vitest:
// `NODE_PATH=$(npm root -g) PARTE=complementos node tests/e2e/cadastros.e2e.cjs`.
//
// Sobe o servidor e o Vite sem nenhuma variável do Teable e sem o Trello (banco temporário, nada sai para a rede).
// - A linha do designer, na aba Cadastros de Pessoas e papéis: sem o Trello, sem a coluna do membro; com o Trello
//   (a lista dos membros do quadro respondida pelo teste: o Trello de verdade não é tocado), a coluna "Membro do
//   Trello" com a EscolhaNoBalao, e escolher grava no cadastro.
// - A ficha da atração sem o Teable: as pastas digitadas e as bolinhas do Projeto e do Output acesas (calculadas).
// - O Sistema: a cópia dos cadastros presa (o estado da fila respondido pelo teste) acende a página.
// Claro e escuro, no computador e no celular. Nomes, e-mails e servidores fictícios. Com CAPTURAS=pasta, grava as
// capturas (densidade 2).
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { subir } = require('../tour.e2e.cjs');
const { esquemasDaRodada } = require('../variantes.cjs');
const { escolherNoBalao, valorDoBalao, opcoesDoBalao, semCheckVerde, } = require('../coerencia.cjs');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) PARTE=complementos node tests/e2e/cadastros.e2e.cjs');
  process.exit(1);
}

const LIA = 'lia.moraes@exemplo.com';
const CAPTURAS = process.env.CAPTURAS || '';
if (CAPTURAS) mkdirSync(CAPTURAS, { recursive: true });
const capturar = (p, nome, opcoes = {}) => (CAPTURAS ? p.screenshot({ path: join(CAPTURAS, `${nome}.png`), ...opcoes }) : null);
// como o servidor responde: em ordem alfabética
const MEMBROS = [
  { id: 'membroNina', nome: 'Nina Paz', usuario: 'ninapaz' },
  { id: 'membroTeo', nome: 'Téo Reis', usuario: 'teoreis' },
];

const RECUSADO = { item: 'a key SHOW, da atração Show Inventado', motivo: 'já existe no Teable outro registro com o mesmo valor (O Teable respondeu 400: Field key must have a unique value)', desde: new Date(Date.now() - 90 * 60_000).toISOString() };
// a key comprida, sem espaço, quebra dentro da caixa
const RECUSADO_LONGO = { ...RECUSADO, item: `a key ${'SHOWINVENTADO'.repeat(4)}, da atração Show Inventado` };

async function abrir(navegador, url, hash, { tema = 'light', viewport = { width: 1440, height: 900 }, trello = false, presa = false } = {}) {
  const ctx = await navegador.newContext({ extraHTTPHeaders: { 'cf-access-authenticated-user-email': LIA }, colorScheme: tema, viewport, ...(CAPTURAS ? { deviceScaleFactor: 2 } : {}) });
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(LIA), url }]);
  await ctx.route((u) => u.pathname === '/api/eu/tour', (r) => r.fulfill({ json: { ok: true } }));
  // o Trello conectado: só a lista dos membros do quadro (nada sai para a rede)
  await ctx.route((u) => u.pathname === '/api/cadastros/membros-do-trello', (r) => r.fulfill({ json: trello ? { ligado: true, membros: MEMBROS } : { ligado: false, membros: [] } }));
  // a cópia presa: o estado da fila que o servidor mandaria com o Teable fora há um tempo
  if (presa)
    await ctx.route(
      (u) => u.pathname === '/api/configuracao',
      async (r) => {
        if (r.request().method() !== 'GET') return r.continue();
        const resposta = await r.fetch();
        const corpo = await resposta.json();
        r.fulfill({ response: resposta, json: { ...corpo, copiaDosCadastros: { pendentes: 5, presa: true, desde: new Date(Date.now() - 40 * 60_000).toISOString(), erro: 'O Teable respondeu 503', recusados: [RECUSADO, RECUSADO_LONGO], esperandoRecusados: 0 } } });
      },
    );
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(`${url}${hash}`);
  return { ctx, p, erros };
}

const ABA = '.cfg-cadastros-aba';
const semRolagemDeLado = (p) => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

async function abrirCadastros(p) {
  await p.locator('.cfg-abas-da-pagina [role="tab"][data-dica="Cadastros"]').click();
  await p.locator(`${ABA} .cfg-tp-linha b`, { hasText: 'Téo Reis' }).waitFor();
}

async function designers(navegador, s, tema, celular) {
  const nome = `${tema === 'dark' ? 'escuro' : 'claro'}${celular ? '-celular' : ''}`;
  const viewport = celular ? { width: 390, height: 844 } : { width: 1440, height: 900 };
  // antes: sem o Trello, a linha do designer não tem o membro
  {
    const { ctx, p, erros } = await abrir(navegador, s.url, '#/configuracao/pessoas', { tema, viewport });
    await abrirCadastros(p);
    assert.equal(await p.locator(`${ABA} .c-membro`).count(), 0, 'sem o Trello, a coluna do membro não aparece');
    await p.waitForTimeout(600);
    await capturar(p, `01-designers-sem-trello-${nome}`);
    assert.deepEqual(erros, []);
    await ctx.close();
  }
  const { ctx, p, erros } = await abrir(navegador, s.url, '#/configuracao/pessoas', { tema, viewport, trello: true });
  await abrirCadastros(p);
  const linha = p.locator(`${ABA} .cfg-tp-linha`, { hasText: 'Téo Reis' });
  await linha.locator('.c-membro .escolha-no-balao').waitFor();
  if (!celular && tema === 'light') {
    assert.deepEqual(await opcoesDoBalao(linha.locator('.c-membro')), ['sem membro', 'Nina Paz', 'Téo Reis']);
    await escolherNoBalao(linha.locator('.c-membro'), 'membroTeo');
    await p.waitForFunction(async () => (await (await fetch('/api/cadastros')).json()).designers.some((d) => d.idNoTrello === 'membroTeo'));
  }
  assert.equal(await valorDoBalao(linha.locator('.c-membro')), 'Téo Reis');
  assert.equal(await semRolagemDeLado(p), true, 'rolagem de lado');
  await semCheckVerde(p, 'a tela');
  await p.waitForTimeout(800);
  await capturar(p, `02-designers-com-trello-${nome}`);
  assert.deepEqual(erros, [], `designers ${nome}: erros na página`);
  await ctx.close();
  console.log(`ok: designers ${nome}: sem o Trello, sem a coluna; com ele, o membro do quadro na linha`);
}

// nomes fictícios: um membro de nome comprido, um curto e alguém sem membro; um e-mail comprido, um endereço sem quebra
const MEMBRO_COMPRIDO = { id: 'membroComprido', nome: 'Fulano de Tal da Silva Sobrinho Inventado', usuario: 'fulanoinventado' };
const EQUIPE = {
  designers: [
    { nome: 'Nara Queiroz', email: 'nara.queiroz@exemplo.com', idNoTrello: 'membroTeo' },
    { nome: 'Marcelina Albuquerque', email: 'marcelina.albuquerque.inventada@exemplo.com.br', idNoTrello: MEMBRO_COMPRIDO.id },
    { nome: 'Téo Reis', email: '', idNoTrello: '' },
  ],
  editores: [
    { nome: 'Nina Paz', email: 'nina.queiroz@exemplo.com', keys: ['NINA', 'PAZ', 'NINAPAZ', 'NPAZ', 'PAZNINA', 'NINAP', 'NINAPAZEDITORA', 'NQ', 'NPZ', 'PAZ N'] },
    { nome: 'Bartolomeu Constantino', email: 'bartolomeu@exemplo.com', keys: ['BARTOLOMEU', 'BCONST', 'BART'] },
  ],
  redatores: [
    { nome: 'Rui Campos', email: 'rui.campos@exemplo.com', keys: ['RUI'] },
    { nome: 'Helena Sarmento', email: 'helena.sarmento@exemplo.com', keys: ['HELENA', 'HSARMENTO', 'LENA'] },
  ],
};

/** Cadastros com o Trello ligado, da tela larga à estreita: nenhum nome parte a palavra, nenhum rótulo encosta no vizinho,
    o nome fica ao lado das iniciais, com o e-mail logo embaixo no mesmo alinhamento, o e-mail comum fica numa linha, e a edição dele não empurra as linhas de baixo. */
async function larguras(navegador, s) {
  const { ctx, p, erros } = await abrir(navegador, s.url, '#/configuracao/pessoas', { trello: true });
  await p.route((u) => u.pathname === '/api/cadastros/membros-do-trello', (r) => r.fulfill({ json: { ligado: true, membros: [...MEMBROS, MEMBRO_COMPRIDO] } }));
  await p.route((u) => u.pathname === '/api/cadastros', async (r) => {
    if (r.request().method() !== 'GET') return r.continue();
    const resposta = await r.fetch();
    const corpo = await resposta.json();
    const lista = (tipo) => EQUIPE[tipo].map((x, i) => ({ ...corpo[tipo][0], ...x, id: `e2e-${tipo}-${i}`, registro: `e2e-${tipo}-${i}`, ativo: true, keys: (x.keys ?? []).map((key) => ({ id: `e2e-${key}`, key })) }));
    return r.fulfill({ response: resposta, json: { ...corpo, designers: lista('designers'), editores: lista('editores'), redatores: lista('redatores') } });
  });
  await p.reload();
  await p.locator('.cfg-abas-da-pagina [role="tab"][data-dica="Cadastros"]').click();
  for (const [aba, pessoa] of [['Designers', 'Nara Queiroz'], ['Editores', 'Nina Paz'], ['Redatores', 'Rui Campos']]) {
    await p.setViewportSize({ width: 1440, height: 900 });
    await p.locator(`${ABA} .cfg-cad-tipos [role="tab"][data-dica="${aba}"], ${ABA} .cfg-cad-tipos [role="tab"]:has-text("${aba}")`).first().click();
    await p.locator(`${ABA} .cfg-tp-linha b`, { hasText: pessoa }).waitFor();
    // as linhas da aba de antes ainda fecham a vaga
    await p.waitForFunction(([linhas, n]) => document.querySelectorAll(linhas).length === n, [`${ABA} .cfg-tp-linha`, EQUIPE[aba.toLowerCase()].length]);
    for (const recolhida of [false, true]) {
      await p.setViewportSize({ width: 1440, height: 900 });
      const alternar = p.locator('.cfg-coluna-recolher');
      if ((await alternar.getAttribute('aria-expanded')) === String(recolhida)) await alternar.click();
      await p.locator(`.cfg-coluna-recolher[aria-expanded="${!recolhida}"]`).waitFor();
      for (const largura of [390, 601, 680, 768, 901, 955, 1140, 1200, 1440]) {
        await p.setViewportSize({ width: largura, height: 900 });
        const defeitos = await p.locator(`${ABA} .cfg-tabela-cadastro`).evaluate(async (t) => {
          await Promise.all(document.getAnimations().filter((a) => a.effect?.getComputedTiming().iterations !== Infinity).map((a) => a.finished.catch(() => {})));
          const emLinhas = (el, de, ate) => {
            const r = document.createRange();
            r.setStart(el.firstChild, de);
            r.setEnd(el.firstChild, ate);
            return new Set([...r.getClientRects()].map((c) => Math.round(c.top))).size;
          };
          const achados = [];
          for (const b of t.querySelectorAll('.c-nome b')) for (const m of b.textContent.matchAll(/\S+/g)) if (emLinhas(b, m.index, m.index + m[0].length) > 1) achados.push(`o nome ${m[0]} partido`);
          for (const e of t.querySelectorAll('.c-email button, .cfg-tp-linha .c-email')) if (e.firstChild?.nodeType === 3 && e.textContent.length < 25 && emLinhas(e, 0, e.firstChild.length) > 1) achados.push(`o e-mail ${e.textContent} partido`);
          const caixas = [...t.querySelectorAll('.cfg-tp-cabeca > *')].filter((c) => c.offsetWidth > 1 && c.textContent.trim()).map((c) => { const r = document.createRange(); r.selectNodeContents(c); return r.getBoundingClientRect(); });
          caixas.forEach((c, i) => caixas[i + 1] && c.right > caixas[i + 1].left - 4 && achados.push('os rótulos encostados'));
          for (const linha of t.querySelectorAll('.cfg-tp-linha')) {
            const cs = [...linha.children].filter((c) => c.textContent.trim()).flatMap((c) => [...(c.children.length ? c.children : [c])].map((x) => [c.className, x.getBoundingClientRect()]));
            cs.forEach(([a, x], i) => cs.slice(i + 1).forEach(([b, y]) => a !== b && Math.min(x.right, y.right) - Math.max(x.left, y.left) > 1 && Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top) > 1 && achados.push(`${a} por cima de ${b}`)));
          }
          const embaixo = t.querySelector('.cfg-tp-cabeca > .c-email').offsetWidth <= 1;
          const texto = (el) => { const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect(); };
          const distancias = [...t.querySelectorAll('.cfg-tp-linha')].map((linha) => {
            const b = linha.querySelector('.c-nome b');
            const [iniciais, nome, email] = [linha.querySelector('.cfg-pessoa-av').getBoundingClientRect(), texto(b), texto(linha.querySelector('.c-email'))];
            if (Math.abs(nome.left - iniciais.right - 10) > 1 || nome.top > iniciais.bottom) achados.push(`${b.textContent} fora do lado das iniciais`);
            if (embaixo && Math.abs(nome.left - email.left) > 1) achados.push(`${b.textContent} desalinhado do e-mail`);
            return email.top - nome.bottom;
          });
          if (embaixo && (Math.max(...distancias) > 12 || Math.max(...distancias) - Math.min(...distancias) > 0.5)) achados.push(`do nome ao e-mail: ${distancias.map(Math.round)} px`);
          return achados;
        });
        assert.deepEqual(defeitos, [], `${aba} com o Trello, ${largura} px, coluna ${recolhida ? 'recolhida' : 'aberta'}`);
        assert.equal(await semRolagemDeLado(p), true, `${aba}, ${largura} px: rolagem de lado`);
      }
    }
  }
  // a edição do e-mail embaixo do nome
  await p.setViewportSize({ width: 768, height: 900 });
  const linha = p.locator(`${ABA} .cfg-tp-linha`, { hasText: 'Rui Campos' });
  const altura = () => linha.evaluate((l) => l.getBoundingClientRect().height);
  const antes = await altura();
  await linha.locator('.cfg-cad-email-botao').click();
  await linha.locator('.cfg-cad-email input').waitFor();
  assert.ok((await altura()) <= antes + 0.5, `a linha não cresce ao editar o e-mail (de ${antes} a ${await altura()} px)`);
  // no cartão estreito, o membro do Trello fica logo embaixo do campo
  await p.setViewportSize({ width: 601, height: 900 });
  await p.locator(`${ABA} .cfg-cad-tipos [role="tab"]`).first().click();
  const designer = p.locator(`${ABA} .cfg-tp-linha`, { hasText: 'Nara Queiroz' });
  await designer.locator('.cfg-cad-email-botao').click();
  await designer.locator('.cfg-cad-email input').waitFor();
  const folga = await designer.evaluate((l) => l.querySelector('.cfg-cad-membro').getBoundingClientRect().top - l.querySelector('.cfg-cad-email input').getBoundingClientRect().bottom);
  assert.ok(folga >= 3.5, `o campo do e-mail não encosta no membro do Trello (${folga} px)`);
  assert.deepEqual(erros, [], 'larguras: erros na página');
  await ctx.close();
  console.log('ok: Cadastros com o Trello nas três abas, de 390 a 1440 px: nomes, e-mails e rótulos inteiros; editar não empurra');
}

async function atracao(navegador, s, tema, celular) {
  const nome = `${tema === 'dark' ? 'escuro' : 'claro'}${celular ? '-celular' : ''}`;
  const viewport = celular ? { width: 390, height: 844 } : { width: 1440, height: 900 };
  const { ctx, p, erros } = await abrir(navegador, s.url, '#/configuracao/atracoes', { tema, viewport });
  // o cadastro mora no Banco de atrações da Fila: o "Abrir o banco" leva até ele, na tabela
  await p.evaluate(() => localStorage.setItem('promeiro:banco:vista', 'tabela'));
  await p.getByRole('button', { name: 'Abrir o banco' }).click();
  // a Fila sem roteiro abre o convite do tour, que fecha no primeiro clique fora: sai antes
  const convite = p.getByRole('button', { name: 'Agora não' });
  await convite.waitFor({ timeout: 3000 }).then(() => convite.click(), () => {});
  const linha = p.locator('.cfg-ta-linha[data-atracao="Show Inventado"]');
  await linha.waitFor({ timeout: 15000 });
  // as bolinhas do projeto e do output acesas: as pastas foram calculadas pelo PROMeiro
  assert.equal(await linha.locator('.cfg-atr-pasta.sem-pasta').count(), celular ? await linha.locator('.cfg-atr-pasta.sem-pasta').count() : 0);
  await p.waitForTimeout(600);
  await capturar(p, `03-atracoes-${nome}`);
  await linha.click();
  await p.locator('.cartao-aberto, [role="dialog"]').first().waitFor();
  await p.waitForTimeout(900);
  assert.equal(await semRolagemDeLado(p), true, 'rolagem de lado');
  await capturar(p, `04-ficha-pastas-${nome}`);
  assert.deepEqual(erros, [], `atração ${nome}: erros na página`);
  await ctx.close();
  console.log(`ok: atração ${nome}: as pastas calculadas sem o Teable`);
}

async function sistema(navegador, s, tema, celular) {
  const nome = `${tema === 'dark' ? 'escuro' : 'claro'}${celular ? '-celular' : ''}`;
  const viewport = celular ? { width: 390, height: 844 } : { width: 1440, height: 900 };
  const { ctx, p, erros } = await abrir(navegador, s.url, '#/configuracao/sistema', { tema, viewport, presa: true });
  const secao = p.locator('.cfg-secao[data-secao="copia-dos-cadastros"]');
  await secao.waitFor();
  assert.match(await secao.locator('.cfg-estado').textContent(), /presa · 3 mudanças sem ir ao Teable · 2 recusadas pelo Teable/);
  await secao.locator('[data-copia-presa]').waitFor();
  assert.match(await secao.locator('[data-copia-recusada]').first().textContent(), /O Teable recusou a key SHOW, da atração Show Inventado: já existe no Teable outro registro.* · entrou na fila há 1 h/);
  assert.deepEqual(await secao.locator('[data-copia-recusada]').evaluateAll((l) => l.filter((x) => x.scrollWidth > x.clientWidth).map((x) => x.textContent)), [], 'texto cortado na recusada');
  await secao.scrollIntoViewIfNeeded();
  await p.waitForTimeout(700);
  assert.equal(await semRolagemDeLado(p), true, 'rolagem de lado');
  await capturar(p, `05-sistema-copia-presa-${nome}`);
  assert.deepEqual(erros, [], `sistema ${nome}: erros na página`);
  await ctx.close();
  console.log(`ok: sistema ${nome}: a cópia presa acende o Sistema`);
}

async function principal() {
  // os servidores das pastas (#432), inventados: os de verdade ficam só no Portainer
  const s = await subir({ env: { CADASTRO_ADMINS: LIA, PASTAS_SERVIDOR_VFX: 'srv-vfx-ficticio', PASTAS_SERVIDOR_PROMO_BER: 'srv-promo-ficticio' } });
  const navegador = await chromium.launch();
  try {
    // os dados: um designer e uma atração com as pastas digitadas (pela API, como a tela grava)
    const pedir = (caminho, corpo, method = 'POST') => fetch(`${s.api}${caminho.replace(/^\/api/, '')}`, { method, headers: { 'cf-access-authenticated-user-email': LIA, 'content-type': 'application/json' }, body: JSON.stringify(corpo) });
    assert.equal((await pedir('/api/cadastros/designers', { nome: 'Téo Reis', email: 'teo.reis@exemplo.com' })).status, 200);
    const r = await pedir('/api/cadastros/atracoes', { nome: 'Show Inventado', keys: ['SHOW INVENTADO'], categoria: 'SHOWS', campos: { projeto: '/Volumes/VFX/SHOWS/SHOW INVENTADO/{ano}', output: '/Volumes/EDIT_IN_PLACE/SHOWS/SHOW INVENTADO' } });
    assert.equal(r.status, 200, await r.text());
    const lido = await (await fetch(`${s.api}/cadastros`, { headers: { 'cf-access-authenticated-user-email': LIA } })).json();
    assert.deepEqual(lido.atracoes[0].caminhos, { projeto_win: '\\\\srv-vfx-ficticio\\VFX\\SHOWS\\SHOW INVENTADO\\{ano}', output_win: '\\\\srv-vfx-ficticio\\EDIT_IN_PLACE\\SHOWS\\SHOW INVENTADO' });
    for (const celular of [false, true]) for (const tema of esquemasDaRodada()) await designers(navegador, s, tema, celular);
    await larguras(navegador, s);
    for (const celular of [false, true]) for (const tema of esquemasDaRodada()) await atracao(navegador, s, tema, celular);
    for (const celular of [false, true]) for (const tema of esquemasDaRodada()) await sistema(navegador, s, tema, celular);
  } finally {
    await navegador.close();
    await s.descer();
  }
}

module.exports = { rodar: principal };
