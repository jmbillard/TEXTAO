// Ponta a ponta dos temas visuais (#265), rodado à parte do vitest: `npm run e2e:temas`.
//
// Sobe o servidor e o Vite como os outros e2e (banco temporário, nada sai para a rede), com o Teable e o Trello de
// mentira e pessoas fictícias: a Lia (Designer), o Bruno (Editor) e a Rita (Redatora). Passa pelas 10 combinações (os
// 5 temas, Clássico, Gradientes, Careta, Retrô 8-bit e Cyberpunk, no claro e no escuro) nas telas principais: as
// Produções, o card aberto (nas visões da designer e do editor), a Fila, a Pauta, os Roteiros e a folha do roteiro, as
// Campanhas (a lista e a página) e o perfil. Em cada uma: a raiz com o tema (`data-estilo`, nenhum no Clássico), as
// conferências de coerência (nada de check verde, nenhum risco reto, nada de letra à mão nem texto inclinado, nenhuma
// barra de rolagem sobre canto arredondado, nada vaza da página) e, no Careta, nenhuma ilustração. No perfil, a escolha
// do tema é o SeletorComIcones (a opção não escolhida só com o ícone); a Lia escolhe um tema, recarrega a página e ele
// continua (a preferência dela no servidor), e o do Bruno continua o dele. Antes de cada combinação, o topo de 1800 a
// 900 px (#305), como designer e como administradora: todos os nomes quando cabem, só o do aberto quando não cabem,
// nenhum nome cortado e sem oscilar perto do limite.
//
// Nomes e e-mails fictícios. Precisa do Playwright com o Chromium, instalado globalmente:
// NODE_PATH=$(npm root -g) npm run e2e:temas
// Com CAPTURAS=pasta, grava as capturas (densidade 2) das Produções e do card aberto (designer e editor), no computador
// e no celular, em cada combinação. Com ANTES=1, só o Clássico e sem mexer no tema (as capturas de antes do #265, para
// comparar com as de depois). Com SO=retro,cyber, só esses temas.
//
// #554: além das telas, a volta tem o raio e o risco de cada estilo (o `raio-e-risco.cjs`, no mesmo contexto da
// combinação) e, no modo visual (`E2E_MODO=visual npm run e2e:temas`, ou com CAPTURAS), o Hoje de cada papel nas 10
// combinações (`hoje/estilos.cjs`). Com PARTE=topo,telas,raio,hoje (ou hoje-editor…), só essas partes.
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { subir } = require('./tour.e2e.cjs');
const { areaDeToque, contrasteNoFundo, escolherNoBalao, semCheckVerde, semUnha, letraAMao, riscosRetos, rolagemNosCantos, linhasDeBaseTortas, textoCortadoNosBotoes, textosInclinados, valorDoBalao, irAsPreferencias } = require('./coerencia.cjs');
const { visual } = require('./variantes.cjs');
const { PARTES: PARTES_DO_HOJE } = require('./hoje/partes.cjs');
const { orquestrar } = require('./orquestrador.cjs');
const RAIZ = join(__dirname, '..', '..');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:temas');
  process.exit(2);
}

const CHEFE = 'chefe.ficticia@exemplo.com';
const LIA = 'lia.moraes@exemplo.com';
const BRUNO = 'bruno.teixeira@exemplo.com';
const RITA = 'rita.sousa@exemplo.com';
const CAPTURAS = process.env.CAPTURAS || '';
const ANTES = !!process.env.ANTES;
const ESTILOS = ANTES ? ['classico'] : ['classico', 'gradientes', 'careta', 'retro', 'cyber'].filter((e) => !process.env.SO || process.env.SO.split(',').includes(e));
const MODOS = ['claro', 'escuro'];
const CHAVE = 'tema.estilo';
// #288, #305: com TOPO=pasta, as capturas do topo; com SO_TOPO=1, só a volta pelas larguras do topo
const TOPO = process.env.TOPO || '';
const SO_TOPO = !!process.env.SO_TOPO;
const ROTEIRO = 'temas-roteiro-1';

const DIA = 86_400_000;
const agora = Date.now();
const dm = (n) => new Date(agora + n * DIA).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit' });
const diaSP = (n) => new Date(agora + n * DIA).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
const ha = (n) => new Date(agora - n * DIA).toISOString();
const sp = (dia, h) => new Date(`${dia}T${h}:00-03:00`).toISOString();
const card = (n) => `c0ffee${String(n).padStart(18, '0')}`;
const linha = (id, fields) => ({ id, fields: { status: '[]', designers: null, arquivado: false, entregue: false, praca: null, filme: null, ...fields } });

const ARTE = [
  linha('recT1', { card_ID: card(1), claquete: `Show da Noite ${dm(1)} SP`, artes: 'HOJE | AMANHÃ | DOMINGO', data_entrada: ha(1) }),
  linha('recT2', { card_ID: card(2), claquete: `Festa na Praça ${dm(2)} SP`, artes: 'HOJE', prioridade: 'ALTA', data_entrada: ha(1) }),
  linha('recT3', { card_ID: card(3), claquete: `Cozinha de Vó ${dm(0)} SP`, artes: 'HOJE | AMANHÃ', status: '["PRODUZINDO"]', designers: '["Lia Moraes"]', data_entrada: ha(2) }),
  linha('recT4', { card_ID: card(4), claquete: `Novela Sinfonia ${dm(1)} (AH)`, status: '["PRODUZINDO","AGUARDANDO MATERIAL"]', designers: '["Dora Lima"]', artes: 'HOJE | AMANHÃ', data_entrada: ha(2) }),
  linha('recT5', { card_ID: card(5), claquete: `Jogo Final ${dm(-1)}`, status: '["FINALIZADO"]', designers: '["Dora Lima"]', entregue: true, data_entrada: ha(3), data_entrega: ha(1) }),
  linha('recT7', { card_ID: card(7), claquete: `Rio Verão ${dm(3)}`, artes: 'VINHETA', data_entrada: ha(0.5) }),
];
const DESIGNERS = [
  { id: 'recDesLia', fields: { designer: 'Lia Moraes', email: LIA, designer_ID: 'membroLia', status: 'ativo' } },
  { id: 'recDesDora', fields: { designer: 'Dora Lima', email: 'dora.lima@exemplo.com', designer_ID: 'membroDora', status: 'ativo' } },
];
const ATRACOES = [
  { id: 'recAtr1', fields: { atracao: 'Show da Noite', categoria: 'Variedades', output_win: '\\\\arte-ficticia\\PROMO\\OUTPUT\\SHOW DA NOITE' } },
  { id: 'recAtr2', fields: { atracao: 'Festa na Praça', categoria: 'Variedades', output_win: '\\\\arte-ficticia\\PROMO\\OUTPUT\\FESTA NA PRACA' } },
  { id: 'recAtr3', fields: { atracao: 'Cozinha de Vó', categoria: 'Variedades', output_win: '\\\\arte-ficticia\\PROMO\\OUTPUT\\COZINHA DE VO' } },
];
const PAUTA = [
  { id: 'recPautaT1', fields: { claquete: `Cozinha de Vó ${dm(0)} SP`, key: `COZINHA DE VÓ ${dm(0)} SP`, editor: { id: 'recBruno', title: 'Bruno Teixeira' }, data: sp(diaSP(0), '00:00'), expediente_inicio: sp(diaSP(0), '14:00'), expediente_fim: sp(diaSP(0), '22:00'), anotacao: null, alterado_em: ha(0.1) } },
  { id: 'recPautaT2', fields: { claquete: `Show da Noite ${dm(1)} SP`, key: `SHOW DA NOITE ${dm(1)} SP`, editor: { id: 'recBruno', title: 'Bruno Teixeira' }, data: sp(diaSP(0), '00:00'), expediente_inicio: sp(diaSP(0), '14:00'), expediente_fim: sp(diaSP(0), '22:00'), anotacao: null, alterado_em: ha(0.1) } },
];

const h = (email) => ({ 'cf-access-authenticated-user-email': email, 'content-type': 'application/json' });

/**
 * #499: a latência simulada das leituras de rede (o Teable, o Postgres dele, os cadastros e o Trello): o servidor de
 * mentira responde na hora, e a medida das telas (scripts/medir-telas.cjs, LATENCIA=ms) precisa do atraso de verdade
 * para mostrar o que espera a rede. Sem ela (0), nada muda.
 */
function comLatencia(teable, ms) {
  if (!ms) return teable;
  const atraso = () => new Promise((ok) => setTimeout(ok, ms));
  const lento = (f) => async (...a) => (await atraso(), f(...a));
  const consultar = lento(teable.consultar);
  return Object.assign(lento(teable), teable, { consultar, abrirPg: async () => ({ query: async (sql, params) => ({ rows: await consultar(sql, params) }), end: async () => {} }) });
}

