// Ponta a ponta da revisão com um roteiro como o do BBB (#343), rodado à parte do vitest: `npm run e2e:revisao-do-bbb`.
//
// Sobe o servidor e o Vite como os outros e2e (banco temporário, nada sai para a rede), com o Teable falso: a Produção
// (fictícia) do "VC NO REALITY 1/12", Produzindo, com dois designers, as 9 artes do card e a linha do tempo, ligada ao
// roteiro na fila. O roteiro tem a marca com a pontuação sobrando (". 1 VAGA NO REALITY 27") e o endereço partido em
// duas marcas ("CONSULTE O REGULAMENTO EM EXEMPLO.COM" e "BBB", separadas pela barra, como as versões). Confere, no
// computador e no celular, no claro e no escuro:
// 1. o aviso "pontuação sobrando" na arte da lista e na marca do texto (a onda na cor da falta), e some quando a marca é
//    acertada;
// 2. o endereço inteiro numa arte só no "N no texto" (8, não 9; #391: no title do contador), e o card já enviado não muda sozinho (as 9 do card);
// 3. a coluna da lateral sem barra de rolagem quando cabe, e nenhuma barra por cima de canto arredondado;
// 4. as Artes e os caminhos recolhidos na largura da coluna, com a cabeça dos blocos do Hoje (a `CabecaQueRecolhe`);
// 5. só o redator dentro da claquete (sem o editor, os designers, o locutor, a duração e a classificação) e o andamento como a linha do tempo vertical do card,
//    com o estado no topo;
// 6. as bolas do logo (as de Natal) inteiras na revisão, sem corte;
// 7. a praça da claquete num seletor compacto (o `BalaoDeEscolha`) que funciona pelo teclado, e o "+ cadastrar" no
//    `BotaoDeIncluir`.
// 8. #371: a linha do tempo aparece sempre, com e sem a Produção (o "chegou"). #414: começa recolhida no computador e no
//    celular, só com o rótulo e a contagem (sem o último evento, a faixa de quem mexeu e o Etapa · Data); abre e fecha
//    com um toque, e a escolha fica lembrada (as preferências da pessoa);
// 12. #414: a claquete inteira, com o contorno e os cantos à vista (nenhuma caixa que rola a corta), e a barra de
//    rolagem da coluna transparente até o mouse passar por cima.
// Com CAPTURAS=<pasta>, guarda as capturas. Com SO_CAPTURAS=1, não confere nada (as capturas de antes, noutra versão).
//
// Nomes, e-mails, domínios e ids fictícios. Precisa do Playwright com o Chromium, instalado globalmente:
// NODE_PATH=$(npm root -g) npm run e2e:revisao-do-bbb
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { subir } = require('./tour.e2e.cjs');
const { bolasCortadas } = require('./coerencia.cjs');
const { abrirTela, abrirCard, abrirOQueEstaRecolhido, claqueteParada } = require('./chegar.cjs');
const { temasDaRodada, variantes, ESTILOS } = require('./variantes.cjs');
const RAIZ = join(__dirname, '..', '..');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:revisao-do-bbb');
  process.exit(2);
}

const CAPTURAS = process.env.CAPTURAS || '';
const SO_CAPTURAS = !!process.env.SO_CAPTURAS;
const LIA = 'lia.moraes@exemplo.com';
const CHEFE = 'chefe.ficticia@exemplo.com';
const VOCAB = { programas: [], redatores: ['Bia Nunes'], editores: ['Eva Manhã'], pauta: [] };
const ID = 'roteiro-reality-e2e';
const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
const mais = (iso, n) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const sp = (iso, h) => new Date(`${iso}T${h}:00-03:00`).toISOString();
const CLAQUETE = 'VC NO REALITY 1/12';
const NATAL = '2026-12-10T10:00:00-03:00';
const ARTES_DO_CARD = ['A PARTIR DO DIA 2 DE DEZEMBRO', 'VOCÊ NO REALITY', 'QRCODES DO REALITY', 'SORTEIO 13 DE DEZEMBRO', '. 1 VAGA NO REALITY 27', 'CONSULTE O REGULAMENTO EM EXEMPLO.COM', 'BBB', 'CERTIFICADO DE AUTORIZAÇÃO SPA/ME N. ° 06.054689/2026', 'É VOCÊ NO REALITY!'];
const LIA_ = 'lia.moraes@exemplo.com';
const ARTE = [{ id: 'recArteReality', fields: { card_ID: '', claquete: CLAQUETE, status: '["PRODUZINDO"]', entregue: false, arquivado: false, designers: '["Dora Lima","Lia Moraes"]', artes: ARTES_DO_CARD.join(' | '), praca: null, filme: null, data_entrada: sp(mais(hoje, -4), '22:10') } }];
const DESIGNERS = [
  { id: 'recDesDora', fields: { designer: 'Dora Lima', email: 'dora.lima@exemplo.com', status: 'ativo' } },
  { id: 'recDesCaio', fields: { designer: 'Caio Reis', email: 'caio.reis@exemplo.com', status: 'ativo' } },
  { id: 'recDesLia', fields: { designer: 'Lia Moraes', email: LIA_, status: 'ativo' } },
];

const P = (...partes) => ({
  type: 'paragraph',
  content: partes.map((x) => (typeof x === 'string' ? { type: 'text', text: x } : { type: 'text', text: x.a, marks: [{ type: 'arte', attrs: { id: x.id, subtipo: '', grupo: x.grupo ?? null, obs: '', sugerido: false } }] })),
});
const DOC = {
  type: 'doc',
  content: [
    P('ATENÇÃO, ATENÇÃO!'),
    P({ a: 'A PARTIR DO DIA 2 DE DEZEMBRO', id: 'b1' }, '... TODO MUNDO COM O CELULAR NA MÃO, HEIN?'),
    P('EU TÔ FALANDO DE ', { a: 'VOCÊ NO REALITY', id: 'b2' }, ': UMA CHANCE EXTRA PRA ENTRAR NO REALITY 27.'),
    P('DURANTE A NOSSA PROGRAMAÇÃO, ', { a: 'QRCODES DO REALITY', id: 'b3' }, ' VÃO APARECER NA TELA. VIU UM DELES? É SÓ APONTAR A CÂMERA DO SEU CELULAR E FAZER O CADASTRO.'),
    P('É UMA INSCRIÇÃO POR CPF!'),
    P('DIA 13 DE DEZEMBRO, NO DOMINGO, VAI TER UM SORTEIO. (', { a: 'SORTEIO 13 DE DEZEMBRO', id: 'b4' }, ')'),
    P('OS SORTEADOS GANHAM UM KIT DO REALITY E UMA VAGA PRA PARTICIPAR DE UMA BANCA EXCLUSIVA.'),
    // o redator sublinhou o ponto e o espaço junto
    P('OS SELECIONADOS VÃO DISPUTAR VAGA PRA ENTRAR NO REALITY 27', { a: '. 1 VAGA NO REALITY 27', id: 'b5' }),
    P('ENTÃO PREPARE-SE PRA MOSTRAR SUA MELHOR VERSÃO PRO BRASIL INTEIRO!'),
    // o endereço partido em duas marcas pela barra (como as versões, AMANHÃ/HOJE)
    P({ a: 'CONSULTE O REGULAMENTO EM EXEMPLO.COM', id: 'b6', grupo: 'g-end' }, '/', { a: 'BBB', id: 'b7', grupo: 'g-end' }),
    P('Lettering pequeno, em branco:'),
    P({ a: 'CERTIFICADO DE AUTORIZAÇÃO SPA/ME N. ° 06.054689/2026', id: 'b8' }),
    P('OLHO NA TELA DA EMISSORA ', { a: 'É VOCÊ NO REALITY!', id: 'b9' }),
  ],
};

