// Ponta a ponta da edição abrindo o roteiro escrito pela Pauta (#197), rodado à parte do vitest:
// `npm run e2e:roteiro-pela-pauta`.
//
// Sobe o servidor e o Vite como os outros e2e (banco temporário, nada sai para a rede), com o Teable falso
// (tests/fixtures/teable-falso.mjs): a pauta de hoje com a Novela Sinfonia e a Cozinha de Vó, fictícias, e a produção
// da arte das duas. A chefe (administradora, que começa roteiros) escreve o roteiro da Sinfonia, envia, e continua
// escrevendo depois do Enviar; a Produção da Sinfonia fica ligada à cópia do envio na fila (o que a carga faz pelo card).
// - A Eva (da edição, que só lê), no claro e no escuro: a ficha da Sinfonia na Pauta tem o "Roteiro" com o "Abrir o
//   roteiro"; a da Cozinha, sem roteiro escrito, não tem. O link abre o último envio (não o texto vivo), em leitura, no
//   texto corrido (#460), com a linha do último aprovado e do texto novo em aprovação, e as colunas a um clique; o timecode e o arquivo abrem o balão com o copiar,
//   e o copiar leva o caminho inteiro; ela seleciona o trecho e comenta (Ctrl+Alt+M), e o comentário vai para o
//   roteiro escrito (a autora vê pela API). O "Pauta" da barra volta à Pauta do mesmo dia.
// - A chefe pela Pauta: o mesmo envio, com "O texto de agora", que leva à folha de escrita. Ela escreve no roteiro: pela
//   Decupagem do envio, marca, aproveita, descarta, anota e apaga trechos, que ficam guardados no roteiro (#621) e
//   continuam lá ao reabrir o envio e no texto de agora. A Eva, a editora da Sinfonia na Pauta, só lê o texto, mas marca
//   e apaga um trecho pelo envio, guardado no roteiro.
// - No celular: a ficha e o envio, sem rolar para o lado. Claro e escuro, sem "unha" e sem ✓ verde.
// - O roteiro anexado pela redação (#228), a Festa, aberto pela Eva: a porta do roteiro da ficha (#408: o "abrir a revisão" no pé do texto) abre o roteiro só para ler, com a folha
//   no centro (no computador, no tablet e no celular), o botão do original (Marcações | Original, o mesmo da revisão) e a
//   lateral à esquerda: a lista das artes que recolhe, os caminhos da arte (o copiar e a troca Windows / Mac) e os
//   blocos de decupagem (cada timecode com o copiar; o clique leva à linha). O voltar diz "Pauta" e volta ao mesmo dia,
//   na mesma visão e na mesma rolagem, com a ficha aberta. No celular, a lateral em seções recolhíveis acima da folha.
//
// Nomes, e-mails e ids fictícios. Precisa do Playwright com o Chromium, instalado globalmente:
// NODE_PATH=$(npm root -g) npm run e2e:roteiro-pela-pauta
// Com CAPTURAS=pasta, grava as capturas (densidade 2) e o vídeo da Eva.
const assert = require('node:assert/strict');
const { mkdirSync, readFileSync, renameSync } = require('node:fs');
const { join } = require('node:path');
const { subir } = require('./tour.e2e.cjs');
const { aprovadoNoBanco } = require('./aprovado.cjs');
const { modoFolha } = require('./escrita/comum.cjs');
const { rolagemNosCantos, semCheckVerde, semUnha, semRolagemDeLado } = require('./coerencia.cjs');
const { esquemasDaRodada } = require('./variantes.cjs');
const { assentou } = require('./chegar.cjs');
const { abrirOsAtalhos } = require('./tours-das-telas.cjs');
const RAIZ = join(__dirname, '..', '..');

let chromium, devices;
try {
  ({ chromium, devices } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:roteiro-pela-pauta');
  process.exit(2);
}

const CHEFE = 'chefe.ficticia@exemplo.com';
const EVA = 'eva.manha@exemplo.com';
const DORA = 'dora.lima@exemplo.com';
const CAPTURAS = process.env.CAPTURAS || '';
const VOCAB = { programas: [], redatores: [], editores: [], pauta: [] };
const ID = 'escrito-sinfonia-e2e';
const LARGA = { width: 1440, height: 960 };

const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
const mais = (iso, n) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const diaMes = (iso) => `${Number(iso.slice(8))}/${Number(iso.slice(5, 7))}`;
const sp = (iso, h) => new Date(`${iso}T${h}:00-03:00`).toISOString();
const SINFONIA = `Novela Sinfonia ${diaMes(mais(hoje, 1))}`;
const COZINHA = `Cozinha de Vó ${diaMes(mais(hoje, 1))}`;
const CAMINHO = '\\\\servidor\\promo\\sinfonia\\abertura_cidade.mov';

const naPauta = (id, claquete) => ({ id, fields: { claquete, key: claquete.toUpperCase(), editor: { id: 'recEdEva', title: 'Eva Manhã' }, data: sp(hoje, '00:00'), expediente_inicio: sp(hoje, '06:00'), expediente_fim: sp(hoje, '15:00'), anotacao: null, alterado_em: sp(hoje, '08:00') } });
const FESTA = `Festa da Vila ${diaMes(mais(hoje, 1))}`;
const ANEXADO = 'rot-festa-e2e';
const CARD_DA_FESTA = 'cardfestavilae2e';
const SAIDA_WIN = '\\\\servidor-falso\\SAIDA\\SHOWS\\FESTA DA VILA';
// a Festa entre a Sinfonia e a Cozinha e mais linhas na pauta, para a página rolar
const PAUTA = [naPauta('recPtSinfonia', SINFONIA), naPauta('recPtFesta', FESTA), naPauta('recPtCozinha', COZINHA)];
const ARTE = [
  { id: 'recArteSinf', fields: { card_ID: '', claquete: SINFONIA, status: '["PRODUZINDO"]', entregue: false, arquivado: false, designers: '["Dora Lima"]', artes: 'A SINFONIA | AMANHÃ, 21H', praca: null, filme: null, data_entrada: sp(mais(hoje, -1), '10:00') } },
  { id: 'recArteFesta', fields: { card_ID: CARD_DA_FESTA, claquete: FESTA, status: '["PRODUZINDO"]', entregue: false, arquivado: false, designers: '["Dora Lima"]', artes: 'FESTA DA VILA', praca: null, filme: null, data_entrada: sp(mais(hoje, -1), '10:00') } },
  { id: 'recArteCoz', fields: { card_ID: '', claquete: COZINHA, status: '["PRODUZINDO"]', entregue: false, arquivado: false, designers: '["Dora Lima"]', artes: 'VINHETA', praca: null, filme: null, data_entrada: sp(mais(hoje, -1), '10:00') } },
];

const par = (texto, tipo) => ({ type: 'paragraph', attrs: { tipo, confirmado: true }, content: [{ type: 'text', text: texto }] });
const arte = (texto) => ({ type: 'paragraph', attrs: { tipo: 'arte', confirmado: true }, content: [{ type: 'text', text: texto, marks: [{ type: 'arte', attrs: { id: 'a1', subtipo: '' } }] }] });
const ENVIADO = {
  type: 'doc',
  content: [
    par('Praça da Sé, de manhã', 'locacao'),
    par(`Abre no 00:12:41:08 do bruto, ${CAMINHO}`, 'edicao'),
    arte('A SINFONIA'),
    par('NESTE SÁBADO, A CIDADE VIRA ORQUESTRA.', 'locucao'),
    par('TRILHA: cordas sobem', 'trilha'),
  ],
};
// o roteiro anexado pela redação (#228): as artes, a locução e as linhas da decupagem (o bloco e o timecode)
const comArte = (texto, id) => ({ type: 'paragraph', content: [{ type: 'text', text: texto, marks: [{ type: 'arte', attrs: { id, subtipo: '', obs: '' } }] }] });
const solto = (texto) => ({ type: 'paragraph', content: [{ type: 'text', text: texto }] });
const DA_FESTA = {
  type: 'doc',
  content: [
    comArte('FESTA DA VILA', 'f1'),
    solto('NESTE DOMINGO, A VILA INTEIRA DANÇA NA PRAÇA.'),
    solto('BL 01 - 00:08:23:18 - 00:08:29:20'),
    solto('Sonora da dona Zélia, de Pelotas.'),
    solto('BL 03 – 00:03:39:26 no palco'),
    comArte('DOMINGO, DEPOIS DO ESPORTE', 'f2'),
    ...Array.from({ length: 8 }, (_, i) => solto(`QUEM VAI SEGURAR O FORRÓ ATÉ O FIM? (${i + 1})`)),
  ],
};
const PROJETOS = [{ id: 'recPjFesta', fields: { card_ID: CARD_DA_FESTA, atracao: 'FESTA DA VILA', tipo: 'SHOWS', designer_login: 'dora.lima', momento: 'criado', versao: '2.0', aep: '\\\\servidor-falso\\ARTE\\SHOWS\\FESTA DA VILA\\01_PROJETOS\\FESTA DA VILA.aep', output: SAIDA_WIN, data: sp(mais(hoje, -1), '11:00') } },
  // aberto depois no Mac: o volume montado ensina o caminho do Mac
  { id: 'recPjFestaMac', fields: { card_ID: CARD_DA_FESTA, atracao: 'FESTA DA VILA', tipo: 'SHOWS', designer_login: 'dora.lima', momento: 'aberto', versao: '2.0', aep: '/Volumes/ARTE/SHOWS/FESTA DA VILA/01_PROJETOS/FESTA DA VILA.aep', data: sp(hoje, '07:00') } },
];
const VIVO = { type: 'doc', content: [par('UM TEXTO NOVO, AINDA NÃO ENVIADO.', 'locucao')] };

async function entrar(navegador, url, hash, email, opcoes = {}, nomeDoVideo = '') {
  const tam = opcoes.viewport ?? LARGA;
  const video = CAPTURAS && nomeDoVideo ? { recordVideo: { dir: join(CAPTURAS, 'video'), size: tam } } : {};
  const ctx = await navegador.newContext({ viewport: LARGA, extraHTTPHeaders: { 'cf-access-authenticated-user-email': email }, ...(CAPTURAS ? { deviceScaleFactor: 2 } : {}), ...opcoes, ...video });
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(email), url }]);
  await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(`${url}${hash}`);
  return { ctx, p, erros, nomeDoVideo };
}
const fechar = async ({ ctx, p, nomeDoVideo }) => {
  const caminho = await p.video()?.path();
  await ctx.close();
  if (caminho && nomeDoVideo) renameSync(caminho, join(CAPTURAS, `${nomeDoVideo}.webm`));
};
const capturar = async (p, nome) => {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  await p.waitForTimeout(450);
  await p.screenshot({ path: join(CAPTURAS, `${nome}.png`) });
};
const coerente = async (p, onde) => {
  await semCheckVerde(p, onde);
  // #254: e nenhuma barra de rolagem por cima de um canto arredondado
  assert.deepEqual(await rolagemNosCantos(p), [], `${onde}: a barra fora do canto`);
};
const fundoEscuro = (p) =>
  p.evaluate(() => {
    const [r, g, b] = getComputedStyle(document.body).backgroundColor.match(/\d+/g).map(Number);
    return r + g + b < 200;
  });