async function montar({ latenciaMs = 0 } = {}) {
  const { TEABLE_FALSO, teableFalso: teableNaHora } = await import(join(RAIZ, 'tests/fixtures/teable-falso.mjs'));
  const teableFalso = (...a) => comLatencia(teableNaHora(...a), latenciaMs);
  const { comTabelas } = await import(join(RAIZ, 'servidor/tabelas-do-teable.mjs'));
  const { criarCadastros } = await import(join(RAIZ, 'servidor/cadastros.mjs'));
  const registros = { ARTE_producao: ARTE, designers: DESIGNERS, atracoes: ATRACOES, EDICAO_producao: PAUTA, redatores: [{ id: 'recRedRita', fields: { redator: 'Rita Sousa', email: RITA } }], KEY_redatores: [], editores: [{ id: 'recEdBruno', fields: { editor: 'Bruno Teixeira', email: BRUNO } }], KEY_editores: [] };
  const teable = teableFalso({ ARTE_producao: 'arte_e2e', designers: 'designers_e2e', atracoes: 'atracoes_e2e', EDICAO_producao: 'pauta_e2e', redatores: 'redatores_e2e', KEY_redatores: 'kred_e2e', editores: 'editores_e2e', KEY_editores: 'kedi_e2e' }, { registros });
  const PG = { TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso' };
  const checklists = new Map();
  let nItem = 0;
  const itensDe = (id) => {
    if (!checklists.has(id)) checklists.set(id, String(ARTE.find((l) => l.fields.card_ID === id)?.fields.artes ?? '').split('|').map((a) => a.trim()).filter(Boolean).map((name, i) => ({ id: `item${++nItem}`, name, state: i === 0 ? 'complete' : 'incomplete' })));
    return checklists.get(id);
  };
  // o Trello de mentira: só responde, nada sai para a rede
  const buscar = async (u, init = {}) => {
    if (latenciaMs) await new Promise((ok) => setTimeout(ok, latenciaMs));
    const metodo = init.method ?? 'GET';
    const caminho = new URL(u).pathname;
    const doCheck = /^\/1\/cards\/([^/]+)\/checklists$/.exec(caminho);
    if (doCheck && metodo === 'GET') return Response.json([{ id: `lista-${doCheck[1]}`, name: 'ARTES PRODUZIDAS', checkItems: itensDe(doCheck[1]) }]);
    // #297: abrir o card lê o card com o checklist numa leitura só (e vê se ele ainda está no Trello)
    const doCardSo = /^\/1\/cards\/([0-9a-f]{24})$/.exec(caminho);
    if (doCardSo && metodo === 'GET') return Response.json({ id: doCardSo[1], closed: false, checklists: [{ id: `lista-${doCardSo[1]}`, name: 'ARTES PRODUZIDAS', checkItems: itensDe(doCardSo[1]) }] });
    if (metodo === 'GET' && /^\/1\/boards\/quadroT/.test(caminho)) return Response.json(caminho.endsWith('quadroT') ? { name: 'Quadro fictício' } : []);
    return Response.json(metodo === 'GET' ? [] : {});
  };
  const listas = { TRELLO_LISTA_SP: 'entradaSP', TRELLO_SAIDA_SP: 'saidaSP', TRELLO_LISTA_G5: 'entradaG5', TRELLO_SAIDA_G5: 'saidaG5', TRELLO_LISTA_RJ: 'entradaRJ', TRELLO_SAIDA_RJ: 'saidaRJ' };
  const trello = { env: { ...PG, ...comTabelas({ ARTE_producao: 'arte_e2e' }), TRELLO_KEY: 'chave-falsa', TRELLO_TOKEN: 'token-falso', TRELLO_QUADRO: 'quadroT' }, consultar: teable.consultar, buscar };
  const envCad = { CADASTRO_ADMINS: CHEFE, ...TEABLE_FALSO, ...PG, TEABLE_REDATORES: 'tblFalso_bseFalso_redatores', TEABLE_KEY_REDATORES: 'tblFalso_bseFalso_KEY_redatores', TEABLE_EDITORES: 'tblFalso_bseFalso_editores', TEABLE_KEY_EDITORES: 'tblFalso_bseFalso_KEY_editores', TEABLE_CADASTRO: 'tblFalso_bseFalso_atracoes' };
  const s = await subir({ agendar: () => ({ unref() {} }), teable, pg: teable.abrirPg, trello, cadastros: criarCadastros(envCad, { buscar: teable }), env: { ...envCad, ...listas, TRELLO_QUADRO: 'quadroT', PAPEL_DE_QUEM_CHEGA_NO_E2E: 'convidado' } });
  await s.app.pessoasProntas;
  for (const e of [CHEFE, LIA, BRUNO, RITA]) await fetch(`${s.api}/eu`, { headers: h(e) });
  for (const e of [LIA, BRUNO, RITA]) await fetch(`${s.api}/eu/tour`, { method: 'POST', headers: h(e) });
  const papel = (email, nome, p) => fetch(`${s.api}/configuracao/pessoas`, { method: 'POST', headers: h(CHEFE), body: JSON.stringify({ acao: 'papel', email, nome, papel: p }) }).then((r) => r.status);
  assert.deepEqual([await papel(LIA, 'Lia Moraes', 'designer'), await papel(BRUNO, 'Bruno Teixeira', 'editor'), await papel(RITA, 'Rita Sousa', 'redator')], [200, 200, 200]);
  // a carga das Produções depois das pessoas e dos papéis, como antes: começar do zero (#375: o recarregar só roda
  // com o PROMeiro vazio; a carga da subida veio antes deles)
  await s.app.releituraPronta;
  s.db.prepare('DELETE FROM producoes').run();
  assert.equal((await fetch(`${s.api}/producoes/recarregar`, { method: 'POST', headers: h(CHEFE) })).status, 200, 'a carga das Produções');
  // o roteiro da Rita, sendo escrito
  assert.equal((await fetch(`${s.api}/roteiros-escritos`, { method: 'POST', headers: h(RITA), body: JSON.stringify({ id: ROTEIRO, titulo: 'Festa na Praça, a chamada' }) })).status, 201);
  // a campanha, com duas Produções
  const idDe = (inicio) => s.db.prepare('SELECT id FROM producoes WHERE claquete LIKE ?').get(`${inicio}%`).id;
  const comoLia = (caminho, corpo) => fetch(`${s.api}${caminho}`, { method: 'POST', headers: h(LIA), body: JSON.stringify(corpo) }).then((r) => r.json());
  const { campanha } = await comoLia('/campanhas', { nome: 'Fim de Ano' });
  await comoLia(`/campanhas/${campanha.id}/producoes`, { producoes: ['Show da Noite', 'Festa na Praça'].map(idDe), liga: true });
  // o id fixo: o tom da etiqueta sai do id, e as capturas de antes e de depois saem iguais
  s.db.exec('PRAGMA foreign_keys = OFF');
  s.db.prepare('UPDATE campanhas SET id = ? WHERE id = ?').run('camp-temas-fim-de-ano', campanha.id);
  s.db.prepare('UPDATE campanhas_producoes SET campanha_id = ? WHERE campanha_id = ?').run('camp-temas-fim-de-ano', campanha.id);
  s.db.exec('PRAGMA foreign_keys = ON');
  s.campanha = 'camp-temas-fim-de-ano';
  // a 1440 px cabem duas praças abertas: a G5 e o SP (o da Festa, com a prioridade), com o RJ recolhido
  for (const e of [LIA, BRUNO, CHEFE]) assert.equal((await fetch(`${s.api}/eu/preferencias`, { method: 'PUT', headers: h(e), body: JSON.stringify({ 'producoes.recolhidos': ['RJ'] }) })).status, 200);
  return s;
}

/** Guarda o tema da pessoa no servidor (a preferência `tema.estilo`). */
async function lembrar(s, email, estilo) {
  const r = await fetch(`${s.api}/eu/preferencias`, { method: 'PUT', headers: h(email), body: JSON.stringify({ [CHAVE]: estilo }) });
  assert.equal(r.status, 200, `o tema ${estilo} guardado para ${email}`);
}

const COMPUTADOR = { viewport: { width: 1440, height: 900 } };
const CELULAR = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };

// `quando`: o relógio do navegador parado nessa hora (os enfeites de fim de ano dependem da data, #411)
async function abrir(b, s, email, hash, { modo, celular = false, quando } = {}) {
  const ctx = await b.newContext({ ...(celular ? CELULAR : COMPUTADOR), locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', colorScheme: modo === 'escuro' ? 'dark' : 'light', extraHTTPHeaders: { 'cf-access-authenticated-user-email': email }, ...(CAPTURAS ? { deviceScaleFactor: 2 } : {}) });
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(email), url: s.url }]);
  await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: { programas: [], redatores: [], editores: [], pauta: [] } }));
  const p = await ctx.newPage();
  if (quando) await p.clock.setFixedTime(new Date(quando));
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(s.url + hash);
  await p.locator('.barra-topo .perfil').first().waitFor({ timeout: 15000 });
  return { ctx, p, erros };
}

/** Espera o movimento da tela parar (as animações que têm fim, fora as que andam com a
    rolagem e o trilho da caixinha do desfazer). */
const quieta = (p) => p.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.timeline === document.timeline && a.effect?.getComputedTiming().endTime !== Infinity && !a.effect?.target?.classList?.contains('desfazer-trilho')).map((a) => a.finished.catch(() => {}))));

async function capturar(p, nome, inteira = false) {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  await quieta(p);
  await p.waitForTimeout(500);
  await p.screenshot({ path: join(CAPTURAS, `${nome}.png`), fullPage: inteira });
}

/** O tema na raiz: o atributo data-estilo (nenhum no Clássico). */
const estiloNaRaiz = (p) => p.evaluate(() => document.documentElement.getAttribute('data-estilo'));

/** As ilustrações à vista (as cenas das telas de exceção e da fila zerada): no Careta, nenhuma. */
const ilustracoes = (p) =>
  p.evaluate(() =>
    [...document.querySelectorAll('.fila-festa, .claq-gigante, .confete, .lq-cena')]
      // os enfeites de fim de ano (#310) seguem a escolha da pessoa, também no Careta: o confete deles não é ilustração
      .filter((e) => e.getBoundingClientRect().width > 0 && !e.closest('.enfeites'))
      .map((e) => e.className),
  );

/**
 * As quinas cortadas do Cyberpunk (o recorte do `clip-path`, de `--c` px): nenhuma área que rola com a barra à vista
 * encosta na quina de baixo à direita (a de cima à direita fica inteira) de uma peça recortada em volta dela (a barra seria cortada
 * na diagonal). Vazio é o certo.
 */
