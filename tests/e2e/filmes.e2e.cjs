// Ponta a ponta da aba Filmes no computador e no celular (#169), rodado à parte do vitest: `npm run e2e:filmes-agenda`.
//
// Sobe o servidor e o Vite como o e2e do tour (banco temporário, dados fictícios), com o Postgres do Teable falso: nada
// sai para a rede. Confere a área de soltar a prévia no padrão da fila (o convite que se escreve sozinho, o risco à mão,
// a camada "Pode soltar" ao arrastar um arquivo pela janela, sem a camada dos roteiros), a agenda de filmes com os
// pôsteres (a cascata, o hover da agenda, a semana por data com as setas e o "voltar para hoje", #182, a busca na lupa,
// por sessão, a escolha lembrada depois de recarregar), o filme sem
// pôster e o de pôster quebrado (a capa com o título, nunca a imagem quebrada), o card aberto no centro que cresce do
// pôster (as exibições, a Produção ligada, o "Copiar caminho") e o movimento reduzido. No celular, a página não rola
// para o lado e os alvos têm 44px. O lambe-lambe (#184, #208): a sombra pela forma rasgada, a fita fina e inteira, o
// rasgo, o amassado variando entre os cartazes, o hover sem a fita, a parede por sessão e a colagem; o título "Agenda".
// Editar o filme pela ficha (#216): o título ali mesmo, o Editar com o ano, o título original, o pôster colado e o
// arrastado (o "Pode soltar" da ficha, sem o da prévia), a troca do filme da exibição pela busca no cadastro, o
// desfazer de cada um e o histórico, no computador e no celular; as escritas vão ao Teable falso.
// Com CAPTURAS=<pasta>, guarda as telas nos temas claro e escuro, um vídeo curto e o vídeo da colagem.
//
// Precisa do Playwright com o Chromium. Instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:filmes-agenda
const assert = require('node:assert/strict');
const { mkdtempSync, mkdirSync, renameSync, readdirSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const zlib = require('node:zlib');
const { subir } = require('./tour.e2e.cjs');
const { letraAMao, textosInclinados, checksVerdes, lugarDaLupa, gestoDeLado, gestoVertical, centroDe, dedoDeLado } = require('./coerencia.cjs');

let chromium, devices;
try {
  ({ chromium, devices } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:filmes-agenda');
  process.exit(2);
}

const RAIZ = join(__dirname, '..', '..');
const LIA = 'lia.moraes@exemplo.com';
const CAPTURAS = process.env.CAPTURAS || '';
const PG = { TEABLE_PG_URL: 'postgres://teste', TEABLE_PG_ESQUEMA: 'bse_teste', TEABLE_URL: 'http://teable-falso', TEABLE_TOKEN: 'token-falso' };
const NO_POSTGRES = { filmes: 'filmes_teste', exibicoes: 'exibicoes_teste' };
const ENV = { N8N_FILMES_LER: 'http://n8n.falso/webhook/ler-pagina', FILMES_INTERVALO_MS: '0', ...PG };

/** O dia de Brasília daqui a `n` dias (AAAA-MM-DD). */
const dia = (n) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date(Date.now() + n * 86_400_000));
const quando = (n, hora = '00:00') => new Date(`${dia(n)}T${hora}:00-03:00`).toISOString();

/** O cadastro de filmes fictício: o Farol e o Gelo com pôster guardado, a Noite sem pôster, o Vidro com o pôster do
    Teable que não vem (a capa com o título, nunca a imagem quebrada). */
const filme = (id, titulo, ano, poster = null) => ({
  __id: id,
  titulo,
  ano_de_producao: ano,
  nome_da_pasta: titulo.toUpperCase(),
  projeto_win: `P:\\FILMES\\${titulo.toUpperCase()}`,
  projeto_mac: `/Volumes/P/FILMES/${titulo.toUpperCase()}`,
  output_win: `O:\\OUTPUT\\${titulo.toUpperCase()}`,
  output_mac: `/Volumes/O/OUTPUT/${titulo.toUpperCase()}`,
  poster,
});
const FILMES = [
  filme('recFarolFic1', 'Viagem ao Farol', 2021),
  filme('recGeloFic01', 'Corrida no Gelo', 2019),
  filme('recNoiteFic1', 'Noite Antiga', null),
  filme('recVidroFic1', 'A Casa de Vidro', 2016, [{ name: 'vidro.jpg', token: 'x' }]),
  filme('recPonteFic1', 'Ponte Sobre o Rio', 2022),
  filme('recSalaFic01', 'A Sala Escura', 2018),
];
const sessao = (title) => ({ id: `recSes${title.replace(/\W/g, '').slice(0, 8)}`, title });
const exibicao = (id, filmeId, n, s, o = {}) => ({ __id: id, filme: { id: filmeId, title: filmeId }, data_de_exibicao: quando(n, o.hora), sessao: sessao(s), inedito: !!o.inedito, link: o.link ?? '', card_ID: o.card ?? '', labels: null });
const EXIBICOES = [
  exibicao('recEx01', 'recFarolFic1', 0, 'Sessão da Tarde', { card: 'cardFicFarol1', link: 'https://trello.com/c/cardFicFarol1' }),
  exibicao('recEx02', 'recFarolFic1', 6, 'Corujão', { hora: '01:40' }),
  exibicao('recEx03', 'recGeloFic01', 0, 'Tela Quente', { inedito: true, hora: '22:30' }),
  exibicao('recEx04', 'recNoiteFic1', 1, 'Corujão', { hora: '02:10' }),
  exibicao('recEx05', 'recVidroFic1', 2, 'Temperatura Máxima'),
  exibicao('recEx06', 'recPonteFic1', 2, 'Sessão da Tarde', { inedito: true }),
  exibicao('recEx07', 'recSalaFic01', 3, 'Supercine'),
  exibicao('recEx08', 'recGeloFic01', 4, 'Sessão da Tarde'),
  exibicao('recEx09', 'recSalaFic01', -1, 'Corujão'),
];
// o Corrida no Gelo tem o título original no cadastro (a coluna, quando o cadastro tem, #216)
FILMES[1].titulo_original = 'Ice Race';
/** As linhas como registros do Teable falso: a ficha (#216) escreve nelas pela API, e o Postgres de mentira lê delas. */
const REGISTROS = { filmes: FILMES.map(({ __id, ...fields }) => ({ id: __id, fields })), exibicoes: EXIBICOES.map(({ __id, ...fields }) => ({ id: __id, fields })) };
const doTeable = (tabela, id) => REGISTROS[tabela].find((r) => r.id === id).fields;

/** Um PNG de pôster fictício: um degradê vertical de uma cor, com uma faixa clara (a "cara" de pôster). */
function png(w, h, [r, g, b]) {
  const pedaco = (tipo, dados) => {
    const tam = Buffer.alloc(4);
    tam.writeUInt32BE(dados.length);
    const corpo = Buffer.concat([Buffer.from(tipo), dados]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(zlib.crc32(corpo));
    return Buffer.concat([tam, corpo, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr.set([8, 2, 0, 0, 0], 8);
  const linhas = Array.from({ length: h }, (_, y) => {
    const k = 0.55 + 0.45 * (1 - y / h);
    const faixa = y > h * 0.62 && y < h * 0.7;
    const px = faixa ? [235, 230, 220] : [r * k, g * k, b * k].map(Math.round);
    return Buffer.concat([Buffer.from([0]), Buffer.from(Array.from({ length: w }, () => px).flat())]);
  });
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), pedaco('IHDR', ihdr), pedaco('IDAT', zlib.deflateSync(Buffer.concat(linhas))), pedaco('IEND', Buffer.alloc(0))]);
}
const POSTERES = { recFarolFic1: [32, 92, 150], recGeloFic01: [176, 52, 40], recPonteFic1: [60, 120, 70], recSalaFic01: [120, 70, 140] };

async function capturar(p, nome) {
  if (!CAPTURAS) return;
  for (const [tema, esquema] of [['claro', 'light'], ['escuro', 'dark']]) {
    await p.emulateMedia({ colorScheme: esquema });
    await p.waitForTimeout(300);
    await p.screenshot({ path: join(CAPTURAS, `${nome}-${tema}.png`) });
  }
  await p.emulateMedia({ colorScheme: 'light' });
}

/** A fita inteira: nenhuma é cortada pela caixa que rola (ou que corta) em volta do cartaz. */
async function fitasInteiras(p, onde) {
  // depois da colagem: no meio dela, o alto do cartaz ainda vem caído para frente (rotateX em perspectiva) e passa da
  // caixa que rola; qual cartaz leva a fita e em que posição muda com a semana, e o e2e não depende do dia
  await p.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.target?.closest?.('.lambe')).map((a) => a.finished.catch(() => null))));
  const cortadas = await p.evaluate(() =>
    [...document.querySelectorAll('.lambe .fita')].flatMap((f) => {
      const r = f.getBoundingClientRect();
      for (let e = f.parentElement.parentElement; e && e !== document.body; e = e.parentElement) {
        const c = getComputedStyle(e);
        if (c.overflowX === 'visible' && c.overflowY === 'visible') continue;
        const q = e.getBoundingClientRect();
        // só conta a fita à vista na rolagem de lado (a que ficou fora, além da borda, aparece quando rola)
        if (r.right < q.left || r.left > q.right) return [];
        return r.top < q.top - 0.5 || (r.left < q.left - 0.5 && e.scrollLeft === 0) ? [f.closest('.lambe').getAttribute('aria-label')] : [];
      }
      return [];
    }),
  );
  assert.deepEqual(cortadas, [], `${onde}: a fita inteira, sem corte no topo`);
}