/** O dia aberto da Pauta (#378: a sanfona da semana; no computador e no tablet, a coluna larga; no celular, o único dia). */
const DIA_ABERTO = '.pauta-sanfona :is(.sanfona-dia.aberto, .sanfona-so-o-dia)';
const cardDe = (p, texto) => p.locator('.pauta-item', { has: p.locator('.pauta-texto', { hasText: texto }) }).first();
/** Seleciona o trecho no texto, como a pessoa faria com o mouse. */
async function selecionar(p, trecho) {
  await p.evaluate((t) => {
    const andar = document.createTreeWalker(document.querySelector('.texto-escrita'), NodeFilter.SHOW_TEXT);
    for (let n = andar.nextNode(); n; n = andar.nextNode()) {
      const i = n.data.indexOf(t);
      if (i < 0) continue;
      const r = document.createRange();
      r.setStart(n, i);
      r.setEnd(n, i + t.length);
      getSelection().removeAllRanges();
      getSelection().addRange(r);
      return;
    }
    throw new Error(`não achei "${t}" no texto`);
  }, trecho);
  await p.waitForTimeout(80);
}
/** Abre a ficha da claquete no Dia da Pauta. */
async function abrirFicha(p, claquete) {
  await p.locator(DIA_ABERTO).waitFor({ timeout: 15000 });
  await cardDe(p, claquete).locator('.pauta-claquete-botao').click();
  // #233: o card aberto universal, com a Produção da claquete
  const ficha = p.getByRole('dialog');
  await ficha.locator('.cu-corpo-do-card').waitFor();
  await p.waitForTimeout(450);
  return ficha;
}
/**
 * A porta do roteiro no card aberto: #408, com o texto do roteiro no card, o "Roteiro · Ver" sai e a porta é o "abrir a
 * revisão" no pé do texto (o PeDoTexto), com o mesmo endereço; #417: no celular, o mesmo pé também na linha da seção
 * recolhida (a que está à vista).
 */
const portaDoRoteiro = (ficha) => ficha.locator('.cu-texto-pe .cu-texto-revisao').filter({ visible: true }).first();
const noEnvio = (p) => p.waitForSelector('.folha-escrita:not(.chegando) .texto-escrita', { timeout: 15000 });

