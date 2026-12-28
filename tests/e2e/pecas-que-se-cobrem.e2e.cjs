// As peças que se cobriam, encostavam ou saíam tortas no app (achadas na revisão das capturas do catálogo, #642):
// - o balão da nota sem nota, para quem só lê: o × fica ao lado do texto;
// - o cartão Tempo da escrita, com o pino da arte junto do limite: o pino não cobre o rótulo da duração;
// - a lista do título da folha: a linha escolhida fica dentro da caixa;
// - a claquete da escrita: "classificação?" e "duração?" saem inteiros;
// - as bolinhas dos designers do card, em todos os tamanhos: sobrepostas, com 1 px de folga até as iniciais da vizinha
//   ("MW"), afastadas no hover e dentro do card, também com 5 pessoas;
// - o menu do tipo do trecho (a grade) e o menu em lista: o nome do palpite começa onde começam os dos vizinhos;
// - a lápide do link quebrado: o nome da claquete não encosta no rótulo PROD., também quando é comprido.
//
// NODE_PATH=$(npm root -g) npm run e2e:pecas-que-se-cobrem            o Clássico, claro e escuro, em 1440, 1280 e 390
// CAPTURAS=pasta …                                                    os cinco estilos, com as imagens (densidade 2)
// SO=nota,regua,listaEPilula,bolinhas,menuDoPalpite,lapide …         só esses casos
// SO_CAPTURAR=1 …                                                     não confere (as imagens de antes do conserto)
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { ESTILOS } = require('./variantes.cjs');
const { hoje } = require('./dia.cjs');
// o servidor dos temas: já tem a designer com o cadastro, a redatora (que só lê o card) e as Produções
const { montar, CHEFE, LIA, RITA } = require('./temas.cjs');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:pecas-que-se-cobrem');
  process.exit(2);
}

const CAPTURAS = process.env.CAPTURAS || '';
const SO_CAPTURAR = !!process.env.SO_CAPTURAR;
const SO = process.env.SO?.split(',');
const VOCAB = { programas: [{ nome: 'Novela do Vento', chaves: ['VENTO'], categoria: 'Novelas' }], redatores: [], editores: [], pauta: [] };
const COM_A_REGUA = 'roteiro-da-regua';
const VAZIO = 'roteiro-vazio';
const EM_PALPITE = 'roteiro-em-palpite';
const MUITAS = 'roteiro-de-muitas-artes';
const CINCO = ['Dora Lima', 'Mauro Wanderley', 'Wanda Matos', 'Rui Alves', 'Gil Costa'];
const LARGURAS = [1440, 1280, 390];

const de = (email) => ({ 'cf-access-authenticated-user-email': email, 'content-type': 'application/json' });
const fala = (texto) => ({ type: 'text', text: texto });
const arte = (texto, id) => ({ type: 'text', text: texto, marks: [{ type: 'arte', attrs: { id, subtipo: 'cartao', sugerido: false } }] });
/** A fala com o número de palavras que põe a arte seguinte no segundo 30, o limite da claquete (o ritmo da chamada). */
const PALAVRAS_ATE_A_ARTE = 148;
const DOC = {
  type: 'doc',
  content: [
    { type: 'paragraph', attrs: { tipo: 'locucao', confirmado: true }, content: [fala(`${Array.from({ length: PALAVRAS_ATE_A_ARTE }, (_, i) => ['NESTE', 'SÁBADO', 'A', 'FINAL'][i % 4]).join(' ')} `), arte('SELO DA FINAL', 'a1'), fala(' NA SUA TELA.')] },
  ],
};

