// Ponta a ponta da busca no topo (#209), rodado à parte do vitest: `npm run e2e:busca-no-topo`.
//
// A ronda pelas telas, no computador, no tablet (escuro) e no celular: a lupa fica na barra do topo do app, à esquerda do perfil, e no
// mesmo lugar (x e y, no máximo 1 px) na fila (com a Agenda), nas Produções, nas Campanhas e na página de uma
// campanha, nos Roteiros, na Pauta, no Montar a pauta, nos Cadastros e na Configuração (as Pessoas, o banco de
// atrações, a Edição, a Arte, a Correção de grafia e o Sistema). É o lugar único dessa conferência (#558): as outras
// baterias não chamam o `lugarDaLupa`. A tela sem busca (a fila vazia, os Filmes sem nenhum filme) não mostra a lupa,
// mas guarda o lugar dela. Em cada tela, o "/" abre a lupa do topo, o texto
// chega à tela (o resultado aparece nela, como antes) e o Esc limpa. No celular, a lupa aberta cobre a barra.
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
  { nome: 'filmes', hash: '#/filmes', pronta: '.filmes-inicio, .agenda-filmes, .filmes-dias', vazia: true },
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
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1 && document.querySelector('.barra-topo .perfil').getBoundingClientRect().right <= innerWidth), `${sufixo}, ${t.nome}: a lupa e o perfil dentro da tela, sem rolar para o lado`);
      await capturar(p, `${t.nome}-${sufixo}`);
      // o "/" abre a lupa do topo; o texto chega à tela (o campo da tela é o do topo) e o Esc limpa
      await p.locator('body').click({ position: { x: 2, y: 200 } }).catch(() => {});
      await p.keyboard.press('/');
      const campo = p.locator('.lupa-do-topo input');
      assert.ok(await campo.evaluate((c) => c === document.activeElement), `${sufixo}, ${t.nome}: o "/" abre a lupa do topo`);
      await p.keyboard.type(t.busca);
      assert.equal(await campo.inputValue(), t.busca, `${sufixo}, ${t.nome}: o texto fica no campo`);
      assert.ok(await p.locator('.lupa-do-topo .busca.lupa.aberta').count(), `${sufixo}, ${t.nome}: a lupa aberta`);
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
    // a janela apertada (601 a 640 px): os caminhos não cabem com o nome e rolam de lado, sem empurrar a lupa
    await ronda(navegador, s.url, campanha.id, { viewport: { width: 601, height: 900 }, colorScheme: 'light' }, 'apertado');
    // no Retrô a letra é mais larga: logo acima dos 790 px os caminhos também rolam, e o perfil fica na janela
    const tema = (estilo) => fetch(`${s.api}/eu/preferencias`, { method: 'PUT', headers: h, body: JSON.stringify({ 'tema.estilo': estilo }) });
    await tema('retro');
    await ronda(navegador, s.url, campanha.id, { viewport: { width: 791, height: 900 }, colorScheme: 'light' }, 'retro');
    await tema('classico');
    // a tela sem busca guarda o mesmo lugar
    assert.deepEqual(foraDoLugar({ fila: noComputador.fila, vazia: vazioNoComputador, agenda: agendaNoComputador }), [], 'computador: a fila vazia guarda o lugar da lupa');
    assert.deepEqual(foraDoLugar({ fila: noCelular.fila, vazia: vazioNoCelular, agenda: agendaNoCelular }), [], 'celular: a fila vazia guarda o lugar da lupa');
    await oResultadoNaTela(navegador, s.url);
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