async function aEdicaoPelaPauta(navegador, url, api, tema) {
  const nome = tema === 'dark' ? 'escuro' : 'claro';
  const eva = await entrar(navegador, url, `#/pauta/dia/${hoje}`, EVA, { colorScheme: tema, permissions: ['clipboard-read', 'clipboard-write'] }, tema === 'light' ? 'edicao-pela-pauta-claro' : '');
  const { p } = eva;
  assert.equal(await fundoEscuro(p), tema === 'dark', `o tema ${nome}`);
  // a Cozinha não tem roteiro escrito: a ficha não tem o link
  const cozinha = await abrirFicha(p, COZINHA);
  assert.equal(await cozinha.locator('.cu-ver-roteiro, .cu-texto-revisao').count(), 0, 'sem roteiro, sem o link');
  await p.keyboard.press('Escape');
  await p.locator('.card-aberto-camada').waitFor({ state: 'detached' });

  // a Sinfonia tem: o "Roteiro", antes da produção da arte
  const ficha = await abrirFicha(p, SINFONIA);
  // #233, #408: a porta do roteiro (o "abrir a revisão" no pé do texto; sem a seção Roteiro): o escrito no PROMeiro abre
  // o último envio
  const link = portaDoRoteiro(ficha);
  await link.waitFor();
  assert.equal(await ficha.locator('.cu-secao[data-secao="roteiro"]').count(), 0, 'sem o "Roteiro · Ver"');
  assert.equal(await link.getAttribute('href'), `#/roteiros/${ID}/envio`);
  assert.equal((await link.textContent()).trim(), 'Ver o roteiro');
  await semUnha(p, `a ficha no ${nome}`, '.folha-escrita *, .escrita-barra *, .escrita-so-lendo, .card-aberto *, .roteiro-aberto *');
  await coerente(p, `a ficha no ${nome}`);
  await capturar(p, `01-ficha-com-roteiro-${nome}`);
  await link.click();

  // o último envio (#460: o último aprovado): em leitura, no texto corrido, com a linha da edição; as colunas a um clique
  await noEnvio(p);
  assert.equal(new URL(p.url()).hash, `#/roteiros/${ID}/envio`);
  // #621: a Eva é a editora da Sinfonia na Pauta: marca um trecho pela Decupagem do envio, e ele fica guardado no
  // roteiro; depois ela o apaga (a chefe marca os dela adiante)
  if (tema === 'light') {
    await abrirADecupagem(p);
    await p.getByLabel('TC de entrada').fill('300');
    await p.getByLabel('TC de entrada').press('Enter');
    await p.getByLabel('TC de saída').fill('700');
    await p.getByLabel('TC de saída').press('Enter');
    await p.locator('.decup-acoes').getByRole('button', { name: /Aproveitar/ }).click();
    await p.locator('.decup-trecho .decup-nota').first().fill('a ponte da Sé');
    await guardadosSao(api, [['a ponte da Sé', true]], 'o trecho da edição guardado no roteiro');
    await p.getByRole('button', { name: 'Apagar o trecho 1' }).click();
    await guardadosSao(api, [], 'o trecho apagado pela edição sai do roteiro');
    await p.keyboard.press('Alt+2');
  }
  assert.equal(await p.locator('.texto-escrita').getAttribute('data-visao'), 'texto', 'abre no texto corrido');
  // #610: o Texto · Colunas mora na Dock
  assert.equal(await p.locator('[data-dock-ver="texto"]').getAttribute('aria-checked'), 'true');
  await p.locator('[data-dock-ver="colunas"]').click();
  await p.waitForSelector('.cabeca-das-colunas');
  assert.equal(await p.locator('.texto-escrita').getAttribute('contenteditable'), 'false', 'só de leitura');
  assert.equal(await p.locator('.folha-escrita-titulo').getAttribute('readonly'), '');
  assert.match(await p.locator('.escrita-do-envio').innerText(), /lendo o último aprovado, de hoje às \d{1,2}h(\d\d)?: a versão que vale para a edição\.[\s\S]*Há um texto novo em aprovação/);
  assert.match(await p.locator('.folha-escrita-sobre').textContent(), /Roteiro · aprovado$/i);
  const texto = await p.locator('.texto-escrita').innerText();
  assert.match(texto, /A CIDADE VIRA ORQUESTRA/, 'o texto do envio');
  assert.doesNotMatch(texto, /AINDA NÃO ENVIADO/, 'não o texto vivo');
  // cada trecho na coluna dele: a locação na linha inteira, a edição e a arte no vídeo, a locução e a trilha no áudio
  const colunas = await p.locator('.texto-escrita > p').evaluateAll((ps) => ps.map((x) => x.dataset.coluna));
  assert.deepEqual(colunas, ['linha', 'video', 'video', 'audio', 'audio']);
  // sem Enviar, sem visibilidade, sem a sala
  assert.equal(await p.locator('.escrita-enviar, .escrita-visibilidade, .escrita-ao-vivo').count(), 0);
  // B-S6 (auditoria de 22/12/2026): nem "só lendo" nem "salvo": o aviso de leitura já diz o que o envio é
  assert.equal(await p.locator('.escrita-barra :is(.escrita-so-lendo-curto, .marca-de-salvo)').count(), 0, 'o envio sem "só lendo" e sem "salvo"');
  assert.equal(await p.locator('.escrita-voltar').innerText(), 'Pauta');
  // #460: o rodapé leva o tempo, as artes e a tecla dos atalhos; eles ficam no cartão, só com o que vale em leitura
  // (#610: no rodapé, só o comentar, que vale para quem lê o envio)
  const rodape = await p.locator('.rodape-da-escrita .atalhos-da-escrita').innerText();
  assert.match(rodape, /^\?\s+atalhos\s+Ctrl\+Alt\+M\s+comentar$/);
  await abrirOsAtalhos(p);
  await p.waitForFunction(() => /Ler o roteiro/i.test(document.querySelector('.atalhos-cartao')?.textContent ?? ''));
  const cartao = await p.locator('.atalhos-cartao').textContent();
  assert.match(cartao, /Ler o roteiro/i);
  assert.match(cartao, /Ctrl\+Alt\+M/);
  assert.doesNotMatch(cartao, /Comandos: \/locucao|Tab|Ctrl\+U/, 'o cartão em leitura, sem os atalhos de escrever');
  await p.keyboard.press('Escape');
  await semUnha(p, `o envio no ${nome}`, '.folha-escrita *, .escrita-barra *, .escrita-so-lendo, .card-aberto *, .roteiro-aberto *');
  await coerente(p, `o envio no ${nome}`);
  await semRolagemDeLado(p, `o envio no ${nome}`);
  await capturar(p, `02-envio-em-colunas-${nome}`);

  // o timecode e o arquivo abrem o balão com o copiar
  await p.locator('.ficha-do-texto-timecode').click();
  const balaoDoTc = p.locator('.balao-da-ficha[data-ficha="timecode"]');
  await balaoDoTc.waitFor();
  assert.match(await balaoDoTc.innerText(), /Timecode[\s\S]*00:12:41:08/i);
  await balaoDoTc.getByRole('button', { name: 'Copiar' }).click();
  await p.waitForFunction(() => document.querySelector('.balao-da-ficha button')?.textContent?.includes('Copiado'));
  assert.equal(await p.evaluate(() => navigator.clipboard.readText()), '00:12:41:08');
  await p.keyboard.press('Escape');
  await p.locator('.ficha-do-texto-arquivo:not(.ficha-do-texto-pasta)').click();
  const balaoDoArquivo = p.locator('.balao-da-ficha[data-ficha="arquivo"]');
  await balaoDoArquivo.waitFor();
  assert.equal(await balaoDoArquivo.locator('.balao-da-ficha-caminho').innerText(), CAMINHO);
  await capturar(p, `03-caminho-para-copiar-${nome}`);
  await balaoDoArquivo.getByRole('button', { name: 'Copiar o caminho' }).click();
  await p.waitForFunction(() => document.querySelector('.balao-da-ficha button')?.textContent?.includes('Copiado'));
  assert.equal(await p.evaluate(() => navigator.clipboard.readText()), CAMINHO, 'o caminho inteiro');
  await p.keyboard.press('Escape');

  // comentar o que ela vê: o comentário vai para o roteiro escrito
  const pedaco = tema === 'dark' ? 'A CIDADE VIRA ORQUESTRA' : 'NESTE SÁBADO';
  await selecionar(p, pedaco);
  await p.keyboard.press('Control+Alt+KeyM');
  await p.waitForSelector('.balao-comentario.escrevendo textarea');
  await p.keyboard.type(`Do envio (${nome}): o corte entra aqui?`, { delay: 8 });
  await p.keyboard.press('Enter');
  await p.waitForSelector('.balao-comentario[data-fio]');
  await capturar(p, `04-comentario-no-envio-${nome}`);
  const daAutora = await (await fetch(`${api}/roteiros/${ID}/comentarios`, { headers: { 'cf-access-authenticated-user-email': CHEFE } })).json();
  assert.ok(daAutora.comentarios.some((c) => c.texto === `Do envio (${nome}): o corte entra aqui?` && c.ancora.trecho === pedaco && c.autor.email === EVA), 'o comentário no escrito, sobre o texto que ela vê');

  // o "Pauta" volta ao mesmo dia
  await p.locator('.escrita-voltar').click();
  await p.locator(DIA_ABERTO).waitFor();
  assert.equal(new URL(p.url()).hash, `#/pauta/dia/${hoje}`);
  // o envio aberto de outra tela acende o caminho dela no topo, não o da Pauta
  await p.evaluate(() => (location.hash = '#/'));
  await p.locator('.pagina.hoje').waitFor();
  await p.evaluate((h) => (location.hash = h), `#/roteiros/${ID}/envio`);
  await noEnvio(p);
  assert.equal(await p.locator('.caminhos-do-topo a[aria-current]').getAttribute('aria-label'), 'Hoje');
  // de Campanhas, a regra é a da revisão: acende Roteiros
  await p.evaluate(() => (location.hash = '#/campanhas'));
  await p.locator('.camp-pagina').waitFor();
  await p.evaluate((h) => (location.hash = h), `#/roteiros/${ID}/envio`);
  await noEnvio(p);
  assert.match(await p.locator('.caminhos-do-topo a[aria-current]').getAttribute('aria-label'), /^Roteiros/);
  // a revisão aberta pela Fila: o voltar diz "Fila" para os dois; no topo, a edição não tem a Fila (#587) e acende
  // Roteiros, e quem a tem acende a Fila
  await revisaoPelaFila(p, /^Roteiros/);
  assert.deepEqual(eva.erros, []);
  await fechar(eva);
  const chefe = await entrar(navegador, url, '#/designer', CHEFE, { colorScheme: tema });
  await revisaoPelaFila(chefe.p, /^Fila/);
  assert.deepEqual(chefe.erros, []);
  await fechar(chefe);
  console.log(`ok (${nome}): a ficha da Pauta abre o último aprovado, em leitura, com as colunas, o copiar e o comentar`);
}

