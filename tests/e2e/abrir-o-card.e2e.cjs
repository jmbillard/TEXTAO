// O card abre de toda tela que abre a ProducaoAberta: as Produções, o Hoje, a página da campanha e a Agenda da Fila (o
// card compacto, com a Produção nas Produções, e o minicard da Produção arquivada, que só tem o id dela). Cada um mostra
// a claquete no título em poucos segundos, nunca o "Lendo a Produção…" para sempre. O card compacto da Fila (#513) passa
// o card que a tela já tem e abre na hora, como nas Produções: nem um instante de "Lendo a Produção…", mesmo com a
// leitura da Produção demorando. A Pauta tem o passo dela no
// pauta.e2e.cjs (SO=abrir-o-card), que o `npm run e2e:abrir-o-card` também roda.
//
//   NODE_PATH=$(npm root -g) npm run e2e:abrir-o-card
const assert = require('node:assert/strict');
const { montar, abrir, cardDe, LIA, COMPUTADOR } = require('./producoes/comum.cjs');
const { subir, contexto } = require('./tour.e2e.cjs');
const { semearAgenda, prepararOResumo, andamentoComOCard, levarAteAAgenda } = require('./agenda-celular.e2e.cjs');

/** O card aberto sai do "Lendo a Produção…" e mostra a claquete no título. */
async function abriuCom(p, claquete, onde) {
  const painel = p.locator('.card-aberto');
  await painel.waitFor({ timeout: 5000 });
  await painel.locator('.cu-titulo-lendo').waitFor({ state: 'detached', timeout: 10000 });
  const titulo = (await painel.locator('#prod-aberta-titulo').textContent()).replace(/\s+/g, ' ');
  assert.ok(titulo.includes(claquete), `${onde}: o card abre com a claquete (${titulo})`);
  await p.keyboard.press('Escape');
  await p.locator('.card-aberto-camada').waitFor({ state: 'detached', timeout: 5000 });
}

async function nasTelasDasProducoes() {
  const m = await montar();
  try {
    const em = new Date().toISOString();
    const festa = m.db.prepare("SELECT id, claquete FROM producoes WHERE claquete LIKE 'Festa na Praça%'").get();
    // a Lia na Festa (os Meus cards do Hoje) e a Festa numa campanha (fictícia)
    m.db.prepare("UPDATE producoes SET designers = '[\"Lia Moraes\"]', etapa = 'produzindo' WHERE id = ?").run(festa.id);
    m.db.prepare("INSERT INTO campanhas (id, nome, chave, criada_em, mexida_em) VALUES ('camp-abrir-e2e', 'Campanha Fictícia', 'campanha ficticia', ?, ?)").run(em, em);
    m.db.prepare("INSERT INTO campanhas_producoes (campanha_id, producao_id, ligada_em) VALUES ('camp-abrir-e2e', ?, ?)").run(festa.id, em);
    const viewport = { width: COMPUTADOR, height: 1000 };

    // as Produções
    {
      const { ctx, p, erros } = await abrir(m.navegador, m.url, { viewport });
      const c = cardDe(p, 'Festa na Praça');
      await c.waitFor();
      await c.locator('.prod-atracao').click();
      await abriuCom(p, festa.claquete, 'as Produções');
      assert.deepEqual(erros, [], 'as Produções: erros na página');
      await ctx.close();
    }
    // o Hoje (os Meus cards)
    {
      const { ctx, p, erros } = await abrir(m.navegador, m.url, { viewport }, '#/', { email: LIA });
      const c = p.locator('.hoje-lista .prod-card', { has: p.locator('.prod-claquete', { hasText: 'Festa na Praça' }) }).first();
      await c.waitFor();
      await c.locator('.prod-atracao').click();
      await abriuCom(p, festa.claquete, 'o Hoje');
      assert.deepEqual(erros, [], 'o Hoje: erros na página');
      await ctx.close();
    }
    // a página da campanha
    {
      const { ctx, p, erros } = await abrir(m.navegador, m.url, { viewport }, '#/campanhas/camp-abrir-e2e');
      // a barra da Produção no Gantt da campanha abre o card
      const barra = p.locator('.gantt-peca', { has: p.locator('.gantt-claq', { hasText: 'Festa na Praça' }) }).locator('.gantt-barra').first();
      await barra.waitFor({ timeout: 10000 });
      await barra.click();
      await abriuCom(p, festa.claquete, 'a campanha');
      assert.deepEqual(erros, [], 'a campanha: erros na página');
      await ctx.close();
    }
    console.log('ok: o card abre pelas Produções, pelo Hoje e pela página da campanha');
  } finally {
    await m.descer();
  }
}

