// Ponta a ponta do "próximo da fila" com duas pessoas ao mesmo tempo, rodado à parte do vitest: `npm run e2e:proximo`.
//
// O bug: duas pessoas revisavam; quando uma enviou o roteiro dela, o PROMeiro a levou para o próximo da fila, que era
// justamente o que a outra estava revisando. A regra (proximoParaRevisar): o próximo é o que ninguém revisou e ninguém
// está com aberto agora. Aqui: a Ana abre o roteiro 2; a Bia envia o 1 e vai para o 3, não para o 2. Depois a Bia abre
// o 2 à mão: entra normalmente (a edição simultânea) e vê o aviso discreto de que a Ana está revisando.
//
// Sobe o servidor e o Vite como os outros e2e (banco temporário, dados fictícios, o Trello e o Teable falsos). Cada
// pessoa é um contexto do navegador com o próprio e-mail (no cabeçalho e no cookie que o WebSocket leva).
//
// Precisa do Playwright com o Chromium. Instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:proximo
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { subir } = require('./tour.e2e.cjs');
const { trelloFalso } = require('./editor-celular.e2e.cjs');
const { acimaDaBarra, caberiaACaixinha } = require('./no-pe.cjs');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:proximo');
  process.exit(2);
}

// o nome vem do e-mail (sem o acento), como o servidor monta para quem entra pelo Access
const ANA = { email: 'ana.ficticia@exemplo.com', nome: 'Ana Ficticia' };
const BIA = { email: 'bia.ficticia@exemplo.com', nome: 'Bia Ficticia' };
const DONO = 'redacao.ficticia@exemplo.com';
/** O servidor segura o Enviar até o prazo do desfazer passar (servidor/envio-segurado.mjs). */
const ESPERA_DO_ENVIO = 10_000;
const VOCAB = {
  programas: [{ nome: 'Programa Fictício', chaves: ['CHAMADA'], categoria: 'variedades' }],
  redatores: ['Redator Fictício'],
  editores: ['Bruno Teixeira'],
  pauta: [],
};
const isoLocal = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const cabecalho = (email) => ({ 'content-type': 'application/json', 'cf-access-authenticated-user-email': email });

/** Três roteiros fictícios para revisar (sem editor), um por dia: o 1 amanhã, o 2 depois, o 3 depois do 2. */
async function semear(api, quais = [1, 2, 3], dono = DONO) {
  const hoje = new Date();
  for (const n of quais) {
    const id = `proximo${n}`;
    const dia = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + n);
    const claquete = `CHAMADA_PROXIMO_${n}_${dia.getDate()}/${dia.getMonth() + 1}`;
    const meta = { claquete, titulo: `Próximo ${n}`, programa: 'Programa Fictício', tipoPrograma: 'variedades', dataExibicao: isoLocal(dia), capitulo: null, edicao: '', praca: 'RJ', redator: 'Redator Fictício', editor: '', locutor: '', selo: '', duracaoAlvoSeg: 30, duracaoModo: 'fechar', layout: 'padrao', status: 'rascunho', revisar: ['Sem data'] };
    const doc = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'LOC: ' }, { type: 'text', text: `ARTE ${n}`, marks: [{ type: 'arte', attrs: { id: `a${n}`, subtipo: '', sugerido: false } }] }] }] };
    const agora = new Date().toISOString();
    const r = await fetch(`${api}/roteiros/${id}`, { method: 'PUT', headers: cabecalho(dono), body: JSON.stringify({ roteiro: { id, meta, doc, revisao: 1, criadoEm: agora, atualizadoEm: agora, publico: dono === DONO }, nArtes: 1 }) });
    if (!r.ok) throw new Error(`semear ${id}: ${r.status} ${await r.text()}`);
  }
  // as duas já viram o tour: o convite não cobre o editor
  for (const p of [ANA, BIA]) await fetch(`${api}/eu/tour`, { method: 'POST', headers: cabecalho(p.email) });
}

/** Uma pessoa num contexto próprio do navegador, já no editor do roteiro, com o texto chegado da sala. */
async function abrirComo(navegador, url, pessoa, id, { pelaFila = false, viewport = { width: 1440, height: 900 }, tema = 'light' } = {}) {
  const ctx = await navegador.newContext({ viewport, colorScheme: tema, ...(CAPTURAS ? { deviceScaleFactor: 2 } : {}), extraHTTPHeaders: { 'cf-access-authenticated-user-email': pessoa.email } });
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(pessoa.email), url }]);
  await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(pelaFila ? `${url}#/designer` : `${url}#/r/${id}`);
  if (pelaFila) await abrirPelaFila(p, id);
  await esperarTexto(p, id);
  return { ctx, p, erros };
}

