// Os cadastros: o código desligado, as versões à mão, a claquete e o ligar.
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { rolagemNosCantos, semCheckVerde, escolherNoBalao, valorDoBalao } = require('../coerencia.cjs');
const { CAPTURAS, CHEFE, COMPUTADOR, LIA, PARAGRAFO, VOCAB, abrir, abrirAsPracas, assentou, capturar, cardDe, devices, dm, ha, ladoALado, versoesNosCards } = require('./comum.cjs');
const { esquemasDaRodada } = require('../variantes.cjs');

/**
 * "Mostrar o código das versões" desligado (#152), de outra pessoa (a escolha é de cada um, guardada pela rota das
 * preferências; o menu do perfil é conferido no e2e da Pauta e no da agenda): a tela de produções mostra só o nome, no
 * computador e no celular, sem etiqueta nenhuma.
 */
async function oCodigoDesligado(navegador, url, api) {
  const RUI = 'rui.costa@exemplo.com';
  const r = await fetch(`${api}/eu/preferencias`, { method: 'PUT', headers: { 'cf-access-authenticated-user-email': RUI, 'content-type': 'application/json' }, body: JSON.stringify({ 'versoes.codigo': false }) });
  assert.equal(r.status, 200);
  await fetch(`${api}/eu/tour`, { method: 'POST', headers: { 'cf-access-authenticated-user-email': RUI } });
  const pasta = process.env.CAPTURAS_SUFIXO || '';
  for (const [onde, opcoes] of [['computador', { viewport: { width: 1920, height: 1000 } }], ['celular', { ...devices['iPhone 13'] }]]) {
    const { ctx, p, erros } = await abrir(navegador, url, opcoes, '#/designer/producoes', { email: RUI });
    await p.locator('.prod-card').first().waitFor();
    await versoesNosCards(p, `desligado, ${onde}`, false);
    if (pasta) {
      mkdirSync(pasta, { recursive: true });
      await p.screenshot({ path: join(pasta, `producoes-desligada-${onde}.png`), fullPage: onde === 'computador' });
    }
    assert.deepEqual(erros, []);
    await ctx.close();
  }
  console.log('ok: "Mostrar o código das versões" desligado: a tela de produções só com o nome, no computador e no celular');
}

/**
 * As versões à mão da claquete sem roteiro no PROMeiro (#154): o apelido é da claquete. "dar as versões" está escondido
 * (#156): a Produção aberta não edita as versões (a claquete sem versão nem mostra a linha delas). As versões guardadas à mão no Show da Noite (pela rota, como
 * antes) continuam no fim do nome, no topo dela e no card, com a origem "à mão" na dica; tiradas, o nome volta sem código.
 */
