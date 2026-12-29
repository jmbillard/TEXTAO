// Ponta a ponta da aprovação do roteiro (#425), rodado à parte do vitest: `PARTE=aprovacao npm run e2e:escrita`.
//
// Sobe o servidor e o Vite como os outros e2e (banco e pasta temporários, portas livres, nada sai para a rede), com os
// Cadastros sobre um Teable falso. A Marina (redatora, a autora) e a Bia (a coordenação, que escreve junto) estão na
// mesma página do roteiro; a Bia manda para aprovação ("Mandar para aprovar", no lugar do Enviar) e as duas veem a faixa
// "Em aprovação". A Lia (administradora, com "aprovar roteiro") acha o roteiro no Para aprovar do Hoje ("primeira ida"),
// comenta um trecho e reprova com um motivo. A Marina vê o roteiro no Voltou para você do Hoje, com a marca "Para
// corrigir", o motivo e quem pediu; corrige e manda de novo; a Lia vê "voltou corrigido" e aprova. No fim, a visão por
// estado dos Roteiros. Claro e escuro, computador e celular, sem "unha" e sem ✓ verde.
//
// #433: a praça é escolhida na folha (o seletor da claquete, o `SeletorDePraca`) e, com o título, é obrigatória para
// mandar: sem um deles, o "Mandar para aprovar" abre o resumo "Falta para mandar" (#460), com o mandar apagado e a
// linha que leva ao que falta. A Lia (que aprova) vê a praça e a troca antes
// de aprovar; a Produção nasce na Entrada dessa praça, e a praça fica travada. O texto mudado depois de aprovado volta
// para aprovação, e o Aprovar pergunta "já foi liberada para exibição?" (a `PerguntaDaLiberacao`): não, é a V2; sim, a
// letra B.
//
// Nomes e e-mails fictícios. Precisa do Playwright com o Chromium, instalado globalmente:
// NODE_PATH=$(npm root -g) PARTE=aprovacao npm run e2e:escrita
// Com CAPTURAS=pasta, grava as capturas (densidade 2).
const assert = require('node:assert/strict');
const { esquemasDaRodada } = require('../variantes.cjs');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { escolherNoBalao, valorDoBalao, opcoesDoBalao, semCheckVerde, semUnha, semRolagemDeLado } = require('../coerencia.cjs');
const { acimaDaBarra } = require('../no-pe.cjs');

const { LIA, MARINA, modoFolha, pracaDaClaquete, subirEscrita } = require('./comum.cjs');
let chromium;
let devices;
try {
  ({ chromium, devices } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) PARTE=aprovacao npm run e2e:escrita');
  process.exit(2);
}

const BIA = 'bia.prado@exemplo.com';
const CAPTURAS = process.env.CAPTURAS || '';
const VOCAB = { programas: [], redatores: [], editores: [], pauta: [] };
const ID = 'aprovacao-e2e-1';