async function semear(s) {
  const agora = new Date().toISOString();
  const grava = s.db.prepare("INSERT INTO roteiros (id, dono_email, dono_nome, meta, doc, criado_em, atualizado_em, escrito) VALUES (?, ?, 'Rita Sousa', ?, ?, ?, ?, 'sendo-escrito')");
  const trecho = (tipo, texto) => ({ type: 'paragraph', attrs: { tipo, confirmado: true }, content: [texto] });
  const catorze = { type: 'doc', content: Array.from({ length: 14 }, (_, i) => [trecho('locucao', fala('NESTE SÁBADO, A FINAL.')), trecho('arte', arte(`SELO ${i + 1}`, `m${i}`))]).flat() };
  grava.run(MUITAS, RITA, JSON.stringify({ titulo: 'VENTO 7/12', programa: 'Novela do Vento', duracaoAlvoSeg: 30, duracaoModo: 'fechar' }), JSON.stringify(catorze), agora, agora);
  grava.run(COM_A_REGUA, RITA, JSON.stringify({ titulo: 'VENTO 5/12', programa: 'Novela do Vento', praca: 'SP', duracaoAlvoSeg: 30, duracaoModo: 'fechar' }), JSON.stringify(DOC), agora, agora);
  assert.equal((await fetch(`${s.api}/roteiros-escritos`, { method: 'POST', headers: de(RITA), body: JSON.stringify({ id: VAZIO }) })).status, 201);
  grava.run(EM_PALPITE, RITA, JSON.stringify({ titulo: 'VENTO 6/12', programa: 'Novela do Vento' }), JSON.stringify({ type: 'doc', content: [{ type: 'paragraph', attrs: { tipo: 'locucao', confirmado: false }, content: [fala('NESTE SÁBADO, A FINAL.')] }] }), agora, agora);
  const designers = s.db.prepare('UPDATE producoes SET designers = ? WHERE claquete LIKE ?');
  assert.equal(designers.run(JSON.stringify(CINCO), 'Novela Sinfonia%').changes, 1);
  // a Produção que a Lia está fazendo ganha uma alteração, sem nota
  const { id } = s.db.prepare("SELECT id FROM producoes WHERE claquete LIKE 'Cozinha de Vó%'").get();
  const r = await fetch(`${s.api}/producoes/arte`, { method: 'POST', headers: de(LIA), body: JSON.stringify({ producao: id, arte: 'trocar o selo', acao: 'incluir', alteracao: true }) });
  assert.equal(r.status, 200, `a alteração do card: ${await r.text()}`);
}

async function abrir(navegador, s, { email, estilo, modo, largura, hash }) {
  const celular = largura < 600;
  const preferencia = await fetch(`${s.api}/eu/preferencias`, { method: 'PUT', headers: de(email), body: JSON.stringify({ 'tema.estilo': estilo }) });
  assert.equal(preferencia.status, 200);
  const ctx = await navegador.newContext({ viewport: { width: largura, height: celular ? 844 : 900 }, ...(celular ? { isMobile: true, hasTouch: true } : {}), locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', colorScheme: modo === 'escuro' ? 'dark' : 'light', extraHTTPHeaders: { 'cf-access-authenticated-user-email': email }, ...(CAPTURAS ? { deviceScaleFactor: 2 } : {}) });
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(email), url: s.url }]);
  await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
  await ctx.route((u) => u.pathname === '/api/eu/tour', (r) => r.fulfill({ json: { ok: true } }));
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(s.url + hash);
  return { ctx, p, erros };
}

async function capturar(alvo, nome) {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  await alvo.screenshot({ path: join(CAPTURAS, `${nome}.png`), animations: 'disabled' });
}

const confere = (o, rotulo) => {
  if (!SO_CAPTURAR) assert.ok(o, rotulo);
};

/** Os dois retângulos se cruzam (com meio pixel de folga)? */
const cruzam = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
const caixaDoTexto = (e) => {
  const r = document.createRange();
  r.selectNodeContents(e);
  const { left, right, top, bottom } = r.getBoundingClientRect();
  return { left, right, top, bottom };
};
const caixa = (e) => {
  const { left, right, top, bottom } = e.getBoundingClientRect();
  return { left, right, top, bottom };
};

