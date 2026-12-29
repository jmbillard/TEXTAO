// Ponta a ponta dos cards de filme nas Produções (#239), rodado à parte do vitest: `SO=cards-de-filme npm run e2e:producoes`.
//
// Os cards de filme não entram na produção da arte do Teable: o PROMeiro lê a lista dos filmes no Trello de mentira e
// grava a Produção de cada card ativo. Aqui, dois cards da sessão Cinema Especial (fictícios): o criado pelo PROMeiro,
// com designer e PRODUZINDO, vai para a praça dele (SP), em Produzindo; o legado do FilmeBOT, sem designer, casado pelo
// nome com a exibição, vai para o bloco "Filmes · sem designer". O separador da sessão e o card com IGNORAR não
// aparecem. A Lia pega o card do filme pelo "Produzir": ela entra no card do Trello (o espelho), e o card vai para a
// praça. No computador, claro e escuro, e no celular; sem unha e sem rolar para o lado.
//
// #312: os caminhos do filme. O card do filme (o da prévia) e o card da sessão ligado ao filme (Cinema Especial, a
// sessão fictícia no cadastro) mostram o Projeto e o Output do filme, iguais aos da ficha, com a atração da sessão; nas
// visões designer e editor (o editor sem o projeto), no computador e no celular, no claro e no escuro, e no Hoje (o
// copiar da saída do card da Lia). Com ANTES=1, só as capturas (para rodar no código de antes).
//
// #390: os caminhos seguem o acervo da atração. O card da Sessão da Tarde (acervo próprio, com as pastas dela no
// cadastro) ligado ao mesmo filme fica com a saída e o projeto da atração, sem o "do filme"; o Cinema Especial (acervo
// do filme) continua com os do filme. Nas mesmas visões e telas, e no Hoje.
//
// Precisa do Playwright com o Chromium. Instalado globalmente: NODE_PATH=$(npm root -g) SO=cards-de-filme npm run e2e:producoes
// Com CAPTURAS=pasta, grava as capturas (densidade 2).
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { subir } = require('../tour.e2e.cjs');
const { esquemasDaRodada } = require('../variantes.cjs');
const { umCalendarioSoNaLinhaDoPrazo } = require('./comum.cjs');
const RAIZ = join(__dirname, '..', '..', '..');

let chromium, devices;
try {
  ({ chromium, devices } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) SO=cards-de-filme npm run e2e:producoes');
  process.exit(2);
}

const LIA = 'lia.moraes@exemplo.com';
const EDU = 'edu.lopes@exemplo.com';
const ANTES = !!process.env.ANTES;
const CHEFE = 'chefe.ficticia@exemplo.com';
const CAPTURAS = process.env.CAPTURAS || '';
const VOCAB = { programas: [], redatores: [], editores: [], pauta: [] };
const DIA = 86_400_000;
const agora = Date.now();
const daqui = (n) => new Date(agora + n * DIA).toISOString();
const dm = (n) => new Date(agora + n * DIA).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit' });
// o id do Trello começa pelos segundos de quando o card foi criado
const idDoCard = (n) => Math.floor((agora - 3 * DIA) / 1000).toString(16).padStart(8, '0') + String(n).padStart(16, '0');

