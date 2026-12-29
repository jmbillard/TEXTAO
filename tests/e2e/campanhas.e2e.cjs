// Ponta a ponta da página da campanha e da lista das campanhas (#180), rodado à parte do vitest: `npm run e2e:campanhas`.
//
// Sobe o servidor e o Vite como os outros e2e (banco temporário, nada sai para a rede), com o Teable falso: a produção
// da arte e a Pauta, fictícias. A Lia (designer) cria as campanhas pela API; o Rui não tem papel (só lê).
// - A lista (#/campanhas): o caminho "Campanhas" no topo, um cartão por campanha com as contagens por etapa (sem a
//   arquivada) e quando foi mexida; a lupa filtra pelo nome sem caixa nem acento, e Esc limpa.
// - A página (#/campanhas/<id>, #256): o nome, os números e o Gantt das peças (sem o Kanban nem as contagens), a
//   arquivada pelo filtro do Gantt, a lupa da página; a barra abre o card aberto do centro.
// - O "+ Ligar Produções": a sugerida da mesma atração no alto da lista e várias pela busca, com o Desfazer; tirar pelo
//   card aberto; renomear (o nome se escreve de novo); a etiqueta na tela de Produções leva à página.
// - Os papéis: o Rui vê, sem os botões; a Lia (quem criou) apaga, volta para a lista, e o Desfazer traz de volta.
// - No celular, claro e escuro, sem rolar para o lado. Nenhum pedido ao Trello. Nada de "unha" nem de check verde.
//
// Precisa do Playwright com o Chromium. Instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:campanhas
// Com CAPTURAS=pasta, grava as capturas (densidade 2). Com VIDEO=pasta, grava o vídeo do movimento.
const assert = require('node:assert/strict');
const { mkdirSync, readdirSync, renameSync } = require('node:fs');
const { join } = require('node:path');
const { subir } = require('./tour.e2e.cjs');
const { areaDeToque, letraAMao, textosInclinados, ehPedidoAoTrello, semCheckVerde, semRolagemDeLado } = require('./coerencia.cjs');
const { esquemasDaRodada } = require('./variantes.cjs');
const { assentou } = require('./chegar.cjs');
const { abrirOsAtalhos } = require('./tours-das-telas.cjs');
const RAIZ = join(__dirname, '..', '..');

