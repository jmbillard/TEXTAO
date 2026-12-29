// Ponta a ponta do Gantt das peças na página da campanha (#256), rodado à parte do vitest: `npm run e2e:gantt`.
//
// Sobe o servidor e o Vite como os outros e2e (banco temporário, nada sai para a rede), com o Teable falso: a produção
// da arte e a Pauta, fictícias. A Lia (designer) cria a campanha pela API.
// - Os números do topo: as atrasadas contam só a aberta com o prazo vencido (a entregue com atraso fica de fora).
// - O Gantt: a barra da aberta com o tracejado até o prazo, o vermelho da aberta atrasada e o da entregue com atraso.
// - O agrupamento (praça, atração, pessoa) e a escala (dia, semana): a regra do ícone (a não escolhida só com o ícone),
//   lembrados depois de recarregar; por pessoa, as raias de designer, redator e editor, com a carga, e a peça de duas
//   designers nas duas raias.
// - O minimapa: a janela à vista, que se arrasta (a grade rola junto).
// - O clique numa barra abre o card aberto universal.
// - O pôster: o megafone sem ele; sobe pelo seletor, aparece no topo e na lista, sai e volta com o Desfazer.
// - As regras de UI: nada de "unha" nem de check verde, a lupa no lugar, nenhuma barra de rolagem por cima de canto
//   arredondado (`rolagemNosCantos`), nada sobreposto nem cortado (`sobreposicoes`), sem rolar para o lado no celular.
//
// Precisa do Playwright com o Chromium. Instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:gantt
// Com CAPTURAS=pasta, grava as capturas (densidade 2): computador e celular, claro e escuro, cada agrupamento.
const assert = require('node:assert/strict');
const { mkdirSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const { tmpdir } = require('node:os');
const { subir } = require('./tour.e2e.cjs');
const { variantes, esquemaDe } = require('./variantes.cjs');
const { ehPedidoAoTrello, rolagemNosCantos, sobreposicoes, semCheckVerde, semRolagemDeLado } = require('./coerencia.cjs');
const RAIZ = join(__dirname, '..', '..');

let chromium, devices;
try {
  ({ chromium, devices } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:gantt');
  process.exit(2);
}

const LIA = 'lia.moraes@exemplo.com';
const CHEFE = 'chefe.ficticia@exemplo.com';
const CAPTURAS = process.env.CAPTURAS || '';
const VOCAB = { programas: [], redatores: [], editores: [], pauta: [] };

const DIA = 86_400_000;
const agora = Date.now();
const dm = (n) => new Date(agora + n * DIA).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit' });
const diaSP = (n) => new Date(agora + n * DIA).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
/** O instante às `hora` do dia daqui a `n` dias, em São Paulo. */
const as = (n, hora = '18:00') => new Date(`${diaSP(n)}T${hora}:00-03:00`).toISOString();
const card = (n) => `c0ffee${String(n).padStart(18, '0')}`;
const linha = (id, fields) => ({
  id,
  fields: { status: '[]', designers: null, arquivado: false, entregue: false, praca: null, filme: null, ...fields },
  lastModifiedTime: [fields.data_entrada, fields.data_entrega].filter(Boolean).sort().pop(),
});
/** As peças (fictícias): SP e G5 (sem a praça no fim), duas atrações, a de duas designers e as três situações da barra. */
const ARTE = [
  linha('recGantt1', { card_ID: card(1), claquete: `VEM PRO SHOW ABERTURA ${dm(-2)} SP`, status: '["FINALIZADO"]', entregue: true, designers: '["Lia Moraes"]', artes: 'HOJE | AMANHÃ', data_entrada: as(-6, '10:00'), data_entrega: as(-3, '16:00') }),
  linha('recGantt2', { card_ID: card(2), claquete: `VT REGULAMENTO 15S ${dm(3)} SP`, status: '["PRODUZINDO"]', designers: '["Lia Moraes","Caio Prates"]', artes: 'VINHETA | HOJE | AMANHÃ', data_entrada: as(-5, '10:00') }),
  linha('recGantt3', { card_ID: card(3), claquete: `VEM PRO SHOW FINAL ${dm(7)}`, status: '["PRODUZINDO"]', designers: '["Caio Prates"]', artes: 'HOJE', prioridade: 'ALTA', data_entrada: as(-3, '10:00') }),
  linha('recGantt4', { card_ID: card(4), claquete: `SHOW DA VIRADA SORTEIO ${dm(12)} (HA)`, artes: 'VINHETA', data_entrada: as(-1, '10:00') }),
  linha('recGantt5', { card_ID: card(5), claquete: `SHOW DA VIRADA ELENCO ${dm(-4)} SP`, status: '["FINALIZADO"]', entregue: true, designers: '["Caio Prates"]', artes: 'HOJE', data_entrada: as(-9, '10:00'), data_entrega: as(-7, '12:00') }),
];
/** A Pauta (fictícia): o Final com a Carla daqui a seis dias. */
function naPauta(id, claquete, editor, dia) {
  const sp = (h) => new Date(`${dia}T${h}:00-03:00`).toISOString();
  return { id, fields: { claquete, key: claquete.toUpperCase(), editor: { id: `rec${editor.replace(/\W/g, '')}`, title: editor }, data: sp('00:00'), expediente_inicio: sp('06:00'), expediente_fim: sp('15:00'), anotacao: null, alterado_em: new Date(agora).toISOString() } };
}
const PAUTA = [naPauta('recPautaGantt1', `VEM PRO SHOW FINAL ${dm(7)}`, 'Carla Noite', diaSP(6))];
/** Um PNG pequeno de verdade (um pôster laranja, em pé), o pôster do teste. */
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAADwAAABQCAIAAADKqIEEAAAA2klEQVR42u3ZsQ3CMBAAwMTKAgzABNR0bMEImSvb0LEFDMAKFDRIEJTgx8TKfRnb0en1cv6V9nLcNbVFaioMaGhoaOhlRze2sB2GJfiufa88oKGhoaGhoaGhoaGhoaGhoaGhoaE/R+vnJzQ09HrQXfgbD+fN68PT/rZQ9Fvu81IUPRUQz9pTDj1dE+JOJcVR7lRYHOJe3z2dk7Ccs76I0NDQf0DnNEA5Z1dZHt8lLLNHDcj0XEF+Vx1THtMdIXNAWE1P0URNLpHj1sNU2Yz4C58rDxoaGhoaejTu5h4yUXdF10wAAAAASUVORK5CYII=', 'base64');

async function abrir(navegador, url, opcoes, hash, { email = LIA } = {}) {
  const ctx = await navegador.newContext({ extraHTTPHeaders: { 'cf-access-authenticated-user-email': email }, ...(CAPTURAS ? { deviceScaleFactor: 2 } : {}), ...opcoes });
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(email), url }]);
  await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
  await ctx.route((u) => u.pathname === '/api/eu/tour', (r) => r.fulfill({ json: { ok: true } }));
  const p = await ctx.newPage();
  const erros = [];
  const aoTrello = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  p.on('request', (r) => ehPedidoAoTrello(r.url()) && aoTrello.push(r.url()));
  await p.goto(`${url}${hash}`);
  return { ctx, p, erros, aoTrello };
}
const capturar = async (p, nome) => {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  await p.waitForTimeout(650);
  // a página rola por dentro no computador: para a captura inteira, a moldura cresce com o conteúdo
  const solta = await p.addStyleTag({ content: '.pagina.producoes { height: auto !important; } .pagina.campanhas .prod-pagina { overflow: visible !important; }' });
  await p.screenshot({ path: join(CAPTURAS, `${nome}.png`), fullPage: true });
  await solta.evaluate((e) => e.remove());
};
const linhaDe = (p, texto) => p.locator('.gantt-peca', { has: p.locator('.gantt-claq', { hasText: texto }) });
/** As regras de UI do CLAUDE.md na página: sem unha, sem check verde, sem barra sobre o canto, nada sobreposto. */
async function regrasDeUI(p, onde) {
  const unhas = await p.evaluate(() =>
    [...document.querySelectorAll('.gantt, .gantt-linha, .gantt-barra, .gantt-nome, .camp-numeros li, .camp-poster-area')].filter((e) => {
      const s = getComputedStyle(e);
      return parseFloat(s.borderLeftWidth) > 1.5 || /inset\s+\d+px\s+0/.test(s.boxShadow);
    }).length,
  );
  assert.equal(unhas, 0, `${onde}: nada de unha`);
  await semCheckVerde(p, `${onde}`);
  assert.deepEqual(await rolagemNosCantos(p), [], `${onde}: nenhuma barra de rolagem sobre canto arredondado`);
  const ruins = await sobreposicoes(p, [
    { onde: 'os números', filhos: '.camp-numeros' },
    { onde: 'as escolhas do Gantt', filhos: '.gantt-escolhas' },
    { onde: 'a legenda', filhos: '.gantt-legenda' },
    { onde: 'o nome da peça', bloco: '.gantt-nome', itens: '.gantt-claq, .gantt-sub' },
    { onde: 'o texto', inteiros: '.camp-numeros b, .gantt-quem b, .gantt-grupo b, .seletor-com-icones button' },
  ]);
  assert.deepEqual(ruins, [], `${onde}: nada sobreposto nem cortado`);
}