async function semRolagemDeLado(p, onde) {
  const [largura, conteudo] = await p.evaluate(() => [innerWidth, document.documentElement.scrollWidth]);
  assert.ok(conteudo <= largura, `${onde}: a página rola para o lado (${conteudo} > ${largura})`);
}

/** Os alvos de toque da agenda e do card aberto, à vista, têm pelo menos 44px. */
async function alvosDe44(p, onde, seletor) {
  const pequenos = await p.evaluate(
    (s) =>
      [...document.querySelectorAll(s)]
        .map((b) => ({ r: b.getBoundingClientRect(), t: (b.getAttribute('aria-label') || b.textContent || '').trim().slice(0, 40) }))
        .filter(({ r }) => r.width > 0 && r.bottom > 0 && r.top < innerHeight && (r.width < 44 || r.height < 44))
        .map(({ r, t }) => `${t} (${Math.round(r.width)}×${Math.round(r.height)})`),
    seletor,
  );
  assert.deepEqual(pequenos, [], `${onde}: alvos menores que 44px`);
}

/** Nenhuma imagem quebrada na página: toda <img> à vista carregou, e o pôster que não veio virou a capa com o título. */
async function semImagemQuebrada(p, onde) {
  await p.waitForFunction(() => [...document.querySelectorAll('.agenda-filmes img, .card-aberto img')].every((i) => i.complete), null, { timeout: 10000 });
  const quebradas = await p.evaluate(() => [...document.querySelectorAll('.agenda-filmes img, .card-aberto img')].filter((i) => !i.naturalWidth).length);
  assert.equal(quebradas, 0, `${onde}: imagem quebrada`);
}

/** Arrasta um arquivo pela janela (o dragenter do sistema), sem soltar. */
const arrastarArquivo = (p, tipo) =>
  p.evaluate((t) => {
    const dt = new DataTransfer();
    dt.items.add(new File(['%PDF-1.4'], 'previa.pdf', { type: 'application/pdf' }));
    window.dispatchEvent(new DragEvent(t, { dataTransfer: dt, bubbles: true }));
  }, tipo);