let chromium, devices;
try {
  ({ chromium, devices } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:campanhas');
  process.exit(2);
}

const LIA = 'lia.moraes@exemplo.com';
const RUI = 'rui.sem.cadastro@exemplo.com';
const CHEFE = 'chefe.ficticia@exemplo.com';
const CAPTURAS = process.env.CAPTURAS || '';
const VIDEO = process.env.VIDEO || '';
const VOCAB = { programas: [], redatores: [], editores: [], pauta: [] };

const DIA = 86_400_000;
const agora = Date.now();
const dm = (n) => new Date(agora + n * DIA).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit' });
const diaSP = (n) => new Date(agora + n * DIA).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
const ha = (n) => new Date(agora - n * DIA).toISOString();
const card = (n) => `c0ffee${String(n).padStart(18, '0')}`;
const linha = (id, fields) => ({ id, fields: { status: '[]', designers: null, arquivado: false, entregue: false, praca: null, filme: null, ...fields } });
const ARTE = [
  linha('recCampE2e1', { card_ID: card(1), claquete: `Novela Aurora Teaser ${dm(3)} SP`, artes: 'HOJE | AMANHÃ', data_entrada: ha(2) }),
  linha('recCampE2e2', { card_ID: card(2), claquete: `Novela Aurora Elenco ${dm(4)} SP`, status: '["PRODUZINDO"]', designers: '["Lia Moraes"]', artes: 'HOJE', prioridade: 'ALTA', data_entrada: ha(2) }),
  linha('recCampE2e3', { card_ID: card(3), claquete: `Novela Aurora Estreia ${dm(1)} SP`, status: '["FINALIZADO"]', designers: '["Caio Prates"]', entregue: true, artes: 'HOJE', data_entrada: ha(3), data_entrega: ha(1) }),
  linha('recCampE2e4', { card_ID: card(4), claquete: `Novela Aurora Abertura ${dm(5)} SP`, artes: 'VINHETA', data_entrada: ha(1) }),
  linha('recCampE2e5', { card_ID: card(5), claquete: `Novela Aurora Piloto ${dm(-2)} SP`, status: '["PRODUZINDO"]', arquivado: true, data_entrada: ha(6) }),
  linha('recCampE2e6', { card_ID: card(6), claquete: `Cozinha de Vó ${dm(2)} SP`, artes: 'VINHETA', data_entrada: ha(1) }),
  linha('recCampE2e7', { card_ID: card(7), claquete: `Show da Noite ${dm(3)} SP`, artes: 'HOJE', data_entrada: ha(1) }),
];
/** A Pauta (fictícia): a claquete do Elenco daqui a dois dias, com a Carla. */
function naPauta(id, claquete, editor, dia) {
  const sp = (h) => new Date(`${dia}T${h}:00-03:00`).toISOString();
  return { id, fields: { claquete, key: claquete.toUpperCase(), editor: { id: `rec${editor.replace(/\W/g, '')}`, title: editor }, data: sp('00:00'), expediente_inicio: sp('06:00'), expediente_fim: sp('15:00'), anotacao: null, alterado_em: ha(0) } };
}
const PAUTA = [naPauta('recPautaE2e1', `Novela Aurora Elenco ${dm(4)}`, 'Carla Noite', diaSP(2))];

async function abrir(navegador, url, opcoes, hash, { email = LIA, video = '' } = {}) {
  const ctx = await navegador.newContext({ extraHTTPHeaders: { 'cf-access-authenticated-user-email': email }, ...(CAPTURAS ? { deviceScaleFactor: 2 } : {}), ...(video ? { recordVideo: { dir: video, size: opcoes.viewport } } : {}), ...opcoes });
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(email), url }]);
  await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
  await ctx.route((u) => u.pathname === '/api/eu/tour', (r) => r.fulfill({ json: { ok: true } }));
  const p = await ctx.newPage();
  const erros = [];
  const aoTrello = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  // o pedido ao Trello é pelo endereço dele (o módulo TrelloEPracasDaConfiguracao.tsx, do Vite, não conta)
  p.on('request', (r) => ehPedidoAoTrello(r.url()) && aoTrello.push(r.url()));
  await p.goto(`${url}${hash}`);
  return { ctx, p, erros, aoTrello };
}
const capturar = async (p, nome) => {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  await p.waitForTimeout(450);
  await p.screenshot({ path: join(CAPTURAS, `${nome}.png`), fullPage: true });
};
const textos = async (l) => (await l.allTextContents()).map((t) => t.replace(/\s+/g, ' ').trim());
const hashDe = (p) => decodeURIComponent(new URL(p.url()).hash);
const contas = (p, onde) => p.locator(`${onde} .camp-contas li`).evaluateAll((ls) => ls.map((l) => [l.dataset.coluna, Number(l.querySelector('.prod-conta').textContent)]));
/** Nada de "unha" (faixa na borda esquerda) nos cartões, nos cards e nas linhas. */
async function semUnha(p, onde) {
  const unhas = await p.evaluate(() =>
    [...document.querySelectorAll('.camp-cartao-abrir, .prod-achado-abrir, .camp-ligar-dentro, .gantt, .gantt-linha, .gantt-barra')].filter((e) => {
      const s = getComputedStyle(e);
      return parseFloat(s.borderLeftWidth) > 1.5 || /inset\s+\d+px\s+0/.test(s.boxShadow);
    }).length,
  );
  assert.equal(unhas, 0, `${onde}: nada de unha`);
}

async function naLista(navegador, url, ids) {
  const { ctx, p, erros, aoTrello } = await abrir(navegador, url, { viewport: { width: 1440, height: 900 }, colorScheme: 'light' }, '#/campanhas');
  try {
    await p.locator('.camp-cartao').first().waitFor();
    assert.equal(await p.locator('.barra-topo nav.caminhos-do-topo a.topo-campanhas[aria-current="page"]').count(), 1, 'o caminho Campanhas no topo, aberto');
    assert.deepEqual(await textos(p.locator('.camp-cartao-nome')), ['Chamadas de elenco', 'AESP Verão', 'Lançamento Aurora'], 'a mexida por último primeiro');
    assert.deepEqual(await contas(p, `.camp-cartao[data-campanha="${ids.aurora}"]`), [['entrada', 1], ['produzindo', 1], ['entregue', 1]], 'as contagens sem a arquivada');
    // #657: a conta não encosta no nome da etapa
    const vaos = await p.locator('.camp-contas li').evaluateAll((ls) => ls.map((l) => l.querySelector('.camp-conta-nome').getBoundingClientRect().left - l.querySelector('.prod-conta').getBoundingClientRect().right));
    assert.ok(vaos.every((v) => v >= 4), `a conta afastada do nome: ${vaos}`);
    assert.match(await p.locator(`.camp-cartao[data-campanha="${ids.aurora}"] .camp-cartao-pe`).textContent(), /3 produções\s*·\s*mexida agora(?! há)/);
    await semUnha(p, 'a lista');
    await capturar(p, '01-lista-claro');
    // a coerência entre as telas (#171): a lupa no lugar de todas e nenhum check verde de estado
    {
      await semCheckVerde(p, 'as Campanhas');
      assert.deepEqual([...(await letraAMao(p)), ...(await textosInclinados(p))], [], 'as Campanhas: nenhum check verde de estado · sem letra à mão nem texto torto (#262)');
    }
    // a lupa: "/" abre; filtra sem caixa nem acento; Esc limpa
    await p.keyboard.press('/');
    await p.keyboard.type('AURORA');
    await p.waitForFunction(() => document.querySelectorAll('.camp-cartao').length === 1);
    // os números contam até o novo
    await p.waitForFunction(() => /1 campanha\s*·\s*3 produções\s*com/.test(document.querySelector('.camp-resumo').textContent));
    await capturar(p, '02-lista-busca');
    await p.keyboard.type('x');
    await p.locator('.camp-nada', { hasText: 'nenhuma campanha com isso' }).waitFor();
    await p.keyboard.press('Escape');
    await p.waitForFunction(() => document.querySelectorAll('.camp-cartao').length === 3);
    // abrir: o endereço da página
    await p.locator(`.camp-cartao[data-campanha="${ids.aurora}"] a`).click();
    await p.locator('.camp-titulo-nome', { hasText: 'Lançamento Aurora' }).waitFor();
    assert.equal(hashDe(p), `#/campanhas/${ids.aurora}`);
    // voltar pelo link e pelo voltar do navegador
    await p.locator('.camp-voltar').click();
    await p.locator('.camp-cartao').first().waitFor();
    await p.goBack();
    await p.locator('.camp-titulo-nome', { hasText: 'Lançamento Aurora' }).waitFor();
    assert.deepEqual(erros, []);
    assert.deepEqual(aoTrello, []);
  } finally {
    await ctx.close();
  }
}