async function noComputador(navegador, url, id) {
  const { ctx, p, erros, aoTrello } = await abrir(navegador, url, { viewport: { width: 1440, height: 900 }, colorScheme: 'light' }, `#/campanhas/${id}`);
  try {
    await p.locator('.gantt-peca').first().waitFor();
    // os números: as atrasadas são só a aberta com o prazo vencido (o Regulamento); a entregue com atraso não conta
    const numero = (k) => p.locator(`.camp-numeros li[data-numero="${k}"] b`).textContent();
    assert.equal((await numero('atrasadas')).trim(), '1', 'uma atrasada');
    assert.match(await p.locator('.camp-numeros li[data-numero="atrasadas"] small').textContent(), /VT REGULAMENTO 15S/);
    assert.equal((await numero('entregues')).trim(), '2');
    assert.equal((await numero('pecas')).trim(), '5');
    // a barra: a aberta no prazo com o tracejado; a aberta atrasada com o vermelho e sem tracejado; a entregue com atraso
    const final = linhaDe(p, 'VEM PRO SHOW FINAL');
    assert.equal(await final.locator('.gantt-resto').count(), 1, 'o tracejado até o prazo');
    assert.equal(await final.locator('.gantt-atraso').count(), 0);
    const regulamento = linhaDe(p, 'VT REGULAMENTO');
    assert.equal(await regulamento.locator('.gantt-atraso').count(), 1, 'a aberta atrasada: o vermelho até hoje');
    assert.equal(await regulamento.locator('.gantt-resto').count(), 0);
    assert.match(await regulamento.locator('.gantt-sub').textContent(), /atrasada/);
    const abertura = linhaDe(p, 'VEM PRO SHOW ABERTURA');
    assert.equal(await abertura.locator('.gantt-atraso').count(), 1, 'a entregue com atraso mantém o vermelho');
    assert.doesNotMatch(await abertura.locator('.gantt-sub').textContent(), /atrasada/);
    assert.equal(await linhaDe(p, 'SHOW DA VIRADA ELENCO').locator('.gantt-atraso').count(), 0, 'a entregue no prazo, sem vermelho');
    // a aberta para na linha de hoje: o fim da barra cheia fica no meio da coluna de hoje (depois de a barra crescer)
    await p.waitForFunction(() => [...document.querySelectorAll('.gantt-barra')].every((b) => b.getAnimations().every((a) => a.playState !== 'running')));
    const fim = await final.locator('.gantt-barra').evaluate((b) => b.getBoundingClientRect().right);
    const hoje = await p.locator('.gantt-hoje-camada > span').evaluate((s) => { const r = s.getBoundingClientRect(); return r.left + r.width / 2; });
    assert.ok(Math.abs(fim - hoje) < 2, `a barra aberta para em hoje (${fim} × ${hoje})`);

    // o agrupamento: por praça de fábrica; a regra do ícone (a não escolhida só com o ícone)
    const escolhida = (qual) => p.locator(`.gantt-${qual} [aria-checked="true"]`).getAttribute(`data-${qual}`);
    assert.equal(await escolhida('agrupamento'), 'praca');
    assert.equal(await escolhida('escala'), 'dia');
    const nomesAVista = await p.locator('.gantt-agrupamento button').evaluateAll((bs) => bs.map((b) => [b.dataset.agrupamento, getComputedStyle(b.querySelector('.seletor-com-icones-nome')).display !== 'none']));
    assert.deepEqual(nomesAVista, [['praca', true], ['atracao', false], ['pessoa', false]], 'só a escolhida com o nome');
    assert.deepEqual(await p.locator('.gantt-grupo b').allTextContents(), ['G5', 'SP']);
    await regrasDeUI(p, 'por praça');
    // a claquete como nos cards (o código das versões no padrão) e a conta das artes uma vez em cada linha
    assert.match((await linhaDe(p, 'SHOW DA VIRADA SORTEIO').locator('.gantt-claq').textContent()).trim(), /\(AH\)$/);
    const duasContas = await p.locator('.gantt-peca').evaluateAll((ls) => ls.filter((l) => l.querySelector('.gantt-rotulo') && /arte|\d de \d/.test(l.querySelector('.gantt-sub').textContent)).map((l) => l.textContent));
    assert.deepEqual(duasContas, [], 'as artes aparecem uma vez por linha');
    // o ponto que separa as partes: nunca no fim de uma linha nem no começo (o da parte que desce fica fora da caixa,
    // que corta), no computador e no celular
    const pontosSoltos = () => p.locator('.gantt-sub').evaluateAll((subs) => subs.filter((s) => s.getClientRects().length).flatMap((s) => {
      const caixa = s.getBoundingClientRect();
      const partes = [...s.children];
      return partes.flatMap((e, i) => {
        const solto = [];
        if (getComputedStyle(e, '::after').content !== 'none') solto.push('depois: ' + e.textContent);
        if (getComputedStyle(e, '::before').content === 'none') return solto;
        const r = e.getBoundingClientRect();
        const a = partes[i - 1].getBoundingClientRect();
        const naLinhaDoAnterior = Math.abs(a.top + a.height / 2 - r.top - r.height / 2) < r.height / 2;
        if (!naLinhaDoAnterior && (r.left - caixa.left > 1 || getComputedStyle(s).overflowX !== 'hidden')) solto.push('no começo: ' + e.textContent);
        return solto;
      });
    }));
    assert.deepEqual(await pontosSoltos(), [], 'nenhum ponto solto no computador');
    const antesDeEstreitar = p.viewportSize();
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForTimeout(400);
    assert.deepEqual(await pontosSoltos(), [], 'nenhum ponto solto a 390');
    await p.setViewportSize(antesDeEstreitar);
    await p.waitForTimeout(400);
    await p.locator('.lupa-do-topo').waitFor();
    await capturar(p, 'computador-praca-claro');

    // #267: trocar o agrupamento desliza as peças do lugar de antes para o novo (o deslize das Vagas), sem trocar de estalo
    const antesDaTroca = await p.locator('.gantt-peca[data-card]').evaluateAll((ls) => Object.fromEntries(ls.map((l) => [l.dataset.card, Math.round(l.getBoundingClientRect().top)])));
    await p.locator('.gantt-agrupamento [data-agrupamento="atracao"]').click();
    await p.waitForFunction(() => document.querySelector('.gantt-trilho')?.dataset.agrupamento === 'atracao');
    const noMeio = await p.locator('.gantt-peca[data-card]').evaluateAll((ls) => ls.map((l) => ({ id: l.dataset.card, deslizando: l.classList.contains('deslizando') || l.getAnimations().some((a) => a.playState === 'running' && String(a.effect?.getKeyframes?.()[0]?.transform ?? '').includes('translate')) })));
    assert.ok(noMeio.some((x) => x.deslizando && x.id in antesDaTroca), `as peças deslizam na troca do agrupamento (${JSON.stringify(noMeio)})`);
    await p.waitForTimeout(400);
    assert.equal(await p.locator('.gantt-grupo').count(), 3, 'três atrações (Vem pro Show, Show da Virada e a sem atração)');
    await regrasDeUI(p, 'por atração');
    await capturar(p, 'computador-atracao-claro');

    // por pessoa: designer, redator e editor; o Regulamento nas raias da Lia e do Caio; a carga do dia
    await p.locator('.gantt-agrupamento [data-agrupamento="pessoa"]').click();
    await p.locator('.gantt-raia-cab').first().waitFor();
    const raias = await p.locator('.gantt-raia-cab').evaluateAll((rs) => rs.map((r) => r.dataset.grupo));
    assert.deepEqual(raias, ['designer:CAIO PRATES', 'designer:LIA MORAES', 'redator:RITA LEMOS', 'editor:CARLA NOITE']);
    const pecasDa = (grupo) => p.evaluate((g) => {
      const cab = document.querySelector(`.gantt-raia-cab[data-grupo="${g}"]`);
      // as peças da raia vêm depois do cabeçalho, cada uma na vaga dela (#261)
      return [...cab.parentElement.querySelectorAll('.gantt-peca')].map((e) => e.querySelector('.gantt-claq').textContent.trim());
    }, grupo);
    assert.ok((await pecasDa('designer:LIA MORAES')).some((t) => t.startsWith('VT REGULAMENTO')));
    assert.ok((await pecasDa('designer:CAIO PRATES')).some((t) => t.startsWith('VT REGULAMENTO')), 'a peça das duas designers nas duas raias');
    assert.ok((await p.locator('.gantt-raia-cab[data-grupo="designer:CAIO PRATES"] .gantt-carga').count()) > 0, 'a carga do dia');
    assert.ok((await p.locator('.gantt-carga.n2').count()) > 0, 'a Lia e o Caio com duas peças no mesmo dia');
    await regrasDeUI(p, 'por pessoa');
    const corDoCaio = await p.locator('.gantt-raia-cab[data-grupo="designer:CAIO PRATES"] .cu-bolinha').getAttribute('style');
    // a carga e a exibição de hoje ficam por cima da linha de hoje
    const cobertos = await p.evaluate(() => {
      const camada = document.querySelector('.gantt-hoje-camada > span');
      const x = camada.getBoundingClientRect().left + camada.getBoundingClientRect().width / 2;
      const marcas = [...document.querySelectorAll('.gantt-carga, .gantt-exibe')].filter((e) => { const r = e.getBoundingClientRect(); return r.left < x && r.right > x; });
      const estilo = document.head.appendChild(document.createElement('style'));
      estilo.textContent = '.gantt-hoje-camada > span, .gantt-exibe { pointer-events: auto !important; }';
      const fora = marcas.filter((e) => {
        e.scrollIntoView({ block: 'center', inline: 'nearest' });
        const r = e.getBoundingClientRect();
        return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) !== e;
      }).map((e) => e.className);
      estilo.remove();
      scrollTo(0, 0);
      return { marcas: marcas.length, fora };
    });
    assert.ok(cobertos.marcas > 0, 'há carga ou exibição hoje');
    assert.deepEqual(cobertos.fora, []);
    await capturar(p, 'computador-pessoa-claro');

    // a escala da semana e o minimapa: a janela se arrasta, e a grade rola junto
    await p.locator('.gantt-escala [data-escala="semana"]').click();
    await p.waitForFunction(() => document.querySelector('.gantt-trilho.em-semana'));
    await capturar(p, 'computador-semana-claro');
    await p.locator('.gantt-escala [data-escala="dia"]').click();
    await p.waitForFunction(() => !document.querySelector('.gantt-trilho.em-semana'));
    // de volta a praça para as capturas do tema escuro e do celular (a escolha fica lembrada)
    await p.locator('.gantt-agrupamento [data-agrupamento="praca"]').click();
    // o minimapa num viewport estreito (a grade não cabe): arrastar a janela para a esquerda rola a grade
    await p.setViewportSize({ width: 900, height: 900 });
    await p.waitForTimeout(200);
    await p.locator('.gantt-mapa-janela').waitFor();
    const rolagem = () => p.locator('.gantt-rolo').evaluate((r) => r.scrollLeft);
    const antes = await rolagem();
    const mapa = await p.locator('.gantt-mapa').boundingBox();
    await p.mouse.move(mapa.x + mapa.width * 0.9, mapa.y + mapa.height / 2);
    await p.mouse.down();
    await p.mouse.move(mapa.x + 12, mapa.y + mapa.height / 2, { steps: 6 });
    await p.mouse.up();
    await p.waitForTimeout(450);
    assert.notEqual(await rolagem(), antes, 'arrastar a janela do minimapa rola a grade');
    const janela = await p.locator('.gantt-mapa-janela').boundingBox();
    assert.ok(janela.x < mapa.x + mapa.width * 0.4, 'a janela foi para a esquerda');
    await p.setViewportSize({ width: 1440, height: 900 });

    // o clique numa barra abre o card aberto universal
    await linhaDe(p, 'VEM PRO SHOW FINAL').locator('.gantt-barra').click();
    await p.locator('.card-aberto').waitFor();
    assert.match(await p.locator('.card-aberto').textContent(), /VEM PRO SHOW FINAL/);
    // a pessoa com a mesma cor no Gantt e no card
    await p.locator('.card-aberto .cu-bolinha', { hasText: 'CP' }).first().waitFor();
    assert.equal(await p.locator('.card-aberto .cu-bolinha', { hasText: 'CP' }).first().getAttribute('style'), corDoCaio);
    // na linha da arte sem ninguém, o ícone de pessoas fica no mesmo centro que o da complexidade e o da IA
    await p.locator('.card-aberto .pa-arte .pa-bolinhas-da-arte svg').first().waitFor();
    for (const width of [390, 1440]) {
      await p.setViewportSize({ width, height: 900 });
      const centros = await p.locator('.card-aberto .pa-arte').first().evaluate((l) => ['.pa-bolinhas-da-arte svg', '.cx svg', '.pa-ia svg'].map((q) => { const r = l.querySelector(q).getBoundingClientRect(); return r.y + r.height / 2; }));
      assert.ok(Math.max(...centros) - Math.min(...centros) <= 0.5, `${width}: os ícones da linha da arte no mesmo centro (${centros})`);
    }
    // com um menu ou uma lista aberta no card, o clique fora fecha só ela
    await p.waitForFunction(() => document.querySelector('.card-aberto').getAnimations().every((a) => a.playState !== 'running'));
    for (const [botao, aberto] of [['.cu-mais-acoes', '[role="menu"]'], ['[aria-label="Ligar a uma campanha"]', '[role="listbox"]'], ['.pa-valor', '[role="listbox"]']]) {
      await p.locator(`.card-aberto ${botao}`).first().click();
      await p.locator(aberto).first().waitFor();
      await p.mouse.click(30, 450);
      await p.locator(aberto).first().waitFor({ state: 'hidden' });
      await p.waitForTimeout(500);
      assert.equal(await p.locator('.card-aberto').count(), 1, `${botao}: o card continua aberto`);
    }
    await p.keyboard.press('Escape');
    await p.locator('.card-aberto').waitFor({ state: 'detached' });

    // o pôster: o megafone sem ele; sobe pelo seletor; tira e volta com o Desfazer
    assert.equal(await p.locator('.camp-titulo .camp-icone:not(.com-poster) svg').count(), 1, 'sem pôster, o megafone');
    await p.locator('.camp-poster-botao').click();
    const arquivo = join(tmpdir(), 'poster-gantt-e2e.png');
    writeFileSync(arquivo, PNG);
    await p.locator('.camp-poster-area input[type="file"]').setInputFiles(arquivo);
    await p.locator('.camp-titulo .camp-icone.com-poster img').waitFor();
    assert.ok(await p.locator('.camp-titulo .camp-icone.com-poster img').evaluate((i) => i.complete && i.naturalWidth > 0), 'a imagem do pôster carregou');
    await p.locator('.desfazer', { hasText: 'Pôster posto' }).waitFor();
    await capturar(p, 'computador-poster-claro');
    await p.locator('.camp-poster-botao').click();
    await regrasDeUI(p, 'a área do pôster');
    await p.locator('.camp-poster-tirar').click();
    await p.locator('.camp-titulo .camp-icone:not(.com-poster)').waitFor();
    await p.locator('.desfazer', { hasText: 'Pôster tirado' }).getByRole('button', { name: 'Desfazer' }).click();
    await p.locator('.camp-titulo .camp-icone.com-poster img').waitFor();
    // a lista mostra o pôster como o ícone da campanha
    await p.locator('.camp-voltar').click();
    await p.locator(`.camp-cartao[data-campanha="${id}"] .camp-icone.com-poster img`).waitFor();
    await p.goBack();
    await p.locator('.gantt-peca').first().waitFor();

    // lembrado: recarregar mantém o agrupamento e a escala
    await p.locator('.gantt-agrupamento [data-agrupamento="pessoa"]').click();
    await p.waitForTimeout(400);
    await p.reload();
    await p.locator('.gantt-peca').first().waitFor();
    assert.equal(await escolhida('agrupamento'), 'pessoa', 'o agrupamento lembrado');
    await p.locator('.gantt-agrupamento [data-agrupamento="praca"]').click();
    await p.waitForTimeout(400);
    assert.deepEqual(erros, []);
    assert.deepEqual(aoTrello, []);
  } finally {
    await ctx.close();
  }
}

