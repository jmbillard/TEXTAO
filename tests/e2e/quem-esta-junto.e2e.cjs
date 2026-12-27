// Quem mais está junto (a peça `Presentes`) fora da barra do topo, com 1, 3, 5 e 8 pessoas de iniciais largas ("MW"), de
// 360 a 1440 px: a ficha da prévia no celular, a prévia aberta no computador e a folha de escrita. As iniciais ficam
// inteiras, quem não cabe vai no "+N" (com todos os nomes na dica), nada vaza nem quebra, e o que está em volta fica onde
// fica com uma pessoa só. A Fila, na barra do topo, é do `busca-no-topo`.
//
// NODE_PATH=$(npm root -g) npm run e2e:quem-esta-junto
// CAPTURAS=pasta …      grava cada largura com cada número de pessoas
// SO=celular,previa,lista,escrita,parada,varredura …   só esses lugares
// SO_MEDIR=arquivo …    não confere: grava as medidas (para comparar duas versões)
const assert = require('node:assert/strict');
const { mkdirSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const { subirComAPrevia, subirOPdf, LIA } = require('./previa-computador.e2e.cjs');
const { montar, CHEFE, RITA, ROTEIRO } = require('./temas.cjs');
const { chromium } = require('playwright');

const CAPTURAS = process.env.CAPTURAS || '';
const SO = process.env.SO?.split(',');
const SO_MEDIR = process.env.SO_MEDIR || '';
const medidas = {};
const QUANTOS = [1, 3, 5, 8];
const OITO = ['mauro.wanderley', 'wanda.matos', 'miguel.westin', 'wilma.moura', 'marta.weber', 'walter.melo', 'mirna.wagner', 'william.mota'].map((quem) => ({ email: `${quem}@exemplo.com`, nome: quem.replace(/\b\w/g, (l) => l.toUpperCase()).replace('.', ' ') }));
/** Nove pessoas por jogo de nomes: a frase curta, a que fica na beirada e a que não cabe. */
const NOMES = {
  curtos: ['Ana', 'Bia', 'Caio', 'Davi', 'Enzo', 'Fábio', 'Gil', 'Hugo', 'Ivo'],
  mauro: ['Mauro', 'Wanda', 'Miguel', 'Wilma', 'Marta', 'Walter', 'Mirna', 'William', 'Mônica'],
  guilherme: ['Guilherme', 'Fernanda', 'Rodrigo', 'Beatriz', 'Leonardo', 'Patrícia', 'Vinícius', 'Gabriela', 'Henrique'],
  fernanda: ['Fernanda', 'Guilherme', 'Rodrigo', 'Beatriz', 'Leonardo', 'Patrícia', 'Vinícius', 'Gabriela', 'Henrique'],
  longos: ['Maximilianogenoveva', 'Bartolomeuconstantino', 'Clementina', 'Demétrio', 'Eleonora', 'Felisberto', 'Genoveva', 'Hermenegildo', 'Isabella'],
};
const LUGARES = {
  celular: { caixa: '.previa-celular .gente', volta: ['.previa-celular > *'], larguras: [360, 375, 390, 430, 600] },
  previa: { caixa: '.previa-cab', volta: ['.previa-cab h1', '.previa-cab .acrescentar-filme', '.previa-cab .reler-pagina', '.previa-cab .enviar-previa'], larguras: [768, 820, 859, 860, 900, 980, 990, 1024, 1030, 1040, 1100, 1280, 1440] },
  lista: { caixa: '.ficha-previa-gente', volta: [], larguras: [768, 1024, 1440] },
  escrita: { caixa: '.escrita-barra', volta: ['.escrita-barra > :not(.espaco, .escrita-presentes, .na-fila)'], larguras: [360, 375, 390, 430, 601, 641, 768, 900, 1001, 1100, 1280, 1440] },
};

/** A largura pedida, com seis quadros seguidos iguais. */
async function naLargura(p, largura, caixa) {
  await p.setViewportSize({ width: largura, height: 900 });
  await p.waitForTimeout(150);
  const parou = await p.evaluate(async ([caixa, largura]) => {
    const lugares = () => [...document.querySelectorAll(`${caixa}, ${caixa} *`)].map((e) => e.getBoundingClientRect()).map((r) => `${r.left},${r.top},${r.width}`).join(' ');
    let [antes, iguais] = ['', 0];
    for (const fim = Date.now() + 10_000; iguais < 6 && Date.now() < fim; antes = lugares()) {
      await new Promise(requestAnimationFrame);
      iguais = innerWidth === largura && lugares() === antes ? iguais + 1 : 0;
    }
    return iguais === 6;
  }, [caixa, largura]);
  assert.ok(parou, `${caixa} a ${largura}: assenta`);
}

const medir = (p, { caixa, volta }) =>
  p.evaluate(([caixa, volta]) => {
    const lapis = document.createElement('canvas').getContext('2d');
    const lugar = document.querySelector(caixa);
    const c = lugar.getBoundingClientRect();
    const fila = lugar.querySelector('.na-fila');
    const f = fila.getBoundingClientRect();
    const bs = [...fila.querySelectorAll('.presente:not([hidden])')];
    const mais = bs.find((b) => b.classList.contains('mais'));
    // a frase à vista: na linha das bolinhas; a que saiu desceu para fora do recorte da peça (ou da ficha)
    const dentroDoRecorte = (e) => {
      for (let pai = e.parentElement; pai && pai !== lugar.parentElement; pai = pai.parentElement) if (getComputedStyle(pai).clipPath !== 'none' && e.getBoundingClientRect().top >= pai.getBoundingClientRect().bottom) return false;
      return true;
    };
    const frases = [...lugar.querySelectorAll('.na-fila-texto, .rubrica')].filter((e) => e.offsetWidth && dentroDoRecorte(e));
    // até onde a linha pode ir: a caixa ou, se ela esticou, o miolo de quem a contém
    const pai = lugar.parentElement;
    const fim = Math.min(c.right, pai.getBoundingClientRect().right - parseFloat(getComputedStyle(pai).paddingRight));
    const rs = [...bs, ...frases].map((e) => e.getBoundingClientRect());
    return {
      pessoas: bs.length - (mais ? 1 : 0),
      sobra: +(f.right - bs.at(-1).getBoundingClientRect().right).toFixed(1),
      resto: mais ? Number(mais.textContent) : 0,
      nomes: (fila.getAttribute('title') ?? fila.getAttribute('data-dica') ?? '').split(', ').length,
      folgas: bs.slice(0, -1).map((b, i) => {
        const [cs, a, d] = [getComputedStyle(b), b.getBoundingClientRect(), bs[i + 1].getBoundingClientRect()];
        lapis.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
        const m = lapis.measureText(b.textContent.trim());
        const anel = Number(/ 0px 0px 0px ([\d.]+)px/.exec(getComputedStyle(bs[i + 1]).boxShadow)?.[1] ?? 0);
        return +((a.width - m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2 - (a.right - d.left) - anel).toFixed(1);
      }),
      frase: frases.map((e) => e.textContent).join(' '),
      linhasDaFrase: frases.map((e) => Math.round(e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight) || 1)),
      // da última bolinha até a frase
      distancia: frases.length ? +(frases[0].getBoundingClientRect().left - bs.at(-1).getBoundingClientRect().right).toFixed(1) : null,
      botoes: [...lugar.querySelectorAll('.reler-pagina, .enviar-previa')].map((e) => Math.round(e.getBoundingClientRect().top - c.top)),
      sobraDaLinha: rs.length ? +(fim - Math.max(...rs.map((r) => r.right))).toFixed(1) : 0,
      vaza: +Math.max(0, ...rs.map((r) => Math.max(r.right - fim, c.left - r.left))).toFixed(1),
      porCima: volta.flatMap((s) => [...document.querySelectorAll(s)]).filter((e) => e.offsetWidth && !e.contains(fila)).flatMap((e) => {
        const r = e.getBoundingClientRect();
        return rs.some((b) => b.left < r.right - 0.5 && b.right > r.left + 0.5 && b.top < r.bottom - 0.5 && b.bottom > r.top + 0.5) ? [e.className] : [];
      }),
      rola: document.documentElement.scrollWidth - innerWidth,
      volta: volta.flatMap((s) => [...document.querySelectorAll(s)]).filter((e) => e.offsetWidth).map((e) => {
        const r = e.getBoundingClientRect();
        return `${e.className || e.tagName} ${Math.round(r.left - c.left)},${Math.round(r.top - c.top)} ${Math.round(r.width)}x${Math.round(r.height)}`;
      }),
      altura: Math.round(c.height),
      meio: +(f.top + f.height / 2 - c.top).toFixed(1),
    };
  }, [caixa, volta]);

/** Todas as larguras de um lugar com `n` pessoas; `sozinha` guarda o que há em volta com uma pessoa. */
async function conferir(p, nome, n, sozinha) {
  const lugar = LUGARES[nome];
  for (const largura of lugar.larguras) {
    await naLargura(p, largura, lugar.caixa);
    const m = await medir(p, lugar);
    const onde = `${nome} a ${largura} px com ${n}`;
    (medidas[nome] ??= {})[`${largura}/${n}`] = m;
    if (CAPTURAS) {
      mkdirSync(CAPTURAS, { recursive: true });
      const alvo = p.locator(nome === 'celular' ? '.previa-celular' : lugar.caixa).first();
      await alvo.screenshot({ path: join(CAPTURAS, `${nome}-${largura}-${n}.png`) });
    }
    if (SO_MEDIR) continue;
    assert.equal(m.pessoas + m.resto, n, `${onde}: as bolinhas e o "+N" somam todo mundo (${JSON.stringify(m)})`);
    assert.equal(m.nomes, n, `${onde}: todos os nomes na dica`);
    assert.deepEqual(m.folgas.filter((x) => x < 1), [], `${onde}: iniciais com menos de 1 px até a bolinha vizinha`);
    assert.equal(m.vaza, 0, `${onde}: as bolinhas ou a frase saem da caixa`);
    assert.deepEqual(m.porCima, [], `${onde}: nada por cima do que está em volta`);
    assert.ok(m.linhasDaFrase.every((l) => l === 1), `${onde}: a frase numa linha só`);
    assert.ok(m.rola <= 0, `${onde}: nada rola de lado (${m.rola})`);
    if (nome !== 'celular') assert.ok(m.sobra < 1 || m.frase, `${onde}: as bolinhas encostam no fim da caixa (${m.sobra})`);
    if (m.frase) assert.ok(Math.abs(m.distancia - 10) <= 0.6, `${onde}: a frase a 10 px da última bolinha (${m.distancia})`);
    if (nome === 'previa') {
      assert.equal(new Set(m.botoes).size, 1, `${onde}: "Ler página de novo" e "Criar cards" na mesma linha (${m.botoes})`);
      if (largura >= 860) assert.ok(m.altura < 50, `${onde}: tudo numa linha (${m.altura})`);
    }
    if (n === 1) sozinha[largura] = m;
    else assert.deepEqual([m.volta, m.altura], [sozinha[largura].volta, sozinha[largura].altura], `${onde}: o que está em volta fica no lugar`);
  }
}

/** A volta, da larga para a estreita: a mesma largura dá a mesma conta, venha de onde vier. */
async function conferirAVolta(p, nome, n) {
  if (SO_MEDIR) return;
  for (const largura of [...LUGARES[nome].larguras].reverse()) {
    await naLargura(p, largura, LUGARES[nome].caixa);
    const m = await medir(p, LUGARES[nome]);
    const ida = medidas[nome][`${largura}/${n}`];
    assert.deepEqual([m.pessoas, m.frase, m.distancia], [ida.pessoas, ida.frase, ida.distancia], `${nome} a ${largura} px com ${n}: a conta da volta é a da ida`);
  }
}

/** Anota toda bolinha que surge e tudo o que muda no elemento da peça. */
const vigiar = (p) =>
  p.evaluate(() => {
    window.__mexeu = [];
    window.__olho?.disconnect();
    window.__olho = new MutationObserver((ms) => ms.forEach((m) => window.__mexeu.push(`${m.type} ${m.attributeName ?? ''} ${m.target.textContent}`)));
    window.__olho.observe(document.querySelector('.na-fila'), { subtree: true, childList: true, attributes: true, characterData: true });
    if (!window.__ouve) document.addEventListener('animationstart', (e) => e.target.matches('.presente') && window.__mexeu.push(`surgiu ${e.target.textContent}`), true);
    window.__ouve = true;
  });

/** Com a tela parada, duas leituras seguidas da mesma lista não mexem em nada. */
async function parada(p, leitura, onde) {
  await p.waitForTimeout(800);
  await vigiar(p);
  for (let i = 0; i < 2; i++) await p.waitForResponse((r) => leitura.test(new URL(r.url()).pathname), { timeout: 60000 });
  await p.waitForTimeout(500);
  assert.deepEqual(await p.evaluate(() => window.__mexeu), [], `${onde}: a lista igual não mexe nas bolinhas`);
}

/** Fecha as páginas e só depois o servidor: a sala ainda anota quem saiu. */
async function fechar(navegador, s) {
  for (const ctx of navegador.contexts()) await ctx.close();
  await new Promise((ok) => setTimeout(ok, 1000));
  await s.descer();
}

/** Os Filmes, com quem está na prévia pela resposta do servidor. */
async function filmes(navegador) {
  const { s } = await subirComAPrevia();
  let n = 1;
  let gente = OITO;
  try {
    const abrir = async (opcoes) => {
      const ctx = await navegador.newContext({ reducedMotion: 'reduce', ...opcoes, extraHTTPHeaders: { 'cf-access-authenticated-user-email': LIA } });
      const p = await ctx.newPage();
      const comGente = async (r, mudar) => {
        // o pedido que ficou no meio quando a página fecha
        const x = await r.fetch().catch(() => null);
        if (x) await r.fulfill({ response: x, json: mudar(await x.json()) }).catch(() => {});
      };
      await ctx.route((u) => u.pathname === '/api/filmes/previas', (r) => (r.request().method() === 'GET' ? comGente(r, (l) => l.map((x) => ({ ...x, pessoas: gente.slice(0, n) }))) : r.fallback()));
      await ctx.route('**/api/filmes/previas/*/presenca', (r) => comGente(r, (x) => ({ ...x, pessoas: gente.slice(0, n) })));
      return p;
    };
    const pc = await abrir({ viewport: { width: 1440, height: 900 } });
    await subirOPdf(pc, s.url);
    const espera = (p) => p.waitForFunction((n) => (document.querySelector('.previa-cab .na-fila, .ficha-previa-gente .na-fila, .previa-celular .na-fila')?.outerHTML.match(/(?:title|data-dica)="([^"]*)"/)?.[1].split(', ').length ?? 0) === n, n, { timeout: 30000 });
    const cel = await abrir({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await cel.goto(`${s.url}#/filmes`);
    for (const [nome, p] of [['previa', pc], ['lista', pc], ['celular', cel]]) {
      if (SO && !SO.includes(nome)) continue;
      if (nome === 'lista') await pc.goto(`${s.url}#/filmes`);
      const sozinha = {};
      for (n of QUANTOS) {
        await p.setViewportSize({ width: nome === 'celular' ? 390 : 1440, height: 900 });
        await espera(p);
        await conferir(p, nome, n, sozinha);
        await conferirAVolta(p, nome, n);
      }
      console.log(`ok   ${nome}: as iniciais inteiras, nada vaza e nada em volta sai do lugar`);
    }
    if (!SO_MEDIR && (!SO || SO.includes('parada'))) {
      const comMovimento = { reducedMotion: 'no-preference' };
      const c = await abrir({ ...comMovimento, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
      const d = await abrir({ ...comMovimento, viewport: { width: 860, height: 900 } });
      const erros = [];
      for (const p of [c, d]) p.on('pageerror', (e) => erros.push(e.message));
      gente = OITO;
      n = 1;
      await c.goto(`${s.url}#/filmes`);
      await espera(c);
      await d.goto(`${s.url}#/filmes`);
      await d.locator('.ficha-previa').first().click();
      for (n of [3, 8])
        for (const [onde, p, leitura] of [['no celular', c, /\/api\/filmes\/previas$/], ['na prévia a 860 px', d, /\/presenca$/]]) {
          await espera(p);
          await parada(p, leitura, `${onde}, com ${n}`);
        }
      const aVista = async (p) => (await medir(p, LUGARES.previa)).resto;
      assert.ok((await aVista(d)) > 3, 'na prévia a 860 px com 8, nem todas cabem');
      // quem entra de verdade surge; as que já estavam ficam quietas
      n = 2;
      await espera(c);
      await c.waitForTimeout(500);
      await vigiar(c);
      n = 3;
      await espera(c);
      await c.waitForTimeout(500);
      assert.deepEqual((await c.evaluate(() => window.__mexeu)).filter((x) => x.startsWith('surgiu')), ['surgiu MW'], 'a terceira pessoa surge, e só ela');
      // de 8 para 2 onde só cabe o "+N"
      gente = NOMES.longos.map((nome, i) => ({ nome: `${nome} Moura`, email: `longos.${i}@exemplo.com` }));
      await c.setViewportSize({ width: 360, height: 844 });
      for (n of [8, 2, 8, 1]) {
        await espera(c);
        await naLargura(c, 360, LUGARES.celular.caixa);
        const m = await medir(c, LUGARES.celular);
        assert.deepEqual([m.pessoas, m.resto], n === 1 ? [1, 0] : [0, n], `com nomes longos a 360 px, de 8 para 2 e de volta: ${n} pessoas`);
      }
      assert.deepEqual(erros, [], 'sem erro na página');
      console.log('ok   parada: a leitura que não muda ninguém não mexe nas bolinhas, e quem entra surge');
      gente = OITO;
    }
    if (SO_MEDIR || (SO && !SO.includes('varredura'))) return;
    const errados = [];
    for (const [jogo, nomes] of Object.entries(NOMES)) {
      gente = nomes.map((nome, i) => ({ nome: `${nome} Moura`, email: `${jogo}.${i}@exemplo.com` }));
      for (n = 1; n <= 9; n++) {
        await cel.reload();
        await espera(cel);
        for (const largura of [360, 375, 390, 412, 430]) {
          await naLargura(cel, largura, LUGARES.celular.caixa);
          const m = await medir(cel, LUGARES.celular);
          const frase = `${n === 1 ? nomes[0] : n === 2 ? `${nomes[0]} e ${nomes[1]}` : `${nomes[0]} e mais ${n - 1}`} ${n === 1 ? 'tá' : 'tão'} vendo`;
          const cortes = await cel.evaluate(() => [...document.querySelectorAll('.previa-celular .rubrica > *')].map((e) => (e.scrollWidth > e.clientWidth && getComputedStyle(e).overflowX === 'hidden' ? (getComputedStyle(e).textOverflow === 'ellipsis' ? 'reticências' : 'cortado') : '')));
          const defeitos = [
            m.frase !== frase && `a frase "${m.frase}"`,
            m.vaza > 0 && `sai ${m.vaza} px do cartão`,
            m.frase && Math.abs(m.distancia - 10) > 0.6 && `a ${m.distancia} px das bolinhas`,
            m.pessoas + m.resto !== n && `${m.pessoas} + ${m.resto} pessoas`,
            cortes.includes('cortado') && 'texto cortado sem reticências',
            cortes.includes('reticências') && m.pessoas + (m.resto ? 1 : 0) > 1 && 'o nome encurtou antes de as bolinhas cederem',
            m.resto && m.pessoas < 5 && m.sobraDaLinha >= 28.5 && `cabia mais uma bolinha (sobram ${m.sobraDaLinha} px)`,
          ].filter(Boolean);
          if (defeitos.length) errados.push(`${jogo}, ${n} a ${largura} px: ${defeitos.join('; ')}`);
          if (CAPTURAS && [1, 2, 6, 8].includes(n) && [360, 390].includes(largura)) await cel.locator('.previa-celular').first().screenshot({ path: join(CAPTURAS, `varredura-${jogo}-${largura}-${n}.png`) });
        }
      }
    }
    assert.deepEqual(errados, [], 'no celular, a frase sempre à vista, dentro do cartão, a 10 px das bolinhas');
    console.log('ok   varredura: de 1 a 9 pessoas, com nomes curtos, médios e longos, a frase sempre à vista no celular');
  } finally {
    await fechar(navegador, s);
  }
}

/** A folha de escrita da Rita, com os colegas na mesma sala. */
async function escrita(navegador) {
  const s = await montar();
  const como = (email, caminho, corpo) => fetch(`${s.api}${caminho}`, { method: corpo ? 'POST' : 'GET', headers: { 'content-type': 'application/json', 'cf-access-authenticated-user-email': email }, body: corpo && JSON.stringify(corpo) });
  const abrir = async (email, largura = 1440) => {
    const ctx = await navegador.newContext({ viewport: { width: largura, height: 900 }, reducedMotion: 'reduce', extraHTTPHeaders: { 'cf-access-authenticated-user-email': email } });
    await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(email), url: s.url }]);
    const p = await ctx.newPage();
    await p.goto(`${s.url}#/roteiros/${ROTEIRO}`);
    return p;
  };
  try {
    for (const { email } of OITO) {
      await como(email, '/eu');
      await como(email, '/eu/tour', {});
      assert.equal((await como(CHEFE, '/cadastros/coordenacao', { email })).status, 200, `${email} na coordenação`);
    }
    const p = await abrir(RITA);
    await p.locator('.escrita-barra').waitFor({ timeout: 30000 });
    const sozinha = {};
    let dentro = 0;
    for (const n of QUANTOS) {
      await p.setViewportSize({ width: 1440, height: 900 });
      for (; dentro < n; dentro++) await abrir(OITO[dentro].email, 390);
      await p.waitForFunction((n) => (document.querySelector('.escrita-presentes .na-fila')?.outerHTML.match(/(?:title|data-dica)="([^"]*)"/)?.[1].split(', ').length ?? 0) === n, n, { timeout: 40000 });
      await conferir(p, 'escrita', n, sozinha);
      await conferirAVolta(p, 'escrita', n);
    }
    console.log('ok   escrita: as iniciais inteiras, nada vaza e nada em volta sai do lugar');
  } finally {
    await fechar(navegador, s);
  }
}

(async () => {
  const navegador = await chromium.launch();
  try {
    if (!SO || SO.includes('escrita')) await escrita(navegador);
    // por último: este servidor deixa uma ronda marcada, que tropeça no banco fechado se o processo segue
    if (!SO || SO.includes('previa') || SO.includes('celular') || SO.includes('lista') || SO.includes('parada') || SO.includes('varredura')) await filmes(navegador);
    if (SO_MEDIR) writeFileSync(SO_MEDIR, JSON.stringify(medidas));
    console.log('e2e quem está junto: ok');
  } finally {
    await navegador.close();
  }
})().then(
  () => process.exit(0),
  (e) => {
    console.error(e);
    process.exit(1);
  },
);