/** A auditoria de UI (#634): o título, o "?", o campo da campanha nova, o foco do renomear, os alvos e o minimapa. */
async function auditoriaDeUi(navegador, url, ids) {
  for (const celular of [false, true]) {
    const onde = celular ? 'celular' : 'computador';
    const { ctx, p, erros } = await abrir(navegador, url, celular ? { ...devices['iPhone 13'], viewport: { width: 390, height: 844 } } : { viewport: { width: 1440, height: 900 } }, '#/campanhas');
    try {
      await p.locator('.camp-cartao').first().waitFor();
      // C-S1: um `h1` só, a 42 px (34 no celular), na margem do logo
      const titulo = await p.locator('h1').evaluateAll((hs) => hs.map((h) => [h.textContent, Math.round(h.getBoundingClientRect().left), getComputedStyle(h).fontSize]));
      assert.deepEqual(titulo, [['Campanhas', celular ? 16 : 32, celular ? '34px' : '42px']], `${onde}: o título da página`);
      // C-S3: os atalhos, no menu do perfil
      if (!celular) {
        await abrirOsAtalhos(p);
        await p.getByRole('dialog', { name: 'Atalhos: Campanhas' }).waitFor();
        await p.keyboard.press('Escape');
        await p.locator('.atalhos-cartao').waitFor({ state: 'detached' });
      }
      // C-F4: o campo abre no lugar do botão, numa linha, e a lista não sai do lugar
      const resumo = () => p.locator('.camp-resumo').evaluate((e) => Math.round(e.getBoundingClientRect().top));
      const antes = await resumo();
      await p.getByRole('button', { name: 'Nova campanha' }).click();
      const campo = p.getByRole('textbox', { name: 'O nome da campanha nova' });
      await campo.waitFor();
      await assentou(p);
      assert.equal(await resumo(), antes, `${onde}: a lista fica no lugar`);
      const alturas = await p.locator('.camp-nome-campo :is(input, button)').evaluateAll((es) => es.map((e) => [Math.round(e.getBoundingClientRect().height), Math.round(e.getBoundingClientRect().top)]));
      assert.equal(new Set(alturas.map(String)).size, 1, `${onde}: o campo, o Criar e o Cancelar na mesma linha e altura (${JSON.stringify(alturas)})`);
      assert.ok(alturas[0][0] <= 44, `${onde}: na altura de uma linha (${alturas[0][0]})`);
      assert.ok((await campo.boundingBox()).width >= 150, `${onde}: o campo com largura para o nome`);
      // o exemplo do campo cabe inteiro: medido como se fosse o texto digitado
      const exemplo = await campo.getAttribute('placeholder');
      await campo.fill(exemplo);
      const corte = await campo.evaluate((e) => e.scrollWidth - e.clientWidth);
      assert.ok(corte <= 0, `${onde}: o exemplo "${exemplo}" sem cortar (${corte} px a mais)`);
      await campo.fill('');
      await semRolagemDeLado(p, `${onde}: a campanha nova`);
      await campo.press('Escape');
      await p.getByRole('button', { name: 'Nova campanha' }).waitFor();

      await p.goto(`${url}#/campanhas/${ids.aurora}`);
      await p.locator('.gantt-peca').first().waitFor();
      // o renomear: o Esc e o Cancelar devolvem o foco ao lápis
      const lapis = p.locator('.camp-lapis');
      const focoNoLapis = () => p.waitForFunction(() => document.activeElement?.classList.contains('camp-lapis'), null, { timeout: 3000 });
      await lapis.focus();
      await p.keyboard.press('Enter');
      await p.getByRole('textbox', { name: 'O nome da campanha' }).press('Escape');
      await focoNoLapis();
      await p.keyboard.press('Enter');
      await p.getByRole('button', { name: 'Cancelar' }).click();
      await focoNoLapis();
      await p.mouse.move(1, 1);
      await p.waitForFunction(() => getComputedStyle(document.querySelector('.camp-lapis')).opacity === '1', null, { timeout: 3000 });
      // C-F9: o "‹ Campanhas" com 24 px (44 no toque)
      const area = await areaDeToque(p.locator('.camp-voltar'));
      assert.ok(area.h >= (celular ? 44 : 24) - 1, `${onde}: a área do "‹ Campanhas" (${area.h})`);
      // C-F13: a data do minimapa com o fundo dele, por cima da linha de hoje
      assert.notEqual(await p.locator('.gantt-mapa-sem').first().evaluate((e) => getComputedStyle(e).backgroundColor), 'rgba(0, 0, 0, 0)', `${onde}: a data do minimapa com fundo`);
      const [data, linha] = await p.locator('.gantt-mapa').evaluate((m) => ['.gantt-mapa-sem', '.gantt-mapa-hoje'].map((q) => m.querySelector(q).getBoundingClientRect().bottom));
      assert.ok(data >= linha, `${onde}: a linha de hoje não aparece embaixo da data (${data} e ${linha})`);
      const fim = await p.locator('.gantt-mapa').evaluate((m) => m.getBoundingClientRect().bottom);
      assert.ok(data <= fim - 1 + 0.01, `${onde}: o fundo da data não cobre a borda do mapa (${data} e ${fim})`);
      // C-S1: o título no mesmo lugar em todas as telas, na margem do logo, também entre 701 e 1099 px
      if (!celular) {
        for (const largura of [1000, 800]) {
          await p.setViewportSize({ width: largura, height: 900 });
          for (const rota of ['#/', '#/pauta', '#/roteiros', '#/campanhas', '#/pendencias', '#/filmes']) {
            await p.goto(`${url}${rota}`);
            const h1 = p.locator('h1.titulo-da-pagina:not(.prod-titulo-leitor)');
            await h1.first().waitFor();
            await assentou(p);
            const onde1 = await h1.first().evaluate((h) => [Math.round(h.getBoundingClientRect().left), Math.round(h.getBoundingClientRect().top), getComputedStyle(h).fontSize]);
            assert.deepEqual(onde1, [32, 90, largura > 900 ? '42px' : '34px'], `${largura} ${rota}: o título`);
          }
        }
      }
      assert.deepEqual(erros, []);
    } finally {
      await ctx.close();
    }
  }
}