/** Com o celular deitado, o balão dos designers da arte cabe na tela, como o do prazo. */
async function balaoDosDesignersDeitado(navegador, url, id) {
  const { ctx, p, erros } = await abrir(navegador, url, { ...devices['iPhone 13'], viewport: { width: 844, height: 390 } }, `#/campanhas/${id}`);
  try {
    await p.locator('.gantt-peca', { hasText: 'VEM PRO SHOW FINAL' }).locator('.gantt-barra').dispatchEvent('click');
    await p.locator('.card-aberto button.pa-bolinhas-da-arte').first().tap();
    const balao = p.locator('.pa-balao-da-arte');
    await balao.waitFor();
    await p.waitForTimeout(300);
    const [topo, pe, janela] = await balao.evaluate((b) => [b.getBoundingClientRect().top, b.getBoundingClientRect().bottom, innerHeight]);
    assert.ok(topo >= 0 && pe <= janela, `o balão dos designers cabe na tela (${topo} a ${pe} de ${janela})`);
    assert.deepEqual(erros, []);
  } finally {
    await ctx.close();
  }
}

/** No celular, cada opção de um balão do card tem o tamanho do dedo. */
async function balaoNoToque(navegador, url, id) {
  const { ctx, p, erros } = await abrir(navegador, url, devices['iPhone 13'], `#/campanhas/${id}`, { email: CHEFE });
  try {
    await p.locator('.gantt-peca', { hasText: 'VEM PRO SHOW FINAL' }).locator('.gantt-barra').dispatchEvent('click');
    await p.locator('.card-aberto .cu-linha-prazo button').tap();
    await p.locator('.prazo-balao li button').first().waitFor();
    const baixas = await p.locator('.cfg-escolher li button').evaluateAll((bs) => bs.map((b) => b.getBoundingClientRect().height).filter((h) => h < 43.9));
    assert.deepEqual(baixas, [], 'as opções do balão do prazo com 44 px');
    assert.ok(await p.locator('.prazo-balao ul').evaluate((u) => u.scrollHeight <= u.clientHeight), 'e todas à vista, sem rolar');
    await p.keyboard.press('Escape');
    await p.locator('.prazo-balao').waitFor({ state: 'detached' });
    // os menus do card: cada opção e campo com 44 px, como os balões
    for (const [botao, itens] of [['.cu-mais-acoes', '.menu-de-contexto .menu-item'], ['[aria-label="Ligar a uma campanha"]', '.menu-ligar :is(button, input)']]) {
      await p.locator(`.card-aberto ${botao}`).tap();
      await p.locator(itens).first().waitFor();
      // a altura do layout: o menu abre com uma escala, que o retângulo da tela pegaria no meio
      const curtos = await p.locator(itens).evaluateAll((es) => es.map((e) => e.offsetHeight).filter((h) => h < 44));
      assert.deepEqual(curtos, [], `${botao}: as opções do menu com 44 px`);
      await p.keyboard.press('Escape');
      await p.locator(itens).first().waitFor({ state: 'detached' });
    }
    assert.deepEqual(erros, []);
  } finally {
    await ctx.close();
  }
}