async function revisaoPelaFila(p, aceso) {
  await p.evaluate(() => (location.hash = '#/designer'));
  await p.locator('.biblioteca.fila').waitFor();
  await p.evaluate((h) => (location.hash = h), `#/r/${ANEXADO}`);
  await p.getByRole('button', { name: 'Fila', exact: true }).waitFor({ timeout: 15000 });
  assert.match(await p.locator('.caminhos-do-topo a[aria-current]').getAttribute('aria-label'), aceso);
}

/** Abre a Decupagem (Alt+1) com o bruto do texto, que o navegador não toca (os TCs à mão). */
async function abrirADecupagem(p) {
  await p.keyboard.press('Alt+1');
  await p.locator('.decup').waitFor();
  await p.locator('.decup input[type="file"]').setInputFiles({ name: 'abertura_cidade.mov', mimeType: 'video/quicktime', buffer: Buffer.from('não é vídeo') });
  await p.locator('.decup:not([data-faixa])').waitFor();
}
/** Os trechos guardados no roteiro (a nota e o aproveitar), pela API, chegam a `esperado` (a gravação vai e volta). */
async function guardadosSao(api, esperado, mensagem) {
  const guardados = async () => ((await (await fetch(`${api}/roteiros/${ID}`, { headers: { 'cf-access-authenticated-user-email': CHEFE } })).json()).meta.decupagem ?? []).map((t) => [t.nota, t.usar]);
  for (let i = 0; i < 50 && JSON.stringify(await guardados()) !== JSON.stringify(esperado); i++) await new Promise((ok) => setTimeout(ok, 100));
  assert.deepEqual(await guardados(), esperado, mensagem);
}
const trechosNaTela = (p) => p.locator('.decup-trecho').evaluateAll((ls) => ls.map((l) => [l.querySelector('.decup-nota')?.value ?? '', l.hasAttribute('data-usar')]));
/** #621: quem escreve no roteiro marca os trechos da Decupagem pelo envio (sem sala), e eles ficam guardados no roteiro. */
async function decupaPeloEnvio(p, api) {
  await abrirADecupagem(p);
  const marcar = async (entrada, saida, botao) => {
    for (const [campo, tc] of [['TC de entrada', entrada], ['TC de saída', saida]]) {
      await p.getByLabel(campo).fill(tc);
      await p.getByLabel(campo).press('Enter');
    }
    await p.locator('.decup-acoes').getByRole('button', { name: botao }).click();
  };
  await marcar('400', '900', /Aproveitar/);
  await marcar('1200', '1500', /Descartar/);
  await marcar('2000', '2500', /Aproveitar/);
  await p.waitForFunction(() => document.querySelectorAll('.decup-trecho').length === 3);
  // a nota do primeiro, o segundo passa a aproveitado e o terceiro sai
  await p.locator('.decup-trecho .decup-nota').first().fill('a praça acordando');
  await p.locator('.decup-trecho .decup-estado').nth(1).click();
  await p.getByRole('button', { name: 'Apagar o trecho 3' }).click();
  const esperado = [
    ['a praça acordando', true],
    ['', true],
  ];
  await guardadosSao(api, esperado, 'os trechos marcados pelo envio ficam guardados no roteiro');
  // o texto do envio não muda: nada a salvar ao lado do voltar (B-S6)
  assert.equal(await p.locator('.escrita-salvo').count(), 0);
  await capturar(p, '04-decupagem-pelo-envio-claro');
  // de novo pelo envio, os trechos continuam lá
  await p.reload();
  await noEnvio(p);
  await abrirADecupagem(p);
  await p.waitForFunction(() => document.querySelectorAll('.decup-trecho').length === 2);
  assert.deepEqual(await trechosNaTela(p), esperado, 'o envio reabre com os trechos');
  await p.keyboard.press('Alt+2');
}

async function aAutoraPelaPauta(navegador, url, api) {
  const chefe = await entrar(navegador, url, `#/pauta/dia/${hoje}`, CHEFE, { colorScheme: 'light' });
  const { p } = chefe;
  const ficha = await abrirFicha(p, SINFONIA);
  await portaDoRoteiro(ficha).click();
  await noEnvio(p);
  assert.doesNotMatch(await p.locator('.texto-escrita').innerText(), /AINDA NÃO ENVIADO/, 'a autora também lê o envio');
  // quem escreve tem o caminho para o texto de agora, no "···" (#460)
  assert.equal(await p.locator('.escrita-salvo').count(), 0, 'o envio é uma versão gravada: sem o "salvo" (B-S6)');
  assert.match(await p.locator('.escrita-visivel').innerText(), /Fechado|Visível para a equipe/);
  await decupaPeloEnvio(p, api);
  await p.locator('.escrita-menu .mais-acoes').click();
  await p.locator('.escrita-ao-vivo').click();
  await p.waitForFunction((id) => location.hash === `#/roteiros/${id}`, ID);
  await p.waitForSelector('.folha-escrita:not(.chegando) .texto-escrita[contenteditable="true"]', { timeout: 15000 });
  await p.waitForFunction(() => /AINDA NÃO ENVIADO/.test(document.querySelector('.texto-escrita')?.textContent ?? ''));
  // #621: os trechos marcados pelo envio também estão no texto de agora
  await p.keyboard.press('Alt+1');
  assert.equal(await p.locator('.decup-ver-trechos').innerText(), '2 trechos', 'o texto de agora com os trechos marcados pelo envio');
  assert.deepEqual(chefe.erros, []);
  await fechar(chefe);
  console.log('ok: quem escreve lê o envio pela Pauta e vai ao texto de agora');
}

