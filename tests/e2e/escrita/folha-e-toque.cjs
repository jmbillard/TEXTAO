// Ponta a ponta da folha de escrita como o protótipo do #460 (a rodada de correção D), rodado à parte do vitest:
// `PARTE=folha-e-toque npm run e2e:escrita`.
//
// A Marina abre um roteiro fictício. No computador: o "?" do palpite na margem é cinza e o trecho de texto não leva
// "?"; no filtro do "/", a parte que bate fica na linha do resto; a cabeça do "Recado para…" não vai em caixa alta; o
// "Mandar para aprovar" fica preto com o que falta, e o "Falta a praça" abre a lista das praças; nas colunas, o fio
// embaixo da cabeça e a coluna do vídeo da cabeça igual à do texto; o menu de contexto não passa do rodapé; a claquete
// escreve o nome em sans; as Artes nascem recolhidas; a Folha em colunas guarda o "12:19" do texto e a página tem a largura do protótipo. No celular: o cadeado
// arredondado, o Mandar só com a seta, os alvos de 44 px, o aviso que quebra o caminho, a claquete em linhas com a folha
// que sobe, sem o "? atalhos" e o TC da sonora dentro da caixa do vídeo, na Folha. Deitado, com toque: os rótulos da
// margem e o seletor Texto · Colunas · Folha com a área de 44 px. A ficha do arquivo não passa da coluna a 1000 e 1180.
//
// Nomes e textos fictícios. Precisa do Playwright com o Chromium, instalado globalmente:
// NODE_PATH=$(npm root -g) PARTE=folha-e-toque npm run e2e:escrita
// Com CAPTURAS=pasta, grava as capturas.
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { MARINA, mostrarOsCartoes, subirEscrita } = require('./comum.cjs');

const CAPTURAS = process.env.CAPTURAS || '';
const TABELAS = { tblRed: [{ id: 'recR1', fields: { redator: 'Marina Teles', email: MARINA } }], tblKeyRed: [], tblEdi: [], tblKeyEdi: [] };
const VOCAB = { programas: [], redatores: [], editores: [], pauta: [] };

const P = (tipo, texto, confirmado = true) => ({ type: 'paragraph', attrs: { tipo, confirmado }, content: [{ type: 'text', text: texto }] });
const DOC = {
  type: 'doc',
  content: [
    P('edicao', '00:02 Abre no fogo', false),
    P('locucao', 'NESTE SÁBADO, A BRASA DECIDE.', false),
    P('edicao', 'Corte para a mesa'),
    P('locucao', 'OITO TIMES, UMA TAÇA.'),
    P('sonora', '01:50 Bia Prado: A gente treinou o ano inteiro para chegar aqui.'),
    P('texto', 'Lettering na porta [12:19 Porta fechando]', false),
    P('locucao', 'A FINAL É AO VIVO, DEPOIS DO JORNAL.'),
    P('producao', 'MATERIAL DISPONÍVEL NO MC, CAMINHO:'),
    P('producao', 'Projects/Main/PROMOCOES/STORAGE_MAPPER/BRASAFINAL/INGEST/BRASAFIN_EP03'),
    P('producao', 'Arquivos:'),
    P('producao', 'BRAS_BRASAFIN_EP03_v2.mxf'),
    P('locucao', 'SÓ NA BRASA.'),
  ],
};

/** As falhas juntas: o relatório mostra todas, não só a primeira. */
function conferencia() {
  const falhas = [];
  const confere = (ok, msg) => {
    if (!ok) falhas.push(msg);
  };
  const fim = (onde) => assert.deepEqual(falhas, [], `${onde}:\n${falhas.join('\n')}`);
  return { confere, fim };
}

async function semear(como, id, { praca = 'G5' } = {}) {
  const m = como(MARINA);
  assert.equal((await m('/roteiros-escritos', { method: 'POST', body: JSON.stringify({ id, titulo: 'BRASA(FINAL)6/12' }) })).status, 201);
  const r = await (await m(`/roteiros/${id}`)).json();
  const put = await m(`/roteiros/${id}`, { method: 'PUT', body: JSON.stringify({ roteiro: { ...r, meta: { ...r.meta, praca, duracaoAlvoSeg: 30 }, doc: DOC }, nArtes: 0 }) });
  assert.equal(put.status, 200);
}

