// Ponta a ponta da rolagem do card aberto (#459, a spec 5.1), rodado à parte do vitest:
// `NODE_PATH=$(npm root -g) node tests/e2e/rolagem-do-card.e2e.cjs`.
//
// A cabeça do card encolhe e abre com o gesto, quadro a quadro, sem parar, recuar nem pular, descendo e subindo, com a
// roda (o mouse e a roda seca) e com o dedo, nos 4 aparelhos (computador, tablet, celular e deitado), nas visões da
// designer e do editor. A cada quadro, grava o topo de um pedaço do conteúdo sob o gesto, a rolagem da área e o
// progresso da cabeça (pelo `--hc`): o conteúdo anda sempre no sentido do gesto e 1:1 com a rolagem (o calço em cima
// compensa a cabeça), a cabeça só encolhe descendo e só abre subindo, e termina aberta. Com pouco para rolar, a cabeça
// fica. Sobe o servidor e o Vite como os outros e2e, com o Teable falso e a Produção fictícia "SUPERCHEF 5/12 SP" (os
// mesmos dados do e2e:texto-no-card). Nomes, e-mails e ids fictícios.
const assert = require('node:assert/strict');
const { join } = require('node:path');
const { subir } = require('./tour.e2e.cjs');
const { abrirOCardDoQuadro } = require('./card-do-quadro.cjs');
const RAIZ = join(__dirname, '..', '..');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) node tests/e2e/rolagem-do-card.e2e.cjs');
  process.exit(2);
}

const LIA = 'lia.moraes@exemplo.com';
const CHEFE = 'chefe.ficticia@exemplo.com';
const VOCAB = { programas: [], redatores: ['Bia Nunes'], editores: ['Eva Manhã'], pauta: [] };
const ID = 'roteiro-superchef-proto';
const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
const mais = (iso, n) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const sp = (iso, h) => new Date(`${iso}T${h}:00-03:00`).toISOString();
const CLAQUETE = 'SUPERCHEF 5/12 SP';
const ARTES = ['ESTREIA SÁBADO', 'OS 12 COZINHEIROS', 'A GRANDE FINAL AO VIVO', 'VOTE NO APP'];
const ARTE = [{ id: 'recArteChef', fields: { card_ID: '', claquete: CLAQUETE, status: '["PRODUZINDO"]', entregue: false, arquivado: false, designers: '["Dora Lima","Lia Moraes"]', artes: ARTES.join(' | '), praca: null, filme: null, data_entrada: sp(mais(hoje, -3), '16:05') } }];
const DESIGNERS = [
  { id: 'recDesDora', fields: { designer: 'Dora Lima', email: 'dora.lima@exemplo.com', status: 'ativo' } },
  { id: 'recDesCaio', fields: { designer: 'Caio Reis', email: 'caio.reis@exemplo.com', status: 'ativo' } },
  { id: 'recDesLia', fields: { designer: 'Lia Moraes', email: LIA, status: 'ativo' } },
];
const AUTO = 'automação do Trello';
// os eventos do card (fictícios)
const EVENTOS = [
  ['criada', null, null, null, 'Bia Nunes', sp(mais(hoje, -3), '16:05')],
  ['etiqueta', 'SP', null, 'automatica', AUTO, sp(mais(hoje, -3), '16:06')],
  ['campo', 'prazo', null, `${mais(hoje, 2)}T18:00:00-03:00`, AUTO, sp(mais(hoje, -3), '16:06')],
  ['campo', 'prioridade', null, 'ALTA', 'Eva Manhã', sp(mais(hoje, -3), '17:20')],
  ['designer-entrou', null, null, 'Dora Lima', 'Dora Lima', sp(mais(hoje, -2), '09:41')],
  ['etapa', null, 'entrada', 'produzindo', AUTO, sp(mais(hoje, -2), '09:41')],
  ['arte-marcada', null, null, 'ESTREIA SÁBADO', 'Dora Lima', sp(mais(hoje, -2), '15:02')],
  ['designer-entrou', null, null, 'Lia Moraes', 'Dora Lima', sp(mais(hoje, -1), '10:15')],
  ['anexo-incluido', null, null, 'logo-superchef.png', 'Lia Moraes', sp(mais(hoje, -1), '11:30')],
  ['arte-marcada', null, null, 'OS 12 COZINHEIROS', 'Lia Moraes', sp(mais(hoje, -1), '18:47')],
  ['campo', 'prazo', `${mais(hoje, 2)}T18:00:00-03:00`, `${mais(hoje, 1)}T15:00:00-03:00`, 'Eva Manhã', sp(hoje, '08:55')],
  ['arte-incluida', null, null, 'VOTE NO APP', AUTO, sp(hoje, '09:02')],
  ['abriu-o-projeto', null, null, 'Lia Moraes', 'Lia Moraes', sp(hoje, '10:20')],
];