async function noComputador(navegador, s, video) {
  const ctx = await navegador.newContext({
    viewport: { width: 1440, height: 900 },
    extraHTTPHeaders: { 'cf-access-authenticated-user-email': LIA },
    permissions: ['clipboard-read', 'clipboard-write'],
    ...(video ? { recordVideo: { dir: video, size: { width: 1440, height: 900 } } } : {}),
  });
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(`${s.url}#/filmes`);

  // a área de soltar no padrão da fila: o ícone, o título que se escreve, o risco à mão e o "escolher o arquivo"
  const zona = p.locator('.convite-previa');
  await zona.waitFor({ timeout: 30000 });
  assert.equal(await zona.getAttribute('data-soltar-aqui'), '', 'a área de soltar é dela: o soltar da janela (roteiros) fica de fora');
  await zona.locator('.formatos-riscados svg path').waitFor();
  await p.getByRole('button', { name: 'escolher o arquivo' }).waitFor();
  assert.equal(await zona.evaluate((z) => getComputedStyle(z).borderTopStyle), 'dashed', 'a borda tracejada da fila');

  // a agenda chega em cascata, os cartazes sendo colados (#184): o primeiro começa antes dos de depois
  await p.locator('.poster-filme').first().waitFor({ timeout: 15000 });
  const atrasos = await p.locator('.filmes-dias .poster-filme .lambe').evaluateAll((ls) => ls.map((l) => parseFloat(getComputedStyle(l).animationDelay)));
  assert.ok(atrasos.length >= 6, `os pôsteres de hoje em diante (${atrasos.length})`);
  assert.ok(atrasos[0] < atrasos[atrasos.length - 1], 'os pôsteres chegam em cascata');
  // por data (#182): a semana da Agenda, sete colunas a partir de ontem; ontem, com o que passou esmaecido; hoje
  // em destaque (#264: sem o círculo à caneta), com o que passa hoje em destaque
  const colunas = p.locator('.filmes-dias .coluna');
  assert.equal(await colunas.count(), 7, 'a semana: sete dias, de ontem a daqui a 5 dias');
  assert.match(await colunas.nth(0).textContent(), /ontem/);
  assert.match(await colunas.nth(1).textContent(), /hoje/);
  await colunas.nth(1).locator('.dia-rel', { hasText: 'hoje' }).waitFor();
  assert.equal(await colunas.nth(1).locator('.dia-num svg').count(), 0, '#264: o hoje sem o círculo à caneta');
  assert.equal(await colunas.nth(0).getAttribute('class').then((c) => c.includes('passou')), true, 'ontem já passou');
  const passou = colunas.nth(0).locator('.poster-filme', { hasText: 'A Sala Escura' });
  assert.equal(await passou.getAttribute('data-quando'), 'passou');
  assert.ok(Number(await passou.locator('.papel img').evaluate((c) => getComputedStyle(c).opacity)) < 0.8, 'o que passou fica esmaecido');
  assert.equal(await colunas.nth(1).locator('.poster-filme.hoje').count(), 2, 'o que passa hoje, em destaque');
  // o topo da agenda: o período e o resumo que contam, sem o "voltar para hoje" na semana de agora
  assert.match(await p.locator('.agenda-filmes .semana-nav b').textContent(), /\d+.*–.*\d+/);
  assert.match(await p.locator('.agenda-filmes .secao-trello-conta').textContent(), /8 exibições · 2 inéditas/);
  assert.equal(await p.locator('.agenda-filmes .voltar-hoje').count(), 0);
  // o Vidro (pôster do Teable que não vem) e a Noite (sem pôster): a capa com o título, nunca a imagem quebrada
  await p.waitForTimeout(1500);
  await semImagemQuebrada(p, 'computador');
  assert.match(await p.locator('.poster-filme', { hasText: 'A Casa de Vidro' }).locator('.capa-sem-poster').textContent(), /A Casa de Vidro/);
  assert.match(await p.locator('.poster-filme', { hasText: 'Noite Antiga' }).locator('.capa-sem-poster').textContent(), /Noite Antiga/);
  assert.equal(await p.locator('.poster-filme', { hasText: 'Corrida no Gelo' }).first().locator('img.carregou').count(), 1, 'o pôster guardado carrega');
  assert.equal(await p.locator('.poster-filme', { hasText: 'Corrida no Gelo' }).first().locator('.selo').count(), 1, 'o selo de inédito');
  await capturar(p, 'filmes-01-computador');

  // a troca de semana (as setas), como a Agenda: a semana que sai some, a nova chega e os números contam; o
  // "voltar para hoje" abre a vaga e traz de volta
  await p.getByRole('button', { name: 'Próxima semana' }).click();
  await p.locator('.filmes-dias .poster-filme', { hasText: 'Viagem ao Farol' }).waitFor();
  await p.waitForTimeout(900);
  assert.equal(await colunas.count(), 7);
  assert.equal(await p.locator('.filmes-dias .coluna.hoje').count(), 0, 'outra semana, sem o hoje');
  assert.match(await colunas.nth(0).textContent(), /Viagem ao Farol/);
  assert.match(await p.locator('.agenda-filmes .secao-trello-conta').textContent(), /1 exibição/);
  await capturar(p, 'filmes-01b-proxima-semana');
  await p.getByRole('button', { name: 'voltar para hoje' }).click();
  await p.locator('.filmes-dias .coluna.hoje').waitFor();
  await p.waitForTimeout(900);
  assert.match(await colunas.nth(1).textContent(), /hoje/);

  // a busca (#182): a lupa acha pelo sessão, sem acento, em outras semanas também, e mostra como a busca de Produções
  // a coerência entre as telas (#171): a lupa no lugar de todas e nenhum check verde de estado
  {
    const lugar = await lugarDaLupa(p);
    assert.ok(lugar.ok, `a agenda de filmes: a lupa na barra do topo, à esquerda do perfil (${JSON.stringify(lugar)})`);
    assert.deepEqual(await checksVerdes(p), [], 'a agenda de filmes: nenhum check verde de estado');
    assert.deepEqual([...(await letraAMao(p)), ...(await textosInclinados(p))], [], 'a agenda de filmes: nenhum check verde de estado · sem letra à mão nem texto torto (#262)');
  }
  await p.locator('.lupa-do-topo .busca.lupa').click();
  await p.keyboard.type('corujao');
  const achados = p.locator('.filmes-busca .prod-achado');
  await achados.first().waitFor();
  await p.waitForTimeout(700);
  assert.match(await p.locator('.filmes-busca h2').textContent(), /3 exibições com.*corujao/);
  assert.deepEqual(await achados.evaluateAll((ls) => ls.map((l) => l.getAttribute('data-quando'))), ['passou', 'vai-passar', 'vai-passar']);
  assert.match(await achados.nth(2).textContent(), /Viagem ao Farol.*2021.*Corujão.*01:40.*vai passar/);
  assert.equal(await p.locator('.agenda-filmes-corpo').isHidden(), true, 'os achados no lugar da agenda');
  await capturar(p, 'filmes-01c-busca');
  // pelo título e pelo ano, sem caixa nem acento
  await p.locator('.lupa-do-topo .busca input').fill('GELO 2019');
  await p.waitForTimeout(500);
  assert.equal(await achados.count(), 2);
  // um clique abre o card do filme
  await achados.first().locator('button').click();
  await p.locator('.card-aberto[role=dialog] #ficha-filme-titulo', { hasText: 'Corrida no Gelo' }).waitFor();
  await p.keyboard.press('Escape');
  await p.locator('.card-aberto[role=dialog]').waitFor({ state: 'detached' });
  // o Esc no campo limpa e a agenda volta
  await p.locator('.lupa-do-topo .busca input').focus();
  await p.keyboard.press('Escape');
  await p.locator('.filmes-busca').waitFor({ state: 'detached' });
  assert.equal(await p.locator('.agenda-filmes-corpo').isVisible(), true);
  await p.waitForTimeout(500);

  // o título é só "Agenda", igual à agenda da Fila (#208)
  assert.equal(await p.getByRole('region', { name: 'Agenda', exact: true }).locator('h2').textContent(), 'Agenda');

  // o lambe-lambe (#184, #208), por data: o fundo da Agenda (sem a parede), o cartaz rasgado e sem dobra, sem a tarja
  // da data (a coluna já diz o dia), a sombra fraca embaixo pela forma rasgada, a fita fina, sem sombra e inteira, e o
  // amassado variando de um cartaz para o outro
  const lambe = await p.evaluate(() => {
    const corpo = document.querySelector('.agenda-filmes-corpo');
    const cartazes = [...document.querySelectorAll('.filmes-dias .lambe')];
    const cartaz = document.querySelector('.filmes-dias .coluna.hoje .lambe');
    const fitas = [...document.querySelectorAll('.lambe .fita')];
    return {
      semParede: !corpo.classList.contains('muro') && getComputedStyle(corpo).backgroundImage === 'none',
      colunaDaAgenda: getComputedStyle(cartaz.closest('.coluna-corpo')).backgroundColor !== 'rgba(0, 0, 0, 0)',
      rasgo: getComputedStyle(cartaz.querySelector('.papel')).clipPath,
      tarjas: document.querySelectorAll('.filmes-dias .tarja').length,
      sombra: getComputedStyle(cartaz.querySelector('.silhueta')).filter,
      caixas: cartazes.flatMap((c) => [c, c.querySelector('.silhueta'), c.querySelector('.papel')]).filter((e) => getComputedStyle(e).boxShadow !== 'none').length,
      linhaEmbaixo: getComputedStyle(cartaz, '::after').content,
      fitas: fitas.length,
      fitaAlta: Math.max(...fitas.map((f) => f.offsetHeight)),
      sombraNaFita: fitas.some((f) => getComputedStyle(f).boxShadow !== 'none' || getComputedStyle(f).filter !== 'none'),
      amassados: new Set(cartazes.map((c) => { const a = getComputedStyle(c.querySelector('.amassado')); return `${a.transform}|${a.backgroundPosition}`; })).size,
      cartazes: cartazes.length,
      restos: document.querySelectorAll('.resto, .orelha, .cola').length,
      letra: document.fonts.check('18px "Bebas Neue"'),
    };
  });
  assert.ok(lambe.semParede && lambe.colunaDaAgenda, 'por data, o fundo da Agenda, sem a parede');
  // o rasgo se vê: um serrilhado e umas mordidas de até 4,5px, só na borda
  const fundos = [...lambe.rasgo.matchAll(/([\d.]+)px/g)].map((m) => Number(m[1]));
  assert.ok(lambe.rasgo.startsWith('polygon(') && Math.max(...fundos) >= 2 && Math.max(...fundos) <= 4.5, `o papel rasgado, e que se vê (${Math.max(...fundos)}px)`);
  assert.equal(lambe.tarjas, 0, 'por data, sem a tarja da data em cima do pôster');
  // a sombra pela forma: um drop-shadow na silhueta (que segue o clip-path rasgado), fraco e só embaixo; nenhum box-shadow
  const sombras = [...lambe.sombra.matchAll(/drop-shadow\((?:rgba?\([^)]*\) )?(-?[\d.]+)px (-?[\d.]+)px (-?[\d.]+)px/g)].map((m) => m.slice(1).map(Number));
  assert.ok(sombras.some(([x, y, d]) => x === 0 && y > 0 && y <= 3 && d > 0 && d <= 3), `a sombra fraca, só embaixo, pela forma (${lambe.sombra})`);
  assert.equal(lambe.caixas, 0, 'nenhuma sombra retangular (box-shadow) no cartaz');
  assert.ok(['none', 'normal'].includes(lambe.linhaEmbaixo), 'sem a linha retangular embaixo');
  assert.ok(lambe.fitas > 0 && !lambe.sombraNaFita && lambe.fitaAlta <= 13, `a fita, fina e sem sombra (${lambe.fitaAlta}px)`);
  assert.equal(lambe.amassados, lambe.cartazes, 'o amassado varia de um cartaz para o outro');
  assert.equal(lambe.restos, 0, 'sem dobra, sem restos de cartaz e sem o reflexo da cola');
  assert.ok(lambe.letra, 'a letra do lambe (Bebas Neue) carregou');
  await fitasInteiras(p, 'por data');
  // nenhum pôster escondido: cada cartaz à vista na semana tem o centro dele por cima de tudo
  const escondidos = await p.evaluate(() =>
    [...document.querySelectorAll('.filmes-dias .lambe')]
      .filter((l) => {
        const r = l.getBoundingClientRect();
        if (r.bottom < 0 || r.top > innerHeight) return false;
        const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return !l.contains(e);
      })
      .map((l) => l.getAttribute('aria-label')),
  );
  assert.deepEqual(escondidos, [], 'nenhum pôster escondido');

  // o hover: a silhueta do papel acende (a fita fica de fora dela), o cartaz endireita as bordas e estica, sem o amassado
  const card = p.locator('.poster-filme', { hasText: 'Ponte Sobre o Rio' });
  const estado = () =>
    card.locator('.lambe').evaluate((c) => ({
      borda: getComputedStyle(c.querySelector('.silhueta')).filter,
      rasgo: Math.max(...[...getComputedStyle(c.querySelector('.papel')).clipPath.matchAll(/([\d.]+)px/g)].map((m) => Number(m[1]))),
      amassado: Number(getComputedStyle(c.querySelector('.amassado')).opacity),
      giro: new DOMMatrix(getComputedStyle(c).transform).b,
    }));
  await p.mouse.move(5, 5);
  await p.waitForTimeout(300);
  const antes = await estado();
  await card.hover();
  await p.waitForTimeout(500);
  const durante = await estado();
  assert.notEqual(durante.borda, antes.borda, 'o hover acende a borda do cartaz');
  assert.equal(await p.locator('.lambe .silhueta .fita').count(), 0, 'o destaque do hover não inclui a fita');
  assert.ok(antes.rasgo > 0 && durante.rasgo === 0, 'no hover, as bordas endireitam');
  assert.ok(antes.amassado > 0 && durante.amassado === 0, 'no hover, sem o amassado');
  assert.ok(Math.abs(durante.giro) < 0.001, 'no hover, o cartaz fica reto');

  // arrastar um arquivo pela janela: a camada "Pode soltar" da fila, para a prévia (e não a dos roteiros)
  await arrastarArquivo(p, 'dragenter');
  await p.locator('.soltar.da-previa').waitFor({ timeout: 3000 });
  assert.equal(await p.locator('.soltar:not(.da-previa)').count(), 0, 'a camada dos roteiros fica de fora');
  assert.match(await p.locator('.soltar.da-previa').textContent(), /Pode soltar.*PDF da prévia/);
  await p.waitForTimeout(700);
  await capturar(p, 'filmes-02-arrastando');
  await arrastarArquivo(p, 'dragleave');
  await p.locator('.soltar.da-previa').waitFor({ state: 'detached', timeout: 3000 });

  // por sessão: uma faixa por sessão; a escolha fica lembrada (no servidor, por pessoa)
  await p.getByRole('tab', { name: 'por sessão' }).click();
  await p.locator('.faixa-sessao').first().waitFor();
  const faixas = await p.locator('.faixa-sessao h3').evaluateAll((hs) => hs.map((h) => h.firstChild.textContent));
  assert.deepEqual(faixas, ['Sessão da Tarde', 'Tela Quente', 'Corujão', 'Temperatura Máxima', 'Supercine']);
  // a colagem (#208): o cartaz preso embaixo, com a parte de cima caída para frente, sendo colado até esticar
  const colagem = await p.locator('.faixa-sessao .lambe').first().evaluate((l) => {
    const a = l.getAnimations().find((x) => x.animationName === 'colar');
    const quadros = a ? a.effect.getKeyframes() : [];
    return { origem: getComputedStyle(l).transformOrigin, inicio: String(quadros[0]?.transform ?? ''), fim: String(quadros[quadros.length - 1]?.transform ?? '') };
  });
  assert.match(colagem.inicio, /perspective\(.*rotateX\(-\d+deg\)/, `a colagem começa com a parte de cima caída (${colagem.inicio})`);
  assert.match(colagem.fim, /rotateX\(0deg\)/, 'e termina esticada');
  assert.match(colagem.origem, /px \d+(\.\d+)?px$/, 'presa embaixo');
  assert.ok(Number(colagem.origem.split(' ')[1].replace('px', '')) > 100, `a origem é a base do cartaz (${colagem.origem})`);
  await p.waitForTimeout(1600);
  // a parede de concreto pintado e descascado (#229: o SVG gerado, com as manchas de tinta por limiar, sem luz rasante
  // nem soft-light, e um ladrilho grande), a data só no pôster (a tarja; sem a data pequena embaixo), o nome da sessão sem sombra e a fita
  // inteira, sem corte no topo
  const parede = await p.evaluate(() => {
    const corpo = document.querySelector('.agenda-filmes-corpo');
    return {
      muro: (() => {
        const antes = getComputedStyle(corpo, '::before');
        const svg = decodeURIComponent(antes.backgroundImage);
        return {
          eh: corpo.classList.contains('muro'),
          gerado: svg.includes('feTurbulence') && svg.includes('stitchTiles') && !svg.includes('feDiffuseLighting'),
          tamanho: antes.backgroundSize,
          mistura: antes.mixBlendMode,
        };
      })(),
      linhas: document.querySelectorAll('.faixa-sessao .poster-filme-linha').length,
      tarjas: document.querySelectorAll('.faixa-sessao .tarja').length,
      cartazes: document.querySelectorAll('.faixa-sessao .lambe').length,
      hoje: [...document.querySelectorAll('.faixa-sessao .tarja.hoje')].map((t) => [t.textContent, getComputedStyle(t).backgroundColor]),
      sombraNoNome: [...document.querySelectorAll('.faixa-sessao h3')].some((h) => getComputedStyle(h).textShadow !== 'none'),
    };
  });
  assert.ok(parede.muro.eh && parede.muro.gerado, `por sessão, a parede descascada gerada (${JSON.stringify(parede.muro)})`);
  assert.equal(parede.muro.mistura, 'normal', 'sem a luz rasante em soft-light do reboco antigo');
  assert.equal(parede.muro.tamanho, '1400px 1000px', 'o ladrilho grande, para não se ver a repetição');
  assert.equal(parede.linhas, 0, 'por sessão, sem a data pequena embaixo');
  assert.equal(parede.tarjas, parede.cartazes, 'por sessão, a data no pôster');
  assert.ok(parede.hoje.some(([t, cor]) => /^HOJE · 22:30$/.test(t) && cor === 'rgb(226, 83, 43)'), `HOJE em destaque (${JSON.stringify(parede.hoje)})`);
  assert.equal(parede.sombraNoNome, false, 'nada de sombra no nome da sessão');
  await fitasInteiras(p, 'por sessão');
  await capturar(p, 'filmes-03-por-sessao');
  await p.waitForTimeout(400);
  await p.reload();
  await p.locator('.faixa-sessao').first().waitFor({ timeout: 15000 });
  assert.equal(await p.getByRole('tab', { name: 'por sessão' }).getAttribute('aria-selected'), 'true', 'a escolha lembrada depois de recarregar');
  await p.getByRole('tab', { name: 'por data' }).click();
  await p.locator('.filmes-dias').waitFor();
  // os cartazes terminam de ser colados antes de medir de onde o card cresce
  await p.waitForFunction(() => !document.getAnimations().some((a) => a.animationName === 'colar' && a.playState === 'running'));
  await p.waitForTimeout(300);

  // o clique abre o card no centro, que cresce do pôster: as exibições, a Produção ligada e o "Copiar caminho"
  const farol = p.locator('.filmes-dias .poster-filme', { hasText: 'Viagem ao Farol' }).first();
  const doPoster = await farol.locator('.poster-filme-capa').boundingBox();
  await farol.locator('.poster-filme-capa').click();
  const painel = p.locator('.card-aberto[role=dialog]');
  await painel.waitFor();
  // a animação de abrir (FLIP) começa do retângulo do pôster: a escala de partida é a do pôster no painel
  const escala = await painel.evaluate((el) => {
    const a = el.getAnimations().find((x) => /scale/.test(String(x.effect.getKeyframes()[0]?.transform ?? '')));
    return a ? Number(/scale\(([\d.]+)/.exec(a.effect.getKeyframes()[0].transform)[1]) : null;
  });
  assert.ok(escala !== null && Math.abs(escala - doPoster.width / 720) < 0.02, `o card cresce a partir do pôster (escala ${escala}, pôster ${Math.round(doPoster.width)}px)`);
  await p.waitForTimeout(500);
  assert.match(await painel.locator('#ficha-filme-titulo').textContent(), /Viagem ao Farol\s*2021/);
  // no card aberto, o pôster normal: sem papel, sem fita, sem rasgo (#208)
  assert.deepEqual(await painel.locator('.ficha-filme-capa').evaluate((c) => [c.querySelectorAll('.lambe, .fita, .papel, .grao').length, !!c.querySelector('img')]), [0, true]);
  const linhas = painel.locator('.ficha-filme-exibicoes li');
  assert.equal(await linhas.count(), 2);
  assert.match(await linhas.nth(0).textContent(), /hoje.*Sessão da Tarde.*Produzindo.*Rita Campos.*Trello/);
  assert.match(await linhas.nth(1).textContent(), /01:40.*Corujão.*Sem card/);
  await painel.getByRole('button', { name: 'Copiar caminho' }).first().click();
  await painel.getByText('Copiado').waitFor();
  assert.match(await p.evaluate(() => navigator.clipboard.readText()), /FILMES[\\/]VIAGEM AO FAROL \(2021\)$/);
  await semImagemQuebrada(p, 'o card aberto');
  await capturar(p, 'filmes-04-card-aberto');
  await p.keyboard.press('Escape');
  await painel.waitFor({ state: 'detached' });

  // o filme sem pôster, no card aberto: a capa grande com o título
  await p.locator('.filmes-dias .poster-filme', { hasText: 'A Casa de Vidro' }).locator('.poster-filme-capa').click();
  await painel.locator('.ficha-filme-capa .capa-sem-poster').waitFor();
  await p.waitForTimeout(500);
  await capturar(p, 'filmes-05-sem-poster');
  await p.keyboard.press('Escape');
  await painel.waitFor({ state: 'detached' });

  // o movimento reduzido: sem a cascata (e o card só esmaece, no CardAberto)
  await p.emulateMedia({ reducedMotion: 'reduce' });
  await p.reload();
  await p.locator('.poster-filme').first().waitFor({ timeout: 15000 });
  assert.equal(await p.locator('.poster-filme').first().evaluate((l) => getComputedStyle(l).animationName), 'none', 'sem cascata no movimento reduzido');
  // o cartaz não é colado (nada se mexe) e a fita não chega
  assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll('.lambe, .lambe .fita')].map((l) => getComputedStyle(l).animationName).filter((n) => n !== 'none')), []);
  await capturar(p, 'filmes-09-reduzido');
  await p.emulateMedia({ reducedMotion: 'no-preference' });

  assert.deepEqual(erros, [], 'sem erros na página');
  await ctx.close();
}

