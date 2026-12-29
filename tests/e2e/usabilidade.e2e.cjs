// Ponta a ponta das correções rápidas de usabilidade (#266), rodado à parte do vitest: `npm run e2e:usabilidade`.
//
// Sobe o servidor e o Vite como os outros e2e (banco temporário, nada sai para a rede), com o Teable e o Trello de
// mentira e pessoas fictícias: a Lia (Designer), o Bruno (Editor), a Rita (Redatora) e a Bia (Produtora da edição).
// Confere, no navegador:
// 1. o topo: no computador largo, todos os caminhos com o nome à vista, porque cabem (#305: só o do aberto quando não
//    cabem); no celular, cada ícone com 44 px;
// 2. "meus cards", na Dock, deixa só o card da Lia à vista (o resto volta ao desligar), e o card do pedido avulso
//    nasce à vista no quadro;
// 3. entregar à vista: o pé do card aberto fica preso embaixo, o "Entregar assim mesmo" aparece nele com o foco, e o
//    aviso não se repete no card do quadro atrás;
// 4. o teclado: o Tab fica preso no card aberto; na folha de escrita, o Esc solta o texto e o Tab sai dele;
// 6. o caminho sem atração: o Output vazio, com o copiar travado (#294), e a atração sugerida pela claquete se liga com um clique;
// 7. a conversa abre com o foco no campo; o motivo do "Criar card novo" cinza fica junto dele; o aviso de pegar card e
//    o convite do tour não aparecem para a Produtora da edição; o "Novo roteiro" em branco não entra na lista;
// 8. a proteção de erro por tela: a tela que cai deixa a barra do topo;
// 9. o "?" abre o painel de atalhos nas Produções;
// 10. na demonstração, as telas com dados (`naDemonstracao`): no toque, a 390 e a 820, os alvos miúdos do card aberto, da
//    Pauta, do menu do perfil, da Configuração e da revisão com 44 px, sem cobrir o vizinho; ligar um filtro e esconder o minimapa deslizam;
//    e, nos outros estilos, a claquete do Novo roteiro inteira e legível.
// (O 5, o contraste, é conferido nos tokens: tests/contraste-dos-tokens.test.ts.)
//
// Precisa do Playwright com o Chromium. Instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:usabilidade
const assert = require('node:assert/strict');
const { join } = require('node:path');
const { subir } = require('./tour.e2e.cjs');
const { areaDeToque, contrasteNoPixel } = require('./coerencia.cjs');
const { abrirACabeca } = require('./producoes/comum.cjs');
const { novoRoteiroNaEscrita } = require('./escrita/comum.cjs');
const RAIZ = join(__dirname, '..', '..');

const CHEFE = 'chefe.ficticia@exemplo.com';
const LIA = 'lia.moraes@exemplo.com';
const BRUNO = 'bruno.teixeira@exemplo.com';
const RITA = 'rita.sousa@exemplo.com';
const BIA = 'bia.campos@exemplo.com';

const DIA = 86_400_000;
const agora = Date.now();
const dm = (n) => new Date(agora + n * DIA).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit' });
const diaSP = (n) => new Date(agora + n * DIA).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
const ha = (n) => new Date(agora - n * DIA).toISOString();
const sp = (dia, h) => new Date(`${dia}T${h}:00-03:00`).toISOString();
const card = (n) => `c0ffee${String(n).padStart(18, '0')}`;
const linha = (id, fields) => ({ id, fields: { status: '[]', designers: null, arquivado: false, entregue: false, praca: null, filme: null, ...fields } });

const ARTE = [
  linha('recU1', { card_ID: card(1), claquete: `Show da Noite ${dm(1)} SP`, artes: 'HOJE | AMANHÃ', data_entrada: ha(1) }),
  linha('recU3', { card_ID: card(3), claquete: `Cozinha de Vó ${dm(0)} SP`, artes: 'HOJE | AMANHÃ', status: '["PRODUZINDO"]', designers: '["Lia Moraes"]', data_entrada: ha(2) }),
  linha('recU4', { card_ID: card(4), claquete: `Novela Sinfonia ${dm(1)} (AH)`, status: '["PRODUZINDO"]', designers: '["Dora Lima"]', artes: 'HOJE | AMANHÃ', data_entrada: ha(2) }),
  linha('recU5', { card_ID: card(5), claquete: `Jogo Final ${dm(-1)}`, status: '["PRODUZINDO"]', designers: '["Dora Lima"]', artes: 'HOJE', data_entrada: ha(3) }),
  linha('recU7', { card_ID: card(7), claquete: `Rio Verão ${dm(3)}`, artes: 'VINHETA', data_entrada: ha(0.5) }),
];
const DESIGNERS = [
  { id: 'recDesLia', fields: { designer: 'Lia Moraes', email: LIA, designer_ID: 'membroLia', status: 'ativo' } },
  { id: 'recDesDora', fields: { designer: 'Dora Lima', email: 'dora.lima@exemplo.com', designer_ID: 'membroDora', status: 'ativo' } },
];
const ATRACOES = [
  { id: 'recAtr1', fields: { atracao: 'Show da Noite', categoria: 'Variedades', output_win: '\\\\arte-ficticia\\PROMO\\OUTPUT\\SHOW DA NOITE' } },
  { id: 'recAtr3', fields: { atracao: 'Cozinha de Vó', categoria: 'Variedades', output_win: '\\\\arte-ficticia\\PROMO\\OUTPUT\\COZINHA DE VO' } },
];
const PAUTA = [{ id: 'recPautaU1', fields: { claquete: `Cozinha de Vó ${dm(0)} SP`, key: `COZINHA DE VÓ ${dm(0)} SP`, editor: { id: 'recBruno', title: 'Bruno Teixeira' }, data: sp(diaSP(0), '00:00'), expediente_inicio: sp(diaSP(0), '14:00'), expediente_fim: sp(diaSP(0), '22:00'), anotacao: null, alterado_em: ha(0.1) } }];