const EDU = 'edu.lopes@exemplo.com';
const P = (...partes) => ({ type: 'paragraph', content: partes.map((x) => (typeof x === 'string' ? { type: 'text', text: x } : { type: 'text', text: x.a, marks: [{ type: 'arte', attrs: { id: x.id, subtipo: '', grupo: null, obs: '', sugerido: false } }] })) });
const doc = (fala, quem = 'DOZE COZINHEIROS, UMA COZINHA SÓ: ') => ({
  type: 'doc',
  content: [P('TÉC: abre na cozinha do programa, panelas no fogo.'), P('LOC: ', { a: 'ESTREIA SÁBADO', id: 'c1' }, ` ${fala}`), P(quem, { a: 'OS 12 COZINHEIROS', id: 'c2' }), P('E NO FIM DA TEMPORADA, ', { a: 'A GRANDE FINAL AO VIVO', id: 'c3' }, '.'), P('QUEM FICA? QUEM SAI? ', { a: 'VOTE NO APP', id: 'c4' })],
});

async function semear(s) {
  const como = (email) => (caminho, init = {}) => fetch(`${s.api}${caminho}`, { ...init, headers: { 'content-type': 'application/json', 'cf-access-authenticated-user-email': email, ...init.headers } });
  await s.app.releituraPronta;
  for (const email of [CHEFE, LIA, EDU]) await como(email)('/eu/tour', { method: 'POST' });
  const meta = { claquete: CLAQUETE, titulo: 'Superchef', programa: '', tipoPrograma: 'outro', dataExibicao: mais(hoje, 3), capitulo: null, edicao: '', praca: 'SP', redator: 'Bia Nunes', editor: 'Eva Manhã', locutor: '', selo: '', duracaoAlvoSeg: 30, duracaoModo: 'fechar', layout: 'padrao', status: 'rascunho' };
  const guardar = async (fala, marco, quem) => {
    const r = await como(LIA)(`/roteiros/${ID}`, { method: 'PUT', body: JSON.stringify({ roteiro: { id: ID, meta, doc: doc(fala, quem), revisao: 1, criadoEm: sp(mais(hoje, -3), '15:48'), atualizadoEm: new Date().toISOString() }, nArtes: 4, marco }) });
    if (!r.ok) throw new Error(`roteiro: ${r.status} ${await r.text()}`);
  };
  s.db.prepare("INSERT INTO usuarios (email, nome, visto_em, papel, papel_por, papel_em) VALUES (?, ?, '', 'editor', 'teste', ?) ON CONFLICT (email) DO UPDATE SET papel = excluded.papel").run(EDU, 'Edu Lopes', new Date().toISOString());
  await guardar('O REALITY MAIS SABOROSO DA TV.', undefined, 'DOZE CHEFS, UMA COZINHA SÓ: ');
  await guardar('O REALITY MAIS SABOROSO DA TV.', 'exportou', 'DOZE CHEFS, UMA COZINHA SÓ: ');
  await guardar('O REALITY MAIS SABOROSO DA TELEVISÃO.', 'exportou');
  s.db.prepare('UPDATE producoes SET roteiro_id = ? WHERE claquete = ?').run(ID, CLAQUETE);
  const producao = s.db.prepare('SELECT id FROM producoes WHERE claquete = ?').get(CLAQUETE).id;
  s.db.prepare('UPDATE producoes SET artes_mudadas = ? WHERE id = ?').run(JSON.stringify([{ arte: 'A GRANDE FINAL AO VIVO', antes: 'A FINAL AO VIVO', deOnde: 'revisao', quem: 'Bia Nunes', quando: sp(hoje, '09:30') }]), producao);
  const ev = s.db.prepare('INSERT INTO eventos (id, producao_id, tipo, campo, antes, depois, quem_id, quem_nome, quando, trello_acao, chave, anotado_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL, ?)');
  EVENTOS.forEach(([tipo, campo, antes, depois, quem, quando], i) => ev.run(`ev-chef-${i}`, producao, tipo, campo, antes, depois, quem ? `membro-${quem.normalize('NFD').replace(/[^a-z]/gi, '').toLowerCase()}` : null, quem, quando, quando));
}