async function noCelular(navegador, url, tema) {
  const nome = tema === 'dark' ? 'escuro' : 'claro';
  const { deviceScaleFactor, ...iphone } = devices['iPhone 13'];
  const eva = await entrar(navegador, url, `#/pauta/dia/${hoje}`, EVA, { ...iphone, colorScheme: tema });
  const { p } = eva;
  const ficha = await abrirFicha(p, SINFONIA);
  await portaDoRoteiro(ficha).scrollIntoViewIfNeeded();
  await semRolagemDeLado(p, `a ficha no celular ${nome}`);
  await capturar(p, `05-ficha-celular-${nome}`);
  await portaDoRoteiro(ficha).click();
  await noEnvio(p);
  assert.equal(await p.locator('.texto-escrita').getAttribute('data-visao'), 'texto');
  // B-S5 (auditoria de 22/12/2026): o texto primeiro, e a lateral da edição (o Material primeiro) depois da folha
  assert.ok(await p.locator('.material-do-roteiro').evaluate((m) => m.getBoundingClientRect().top > document.querySelector('.folha-escrita').getBoundingClientRect().top), 'o Material depois da folha');
  await semRolagemDeLado(p, `o envio no celular ${nome}`);
  await semUnha(p, `o envio no celular ${nome}`, '.folha-escrita *, .escrita-barra *, .escrita-so-lendo, .card-aberto *, .roteiro-aberto *');
  await capturar(p, `06-envio-celular-${nome}`);
  assert.deepEqual(eva.erros, []);
  await fechar(eva);
  console.log(`ok (${nome}): no celular, a ficha e o envio sem rolar para o lado`);
}

const NOTA_LONGA = 'a praça acordando, com a orquestra afinando no coreto e o povo chegando devagar pela rua da igreja';
/** Na lista estreita (no celular em pé ou deitado, no tablet em pé): a nota com largura útil, na linha dela, os TCs numa linha só e nada fora da caixa. */
async function aListaCabe(p, onde) {
  const itens = await p.locator('.decup-trecho').evaluateAll((ls) =>
    ls.map((li) => {
      const caixa = li.getBoundingClientRect();
      const nota = li.querySelector('.decup-nota').getBoundingClientRect();
      const tcs = li.querySelector('.decup-tcs').getBoundingClientRect();
      const linhaDosTcs = document.createRange();
      linhaDosTcs.selectNodeContents(li.querySelector('.decup-tcs').firstChild);
      const fora = [...li.children].filter((e) => {
        const r = e.getBoundingClientRect();
        return r.left < caixa.left - 1 || r.right > caixa.right + 1 || r.top < caixa.top - 1 || r.bottom > caixa.bottom + 1;
      });
      const campo = li.querySelector('.decup-nota');
      const escondido = Math.max(campo.scrollWidth - campo.clientWidth, campo.scrollHeight - campo.clientHeight);
      return { largura: caixa.width, escondido, nota: Math.round(nota.width), abaixo: nota.top >= tcs.bottom, linhas: linhaDosTcs.getClientRects().length, fora: fora.map((e) => e.className), sobra: li.scrollWidth - li.clientWidth };
    }),
  );
  assert.ok(itens.length > 0, `${onde}: há trechos`);
  for (const i of itens) {
    assert.ok(i.nota >= 200, `${onde}: o campo da nota com ${i.nota} px`);
    assert.ok(i.abaixo, `${onde}: a nota na linha de baixo`);
    assert.ok(i.escondido <= 1, `${onde}: a nota inteira à vista, quebrando dentro do campo (${i.escondido} px escondidos)`);
    // na folha estreita de todo (o tablet ou o celular deitado no modo Folha) os TCs quebram dentro do trecho
    if (i.largura >= 290) assert.equal(i.linhas, 1, `${onde}: os TCs numa linha só`);
    assert.deepEqual(i.fora, [], `${onde}: nada passa do trecho`);
    assert.ok(i.sobra <= 0, `${onde}: o trecho sem sobra de lado (${i.sobra})`);
  }
  await semRolagemDeLado(p, onde);
}
/** A largura da lista, medida no celular em pé, deitado (o iPhone SE) e no tablet em pé. */
async function aListaCabeEmTodas(p, onde) {
  for (const [width, height] of [[667, 375], [768, 1024], [390, 664]]) {
    await p.setViewportSize({ width, height });
    await assentou(p);
    await aListaCabe(p, `${onde} a ${width} px`);
  }
}
const focoEm = (p) => p.evaluate(() => document.activeElement.className);

/** A nota no aparelho de toque: o girar não tira o foco, o Enter volta ao trecho e a quebra colada vira espaço. */
async function aNotaNoToque(p, onde) {
  const nota = p.locator('.decup-trecho .decup-nota').first();
  assert.equal(await nota.getAttribute('enterkeyhint'), 'done', `${onde}: o teclado diz concluir`);
  await nota.focus();
  await p.setViewportSize({ width: 844, height: 390 });
  await assentou(p);
  assert.equal(await focoEm(p), 'decup-nota', `${onde}: girar o aparelho não tira o foco da nota`);
  await p.setViewportSize({ width: 390, height: 664 });
  await nota.fill('antes depois');
  await nota.evaluate((n) => n.setSelectionRange(6, 6));
  await p.keyboard.insertText('UM\n\nDOIS ');
  assert.equal(await nota.inputValue(), 'antes UM DOIS depois', `${onde}: a quebra colada vira espaço`);
  assert.equal(await nota.evaluate((n) => n.selectionStart), 'antes UM DOIS '.length, `${onde}: o cursor depois do que colou`);
  await p.keyboard.press('Enter');
  assert.equal(await focoEm(p), 'decup-trecho', `${onde}: o Enter volta ao trecho`);
  assert.equal(await nota.inputValue(), 'antes UM DOIS depois', `${onde}: o Enter não muda a nota`);
  await nota.fill(NOTA_LONGA);
}

/** Quem só lê vê as notas sem poder escrever, e a nota vazia não ocupa linha. */
async function aNotaDeQuemSoLe(navegador, url) {
  const { deviceScaleFactor, ...iphone } = devices['iPhone 13'];
  const dora = await entrar(navegador, url, `#/roteiros/${ID}/envio`, DORA, iphone);
  const { p } = dora;
  await noEnvio(p);
  await abrirADecupagem(p);
  const notas = p.locator('.decup-trecho .decup-nota');
  await p.locator('.decup-trecho').first().waitFor();
  assert.deepEqual(await notas.evaluateAll((ns) => ns.map((n) => [n.value !== '', n.readOnly, n.getBoundingClientRect().height > 0])), [[true, true, true], [false, true, false]], 'quem só lê: a nota vazia não ocupa linha');
  assert.deepEqual(dora.erros, []);
  await fechar(dora);
  console.log('ok: quem só lê vê a nota da Decupagem sem escrever');
}

/** A lista de trechos da Decupagem no celular, pelo envio e na folha com a sala (os trechos são os da autora). */
async function aDecupagemNoCelular(navegador, url, tema) {
  const nome = tema === 'dark' ? 'escuro' : 'claro';
  const { deviceScaleFactor, ...iphone } = devices['iPhone 13'];
  const chefe = await entrar(navegador, url, `#/roteiros/${ID}/envio`, CHEFE, { ...iphone, colorScheme: tema });
  const { p } = chefe;
  await noEnvio(p);
  await abrirADecupagem(p);
  await p.locator('.decup-trecho .decup-nota').first().fill(NOTA_LONGA);
  await capturar(p, `13-decupagem-envio-celular-${nome}`);
  await aListaCabeEmTodas(p, `a decupagem pelo envio no celular ${nome}`);
  await aNotaNoToque(p, `a nota pelo envio no celular ${nome}`);

  await p.goto(`${url}#/roteiros/${ID}`);
  await p.waitForSelector('.folha-escrita:not(.chegando) .texto-escrita[contenteditable="true"]', { timeout: 15000 });
  // sem o vídeo aberto, a lista fica na faixa
  await p.locator('.decup-ver-trechos[aria-expanded="false"]').click();
  await aListaCabeEmTodas(p, `a decupagem na folha com a sala no celular ${nome}`);
  await capturar(p, `14-decupagem-folha-celular-${nome}`);
  assert.deepEqual(chefe.erros, []);
  await fechar(chefe);
  console.log(`ok (${nome}): no celular, a nota do trecho da Decupagem com largura útil, no envio e na folha`);
}

