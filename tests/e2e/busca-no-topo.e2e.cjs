// Ponta a ponta da busca no topo (#209), rodado à parte do vitest: `npm run e2e:busca-no-topo`.
//
// A ronda pelas telas, no computador, no tablet (escuro) e no celular: a lupa fica na barra do topo do app, à esquerda do perfil, e no
// mesmo lugar (x e y, no máximo 1 px) na fila (com a Agenda), nas Produções, nas Campanhas e na página de uma
// campanha, nos Roteiros, na Pauta, no Montar a pauta, nos Cadastros e na Configuração (as Pessoas, o banco de
// atrações, a Edição, a Arte, a Correção de grafia e o Sistema). É o lugar único dessa conferência (#558): as outras
// baterias não chamam o `lugarDaLupa`. A tela sem busca (a fila vazia, os Filmes sem nenhum filme) não mostra a lupa,
// mas guarda o lugar dela. Em cada tela, o "/" abre a lupa do topo, o texto
// chega à tela (o resultado aparece nela, como antes) e o Esc limpa. No celular, a lupa aberta cobre a barra.
// Nas larguras em que a barra enche (601 a 640 px, 761 a 809 px, 1001 px), no Clássico e no Retrô, a lupa e o perfil
// também não saem do lugar, nem com colegas na Fila, os caminhos fechados estreitam sem passar por cima de nada
// e as bolinhas dos colegas têm as iniciais inteiras: as que não cabem vão no "+N".
//
// Precisa do Playwright com o Chromium. Instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:busca-no-topo
// Com CAPTURAS=pasta, grava as capturas de cada tela (densidade 2), com a lupa fechada e aberta.
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { subir } = require('./tour.e2e.cjs');
const { lugarDaLupa, foraDoLugar } = require('./coerencia.cjs');
const RAIZ = join(__dirname, '..', '..');