async function entrar(navegador, url, id, aparelho = { viewport: { width: 1440, height: 900 } }) {
  const ctx = await navegador.newContext({ ...aparelho, colorScheme: 'light', extraHTTPHeaders: { 'cf-access-authenticated-user-email': MARINA } });
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(MARINA), url }]);
  await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(`${url}#/roteiros/${id}`);
  await p.waitForSelector('.folha-escrita:not(.chegando) .texto-escrita[contenteditable="true"]', { timeout: 20000 });
  await p.waitForTimeout(600);
  return { ctx, p, erros };
}
const capturar = async (p, nome) => {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  await p.waitForTimeout(300);
  await p.screenshot({ path: join(CAPTURAS, `${nome}.png`) });
};
const ver = async (p, visao) => {
  await p.click(`.escrita-ver-seletor [data-ver="${visao}"]`);
  await p.waitForTimeout(900);
};
/** O cursor no fim do trecho que tem `texto`, e um trecho novo embaixo. */
async function trechoNovoDepois(p, texto) {
  const b = await p.evaluate((t) => {
    const x = [...document.querySelectorAll('.texto-escrita > p')].find((q) => q.textContent.includes(t));
    x.scrollIntoView({ block: 'center' });
    const r = x.getBoundingClientRect();
    return { x: r.right - 4, y: r.bottom - 8 };
  }, texto);
  await p.mouse.click(b.x, b.y);
  await p.keyboard.press('End');
  await p.keyboard.press('Enter');
}
/** Seleciona `texto` no editor e devolve o meio da seleção; com `rolar`, traz o trecho ao meio da tela antes. */
const selecionar = (p, texto, rolar = false) =>
  p.evaluate(([t, rolar]) => {
    const w = document.createTreeWalker(document.querySelector('.texto-escrita'), NodeFilter.SHOW_TEXT);
    let n;
    while ((n = w.nextNode())) {
      const i = n.textContent.indexOf(t);
      if (i < 0) continue;
      if (rolar) n.parentElement.scrollIntoView({ block: 'center' });
      const r = document.createRange();
      r.setStart(n, i);
      r.setEnd(n, i + t.length);
      getSelection().removeAllRanges();
      getSelection().addRange(r);
      const b = r.getBoundingClientRect();
      return { x: b.left + b.width / 2, y: b.top + b.height / 2, esq: b.left, dir: b.right };
    }
    return null;
  }, [texto, rolar]);

