// As campanhas: o cadastro e o balão do card.
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { semCheckVerde } = require('../coerencia.cjs');
const { abrirACabeca, COMPUTADOR, LIA, RUI, abrir, abrirAsPracas, abrirOTempo, assentou, calmo, capturar, cardDe, devices, frasesDoTempo, ladoALado, semAsLeituras, semRolagemDeLado, textos } = require('./comum.cjs');
const { esquemasDaRodada } = require('../variantes.cjs');

/* ---------- #178: as campanhas ---------- */
/** O "+N" e a etiqueta no card de Produções, ligar e criar pelo card aberto, tirar com a caixinha de desfazer, a linha
    do tempo, e quem não tem o papel só vê. Nada vai ao Trello. Sem "unha": o tom vai na bolinha e no fundo. */
async function asCampanhas(navegador, url, chamadasAoTrello, db) {
  db.prepare('DELETE FROM campanhas_producoes').run();
  db.prepare('DELETE FROM campanhas').run();
  for (const tema of esquemasDaRodada()) {
    const nome = tema === 'dark' ? 'escuro' : 'claro';
    const { ctx, p, erros, aoTrello } = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 }, colorScheme: tema });
    const festa = cardDe(p, 'Festa na Praça');
    await festa.waitFor();
    await calmo(p);
    chamadasAoTrello.splice(0);
    const painel = p.getByRole('dialog');
    if (tema === 'light') {
      await festa.locator('.prod-atracao, .prod-claquete-texto').first().click();
      await painel.locator('.pa-arte').first().waitFor();
      // criar pela busca: "+ Nova campanha" com o nome buscado
      for (const [i, n] of ['Lançamento Domingo', 'AESP Verão', 'Chamadas de elenco'].entries()) {
        await painel.getByRole('button', { name: 'Ligar a uma campanha' }).click();
        await painel.getByRole('textbox', { name: 'Buscar campanha' }).fill(n);
        await painel.getByRole('button', { name: '+ Nova campanha' }).click();
        await painel.locator('.campanhas-do-card .campanha', { hasText: n }).waitFor();
      }
      assert.deepEqual(await textos(painel.locator('.campanhas-do-card .campanha-nome')), ['Lançamento Domingo', 'AESP Verão', 'Chamadas de elenco']);
      await assentou(p);
      await capturar(p, `41-campanha-${nome}-card-aberto`);
      // tirar: a vaga fecha e a caixinha de desfazer abre; "Desfazer" liga de novo
      // a vaga que fecha dura 220 ms: um observador anota se ela apareceu, sem depender de pegar o instante
      await p.evaluate(() => {
        window.__fechou = false;
        const o = new MutationObserver(() => {
          if ([...document.querySelectorAll('.campanhas-do-card .vaga-x.saindo .campanha')].some((e) => e.textContent.includes('AESP Verão'))) (window.__fechou = true), o.disconnect();
        });
        o.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
      });
      await painel.getByRole('button', { name: 'Tirar da campanha AESP Verão' }).click();
      await p.waitForFunction(() => window.__fechou === true);
      await painel.locator('.campanhas-do-card .campanha', { hasText: 'AESP Verão' }).waitFor({ state: 'detached' });
      await p.locator('.desfazer', { hasText: 'Tirou da campanha AESP Verão' }).waitFor();
      await capturar(p, `42-campanha-${nome}-tirou`);
      await p.locator('.desfazer').getByRole('button', { name: 'Desfazer' }).click();
      await painel.locator('.campanhas-do-card .campanha', { hasText: 'AESP Verão' }).waitFor();
      // ligar uma que já existe, pela busca (sem acento), na Novela
      // a Festa está nas três (a tirada e desfeita voltou)
      assert.deepEqual((await textos(painel.locator('.campanhas-do-card .campanha-nome'))).sort(), ['AESP Verão', 'Chamadas de elenco', 'Lançamento Domingo']);
      await painel.getByRole('button', { name: 'Fechar a Produção' }).click();
      await painel.waitFor({ state: 'detached' });
      const novela = cardDe(p, 'Novela Sinfonia');
      await novela.locator('.prod-atracao, .prod-claquete-texto').first().click();
      await painel.locator('.pa-arte').first().waitFor();
      await painel.getByRole('button', { name: 'Ligar a uma campanha' }).click();
      await painel.getByRole('textbox', { name: 'Buscar campanha' }).fill('aesp verao');
      await painel.getByRole('option', { name: 'AESP Verão' }).click();
      await painel.locator('.campanhas-do-card .campanha', { hasText: 'AESP Verão' }).waitFor();
      assert.equal(await painel.locator('.campanhas-do-card .campanha').count(), 1, 'a Novela numa campanha só');
      // a linha do tempo diz quem ligou e quem tirou
      await painel.getByRole('button', { name: 'Fechar a Produção' }).click();
      await painel.waitFor({ state: 'detached' });
      await festa.locator('.prod-atracao, .prod-claquete-texto').first().click();
      await painel.locator('.pa-arte').first().waitFor();
      await abrirOTempo(painel);
      const frases = await frasesDoTempo(painel);
      for (const f of ['Lia Moraes ligou à campanha Lançamento Domingo', 'Lia Moraes tirou da campanha AESP Verão', 'Lia Moraes ligou à campanha AESP Verão']) assert.ok(frases.includes(f), `a linha do tempo diz "${f}" (${frases.join(' · ')})`);
      await painel.getByRole('button', { name: 'Fechar a Produção' }).click();
      await painel.waitFor({ state: 'detached' });
      // depois de recarregar, continua
      await p.reload();
      await festa.waitFor();
      assert.equal(db.prepare("SELECT COUNT(*) n FROM campanhas_producoes l JOIN campanhas c ON c.id = l.campanha_id WHERE c.nome = 'AESP Verão'").get().n, 2, 'depois de recarregar, a Festa e a Novela na AESP Verão');
    } else {
      await festa.waitFor();
      await festa.locator('.prod-atracao, .prod-claquete-texto').first().click();
      await painel.locator('.campanhas-do-card .campanha').first().waitFor();
      await assentou(p);
      await capturar(p, `41-campanha-${nome}-card-aberto`);
      await painel.getByRole('button', { name: 'Fechar a Produção' }).click();
      await painel.waitFor({ state: 'detached' });
    }
    // sem "unha": nada de faixa na borda esquerda do card leve
    const unha = await festa.evaluate((e) => { const c = getComputedStyle(e); return { borda: parseFloat(c.borderLeftWidth), sombra: c.boxShadow }; });
    assert.ok(unha.borda === 0 && !/inset/.test(unha.sombra), `a etiqueta não tem unha (${JSON.stringify(unha)})`);
    await semRolagemDeLado(p, `campanhas ${nome}`);
    await capturar(p, `43-campanha-${nome}-producoes`);
    assert.deepEqual(semAsLeituras(chamadasAoTrello), [], 'as campanhas não vão ao Trello');
    assert.deepEqual(aoTrello, [], 'nem o navegador pede ao Trello');
    assert.deepEqual(erros, [], `${nome}: sem erros na página`);
    await ctx.close();
  }
  // no celular: a etiqueta no card e no card aberto (a tela toda), sem rolar para o lado
  for (const tema of esquemasDaRodada()) {
    const nome = tema === 'dark' ? 'escuro' : 'claro';
    const { ctx, p, erros } = await abrir(navegador, url, { ...devices['iPhone 13'], colorScheme: tema });
    const festa = cardDe(p, 'Festa na Praça');
    await festa.waitFor();
    await semRolagemDeLado(p, `campanhas no celular ${nome}`);
    await festa.scrollIntoViewIfNeeded();
    await capturar(p, `44-campanha-celular-${nome}`);
    await festa.locator('.prod-atracao, .prod-claquete-texto').first().tap();
    const painel = p.getByRole('dialog');
    await abrirACabeca(p, painel);
    await painel.locator('.campanhas-do-card .campanha').first().waitFor();
    await assentou(p);
    await semRolagemDeLado(p, `card aberto no celular ${nome}`);
    await capturar(p, `45-campanha-celular-${nome}-card-aberto`);
    assert.deepEqual(erros, [], `celular ${nome}: sem erros na página`);
    await ctx.close();
  }
  // quem não tem o papel (o Rui: sem designer, sem redator, sem coordenação) vê as etiquetas, mas não liga nem tira.
  // Desde os papéis (#203), quem chega no e2e é Designer (que liga campanhas): o Rui passa a Convidado com o OK aqui
  // (entra uma vez antes, para ter a linha dele)
  const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 } }, '#/designer/producoes', { email: RUI });
  await p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
  const papelDoRui = db.prepare('SELECT papel, ok_por, ok_em FROM usuarios WHERE email = ?').get(RUI);
  db.prepare("UPDATE usuarios SET papel = 'convidado', ok_por = 'e2e', ok_em = ? WHERE email = ?").run(new Date().toISOString(), RUI);
  await p.reload();
  const festa = cardDe(p, 'Festa na Praça');
  await festa.waitFor();
  await festa.locator('.prod-atracao, .prod-claquete-texto').first().click();
  const painel = p.getByRole('dialog');
  await painel.locator('.campanhas-do-card .campanha').first().waitFor();
  await painel.locator('.pa-arte').first().waitFor();
  assert.equal(await painel.getByRole('button', { name: 'Ligar a uma campanha' }).count(), 0, 'quem não tem o papel não liga');
  assert.equal(await painel.getByRole('button', { name: /^Tirar da campanha/ }).count(), 0, 'nem tira');
  await painel.getByRole('button', { name: 'Fechar a Produção' }).click();
  await painel.waitFor({ state: 'detached' });
  // #181: a busca acha pelo nome da campanha, sem caixa nem acento (qualquer pessoa busca)
  const lupa = p.getByRole('searchbox', { name: 'Buscar nas produções' });
  for (const termo of ['chamadas de ELENCO', 'lancamento domingo']) {
    await lupa.fill(termo);
    await p.locator('.prod-na-busca .prod-busca-topo', { hasText: termo }).waitFor();
    await cardDe(p, 'Festa na Praça').waitFor();
    // #350: na visualização escolhida, só os cards que batem
    await p.waitForFunction(() => [...document.querySelectorAll('.quadro-grade .prod-card .prod-claquete')].every((e) => e.textContent.startsWith('Festa na Praça')));
  }
  await capturar(p, '46-campanha-busca');
  await lupa.press('Escape');
  await p.locator('.prod-na-busca').waitFor({ state: 'detached' });
  assert.deepEqual(erros, [], 'sem erros na página');
  await ctx.close();
  db.prepare('UPDATE usuarios SET papel = ?, ok_por = ?, ok_em = ? WHERE email = ?').run(papelDoRui.papel, papelDoRui.ok_por, papelDoRui.ok_em, RUI);
  console.log('ok: as campanhas (#178) e a busca pelo nome da campanha (#181)');
}

