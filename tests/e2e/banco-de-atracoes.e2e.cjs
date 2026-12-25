// Ponta a ponta do banco de atrações na Agenda da Fila (#510), rodado à parte do vitest: `npm run e2e:banco-de-atracoes`.
//
// Sobe o servidor e o Vite como os outros e2e (banco temporário, dados fictícios, nada sai para a rede), com as
// atrações num Teable de mentira (o cadastro de verdade, `servidor/cadastros.mjs`, lendo de lá). Confere o banco como
// mais uma aba da Agenda da Fila ("exibição · entrada · entrega · banco", como o banco na agenda de filmes: o título e a
// contagem mudam, a escolha fica lembrada no navegador depois de recarregar; o cabeçalho da Fila fica sem aba), a grade compacta agrupada pela categoria (na ordem das opções do campo, a de fora depois e "sem
// categoria" no fim; dentro, em ordem alfabética), cada atração com a capa reserva, o nome e as keys; os grupos que
// recolhem; a lupa do topo que busca no banco inteiro (o nome, a categoria e as keys); e a ficha da atração (a mesma da
// Configuração › Atrações) no card aberto. No computador, no tablet e no celular: nada vaza, a página não rola de lado,
// sem unha e sem check verde.
// #514: os grupos recolhidos voltam recolhidos depois de recarregar (lembrados por pessoa); a imagem própria da atração
// na ficha (escolhida no seletor, solta na janela com o "Pode soltar", tirada e desfeita pela caixinha), guardada no
// PROMeiro; no banco e na ficha, a capa quadrada (o cover centralizado de uma imagem deitada, gerada aqui, com a
// original guardada inteira); sem imagem, a capa reserva.
// #516: a linha do resultado da busca mostra a imagem da atração (a mesma capa, pequena); sem imagem, o ícone.
// Os espaços: 16 px entre a faixa das keys sem atração, os filtros e a lista, em cinco larguras e enquanto a faixa abre e
// fecha; na Tabela, cada categoria no cartão dela, a 12 px da outra.
// O acabamento: a letra do título no meio da linha dela, nada vaza com palavra, key e categoria sem espaço, a ordem do foco
// é a da tela, o foco da faixa à vista, o mesmo nome, número, recuo e sombra nas duas vistas, e o movimento do filtro, da
// troca Grade · Tabela e da volta da busca (parado com o movimento reduzido).
// Com CAPTURAS=<pasta>, guarda as telas nos temas claro e escuro.
//
// Precisa do Playwright com o Chromium. Instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:banco-de-atracoes
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { subir } = require('./tour.e2e.cjs');
const { folgaDaLetra, rolagemNosCantos, semCheckVerde } = require('./coerencia.cjs');

let chromium, devices;
try {
  ({ chromium, devices } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:banco-de-atracoes');
  process.exit(2);
}

const RAIZ = join(__dirname, '..', '..');
const RUI = 'rui.exemplo@exemplo.com';
const CAPTURAS = process.env.CAPTURAS || '';

/* ---------- as atrações fictícias, no Teable de mentira ---------- */
const ATRACOES = [
  ['recFlor', 'Flor de Sal', 'Novela', ['FLOR', 'FDS']],
  ['recVento', 'Vento Norte', 'Novela', ['VENTO']],
  ['recDona', 'Dona da Casa', 'Novela', ['DONACASA']],
  ['recArena', 'Arena Total', 'Esporte', ['ARENA']],
  ['recCopa', 'Copa de Bairro', 'Esporte', ['COPA']],
  ['recDomingo', 'Domingo de Festa', 'Variedades', ['DOMFESTA']],
  ['recCafe', 'Café com Prosa', 'Variedades', ['CAFE', 'PROSA']],
  ['recShow', 'Show da Virada', 'Variedades', ['VIRADA']],
  ['recPapo', 'Bate-Papo', 'Talk show', ['PAPO']],
  ['recFestival', 'Festival das Luzes', '', ['FESTLUZ']],
  ['recLonga', 'Os Delírios de Consumo de Uma Atração com o Nome Bem Comprido', '', []],
].map(([id, atracao, categoria, keys]) => ({ id, fields: { atracao, ...(categoria ? { categoria } : {}), acervo: 'sem acervo' }, keys }));
const KEYS = ATRACOES.flatMap((a) => a.keys.map((key, i) => ({ id: `recK${a.id.slice(3)}${i}`, fields: { key, atracoes: [{ id: a.id }] } })));
const ENV = { TEABLE_URL: 'http://teable-falso', TEABLE_TOKEN: 'falso', TEABLE_CADASTRO: 'tblAtracoes', TEABLE_ATRACOES: 'tblKeys' };

async function teableDasAtracoes(url, init = {}) {
  const u = new URL(url);
  const metodo = init.method ?? 'GET';
  const ok = (d) => ({ ok: true, status: 200, json: async () => d, text: async () => '' });
  const m = /\/api\/table\/(\w+)\/(record|field)/.exec(u.pathname);
  if (!m) throw new Error(`pedido inesperado ao Teable: ${u.pathname}`);
  const [, tabela, oque] = m;
  if (metodo !== 'GET') throw new Error(`o banco de atrações só lê o Teable: ${metodo} ${u.pathname}`);
  if (oque === 'field' && tabela === 'tblKeys') return ok([{ id: 'fldKey', name: 'key', type: 'singleLineText' }, { id: 'fldKeyAtr', name: 'atracoes', type: 'link' }]);
  if (oque === 'field')
    return ok([
      { id: 'fldNome', name: 'atracao', type: 'singleLineText' },
      { id: 'fldCat', name: 'categoria', type: 'singleSelect', options: { choices: ['Novela', 'Esporte', 'Filme', 'Variedades'].map((name) => ({ name })) } },
      { id: 'fldAcervo', name: 'acervo', type: 'singleSelect', options: { choices: [{ name: 'próprio' }, { name: 'do filme' }, { name: 'sem acervo' }] } },
    ]);
  const lista = tabela === 'tblAtracoes' ? ATRACOES : KEYS;
  return ok({ records: lista.map((r) => ({ id: r.id, fields: r.fields })) });
}

/* ---------- um roteiro na fila (o topo dela) e outro já no Trello (a Agenda, onde o banco mora) ---------- */
const doc = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'LOC: TEXTO FICTÍCIO.' }] }] };
async function porUmRoteiro(api, id, claquete) {
  const agora = new Date().toISOString();
  const d = new Date(Date.now() + 2 * 86_400_000);
  const data = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const meta = { claquete, titulo: claquete, programa: 'Flor de Sal', tipoPrograma: 'novela', dataExibicao: data, capitulo: null, edicao: '', praca: 'RJ', redator: 'Redator Fictício', editor: 'Editora Fictícia', locutor: '', selo: '', duracaoAlvoSeg: 30, duracaoModo: 'fechar', layout: 'padrao', status: 'rascunho' };
  const r = await fetch(`${api}/roteiros/${id}`, { method: 'PUT', headers: { 'content-type': 'application/json', 'cf-access-authenticated-user-email': RUI }, body: JSON.stringify({ roteiro: { id, meta, doc, revisao: 1, criadoEm: agora, atualizadoEm: agora, publico: true }, nArtes: 1 }) });
  if (!r.ok) throw new Error(`semear o roteiro: ${r.status} ${await r.text()}`);
}

/** Abre o banco pela aba da Agenda e espera a grade. */
async function abrirOBanco(p) {
  const aba = p.locator('.secao-trello .abas-criterio [data-criterio="banco"]');
  await aba.scrollIntoViewIfNeeded();
  await aba.click();
  await p.locator('.banco-na-agenda .banco-pasta').first().waitFor({ timeout: 15000 });
}