/** O vídeo curto: a área de soltar reagindo, a cascata, o hover, a troca de forma e o card crescendo do pôster. */
async function gravarVideo(navegador, s) {
  const pasta = join(CAPTURAS, 'video-tmp');
  mkdirSync(pasta, { recursive: true });
  const ctx = await navegador.newContext({ viewport: { width: 1280, height: 800 }, extraHTTPHeaders: { 'cf-access-authenticated-user-email': LIA }, recordVideo: { dir: pasta, size: { width: 1280, height: 800 } } });
  const p = await ctx.newPage();
  await p.goto(`${s.url}#/filmes`);
  await p.locator('.poster-filme').first().waitFor({ timeout: 30000 });
  await p.waitForTimeout(1800);
  await p.mouse.move(640, 200);
  await arrastarArquivo(p, 'dragenter');
  await p.waitForTimeout(1600);
  await arrastarArquivo(p, 'dragleave');
  await p.waitForTimeout(500);
  for (const t of ['Corrida no Gelo', 'Ponte Sobre o Rio', 'A Sala Escura']) {
    await p.locator('.poster-filme', { hasText: t }).first().hover();
    await p.waitForTimeout(450);
  }
  await p.locator('.agenda-filmes').evaluate((a) => a.scrollIntoView({ block: 'start', behavior: 'smooth' }));
  await p.waitForTimeout(900);
  await p.getByRole('button', { name: 'Próxima semana' }).click();
  await p.waitForTimeout(1300);
  await p.getByRole('button', { name: 'voltar para hoje' }).click();
  await p.waitForTimeout(1300);
  await p.getByRole('button', { name: 'Semana anterior' }).click();
  await p.waitForTimeout(1300);
  await p.getByRole('button', { name: 'Próxima semana' }).click();
  await p.waitForTimeout(1300);
  await p.locator('.lupa-do-topo .busca.lupa').click();
  await p.keyboard.type('corujao', { delay: 110 });
  await p.waitForTimeout(1500);
  await p.keyboard.press('Escape');
  await p.waitForTimeout(1000);
  await p.getByRole('tab', { name: 'por sessão' }).click();
  await p.waitForTimeout(1600);
  await p.getByRole('tab', { name: 'por data' }).click();
  await p.waitForTimeout(1400);
  await p.locator('.filmes-dias .poster-filme', { hasText: 'Viagem ao Farol' }).first().locator('.poster-filme-capa').click();
  await p.waitForTimeout(1800);
  await p.keyboard.press('Escape');
  await p.waitForTimeout(900);
  await p.locator('.filmes-dias .poster-filme', { hasText: 'Noite Antiga' }).locator('.poster-filme-capa').click();
  await p.waitForTimeout(1500);
  await p.keyboard.press('Escape');
  await p.waitForTimeout(800);
  await ctx.close();
  const [arquivo] = readdirSync(pasta);
  if (arquivo) renameSync(join(pasta, arquivo), join(CAPTURAS, 'filmes-video.webm'));
}