async function asVersoesAMaoSemRoteiro(navegador, url) {
  const { ctx, p, erros, aoTrello } = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 }, colorScheme: 'light' });
  const show = cardDe(p, 'Show da Noite');
  await show.waitFor();
  const nome = async () => (await show.locator('.prod-claquete').textContent()).replace(/\s+/g, ' ').trim();
  assert.equal(await nome(), `Show da Noite ${dm(3)} SP`, 'antes: sem código no nome');
  await show.locator('.prod-atracao, .prod-claquete-texto').first().click();
  const aberta = p.locator('.pa');
  await aberta.waitFor();
  const apelido = aberta.locator('.apelido-claquete');
  // #156: sem versão, a Produção aberta não mostra a linha das versões nem as dá; o apelido continua
  assert.equal(await apelido.locator('small', { hasText: 'versões' }).count(), 0, 'a Produção aberta sem a seção das versões');
  assert.equal(await aberta.getByRole('button', { name: /Editar as versões|dar as versões/ }).count(), 0, '"dar as versões" escondido');
  // #233: o apelido se dá pelo clique no título
  await aberta.locator(':is(.cu-colunas, .cu-corpo-do-card)').waitFor();
  assert.ok(await aberta.locator('button.cu-titulo').isVisible(), 'o apelido continua na Produção aberta, pelo título');
  // as versões à mão guardadas pela rota, como antes (a Produção do card)
  const producao = await show.getAttribute('data-producao');
  const guardar = (versoes) => p.evaluate(async ([id, v]) => (await fetch('/api/apelidos', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ producao: id, versoes: v }) })).status, [producao, versoes]);
  assert.equal(await guardar('PN'), 200, 'gravou pela Produção, sem roteiro');
  await p.keyboard.press('Escape');
  await p.reload();
  await show.locator('.sufixo-versoes').waitFor();
  assert.equal(await nome(), `Show da Noite ${dm(3)} SP (PN)`, 'o card: o código no fim do nome');
  assert.match(await show.locator('.sufixo-versoes').getAttribute('data-dica'), /feitas à mão/, 'o card: a dica diz à mão');
  await show.locator('.prod-atracao, .prod-claquete-texto').first().click();
  await aberta.waitFor();
  await aberta.locator('#prod-aberta-titulo .sufixo-versoes').waitFor();
  assert.equal((await aberta.locator('#prod-aberta-titulo').textContent()).replace(/\s+/g, ' ').trim(), `Show da Noite ${dm(3)} SP (PN)`, 'a Produção aberta: o código no fim do nome');
  assert.equal(await aberta.locator('.cu-cabeca').evaluate((e) => getComputedStyle(e).borderLeftWidth), '0px', 'sem unha');
  await capturar(p, '18-producao-aberta-versoes-a-mao');
  // tiradas: o nome volta sem código
  assert.equal(await guardar(''), 200);
  await p.keyboard.press('Escape');
  await p.reload();
  await show.waitFor();
  assert.equal(await nome(), `Show da Noite ${dm(3)} SP`, 'voltou ao inicial');
  assert.deepEqual(erros, []);
  assert.deepEqual(aoTrello, [], 'nada vai ao Trello');
  await ctx.close();
  console.log('ok: a Produção aberta sem "dar as versões" (#156); as versões à mão da claquete sem roteiro no fim do nome, no topo e no card, com a origem "à mão" (#154)');
}

/**
 * #281, o ligar da claquete: na revisão do editor (o "cadastrar" da claquete) e na fila (o "cadastrar a atração" da
 * ficha), o mesmo "Cadastrar «nome»" do card. A atração nasce no Teable de mentira com a key da claquete, a claquete (e
 * a ficha da fila) passa a mostrar a atração, e reabrir o ligar já mostra a nova na lista. Na revisão, o Desfazer da
 * caixinha volta ao de antes e tira o cadastro. Capturas em CAPTURAS.
 */