/** A campanha longa no celular: no minimapa, a data de uma semana não cobre a vizinha nem sai pela ponta. */
async function minimapaLongo(navegador, url, id) {
  const { ctx, p, erros } = await abrir(navegador, url, devices['iPhone 13'], '#/');
  try {
    await p.route((u) => u.pathname === `/api/campanhas/${id}`, async (r) => {
      const resposta = await r.fetch();
      const json = await resposta.json();
      const longe = (o) => {
        if (!o || typeof o !== 'object') return;
        if (o.claquete?.startsWith('SHOW DA VIRADA SORTEIO') && 'prazo' in o) o.prazo = as(150);
        Object.values(o).forEach(longe);
      };
      longe(json);
      await r.fulfill({ response: resposta, json });
    });
    await p.goto(`${url}#/campanhas/${id}`);
    await p.locator('.gantt-mapa-sem').nth(1).waitFor();
    await p.waitForTimeout(400);
    const { datas, fim } = await p.locator('.gantt-mapa').evaluate((m) => ({ datas: [...m.querySelectorAll('.gantt-mapa-sem')].map((e) => e.getBoundingClientRect().toJSON()), fim: m.getBoundingClientRect().right }));
    assert.ok(datas.every((d, i) => !i || d.left >= datas[i - 1].right), `as datas do minimapa não se cobrem (${datas.map((d) => Math.round(d.left))})`);
    assert.ok(datas.at(-1).right <= fim, 'a última data inteira');
    assert.deepEqual(erros, []);
  } finally {
    await ctx.close();
  }
}