/** O vídeo da colagem (#208): por sessão, os cartazes sendo colados, na velocidade normal e depois em câmera lenta. */
async function gravarColagem(navegador, s) {
  const pasta = join(CAPTURAS, 'video-colagem-tmp');
  mkdirSync(pasta, { recursive: true });
  const ctx = await navegador.newContext({ viewport: { width: 1280, height: 800 }, extraHTTPHeaders: { 'cf-access-authenticated-user-email': LIA }, recordVideo: { dir: pasta, size: { width: 1280, height: 800 } } });
  const p = await ctx.newPage();
  await p.goto(`${s.url}#/filmes`);
  await p.locator('.poster-filme').first().waitFor({ timeout: 30000 });
  await p.locator('.agenda-filmes').evaluate((a) => a.scrollIntoView({ block: 'start' }));
  await p.waitForTimeout(1200);
  await p.getByRole('tab', { name: 'por sessão' }).click();
  await p.waitForTimeout(2600);
  const cdp = await ctx.newCDPSession(p);
  await cdp.send('Animation.enable');
  await cdp.send('Animation.setPlaybackRate', { playbackRate: 0.25 });
  await p.getByRole('tab', { name: 'por data' }).click();
  await p.waitForTimeout(400);
  await p.getByRole('tab', { name: 'por sessão' }).click();
  await p.waitForTimeout(6500);
  await cdp.send('Animation.setPlaybackRate', { playbackRate: 1 });
  await p.locator('.faixa-sessao .poster-filme').nth(1).hover();
  await p.waitForTimeout(1200);
  await p.getByRole('tab', { name: 'por data' }).click();
  await p.waitForTimeout(1500);
  await ctx.close();
  const [arquivo] = readdirSync(pasta);
  if (arquivo) renameSync(join(pasta, arquivo), join(CAPTURAS, 'filmes-colagem.webm'));
}