const ESPACIAL = `CINEMA ESPECIAL ${dm(6)} - FILME ESPACIAL (2022) INÉDITO`;
// #312: o card da sessão (o do IBMS) ligado ao Filme Espacial
const SESSAO_ESPACIAL = `CINEMA ESPECIAL ${dm(6)} SP`;
// #390: o card da Sessão da Tarde ligado ao mesmo filme (a atração de acervo próprio)
const SESSAO_DA_TARDE = `SESSAO DA TARDE ${dm(6)} SP`;
const MAGO = `CINEMA ESPECIAL ${dm(10)} - DOUTOR MAGO NO MULTIVERSO (2022) INÉDITO`;
const artes = (n) => [{ name: 'ARTES', checkItems: ['TÍTULO', 'CARTÃO', 'HOJE', 'AMANHÃ', 'DOMINGO'].map((name, i) => ({ id: `item${n}-${i}`, name, state: 'incomplete' })) }];
const CARDS = [
  { id: idDoCard(1), name: 'CINEMA ESPECIAL', idList: 'listaFilmes', closed: false, due: null, dueComplete: false, labels: [], members: [], checklists: [], customFieldItems: [] },
  { id: idDoCard(2), name: ESPACIAL, idList: 'listaFilmes', closed: false, due: daqui(6), dueComplete: false, labels: [{ name: 'FILME' }, { name: 'PRODUZINDO' }], members: [{ id: 'membroCaio', fullName: 'Caio P.' }], checklists: artes(2), customFieldItems: [{ idCustomField: 'campoPraca', idValue: 'opcaoSP' }] },
  { id: idDoCard(3), name: MAGO, idList: 'listaFilmes', closed: false, due: daqui(10), dueComplete: false, labels: [{ name: 'FILME' }], members: [], checklists: artes(3), customFieldItems: [{ idCustomField: 'campoPraca', idValue: 'opcaoSP' }] },
  { id: idDoCard(6), name: SESSAO_DA_TARDE, idList: 'entradaSP', closed: false, due: null, dueComplete: false, labels: [], members: [{ id: 'membroLia', fullName: 'Lia Moraes' }], checklists: [], customFieldItems: [] },
  { id: idDoCard(5), name: SESSAO_ESPACIAL, idList: 'entradaSP', closed: false, due: null, dueComplete: false, labels: [], members: [{ id: 'membroLia', fullName: 'Lia Moraes' }], checklists: [], customFieldItems: [] },
  { id: idDoCard(4), name: `SUPERCINE ${dm(7)} - FILME QUALQUER`, idList: 'listaFilmes', closed: false, due: null, dueComplete: false, labels: [{ name: 'IGNORAR' }], members: [], checklists: [], customFieldItems: [] },
];
const reg = (id, fields) => ({ id, fields });
// #312: as pastas dos filmes no cadastro (servidores inventados), como a ficha mostra
const PASTAS_DO_ESPACIAL = { projeto: '\\\\vfx-falso\\FILMES\\TITULOS\\_F_\\FILME ESPACIAL (2022)', saida: '\\\\out-falso\\ARTE RJ\\FILMES\\TITULOS\\_F_\\FILME ESPACIAL (2022)' };
// #390: as pastas da Sessão da Tarde no cadastro dela (servidores inventados)
const PASTAS_DA_TARDE = { projeto: '\\\\vfx-falso\\FILMES\\SESSAO DA TARDE\\PROJETOS', saida: '\\\\out-falso\\ARTE RJ\\FILMES\\SESSAO DA TARDE' };
const REGISTROS = {
  // #312: o card da sessão (o do IBMS) ligado ao filme, com a Lia
  ARTE_producao: [reg('recSessaoEspacial', { card_ID: idDoCard(5), claquete: SESSAO_ESPACIAL, status: '["PRODUZINDO"]', designers: '["Lia Moraes"]', artes: 'TÍTULO', filme: [{ id: 'recFilmeEspacialE2e', title: 'Filme Espacial (2022)' }], data_entrada: daqui(-1) }),
    // #390: a Sessão da Tarde ligada ao mesmo filme
    reg('recSessaoDaTarde', { card_ID: idDoCard(6), claquete: SESSAO_DA_TARDE, status: '["PRODUZINDO"]', designers: '["Lia Moraes"]', artes: 'TÍTULO', filme: [{ id: 'recFilmeEspacialE2e', title: 'Filme Espacial (2022)' }], data_entrada: daqui(-1) }),
  ],
  atracoes: [
    reg('recAtrCinemaEspecial', { atracao: 'Cinema Especial', categoria: 'Filme', pattern: ['CINEMA ESPECIAL'], acervo: 'do filme' }),
    reg('recAtrSessaoDaTarde', { atracao: 'Sessão da Tarde', categoria: 'Filme', pattern: ['SESSAO DA TARDE'], acervo: 'próprio', projeto_win: PASTAS_DA_TARDE.projeto, output_win: PASTAS_DA_TARDE.saida }),
  ],
  exibicoes: [
    reg('recExibE2e1', { card_ID: idDoCard(2), exibicao: ESPACIAL, sessao: [{ id: 'recSessaoE2e', title: 'Cinema Especial' }], data_de_exibicao: daqui(6), filme: [{ id: 'recFilmeEspacialE2e', title: 'Filme Espacial (2022)' }] }),
    // o legado: a exibição sem o card
    reg('recExibE2e2', { card_ID: '', exibicao: '', sessao: [{ id: 'recSessaoE2e', title: 'Cinema Especial' }], data_de_exibicao: daqui(10), filme: [{ id: 'recFilmeMagoE2e', title: 'Doutor Mago no Multiverso (2022)' }] }),
  ],
  filmes: [
    reg('recFilmeEspacialE2e', { titulo: 'FILME ESPACIAL', ano_de_producao: 2022, nome_da_pasta: 'FILME ESPACIAL (2022)', projeto_win: PASTAS_DO_ESPACIAL.projeto, output_win: PASTAS_DO_ESPACIAL.saida }),
    reg('recFilmeMagoE2e', { titulo: 'DOUTOR MAGO NO MULTIVERSO', ano_de_producao: 2022, nome_da_pasta: 'DOUTOR MAGO NO MULTIVERSO (2022)', projeto_win: '', output_win: '' }),
  ],
  designers: [
    reg('recDesignerLiaE2e', { designer: 'Lia Moraes', email: LIA, designer_ID: 'membroLia', status: 'ativo' }),
    reg('recDesignerCaioE2e', { designer: 'Caio Prates', email: 'caio.prates@exemplo.com', designer_ID: 'membroCaio', status: 'ativo' }),
  ],
};