let chromium, devices;
try {
  ({ chromium, devices } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:busca-no-topo');
  process.exit(2);
}

const CHEFE = 'chefe.ficticia@exemplo.com';
const CAPTURAS = process.env.CAPTURAS || '';
const VOCAB = { programas: [], redatores: [], editores: [], pauta: [] };
const DIA = 86_400_000;
const agora = Date.now();
const dm = (n) => new Date(agora + n * DIA).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit' });
const diaSP = (n) => new Date(agora + n * DIA).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
const ha = (n) => new Date(agora - n * DIA).toISOString();
const card = (n) => `c0ffee${String(n).padStart(18, '0')}`;
const linha = (id, fields) => ({ id, fields: { status: '[]', designers: null, arquivado: false, entregue: false, praca: null, filme: null, ...fields } });
const ARTE = [
  linha('recBuscaE2e1', { card_ID: card(1), claquete: `Novela Aurora Teaser ${dm(3)} SP`, artes: 'HOJE', data_entrada: ha(1) }),
  linha('recBuscaE2e2', { card_ID: card(2), claquete: `Cozinha de Vó ${dm(2)} SP`, artes: 'VINHETA', data_entrada: ha(1) }),
];
const sp = (dia, h) => new Date(`${dia}T${h}:00-03:00`).toISOString();
const PAUTA = [{ id: 'recPautaBusca1', fields: { claquete: `Cozinha de Vó ${dm(1)}`, key: 'COZINHA DE VO', editor: { id: 'recCarla', title: 'Carla Noite' }, data: sp(diaSP(1), '00:00'), expediente_inicio: sp(diaSP(1), '06:00'), expediente_fim: sp(diaSP(1), '15:00'), anotacao: null, alterado_em: ha(0) } }];

/** A ordem dos caminhos do topo (#238): a de todas as áreas, com o Hoje (#269) primeiro e as telas de todo mundo por
    último, sem nada entre eles (#335: sem a bolinha separadora; o "•" aqui é qualquer filho que não é caminho). */
const ORDEM_DOS_CAMINHOS = ['topo-hoje', 'topo-agenda', 'topo-producoes', 'topo-filmes', 'topo-campanhas', 'topo-roteiros', 'topo-pauta'];
/** As telas da ronda: o endereço, o que mostra que a tela chegou e o texto que a lupa busca nela. */
const TELAS = [
  // o Hoje (#269), a tela inicial
  { nome: 'hoje', hash: '#/', pronta: '.hoje-arranjo', busca: 'cozinha' },
  // a fila pelo endereço da Designer: a ronda passa pelas áreas do Redator e do Editor, e a área fica lembrada
  { nome: 'fila', hash: '#/designer', pronta: '.fila-topo', busca: 'domingo' },
  { nome: 'producoes', hash: '#/designer/producoes', pronta: '.prod-cabeca', busca: 'cozinha' },
  { nome: 'campanhas', hash: '#/campanhas', pronta: '.prod-cabeca', busca: 'aurora' },
  { nome: 'campanha', hash: null, pronta: '.camp-cabeca', busca: 'teaser' },
  { nome: 'roteiros', hash: '#/roteiros', pronta: '.fila-topo', busca: 'nada' },
  // a agenda de filmes (#182) e o banco de filmes: sem nenhum filme a tela não tem busca (`vazia`) e guarda o lugar da lupa
  { nome: 'filmes', hash: '#/filmes', pronta: '.filmes-inicio, .agenda-filmes, .filmes-dias, .agenda-filmes-falha', vazia: true },
  // as áreas do Redator e do Editor (#238): a lupa também, no mesmo lugar
  { nome: 'redator', hash: '#/redator', pronta: '.meus-roteiros .fila-topo', busca: 'nada' },
  { nome: 'editor', hash: '#/editor', pronta: '.meus-roteiros .fila-topo', busca: 'nada' },
  // as Produções da edição (#236), na área Editor: "Produções · Roteiros, Pauta"
  { nome: 'editor-producoes', hash: '#/editor/producoes', pronta: '.prod-cabeca', busca: 'cozinha' },
  { nome: 'pauta', hash: '#/pauta', pronta: '.pauta-cabeca', busca: 'cozinha' },
  { nome: 'montar', hash: '#/pauta/montar', pronta: '.montar-dia', busca: 'cozinha' },
  // as Atrações da Configuração: a lupa busca nas categorias (o cadastro mora no Banco de atrações da Fila)
  { nome: 'configuracao-atracoes', hash: '#/configuracao/atracoes', pronta: '#cfg-cadastro-das-atracoes', busca: 'novela' },
  // no celular, #/configuracao é a lista das páginas: as Pessoas pelo endereço delas
  { nome: 'configuracao-pessoas', hash: '#/configuracao/pessoas', pronta: '.cfg-secao[data-secao="pessoas"] .cfg-tp-corpo', busca: 'chefe' },
  // as outras páginas da Configuração (#218): a lupa busca na página aberta
  { nome: 'configuracao-edicao', hash: '#/configuracao/edicao', pronta: '.cfg-secao[data-secao="turnos"]', busca: 'manhã' },
  { nome: 'configuracao-design', hash: '#/configuracao/design', pronta: '.cfg-secao[data-secao="turnos-arte"]', busca: 'manhã' },
  // a Correção de grafia (#277): a lupa busca nas tabelas dela
  { nome: 'configuracao-grafia', hash: '#/configuracao/grafia', pronta: '.cor-secao[data-grupo="corrigir"]', busca: 'aurora' },
  { nome: 'configuracao-sistema', hash: '#/configuracao/sistema', pronta: '.cfg-secao[data-secao="historico"]', busca: 'banco' },
];

async function abrir(navegador, url, opcoes) {
  const ctx = await navegador.newContext({ extraHTTPHeaders: { 'cf-access-authenticated-user-email': CHEFE }, ...(CAPTURAS ? { deviceScaleFactor: 2 } : {}), ...opcoes });
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(CHEFE), url }]);
  await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
  await ctx.route((u) => u.pathname === '/api/eu/tour', (r) => r.fulfill({ json: { ok: true } }));
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  return { ctx, p, erros };
}
const capturar = async (p, nome) => {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  await p.waitForTimeout(350);
  await p.screenshot({ path: join(CAPTURAS, `${nome}.png`) });
};