async function noCelular(navegador, s) {
  const ctx = await navegador.newContext({ ...devices['iPhone 13'], extraHTTPHeaders: { 'cf-access-authenticated-user-email': LIA } });
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(`${s.url}#/filmes`);
  await p.getByRole('button', { name: 'Subir prévia' }).waitFor({ timeout: 30000 });
  await p.locator('.poster-filme').first().waitFor({ timeout: 15000 });
  await p.locator('.agenda-filmes').scrollIntoViewIfNeeded();
  await p.waitForTimeout(1500);
  await semRolagemDeLado(p, 'celular, a agenda por data');
  await alvosDe44(p, 'celular, a agenda', '.agenda-filmes button');
  await semImagemQuebrada(p, 'celular');
  await capturar(p, 'filmes-06-celular');
  await p.getByRole('tab', { name: 'por sessão' }).tap();
  await p.locator('.faixa-sessao').first().waitFor();
  await p.waitForTimeout(1000);
  await semRolagemDeLado(p, 'celular, a agenda por sessão');
  await capturar(p, 'filmes-07-celular-por-sessao');
  await p.locator('.faixa-sessao .poster-filme', { hasText: 'Viagem ao Farol' }).first().locator('.poster-filme-capa').tap();
  const painel = p.locator('.card-aberto[role=dialog]');
  await painel.waitFor();
  await p.waitForTimeout(600);
  const r = await painel.boundingBox();
  assert.ok(r.width >= 389 && r.height >= 600, 'no celular, o card aberto ocupa a tela toda');
  await alvosDe44(p, 'celular, o card aberto', '.card-aberto button');
  await capturar(p, 'filmes-08-celular-card');
  // volta a forma por data para a próxima vez
  await painel.getByRole('button', { name: 'Fechar o filme' }).tap();
  await painel.waitFor({ state: 'detached' });
  await p.getByRole('tab', { name: 'por data' }).tap();
  await p.waitForTimeout(400);
  assert.deepEqual(erros, [], 'sem erros na página (celular)');
  await ctx.close();
}

/** O gesto de lado passa a semana, como as setas (#230): dois dedos no trackpad, uma semana só, com a inércia; o de cima
    para baixo não passa; no celular, o dedo. */
async function oGestoDeLado(navegador, s) {
  for (const celular of [false, true]) {
    const ctx = await navegador.newContext({ ...(celular ? devices['iPhone 13'] : { viewport: { width: 1440, height: 900 } }), extraHTTPHeaders: { 'cf-access-authenticated-user-email': LIA } });
    const p = await ctx.newPage();
    const erros = [];
    p.on('pageerror', (e) => erros.push(String(e)));
    await p.goto(`${s.url}#/filmes`);
    await p.locator('.filmes-dias .poster-filme').first().waitFor({ timeout: 15000 });
    await p.waitForTimeout(1200);
    const periodo = () => p.locator('.agenda-filmes .semana-nav b').textContent();
    const deAgora = await periodo();
    const proxima = async (alvo) => {
      for (let i = 0; i < 40 && !(await p.locator('.filmes-dias .coluna').first().textContent()).includes(alvo); i++) await p.waitForTimeout(100);
      await p.waitForTimeout(900);
    };
    const onde = celular ? 'celular' : 'computador';
    if (celular) {
      const c = await centroDe(p, '.agenda-filmes-topo h2');
      await dedoDeLado(p, { x: 320, y: c.y }, { x: 80, y: c.y + 4 });
    } else await gestoDeLado(p, await centroDe(p, '.filmes-dias .coluna:nth-child(3)'), 1);
    await proxima('Viagem ao Farol');
    assert.match(await p.locator('.filmes-dias .coluna').first().textContent(), /Viagem ao Farol/, `gesto (${onde}): a próxima semana`);
    const depois = await periodo();
    assert.notEqual(depois, deAgora, `gesto (${onde}): o período mudou`);
    if (!celular) {
      // uma semana só: a seta ‹ uma vez volta para a de agora
      await p.getByRole('button', { name: 'Semana anterior' }).click();
      for (let i = 0; i < 40 && (await periodo()) !== deAgora; i++) await p.waitForTimeout(100);
      assert.equal(await periodo(), deAgora, `gesto (${onde}): passou uma semana só`);
      await gestoDeLado(p, await centroDe(p, '.filmes-dias .coluna:nth-child(3)'), 1);
      await proxima('Viagem ao Farol');
      await gestoDeLado(p, await centroDe(p, '.filmes-dias .coluna:nth-child(3)'), -1);
      for (let i = 0; i < 40 && (await periodo()) !== deAgora; i++) await p.waitForTimeout(100);
      assert.equal(await periodo(), deAgora, `gesto (${onde}): para a esquerda, volta`);
      await p.waitForTimeout(800);
      await gestoVertical(p, await centroDe(p, '.filmes-dias .coluna:nth-child(3)'));
      await p.waitForTimeout(800);
      assert.equal(await periodo(), deAgora, `gesto (${onde}): de cima para baixo, a semana fica`);
    } else {
      const c = await centroDe(p, '.agenda-filmes-topo h2');
      await dedoDeLado(p, { x: 80, y: c.y }, { x: 320, y: c.y + 4 });
      for (let i = 0; i < 40 && (await periodo()) !== deAgora; i++) await p.waitForTimeout(100);
      assert.equal(await periodo(), deAgora, `gesto (${onde}): o dedo para a direita volta`);
    }
    assert.deepEqual(erros, [], `sem erros na página (gesto, ${onde})`);
    await ctx.close();
  }
  console.log('ok   o gesto de lado passa a semana (#230)');
}