/** O trecho desenhado numa linha só (os TCs, a nota e o estado lado a lado), com a lista na largura esperada. */
async function umaLinhaSo(p, largura, onde) {
  const lista = p.locator('.decup-trechos');
  await p.waitForFunction((w) => Math.round(document.querySelector('.decup-trechos').getBoundingClientRect().width) === w, largura, { timeout: 5000 }).catch(() => {});
  assert.equal(Math.round((await lista.boundingBox()).width), largura, `${onde}: a largura da lista`);
  const naMesmaLinha = await lista.locator('.decup-trecho').evaluateAll((ls) =>
    ls.map((li) => {
      const [tcs, nota, estado] = ['.decup-tcs', '.decup-nota', '.decup-estado'].map((s) => li.querySelector(s).getBoundingClientRect());
      return [nota, estado].every((r) => r.left >= tcs.right && r.top < tcs.bottom && r.bottom > tcs.top);
    }),
  );
  assert.ok(naMesmaLinha.length > 0, `${onde}: há trechos`);
  assert.deepEqual(naMesmaLinha, naMesmaLinha.map(() => true), `${onde}: o trecho numa linha só`);
}

/** No computador a lista passa de 580 px no modo Folha em A4 e no modo de texto a 1366 px: o trecho segue numa linha. */
async function aDecupagemNoComputador(navegador, url) {
  const chefe = await entrar(navegador, url, `#/roteiros/${ID}/envio`, CHEFE, { viewport: LARGA, colorScheme: 'light' });
  const { p } = chefe;
  await noEnvio(p);
  await abrirADecupagem(p);
  await p.locator('[data-dock-folha="a4"]').click();
  await modoFolha(p, true);
  await umaLinhaSo(p, 584, 'o modo Folha em A4 a 1440 px');
  await modoFolha(p, false);
  await p.locator('[data-dock-folha="unica"]').click();
  await p.locator('[data-dock-ver="texto"]').click();
  await p.setViewportSize({ width: 1366, height: 768 });
  await umaLinhaSo(p, 624, 'o modo de texto a 1366 px');
  assert.deepEqual(chefe.erros, []);
  await fechar(chefe);
  console.log('ok: no computador, o trecho da Decupagem numa linha só, no modo Folha em A4 e no texto a 1366 px');
}

/** O roteiro anexado aberto pela ficha da Festa (#228, #248): a mesma tela da revisão, só para ler, com a lateral à
    direita (a claquete preta com o redator, as Artes, os caminhos e a decupagem), o original e o voltar. */