/* ---------- as conferências ---------- */
async function capturar(p, nome) {
  if (!CAPTURAS) return;
  for (const [tema, esquema] of [['claro', 'light'], ['escuro', 'dark']]) {
    await p.emulateMedia({ colorScheme: esquema });
    await p.waitForTimeout(300);
    await p.screenshot({ path: join(CAPTURAS, `${nome}-${tema}.png`) });
  }
  await p.emulateMedia({ colorScheme: 'light' });
}

async function semRolagemDeLado(p, onde) {
  const [largura, conteudo] = await p.evaluate(() => [innerWidth, document.documentElement.scrollWidth]);
  assert.ok(conteudo <= largura, `${onde}: a página rola para o lado (${conteudo} > ${largura})`);
}

/** Nada vaza do banco: cada nome e cada linha ficam dentro do cartão, e cada cartão dentro da tela. */
async function nadaVaza(p, onde) {
  const fora = await p.evaluate(() => {
    const r = [];
    for (const c of document.querySelectorAll('.banco-grade .poster-filme')) {
      const caixa = c.getBoundingClientRect();
      if (!caixa.width) continue;
      if (caixa.right > innerWidth + 0.5) r.push(`fora da tela: ${c.textContent.slice(0, 30)}`);
      for (const e of c.querySelectorAll('.poster-filme-titulo, .poster-filme-linha')) {
        const b = e.getBoundingClientRect();
        if (b.right > caixa.right + 0.5 || b.left < caixa.left - 0.5) r.push(`${e.className}: ${e.textContent.slice(0, 30)}`);
      }
    }
    for (const h of document.querySelectorAll('.banco-pasta .hoje-bloco-cabeca')) if (h.scrollWidth > h.clientWidth + 1) r.push(`a cabeça do grupo ${h.textContent}`);
    for (const l of document.querySelectorAll('.atracoes-busca .prod-achado-abrir')) if (l.scrollWidth > l.clientWidth + 1) r.push(`a linha da busca ${l.textContent.slice(0, 30)}`);
    return r;
  });
  assert.deepEqual(fora, [], `${onde}: nada vaza`);
}

/** Sem unha: nenhum item, cartão, linha ou bloco do banco ou da ficha com a faixa colorida na borda esquerda. */
async function semUnha(p, onde) {
  const unhas = await p.evaluate(() =>
    [...document.querySelectorAll('.banco-na-agenda *, .card-aberto *')]
      .filter((e) => {
        const cs = getComputedStyle(e);
        const borda = parseFloat(cs.borderLeftWidth) >= 3 && cs.borderLeftStyle !== 'none' && parseFloat(cs.borderRightWidth) < 1;
        const sombra = cs.boxShadow
          .replace(/rgba?\([^)]*\)/g, '')
          .split(',')
          .filter((x) => /inset/.test(x))
          .some((x) => {
            const [dx, dy, borrao] = (x.match(/-?[\d.]+px/g) ?? []).map(parseFloat);
            return dx >= 3 && dy === 0 && !borrao;
          });
        return borda || sombra;
      })
      .map((e) => e.className),
  );
  assert.deepEqual(unhas, [], `${onde}: sem unha`);
}

/** Os grupos à vista, na ordem: [nome, quantos]. */
const gruposNaTela = (p) => p.locator('.banco-pasta').evaluateAll((ss) => ss.map((s) => [s.querySelector('h2').textContent, Number(s.querySelector('.prod-conta').textContent)]));
/** Os nomes de um grupo, na ordem da grade. */
const nomesDoGrupo = (p, id) => p.locator(`.banco-pasta[data-categoria="${id}"] .poster-filme-titulo`).allTextContents();
/** Quantas capas na primeira linha da grade de um grupo, e a largura delas. */
const primeiraLinha = (p, id) =>
  p.locator(`.banco-pasta[data-categoria="${id}"] .poster-filme-capa`).evaluateAll((cs) => {
    const topo = Math.round(cs[0].getBoundingClientRect().top);
    const linha = cs.filter((c) => Math.round(c.getBoundingClientRect().top) === topo);
    return { n: linha.length, largura: Math.round(linha[0].getBoundingClientRect().width) };
  });

/** Uma imagem PNG gerada no navegador (deitada ou em pé, com faixas nas pontas: o cover centralizado as corta). */
const gerarImagem = (p, largura, altura) =>
  p.evaluate(async ([l, a]) => {
    const c = document.createElement('canvas');
    c.width = l;
    c.height = a;
    const g = c.getContext('2d');
    g.fillStyle = 'teal';
    g.fillRect(0, 0, l, a);
    g.fillStyle = 'tomato';
    g.fillRect(0, 0, l / 8, a);
    g.fillRect(l - l / 8, 0, l / 8, a);
    g.fillStyle = 'gold';
    g.beginPath();
    g.arc(l / 2, a / 2, Math.min(l, a) / 3, 0, 2 * Math.PI);
    g.fill();
    return c.toDataURL('image/png').split(',')[1];
  }, [largura, altura]).then((b64) => Buffer.from(b64, 'base64'));

/** A capa de uma atração (no banco ou na ficha): quadrada? a imagem carregada, em cover centralizado, e o tamanho da
    original. */
const comoEstaACapa = (capa) =>
  capa.evaluate((c) => {
    const r = c.getBoundingClientRect();
    const img = c.querySelector('img');
    const cs = img && getComputedStyle(img);
    return { quadrada: Math.abs(r.width - r.height) < 1.5, largura: Math.round(r.width), img: !!img, carregou: !!img?.classList.contains('carregou') && img.complete && img.naturalWidth > 0, cover: cs?.objectFit, centro: cs?.objectPosition, original: img ? [img.naturalWidth, img.naturalHeight] : null, reserva: !!c.querySelector('.capa-sem-poster') };
  });

/** A ficha de uma atração da grade: abre no card aberto e espera o nome. */
async function abrirFicha(p, nome, tocar = false) {
  const capa = p.locator('.banco-grade .poster-filme', { hasText: nome }).first().locator('.poster-filme-capa');
  await capa.scrollIntoViewIfNeeded();
  if (tocar) await capa.tap();
  else await capa.click();
  const painel = p.locator('.card-aberto[role=dialog]');
  await painel.locator('#cfg-ficha-atracao-titulo', { hasText: nome }).waitFor();
  await p.waitForTimeout(700);
  return painel;
}
async function fecharFicha(p) {
  await p.keyboard.press('Escape');
  await p.locator('.card-aberto[role=dialog]').waitFor({ state: 'detached' });
}