async function nota(navegador, s, v, nome) {
  // a redatora não escreve nota: ela chega ao card pela Pauta
  // o dia do calendário no endereço: de madrugada, a Pauta sem dia ainda abre na véspera (dia.cjs)
  const { ctx, p, erros } = await abrir(navegador, s, { ...v, email: RITA, hash: `#/pauta/dia/${hoje}` });
  const claquete = p.getByText(/Cozinha de Vó/).filter({ visible: true }).first();
  await claquete.waitFor({ timeout: 20000 });
  await claquete.click();
  const botao = p.locator('.card-aberto .cu-nota').first();
  await botao.waitFor({ timeout: 15000 });
  await botao.click();
  const balao = p.locator('.card-aberto .nota-da-alteracao .balao-comentario');
  await balao.waitFor();
  await p.waitForTimeout(400);
  assert.equal(await balao.locator('textarea').count(), 0, 'quem só lê não escreve');
  const texto = await balao.locator('.nota-vazia').evaluate(caixaDoTexto);
  const fechar = await balao.locator('.balao-fechar').evaluate(caixa);
  await capturar(p.locator('.card-aberto .cu-sub-alteracoes').first(), `nota-${nome}`);
  confere(!cruzam(texto, fechar), `${nome}: o × em cima do "sem nota"`);
  assert.deepEqual(erros, []);
  await ctx.close();
}

/** O cartão Tempo começa recolhido: abre. No celular ele não está na folha: devolve false. */
async function abrirOTempo(p) {
  await p.locator('.folha-escrita').waitFor({ timeout: 30000 });
  await p.waitForTimeout(900);
  const cartao = p.locator('.cartao-do-tempo >> visible=true').first();
  if (!(await cartao.count())) return false;
  const recolhido = cartao.locator('.prod-grupo-chev[aria-expanded="false"]');
  if (await recolhido.count()) await recolhido.click();
  await p.locator('.regua-alvo >> visible=true').first().waitFor({ timeout: 10000 });
  await p.waitForTimeout(500);
  return true;
}

async function regua(navegador, s, v, nome) {
  const { ctx, p, erros } = await abrir(navegador, s, { ...v, email: RITA, hash: `#/roteiros/${COM_A_REGUA}` });
  if (!(await abrirOTempo(p))) return void (await ctx.close());
  const r = p.locator('.regua-do-tempo >> visible=true').first();
  await r.scrollIntoViewIfNeeded();
  const [onde, limite] = await r.evaluate((e) => [parseFloat(e.querySelector('.regua-pino.arte').style.left), parseFloat(e.querySelector('.regua-alvo').style.left)]);
  assert.ok(Math.abs(onde - limite) < 4, `${nome}: o pino (${onde}%) junto do limite (${limite}%)`);
  const rotulo = await r.locator('.regua-alvo > span').evaluate(caixaDoTexto);
  const pinos = await r.locator('.regua-pino.arte').evaluateAll((l) => l.map((e) => { const { left, right, top, bottom } = e.getBoundingClientRect(); return { left, right, top, bottom }; }));
  await capturar(r, `regua-${nome}`);
  confere(pinos.every((pino) => !cruzam(pino, rotulo)), `${nome}: o pino da arte em cima do rótulo da duração`);
  assert.deepEqual(erros, []);
  await ctx.close();
}

/** Com 14 artes, nenhum pino cobre o número do vizinho, e a escala fica entre a trilha e a legenda. */
async function pinosDaRegua(navegador, s, v, nome) {
  const { ctx, p, erros } = await abrir(navegador, s, { ...v, email: RITA, hash: `#/roteiros/${MUITAS}` });
  if (!(await abrirOTempo(p))) return void (await ctx.close());
  const r = p.locator('.regua-do-tempo >> visible=true').first();
  await r.scrollIntoViewIfNeeded();
  const caixas = (seletor) => r.locator(seletor).evaluateAll((l) => l.map((e) => { const { left, right, top, bottom } = e.getBoundingClientRect(); return { left, right, top, bottom }; }));
  const pinos = await caixas('.regua-pino.arte');
  const [[trilho], [marca], [partes]] = [await caixas('.regua-trilho'), await caixas('.regua-marcas'), await caixas('.regua-partes')];
  await capturar(r, `regua-14-${nome}`);
  const rotulo = await r.locator('.regua-alvo > span').evaluate(caixaDoTexto);
  assert.equal(pinos.length, 14, `${nome}: os 14 pinos (${pinos.length})`);
  confere(pinos.every((pino) => !cruzam(pino, rotulo)), `${nome}: um pino em cima do rótulo da duração`);
  confere(pinos.every((a, i) => i === 0 || a.left >= pinos[i - 1].right - 0.5), `${nome}: os pinos das artes se cobrem`);
  confere(marca.top - trilho.bottom <= 8 && marca.bottom <= partes.top, `${nome}: a escala longe da trilha que ela mede`);
  // na lista das artes, a bolinha de um e de dois algarismos tem a mesma largura: o texto começa no mesmo lugar
  const larguras = await p.locator('.escrita-lado .artes.so-lista .b').evaluateAll((l) => l.map((e) => Math.round(e.getBoundingClientRect().width * 10) / 10));
  confere(larguras.length >= 14 && new Set(larguras).size === 1, `${nome}: as bolinhas das artes em larguras diferentes (${larguras})`);
  assert.deepEqual(erros, []);
  await ctx.close();
}