/** Uma ronda pelas telas num tamanho de janela: o lugar da lupa em cada uma, e o "/" que busca na tela. */
async function ronda(navegador, url, idCampanha, opcoes, sufixo) {
  const { ctx, p, erros } = await abrir(navegador, url, opcoes);
  const lugares = {};
  try {
    for (const t of TELAS) {
      await p.goto(`${url}${t.hash ?? `#/campanhas/${idCampanha}`}`);
      await p.locator(t.pronta).first().waitFor();
      if (t.vazia) {
        const guardado = await lugarDaLupa(p, { semBusca: true });
        assert.ok(guardado.ok, `${sufixo}, ${t.nome}: sem a lupa, com o lugar guardado (${JSON.stringify(guardado)})`);
        lugares[t.nome] = guardado;
        continue;
      }
      await p.locator('.lupa-do-topo .busca.lupa').waitFor();
      const lugar = await lugarDaLupa(p);
      assert.ok(lugar.ok, `${sufixo}, ${t.nome}: a lupa na barra do topo, à esquerda do perfil (${JSON.stringify(lugar)})`);
      lugares[t.nome] = lugar;
      // o caminho da tela fica à vista, mesmo com os caminhos rolando de lado na barra (celular)
      const atual = await p.evaluate(() => {
        const a = document.querySelector('.caminhos-do-topo a[aria-current="page"]');
        if (!a) return true;
        const r = a.getBoundingClientRect();
        const n = a.closest('nav').getBoundingClientRect();
        return r.left >= n.left - 1 && r.right <= n.right + 1;
      });
      assert.ok(atual, `${sufixo}, ${t.nome}: o caminho da tela à vista na barra`);
      // a ordem dos caminhos (#238), uma regra só em todas as telas e áreas: Fila, Produções, Filmes, Campanhas,
      // Roteiros e Pauta, sem nada entre eles (#335)
      const caminhos = await p.evaluate(() => [...document.querySelectorAll('.caminhos-do-topo > *')].map((e) => (e.tagName === 'A' ? e.classList[0] : '•')));
      const naOrdem = ORDEM_DOS_CAMINHOS.filter((c) => caminhos.includes(c));
      assert.deepEqual(caminhos, naOrdem, `${sufixo}, ${t.nome}: os caminhos na ordem (${caminhos.join(' ')})`);
      assert.ok(!caminhos.includes('•'), `${sufixo}, ${t.nome}: nada entre os caminhos (${caminhos.join(' ')})`);
      // a barra é a do papel em todas as telas (#587): a administradora fica com a da Designer também nas áreas do
      // Redator e do Editor e na Pauta
      if (['fila', 'redator', 'editor', 'editor-producoes', 'pauta'].includes(t.nome)) assert.ok(['topo-agenda', 'topo-producoes', 'topo-roteiros', 'topo-campanhas', 'topo-pauta'].every((c) => caminhos.includes(c)), `${sufixo}, ${t.nome}: os caminhos da Designer (${caminhos.join(' ')})`);
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1 && document.querySelector('.lupa-do-topo').getBoundingClientRect().right <= innerWidth), `${sufixo}, ${t.nome}: a lupa dentro da tela, sem rolar para o lado`);
      await capturar(p, `${t.nome}-${sufixo}`);
      // o "/" abre a lupa do topo; o texto chega à tela (o campo da tela é o do topo) e o Esc limpa
      await p.locator('body').click({ position: { x: 2, y: 200 } }).catch(() => {});
      await p.keyboard.press('/');
      const campo = p.locator('.lupa-do-topo input');
      assert.ok(await campo.evaluate((c) => c === document.activeElement), `${sufixo}, ${t.nome}: o "/" abre a lupa do topo`);
      await p.keyboard.type(t.busca);
      assert.equal(await campo.inputValue(), t.busca, `${sufixo}, ${t.nome}: o texto fica no campo`);
      assert.ok(await p.locator('.lupa-do-topo .busca.lupa.aberta').count(), `${sufixo}, ${t.nome}: a lupa aberta`);
      // a dica "Buscar /" é da lupa fechada: aberta pelo "/", não fica nada por cima da tela
      await p.locator('.dica-lugar').waitFor({ state: 'detached', timeout: 2000 }).catch(() => assert.fail(`${sufixo}, ${t.nome}: a dica ficou com a busca aberta`));
      if (sufixo === 'celular') {
        const cobre = await p.evaluate(() => {
          const b = document.querySelector('.barra-topo').getBoundingClientRect();
          const l = document.querySelector('.lupa-do-topo .busca.lupa').getBoundingClientRect();
          return l.left - b.left <= 12 && b.right - l.right <= 12;
        });
        assert.ok(cobre, `${sufixo}, ${t.nome}: aberta, a lupa cobre a barra`);
      }
      await capturar(p, `${t.nome}-${sufixo}-aberta`);
      await p.keyboard.press('Escape');
      assert.equal(await campo.inputValue(), '', `${sufixo}, ${t.nome}: o Esc limpa`);
    }
    assert.deepEqual(foraDoLugar(lugares), [], `${sufixo}: a lupa no mesmo lugar em todas as telas`);
    assert.deepEqual(erros, [], `${sufixo}: nenhum erro na página`);
    console.log(`ok   ${sufixo}: a lupa no mesmo lugar em ${Object.keys(lugares).length} telas (${JSON.stringify(Object.values(lugares)[0])})`);
  } finally {
    await ctx.close();
  }
  return lugares;
}