async function naPagina(navegador, url, ids, video = '') {
  const { ctx, p, erros, aoTrello } = await abrir(navegador, url, { viewport: { width: 1440, height: 900 }, colorScheme: 'light' }, `#/campanhas/${ids.aurora}`, { video });
  try {
    await p.locator('.gantt-peca').first().waitFor();
    // #256: a página é o topo (os números e o pôster) e o Gantt; nada de colunas nem da linha das contagens
    assert.equal(await p.locator('.camp-pagina .prod-card, .camp-pagina .quadro-grade, .camp-resumo-linha').count(), 0, 'sem o Kanban e sem as contagens');
    assert.deepEqual((await textos(p.locator('.gantt-claq'))).sort(), [`Novela Aurora Elenco ${dm(4)} SP`, `Novela Aurora Estreia ${dm(1)} SP`, `Novela Aurora Teaser ${dm(3)} SP`]);
    assert.equal((await p.locator('.camp-numeros [data-numero="pecas"] b').textContent()).trim(), '3', 'as peças sem a arquivada');
    assert.equal((await p.locator('.camp-numeros [data-numero="entregues"] b').textContent()).trim(), '1');
    // a arquivada entra pelo filtro do Gantt, esmaecida
    const filtro = p.locator('.gantt-escolhas .cfg-filtro', { hasText: 'Arquivadas' });
    assert.equal((await filtro.locator('b').textContent()).trim(), '1');
    await filtro.click();
    await p.locator('.gantt-peca.arquivada', { hasText: 'Novela Aurora Piloto' }).waitFor();
    await filtro.click();
    await p.locator('.gantt-peca.arquivada').waitFor({ state: 'detached' });
    await semUnha(p, 'a página');
    await capturar(p, '03-pagina-claro');

    // a Pauta fora do ar: a frase do servidor, uma vez só
    {
      const outra = await abrir(navegador, url, { viewport: { width: 1440, height: 900 }, colorScheme: 'light' }, `#/campanhas/${ids.aurora}`);
      await outra.ctx.route((u) => u.pathname === `/api/campanhas/${ids.aurora}`, async (r) => {
        const res = await r.fetch();
        await r.fulfill({ response: res, json: { ...(await res.json()), pauta: { linhas: [], erro: 'A Pauta não respondeu.' } } });
      });
      await outra.p.reload();
      const nota = outra.p.locator('.camp-pagina .prod-sem-ligacao');
      await nota.waitFor();
      assert.equal((await nota.textContent()).trim(), 'A Pauta não respondeu.');
      await outra.ctx.close();
    }

    // ligar pelo "+ Ligar Produções": a sugerida da mesma atração no alto, sem buscar; e várias pela busca
    await p.getByRole('button', { name: 'Ligar Produções' }).click();
    const painel = p.locator('.camp-ligar.aberto');
    await painel.waitFor();
    const primeiro = painel.locator('.prod-achado').first();
    assert.equal(await primeiro.getAttribute('data-sugerida'), '', 'a sugerida no alto da lista');
    assert.match(await primeiro.textContent(), /Novela Aurora Abertura/);
    await primeiro.locator('.prod-achado-abrir').click();
    await painel.getByRole('searchbox', { name: 'Buscar Produções para ligar' }).fill('cozinha');
    await painel.locator('.prod-achado-abrir', { hasText: 'Cozinha de Vó' }).click();
    await painel.getByRole('searchbox').fill('noite');
    await painel.locator('.prod-achado-abrir', { hasText: 'Show da Noite' }).click();
    assert.equal(await painel.locator('.prod-achado-abrir.escolhida').count(), 1);
    assert.deepEqual(await textos(painel.locator('.camp-escolhida')), [`Novela Aurora Abertura ${dm(5)} SP`, `Cozinha de Vó ${dm(2)} SP`, `Show da Noite ${dm(3)} SP`]);
    await painel.getByRole('searchbox').fill('aurora teaser');
    await painel.locator('.prod-achado-abrir.ja-esta', { hasText: 'já está na campanha' }).waitFor();
    await semUnha(p, 'o ligar Produções');
    // com as peças do app: um jeito só de fechar, sem texto que explica a tela e a praça no selo dela
    assert.equal(await painel.getByRole('button', { name: 'Fechar' }).count(), 0, 'fecha pelo "Ligar Produções", o botão que abre');
    assert.doesNotMatch(await painel.textContent(), /um clique escolhe|ninguém pegou/);
    assert.ok(await painel.locator('.prod-achado-praca .selo-da-praca').count(), 'a praça no selo');
    await capturar(p, '05-ligar-varias');
    await painel.getByRole('button', { name: 'Ligar 3 Produções' }).click();
    for (const k of ['Novela Aurora Abertura', 'Cozinha de Vó', 'Show da Noite']) await p.locator('.gantt-claq', { hasText: k }).waitFor();
    await p.locator('.desfazer', { hasText: '3 Produções entraram na campanha' }).waitFor();
    await p.locator('.camp-ligar:not(.aberto)').waitFor({ state: 'attached' });
    await capturar(p, '04-ligadas');
    // o Desfazer tira as três
    await p.locator('.desfazer').getByRole('button', { name: 'Desfazer' }).click();
    await p.waitForFunction(() => document.querySelectorAll('.gantt-peca').length === 3);
    // o Esc no campo vazio fecha, e o foco volta ao botão que abre
    await p.getByRole('button', { name: 'Ligar Produções' }).click();
    await painel.getByRole('searchbox', { name: 'Buscar Produções para ligar' }).press('Escape');
    await p.locator('.camp-ligar:not(.aberto)').waitFor({ state: 'attached' });
    assert.ok(await p.evaluate(() => document.activeElement?.classList.contains('camp-abrir-ligar')), 'o foco volta ao "Ligar Produções"');
    // e ligar de novo a Cozinha e o Show (o resto do teste conta com elas)
    await p.getByRole('button', { name: 'Ligar Produções' }).click();
    await painel.getByRole('searchbox', { name: 'Buscar Produções para ligar' }).fill('cozinha');
    await painel.locator('.prod-achado-abrir', { hasText: 'Cozinha de Vó' }).click();
    await painel.getByRole('searchbox').fill('noite');
    await painel.locator('.prod-achado-abrir', { hasText: 'Show da Noite' }).click();
    await painel.getByRole('button', { name: 'Ligar 2 Produções' }).click();
    await p.waitForFunction(() => document.querySelectorAll('.gantt-peca').length === 5);

    // tirar pelo card aberto (o × da etiqueta da campanha): a linha sai do Gantt; o Desfazer do card traz de volta
    await p.locator('.gantt-peca', { hasText: 'Show da Noite' }).locator('.gantt-barra').click();
    await p.locator('.card-aberto[role="dialog"]').waitFor();
    await p.locator('.card-aberto').getByRole('button', { name: 'Tirar da campanha Lançamento Aurora' }).click();
    await p.locator('.gantt-peca', { hasText: 'Show da Noite' }).waitFor({ state: 'detached' });
    await capturar(p, '06-tirou');
    await p.keyboard.press('Escape');
    await p.locator('.card-aberto').waitFor({ state: 'detached' });

    // renomear: o lápis, Enter salva, e o nome se escreve de novo
    await p.locator('.camp-titulo').hover();
    await p.getByRole('button', { name: 'Renomear Lançamento Aurora' }).click();
    const nome = p.getByRole('textbox', { name: 'O nome da campanha' });
    await nome.fill('Lançamento Aurora 2027');
    await capturar(p, '07-renomear');
    await nome.press('Enter');
    await p.locator('.camp-titulo-nome', { hasText: 'Lançamento Aurora 2027' }).waitFor();

    // a lupa da página: filtra as linhas do Gantt
    await p.keyboard.press('/');
    await p.keyboard.type('elenco');
    await p.waitForFunction(() => document.querySelectorAll('.gantt-peca').length === 1);
    await capturar(p, '08-pagina-busca');
    await p.keyboard.press('Escape');
    await p.waitForFunction(() => document.querySelectorAll('.gantt-peca').length > 1);

    // a barra abre o card aberto do centro, com a etiqueta já com o nome novo; Esc fecha
    await p.locator('.gantt-peca', { hasText: 'Novela Aurora Elenco' }).locator('.gantt-barra').click();
    await p.locator('.card-aberto[role="dialog"]').waitFor();
    await p.locator('.card-aberto .campanha-nome', { hasText: 'Lançamento Aurora 2027' }).waitFor();
    await p.waitForTimeout(400);
    await capturar(p, '09-card-aberto');
    await p.keyboard.press('Escape');
    await p.locator('.card-aberto').waitFor({ state: 'detached' });
    if (video) await p.waitForTimeout(600);
    assert.deepEqual(erros, []);
    assert.deepEqual(aoTrello, []);
  } finally {
    await ctx.close();
  }
}