const TAM = { computador: [1440, 900], tablet: [820, 1180], celular: [390, 844], deitado: [844, 390] };
const SEL = { lado: '.cu-lado-rola', texto: '.cu-texto-col .cu-texto-rolar', rola: '.cu-rola' };
const EMAIL = { designer: LIA, editor: EDU };

/** Uma volta: abre o card, estica a área com um bloco no fim (para ter o que rolar), desce e sobe, e mede. */
async function volta(b, url, { visao, ap, area, fonte, curto = false }) {
  const [w, h] = TAM[ap];
  const email = EMAIL[visao];
  const toque = fonte === 'dedo';
  const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: ap === 'celular', hasTouch: toque || w < 1000, deviceScaleFactor: 1, extraHTTPHeaders: { 'cf-access-authenticated-user-email': email } });
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(email), url }]);
  await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(`${url}#/designer/producoes`);
  await abrirOCardDoQuadro(p, CLAQUETE);
  await p.getByRole('dialog').locator('.cu').waitFor();
  await p.waitForTimeout(900);
  const caixa = await p.evaluate(([s, curto]) => {
    const a = document.querySelector(s);
    if (!a) return null;
    const d = document.createElement('div');
    // curto: só um pouco a mais que a vista (menos de 180 px para rolar): o conteúdo de antes sai de cena
    d.style.height = curto ? '0px' : '1600px';
    if (curto) for (const f of a.children) f.style.display = 'none';
    a.appendChild(d);
    if (curto) d.style.height = `${Math.max(0, a.clientHeight - a.scrollHeight + 120)}px`;
    const r = a.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + Math.min(r.height / 2, 260), h: r.height, top: r.top };
  }, [SEL[area], curto]);
  assert.ok(caixa, `${visao}/${ap}: a área ${area} existe`);
  const X = caixa.x;
  const Y = Math.min(caixa.y, caixa.top + caixa.h / 2);
  await p.evaluate((s) => {
    const ar = document.querySelector('.cu-area');
    const a = document.querySelector(s);
    const filhos = [...a.querySelectorAll(':scope > *, :scope > .texto > *')];
    const r0 = a.getBoundingClientRect();
    const alvo = filhos.find((f) => f.getBoundingClientRect().bottom > r0.top + 40) || filhos[0];
    const P = () => {
      const h1 = parseFloat(ar.style.getPropertyValue('--h1'));
      const h2 = parseFloat(ar.style.getPropertyValue('--h2'));
      const hc = parseFloat(ar.style.getPropertyValue('--hc'));
      return h1 - h2 > 0 && hc ? (h1 - hc) / (h1 - h2) : 0;
    };
    window.__P = P;
    window.__rec = [];
    const passo = () => {
      window.__rec.push([P(), alvo.getBoundingClientRect().top, a.scrollTop]);
      window.__raf = requestAnimationFrame(passo);
    };
    window.__raf = requestAnimationFrame(passo);
  }, SEL[area]);
  const cdp = await ctx.newCDPSession(p);
  const rolar = async (dist) => {
    if (fonte === 'roda') {
      for (let i = 0; i < Math.ceil(Math.abs(dist) / 100); i++) {
        await p.mouse.move(X, Y);
        await p.mouse.wheel(0, Math.sign(dist) * 100);
        await p.waitForTimeout(40);
      }
      return;
    }
    if (toque) {
      // o dedo de verdade: passos de 8 px a cada 16 ms, em arrastos curtos dentro da área
      let falta = dist;
      while (Math.abs(falta) > 1) {
        const lance = Math.sign(falta) * Math.min(Math.abs(falta), 300, h * 0.35, caixa.h * 0.8);
        falta -= lance;
        let y = Y + lance / 2;
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: X, y }] });
        const n = Math.ceil(Math.abs(lance) / 8);
        for (let i = 0; i < n; i++) {
          y -= lance / n;
          await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: X, y }] });
          await p.waitForTimeout(16);
        }
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await p.waitForTimeout(120);
      }
      return;
    }
    // a roda do mouse e o trackpad: a rolagem suave do Chrome
    await cdp.send('Input.synthesizeScrollGesture', { x: Math.round(X), y: Math.round(Y), yDistance: -dist, gestureSourceType: 'mouse', speed: 900, preventFling: false, repeatCount: 0 });
  };
  const marca = (n) => p.evaluate((n) => window.__rec.push(n), n);
  await marca('desce');
  await rolar(Math.min(1400, caixa.h * 3));
  await p.waitForTimeout(700);
  await marca('sobe');
  await rolar(-3000);
  await p.waitForTimeout(300);
  await rolar(-1500);
  await p.waitForTimeout(700);
  const rec = await p.evaluate(() => (cancelAnimationFrame(window.__raf), window.__rec));
  const fim = await p.evaluate(() => window.__P());
  // o tanto que a cabeça encolhe (sem o que sumir, nada encolhe)
  const n = await p.evaluate(() => { const ar = document.querySelector('.cu-area'); return parseFloat(ar.style.getPropertyValue('--h1')) - parseFloat(ar.style.getPropertyValue('--h2')); });
  await ctx.close();
  // a análise de cada fase
  const out = { desce: { recuo: 0, pMax: 0, pVolta: 0, rolou: 0 }, sobe: { recuo: 0, pMin: 9, pVolta: 0 }, desvio: 0, fim, n, erros };
  let fase = null;
  let ant = null;
  for (const r of rec) {
    if (typeof r === 'string') {
      fase = r;
      ant = null;
      continue;
    }
    if (!fase) continue;
    const [pp, y, st] = r;
    const o = out[fase];
    if (ant) {
      const dy = y - ant[1];
      const dst = st - ant[2];
      if (fase === 'desce') {
        o.recuo = Math.max(o.recuo, dy);
        o.pVolta = Math.max(o.pVolta, ant[0] - pp);
        o.rolou = Math.max(o.rolou, st);
      } else {
        o.recuo = Math.max(o.recuo, -dy);
        o.pVolta = Math.max(o.pVolta, pp - ant[0]);
      }
      // o conteúdo anda 1:1 com a rolagem: a cabeça que muda não o empurra (o calço compensa)
      out.desvio = Math.max(out.desvio, Math.abs(dy + dst));
    }
    if (fase === 'desce') o.pMax = Math.max(o.pMax, pp);
    else o.pMin = Math.min(o.pMin, pp);
    ant = r;
  }
  return out;
}

