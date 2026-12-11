// Ponta a ponta do card sem referência a arquivo de roteiro (#472), rodado à parte do vitest:
// `NODE_PATH=$(npm root -g) PARTE=sem-arquivo-no-card node tests/e2e/card-texto.e2e.cjs`.
//
// Decisão do usuário (04/12/2026): o roteiro é sempre embutido no card, então nenhum card mostra o arquivo de roteiro.
// Sobe o servidor e o Vite como os outros e2e (banco e pasta temporários, portas livres, nada sai para a rede), com o
// Teable falso e a Produção fictícia "SUPERCHEF 5/12 SP", cujas versões do roteiro vieram de arquivos (o motivo guardado
// traz o nome de um .docx, de um .rtf e de um .pdf). No computador e no celular, na visão da designer (o card do design)
// e na do editor (o card da edição), com o texto aberto e recolhido, confere que o texto visível do card (e as dicas,
// os `title` e os `aria-label`) não tem ".docx", ".rtf", ".pdf" nem "do arquivo". O dado continua guardado.
// Com CAPTURAS=<pasta>, guarda as capturas. Nomes, e-mails e ids fictícios.
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { abrirCard } = require('../chegar.cjs');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) PARTE=sem-arquivo-no-card node tests/e2e/card-texto.e2e.cjs');
  process.exit(2);
}
const CAPTURAS = process.env.CAPTURAS || '';


const ARQUIVO = 'superchef-final.docx';
const PROIBIDO = /\.docx|\.rtf|\.pdf|do arquivo/i;
const DESCRICAO = 'Usar o **logo novo** do programa, na versão clara, e o fundo da cozinha. Asterisco no fim: classificação no pé. Uma palavra comprida para quebrar dentro da caixa: supercalifragilisticoexpialidocioso-da-cozinha-do-programa.';
const { LIA, EDU, VOCAB, ID, subirComTeable, semear: semearComum } = require('./comum.cjs');

const semear = (s) =>
  semearComum(s, {
    // #508: a V2 do roteiro (a V1 não aparece na linha da versão)
    // as versões que vieram de arquivos: o nome deles não vai em nenhum lugar do card
    versoes: [
      ['O REALITY MAIS SABOROSO DA TV.', undefined, 'DOZE CHEFS, UMA COZINHA SÓ: '],
      ['O REALITY MAIS SABOROSO DA TV.', 'exportou', 'DOZE CHEFS, UMA COZINHA SÓ: '],
      ['O REALITY MAIS SABOROSO DA TELEVISÃO.', `enviado: do arquivo ${ARQUIVO}`],
      ['O REALITY MAIS SABOROSO DA TELEVISÃO!', 'enviado: texto novo (superchef-v2.rtf) e do arquivo superchef-v3.pdf'],
    ],
    meta: { locutor: 'Rui Voz', selo: 'Verifique a classificação indicativa', versao: 2 },
    descricao: DESCRICAO,
  });






const TAMANHOS = [
  ['computador', { width: 1440, height: 900 }],
  ['celular', { width: 390, height: 844 }],
];
const VISOES = [
  ['design', LIA, 'designer'],
  ['edicao', EDU, 'designer'],
];

async function abrir(nav, s, tamanho, email, rota) {
  const celular = tamanho.width < 600;
  const ctx = await nav.newContext({ viewport: tamanho, isMobile: celular, hasTouch: celular, deviceScaleFactor: CAPTURAS ? 2 : 1, extraHTTPHeaders: { 'cf-access-authenticated-user-email': email } });
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(email), url: s.url }]);
  await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(`${s.url}#/${rota}/producoes`);
  await abrirCard(p, { claquete: 'SUPERCHEF' });
  const painel = p.getByRole('dialog');
  await painel.locator('.cu-pe-tempo').waitFor();
  await painel.locator('.cu-texto-caixa, .cu-secao[data-secao="texto"]').first().waitFor();
  await assentar(p);
  return { ctx, p, painel, erros };
}
/** Espera as animações e transições do card acabarem. */
const assentar = (p) => p.locator('.card-aberto').evaluate((e) => Promise.all(e.getAnimations({ subtree: true }).filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished.catch(() => {}))));
const capturar = async (p, nome) => {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  await p.waitForTimeout(250);
  await p.screenshot({ path: join(CAPTURAS, `${nome}.png`) });
};
const tocar = async (loc, celular) => (celular ? loc.tap() : loc.click());

