// Ponta a ponta do "ver como" no app inteiro (#404), rodado à parte do vitest: `npm run e2e:ver-como`.
//
// Sobe o servidor e o Vite como os outros e2e (banco temporário, nada sai para a rede), com o Teable e o Trello de
// mentira e pessoas fictícias. A Chefe é a Administradora (a chave-mestra); a Lia é Designer, o Edu é Editor e a Rita é
// Redatora, contas de verdade. Confere, no navegador:
// 1. para Designer, Editor e Redator, a Chefe vendo como o papel e a conta de verdade dele veem o mesmo em 4 telas: o
//    Hoje (os blocos), as Produções, os Roteiros e a Configuração (aberta ou recusada), com os caminhos do topo e o menu
//    do perfil (os links e o papel);
// 2. a escolha fica lembrada ao recarregar (cada tela abre por um endereço novo) e o seletor mostra o papel, marcado;
//    "Administrador" volta à visão de sempre e desmarca;
// 2c. com um papel escolhido, a preferência mudada (a visualização das Produções) vale só na tela: nada vai ao servidor
//    nem ao navegador; de volta a "Administrador" (ou ao recarregar), vale a de antes; sem papel, grava (#410);
// 3. os pedidos levam o papel visto, e o servidor recusa o que o papel não pode (a Configuração dos papéis) e recusa o
//    papel visto de quem não é Administrador.
//
// Nomes e e-mails fictícios. Precisa do Playwright com o Chromium, instalado globalmente:
// NODE_PATH=$(npm root -g) npm run e2e:ver-como
// Com CAPTURAS=pasta, grava as capturas (densidade 2): cada tela vista como cada papel, ao lado da conta de verdade.
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { subir } = require('./tour.e2e.cjs');
const RAIZ = join(__dirname, '..', '..');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:ver-como');
  process.exit(2);
}

const CAPTURAS = process.env.CAPTURAS || '';
const CHEFE = 'chefe.ficticia@exemplo.com';
const LIA = 'lia.moraes@exemplo.com';
const EDU = 'edu.paiva@exemplo.com';
const RITA = 'rita.souza@exemplo.com';

const DIA = 86_400_000;
const agora = Date.now();
const dm = (n) => new Date(agora + n * DIA).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit' });
const ha = (n) => new Date(agora - n * DIA).toISOString();
const card = (n) => `c0ffee${String(n).padStart(18, '0')}`;
const linha = (id, fields) => ({ id, fields: { status: '[]', designers: null, arquivado: false, entregue: false, praca: null, filme: null, ...fields } });

const ARTE = [
  linha('recA1', { card_ID: card(1), claquete: `Cozinha de Vó ${dm(0)} SP`, artes: 'HOJE | AMANHÃ', status: '["PRODUZINDO"]', designers: '["Lia Moraes"]', data_entrada: ha(2) }),
  linha('recA2', { card_ID: card(2), claquete: `Show da Noite ${dm(0)} SP`, artes: 'VINHETA', data_entrada: ha(1) }),
  linha('recA3', { card_ID: card(3), claquete: `Rio Verão ${dm(3)} SP`, artes: 'VINHETA', data_entrada: ha(0.2) }),
];
const DESIGNERS = [
  { id: 'recDesLia', fields: { designer: 'Lia Moraes', email: LIA, designer_ID: 'membroLia', status: 'ativo' } },
  { id: 'recDesChefe', fields: { designer: 'Chefe Fictícia', email: CHEFE, designer_ID: 'membroChefe', status: 'ativo' } },
];
const h = (email) => ({ 'cf-access-authenticated-user-email': email, 'content-type': 'application/json' });

