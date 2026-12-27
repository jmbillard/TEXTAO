// Ponta a ponta da troca Marcações ⇄ Original na revisão (#306), rodado à parte do vitest: `npm run e2e:troca-do-original`.
//
// Sobe o servidor e o Vite como os outros e2e (banco temporário, dados fictícios, nada sai para a rede), guarda como
// original de um roteiro um .docx dos fixtures e abre a revisão. No computador e no celular, nos 5 estilos, no claro e no escuro (na conferência, só o Clássico no claro;
// o resto roda no modo visual, #554):
//   - no Original, sai a folha de trás (o papel, a borda e a sombra da folha): fica só a página do Word, na largura da
//     coluna (com a proporção da página), sem nada vazar da tela e sem barra de rolagem sobre canto arredondado;
//   - o seletor do canto fica no lugar, sobre a página do Word, sem cobrir nenhuma linha do texto dela.
// No Clássico claro, a troca anima com as Vagas (a página que sai fecha a vaga dela e a que entra abre a sua; a vaga com
// a animação rodando e o tamanho passando pelo meio), pelo clique e pelo teclado, e o estado final é o certo; com o
// movimento reduzido, a troca é direta.
//
// Precisa do Playwright com o Chromium, instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:troca-do-original
// Com QUADROS=pasta, grava os quadros da troca (o screencast do Chromium); com CAPTURAS=pasta, a tela nas duas vistas.
const { readFileSync } = require('node:fs');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { subir } = require('./tour.e2e.cjs');
const { movimentoDaVaga, vagaSemSalto, rolagemNosCantos } = require('./coerencia.cjs');
const { variantes, ESTILOS } = require('./variantes.cjs');