/** No celular (#645), a faixa do nome tem a largura à vista e fica em cima da barra; os dias usam a largura toda; por
    pessoa, o título da coluna vai em cima dos meses. */
async function nomeEmCimaDaBarra(p, onde) {
  const tortos = await p.evaluate(() => {
    const caixa = (e) => e.getBoundingClientRect();
    const rolo = caixa(document.querySelector('.gantt-rolo'));
    const ruins = [];
    for (const linha of document.querySelectorAll('.vaga-y:not(.saindo) > .vaga-dentro > .gantt-linha')) {
      const nome = caixa(linha.querySelector('.gantt-nome'));
      const quem = linha.querySelector('.gantt-nome').innerText.slice(0, 40);
      if (Math.abs(nome.width - rolo.width) > 1 || Math.abs(nome.left - rolo.left) > 1) ruins.push(`${quem}: a faixa fora da largura à vista`);
      const barra = linha.querySelector('.gantt-barra, .gantt-carga');
      if (barra && caixa(barra).top < nome.bottom - 0.5) ruins.push(`${quem}: a barra por baixo do nome`);
      // #645: a conta das artes vai na linha de texto, inteira, e não ao lado da barra (onde a borda a cortava)
      if (linha.querySelector('.gantt-rotulo')) ruins.push(`${quem}: a conta das artes ao lado da barra`);
      for (const parte of linha.querySelectorAll('.gantt-sub-parte')) if (caixa(parte).right > nome.right + 0.5 || parte.scrollWidth > parte.clientWidth + 1) ruins.push(`${quem}: "${parte.textContent}" cortado`);
    }
    if (![...document.querySelectorAll('.gantt-sub-parte')].some((s) => /^\d+( de \d+)? artes?$/.test(s.textContent))) ruins.push('nenhuma conta das artes na linha de texto');
    const primeiro = document.querySelector('.gantt-grade > span');
    if (Math.abs(caixa(primeiro).left - caixa(document.querySelector('.gantt-trilho')).left) > 0.5) ruins.push('sobrou a coluna do nome');
    const canto = document.querySelector('.gantt-canto');
    const porPessoa = document.querySelector('.gantt-trilho').dataset.agrupamento === 'pessoa';
    if (!!canto.offsetHeight !== porPessoa) ruins.push('o título da coluna só aparece por pessoa');
    if (porPessoa && caixa(canto).bottom > caixa(document.querySelector('.gantt-mes')).top + 0.5) ruins.push('o título da coluna fora de cima dos meses');
    return ruins;
  });
  assert.deepEqual(tortos, [], `${onde}: o nome em cima da barra`);
}