async function oAnexadoPelaPauta(navegador, url, tema) {
  const nome = tema === 'dark' ? 'escuro' : 'claro';
  const eva = await entrar(navegador, url, `#/pauta/dia/${hoje}`, EVA, { colorScheme: tema, viewport: { width: 1440, height: 700 }, permissions: ['clipboard-read', 'clipboard-write'] });
  const { p } = eva;
  assert.equal(await fundoEscuro(p), tema === 'dark', `o tema ${nome}`);
  // a ficha aberta com a página rolada: é para lá que o voltar leva
  await p.locator(DIA_ABERTO).waitFor({ timeout: 15000 });
  await p.evaluate(() => window.scrollTo(0, 120));
  const ficha = await abrirFicha(p, FESTA);
  // a rolagem de quando sai: a ficha que abre durante a entrada da página ainda pode rolar até ela
  const rolagem = await p.evaluate(() => window.scrollY);
  const link = portaDoRoteiro(ficha);
  assert.equal(await link.getAttribute('href'), `#/editor/r/${ANEXADO}`);
  await link.click();

  // a mesma tela da revisão (#248), com o que quem olha pode fazer (quem revisa edita), e o voltar que diz o destino
  const folha = p.locator('article.folha');
  await folha.locator('.texto').waitFor({ timeout: 15000 });
  assert.equal((await p.locator('.topo .aberto-voltar').innerText()).trim(), 'Pauta', 'o voltar diz o destino');
  await p.locator('.topo :is(.salvo, .marca-de-salvo)').waitFor();
  // o título inteiro, com o código das versões, sem "…"
  const titulo = p.locator('.topo .trilha strong');
  assert.ok(await titulo.evaluate((e) => e.scrollWidth <= e.clientWidth + 1 && getComputedStyle(e).textOverflow !== 'ellipsis'), 'o título inteiro, sem cortar');
  // a lateral à direita da folha, com a claquete preta e os cartões à vista, mesmo com TC no texto (#248; a Decupagem
  // fica embaixo do texto, nunca na lateral)
  const lado = p.locator('aside.lado');
  await lado.locator('.claquete').waitFor();
  assert.ok(await lado.locator('.claquete').isVisible(), 'com TC, a claquete à vista');
  assert.equal(await lado.locator('.decupagem-na-lateral').count(), 0, 'com TC, a Decupagem fora da lateral');
  const [caixaLado, caixaFolha] = await Promise.all([lado.boundingBox(), folha.boundingBox()]);
  assert.ok(caixaLado.x >= caixaFolha.x + caixaFolha.width, 'a lateral à direita da folha');
  await lado.locator('.info-da-revisao').waitFor();
  await lado.locator('.caminhos-da-revisao').waitFor();
  await capturar(p, `07-roteiro-anexado-${nome}`);

  // as Artes num bloco só (#248)
  await lado.locator('section[aria-label="Artes"]').waitFor();
  // os caminhos da arte: os que o Padeiro registrou, com o copiar, no sistema de quem vê
  const caminhos = lado.locator('.caminhos-da-revisao');
  assert.equal(await caminhos.locator('.cda-saida .cda-texto').innerText(), SAIDA_WIN);
  await caminhos.locator('.cda-saida').getByRole('button', { name: /Copiar o caminho do output/ }).click();
  await p.waitForFunction(() => document.querySelector('.cda-saida .copiar-caminho')?.textContent?.includes('Copiado'));
  assert.equal(await p.evaluate(() => navigator.clipboard.readText()), SAIDA_WIN);
  // #366: o projeto é só a pasta, sem o .aep (como o card, #349), no que se vê e no que se copia
  const PASTA_DO_PROJETO = '\\\\servidor-falso\\ARTE\\SHOWS\\FESTA DA VILA\\01_PROJETOS';
  assert.equal(await caminhos.locator('.cda-projeto .cda-texto').innerText(), PASTA_DO_PROJETO, 'o projeto sem o .aep');
  await caminhos.locator('.cda-projeto').getByRole('button', { name: /Copiar o caminho do projeto/ }).click();
  await p.waitForFunction(() => document.querySelector('.cda-projeto .copiar-caminho')?.textContent?.includes('Copiado'));
  assert.equal(await p.evaluate(() => navigator.clipboard.readText()), PASTA_DO_PROJETO, 'o copiar leva a pasta do projeto');
  await caminhos.scrollIntoViewIfNeeded();
  await capturar(p, `07c-caminhos-da-arte-${nome}`);

  // os blocos de decupagem, em ordem, com a entrada, a saída e a observação
  const blocos = lado.locator('.blocos-da-decupagem');
  await blocos.locator('.bdd-item').first().waitFor();
  const itens = await blocos.locator('.bdd-item').evaluateAll((li) => li.map((x) => [x.querySelector('.bdd-bloco').textContent, x.querySelector('.bdd-obs')?.textContent ?? '', [...x.querySelectorAll('.copiar-caminho')].map((b) => b.textContent.trim())]));
  assert.deepEqual(itens, [
    ['BL 01', '', ['00:08:23:18', '00:08:29:20']],
    ['BL 03', 'no palco', ['00:03:39:26']],
  ]);
  await blocos.getByRole('button', { name: 'Copiar a saída do BL 01 (00:08:29:20)' }).click();
  await p.waitForFunction(() => [...document.querySelectorAll('.bdd-item .copiar-caminho')].some((b) => b.textContent.includes('Copiado')));
  assert.equal(await p.evaluate(() => navigator.clipboard.readText()), '00:08:29:20', 'o copiar leva o timecode');
  // o clique no bloco leva à linha dele na folha
  await blocos.locator('.bdd-ir', { hasText: 'BL 03' }).click();
  const realcada = folha.locator('.linha-realcada');
  await realcada.waitFor();
  await p.waitForTimeout(700);
  const naTela = await realcada.boundingBox();
  // a marca está em cima da linha do bloco
  const debaixo = await p.evaluate(({ x, y }) => document.elementsFromPoint(x, y).find((e) => e.closest('.texto') && e.textContent.includes('BL'))?.textContent ?? '', { x: naTela.x + 20, y: naTela.y + naTela.height / 2 });
  assert.match(debaixo, /BL 03/, 'o realce na linha do bloco');
  assert.ok(naTela.y >= 0 && naTela.y + naTela.height <= 700, 'a linha do bloco à vista');
  await semUnha(p, `o roteiro aberto no ${nome}`, '.folha-escrita *, .escrita-barra *, .escrita-so-lendo, .card-aberto *, .roteiro-aberto *');
  await coerente(p, `o roteiro aberto no ${nome}`);
  await semRolagemDeLado(p, `o roteiro aberto no ${nome}`);
  await capturar(p, `07b-bloco-levou-a-linha-${nome}`);

  // os caminhos recolhem e abrem pelo cabeçalho, como a lista das artes
  await caminhos.locator('.hoje-bloco-cabeca').click();
  await p.waitForFunction(() => document.querySelector('.caminhos-da-revisao')?.hasAttribute('data-recolhida'));
  await caminhos.locator('.hoje-bloco-cabeca').click();
  await p.waitForFunction(() => !document.querySelector('.caminhos-da-revisao')?.hasAttribute('data-recolhida'));

  // o botão do original: o mesmo Marcações | Original da revisão
  const seletor = p.locator('.vista-folha');
  await seletor.getByRole('radio', { name: 'Original' }).click();
  await p.locator('.corpo-original .visor-original').waitFor({ timeout: 15000 });
  await p.waitForTimeout(600);
  await capturar(p, `08-roteiro-anexado-original-${nome}`);
  await seletor.getByRole('radio', { name: 'Marcações' }).click();
  await folha.locator('.corpo .texto').waitFor();

  // o tablet: sem rolar para o lado
  await p.setViewportSize({ width: 900, height: 1100 });
  // os caminhos do topo se medem de novo na largura nova (o nome some quando não cabe): espera assentar
  await p.waitForFunction(() => document.documentElement.scrollWidth <= innerWidth + 1, null, { timeout: 3000 }).catch(() => {});
  await p.waitForTimeout(300);
  await semRolagemDeLado(p, `o tablet no ${nome}`);
  await capturar(p, `09-roteiro-anexado-tablet-${nome}`);
  await p.setViewportSize({ width: 1440, height: 700 });

  // o voltar: a Pauta no mesmo dia e na mesma visão, na mesma rolagem, com a ficha aberta
  await p.locator('.topo .aberto-voltar').click();
  await p.locator(DIA_ABERTO).waitFor();
  assert.equal(new URL(p.url()).hash, `#/pauta/dia/${hoje}`, 'o mesmo dia, no Dia');
  await p.getByRole('dialog', { name: FESTA }).waitFor();
  const rolouDeVolta = await p.evaluate(() => window.scrollY);
  assert.ok(Math.abs(rolouDeVolta - rolagem) <= 2, `a mesma rolagem (${rolouDeVolta} × ${rolagem})`);
  await p.waitForTimeout(450);
  await capturar(p, `10-de-volta-na-pauta-${nome}`);
  assert.deepEqual(eva.erros, []);
  await fechar(eva);
  console.log(`ok (${nome}): o roteiro anexado pela Pauta na tela da revisão, com a lateral à direita (as Artes, os caminhos e a decupagem), o original e o voltar à Pauta`);
}

/** O link direto (sem origem): o voltar cai em Roteiros. */
async function oAnexadoPeloLink(navegador, url) {
  const eva = await entrar(navegador, url, `#/editor/r/${ANEXADO}`, EVA, { colorScheme: 'light' });
  const { p } = eva;
  await p.locator('article.folha .texto').waitFor({ timeout: 15000 });
  assert.equal((await p.locator('.topo .aberto-voltar').innerText()).trim(), 'Roteiros');
  await p.locator('.topo .aberto-voltar').click();
  await p.waitForFunction(() => location.hash === '#/editor');
  assert.deepEqual(eva.erros, []);
  await fechar(eva);
  console.log('ok: pelo link direto, o voltar cai em Roteiros');
}

/** No celular: a mesma tela da revisão; a claquete e as pessoas antes do texto, as Artes, os caminhos e a decupagem
    depois dele. */
async function oAnexadoNoCelular(navegador, url, tema) {
  const nome = tema === 'dark' ? 'escuro' : 'claro';
  const { deviceScaleFactor, ...iphone } = devices['iPhone 13'];
  const eva = await entrar(navegador, url, `#/pauta/dia/${hoje}`, EVA, { ...iphone, colorScheme: tema });
  const { p } = eva;
  const ficha = await abrirFicha(p, FESTA);
  await portaDoRoteiro(ficha).click();
  await p.locator('article.folha .texto').waitFor({ timeout: 15000 });
  const depois = p.locator('.depois-do-texto');
  await depois.locator('.caminhos-da-revisao').waitFor();
  await depois.locator('.blocos-da-decupagem').waitFor();
  const [folha, lado] = await Promise.all([p.locator('article.folha').boundingBox(), depois.boundingBox()]);
  assert.ok(folha.y + folha.height <= lado.y + 1, 'no celular, as Artes, os caminhos e a decupagem depois do texto');
  await semRolagemDeLado(p, `o celular ${nome}`);
  await semUnha(p, `o celular ${nome}`, '.folha-escrita *, .escrita-barra *, .escrita-so-lendo, .card-aberto *, .roteiro-aberto *');
  await capturar(p, `11-roteiro-anexado-celular-${nome}`);
  await depois.locator('.blocos-da-decupagem').scrollIntoViewIfNeeded();
  await p.waitForTimeout(300);
  await capturar(p, `12-decupagem-celular-${nome}`);
  assert.equal((await p.locator('.topo .aberto-voltar').innerText()).trim(), 'Pauta');
  assert.deepEqual(eva.erros, []);
  await fechar(eva);
  console.log(`ok (${nome}): no celular, a mesma tela, com as Artes, os caminhos e a decupagem depois do texto`);
}

