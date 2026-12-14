// O teste do helper `chegar.cjs` (#550): percorre a tabela TELAS e abre o card de uma Produção em cada tela que abre a
// ProducaoAberta (as Produções, as da edição, o Hoje, a página da campanha, a Agenda da Fila e a Pauta). Cada uma
// mostra a claquete no título em poucos segundos, nunca o "Lendo a Produção…" para sempre. Na Agenda, o card compacto
// (#513) passa o card que a tela já tem e abre na hora, sem nem um instante de "Lendo a Produção…", mesmo com a leitura
// da Produção demorando; o minicard da Produção arquivada só tem o id dela. A Pauta e as Produções da edição, que leem a
// pauta da edição, têm o passo no pauta.e2e.cjs (SO=abrir-o-card), que o `npm run e2e:abrir-o-card` também roda.
// Roda primeiro sempre que o helper ou uma tela da tabela muda.
//
//   NODE_PATH=$(npm root -g) npm run e2e:abrir-o-card
const assert = require('node:assert/strict');
const { montar, LIA } = require('./producoes/comum.cjs');
const { subir } = require('./tour.e2e.cjs');
const { semearAgenda, prepararOResumo, andamentoComOCard } = require('./agenda-celular.e2e.cjs');
const { abrirTela, abrirCard, fecharCard, TELAS } = require('./chegar.cjs');

// as telas cujo passo mora em outra bateria, com o servidor e os dados dela
const EM_OUTRA_BATERIA = { pauta: 'pauta.e2e.cjs (SO=abrir-o-card)', 'producoes-da-edicao': 'pauta.e2e.cjs (SO=abrir-o-card), que tem a pauta da edição' };

/** Abre a tela, abre o card, fecha o card e confere que a página não teve erro nem rolou para o lado. */
async function abrirEFechar(navegador, servidor, tela, alvo, opcoes) {
  const t = await abrirTela(navegador, servidor, tela, opcoes);
  await abrirCard(t, alvo);
  await t.semRolagemDeLado();
  await fecharCard(t);
  await t.fechar();
}

async function nasTelasDasProducoes(cobertas) {
  const m = await montar();
  try {
    const em = new Date().toISOString();
    const festa = m.db.prepare("SELECT id, claquete FROM producoes WHERE claquete LIKE 'Festa na Praça%'").get();
    // a Lia na Festa (os Meus cards do Hoje) e a Festa numa campanha (fictícia)
    m.db.prepare("UPDATE producoes SET designers = '[\"Lia Moraes\"]', etapa = 'produzindo' WHERE id = ?").run(festa.id);
    m.db.prepare("INSERT INTO campanhas (id, nome, chave, criada_em, mexida_em) VALUES ('camp-abrir-e2e', 'Campanha Fictícia', 'campanha ficticia', ?, ?)").run(em, em);
    m.db.prepare("INSERT INTO campanhas_producoes (campanha_id, producao_id, ligada_em) VALUES ('camp-abrir-e2e', ?, ?)").run(festa.id, em);
    const alvo = { claquete: festa.claquete };
    await abrirEFechar(m.navegador, m, 'producoes', alvo);
    cobertas.add('producoes');
    await abrirEFechar(m.navegador, m, 'hoje', alvo, { pessoa: LIA });
    cobertas.add('hoje');
    // pelo id: a barra da Produção no Gantt da campanha
    await abrirEFechar(m.navegador, m, 'campanha', { producao: festa.id }, { id: 'camp-abrir-e2e' });
    cobertas.add('campanha');
    console.log('ok: o card abre pelas Produções, pelo Hoje e pela página da campanha');
  } finally {
    await m.descer();
  }
}

async function naAgenda(cobertas) {
  const amb = await subir();
  const { chromium } = require('playwright');
  const navegador = await chromium.launch();
  try {
    await semearAgenda(amb.api);
    prepararOResumo(amb.db);
    const { claquete } = amb.db.prepare("SELECT claquete FROM producoes WHERE id = 'prod-e2e-resumo'").get();
    const antes = (naHora) => async ({ ctx }) => {
      await ctx.route('**/api/andamento', async (r) => r.fulfill({ json: await andamentoComOCard(r) }));
      // #513: a leitura da Produção demora; o card que abre na hora não espera por ela
      if (naHora)
        await ctx.route(/\/api\/producoes\/aberta\?producao=prod-e2e-resumo/, async (r) => {
          await new Promise((ok) => setTimeout(ok, 1500));
          await r.continue();
        });
    };
    // o card compacto (a Produção nas Produções: o card dela vem no andamento), que abre na hora
    {
      const tela = await abrirTela(navegador, amb, 'agenda', { antes: antes(true) });
      // anota se o "Lendo a Produção…" aparece em algum instante
      await tela.p.evaluate(() => {
        window.__lendo = false;
        new MutationObserver(() => document.querySelector('.cu-titulo-lendo') && (window.__lendo = true)).observe(document.body, { childList: true, subtree: true });
      });
      await abrirCard(tela, { claquete });
      assert.equal(await tela.p.evaluate(() => window.__lendo), false, 'a Agenda, o card compacto: abre na hora, sem o "Lendo a Produção…"');
      await fecharCard(tela);
      await tela.fechar();
    }
    // o minicard da Produção arquivada (o card arquivado no Trello): o andamento só tem o id dela, e a leitura do card
    // traz o card mesmo fora das Produções
    amb.db.prepare("UPDATE producoes SET arquivada = 1, etapa = 'entregue' WHERE id = 'prod-e2e-resumo'").run();
    await abrirEFechar(navegador, amb, 'agenda', { claquete }, { antes: antes(false) });
    cobertas.add('agenda');
    console.log('ok: o card abre pela Agenda da Fila, o compacto e o da Produção arquivada');
  } finally {
    await navegador.close();
    await amb.descer();
  }
}

(async () => {
  try {
    const cobertas = new Set(Object.keys(EM_OUTRA_BATERIA));
    await naAgenda(cobertas);
    await nasTelasDasProducoes(cobertas);
    assert.deepEqual(Object.keys(TELAS).filter((t) => !cobertas.has(t)), [], 'toda tela da tabela TELAS tem o seu passo');
  } catch (e) {
    console.error(e);
    process.exit(1);
  }
  process.exit(0);
})();