async function montar() {
  const { TEABLE_FALSO, teableFalso } = await import(join(RAIZ, 'tests/fixtures/teable-falso.mjs'));
  const { comTabelas } = await import(join(RAIZ, 'servidor/tabelas-do-teable.mjs'));
  const { criarCadastros } = await import(join(RAIZ, 'servidor/cadastros.mjs'));
  const registros = { ARTE_producao: ARTE, designers: DESIGNERS, atracoes: ATRACOES, EDICAO_producao: PAUTA, redatores: [{ id: 'recRedRita', fields: { redator: 'Rita Sousa', email: RITA } }], KEY_redatores: [], editores: [{ id: 'recEdBruno', fields: { editor: 'Bruno Teixeira', email: BRUNO } }], KEY_editores: [] };
  const teable = teableFalso({ ARTE_producao: 'arte_e2e', designers: 'designers_e2e', atracoes: 'atracoes_e2e', EDICAO_producao: 'pauta_e2e', redatores: 'redatores_e2e', KEY_redatores: 'kred_e2e', editores: 'editores_e2e', KEY_editores: 'kedi_e2e' }, { registros });
  const PG = { TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso' };
  const checklists = new Map();
  let nItem = 0;
  const itensDe = (id) => {
    if (!checklists.has(id)) checklists.set(id, String(ARTE.find((l) => l.fields.card_ID === id)?.fields.artes ?? '').split('|').map((a) => a.trim()).filter(Boolean).map((name) => ({ id: `item${++nItem}`, name, state: 'incomplete' })));
    return checklists.get(id);
  };
  const buscar = async (u, init = {}) => {
    const metodo = init.method ?? 'GET';
    const caminho = new URL(u).pathname;
    const doCheck = /^\/1\/cards\/([^/]+)\/checklists$/.exec(caminho);
    if (doCheck && metodo === 'GET') return Response.json([{ id: `lista-${doCheck[1]}`, name: 'ARTES PRODUZIDAS', checkItems: itensDe(doCheck[1]) }]);
    // #297: abrir o card lê o card com o checklist numa leitura só (e vê se ele ainda está no Trello)
    const doCardSo = /^\/1\/cards\/([0-9a-f]{24})$/.exec(caminho);
    if (doCardSo && metodo === 'GET') return Response.json({ id: doCardSo[1], closed: false, checklists: [{ id: `lista-${doCardSo[1]}`, name: 'ARTES PRODUZIDAS', checkItems: itensDe(doCardSo[1]) }] });
    if (metodo === 'POST' && caminho === '/1/cards') return Response.json({ id: `cafe${String(++nItem).padStart(20, '0')}`, shortUrl: 'https://trello.com/c/x' });
    if (metodo === 'POST' && caminho === '/1/checklists') return Response.json({ id: `lista-${new URL(u).searchParams.get('idCard')}` });
    if (metodo === 'GET' && /^\/1\/boards\/quadroU/.test(caminho)) return Response.json(caminho.endsWith('quadroU') ? { name: 'Quadro fictício' } : []);
    return Response.json(metodo === 'GET' ? [] : {});
  };
  const listas = { TRELLO_LISTA_SP: 'entradaSP', TRELLO_SAIDA_SP: 'saidaSP', TRELLO_LISTA_G5: 'entradaG5', TRELLO_SAIDA_G5: 'saidaG5', TRELLO_LISTA_RJ: 'entradaRJ', TRELLO_SAIDA_RJ: 'saidaRJ' };
  const trello = { env: { ...PG, ...comTabelas({ ARTE_producao: 'arte_e2e' }), TRELLO_KEY: 'chave-falsa', TRELLO_TOKEN: 'token-falso', TRELLO_QUADRO: 'quadroU' }, consultar: teable.consultar, buscar };
  const envCad = { CADASTRO_ADMINS: CHEFE, ...TEABLE_FALSO, ...PG, TEABLE_REDATORES: 'tblFalso_bseFalso_redatores', TEABLE_KEY_REDATORES: 'tblFalso_bseFalso_KEY_redatores', TEABLE_EDITORES: 'tblFalso_bseFalso_editores', TEABLE_KEY_EDITORES: 'tblFalso_bseFalso_KEY_editores', TEABLE_CADASTRO: 'tblFalso_bseFalso_atracoes' };
  const s = await subir({ agendar: () => ({ unref() {} }), teable, pg: teable.abrirPg, trello, cadastros: criarCadastros(envCad, { buscar: teable }), env: { ...envCad, ...listas, TRELLO_QUADRO: 'quadroU', PAPEL_DE_QUEM_CHEGA_NO_E2E: 'convidado' } });
  await s.app.pessoasProntas;
  const h = (email) => ({ 'cf-access-authenticated-user-email': email, 'content-type': 'application/json' });
  for (const e of [CHEFE, LIA, BRUNO, RITA, BIA]) await fetch(`${s.api}/eu`, { headers: h(e) });
  // a Lia, o Bruno e a Rita já viram o tour; a Bia, não (o convite não pode aparecer para ela, que não revisa a arte)
  for (const e of [LIA, BRUNO, RITA]) await fetch(`${s.api}/eu/tour`, { method: 'POST', headers: h(e) });
  const papel = (email, nome, p) => fetch(`${s.api}/configuracao/pessoas`, { method: 'POST', headers: h(CHEFE), body: JSON.stringify({ acao: 'papel', email, nome, papel: p }) }).then((r) => r.status);
  assert.deepEqual([await papel(LIA, 'Lia Moraes', 'designer'), await papel(BRUNO, 'Bruno Teixeira', 'editor'), await papel(RITA, 'Rita Sousa', 'redator'), await papel(BIA, 'Bia Campos', 'produtor-edicao')], [200, 200, 200, 200]);
  // a carga das Produções depois das pessoas e dos papéis, como antes: começar do zero (#375: o recarregar só roda
  // com o PROMeiro vazio; a carga da subida veio antes deles)
  await s.app.releituraPronta;
  s.db.prepare('DELETE FROM producoes').run();
  assert.equal((await fetch(`${s.api}/producoes/recarregar`, { method: 'POST', headers: h(CHEFE) })).status, 200, 'a carga das Produções');
  return s;
}

async function abrir(b, s, email, { largura = 1440, altura = 900, celular = false, hash = '#/designer' } = {}) {
  const ctx = await b.newContext({ viewport: { width: largura, height: altura }, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', extraHTTPHeaders: { 'cf-access-authenticated-user-email': email }, ...(celular ? { isMobile: true, hasTouch: true } : {}) });
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(email), url: s.url }]);
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(s.url).origin }).catch(() => {});
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(s.url + hash);
  await p.locator('.barra-topo .perfil').first().waitFor({ timeout: 10000 });
  await p.waitForTimeout(500);
  return { ctx, p, erros };
}
const ok = (t) => console.log(`  ✓ ${t}`);
// o filtro "meus cards" na Dock (aberta, com o nome) ou na faixa do celular (só o ícone, o nome no aria-label)
const FILTROS = '[aria-label="Filtrar as produções"] .cfg-filtro';
const meusCards = (p) => p.locator(FILTROS, { hasText: 'meus cards' }).or(p.locator(`${FILTROS}[aria-label="meus cards"]`));
const dentroDoModal = (p) => p.evaluate(() => !!document.activeElement?.closest('[aria-modal="true"]'));

/** Onde o texto de cada elemento começa. */
const textosNaEsquerda = (l) =>
  l.map((e) => {
    const texto = document.createRange();
    texto.selectNodeContents([...e.childNodes].find((n) => n.nodeType === 3 && n.data.trim()));
    return texto.getBoundingClientRect().x;
  });

/** A altura do meio da linha do texto de cada elemento. */
const linhaDoTexto = (l) =>
  l.map((e) => {
    const texto = document.createRange();
    texto.selectNodeContents(e);
    const c = texto.getBoundingClientRect();
    return { y: c.y + c.height / 2 };
  });

/** Cada alvo de `lista` tem 44 px de área e, com `vizinhos`, a borda inteira de cada botão de `raiz` responde por ele, não
    pela área de outro. */