/** As capturas dos outros temas e do celular, cada agrupamento, com as mesmas regras de UI. */
async function nosOutros(navegador, url, id) {
  const APARELHOS = { computador: { viewport: { width: 1440, height: 900 } }, celular: devices['iPhone 13'] };
  // o computador claro é o do `noComputador`; o celular claro fica nos dois modos, o escuro e o computador escuro só no visual
  const casos = variantes({ temas: ['claro', 'escuro'], aparelhos: ['computador', 'celular'], sempre: { aparelhos: ['celular'] } })
    .filter((v) => !(v.aparelho === 'computador' && v.tema === 'claro'))
    .map((v) => [v.aparelho, esquemaDe(v.tema), APARELHOS[v.aparelho]]);
  for (const [onde, tema, opcoes] of casos) {
    const { ctx, p, erros } = await abrir(navegador, url, { ...opcoes, colorScheme: tema }, `#/campanhas/${id}`);
    const nome = tema === 'dark' ? 'escuro' : 'claro';
    try {
      await p.locator('.gantt-peca').first().waitFor();
      for (const ag of ['praca', 'atracao', 'pessoa']) {
        await p.locator(`.gantt-agrupamento [data-agrupamento="${ag}"]`).click();
        await p.waitForFunction((a) => document.querySelector('.gantt-trilho')?.dataset.agrupamento === a, ag);
        if (onde === 'celular') {
          await semRolagemDeLado(p, `${onde} ${ag} (${nome})`);
          await nomeEmCimaDaBarra(p, `${onde} ${ag} (${nome})`);
        }
        await regrasDeUI(p, `${onde} ${ag} (${nome})`);
        await capturar(p, `${onde}-${ag}-${nome}`);
      }
      await p.locator('.gantt-escala [data-escala="semana"]').click();
      await p.waitForFunction(() => document.querySelector('.gantt-trilho.em-semana'));
      await regrasDeUI(p, `${onde} semana (${nome})`);
      await capturar(p, `${onde}-semana-${nome}`);
      await p.locator('.gantt-escala [data-escala="dia"]').click();
      await p.locator('.gantt-agrupamento [data-agrupamento="praca"]').click();
      await p.waitForTimeout(300);
      assert.deepEqual(erros, []);
    } finally {
      await ctx.close();
    }
  }
}

