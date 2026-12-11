// Ponta a ponta do texto do roteiro no card aberto (#408, a C do #409), rodado à parte do vitest:
// `NODE_PATH=$(npm root -g) node tests/e2e/texto-no-card.e2e.cjs`.
//
// Sobe o servidor e o Vite como os outros e2e (banco e pasta temporários, portas livres, nada sai para a rede), com o
// Teable falso: a Produção (fictícia) "SUPERCHEF 5/12 SP", com o roteiro ligado (duas versões guardadas, a arte
// renomeada na lista da revisão, a marca antiga do #371 que o #487 deixa de mostrar) e a Descrição. Confere, no computador e no celular, no claro e no escuro, nas visões da
// designer e do editor:
// 1. o texto à esquerda (no celular, a seção "Texto do roteiro" no topo, que recolhe mostrando o redator e o "abrir a
//    revisão", #417, que leva à revisão), com as artes
//    marcadas (#487: sem o nome de antes riscado, nem da marca antiga); as seções à direita; a ficha na cabeça e a linha do tempo no pé (#441);
// 2. a arte acesa: o mouse numa arte do card acende a marca no texto, e o contrário (o fundo tingido, sem faixa);
//    clicar na marca leva até a arte, que pisca;
// 3. a versão: sempre e só a mais nova, sem o seletor de versões, e a linha dela curta ("V2 · hoje 09:30", #459; #508:
//    a versão do roteiro, a mesma do selo do título, e não a conta das cópias do texto, que são 3: exportar sem mudar o
//    texto não guarda cópia);
//    embaixo do texto, o redator e o "abrir a revisão" (sem "N artes no texto"); o "Roteiro · Ver" sai da ficha;
// 4. o topo preso ao rolar; a Descrição em destaque; o "+" da subpasta no rótulo da saída;
// 5. sem o roteiro ligado, uma coluna só, com as seções na largura toda (o rótulo em cima do conteúdo; #441).
// Com CAPTURAS=<pasta>, guarda as capturas. Nomes, e-mails e ids fictícios.
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { subir } = require('./tour.e2e.cjs');
const { abrirCard } = require('./chegar.cjs');
const { temasDaRodada } = require('./variantes.cjs');
const RAIZ = join(__dirname, '..', '..');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) node tests/e2e/texto-no-card.e2e.cjs');
  process.exit(2);
}
const CAPTURAS = process.env.CAPTURAS || '';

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
  const meta = { claquete: CLAQUETE, titulo: 'Superchef', programa: '', tipoPrograma: 'outro', dataExibicao: mais(hoje, 3), capitulo: null, edicao: '', praca: 'SP', redator: 'Bia Nunes', editor: 'Eva Manhã', locutor: '', selo: '', duracaoAlvoSeg: 30, duracaoModo: 'fechar', layout: 'padrao', status: 'rascunho', versao: 2 };
  const guardar = async (fala, marco, quem) => {
    const r = await como(LIA)(`/roteiros/${ID}`, { method: 'PUT', body: JSON.stringify({ roteiro: { id: ID, meta, doc: doc(fala, quem), revisao: 1, criadoEm: sp(mais(hoje, -3), '15:48'), atualizadoEm: new Date().toISOString() }, nArtes: 4, marco }) });
    if (!r.ok) throw new Error(`roteiro: ${r.status} ${await r.text()}`);
  };
  s.db.prepare("INSERT INTO usuarios (email, nome, visto_em, papel, papel_por, papel_em) VALUES (?, ?, '', 'editor', 'teste', ?) ON CONFLICT (email) DO UPDATE SET papel = excluded.papel").run(EDU, 'Edu Lopes', new Date().toISOString());
  await guardar('O REALITY MAIS SABOROSO DA TV.', undefined, 'DOZE CHEFS, UMA COZINHA SÓ: ');
  await guardar('O REALITY MAIS SABOROSO DA TV.', 'exportou', 'DOZE CHEFS, UMA COZINHA SÓ: ');
  await guardar('O REALITY MAIS SABOROSO DA TELEVISÃO.', 'exportou');
  await guardar('O REALITY MAIS GOSTOSO DA TELEVISÃO.', 'exportou');
  await guardar('O REALITY MAIS GOSTOSO DA TELEVISÃO.', 'exportou');
  s.db.prepare('UPDATE producoes SET roteiro_id = ? WHERE claquete = ?').run(ID, CLAQUETE);
  const producao = s.db.prepare('SELECT id FROM producoes WHERE claquete = ?').get(CLAQUETE).id;
  s.db.prepare('UPDATE producoes SET artes_mudadas = ? WHERE id = ?').run(JSON.stringify([{ arte: 'A GRANDE FINAL AO VIVO', antes: 'A FINAL AO VIVO', deOnde: 'revisao', quem: 'Bia Nunes', quando: sp(hoje, '09:30') }]), producao);
  const ev = s.db.prepare('INSERT INTO eventos (id, producao_id, tipo, campo, antes, depois, quem_id, quem_nome, quando, trello_acao, chave, anotado_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL, ?)');
  EVENTOS.forEach(([tipo, campo, antes, depois, quem, quando], i) => ev.run(`ev-chef-${i}`, producao, tipo, campo, antes, depois, quem ? `membro-${quem.normalize('NFD').replace(/[^a-z]/gi, '').toLowerCase()}` : null, quem, quando, quando));
}