const TABELAS = { tblRed: [{ id: 'recR1', fields: { redator: 'Marina Teles', email: MARINA } }], tblKeyRed: [], tblEdi: [], tblKeyEdi: [] };
async function abrir(navegador, url, caminho, email, opcoes = {}) {
  const ctx = await navegador.newContext({ viewport: { width: 1280, height: 820 }, colorScheme: 'light', ...opcoes, extraHTTPHeaders: { 'cf-access-authenticated-user-email': email }, ...(CAPTURAS ? { deviceScaleFactor: 2 } : {}) });
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(email), url }]);
  await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(`${url}${caminho}`);
  return { ctx, p, erros };
}
const liberada = (p) => p.waitForSelector('.folha-escrita:not(.chegando)', { timeout: 15000 });
const salvou = (p) => p.waitForSelector('.escrita-salvo[data-salvamento="salvo"]', { timeout: 8000 });
const faixa = (p) => p.locator('.escrita-aprovacao');
/** #433: a praça na claquete (o `SeletorDePraca`), à vista. */
const praca = pracaDaClaquete;
/** #460: o botão abre sempre o resumo; o "Mandar para aprovar" do pé manda. */
async function mandarPeloResumo(p) {
  await p.click('.escrita-mandar');
  await p.click('.resumo-do-mandar .resumo-do-mandar-mandar:not([disabled])');
  await p.waitForSelector('.resumo-do-mandar', { state: 'detached' });
}
/** #645: quem abriu pelo Hoje volta para ele depois de aprovar ou reprovar; o teste abre a folha de novo. */
async function deVoltaAFolha(p) {
  await p.waitForFunction(() => /^#?\/?$/.test(location.hash), null, { timeout: 15000 });
  await p.waitForSelector('.hoje-grupo');
  await p.evaluate((h) => (location.hash = h), `#/roteiros/${ID}`);
  await liberada(p);
}
const caixinha = (p) => p.locator('.desfazer-pilha .desfazer');
async function esperarFaixa(p, estado) {
  await p.waitForSelector(`.escrita-aprovacao[data-aprovacao="${estado}"]`, { timeout: 10000 });
}
/** Seleciona o trecho no texto, como a pessoa faria com o mouse (o mesmo do e2e dos comentários). */
async function selecionar(p, trecho) {
  await p.evaluate((t) => {
    const raiz = document.querySelector('.texto-escrita');
    const andar = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
    for (let n = andar.nextNode(); n; n = andar.nextNode()) {
      const i = n.data.indexOf(t);
      if (i < 0 || n.parentElement.closest('.collaboration-cursor__caret')) continue;
      const r = document.createRange();
      r.setStart(n, i);
      r.setEnd(n, i + t.length);
      const s = getSelection();
      s.removeAllRanges();
      s.addRange(r);
      return;
    }
    throw new Error(`não achei "${t}" no texto`);
  }, trecho);
  // o editor lê a seleção do navegador no `selectionchange`: espera ele ter o mesmo trecho
  await p.waitForFunction(
    (t) => {
      const ed = document.querySelector('.texto-escrita')?.editor;
      if (!ed) return false;
      const { from, to } = ed.state.selection;
      return ed.state.doc.textBetween(from, to) === t;
    },
    trecho,
    { timeout: 3000 },
  );
}
const capturar = async (p, nome, opcoes = {}) => {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  await p.waitForTimeout(450);
  await p.screenshot({ path: join(CAPTURAS, `${nome}.png`), ...opcoes });
};
/** Nenhuma linha de texto pela metade na borda do que rola: inteira, ou fora. @returns as cortadas */
const linhasCortadas = (p, balao) =>
  p.evaluate((balao) => {
    const rola = document.querySelector(`${balao} .cfg-escolher-rolagem`);
    const r = rola.getBoundingClientRect();
    const [alto, baixo] = [r.top, Math.min(r.bottom, visualViewport.height)];
    const textos = document.createTreeWalker(rola, NodeFilter.SHOW_TEXT);
    const cortadas = [];
    for (let t = textos.nextNode(); t; t = textos.nextNode()) {
      // o que é só para o leitor de tela não se vê
      if (t.parentElement.clientWidth === 1) continue;
      const trecho = document.createRange();
      trecho.selectNodeContents(t);
      for (const l of trecho.getClientRects())
        if ([alto, baixo].some((borda) => l.top < borda - 0.5 && l.bottom > borda + 0.5)) cortadas.push([t.textContent, Math.round(l.top - alto), Math.round(baixo - l.bottom)]);
    }
    return cortadas;
  }, balao);
/** Espera a página parar de rolar: a mesma posição em dois quadros seguidos. */
async function rolagemParada(p) {
  await p.waitForFunction(
    () =>
      new Promise((ok) => {
        const antes = scrollY;
        requestAnimationFrame(() => requestAnimationFrame(() => ok(scrollY === antes)));
      }),
    null,
    { timeout: 5000 },
  );
}
/** O item do roteiro num bloco do Hoje. */
const itemNoHoje = (p, bloco) => p.locator(`.hoje-grupo[data-bloco="${bloco}"] .hoje-roteiro[data-roteiro="${ID}"]`);

async function principal() {
  const s = await subirEscrita(TABELAS);
  const como = (email) => (caminho, init = {}) => fetch(`${s.api}${caminho}`, { ...init, headers: { 'content-type': 'application/json', 'cf-access-authenticated-user-email': email, ...init.headers } });
  for (const email of [LIA, MARINA, BIA]) await como(email)('/eu/tour', { method: 'POST' });
  assert.equal((await como(LIA)('/cadastros/coordenacao', { method: 'POST', body: JSON.stringify({ email: BIA }) })).status, 200);
  assert.equal((await como(MARINA)('/roteiros-escritos', { method: 'POST', body: JSON.stringify({ id: ID, titulo: 'Brasa na Panela · sábado' }) })).status, 201);

  const navegador = await chromium.launch();
  try {
    // 1. as duas redatoras na mesma página: a Marina escreve, a Bia chega
    const marina = await abrir(navegador, s.url, `#/roteiros/${ID}`, MARINA);
    await liberada(marina.p);
    await marina.p.waitForFunction(() => document.activeElement?.closest('.texto-escrita') !== null);
    await marina.p.keyboard.type('NESTE SÁBADO, A BRASA DECIDE.', { delay: 10 });
    await marina.p.keyboard.press('Enter');
    await marina.p.keyboard.type('OITO CHURRASQUEIROS, UM SÓ TÍTULO.', { delay: 10 });
    await salvou(marina.p);
    // sendo escrito: nada de faixa; o botão da ponta é o Mandar para aprovar (o Enviar volta depois de aprovado)
    assert.equal(await faixa(marina.p).count(), 0);
    assert.equal(await marina.p.locator('.escrita-barra .escrita-mandar').innerText(), 'Mandar para aprovar');
    assert.equal(await marina.p.locator('.escrita-barra .escrita-enviar:not(.escrita-mandar)').count(), 0);
    const bia = await abrir(navegador, s.url, `#/roteiros/${ID}`, BIA);
    await liberada(bia.p);
    await marina.p.waitForSelector('.escrita-presentes :text("Bia")', { timeout: 10000 });
    await capturar(marina.p, '01-sendo-escrito-computador-claro');
    console.log('ok: as duas redatoras na página, com o Mandar para aprovar no lugar do Enviar');

    // #433: sem a praça, o Mandar para aprovar fica barrado; #460: o botão abre o resumo "Falta para mandar", com o
    // mandar apagado, e a linha da praça leva a ela. Nada vai para aprovação
    assert.equal(await valorDoBalao(await praca(bia.p)), 'praça?', 'a folha nasce sem a praça');
    await bia.p.waitForSelector('.escrita-mandar:not([disabled])');
    assert.equal(await bia.p.locator('.escrita-mandar').getAttribute('data-falta'), 'praca');
    assert.match(await bia.p.locator('.escrita-mandar').getAttribute('data-dica'), /Falta a praça/);
    await bia.p.click('.escrita-mandar');
    const resumo = bia.p.locator('.resumo-do-mandar');
    await resumo.waitFor();
    assert.match(await resumo.locator('.cfg-escolher-titulo').innerText(), /Falta para mandar\s*1 coisa/);
    // #610: só a claquete e a praça barram; o resto da claquete que falta vem depois, só como aviso
    assert.deepEqual(await resumo.locator('.resumo-do-mandar-linha').evaluateAll((ls) => ls.map((l) => l.dataset.linha)), ['praca', 'atracao', 'exibicao', 'duracao', 'classificacao']);
    assert.ok(await resumo.locator('.resumo-do-mandar-mandar').isDisabled(), 'sem a praça, o mandar do resumo fica apagado');
    await semUnha(bia.p, 'o resumo do Mandar');
    await semCheckVerde(bia.p, 'o resumo do Mandar');
    await capturar(bia.p, '01b-barrado-sem-praca-computador-claro');
    await bia.p.emulateMedia({ colorScheme: 'dark' });
    await capturar(bia.p, '01b-barrado-sem-praca-computador-escuro');
    await bia.p.emulateMedia({ colorScheme: 'light' });
    await resumo.locator('[data-linha="praca"]').click();
    await resumo.waitFor({ state: 'detached' });
    assert.equal(await faixa(bia.p).count(), 0, 'sem a praça, não foi para aprovação');
    // o "Falta a praça" abre a lista das praças da claquete (o protótipo)
    await bia.p.waitForSelector('.cfg-escolher', { timeout: 3000 });
    await bia.p.keyboard.press('Escape');
    await bia.p.waitForSelector('.cfg-escolher', { state: 'detached' });
    // o botão ignora o clique em até 250 ms depois de fechar o balão (#509): quem abre de novo espera passar
    await bia.p.waitForTimeout(300);
    // o servidor também recusa, com o motivo
    const recusa = await como(BIA)(`/roteiros-escritos/${ID}/aprovacao`, { method: 'POST', body: JSON.stringify({ acao: 'mandar' }) });
    assert.equal(recusa.status, 409);
    assert.match((await recusa.json()).erro, /Falta a praça/);
    // a praça no seletor da claquete (as praças registradas), a qualquer momento: a Bia escolhe, e a Marina vê na hora
    assert.deepEqual(await opcoesDoBalao(await praca(bia.p)), ['G5', 'RJ', 'SP', 'IN']);
    await escolherNoBalao(await praca(bia.p), 'RJ');
    assert.equal(await valorDoBalao(await praca(bia.p)), 'RJ');
    await marina.p.waitForFunction(() => document.querySelector('.claquete-praca .escolha-no-balao-valor')?.textContent?.trim() === 'RJ', null, { timeout: 10000 });
    // sem o título, também não vai
    await marina.p.fill('.folha-escrita-titulo', '');
    await bia.p.waitForFunction(() => document.querySelector('.folha-escrita-titulo')?.value === '', null, { timeout: 10000 });
    await bia.p.waitForFunction(() => /Falta o título/.test(document.querySelector('.escrita-mandar')?.getAttribute('data-dica') ?? ''));
    await salvou(bia.p);
    await bia.p.click('.escrita-mandar');
    await resumo.waitFor();
    assert.match(await resumo.innerText(), /Falta a claquete: escreva no título/);
    await resumo.locator('[data-linha="titulo"]').click();
    await resumo.waitFor({ state: 'detached' });
    assert.equal(await faixa(bia.p).count(), 0, 'sem o título, não foi para aprovação');
    await bia.p.waitForFunction(() => document.activeElement?.matches('.folha-escrita-titulo'), null, { timeout: 3000 });
    await capturar(bia.p, '01c-barrado-sem-titulo-computador-claro');
    await marina.p.fill('.folha-escrita-titulo', 'Brasa na Panela · sábado');
    // o título de volta chega ao servidor (a sala grava) antes de mandar: as listas leem o gravado
    for (let i = 0; i < 80 && (await (await como(MARINA)(`/roteiros/${ID}`)).json()).meta?.titulo !== 'Brasa na Panela · sábado'; i++) await marina.p.waitForTimeout(250);
    assert.equal((await (await como(MARINA)(`/roteiros/${ID}`)).json()).meta?.titulo, 'Brasa na Panela · sábado', 'o título gravado');
    await bia.p.waitForFunction(() => document.querySelector('.escrita-mandar') && !document.querySelector('.escrita-mandar').hasAttribute('data-falta'), null, { timeout: 10000 });
    await semUnha(bia.p, 'a folha com a praça');
    console.log('ok: sem a praça ou sem o título, o Mandar para aprovar fica barrado e diz o motivo; a praça se escolhe na folha');

    // 2. a Bia (outra redatora, não a autora) manda; as duas veem "Em aprovação" na hora
    await salvou(bia.p);
    await bia.p.waitForSelector('.escrita-mandar:not([disabled])');
    // #613: o Ctrl+Enter abre o resumo (com avisos na lista) e o foco abre no botão que manda, não no primeiro aviso: o Tab chega
    // aos avisos e o Enter, com o foco num deles, abre a linha e não manda; o Enter com o foco no botão manda
    await bia.p.locator('.texto-escrita').click();
    await salvou(bia.p);
    await bia.p.keyboard.press('Control+Enter');
    await resumo.waitFor();
    assert.ok(await resumo.locator('.resumo-do-mandar-linha').count() > 0, 'o resumo abre com avisos na lista');
    const focoNo = (p) => p.evaluate(() => (document.activeElement?.closest('.resumo-do-mandar-linha') ? 'linha' : document.activeElement?.classList.contains('resumo-do-mandar-mandar') ? 'manda' : (document.activeElement?.tagName ?? '')));
    assert.equal(await focoNo(bia.p), 'manda', 'o foco abre no botão que manda, não no primeiro aviso');
    assert.ok(await bia.p.evaluate(() => document.activeElement?.matches(':focus-visible') && getComputedStyle(document.activeElement).outlineStyle !== 'none'), 'o foco do botão que manda fica à vista');
    await capturar(bia.p, '02a-resumo-pelo-teclado-computador-claro');
    await bia.p.emulateMedia({ colorScheme: 'dark' });
    await capturar(bia.p, '02a-resumo-pelo-teclado-computador-escuro');
    await bia.p.emulateMedia({ colorScheme: 'light' });
    await bia.p.keyboard.press('Tab');
    assert.equal(await focoNo(bia.p), 'linha', 'o Tab chega aos avisos');
    await bia.p.keyboard.press('Enter');
    await resumo.waitFor({ state: 'detached' });
    assert.equal(await faixa(bia.p).count(), 0, 'o Enter num aviso abre a linha e não manda');
    await bia.p.keyboard.press('Escape');
    await bia.p.waitForTimeout(300);
    await bia.p.locator('.texto-escrita').click();
    await salvou(bia.p);
    await bia.p.keyboard.press('Control+Enter');
    await resumo.waitFor();
    assert.equal(await focoNo(bia.p), 'manda');
    await bia.p.keyboard.press('Enter');
    await resumo.waitFor({ state: 'detached' });
    await esperarFaixa(bia.p, 'em-aprovacao');
    await esperarFaixa(marina.p, 'em-aprovacao');
    assert.match(await faixa(marina.p).innerText(), /Em aprovação[\s\S]*Bia[\s\S]*mandou[\s\S]*primeira ida/);
    assert.equal(await marina.p.locator('.escrita-mandar').count(), 0, 'em aprovação, ninguém manda de novo');
    assert.equal(await faixa(marina.p).locator('.escrita-aprovar').count(), 0, 'a redatora não aprova');
    await semUnha(marina.p, 'a faixa em aprovação');
    await semCheckVerde(marina.p, 'a faixa em aprovação');
    await capturar(marina.p, '02-em-aprovacao-computador-claro');
    await bia.ctx.close();
    console.log('ok: a outra redatora manda, e a faixa "Em aprovação" chega às duas');

    // 3. a Lia acha o roteiro no Para aprovar do Hoje, comenta um trecho e reprova com o motivo
    const lia = await abrir(navegador, s.url, '#/', LIA, { colorScheme: 'dark' });
    await lia.p.waitForSelector('.hoje-grupo[data-bloco="aprovar"]');
    await itemNoHoje(lia.p, 'aprovar').waitFor();
    assert.match(await itemNoHoje(lia.p, 'aprovar').innerText(), /Brasa na Panela[\s\S]*Em aprovação[\s\S]*Bia Prado mandou[\s\S]*primeira ida/);
    // a mesma bolinha laranja no caminho dos Roteiros
    await lia.p.waitForSelector('.topo-roteiros .caminho-aviso');
    await semUnha(lia.p, 'o Para aprovar');
    await semCheckVerde(lia.p, 'o Para aprovar');
    await capturar(lia.p, '03-hoje-para-aprovar-computador-escuro');
    await itemNoHoje(lia.p, 'aprovar').click();
    await liberada(lia.p);
    await esperarFaixa(lia.p, 'em-aprovacao');
    // #460: quem aprova lê na Folha, com a faixa no alto e o cabeçalho: a claquete, a praça, a duração e o tempo; na
    // primeira ida não há mudanças a contar
    await lia.p.waitForSelector('.pagina-escrita.modo-folha > .escrita-aprovacao.na-folha .faixa-cabecalho');
    assert.match(await faixa(lia.p).locator('.faixa-dados').innerText(), /Brasa na Panela · sábado[\s\S]*RJ[\s\S]*sem duração/);
    assert.equal(await faixa(lia.p).locator('.faixa-mudancas').count(), 0, 'na primeira ida, nada a comparar');
    assert.equal(await lia.p.locator('.folha-escrita [data-mudanca]').count(), 0);
    await semUnha(lia.p, 'a faixa do aprovador na Folha');
    await semCheckVerde(lia.p, 'a faixa do aprovador na Folha');
    await capturar(lia.p, '03b-aprovador-na-folha-computador-escuro');
    // para comentar, sai da Folha pelo expandir no canto da folha (#610: a barra "Sair da Folha" deu lugar a ele)
    await modoFolha(lia.p, false);
    await lia.p.waitForSelector('.pagina-escrita:not(.modo-folha)');
    await selecionar(lia.p, 'UM SÓ TÍTULO');
    await lia.p.keyboard.press('Control+Alt+KeyM');
    await lia.p.waitForSelector('.balao-comentario.escrevendo textarea');
    await lia.p.keyboard.type('Repete o título da arte 2.', { delay: 8 });
    await lia.p.keyboard.press('Enter');
    await lia.p.waitForSelector('.balao-comentario[data-fio]');
    await capturar(lia.p, '04-faixa-aprovador-computador-escuro');
    await lia.p.click('.escrita-reprovar');
    await lia.p.waitForSelector('.escrita-balao-reprovar textarea');
    assert.match(await lia.p.locator('.escrita-balao-reprovar').innerText(), /1 comentário aberto no texto vai junto|1 comentário aberto no texto vão junto/);
    await lia.p.fill('.escrita-balao-reprovar textarea', 'Falta dizer o horário no fim.');
    await semUnha(lia.p, 'o balão do Reprovar');
    await capturar(lia.p, '05-reprovar-computador-escuro');
    await lia.p.click('.escrita-reprovar-confirmar');
    // #645: reprovado, volta ao Hoje, com o Desfazer à vista; ele devolve o roteiro para aprovação e abre a folha dele
    await lia.p.waitForFunction(() => /^#?\/?$/.test(location.hash), null, { timeout: 15000 });
    await caixinha(lia.p).waitFor();
    assert.match(await caixinha(lia.p).innerText(), /voltou para corrigir\.[\s\S]*Desfazer/);
    await itemNoHoje(lia.p, 'aprovar').waitFor({ state: 'detached' });
    await semUnha(lia.p, 'o Desfazer do Reprovar');
    await capturar(lia.p, '05b-desfazer-o-reprovar-computador-escuro');
    await caixinha(lia.p).locator('.desfazer-botao').click();
    await lia.p.waitForFunction((h) => location.hash === h, `#/roteiros/${ID}`);
    await liberada(lia.p);
    await esperarFaixa(lia.p, 'em-aprovacao');
    await esperarFaixa(marina.p, 'em-aprovacao');
    console.log('ok: o reprovar volta ao Hoje, e o Desfazer devolve o roteiro para aprovação');
    await lia.p.click('.escrita-reprovar');
    await lia.p.fill('.escrita-balao-reprovar textarea', 'Falta dizer o horário no fim.');
    await lia.p.click('.escrita-reprovar-confirmar');
    await deVoltaAFolha(lia.p);
    await esperarFaixa(lia.p, 'para-corrigir');
    assert.match(await faixa(lia.p).innerText(), /Para corrigir[\s\S]*Lia[\s\S]*Falta dizer o horário no fim\./);
    console.log('ok: o aprovador acha no Hoje, comenta o trecho e reprova com o motivo');

    // 4. a Marina: a faixa muda na hora; no Hoje, o Voltou para você com a marca "Para corrigir"
    await esperarFaixa(marina.p, 'para-corrigir');
    await marina.p.goto(`${s.url}#/`);
    await itemNoHoje(marina.p, 'voltou').waitFor({ timeout: 10000 });
    const voltou = await itemNoHoje(marina.p, 'voltou').innerText();
    assert.match(voltou, /Para corrigir/);
    assert.match(voltou, /Lia Moraes pediu para corrigir[\s\S]*Falta dizer o horário no fim\./);
    assert.equal(await itemNoHoje(marina.p, 'escrevendo').count(), 0, 'o reprovado sai do Escrevendo');
    await marina.p.waitForSelector('.topo-roteiros .caminho-aviso');
    await semUnha(marina.p, 'o Voltou para você');
    await semCheckVerde(marina.p, 'o Voltou para você');
    await capturar(marina.p, '06-hoje-voltou-para-corrigir-computador-claro');
    await marina.p.emulateMedia({ colorScheme: 'dark' });
    await capturar(marina.p, '06-hoje-voltou-para-corrigir-computador-escuro');
    await marina.p.emulateMedia({ colorScheme: 'light' });
    console.log('ok: o reprovado volta para o redator, no Voltou para você, "Para corrigir"');

    // 5. a Marina corrige e manda de novo (a volta)
    await itemNoHoje(marina.p, 'voltou').click();
    await liberada(marina.p);
    await esperarFaixa(marina.p, 'para-corrigir');
    // o cursor no fim do texto, pelo editor: o End para no fim da linha da tela (o trecho que quebra em duas seria
    // partido), e o clique pode cair dentro do trecho comentado
    await marina.p.locator('.texto-escrita > p').last().click();
    await marina.p.evaluate(() => document.querySelector('.texto-escrita').editor.commands.focus('end'));
    await marina.p.waitForFunction(() => {
      const ed = document.querySelector('.texto-escrita').editor;
      return ed.state.selection.empty && ed.state.selection.from === ed.state.doc.content.size - 1;
    });
    await marina.p.keyboard.press('Enter');
    await marina.p.keyboard.type('SÁBADO, 22H.', { delay: 10 });
    await salvou(marina.p);
    await marina.p.waitForSelector('.escrita-mandar:not([disabled])');
    await mandarPeloResumo(marina.p);
    await esperarFaixa(marina.p, 'em-aprovacao');
    assert.match(await faixa(marina.p).innerText(), /voltou corrigido/);
    console.log('ok: corrigido, volta para aprovação');

    // 6. a Lia vê a volta e aprova: a Produção nasce e o roteiro vai sozinho para a fila (#426)
    await esperarFaixa(lia.p, 'em-aprovacao');
    assert.match(await faixa(lia.p).innerText(), /voltou corrigido/);
    // #460: aberto de novo, o roteiro que voltou mostra o que mudou desde a leitura: o trecho novo marcado no texto, a
    // conta na faixa e as setas que levam a ele
    await lia.p.reload();
    await liberada(lia.p);
    await lia.p.waitForSelector('.pagina-escrita.modo-folha .faixa-mudancas');
    assert.match(await faixa(lia.p).locator('.faixa-mudancas').innerText(), /^1 mudança no texto$/);
    assert.deepEqual(await lia.p.locator('.folha-escrita [data-mudanca]').evaluateAll((els) => els.map((e) => [e.dataset.mudanca, e.classList[0], e.textContent])), [['1', 'mudou-trecho-novo', 'SÁBADO, 22H.']]);
    assert.equal(await faixa(lia.p).locator('.faixa-troca').count(), 0, 'a praça e a duração não mudaram');
    // a seta acende a marca por um instante (a animação do navegador, que o ProseMirror não desfaz): conta o `animate`
    // na hora em que ele é chamado, sem depender de a animação ainda estar rodando quando o teste olha
    await lia.p.evaluate(() => {
      window.__acesas = [];
      const animar = Element.prototype.animate;
      Element.prototype.animate = function (...args) {
        if (this.dataset?.mudanca) window.__acesas.push(this.dataset.mudanca);
        return animar.apply(this, args);
      };
    });
    await faixa(lia.p).locator('.faixa-mudanca-seguinte').click();
    assert.match(await faixa(lia.p).locator('.faixa-mudancas').innerText(), /1 mudança no texto · 1 de 1/);
    assert.ok((await lia.p.evaluate(() => window.__acesas)).includes('1'), 'a mudança acende');
    await semUnha(lia.p, 'as mudanças no texto');
    await capturar(lia.p, '06a-aprovador-mudancas-computador-escuro');
    await modoFolha(lia.p, false);
    await lia.p.waitForSelector('.pagina-escrita:not(.modo-folha)');
    // #433: quem aprova vê a praça e a troca antes de aprovar; a Produção nasce na Entrada dela
    assert.equal(await valorDoBalao(await praca(lia.p)), 'RJ', 'o aprovador vê a praça');
    await escolherNoBalao(await praca(lia.p), 'SP');
    assert.equal(await valorDoBalao(await praca(lia.p)), 'SP');
    await capturar(lia.p, '06b-aprovador-troca-a-praca-computador-escuro');
    // #645: recarregada, a folha não tem de onde veio, como no link direto: depois de aprovar, fica nela
    await lia.p.click('.escrita-aprovar');
    await esperarFaixa(lia.p, 'aprovado');
    await esperarFaixa(marina.p, 'aprovado');
    const blocos = (await (await como(LIA)('/producoes/por-praca')).json()).blocos;
    assert.deepEqual(blocos.filter((b) => b.colunas.entrada.length).map((b) => b.praca), ['SP'], 'a Produção nasceu na Entrada da praça que o aprovador escolheu');
    assert.doesNotMatch(JSON.stringify(blocos), /SEM CLAQUETE/);
    // aprovado, a praça fica travada, e a troca do aprovador chega à folha de todos
    await marina.p.waitForFunction(() => document.querySelector('.claquete-praca .escolha-no-balao-valor')?.textContent?.trim() === 'SP', null, { timeout: 10000 });
    assert.ok(await (await praca(marina.p)).locator('.escolha-no-balao').isDisabled(), 'depois da aprovação, a praça não muda');
    assert.ok(await (await praca(lia.p)).locator('.escolha-no-balao').isDisabled());
    assert.match(await faixa(marina.p).innerText(), /Aprovado[\s\S]*por Lia Moraes/);
    // #426: aprovado, foi sozinho para a fila: a folha diz "enviado", e não há o Enviar
    await marina.p.waitForFunction(() => /enviado/.test(document.querySelector('.folha-escrita-sobre')?.textContent ?? ''), null, { timeout: 10000 });
    assert.equal(await marina.p.locator('.escrita-barra .escrita-enviar').count(), 0, 'sem o Enviar');
    await semCheckVerde(marina.p, 'a faixa aprovada');
    await semUnha(marina.p, 'a faixa aprovada');
    await capturar(marina.p, '07-aprovado-computador-claro');
    assert.deepEqual(marina.erros, []);
    assert.deepEqual(lia.erros, []);
    console.log('ok: o aprovador troca a praça e aprova; a faixa diz "Aprovado" às duas, e a Produção nasce na Entrada da praça');

    // #433: o texto muda depois de aprovado e volta para aprovação; o Aprovar pergunta "já foi liberada para exibição?"
    await marina.p.locator('.texto-escrita > p').first().click({ position: { x: 4, y: 8 } });
    await marina.p.keyboard.press('ControlOrMeta+End');
    await marina.p.keyboard.type(' SÓ NA TV.', { delay: 10 });
    await salvou(marina.p);
    await esperarFaixa(lia.p, 'em-aprovacao');
    assert.match(await faixa(lia.p).innerText(), /mudou depois de aprovado/);
    await lia.p.click('.escrita-aprovar');
    await lia.p.waitForSelector('.escrita-aprovacao .pergunta-liberacao');
    assert.match(await faixa(lia.p).innerText(), /Essa chamada já foi liberada para exibição\?[\s\S]*Não[\s\S]*Sim[\s\S]*Cancelar/);
    assert.equal(await faixa(lia.p).locator('.escrita-aprovar').count(), 0, 'a pergunta fica no lugar dos botões');
    await semUnha(lia.p, 'a pergunta da liberação');
    await semCheckVerde(lia.p, 'a pergunta da liberação');
    await semRolagemDeLado(lia.p, 'a pergunta da liberação');
    await capturar(lia.p, '07b-reaprovacao-pergunta-computador-escuro');
    // Cancelar volta aos botões, sem aprovar
    await faixa(lia.p).locator('.pergunta-liberacao .botao-texto').click();
    await faixa(lia.p).locator('.escrita-aprovar').waitFor();
    assert.equal(await faixa(lia.p).getAttribute('data-aprovacao'), 'em-aprovacao');
    // não foi liberada: é a V2
    await lia.p.click('.escrita-aprovar');
    await faixa(lia.p).locator('.pergunta-liberacao .botao', { hasText: 'Não' }).click();
    await esperarFaixa(lia.p, 'aprovado');
    await marina.p.waitForFunction(() => /V2/.test(document.querySelector('.folha-escrita-sobre')?.textContent ?? ''), null, { timeout: 10000 });
    // muda de novo; agora já foi liberada: é a letra B
    await marina.p.locator('.texto-escrita > p').first().click({ position: { x: 4, y: 8 } });
    await marina.p.keyboard.press('ControlOrMeta+End');
    await marina.p.keyboard.type(' E NO APP.', { delay: 10 });
    await salvou(marina.p);
    await esperarFaixa(lia.p, 'em-aprovacao');
    await lia.p.click('.escrita-aprovar');
    await faixa(lia.p).locator('.pergunta-liberacao .botao', { hasText: 'Sim' }).click();
    await esperarFaixa(lia.p, 'aprovado');
    await marina.p.waitForFunction(() => /\bB\b/.test(document.querySelector('.folha-escrita-claquete')?.textContent ?? ''), null, { timeout: 10000 });
    assert.doesNotMatch(await marina.p.locator('.folha-escrita-claquete').innerText(), /V2/);
    // a mesma Produção, na mesma praça: nenhuma outra nasceu
    const depois = (await (await como(LIA)('/producoes/por-praca')).json()).blocos.flatMap((b) => Object.values(b.colunas).flat().map(() => b.praca));
    assert.deepEqual(depois, ['SP'], 'a reaprovação não cria outra Produção');
    assert.deepEqual(marina.erros, []);
    assert.deepEqual(lia.erros, []);
    console.log('ok: a reaprovação pergunta "já foi liberada?": não é a V2, sim é a letra B, na mesma Produção');

    // 7. nos Roteiros, a visão por estado (com a lupa do topo)
    await lia.p.goto(`${s.url}#/roteiros`);
    await lia.p.waitForSelector('.meus-roteiros');
    // a aba Todos (os roteiros de todos, para quem os vê) e a visão por estado
    await lia.p.click('.abas-roteiros .aba-todos');
    await lia.p.click('.exibir [data-exibir="estado"]');
    await lia.p.waitForSelector('.faixa-ciclo');
    assert.match(await lia.p.locator('.faixa-ciclo').innerText(), /Em aprovação[\s\S]*Para corrigir[\s\S]*Aprovado/);
    assert.doesNotMatch(await lia.p.locator('.faixa-ciclo').innerText(), /em breve/);
    await semRolagemDeLado(lia.p, 'os Roteiros por estado');
    await capturar(lia.p, '08-roteiros-por-estado-computador-escuro');
    await lia.ctx.close();
    await marina.ctx.close();

    // 8. no celular, no escuro: a faixa do aprovador e o Para aprovar
    await como(MARINA)(`/roteiros-escritos/${ID}/aprovacao`).then((r) => r.json());
    const id2 = 'aprovacao-e2e-2';
    assert.equal((await como(MARINA)('/roteiros-escritos', { method: 'POST', body: JSON.stringify({ id: id2, titulo: 'Festival de Exemplo · domingo' }) })).status, 201);
    // a Marina escreve na folha (a sala guarda o texto) e manda
    const escreve2 = await abrir(navegador, s.url, `#/roteiros/${id2}`, MARINA);
    await liberada(escreve2.p);
    await escreve2.p.waitForFunction(() => document.activeElement?.closest('.texto-escrita') !== null);
    await escreve2.p.keyboard.type('DOMINGO, O FESTIVAL ABRE AS PORTAS.', { delay: 8 });
    await escolherNoBalao(await praca(escreve2.p), 'G5');
    await salvou(escreve2.p);
    await escreve2.ctx.close();
    assert.equal((await como(MARINA)(`/roteiros-escritos/${id2}/aprovacao`, { method: 'POST', body: JSON.stringify({ acao: 'mandar' }) })).status, 200);
    for (const tema of esquemasDaRodada()) {
      const cel = await abrir(navegador, s.url, '#/', LIA, { ...devices['iPhone 13'], colorScheme: tema });
      await cel.p.waitForSelector(`.hoje-grupo[data-bloco="aprovar"] .hoje-roteiro[data-roteiro="${id2}"]`);
      await semRolagemDeLado(cel.p, `o Para aprovar no celular (${tema})`);
      await capturar(cel.p, `09-hoje-para-aprovar-celular-${tema === 'dark' ? 'escuro' : 'claro'}`);
      await cel.p.locator(`.hoje-grupo[data-bloco="aprovar"] .hoje-roteiro[data-roteiro="${id2}"]`).click();
      await liberada(cel.p);
      await esperarFaixa(cel.p, 'em-aprovacao');
      // #460: no celular, na Folha, o Reprovar e o Aprovar na barra do polegar, encostada no pé, e o fim do texto acima dela
      await cel.p.waitForSelector('.pagina-escrita.modo-folha');
      await cel.p.waitForSelector('.polegar-do-aprovador .escrita-aprovar');
      assert.equal(await faixa(cel.p).locator('.escrita-aprovar').count(), 0, 'os botões saem da faixa');
      // sem vazio em cima da faixa nem entre ela e as ferramentas, e rolando as ferramentas seguem embaixo dela, à vista
      const alto = () =>
        cel.p.evaluate(() => {
          const r = (s) => document.querySelector(s).getBoundingClientRect();
          const [f, d] = [r('.escrita-aprovacao.na-folha'), r('.pagina-escrita .dock-faixa-caixa')];
          return { faixa: f.top, vao: d.top - f.bottom };
        });
      let m = await alto();
      assert.ok(m.faixa <= 8 && m.vao >= 0 && m.vao <= 16, `parada, sem vazios (${JSON.stringify(m)})`);
      await cel.p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      await rolagemParada(cel.p);
      m = await alto();
      assert.ok(m.faixa <= 8 && m.vao >= 0 && m.vao <= 16, `rolada, as ferramentas fora de baixo da faixa (${JSON.stringify(m)})`);
      await cel.p.evaluate(() => window.scrollTo(0, 0));
      await rolagemParada(cel.p);
      // o Reprovar inteiro na tela, também com o teclado do aparelho aberto (ele encolhe só a parte visível)
      const balao = () =>
        cel.p.evaluate(() => {
          const b = document.querySelector('.escrita-balao-reprovar').getBoundingClientRect();
          return { topo: b.top, base: b.bottom, visivel: visualViewport.height, rolou: scrollY };
        });
      await cel.p.locator('.polegar-do-aprovador .escrita-reprovar').tap();
      await cel.p.waitForSelector('.escrita-balao-reprovar textarea:focus');
      await cel.p.waitForFunction(() => !document.querySelector('.escrita-balao-reprovar').getAnimations().length);
      let b = await balao();
      assert.ok(b.topo >= 0 && b.base <= b.visivel && b.rolou === 0, `o balão do Reprovar inteiro na tela (${JSON.stringify(b)})`);
      await cel.p.evaluate(() => {
        Object.defineProperty(visualViewport, 'height', { configurable: true, get: () => innerHeight - 320 });
        visualViewport.dispatchEvent(new Event('resize'));
      });
      await cel.p.waitForFunction(() => document.querySelector('.escrita-balao-reprovar').getBoundingClientRect().bottom <= visualViewport.height);
      b = await balao();
      assert.ok(b.topo >= 0, `com o teclado, o balão cabe no que se vê (${JSON.stringify(b)})`);
      await capturar(cel.p, `10a-reprovar-com-teclado-celular-${tema === 'dark' ? 'escuro' : 'claro'}`);
      await cel.p.evaluate(() => {
        delete visualViewport.height;
        visualViewport.dispatchEvent(new Event('resize'));
      });
      // a janela baixa e o aparelho girado com o balão aberto: o pé fica fora do que rola, e o Reprovar não sai da tela
      const tela = cel.p.viewportSize();
      for (const janela of [{ width: 390, height: 320 }, { width: 844, height: 390 }]) {
        await cel.p.setViewportSize(janela);
        await cel.p
          .waitForFunction(() => {
            const botao = document.querySelector('.escrita-reprovar-confirmar').getBoundingClientRect();
            const balao = document.querySelector('.escrita-balao-reprovar').getBoundingClientRect();
            return botao.top >= balao.top && botao.bottom <= balao.bottom && botao.top >= 0 && botao.bottom <= innerHeight && botao.right <= innerWidth;
          }, null, { timeout: 5000 })
          .catch(() => assert.fail(`o Reprovar inteiro a ${janela.width}×${janela.height}`));
      }
      await cel.p.setViewportSize(tela);
      await cel.p.locator('.escrita-reprovar-pe .botao-texto').tap();
      await cel.p.waitForSelector('.escrita-balao-reprovar', { state: 'detached' });
      // aberto com o aparelho já deitado: a folha também (janela baixa no toque), e com o teclado deixando 150 px o campo
      // do motivo fica à vista enquanto se digita
      await cel.p.setViewportSize({ width: 844, height: 390 });
      await cel.p.locator('.escrita-reprovar:visible').first().tap();
      await cel.p.waitForSelector('.escrita-balao-reprovar textarea:focus');
      const deitado = (quando, inteiro = 30) =>
        cel.p
          .waitForFunction((inteiro) => {
            if (document.getAnimations().some((a) => a.effect?.target?.closest?.('.escrita-balao-reprovar'))) return false;
            const r = (s) => document.querySelector(s).getBoundingClientRect();
            const [balao, botao, campo, rolagem] = ['.escrita-balao-reprovar', '.escrita-reprovar-confirmar', '.escrita-balao-reprovar textarea', '.escrita-balao-reprovar .cfg-escolher-rolagem'].map(r);
            const chao = visualViewport.height;
            const aVista = Math.min(campo.bottom, rolagem.bottom, chao) - Math.max(campo.top, rolagem.top, 0);
            return balao.top >= 0 && balao.bottom <= chao && botao.top >= balao.top && botao.bottom <= balao.bottom && aVista >= Math.min(inteiro, campo.height) - 0.5;
          }, inteiro, { timeout: 5000 })
          .catch(async () => assert.fail(`${quando}: ${JSON.stringify(await cel.p.evaluate(() => ['.escrita-balao-reprovar', '.escrita-reprovar-confirmar', '.escrita-balao-reprovar textarea'].map((s) => document.querySelector(s).getBoundingClientRect().toJSON())))}`));
      await deitado('o Reprovar aberto já deitado');
      await capturar(cel.p, `10c-reprovar-deitado-${tema === 'dark' ? 'escuro' : 'claro'}`);
      await cel.p.evaluate(() => {
        Object.defineProperty(visualViewport, 'height', { configurable: true, get: () => 150 });
        visualViewport.dispatchEvent(new Event('resize'));
      });
      await cel.p.keyboard.type('Faltou o horário da reprise.');
      await deitado('o Reprovar deitado, com o teclado e 150 px à vista: o campo inteiro', Infinity);
      assert.deepEqual(await linhasCortadas(cel.p, '.escrita-balao-reprovar'), [], 'o Reprovar deitado, com o teclado: nenhuma letra pela metade');
      await capturar(cel.p, `10d-reprovar-deitado-com-teclado-${tema === 'dark' ? 'escuro' : 'claro'}`);
      await cel.p.evaluate(() => {
        delete visualViewport.height;
        visualViewport.dispatchEvent(new Event('resize'));
      });
      await cel.p.locator('.escrita-reprovar-pe .botao-texto').tap();
      await cel.p.waitForSelector('.escrita-balao-reprovar', { state: 'detached' });
      await cel.p.setViewportSize(tela);
      // os botões de baixo alinham com a faixa e com a barra da folha
      const bordas = await cel.p.evaluate(() => ['.escrita-aprovacao.na-folha', '.pagina-escrita .dock-faixa-caixa', '.polegar-do-aprovador .escrita-reprovar'].map((s) => Math.round(document.querySelector(s).getBoundingClientRect().left)));
      assert.deepEqual(bordas, [12, 12, 12], 'a mesma borda esquerda');
      await cel.p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      await rolagemParada(cel.p);
      // a barra volta do balão deslizando: espera assentar
      await cel.p.waitForFunction(() => Math.abs(document.querySelector('.polegar-do-aprovador').getBoundingClientRect().bottom - innerHeight) <= 1, null, { timeout: 8000 }).catch(() => {});
      const pe = await cel.p.evaluate(() => ({ barra: document.querySelector('.polegar-do-aprovador').getBoundingClientRect().top, base: document.querySelector('.polegar-do-aprovador').getBoundingClientRect().bottom, texto: [...document.querySelectorAll('.texto-escrita > p')].at(-1).getBoundingClientRect().bottom, altura: innerHeight }));
      assert.ok(Math.abs(pe.base - pe.altura) <= 1, `a barra encosta no pé (${JSON.stringify(pe)})`);
      assert.ok(pe.texto <= pe.barra, `o texto não passa por baixo da barra (${JSON.stringify(pe)})`);
      await semRolagemDeLado(cel.p, `a faixa no celular (${tema})`);
      await semUnha(cel.p, `a faixa no celular (${tema})`);
      await capturar(cel.p, `10-faixa-aprovador-celular-${tema === 'dark' ? 'escuro' : 'claro'}`);
      assert.deepEqual(cel.erros, []);
      await cel.ctx.close();
    }
    const celM = await abrir(navegador, s.url, `#/roteiros/${ID}`, MARINA, { ...devices['iPhone 13'], colorScheme: 'dark' });
    await liberada(celM.p);
    await esperarFaixa(celM.p, 'aprovado');
    await semRolagemDeLado(celM.p, 'a faixa aprovada no celular');
    await capturar(celM.p, '11-aprovado-celular-escuro');
    // o Voltou para você no celular, no escuro: um terceiro roteiro reprovado
    const id3 = 'aprovacao-e2e-3';
    assert.equal((await como(MARINA)('/roteiros-escritos', { method: 'POST', body: JSON.stringify({ id: id3, titulo: 'Programa Fictício · sexta' }) })).status, 201);
    await celM.p.goto(`${s.url}#/roteiros/${id3}`);
    await liberada(celM.p);
    await celM.p.locator('.texto-escrita').click({ position: { x: 12, y: 12 } });
    await celM.p.keyboard.type('SEXTA, O PROGRAMA VOLTA.', { delay: 8 });
    await salvou(celM.p);
    // #433: no celular, a praça na folha e o mandar barrado sem ela (#460: o botão do polegar abre o resumo no alto)
    await semRolagemDeLado(celM.p, 'a folha sem a praça no celular');
    await celM.p.tap('.polegar-enviar');
    const resumoNoCelular = celM.p.locator('.resumo-do-mandar');
    await resumoNoCelular.waitFor();
    assert.match(await resumoNoCelular.innerText(), /Falta a praça/);
    const caixaDoResumo = await resumoNoCelular.boundingBox();
    assert.ok(caixaDoResumo.x >= 11 && caixaDoResumo.x + caixaDoResumo.width <= 390 - 11, `o resumo cabe na largura do celular (${JSON.stringify(caixaDoResumo)})`);
    await semRolagemDeLado(celM.p, 'o resumo do Mandar no celular');
    await capturar(celM.p, '11b-barrado-sem-praca-celular-escuro');
    await resumoNoCelular.locator('.resumo-do-mandar-pe .botao-texto').tap();
    await resumoNoCelular.waitFor({ state: 'detached' });
    // em janela baixa, o resumo cabe na tela, com o pé sempre à vista e o meio rolando
    const tela = celM.p.viewportSize();
    for (const janela of [{ width: 390, height: 300 }, { width: 844, height: 300 }]) {
      await celM.p.setViewportSize(janela);
      await celM.p.locator('.polegar-enviar:visible, .escrita-mandar:visible').first().tap();
      await resumoNoCelular.waitFor();
      await celM.p
        .waitForFunction(() => {
          const balao = document.querySelector('.resumo-do-mandar').getBoundingClientRect();
          const botao = document.querySelector('.resumo-do-mandar-mandar').getBoundingClientRect();
          const rola = document.querySelector('.resumo-do-mandar .cfg-escolher-rolagem');
          return balao.top >= 0 && balao.bottom <= innerHeight && botao.top >= balao.top && botao.bottom <= balao.bottom && rola.scrollHeight > rola.clientHeight;
        }, null, { timeout: 5000 })
        .catch(async () => assert.fail(`o resumo a ${janela.width}×${janela.height}: ${JSON.stringify(await resumoNoCelular.boundingBox())}`));
      await capturar(celM.p, `11d-resumo-janela-baixa-${janela.width}-escuro`);
      assert.deepEqual(await linhasCortadas(celM.p, '.resumo-do-mandar'), [], `o resumo a ${janela.width}×${janela.height}: nenhuma letra pela metade`);
      await resumoNoCelular.locator('.resumo-do-mandar-pe .botao-texto').tap();
      await resumoNoCelular.waitFor({ state: 'detached' });
    }
    await celM.p.setViewportSize(tela);
    await (await praca(celM.p)).locator('.escolha-no-balao').tap();
    await celM.p.locator('.escolha-no-balao-lista').waitFor();
    await capturar(celM.p, '11c-escolher-a-praca-celular-escuro');
    await celM.p.locator('.escolha-no-balao-lista li button', { hasText: 'IN' }).tap();
    await celM.p.waitForFunction(() => document.querySelector('.claquete-praca .escolha-no-balao-valor')?.textContent?.trim() === 'IN');
    await semRolagemDeLado(celM.p, 'a folha com a praça no celular');
    await salvou(celM.p);
    await celM.p.tap('.polegar-enviar');
    await resumoNoCelular.locator('.resumo-do-mandar-mandar').tap();
    await esperarFaixa(celM.p, 'em-aprovacao');
    await caixinha(celM.p).waitFor();
    await acimaDaBarra(celM.p, '.barra-do-polegar', 'a folha no celular');
    await capturar(celM.p, '11d-desfazer-acima-da-barra-celular-escuro');
    assert.equal((await como(LIA)(`/roteiros-escritos/${id3}/aprovacao`, { method: 'POST', body: JSON.stringify({ acao: 'reprovar', motivo: 'Trocar o dia da reprise.' }) })).status, 200);
    await esperarFaixa(celM.p, 'para-corrigir');
    await semRolagemDeLado(celM.p, 'a faixa para corrigir no celular');
    await capturar(celM.p, '12-para-corrigir-celular-escuro');
    await celM.p.goto(`${s.url}#/`);
    await celM.p.locator(`.hoje-grupo[data-bloco="voltou"] .hoje-roteiro[data-roteiro="${id3}"]`).waitFor({ timeout: 10000 });
    await semRolagemDeLado(celM.p, 'o Voltou para você no celular');
    await capturar(celM.p, '13-hoje-voltou-celular-escuro');
    await celM.ctx.close();
    console.log('ok: no celular, o Para aprovar e a faixa cabem sem rolar de lado');
  } finally {
    await navegador.close();
    await s.descer();
  }
}

module.exports = { rodar: principal };