async function listaEPilula(navegador, s, v, nome) {
  const { ctx, p, erros } = await abrir(navegador, s, { ...v, email: RITA, hash: `#/roteiros/${VAZIO}` });
  await p.locator('.folha-escrita-titulo').waitFor({ timeout: 30000 });
  await p.waitForTimeout(900);
  // a claquete começa recolhida: abre pela cabeça
  const cabeca = p.locator('.claquete-da-escrita .claquete-cabeca[aria-expanded="false"] >> visible=true');
  if (await cabeca.count()) await cabeca.click();
  const claquete = p.locator('.claquete-da-escrita >> visible=true').first();
  await claquete.locator('.claquete-classificacao').waitFor({ timeout: 10000 });
  await p.waitForTimeout(500);
  const cortadas = await claquete.locator('.escolha-no-balao-valor').evaluateAll((l) => l.filter((e) => e.clientWidth && e.scrollWidth > e.clientWidth).map((e) => e.textContent));
  await capturar(p.locator('.claquete-da-escrita').first(), `claquete-${nome}`);
  confere(!cortadas.length, `${nome}: cortado na claquete: ${cortadas.join(', ')}`);
  await p.click('.folha-escrita-titulo');
  await p.keyboard.type('vent', { delay: 30 });
  const lista = p.locator('.lista-da-claquete');
  await lista.waitFor();
  await p.waitForTimeout(400);
  const fora = await lista.evaluate((l) => {
    const c = l.getBoundingClientRect();
    return [...l.querySelectorAll('li[role="option"]')].map((li) => li.getBoundingClientRect()).filter((r) => r.left < c.left - 0.5 || r.right > c.right + 0.5).length;
  });
  await capturar(lista, `lista-${nome}`);
  confere(fora === 0, `${nome}: ${fora} linha(s) da lista fora da caixa`);
  await p.keyboard.press('Escape');
  await p.fill('.folha-escrita-titulo', '');
  assert.deepEqual(erros, []);
  await ctx.close();
}