const rolagemNasQuinas = (p) =>
  p.evaluate(() => {
    const fora = [];
    for (const no of document.querySelectorAll('*')) {
      const cs = getComputedStyle(no);
      if (!/auto|scroll/.test(cs.overflowY) || no.scrollHeight <= no.clientHeight + 1 || cs.scrollbarWidth === 'none') continue;
      const r = no.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) continue;
      for (let acima = no; acima && acima !== document.documentElement; acima = acima.parentElement) {
        const as = getComputedStyle(acima);
        if (as.clipPath === 'none') continue;
        const c = parseFloat(as.getPropertyValue('--c')) || 0;
        const a = acima.getBoundingClientRect();
        const direita = a.right - r.right;
        // a barra (a faixa da direita da área) fica fora do triângulo da quina: a distância até a quina, somada, passa de c
        if (direita + (a.bottom - r.bottom) < c) fora.push(`${no.className} na quina de ${acima.className}`);
      }
    }
    return fora;
  });

/** As peças da barra do topo e o contraste mínimo de cada uma: o texto 4,5:1; o logo (a letra grande) e os ícones 3:1
    (#267: o --ultra do Clássico desceu um tom, e o logo e o ícone do caminho aberto, na pílula tingida do celular, passam
    de 3:1; antes, o piso era 2,5:1 por causa dele); a barra "/" do caminho da área, o traço que separa, 1,3:1 (a
    --regua-forte do Clássico). Os temas ficam pelo menos tão legíveis quanto o Clássico. */
const PECAS_DO_TOPO_E_CONTRASTE = [
  ['.barra-topo .logo-app', 'o logo', 3],
  ['.barra-topo .logo-app b', 'o PROM do logo', 3],
  ['.barra-topo .caminho-area-barra', 'a barra da área', 1.3],
  ['.barra-topo .seletor-area-nome', 'o nome da área', 4.5],
  ['.barra-topo .seletor-area > svg', 'a setinha da área', 3],
  ['.barra-topo .seletor-area-icone svg', 'o ícone da área', 3],
  ['.barra-topo .caminhos-do-topo > a .caminho-icone svg', 'o ícone de um caminho', 3],
  ['.barra-topo .caminhos-do-topo > a .caminho-texto', 'o nome de um caminho', 4.5],
  ['.barra-topo .lupa-do-topo svg', 'a lupa', 3],
  ['.barra-topo .perfil-nome', 'o nome no perfil', 4.5],
  ['.barra-topo .perfil-avatar', 'as iniciais no perfil', 4.5],
];

/**
 * O contraste da barra do topo (#265): a cor de cada peça contra o fundo de verdade atrás dela (a faixa pintada do tema,
 * a pílula do caminho aberto, o perfil). O fundo é medido na tela: a barra é fotografada sem as letras e sem os ícones,
 * e o fundo de cada peça é a cor do meio (a mediana) da caixa dela. Devolve o que fica abaixo do mínimo; vazio é o certo.
 */
async function contrasteDoTopo(p, mostrar = false) {
  return contrasteDas(p, PECAS_DO_TOPO_E_CONTRASTE, '.barra-topo', mostrar);
}

/** As peças de texto pequeno das Produções e o mínimo de cada uma (F11): a conta do subgrupo e da coluna, o número da
    bolinha da arte que já existe no card aberto, as duas 4,5:1. */
const PECAS_DAS_PRODUCOES_E_CONTRASTE = [
  ['.prod-conta', 'a conta do subgrupo e da coluna', 4.5],
  ['.pa-artes .b .num', 'o número da arte no card aberto', 4.5],
];

/** O contraste de `lista` ([seletor, nome, mínimo]) contra o fundo de verdade atrás de cada peça. `raiz` é o que a foto
    esconde por inteiro (letras e ícones), e a peça está à vista quando, no meio dela, aparece ela ou algo dela. */
async function contrasteDas(p, lista, raiz, mostrar = false) {
  const pecas = await p.evaluate(([lista, raiz]) => {
    const fora = [];
    for (const [seletor, nome, minimo] of lista)
      for (const e of document.querySelectorAll(seletor)) {
        const r = e.getBoundingClientRect();
        const cs = getComputedStyle(e);
        if (r.width < 1 || r.height < 1 || cs.visibility === 'hidden' || cs.display === 'none') continue;
        let opacidade = 1;
        for (let x = e; x; x = x.parentElement) opacidade *= Number(getComputedStyle(x).opacity);
        if (opacidade < 0.05) continue;
        // a peça à vista de verdade: no meio dela, o que aparece é ela (no celular, os caminhos rolam por baixo do perfil)
        const cima = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        const pedaco = (x) => (raiz === '.barra-topo' ? x?.closest('.barra-topo > *') : x);
        if (!cima || (raiz === '.barra-topo' ? pedaco(cima) !== pedaco(e) : !e.contains(cima) && !cima.contains(e))) continue;
        fora.push({ nome, minimo, cor: cs.color, opacidade, caixa: { x: r.x, y: r.y, w: r.width, h: r.height } });
      }
    return fora;
  }, [lista, raiz]);
  const sem = await p.addStyleTag({ content: `${raiz}, ${raiz} * { color: transparent !important; -webkit-text-fill-color: transparent !important; caret-color: transparent !important; } ${raiz} svg { opacity: 0 !important; } ${raiz}, ${raiz} *, ${raiz} *::before, ${raiz} *::after { transition: none !important; animation: none !important; }` });
  await p.waitForTimeout(60);
  const foto = (await p.screenshot()).toString('base64');
  await sem.evaluate((e) => e.remove());
  return p.evaluate(
    async ({ foto, pecas, mostrar }) => {
      const img = new Image();
      img.src = `data:image/png;base64,${foto}`;
      await img.decode();
      const k = img.width / innerWidth;
      const c = document.createElement('canvas');
      c.width = img.width;
      c.height = img.height;
      const g = c.getContext('2d');
      g.drawImage(img, 0, 0);
      const rgb = (t) => t.match(/[\d.]+/g).map(Number);
      const luz = ([r, gg, b]) => [r, gg, b].map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
      const contraste = (a, b) => {
        const [x, y] = [luz(a), luz(b)].sort((m, n) => n - m);
        return (x + 0.05) / (y + 0.05);
      };
      const ruins = [];
      for (const pc of pecas) {
        const { data } = g.getImageData(Math.round(pc.caixa.x * k), Math.round(pc.caixa.y * k), Math.max(1, Math.round(pc.caixa.w * k)), Math.max(1, Math.round(pc.caixa.h * k)));
        const canais = [[], [], []];
        for (let i = 0; i < data.length; i += 4) for (let j = 0; j < 3; j++) canais[j].push(data[i + j]);
        const fundo = canais.map((v) => v.sort((a, b) => a - b)[v.length >> 1]);
        const [r, gg, b, a = 1] = rgb(pc.cor);
        const alfa = a * pc.opacidade;
        const tinta = [r, gg, b].map((v, i) => v * alfa + fundo[i] * (1 - alfa));
        const n = contraste(tinta, fundo);
        if (mostrar) ruins.push(`${pc.nome}: ${n.toFixed(2)}`);
        else if (n < pc.minimo) ruins.push(`${pc.nome}: ${n.toFixed(2)}:1 (mínimo ${pc.minimo}:1; ${pc.cor} sobre rgb(${fundo.join(' ')}))`);
      }
      return ruins;
    },
    { foto, pecas, mostrar },
  );
}

/** A cor da etapa de cada coluna, em cada tema (#309): a mesma da BolinhaDeEstado. */
const COR_DA_ETAPA = {
  classico: { entrada: '--tinta3', produzindo: '--ultra', entregue: '--ok' },
  gradientes: { entrada: '--tinta3', produzindo: '--ultra', entregue: '--ok' },
  careta: { entrada: '--tinta3', produzindo: '--tinta', entregue: '--tinta3' },
  retro: { entrada: '--tinta3', produzindo: '--ultra', entregue: '--ok' },
  cyber: { entrada: '--tinta3', produzindo: '--n2', entregue: '--ok' },
};

/** As colunas do quadro das Produções (#520, decisão de 11/12/2026): o mesmo fundo neutro em todas as colunas, sem tinta
    por etapa, e a etapa só na bolinha ao lado do nome, com a cor dela (#309); os cards com a sombra leve do tema; o
    "seu card" com o fundo dele por cima da coluna. Devolve o que estiver fora. */
const colunasTingidas = (p, estilo) =>
  p.evaluate((cores) => {
    const erros = [];
    const sonda = document.createElement('div');
    document.body.append(sonda);
    const corDe = (css) => {
      sonda.style.background = 'none';
      sonda.style.background = css;
      return getComputedStyle(sonda).backgroundColor;
    };
    const sombraDe = (css) => {
      sonda.style.boxShadow = 'none';
      sonda.style.boxShadow = css;
      return getComputedStyle(sonda).boxShadow;
    };
    const sombraLeve = sombraDe('var(--sombra-leve)');
    // #171: o card da própria pessoa leva só este fio a mais, por fora, e a mesma sombra leve
    const sombraDoSeu = sombraDe('0 0 0 1px color-mix(in srgb, var(--ultra) 38%, var(--regua)), var(--sombra-leve)');
    const colunas = [...document.querySelectorAll('.quadro-coluna')];
    if (!colunas.length) erros.push('nenhuma coluna no quadro');
    const fundos = new Map();
    for (const c of colunas) {
      const k = c.dataset.coluna;
      const onde = `${c.getAttribute('aria-label')}`;
      const fundo = getComputedStyle(c).backgroundColor;
      if (cores[k]) {
        fundos.set(onde, fundo);
        const bolinha = c.querySelector('.quadro-coluna-nome .bolinha-estado');
        if (!bolinha) erros.push(`${onde}: sem a bolinha da etapa`);
        else {
          const b = getComputedStyle(bolinha);
          const esperada = corDe(`var(${cores[k]})`);
          // a cor da etapa vira o fio da bolinha vazia (a Entrada na Careta) ou o gradiente vivo (o Produzindo nos Gradientes)
          const dela = b.backgroundColor === esperada || b.boxShadow.includes(esperada) || (document.documentElement.dataset.estilo === 'gradientes' && k === 'produzindo' && /gradient/.test(b.backgroundImage));
          if (!dela) erros.push(`${onde}: a bolinha ${b.backgroundColor} (${b.boxShadow}), e não a cor da etapa`);
        }
      }
      for (const card of c.querySelectorAll('.prod-card')) {
        const nome = card.querySelector('.prod-claquete')?.textContent ?? '?';
        const sombra = getComputedStyle(card).boxShadow;
        const esperada = card.classList.contains('seu') ? sombraDoSeu : sombraLeve;
        // sem sombra no tema (o Retrô desenha a borda em pixels, no lugar dela), vale o que o tema pôs no card
        if (sombraLeve !== 'none' && sombra !== esperada) erros.push(`${onde} · ${nome}: a sombra ${sombra}, e não a dele (${esperada})`);
        if (card.classList.contains('seu') && getComputedStyle(card).backgroundColor === fundo) erros.push(`${onde} · ${nome}: o seu card sem o fundo dele`);
      }
    }
    if (!fundos.size) erros.push('nenhuma coluna de etapa');
    if (new Set(fundos.values()).size > 1) erros.push(`o fundo muda entre as colunas de etapa: ${[...fundos].map(([n, f]) => `${n} ${f}`).join('; ')}`);
    sonda.remove();
    return erros;
  }, COR_DA_ETAPA[estilo]);