async function oCadastrarNaClaquete(navegador, url, db, api) {
  const PASTA = CAPTURAS;
  const em = new Date().toISOString();
  const doc = { type: 'doc', content: [PARAGRAFO('LOC: a festa junina fictícia.')] };
  const roteiro = (id, claquete) => {
    const meta = { claquete, programa: '', redator: 'Rita Sousa', selo: 'A12' };
    db.prepare('INSERT OR REPLACE INTO roteiros (id, dono_email, dono_nome, meta, doc, n_artes, criado_em, atualizado_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(id, CHEFE, 'Chefe', JSON.stringify(meta), JSON.stringify(doc), 0, em, em);
  };
  roteiro('roteiro-quadrilha-e2e', `QUADRILHA DA SERRA ${dm(4)} SP`);
  roteiro('roteiro-sarau-e2e', `SARAU DO BAIRRO ${dm(5)} SP`);
  roteiro('roteiro-sarau-2-e2e', `SARAU DO BAIRRO ${dm(6)} SP`);
  db.prepare("UPDATE usuarios SET papel = 'designer' WHERE email = ?").run(LIA);
  const cadastro = async () => (await (await fetch(`${api}/cadastros`, { headers: { 'cf-access-authenticated-user-email': LIA } })).json()).atracoes;
  const foto = async (p, nome) => PASTA && (await p.waitForTimeout(250), await p.screenshot({ path: join(PASTA, `${nome}.png`) }));

  // 1. a revisão do editor: o "cadastrar" da claquete
  for (const tema of esquemasDaRodada()) {
    const sufixo = tema === 'dark' ? 'escuro' : 'claro';
    const novo = `Quadrilha da Serra ${tema === 'dark' ? 'Noite' : 'Dia'}`;
    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1440, height: 900 }, colorScheme: tema, deviceScaleFactor: 2 }, '#/editor/r/roteiro-quadrilha-e2e', { vocab: null });
    p.setDefaultTimeout(15_000);
    const claquete = p.locator('section.claquete');
    await claquete.getByRole('button', { name: 'cadastrar' }).click();
    const balao = p.getByRole('dialog', { name: 'Ligar a uma atração' });
    await balao.locator('.menu-ligar input').fill(novo);
    const opcao = balao.getByRole('option', { name: `Cadastrar «${novo}»` });
    await opcao.waitFor();
    await foto(p, `depois-claquete-revisao-${sufixo}-cadastrar`);
    await opcao.click();
    await balao.getByRole('button', { name: 'Cadastrar e ligar' }).click();
    await p.locator('.desfazer', { hasText: `${novo} cadastrada` }).waitFor();
    await claquete.locator('.cadastrar-c').waitFor({ state: 'detached' });
    assert.match(await claquete.innerText(), new RegExp(novo), `revisão ${sufixo}: a atração na claquete`);
    const nova = (await cadastro()).find((a) => a.nome === novo);
    assert.ok(nova, `revisão ${sufixo}: a atração nova no Teable`);
    assert.deepEqual(nova.keys.map((k) => k.key), ['QUADRILHA DA SERRA'], `revisão ${sufixo}: com a key da claquete`);
    await foto(p, `depois-claquete-revisao-${sufixo}-cadastrada`);
    // o Desfazer volta a claquete sem atração e tira o cadastro (a key fica livre para a próxima volta)
    await p.locator('.desfazer').getByRole('button', { name: 'Desfazer' }).click();
    await claquete.getByRole('button', { name: 'cadastrar' }).waitFor();
    await p.waitForFunction(() => !document.querySelector('.desfazer:not(.saindo)'));
    assert.ok(!(await cadastro()).some((a) => a.nome === novo), `revisão ${sufixo}: o desfazer tira o cadastro`);
    // e o roteiro guardado volta sem a atração
    const programa = () => JSON.parse(db.prepare('SELECT meta FROM roteiros WHERE id = ?').get('roteiro-quadrilha-e2e').meta).programa ?? '';
    for (let t = 0; programa() && t < 50; t++) await p.waitForTimeout(200);
    assert.equal(programa(), '', `revisão ${sufixo}: o roteiro guardado sem a atração`);
    assert.deepEqual(erros, [], `revisão ${sufixo}: sem erro na página`);
    await ctx.close();
  }

  // 2. a fila: o "cadastrar a atração" da ficha do roteiro
  {
    const novo = 'Sarau do Bairro';
    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1440, height: 900 }, colorScheme: 'light', deviceScaleFactor: 2 }, '#/designer', { vocab: null });
    p.setDefaultTimeout(15_000);
    const ficha = p.locator('.ficha, [data-roteiro]', { hasText: 'SARAU DO BAIRRO' }).first();
    await ficha.getByRole('button', { name: /cadastrar a atração/ }).click();
    const balao = p.getByRole('dialog', { name: 'Ligar a uma atração' });
    await balao.locator('.menu-ligar input').fill(novo);
    const opcao = balao.getByRole('option', { name: `Cadastrar «${novo}»` });
    await opcao.waitFor();
    await foto(p, 'depois-claquete-fila-claro-cadastrar');
    await opcao.click();
    await balao.getByRole('button', { name: 'Cadastrar e ligar' }).click();
    await p.locator('.desfazer', { hasText: `${novo} cadastrada` }).waitFor();
    const nova = (await cadastro()).find((a) => a.nome === novo);
    assert.ok(nova, 'fila: a atração nova no Teable');
    assert.deepEqual(nova.keys.map((k) => k.key), ['SARAU DO BAIRRO'], 'fila: com a key da claquete');
    // a fila reconhece os dois roteiros pela key: as fichas saem do "cadastrar a atração"
    const programa = (id) => JSON.parse(db.prepare('SELECT meta FROM roteiros WHERE id = ?').get(id).meta).programa ?? '';
    const esperar = async (cond, oque) => {
      for (let t = 0; !cond() && t < 75; t++) await p.waitForTimeout(200);
      assert.ok(cond(), oque);
    };
    await esperar(() => programa('roteiro-sarau-e2e') === novo && programa('roteiro-sarau-2-e2e') === novo, 'fila: os dois roteiros reconhecidos pela key');
    // #411: o servidor já reconheceu; a fila na tela acompanha pelo aviso ao vivo, um instante depois (com a máquina
    // carregada, depois da conferência)
    await p.locator('.ficha, [data-roteiro]', { hasText: 'SARAU DO BAIRRO' }).getByRole('button', { name: /cadastrar a atração/ }).first().waitFor({ state: 'detached' });
    assert.equal(await p.locator('.ficha, [data-roteiro]', { hasText: 'SARAU DO BAIRRO' }).getByRole('button', { name: /cadastrar a atração/ }).count(), 0, 'fila: as fichas do Sarau sem o "cadastrar a atração"');
    await foto(p, 'depois-claquete-fila-claro-cadastrada');
    // o Desfazer: o cadastro sai e os dois roteiros voltam sem atração (nenhum aponta para a removida)
    await p.locator('.desfazer').getByRole('button', { name: 'Desfazer' }).click();
    await esperar(() => programa('roteiro-sarau-e2e') === '' && programa('roteiro-sarau-2-e2e') === '', 'fila: o desfazer volta os dois roteiros sem atração');
    assert.ok(!(await cadastro()).some((a) => a.nome === novo), 'fila: o desfazer tira o cadastro');
    await p.waitForFunction(() => !document.querySelector('.desfazer:not(.saindo)'));
    await p.reload();
    await p.locator('.ficha, [data-roteiro]', { hasText: 'SARAU DO BAIRRO' }).first().getByRole('button', { name: /cadastrar a atração/ }).waitFor();
    assert.equal(await p.locator('.ficha, [data-roteiro]', { hasText: 'SARAU DO BAIRRO' }).getByRole('button', { name: /cadastrar a atração/ }).count(), 2, 'fila: as duas fichas voltam a pedir a atração');
    await foto(p, 'depois-claquete-fila-claro-desfeita');
    // de novo, para a revisão ver a cadastrada na lista dela
    await ficha.getByRole('button', { name: /cadastrar a atração/ }).click();
    await balao.locator('.menu-ligar input').fill(novo);
    await balao.getByRole('option', { name: `Cadastrar «${novo}»` }).click();
    await balao.getByRole('button', { name: 'Cadastrar e ligar' }).click();
    await p.locator('.desfazer', { hasText: `${novo} cadastrada` }).waitFor();
    assert.deepEqual(erros, [], 'fila: sem erro na página');
    await ctx.close();
  }
  // a cadastrada pela fila já está na lista do ligar da revisão
  {
    const { ctx, p } = await abrir(navegador, url, { viewport: { width: 1440, height: 900 } }, '#/editor/r/roteiro-quadrilha-e2e', { vocab: null });
    await p.locator('section.claquete').getByRole('button', { name: 'cadastrar' }).click();
    const balao = p.getByRole('dialog', { name: 'Ligar a uma atração' });
    await balao.locator('.menu-ligar input').fill('sarau');
    await balao.getByRole('option', { name: 'Sarau do Bairro', exact: true }).waitFor();
    await ctx.close();
  }
  console.log('ok: o "Cadastrar «nome»" no ligar da claquete, na revisão e na fila (#281)');
}