async function alvosDeToque(p, onde, raiz, lista, vizinhos = true) {
  for (const [seletor, nome] of lista) {
    const alvos = await p.locator(`${raiz} ${seletor}`).all();
    let vistos = 0;
    for (const [i, alvo] of alvos.entries()) {
      if (!(await alvo.isVisible())) continue;
      vistos++;
      const a = await areaDeToque(alvo);
      assert.ok(a.w >= 43.5 && a.h >= 43.5, `${onde}: ${nome} (${i + 1}º) tem ${a.w} x ${a.h}`);
    }
    assert.ok(vistos, `${onde}: ${nome} na tela`);
  }
  if (!vizinhos) return;
  const cobertos = await p.locator(raiz).first().evaluate((r) => {
    const fora = [];
    for (const b of r.querySelectorAll('button, a[href], input')) {
      // o texto da arte no toque só repete a bolinha dela
      if (b.matches('[aria-hidden="true"]') || !b.checkVisibility({ visibilityProperty: true, opacityProperty: true }) || b.closest('[inert]')) continue;
      b.scrollIntoView({ block: 'center', inline: 'nearest' });
      // na Pauta, a claquete é o cartão inteiro: as bolinhas e as versões ficam no vazio dela, fora do texto
      const letras = [];
      const nos = document.createTreeWalker(b, NodeFilter.SHOW_TEXT);
      while (b.matches('.pauta-claquete-botao') && nos.nextNode()) {
        const texto = document.createRange();
        texto.selectNodeContents(nos.currentNode);
        letras.push(...texto.getClientRects());
      }
      const borda = [];
      for (const c of letras.length ? letras : [b.getBoundingClientRect()]) {
        for (let x = c.left + 1; x < c.right; x += 2) borda.push([x, c.top + 1], [x, c.bottom - 1]);
        for (let y = c.top + 1; y < c.bottom; y += 2) borda.push([c.left + 1, y], [c.right - 1, y]);
      }
      for (const ponto of borda) {
        const e = document.elementFromPoint(...ponto)?.closest('button, a[href], label, input');
        if (e && e !== b && !e.contains(b) && !b.contains(e)) fora.push(`"${b.getAttribute('aria-label') ?? b.textContent}" sob "${e.getAttribute('aria-label') ?? e.textContent}"`);
      }
    }
    return [...new Set(fora)];
  });
  assert.deepEqual(cobertos, [], `${onde}: nenhuma área por cima do vizinho`);
}

/** O x de `medir` antes do clique em `botao`, assim que ele muda e no fim. Com os tokens de duração em 3 s, a máquina lenta
    não perde o meio do movimento. */
const deslize = (p, botao, medir) =>
  p.evaluate(async ([botao, medir]) => {
    const quadro = () => new Promise((ok) => requestAnimationFrame(ok));
    const x = () => document.querySelector(medir).getBoundingClientRect().left;
    for (const t of ['--rapido', '--medio']) document.documentElement.style.setProperty(t, '3s');
    await quadro();
    const antes = x();
    document.querySelector(botao).click();
    for (let i = 0; i < 60 && Math.abs(x() - antes) < 1; i++) await quadro();
    const meio = x();
    for (const a of document.getAnimations()) if (Number.isFinite(a.effect.getComputedTiming().endTime)) a.finish();
    await new Promise((ok) => setTimeout(ok, 400));
    const fim = x();
    for (const t of ['--rapido', '--medio']) document.documentElement.style.removeProperty(t);
    await quadro();
    return { antes, meio, fim };
  }, [botao, medir]);

/** No meio do movimento, `medir` está entre o lugar de antes e o do fim. */
async function desliza(p, onde, botao, medir) {
  const { antes, meio, fim } = await deslize(p, botao, medir);
  assert.ok(Math.abs(fim - antes) > 5, `${onde}: muda de lugar (${antes} para ${fim})`);
  assert.ok(Math.min(Math.abs(meio - antes), Math.abs(meio - fim)) > 0.3 && (meio - antes) * (meio - fim) < 0, `${onde}: desliza, não salta (${antes}, ${meio}, ${fim})`);
}

/** Os campos de texto do card: o nome, o que abre e o campo. */
const CAMPOS_DO_CARD = [
  ['a descrição', '.cu-mais-descricao button', '.cu-descricao-texto[contenteditable="true"]'],
  ['o título', 'button.cu-titulo', '.cu-titulo-campo'],
  ['o texto da arte', '.pa-arte button.txt', '.pa-arte-campo'],
  ['a arte nova', '.pa-nova-arte:not(.cu-nova-alteracao)', '.pa-nova-arte-campo input'],
  ['a alteração nova', '.cu-nova-alteracao', '.pa-nova-arte-campo input'],
  ['a nota', '.cu-nota', '.nota-da-alteracao textarea'],
  ['o caminho', '.cu-secao[data-secao="caminhos"] .cdc-acao[aria-label^="Editar"]', '.cdc-editando [role="combobox"]'],
];