// #520: o quadro de fábrica (a PROMeiro): os Filmes num conjunto e as praças noutro, cada um com as suas etapas
// #522: o card ligado a um filme mostra "Título (ano)" no lugar da claquete (também o da sessão: a atração diz quem é)
const TELA_ESPACIAL = 'FILME ESPACIAL (2022)';
const TELA_MAGO = 'DOUTOR MAGO NO MULTIVERSO (2022)';
const coluna = (p, praca, k) => p.locator(`.quadro-coluna[data-alvo="promeiro:${praca === 'FILMES' ? 'filmes' : 'pracas'}/${k}"]`);
const atracoes = (p, praca, k) => coluna(p, praca, k).locator('.prod-card:not(.saindo .prod-card) .prod-leve-atracao').allInnerTexts().then((ts) => ts.map((t) => t.trim()));
const cardDoFilme = (p, texto) => p.locator('.quadro-conjunto[data-conjunto="promeiro:filmes"] .prod-card:not(.saindo .prod-card)', { has: p.locator('.prod-claquete', { hasText: texto }) });
const claquetes = (p, praca, k) =>
  coluna(p, praca, k)
    .locator('.prod-claquete:not(.saindo .prod-claquete)')
    .evaluateAll((es) => es.map((e) => [...e.querySelectorAll('.prod-claquete-texto')].map((t) => [...t.childNodes].filter((n) => !n.classList?.contains('sufixo-versoes')).map((n) => n.textContent).join('')).join('').replace(/\s+/g, ' ').trim()));
const cardDe = (p, texto) => p.locator('.prod-card', { has: p.locator('.prod-claquete', { hasText: texto }) });
const capturar = async (p, nome) => {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  await p.waitForTimeout(400);
  await p.screenshot({ path: join(CAPTURAS, `${nome}.png`), fullPage: true });
};
const semUnha = (p) =>
  p.locator('.prod-card').evaluateAll((es) => es.every((e) => parseFloat(getComputedStyle(e).borderLeftWidth) <= 1 && !/inset/.test(getComputedStyle(e).boxShadow)));