/** As conferências de coerência numa tela (a mesma lista em todas). */
async function coerente(p, onde, estilo) {
  await quieta(p);
  // as capturas de antes do #265 só fotografam
  if (ANTES) return;
  assert.equal(await estiloNaRaiz(p), estilo === 'classico' ? null : estilo, `${onde}: o tema na raiz`);
  await semCheckVerde(p, onde);
  await semUnha(p, onde);
  assert.deepEqual(await riscosRetos(p), [], `${onde}: nenhum risco reto`);
  assert.deepEqual(await letraAMao(p), [], `${onde}: nada de letra à mão`);
  assert.deepEqual(await textosInclinados(p), [], `${onde}: nenhum texto inclinado`);
  assert.deepEqual(await rolagemNosCantos(p), [], `${onde}: nenhuma barra de rolagem sobre canto arredondado`);
  assert.deepEqual(await textoCortadoNosBotoes(p), [], `${onde}: nenhum texto de botão cortado (#348)`);
  assert.deepEqual(await linhasDeBaseTortas(p), [], `${onde}: os botões lado a lado na mesma linha de base (#645)`);
  // a barra do topo legível: o logo, o caminho da área (a barra, o nome e a setinha), os caminhos, a lupa e o perfil
  // (com o card aberto, o véu cobre a barra: ela é conferida na tela de trás)
  if ((await p.locator('.barra-topo').count()) && !(await p.locator('.card-aberto-camada').count())) assert.deepEqual(await contrasteDoTopo(p), [], `${onde}: o contraste da barra do topo`);
  // o texto pequeno das Produções e do card aberto (F11): a conta, o número da arte e o "?" dos atalhos passam de 4,5:1
  assert.deepEqual(await contrasteDas(p, PECAS_DAS_PRODUCOES_E_CONTRASTE, PECAS_DAS_PRODUCOES_E_CONTRASTE.map(([sel]) => sel).join(', ')), [], `${onde}: o contraste da conta, do número da arte e do "?"`);
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${onde}: a página não rola para o lado`);
  if (estilo === 'careta') assert.deepEqual(await ilustracoes(p), [], `${onde}: no Careta, nenhuma ilustração`);
  if (estilo === 'cyber') assert.deepEqual(await rolagemNasQuinas(p), [], `${onde}: nenhuma barra de rolagem na quina cortada`);
}

/** Abre o card da claquete nas Produções e espera ele assentar. */
async function abrirCard(p, claquete) {
  const cartao = p.locator('.prod-card', { has: p.locator('.prod-claquete', { hasText: claquete }) }).first();
  await cartao.waitFor({ timeout: 10000 });
  await cartao.locator('.prod-claquete').first().click();
  const painel = p.locator('section.card-aberto');
  await painel.waitFor();
  await quieta(p);
  return painel;
}

async function umaCombinacao(b, s, estilo, modo) {
  const nome = `${estilo}-${modo}`;
  // o tema de cada pessoa já vem guardado de antes do topo (no laço de baixo)

  // as Produções e o card aberto, nas duas visões, no computador e no celular
  for (const celular of [false, true]) {
    const aparelho = celular ? 'celular' : 'computador';
    // as três visões (#265): a da designer, a do editor e a da administradora (o caminho da área de cada uma)
    for (const [visao, email] of [['designer', LIA], ['editor', BRUNO], ['admin', CHEFE]]) {
      const { ctx, p, erros } = await abrir(b, s, email, '#/designer/producoes', { modo, celular });
      await p.locator('.prod-card').first().waitFor({ timeout: 10000 });
      const onde = `${nome} ${aparelho} ${visao}`;
      if (visao === 'designer') {
        await coerente(p, `${onde}: Produções`, estilo);
        if (!ANTES) assert.deepEqual(await colunasTingidas(p, estilo), [], `${onde}: o mesmo fundo nas colunas, a bolinha com a cor da etapa e os cards com a sombra leve`);
        await capturar(p, `producoes-${nome}-${aparelho}`);
        // o subgrupo recolhido mostra a conta ao lado do dia (F11): ela também passa de 4,5:1
        if (!ANTES && (await p.locator('.prod-dia-botao:not([aria-expanded="false"])').count())) {
          await p.locator('.prod-dia-botao').first().click();
          await quieta(p);
          assert.ok(await p.locator('.prod-dia[data-recolhido] .prod-conta').count(), `${onde}: o subgrupo recolhido mostra a conta`);
          assert.deepEqual(await contrasteDas(p, PECAS_DAS_PRODUCOES_E_CONTRASTE, PECAS_DAS_PRODUCOES_E_CONTRASTE.map(([sel]) => sel).join(', ')), [], `${onde}: o contraste da conta do subgrupo recolhido`);
          await p.locator('.prod-dia-botao').first().click();
          await quieta(p);
        }
      }
      if (visao === 'admin') {
        await coerente(p, `${onde}: Produções`, estilo);
        assert.deepEqual(erros, [], `${onde}: sem erro na página`);
        await ctx.close();
        continue;
      }
      await abrirCard(p, 'Festa na Praça');
      await coerente(p, `${onde}: card aberto`, estilo);
      // no celular, o card ocupa a tela e rola por dentro: a janela alta mostra o card inteiro na captura
      if (celular && CAPTURAS) await p.setViewportSize({ width: 390, height: 1700 });
      await capturar(p, `card-${nome}-${visao}-${aparelho}`);
      assert.deepEqual(erros, [], `${onde}: sem erro na página`);
      await ctx.close();
    }
  }

  // as outras telas principais, no computador
  const telas = [
    ['Hoje', LIA, '#/', '.hoje-arranjo'],
    ['Fila', LIA, '#/designer', '.barra-topo .perfil'],
    ['Pauta', BRUNO, '#/pauta', '.pauta-cabeca'],
    ['Roteiros', RITA, '#/roteiros', '.meus-roteiros'],
    ['Folha do roteiro', RITA, `#/roteiros/${ROTEIRO}`, '.folha-escrita'],
    ['Campanhas', LIA, '#/campanhas', '.barra-topo .perfil'],
    ['Campanha', LIA, `#/campanhas/${s.campanha}`, '.barra-topo .perfil'],
  ];
  for (const [tela, email, hash, pronto] of telas) {
    const { ctx, p, erros } = await abrir(b, s, email, hash, { modo });
    await p.locator(pronto).first().waitFor({ timeout: 10000 });
    await p.waitForTimeout(300);
    await coerente(p, `${nome}: ${tela}`, estilo);
    // #634: a data ao lado do "Hoje" não herda a caixa-alta do título
    if (tela === 'Hoje' && !ANTES) assert.equal(await p.locator('.titulo-da-pagina.com-ao-lado > *').evaluate((e) => getComputedStyle(e).textTransform), 'none', `${nome}: a data ao lado do título sem caixa-alta`);
    await capturar(p, `outras/${tela.toLowerCase().replace(/ /g, '-')}-${nome}`);
    assert.deepEqual(erros, [], `${nome}: ${tela} sem erro na página`);
    await ctx.close();
  }

  // o menu do perfil e as Preferências, aonde ele leva
  {
    const { ctx, p, erros } = await abrir(b, s, LIA, '#/designer/producoes', { modo });
    await abrirPreferencias(p, async () => {
      await coerente(p, `${nome}: perfil`, estilo);
      await capturar(p, `outras/perfil-${nome}`);
    });
    await coerente(p, `${nome}: Preferências`, estilo);
    if (!ANTES) {
      // o Estilo é a EscolhaNoBalao (cinco opções não cabem no segmento): a pílula com o ícone e o nome do escolhido
      const pilula = p.locator('.cfg .escolha-estilo .escolha-no-balao');
      await pilula.waitFor();
      assert.equal(await valorDoBalao(pilula), NOMES[estilo], `${nome}: as Preferências mostram o tema escolhido`);
      assert.ok(await pilula.locator('svg').first().isVisible(), `${nome}: a pílula do Estilo com o ícone`);
      // nada vaza da seção: a pílula e o nome cabem nela
      const vaza = await pilula.evaluate((e) => {
        const painel = e.closest('.cfg-secao').getBoundingClientRect();
        return e.scrollWidth > e.clientWidth + 1 || e.getBoundingClientRect().right > painel.right + 1;
      });
      assert.equal(vaza, false, `${nome}: a pílula do Estilo cabe na seção`);
    }
    await capturar(p, `outras/preferencias-${nome}`);
    assert.deepEqual(erros, [], `${nome}: perfil e Preferências sem erro na página`);
    await ctx.close();
  }
  if (!ANTES) await auditoriaDoCard(b, s, estilo, modo);
  console.log(`  ✓ ${nome}: Produções, card (designer e editor, computador e celular), Fila, Pauta, Roteiros, folha, Campanhas, perfil e Preferências`);
}