let chromium, devices;
try {
  ({ chromium, devices } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:troca-do-original');
  process.exit(2);
}

const RAIZ = join(__dirname, '..', '..');
const LIA = 'lia.moraes@exemplo.com';
const ID = 'trocaoriginal1';
const ARQUIVO = 'Encontro_27_10.docx';
const QUADROS = process.env.QUADROS || '';
const CAPTURAS = process.env.CAPTURAS || '';
if (CAPTURAS) mkdirSync(CAPTURAS, { recursive: true });
const foto = async (p, nome) => CAPTURAS && p.screenshot({ path: join(CAPTURAS, `${nome}.png`) });
const h = { 'content-type': 'application/json', 'cf-access-authenticated-user-email': LIA };
const isoLocal = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

async function semear(api) {
  const d = new Date();
  const dia = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 2);
  const meta = { claquete: `ENCONTRO ${dia.getDate()}/${dia.getMonth() + 1}`, titulo: 'Encontro', programa: 'Programa Fictício', tipoPrograma: 'variedades', dataExibicao: isoLocal(dia), capitulo: null, edicao: '', praca: 'G5', redator: 'Redator Fictício', editor: '', locutor: '', selo: '', duracaoAlvoSeg: null, duracaoModo: 'fechar', layout: 'instrucoes_texto', status: 'rascunho', revisar: ['editor'] };
  const par = (t) => ({ type: 'paragraph', content: [{ type: 'text', text: t }] });
  const doc = { type: 'doc', content: Array.from({ length: 12 }, (_, i) => par(i % 2 ? `TEXTO FICTÍCIO DA LOCUÇÃO ${i}` : `Instrução fictícia ${i}.`)) };
  const agora = new Date().toISOString();
  const r = await fetch(`${api}/roteiros/${ID}`, { method: 'PUT', headers: h, body: JSON.stringify({ roteiro: { id: ID, meta, doc, revisao: 1, criadoEm: agora, atualizadoEm: agora }, nArtes: 0 }) });
  if (!r.ok) throw new Error(`semear ${ID}: ${r.status} ${await r.text()}`);
  const o = await fetch(`${api}/roteiros/${ID}/original`, {
    method: 'PUT',
    headers: { 'cf-access-authenticated-user-email': LIA, 'content-type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'x-arquivo': ARQUIVO },
    body: readFileSync(join(RAIZ, 'tests', 'fixtures', ARQUIVO)),
  });
  if (!o.ok) throw new Error(`original ${ID}: ${o.status} ${await o.text()}`);
  await fetch(`${api}/eu/tour`, { method: 'POST', headers: h });
}

const botao = (p, vista) => p.locator(`.vista-folha button[data-vista="${vista}"]`);

/** O que a tela mostra no Original: a folha, a página do Word, o seletor e as linhas do texto que ele cobre. */
function medirOriginal() {
  const folha = document.querySelector('.folha');
  const cs = getComputedStyle(folha);
  const f = folha.getBoundingClientRect();
  const paginas = [...document.querySelectorAll('.visor-docx .docx-page')].map((x) => x.getBoundingClientRect());
  const pg = paginas[0];
  const sel = document.querySelector('.vista-folha').getBoundingClientRect();
  const cruza = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
  const linhas = [...document.querySelectorAll('.visor-docx .docx-line')].filter((l) => l.textContent.trim()).map((l) => {
    const r = document.createRange();
    r.selectNodeContents(l);
    return r.getBoundingClientRect();
  });
  return {
    fundo: cs.backgroundImage === 'none' && /rgba\(0, 0, 0, 0\)|transparent/.test(cs.backgroundColor),
    sombra: cs.boxShadow,
    borda: cs.borderTopColor,
    textoVisivel: !!document.querySelector('.vista-do-texto:not([hidden])'),
    folha: { left: f.left, right: f.right, top: f.top, largura: folha.clientWidth },
    pagina: pg && { left: pg.left, right: pg.right, top: pg.top, width: pg.width, height: pg.height },
    nPaginas: paginas.length,
    seletorNaPagina: !!pg && sel.left >= pg.left && sel.right <= pg.right && sel.top >= pg.top && sel.bottom <= pg.bottom,
    seletorAcimaDaPagina: !!pg && sel.bottom <= pg.top + 0.5,
    linhasCobertas: linhas.filter((l) => cruza(l, sel)).length,
    vaza: document.documentElement.scrollWidth > window.innerWidth,
  };
}

async function principal() {
  const amb = await subir();
  const navegador = await chromium.launch();
  let falhou = false;
  const conferir = (ok, oque) => {
    console.log(`${ok ? 'ok  ' : 'FALHOU'} ${oque}`);
    if (!ok) falhou = true;
  };
  try {
    await semear(amb.api);
    const APARELHOS = ['computador', 'celular'];
    for (const { estilo, tema: modo, aparelho } of variantes({ temas: ['claro', 'escuro'], aparelhos: APARELHOS, estilos: ESTILOS, sempre: { aparelhos: APARELHOS } })) {
      const celular = aparelho === 'celular';
      await fetch(`${amb.api}/eu/preferencias`, { method: 'PUT', headers: h, body: JSON.stringify({ 'tema.estilo': estilo }) });
      const nome = `${estilo} ${modo} ${aparelho}`;
      const ctx = await navegador.newContext({ ...(celular ? devices['iPhone 13'] : { viewport: { width: 1440, height: 900 } }), colorScheme: modo === 'escuro' ? 'dark' : 'light', locale: 'pt-BR', extraHTTPHeaders: { 'cf-access-authenticated-user-email': LIA } });
      await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: { programas: [], redatores: [], editores: [], pauta: [] } }));
      const p = await ctx.newPage();
      const erros = [];
      p.on('pageerror', (e) => erros.push(String(e)));
      await p.goto(`${amb.url}#/r/${ID}`);
      await botao(p, 'original').waitFor({ timeout: 60000 });
      await botao(p, 'original').click();
      await p.waitForSelector('.visor-docx .docx-page', { timeout: 60000 });
      await p.waitForTimeout(900);
      await foto(p, `${estilo}-${modo}-${aparelho}-original`);
      const m = await p.evaluate(medirOriginal);
      conferir(m.fundo && m.sombra === 'none', `${nome}: no Original, sem a folha de trás (o fundo ${m.fundo ? 'some' : 'continua'}, a sombra ${m.sombra})`);
      conferir(!m.textoVisivel, `${nome}: as Marcações saíram da tela`);
      conferir(!!m.pagina && m.pagina.left >= m.folha.left - 0.5 && m.pagina.right <= m.folha.right + 0.5 && m.pagina.width >= m.folha.largura - 12, `${nome}: a página do Word na largura da coluna (${Math.round(m.pagina?.width)} de ${m.folha.largura} px)`);
      conferir(!!m.pagina && Math.abs(m.pagina.height / m.pagina.width - 297 / 210) < 0.12, `${nome}: a página com a proporção dela (${m.pagina && (m.pagina.height / m.pagina.width).toFixed(3)})`);
      // no celular, a página começa embaixo do canto (o --altura-do-canto é 0 no estilos.css)
      conferir((celular ? m.seletorAcimaDaPagina : m.seletorNaPagina) && m.linhasCobertas === 0, `${nome}: o seletor no canto, ${celular ? 'acima da' : 'sobre a'} página, sem cobrir o texto (${m.linhasCobertas} linhas cobertas)`);
      conferir(!m.vaza, `${nome}: nada vaza da tela`);
      const cantos = await rolagemNosCantos(p);
      conferir(cantos.length === 0, `${nome}: nenhuma barra de rolagem sobre canto arredondado${cantos.length ? `: ${cantos.join(' | ')}` : ''}`);

      // nas Marcações, a folha volta a ser papel
      await botao(p, 'texto').click();
      await p.locator('.vista-do-texto:not([hidden])').waitFor();
      await p.waitForTimeout(600);
      await foto(p, `${estilo}-${modo}-${aparelho}-marcacoes`);
      const papel = await p.locator('.folha').first().evaluate((f) => ({ cor: getComputedStyle(f).backgroundColor, pontos: getComputedStyle(f).backgroundImage }));
      conferir(!/rgba\(0, 0, 0, 0\)|transparent/.test(papel.cor) && (estilo !== 'classico' || papel.pontos.includes('radial-gradient')), `${nome}: nas Marcações, a folha com o papel (${papel.cor})${estilo === 'classico' ? ' e os pontos' : ''}`);
      await botao(p, 'original').click();
      await p.waitForTimeout(900);

      if (estilo === 'classico' && modo === 'claro' && !celular) {
        // pelo clique: o Original fecha a vaga dele e as Marcações abrem a delas
        const volta = await movimentoDaVaga(p, { item: '.vista-do-original', acao: () => botao(p, 'texto').click() });
        const ruinsVolta = vagaSemSalto(volta);
        conferir(ruinsVolta.length === 0, `troca para as Marcações pelo clique: a vaga do Original fecha animada${ruinsVolta.length ? `: ${ruinsVolta.join('; ')}` : ''}`);
        conferir(await p.evaluate(() => !!document.querySelector('.vista-do-texto:not([hidden])') && !!document.querySelector('.vista-do-original[hidden]') && !document.querySelector('.folha.no-original')), 'nas Marcações, o texto à vista, o original escondido e a folha de volta');
        // pelo teclado: o foco no Original e o Enter; a vaga abre animada e leva mais do que zero
        await botao(p, 'original').focus();
        const ida = await movimentoDaVaga(p, { item: '.vista-do-original', acao: () => p.keyboard.press('Enter'), filmar: QUADROS });
        const ruinsIda = vagaSemSalto(ida);
        const duracao = (() => {
          const quadros = ida.animando.map((a, i) => (a ? ida.tempos[i] : null)).filter((t) => t !== null);
          return quadros.length ? quadros[quadros.length - 1] - quadros[0] : 0;
        })();
        conferir(ruinsIda.length === 0 && duracao > 0, `troca para o Original pelo teclado: a vaga abre animada (${duracao} ms)${ruinsIda.length ? `: ${ruinsIda.join('; ')}` : ''}`);
        conferir(await p.evaluate(() => !!document.querySelector('.vista-do-original:not([hidden])') && !!document.querySelector('.vista-do-texto[hidden]') && !!document.querySelector('.folha.no-original')), 'no Original, a página do Word à vista e o texto escondido');
        // com o movimento reduzido, direto
        await p.emulateMedia({ reducedMotion: 'reduce' });
        const direta = await movimentoDaVaga(p, { item: '.vista-do-original', acao: () => botao(p, 'texto').click(), ms: 400 });
        const ruinsDireta = vagaSemSalto(direta, { reduzido: true });
        conferir(ruinsDireta.length === 0 && !direta.animando.some(Boolean), `com o movimento reduzido, a troca é direta${ruinsDireta.length ? `: ${ruinsDireta.join('; ')}` : ''}`);
      }
      conferir(erros.length === 0, `${nome}: nenhum erro na página${erros.length ? `: ${erros.join(' | ')}` : ''}`);
      await ctx.close();
    }
  } catch (e) {
    conferir(false, e instanceof Error ? e.message : String(e));
  } finally {
    await navegador.close();
    await amb.descer();
  }
  process.exit(falhou ? 1 : 0);
}

if (require.main === module) void principal();