async function abrir(nav, s, { largura, tema, email }) {
  const celular = largura < 600;
  const ctx = await nav.newContext({ viewport: { width: largura, height: celular ? 844 : 900 }, isMobile: celular, hasTouch: celular, deviceScaleFactor: CAPTURAS ? 2 : 1, colorScheme: tema === 'escuro' ? 'dark' : 'light', extraHTTPHeaders: { 'cf-access-authenticated-user-email': email } });
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(email), url: s.url }]);
  await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(`${s.url}#/designer/producoes`);
  await abrirCard(p, { claquete: 'SUPERCHEF' });
  const painel = p.getByRole('dialog');
  await painel.locator('.cu').waitFor();
  await p.locator('.card-aberto').evaluate((e) => Promise.all(e.getAnimations({ subtree: true }).filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished.catch(() => {}))));
  return { ctx, p, painel, erros };
}
const capturar = async (p, nome) => {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  await p.waitForTimeout(300);
  await p.screenshot({ path: join(CAPTURAS, `${nome}.png`) });
};
const unhas = (painel) => painel.evaluate((raiz) => [...raiz.querySelectorAll('*')].filter((e) => { const c = getComputedStyle(e); return parseFloat(c.borderLeftWidth) > 1.5 || /inset \d{2,}px 0/.test(c.boxShadow) || parseFloat(c.borderInlineStartWidth) > 1.5; }).map((e) => e.className));
const vaza = (painel) => painel.evaluate((raiz) => { const r = raiz.getBoundingClientRect(); return [...raiz.querySelectorAll('.cu-texto-caixa *, .cu-descricao-destaque *')].filter((e) => { const b = e.getBoundingClientRect(); return b.width > 0 && (b.right > r.right + 1 || b.left < r.left - 1); }).map((e) => e.className); });