async function naFila() {
  const amb = await subir();
  const { chromium } = require('playwright');
  const navegador = await chromium.launch();
  try {
    await semearAgenda(amb.api);
    prepararOResumo(amb.db);
    await fetch(`${amb.api}/eu/tour`, { method: 'POST', headers: { 'cf-access-authenticated-user-email': LIA } });
    const { claquete } = amb.db.prepare("SELECT claquete FROM producoes WHERE id = 'prod-e2e-resumo'").get();
    const abrirNaAgenda = async (seletor, onde, { naHora = false } = {}) => {
      const { ctx, p, erros } = await contexto(navegador, 'about:blank', { viewport: { width: 1440, height: 900 } });
      await ctx.route('**/api/andamento', async (r) => r.fulfill({ json: await andamentoComOCard(r) }));
      // #513: a leitura da Produção demora; o card que abre na hora não espera por ela
      if (naHora)
        await ctx.route(/\/api\/producoes\/aberta\?producao=prod-e2e-resumo/, async (r) => {
          await new Promise((ok) => setTimeout(ok, 1500));
          await r.continue();
        });
      await p.goto(`${amb.url}#/designer`);
      await p.waitForSelector('.secao-trello .sanfona');
      await p.waitForTimeout(1200);
      await levarAteAAgenda(p);
      const card = p.locator('.secao-trello .sanfona [data-card="agdhoje2"]');
      await card.locator(seletor).waitFor({ timeout: 5000 });
      // #513: anota se o "Lendo a Produção…" aparece em algum instante
      if (naHora)
        await p.evaluate(() => {
          window.__lendo = false;
          new MutationObserver(() => document.querySelector('.cu-titulo-lendo') && (window.__lendo = true)).observe(document.body, { childList: true, subtree: true });
        });
      await card.locator(seletor).first().click();
      if (naHora) {
        await p.locator('.card-aberto #prod-aberta-titulo').waitFor({ timeout: 5000 });
        assert.equal(await p.evaluate(() => window.__lendo), false, `${onde}: abre na hora, sem o "Lendo a Produção…"`);
      }
      await abriuCom(p, claquete, onde);
      assert.deepEqual(erros, [], `${onde}: erros na página`);
      await ctx.close();
    };
    // o card compacto (a Produção nas Produções: o card dela vem no andamento)
    await abrirNaAgenda('.prod-card', 'a Fila, o card compacto', { naHora: true });
    // o minicard da Produção arquivada (o card arquivado no Trello): o andamento só tem o id dela, e a leitura do card
    // traz o card mesmo fora das Produções
    amb.db.prepare("UPDATE producoes SET arquivada = 1, etapa = 'entregue' WHERE id = 'prod-e2e-resumo'").run();
    await abrirNaAgenda('.card-semana-abrir', 'a Fila, a Produção arquivada');
    console.log('ok: o card abre pela Agenda da Fila, o compacto e o da Produção arquivada');
  } finally {
    await navegador.close();
    await amb.descer();
  }
}

(async () => {
  try {
    await naFila();
    await nasTelasDasProducoes();
  } catch (e) {
    console.error(e);
    process.exit(1);
  }
  process.exit(0);
})();