async function semear(s) {
  const como = (email) => (caminho, init = {}) => fetch(`${s.api}${caminho}`, { ...init, headers: { 'content-type': 'application/json', 'cf-access-authenticated-user-email': email, ...init.headers } });
  // a carga das Produções: a da subida, com o PROMeiro vazio (#375: o recarregar só roda assim)
  await s.app.releituraPronta;
  for (const email of [CHEFE, LIA]) await como(email)('/eu/tour', { method: 'POST' });
  await roteiroNovo(s, ID);
  const producao = s.db.prepare('SELECT id FROM producoes WHERE claquete = ?').get(CLAQUETE).id;
  // a linha do tempo do card: mais de 8 eventos, para o resto rolar
  const ev = s.db.prepare('INSERT INTO eventos (id, producao_id, tipo, campo, antes, depois, quem_id, quem_nome, quando, trello_acao, chave, anotado_em) VALUES (?, ?, ?, ?, ?, ?, NULL, ?, ?, NULL, NULL, ?)');
  const eventos = [
    ['criada', null, null, null, 'Bia Nunes', sp(mais(hoje, -4), '22:10')],
    ['campo', 'prioridade', null, 'ALTA', 'Eva Manhã', sp(mais(hoje, -4), '22:27')],
    ['etapa', null, 'entrada', 'produzindo', 'Dora Lima', sp(mais(hoje, -4), '22:50')],
    ['designer-entrou', null, null, 'Dora Lima', 'Dora Lima', sp(mais(hoje, -4), '22:50')],
    ['designer-entrou', null, null, 'Lia Moraes', 'Lia Moraes', sp(mais(hoje, -1), '18:37')],
    ['arte-marcada', null, null, 'A PARTIR DO DIA 2 DE DEZEMBRO', 'Dora Lima', sp(mais(hoje, -1), '19:02')],
    ['arte-desmarcada', null, 'A PARTIR DO DIA 2 DE DEZEMBRO', null, 'Dora Lima', sp(mais(hoje, -1), '19:20')],
    ['campo', 'complexidade', null, '2', 'Caio Reis', sp(mais(hoje, -1), '20:10')],
    ['arte-marcada', null, null, 'VOCÊ NO REALITY', 'Caio Reis', sp(hoje, '09:12')],
    ['arte-marcada', null, null, 'QRCODES DO REALITY', 'Caio Reis', sp(hoje, '09:40')],
    ['abriu-o-projeto', null, null, 'Dora Lima', 'Dora Lima', sp(hoje, '10:05')],
  ];
  eventos.forEach(([tipo, campo, antes, depois, quem, quando], i) => ev.run(`ev-reality-${i}`, producao, tipo, campo, antes, depois, quem, quando, quando));
  return producao;
}

/** O roteiro na fila, ligado à Produção (um por rodada: a anterior acertou a marca). */
async function roteiroNovo(s, id) {
  const agora = new Date().toISOString();
  const meta = { claquete: CLAQUETE, titulo: 'Você no Reality', programa: '', tipoPrograma: 'outro', dataExibicao: hoje, capitulo: null, edicao: '', praca: 'G5', redator: 'Bia Nunes', editor: 'Eva Manhã', locutor: '', selo: '', duracaoAlvoSeg: null, duracaoModo: 'fechar', layout: 'padrao', status: 'rascunho' };
  const r = await fetch(`${s.api}/roteiros/${id}`, { method: 'PUT', headers: { 'content-type': 'application/json', 'cf-access-authenticated-user-email': LIA }, body: JSON.stringify({ roteiro: { id, meta, doc: DOC, revisao: 1, criadoEm: sp(mais(hoje, -4), '22:00'), atualizadoEm: agora }, nArtes: 9 }) });
  assert.ok(r.ok, `o roteiro: ${r.status}`);
  s.db.prepare('UPDATE producoes SET roteiro_id = ? WHERE claquete = ?').run(id, CLAQUETE);
}

/** O contexto do aparelho: o celular em pé (390 x 844) ou o computador (1440 x 900). */
const tamanhoDe = (celular) => (celular ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : { viewport: { width: 1440, height: 900 }, deviceScaleFactor: CAPTURAS ? 2 : 1 });

async function abrir(navegador, s, { tema, celular, id, email = LIA, antes }) {
  const { ctx, p, erros } = await abrirTela(navegador, s, 'revisao', { pessoa: email, id, tema, vocab: VOCAB, contexto: tamanhoDe(celular), antes });
  await p.waitForSelector('.texto u.arte[data-id="b9"]', { timeout: 45000 });
  await p.locator('.info-da-revisao .ir-status').waitFor({ timeout: 30000 });
  await p.waitForFunction(() => /Produzindo/i.test(document.querySelector('.ir-status')?.textContent ?? ''), null, { timeout: 15000 });
  await p.waitForTimeout(800);
  return { ctx, p, erros };
}

const capturar = async (p, nome, opcoes = {}) => {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  await p.waitForTimeout(500);
  await p.screenshot({ path: join(CAPTURAS, `${nome}.png`), ...opcoes });
};

/** #414: a linha do tempo da revisão de quem abre volta a começar recolhida (a preferência guardada é por pessoa). */
const recolherOTempo = (s, email = LIA) => fetch(`${s.api}/eu/preferencias`, { method: 'PUT', headers: { 'content-type': 'application/json', 'cf-access-authenticated-user-email': email }, body: JSON.stringify({ 'revisao.tempo.aberta': false }) });

/** #414: a linha do tempo recolhida: a seção do card fechada, só o rótulo e a contagem. */
async function recolhida(p, onde) {
  const info = p.locator('.info-da-revisao');
  const secao = info.locator('.ir-status + .ir-tempo-recolhe > .cu-secao[data-secao="tempo-da-revisao"]');
  await info.locator('.ir-tempo-recolhe > .cu-secao.fechada').waitFor({ timeout: 5000 });
  assert.equal(await secao.count(), 1, `${onde}: a seção que recolhe, embaixo do estado`);
  const rotulo = secao.locator(':scope > .cu-rotulo');
  assert.ok(await rotulo.isVisible(), `${onde}: o rótulo à vista`);
  assert.match(await rotulo.innerText(), /^LINHA DO TEMPO\s*\d+$/i, `${onde}: só o rótulo e a contagem`);
  assert.equal(await secao.locator('.cu-resumo').count(), 0, `${onde}: sem o último evento`);
  for (const sel of ['.lt-agrupar', '.lt-faixa, .lt-pessoa', '.lt-grupos']) assert.equal(await secao.locator(sel).evaluateAll((l) => l.filter((e) => e.checkVisibility({ visibilityProperty: true, opacityProperty: true })).length), 0, `${onde}: recolhida, sem ${sel}`);
  return secao;
}