/**
 * #343: o roteiro escrito aberto pelo card das Produções (a porta do roteiro, o último envio): o voltar diz "Produções" e
 * leva às Produções, com o mesmo card aberto (o rótulo e o destino sempre iguais).
 */
async function peloCardDasProducoes(navegador, url) {
  const chefe = await entrar(navegador, url, '#/designer/producoes', CHEFE, { viewport: LARGA, colorScheme: 'light' });
  const { p } = chefe;
  const card = p.locator('.prod-card', { hasText: 'Sinfonia' }).first();
  await card.waitFor({ timeout: 20000 });
  await card.click({ position: { x: 60, y: 14 } });
  const aberto = p.getByRole('dialog');
  const ver = portaDoRoteiro(aberto);
  await ver.waitFor({ timeout: 20000 });
  await ver.click();
  await p.locator('article.folha .texto, .folha-escrita').first().waitFor({ timeout: 20000 });
  // o voltar da tela do envio (a folha) ou o da revisão
  const voltar = p.locator('.escrita-voltar, .aberto-voltar').first();
  await voltar.waitFor();
  assert.equal((await voltar.innerText()).trim(), 'Produções', 'pelo card das Produções: o voltar diz "Produções"');
  await voltar.click();
  await p.waitForFunction(() => location.hash === '#/designer/producoes', null, { timeout: 10000 }).catch(async () => assert.fail(`o voltar levou a ${await p.evaluate(() => location.hash)}, não às Produções`));
  await portaDoRoteiro(aberto).waitFor({ timeout: 15000 });
  assert.deepEqual(chefe.erros, []);
  await fechar(chefe);
  console.log('ok: o envio aberto pelo card das Produções volta às Produções, com o card aberto');
}

async function principal() {
  const { TEABLE_FALSO, teableFalso } = await import(join(RAIZ, 'tests', 'fixtures', 'teable-falso.mjs'));
  const { comTabelas } = await import(join(RAIZ, 'servidor', 'tabelas-do-teable.mjs'));
  const { criarCadastros } = await import(join(RAIZ, 'servidor', 'cadastros.mjs'));
  // a Eva é a editora da Sinfonia na Pauta, pelo cadastro de editor ligado ao e-mail (#621)
  const registros = { EDICAO_producao: PAUTA, ARTE_producao: ARTE, projetos: PROJETOS, designers: [{ id: 'recDesDora', fields: { designer: 'Dora Lima', email: 'dora.lima@exemplo.com', status: 'ativo' } }], editores: [{ id: 'recEdEva', fields: { editor: 'Eva Manhã', email: EVA } }] };
  const teable = teableFalso({ EDICAO_producao: 'pauta_e2e', ARTE_producao: 'arte_e2e', designers: 'designers_e2e', projetos: 'projetos_e2e', editores: 'editores_e2e' }, { registros, campos: { editores: [{ name: 'email', type: 'singleLineText' }] } });
  const PG = { TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso' };
  const trello = { env: { ...PG, ...comTabelas({ ARTE_producao: 'arte_e2e' }) }, consultar: teable.consultar };
  const env = { CADASTRO_ADMINS: CHEFE, ...TEABLE_FALSO, ...PG };
  // a fábrica: o cadastro nasce com as tabelas que a descoberta achou (os editores, com a Eva)
  const cadastros = (e) => criarCadastros(e, { buscar: teable });
  const s = await subir({ teable, pg: teable.abrirPg, trello, cadastros, env });
  const como = (email) => (caminho, init = {}) => fetch(`${s.api}${caminho}`, { ...init, headers: { 'content-type': 'application/json', 'cf-access-authenticated-user-email': email, ...init.headers } });
  const chefe = como(CHEFE);
  // a carga das Produções: a da subida, com o PROMeiro vazio (#375: o recarregar só roda assim)
  await s.app.releituraPronta;
  for (const email of [CHEFE, EVA, DORA]) await como(email)('/eu/tour', { method: 'POST' });

  // a chefe escreve, envia e continua escrevendo; a Produção da Sinfonia fica ligada à cópia do envio
  assert.equal((await chefe('/roteiros-escritos', { method: 'POST', body: JSON.stringify({ id: ID, titulo: 'A cidade vira orquestra' }) })).status, 201);
  const salvar = async (doc) => {
    const r = await (await chefe(`/roteiros/${ID}`)).json();
    assert.equal((await chefe(`/roteiros/${ID}`, { method: 'PUT', body: JSON.stringify({ roteiro: { ...r, doc }, nArtes: 1 }) })).status, 200);
  };
  await salvar(ENVIADO);
  const escrito = await (await chefe(`/roteiros/${ID}`)).json();
  // #426: só o aprovado vai para a fila pelo Enviar
  aprovadoNoBanco(s.db, ID);
  const enviou = await chefe(`/roteiros-escritos/${ID}/enviar`, { method: 'POST', body: JSON.stringify({ roteiro: { meta: { ...escrito.meta, claquete: SINFONIA, programa: 'Sinfonia' }, doc: escrito.doc }, copia: 'envio-sinfonia-e2e', motivo: 'primeira' }) });
  assert.equal(enviou.status, 201, 'o Enviar');
  await salvar(VIVO);
  s.db.prepare("UPDATE producoes SET roteiro_id = 'envio-sinfonia-e2e' WHERE claquete = ?").run(SINFONIA);
  // o roteiro anexado pela redação (#228): na fila, com o original, ligado à Produção da Festa
  const agora = new Date().toISOString();
  const metaDaFesta = { claquete: FESTA, titulo: '', programa: 'Festa da Vila', tipoPrograma: 'outro', dataExibicao: mais(hoje, 1), capitulo: null, edicao: '', praca: '', redator: 'Beatriz Lins', editor: 'Eva Manhã', locutor: '', selo: '', duracaoAlvoSeg: null };
  assert.equal((await chefe(`/roteiros/${ANEXADO}`, { method: 'PUT', body: JSON.stringify({ roteiro: { id: ANEXADO, meta: metaDaFesta, doc: DA_FESTA, revisao: 1, criadoEm: agora, atualizadoEm: agora }, nArtes: 2 }) })).status, 200);
  s.db.prepare('UPDATE roteiros SET publico = 1 WHERE id = ?').run(ANEXADO);
  const original = await chefe(`/roteiros/${ANEXADO}/original`, { method: 'PUT', headers: { 'content-type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'x-arquivo': 'Festa_da_Vila.docx' }, body: readFileSync(join(RAIZ, 'tests', 'fixtures', 'Ficticio_Bordas_Tabela.docx')) });
  assert.equal(original.status, 200, 'o original');
  s.db.prepare('UPDATE producoes SET roteiro_id = ? WHERE claquete = ?').run(ANEXADO, FESTA);

  const navegador = await chromium.launch();
  let falhou = false;
  try {
    for (const tema of esquemasDaRodada()) await aEdicaoPelaPauta(navegador, s.url, s.api, tema);
    await aAutoraPelaPauta(navegador, s.url, s.api);
    for (const tema of esquemasDaRodada()) await aDecupagemNoCelular(navegador, s.url, tema);
    await aNotaDeQuemSoLe(navegador, s.url);
    await aDecupagemNoComputador(navegador, s.url);
    await peloCardDasProducoes(navegador, s.url);
    for (const tema of esquemasDaRodada()) await noCelular(navegador, s.url, tema);
    for (const tema of esquemasDaRodada()) await oAnexadoPelaPauta(navegador, s.url, tema);
    await oAnexadoPeloLink(navegador, s.url);
    for (const tema of esquemasDaRodada()) await oAnexadoNoCelular(navegador, s.url, tema);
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