async function noComputador(nav, s, tema, visao, email) {
  const nome = `${visao}-computador-${tema}`;
  const { ctx, p, painel, erros } = await abrir(nav, s, { largura: 1440, tema, email });
  const card = painel.locator('.cu');
  // #459: no card do editor, o Roteiro é uma seção entre as outras (logo depois da Descrição), recolhida de início; o
  // da designer fica ao lado (#441)
  if (visao === 'editor') {
    const secao = painel.locator('.cu-lado-rola > .cu-secao[data-secao="texto"]');
    await secao.waitFor();
    assert.equal(await painel.locator('.cu-texto-col').count(), 0, `${nome}: o editor numa coluna só`);
    assert.ok(await painel.locator('.cu-lado-rola').evaluate((c) => c.firstElementChild?.classList.contains('cu-descricao-destaque') && c.firstElementChild.nextElementSibling?.matches('.cu-secao[data-secao="texto"]')), `${nome}: a Descrição logo acima do Roteiro`);
    assert.match(await secao.locator('.cu-rotulo h3').innerText(), /^Roteiro$/i, `${nome}: o rótulo "Roteiro"`);
    if (await secao.evaluate((e) => e.classList.contains('fechada'))) await secao.locator('.cu-rotulo h3 button').click();
  }
  await painel.locator('.cu-texto-caixa .texto u.arte').first().waitFor();
  assert.ok(await card.evaluate((e) => e.classList.contains('com-texto')), `${nome}: o arranjo do texto`);
  // 1. #441: o texto à esquerda e as seções à direita (1180 px), o fim do texto no corte da coluna das seções; a ficha
  // na cabeça, por cima; a linha do tempo no pé
  const caixa = await p.locator('.card-aberto').boundingBox();
  assert.ok(Math.abs(caixa.width - 1180) <= 1, `${nome}: o card com o texto tem 1180 px (${caixa.width})`);
  const [texto, lado, ficha, pe] = await Promise.all(['.cu-texto-caixa', '.cu-lado-rola', '.cu-cab-ficha', '.cu-pe-tempo'].map((c) => painel.locator(c).boundingBox()));
  if (visao === 'designer') assert.ok(texto.x + texto.width <= lado.x + 1 && Math.abs(texto.y + texto.height - (lado.y + lado.height)) <= 1, `${nome}: o texto à esquerda, no corte das seções (${JSON.stringify([texto, lado])})`);
  assert.ok(ficha.y + ficha.height <= texto.y && pe.y >= lado.y + lado.height - 1, `${nome}: a ficha na cabeça e a linha do tempo no pé`);
  assert.deepEqual(await painel.locator('.cu-texto-caixa .texto u.arte').allInnerTexts(), ARTES, `${nome}: as artes marcadas no texto`);
  // #459: no card do editor, o roteiro numa coluna só vem repartido em Vídeo e Áudio (a indicação no vídeo, a locução no
  // áudio); na designer, corrido como estava
  const linhas = painel.locator('.cu-texto-caixa .texto .linha');
  if (visao === 'editor') {
    await linhas.first().waitFor();
    const [video, audio] = await linhas.first().locator('.celula').allInnerTexts();
    assert.match(video, /^TÉC: abre na cozinha/, `${nome}: a indicação no vídeo`);
    assert.match(audio, /ESTREIA SÁBADO/, `${nome}: a locução no áudio`);
    assert.doesNotMatch(video, /ESTREIA SÁBADO/, `${nome}: a locução fora do vídeo`);
    const colunas = await linhas.first().evaluate((l) => [...l.children].map((c) => Math.round(c.getBoundingClientRect().left)));
    assert.ok(colunas[1] > colunas[0] + 100, `${nome}: as duas colunas lado a lado (${colunas})`);
  } else assert.equal(await linhas.count(), 0, `${nome}: na designer, o texto como está`);
  // #487: a marca antiga (artes_mudadas) não aparece mais, sem migração: nada riscado no texto do card
  assert.equal(await painel.locator('.cu-texto-caixa del, .cu-texto-caixa .arte-antes-no-texto').count(), 0, `${nome}: sem o nome de antes riscado`);
  // #459: a linha da versão curta, a versão e o quando (quem mudou e o quê ficam na revisão e na linha do tempo)
  assert.match((await painel.locator('.cu-texto-sobre').innerText()).replace(/\s+/g, ' '), /^V2 · \S+ \d{2}:\d{2}( · .*)?$/, `${nome}: a linha curta da versão (#508: a do roteiro, não a cópia 3)`);
  assert.equal((await painel.locator('.cu-titulo .selo-da-versao').innerText()).trim(), 'V2', `${nome}: o selo da versão do título diz a mesma (#508)`);
  assert.doesNotMatch(await painel.locator('.cu-texto-sobre').innerText(), /exportou|Lia Moraes/, `${nome}: sem quem mudou nem o quê`);
  // embaixo do texto: o redator e o "abrir a revisão", sem "N artes no texto"; o "Roteiro · Ver" sai da ficha
  assert.match((await painel.locator('.cu-texto-pe').innerText()).replace(/\s+/g, ' '), /Redator.*Bia.*abrir a revisão/i, `${nome}: o pé do texto`);
  assert.doesNotMatch(await painel.locator('.cu-texto-pe').innerText(), /artes no texto/i);
  assert.equal(await painel.locator('.cu-secao[data-secao="roteiro"]').count(), 0, `${nome}: sem o "Roteiro · Ver"`);
  assert.equal(await painel.locator('.cu-anexo.roteiro').count(), 0, `${nome}: o roteiro não é anexo`);
  // a rolagem do texto fica dentro do raio (um filho interno)
  assert.equal(await painel.locator('.cu-texto-caixa').evaluate((e) => getComputedStyle(e).overflow), 'hidden');
  // #459: o Roteiro do editor rola junto com o card (não é uma área que rola)
  assert.equal(await painel.locator('.cu-texto-rolar').evaluate((e) => getComputedStyle(e).overflowY), visao === 'editor' ? 'visible' : 'auto');
  // 4. a Descrição em destaque: na designer, no topo da coluna das seções, ao lado do roteiro (#501)
  if (visao === 'designer') assert.ok(await painel.locator('.cu-lado-rola').evaluate((c) => c.firstElementChild?.classList.contains('cu-descricao-destaque')) && (await painel.locator('.cu-texto-col > .cu-texto-caixa').count()) === 1, `${nome}: a Descrição no topo das seções, o texto sozinho na coluna dele`);
  assert.equal(await painel.locator('.cu-descricao-destaque .cu-descricao-texto').evaluate((e) => getComputedStyle(e).fontSize), '16.5px');
  await capturar(p, `texto-${nome}`);

  // #459 e #501: o Design recolhido, a mesma linha nos dois cards: "N de M artes" e os designers no fim, sem os nomes das artes
  {
    const design = painel.locator('.cu-secao[data-secao="artes"]');
    const estavaAberta = !(await design.evaluate((e) => e.classList.contains('fechada')));
    if (estavaAberta) await design.locator('#cu-rotulo-artes').click();
    await painel.locator('.cu-secao.fechada[data-secao="artes"]').waitFor();
    const resumo = (await design.locator('.cu-resumo').innerText()).trim();
    assert.match(resumo, /^\d+ de 4 artes$/, `${nome}: o resumo do Design recolhido (${resumo})`);
    for (const a of ARTES) assert.ok(!(await design.locator('.cu-rotulo, .cu-resumo-linha').first().innerText()).includes(a), `${nome}: sem o nome da arte no resumo (${a})`);
    assert.deepEqual(await design.locator('.cu-resumo-pe .cu-nome').allInnerTexts(), ['Dora', 'Lia'], `${nome}: os designers no fim da linha`);
    assert.equal(await design.locator('.cu-rotulo .cu-contas').count(), 0, `${nome}: a conta só no resumo`);
    await capturar(p, `design-recolhido-${nome}`);
    // #459 e #501: as colunas CPX e IA na lista das artes, nos dois cards (no do editor, o fogo só para ler)
    await design.locator('#cu-rotulo-artes').click();
    await painel.locator('.cu-secao[data-secao="artes"]:not(.fechada) .pa-titulos').waitFor();
    assert.deepEqual((await design.locator('.pa-titulos .pa-titulo').allInnerTexts()).map((t) => t.trim().toLowerCase()), ['arte', 'cpx', 'ia'], `${nome}: os títulos das colunas das artes`);
    assert.equal(await design.locator('.pa-arte .cx').count(), ARTES.length, `${nome}: o fogo em cada arte`);
    assert.equal(await design.locator('.pa-arte .pa-ia').count(), ARTES.length, `${nome}: a IA em cada arte`);
    assert.equal(await design.locator('.pa-arte .cx').first().isDisabled(), visao === 'editor', `${nome}: o fogo só sobe na designer`);
    if (!estavaAberta) {
      await design.locator('#cu-rotulo-artes').click();
      await painel.locator('.cu-secao.fechada[data-secao="artes"]').waitFor();
    }
  }

  // 2. a arte acesa, nos dois sentidos, e o clique na marca leva até a arte, que pisca
  if (visao === 'designer') {
    const li = painel.locator('.pa-arte[data-arte="A GRANDE FINAL AO VIVO"]');
    const u = painel.locator('.cu-texto-caixa .texto u.arte', { hasText: 'A GRANDE FINAL AO VIVO' });
    await li.hover();
    await u.and(painel.locator('.acesa')).waitFor();
    assert.ok(await li.evaluate((e) => e.classList.contains('acesa')), `${nome}: a arte acesa na lista`);
    const fundo = await u.evaluate((e) => getComputedStyle(e).backgroundColor);
    assert.notEqual(fundo, 'rgba(0, 0, 0, 0)', `${nome}: a marca acesa com o fundo tingido`);
    assert.equal(await painel.locator('.acesa').count(), 2, `${nome}: só a arte e a marca dela`);
    await capturar(p, `acesa-${nome}`);
    await p.mouse.move(2, 2);
    await p.waitForFunction(() => !document.querySelector('.acesa'));
    await painel.locator('.cu-texto-caixa .texto u.arte', { hasText: 'VOTE NO APP' }).hover();
    await painel.locator('.pa-arte[data-arte="VOTE NO APP"].acesa').waitFor();
    await painel.locator('.cu-texto-caixa .texto u.arte', { hasText: 'VOTE NO APP' }).click();
    await painel.locator('.pa-arte[data-arte="VOTE NO APP"].pisca').waitFor();
    await p.mouse.move(2, 2);
  }

  // 3. #459: sem o seletor de versões: sempre e só a mais nova (as de antes ficam na linha do tempo)
  assert.equal(await painel.locator('.cu-texto-caixa [role="radiogroup"], .cu-texto-caixa .segmento').count(), 0, `${nome}: sem o seletor "agora / v1"`);
  assert.equal(await painel.locator('.cu-texto-rolar .comparar-folha-texto').count(), 0, `${nome}: o texto de agora`);
  await capturar(p, `versao-${nome}`);

  // 4. o topo preso: rolada a coluna das seções até o fim, o título continua no alto (#441: a cabeça encolhe, mas fica)
  await p.setViewportSize({ width: 1440, height: 520 });
  // o clique numa marca do texto cala a cabeça por 900 ms (calarACabeca, arteAcesa.ts): a rolagem da pessoa só vale depois
  await p.waitForTimeout(1000);
  const rolar = painel.locator('.cu-lado-rola');
  const antes = await painel.locator('.cu-cabeca .cu-titulo-linha').first().boundingBox();
  // #459: a cabeça anda com o gesto da pessoa (a roda sobre a coluna), não com a rolagem feita pelo programa
  const meio = await rolar.boundingBox();
  await p.mouse.move(meio.x + meio.width / 2, meio.y + Math.min(meio.height / 2, 100));
  for (let i = 0; i < 30 && (await rolar.evaluate((r) => r.scrollTop + r.clientHeight < r.scrollHeight - 1)); i++) {
    await p.mouse.wheel(0, 200);
    await p.waitForTimeout(40);
  }
  await p.waitForTimeout(200);
  assert.ok((await rolar.evaluate((r) => r.scrollTop)) > 50, `${nome}: o card rola`);
  const depois = await painel.locator('.cu-cabeca .cu-titulo-linha').first().boundingBox();
  // #441: a cabeça encolhe (o Status some e o título sobe um pouco), mas o título fica à vista, no alto do card
  const topoDoCard = (await p.locator('.card-aberto').boundingBox()).y;
  assert.ok(depois.y <= antes.y && depois.y >= topoDoCard, `${nome}: o título preso no alto (${antes.y} → ${depois.y}, o card em ${topoDoCard})`);
  assert.ok(await painel.locator('.cu-area').evaluate((e) => e.classList.contains('encolhida')), `${nome}: a cabeça encolhida`);
  assert.notEqual(await painel.locator('.cu-cabeca').evaluate((e) => getComputedStyle(e).backgroundColor), 'rgba(0, 0, 0, 0)', `${nome}: o topo com o fundo, por cima do que rola`);
  await capturar(p, `rolado-${nome}`);
  // o "+" da subpasta, logo depois do rótulo da saída da arte (quem mexe no card)
  if (visao === 'designer') assert.equal(await painel.locator('.cda-saida .cda-rotulo .cdc-mais').getAttribute('aria-label'), 'Incluir uma subpasta da saída (só neste card)');
  assert.deepEqual(await unhas(painel), [], `${nome}: nada de unha`);
  assert.deepEqual(await vaza(painel), [], `${nome}: nada vaza`);
  assert.deepEqual(erros, []);
  await ctx.close();
}