/** #414: abre (ou fecha) pelo rótulo à vista e espera a dobra. */
async function alternarOTempo(p, abrir) {
  const info = p.locator('.info-da-revisao');
  if (abrir) await info.locator('.ir-tempo-recolhe > .cu-secao.fechada > .cu-rotulo h3 button').click();
  else await info.locator('.ir-tempo-recolhe #cu-rotulo-tempo-da-revisao-linha').click();
  await p.waitForFunction((a) => document.querySelector('.info-da-revisao .ir-tempo-recolhe > .cu-secao')?.classList.contains('fechada') === !a, abrir, { timeout: 3000 });
  await p.waitForTimeout(500);
}

/**
 * #371: a linha do tempo da revisão aparece sempre. #414: começa recolhida (no computador e no celular), só o rótulo e a
 * contagem; um toque abre (a linha do tempo inteira, com o Etapa · Data e a faixa), e a escolha fica lembrada: ao
 * voltar ao roteiro, ela está como foi deixada. Sai aberta, para o resto conferir os eventos.
 */
async function conferirOTempo(p, onde, celular, nome) {
  const info = p.locator('.info-da-revisao');
  await recolhida(p, onde);
  await info.scrollIntoViewIfNeeded();
  await capturar(p, `20-tempo-${nome}`, { clip: await info.boundingBox() });
  await alternarOTempo(p, true);
  assert.equal(await info.locator('.ir-tempo-recolhe > .cu-secao > .cu-rotulo').isVisible(), false, `${onde}: aberta, um rótulo só (o da linha do tempo)`);
  assert.ok(await info.locator('.lt-agrupar').isVisible(), `${onde}: aberta, o Etapa · Data`);
  // lembrada: de volta ao roteiro, aberta; fechada, de volta, fechada
  for (const aberta of [true, false]) {
    await p.waitForTimeout(400);
    await p.reload();
    await p.locator('.info-da-revisao .ir-tempo-recolhe > .cu-secao').waitFor({ timeout: 30000 });
    assert.equal(await info.locator('.ir-tempo-recolhe > .cu-secao.fechada').count(), aberta ? 0 : 1, `${onde}: lembrada ${aberta ? 'aberta' : 'recolhida'}`);
    if (aberta) await alternarOTempo(p, false);
    else await recolhida(p, `${onde}, de volta`);
  }
  await alternarOTempo(p, true);
  if (!celular) {
    const dentro = await p.evaluate(() => {
      const l = document.querySelector('.info-da-revisao .lt-grupos').getBoundingClientRect();
      const lado = document.querySelector('aside.lado').getBoundingClientRect();
      return l.top >= lado.top - 1 && l.top + 40 <= Math.min(lado.bottom, innerHeight);
    });
    assert.ok(dentro, `${onde}: a linha do tempo à vista na lateral`);
    // #403: quem fez sempre que se sabe; os eventos gravados só com o nome levam as iniciais na cor neutra
    const neutras = await info.locator('.lt-grupos .lt-quem > .cu-bolinha.neutra').count();
    assert.ok(neutras >= 1, `${onde}: os só com o nome, na bolinha neutra (${neutras})`);
    assert.equal(await info.locator('.lt-grupos .lt-item[data-card$="|Caio Reis marcou QRCODES DO REALITY"] .lt-nome').count(), 1, `${onde}: o nome de quem marcou`);
  }
  assert.ok((await info.locator('.lt-grupos .cu-tempo-item').count()) >= 10, `${onde}: aberta, a lista toda`);
  await info.scrollIntoViewIfNeeded();
  await capturar(p, `21-tempo-aberto-${nome}`, { clip: await info.boundingBox() });
}

/** #414: a claquete inteira: o contorno (o anel de 1 px fora da caixa) e os cantos, sem nenhum ancestral que corta. */
const claqueteCortada = (p) =>
  p.evaluate(() => {
    const el = document.querySelector('.claquete');
    const r = el.getBoundingClientRect();
    const fora = [];
    for (let a = el.parentElement; a && a !== document.documentElement; a = a.parentElement) {
      const cs = getComputedStyle(a);
      if (cs.overflowY === 'visible' && cs.overflowX === 'visible' && cs.overflow !== 'clip') continue;
      const c = a.getBoundingClientRect();
      const esq = c.left + a.clientLeft;
      const topo = c.top + a.clientTop - a.scrollTop;
      const dir = esq + Math.max(a.clientWidth, a.scrollWidth);
      const base = topo + Math.max(a.clientHeight, a.scrollHeight);
      if (r.left - 1 < esq - 0.5 || r.top - 1 < topo - 0.5 || r.right + 1 > dir + 0.5 || r.bottom + 1 > base + 0.5) fora.push(`${a.tagName.toLowerCase()}.${a.className}: claquete ${Math.round(r.left)},${Math.round(r.top)}–${Math.round(r.right)},${Math.round(r.bottom)} em ${Math.round(esq)},${Math.round(topo)}–${Math.round(dir)},${Math.round(base)}`);
    }
    return fora;
  });

/** #403: com CAPTURAS, a linha do tempo da revisão na visão do editor (a mesma peça; o card pede as duas visões). */
async function oTempoDoEditor(navegador, s, { tema, celular }) {
  const EDU = 'edu.lopes@exemplo.com';
  const agoraIso = new Date().toISOString();
  s.db.prepare("INSERT INTO usuarios (email, nome, visto_em, papel, papel_por, papel_em) VALUES (?, 'Edu Lopes', ?, 'editor', 'teste', ?) ON CONFLICT (email) DO UPDATE SET papel = 'editor', nome = 'Edu Lopes', visto_em = excluded.visto_em").run(EDU, agoraIso, agoraIso);
  await fetch(`${s.api}/eu/tour`, { method: 'POST', headers: { 'content-type': 'application/json', 'cf-access-authenticated-user-email': EDU } });
  const nome = `${celular ? 'celular' : 'computador'}-${tema}`;
  const { ctx, p } = await abrir(navegador, s, { tema, celular, id: `${ID}-${nome}`, email: EDU });
  const info = p.locator('.info-da-revisao');
  await info.locator('.cu-secao[data-secao="tempo-da-revisao"]').waitFor({ timeout: 15000 });
  // #414: começa recolhida (a preferência do Edu): abre
  if (await info.locator('.ir-tempo-recolhe > .cu-secao.fechada').count()) await alternarOTempo(p, true);
  await info.locator('.lt-grupos .lt-item').first().waitFor({ timeout: 15000 });
  await p.waitForTimeout(500);
  await info.scrollIntoViewIfNeeded();
  await capturar(p, `21-tempo-editor-${nome}`, { clip: await info.boundingBox() });
  await ctx.close();
}