async function abrir(navegador, url, opcoes, email = LIA, hash = '#/designer/producoes') {
  const ctx = await navegador.newContext({ extraHTTPHeaders: { 'cf-access-authenticated-user-email': email }, ...(CAPTURAS ? { deviceScaleFactor: 2 } : {}), ...opcoes });
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(email), url }]);
  await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
  await ctx.route((u) => u.pathname === '/api/eu/tour', (r) => r.fulfill({ json: { ok: true } }));
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(`${url}${hash}`);
  return { ctx, p, erros };
}

/** Confere (com ANTES=1, só anota: as capturas do código de antes). */
const confere = (ok, msg) => {
  if (ANTES) {
    if (!ok) console.log(`[antes] ${msg}`);
    return;
  }
  assert.ok(ok, msg);
};

/** O caminho do card como a tela mostra (os pedaços à vista) e o texto que se copia. */
const caminhoNoCard = async (secao, qual) => {
  const c = secao.locator(`[data-caminho="${qual}"]`);
  if (!(await c.count())) return null;
  return { semPasta: await c.locator('.cdc-sem-pasta').count(), texto: (await c.innerText()).replace(/\s+/g, ' ').trim() };
};

/**
 * #312: o card do filme (o da prévia) e o card da sessão ligado ao filme, na designer (a Lia) e no editor (o Edu): a
 * atração é a da sessão, e o Output e o Projeto são os do filme (o editor não vê o projeto). No computador e no
 * celular, claro e escuro, com as capturas (designer e editor lado a lado no computador claro). E o Hoje da Lia copia a
 * saída do filme no card da sessão.
 */