async function noComputador(navegador, s) {
  const ctx = await navegador.newContext({ viewport: { width: 1440, height: 900 }, extraHTTPHeaders: { 'cf-access-authenticated-user-email': RUI } });
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(`${s.url}#/designer`);
  await p.locator('.secao-trello .abas-criterio').waitFor({ timeout: 30000 });
  // o cabeçalho da Fila como antes da #510: o título, a contagem e o envio, sem aba
  assert.equal(await p.locator('.fila-topo .abas-criterio').count(), 0, 'o cabeçalho da Fila sem aba');
  assert.equal(await p.locator('.fila-topo h1').textContent(), 'Fila');
  assert.match(await p.locator('.fila-topo .fila-total').textContent(), /1 roteiro na fila/);
  // as abas da Agenda: o critério e o banco, como o banco na agenda de filmes; sem escolha, a exibição
  assert.deepEqual(await p.locator('.secao-trello .abas-criterio [role=tab]').allTextContents(), ['exibição', 'entrada', 'entrega', 'banco']);
  assert.equal(await p.getByRole('tab', { name: 'exibição' }).getAttribute('aria-selected'), 'true');
  assert.equal(await p.locator('.secao-trello-topo h2').textContent(), 'Agenda');
  // o convite do tour ("primeira vez por aqui?") fecha no primeiro clique fora: sai antes
  const convite = p.getByRole('button', { name: 'Agora não' });
  if (await convite.count()) await convite.click();
  await p.waitForTimeout(400);
  await capturar(p, 'banco-atracoes-00-fila');
  await abrirOBanco(p);
  await p.waitForTimeout(800);
  assert.equal(await p.getByRole('tab', { name: 'banco' }).getAttribute('aria-selected'), 'true');
  // escolhido o banco, o título e a contagem mudam; a semana sai e o banco fica no lugar dela; a fila fica
  assert.equal(await p.locator('.banco-na-agenda .secao-trello-topo h2').textContent(), 'Banco de atrações');
  assert.equal(await p.locator('.banco-na-agenda .secao-trello-conta .ct-item').first().textContent(), '11 atrações');
  // ao lado da contagem, o "+ Nova atração"; em cima, o seletor Grade/Tabela, com a grade escolhida
  assert.equal(await p.locator('.banco-na-agenda .banco-nova-atracao').count(), 1, 'o "+ Nova atração" no topo do banco');
  assert.equal(await p.locator('.banco-na-agenda [role=radio][aria-label="Grade"][aria-checked="true"]').count(), 1, 'a grade escolhida');
  assert.equal(await p.locator('.agenda-sanfona').count(), 0, 'sem a semana no banco');
  assert.equal(await p.locator('.fila-topo h1').textContent(), 'Fila');
  // os grupos pela categoria: a ordem das opções do campo, a de fora (Talk show) depois e "sem categoria" no fim
  assert.deepEqual(await gruposNaTela(p), [['Novela', 3], ['Esporte', 2], ['Variedades', 3], ['Talk show', 1], ['sem categoria', 2]]);
  assert.deepEqual(await nomesDoGrupo(p, 'novela'), ['Dona da Casa', 'Flor de Sal', 'Vento Norte'], 'no grupo, em ordem alfabética');
  // cada atração: a capa reserva só com o ícone (#635), o nome embaixo e as keys na linha
  const flor = p.locator('.banco-grade .poster-filme', { hasText: 'Flor de Sal' });
  assert.deepEqual([await flor.locator('.capa-sem-poster').textContent(), await flor.locator('.poster-filme-titulo').textContent()], ['', 'Flor de Sal']);
  assert.equal(await flor.locator('.poster-filme-linha').textContent(), 'FLOR · FDS');
  assert.equal(await flor.locator('.poster-filme-capa svg').count(), 1, 'o ícone da atração na capa');
  // a grade compacta, como a dos filmes
  const linha = await primeiraLinha(p, 'novela');
  assert.ok(linha.largura >= 110 && linha.largura <= 140, `a capa compacta (${linha.largura} px)`);
  await semRolagemDeLado(p, 'computador, o banco');
  await nadaVaza(p, 'computador, o banco');
  await semUnha(p, 'computador, o banco');
  await semCheckVerde(p, 'o banco');
  assert.deepEqual(await rolagemNosCantos(p), [], 'o banco: nenhuma rolagem no canto');
  await capturar(p, 'banco-atracoes-01-computador');
  // a Tabela: os filtros por categoria e a tabela agrupada, com a mesma contagem; a escolha fica no navegador
  await p.locator('.banco-na-agenda [role=radio][aria-label="Tabela"]').click();
  await p.locator('.banco-na-agenda .cfg-tabela-atracoes .cfg-ta-linha').first().waitFor();
  assert.equal(await p.locator('.banco-na-agenda .cfg-ta-linha').count(), 11, 'a tabela com as 11 atrações');
  assert.equal(await p.locator('.banco-na-agenda .banco-grade').count(), 0, 'sem a grade na tabela');
  await semRolagemDeLado(p, 'computador, a tabela');
  await semUnha(p, 'computador, a tabela');
  await capturar(p, 'banco-atracoes-01b-computador-tabela');
  await p.locator('.banco-na-agenda [role=radio][aria-label="Grade"]').click();
  await p.locator('.banco-na-agenda .banco-pasta').first().waitFor();

  // os grupos recolhem: a cabeça toda (o mouse) e a seta (o teclado, com o aria-expanded)
  const cabeca = p.locator('.banco-pasta[data-categoria="novela"] .hoje-bloco-cabeca');
  await cabeca.click();
  await p.locator('.banco-pasta[data-categoria="novela"] .artes-dobra[data-dobrada]').waitFor({ state: 'attached' });
  assert.equal(await cabeca.locator('button').getAttribute('aria-expanded'), 'false');
  await p.locator('.banco-pasta[data-categoria="sem"] .prod-grupo-chev').focus();
  await p.keyboard.press('Enter');
  await p.locator('.banco-pasta[data-categoria="sem"] .artes-dobra[data-dobrada]').waitFor({ state: 'attached' });
  await p.waitForTimeout(500);
  await capturar(p, 'banco-atracoes-02-recolhidos');
  // #514: os recolhidos ficam lembrados por pessoa: recarregar volta com os dois recolhidos
  await p.reload();
  await p.locator('.banco-pasta').first().waitFor({ timeout: 30000 });
  await p.locator('.banco-pasta[data-categoria="sem"] .artes-dobra[data-dobrada]').waitFor({ state: 'attached' });
  assert.deepEqual(await p.locator('.banco-pasta:has(.artes-dobra[data-dobrada])').evaluateAll((ss) => ss.map((x) => x.dataset.categoria)), ['novela', 'sem'], '#514: os grupos recolhidos voltam recolhidos');
  assert.equal(await cabeca.locator('button').getAttribute('aria-expanded'), 'false');
  await cabeca.click();
  await p.locator('.banco-pasta[data-categoria="sem"] .hoje-bloco-cabeca').click();
  await p.waitForFunction(() => !document.querySelector('.banco-pasta .artes-dobra[data-dobrada]'));
  await p.waitForTimeout(400);
  await p.reload();
  await p.locator('.banco-pasta').first().waitFor({ timeout: 30000 });
  await p.waitForTimeout(600);
  assert.equal(await p.locator('.banco-pasta .artes-dobra[data-dobrada]').count(), 0, '#514: abertos de novo, voltam abertos');

  // #514: a capa da atração é quadrada; sem imagem, a capa reserva
  assert.deepEqual(await comoEstaACapa(p.locator('.banco-grade .poster-filme', { hasText: 'Flor de Sal' }).locator('.poster-filme-capa')).then((c) => [c.quadrada, c.img, c.reserva]), [true, false, true], 'sem imagem: a capa reserva, quadrada');

  // a ficha: a mesma da Configuração › Atrações, no card aberto, com as permissões de quem cadastra
  const painel = await abrirFicha(p, 'Flor de Sal');
  assert.equal(await painel.locator('.cfg-ficha-atracao').count(), 1);
  assert.match(await painel.locator('.cfg-ficha-sobre').textContent(), /atração · Novela/);
  assert.equal(await painel.getByRole('textbox').first().isDisabled(), false, 'quem cadastra muda o nome');
  assert.equal(await painel.locator('.keys-ficha').textContent().then((t) => /FLOR/.test(t) && /FDS/.test(t)), true);
  await semUnha(p, 'computador, a ficha');
  await semCheckVerde(p, 'a ficha');
  await capturar(p, 'banco-atracoes-03-computador-ficha');

  // #514: a imagem própria da atração, na ficha: sem ela, a capa reserva quadrada; quem cadastra clica e abre a área
  const capaDaFicha = painel.locator('.cfg-atr-imagem-capa');
  assert.equal(await capaDaFicha.evaluate((c) => c.tagName), 'BUTTON', 'quem cadastra muda a imagem');
  assert.deepEqual(await comoEstaACapa(capaDaFicha).then((c) => [c.quadrada, c.reserva]), [true, true]);
  await capaDaFicha.click();
  await painel.locator('.cfg-atr-imagem-soltar').waitFor();
  assert.match(await painel.locator('.cfg-atr-imagem-soltar').textContent(), /Pôr uma imagem.*cole/);
  assert.equal(await painel.getByRole('button', { name: 'Tirar a imagem' }).count(), 0, 'sem imagem, nada para tirar');
  await semUnha(p, 'computador, a área da imagem');
  await capturar(p, 'banco-atracoes-10-computador-ficha-area');
  // escolhe no seletor: uma imagem deitada (3:2), guardada inteira; na tela, o quadrado em cover centralizado
  await painel.locator('.cfg-atr-imagem input[type=file]').setInputFiles({ name: 'flor.png', mimeType: 'image/png', buffer: await gerarImagem(p, 300, 200) });
  await painel.locator('.cfg-atr-imagem-capa img.carregou').waitFor({ timeout: 10000 });
  await p.locator('.desfazer', { hasText: 'Imagem posta em Flor de Sal' }).waitFor();
  assert.equal(await painel.locator('.cfg-atr-imagem-soltar').count(), 0, 'a área fecha depois de pôr');
  const naFicha = await comoEstaACapa(capaDaFicha);
  assert.deepEqual([naFicha.quadrada, naFicha.cover, naFicha.centro, naFicha.original], [true, 'cover', '50% 50%', [300, 200]], `a ficha: o quadrado em cover centralizado, a original inteira (${JSON.stringify(naFicha)})`);
  await p.waitForTimeout(500);
  await capturar(p, 'banco-atracoes-11-computador-ficha-com-imagem');
  await fecharFicha(p);
  // no banco, a capa quadrada com a imagem; as outras continuam com a capa reserva
  const capaDaFlor = p.locator('.banco-grade .poster-filme', { hasText: 'Flor de Sal' }).locator('.poster-filme-capa');
  await capaDaFlor.locator('img.carregou').waitFor({ timeout: 10000 });
  const noBanco = await comoEstaACapa(capaDaFlor);
  assert.deepEqual([noBanco.quadrada, noBanco.cover, noBanco.centro, noBanco.original, noBanco.reserva], [true, 'cover', '50% 50%', [300, 200], false], `o banco: a capa quadrada com a imagem (${JSON.stringify(noBanco)})`);
  assert.ok(noBanco.largura >= 110 && noBanco.largura <= 140, `a capa compacta (${noBanco.largura} px)`);
  assert.equal(await comoEstaACapa(p.locator('.banco-grade .poster-filme', { hasText: 'Vento Norte' }).locator('.poster-filme-capa')).then((c) => c.reserva), true);

  // solta na janela (com o "Pode soltar"): uma imagem em pé, na ficha de outra atração
  const vento = await abrirFicha(p, 'Vento Norte');
  await vento.locator('.cfg-atr-imagem-capa').click();
  await vento.locator('.cfg-atr-imagem-soltar').waitFor();
  const emPe = (await gerarImagem(p, 200, 320)).toString('base64');
  await p.evaluate((b64) => {
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const dt = new DataTransfer();
    dt.items.add(new File([bytes], 'vento.png', { type: 'image/png' }));
    window.__arrasto = dt;
    document.body.dispatchEvent(new DragEvent('dragenter', { bubbles: true, cancelable: true, dataTransfer: dt }));
  }, emPe);
  await p.locator('.soltar', { hasText: 'Vira a imagem da atração' }).waitFor();
  await p.evaluate(() => document.body.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: window.__arrasto })));
  await vento.locator('.cfg-atr-imagem-capa img.carregou').waitFor({ timeout: 10000 });
  assert.equal(await p.locator('.soltar').count(), 0, 'o "Pode soltar" sai');
  assert.deepEqual(await comoEstaACapa(vento.locator('.cfg-atr-imagem-capa')).then((c) => [c.quadrada, c.original]), [true, [200, 320]]);
  await fecharFicha(p);

  // tira, com a caixinha do desfazer: volta a capa reserva, e o desfazer a põe de volta
  const fichaDaFlor = await abrirFicha(p, 'Flor de Sal');
  await fichaDaFlor.locator('.cfg-atr-imagem-capa').click();
  assert.match(await fichaDaFlor.locator('.cfg-atr-imagem-soltar').textContent(), /Trocar a imagem/);
  await fichaDaFlor.getByRole('button', { name: 'Tirar a imagem' }).click();
  await fichaDaFlor.locator('.cfg-atr-imagem-capa .capa-sem-poster').waitFor();
  const caixinha = p.locator('.desfazer', { hasText: 'Imagem de Flor de Sal tirada' });
  await caixinha.waitFor();
  await caixinha.getByRole('button', { name: 'Desfazer' }).click();
  await fichaDaFlor.locator('.cfg-atr-imagem-capa img.carregou').waitFor({ timeout: 10000 });
  assert.deepEqual(await comoEstaACapa(fichaDaFlor.locator('.cfg-atr-imagem-capa')).then((c) => c.original), [300, 200], 'o desfazer volta a mesma imagem');
  // o Esc fecha a área antes do card
  await fichaDaFlor.locator('.cfg-atr-imagem-capa').click();
  await fichaDaFlor.locator('.cfg-atr-imagem-soltar').waitFor();
  await p.keyboard.press('Escape');
  await fichaDaFlor.locator('.cfg-atr-imagem-soltar').waitFor({ state: 'detached' });
  assert.equal(await p.locator('.card-aberto[role=dialog]').count(), 1, 'o Esc fechou só a área');
  await fecharFicha(p);
  await p.locator('.banco-grade .poster-filme', { hasText: 'Vento Norte' }).locator('img.carregou').waitFor({ timeout: 10000 });
  await semRolagemDeLado(p, 'computador, o banco com imagens');
  await nadaVaza(p, 'computador, o banco com imagens');
  await semUnha(p, 'computador, o banco com imagens');
  await p.waitForTimeout(400);
  await capturar(p, 'banco-atracoes-12-computador-com-imagens');

  // a lupa do topo busca no banco inteiro: o nome, a categoria e as keys; o clique abre a ficha; o Esc limpa
  await p.locator('.lupa-do-topo .busca.lupa').click();
  await p.keyboard.type('arena');
  const achados = p.locator('.atracoes-busca .prod-achado');
  await achados.first().waitFor();
  await p.waitForTimeout(700);
  // a lupa busca no banco: a fila fica inteira, sem o "nada na fila"
  assert.equal(await p.locator('.lista .nada-na-busca, .lista > .vazio').count(), 0, 'a busca do banco não filtra a fila');
  assert.equal(await p.locator('.lista .ficha').count(), 1, 'a fila fica inteira');
  assert.match(await p.locator('.atracoes-busca h2').textContent(), /1 atração com.*arena/);
  assert.match(await p.locator('.atracoes-busca .prod-busca-dica').textContent(), /no banco inteiro/);
  assert.match(await achados.first().textContent(), /Arena Total.*ARENA.*Esporte/);
  await p.locator('.lupa-do-topo .busca input').fill('novela');
  await p.waitForTimeout(600);
  assert.deepEqual(await achados.locator('.atracao-achado-nome').allTextContents(), ['Dona da Casa', 'Flor de Sal', 'Vento Norte']);
  // #516: a linha da busca mostra a imagem da atração (a mesma capa, em cover centralizado); sem imagem, o ícone
  await achados.filter({ hasText: 'Vento Norte' }).locator('.atracao-achado-icone img.carregou').waitFor({ timeout: 10000 });
  const doVento = await comoEstaACapa(achados.filter({ hasText: 'Vento Norte' }).locator('.atracao-achado-icone'));
  assert.deepEqual([doVento.quadrada, doVento.cover, doVento.centro, doVento.reserva], [true, 'cover', '50% 50%', false], `a busca: a imagem da atração (${JSON.stringify(doVento)})`);
  const daDona = await comoEstaACapa(achados.filter({ hasText: 'Dona da Casa' }).locator('.atracao-achado-icone'));
  assert.deepEqual([daDona.quadrada, daDona.img, daDona.reserva], [true, false, true], 'a busca: sem imagem, o ícone');
  assert.equal(await achados.filter({ hasText: 'Dona da Casa' }).locator('.atracao-achado-icone svg').count(), 1, 'a busca: o ícone');
  assert.equal(await achados.filter({ hasText: 'Dona da Casa' }).locator('.atracao-achado-icone .capa-sem-poster').textContent(), '', 'a busca: sem o nome na capa pequena');
  await capturar(p, 'banco-atracoes-13-computador-busca-com-imagem');
  await p.locator('.lupa-do-topo .busca input').fill('prosa');
  await p.waitForTimeout(600);
  assert.deepEqual(await achados.locator('.atracao-achado-nome').allTextContents(), ['Café com Prosa'], 'pela key');
  await nadaVaza(p, 'computador, a busca');
  await semUnha(p, 'computador, a busca');
  await capturar(p, 'banco-atracoes-04-busca');
  await achados.first().locator('button').click();
  await p.locator('.card-aberto[role=dialog] #cfg-ficha-atracao-titulo', { hasText: 'Café com Prosa' }).waitFor();
  await fecharFicha(p);
  await p.locator('.lupa-do-topo .busca input').fill('zzz');
  await p.locator('.atracoes-busca .prod-busca-nada', { hasText: 'nenhuma atração com isso no banco' }).waitFor();
  await p.locator('.lupa-do-topo .busca input').focus();
  await p.keyboard.press('Escape');
  await p.locator('.atracoes-busca').waitFor({ state: 'detached' });
  assert.equal(await p.locator('.banco-de-atracoes').isVisible(), true);

  // a escolha fica lembrada no navegador: recarregar volta ao banco; a semana volta pelas abas do critério
  await p.reload();
  await p.locator('.banco-pasta').first().waitFor({ timeout: 30000 });
  assert.equal(await p.getByRole('tab', { name: 'banco' }).getAttribute('aria-selected'), 'true');
  await p.getByRole('tab', { name: 'entrada' }).click();
  await p.locator('.agenda-sanfona').waitFor();
  assert.equal(await p.locator('.secao-trello-topo h2').textContent(), 'Agenda');
  assert.equal(await p.getByRole('tab', { name: 'entrada' }).getAttribute('aria-selected'), 'true');
  assert.equal(await p.locator('.banco-pasta').count(), 0);
  // as setas do teclado trocam de aba: da entrega, a seta da direita vai ao banco
  await p.getByRole('tab', { name: 'entrega' }).click();
  await p.getByRole('tab', { name: 'entrega' }).focus();
  await p.keyboard.press('ArrowRight');
  await p.locator('.banco-pasta').first().waitFor();
  assert.deepEqual(erros, [], 'sem erros na página (computador)');
  await ctx.close();
  console.log('ok   o banco de atrações no computador');
}