/** #371: sem a Produção (o roteiro antes do card), a linha do tempo também: o "chegou" e as versões do texto. */
async function semProducao(navegador, s, { tema, celular }) {
  const onde = `sem Produção, ${celular ? 'celular' : 'computador'}, ${tema}`;
  const nome = `${celular ? 'celular' : 'computador'}-${tema}`;
  const id = `roteiro-sem-card-${nome}`;
  const meta = { claquete: 'OUTRA CHAMADA 3/12', titulo: 'Outra', programa: '', tipoPrograma: 'outro', dataExibicao: hoje, capitulo: null, edicao: '', praca: 'G5', redator: 'Bia Nunes', editor: 'Eva Manhã', locutor: '', selo: '', duracaoAlvoSeg: null, duracaoModo: 'fechar', layout: 'padrao', status: 'rascunho' };
  const r = await fetch(`${s.api}/roteiros/${id}`, { method: 'PUT', headers: { 'content-type': 'application/json', 'cf-access-authenticated-user-email': LIA }, body: JSON.stringify({ roteiro: { id, meta, doc: DOC, revisao: 1, criadoEm: new Date().toISOString(), atualizadoEm: new Date().toISOString() }, nArtes: 9 }) });
  assert.ok(r.ok, `o roteiro sem card: ${r.status}`);
  await recolherOTempo(s);
  const { ctx, p } = await abrirTela(navegador, s, 'revisao', { pessoa: LIA, id, tema, vocab: VOCAB, contexto: tamanhoDe(celular) });
  await p.waitForSelector('.texto u.arte[data-id="b9"]', { timeout: 45000 });
  await p.waitForFunction(() => /Na revisão/i.test(document.querySelector('.ir-status')?.textContent ?? ''), null, { timeout: 15000 });
  const info = p.locator('.info-da-revisao');
  await info.locator('.cu-tempo-item', { hasText: 'subiu o roteiro' }).first().waitFor({ state: 'attached', timeout: 15000 });
  const frases = await info.locator('.cu-tempo-lista .cu-tempo-texto').allInnerTexts().catch(() => []);
  assert.ok((await info.locator('.cu-tempo-lista .cu-tempo-item', { hasText: 'chegou' }).count()) === 1, `${onde}: o "chegou" (${frases.join(' | ')})`);
  // #414: recolhida, como com a Produção
  await recolhida(p, onde);
  await info.scrollIntoViewIfNeeded();
  await capturar(p, `22-tempo-sem-producao-${nome}`, { clip: await info.boundingBox() });
  await ctx.close();
  console.log(`ok (${onde}): a linha do tempo da revisão sem a Produção`);
}

/** A barra de rolagem por cima de um canto arredondado, de quem rola ou de um filho dele (o cartão na coluna que rola). */
const barraNosCantos = (p) =>
  p.evaluate(() => {
    const fora = [];
    for (const no of document.querySelectorAll('*')) {
      const cs = getComputedStyle(no);
      if (!/auto|scroll/.test(cs.overflowY) || no.scrollHeight <= no.clientHeight + 1) continue;
      const caixa = no.getBoundingClientRect();
      if (caixa.width < 2 || caixa.height < 2) continue;
      // a faixa da barra: os 8 px de dentro da borda direita de quem rola (a barra de sobrepor, a do Mac, passa ali; a
      // clássica fica ao lado, fora do conteúdo); o cartão com canto arredondado não entra nela
      const dentro = caixa.left + no.clientLeft + no.clientWidth;
      const barra = { esq: dentro - 8, dir: dentro };
      for (const filho of no.querySelectorAll(':scope > *')) {
        const r = filho.getBoundingClientRect();
        const raio = Math.max(parseFloat(getComputedStyle(filho).borderTopRightRadius) || 0, parseFloat(getComputedStyle(filho).borderBottomRightRadius) || 0);
        if (raio < 6 || r.width < 2) continue;
        if (r.right > barra.esq + 1 && r.left < barra.dir) fora.push(`${no.className}: ${filho.className}`);
      }
    }
    return fora;
  });

/** #345: os campos com contorno (os caminhos, as linhas das artes) que algum ancestral que corta (o overflow) corta:
    o contorno (o anel de 1 px, a sombra) e o raio inteiros, em cima e embaixo. */
const contornosCortados = (p, bloco, campos) =>
  p.evaluate(
    ([bloco, campos]) => {
      const fora = [];
      for (const el of document.querySelectorAll(`${bloco} ${campos}`)) {
        const r = el.getBoundingClientRect();
        if (r.height < 2) continue;
        for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
          const cs = getComputedStyle(a);
          if (cs.overflowY === 'visible' && cs.overflowX === 'visible') continue;
          const c = a.getBoundingClientRect();
          const topo = c.top + a.clientTop;
          const base = topo + a.clientHeight;
          // o contorno passa 1 px para fora da caixa
          if (r.top - 1 < topo - 0.5 || r.bottom + 1 > base + 0.5) fora.push(`${el.className} cortado por ${a.className} (${Math.round(r.top)}–${Math.round(r.bottom)} em ${Math.round(topo)}–${Math.round(base)})`);
          if (a.matches(bloco)) break;
        }
      }
      return fora;
    },
    [bloco, campos],
  );