async function naDemonstracao(b) {
  const demo = require('./demonstracao.e2e.cjs');
  const servidor = await demo.subirADemonstracao();
  const vite = await demo.subirOVite(servidor.porta);
  const na = async (quem, hash, espera, opcoes, fazer) => {
    const { ctx, p } = await demo.abrir(b, vite.url, hash, `${quem}@exemplo.com`, opcoes);
    await p.locator(espera).first().waitFor();
    await p.waitForTimeout(600);
    await fazer(p);
    await ctx.close();
  };
  const estilo = (p, nome) => p.evaluate((e) => (e ? document.documentElement.setAttribute('data-estilo', e) : document.documentElement.removeAttribute('data-estilo')), nome).then(() => p.waitForTimeout(350));
  try {
    for (const [width, height] of [[390, 844], [820, 1180]]) {
      const toque = { viewport: { width, height }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' };
      await na('teo.arantes', '#/designer/producoes', '.prod-claquete', toque, async (p) => {
        await p.locator('.prod-claquete', { hasText: 'ARENA TOTAL' }).first().click();
        await abrirACabeca(p, p.locator('.card-aberto'));
        await p.locator('.card-aberto .campanha-tirar').waitFor();
        await alvosDeToque(p, `card aberto, ${width}`, '.card-aberto .cu-cabeca', [
          ['.campanha-abrir', 'o nome da campanha'], ['.campanha-tirar', 'o × da campanha'], ['.falta-revisar', 'o "falta revisar"'], ['.cu-mais', 'o "+"'], ['.cu-pessoa', 'a pessoa'], ['.cu-cab-botoes > button', 'o botão do topo'],
        ]);
        // no celular, a linha do Status tem 33 px entre o alto do card e o "falta revisar"
        const etapa = await areaDeToque(p.locator('.card-aberto .cu-status'));
        assert.ok(etapa.w >= 43.5 && etapa.h >= (width === 390 ? 32.5 : 43.5), `card aberto, ${width}: a etapa tem ${etapa.w} x ${etapa.h}`);
        const [status, falta] = await p.locator('.card-aberto :is(.cu-status, .falta-revisar)').evaluateAll(linhaDoTexto);
        if (width === 390) assert.ok(falta.y - status.y < 24, `card aberto, 390: o "falta revisar" ${falta.y - status.y} px abaixo do Status`);
        else {
          assert.ok(Math.abs(falta.y - status.y) < 1.5, `card aberto, ${width}: o Status e o "falta revisar" na mesma linha (${status.y}, ${falta.y})`);
          const [redator, revisao] = await p.locator('.card-aberto .cu-texto-pe :is(.cu-texto-quem, .cu-texto-revisao)').evaluateAll(linhaDoTexto);
          assert.ok(Math.abs(redator.y - revisao.y) < 1.5, `card aberto, ${width}: o redator e o "abrir a revisão" na mesma linha (${redator.y}, ${revisao.y})`);
        }
        await alvosDeToque(p, `card aberto, ${width}`, '.card-aberto', [['.pa-arte button.b', 'a bolinha da arte']], false);
        await alvosDeToque(p, `caminhos do card, ${width}`, '.card-aberto .cu-secao[data-secao="caminhos"]', [['.cdc-acoes .cdc-acao', 'o botão do caminho']]);
        await alvosDeToque(p, `artes do card, ${width}`, '.card-aberto .pa-artes', [['.lapis-da-arte', 'o lápis da arte'], ['.cx.com-nivel', 'a complexidade'], ['.cu-nota', 'a nota']]);
      });
      await na('paula.viana', '#/pauta', '.pauta-turno-editor', toque, async (p) => {
        // entre a pessoa e a claquete cabem 28 px: a área do aviso ocupa esse vão, sem cobrir nenhuma das duas
        await alvosDeToque(p, `Pauta, ${width}`, '.pauta-turno-editor:has(.pauta-aviso-botao)', []);
        for (const aviso of await p.locator('.pauta-aviso-botao').all()) {
          const a = await areaDeToque(aviso);
          assert.ok(a.w >= 43.5 && a.h >= 27.5, `Pauta, ${width}: o aviso tem ${a.w} x ${a.h}`);
        }
        const linhas = await p.locator('.versoes-da-claquete:has(> button), .pauta-turno-editor-meta:has(.pauta-aviso-botao)').evaluateAll((l) => l.map((e) => e.offsetHeight));
        assert.ok(linhas.every((h) => h <= 26), `Pauta, ${width}: a área do toque não abre vão nas linhas (${linhas})`);
        await alvosDeToque(p, `Pauta, ${width}`, '.pauta-turno-editor:has(button.versao-da-claquete)', [['button.versao-da-claquete', 'a versão']]);
      });
      if (width === 820)
        await na('paula.viana', '#/pauta', '.pauta-turno-editor', toque, async (p) => {
          const porCima = await p.locator('.pauta-claquete-botao').first().evaluate(async (b) => {
            scrollBy(0, b.getBoundingClientRect().top - 10);
            await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
            const c = b.firstElementChild.getBoundingClientRect();
            return { y: c.y, claquete: !!document.elementFromPoint(c.x + 20, c.y + c.height / 2)?.closest('.pauta-item') };
          });
          assert.ok(porCima.y < 40 && !porCima.claquete, `Pauta, 820: a claquete rola por baixo do cabeçalho do dia (${JSON.stringify(porCima)})`);
        });
      await na('teo.arantes', '#/designer', '.ficha', toque, async (p) => {
        await p.locator('.ficha-claquete', { hasText: 'ARENA TOTAL' }).first().click();
        await p.locator('.artes-da-revisao button.b').first().waitFor();
        await p.waitForTimeout(600);
        await alvosDeToque(p, `revisão, ${width}`, '.artes-da-revisao', [['.pa-arte button.b', 'a bolinha da arte']], false);
        await alvosDeToque(p, `revisão, ${width}`, '.artes-da-revisao', [['.cu-nota', 'a nota'], ['.prod-grupo-chev', 'a seta de recolher']]);
        const incluir = await p.locator('.artes-da-revisao .botao-de-incluir').evaluateAll(textosNaEsquerda);
        assert.ok(incluir.every((x) => Math.abs(x - incluir[0]) < 0.5), `revisão, ${width}: o "+ arte" e o "+ alteração" na mesma coluna (${incluir})`);
        // o cartão da revisão acaba 10 px à direita do lápis: no tablet, 42 px de largura
        for (const lapis of await p.locator('.artes-da-revisao .lapis-da-arte').all()) {
          const a = await areaDeToque(lapis);
          assert.ok(a.w >= 41.5 && a.h >= 43.5, `revisão, ${width}: o lápis da arte tem ${a.w} x ${a.h}`);
        }
      });
      await na('teo.arantes', '#/designer/producoes', '.perfil-botao', toque, async (p) => {
        await p.locator('.perfil-botao').click();
        await alvosDeToque(p, `Tema, ${width}`, '.perfil-painel', [['.segmento button', 'a opção do Tema']]);
      });
    }
    // no celular, a Configuração só se lê
    const tablet = { viewport: { width: 820, height: 1180 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' };
    await na('bento.aguiar', '#/configuracao/edicao', '.cfg-etiqueta-tom', tablet, async (p) => {
      await alvosDeToque(p, 'Etiquetas, 820', '.cfg-etiquetas', [['.cfg-etiqueta-tom', 'o tom']]);
      await alvosDeToque(p, 'Configuração, 820', '.cfg-casca', [['.cfg-ajuda > button', 'o "?"'], ['.prod-grupo-chev', 'a seta de recolher'], ['.cfg-coluna-recolher', 'o recolher da coluna']]);
      await p.locator('.perfil-botao').click();
      await p.locator('.perfil-link').first().waitFor();
      await alvosDeToque(p, 'menu do perfil, 820', '.perfil-painel', [['.perfil-link', 'a linha']]);
    });
    await na('bento.aguiar', '#/configuracao/design', '.cfg-dia-do-padrao', tablet, (p) => alvosDeToque(p, 'Escala do design, 820', '.cfg-tabela-padrao', [['.cfg-dia-do-padrao', 'o dia']]).then(async () => {
      // a linha de um turno só não abre para 44 px de altura: o dia responde na linha inteira, de 30
      for (const dia of await p.locator('.cfg-arte-celula > button').all()) {
        const a = await areaDeToque(dia);
        assert.ok(a.w >= 43.5 && a.h >= 29.5, `o dia da escala tem ${a.w} x ${a.h}`);
      }
    }));
    await na('bento.aguiar', '#/configuracao/pessoas', '.cfg-marca', tablet, (p) => alvosDeToque(p, 'Pessoas, 820', '.cfg-tabela-acesso', [['.cfg-marca-area', 'a caixinha']]));
    ok('10. no toque, os alvos miúdos têm 44 px e nenhum cobre o vizinho');

    // o "Todos" não tem o ×: quem abre lugar para ele é o filtro ligado, e o vizinho da direita desliza
    const [filtro, vizinho] = [2, 3].map((n) => `.cfg-filtros .cfg-filtro:nth-of-type(${n})`);
    await na('bento.aguiar', '#/configuracao/pessoas', '.cfg-filtro', {}, async (p) => {
      for (const vez of ['ligar', 'desligar']) await desliza(p, `ao ${vez} um filtro, o vizinho`, filtro, vizinho);
    });
    const mapa = ['button[aria-label$="o minimapa"]', '.folha-escrita'];
    await na('caio.tavares', '#/roteiros/demo-casa-do-lago', '.minimapa-trilho', {}, async (p) => {
      for (const vez of ['esconder', 'mostrar']) await desliza(p, `ao ${vez} o minimapa, a folha`, ...mapa);
    });
    await na('caio.tavares', '#/roteiros/demo-casa-do-lago', '.minimapa-trilho', { reducedMotion: 'reduce' }, async (p) => {
      const { meio, fim } = await deslize(p, ...mapa);
      assert.equal(meio, fim, 'com o movimento reduzido, a folha troca direto');
    });
    ok('10. o filtro e o minimapa deslizam; com o movimento reduzido, trocam direto');

    const celular = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, colorScheme: 'light' };
    await na('caio.tavares', '#/roteiros/novo', '.claquete', celular, async (p) => {
      for (const e of [null, 'gradientes', 'careta', 'retro', 'cyber']) {
        await estilo(p, e);
        for (const rotulo of await p.locator('.claquete .campo-c > small').all()) {
          await rotulo.evaluate((x) => x.scrollIntoView({ block: 'center' }));
          const { contraste: c } = await contrasteNoPixel(p, rotulo);
          assert.ok(c >= 4.5, `${e ?? 'classico'}: o rótulo "${await rotulo.textContent()}" da claquete tem ${c}`);
        }
        const cortados = await p.locator('.claquete .claquete-campos *').evaluateAll((els) => els.filter((x) => getComputedStyle(x).textOverflow === 'ellipsis' && x.scrollWidth > x.clientWidth + 1).map((x) => x.textContent));
        assert.deepEqual(cortados, [], `${e ?? 'classico'}: nenhum valor da claquete cortado`);
      }
    });
    ok('10. nos outros estilos, a claquete do Novo roteiro inteira e legível');
    for (const tela of [{ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }, tablet, { viewport: { width: 1440, height: 900 } }])
      await na('bento.aguiar', '#/configuracao/edicao', '.perfil-botao', tela, async (p) => {
        await p.locator('.perfil-botao').click();
        await p.waitForTimeout(500);
        const [linha, ...pe] = await p.locator('.perfil-link:not(li:not(:first-child) *), .menu-perfil-pe .demo-recomecar > button, .menu-perfil-pe .perfil-sair').evaluateAll(textosNaEsquerda);
        assert.ok(pe.length === 2 && pe.every((x) => Math.abs(x - linha) < 0.5), `menu do perfil, ${tela.viewport.width}: o Recomeçar e o Sair na coluna do texto das linhas (${linha}, ${pe})`);
        await p.locator('.menu-perfil-pe [data-demo="recomecar"]').click();
        const confirmar = p.locator('.menu-perfil-pe [data-demo="confirmar"]');
        await confirmar.waitFor();
        await p.waitForTimeout(500);
        const colunas = await p.locator('.menu-perfil-pe .demo-recomecar-confirmar :is(.demo-recomecar-estado, .botao)').evaluateAll((l) => l.map((e) => e.getBoundingClientRect()).map((c) => ({ x: c.x, fim: c.right })));
        assert.ok(colunas.length === 3 && Math.abs(colunas[0].x - linha) < 0.5 && Math.abs(colunas[1].x - linha) < 0.5, `menu do perfil, ${tela.viewport.width}: a confirmação do Recomeçar na coluna do texto (${linha}, ${colunas.map((c) => c.x)})`);
        const direita = await p.locator('.perfil-painel').evaluate((e) => e.getBoundingClientRect().right);
        assert.ok(colunas.every((c) => c.fim < direita), `menu do perfil, ${tela.viewport.width}: a confirmação não vaza (${direita}, ${colunas.map((c) => c.fim)})`);
      });
    ok('10. o pé do menu do perfil na coluna do texto das linhas com ícone');
    await na('teo.arantes', '#/designer/producoes', '.prod-claquete', { viewport: { width: 1440, height: 900 } }, async (p) => {
      await p.locator('.prod-claquete', { hasText: 'ARENA TOTAL' }).first().click();
      const mais = p.locator('.card-aberto .cu-mais-acoes');
      for (const aberto of [1, 0, 1, 0]) {
        await mais.click();
        await p.waitForTimeout(300);
        assert.equal(await p.locator('[role="menu"]').count(), aberto, `o clique no "···" ${aberto ? 'abre' : 'fecha'} o menu`);
      }
      // o Esc que só cancela o acento em composição não fecha a busca nem o balão
      const compondo = (key = 'Escape') => p.evaluate((key) => document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, isComposing: true })), key);
      for (const [abre, aberto] of [['.campanhas-do-card > .cu-mais', '.pa-menu-campanha input'], ['.cu-pessoas > .cu-mais', '.cfg-escolher:not([inert])']]) {
        await p.locator(`.card-aberto ${abre}`).first().click();
        await p.locator(aberto).waitFor();
        await compondo();
        await p.waitForTimeout(300);
        assert.equal(await p.locator(aberto).count(), 1, `o Esc de um acento não fecha ${aberto}`);
        await p.keyboard.press('Escape');
        await p.locator(aberto).waitFor({ state: 'detached' });
      }
      // nem fecha o campo de texto do card, que perderia o que foi escrito
      const card = p.locator('.card-aberto');
      for (const [nome, abre, campo] of CAMPOS_DO_CARD) {
        await card.locator(abre).first().click();
        const escrito = card.locator(campo).first();
        await escrito.waitFor();
        await escrito.click();
        await p.keyboard.press('ControlOrMeta+a');
        await p.keyboard.type('TEXTO FICTICIO');
        const texto = () => escrito.evaluate((e) => e.value ?? e.textContent);
        const antes = await texto();
        assert.match(antes, /texto ficticio/i, `${nome}: o texto escrito`);
        await compondo();
        await p.waitForTimeout(300);
        assert.equal(await escrito.count(), 1, `${nome}: o Esc de um acento não fecha o campo`);
        assert.equal(await texto(), antes, `${nome}: o Esc de um acento deixa o texto`);
        await compondo('Enter');
        await p.waitForTimeout(300);
        assert.equal(await escrito.evaluate((e) => e === document.activeElement).catch(() => false), true, `${nome}: o Enter de um acento não sai do campo`);
        assert.equal(await texto(), antes, `${nome}: o Enter de um acento deixa o texto`);
        if (nome === 'a descrição') {
          await p.keyboard.press('ControlOrMeta+a');
          await p.keyboard.press('Delete');
          await escrito.evaluate((e) => e.blur());
        } else await p.keyboard.press('Escape');
        await p.waitForTimeout(400);
        assert.equal(await card.count(), 1, `${nome}: o card continua aberto`);
      }
      // no teclado do Android, o Enter chega com a palavra ainda em composição e o código 13: guarda, com ela junto
      const teclado = await p.context().newCDPSession(p);
      for (const [nome, abre, campo, guardado, escrito] of [
        ['o título', 'button.cu-titulo', '.cu-titulo-campo', 'button.cu-titulo', 'ARENA TOTAL FICTICIA'],
        ['a nota', '.cu-nota', '.nota-da-alteracao textarea', '.cu-secao', 'NOTA FICTICIA'],
        ['a conversa', '.cu-conversa:not(.aberta)', '.conversa-pe textarea', '.conversa-lista', 'MENSAGEM FICTICIA'],
        ['o caminho', '.cu-secao[data-secao="caminhos"] .cdc-acao[aria-label^="Editar"]', '.cdc-editando [role="combobox"]', '.cu-secao[data-secao="caminhos"]', 'PASTA\\FICTICIA'],
      ]) {
        await card.locator(abre).first().click();
        await p.locator(campo).first().click();
        await p.keyboard.press('ControlOrMeta+a');
        await p.keyboard.type(escrito.slice(0, -5));
        const fim = escrito.slice(-5);
        await teclado.send('Input.imeSetComposition', { text: fim, selectionStart: fim.length, selectionEnd: fim.length });
        await p.keyboard.press('Enter');
        const guardou = await p.locator(guardado).filter({ hasText: escrito }).first().waitFor({ timeout: 10000 }).then(() => true, () => false);
        assert.ok(guardou, `${nome}: o Enter do Android guarda, com a palavra em composição`);
      }
    });
    ok('10. no card, o "···" fecha o menu dele e o Esc de um acento não fecha nada');
    await na('teo.arantes', '#/designer', '.ficha', { viewport: { width: 1440, height: 900 } }, async (p) => {
      await p.locator('.ficha-claquete', { hasText: 'ARENA TOTAL' }).first().click();
      await p.locator('.lado .claquete').waitFor();
      await estilo(p, 'retro');
      const { folga, contorno } = await p.locator('.lado .claquete').evaluate((c) => {
        const [a, l] = [c.getBoundingClientRect(), c.closest('.lado').getBoundingClientRect()];
        return { folga: Math.min(a.left - l.left, a.top - l.top), contorno: Math.max(...[...getComputedStyle(c).boxShadow.matchAll(/(-?\d+)px (-?\d+)px 0px 0px/g)].map((m) => Math.max(-m[1], -m[2]))) };
      });
      assert.ok(contorno > 0 && folga >= contorno, `no Retrô, o contorno da claquete tem ${contorno} px e a coluna deixa ${folga}`);
    });
    ok('10. no Retrô, o contorno da claquete da revisão aparece inteiro');
  } finally {
    await vite.descer();
    await servidor.descer();
  }
}