async function noComputador(navegador, url) {
  const { confere, fim } = conferencia();
  const { ctx, p, erros } = await entrar(navegador, url, 'toque-base');

  // a margem: o "?" do palpite cinza; o trecho de texto não é palpite de nada
  const margem = await p.evaluate(() => {
    const tinta3 = (() => {
      const s = document.createElement('span');
      s.style.color = 'var(--tinta3)';
      document.body.append(s);
      const c = getComputedStyle(s).color;
      s.remove();
      return c;
    })();
    const rotulos = [...document.querySelectorAll('.tipo-na-margem')];
    return { tinta3, cores: rotulos.filter((r) => r.querySelector('i')).map((r) => getComputedStyle(r.querySelector('i')).color), texto: rotulos.filter((r) => r.dataset.tipo === 'texto').map((r) => r.textContent) };
  });
  confere(margem.cores.length > 0 && margem.cores.every((c) => c === margem.tinta3), `o "?" do palpite em --tinta3 (${JSON.stringify(margem)})`);
  confere(margem.texto.length > 0 && margem.texto.every((t) => !t.includes('?')), `o trecho de texto sem "?" (${JSON.stringify(margem.texto)})`);

  // o filtro do "/": a parte que bate e o resto do nome na mesma linha
  await trechoNovoDepois(p, 'A FINAL É AO VIVO');
  await p.keyboard.type('/lo', { delay: 40 });
  await p.waitForSelector('.menu-da-barra mark');
  const marcas = await p.evaluate(() =>
    [...document.querySelectorAll('.menu-da-barra mark')].map((m) => {
      const depois = m.nextSibling;
      if (!depois) return 0;
      const r = document.createRange();
      r.selectNodeContents(depois);
      return Math.abs(r.getClientRects()[0].top - m.getBoundingClientRect().top);
    }),
  );
  confere(marcas.length > 0 && marcas.every((d) => d < 3), `a parte que bate fica na linha do resto (${JSON.stringify(marcas)})`);
  await capturar(p, '01-filtro-1440');
  await p.keyboard.press('Escape');
  await p.keyboard.press('Control+z');

  // o "Recado para…": a cabeça na letra do texto, sem caixa alta
  await trechoNovoDepois(p, 'A FINAL É AO VIVO');
  await p.keyboard.type('/coment', { delay: 40 });
  await p.waitForTimeout(400);
  await p.keyboard.press('Enter');
  await p.waitForSelector('.menu-do-comentario');
  const cabeca = await p.evaluate(() => getComputedStyle(document.querySelector('.menu-do-comentario .menu-cab-escrita')).textTransform);
  confere(cabeca === 'none', `a cabeça do recado sem caixa alta (${cabeca})`);
  await capturar(p, '02-recado-1440');
  await p.keyboard.press('Escape');
  await p.keyboard.press('Control+z');
  await p.keyboard.press('Control+z');

  // a claquete: o nome em sans, como os outros valores; as Artes nascem recolhidas
  await mostrarOsCartoes(p);
  const lado = await p.evaluate(() => {
    const n = document.querySelector('.claquete-da-escrita .claquete-nome-texto');
    return { fonte: getComputedStyle(n).fontFamily, artes: !!document.querySelector('.artes-da-escrita[data-recolhida]') };
  });
  confere(!/mono/i.test(lado.fonte), `o nome da claquete em sans (${lado.fonte})`);
  confere(lado.artes, 'as Artes nascem recolhidas');

  // nas colunas: o fio embaixo da cabeça, e a coluna do vídeo da cabeça na mesma largura da do texto
  await ver(p, 'colunas');
  const colunas = await p.evaluate(() => {
    const c = getComputedStyle(document.querySelector('.cabeca-das-colunas'));
    const t = getComputedStyle(document.querySelector('.texto-escrita'));
    return { fio: c.borderBottomWidth, cabeca: c.gridTemplateColumns, texto: t.gridTemplateColumns };
  });
  confere(colunas.fio === '1px', `o fio embaixo da cabeça das colunas (${colunas.fio})`);
  confere(colunas.cabeca.split(' ')[0] === colunas.texto.split(' ')[0], `a coluna do vídeo da cabeça na do texto (${JSON.stringify(colunas)})`);

  // o menu de contexto perto do pé da tela não passa do rodapé
  await p.evaluate(() => {
    const x = [...document.querySelectorAll('.texto-escrita > p')].find((q) => q.textContent.includes('SÓ NA BRASA'));
    scrollBy(0, x.getBoundingClientRect().bottom - innerHeight + 70);
  });
  await p.waitForTimeout(300);
  const alvo = await selecionar(p, 'SÓ NA BRASA');
  await p.mouse.click(alvo.x, alvo.y, { button: 'right' });
  await p.waitForSelector('.menu-da-folha');
  const menu = await p.evaluate(() => ({ menu: document.querySelector('.menu-da-folha').getBoundingClientRect().bottom, rodape: document.querySelector('.rodape-da-escrita').getBoundingClientRect().top }));
  confere(menu.menu <= menu.rodape + 1, `o menu não passa do rodapé (${JSON.stringify(menu)})`);
  await capturar(p, '03-menu-no-pe-1440');
  await p.keyboard.press('Escape');

  // a Folha em colunas: o "[12:19 …]" do texto fica no texto, e a página na largura do protótipo
  await ver(p, 'folha');
  await p.evaluate(() => document.querySelector('.sair-da-folha [data-escrita="colunas"]')?.click());
  await p.waitForTimeout(900);
  const folha = await p.evaluate(() => ({
    tc: [...document.querySelectorAll('.texto-escrita > p')].find((x) => x.textContent.includes('Lettering'))?.querySelector('[data-ficha="12:19"]')?.getBoundingClientRect().width ?? 0,
    largura: document.querySelector('.pagina-escrita.modo-folha .escrita > .folha-escrita').getBoundingClientRect().width,
  }));
  confere(folha.tc > 20, `o "12:19" fica à vista no texto (${folha.tc} px)`);
  confere(folha.largura <= 540, `a página da Folha na largura do protótipo (${folha.largura})`);
  await capturar(p, '05-folha-colunas-1440');

  confere(erros.length === 0, `sem erro na página (${erros.join(' | ')})`);
  await ctx.close();
  fim('no computador');
  console.log('ok: no computador, a margem, o "/", o recado, a claquete, as Artes, as colunas, o menu e a Folha');
}