/** O Revisar da ficha, na Fila. */
async function abrirPelaFila(p, id) {
  await p.locator('.ficha', { hasText: `PROXIMO_${id.replace('proximo', '')}` }).getByRole('button', { name: /^(Revisar|Abrir)$/ }).click({ timeout: 20000 });
  await p.waitForFunction((h) => location.hash === h, `#/r/${id}`);
}
/** Manda pelo resumo, com o Enter. */
async function mandar(p) {
  await p.locator('.acao-principal button', { hasText: 'Enviar' }).click();
  await p.locator('.resumo-do-mandar').waitFor({ timeout: 5000 });
  await p.keyboard.press('Enter');
}

/** O texto do roteiro chegou da sala e a folha está liberada (veja a nota sobre o modo estrito em editor-celular). */
async function esperarTexto(p, id) {
  const n = id.replace('proximo', '');
  const chegou = await p.waitForSelector(`.texto u.arte[data-id="a${n}"]`, { timeout: 45000 }).then(() => true, () => false);
  if (!chegou) throw new Error(`o texto de ${id} não chegou da sala`);
  await p.waitForFunction(() => !document.querySelector('[inert] ol.artes'), null, { timeout: 20000 });
}

/** Quem o servidor diz que está em cada roteiro, como a pessoa vê. */
async function noRoteiro(api, email) {
  return (await fetch(`${api}/no-roteiro`, { headers: cabecalho(email) })).json();
}

const CAPTURAS = process.env.CAPTURAS || '';
const capturar = async (p, nome) => {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  await p.waitForTimeout(400);
  await p.screenshot({ path: join(CAPTURAS, `${nome}.png`) });
};

/** #645: a linha do tempo das edições (só no roteiro que é de uma pessoa só) fica livre da caixinha. */
async function linhaDoTempo(navegador) {
  const s = await subir({ trello: trelloFalso(), env: { ACESSO: 'privado' } });
  let ana;
  try {
    await semear(s.api, [1], ANA.email);
    ana = await abrirComo(navegador, s.url, ANA, 'proximo1');
    await ana.p.locator('.cadeado-do-texto').click();
    await ana.p.locator('.texto p').last().click();
    await ana.p.keyboard.type(' MAIS');
    await ana.p.locator('.linha-do-tempo').waitFor({ timeout: 5000 });
    await caberiaACaixinha(ana.p, '.linha-do-tempo', 'a linha do tempo das edições');
    await capturar(ana.p, 'linha-do-tempo-1440-claro');
    console.log('ok: a caixinha fica acima da linha do tempo das edições');

    // o envio que parou no meio (a queda do servidor): a ficha avisa, com o link do card e o Completar
    s.db
      .prepare("INSERT INTO envios (roteiro_id, estado, card_id, url, avisos, em, por_email, por_nome, no_meio) VALUES ('proximo1', 'herdado', 'cardFalso1', 'https://trello.com/c/FALSO1', '[]', ?, ?, ?, '{\"oque\":\"envio\",\"itens\":[\"ARTE 1\"]}')")
      .run(new Date().toISOString(), ANA.email, ANA.nome);
    await ana.p.goto(`${s.url}#/designer`);
    await ana.p.reload();
    const aviso = ana.p.locator('.ficha .pendencia', { hasText: 'O envio parou no meio, confira o card' });
    await aviso.waitFor({ timeout: 20000 });
    assert.equal(await aviso.getByRole('link', { name: 'Abrir o card' }).getAttribute('href'), 'https://trello.com/c/FALSO1');
    await aviso.getByRole('button', { name: 'Completar' }).waitFor();
    assert.equal(await ana.p.locator('.conta-filtro', { hasText: /pronto/ }).count(), 0, 'o roteiro parado não conta como pronto');
    await ana.p.locator('.conta-filtro', { hasText: '1 para revisar' }).waitFor();
    assert.equal(await ana.p.locator('.ficha-marca.ok').count(), 0, 'a bolinha da ficha parada é a de quem pede ação');
    for (const largura of [1440, 820, 390])
      for (const tema of ['light', 'dark']) {
        await ana.p.setViewportSize({ width: largura, height: 900 });
        await ana.p.emulateMedia({ colorScheme: tema });
        await capturar(ana.p, `envio-que-parou-${largura}-${tema}`);
      }
    console.log('ok: a Fila avisa do envio que parou no meio, com o link do card e o Completar');
  } finally {
    await ana?.ctx.close();
    // a sala fecha antes do banco
    await new Promise((ok) => setTimeout(ok, 1000));
    await s.descer();
  }
}