/**
 * #267: a régua de uma seção que rola não aparece logo acima da linha do pé (a menos de 24 px), em nenhum ponto da
 * rolagem: ou quem rola acaba antes, ou a faixa do papel do pé a cobre.
 */
async function umaLinhaAcimaDoPe(p, modal, onde) {
  assert.ok(await modal.locator('.cu-pe button.entregar').isVisible(), `${onde}: o Entregar à vista no pé`);
  const achados = await p.evaluate(async () => {
    const card = document.querySelector('section.card-aberto');
    // a faixa do pé não pega o clique (pointer-events: none): só para a conta, ela passa a pegar
    const teste = document.createElement('style');
    teste.textContent = '.card-aberto .cu-pe::before { pointer-events: auto !important; }';
    document.head.append(teste);
    const rolam = [...card.querySelectorAll('*')].filter((e) => e.scrollHeight > e.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(e).overflowY));
    const vistas = new Set();
    const quadro = () => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
    for (const r of rolam) {
      for (let y = 0; y <= r.scrollHeight - r.clientHeight + 5; y += 6) {
        r.scrollTop = y;
        await quadro();
        const pe = card.querySelector('.cu-pe').getBoundingClientRect().top;
        for (const sec of r.querySelectorAll('.cu-secao')) {
          if (parseFloat(getComputedStyle(sec).borderTopWidth) === 0) continue;
          const c = sec.getBoundingClientRect();
          if (c.top <= pe - 24 || c.top >= pe || c.top >= r.getBoundingClientRect().bottom - 0.5) continue;
          if (!document.elementFromPoint(c.left + c.width / 2, c.top + 0.5)?.closest('.cu-pe')) vistas.add(`${sec.dataset.secao} a ${Math.round(pe - c.top)} px`);
        }
      }
      r.scrollTop = 0;
    }
    // a linha do próprio pé fica à vista (a faixa não a cobre)
    const rodape = card.querySelector('.cu-pe');
    const f = rodape.getBoundingClientRect();
    teste.textContent = '.card-aberto .cu-pe::before { pointer-events: auto !important; }';
    document.head.append(teste);
    const linha = document.elementFromPoint(f.left + f.width / 2, f.top + 0.5) === rodape && parseFloat(getComputedStyle(rodape).borderTopWidth) > 0;
    const faixa = getComputedStyle(rodape, '::before');
    const coberta = faixa.content !== 'none' && parseFloat(faixa.bottom) < rodape.clientHeight + 0.5;
    teste.remove();
    return { rolam: rolam.length, vistas: [...vistas], linha: linha && !coberta };
  });
  assert.ok(achados.rolam > 0, `${onde}: o card tem o que rolar`);
  if (process.env.CAPTURAS) {
    // a meio caminho, para olhar
    await p.evaluate(() => { for (const e of document.querySelectorAll('section.card-aberto :is(.cu-rola, .cu-lado-rola)')) e.scrollTop = (e.scrollHeight - e.clientHeight) / 2; });
    await p.waitForTimeout(400);
    await p.screenshot({ path: require('node:path').join(process.env.CAPTURAS, `pe-do-card-${onde}.png`) });
  }
  assert.deepEqual(achados.vistas, [], `${onde}: uma linha só acima do pé`);
  assert.ok(achados.linha, `${onde}: a linha do pé à vista`);
}