/** Espera a caixinha do desfazer com o texto, e devolve ela. */
async function caixinhaCom(p, texto) {
  const c = p.locator('.desfazer:not(.saindo)', { hasText: texto });
  await c.waitFor({ timeout: 8000 }).catch(async (e) => {
    // o que a tela disse no lugar (o aviso), para saber por que a caixinha não veio
    throw new Error(`${e.message}\nna tela: ${(await p.locator('[role="status"], [role="alert"]').allTextContents()).join(' | ')}`);
  });
  return c;
}
/** Espera o Teable falso chegar ao valor. */
async function noTeable(ler, esperado, onde) {
  for (let i = 0; i < 50 && JSON.stringify(ler()) !== JSON.stringify(esperado); i++) await new Promise((ok) => setTimeout(ok, 100));
  assert.deepEqual(ler(), esperado, onde);
}
/** Um PNG colado na janela (o Ctrl+V de uma imagem copiada). */
const colarImagem = (p, base64) =>
  p.evaluate((b) => {
    const bytes = Uint8Array.from(atob(b), (c) => c.charCodeAt(0));
    const dt = new DataTransfer();
    dt.items.add(new File([bytes], 'poster.png', { type: 'image/png' }));
    window.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true }));
  }, base64);
/** Arrasta uma imagem pela janela, sem soltar (o tipo do evento: dragenter, dragleave). */
const arrastarImagem = (p, tipo) =>
  p.evaluate((t) => {
    const dt = new DataTransfer();
    dt.items.add(new File(['x'], 'poster.png', { type: 'image/png' }));
    window.dispatchEvent(new DragEvent(t, { dataTransfer: dt, bubbles: true }));
  }, tipo);

/** Editar o filme pela ficha (#216): o título, o ano, o título original, o pôster e o filme da exibição, cada um com o
    desfazer, e o histórico; no computador e no celular. */
async function aEdicaoDoFilme(navegador, s) {
  const ctx = await navegador.newContext({ viewport: { width: 1440, height: 900 }, extraHTTPHeaders: { 'cf-access-authenticated-user-email': LIA } });
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(`${s.url}#/filmes`);
  const gelo = p.locator('.filmes-dias .poster-filme', { hasText: 'Corrida no Gelo' }).first();
  await gelo.waitFor({ timeout: 15000 });
  await gelo.locator('.poster-filme-capa').click();
  const painel = p.locator('.card-aberto');
  const ficha = painel.locator('.ficha-filme');
  await ficha.waitFor();
  await p.waitForTimeout(600);
  // fora da edição: o pôster normal (#208), o título original embaixo do título e o Editar no topo
  assert.deepEqual(await painel.locator('.ficha-filme-capa').evaluate((c) => c.querySelectorAll('.lambe, .fita, .papel, .grao').length), 0, 'o pôster normal, sem o lambe-lambe');
  await painel.locator('.ficha-filme-original', { hasText: 'Ice Race' }).waitFor();
  const editar = painel.getByRole('button', { name: 'Editar o filme' });
  await editar.waitFor();

  // o título ali mesmo, como no card universal: o clique abre o campo, o Enter guarda; o desfazer volta
  await painel.locator('button.cu-titulo').click();
  const campo = painel.getByRole('textbox', { name: 'Título do filme' });
  await campo.fill('Corrida no Gelo Fino');
  await campo.press('Enter');
  let c = await caixinhaCom(p, 'Título mudado para');
  await noTeable(() => doTeable('filmes', 'recGeloFic01').titulo, 'Corrida no Gelo Fino', 'o título novo no Teable');
  assert.match(await painel.locator('#ficha-filme-titulo').textContent(), /Corrida no Gelo Fino/);
  await p.locator('.filmes-dias .poster-filme-titulo', { hasText: 'Corrida no Gelo Fino' }).first().waitFor();
  await c.getByRole('button', { name: 'Desfazer' }).click();
  await noTeable(() => doTeable('filmes', 'recGeloFic01').titulo, 'Corrida no Gelo', 'o desfazer do título');
  await p.locator('.desfazer').waitFor({ state: 'detached' });
  assert.match(await painel.locator('#ficha-filme-titulo').textContent(), /^Corrida no Gelo\s*2019$/);

  // o Editar: o ano e o título original, o soltar do pôster, a troca do filme de cada exibição
  await editar.click();
  await painel.locator('.ficha-filme.editando').waitFor();
  assert.equal(await painel.getByRole('button', { name: 'Terminar a edição' }).getAttribute('aria-pressed'), 'true');
  await p.waitForTimeout(400);
  await capturar(p, 'filmes-20-editando');
  const ano = painel.getByRole('textbox', { name: 'Ano' });
  await ano.fill('2018');
  await ano.press('Enter');
  c = await caixinhaCom(p, 'Ano mudado para');
  await noTeable(() => doTeable('filmes', 'recGeloFic01').ano_de_producao, 2018, 'o ano novo no Teable');
  assert.match(await painel.locator('#ficha-filme-titulo').textContent(), /2018/);
  await c.getByRole('button', { name: 'Desfazer' }).click();
  await noTeable(() => doTeable('filmes', 'recGeloFic01').ano_de_producao, 2019, 'o desfazer do ano');
  const original = painel.getByRole('textbox', { name: 'Título original' });
  assert.equal(await original.inputValue(), 'Ice Race');
  await original.fill('Race on Ice');
  await original.press('Enter');
  await caixinhaCom(p, 'Título original mudado para');
  await noTeable(() => doTeable('filmes', 'recGeloFic01').titulo_original, 'Race on Ice', 'o título original no Teable');

  // o pôster: arrastar acende o "Pode soltar" da ficha (sem o da prévia); colar troca, nos dois lugares
  await arrastarImagem(p, 'dragenter');
  await p.locator('.soltar', { hasText: 'Vira o pôster do filme' }).waitFor();
  await p.waitForTimeout(500);
  assert.equal(await p.locator('.soltar.da-previa').count(), 0, 'com a ficha em edição, a prévia não pega o arquivo');
  await capturar(p, 'filmes-21-soltar-o-poster');
  await arrastarImagem(p, 'dragleave');
  await p.locator('.soltar').waitFor({ state: 'detached' });
  await colarImagem(p, png(200, 300, [200, 160, 40]).toString('base64'));
  c = await caixinhaCom(p, 'Pôster trocado');
  await noTeable(() => (doTeable('filmes', 'recGeloFic01').poster ?? []).map((a) => a.name), ['Corrida no Gelo.png'], 'o pôster novo no Teable, no lugar');
  await p.waitForFunction(() => /\?v=\d+$/.test(document.querySelector('.card-aberto .ficha-filme-capa img')?.getAttribute('src') ?? ''));
  await semImagemQuebrada(p, 'o pôster novo');
  await capturar(p, 'filmes-22-poster-trocado');
  await c.getByRole('button', { name: 'Desfazer' }).click();
  await p.locator('.desfazer').waitFor({ state: 'detached' });
  await semImagemQuebrada(p, 'o pôster de antes');

  // o filme da exibição: a busca no cadastro, sem acento; a ficha passa ao filme novo; o desfazer volta
  await painel.locator('.ficha-filme-exibicoes li', { hasText: 'Tela Quente' }).getByRole('button', { name: 'Trocar o filme desta exibição' }).click();
  const balao = p.getByRole('dialog', { name: /Ligar a exibição a outro filme/ });
  await balao.waitFor();
  await balao.getByRole('textbox', { name: 'Buscar' }).fill('viagem farol');
  await balao.getByRole('button', { name: /Viagem ao Farol/ }).waitFor();
  assert.equal(await balao.locator('li button').count(), 1, 'a busca acha o Farol pelas duas palavras');
  await capturar(p, 'filmes-23-trocar-o-filme');
  await balao.getByRole('button', { name: /Viagem ao Farol/ }).click();
  c = await caixinhaCom(p, 'foi para Viagem ao Farol (2021)');
  await noTeable(() => doTeable('exibicoes', 'recEx03').filme, { id: 'recFarolFic1' }, 'o vínculo novo da exibição no Teable');
  assert.match(await painel.locator('#ficha-filme-titulo').textContent(), /Viagem ao Farol/);
  assert.equal(await painel.locator('.ficha-filme-exibicoes li', { hasText: 'Tela Quente' }).count(), 1, 'a exibição agora é do Farol');
  await c.getByRole('button', { name: 'Desfazer' }).click();
  await noTeable(() => doTeable('exibicoes', 'recEx03').filme, { id: 'recGeloFic01' }, 'o desfazer da exibição');
  await p.locator('.desfazer').waitFor({ state: 'detached' });
  assert.match(await painel.locator('#ficha-filme-titulo').textContent(), /Corrida no Gelo/);

  // o histórico: cada mudança, com quem e quando
  await painel.locator('.ficha-filme-historico li').first().waitFor();
  assert.ok((await painel.locator('.ficha-filme-historico li').count()) >= 6, 'o histórico guarda cada mudança');
  assert.match(await painel.locator('.ficha-filme-historico').textContent(), /mudou o título original: Ice Race → Race on Ice/);
  await painel.locator('.ficha-filme-historico').scrollIntoViewIfNeeded();
  await capturar(p, 'filmes-24-historico');
  assert.deepEqual(await checksVerdes(p), [], 'a ficha em edição: nenhum check verde');
  assert.deepEqual([...(await letraAMao(p)), ...(await textosInclinados(p))], [], 'a ficha em edição: nenhum check verde · sem letra à mão nem texto torto (#262)');
  // o título original volta, para a próxima vez
  await original.fill('Ice Race');
  await original.press('Enter');
  await noTeable(() => doTeable('filmes', 'recGeloFic01').titulo_original, 'Ice Race', 'o título original de volta');
  assert.deepEqual(erros, [], 'sem erros na página (a edição do filme)');
  await ctx.close();

  // no celular: o Editar, os campos e o soltar com 44px, sem rolar para o lado
  const cel = await navegador.newContext({ ...devices['iPhone 13'], extraHTTPHeaders: { 'cf-access-authenticated-user-email': LIA } });
  const q = await cel.newPage();
  q.on('pageerror', (e) => erros.push(String(e)));
  await q.goto(`${s.url}#/filmes`);
  const noCel = q.locator('.filmes-dias .poster-filme', { hasText: 'Corrida no Gelo' }).first();
  await noCel.waitFor({ timeout: 15000 });
  await noCel.locator('.poster-filme-capa').tap();
  await q.locator('.card-aberto .ficha-filme').waitFor();
  await q.waitForTimeout(600);
  await q.getByRole('button', { name: 'Editar o filme' }).tap();
  await q.locator('.ficha-filme.editando').waitFor();
  await q.waitForTimeout(400);
  await semRolagemDeLado(q, 'celular, a ficha em edição');
  await alvosDe44(q, 'celular, a ficha em edição', '.card-aberto button, .card-aberto input');
  await capturar(q, 'filmes-25-celular-editando');
  assert.deepEqual(erros, [], 'sem erros na página (a edição no celular)');
  await cel.close();
  console.log('ok   editar o filme pela ficha (#216)');
}