/** Abre o menu do perfil (`noMenu` roda com ele aberto) e vai, por ele, às Preferências da Configuração. */
async function abrirPreferencias(p, noMenu) {
  await p.locator('.perfil-botao').click();
  await p.locator('.perfil-painel').waitFor();
  if (noMenu) await noMenu();
  await irAsPreferencias(p);
  await p.locator('.cfg[data-pagina="preferencias"]').waitFor();
}

/**
 * A auditoria do card (12/12/2026), em cada estilo e modo, no computador: a etiqueta só de cor (S1) e o feito da barra
 * das artes, parcial e cheio (F9), passam de 3:1; no card aberto, o número e a gota da complexidade (F6) e o número da
 * bolinha de marcar (F7) leem bem; o card leve muda a sombra no hover, nas Produções e no Hoje (F8); a mesma pessoa tem
 * a mesma cor nas Produções e no Hoje (F2); no Hoje, o foco do card fica inteiro dentro do grupo (F3) e a campanha tem
 * área de clique na altura da linha (F4; no toque, 44 px).
 */
async function auditoriaDoCard(b, s, estilo, modo) {
  const nome = `${estilo}-${modo}`;
  const falhas = [];
  const conferir = (ok, o) => ok || falhas.push(o);
  // a Lia é a designer da Cozinha de Vó: a bolinha dela no card, nas duas telas
  const corDaLia = (p) => p.locator('.prod-card', { hasText: 'Cozinha de Vó' }).locator('.cu-bolinha:not(.neutra)').first().evaluate((e) => getComputedStyle(e).backgroundColor);
  let corNasProducoes;
  {
    const { ctx, p, erros } = await abrir(b, s, LIA, '#/designer/producoes', { modo });
    await p.locator('.prod-card.leve').first().waitFor({ timeout: 10000 });
    await quieta(p);
    const pilulas = await p.locator('.prod-card.leve .etiqueta-do-card.so-cor').all();
    conferir(pilulas.length > 0, 'nenhuma etiqueta só de cor');
    for (const e of pilulas) {
      const c = await contrasteNoFundo(e, { prop: 'backgroundColor', contra: '.prod-card' });
      conferir(c >= 3, `S1: a etiqueta ${await e.getAttribute('aria-label')} com ${c}:1 no card`);
    }
    // o feito parcial e, no mesmo card, cheio (o data-cheia de mentira), contra o trilho e contra o card
    const feitos = await p.locator('.prod-card.leve .barra-das-artes-feito').all();
    conferir(feitos.length > 0, 'nenhuma barra das artes');
    for (const cheia of [false, true])
      for (const f of feitos) {
        if (cheia) await f.evaluate((e) => e.setAttribute('data-cheia', ''));
        const trilho = await contrasteNoFundo(f, { prop: 'backgroundColor' });
        const noCard = await contrasteNoFundo(f, { prop: 'backgroundColor', contra: '.prod-card' });
        conferir(trilho >= 3 && noCard >= 3, `F9: o feito${cheia ? ' cheio' : ''} com ${trilho}:1 no trilho e ${noCard}:1 no card`);
      }
    await p.reload();
    await p.locator('.prod-card.leve').first().waitFor({ timeout: 10000 });
    await quieta(p);
    corNasProducoes = await corDaLia(p);
    const cartao = p.locator('.prod-card.leve', { hasText: 'Festa na Praça' }).first();
    const parado = await cartao.evaluate((e) => getComputedStyle(e).boxShadow);
    await cartao.locator('.prod-claquete').hover();
    await quieta(p);
    conferir((await cartao.evaluate((e) => getComputedStyle(e).boxShadow)) !== parado, 'F8: o card leve das Produções muda a sombra no hover');
    await p.mouse.move(2, 880);
    const painel = await abrirCard(p, 'Festa na Praça');
    for (const n of await painel.locator('.pa-arte .cx .numero-do-nivel').all()) {
      const c = await contrasteNoFundo(n);
      conferir(c >= 4.5, `F6: o número da complexidade com ${c}:1`);
    }
    for (const g of await painel.locator('.pa-arte .cx .fogo').all()) {
      const c = await contrasteNoFundo(g, { contra: '.pa-arte' });
      conferir(c >= 3, `F6: a gota da complexidade com ${c}:1`);
    }
    for (const n of await painel.locator('.pa-arte .b .num').all()) {
      if (!(await n.isVisible())) continue;
      const c = await contrasteNoFundo(n, { contra: '.b' });
      conferir(c >= 4.5, `F7: o número da bolinha de marcar com ${c}:1`);
    }
    conferir(erros.length === 0, `Produções: ${erros.join(' | ')}`);
    await ctx.close();
  }
  {
    const { ctx, p, erros } = await abrir(b, s, LIA, '#/', { modo });
    await p.locator('[data-bloco] .prod-card.item').first().waitFor({ timeout: 10000 });
    await quieta(p);
    const corNoHoje = await corDaLia(p);
    conferir(corNoHoje === corNasProducoes, `F2: a Lia em ${corNasProducoes} nas Produções e em ${corNoHoje} no Hoje`);
    // o card leve das Demandas (os seus) sobe no hover; o item dos outros blocos fica com o foco inteiro
    const leve = p.locator('[data-bloco] .prod-card.leve').first();
    const parado = await leve.evaluate((e) => getComputedStyle(e).boxShadow);
    await leve.locator('.prod-claquete').hover();
    await quieta(p);
    conferir((await leve.evaluate((e) => getComputedStyle(e).boxShadow)) !== parado, 'F8: o card leve do Hoje muda a sombra no hover');
    await p.mouse.move(2, 880);
    const cartao = p.locator('[data-bloco] .prod-card.item').first();
    await p.keyboard.press('Shift');
    await cartao.focus();
    const foco = await cartao.evaluate((e) => {
      const cs = getComputedStyle(e);
      const fora = parseFloat(cs.outlineOffset) + parseFloat(cs.outlineWidth);
      const r = e.getBoundingClientRect();
      const g = (e.closest('.cartao-do-grupo') ?? e.parentElement).getBoundingClientRect();
      return { visivel: e.matches(':focus-visible') && cs.outlineStyle !== 'none', esq: r.left - fora - g.left, dir: g.right - r.right - fora };
    });
    conferir(foco.visivel && foco.esq >= 0 && foco.dir >= 0, `F3: o foco do card inteiro dentro do grupo (${JSON.stringify(foco)})`);
    const campanha = p.locator('.prod-card .campanhas.compacta .campanha-abrir').first();
    if (await campanha.count()) {
      const a = await areaDeToque(campanha);
      conferir(a.h >= 24, `F4: a campanha do card com ${a.w}x${a.h} de área`);
    } else conferir(false, 'F4: nenhuma campanha num card do Hoje');
    conferir(erros.length === 0, `Hoje: ${erros.join(' | ')}`);
    await ctx.close();
  }
  // no toque, a campanha do card ganha a altura do dedo (o desenho fica o mesmo)
  if (estilo === 'classico') {
    const { ctx, p } = await abrir(b, s, LIA, '#/', { modo, celular: true });
    const campanha = p.locator('.prod-card .campanhas.compacta .campanha-abrir').first();
    await campanha.waitFor({ timeout: 10000 });
    await quieta(p);
    const a = await areaDeToque(campanha);
    conferir(a.h >= 44, `F4: no toque, a campanha do card com ${a.w}x${a.h} de área`);
    await ctx.close();
  }
  assert.deepEqual(falhas, [], `${nome}: a auditoria do card`);
}

/** O estado do menu do topo numa largura (#305): quem mostra o nome, se algum está cortado, se o menu rola ou passa por
    baixo do vizinho, e a sobra da barra (o espaço entre o menu e o próximo vizinho, e quanto os nomes escondidos ocupariam). */
const lerOTopo = (nav) =>
  nav.evaluate((n) => {
    const barra = n.closest('.barra-topo');
    const gap = parseFloat(getComputedStyle(barra).columnGap) || 0;
    const visiveis = [...barra.children].filter((e) => getComputedStyle(e).display !== 'none');
    // o próximo vizinho depois do espaço: quem está na fila, a lupa ou o perfil
    const vizinho = visiveis.slice(visiveis.indexOf(n) + 1).find((e) => !e.classList.contains('espaco'));
    const fim = n.getBoundingClientRect().right;
    const sobra = (vizinho ? vizinho.getBoundingClientRect().left : barra.getBoundingClientRect().right) - fim - 2 * gap;
    const caminhos = [...n.querySelectorAll(':scope > a')].map((a) => {
      const caixa = a.querySelector('.caminho-nome');
      const texto = a.querySelector('.caminho-texto');
      const c = getComputedStyle(caixa);
      const visivel = c.display !== 'none' && Number(c.opacity) > 0.05 && caixa.getBoundingClientRect().width > 1;
      const cortado = visivel && (texto.getBoundingClientRect().width > caixa.getBoundingClientRect().width + 1 || texto.scrollWidth > texto.clientWidth + 1);
      const icone = a.querySelector('.caminho-icone').getBoundingClientRect();
      const r = a.getBoundingClientRect();
      // o ícone sozinho fica no meio do caminho (#305: ícones centralizados), na altura
      const centrado = Math.abs(icone.top + icone.height / 2 - (r.top + r.height / 2)) <= 1.5;
      return { id: a.classList[0], aberto: a.getAttribute('aria-current') === 'page', visivel, cortado, centrado, rotulo: a.getAttribute('aria-label'), escondido: visivel ? 0 : texto.getBoundingClientRect().width };
    });
    return {
      nomes: n.dataset.nomes,
      rola: getComputedStyle(n).overflowX !== 'visible' && n.scrollWidth > n.clientWidth + 1,
      passa: !!vizinho && fim > vizinho.getBoundingClientRect().left + 1,
      sobra,
      falta: caminhos.reduce((s, c) => s + c.escondido, 0),
      caminhos,
    };
  });