/** #417: a seção do texto recolhida no celular: o título na tinta cheia, e a linha dela é o pé do
    texto (o redator e o "abrir a revisão"), no lugar do resumo. */
async function recolhida(secao, painel, nome) {
  // #471: o pé vai na barra recolhida, numa linha só; no aperto, o redator fica só na bolinha (o nome no title)
  const pe = secao.locator('.cu-rotulo .cu-barra-texto .cu-texto-pe.recolhida');
  await pe.waitFor();
  assert.match((await pe.innerText()).replace(/\s+/g, ' '), /abrir a revisão/i, `${nome}: recolhida, o "abrir a revisão" à vista`);
  assert.equal(await pe.locator('.cu-pessoa').getAttribute('data-dica'), 'Bia Nunes', `${nome}: recolhida, o redator à vista`);
  assert.ok(await pe.locator('.cu-texto-revisao').isVisible(), `${nome}: o "abrir a revisão" visível`);
  assert.match(await pe.locator('.cu-texto-revisao').getAttribute('href'), /^#\//, `${nome}: o "abrir a revisão" com o endereço da revisão`);
  assert.equal(await secao.locator('.cu-resumo').count(), 0, `${nome}: sem o resumo de antes`);
  const [titulo, tinta] = await Promise.all([
    secao.locator('.cu-rotulo h3').evaluate((e) => getComputedStyle(e).color),
    painel.evaluate((raiz) => {
      const t = document.createElement('span');
      t.style.color = 'var(--tinta)';
      raiz.append(t);
      const c = getComputedStyle(t).color;
      t.remove();
      return c;
    }),
  ]);
  assert.equal(titulo, tinta, `${nome}: o título na tinta cheia, não no cinza discreto`);
}

async function noCelular(nav, s, tema, visao, email) {
  const nome = `${visao}-celular-${tema}`;
  const { ctx, p, painel, erros } = await abrir(nav, s, { largura: 390, tema, email });
  const secao = painel.locator('.cu-secao[data-secao="texto"]');
  await secao.waitFor();
  // a Descrição e o Roteiro no topo do card, e as outras depois: no do editor, a Descrição logo acima do Roteiro
  // (#459); no da designer, o Roteiro abre o card e a Descrição vem logo abaixo (#501)
  const [doTexto, descricao] = await Promise.all([secao.boundingBox(), painel.locator('.cu-descricao-destaque').boundingBox()]);
  if (visao === 'editor') assert.ok(descricao.y + descricao.height <= doTexto.y + 1, `${nome}: a Descrição logo acima do Roteiro`);
  else assert.ok(doTexto.y + doTexto.height <= descricao.y + 1, `${nome}: o Roteiro logo acima da Descrição`);
  if (await secao.evaluate((e) => e.classList.contains('fechada'))) {
    await recolhida(secao, painel, nome);
    await capturar(p, `texto-recolhido-${nome}`);
    await secao.locator('.cu-rotulo h3 button').tap();
  }
  await secao.locator('.cu-dobra:not(.fechada) .texto u.arte').first().waitFor();
  // a linha do tempo fica no fim do card
  // (no pé, fora da área que rola: o texto aberto passa da vista e rola por baixo dela)
  const [rola, tempo] = await Promise.all([painel.locator('.cu-rola').boundingBox(), painel.locator('.cu-pe-tempo').boundingBox()]);
  assert.ok(tempo.y >= rola.y + rola.height - 1 && (await secao.evaluate((e) => !e.closest('.cu-pe-tempo') && !document.querySelector('.cu-pe-tempo').closest('.cu-rola'))), `${nome}: a linha do tempo depois (no pé)`);
  // #459: no celular, o roteiro numa coluna só continua corrido (sem as colunas Vídeo e Áudio)
  assert.equal(await secao.locator('.texto .linha').count(), 0, `${nome}: no celular, o texto corrido`);
  await capturar(p, `texto-aberto-${nome}`);
  // tocar numa marca leva até a arte no card, que pisca
  await secao.locator('.texto u.arte', { hasText: 'OS 12 COZINHEIROS' }).tap();
  await painel.locator('.pa-arte[data-arte="OS 12 COZINHEIROS"].pisca').waitFor({ state: 'attached' });
  const semLado = await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('.card-aberto-rolar')].every((e) => e.scrollWidth <= e.clientWidth + 1));
  assert.ok(semLado, `${nome}: nada rola de lado`);
  assert.deepEqual(await unhas(painel), [], `${nome}: nada de unha`);
  // de novo recolhida, para a próxima rodada começar igual
  await secao.locator('.cu-rotulo h3 button').tap();
  await secao.locator('.cu-dobra.fechada').waitFor({ state: 'attached' });
  await p.waitForTimeout(300);
  await recolhida(secao, painel, nome);
  // #417: o "abrir a revisão" da recolhida leva direto à revisão, sem abrir a seção
  await secao.locator('.cu-texto-pe.recolhida .cu-texto-revisao').tap();
  await p.locator('.pagina.editor .corpo .texto u.arte').first().waitFor({ timeout: 15000 });
  assert.deepEqual(erros, []);
  await ctx.close();
}