async function principal() {
  const { TEABLE_FALSO, teableFalso } = await import(join(RAIZ, 'tests', 'fixtures', 'teable-falso.mjs'));
  const { comTabelas } = await import(join(RAIZ, 'servidor', 'tabelas-do-teable.mjs'));
  const { criarCadastros } = await import(join(RAIZ, 'servidor', 'cadastros.mjs'));
  const teable = teableFalso({ EDICAO_producao: 'pauta_e2e', ARTE_producao: 'arte_e2e', designers: 'designers_e2e' }, { registros: { ARTE_producao: ARTE, designers: DESIGNERS, EDICAO_producao: [] } });
  const PG = { TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso' };
  const env = { CADASTRO_ADMINS: CHEFE, ...TEABLE_FALSO, ...PG };
  const s = await subir({ teable, pg: teable.abrirPg, trello: { env: { ...PG, ...comTabelas({ ARTE_producao: 'arte_e2e' }) }, consultar: teable.consultar }, cadastros: criarCadastros(env, { buscar: teable }), env });
  let falhou = false;
  const b = await chromium.launch();
  try {
    await semear(s);
    const producao = s.db.prepare('SELECT id FROM producoes WHERE claquete = ?').get(CLAQUETE).id;
    s.db.prepare('UPDATE producoes SET descricao = ? WHERE id = ?').run('Usar as **fotos novas da cozinha**, na pasta do projeto.', producao);
    const voltas = [
      { visao: 'designer', ap: 'computador', area: 'lado', fonte: 'mouse' },
      { visao: 'designer', ap: 'computador', area: 'texto', fonte: 'roda' },
      { visao: 'editor', ap: 'computador', area: 'lado', fonte: 'roda' },
      { visao: 'designer', ap: 'tablet', area: 'lado', fonte: 'dedo' },
      { visao: 'editor', ap: 'tablet', area: 'lado', fonte: 'mouse' },
      { visao: 'designer', ap: 'celular', area: 'rola', fonte: 'dedo' },
      { visao: 'editor', ap: 'celular', area: 'rola', fonte: 'dedo' },
      { visao: 'designer', ap: 'deitado', area: 'lado', fonte: 'dedo' },
      { visao: 'editor', ap: 'deitado', area: 'lado', fonte: 'roda' },
    ];
    for (const v of voltas) {
      const nome = `${v.visao}/${v.ap}/${v.area}/${v.fonte}`;
      const r = await volta(b, s.url, v);
      try {
        assert.deepEqual(r.erros, [], `${nome}: sem erro na página`);
        assert.ok(r.desce.rolou > 0, `${nome}: a área rolou`);
        assert.ok(r.n > 0, `${nome}: a cabeça tem o que encolher`);
        assert.equal(r.desce.pMax, 1, `${nome}: descendo, a cabeça encolhe de todo`);
        assert.ok(r.desce.pVolta < 1e-3, `${nome}: descendo, a cabeça nunca volta a abrir (${r.desce.pVolta})`);
        assert.ok(r.desce.recuo <= 0.5, `${nome}: descendo, o conteúdo nunca anda contra o gesto (${r.desce.recuo} px)`);
        assert.ok(r.sobe.pVolta < 1e-3, `${nome}: subindo, a cabeça nunca volta a encolher (${r.sobe.pVolta})`);
        assert.ok(r.sobe.recuo <= 0.5, `${nome}: subindo, o conteúdo nunca anda contra o gesto (${r.sobe.recuo} px)`);
        assert.ok(r.desvio <= 1, `${nome}: o conteúdo anda 1:1 com a rolagem, sem pulo (${r.desvio} px)`);
        assert.equal(r.fim, 0, `${nome}: no fim, a cabeça está aberta`);
        console.log(`ok ${nome}`);
      } catch (e) {
        falhou = true;
        console.error(`FALHOU ${nome}: ${e.message}\n${JSON.stringify(r)}`);
      }
    }
    // pouco para rolar (até 180 px): a cabeça fica
    const curto = await volta(b, s.url, { visao: 'designer', ap: 'computador', area: 'lado', fonte: 'roda', curto: true });
    try {
      assert.equal(curto.desce.pMax, 0, 'com pouco para rolar, a cabeça não encolhe');
      console.log('ok pouco para rolar');
    } catch (e) {
      falhou = true;
      console.error(`FALHOU pouco para rolar: ${e.message}\n${JSON.stringify(curto)}`);
    }
  } finally {
    await b.close();
    await s.descer();
  }
  if (!falhou) console.log('rolagem do card: tudo certo');
  process.exit(falhou ? 1 : 0);
}

module.exports = { semear, ARTE, DESIGNERS, VOCAB, CLAQUETE, LIA, CHEFE, TAM };

if (require.main === module)
  principal().catch((e) => {
    console.error(e);
    process.exit(1);
  });