/**
 * O menu do topo pela medida (#305): de 1800 a 900 px, de 10 em 10, como designer (a Lia) e como administradora (a
 * chefe, com todos os caminhos). Cabendo, todos os nomes; não cabendo, só o do aberto (os outros com o nome no
 * aria-label). Só o aberto quando falta espaço de verdade (com a folga da histerese), nada cortado, nada rolando de lado
 * nem passando por baixo da lupa, e uma troca só em cada sentido: na volta, de 1 em 1 px perto do limite, o menu não
 * oscila. A troca de papel (a administradora vendo como Redator, menos caminhos) mede de novo. Com TOPO=pasta, as
 * capturas do topo em 1800, 1600, 1366, 1100 e 900 px (no Clássico, claro e escuro; nos outros estilos, 1800 px).
 */
const MARGEM = 24;
async function topoNasLarguras(b, s, estilo, modo) {
  const nome = `${estilo}-${modo}`;
  for (const [quem, email] of [['designer', LIA], ['admin', CHEFE]]) {
    const { ctx, p, erros } = await abrir(b, s, email, '#/designer', { modo });
    const nav = p.locator('.barra-topo nav.caminhos-do-topo');
    await nav.locator('a.aberto').waitFor();
    const estados = [];
    const conferir = async (largura, sentido) => {
      await p.setViewportSize({ width: largura, height: 700 });
      // a medida vem do ResizeObserver, no quadro seguinte; a troca dos nomes anima depois
      await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      await quieta(p);
      const r = await lerOTopo(nav);
      const onde = `${nome}, ${quem}, a ${largura} px (${sentido})`;
      assert.equal(r.rola, false, `${onde}: o menu não rola de lado`);
      assert.equal(r.passa, false, `${onde}: o menu não passa por baixo da lupa e do perfil`);
      assert.deepEqual(r.caminhos.filter((c) => c.cortado).map((c) => c.id), [], `${onde}: nenhum nome cortado`);
      assert.deepEqual(r.caminhos.filter((c) => !c.centrado).map((c) => c.id), [], `${onde}: os ícones no meio`);
      for (const c of r.caminhos) assert.ok(c.rotulo, `${onde}: ${c.id} com o nome no aria-label`);
      assert.equal(r.caminhos.filter((c) => c.aberto).length, 1, `${onde}: um caminho aberto`);
      const comNome = r.caminhos.filter((c) => c.visivel).map((c) => c.id);
      if (r.nomes === 'todos') assert.deepEqual(comNome, r.caminhos.map((c) => c.id), `${onde}: todos com o nome`);
      else {
        assert.equal(r.nomes, 'ativo', `${onde}: o estado do menu`);
        assert.deepEqual(comNome, r.caminhos.filter((c) => c.aberto).map((c) => c.id), `${onde}: só o aberto com o nome`);
        // só o aberto quando os outros nomes não cabem de verdade (com a folga da histerese)
        assert.ok(r.falta + MARGEM + 2 > r.sobra, `${onde}: só o aberto, mas os nomes cabiam (faltam ${r.falta}, sobram ${r.sobra})`);
      }
      estados.push([largura, r.nomes]);
      if (TOPO && [1800, 1600, 1366, 1100, 900].includes(largura) && sentido === 'estreitando' && (estilo === 'classico' || largura === 1800)) {
        mkdirSync(TOPO, { recursive: true });
        await p.screenshot({ path: join(TOPO, `topo-${largura}-${quem}-${nome}.png`), clip: { x: 0, y: 0, width: largura, height: 76 } });
      }
      return r.nomes;
    };
    // de 10 em 10, mais as larguras das capturas (1366, a do notebook)
    const larguras = [];
    for (let l = 1800; l >= 900; l -= 10) larguras.push(l);
    for (const l of [1366, 1600]) if (!larguras.includes(l)) larguras.push(l);
    for (const l of larguras.sort((x, y) => y - x)) await conferir(l, 'estreitando');
    const trocas = (lista) => lista.filter((e, i) => i > 0 && e[1] !== lista[i - 1][1]);
    const ida = [...estados];
    assert.equal(ida[0][1], 'todos', `${nome}, ${quem}: a 1800 px, todos os nomes`);
    // uma troca só em cada faixa: a 1000 px, o perfil perde o nome e o seletor de área vira ícone (#209), e a sobra cresce
    for (const faixa of [ida.filter(([l]) => l > 1000), ida.filter(([l]) => l <= 1000)]) assert.ok(trocas(faixa).length <= 1, `${nome}, ${quem}: estreitando, uma troca só em cada faixa (${JSON.stringify(trocas(ida))})`);
    if (quem === 'admin') assert.equal(ida.at(-1)[1], 'ativo', `${nome}, ${quem}: a 900 px, só o aberto com o nome`);
    // a volta devagar perto do limite: de 1 em 1 px, a troca de volta acontece uma vez, depois da folga
    const limite = trocas(ida).find(([, e]) => e === 'ativo')?.[0];
    if (limite) {
      estados.length = 0;
      for (let l = limite - 6; l <= limite + 50; l += 1) await conferir(l, 'alargando');
      assert.deepEqual(trocas(estados).map((e) => e[1]), ['todos'], `${nome}, ${quem}: alargando devagar, volta a todos uma vez só (${JSON.stringify(trocas(estados))})`);
      assert.ok(trocas(estados)[0][0] > limite + 10, `${nome}, ${quem}: volta a todos só depois da folga (${trocas(estados)[0][0]} contra ${limite})`);
    }
    // a troca de papel muda quantos caminhos aparecem e mede de novo: a 1100 px, a administradora vendo como Redator
    // (a barra é a do papel em todas as telas, #587: a área do Redator não encolhe a barra da administradora)
    if (quem === 'admin' && estilo === 'classico') {
      await p.setViewportSize({ width: 1100, height: 700 });
      await quieta(p);
      assert.equal(await nav.getAttribute('data-nomes'), 'ativo', `${nome}: a 1100 px, a Designer só com o nome do aberto`);
      const verComo = async (papel) => {
        // o convite do tour fica com o primeiro clique fora dele
        const convite = p.getByRole('button', { name: 'Agora não' });
        if (await convite.count()) await convite.click();
        await p.locator('.barra-topo .seletor-area').click();
        await p.locator('.areas-menu .area-item', { hasText: papel }).first().click();
        await p.locator('.areas-menu').waitFor({ state: 'detached' });
      };
      await verComo('Redator');
      await p.goto(`${s.url}#/redator`);
      await p.locator('.barra-topo nav.caminhos-do-topo a.aberto').waitFor();
      await quieta(p);
      const r = await lerOTopo(p.locator('.barra-topo nav.caminhos-do-topo'));
      assert.equal(r.nomes, 'todos', `${nome}: no Redator, com menos caminhos, todos os nomes (${JSON.stringify(r.caminhos.map((c) => c.id))})`);
      assert.deepEqual(r.caminhos.filter((c) => c.cortado || !c.visivel).map((c) => c.id), [], `${nome}: no Redator, todos à vista e inteiros`);
      if (TOPO && modo === 'claro') await p.screenshot({ path: join(TOPO, `topo-1100-admin-redator-${nome}.png`), clip: { x: 0, y: 0, width: 1100, height: 76 } });
      await verComo('Administrador');
      await p.goto(`${s.url}#/designer`);
      await nav.locator('a.aberto').waitFor();
    }
    // a troca de tela, com todos os nomes: o rabisco passa da Fila para as Produções, e nada pula
    if (estilo === 'classico' && !ANTES && quem === 'designer') {
      await p.setViewportSize({ width: 1800, height: 700 });
      await quieta(p);
      const convite = p.getByRole('button', { name: 'Agora não' });
      if (await convite.count()) await convite.click();
      await nav.locator('.topo-producoes').click();
      await nav.locator('.topo-producoes[aria-current="page"]').waitFor();
      await quieta(p);
      await p.waitForTimeout(200);
      const r = await lerOTopo(nav);
      assert.equal(r.nomes, 'todos', `${nome}: a tela nova começa com todos os nomes`);
      assert.deepEqual(r.caminhos.filter((c) => c.aberto).map((c) => c.id), ['topo-producoes'], `${nome}: as Produções abertas`);
    }
    assert.deepEqual(erros, [], `${nome}, ${quem}: o topo sem erro na página`);
    await ctx.close();
    const t = trocas(ida)[0];
    console.log(`  ✓ ${nome}, ${quem}: o topo de 1800 a 900 px, todos os nomes até ${t ? t[0] + 10 : 900} px, depois só o do aberto; nada cortado, sem oscilar`);
  }
}

/** A rolagem do menu no celular (#313), lida na página: as pontas (nenhum ícone cortado em seco: o que passa da borda
    fica todo dentro do esmaecido daquela ponta), a tela aberta à vista (fora do esmaecido), o vão entre os ícones, o
    fundo tingido do aberto (justo ao ícone, dentro do quadrado de 44 px do toque) e o raio dele. */