/** #408, item 7: sem o texto do roteiro, os rótulos à esquerda na mesma linha de base do conteúdo ao lado. */
async function semOTexto(nav, s) {
  const producao = s.db.prepare('SELECT id FROM producoes WHERE claquete = ?').get(CLAQUETE).id;
  s.db.prepare('UPDATE producoes SET roteiro_id = NULL WHERE id = ?').run(producao);
  for (const tema of temasDaRodada()) {
    const { ctx, p, painel } = await abrir(nav, s, { largura: 1440, tema, email: LIA });
    await painel.locator('.cu-secao[data-secao="artes"] .pa-arte').first().waitFor();
    assert.ok(!(await painel.locator('.cu').evaluate((e) => e.classList.contains('com-texto'))), 'sem o texto, o arranjo de antes');
    const linhas = await painel.evaluate((raiz) => {
      const base = (el) => {
        const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.textContent.trim() && n.parentElement.getClientRects().length ? 1 : 3) });
        const t = w.nextNode();
        if (!t) return null;
        const r = document.createRange();
        r.selectNodeContents(t);
        // a linha de base: o fundo da caixa da linha menos a descida da letra
        const caixa = r.getClientRects()[0];
        const c = document.createElement('canvas').getContext('2d');
        const st = getComputedStyle(t.parentElement);
        c.font = `${st.fontWeight} ${st.fontSize} ${st.fontFamily}`;
        const m = c.measureText(t.textContent.trim());
        return caixa.top + (caixa.height + m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2;
      };
      // #441: as seções na largura toda: o rótulo em cima, o conteúdo embaixo, começando no mesmo x
      return [...raiz.querySelectorAll('.cu-lado-rola > .cu-secao')].map((sec) => { const h = sec.querySelector('.cu-rotulo h3').getBoundingClientRect(); const c = sec.querySelector('.cu-corpo').getBoundingClientRect(); return { secao: sec.dataset.secao, rotulo: base(sec.querySelector('.cu-rotulo h3')), corpo: base(sec.querySelector('.cu-corpo')), x: [h.left, c.left] }; });
    });
    for (const l of linhas.filter((x) => ['artes', 'alteracoes', 'caminhos'].includes(x.secao))) assert.ok(l.corpo > l.rotulo + 8 && Math.abs(l.x[0] - l.x[1]) <= 12, `${tema}: o rótulo "${l.secao}" em cima do conteúdo, na largura toda (${JSON.stringify(l)})`);
    await capturar(p, `sem-texto-${tema}`);
    await ctx.close();
  }
  s.db.prepare('UPDATE producoes SET roteiro_id = ? WHERE id = ?').run(ID, producao);
}