async function noTablet(navegador, s) {
  const ctx = await navegador.newContext({ viewport: { width: 820, height: 1180 }, hasTouch: true, extraHTTPHeaders: { 'cf-access-authenticated-user-email': RUI } });
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(`${s.url}#/designer`);
  await p.locator('.secao-trello .abas-criterio').waitFor({ timeout: 30000 });
  await abrirOBanco(p);
  await p.waitForTimeout(1000);
  await semRolagemDeLado(p, 'tablet, o banco');
  await nadaVaza(p, 'tablet, o banco');
  await semUnha(p, 'tablet, o banco');
  await capturar(p, 'banco-atracoes-05-tablet');
  const painel = await abrirFicha(p, 'Arena Total', true);
  assert.match(await painel.locator('.cfg-ficha-sobre').textContent(), /Esporte/);
  await semRolagemDeLado(p, 'tablet, a ficha');
  await fecharFicha(p);
  assert.deepEqual(erros, [], 'sem erros na página (tablet)');
  await ctx.close();
  console.log('ok   o banco de atrações no tablet');
}

async function noCelular(navegador, s) {
  const ctx = await navegador.newContext({ ...devices['iPhone 13'], extraHTTPHeaders: { 'cf-access-authenticated-user-email': RUI } });
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(`${s.url}#/designer`);
  await p.locator('.secao-trello .abas-criterio').waitFor({ timeout: 30000 });
  assert.equal(await p.locator('.fila-topo .abas-criterio').count(), 0, 'celular: o cabeçalho da Fila sem aba');
  await capturar(p, 'banco-atracoes-14-celular-fila');
  await abrirOBanco(p);
  await p.waitForTimeout(1000);
  const linha = await primeiraLinha(p, 'novela');
  assert.equal(linha.n, 3, 'celular: 3 colunas');
  await semRolagemDeLado(p, 'celular, o banco');
  await nadaVaza(p, 'celular, o banco');
  await semUnha(p, 'celular, o banco');
  // os alvos de toque: as cabeças dos grupos com 44px de altura (as abas são as da Agenda, com a altura delas)
  const pequenos = await p.evaluate(() =>
    [...document.querySelectorAll('.banco-pasta .hoje-bloco-cabeca')]
      .map((b) => ({ r: b.getBoundingClientRect(), t: b.textContent.trim().slice(0, 20) }))
      .filter(({ r }) => r.width > 0 && r.height < 44)
      .map(({ r, t }) => `${t} (${Math.round(r.width)}×${Math.round(r.height)})`),
  );
  assert.deepEqual(pequenos, [], 'celular: alvos menores que 44px');
  await capturar(p, 'banco-atracoes-06-celular');
  await p.evaluate(() => scrollTo(0, document.querySelector('.banco-na-agenda').getBoundingClientRect().top + scrollY - 8));
  await p.waitForTimeout(300);
  await capturar(p, 'banco-atracoes-15-celular-banco-na-agenda');
  // o nome comprido quebra dentro da capa e do cartão
  await p.locator('.banco-grade .poster-filme', { hasText: 'Os Delírios' }).scrollIntoViewIfNeeded();
  await nadaVaza(p, 'celular, o nome comprido');
  await capturar(p, 'banco-atracoes-07-celular-sem-categoria');
  // #514: no celular, a capa quadrada também (com a imagem e a capa reserva)
  await p.locator('.banco-grade .poster-filme', { hasText: 'Flor de Sal' }).scrollIntoViewIfNeeded();
  await p.locator('.banco-grade .poster-filme', { hasText: 'Flor de Sal' }).locator('img.carregou').waitFor({ timeout: 10000 });
  for (const nome of ['Flor de Sal', 'Dona da Casa']) {
    const c = await comoEstaACapa(p.locator('.banco-grade .poster-filme', { hasText: nome }).locator('.poster-filme-capa'));
    assert.ok(c.quadrada && (nome === 'Flor de Sal' ? c.carregou : c.reserva), `celular, ${nome}: ${JSON.stringify(c)}`);
  }
  await p.evaluate(() => scrollTo(0, 0));
  await p.waitForTimeout(300);
  await capturar(p, 'banco-atracoes-13-celular-com-imagens');
  // a ficha no celular: só consulta, a tela toda; a imagem quadrada, sem a área de trocar
  const painel = await abrirFicha(p, 'Flor de Sal', true);
  assert.equal(await painel.getByRole('textbox').first().isDisabled(), true, 'no celular, só consulta');
  assert.equal(await painel.locator('.cfg-atr-imagem-capa').evaluate((c) => c.tagName), 'SPAN', 'no celular, a imagem só se vê');
  await painel.locator('.cfg-atr-imagem-capa img.carregou').waitFor({ timeout: 10000 });
  assert.equal(await comoEstaACapa(painel.locator('.cfg-atr-imagem-capa')).then((c) => c.quadrada), true);
  const r = await painel.boundingBox();
  assert.ok(r.width >= 389, 'no celular, a ficha ocupa a tela toda');
  await semRolagemDeLado(p, 'celular, a ficha');
  await semUnha(p, 'celular, a ficha');
  await capturar(p, 'banco-atracoes-08-celular-ficha');
  await fecharFicha(p);
  // a busca no celular
  await p.locator('.lupa-do-topo .busca.lupa').tap();
  await p.keyboard.type('festa');
  await p.locator('.atracoes-busca .prod-achado').first().waitFor();
  await p.waitForTimeout(700);
  await semRolagemDeLado(p, 'celular, a busca');
  await nadaVaza(p, 'celular, a busca');
  await capturar(p, 'banco-atracoes-09-celular-busca');
  // o "‹ Atrações" em cima do banco volta à página Atrações da Configuração
  await p.keyboard.press('Escape');
  const voltar = p.locator('.banco-na-agenda > .aberto-voltar');
  assert.equal((await voltar.textContent()).trim(), 'Atrações');
  await voltar.tap();
  await p.locator('#cfg-cadastro-das-atracoes').waitFor();
  assert.equal(new URL(p.url()).hash, '#/configuracao/atracoes');
  assert.deepEqual(erros, [], 'sem erros na página (celular)');
  await ctx.close();
  console.log('ok   o banco de atrações no celular');
}