async function naRevisao(navegador, s, { tema, celular }) {
  const onde = `${celular ? 'celular' : 'computador'}, ${tema}`;
  const nome = `${celular ? 'celular' : 'computador'}-${tema}`;
  const id = `${ID}-${nome}`;
  await roteiroNovo(s, id);
  await recolherOTempo(s);
  const { ctx, p, erros } = await abrir(navegador, s, { tema, celular, id });
  const lado = celular ? p.locator('.mesa') : p.locator('aside.lado');
  await capturar(p, `01-revisao-${nome}`);
  if (celular) {
    // a claquete do celular começa recolhida; um toque abre e mostra os campos, com o redator
    assert.equal(await p.locator('.claquete-cabeca').getAttribute('aria-expanded'), 'false', `${nome}: no celular, a claquete começa recolhida`);
    await p.locator('.claquete-cabeca').click();
    await claqueteParada(p, { aberta: true });
    await p.locator('.claquete').scrollIntoViewIfNeeded();
    await capturar(p, `02-claquete-${nome}`);
    await p.locator('.artes-da-revisao').scrollIntoViewIfNeeded();
    await capturar(p, `03-artes-${nome}`);
  } else {
    await p.locator('aside.lado').evaluate((l) => l.scrollTo(0, l.querySelector('.artes-da-revisao').offsetTop - 120));
    await capturar(p, `03-artes-${nome}`);
    await p.locator('aside.lado').evaluate((l) => l.scrollTo(0, 0));
  }
  if (SO_CAPTURAS) {
    // as de antes: as Artes e os caminhos recolhidos
    for (const sel of ['.artes-da-revisao', '.caminhos-da-revisao']) {
      const cab = lado.locator(`${sel} .cab-que-recolhe, ${sel} .hoje-bloco-cabeca`).first();
      if (await cab.count()) await cab.click();
      await p.waitForTimeout(500);
    }
    await capturar(p, `04-recolhidos-${nome}`);
    await ctx.close();
    return;
  }

  // #345: o contorno do primeiro e do último campo dos caminhos (as bases, o projeto) e das linhas das artes inteiro,
  // sem corte em cima e embaixo
  const caminhosDoBloco = p.locator('.caminhos-da-revisao');
  await caminhosDoBloco.waitFor({ timeout: 15000 });
  if (!celular) await p.locator('aside.lado').evaluate((l) => l.scrollTo(0, l.querySelector('.caminhos-da-revisao').offsetTop - 200));
  else await caminhosDoBloco.scrollIntoViewIfNeeded();
  await p.waitForTimeout(700);
  assert.ok((await caminhosDoBloco.locator('.cda-caminho').count()) >= 2, `${onde}: os caminhos`);
  assert.deepEqual(await contornosCortados(p, '.caminhos-da-revisao', '.cda-caminho'), [], `${onde}: os caminhos com o contorno inteiro`);
  await capturar(p, `11-caminhos-${nome}`);
  // as artes inteiras à vista na lateral (com a claquete mais curta, o começo delas fica acima da rolagem dos caminhos)
  if (!celular) {
    await p.locator('aside.lado').evaluate((l) => {
      const a = l.querySelector('.artes-da-revisao');
      l.scrollTo(0, a.offsetTop + a.offsetHeight - l.clientHeight + 24);
    });
    await p.waitForTimeout(400);
  }
  assert.deepEqual(await contornosCortados(p, '.artes-da-revisao', '.cda-caminho, .pa-arte, .ar-parte'), [], `${onde}: as artes com o contorno inteiro`);
  if (!celular) await p.locator('aside.lado').evaluate((l) => l.scrollTo(0, 0));

  // 1. a pontuação sobrando: na lista (a do card e a da revisão) e na marca do texto
  const artes = p.locator('.artes-da-revisao');
  const comAviso = artes.locator('li', { has: p.locator('.aviso-na-arte') });
  assert.equal(await comAviso.count(), 1, `${onde}: uma arte com o aviso`);
  assert.match(await comAviso.innerText(), /1 VAGA NO REALITY 27[\s\S]*pontuação sobrando/, `${onde}: o aviso na arte da pontuação`);
  assert.equal(await comAviso.locator('.bolinha-estado.falta').count(), 1, `${onde}: a bolinha da falta`);
  // a onda é um fundo em SVG (sem o sublinhado do navegador); no hover ela se estica na horizontal e não cresce na altura
  const ondaDe = (u) => u.evaluate((e) => { const c = getComputedStyle(e); const [, onda] = c.backgroundSize.split(/,\s*/); const [x, y] = onda.split(' '); return { linha: c.textDecorationLine, svg: c.backgroundImage.includes('image/svg+xml'), x: parseFloat(x), y: parseFloat(y) }; });
  const marca = p.locator('.texto u.arte[data-id="b5"]');
  const parada = await ondaDe(marca);
  assert.deepEqual([parada.linha, parada.svg], ['none', true], `${onde}: a marca no texto, ondulada (o fundo em SVG)`);
  if (!celular) {
    await marca.hover();
    await p.waitForTimeout(600);
    const esticada = await ondaDe(marca);
    assert.ok(esticada.x > parada.x, `${onde}: no hover a onda se estica (${parada.x}px -> ${esticada.x}px)`);
    assert.equal(esticada.y, parada.y, `${onde}: no hover a onda não cresce na altura`);
    await p.mouse.move(2, 2);
  }
  assert.equal(await p.locator('.texto u.arte[data-id="b4"]').evaluate((u) => getComputedStyle(u).textDecorationStyle), 'solid', `${onde}: a marca acertada, como sempre`);

  // 2. o endereço inteiro: 8 no texto; o card já enviado segue com as 9 dele
  // #391: o "N no texto · M a produzir" só no title do contador
  assert.doesNotMatch(await artes.locator('.cabeca-extra').innerText(), /no texto/, `${onde}: o "N no texto" não fica à vista`);
  assert.match(await artes.locator('.cabeca-extra .ar-conta').getAttribute('data-dica'), /^8 no texto · 8 a produzir$/, `${onde}: o endereço numa arte só no texto`);
  assert.equal(await artes.locator('[data-parte="pedido"] li.pa-arte').count(), 9, `${onde}: o card não muda sozinho`);

  // 5. só o redator na claquete (o editor e os designers não entram na revisão) e o andamento como a linha do tempo do
  // card, com o estado no topo
  const claquete = p.locator('.claquete');
  assert.equal(await claquete.locator('.ir-redator .cu-pessoa').count(), 1, `${onde}: o redator na claquete`);
  assert.equal(await claquete.locator('.cu-pessoa').count(), 1, `${onde}: sem o editor e os designers`);
  const rotulos = await claquete.locator('.claquete-campos > .campo-c > small').allInnerTexts();
  assert.deepEqual(rotulos.map((r) => r.trim().toLowerCase()), [...(celular ? ['claquete'] : []), 'exibição', 'atração', 'praça', 'redator'], `${onde}: só os campos que a revisão pede (sem o editor, o designer, o locutor, a duração e a classificação)`);
  const info = p.locator('.info-da-revisao');
  assert.equal(await info.locator('.ir-andamento').count(), 0, `${onde}: sem a linha corrida`);
  // #371: no computador, sempre aberta; no celular, a seção que recolhe do card (fechada, com o último evento)
  await conferirOTempo(p, onde, celular, nome);
  const tempo = info.locator('.lt-grupos');
  assert.ok((await tempo.locator('.cu-tempo-item').count()) >= 10, `${onde}: os eventos do card`);
  assert.match(await tempo.locator('.cu-tempo-item').first().innerText(), /hoje/, `${onde}: o mais novo primeiro, com o "hoje"`);
  assert.match(await tempo.textContent(), /ontem/, `${onde}: e o "ontem"`);
  const rolaOTempo = await tempo.evaluate((l) => l.scrollHeight > l.clientHeight + 1);
  assert.ok(rolaOTempo, `${onde}: uns 8 à vista e o resto rolando`);

  // 9. o código das versões sem o cursor de ajuda (o "?"), com o nome no title
  for (const c of await p.locator('.sufixo-versoes').evaluateAll((l) => l.map((e) => getComputedStyle(e).cursor))) assert.notEqual(c, 'help', `${onde}: o código das versões sem o cursor de ajuda`);

  // 10. arte feita é riscada: marcar a arte pronta na lista do card risca a marca dela no texto, na hora; desmarcar tira
  if (!celular) {
    const linha = artes.locator('[data-parte="pedido"] li.pa-arte[data-arte="VOCÊ NO REALITY"] button.b');
    const riscada = () => p.locator('.texto u.arte[data-id="b2"]').evaluate((u) => getComputedStyle(u).textDecorationColor === 'rgba(0, 0, 0, 0)');
    assert.equal(await riscada(), false, `${onde}: a arte por fazer, sem risco no texto`);
    await linha.scrollIntoViewIfNeeded();
    await linha.click();
    await p.waitForFunction(() => getComputedStyle(document.querySelector('.texto u.arte[data-id="b2"]')).textDecorationColor === 'rgba(0, 0, 0, 0)', null, { timeout: 5000 });
    // o risco à mão (a camada dos riscos do texto, a mesma peça do `Riscado` da lista) passa pela marca
    assert.ok((await p.locator('.camada-riscos path').count()) > 0, `${onde}: o risco à mão no texto`);
    await capturar(p, `10-feita-riscada-${nome}`);
    await linha.click();
    await p.waitForFunction(() => getComputedStyle(document.querySelector('.texto u.arte[data-id="b2"]')).textDecorationColor !== 'rgba(0, 0, 0, 0)', null, { timeout: 5000 });
    await p.locator('aside.lado').evaluate((l) => l.scrollTo(0, 0));
  }

  // 3. a coluna sem barra quando cabe, e nenhuma barra por cima de canto
  assert.deepEqual(await barraNosCantos(p), [], `${onde}: nenhuma barra por cima de canto arredondado`);

  // 12. #414: a claquete inteira, no alto da coluna; e a barra da coluna discreta: transparente sem o mouse em cima
  if (!celular) await p.locator('aside.lado').evaluate((l) => l.scrollTo(0, 0));
  else await p.evaluate(() => scrollTo(0, 0));
  await p.waitForTimeout(300);
  assert.deepEqual(await claqueteCortada(p), [], `${onde}: a claquete inteira, com o contorno e os cantos`);
  if (!celular) {
    const corDaBarra = () => p.locator('aside.lado').evaluate((l) => getComputedStyle(l).scrollbarColor);
    await p.mouse.move(5, 5);
    await p.locator('.texto').first().focus().catch(() => {});
    await p.evaluate(() => document.activeElement?.blur());
    assert.match(await corDaBarra(), /^(transparent|rgba\(0, 0, 0, 0\)) (transparent|rgba\(0, 0, 0, 0\))$/, `${onde}: a barra da coluna transparente sem o mouse`);
    await p.locator('aside.lado').hover();
    assert.doesNotMatch(await corDaBarra(), /^(transparent|rgba\(0, 0, 0, 0\)) /, `${onde}: com o mouse em cima, a barra aparece`);
  }

  // 7. a praça no seletor compacto, pelo teclado; o "+ cadastrar" no BotaoDeIncluir
  const praca = claquete.locator('.praca-c');
  assert.equal(await praca.count(), 1, `${onde}: o seletor da praça`);
  assert.equal(await claquete.locator('.pracas-c button[role="radio"]').count(), 0, `${onde}: sem as pílulas`);
  assert.match(await praca.innerText(), /G5/, `${onde}: mostra a praça escolhida`);
  // #401: a pílula maior, mais fácil de ver e de tocar, sem cortar o nome; no celular (#460), a linha de toque inteira
  {
    const m = await praca.locator('.escolha-no-balao').evaluate((b, celular) => {
      const v = b.querySelector('.escolha-no-balao-valor');
      return { altura: (celular ? b.closest('.campo-c') : b).getBoundingClientRect().height, fonte: parseFloat(getComputedStyle(b).fontSize), cortado: !!v && v.scrollWidth > v.clientWidth + 1 };
    }, celular);
    assert.ok(m.altura >= (celular ? 44 : 32), `${onde}: a praça com ${m.altura} px de altura`);
    assert.ok(m.fonte >= 14, `${onde}: a praça com a letra de ${m.fonte} px`);
    assert.equal(m.cortado, false, `${onde}: o nome da praça inteiro`);
  }
  const cadastrar = claquete.locator('.atracao-c .botao-de-incluir');
  assert.equal(await cadastrar.count(), 1, `${onde}: o cadastrar é o BotaoDeIncluir`);
  assert.match(await cadastrar.innerText(), /^\+\s*cadastrar$/, `${onde}: "+ cadastrar"`);
  assert.equal(await cadastrar.evaluate((b) => getComputedStyle(b).textDecorationLine), 'none', `${onde}: sem sublinhado`);
  if (!celular) {
    // pelo teclado: o Enter abre, o foco vai à escolhida, a seta anda e o Enter escolhe; o foco volta à pílula
    const pilula = praca.locator('.escolha-no-balao');
    await pilula.focus();
    await p.keyboard.press('Enter');
    const balao = p.locator('.escolha-no-balao-lista');
    await balao.waitFor({ timeout: 3000 });
    assert.equal(await p.evaluate(() => document.activeElement?.textContent?.trim()), 'G5', `${onde}: o foco na praça escolhida`);
    await capturar(p, `05-praca-aberta-${nome}`);
    await p.keyboard.press('ArrowDown');
    await p.keyboard.press('Enter');
    await balao.waitFor({ state: 'detached', timeout: 3000 });
    assert.equal((await praca.innerText()).trim(), 'RJ', `${onde}: escolheu a seguinte pelo teclado`);
    await p.waitForFunction(() => document.activeElement?.classList.contains('escolha-no-balao'), null, { timeout: 2000 });
    // e de volta, com a seta para cima (o balão que acabou de fechar não reabre no mesmo instante)
    await p.waitForTimeout(300);
    await p.keyboard.press('Enter');
    await balao.waitFor({ timeout: 3000 });
    await p.keyboard.press('ArrowUp');
    await p.keyboard.press('Enter');
    await balao.waitFor({ state: 'detached', timeout: 3000 });
    assert.equal((await praca.innerText()).trim(), 'G5', `${onde}: e voltou`);
  }

  // 6. as bolas do logo inteiras na revisão (nem cortadas, nem cobertas pela barra do roteiro). Elas só aparecem de 1º a
  // 25 de dezembro (#319): a revisão abre de novo, com o relógio do navegador parado no Natal
  const noNatal = await abrir(navegador, s, { tema, celular, id, antes: ({ p }) => p.clock.setFixedTime(new Date(NATAL)) });
  await noNatal.p.locator('.bolas-do-logo .bola').first().waitFor({ timeout: 10000 }).catch(() => assert.fail(`${onde}: as bolas do logo`));
  assert.deepEqual(await bolasCortadas(noNatal.p), [], `${onde}: as bolas do logo inteiras`);
  assert.deepEqual(noNatal.erros, [], `${onde}: a revisão no Natal sem erros`);
  await noNatal.ctx.close();

  // 4. recolhidos: a largura da coluna e a cabeça dos blocos do Hoje
  const larguraDaColuna = await artes.evaluate((a) => a.getBoundingClientRect().width);
  for (const sel of ['.artes-da-revisao', '.caminhos-da-revisao']) {
    const bloco = p.locator(sel);
    assert.equal(await bloco.locator(':scope > .hoje-bloco-cabeca .prod-grupo-chev').count(), 1, `${onde}: ${sel} com a cabeça do Hoje`);
    await bloco.locator(':scope > .hoje-bloco-cabeca').click();
    await p.waitForFunction((s) => document.querySelector(s)?.hasAttribute('data-recolhida'), sel);
  }
  await p.waitForTimeout(600);
  for (const sel of ['.artes-da-revisao', '.caminhos-da-revisao']) {
    const w = await p.locator(sel).evaluate((a) => a.getBoundingClientRect().width);
    assert.ok(Math.abs(w - larguraDaColuna) <= 1, `${onde}: ${sel} recolhido na largura da coluna (${w} e ${larguraDaColuna})`);
    assert.equal(await p.locator(`${sel} .prod-conta`).count(), 1, `${onde}: ${sel} com a Conta`);
  }
  if (celular) await p.locator('.artes-da-revisao').scrollIntoViewIfNeeded();
  await capturar(p, `04-recolhidos-${nome}`);
  assert.deepEqual(await barraNosCantos(p), [], `${onde}: recolhidos, nenhuma barra por cima de canto`);
  if (!celular) {
    // a coluna rola só quando há o que rolar: a barra não fica fixa
    assert.equal(await p.locator('aside.lado').evaluate((l) => getComputedStyle(l).overflowY), 'auto', `${onde}: a barra só quando há o que rolar`);
  }
  // abre de novo, para a próxima rodada
  for (const sel of ['.artes-da-revisao', '.caminhos-da-revisao']) await p.locator(`${sel} > .hoje-bloco-cabeca`).click();

  // 1. a marca acertada: o aviso some
  if (!celular) {
    if (!(await p.locator('.cadeado-do-texto.aberto').count())) await p.locator('.cadeado-do-texto').click();
    await p.locator('.cadeado-do-texto.aberto').waitFor({ timeout: 3000 });
    await p.locator('.texto u.arte[data-id="b5"]').click();
    await p.evaluate(() => {
      const u = document.querySelector('.texto u.arte[data-id="b5"]');
      const r = document.createRange();
      r.setStart(u.firstChild, 0);
      r.setEnd(u.firstChild, 2);
      const sel = getSelection();
      sel.removeAllRanges();
      sel.addRange(r);
    });
    await p.keyboard.press('Delete');
    await p.waitForFunction(() => !document.querySelector('.artes-da-revisao .aviso-na-arte'), null, { timeout: 5000 });
    assert.equal(await p.locator('.texto u.arte[data-id="b5"]').evaluate((u) => getComputedStyle(u).textDecorationStyle), 'solid', `${onde}: acertada, a marca volta ao normal`);
    await capturar(p, `06-acertada-${nome}`);
  }
  assert.deepEqual(erros, [], `${onde}: sem erros na página`);
  await ctx.close();
  console.log(`ok (${onde}): o aviso, o endereço inteiro, a rolagem, os recolhidos, o redator na claquete, a linha do tempo, as bolas e a praça`);
}