const lerARolagem = (p) =>
  p.evaluate(() => {
    const nav = document.querySelector('.barra-topo nav.caminhos-do-topo');
    const n = nav.getBoundingClientRect();
    const cs = getComputedStyle(nav);
    const rola = nav.scrollWidth > nav.clientWidth + 1;
    const mais = { antes: nav.scrollLeft > 1, depois: nav.scrollLeft < nav.scrollWidth - nav.clientWidth - 1 };
    const mascara = (cs.maskImage || cs.webkitMaskImage || 'none') !== 'none';
    // o esmaecido de cada ponta: só vale com a máscara, e só do lado em que há mais para rolar
    const esmaece = {
      antes: mascara && mais.antes ? parseFloat(cs.getPropertyValue('--esmaecer-antes')) || 0 : 0,
      depois: mascara && mais.depois ? parseFloat(cs.getPropertyValue('--esmaecer-depois')) || 0 : 0,
    };
    const links = [...nav.querySelectorAll(':scope > a')].filter((a) => getComputedStyle(a).display !== 'none');
    const itens = [
      ...links.map((a) => [a.classList[0], a.querySelector('.caminho-icone svg').getBoundingClientRect()]),
    ];
    // cortado em seco: parte dentro, parte fora, e a parte de dentro passa do esmaecido daquela ponta
    const cortados = itens
      .filter(([, r]) => r.right > n.left + 0.5 && r.left < n.right - 0.5)
      .filter(([, r]) => (r.left < n.left - 0.5 && r.right > n.left + esmaece.antes + 0.5) || (r.right > n.right + 0.5 && r.left < n.right - esmaece.depois - 0.5))
      .map(([id, r]) => [id, Math.round(r.left - n.left), Math.round(n.right - r.right)]);
    const agora = nav.querySelector('a[aria-current]');
    const fundo = agora.querySelector('.caminho-icone');
    const f = fundo.getBoundingClientRect();
    const ic = fundo.querySelector('svg').getBoundingClientRect();
    const t = agora.getBoundingClientRect();
    const centro = (a) => {
      const r = a.querySelector('.caminho-icone svg').getBoundingClientRect();
      return r.left + r.width / 2;
    };
    // de ícone a ícone, entre vizinhos sem a bolinha no meio
    const vaos = links.slice(1).map((a, i) => (links[i].nextElementSibling === a ? centro(a) - centro(links[i]) : 0));
    const tinta = (e) => getComputedStyle(e).backgroundColor;
    return {
      rola,
      mais,
      esmaece,
      cortados,
      aVista: f.left >= n.left + esmaece.antes - 0.5 && f.right <= n.right - esmaece.depois + 0.5,
      onde: [Math.round(f.left - n.left), Math.round(n.right - f.right)],
      toque: links.map((a) => [a.getBoundingClientRect().width, a.getBoundingClientRect().height]),
      // quanto a área de cada caminho cobre a do vizinho
      coberto: Math.max(0, ...links.slice(1).map((a, i) => links[i].getBoundingClientRect().right - a.getBoundingClientRect().left)),
      fundo: [f.width, f.height],
      folga: [ic.left - f.left, f.right - ic.right, ic.top - f.top, f.bottom - ic.bottom],
      dentro: f.left >= t.left - 0.5 && f.right <= t.right + 0.5 && f.top >= t.top - 0.5 && f.bottom <= t.bottom + 0.5,
      pintado: tinta(fundo) !== 'rgba(0, 0, 0, 0)',
      linkPintado: tinta(agora) !== 'rgba(0, 0, 0, 0)',
      raio: parseFloat(getComputedStyle(fundo).borderTopLeftRadius) || 0,
      maiorVao: Math.max(0, ...vaos),
    };
  });

/** As conferências da rolagem do menu no celular (#313), num ponto da rolagem. */
function conferirARolagem(r, onde, estilo) {
  assert.deepEqual(r.cortados, [], `${onde}: nenhum ícone cortado em seco nas pontas da rolagem (${JSON.stringify(r)})`);
  assert.ok(r.aVista, `${onde}: a tela aberta à vista, fora do esmaecido (${JSON.stringify(r.onde)}, esmaecido ${JSON.stringify(r.esmaece)})`);
  for (const [l, a] of r.toque) assert.ok(l >= 36 && a >= 44, `${onde}: cada caminho com 36×44 px de toque (${l}×${a})`);
  assert.ok(r.maiorVao <= 38, `${onde}: o vão entre os ícones menor que os 44 px de antes (${r.maiorVao})`);
  assert.ok(r.coberto <= 0.5, `${onde}: a área de um caminho não cobre a do vizinho (${r.coberto})`);
  assert.ok(r.pintado && !r.linkPintado, `${onde}: o fundo tingido no ícone, não no quadrado do toque`);
  assert.ok(r.dentro, `${onde}: o fundo tingido dentro do quadrado do toque`);
  for (const lado of r.folga) assert.ok(lado >= 5.5 && lado <= 8.5, `${onde}: o fundo justo ao ícone, com 6 a 8 px de folga (${r.folga})`);
  // o Retrô e o Cyberpunk não têm raio em nada (estilosVisuais.css)
  if (estilo === 'retro' || estilo === 'cyber') assert.equal(r.raio, 0, `${onde}: no ${estilo === 'retro' ? 'Retrô' : 'Cyberpunk'}, o fundo sem raio`);
  else assert.ok(r.raio > 0, `${onde}: o fundo com o raio do estilo`);
}

/** O topo no celular (#311, #313), a 390 e a 360 px, como designer e como administradora (que tem as três áreas e
    mais telas, e o menu rola de lado): o seletor do "ver como" (só do Administrador, #276/#326; a designer não tem) é
    só a setinha, centrada na caixa de 44 px, com o papel visto no title e no aria-label; a setinha, os ícones do menu, a bolinha separadora, a lupa e o perfil no mesmo eixo
    (o centro vertical, com 1 px de tolerância). A rolagem do menu (#313): nenhum ícone cortado em seco nas pontas, a
    tela aberta à vista (depois que a letra do estilo carrega, ao girar o aparelho e ao voltar), o vão menor e o fundo
    do aberto justo ao ícone. Com TOPO=pasta, as capturas do topo (com zoom: densidade 3), rolado como abre, ao início e
    ao fim. */