/** O respiro do banco e a separação das categorias, em px: os vãos entre os blocos à vista (o topo, os avisos, a faixa,
    os filtros e a lista) e as caixas das categorias na Tabela. */
const medidasDoBanco = (p) =>
  p.evaluate(() => {
    const caixa = (e) => e.getBoundingClientRect();
    const blocos = [document.querySelector('.banco-atracoes > .secao-trello-topo'), ...document.querySelectorAll('.banco-atracoes-corpo > .vaga-y > .vaga-dentro > *, .banco-atracoes-corpo > :not(.vaga-y)')].filter((e) => caixa(e).height);
    const grupos = [...document.querySelectorAll('.cfg-ta-grupo')];
    return {
      vaos: blocos.slice(1).map((e, i) => Math.round(caixa(e).top - caixa(blocos[i]).bottom)),
      entreGrupos: grupos.slice(1).map((g, i) => Math.round(caixa(g).top - caixa(grupos[i]).bottom)),
      caixas: grupos.map((g) => {
        const cs = getComputedStyle(g);
        return [cs.borderTopWidth, cs.borderBottomWidth, cs.borderLeftWidth].every((x) => parseFloat(x) >= 1) && cs.backgroundColor !== getComputedStyle(document.body).backgroundColor;
      }),
      caixaDeFora: getComputedStyle(document.querySelector('.cfg-tabela-atracoes') ?? document.body).borderTopWidth,
    };
  });