async function mandarComFalta(navegador, url) {
  const { confere, fim } = conferencia();
  const { ctx, p } = await entrar(navegador, url, 'toque-sem-praca');
  const mandar = p.locator('.escrita-barra .escrita-mandar');
  const opacidade = await mandar.evaluate((b) => ({ falta: b.hasAttribute('data-falta'), opacidade: getComputedStyle(b).opacity }));
  confere(opacidade.falta && opacidade.opacidade === '1', `o "Mandar para aprovar" preto com o que falta (${JSON.stringify(opacidade)})`);
  await mandar.click();
  await p.locator('.resumo-do-mandar-linha[data-linha="praca"]').click();
  const lista = await p.waitForSelector('.cfg-escolher', { timeout: 2500 }).then(() => true, () => false);
  confere(lista, 'o "Falta a praça" abre a lista das praças');
  await capturar(p, '06-falta-a-praca-1440');
  await ctx.close();
  fim('o Mandar com falta');
  console.log('ok: o Mandar fica preto e o "Falta a praça" abre a lista');
}

async function noCelular(navegador, url) {
  const { devices } = require('playwright');
  const { confere, fim } = conferencia();
  const { ctx, p, erros } = await entrar(navegador, url, 'toque-base', { ...devices['iPhone 13'], viewport: { width: 390, height: 844 } });

  const topo = await p.evaluate(() => {
    const cadeado = getComputedStyle(document.querySelector('.escrita-visibilidade .visibilidade'));
    const alto = (sel) => {
      const el = document.querySelector(sel);
      return el ? Math.round(el.getBoundingClientRect().height) : 0;
    };
    return {
      cadeado: cadeado.borderRadius,
      fechar: alto('[aria-label="Fechar o aviso dos palpites"]'),
      umPorUm: Math.round([...document.querySelectorAll('.botao-texto')].find((b) => b.textContent.includes('Ver um por um'))?.getBoundingClientRect().height ?? 0),
      atalhos: getComputedStyle(document.querySelector('.rodape-da-escrita .atalhos-da-escrita')).display,
    };
  });
  confere(topo.cadeado === '9px', `o cadeado arredondado como o Comentar (${topo.cadeado})`);
  confere(topo.fechar >= 44 && topo.umPorUm >= 44, `os alvos da linha dos palpites com 44 px (${JSON.stringify(topo)})`);
  confere(topo.atalhos === 'none', 'sem o "? atalhos" no rodapé do celular');

  // o aviso com um caminho longo quebra dentro da pílula
  const aviso = await p.evaluate(() => {
    const caixa = document.createElement('div');
    caixa.className = 'avisos';
    caixa.innerHTML = '<div class="aviso">Copiado: /Volumes/PROMO_MC/Projects/Brasa/BRUTOS/ENTREVISTAS_DA_SEMIFINAL/EP08/BRASA_EP08_v2.mxf</div>';
    document.body.append(caixa);
    const a = caixa.firstElementChild;
    const r = { cabe: a.scrollWidth <= a.clientWidth, direita: a.getBoundingClientRect().right, tela: innerWidth };
    caixa.remove();
    return r;
  });
  confere(aviso.cabe && aviso.direita <= aviso.tela, `o aviso quebra o caminho dentro da pílula (${JSON.stringify(aviso)})`);

  // a barra do polegar: o Mandar só com a seta
  await p.locator('.texto-escrita > p').nth(3).click();
  await p.waitForSelector('.barra-do-polegar');
  const enviar = await p.locator('.barra-do-polegar .polegar-enviar').evaluate((b) => b.textContent.trim());
  confere(enviar === '', `o Mandar da barra só com a seta (${enviar})`);
  await p.keyboard.press('Escape');
  await p.evaluate(() => document.activeElement?.blur());

  // a claquete aberta: os campos em linhas; a Duração abre a folha que sobe
  await p.evaluate(() => scrollTo(0, 0));
  const cabecaDaClaquete = p.locator('.claquete-da-escrita .claquete-cabeca[aria-expanded="false"]');
  if (await cabecaDaClaquete.count()) await cabecaDaClaquete.click();
  await p.waitForTimeout(500);
  const linhas = await p.evaluate(() => [...document.querySelectorAll('.claquete-da-escrita .claquete-campos > .campo-c')].map((c) => ({ rotulo: c.querySelector('small').textContent, altura: c.getBoundingClientRect().height, flex: getComputedStyle(c).display })));
  confere(linhas[0]?.rotulo === 'Claquete' && linhas.every((l) => l.flex === 'flex' && l.altura >= 44), `a claquete em linhas de toque (${JSON.stringify(linhas)})`);
  const duracao = await p.locator('.claquete-da-escrita .campo-c', { hasText: 'Duração' }).boundingBox();
  await p.mouse.click(duracao.x + 30, duracao.y + duracao.height / 2);
  const folhaQueSobe = await p.waitForSelector('.cfg-escolher.folha-que-sobe', { timeout: 2000 }).then(() => true, () => false);
  confere(folhaQueSobe, 'a linha da Duração abre a folha que sobe');
  await capturar(p, '07-claquete-390');
  await p.keyboard.press('Escape');

  // a Folha em colunas: o TC da sonora dentro da caixa do vídeo
  await p.evaluate(() => document.querySelector('.escrita-ver-seletor [data-ver="folha"]')?.click());
  await p.waitForTimeout(900);
  await p.evaluate(() => document.querySelector('.sair-da-folha [data-escrita="colunas"]')?.click());
  await p.waitForTimeout(900);
  const tc = await p.evaluate(() => {
    const t = document.querySelector('.texto-escrita[data-visao="colunas"] > .tc-no-video');
    const v = t?.previousElementSibling;
    return t && v && { tc: t.getBoundingClientRect().width, video: v.getBoundingClientRect().width };
  });
  confere(tc && Math.abs(tc.tc - tc.video) <= 2, `o TC da sonora na largura da caixa do vídeo (${JSON.stringify(tc)})`);
  await capturar(p, '08-folha-colunas-390');

  confere(erros.length === 0, `sem erro na página (${erros.join(' | ')})`);
  await ctx.close();
  fim('no celular');
  console.log('ok: no celular, o cadeado, os alvos, o aviso, o Mandar, a claquete em linhas e o TC na Folha');
}