(async () => {
  const { chromium } = require('playwright');
  const s = await montar();
  const b = await chromium.launch();
  try {
    /* ---------- 1. o topo: todos os nomes quando cabem (#305) ---------- */
    {
      const { ctx, p } = await abrir(b, s, LIA, { hash: '#/designer/producoes' });
      await p.locator('.prod-card').first().waitFor();
      await p.waitForTimeout(700);
      const rotulos = await p.locator('.caminhos-do-topo > a').evaluateAll((as) => as.map((a) => ({ nome: a.querySelector('.caminho-texto')?.textContent?.trim(), aberto: a.getAttribute('aria-current') === 'page', titulo: a.getAttribute('aria-label'), largura: a.querySelector('.caminho-nome').getBoundingClientRect().width, opacidade: getComputedStyle(a.querySelector('.caminho-nome')).opacity })));
      assert.ok(rotulos.length >= 4, 'os caminhos da designer');
      // a 1440 px, os nomes da designer cabem: todos à vista
      for (const r of rotulos) {
        assert.ok(r.largura > 20 && r.opacidade === '1', `o nome de ${r.nome} à vista (#305)`);
        assert.ok(r.titulo?.includes(r.nome), `${r.nome}: o nome no aria-label`);
      }
      const caixa = await p.locator('.barra-topo .perfil').boundingBox();
      assert.ok(caixa.x + caixa.width <= 1440, 'o perfil cabe na barra');
      ok(`1. no computador largo, os ${rotulos.length} caminhos com o nome à vista, porque cabem (${rotulos.map((r) => r.nome).join(', ')})`);
      await ctx.close();
      const cel = await abrir(b, s, LIA, { largura: 390, altura: 844, celular: true, hash: '#/designer/producoes' });
      // #269: no celular, só os caminhos que a designer usa (os outros ficam no computador)
      const tamanhos = await cel.p.locator('.caminhos-do-topo > a').evaluateAll((as) => as.map((a) => [a.getBoundingClientRect().width, a.getBoundingClientRect().height]).filter(([w]) => w > 0));
      assert.ok(tamanhos.length >= 3, 'os caminhos da designer no celular');
      for (const [w, h] of tamanhos) assert.ok(w >= 36 && h >= 44, `ícone do topo com ${w}×${h}`);
      assert.equal(await cel.p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true, 'sem rolar de lado');
      ok('1. no celular, os ícones do topo com 36×44');
      await cel.ctx.close();
    }

    /* ---------- 2. "meus cards" e o card do pedido ---------- */
    {
      const { ctx, p } = await abrir(b, s, LIA, { hash: '#/designer/producoes' });
      await p.locator('.prod-card').first().waitFor();
      const meus = meusCards(p);
      assert.ok(await p.locator('.prod-card', { hasText: 'Show da Noite' }).first().isVisible(), 'o card de outra pessoa à vista no começo');
      await meus.click();
      await p.locator('.prod-card', { hasText: 'Show da Noite' }).first().waitFor({ state: 'detached', timeout: 3000 });
      assert.ok(await p.locator('.prod-card', { hasText: 'Cozinha de Vó' }).first().isVisible(), 'o card dela à vista');
      ok('2. "meus cards" deixa só o card da Lia à vista');
      await meus.click();
      await p.locator('.prod-card', { hasText: 'Show da Noite' }).first().waitFor({ timeout: 3000 });
      ok('2. desligado, os outros cards voltam');
      // o atalho: o "?" abre o painel com a seção das Produções (9)
      await p.locator('body').click({ position: { x: 5, y: 600 } });
      await p.keyboard.press('?');
      await p.locator('.atalhos-cartao', { hasText: 'Produções' }).waitFor({ timeout: 2000 });
      await p.keyboard.press('Escape');
      ok('9. o "?" abre o painel de atalhos das Produções');
      // o pedido avulso nasce à vista
      await p.locator('button.quadro-pedir').first().click();
      await p.getByLabel('A claquete do pedido').click();
      const falta = p.locator('section.card-aberto .pedido-botoes .pedido-falta');
      await falta.waitFor();
      assert.equal(await p.locator('section.card-aberto .pedido-criar').getAttribute('aria-describedby'), 'pedido-falta');
      ok(`7. o motivo do "Criar card novo" cinza fica junto do botão ("${(await falta.textContent()).trim()}")`);
      await p.keyboard.type(`Vinheta Natal ${dm(5)} SP`);
      const praca = p.getByRole('radio', { name: 'SP' });
      if (await praca.count()) await praca.click();
      await p.locator('section.card-aberto').getByRole('button', { name: /^\+ (alteração|arte)$/ }).click();
      await p.keyboard.type('VINHETA');
      await p.keyboard.press('Enter');
      await p.locator('button.pedido-criar').click();
      await p.locator('section.card-aberto').waitFor({ state: 'detached', timeout: 5000 });
      await p.locator('.prod-card', { hasText: 'Vinheta Natal' }).waitFor({ timeout: 4000 });
      assert.ok(await p.locator('.prod-card', { hasText: 'Vinheta Natal' }).first().isVisible(), 'o card do pedido à vista');
      ok('2. o card do pedido avulso nasce à vista no quadro');
      await ctx.close();
    }

    /* ---------- 3, 4, 6 e 7: o card aberto ---------- */
    {
      const { ctx, p } = await abrir(b, s, LIA, { hash: '#/designer/producoes' });
      await p.locator('.prod-card').first().waitFor();
      await meusCards(p).click();
      const cartao = p.locator('.prod-card', { hasText: 'Cozinha de Vó' });
      await cartao.waitFor();
      await cartao.locator('.prod-claquete, b, strong').first().click();
      const modal = p.locator('section.card-aberto');
      await modal.waitFor();
      await p.waitForTimeout(500);
      // 4: o Tab fica preso no card aberto
      let fora = 0;
      for (let i = 0; i < 60; i++) {
        await p.keyboard.press('Tab');
        if (!(await dentroDoModal(p))) fora++;
      }
      for (let i = 0; i < 10; i++) {
        await p.keyboard.press('Shift+Tab');
        if (!(await dentroDoModal(p))) fora++;
      }
      assert.equal(fora, 0, 'nenhum Tab foi para a página de trás');
      ok('4. o Tab e o Shift+Tab ficam presos no card aberto (70 de 70)');
      // 6: sem a atração, o Output vazio (#294: nada montado pela metade), e o copiar travado, sem nada para copiar
      // (antes do #294, ele copiava o pedaço conhecido; #335: o e2e acompanha a regra nova); a atração sugerida se liga
      // com um clique e o caminho fica completo
      // S6: os campos vazios só aparecem pelo "digitar à mão"
      await modal.getByRole('button', { name: 'digitar à mão' }).click();
      const copiar = modal.locator('.cda-saida .cdc-acao[aria-label^="Copiar"]');
      assert.equal(await copiar.isDisabled(), true, 'sem a atração, o copiar do Output vazio fica travado');
      ok('6. sem a atração, o Output vazio, com o copiar travado (#294)');
      const sugerida = modal.locator('button.cu-sugerida');
      assert.equal((await sugerida.textContent()).trim(), 'Ligar Cozinha de Vó');
      await sugerida.click();
      await modal.locator('.cda-saida[data-completo]').waitFor({ timeout: 4000 });
      await modal.locator('.cda-saida .cdc-acao[aria-label^="Copiar o caminho"]').click();
      assert.match(await p.evaluate(() => navigator.clipboard.readText()), /OUTPUT\\COZINHA DE VO/);
      ok('6. a atração sugerida pela claquete se liga com um clique, e o caminho fica completo');
      // 3: o pé fixo, com o Entregar à vista (#382: entregar não pergunta mais, Entregue vale como pronto)
      const entregar = modal.locator('button.entregar');
      const pe = await modal.locator('.cu-pe').boundingBox();
      const painel = await modal.boundingBox();
      assert.ok(pe.y + pe.height <= painel.y + painel.height + 1 && pe.y >= painel.y, 'o pé à vista, dentro do card');
      const be = await entregar.boundingBox();
      assert.ok(be.y + be.height <= painel.y + painel.height, 'o Entregar à vista');
      ok('3. o pé fixo, com o Entregar à vista');
      // 7: a conversa abre com o foco no campo
      await modal.locator('button.cu-conversa').click();
      await p.getByPlaceholder(/Comentar/).waitFor();
      await p.waitForTimeout(300);
      assert.equal(await p.evaluate(() => document.activeElement?.tagName), 'TEXTAREA', 'o foco no Comentar');
      ok('7. a conversa abre com o foco no campo');
      await ctx.close();
    }

    /* ---------- 7: a Produtora da edição ---------- */
    {
      const { ctx, p } = await abrir(b, s, BIA);
      await p.waitForTimeout(800);
      assert.equal(await p.getByRole('button', { name: 'Agora não' }).count(), 0, 'sem o convite do tour');
      ok('7. a Produtora da edição não recebe o convite do tour da revisão');
      await p.goto(s.url + '#/designer/producoes');
      await p.locator('.prod-card').first().waitFor();
      assert.equal(await p.locator('.prod-sem-ligacao').count(), 0, 'sem o aviso de pegar card');
      ok('7. nem o aviso de como pegar um card');
      await ctx.close();
    }

    /* ---------- 4 e 7: a folha de escrita ---------- */
    {
      const { ctx, p } = await abrir(b, s, RITA, { hash: '#/redator' });
      await p.locator('.meus-roteiros').waitFor();
      const antes = await p.locator('.meus-roteiros .ficha').count();
      await p.getByRole('button', { name: 'Novo roteiro' }).click();
      await novoRoteiroNaEscrita(p);
      const texto = p.locator('.ProseMirror');
      await texto.waitFor();
      await texto.click();
      await p.keyboard.type('Hoje tem show.');
      await p.keyboard.press('Escape');
      await p.keyboard.press('Tab');
      assert.equal(await p.evaluate(() => !!document.activeElement?.closest('.ProseMirror')), false, 'o Tab saiu do texto');
      await texto.click();
      await p.keyboard.press('Escape');
      await p.keyboard.press('Shift+Tab');
      assert.equal(await p.evaluate(() => !!document.activeElement?.closest('.ProseMirror')), false, 'o Shift+Tab saiu do texto');
      ok('4. na folha, o Esc solta o texto e o Tab e o Shift+Tab saem dele');
      await ctx.close();
      // o em branco: começar e desistir não deixa item a mais
      const r = await abrir(b, s, RITA, { hash: '#/redator' });
      await r.p.locator('.meus-roteiros').waitFor();
      const comUm = await r.p.locator('.meus-roteiros .ficha').count();
      assert.equal(comUm, antes + 1, 'o escrito entrou');
      await r.ctx.close();
      const novo = await (await fetch(`${s.api}/roteiros-escritos`, { method: 'POST', headers: { 'cf-access-authenticated-user-email': RITA, 'content-type': 'application/json' }, body: JSON.stringify({ id: 'escrito-e2e-branco', titulo: '' }) })).json();
      assert.equal(novo.id, 'escrito-e2e-branco');
      const depois = await abrir(b, s, RITA, { hash: '#/redator' });
      await depois.p.locator('.meus-roteiros').waitFor();
      await depois.p.waitForTimeout(500);
      assert.equal(await depois.p.locator('.meus-roteiros .ficha').count(), comUm, 'o em branco não entra');
      ok('7. o "Novo roteiro" em branco não entra na lista');
      await depois.ctx.close();
    }

    /* ---------- 3, no celular (#267): o pé do card aberto, com o Entregar, com uma linha só acima dele ----------
       #437: desde o #382 o Entregar não confere mais as artes (Entregue vale como pronto): não há mais o aviso de arte
       faltando nem o "Entregar assim mesmo", que este passo esperava depois de clicar. O que o #267 pede continua
       valendo para o pé com o Entregar à vista, e o passo não clica mais (o clique entregaria o card). */
    {
      const { ctx, p } = await abrir(b, s, LIA, { largura: 390, altura: 844, celular: true, hash: '#/designer/producoes' });
      await p.locator('.prod-card').first().waitFor();
      // o "meus cards" fica lembrado da volta de antes: liga só se estiver desligado
      // (#521: no celular em pé, o filtro é o botão quadrado da faixa, com o nome no aria-label)
      const meus = meusCards(p);
      if ((await meus.getAttribute('aria-pressed')) !== 'true') await meus.click();
      const cartao = p.locator('.prod-card', { hasText: 'Cozinha de Vó' });
      await cartao.waitFor();
      await cartao.locator('.prod-claquete, b, strong').first().click();
      const modal = p.locator('section.card-aberto');
      await modal.waitFor();
      await p.waitForTimeout(500);
      await modal.locator('.cu-pe button.entregar').waitFor();
      assert.equal(await modal.getByRole('button', { name: 'Entregar assim mesmo' }).count(), 0, 'o Entregar não pede confirmação (#382)');
      if (process.env.CAPTURAS) await p.screenshot({ path: require('node:path').join(process.env.CAPTURAS, 'entregar-celular.png') });
      await umaLinhaAcimaDoPe(p, modal, 'celular');
      ok('3. no celular, uma linha só acima do pé com o Entregar, em todo ponto da rolagem');
      await ctx.close();
    }
    {
      // no computador, o mesmo card: as duas colunas acabam acima do pé, sem a régua de uma seção logo acima dele
      const { ctx, p } = await abrir(b, s, LIA, { hash: '#/designer/producoes' });
      await p.locator('.prod-card', { hasText: 'Cozinha de Vó' }).locator('.prod-claquete, b, strong').first().click();
      const modal = p.locator('section.card-aberto');
      await modal.locator('.cu-pe button.entregar').waitFor();
      await p.waitForTimeout(500);
      await umaLinhaAcimaDoPe(p, modal, 'computador');
      ok('3. no computador, uma linha só acima do pé, em todo ponto da rolagem');
      await ctx.close();
    }

    /* ---------- 8: a proteção de erro por tela ---------- */
    {
      const { ctx, p } = await abrir(b, s, LIA, { hash: '#/designer/producoes' });
      await p.locator('.prod-card').first().waitFor();
      // um dado torto na resposta das Produções: a claquete como objeto
      await p.route('**/api/producoes/por-praca', async (rota) => {
        const r = await rota.fetch();
        const corpo = await r.json();
        const cozinha = corpo.blocos.flatMap((x) => Object.values(x.colunas).flat()).find((c) => String(c.claquete).startsWith('Cozinha'));
        cozinha.claquete = { id: 'recX', title: 'torto' };
        await rota.fulfill({ response: r, json: corpo });
      });
      await p.reload();
      await p.locator('.protecao-da-tela').waitFor({ timeout: 8000 });
      assert.ok(await p.locator('.barra-topo .perfil').isVisible(), 'a barra do topo fica');
      await p.unroute('**/api/producoes/por-praca');
      await p.locator('.caminhos-do-topo a.topo-pauta').click();
      await p.locator('.pauta-cabeca').waitFor({ timeout: 6000 });
      ok('8. a tela que cai deixa a barra do topo, e as outras telas seguem');
      await ctx.close();
    }
    await naDemonstracao(b);
    console.log('ok');
  } finally {
    await b.close();
    await s.descer();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