async function principal() {
  const { TEABLE_FALSO, teableFalso } = await import(join(RAIZ, 'tests', 'fixtures', 'teable-falso.mjs'));
  const { comTabelas } = await import(join(RAIZ, 'servidor', 'tabelas-do-teable.mjs'));
  const { criarCadastros } = await import(join(RAIZ, 'servidor', 'cadastros.mjs'));
  const teable = teableFalso({ EDICAO_producao: 'pauta_e2e', ARTE_producao: 'arte_e2e', designers: 'designers_e2e' }, { registros: { ARTE_producao: ARTE, designers: DESIGNERS, EDICAO_producao: [] } });
  const PG = { TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso' };
  const env = { CADASTRO_ADMINS: CHEFE, ...TEABLE_FALSO, ...PG };
  const s = await subir({ teable, pg: teable.abrirPg, trello: { env: { ...PG, ...comTabelas({ ARTE_producao: 'arte_e2e' }) }, consultar: teable.consultar }, cadastros: criarCadastros(env, { buscar: teable }), env });
  await semear(s);
  const producao = s.db.prepare('SELECT id FROM producoes WHERE claquete = ?').get(CLAQUETE).id;
  s.db.prepare('UPDATE producoes SET descricao = ? WHERE id = ?').run("Usar as **fotos novas da cozinha**, na pasta do projeto.\n\nNa A GRANDE FINAL AO VIVO, o logo do app no canto.", producao);
  const nav = await chromium.launch();
  let falhou = false;
  try {
    for (const [visao, email] of [['designer', LIA], ['editor', EDU]])
      for (const tema of temasDaRodada()) {
        await noComputador(nav, s, tema, visao, email);
        await noCelular(nav, s, tema, visao, email);
      }
    await semOTexto(nav, s);
    console.log('ok: o texto do roteiro no card aberto (#408, a C do #409): à esquerda e, no celular, a seção que recolhe; a arte acesa nos dois sentidos; só a versão mais nova, com a linha curta; o redator e o "abrir a revisão"; o topo preso; a Descrição em destaque; sem o texto, os rótulos na linha de base');
  } catch (e) {
    falhou = true;
    console.error(e);
  } finally {
    await nav.close();
    await s.descer();
  }
  process.exit(falhou ? 1 : 0);
}
principal();