/** Cada par de bolinhas: quanto a segunda entra embaixo da primeira e a folga entre o anel de cima e a tinta das iniciais. */
const paresDeBolinhas = (p) =>
  p.evaluate(() => {
    const lapis = document.createElement('canvas').getContext('2d');
    return [...document.querySelectorAll('.prod-card .prod-bolinhas')].filter((g) => g.offsetWidth).flatMap((g) => {
      const card = g.closest('.prod-card').getBoundingClientRect();
      const bs = [...g.querySelectorAll('.cu-bolinha')];
      return bs.slice(1).map((b, i) => {
        const [a, c, cs] = [bs[i].getBoundingClientRect(), b.getBoundingClientRect(), getComputedStyle(b)];
        lapis.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
        lapis.letterSpacing = '0.02em';
        const m = lapis.measureText(b.textContent.trim());
        const anel = Number(/ 0px 0px 0px ([\d.]+)px/.exec(getComputedStyle(bs[i]).boxShadow)?.[1] ?? 0);
        const entra = a.right - c.left;
        // as iniciais ficam no centro da bolinha (o `e2e:iniciais` mede)
        const folga = (c.width - m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2 - entra - anel;
        return { onde: g.closest('.prod-card').dataset.caso ?? 'app', letras: b.textContent.trim(), solta: !!bs[i].closest('.prod-sair'), resto: b.classList.contains('prod-bolinha-resto'), entra, folga, fora: c.right > card.right + 0.5 };
      });
    });
  });

/** Os tamanhos de card, com o CSS do app: a coluna, Produzindo, uma linha, o do quadro e a linha da Lista no celular. */
const CASOS = { coluna: ['', 'prod-card'], produzindo: ['produzindo', 'prod-card'], uma: ['', 'prod-card uma'], leve: ['', 'prod-card leve'], linha: ['', 'prod-card leve', 'linha'] };

async function bolinhas(navegador, s, v, nome) {
  const { ctx, p, erros } = await abrir(navegador, s, { ...v, email: LIA, hash: '#/designer/producoes' });
  await p.locator('.prod-bolinhas .cu-bolinha >> visible=true').first().waitFor({ timeout: 20000 });
  await p.evaluate((casos) => {
    const bolinha = (t, mais = '') => `<span class="cu-bolinha ${mais}" style="--cor:#a16207"><span class="texto-da-bolinha">${t}</span></span>`;
    const caixa = document.createElement('div');
    caixa.innerHTML = Object.entries(casos).map(([caso, [coluna, classe, densidade]]) => `<div class="prod-coluna" data-coluna="${coluna}" style="width:236px"><div class="${classe}" data-caso="${caso}" ${densidade ? `data-densidade="${densidade}"` : ''}><span class="prod-pe"><span class="prod-gente"><span class="prod-bolinhas ${densidade ? 'prod-leve-gente' : ''}">${bolinha('DL')}${bolinha('MW')}${densidade ? '' : bolinha('+3', 'prod-bolinha-resto')}</span></span></span></div></div>`).join('');
    document.querySelector('.prod-card').closest('main, body').append(caixa);
  }, CASOS);
  await p.waitForTimeout(500);
  const pares = await paresDeBolinhas(p);
  await capturar(p.locator('.prod-card:has(.prod-bolinhas .cu-bolinha + .cu-bolinha) >> visible=true').first(), `bolinhas-${nome}`);
  assert.deepEqual([...new Set(pares.map((x) => x.onde))].sort(), ['app', ...Object.keys(CASOS)].sort(), `${nome}: o app e os cinco tamanhos`);
  const ruins = pares.filter((x) => x.folga < 1 || x.fora || (!x.solta && x.entra <= 0));
  confere(!ruins.length, `${nome}: iniciais sem 1 px de folga, bolinha fora do card ou sem sobreposição: ${JSON.stringify(ruins)}`);
  // no hover, afastam-se (a linha da Lista não tem o que afastar)
  if (v.largura > 600)
    for (const caso of ['coluna', 'produzindo', 'uma', 'leve']) {
      await p.locator(`[data-caso="${caso}"] .prod-bolinhas`).hover();
      await p.waitForTimeout(400);
      const [par] = (await paresDeBolinhas(p)).filter((x) => x.onde === caso);
      confere(par.entra < 0, `${nome}: no hover, as bolinhas se afastam (${caso}: ${par.entra})`);
    }
  assert.deepEqual(erros, []);
  await ctx.close();
}

/** Onde o nome começa em cada item, a partir da borda dele; só os itens de linha, da mesma lista ou da mesma grade. */
const comecos = (lista) =>
  lista.evaluate((l) =>
    [...l.querySelectorAll('.menu-item')].filter((i) => i.offsetWidth && i.querySelector('.menu-ico, svg')).map((i) => ({ palpite: i.classList.contains('palpite'), x: Math.round((i.querySelector('.menu-texto').getBoundingClientRect().left - i.getBoundingClientRect().left) * 10) / 10 })),
  );

async function menuDoPalpite(navegador, s, v, nome) {
  const { ctx, p, erros } = await abrir(navegador, s, { ...v, email: RITA, hash: `#/roteiros/${EM_PALPITE}` });
  const trecho = p.locator('.texto-escrita > p').first();
  await trecho.waitFor({ timeout: 30000 });
  await p.waitForTimeout(900);
  await trecho.evaluate((e) => {
    const b = e.getBoundingClientRect();
    e.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: b.left + 30, clientY: b.top + b.height / 2 }));
  });
  const grade = p.locator('.menu-da-folha .menu-grade');
  await grade.waitFor({ timeout: 10000 });
  await p.waitForTimeout(300);
  const naGrade = await comecos(grade);
  await capturar(p.locator('.menu-da-folha'), `menu-${nome}`);
  await ctx.close();
  const daVitrine = await abrir(navegador, s, { ...v, email: CHEFE, hash: '#/vitrine/MenuDeContexto' });
  const lista = daVitrine.p.locator('#peca-MenuDeContexto .menu-de-contexto:has(.palpite)');
  await lista.waitFor({ timeout: 30000 });
  await daVitrine.p.waitForTimeout(500);
  const naLista = await comecos(lista);
  await daVitrine.ctx.close();
  for (const [onde, itens] of [['na grade', naGrade], ['na lista', naLista]]) {
    assert.equal(itens.filter((i) => i.palpite).length, 1, `${nome}: um palpite ${onde}`);
    confere(new Set(itens.map((i) => i.x)).size === 1, `${nome}: os nomes ${onde} começam em lugares diferentes: ${JSON.stringify(itens)}`);
  }
  assert.deepEqual(erros, []);
}