async function principal() {
  const falso = trelloFalso();
  const s = await subir({ trello: falso });
  const navegador = await chromium.launch();
  try {
    await semear(s.api);
    // a Ana abre o 2 e fica nele
    const ana = await abrirComo(navegador, s.url, ANA, 'proximo2');
    for (let t = Date.now(); !(await noRoteiro(s.api, BIA.email)).proximo2 && Date.now() - t < 10000; ) await ana.p.waitForTimeout(200);
    assert.deepEqual((await noRoteiro(s.api, BIA.email)).proximo2, [{ nome: ANA.nome, email: ANA.email }], 'o servidor conta a Ana no roteiro 2');
    // o 2 continua sem revisão: quem o tira do caminho da Bia é a presença da Ana. Abrir grava sozinho o "o que pede
    // revisão" recalculado (o "Sem data" sai, o roteiro tem data); espera essa gravação chegar, que não é revisão (#638)
    const revisarNoServidor = async () => (await (await fetch(`${s.api}/roteiros/proximo2`, { headers: cabecalho(BIA.email) })).json())?.meta?.revisar;
    for (let t = Date.now(); (await revisarNoServidor())?.length && Date.now() - t < 10000; ) await ana.p.waitForTimeout(200);
    assert.deepEqual(await revisarNoServidor(), [], 'a gravação de abrir chegou ao servidor');
    const lista = await (await fetch(`${s.api}/roteiros`, { headers: cabecalho(BIA.email) })).json();
    assert.equal(lista.find((r) => r.id === 'proximo2')?.revisadoPor ?? null, null, 'o roteiro 2 ainda não foi revisado por ninguém');

    // a Bia abre o 1 e envia: vai para o 3, não para o 2
    const bia = await abrirComo(navegador, s.url, BIA, 'proximo1', { pelaFila: true });
    // B-S1 (a auditoria de 22/12/2026): o Enviar abre antes o resumo do que vai; nada sai até o Enter (ou o botão dele)
    const cards = () => falso.pedidos.filter((x) => x.url.pathname.replace('/1', '') === '/cards' && x.metodo === 'POST').length;
    await bia.p.locator('.acao-principal button', { hasText: 'Enviar' }).click();
    const resumo = bia.p.locator('.resumo-do-mandar');
    await resumo.waitFor({ timeout: 5000 });
    assert.match(await resumo.innerText(), /Pronto para enviar[\s\S]*Artes[\s\S]*Complexidade/i, 'o resumo diz o que vai: as artes e a complexidade');
    // o tempo é o assunto: nada pode sair para o Trello enquanto o resumo só está aberto
    await bia.p.waitForTimeout(600);
    assert.equal(cards(), 0, 'o clique no Enviar só abre o resumo: nada foi para o Trello');
    assert.equal(await bia.p.evaluate(() => location.hash), '#/r/proximo1', 'e a Bia continua no 1');
    await resumo.locator('.resumo-do-mandar-pe .botao-texto', { hasText: 'Cancelar' }).click();
    await resumo.waitFor({ state: 'detached', timeout: 5000 });
    assert.equal(cards(), 0, 'o Cancelar fecha sem mandar');
    await bia.p.locator('.acao-principal button', { hasText: 'Enviar' }).click();
    await resumo.waitFor({ timeout: 5000 });
    await bia.p.keyboard.press('Enter');
    await bia.p.waitForFunction(() => /#\/r\/proximo[23]$/.test(location.hash), null, { timeout: 30000 });
    assert.equal(await bia.p.evaluate(() => location.hash), '#/r/proximo3', 'depois de enviar o 1, a Bia vai para o 3 (o 2 está com a Ana)');
    // #645: o Desfazer continua à vista no próximo; nada saiu ainda, e ele leva de volta ao roteiro certo
    const caixinhas = bia.p.locator('.desfazer-pilha .desfazer');
    await caixinhas.waitFor();
    // (o ambiente do teste não diz ao navegador que há Trello; com ele, a frase é "vai para o Trello")
    assert.match(await caixinhas.innerText(), /PROXIMO_1[\s\S]*vai para a Produção\.[\s\S]*Desfazer/);
    assert.equal(cards(), 0, 'no prazo do desfazer, nada foi para o Trello');
    await capturar(bia.p, 'desfazer-no-proximo-1440-claro');
    await acimaDaBarra(bia.p, '.estatisticas', '1440');
    await bia.p.setViewportSize({ width: 820, height: 1180 });
    await acimaDaBarra(bia.p, '.estatisticas', '820');
    await bia.p.setViewportSize({ width: 390, height: 844 });
    await acimaDaBarra(bia.p, '.barra-enviar', '390');
    // o botão só vem com o roteiro carregado
    await bia.p.locator('.barra-enviar button', { hasText: 'Enviar' }).waitFor();
    const noEnviar = await bia.p.evaluate(() => {
      const botao = [...document.querySelectorAll('.barra-enviar button')].find((b) => /Enviar/.test(b.innerText));
      const r = botao.getBoundingClientRect();
      return botao.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
    });
    assert.ok(noEnviar, '390: o toque no meio do Enviar é do Enviar, não da caixinha');
    await bia.p.setViewportSize({ width: 1440, height: 900 });
    await caixinhas.locator('.desfazer-botao').click();
    await bia.p.waitForFunction(() => location.hash === '#/r/proximo1');
    await esperarTexto(bia.p, 'proximo1');
    await caixinhas.waitFor({ state: 'detached' });
    await bia.p.locator('.acao-principal button', { hasText: 'Enviar' }).waitFor();
    await bia.p.waitForTimeout(ESPERA_DO_ENVIO + 1500);
    assert.equal(cards(), 0, 'desfeito, nenhum card nasce depois do prazo');
    console.log('ok: a Ana no 2; a Bia envia o 1 e vai para o 3; o Desfazer leva de volta ao 1, e nada foi para o Trello');

    // de novo, agora sem desfazer. O 3, já aberto, pode ainda pedir revisão ou não (depende de a gravação de abrir ter saído
    // antes do Desfazer): se abrir, ela manda ele também. Sem próximo (o 2 está com a Ana), volta para a Fila
    await mandar(bia.p);
    await bia.p.waitForFunction(() => /#\/(r\/proximo3|designer)$/.test(location.hash), null, { timeout: 30000 });
    const mandados = (await bia.p.evaluate(() => location.hash)) === '#/designer' ? 1 : 2;
    if (mandados === 2) {
      await esperarTexto(bia.p, 'proximo3');
      await mandar(bia.p);
      await bia.p.waitForFunction(() => location.hash === '#/designer', null, { timeout: 30000 });
    }
    for (let t = Date.now(); cards() < mandados && Date.now() - t < 30000; ) await bia.p.waitForTimeout(250);
    await bia.p.waitForTimeout(1500);
    assert.equal(cards(), mandados, 'um card só de cada');
    console.log(`ok: sem próximo, o Enviar volta para a Fila; sem desfazer, um card só de cada nasce depois do prazo (${mandados})`);

    // abrir à mão o roteiro da Ana continua livre, com o aviso discreto
    await bia.p.goto(`${s.url}#/r/proximo2`);
    await esperarTexto(bia.p, 'proximo2');
    await bia.p.waitForSelector('.avisos .aviso:has-text("Ana está revisando este roteiro.")', { timeout: 10000 });
    console.log('ok: a Bia abre o 2 à mão, entra e vê "Ana está revisando este roteiro."');

    // #638: abrir não é revisar, mas mexer é. A Ana, que abriu o 2 sem mexer, sobe a complexidade da arte (o texto da
    // revisão fica travado): daí em diante as gravações dela assinam, e o servidor a marca como quem revisou (cai se o
    // "automatico" for sempre)
    const revisadoPor = async () => (await (await fetch(`${s.api}/roteiros`, { headers: cabecalho(BIA.email) })).json()).find((r) => r.id === 'proximo2')?.revisadoPor ?? null;
    assert.equal(await revisadoPor(), null, 'a Bia abriu o 2 e ninguém revisou ainda');
    await ana.p.locator('ol.artes button.cx').first().click();
    for (let t = Date.now(); !(await revisadoPor()) && Date.now() - t < 15000; ) await ana.p.waitForTimeout(200);
    assert.deepEqual(await revisadoPor(), { nome: ANA.nome, email: ANA.email }, 'a Ana mexeu no 2: o servidor a marca como quem revisou');
    console.log('ok: abrir sem mexer não marca ninguém; a Ana mexe no 2 e o servidor a marca como quem revisou');

    assert.deepEqual(ana.erros, [], 'erros na página da Ana');
    assert.deepEqual(bia.erros, [], 'erros na página da Bia');
    await ana.ctx.close();
    await bia.ctx.close();
    await linhaDoTempo(navegador);
  } finally {
    await navegador.close();
    await s.descer();
  }
}

if (require.main === module)
  principal().then(
    () => process.exit(0),
    (e) => {
      console.error(e);
      process.exit(1);
    },
  );