async function principal() {
  const { TEABLE_FALSO, teableFalso } = await import(join(RAIZ, 'tests', 'fixtures', 'teable-falso.mjs'));
  const { comTabelas } = await import(join(RAIZ, 'servidor', 'tabelas-do-teable.mjs'));
  const { criarCadastros } = await import(join(RAIZ, 'servidor', 'cadastros.mjs'));
  const DESIGNERS = [
    { id: 'recDesignerGantt1', fields: { designer: 'Lia Moraes', email: LIA, designer_ID: 'membroLia', status: 'ativo' } },
    { id: 'recDesignerGantt2', fields: { designer: 'Caio Prates', email: 'caio.prates@exemplo.com', designer_ID: 'membroCaio', status: 'ativo' } },
  ];
  const teable = teableFalso({ ARTE_producao: 'arte_e2e', designers: 'designers_e2e', atracoes: 'atracoes_e2e', EDICAO_producao: 'pauta_e2e' }, { registros: { ARTE_producao: ARTE, designers: DESIGNERS, atracoes: [], EDICAO_producao: PAUTA } });
  const PG = { TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso' };
  const buscar = async (u) => {
    throw new Error(`o teste não sai para a rede: ${u}`);
  };
  const trello = { env: { ...PG, ...comTabelas({ ARTE_producao: 'arte_e2e' }), TRELLO_KEY: 'chave-falsa', TRELLO_TOKEN: 'token-falso' }, consultar: teable.consultar, buscar };
  const s = await subir({ teable, pg: teable.abrirPg, trello, cadastros: (env) => criarCadastros(env, { buscar: teable }), env: { CADASTRO_ADMINS: CHEFE, ...TEABLE_FALSO, ...PG, TRELLO_LISTA_SP: 'entradaSP', TRELLO_SAIDA_SP: 'saidaSP', TRELLO_LISTA_G5: 'entradaG5', TRELLO_SAIDA_G5: 'saidaG5' } });
  await s.app.pessoasProntas;
  // a carga das Produções: a da subida, com o PROMeiro vazio (#375: o recarregar só roda assim)
  await s.app.releituraPronta;
  for (const e of [LIA, CHEFE]) await fetch(`${s.api}/eu/tour`, { method: 'POST', headers: { 'cf-access-authenticated-user-email': e } });
  const idDe = (inicio) => s.db.prepare('SELECT id FROM producoes WHERE claquete LIKE ?').get(`${inicio}%`).id;
  // as atrações escolhidas no card aberto (#160) e os prazos (#222), só no PROMeiro
  for (const [k, atracao, prazo] of [
    ['VEM PRO SHOW ABERTURA', 'Vem pro Show', as(-4)],
    ['VT REGULAMENTO 15S', 'Vem pro Show', as(-2)],
    ['VEM PRO SHOW FINAL', 'Vem pro Show', as(5)],
    ['SHOW DA VIRADA SORTEIO', 'Show da Virada', as(9)],
    ['SHOW DA VIRADA ELENCO', '', as(-5)],
  ])
    s.db.prepare('UPDATE producoes SET atracao = ?, prazo_em = ? WHERE id = ?').run(atracao, prazo, idDe(k));
  // o redator do Roteiro ligado (o agrupamento por pessoa): a Rita no Regulamento e no Final
  const em = new Date().toISOString();
  s.db.prepare('INSERT INTO roteiros (id, dono_email, dono_nome, publico, meta, doc, criado_em, atualizado_em) VALUES (?, ?, ?, 1, ?, ?, ?, ?)').run('roteiroGantt1', 'rita@exemplo.com', 'Rita Lemos', JSON.stringify({ redator: 'Rita Lemos', programa: 'Vem pro Show' }), '{}', em, em);
  for (const k of ['VT REGULAMENTO 15S', 'VEM PRO SHOW FINAL']) s.db.prepare('UPDATE producoes SET roteiro_id = ? WHERE id = ?').run('roteiroGantt1', idDe(k));
  const comoLia = (caminho, corpo) => fetch(`${s.api}${caminho}`, { method: 'POST', headers: { 'cf-access-authenticated-user-email': LIA, 'content-type': 'application/json' }, body: JSON.stringify(corpo) }).then((r) => r.json());
  const { campanha } = await comoLia('/campanhas', { nome: 'Vem pro Show · inscrições' });
  const PECAS = ['VEM PRO SHOW ABERTURA', 'VT REGULAMENTO 15S', 'VEM PRO SHOW FINAL', 'SHOW DA VIRADA SORTEIO', 'SHOW DA VIRADA ELENCO'];
  await comoLia(`/campanhas/${campanha.id}/producoes`, { producoes: PECAS.map(idDe), liga: true });
  const navegador = await chromium.launch();
  let falhou = false;
  try {
    await noComputador(navegador, s.url, campanha.id);
    await balaoNoToque(navegador, s.url, campanha.id);
    await balaoDosDesignersDeitado(navegador, s.url, campanha.id);
    await minimapaLongo(navegador, s.url, campanha.id);
    await nosOutros(navegador, s.url, campanha.id);
    console.log('e2e gantt da campanha: ok');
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