async function deitado(navegador, url) {
  const { devices } = require('playwright');
  const { confere, fim } = conferencia();
  const { ctx, p } = await entrar(navegador, url, 'toque-base', { ...devices['iPhone 13 landscape'], viewport: { width: 750, height: 342 } });
  // a área de toque vai 12 px acima do rótulo da margem e 8 px acima do seletor, sem mudar a cara
  const alvos = await p.evaluate(() => {
    const acima = (el, d) => {
      el.scrollIntoView({ block: 'center' });
      const r = el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(r.left + r.width / 2, r.top - d));
    };
    return {
      margem: acima(document.querySelector('.tipo-na-margem'), 10),
      seletor: acima(document.querySelector('.escrita-ver .segmento button:not([aria-checked="true"])'), 6),
    };
  });
  confere(alvos.margem, 'o rótulo da margem com a área de 44 px');
  confere(alvos.seletor, 'o seletor Texto · Colunas · Folha com a área de 44 px');
  await ctx.close();
  fim('deitado');
  console.log('ok: deitado, os rótulos da margem e o seletor com a área de toque');
}

async function fichaDoArquivo(navegador, url) {
  const { confere, fim } = conferencia();
  for (const largura of [1000, 1180]) {
    const { ctx, p } = await entrar(navegador, url, 'toque-base', { viewport: { width: largura, height: 900 } });
    const passa = await p.evaluate(() =>
      Math.max(
        ...[...document.querySelectorAll('.texto-escrita .ficha-do-texto-arquivo')].map((f) => {
          const coluna = f.closest('p').getBoundingClientRect().right;
          return Math.max(...[...f.getClientRects()].map((r) => r.right)) - coluna;
        }),
      ),
    );
    confere(passa <= 0.5, `a ${largura}, a ficha do arquivo não passa da coluna (${passa.toFixed(2)} px)`);
    await ctx.close();
  }
  fim('a ficha do arquivo');
  console.log('ok: a ficha do arquivo dentro da coluna a 1000 e 1180');
}

async function principal() {
  const { chromium } = require('playwright');
  const s = await subirEscrita(TABELAS);
  const como = (email) => (caminho, init = {}) => fetch(`${s.api}${caminho}`, { ...init, headers: { 'content-type': 'application/json', 'cf-access-authenticated-user-email': email, ...init.headers } });
  await como(MARINA)('/eu/tour', { method: 'POST' });
  await semear(como, 'toque-base');
  await semear(como, 'toque-sem-praca', { praca: '' });
  const navegador = await chromium.launch();
  try {
    await noComputador(navegador, s.url);
    await mandarComFalta(navegador, s.url);
    await noCelular(navegador, s.url);
    await deitado(navegador, s.url);
    await fichaDoArquivo(navegador, s.url);
  } finally {
    await navegador.close();
    await s.descer();
  }
}

module.exports = { rodar: principal };