/** Oito colegas (o nome vem do e-mail) com as iniciais mais largas, para a folga até a bolinha vizinha. */
const OITO = ['mauro.wanderley', 'wanda.matos', 'miguel.westin', 'wilma.moura', 'marta.weber', 'walter.melo', 'mirna.wagner', 'william.mota'];

/** Quem está com a fila aberta: a folga (px) das iniciais de cada bolinha até a vizinha, que fica por cima com o anel, o
    "+N" e a largura delas. */
const bolinhasDaFila = (p) =>
  p.evaluate(() => {
    const lapis = document.createElement('canvas').getContext('2d');
    const bs = [...document.querySelectorAll('.barra-topo .presente:not([hidden])')];
    const mais = bs.find((b) => b.classList.contains('mais'));
    const frase = document.querySelector('.barra-topo .na-fila-texto');
    return {
      // da última bolinha até a frase; sem lugar, a frase some ou desce para fora do recorte
      distancia: bs.length && frase?.getBoundingClientRect().width > 1 && frase.getBoundingClientRect().top < frase.parentElement.getBoundingClientRect().bottom ? frase.getBoundingClientRect().left - bs.at(-1).getBoundingClientRect().right : null,
      larguras: bs.map((b) => b.getBoundingClientRect().width),
      pessoas: bs.length - (mais ? 1 : 0),
      resto: mais ? Number(mais.textContent) : 0,
      folgas: bs.slice(0, -1).map((b, i) => {
        const [cs, a, c] = [getComputedStyle(b), b.getBoundingClientRect(), bs[i + 1].getBoundingClientRect()];
        lapis.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
        const m = lapis.measureText(b.textContent.trim());
        const anel = Number(/ 0px 0px 0px ([\d.]+)px/.exec(getComputedStyle(bs[i + 1]).boxShadow)?.[1] ?? 0);
        // as iniciais ficam no centro da bolinha (o `e2e:iniciais` mede)
        return { letras: b.textContent.trim(), folga: (a.width - m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2 - (a.right - c.left) - anel };
      }),
    };
  });

/** As iniciais inteiras e todo mundo contado: quem não aparece está no "+N". */
async function confereAsBolinhas(p, onde, quantos) {
  const b = await bolinhasDaFila(p);
  assert.equal(b.pessoas + b.resto, quantos, `${onde}: as bolinhas e o "+N" somam quem está na fila (${JSON.stringify(b)})`);
  assert.ok(b.larguras.every((l) => l >= 28), `${onde}: as bolinhas inteiras (${b.larguras})`);
  assert.deepEqual(b.folgas.filter((x) => x.folga < 1), [], `${onde}: iniciais com menos de 1 px até a bolinha vizinha`);
  assert.ok(b.folgas.every((x) => /^[MW]{2}$/.test(x.letras)), `${onde}: o teste usa as iniciais largas (${b.folgas.map((x) => x.letras)})`);
  assert.ok(b.distancia === null || Math.abs(b.distancia - 10) <= 0.6, `${onde}: a frase a 10 px da última bolinha (${b.distancia})`);
  return b.pessoas;
}

/** A janela na largura pedida, com a barra parada: nenhuma transição correndo e seis quadros seguidos com tudo no mesmo
    lugar (um tempo fixo não basta na máquina cheia). */
async function naLargura(p, largura) {
  await p.setViewportSize({ width: largura, height: 800 });
  await p.waitForTimeout(250);
  const parou = await p.evaluate(async (largura) => {
    const barra = document.querySelector('.barra-topo');
    const lugares = () => [...barra.querySelectorAll(':scope > *, .caminhos-do-topo > a, .presente')].map((e) => e.getBoundingClientRect()).map((r) => `${r.left},${r.width}`).join(' ');
    let [antes, iguais] = ['', 0];
    for (const fim = Date.now() + 10_000; iguais < 6 && Date.now() < fim; ) {
      await new Promise(requestAnimationFrame);
      const agora = lugares();
      const correndo = barra.getAnimations({ subtree: true }).some((a) => a instanceof CSSTransition);
      iguais = innerWidth === largura && agora === antes && !correndo ? iguais + 1 : 0;
      antes = agora;
    }
    return iguais === 6;
  }, largura);
  assert.ok(parou, `${largura}: a barra do topo assenta`);
}

/** A barra cheia: o x da lupa e do perfil em cada tela, nas larguras em que os caminhos e os colegas mal cabem. */
async function barraCheia(navegador, url, api) {
  const colegas = [];
  try {
    for (const estilo of ['classico', 'retro']) {
      const r = await fetch(`${api}/eu/preferencias`, { method: 'PUT', headers: { 'cf-access-authenticated-user-email': CHEFE, 'content-type': 'application/json' }, body: JSON.stringify({ 'tema.estilo': estilo }) });
      assert.ok(r.ok, `o estilo ${estilo} guardado: ${r.status}`);
      const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1440, height: 800 }, colorScheme: 'light', reducedMotion: 'reduce' });
      const lugares = {};
      const medir = async (tela, quantos = 0) => {
        const quantas = {};
        for (const largura of [601, 620, 621, 640, 761, 768, 791, 809, 1001]) {
          await naLargura(p, largura);
          const m = await p.evaluate(() => {
            const caixa = (s) => document.querySelector(`.barra-topo ${s}`)?.getBoundingClientRect();
            return { lupa: caixa('.lupa-do-topo').left, perfil: caixa('.perfil').right, caminhos: caixa('.caminhos-do-topo > a:last-child').right, colegas: caixa('.na-fila')?.left, nome: caixa('a.aberto .caminho-nome > span')?.width - caixa('a.aberto .caminho-texto')?.width, sobra: document.documentElement.scrollWidth - innerWidth };
          });
          const onde = `${estilo} ${largura}, ${tela}`;
          assert.ok(m.caminhos <= (m.colegas ?? m.lupa) + 0.5, `${onde}: os caminhos acabam em ${m.caminhos}, por cima do que vem depois (${m.colegas ?? m.lupa})`);
          assert.ok(!(m.nome < -0.5), `${onde}: o nome do caminho aberto inteiro (faltam ${-m.nome} px)`);
          quantas[largura] = await confereAsBolinhas(p, onde, quantos);
          assert.ok(m.sobra <= 0, `${onde}: nada rola de lado (${m.sobra})`);
          (lugares[largura] ??= []).push([tela, m.lupa, m.perfil]);
        }
        // no celular (as larguras acima vão da mais estreita à mais larga), as mesmas iniciais inteiras
        await naLargura(p, 390);
        await confereAsBolinhas(p, `${estilo} 390, ${tela}`, quantos);
        await naLargura(p, 1440);
        await confereAsBolinhas(p, `${estilo} 1440, ${tela}`, quantos);
        return quantas;
      };
      for (const nome of ['producoes', 'campanhas', 'pauta', 'configuracao-pessoas', ...(colegas.length ? [] : ['fila'])]) {
        const t = TELAS.find((x) => x.nome === nome);
        await p.goto(`${url}${t.hash}`);
        await p.locator(t.pronta).first().waitFor();
        await medir(nome);
      }
      await p.goto(`${url}#/designer`);
      for (const quantos of colegas.length ? [8] : [1, 3, 5, 8]) {
        while (colegas.length < quantos) {
          const email = `${OITO[colegas.length]}@exemplo.com`;
          const c = await navegador.newContext({ extraHTTPHeaders: { 'cf-access-authenticated-user-email': email } });
          await c.addCookies([{ name: 'e2e-email', value: encodeURIComponent(email), url }]);
          await (await c.newPage()).goto(`${url}#/designer`);
          colegas.push(c);
        }
        await p.waitForFunction((n) => (document.querySelector('.barra-topo .na-fila')?.getAttribute('aria-label').split(', ').length ?? 0) === n, quantos);
        const quantas = await medir(`fila com ${quantos}`, quantos);
        // da largura maior para a menor, as mesmas bolinhas: a conta não depende de quantas apareciam antes
        for (const largura of Object.keys(quantas).map(Number).reverse()) {
          await naLargura(p, largura);
          assert.equal((await bolinhasDaFila(p)).pessoas, quantas[largura], `${estilo} ${largura}, a fila com ${quantos}: as mesmas bolinhas, encolhendo ou alargando a janela`);
        }
        await naLargura(p, 1440);
        // na faixa pintada, a frase vai na tinta dos caminhos fechados (na tinta da página, sumia no azul)
        if (estilo === 'retro') {
          const [frase, caminho] = await p.evaluate(() => ['.na-fila-texto', '.caminhos-do-topo > a:not(.aberto)'].map((x) => getComputedStyle(document.querySelector(`.barra-topo ${x}`)).color));
          assert.equal(frase, caminho, 'retro: a frase dos colegas na cor dos caminhos fechados');
        }
        // com os colegas na barra, a medida dos nomes assenta: não fica trocando entre todos e só o do aberto
        const trocas = await p.evaluate(async () => {
          let n = 0;
          const mo = new MutationObserver((l) => (n += l.length));
          mo.observe(document.querySelector('.caminhos-do-topo'), { attributeFilter: ['data-nomes'] });
          mo.observe(document.querySelector('.na-fila-bolinhas') ?? document.querySelector('.na-fila'), { childList: true });
          await new Promise((ok) => setTimeout(ok, 800));
          mo.disconnect();
          return n;
        });
        assert.ok(trocas <= 2, `${estilo}, a fila com ${quantos}, a 1440 px: os nomes dos caminhos e as bolinhas assentam (${trocas} trocas)`);
      }
      // o nome do caminho aberto que troca de elemento depois da montagem e só então cresce: a conta das bolinhas o segue
      await naLargura(p, 768);
      const antes = (await bolinhasDaFila(p)).pessoas;
      await p.evaluate(async () => {
        const nome = document.querySelector('.barra-topo a.aberto .caminho-texto');
        const outro = nome.cloneNode(true);
        nome.replaceWith(outro);
        await new Promise((ok) => setTimeout(ok, 200));
        document.createTreeWalker(outro, NodeFilter.SHOW_TEXT).nextNode().data += ' da semana';
      });
      await naLargura(p, 768);
      const [passa, depois] = [await p.evaluate(() => document.querySelector('.caminhos-do-topo > a:last-child').getBoundingClientRect().right - document.querySelector('.barra-topo .na-fila').getBoundingClientRect().left), (await bolinhasDaFila(p)).pessoas];
      assert.ok(depois < antes, `${estilo} 768: com o nome maior, cabem menos bolinhas (${antes} e ${depois})`);
      assert.ok(passa <= 0.5, `${estilo} 768: os caminhos não passam por cima das bolinhas quando o nome cresce (${passa})`);
      const fora = Object.entries(lugares).flatMap(([largura, [[tela0, lupa0, perfil0], ...outras]]) =>
        outras.filter(([, lupa, perfil]) => Math.abs(lupa - lupa0) > 0.5 || Math.abs(perfil - perfil0) > 0.5).map(([tela, lupa, perfil]) => `${largura}, ${tela}: a lupa em ${lupa} e o perfil em ${perfil}, e não em ${lupa0} e ${perfil0} (${tela0})`),
      );
      assert.deepEqual(fora, [], `${estilo}, a barra cheia: a lupa e o perfil no mesmo lugar em toda tela`);
      assert.deepEqual(erros, [], `${estilo}, a barra cheia: nenhum erro na página`);
      console.log(`ok   ${estilo}, a barra cheia: a lupa e o perfil no mesmo lugar em toda tela, com até 8 colegas na Fila, de iniciais inteiras`);
      await ctx.close();
    }
  } finally {
    for (const c of colegas) await c.close();
  }
}