async function osCaminhosDoFilme(navegador, s) {
  s.db.prepare("INSERT INTO usuarios (email, nome, visto_em, papel, papel_por, papel_em) VALUES (?, 'Edu Lopes', '', 'editor', 'teste', ?) ON CONFLICT (email) DO UPDATE SET papel = 'editor'").run(EDU, new Date().toISOString());
  const TELAS = [
    // alto o bastante para o card do filme (cinco artes) caber inteiro na captura
    ['computador', { viewport: { width: 1440, height: 1300 } }],
    ['celular', devices['iPhone 13']],
  ];
  // [o nome, a claquete, a praça, a atração, o pedaço da pasta que se espera, as pastas, de onde vêm]
  const DO_ESPACIAL = ['FILME ESPACIAL (2022)', PASTAS_DO_ESPACIAL, 'filme'];
  const CARDS_DO_FILME = [
    ['card-do-filme', ESPACIAL, 'FILMES', 'Cinema Especial', ...DO_ESPACIAL],
    ['card-da-sessao', SESSAO_ESPACIAL, 'SP', 'Cinema Especial', ...DO_ESPACIAL],
    // #390: a Sessão da Tarde (acervo próprio) ligada ao filme fica com as pastas dela
    ['card-da-tarde', SESSAO_DA_TARDE, 'SP', 'Sessão da Tarde', 'SESSAO DA TARDE', PASTAS_DA_TARDE, 'atração'],
  ];
  for (const [qual, claquete, praca, daAtracao, pedaco, pastas, de] of CARDS_DO_FILME)
    for (const funcao of ['designer', 'editor'])
      for (const [tela, opcoes] of TELAS)
        for (const tema of esquemasDaRodada()) {
          const nome = `${qual}-${funcao}-${tela}-${tema === 'dark' ? 'escuro' : 'claro'}`;
          const celular = tela === 'celular';
          const { ctx, p, erros } = await abrir(navegador, s.url, { ...opcoes, colorScheme: tema }, funcao === 'designer' ? LIA : EDU);
          const tocar = (l) => (celular ? l.tap() : l.click());
          await p.locator('.prod-card').first().waitFor();
          // o card ligado a um filme mostra o título do filme (#522): o do filme, no conjunto dos Filmes; o da sessão, pela
          // claquete, que já diz a atração (ela não se repete embaixo)
          const doCard = praca === 'FILMES' ? cardDoFilme(p, pedaco.replace(/ \(\d+\)$/, '')) : p.locator('.quadro-conjunto[data-conjunto="promeiro:pracas"] .prod-card:not(.saindo .prod-card)', { has: p.locator('.prod-claquete', { hasText: new RegExp(daAtracao.replace('ã', '[aã]'), 'i') }) });
          const alvo = doCard.locator('.prod-claquete').first();
          await alvo.scrollIntoViewIfNeeded();
          await tocar(alvo);
          const painel = p.getByRole('dialog');
          await painel.locator('.cu-corpo-do-card').waitFor();
          // sem as diárias, e a linha das datas com um calendário só
          confere((await painel.getByText(/diárias?/i).count()) === 0, `${nome}: sem as diárias no card`);
          if (!ANTES) await umCalendarioSoNaLinhaDoPrazo(painel, nome);
          const secao = painel.locator('.cu-secao[data-secao="caminhos"]');
          await secao.waitFor();
          const botao = secao.locator('.cu-rotulo button');
          if ((await botao.getAttribute('aria-expanded')) !== 'true') await tocar(botao);
          await secao.locator('[data-caminho="saida"]').waitFor();
          await secao.scrollIntoViewIfNeeded();
          await p.waitForTimeout(500);
          if (CAPTURAS) {
            mkdirSync(CAPTURAS, { recursive: true });
            const arquivo = join(CAPTURAS, `${ANTES ? 'antes' : 'depois'}-${nome}.png`);
            // no celular, a folha do card na tela (com os caminhos à vista); no computador, o card inteiro
            await (celular ? p.screenshot({ path: arquivo }) : painel.locator('.cu').screenshot({ path: arquivo }));
          }
          const saida = await caminhoNoCard(secao, 'saida');
          const projeto = await caminhoNoCard(secao, 'projeto');
          confere(saida && !saida.semPasta && saida.texto.includes(pedaco), `${nome}: a saída da ${de} (${saida?.texto})`);
          if (funcao === 'designer') confere(projeto && !projeto.semPasta && projeto.texto.includes(pedaco) && !/\.aep/.test(projeto.texto), `${nome}: o projeto da ${de}, a pasta (${projeto?.texto})`);
          else confere(!projeto, `${nome}: o editor não vê o projeto`);
          // a atração é a da sessão; o filme é o vínculo
          const atracao = (await painel.locator(':is(.cu-ficha, .cu-cab-atracao) .pa-valor').first().innerText()).trim();
          confere(atracao === daAtracao, `${nome}: a atração da sessão (${atracao})`);
          // o copiar leva o caminho inteiro
          const copiar = secao.locator('[data-caminho="saida"] button[aria-label^="Copiar"], [data-caminho="saida"] button[data-dica^="Copiar"]').first();
          if (!ANTES && !celular && (await copiar.count())) {
            await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
            await copiar.click();
            assert.equal(await p.evaluate(() => navigator.clipboard.readText()), pastas.saida, `${nome}: o copiar da saída`);
          }
          // #304: ajustada à mão, a saída volta "ao do filme" (e não "ao da atração"), no modo de edição do caminho
          if (!ANTES && funcao === 'designer') {
            const caixa = secao.locator('[data-caminho="saida"]');
            await tocar(caixa.locator('.cdc-editar'));
            const campo = secao.getByRole('combobox', { name: /O caminho: Output/ });
            await campo.fill('\\\\arte-ficticia\\AJUSTE\\TESTE');
            const gravou = () => p.waitForResponse((r) => /caminhos/.test(r.url()) && r.request().method() !== 'GET');
            await Promise.all([gravou(), campo.press('Enter')]);
            await secao.locator('[data-caminho="saida"][data-ajustado]').waitFor();
            await tocar(caixa.locator('.cdc-editar'));
            // #390: na Sessão da Tarde, o "do filme" some: volta "ao da atração"
            const voltar = caixa.getByRole('button', { name: de === 'filme' ? 'voltar ao do filme' : 'voltar ao da atração' });
            await voltar.waitFor();
            const outro = de === 'filme' ? /voltar a[os] da atração/ : /voltar a[os] do filme/;
            confere((await secao.getByRole('button', { name: outro }).count()) === 0, `${nome}: só o "voltar" de onde as pastas vêm (${de})`);
            if (CAPTURAS) await (celular ? p.screenshot({ path: join(CAPTURAS, `depois-${nome}-voltar.png`) }) : painel.locator('.cu').screenshot({ path: join(CAPTURAS, `depois-${nome}-voltar.png`) }));
            // a volta gravada antes de fechar (a próxima tela abre o mesmo card)
            await Promise.all([gravou(), tocar(voltar)]);
            await secao.locator('[data-caminho="saida"]:not([data-ajustado])').waitFor();
            const devolta = await caminhoNoCard(secao, 'saida');
            confere(devolta?.texto.includes(pedaco), `${nome}: de volta à saída da ${de} (${devolta?.texto})`);
          }
          confere(await semUnha(p), `${nome}: nada de unha`);
          confere(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${nome}: sem rolar para o lado`);
          assert.deepEqual(erros, []);
          await ctx.close();
        }
  // o Hoje da Lia: nas Demandas (#561), o copiar da saída mora no card aberto; o da sessão traz a saída do filme (no
  // celular, o caminho vem encurtado no começo: confere o fim)
  const fimDaPasta = (c) => c.split('\\').pop();
  for (const [tela, opcoes] of TELAS) {
    const { ctx, p, erros } = await abrir(navegador, s.url, { ...opcoes, colorScheme: 'light' }, LIA, '#/');
    const cards = p.locator('[data-bloco="meus"] .prod-card');
    await cards.first().waitFor();
    await p.waitForTimeout(800);
    const saidas = [];
    for (let i = 0; i < (await cards.count()); i++) {
      await cards.nth(i).locator('.prod-claquete').click();
      const dialogo = p.locator('[role="dialog"]');
      await dialogo.locator('[data-caminho="saida"]').first().waitFor();
      saidas.push((await caminhoNoCard(dialogo, 'saida'))?.texto ?? '');
      await p.keyboard.press('Escape');
      await dialogo.waitFor({ state: 'detached' });
    }
    confere(saidas.some((t) => t.endsWith(fimDaPasta(PASTAS_DO_ESPACIAL.saida))), `hoje-${tela}: a saída do filme no card da sessão, aberto das Demandas (${saidas})`);
    // #390: o card da Sessão da Tarde traz a saída dela, não a do filme
    confere(saidas.some((t) => t.endsWith(fimDaPasta(PASTAS_DA_TARDE.saida))), `hoje-${tela}: a saída da Sessão da Tarde (${saidas})`);
    if (CAPTURAS) await p.screenshot({ path: join(CAPTURAS, `${ANTES ? 'antes' : 'depois'}-hoje-designer-${tela}-claro.png`), fullPage: tela !== 'celular' });
    assert.deepEqual(erros, []);
    await ctx.close();
  }
  console.log('ok: #312, #390: os caminhos do filme no card do filme e no card da sessão de acervo do filme, os da atração na Sessão da Tarde (designer e editor), a atração da sessão, e a saída no card aberto das Demandas do Hoje');
}
async function principal() {
  const { TEABLE_FALSO, teableFalso } = await import(join(RAIZ, 'tests', 'fixtures', 'teable-falso.mjs'));
  const { comTabelas } = await import(join(RAIZ, 'servidor', 'tabelas-do-teable.mjs'));
  const { criarCadastros } = await import(join(RAIZ, 'servidor', 'cadastros.mjs'));
  const teable = teableFalso({ ARTE_producao: 'arte_e2e', exibicoes: 'exibicoes_e2e', filmes: 'filmes_e2e', designers: 'designers_e2e', atracoes: 'atracoes_e2e' }, { registros: REGISTROS });
  const PG = { TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso' };
  // o Trello de mentira: a lista dos filmes e os cards pelo id; as escritas mudam os cards e ficam anotadas
  const escritas = [];
  const buscar = async (u, init = {}) => {
    const metodo = init.method ?? 'GET';
    const url = new URL(u);
    const caminho = url.pathname.replace(/^\/1/, '');
    const doId = (id) => CARDS.find((c) => c.id === id);
    if (metodo === 'GET' && caminho === '/lists/listaFilmes/cards') return Response.json(structuredClone(CARDS.filter((c) => c.idList === 'listaFilmes' && !c.closed)));
    if (metodo === 'GET' && caminho === '/batch') return Response.json(url.searchParams.get('urls').split(',').map((x) => ({ 200: structuredClone(doId(/\/cards\/([0-9a-f]{24})/.exec(x)?.[1])) })));
    const doCheck = /^\/cards\/([^/]+)\/checklists$/.exec(caminho);
    if (doCheck && metodo === 'GET') return Response.json(doId(doCheck[1])?.checklists ?? []);
    // #297: abrir o card lê o card com o checklist numa leitura só (e vê se ele ainda está no Trello)
    if (metodo === 'GET' && /^\/cards\/[0-9a-f]{24}$/.test(caminho)) return Response.json(structuredClone(doId(caminho.slice(7)) ?? {}));
    if (metodo === 'GET') throw new Error(`o teste não sai para a rede: ${u}`);
    escritas.push(`${metodo} ${caminho}`);
    const membro = /^\/cards\/([^/]+)\/idMembers$/.exec(caminho);
    if (membro && metodo === 'POST') doId(membro[1]).members.push({ id: url.searchParams.get('value'), fullName: '' });
    return Response.json({});
  };
  const env = { ...PG, ...comTabelas({ ARTE_producao: 'arte_e2e', exibicoes: 'exibicoes_e2e', filmes: 'filmes_e2e', atracoes: 'atracoes_e2e' }), TRELLO_KEY: 'chave-falsa', TRELLO_TOKEN: 'token-falso', TRELLO_LISTA_FILMES: 'listaFilmes', TRELLO_CAMPO_PRACA: 'campoPraca', TRELLO_PRACAS: 'SP=opcaoSP,RJ=opcaoRJ', TRELLO_LISTA_SP: 'entradaSP', TRELLO_SAIDA_SP: 'saidaSP' };
  const s = await subir({ agendar: () => ({ unref() {} }), teable, pg: teable.abrirPg, trello: { env, consultar: teable.consultar, buscar }, cadastros: (e) => criarCadastros(e, { buscar: teable }), env: { CADASTRO_ADMINS: CHEFE, ...TEABLE_FALSO, ...PG, TRELLO_PRACAS: env.TRELLO_PRACAS, TRELLO_LISTA_SP: 'entradaSP', TRELLO_SAIDA_SP: 'saidaSP' } });
  await s.app.pessoasProntas;
  await s.app.cardsDeFilmeProntos;
  const lidos = await s.app.lerOsCardsDeFilme();
  assert.ok(lidos, 'os cards de filme foram lidos');
  await fetch(`${s.api}/eu/preferencias`, { method: 'PUT', headers: { 'cf-access-authenticated-user-email': LIA, 'content-type': 'application/json' }, body: JSON.stringify({ 'producoes.recolhidos': [], 'producoes.ordem': [], 'producoes.filtros': { semDesigner: false, meus: false } }) });
  const navegador = await chromium.launch();
  try {
    for (const tema of esquemasDaRodada()) {
      const nome = tema === 'dark' ? 'escuro' : 'claro';
      const { ctx, p, erros } = await abrir(navegador, s.url, { viewport: { width: 1920, height: 1000 }, colorScheme: tema });
      // #282: os cards de filme no bloco dos Filmes (a praça sem opção no Trello), com ou sem designer
      await coluna(p, 'FILMES', 'produzindo').waitFor();
      await cardDoFilme(p, 'FILME ESPACIAL').waitFor();
      // o card de filme com designer em produção: nos Filmes, em Produzindo, uma vez só (não na praça do campo)
      assert.deepEqual((await claquetes(p, 'FILMES', 'produzindo')).map((t) => t.toUpperCase()), [TELA_ESPACIAL]);
      // na praça SP, só o card da sessão (o do IBMS, #312), não o card de filme; a claquete já diz a atração
      assert.deepEqual((await claquetes(p, 'SP', 'produzindo')).map((t) => t.toUpperCase().replace(/ \d.*/, '').replace('Ã', 'A')).sort(), ['CINEMA ESPECIAL', 'SESSAO DA TARDE']);
      assert.deepEqual(await atracoes(p, 'SP', 'produzindo'), []);
      assert.equal(await cardDoFilme(p, 'FILME ESPACIAL').count(), 1);
      // #402: o designer na bolinha (o nome inteiro na dica)
      assert.equal(await cardDoFilme(p, 'FILME ESPACIAL').locator('.prod-bolinhas .cu-bolinha').getAttribute('aria-label'), 'Caio Prates');
      // o legado sem designer: também nos Filmes, na Entrada
      assert.deepEqual((await claquetes(p, 'FILMES', 'entrada')).map((t) => t.toUpperCase()), [TELA_MAGO]);
      // o separador e o IGNORAR não aparecem
      assert.equal(await cardDe(p, 'SUPERCINE').count(), 0);
      assert.equal(await p.locator('.prod-claquete').evaluateAll((es) => es.filter((e) => e.textContent.trim() === 'CINEMA ESPECIAL').length), 0);
      assert.ok(await semUnha(p), 'nada de unha');
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'sem rolar para o lado');
      await capturar(p, `01-cards-de-filme-${nome}`);
      assert.deepEqual(erros, []);
      await ctx.close();
    }

    // a Lia pega o filme sem designer: entra no card do Trello, e o card fica nos Filmes (#282: o Produzir não o leva
    // para a praça), em Produzindo
    {
      const { ctx, p, erros } = await abrir(navegador, s.url, { viewport: { width: 1920, height: 1000 }, colorScheme: 'light' });
      await coluna(p, 'FILMES', 'produzindo').waitFor();
      await cardDoFilme(p, 'FILME ESPACIAL').waitFor();
      // #402: no computador, o "+" do card pega (o "Produzir" saiu)
      await cardDoFilme(p, 'DOUTOR MAGO').getByRole('button', { name: /^Pegar/ }).click();
      await coluna(p, 'FILMES', 'produzindo').locator('.prod-claquete', { hasText: 'DOUTOR MAGO' }).waitFor();
      assert.ok(escritas.includes(`POST /cards/${idDoCard(3)}/idMembers`), 'a Lia entrou no card do Trello');
      // a próxima leitura do Trello não desfaz
      await s.app.lerOsCardsDeFilme();
      await p.reload();
      await coluna(p, 'FILMES', 'produzindo').waitFor();
      await coluna(p, 'FILMES', 'produzindo').locator('.prod-claquete', { hasText: 'DOUTOR MAGO' }).waitFor();
      assert.ok(await cardDoFilme(p, 'DOUTOR MAGO').locator('.prod-sair[data-dica^="Lia Moraes (você)"]').count(), 'a bolinha da Lia no card (a sua, a que sai do card)');
      await capturar(p, '02-cards-de-filme-pegou');
      assert.deepEqual(erros, []);
      await ctx.close();
    }

    // no celular
    {
      const { ctx, p, erros } = await abrir(navegador, s.url, { ...devices['iPhone 13'], colorScheme: 'dark' });
      await cardDoFilme(p, 'FILME ESPACIAL').waitFor();
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'no celular, sem rolar para o lado');
      await capturar(p, '03-cards-de-filme-celular');
      assert.deepEqual(erros, []);
      await ctx.close();
    }
    await osCaminhosDoFilme(navegador, s);
    console.log('ok: #239, #282: os cards de filme do Trello nas Produções (todos no bloco dos Filmes, com ou sem designer, o separador e o IGNORAR de fora, o "Produzir" espelhado no card), claro e escuro, no computador e no celular');
  } finally {
    await navegador.close();
    await s.descer();
  }
}

module.exports = { cardsDeFilme: principal };