async function pelaEtiqueta(navegador, url, ids) {
  // (a 1600 px, as três praças abertas, também com os blocos dos filmes e dos VTs ao lado, #217)
  const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1600, height: 900 } }, '#/designer/producoes');
  try {
    // no card da tela, a etiqueta filtra (#179); no card aberto, ela leva à página da campanha
    const cozinha = p.locator('.prod-card', { has: p.locator('.prod-claquete', { hasText: 'Cozinha de Vó' }) });
    await cozinha.locator('.prod-atracao, .prod-claquete-texto').first().click();
    await p.locator('.card-aberto[role="dialog"]').waitFor();
    await p.locator('.card-aberto').getByRole('button', { name: 'Abrir a campanha AESP Verão' }).click();
    await p.locator('.camp-titulo-nome', { hasText: 'AESP Verão' }).waitFor();
    assert.equal(hashDe(p), `#/campanhas/${ids.aesp}`, 'a etiqueta leva à página da campanha');
    assert.equal(await p.locator('.card-aberto').count(), 0, 'o card aberto fechou com a troca de tela');
    assert.equal(await p.evaluate(() => document.documentElement.style.overflow), '', 'a página rola de novo');
    assert.deepEqual(erros, []);
  } finally {
    await ctx.close();
  }
}

async function osPapeis(navegador, url, ids) {
  // o Rui só lê: sem lápis, sem ligar, sem apagar, sem tirar, sem sugestões
  {
    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1440, height: 900 } }, `#/campanhas/${ids.aurora}`, { email: RUI });
    try {
      await p.locator('.gantt-peca').first().waitFor();
      for (const s of ['.camp-lapis', '.camp-abrir-ligar', '.camp-apagar', '.camp-ligar', '.camp-poster-botao']) assert.equal(await p.locator(s).count(), 0, `o Rui não tem ${s}`);
      await p.goto(`${url}#/campanhas`);
      await p.locator('.camp-cartao').first().waitFor();
      assert.equal(await p.locator('.camp-nova').count(), 0, 'o Rui não cria');
      assert.deepEqual(erros, []);
    } finally {
      await ctx.close();
    }
  }
  // a Lia criou: apaga, volta para a lista com o Desfazer, e ele traz a campanha de volta
  const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1440, height: 900 } }, `#/campanhas/${ids.aesp}`);
  try {
    await p.locator('.camp-titulo-nome', { hasText: 'AESP Verão' }).waitFor();
    await p.getByRole('button', { name: 'Apagar a campanha AESP Verão' }).click();
    await p.locator('.desfazer', { hasText: 'A campanha AESP Verão foi apagada' }).waitFor();
    assert.equal(hashDe(p), '#/campanhas');
    await p.waitForFunction(() => ![...document.querySelectorAll('.camp-cartao-nome')].some((e) => e.textContent.includes('AESP')));
    await capturar(p, '10-apagada-desfazer');
    await p.locator('.desfazer').getByRole('button', { name: 'Desfazer' }).click();
    await p.locator('.camp-cartao-nome', { hasText: 'AESP Verão' }).waitFor();
    // criar pela lista: o nome, Enter, e a página da nova
    await p.getByRole('button', { name: 'Nova campanha' }).click();
    await p.getByRole('textbox', { name: 'O nome da campanha nova' }).fill('Chamadas de Natal');
    await p.keyboard.press('Enter');
    await p.locator('.camp-titulo-nome', { hasText: 'Chamadas de Natal' }).waitFor();
    await p.locator('.camp-nada', { hasText: 'nenhuma Produção na campanha' }).waitFor();
    const margem = (s) => p.locator(s).first().evaluate((e) => { const rg = document.createRange(); rg.selectNodeContents(e); return rg.getBoundingClientRect().left; });
    assert.ok(Math.abs((await margem('.camp-nada')) - (await margem('.camp-numeros, .camp-titulo'))) <= 1, 'o aviso na margem da página');
    assert.deepEqual(erros, []);
  } finally {
    await ctx.close();
  }
}