/** A claquete nos 5 estilos (#343; na conferência, só o Clássico; os 5 rodam no modo visual, #554): o redator, o "+ cadastrar" e a praça no seletor compacto, legíveis em cada um
    (no Careta, a claquete é o cartão branco), e o seletor abre e escolhe pelo teclado. */
async function nosEstilos(navegador, s) {
  const h = { 'cf-access-authenticated-user-email': LIA, 'content-type': 'application/json' };
  const id = `${ID}-estilos`;
  await roteiroNovo(s, id);
  try {
    for (const { estilo } of variantes({ estilos: ESTILOS })) {
      assert.equal((await fetch(`${s.api}/eu/preferencias`, { method: 'PUT', headers: h, body: JSON.stringify({ 'tema.estilo': estilo }) })).status, 200);
      const { ctx, p, erros } = await abrir(navegador, s, { tema: 'claro', celular: false, id });
      await p.waitForFunction((e) => document.documentElement.dataset.estilo === e || e === 'classico', estilo, { timeout: 5000 }).catch(() => {});
      const claquete = p.locator('.claquete');
      if (!SO_CAPTURAS) {
        // legível: a cor do texto da pílula, do nome do redator e do "+ cadastrar" longe da do fundo da claquete
        const contrastes = await claquete.evaluate((c) => {
          const rgb = (x) => (x.match(/[\d.]+/g) || []).slice(0, 3).map(Number);
          const luz = ([r, g, b]) => [r, g, b].map((v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((t, v, i) => t + v * [0.2126, 0.7152, 0.0722][i], 0);
          const fundo = (el) => {
            for (let e = el; e; e = e.parentElement) {
              const cor = getComputedStyle(e).backgroundColor;
              const a = (cor.match(/[\d.]+/g) || [])[3];
              if (cor !== 'transparent' && (a === undefined || Number(a) > 0.9)) return cor;
              const img = getComputedStyle(e).backgroundImage;
              if (img && img !== 'none' && e.classList.contains('claquete')) return null;
            }
            return getComputedStyle(document.body).backgroundColor;
          };
          const razao = (el) => {
            const f = fundo(el);
            if (!f) return 99;
            const [x, y] = [luz(rgb(getComputedStyle(el).color)), luz(rgb(f))].sort((a, b) => b - a);
            return (x + 0.05) / (y + 0.05);
          };
          return ['.praca-c .escolha-no-balao-valor', '.ir-redator .cu-nome', '.cadastrar-c'].map((sel) => [sel, razao(c.querySelector(sel))]);
        });
        for (const [sel, r] of contrastes) assert.ok(r >= 3, `${estilo}: ${sel} legível na claquete (${r.toFixed(2)})`);
        const pilula = claquete.locator('.praca-c .escolha-no-balao');
        await pilula.focus();
        await p.keyboard.press('Enter');
        await p.locator('.escolha-no-balao-lista').waitFor({ timeout: 3000 });
        await capturar(p, `07-estilo-${estilo}`, { clip: await claquete.boundingBox().then((b) => ({ x: b.x - 8, y: b.y - 8, width: b.width + 16, height: b.height + 150 })) });
        await p.keyboard.press('Escape');
        await p.locator('.escolha-no-balao-lista').waitFor({ state: 'detached', timeout: 3000 });
      } else await capturar(p, `07-estilo-${estilo}`, { clip: await claquete.boundingBox().then((b) => ({ x: b.x - 8, y: b.y - 8, width: b.width + 16, height: b.height + 16 })) });
      assert.deepEqual(erros, [], `${estilo}: sem erros`);
      await ctx.close();
    }
    if (!SO_CAPTURAS) console.log('ok: nos estilos da rodada, o redator, o "+ cadastrar" e a praça legíveis na claquete, e a praça pelo teclado');
  } finally {
    await fetch(`${s.api}/eu/preferencias`, { method: 'PUT', headers: h, body: JSON.stringify({ 'tema.estilo': 'classico' }) });
  }
}

/**
 * 8. o voltar da revisão leva à origem, com o rótulo dela (#343): das Produções, com o mesmo card aberto; do Hoje, com o
 * mesmo card aberto; da Fila, a Fila. 11. a revisão não troca a área de quem abre (o topo e o "Produções" dele).
 */
async function aVolta(navegador, s, email = LIA) {
  const id = `${ID}-volta`;
  await roteiroNovo(s, id);
  const { ctx, p, erros } = await abrirTela(navegador, s, 'producoes', { pessoa: email, vocab: VOCAB });
  const peloCard = async (origem, hash, rotulo, abrirOCard) => {
    await p.goto(`${s.url}${hash}`);
    await p.reload();
    await abrirOCard();
    // o card aberto (o universal das Produções, o resumido do Hoje): a porta da revisão dele. #408: com o texto do
    // roteiro no card, o "Roteiro · Ver" sai, e a porta é o "abrir a revisão" no pé do texto (o PeDoTexto)
    const card = p.getByRole('dialog');
    const ver = card.getByRole('link', { name: 'abrir a revisão' }).first();
    await ver.waitFor({ timeout: 20000 });
    await ver.click();
    await p.locator('article.folha .texto').waitFor({ timeout: 20000 });
    const voltar = p.locator('.topo .aberto-voltar');
    assert.equal((await voltar.innerText()).trim(), rotulo, `${origem}: o voltar diz "${rotulo}"`);
    // #345: o topo marca a tela de onde se abriu o roteiro, como o voltar
    const caminho = { producoes: 'producoes', hoje: 'hoje' }[origem];
    if (caminho) assert.equal(await p.locator(`.pagina.editor > .barra-topo .caminhos-do-topo .topo-${caminho}[aria-current]`).count(), 1, `${origem}: o topo marca ${rotulo}`);
    await voltar.click();
    await p.waitForFunction((h) => location.hash === h, hash, { timeout: 10000 }).catch(async () => assert.fail(`${origem}: voltou para ${await p.evaluate(() => location.hash)}, não para ${hash}`));
    await card.getByRole('link', { name: 'abrir a revisão' }).first().waitFor({ timeout: 15000 });
    assert.match(await card.innerText(), new RegExp(CLAQUETE.replace(/[/]/g, '.')), `${origem}: o mesmo card aberto de novo`);
    await capturar(p, `08-volta-${origem}`);
  };
  await peloCard('producoes', '#/designer/producoes', 'Produções', () => abrirCard(p, { claquete: 'VC NO REALITY' }));
  if (email === LIA) await peloCard('hoje', '#/', 'Hoje', async () => {
    const c = p.locator('[data-bloco] .prod-card', { hasText: 'VC NO REALITY' }).first();
    await c.waitFor({ timeout: 20000 });
    // o toque na linha do nome (as pílulas das artes marcam a arte)
    await c.click({ position: { x: 300, y: 20 } });
  });
  // a Fila: o roteiro aberto da lista, e o voltar leva de volta à Fila
  await p.goto(`${s.url}#/designer`);
  await p.reload();
  const naFila = p.locator('[data-ancora], .ficha, li', { hasText: 'VC NO REALITY' }).first();
  await naFila.waitFor({ timeout: 20000 });
  await p.goto(`${s.url}#/r/${id}`);
  await p.locator('article.folha .texto').waitFor({ timeout: 20000 });
  const voltar = p.locator('.topo .aberto-voltar');
  assert.equal((await voltar.innerText()).trim(), 'Fila', 'da Fila: o voltar diz "Fila"');
  await voltar.click();
  await p.waitForFunction(() => location.hash === '#/designer', null, { timeout: 10000 });
  // 11. a revisão não troca a área de quem abre: o Administrador, dos Roteiros, abre o roteiro pelo endereço do Editor
  // (o do "abrir a revisão" do card); o topo continua o dele (com a Fila e as Campanhas), e o "Produções" do topo leva
  // às Produções dele, não às da edição
  if (email === CHEFE) {
    const caminhos = () => p.locator('.barra-topo .caminhos-do-topo').first().locator('a').evaluateAll((l) => l.map((a) => a.getAttribute('aria-label') || a.textContent.trim()));
    await p.goto(`${s.url}#/roteiros`);
    await p.reload();
    await p.locator('.barra-topo .caminhos-do-topo').first().waitFor({ timeout: 20000 });
    const antes = await caminhos();
    assert.ok(antes.includes('Fila') && antes.includes('Campanhas'), `os caminhos do Administrador (${antes})`);
    await p.evaluate((h) => (location.hash = h), `#/editor/r/${id}`);
    await p.locator('article.folha .texto').waitFor({ timeout: 20000 });
    assert.equal((await p.locator('.topo .aberto-voltar').innerText()).trim(), 'Roteiros', 'dos Roteiros: o voltar diz "Roteiros"');
    assert.deepEqual(await caminhos(), antes, 'na revisão, o topo continua o da área de quem abriu');
    await p.locator('.barra-topo .caminhos-do-topo a[aria-label="Produções"]').first().click();
    await p.waitForFunction(() => location.hash === '#/designer/producoes', null, { timeout: 10000 }).catch(async () => assert.fail(`o "Produções" do topo levou a ${await p.evaluate(() => location.hash)}`));
    await p.locator('.quadro-coluna').first().waitFor({ timeout: 20000 });
    await abrirOQueEstaRecolhido(p, p.locator('.prod-card'));
    await p.locator('.prod-card').first().waitFor({ timeout: 20000 });
    assert.deepEqual(await caminhos(), antes, 'nas Produções, o topo do Administrador, com a Fila e as Campanhas');
    await capturar(p, '09-producoes-depois-da-revisao');
  }
  assert.deepEqual(erros, [], 'a volta sem erros');
  await ctx.close();
  console.log(`ok (${email}): o voltar da revisão leva à origem com o rótulo dela: as Produções e o Hoje com o mesmo card aberto, e a Fila`);
}

async function principal() {
  const { TEABLE_FALSO, teableFalso } = await import(join(RAIZ, 'tests', 'fixtures', 'teable-falso.mjs'));
  const { comTabelas } = await import(join(RAIZ, 'servidor', 'tabelas-do-teable.mjs'));
  const { criarCadastros } = await import(join(RAIZ, 'servidor', 'cadastros.mjs'));
  const registros = { ARTE_producao: ARTE, designers: DESIGNERS, EDICAO_producao: [] };
  const teable = teableFalso({ EDICAO_producao: 'pauta_e2e', ARTE_producao: 'arte_e2e', designers: 'designers_e2e' }, { registros });
  const PG = { TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso' };
  const trello = { env: { ...PG, ...comTabelas({ ARTE_producao: 'arte_e2e' }) }, consultar: teable.consultar };
  const env = { CADASTRO_ADMINS: CHEFE, ...TEABLE_FALSO, ...PG };
  const cadastros = criarCadastros(env, { buscar: teable });
  const s = await subir({ teable, pg: teable.abrirPg, trello, cadastros, env });
  await semear(s);
  const navegador = await chromium.launch();
  let falhou = false;
  try {
    if (!process.env.SO_VOLTA) for (const celular of (process.env.SO_CELULAR ? [true] : [false, true])) for (const tema of temasDaRodada()) {
      await naRevisao(navegador, s, { tema, celular });
      if (CAPTURAS) await oTempoDoEditor(navegador, s, { tema, celular });
    }
    if (!process.env.SO_VOLTA && !SO_CAPTURAS) for (const celular of [false, true]) for (const tema of temasDaRodada()) await semProducao(navegador, s, { tema, celular });
    if (!process.env.SO_CELULAR && !process.env.SO_VOLTA) await nosEstilos(navegador, s);
    if (!process.env.SO_CELULAR && !SO_CAPTURAS) for (const email of [LIA, CHEFE]) await aVolta(navegador, s, email);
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