(async () => {
  if (CAPTURAS) mkdirSync(CAPTURAS, { recursive: true });
  const pasta = mkdtempSync(join(tmpdir(), 'promeiro-e2e-agenda-de-filmes-'));
  const { criarFilmes } = await import(join(RAIZ, 'servidor', 'filmes.mjs'));
  const { teableFalso } = await import(join(RAIZ, 'tests', 'fixtures', 'teable-falso.mjs'));
  const teable = teableFalso(NO_POSTGRES, { base: 'bse_teste', registros: REGISTROS, campos: { filmes: [{ name: 'titulo_original', type: 'singleLineText' }] } });
  const consultar = teable.consultar;
  const buscar = async (url, init) => (String(url).startsWith(PG.TEABLE_URL) ? teable(url, init) : Promise.reject(new Error(`sem rede no e2e: ${url}`)));
  const s = await subir({ env: ENV, trello: { viva: true, env: ENV, consultar, buscar }, teable, pg: teable.abrirPg, filmes: (env, deps) => criarFilmes(env, { ...deps, pasta, consultar }) });
  // os pôsteres guardados pelo PROMeiro (os da prévia) e a Produção do card do Farol
  const agora = new Date().toISOString();
  for (const [rec, cor] of Object.entries(POSTERES))
    s.db.prepare("INSERT INTO anexos (id, tipo, chave, nome, mime, dados, origem, em, conferido_em) VALUES (?, 'poster', ?, ?, 'image/png', ?, 'previa', ?, ?)").run(`poster-${rec}`, rec, `${rec}.png`, png(200, 300, cor), agora, agora);
  s.db
    .prepare("INSERT INTO producoes (id, claquete, etapa, designers, card_id, entrada_em, arquivada, criada_em, atualizada_em) VALUES ('prod-farol', 'FILME VIAGEM AO FAROL', 'produzindo', ?, 'cardFicFarol1', ?, 0, ?, ?)")
    .run(JSON.stringify(['Rita Campos']), agora, agora, agora);
  const navegador = await chromium.launch();
  try {
    // SO=gesto roda só o gesto de lado que passa a semana (#230)
    if (process.env.SO === 'gesto') return void (await oGestoDeLado(navegador, s));
    // SO=editar roda só a edição do filme pela ficha (#216)
    if (process.env.SO === 'editar') return void (await aEdicaoDoFilme(navegador, s));
    await noComputador(navegador, s);
    await oGestoDeLado(navegador, s);
    await noCelular(navegador, s);
    if (CAPTURAS) await gravarVideo(navegador, s);
    if (CAPTURAS) await gravarColagem(navegador, s);
    await aEdicaoDoFilme(navegador, s);
    console.log('ok: a aba Filmes (#169), no computador e no celular');
  } finally {
    await navegador.close();
    await s.descer();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