async function noCelularEEscuro(navegador, url, ids) {
  for (const tema of esquemasDaRodada()) {
    const { ctx, p, erros } = await abrir(navegador, url, { ...devices['iPhone 13'], colorScheme: tema }, '#/campanhas');
    try {
      await p.locator('.camp-cartao').first().waitFor();
      await semRolagemDeLado(p, `a lista no celular (${tema})`);
      await capturar(p, `11-celular-lista-${tema}`);
      // nas telas estreitas o campo fica com a linha e os dois botões descem juntos
      for (const width of [320, 360, 390]) {
        await p.setViewportSize({ width, height: 700 });
        await p.getByRole('button', { name: 'Nova campanha' }).click();
        const campo = p.getByRole('textbox', { name: 'O nome da campanha nova' });
        await campo.waitFor();
        await assentou(p);
        const topos = await p.locator('.camp-nome-campo .botao').evaluateAll((es) => es.map((e) => Math.round(e.getBoundingClientRect().top)));
        assert.equal(topos[0], topos[1], `${width} px (${tema}): o Criar e o Cancelar na mesma linha (${topos.join(' e ')})`);
        await semRolagemDeLado(p, `a campanha nova a ${width} px (${tema})`);
        await campo.press('Escape');
      }
      await p.goto(`${url}#/campanhas/${ids.aurora}`);
      await p.locator('.gantt-peca').first().waitFor();
      await semRolagemDeLado(p, `a página no celular (${tema})`);
      await capturar(p, `12-celular-pagina-${tema}`);
      assert.deepEqual(erros, []);
    } finally {
      await ctx.close();
    }
  }
  const { ctx, p } = await abrir(navegador, url, { viewport: { width: 1440, height: 900 }, colorScheme: 'dark' }, `#/campanhas/${ids.aurora}`);
  try {
    await p.locator('.gantt-peca').first().waitFor();
    await capturar(p, '13-pagina-escuro');
    await p.goto(`${url}#/campanhas`);
    await p.locator('.camp-cartao').first().waitFor();
    await capturar(p, '14-lista-escuro');
  } finally {
    await ctx.close();
  }
}