/** O x em que começam o título e o conteúdo de cada coluna à vista na Tabela, com a pasta de uma linha mais larga. */
const colunasDaTabela = (p) =>
  p.evaluate(() => {
    const larga = document.querySelectorAll('.cfg-ta-grupo')[2].querySelector('.cfg-atr-pasta');
    const antes = larga.lastChild.data;
    larga.lastChild.data = 'projeto comprido';
    const xis = (e) => Math.round(e.getBoundingClientRect().left * 10) / 10;
    const r = [...document.querySelectorAll('.cfg-ta-cabeca > span')]
      .filter((t) => t.getBoundingClientRect().width)
      .map((t, i) => ({ titulo: t.textContent, x: xis(t), linhas: [...new Set([...document.querySelectorAll('.cfg-ta-linha')].map((l) => xis([...l.children].filter((c) => c.getBoundingClientRect().width)[i])))] }));
    larga.lastChild.data = antes;
    return r;
  });

/** Clica e acompanha a faixa quadro a quadro: a animação da vaga dela e os títulos que ela mostrou. */
const vagaDaFaixa = (p, seletor) =>
  p.evaluate(async (alvo) => {
    const animacoes = new Set();
    const titulos = new Set();
    document.querySelector(alvo).click();
    for (const comeco = performance.now(); performance.now() - comeco < 900; ) {
      await new Promise(requestAnimationFrame);
      const faixa = document.querySelector('#cfg-atr-sem');
      if (!faixa) continue;
      titulos.add(faixa.querySelector('b').textContent);
      for (const a of faixa.closest('.banco-atracoes-corpo > .vaga-y')?.getAnimations() ?? []) animacoes.add(a.animationName);
    }
    return { animacoes: [...animacoes], titulos: [...titulos] };
  }, seletor);

/** A faixa das keys sem atração, os filtros e as categorias: o mesmo respiro entre os blocos, com a faixa fechada,
    aberta e no meio do caminho, e cada categoria da Tabela na caixa dela. */
async function osEspacos(navegador, s) {
  const ctx = await navegador.newContext({ viewport: { width: 1440, height: 900 }, extraHTTPHeaders: { 'cf-access-authenticated-user-email': RUI } });
  const p = await ctx.newPage();
  await p.goto(`${s.url}#/designer`);
  await p.locator('.secao-trello .abas-criterio').waitFor({ timeout: 30000 });
  await abrirOBanco(p);
  const faixa = p.locator('.cfg-atr-sem-topo');
  await faixa.waitFor();
  for (const vista of ['Grade', 'Tabela']) {
    // a troca se toca também no celular, onde divide a linha com a contagem
    await p.setViewportSize({ width: 390, height: 900 });
    await p.locator(`.banco-na-agenda [role=radio][aria-label="${vista}"]`).click();
    await p.locator(vista === 'Grade' ? '.banco-pasta' : '.cfg-ta-grupo').first().waitFor();
    for (const largura of [360, 390, 640, 768, 1024, 1440, 1920]) {
      await p.setViewportSize({ width: largura, height: 900 });
      await p.waitForTimeout(400);
      const onde = `${vista}, ${largura} px`;
      const { vaos } = await medidasDoBanco(p);
      assert.deepEqual(vaos.slice(1), vaos.slice(1).map(() => 16), `${onde}: 16 px entre os blocos (${vaos})`);
      const doSeletor = await p.evaluate(() => Math.round(document.querySelector('.cfg-atr-sem').getBoundingClientRect().top - document.querySelector('.banco-na-agenda .segmento').getBoundingClientRect().bottom));
      assert.equal(largura <= 600 ? doSeletor : vaos[0], 16, `${onde}: 16 px do topo até a faixa`);
      await semRolagemDeLado(p, onde);
      if (vista === 'Tabela') for (const c of await colunasDaTabela(p)) assert.deepEqual(c.linhas, [c.x], `${onde}: ${c.titulo} começa onde começa o conteúdo da coluna`);
      // o seletor na margem da página e longe do título, também na letra larga do Retrô
      for (const estilo of ['', 'retro']) {
        const { longe, sobra } = await p.evaluate(async (e) => {
          if (e) document.documentElement.dataset.estilo = e;
          await document.fonts.ready;
          const topo = document.querySelector('.banco-atracoes > .secao-trello-topo').getBoundingClientRect();
          const seletor = document.querySelector('.banco-na-agenda .segmento').getBoundingClientRect();
          const titulo = document.createRange();
          titulo.selectNodeContents(document.querySelector('.banco-na-agenda .secao-trello-topo h2'));
          const t = titulo.getBoundingClientRect();
          const r = { longe: seletor.left - t.right >= 12 || seletor.top >= t.bottom, sobra: topo.right - seletor.right };
          delete document.documentElement.dataset.estilo;
          return r;
        }, estilo);
        assert.ok(sobra >= 0, `${onde} ${estilo}: o seletor passa ${-sobra} px da margem`);
        assert.ok(longe, `${onde} ${estilo}: o seletor encosta no título`);
      }
    }
  }
  await p.setViewportSize({ width: 1440, height: 900 });
  await p.waitForTimeout(400);
  const separadas = async (onde, quantas) => {
    const m = await medidasDoBanco(p);
    assert.deepEqual(m.caixas, Array(quantas).fill(true), `${onde}: cada categoria na caixa dela`);
    assert.deepEqual(m.entreGrupos, Array(quantas - 1).fill(12), `${onde}: 12 px entre as categorias, como na Lista das Produções`);
    assert.equal(m.caixaDeFora, '0px', `${onde}: sem uma caixa em volta de todas`);
  };
  await separadas('a Tabela', 5);
  // a faixa abre e fecha: o vão até os filtros não muda em nenhum quadro
  for (const aberta of ['true', 'false']) {
    const vaos = await p.evaluate(async () => {
      const topo = document.querySelector('.cfg-atr-sem-topo');
      const r = [];
      topo.click();
      for (const comeco = performance.now(); performance.now() - comeco < 600; ) {
        await new Promise(requestAnimationFrame);
        r.push(Math.round(document.querySelector('.banco-atracoes-corpo > .cfg-filtros').getBoundingClientRect().top - topo.closest('section').getBoundingClientRect().bottom));
      }
      return [...new Set(r)];
    });
    assert.equal(await faixa.getAttribute('aria-expanded'), aberta);
    assert.deepEqual(vaos, [16], `a faixa ${aberta === 'true' ? 'abre' : 'fecha'}: o vão não salta`);
    if (aberta === 'true') assert.equal(await p.locator('.cfg-atr-sem .item-cad').first().evaluate((i) => getComputedStyle(i).borderTopWidth), '0px', 'um fio só em cima do primeiro item');
  }
  // a última key sai: a faixa fecha a vaga dela, com o título de antes; o desfazer abre a vaga de novo
  await faixa.click();
  await p.waitForTimeout(400);
  await p.locator('.ignorar-key').first().click();
  await p.waitForFunction(() => document.querySelectorAll('.cfg-atr-sem .item-cad').length === 1);
  const saiu = await vagaDaFaixa(p, '.ignorar-key');
  assert.deepEqual(saiu, { animacoes: ['vaga-fechar-y'], titulos: ['1 key de claquete sem atração'] }, 'a faixa sai com a vaga');
  await faixa.waitFor({ state: 'detached', timeout: 5000 });
  assert.equal((await medidasDoBanco(p)).vaos[0], 16, 'sem a faixa, os filtros ficam a 16 px do topo');
  const voltou = await vagaDaFaixa(p, '.desfazer .desfazer-botao');
  assert.deepEqual(voltou.animacoes, ['vaga-abrir-y'], 'a faixa entra com a vaga');
  await p.locator('.banco-na-agenda .cfg-filtro', { hasText: 'Esporte' }).click();
  await p.waitForTimeout(400);
  await separadas('com uma categoria escolhida', 1);
  await ctx.close();
  console.log('ok   os espaços e a separação das categorias');
}