async function montar() {
  const { TEABLE_FALSO, teableFalso } = await import(join(RAIZ, 'tests/fixtures/teable-falso.mjs'));
  const { comTabelas } = await import(join(RAIZ, 'servidor/tabelas-do-teable.mjs'));
  const { criarCadastros } = await import(join(RAIZ, 'servidor/cadastros.mjs'));
  const registros = { ARTE_producao: ARTE, designers: DESIGNERS, atracoes: [], EDICAO_producao: [], redatores: [], KEY_redatores: [], editores: [{ id: 'recEdEdu', fields: { editor: 'Edu Paiva', email: EDU } }], KEY_editores: [] }; // o Edu edita de verdade: tem o cadastro de editor (#630)
  const teable = teableFalso({ ARTE_producao: 'arte_e2e', designers: 'designers_e2e', atracoes: 'atracoes_e2e', EDICAO_producao: 'pauta_e2e', redatores: 'redatores_e2e', KEY_redatores: 'kred_e2e', editores: 'editores_e2e', KEY_editores: 'kedi_e2e' }, { registros });
  const PG = { TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso' };
  const buscar = async (u, init = {}) => {
    const metodo = init.method ?? 'GET';
    const caminho = new URL(u).pathname;
    if (metodo === 'GET' && /^\/1\/boards\/quadroV/.test(caminho)) return Response.json(caminho.endsWith('quadroV') ? { name: 'Quadro fictício' } : []);
    return Response.json(metodo === 'GET' ? [] : {});
  };
  const trello = { env: { ...PG, ...comTabelas({ ARTE_producao: 'arte_e2e' }), TRELLO_KEY: 'chave-falsa', TRELLO_TOKEN: 'token-falso', TRELLO_QUADRO: 'quadroV' }, consultar: teable.consultar, buscar };
  const envCad = { CADASTRO_ADMINS: CHEFE, ...TEABLE_FALSO, ...PG, TEABLE_REDATORES: 'tblFalso_bseFalso_redatores', TEABLE_KEY_REDATORES: 'tblFalso_bseFalso_KEY_redatores', TEABLE_EDITORES: 'tblFalso_bseFalso_editores', TEABLE_KEY_EDITORES: 'tblFalso_bseFalso_KEY_editores', TEABLE_CADASTRO: 'tblFalso_bseFalso_atracoes' };
  const s = await subir({ agendar: () => ({ unref() {} }), teable, pg: teable.abrirPg, trello, cadastros: criarCadastros(envCad, { buscar: teable }), env: { ...envCad, TRELLO_LISTA_SP: 'entradaSP', TRELLO_SAIDA_SP: 'saidaSP', TRELLO_QUADRO: 'quadroV', PAPEL_DE_QUEM_CHEGA_NO_E2E: 'convidado' } });
  await s.app.pessoasProntas;
  const como = (email) => (caminho, init = {}) => fetch(`${s.api}${caminho}`, { ...init, headers: { ...h(email), ...init.headers } });
  for (const e of [CHEFE, LIA, EDU, RITA]) {
    await como(e)('/eu');
    await como(e)('/eu/tour', { method: 'POST' });
  }
  for (const [email, nome, papel] of [[LIA, 'Lia Moraes', 'designer'], [EDU, 'Edu Paiva', 'editor'], [RITA, 'Rita Souza', 'redator']]) assert.equal((await como(CHEFE)('/configuracao/pessoas', { method: 'POST', body: JSON.stringify({ acao: 'papel', email, nome, papel }) })).status, 200, `o papel de ${nome}`);
  await s.app.releituraPronta;
  return { s, como };
}

async function contexto(b, s, email) {
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', colorScheme: 'light', extraHTTPHeaders: { 'cf-access-authenticated-user-email': email }, ...(CAPTURAS ? { deviceScaleFactor: 1 } : {}) });
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(email), url: s.url }]);
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  return { ctx, p, erros };
}
const ok = (t) => console.log(`  ✓ ${t}`);

/** As telas comparadas: o endereço (as Produções da edição para o Editor), o que esperar e o que conta como "o mesmo" em cada uma. */
const TELAS = [
  { id: 'hoje', hash: '#/', espera: '.hoje-arranjo', so: () => [...document.querySelector('.hoje-arranjo').children].map((c) => [...c.querySelectorAll('.hoje-grupo')].map((e) => e.dataset.bloco)) },
  { id: 'producoes', hash: (papel) => (papel === 'Editor' ? '#/editor/producoes' : '#/designer/producoes'), espera: '.prod-pagina', so: () => ({ cards: document.querySelectorAll('.prod-card').length, botoes: [...document.querySelectorAll('.prod-pagina button[aria-label]')].map((b) => b.getAttribute('aria-label')).filter((r) => !/\d/.test(r)).sort() }) },
  { id: 'roteiros', hash: '#/roteiros', espera: '.barra-topo', so: () => ({ abas: [...document.querySelectorAll('[class*="aba-"]')].map((a) => [...a.classList].find((c) => c.startsWith('aba-'))).sort(), botoes: [...document.querySelectorAll('main button')].map((b) => b.getAttribute('aria-label') || b.textContent.trim()).filter((t) => t && !/\d/.test(t)).sort() }) },
  { id: 'configuracao', hash: '#/configuracao', espera: '.barra-topo', so: () => ({ aberta: !!document.querySelector('.cfg-casca'), paginas: [...document.querySelectorAll('.cfg-pag')].map((b) => b.dataset.pagina) }) },
];