async function principal() {
  const { TEABLE_FALSO, teableFalso } = await import(join(RAIZ, 'tests', 'fixtures', 'teable-falso.mjs'));
  const { comTabelas } = await import(join(RAIZ, 'servidor', 'tabelas-do-teable.mjs'));
  const { criarCadastros } = await import(join(RAIZ, 'servidor', 'cadastros.mjs'));
  const DESIGNERS = [
    { id: 'recDesignerE2e', fields: { designer: 'Lia Moraes', email: LIA, designer_ID: 'membroLia', status: 'ativo' } },
    { id: 'recDesignerCaioE2e', fields: { designer: 'Caio Prates', email: 'caio.prates@exemplo.com', designer_ID: 'membroCaio', status: 'ativo' } },
  ];
  const teable = teableFalso({ ARTE_producao: 'arte_e2e', designers: 'designers_e2e', atracoes: 'atracoes_e2e', EDICAO_producao: 'pauta_e2e' }, { registros: { ARTE_producao: ARTE, designers: DESIGNERS, atracoes: [], EDICAO_producao: PAUTA } });
  const PG = { TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso' };
  const buscar = async (u) => {
    throw new Error(`o teste não sai para a rede: ${u}`);
  };
  const trello = { env: { ...PG, ...comTabelas({ ARTE_producao: 'arte_e2e' }), TRELLO_KEY: 'chave-falsa', TRELLO_TOKEN: 'token-falso' }, consultar: teable.consultar, buscar };
  const s = await subir({ teable, pg: teable.abrirPg, trello, cadastros: (env) => criarCadastros(env, { buscar: teable }), env: { CADASTRO_ADMINS: CHEFE, ...TEABLE_FALSO, ...PG, TRELLO_LISTA_SP: 'entradaSP', TRELLO_SAIDA_SP: 'saidaSP' } });
  await s.app.pessoasProntas;
  // a carga das Produções: a da subida, com o PROMeiro vazio (#375: o recarregar só roda assim)
  await s.app.releituraPronta;
  for (const e of [LIA, RUI, CHEFE]) await fetch(`${s.api}/eu/tour`, { method: 'POST', headers: { 'cf-access-authenticated-user-email': e } });
  // o Rui não tem papel que mexa nas campanhas (#203): o administrador o deixa com o OK, vendo sem mexer
  await fetch(`${s.api}/configuracao/pessoas`, { method: 'POST', headers: { 'cf-access-authenticated-user-email': CHEFE, 'content-type': 'application/json' }, body: JSON.stringify({ acao: 'adicionar', email: RUI, ok: true }) });
  // a atração escolhida no card aberto (#160): as da Aurora juntas
  const idDe = (inicio) => s.db.prepare('SELECT id FROM producoes WHERE claquete LIKE ?').get(`${inicio}%`).id;
  for (const k of ['Novela Aurora Teaser', 'Novela Aurora Elenco', 'Novela Aurora Estreia', 'Novela Aurora Abertura', 'Novela Aurora Piloto']) s.db.prepare('UPDATE producoes SET atracao = ? WHERE id = ?').run('Novela Aurora', idDe(k));
  // as campanhas, criadas pela Lia (a designer) pela API
  const comoLia = (caminho, corpo) => fetch(`${s.api}${caminho}`, { method: 'POST', headers: { 'cf-access-authenticated-user-email': LIA, 'content-type': 'application/json' }, body: JSON.stringify(corpo) }).then((r) => r.json());
  const criar = async (nome, ligadas) => {
    const { campanha } = await comoLia('/campanhas', { nome });
    if (ligadas.length) await comoLia(`/campanhas/${campanha.id}/producoes`, { producoes: ligadas.map(idDe), liga: true });
    await new Promise((ok) => setTimeout(ok, 15));
    return campanha.id;
  };
  const aurora = await criar('Lançamento Aurora', ['Novela Aurora Teaser', 'Novela Aurora Elenco', 'Novela Aurora Estreia']);
  // a arquivada continua na campanha (ligada antes de arquivar)
  s.db.prepare('INSERT INTO campanhas_producoes (campanha_id, producao_id, ligada_por, ligada_em) VALUES (?, ?, ?, ?)').run(aurora, idDe('Novela Aurora Piloto'), LIA, new Date().toISOString());
  const aesp = await criar('AESP Verão', ['Cozinha de Vó']);
  await criar('Chamadas de elenco', []);
  const ids = { aurora, aesp };
  const navegador = await chromium.launch();
  let falhou = false;
  try {
    await naLista(navegador, s.url, ids);
    await auditoriaDeUi(navegador, s.url, ids);
    await naPagina(navegador, s.url, ids);
    await pelaEtiqueta(navegador, s.url, ids);
    await noCelularEEscuro(navegador, s.url, ids);
    await osPapeis(navegador, s.url, ids);
    if (VIDEO) {
      // o vídeo do movimento: a página de novo (o nome volta para o de antes), com a sugestão, o ligar e o tirar
      await comoLia(`/campanhas/${aurora}/nome`, { nome: 'Lançamento Aurora' });
      await comoLia(`/campanhas/${aurora}/producoes`, { producoes: ['Cozinha de Vó', 'Show da Noite'].map(idDe), liga: false });
      const pasta = join(VIDEO, 'bruto');
      await naPagina(navegador, s.url, ids, pasta);
      const [arquivo] = readdirSync(pasta).filter((n) => n.endsWith('.webm'));
      if (arquivo) renameSync(join(pasta, arquivo), join(VIDEO, 'campanhas.webm'));
    }
    console.log('e2e campanhas: ok');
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