/** A busca chega à tela: o resultado aparece nela, como antes (aqui, os achados das Produções). */
async function oResultadoNaTela(navegador, url) {
  const { ctx, p } = await abrir(navegador, url, { viewport: { width: 1440, height: 900 } });
  try {
    await p.goto(`${url}#/designer/producoes`);
    await p.locator('.prod-cabeca').waitFor();
    await p.locator('.lupa-do-topo .busca.lupa').click();
    await p.keyboard.type('cozinha');
    // #350: o achado aparece na visualização da tela (o card, só os que batem), sem trocar a tela por uma lista
    await p.locator('.prod-na-busca').waitFor();
    await p.locator('.prod-card', { hasText: 'Cozinha' }).first().waitFor();
    await p.waitForFunction(() => [...document.querySelectorAll('.prod-card .prod-atracao, .prod-card .prod-claquete')].length > 0 && [...document.querySelectorAll('.prod-card')].every((c) => /cozinha/i.test(c.textContent)));
    // trocar de tela solta a busca: a tela nova chega com a lupa fechada e vazia
    await p.locator('.caminhos-do-topo a.topo-campanhas').click();
    await p.locator('.prod-cabeca h1', { hasText: 'Campanhas' }).first().waitFor().catch(() => {});
    await p.waitForTimeout(400);
    assert.equal(await p.locator('.lupa-do-topo input').inputValue(), '', 'trocar de tela solta a busca');
    console.log('ok   o achado na tela e a busca solta na troca');
  } finally {
    await ctx.close();
  }
}