/** O que a pessoa vê numa tela: o endereço em que ficou, os caminhos do topo, o menu do perfil e o da tela. */
async function oQueVe(p, s, tela, papel) {
  // um carregamento novo a cada tela (o recarregar): a escolha do "ver como" tem de vir do que o navegador lembrou
  await p.goto('about:blank');
  await p.goto(`${s.url}${typeof tela.hash === 'function' ? tela.hash(papel) : tela.hash}`);
  await p.locator(tela.espera).first().waitFor({ timeout: 15000 });
  await p.waitForTimeout(1200);
  const caminhos = await p.locator('.caminhos-do-topo > a').evaluateAll((as) => as.filter((a) => getComputedStyle(a).display !== 'none').map((a) => a.getAttribute('aria-label')));
  await p.locator('.perfil-botao').click();
  await p.locator('.perfil-painel').waitFor();
  const perfil = await p.locator('.perfil-painel').evaluate((d) => ({ links: [...d.querySelectorAll('.perfil-link')].map((l) => l.textContent.trim()), papel: [...d.querySelectorAll('.perfil-areas span')].map((x) => x.textContent.trim()) }));
  await p.keyboard.press('Escape');
  await p.mouse.click(5, 880);
  return { hash: new URL(p.url()).hash || '#/', caminhos, perfil, tela: await p.evaluate(tela.so) };
}