/**
 * #350: o balão das campanhas do card aberto. O "+" da linha Campanhas abre o balão inteiro, por cima do card e sem
 * corte (cada canto dele é dele mesmo, no computador e no celular), e o "+ Nova campanha" funciona: com a busca vazia,
 * pede o nome (o campo vira o nome da nova); com o texto buscado, cria com ele. A campanha nova já liga o card, e a
 * caixinha desfaz (a campanha criada sai junto). Nas visões designer e editor, claro e escuro. Com CAPTURAS_350=pasta,
 * as capturas (com ANTES=1, as do código de antes, sem conferir).
 */
async function oBalaoDaCampanha(navegador, url, db, api) {
  const ANTES = process.env.ANTES === '1';
  const PASTA = process.env.CAPTURAS_350 || '';
  if (PASTA) mkdirSync(PASTA, { recursive: true });
  const prefixo = ANTES ? 'antes' : 'depois';
  db.prepare('DELETE FROM campanhas_producoes').run();
  db.prepare('DELETE FROM campanhas').run();
  const festaId = db.prepare("SELECT id FROM producoes WHERE claquete LIKE 'Festa na Praça%'").get().id;
  const visao = async (funcao) => {
    db.prepare('UPDATE usuarios SET papel = ?, pracas = NULL WHERE email = ?').run(funcao === 'editor' ? 'admin' : 'designer', LIA);
    const r = await fetch(`${api}/eu/preferencias`, { method: 'PUT', headers: { 'cf-access-authenticated-user-email': LIA, 'content-type': 'application/json' }, body: JSON.stringify({ area: funcao === 'editor' ? 'editor' : 'designer' }) });
    assert.equal(r.status, 200, `a área da ${funcao}`);
  };
  const parar = (p) => p.locator('.card-aberto').evaluate((e) => Promise.race([Promise.allSettled(e.getAnimations({ subtree: true }).filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished)), new Promise((ok) => setTimeout(ok, 3000))]));
  const foto = async (p, nome) => PASTA && (await p.waitForTimeout(250), await p.screenshot({ path: join(PASTA, `${nome}.png`) }));
  /** O balão inteiro: dentro da janela, e cada canto (um pouco para dentro) é do próprio balão, sem nada cortando. */
  const inteiro = async (p, nome) => {
    const r = await p.locator('.menu-ligar').first().evaluate((el) => {
      const b = el.getBoundingClientRect();
      const d = 6;
      const cantos = [[b.left + d, b.top + d], [b.right - d, b.top + d], [b.left + d, b.bottom - d], [b.right - d, b.bottom - d]];
      return { caixa: { x: b.left, y: b.top, w: b.width, h: b.height }, janela: [innerWidth, innerHeight], cortados: cantos.filter(([x, y]) => !el.contains(document.elementFromPoint(x, y))).map((c) => c.map(Math.round).join(',')) };
    });
    const [w, h] = r.janela;
    assert.ok(r.caixa.x >= 0 && r.caixa.y >= 0 && r.caixa.x + r.caixa.w <= w + 0.5 && r.caixa.y + r.caixa.h <= h + 0.5, `${nome}: o balão dentro da janela (${JSON.stringify(r.caixa)})`);
    assert.deepEqual(r.cortados, [], `${nome}: o balão inteiro, por cima, sem corte (${JSON.stringify(r.caixa)})`);
  };
  const ligadas = () => db.prepare('SELECT c.nome FROM campanhas_producoes l JOIN campanhas c ON c.id = l.campanha_id WHERE l.producao_id = ? AND c.apagada_em IS NULL').all(festaId).map((x) => x.nome);
  const TELAS = [
    ['computador', { viewport: { width: 1440, height: 900 } }],
    ['celular', { ...devices['iPhone 13'] }],
  ];
  for (const funcao of ['designer', 'editor'])
    for (const [tela, opcoes] of TELAS)
      for (const tema of esquemasDaRodada()) {
        await visao(funcao);
        const nome = `${prefixo}-${funcao}-${tela}-${tema === 'dark' ? 'escuro' : 'claro'}`;
        const celular = tela === 'celular';
        const { ctx, p, erros } = await abrir(navegador, url, { ...opcoes, colorScheme: tema, deviceScaleFactor: 2 }, '#/designer/producoes');
        p.setDefaultTimeout(15_000);
        const tocar = (l) => (celular ? l.tap() : l.click());
        await abrirAsPracas(p, ['SP'], celular);
        const festa = cardDe(p, 'Festa na Praça').locator('.prod-claquete');
        await festa.scrollIntoViewIfNeeded();
        await tocar(festa);
        const painel = p.getByRole('dialog');
        await painel.locator(':is(.cu-colunas, .cu-corpo-do-card)').waitFor();
        if (celular) await abrirACabeca(p, painel);
        const mais = painel.getByRole('button', { name: 'Ligar a uma campanha' });
        await mais.waitFor();
        await parar(p);
        await mais.evaluate((e) => e.scrollIntoView({ block: 'center' }));
        await assentou(p);
        await tocar(mais);
        await p.locator('.menu-ligar input').waitFor();
        await parar(p);
        await assentou(p);
        await foto(p, `${nome}-balao`);
        if (!ANTES) await inteiro(p, nome);
        // a busca vazia: o "+ Nova campanha" pede o nome
        const campanha = `Verão ${funcao === 'designer' ? 'da Vila' : 'do Morro'} ${celular ? 'Celular' : 'Mesa'} ${tema === 'dark' ? 'Noite' : 'Dia'}`;
        await tocar(p.getByRole('button', { name: '+ Nova campanha' }));
        await assentou(p);
        await foto(p, `${nome}-nova`);
        if (ANTES) {
          await ctx.close();
          continue;
        }
        const campo = p.getByRole('textbox', { name: 'Nome da nova campanha' });
        await campo.waitFor();
        assert.ok(await campo.evaluate((e) => e === document.activeElement), `${nome}: o foco no nome da nova`);
        await inteiro(p, `${nome} (o nome)`);
        await campo.fill(campanha);
        await p.waitForTimeout(150);
        await foto(p, `${nome}-nome`);
        await p.keyboard.press('Enter');
        await painel.locator('.campanhas-do-card .campanha', { hasText: campanha }).waitFor();
        await p.locator('.desfazer', { hasText: campanha }).waitFor();
        await foto(p, `${nome}-criou`);
        assert.deepEqual(ligadas(), [campanha], `${nome}: a nova ligada ao card`);
        // o desfazer tira a ligação e a campanha criada
        await p.locator('.desfazer').getByRole('button', { name: 'Desfazer' }).click();
        await painel.locator('.campanhas-do-card .campanha', { hasText: campanha }).waitFor({ state: 'detached' });
        await p.waitForFunction(() => !document.querySelector('.desfazer:not(.saindo)'));
        // (o desfazer vai ao servidor depois de a etiqueta sair: espera a resposta)
        const ate = async (f) => { for (let i = 0; i < 50 && !f(); i++) await p.waitForTimeout(100); return f(); };
        assert.ok(await ate(() => !ligadas().length), `${nome}: o desfazer tira a ligação`);
        assert.ok(await ate(() => db.prepare('SELECT COUNT(*) n FROM campanhas WHERE nome = ? AND apagada_em IS NULL').get(campanha).n === 0), `${nome}: o desfazer tira a campanha criada`);
        // com o texto buscado: cria com ele
        await tocar(mais);
        await p.locator('.menu-ligar input').fill(campanha);
        await tocar(p.getByRole('button', { name: '+ Nova campanha' }));
        await painel.locator('.campanhas-do-card .campanha', { hasText: campanha }).waitFor();
        assert.deepEqual(ligadas(), [campanha], `${nome}: a buscada vira a nova, ligada`);
        await p.locator('.desfazer').getByRole('button', { name: 'Desfazer' }).click();
        await painel.locator('.campanhas-do-card .campanha', { hasText: campanha }).waitFor({ state: 'detached' });
        await semCheckVerde(p, `${nome}`);
        assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${nome}: nada rola para o lado`);
        assert.deepEqual(erros, [], `${nome}: sem erro na página`);
        await ctx.close();
      }
  if (PASTA) await ladoALado(navegador, PASTA, `${prefixo}-computador-claro`, [`${prefixo}-designer-computador-claro-balao`, `${prefixo}-editor-computador-claro-balao`]);
  db.prepare('DELETE FROM campanhas_producoes').run();
  db.prepare('DELETE FROM campanhas').run();
  await visao('designer');
  console.log('ok: #350, o balão das campanhas inteiro, por cima, e o "+ Nova campanha" (pede o nome, cria com a busca, liga, desfaz)');
}

/** Os passos desta parte, na ordem da bateria (o nome é o do DESDE=). */
const passos = [
  ['asCampanhas', (c) => asCampanhas(c.navegador, c.url, c.chamadasAoTrello, c.db)],
  ['oBalaoDaCampanha', (c) => oBalaoDaCampanha(c.navegador, c.url, c.db, c.api)],
];

module.exports = { passos, funcoes: { asCampanhas, oBalaoDaCampanha } };