/** A fila vazia. Sem nenhuma Produção (`producoes: false`), nada para buscar: a lupa não aparece, e o lugar dela fica
    guardado. Com alguma, a Agenda a mostra, e a lupa busca nela. */
async function filaVazia(navegador, url, opcoes, sufixo, { producoes }) {
  const { ctx, p } = await abrir(navegador, url, opcoes);
  if (!producoes) await ctx.route('**/api/producoes/agenda**', (r) => r.fulfill({ json: { ha: false, cards: [] } }));
  try {
    await p.goto(`${url}#/designer`);
    await p.locator('.barra-topo .perfil').waitFor();
    await p.waitForTimeout(600);
    if (producoes) await p.waitForSelector('.secao-trello .sanfona');
    const lugar = await lugarDaLupa(p, { semBusca: !producoes });
    assert.ok(lugar.ok, `${sufixo}, a fila vazia: ${producoes ? 'com Produções, a lupa no lugar' : 'sem a lupa, com o lugar guardado'} (${JSON.stringify(lugar)})`);
    await capturar(p, `fila-vazia-${producoes ? 'com-producoes-' : ''}${sufixo}`);
    return lugar;
  } finally {
    await ctx.close();
  }
}

async function principal() {
  const { TEABLE_FALSO, teableFalso } = await import(join(RAIZ, 'tests', 'fixtures', 'teable-falso.mjs'));
  const { comTabelas } = await import(join(RAIZ, 'servidor', 'tabelas-do-teable.mjs'));
  const { criarCadastros } = await import(join(RAIZ, 'servidor', 'cadastros.mjs'));
  const teable = teableFalso({ ARTE_producao: 'arte_e2e', designers: 'designers_e2e', atracoes: 'atracoes_e2e', EDICAO_producao: 'pauta_e2e' }, { registros: { ARTE_producao: ARTE, designers: [], atracoes: [], EDICAO_producao: PAUTA } });
  const PG = { TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso' };
  const buscar = async (u) => {
    throw new Error(`o teste não sai para a rede: ${u}`);
  };
  const trello = { env: { ...PG, ...comTabelas({ ARTE_producao: 'arte_e2e' }), TRELLO_KEY: 'chave-falsa', TRELLO_TOKEN: 'token-falso' }, consultar: teable.consultar, buscar };
  const s = await subir({ teable, pg: teable.abrirPg, trello, cadastros: (env) => criarCadastros(env, { buscar: teable }), env: { CADASTRO_ADMINS: CHEFE, ...TEABLE_FALSO, ...PG, TRELLO_LISTA_SP: 'entradaSP', TRELLO_SAIDA_SP: 'saidaSP' } });
  await s.app.pessoasProntas;
  const h = { 'cf-access-authenticated-user-email': CHEFE, 'content-type': 'application/json' };
  // a carga das Produções: a da subida, com o PROMeiro vazio (#375: o recarregar só roda assim)
  await s.app.releituraPronta;
  await fetch(`${s.api}/eu/tour`, { method: 'POST', headers: h });
  const navegador = await chromium.launch();
  const computador = { viewport: { width: 1440, height: 900 }, colorScheme: 'light' };
  const celular = { ...devices['iPhone 13'], colorScheme: 'light' };
  let falhou = false;
  try {
    // antes de chegar o primeiro roteiro: sem Produção não há o que buscar; com alguma, a lupa busca na Agenda
    const vazioNoComputador = await filaVazia(navegador, s.url, computador, 'computador', { producoes: false });
    const vazioNoCelular = await filaVazia(navegador, s.url, celular, 'celular', { producoes: false });
    const agendaNoComputador = await filaVazia(navegador, s.url, computador, 'computador', { producoes: true });
    const agendaNoCelular = await filaVazia(navegador, s.url, celular, 'celular', { producoes: true });
    // um roteiro na fila e uma campanha
    const doc = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'LOC: HOJE' }] }] };
    const meta = { claquete: `CHAMADA_DOMINGO_${dm(1)}`, titulo: 'CHAMADA_DOMINGO', programa: 'Programa Fictício', tipoPrograma: 'variedades', dataExibicao: diaSP(1), capitulo: null, edicao: '', praca: 'RJ', redator: 'Redator Fictício', editor: 'Bruno Teixeira', locutor: '', selo: '', duracaoAlvoSeg: 30, duracaoModo: 'fechar', layout: 'padrao', status: 'rascunho' };
    const r = await fetch(`${s.api}/roteiros/roteiroBusca1`, { method: 'PUT', headers: h, body: JSON.stringify({ roteiro: { id: 'roteiroBusca1', meta, doc, revisao: 1, criadoEm: new Date().toISOString(), atualizadoEm: new Date().toISOString(), publico: true }, nArtes: 1 }) });
    assert.ok(r.ok, `o roteiro na fila: ${r.status}`);
    const { campanha } = await fetch(`${s.api}/campanhas`, { method: 'POST', headers: h, body: JSON.stringify({ nome: 'Lançamento Aurora' }) }).then((x) => x.json());

    const noComputador = await ronda(navegador, s.url, campanha.id, computador, 'computador');
    const noCelular = await ronda(navegador, s.url, campanha.id, celular, 'celular');
    await ronda(navegador, s.url, campanha.id, { viewport: { width: 834, height: 1194 }, hasTouch: true, colorScheme: 'dark' }, 'tablet');
    // a tela sem busca guarda o mesmo lugar
    assert.deepEqual(foraDoLugar({ fila: noComputador.fila, vazia: vazioNoComputador, agenda: agendaNoComputador }), [], 'computador: a fila vazia guarda o lugar da lupa');
    assert.deepEqual(foraDoLugar({ fila: noCelular.fila, vazia: vazioNoCelular, agenda: agendaNoCelular }), [], 'celular: a fila vazia guarda o lugar da lupa');
    await oResultadoNaTela(navegador, s.url);
    await barraCheia(navegador, s.url, s.api);
    console.log('e2e busca no topo: ok');
  } catch (e) {
    falhou = true;
    console.error(e);
  } finally {
    await navegador.close();
    await s.descer();
  }
  process.exit(falhou ? 1 : 0);
}

void principal();