async function topoNoCelular(b, s, estilo, modo) {
  const nome = `${estilo}-${modo}`;
  for (const [quem, email] of [['designer', LIA], ['admin', CHEFE]]) for (const largura of [390, 360]) {
    const { ctx, p, erros } = await abrir(b, s, email, '#/designer/producoes', { modo, celular: true });
    await p.setViewportSize({ width: largura, height: 844 });
    await p.locator('.barra-topo nav.caminhos-do-topo a.aberto').waitFor();
    await p.evaluate(() => document.fonts.ready);
    await quieta(p);
    const onde = `${nome}, ${quem}, celular a ${largura} px`;
    // a captura vem antes das conferências (serve também para o antes)
    if (TOPO && (estilo === 'classico' || modo === 'claro')) {
      mkdirSync(TOPO, { recursive: true });
      const zoom = await b.newContext({ viewport: { width: largura, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', colorScheme: modo === 'escuro' ? 'dark' : 'light', extraHTTPHeaders: { 'cf-access-authenticated-user-email': email } });
      await zoom.addCookies([{ name: 'e2e-email', value: encodeURIComponent(email), url: s.url }]);
      await zoom.route('**/api/vocabulario', (rt) => rt.fulfill({ json: { programas: [], redatores: [], editores: [], pauta: [] } }));
      const z = await zoom.newPage();
      await z.goto(`${s.url}#/designer/producoes`);
      await z.locator('.barra-topo nav.caminhos-do-topo a.aberto').waitFor();
      await z.evaluate(() => document.fonts.ready);
      await quieta(z);
      await z.waitForTimeout(300);
      const clip = { x: 0, y: 0, width: largura, height: 60 };
      await z.screenshot({ path: join(TOPO, `celular-${largura}-${quem}-${nome}.png`), clip });
      const rolar = async (ponta) => {
        await z.evaluate((fim) => {
          const n = document.querySelector('.barra-topo nav.caminhos-do-topo');
          n.scrollLeft = fim ? n.scrollWidth : 0;
        }, ponta === 'fim');
        await z.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
        await z.screenshot({ path: join(TOPO, `celular-${largura}-${quem}-${nome}-${ponta}.png`), clip });
      };
      if (await z.evaluate(() => { const n = document.querySelector('.barra-topo nav.caminhos-do-topo'); return n.scrollWidth > n.clientWidth + 1; })) {
        await rolar('inicio');
        await rolar('fim');
      }
      await zoom.close();
    }
    if (quem === 'designer') assert.equal(await p.locator('.barra-topo .seletor-area').count(), 0, `${onde}: o "ver como" é só do Administrador`);
    if (quem === 'admin') {
      const r = await p.evaluate(() => {
        const barra = document.querySelector('.barra-topo');
        const meio = (e) => {
          const c = e.getBoundingClientRect();
          return c.top + c.height / 2;
        };
        const seletor = barra.querySelector('.seletor-area');
        const visiveis = [...seletor.children].filter((e) => getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().width > 0);
        const seta = seletor.querySelector(':scope > svg');
        const cs = seletor.getBoundingClientRect();
        const ss = seta.getBoundingClientRect();
        const nav = barra.querySelector('nav.caminhos-do-topo');
        const icones = [...nav.querySelectorAll(':scope > a')].filter((a) => getComputedStyle(a).display !== 'none').map((a) => [a.classList[0], meio(a.querySelector('.caminho-icone svg'))]);
        return {
          visiveis: visiveis.length,
          rotulo: seletor.getAttribute('aria-label'),
          dica: seletor.getAttribute('data-dica'),
          caixa: [cs.width, cs.height],
          folga: [ss.left - cs.left, cs.right - ss.right, ss.top - cs.top, cs.bottom - ss.bottom],
          eixos: [['seta', meio(seta)], ...icones, ['lupa', meio(barra.querySelector('.lupa-do-topo svg'))], ['perfil', meio(barra.querySelector('.perfil-botao'))]],
        };
      });
      assert.equal(r.visiveis, 1, `${onde}: o seletor de área só com a setinha`);
      // #276/#326: o seletor é o "ver como" do Administrador; o papel visto vai no aria-label e no title
      assert.equal(r.rotulo, 'Ver o PROMeiro como: Administrador. Trocar', `${onde}: o papel visto no aria-label do seletor`);
      assert.equal(r.dica, 'Ver o PROMeiro como: Administrador', `${onde}: o papel visto no title do seletor`);
      assert.ok(r.caixa[0] >= 44 && r.caixa[1] >= 44, `${onde}: o seletor com 44 px de toque (${r.caixa})`);
      assert.ok(Math.abs(r.folga[0] - r.folga[1]) <= 1 && Math.abs(r.folga[2] - r.folga[3]) <= 1, `${onde}: a setinha no meio da caixa (${r.folga})`);
      const eixo = r.eixos[0][1];
      const fora = r.eixos.filter(([, y]) => Math.abs(y - eixo) > 1);
      assert.deepEqual(fora, [], `${onde}: a setinha, os ícones, a bolinha, a lupa e o perfil no mesmo eixo (${JSON.stringify(r.eixos)})`);
    }
    // a rolagem (#313): como abre (com a letra do estilo já carregada), nas duas pontas e depois de girar o aparelho
    const quadros = () => p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    const comoAbre = await lerARolagem(p);
    conferirARolagem(comoAbre, `${onde}, como abre`, estilo);
    if (quem === 'admin' && largura === 360) assert.ok(comoAbre.rola, `${onde}: a administradora tem mais telas, e o menu rola`);
    for (const ponta of ['inicio', 'fim']) {
      await p.evaluate((fim) => {
        const n = document.querySelector('.barra-topo nav.caminhos-do-topo');
        n.scrollLeft = fim ? n.scrollWidth : 0;
      }, ponta === 'fim');
      await quadros();
      const r = await lerARolagem(p);
      assert.deepEqual(r.cortados, [], `${onde}, rolado até o ${ponta}: nenhum ícone cortado em seco (${JSON.stringify(r)})`);
      if (r.rola) assert.equal(ponta === 'inicio' ? r.esmaece.antes : r.esmaece.depois, 0, `${onde}, rolado até o ${ponta}: sem esmaecido na ponta que chegou ao fim`);
    }
    // girar o aparelho (rolado longe da tela aberta) e voltar: a tela aberta volta à vista
    await p.evaluate(() => {
      const n = document.querySelector('.barra-topo nav.caminhos-do-topo');
      n.scrollLeft = n.scrollWidth;
    });
    await p.setViewportSize({ width: 844, height: largura });
    await quadros();
    await quieta(p);
    await p.evaluate(() => {
      const n = document.querySelector('.barra-topo nav.caminhos-do-topo');
      n.scrollLeft = n.scrollWidth;
    });
    await p.setViewportSize({ width: largura, height: 844 });
    await quadros();
    await quieta(p);
    conferirARolagem(await lerARolagem(p), `${onde}, depois de girar e voltar`, estilo);
    // a largura muda de novo (como a letra que alarga o logo), rolado até o fim: a tela aberta volta à vista
    await p.evaluate(() => {
      const n = document.querySelector('.barra-topo nav.caminhos-do-topo');
      n.scrollLeft = n.scrollWidth;
    });
    await p.setViewportSize({ width: largura - 12, height: 844 });
    await quadros();
    await quieta(p);
    conferirARolagem(await lerARolagem(p), `${onde}, rolado ao fim e a largura mudou`, estilo);
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth), false, `${onde}: nada vaza da página`);
    assert.deepEqual(erros, [], `${onde}: sem erro na página do topo`);
    await ctx.close();
  }
  console.log(`  ✓ ${nome}: o topo no celular (390 e 360 px, designer e admin), a setinha e tudo no mesmo eixo; a rolagem sem ícone cortado, a tela aberta à vista, o vão menor e o fundo justo`);
}

const NOMES = { classico: 'Clássico', gradientes: 'Gradientes', careta: 'Careta', retro: 'Retrô 8-bit', cyber: 'Cyberpunk' };

/** A escolha nas Preferências fica lembrada: a Lia escolhe, recarrega e o tema continua; o do Bruno continua o dele. */
async function escolhaLembrada(b, s) {
  await lembrar(s, LIA, 'classico');
  await lembrar(s, BRUNO, 'classico');
  const { ctx, p, erros } = await abrir(b, s, LIA, '#/designer/producoes', { modo: 'claro' });
  assert.equal(await estiloNaRaiz(p), null, 'sem escolha, o Clássico: nenhum data-estilo');
  await abrirPreferencias(p);
  for (const estilo of ['careta', 'cyber']) {
    await escolherNoBalao(p.locator('.cfg .escolha-estilo'), estilo);
    await p.waitForFunction((e) => document.documentElement.getAttribute('data-estilo') === e, estilo);
  }
  // a escolha chega ao servidor
  await p.waitForFunction(async () => ((await (await fetch('/api/eu')).json()).preferencias ?? {})['tema.estilo'] === 'cyber');
  await p.reload();
  await p.locator('.barra-topo .perfil').first().waitFor();
  assert.equal(await estiloNaRaiz(p), 'cyber', 'depois de recarregar, o Cyberpunk continua');
  // sem a cópia do navegador, quem manda é o servidor
  await p.evaluate(() => localStorage.removeItem('promeiro.estilo'));
  await p.reload();
  await p.locator('.cfg[data-pagina="preferencias"]').waitFor();
  await p.waitForFunction(() => document.documentElement.getAttribute('data-estilo') === 'cyber');
  assert.deepEqual(erros, []);
  await ctx.close();
  const bruno = await abrir(b, s, BRUNO, '#/designer/producoes', { modo: 'claro' });
  await bruno.p.locator('.prod-card').first().waitFor();
  assert.equal(await estiloNaRaiz(bruno.p), null, 'o tema é da Lia: o Bruno continua no Clássico');
  await bruno.ctx.close();
  // de volta ao Clássico pelas Preferências: a raiz fica sem o atributo
  const volta = await abrir(b, s, LIA, '#/designer/producoes', { modo: 'claro' });
  await abrirPreferencias(volta.p);
  await escolherNoBalao(volta.p.locator('.cfg .escolha-estilo'), 'classico');
  await volta.p.waitForFunction(() => !document.documentElement.hasAttribute('data-estilo'));
  await volta.ctx.close();
  console.log('  ✓ a escolha nas Preferências fica lembrada depois de recarregar, por pessoa');
}

module.exports = { montar, lembrar, abrir, quieta, LIA, BRUNO, RITA, CHEFE, ROTEIRO };

/**
 * As partes da rodada (#554), com `PARTE=raio,hoje`: `topo` (o menu do topo nas larguras e no celular), `telas` (as telas
 * principais, o perfil e a escolha lembrada), `raio` (o raio e o risco de cada estilo, o `raio-e-risco.cjs`) e `hoje`
 * (o Hoje de cada papel nas 10 combinações, o `hoje/estilos.cjs`; `hoje-editor`, `hoje-escala`… só um papel). Sem
 * `PARTE`, rodam as três primeiras e, no modo visual (`E2E_MODO=visual` ou `CAPTURAS`), também o `hoje`, cada uma num processo. O antigo
 * `SO_TOPO=1` é `PARTE=topo`.
 */
function partesPedidas() {
  const pedidas = (process.env.PARTE ?? (SO_TOPO ? 'topo' : '')).split(',').map((x) => x.trim()).filter(Boolean);
  const nomesDoHoje = PARTES_DO_HOJE.map((x) => `hoje-${x.nome}`);
  const conhecidas = ['topo', 'telas', 'raio', 'hoje', ...nomesDoHoje];
  const erradas = pedidas.filter((x) => !conhecidas.includes(x));
  if (erradas.length) {
    console.error(`PARTE=${erradas.join(',')}: não conheço. As partes: ${conhecidas.join(', ')}.`);
    process.exit(2);
  }
  const todas = pedidas.length ? pedidas : ['topo', 'telas', 'raio', ...(visual() ? ['hoje'] : [])];
  return {
    volta: (nome) => todas.includes(nome),
    hoje: PARTES_DO_HOJE.filter((x) => todas.includes('hoje') || todas.includes(`hoje-${x.nome}`)),
  };
}

if (require.main === module) (async () => {
  // sem PARTE, cada parte roda num processo (dois ao mesmo tempo): numa volta só, passava dos 10 minutos
  if (!process.env.PARTE && !SO_TOPO) {
    const nomes = ['topo', 'telas', 'raio', ...(visual() ? ['hoje'] : [])];
    const { ruins } = await orquestrar(nomes.map((nome) => ({ nome, comando: process.execPath, args: [__filename], env: { PARTE: nome } })), { limite: 2, rotulo: 'parte' });
    process.exit(ruins.length ? 1 : 0);
  }
  const partes = partesPedidas();
  const { raioERisco } = require('./raio-e-risco.cjs');
  const volta = ['topo', 'telas', 'raio'].some(partes.volta);
  const s = volta ? await montar() : null;
  const b = volta ? await chromium.launch() : null;
  let falhou = false;
  try {
    if (volta)
      for (const estilo of ESTILOS) for (const modo of MODOS) {
        if (!ANTES) for (const e of [LIA, BRUNO, RITA, CHEFE]) await lembrar(s, e, estilo);
        if (partes.volta('topo')) {
          await topoNasLarguras(b, s, estilo, modo);
          await topoNoCelular(b, s, estilo, modo);
        }
        if (partes.volta('telas')) await umaCombinacao(b, s, estilo, modo);
        if (partes.volta('raio') && !ANTES) await raioERisco(b, s, estilo, modo);
      }
    if (partes.volta('telas') && !ANTES) await escolhaLembrada(b, s);
    // o Hoje de cada papel: cada parte monta o palco dela e passa pelas 10 combinações (`estilos.cjs`)
    for (const parte of partes.hoje) {
      const ini = Date.now();
      await require(`./hoje/${parte.arquivo}`).rodar({ soOsEstilos: true });
      console.log(`  ✓ o Hoje (${parte.papel}) nas 10 combinações de estilo e tema (${((Date.now() - ini) / 1000).toFixed(1).replace('.', ',')} s)`);
    }
    console.log('e2e temas: ok');
  } catch (e) {
    falhou = true;
    console.error(e);
  } finally {
    await b?.close();
    await s?.descer();
  }
  process.exit(falhou ? 1 : 0);
})();