async function lapide(navegador, s, v, nome) {
  const { ctx, p, erros } = await abrir(navegador, s, { ...v, email: CHEFE, hash: '#/vitrine/LinkQuebrado' });
  const cenas = p.locator('#peca-LinkQuebrado .lq-cena:has(.lq-nota[x="102"])');
  await cenas.first().waitFor({ timeout: 30000 });
  await p.waitForTimeout(500);
  const vaos = await cenas.evaluateAll((l) =>
    l.map((c) => {
      const giz = c.querySelector('.lq-giz');
      const caixa = giz.getBBox();
      // a letra maiúscula ocupa uns 73% do corpo, acima da linha de base
      const topo = Number(giz.getAttribute('y')) - parseFloat(getComputedStyle(giz).fontSize) * 0.8;
      return { vao: topo - Number(c.querySelector('.lq-rotulo').getAttribute('y')), passa: caixa.x + caixa.width > 268 };
    }),
  );
  await capturar(cenas.last(), `lapide-${nome}`);
  assert.equal(vaos.length, 2, `${nome}: a lápide curta e a comprida`);
  confere(vaos.every((x) => x.vao >= 4 && !x.passa), `${nome}: o nome encosta no PROD. ou passa da claquete: ${JSON.stringify(vaos)}`);
  assert.deepEqual(erros, []);
  await ctx.close();
}

(async () => {
  const s = await montar();
  await semear(s);
  const navegador = await chromium.launch();
  let falhou = false;
  try {
    const falhas = [];
    for (const estilo of CAPTURAS ? ESTILOS : ['classico'])
      for (const modo of ['claro', 'escuro'])
        for (const largura of LARGURAS) {
          const v = { estilo, modo, largura };
          const nome = `${largura}-${estilo}-${modo}`;
          for (const caso of [nota, regua, pinosDaRegua, listaEPilula, bolinhas, menuDoPalpite, lapide].filter((c) => !SO || SO.includes(c.name))) {
            try {
              await caso(navegador, s, v, nome);
            } catch (e) {
              falhas.push(`${caso.name}: ${e.message.split('\n')[0]}`);
              console.log(`✘ ${falhas.at(-1)}`);
            }
          }
          console.log(`… ${nome}`);
        }
    assert.deepEqual(falhas, []);
    console.log('✔ o × ao lado de "sem nota", o rótulo da duração livre do pino, a lista dentro da caixa, as pílulas da claquete inteiras, as iniciais das bolinhas sobrepostas inteiras, o palpite alinhado e a lápide sem encostar');
  } catch (e) {
    falhou = true;
    console.error(e);
  } finally {
    await navegador.close();
    await s.descer();
  }
  process.exit(falhou ? 1 : 0);
})();