async function rodar() {
  const { s, como } = await montar();
  const b = await chromium.launch();
  try {
    /* ---------- 1 e 2. cada papel: o "ver como" e a conta de verdade ---------- */
    for (const [papel, email] of [['Designer', LIA], ['Editor', EDU], ['Redator', RITA]]) {
      const chefe = await contexto(b, s, CHEFE);
      const deVerdade = await contexto(b, s, email);
      const cabecalhos = [];
      chefe.p.on('request', (r) => {
        const u = new URL(r.url());
        if (u.pathname.startsWith('/api/') && u.pathname !== '/api/eu') cabecalhos.push([u.pathname, r.headers()['x-ver-como'] ?? null]);
      });
      await chefe.p.goto(`${s.url}#/`);
      await chefe.p.locator('.hoje-arranjo').waitFor({ timeout: 15000 });
      await chefe.p.locator('.barra-topo .seletor-area').click();
      await chefe.p.locator('.areas-menu .area-item', { hasText: papel }).first().click();
      await chefe.p.locator('.areas-menu').waitFor({ state: 'detached' });
      for (const tela of TELAS) {
        cabecalhos.length = 0;
        const visto = await oQueVe(chefe.p, s, tela, papel);
        // a escolha ficou lembrada ao recarregar: o seletor mostra o papel, marcado
        assert.equal((await chefe.p.locator('.seletor-area-nome').innerText()).trim(), papel.toLowerCase(), `${papel} em ${tela.id}: o seletor mostra o papel`);
        assert.equal(await chefe.p.locator('.seletor-area.vendo-como').count(), 1, `${papel} em ${tela.id}: o seletor marcado`);
        assert.deepEqual(cabecalhos.filter(([, v]) => v !== papel.toLowerCase()), [], `${papel} em ${tela.id}: os pedidos levam o papel visto`);
        assert.ok(cabecalhos.length > 0);
        if (CAPTURAS) {
          mkdirSync(CAPTURAS, { recursive: true });
          await chefe.p.screenshot({ path: join(CAPTURAS, `ver-como-${papel.toLowerCase()}-${tela.id}.png`) });
        }
        const real = await oQueVe(deVerdade.p, s, tela, papel);
        if (CAPTURAS) await deVerdade.p.screenshot({ path: join(CAPTURAS, `de-verdade-${papel.toLowerCase()}-${tela.id}.png`) });
        assert.deepEqual(visto, real, `${papel} em ${tela.id}: o "ver como" mostra o mesmo que a conta de verdade`);
      }
      ok(`ver como ${papel}: o Hoje, as Produções, os Roteiros e a Configuração iguais aos da conta de verdade; a escolha lembrada ao recarregar`);
      assert.deepEqual(chefe.erros, []);
      assert.deepEqual(deVerdade.erros, []);
      await chefe.ctx.close();
      await deVerdade.ctx.close();
    }

    /* ---------- 2b. "Administrador" volta à visão de sempre ---------- */
    {
      const { ctx, p, erros } = await contexto(b, s, CHEFE);
      await p.goto(`${s.url}#/`);
      await p.locator('.hoje-arranjo').waitFor({ timeout: 15000 });
      await p.locator('.barra-topo .seletor-area').click();
      await p.locator('.areas-menu .area-item', { hasText: 'Designer' }).first().click();
      await p.locator('.areas-menu').waitFor({ state: 'detached' });
      const paginas = async () => {
        await p.goto('about:blank');
        await p.goto(`${s.url}#/configuracao`);
        await p.locator('.cfg-pag').first().waitFor({ timeout: 15000 });
        return p.locator('.cfg-pag').evaluateAll((ps) => ps.map((x) => x.dataset.pagina));
      };
      assert.ok(!(await paginas()).includes('pessoas'), 'vendo como Designer, sem as Pessoas e papéis');
      ok('vendo como Designer, a Configuração só com as páginas do Designer');
      await p.locator('.barra-topo .seletor-area').click();
      await p.locator('.areas-menu .area-item', { hasText: 'Administrador' }).first().click();
      await p.locator('.areas-menu').waitFor({ state: 'detached' });
      assert.equal(await p.locator('.seletor-area.vendo-como').count(), 0);
      assert.ok((await paginas()).includes('pessoas'), 'de volta, as Pessoas e papéis');
      assert.equal(await p.locator('.seletor-area.vendo-como').count(), 0, 'ao recarregar, continua desmarcado');
      ok('"Administrador" volta à visão de sempre (o seletor desmarcado, a Configuração abre), também ao recarregar');
      assert.deepEqual(erros, []);
      await ctx.close();
    }

    /* ---------- 2c. as preferências mudadas no "ver como" não ficam gravadas (#410) ---------- */
    {
      const { ctx, p, erros } = await contexto(b, s, CHEFE);
      const gravacoes = [];
      p.on('request', (r) => {
        if (new URL(r.url()).pathname === '/api/eu/preferencias' && r.method() === 'PUT') gravacoes.push(r.postData());
      });
      const visualizacao = () => p.locator('.prod-pagina [role="radio"][aria-checked="true"]', { hasText: /Lista|Kanban/ }).first().getAttribute('aria-label');
      const abrirProducoes = async () => {
        await p.goto('about:blank');
        await p.goto(`${s.url}#/designer/producoes`);
        await p.locator('.prod-pagina').waitFor({ timeout: 15000 });
        await p.waitForTimeout(800);
      };
      const escolher = async (papel) => {
        await p.locator('.barra-topo .seletor-area').click();
        await p.locator('.areas-menu .area-item', { hasText: papel }).first().click();
        await p.locator('.areas-menu').waitFor({ state: 'detached' });
      };
      await abrirProducoes();
      const antes = await visualizacao();
      await escolher('Designer');
      await abrirProducoes();
      const outra = antes === 'Lista' ? 'Kanban' : 'Lista';
      await p.getByRole('radio', { name: outra }).click();
      await p.waitForTimeout(600);
      assert.equal(await visualizacao(), outra, 'vendo como Designer, a troca vale na tela');
      if (CAPTURAS) await p.screenshot({ path: join(CAPTURAS, 'preferencia-no-ver-como.png') });
      assert.deepEqual(gravacoes, [], 'vendo como Designer, nada vai ao servidor');
      assert.equal(await p.evaluate(() => Object.keys(localStorage).filter((k) => k !== 'promeiro.verComo' && /preferen|visao|producoes/i.test(k)).length), 0, 'nem ao navegador');
      await abrirProducoes();
      assert.equal(await visualizacao(), antes, 'ao recarregar vendo como Designer, vale a gravada');
      await p.getByRole('radio', { name: outra }).click();
      await escolher('Administrador');
      await p.waitForTimeout(600);
      assert.equal(await visualizacao(), antes, 'de volta a "Administrador", vale a de antes');
      if (CAPTURAS) await p.screenshot({ path: join(CAPTURAS, 'preferencia-de-volta.png') });
      assert.deepEqual(gravacoes, []);
      await p.getByRole('radio', { name: outra }).click();
      await p.waitForTimeout(800);
      assert.equal(gravacoes.length, 1, 'sem papel escolhido, grava como sempre');
      ok('vendo como um papel, a preferência mudada vale só na tela: nada gravado; de volta (ou ao recarregar), a de antes; sem papel, grava');
      assert.deepEqual(erros, []);
      await ctx.close();
    }

    /* ---------- 3. o servidor confere ---------- */
    assert.equal((await como(CHEFE)('/configuracao/papeis', { headers: { 'x-ver-como': 'editor' } })).status, 403, 'vendo como Editor, os papéis recusam');
    assert.equal((await como(CHEFE)('/configuracao/papeis')).status, 200);
    for (const email of [LIA, EDU, RITA]) assert.equal((await como(email)('/producoes/campanhas', { headers: { 'x-ver-como': 'designer' } })).status, 403, `${email}: o servidor recusa o papel visto`);
    ok('o servidor recusa o que o papel visto não pode, e o papel visto de quem não é Administrador');
  } finally {
    await b.close();
    await s.descer();
  }
}

rodar().then(
  () => {
    console.log('ok: o "ver como" no app inteiro (#404)');
    process.exit(0);
  },
  (e) => {
    console.error(e);
    process.exit(1);
  },
);