/** Clica e diz as animações que correm nos elementos do seletor, no quadro seguinte. */
const animaAoClicar = (p, alvo, quem) =>
  p.evaluate(async ([a, q]) => {
    document.querySelector(a).click();
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    return [...document.querySelectorAll(q)].flatMap((e) => e.getAnimations().map((x) => x.animationName ?? 'deslize'));
  }, [alvo, quem]);

const VISTA = (v) => `.banco-na-agenda [role=radio][aria-label="${v}"]`;

async function oAcabamento(navegador, s) {
  const ctx = await navegador.newContext({ viewport: { width: 1440, height: 900 }, extraHTTPHeaders: { 'cf-access-authenticated-user-email': RUI } });
  const p = await ctx.newPage();
  await p.goto(`${s.url}#/designer`);
  await p.locator('.secao-trello .abas-criterio').waitFor({ timeout: 30000 });
  await abrirOBanco(p);
  await p.locator('.cfg-atr-sem-topo').waitFor();

  // o nome e o número da categoria, iguais nas duas vistas
  const cara = (nome, conta) => p.evaluate(([n, c]) => [getComputedStyle(document.querySelector(n)).fontSize, document.querySelector(c).className, getComputedStyle(document.querySelector(c)).fontSize], [nome, conta]);
  const naGrade = await cara('.banco-pasta h2', '.banco-pasta .hoje-bloco-cabeca > .prod-conta');
  const grade = await folgaDaLetra(p, '.banco-pasta h2', '.hoje-bloco-cabeca');
  assert.ok(Math.abs(grade.emCima - grade.embaixo) <= 1, `o título no meio da linha da Grade: ${grade.emCima} px em cima e ${grade.embaixo} embaixo`);
  await p.locator(VISTA('Tabela')).click();
  await p.locator('.cfg-ta-grupo').first().waitFor();
  await p.waitForTimeout(500);
  assert.deepEqual(await cara('.cfg-ta-nome', '.cfg-ta-titulo .prod-conta'), naGrade, 'o nome e o número da categoria são os mesmos na Grade e na Tabela');

  const { emCima, embaixo } = await folgaDaLetra(p, '.cfg-ta-nome', '.cfg-ta-titulo');
  assert.ok(Math.abs(emCima - embaixo) <= 1, `o título no meio do cartão: ${emCima} px em cima e ${embaixo} embaixo`);

  // o recuo e a sombra da faixa são os do cartão; o foco dela inteiro, por dentro da borda
  for (const largura of [390, 1440]) {
    await p.setViewportSize({ width: largura, height: 900 });
    await p.waitForTimeout(400);
    const [faixa, cartao] = await p.evaluate(() => ['.cfg-atr-sem .bolinha-estado', '.cfg-ta-nome'].map((q) => {
      const e = document.querySelector(q);
      const c = e.closest('.cfg-atr-sem, .cfg-ta-grupo');
      return [e.getBoundingClientRect().left - c.getBoundingClientRect().left, getComputedStyle(c).boxShadow];
    }));
    assert.deepEqual(faixa, cartao, `${largura} px: a faixa tem o recuo e a sombra do cartão`);
  }
  await p.locator('.banco-na-agenda [role=radio][aria-checked="true"]').focus();
  await p.keyboard.press('Tab');
  const foco = await p.evaluate(() => {
    const e = document.activeElement;
    const c = getComputedStyle(e);
    return { faixa: e.matches('.cfg-atr-sem-topo'), estilo: c.outlineStyle, sobra: parseFloat(c.outlineWidth) + parseFloat(c.outlineOffset) };
  });
  assert.deepEqual(foco, { faixa: true, estilo: 'solid', sobra: 0 }, 'o foco da faixa fica por dentro dela, que corta o que passa');

  // o leitor de tela: o grupo com nome, e o título nas quatro colunas
  assert.deepEqual(
    await p.locator('.cfg-ta-grupo').first().evaluate((g) => [document.getElementById(g.getAttribute('aria-labelledby'))?.textContent, g.querySelector('.cfg-ta-titulo [role=cell]').getAttribute('aria-colspan'), g.closest('[role=table]').getAttribute('aria-colcount')]),
    ['Novela', '4', '4'],
  );

  // a ordem do foco no topo é a da tela
  for (const celular of [true, false]) {
    const c = await navegador.newContext({ viewport: { width: celular ? 390 : 768, height: 900 }, hasTouch: celular, isMobile: celular, extraHTTPHeaders: { 'cf-access-authenticated-user-email': RUI } });
    const q = await c.newPage();
    await q.goto(`${s.url}#/designer`);
    await q.locator('.secao-trello .abas-criterio').waitFor({ timeout: 30000 });
    await abrirOBanco(q);
    const lugares = await q.evaluate(() => [...document.querySelectorAll('.banco-na-agenda .secao-trello-topo button')].map((b) => b.getBoundingClientRect()).map((r) => [Math.round((r.top + r.bottom) / 2), Math.round(r.left)]));
    const naTela = lugares.toSorted((a, b) => (Math.abs(a[0] - b[0]) > 10 ? a[0] - b[0] : a[1] - b[1]));
    assert.deepEqual(lugares, naTela, `${celular ? 'celular' : 'tablet'}: o foco anda na ordem da tela`);
    await c.close();
  }

  // palavras, keys e categorias sem espaço quebram dentro da caixa delas
  await p.evaluate(() => {
    const por = (q, t) => ([...document.querySelector(q).childNodes].find((n) => n.nodeType === 3).data = t);
    por('.cfg-ta-linha .c-nome b', 'Superintendenciaextraordinariamentecompridasemespacoalgumnomeio');
    por('.cfg-ta-linha .key', 'KEYEXTREMAMENTECOMPRIDASEMESPACONENHUMPARAQUEBRARNALINHADATABELA');
    por('.cfg-atr-sem .key', 'KEYEXTREMAMENTECOMPRIDASEMESPACONENHUMPARAQUEBRARNALINHADATABELA');
    por('.cfg-ta-nome', 'ENTRETENIMENTOEVARIEDADESDEFIMDEANOETAL');
    por('.cfg-filtros .cfg-filtro:nth-child(2)', 'ENTRETENIMENTOEVARIEDADESDEFIMDEANOETAL');
  });
  await p.locator('.cfg-atr-sem-topo').click();
  for (const largura of [390, 768, 1024, 1440, 1920]) {
    await p.setViewportSize({ width: largura, height: 900 });
    await p.waitForTimeout(400);
    const fora = await p.evaluate(() =>
      [...document.querySelectorAll('.cfg-ta-linha > .c-nome, .cfg-ta-linha > .c-keys, .cfg-ta-linha .key, .cfg-atr-sem .item-cad, .cfg-atr-sem .key, .cfg-ta-titulo, .cfg-filtros, .cfg-filtro')]
        .filter((e) => e.getBoundingClientRect().width && e.childNodes.length)
        .flatMap((e) => {
          const r = document.createRange();
          r.selectNodeContents(e);
          const t = r.getBoundingClientRect();
          const c = e.getBoundingClientRect();
          return t.right > c.right + 0.5 || t.bottom > c.bottom + 0.5 ? [`${e.className}: ${Math.round(t.right - c.right)} px, ${e.textContent.slice(0, 20)}`] : [];
        }),
    );
    assert.deepEqual(fora, [], `${largura} px: nada vaza`);
    await semRolagemDeLado(p, `${largura} px, com nomes sem espaço`);
  }
  await p.locator('.cfg-atr-sem-topo').click();
  await p.setViewportSize({ width: 1440, height: 900 });
  await p.waitForTimeout(500);

  // o filtro fecha e abre a vaga das categorias; a troca leva cada uma ao lugar novo; a busca devolve o banco subindo
  const vagas = '.cfg-tabela-atracoes > .vaga-y';
  const pilula = '.cfg-filtros .cfg-filtro:nth-child(3)';
  const alturas = p.evaluate(async () => {
    const vistas = new Set();
    for (const t = performance.now(); performance.now() - t < 700; await new Promise(requestAnimationFrame)) vistas.add(Math.round(document.querySelector('.cfg-tabela-atracoes').offsetHeight));
    return vistas.size;
  });
  assert.ok((await animaAoClicar(p, pilula, vagas)).includes('vaga-fechar-y'), 'filtrar fecha a vaga das outras categorias');
  assert.ok((await alturas) > 3, 'a tabela encolhe quadro a quadro');
  assert.ok((await animaAoClicar(p, pilula, vagas)).includes('vaga-abrir-y'), 'tirar o filtro abre as vagas');
  await p.waitForTimeout(500);
  assert.ok((await animaAoClicar(p, VISTA('Grade'), '.banco-pasta')).includes('deslize'), 'da Tabela para a Grade, a categoria desliza');
  await p.waitForTimeout(500);
  assert.ok((await animaAoClicar(p, VISTA('Tabela'), '.cfg-ta-grupo')).includes('deslize'), 'da Grade para a Tabela, a categoria desliza');
  const buscar = async () => {
    await p.locator('.lupa-do-topo .busca.lupa').click();
    await p.locator('.lupa-do-topo .busca input').fill('prosa');
    await p.locator('.atracoes-busca').waitFor();
    await p.locator('.lupa-do-topo .busca input').fill('');
    await p.waitForFunction(() => !document.querySelector('.banco-atracoes-corpo').hidden);
    return p.locator('.banco-atracoes-corpo').evaluate((e) => getComputedStyle(e).animationName);
  };
  assert.equal(await buscar(), 'voltar-da-busca', 'fechada a busca, o banco volta subindo');
  await p.waitForTimeout(500);

  // com o movimento reduzido, troca direto
  await p.emulateMedia({ reducedMotion: 'reduce' });
  assert.deepEqual(await animaAoClicar(p, pilula, vagas), []);
  assert.equal(await p.locator('.cfg-ta-grupo').count(), 1);
  assert.deepEqual(await animaAoClicar(p, VISTA('Grade'), '.banco-pasta'), []);
  assert.equal(await buscar(), 'none');

  // com keys em conflito, cruzar a largura do celular troca a lista de avisos sem derrubar a tela
  await p.route('**/api/cadastros*', async (r) => {
    const resposta = await r.fetch();
    const conflitos = [{ key: 'CAFE', atracoes: ATRACOES.slice(0, 2).map((x, i) => ({ id: x.id, nome: x.fields.atracao, keyId: `recK${i}` })) }];
    await r.fulfill({ response: resposta, json: { ...(await resposta.json()), conflitos } });
  });
  await p.emulateMedia({ reducedMotion: 'no-preference' });
  await p.reload();
  await p.locator('.secao-trello .abas-criterio').waitFor({ timeout: 30000 });
  await abrirOBanco(p);
  await p.locator('.cfg-conflito').waitFor();
  for (const largura of [500, 1440]) {
    await p.setViewportSize({ width: largura, height: 900 });
    await p.waitForTimeout(500);
    assert.equal(await p.locator('#banco-conflitos').count(), largura === 500 ? 1 : 0);
    assert.equal(await p.locator('.cfg-atr-sem-topo').last().isVisible(), true, `${largura} px: a tela segue aberta`);
  }
  await ctx.close();
  console.log('ok   o acabamento: a letra no meio, nada vaza, o foco, as duas vistas iguais e o movimento');
}