/** Tudo o que a pessoa lê no card: o texto visível, as dicas (`data-dica`, o `title` depois da Dica, #502) e os rótulos (`aria-label`). */
const oQueSeLe = (painel) =>
  painel.evaluate((raiz) => {
    const visivel = (e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
    const dicas = [...raiz.querySelectorAll('[data-dica], [aria-label]')].filter(visivel).flatMap((e) => [e.getAttribute('data-dica'), e.getAttribute('aria-label')].filter(Boolean));
    return { texto: raiz.innerText, dicas };
  });

async function conferir(painel, nome) {
  const { texto, dicas } = await oQueSeLe(painel);
  assert.ok(!PROIBIDO.test(texto), `${nome}: o texto visível do card não tem o arquivo de roteiro (${(texto.match(PROIBIDO) || [])[0]})`);
  const ruim = dicas.find((d) => PROIBIDO.test(d));
  assert.ok(!ruim, `${nome}: as dicas do card não têm o arquivo de roteiro (${ruim})`);
  assert.match(texto, /V\d/, `${nome}: a versão continua à vista (#508: a do roteiro, V2)`);
}

async function umaVisao(nav, s, [nomeDoTamanho, tamanho], [nomeDaVisao, email, rota]) {
  const nome = `${nomeDaVisao}-${nomeDoTamanho}`;
  const celular = tamanho.width < 600;
  const { ctx, p, painel, erros } = await abrir(nav, s, tamanho, email, rota);
  // no celular e no card do editor (#459, o Roteiro entre as seções), o texto começa recolhido; no computador, o da
  // designer abre ao lado
  const noLugar = celular || nomeDaVisao === 'edicao';
  if (noLugar) {
    await tocar(painel.locator('#cu-rotulo-texto'), celular);
    await painel.locator('.cu-texto-caixa').waitFor();
    await assentar(p);
  }
  // aberto, a linha curta da versão (#459: a versão e o quando; o "enviou o texto" fica na linha do tempo)
  const linha = await painel.locator('.cu-texto-sobre').innerText();
  assert.match(linha, /^V\d+ · \S+ \d{2}:\d{2}/, `${nome}: a linha da versão (${linha})`);
  assert.doesNotMatch(linha, /enviou o texto/, `${nome}: a linha da versão curta (${linha})`);
  await conferir(painel, `${nome} aberto`);
  await capturar(p, `${nome}-aberto`);
  // recolhido
  if (noLugar) await tocar(painel.locator('#cu-rotulo-texto'), celular);
  else await tocar(painel.locator('#cu-rotulo-texto-ao-lado'), false);
  await painel.locator('.cu-secao[data-secao="texto"].fechada').waitFor();
  await assentar(p);
  await conferir(painel, `${nome} recolhido`);
  await capturar(p, `${nome}-recolhido`);
  // volta como estava (a preferência é guardada por pessoa)
  if (!noLugar) {
    await tocar(painel.locator('#cu-rotulo-texto'), false);
    await painel.locator('.cu-texto-caixa').waitFor();
  }
  assert.deepEqual(erros, [], `${nome}: sem erros na página`);
  await ctx.close();
}

async function principal() {
  const s = await subirComTeable();
  await semear(s);
  const nav = await chromium.launch();
  let falhou = false;
  try {
    for (const t of TAMANHOS) for (const v of VISOES) await umaVisao(nav, s, t, v);
    // o dado continua guardado: a versão guardada ainda traz o arquivo (só a exibição saiu)
    const guardado = s.db.prepare('SELECT motivo FROM versoes WHERE roteiro_id = ? AND motivo LIKE ?').all(ID, '%.docx%');
    assert.ok(guardado.length > 0, 'o motivo guardado continua com o arquivo');
    console.log('ok: nenhum card (o do design e o da edição, com o texto aberto e recolhido, no computador e no celular) mostra o arquivo de roteiro: nem .docx, .rtf, .pdf, nem "do arquivo"');
  } catch (e) {
    falhou = true;
    console.error(e);
  } finally {
    await nav.close();
    await s.descer();
  }
  process.exit(falhou ? 1 : 0);
}
module.exports = { rodar: principal };