/* ---------- #351: o ligar uma atração pelas keys, a sugestão pela claquete e o cadastro rápido ---------- */
/**
 * No card aberto do "VC NO BBB 2 A <data>", o "ligar uma atração": a busca "bbb" acha o Big Brother Brasil (que tem a
 * key BBB, não o nome) e o Cine BBB; a lista abre com o Big Brother Brasil no topo, sugerido pela claquete (a key BBB
 * escrita nela); passar o mouse pela lista de cima a baixo não rola a lista, e o clique no último item liga; o
 * "Cadastrar «bbb»" abre o miniformulário com o nome, a key da claquete (VC NO BBB, sem a data, a letra e a versão) e a
 * categoria das parecidas (Variedades); "Cadastrar e ligar" grava no Teable de mentira pela rota da Configuração, liga
 * ao card, e o Desfazer volta. Nas visões da designer e do editor, no computador e no celular, claro e escuro. Capturas
 * em CAPTURAS_351 (ou CAPTURAS).
 */
async function oLigarDaAtracao(navegador, url, db, api) {
  const PASTA = process.env.CAPTURAS_351 || CAPTURAS;
  if (PASTA) mkdirSync(PASTA, { recursive: true });
  const comoChefe = { 'cf-access-authenticated-user-email': CHEFE };
  const cadastro = async () => (await (await fetch(`${api}/cadastros`, { headers: comoChefe })).json()).atracoes;
  // as atrações do palco: o Big Brother Brasil (a key BBB), o Cine BBB e outras doze, para a lista rolar
  const NOVAS = [
    ['Big Brother Brasil', ['BBB'], 'Variedades'],
    ['Cine BBB', ['CINE BBB'], 'Variedades'],
    ...Array.from({ length: 12 }, (_, i) => [`Bloco de Rolar ${String(i + 1).padStart(2, '0')}`, [`BLOCO DE ROLAR ${i + 1}`], 'Shows']),
  ];
  const ja = (await cadastro()).map((a) => a.nome);
  for (const [nome, keys, categoria] of NOVAS)
    if (!ja.includes(nome)) {
      const r = await fetch(`${api}/cadastros/atracoes`, { method: 'POST', headers: { ...comoChefe, 'content-type': 'application/json' }, body: JSON.stringify({ nome, keys, categoria, acervo: 'proprio', campos: {}, outra: true }) });
      assert.ok(r.ok, `a atração ${nome} no Teable de mentira (${r.status} ${await r.text()})`);
    }
  const agoraIso = new Date().toISOString();
  const CLAQUETE = `VC NO BBB 2 A ${dm(3)}`;
  db.prepare('INSERT OR REPLACE INTO producoes (id, claquete, praca, etapa, designers, artes, entrada_em, criada_em, atualizada_em, arquivada) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0)').run('p351-bbb', CLAQUETE, 'SP', 'entrada', '[]', '["VOCÊ NO BBB"]', ha(1), agoraIso, agoraIso);
  db.prepare("UPDATE producoes SET atracao = NULL WHERE id = 'p351-bbb'").run();
  db.prepare("UPDATE usuarios SET pracas = NULL WHERE email = ?").run(LIA);
  const visao = async (funcao) => {
    db.prepare('UPDATE usuarios SET papel = ? WHERE email = ?').run(funcao === 'editor' ? 'admin' : 'designer', LIA);
    const r = await fetch(`${api}/eu/preferencias`, { method: 'PUT', headers: { 'cf-access-authenticated-user-email': LIA, 'content-type': 'application/json' }, body: JSON.stringify({ area: funcao === 'editor' ? 'editor' : 'designer' }) });
    assert.equal(r.status, 200, `a área da ${funcao}`);
  };
  const atracaoDoCard = () => db.prepare("SELECT atracao FROM producoes WHERE id = 'p351-bbb'").get().atracao ?? '';
  const parar = (p) => p.locator('.card-aberto').evaluate((e) => Promise.race([Promise.allSettled(e.getAnimations({ subtree: true }).filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished)), new Promise((ok) => setTimeout(ok, 3000))]));
  const foto = async (p, nome) => PASTA && (await p.waitForTimeout(250), await p.screenshot({ path: join(PASTA, `${nome}.png`) }));
  const opcoes = (p) => p.locator('.menu-ligar [role="option"]').evaluateAll((l) => l.map((e) => e.querySelector('.nome-da-opcao')?.textContent ?? e.textContent.trim()));
  const TELAS = [
    ['computador', { viewport: { width: 1440, height: 900 } }],
    ['celular', { ...devices['iPhone 13'] }],
  ];
  const falhas = [];
  for (const funcao of ['designer', 'editor'])
    for (const [tela, opcoesDaTela] of TELAS)
      for (const tema of esquemasDaRodada()) {
        await visao(funcao);
        db.prepare("UPDATE producoes SET atracao = NULL WHERE id = 'p351-bbb'").run();
        const nome = `depois-${funcao}-${tela}-${tema === 'dark' ? 'escuro' : 'claro'}`;
        const celular = tela === 'celular';
        // o vocabulário com as keys do cadastro (o Postgres do Teable de mentira, relido depois de um desfazer, não traz as keys)
        const vocab = { ...VOCAB, programas: (await cadastro()).map((a) => ({ nome: a.nome, chaves: a.keys.map((k) => k.key), categoria: a.categoria })) };
        const { ctx, p, erros } = await abrir(navegador, url, { ...opcoesDaTela, colorScheme: tema, deviceScaleFactor: 2 }, '#/designer/producoes', { vocab });
        p.setDefaultTimeout(15_000);
        const tocar = (l) => (celular ? l.tap() : l.click());
        await abrirAsPracas(p, ['SP'], celular);
        const claq = cardDe(p, 'VC NO BBB').locator('.prod-claquete');
        await claq.scrollIntoViewIfNeeded();
        await tocar(claq);
        const painel = p.getByRole('dialog');
        await painel.locator(':is(.cu-ficha, .cu-cab-atracao) .pa-valor:not([disabled])').first().waitFor();
        await parar(p);
        assert.equal(await painel.locator('.cu').getAttribute('data-funcao'), funcao, `${nome}: a visão de quem olha`);
        const botao = painel.locator(':is(.cu-ficha, .cu-cab-atracao) .pa-valor').first();
        await botao.evaluate((e) => e.scrollIntoView({ block: 'center' }));
        await assentou(p);
        await tocar(botao);
        await p.locator('.menu-ligar input').waitFor();
        await parar(p);
        // a sugestão pela claquete: o Big Brother Brasil no topo, com a marca
        try {
          const lista = await opcoes(p);
          assert.equal(lista[0], 'Big Brother Brasil', `${nome}: a sugerida pela claquete no topo (${lista.slice(0, 3)})`);
          assert.equal(await p.locator('.menu-ligar [role="option"]').first().locator('.marca-da-opcao').innerText(), 'sugerida', `${nome}: a marca da sugerida`);
        } catch (e) {
          falhas.push(e.message);
        }
        await foto(p, `${nome}-lista`);
        // a busca por key
        await p.locator('.menu-ligar input').fill('bbb');
        await p.getByRole('option', { name: 'Big Brother Brasil', exact: true }).waitFor();
        try {
          const lista = await opcoes(p);
          assert.ok(lista.includes('Cine BBB') && lista[0] === 'Big Brother Brasil', `${nome}: "bbb" acha pela key e pelo nome (${lista})`);
          await semCheckVerde(p, `${nome}`);
          assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${nome}: nada rola para o lado`);
        } catch (e) {
          falhas.push(e.message);
        }
        await foto(p, `${nome}-busca`);
        // o miniformulário: o nome, a key da claquete e a categoria das parecidas
        await tocar(p.getByRole('option', { name: 'Cadastrar «bbb»' }));
        const form = p.getByRole('group', { name: 'Cadastrar atração' });
        await form.locator('.keys .key:not(.nova)').first().waitFor();
        try {
          assert.equal(await form.getByLabel('Nome da atração').inputValue(), 'bbb', `${nome}: o nome da busca`);
          assert.deepEqual(await form.locator('.keys .key:not(.nova)').allInnerTexts(), ['VC NO BBB'], `${nome}: a key sugerida pela claquete`);
          const categoria = form.getByRole('button', { name: /^Categoria(:|$)/ });
          await categoria.and(p.locator('[data-valor="Variedades"]')).waitFor();
          assert.equal(await valorDoBalao(categoria), 'Variedades', `${nome}: a categoria das parecidas`);
          // o balão abre por cima do miniformulário sem fechá-lo
          await categoria.click();
          await p.locator('.escolha-no-balao-lista').waitFor();
          await p.keyboard.press('Escape');
          await p.locator('.escolha-no-balao-lista').waitFor({ state: 'detached' });
          assert.equal(await form.count(), 1, `${nome}: fechar o balão da categoria deixa o miniformulário`);
          await escolherNoBalao(categoria, 'Variedades');
          await escolherNoBalao(categoria, 'Variedades');
          assert.equal(await form.count(), 1, `${nome}: escolher a categoria deixa o miniformulário`);
          assert.equal(await valorDoBalao(categoria), 'Variedades', `${nome}: escolher a marcada tira, e escolher de novo volta`);
          const [caixa, card] = await Promise.all([p.locator('.menu-ligar').boundingBox(), p.locator('.card-aberto').boundingBox()]);
          const { width, height } = p.viewportSize();
          assert.ok(caixa.x >= card.x - 0.5 && caixa.x + caixa.width <= Math.min(width, card.x + card.width) + 0.5 && caixa.y >= 0 && caixa.y + caixa.height <= height + 0.5, `${nome}: o miniformulário dentro do card e da janela (${JSON.stringify({ caixa, card })})`);
          assert.deepEqual((await rolagemNosCantos(p)).filter((x) => !x.startsWith('div.prod-colunas')), [], `${nome}: nenhuma barra de rolagem sobre canto arredondado`);
        } catch (e) {
          falhas.push(e.message);
        }
        await foto(p, `${nome}-cadastro`);
        if (tela === 'computador' && tema === 'light') {
          // o "+ key" e o cadastrar: grava, liga e desfaz
          await form.getByRole('button', { name: 'key', exact: true }).click();
          await form.getByLabel('Key nova').fill('BBB VC');
          await form.getByLabel('Key nova').press('Enter');
          assert.deepEqual(await form.locator('.keys .key:not(.nova)').allInnerTexts(), ['VC NO BBB', 'BBB VC'], `${nome}: o "+ key"`);
          await form.getByRole('button', { name: 'Cadastrar e ligar' }).click();
          await painel.locator('.pa-valor', { hasText: 'bbb' }).waitFor();
          await p.locator('.desfazer', { hasText: 'bbb cadastrada' }).waitFor();
          await foto(p, `${nome}-cadastrada`);
          const feita = (await cadastro()).find((a) => a.nome === 'bbb');
          assert.ok(feita, `${nome}: a atração nova no Teable`);
          assert.deepEqual(feita.keys.map((k) => k.key).sort(), ['BBB VC', 'VC NO BBB'], `${nome}: com as keys do miniformulário`);
          assert.equal(feita.categoria, 'Variedades', `${nome}: com a categoria sugerida`);
          assert.equal(atracaoDoCard(), 'bbb', `${nome}: ligada ao card`);
          await p.locator('.desfazer').getByRole('button', { name: 'Desfazer' }).click();
          await p.waitForFunction(() => !document.querySelector('.desfazer:not(.saindo)'));
          for (let t = 0; atracaoDoCard() && t < 50; t++) await p.waitForTimeout(200);
          assert.equal(atracaoDoCard(), '', `${nome}: o desfazer volta o card sem atração`);
          assert.ok(!(await cadastro()).some((a) => a.nome === 'bbb'), `${nome}: o desfazer tira o cadastro`);
          // a lista sem rolar sozinha: o mouse de cima a baixo não rola; rolada até o fim, o mouse não a mexe e o clique no último liga
          await botao.click();
          await p.locator('.menu-ligar input').waitFor();
          await parar(p);
          const ul = p.locator('.menu-ligar ul');
          const caixa = await ul.boundingBox();
          const rolagem = () => ul.evaluate((e) => e.scrollTop);
          assert.ok(await ul.evaluate((e) => e.scrollHeight > e.clientHeight + 20), `${nome}: a lista é longa o bastante para rolar`);
          for (let y = caixa.y + 4; y < caixa.y + caixa.height - 2; y += 6) await p.mouse.move(caixa.x + caixa.width / 2, y);
          assert.equal(await rolagem(), 0, `${nome}: o mouse descendo pela lista não a rola`);
          await p.mouse.wheel(0, 2000);
          await p.waitForFunction(() => { const e = document.querySelector('.menu-ligar ul'); return e.scrollTop + e.clientHeight >= e.scrollHeight - 1; });
          const noFim = await rolagem();
          for (let y = caixa.y + caixa.height - 4; y > caixa.y + 2; y -= 6) await p.mouse.move(caixa.x + caixa.width / 2, y);
          for (let y = caixa.y + 4; y < caixa.y + caixa.height - 2; y += 6) await p.mouse.move(caixa.x + caixa.width / 2, y);
          assert.equal(await rolagem(), noFim, `${nome}: o mouse subindo e descendo não muda a rolagem`);
          const ultima = p.locator('.menu-ligar [role="option"]').last();
          const nomeDaUltima = await ultima.locator('.nome-da-opcao').innerText();
          await foto(p, `${nome}-lista-no-fim`);
          await ultima.click();
          for (let t = 0; atracaoDoCard() !== nomeDaUltima && t < 50; t++) await p.waitForTimeout(200);
          assert.equal(atracaoDoCard(), nomeDaUltima, `${nome}: o clique no último item liga`);
          // as setas continuam rolando a lista
          await botao.click();
          await p.locator('.menu-ligar input').waitFor();
          for (let i = 0; i < 13; i++) await p.keyboard.press('ArrowDown');
          assert.ok((await rolagem()) > 0, `${nome}: as setas rolam a lista`);
          await p.keyboard.press('Escape');
        } else await p.keyboard.press('Escape');
        assert.deepEqual(erros, [], `${nome}: sem erro na página`);
        await ctx.close();
      }
  if (PASTA) await ladoALado(navegador, PASTA, 'computador-claro-351', ['depois-designer-computador-claro-cadastro', 'depois-editor-computador-claro-cadastro']).catch((e) => falhas.push(`lado a lado: ${e.message}`));
  db.prepare("UPDATE producoes SET arquivada = 1 WHERE id = 'p351-bbb'").run();
  await visao('designer');
  assert.deepEqual(falhas, [], 'o ligar uma atração (#351)');
  console.log('ok: o ligar uma atração (#351): a busca pelas keys, a sugestão pela claquete no topo, a lista que não rola com o mouse e o cadastro rápido com as keys e a categoria sugeridas, ligado ao card com o desfazer');
}

/** Os passos desta parte, na ordem da bateria (o nome é o do DESDE=). */
const passos = [
  ['oCodigoDesligado', (c) => oCodigoDesligado(c.navegador, c.url, c.api)],
  ['asVersoesAMaoSemRoteiro', (c) => asVersoesAMaoSemRoteiro(c.navegador, c.url)],
  ['oCadastrarNaClaquete', (c) => oCadastrarNaClaquete(c.navegador, c.url, c.db, c.api)],
  ['oLigarDaAtracao', (c) => oLigarDaAtracao(c.navegador, c.url, c.db, c.api)],
];

module.exports = { passos, funcoes: { oCodigoDesligado, asVersoesAMaoSemRoteiro, oCadastrarNaClaquete, oLigarDaAtracao } };