(async () => {
  if (CAPTURAS) mkdirSync(CAPTURAS, { recursive: true });
  const { criarCadastros } = await import(join(RAIZ, 'servidor', 'cadastros.mjs'));
  const cadastros = (e, deps) => criarCadastros({ ...e, ...ENV }, { ...deps, buscar: teableDasAtracoes });
  const s = await subir({ cadastros, env: ENV });
  await porUmRoteiro(s.api, 'banco510', 'FLOR TEASER');
  await porUmRoteiro(s.api, 'banco510b', 'FLOR CHAMADA');
  s.db.prepare("INSERT INTO envios (roteiro_id, estado, card_id, em) VALUES (?, 'enviado', ?, ?)").run('banco510b', 'cartao510b', new Date().toISOString());
  const navegador = await chromium.launch();
  try {
    await noComputador(navegador, s);
    await noTablet(navegador, s);
    await noCelular(navegador, s);
    // as claquetes de keys que nenhuma atração tem: a faixa entra no banco
    await porUmRoteiro(s.api, 'bancoSem1', 'ZUMBIDO TEASER');
    await porUmRoteiro(s.api, 'bancoSem2', 'QUERMESSE CHAMADA');
    await osEspacos(navegador, s);
    await oAcabamento(navegador, s);
    console.log('ok: o banco de atrações na Agenda da Fila (#510), no computador, no tablet e no celular');
  } finally {
    await navegador.close();
    await s.descer();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
