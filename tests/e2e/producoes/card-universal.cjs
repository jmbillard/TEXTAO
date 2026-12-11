// O card aberto universal: anexos, descrição, roteiro, atração e prazo (#233).
const assert = require('node:assert/strict');
const { itensDoMenuDoCard, letraAMao, textosInclinados, checksVerdes, rolagemNosCantos } = require('../coerencia.cjs');
const { CHEFE, COMPUTADOR, EDU, LIA, PDF_DE_MENTIRA, abrir, abrirOTempo, capturarOCard, cardDe, devices, semAsLeituras, semRolagemDeLado, textos } = require('./comum.cjs');
const { esquemasDaRodada } = require('../variantes.cjs');

/** A mudança a caminho: o botão desligado ou, sem os botões (#402), o card ocupado. */
/** O anexo já guardado no card aberto (o que ainda está subindo, o "guardando…", fica de fora: #411). */
const ANEXO_GUARDADO = '.cu-anexo:not(.subindo)';

async function osAnexos({ p, painel, funcao, tela, tema, nome, trelloFalso, capturar }) {
  const secao = painel.locator('.cu-secao[data-secao="anexos"]');
  if (funcao === 'editor') {
    assert.equal(await secao.locator('.cu-soltar').count(), 0, `${nome}: o editor não anexa`);
    assert.equal(await secao.locator('.cu-anexo-tirar').count(), 0, `${nome}: o editor não tira anexo`);
    return;
  }
  if (await secao.evaluate((e) => e.classList.contains('fechada'))) await secao.locator('.cu-rotulo button').click();
  await secao.locator('.cu-dobra:not(.fechada)').waitFor();
  const soltar = secao.locator('.cu-soltar');
  await soltar.waitFor();
  if (tela !== 'computador') {
    // no celular e no tablet (o toque, sem colar nem soltar), o anexo entra pelo botão de escolher arquivo
    // #260: só o ícone; o convite no aria-label
    assert.match(await soltar.getAttribute('aria-label'), /Escolher um arquivo/, `${nome}: no toque, o botão de escolher`);
    assert.equal((await soltar.innerText()).trim(), '', `${nome}: a zona de soltar sem texto`);
    await soltar.scrollIntoViewIfNeeded();
    const [escolha] = await Promise.all([p.waitForEvent('filechooser'), soltar.tap()]);
    await escolha.setFiles({ name: `roteiro-${tela}-${tema}.pdf`, mimeType: 'application/pdf', buffer: PDF_DE_MENTIRA });
    // #411: o guardado, não o "guardando…" (a vaga dele fecha aos poucos, #261, e os dois ficam juntos um instante)
    await secao.locator(ANEXO_GUARDADO, { hasText: `roteiro-${tela}-${tema}.pdf` }).waitFor();
    await capturar('anexos');
    return;
  }
  if (tema === 'dark') {
    await secao.locator('.cu-anexo').first().waitFor();
    await capturar('anexos');
    return;
  }
  assert.match(await soltar.getAttribute('aria-label'), /Cole uma imagem/, `${nome}: o convite de colar`);
  assert.equal((await soltar.innerText()).trim(), '', `${nome}: a zona de soltar sem texto`);
  if (tema === 'light') await oRoteiroUmaVez({ p, painel, secao, nome, capturar });
  // colar uma imagem (Ctrl+V fora dos campos): a área de transferência chama todas de image.png
  await p.evaluate(async () => {
    const tela = document.createElement('canvas');
    tela.width = 320;
    tela.height = 172;
    const c = tela.getContext('2d');
    const g = c.createLinearGradient(0, 0, 320, 172);
    g.addColorStop(0, '#3a35e0');
    g.addColorStop(0.6, '#b0175a');
    g.addColorStop(1, '#e2532b');
    c.fillStyle = g;
    c.fillRect(0, 0, 320, 172);
    c.fillStyle = '#ffcf6b';
    c.beginPath();
    c.arc(270, 48, 26, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#fff';
    c.font = 'bold 30px monospace';
    c.fillText('FESTA!', 28, 104);
    const blob = await new Promise((ok) => tela.toBlob(ok, 'image/png'));
    const dt = new DataTransfer();
    dt.items.add(new File([blob], 'image.png', { type: 'image/png' }));
    document.activeElement?.blur?.();
    document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
  });
  const imagem = secao.locator(ANEXO_GUARDADO, { has: p.locator('.cu-anexo-miniatura.imagem') }).first();
  await imagem.waitFor();
  assert.match(await imagem.locator('.cu-anexo-legenda b').textContent(), /^colada-\d\d-\d\d-\d\dh\d\d\.png$/, `${nome}: a colada com o dia e a hora`);
  assert.match(await imagem.locator('.cu-anexo-legenda').textContent(), /Lia Moraes/, `${nome}: quem incluiu`);
  await imagem.locator('img').evaluate((i) => (i.complete ? null : new Promise((ok) => i.addEventListener('load', ok, { once: true }))));
  assert.ok(await imagem.locator('img').evaluate((i) => i.naturalWidth > 0), `${nome}: a miniatura da imagem guardada`);
  // soltar um PDF na janela, com o Trello recusando: o "Pode soltar" e depois a linha da falha com o "tentar de novo"
  trelloFalso.recusar = true;
  const transferencia = await p.evaluateHandle((bytes) => {
    const dt = new DataTransfer();
    dt.items.add(new File([new Uint8Array(bytes)], 'regulamento.pdf', { type: 'application/pdf' }));
    return dt;
  }, [...PDF_DE_MENTIRA]);
  await soltar.dispatchEvent('dragenter', { dataTransfer: transferencia });
  await soltar.dispatchEvent('dragover', { dataTransfer: transferencia });
  await p.locator('.soltar .soltar-titulo', { hasText: 'Pode soltar' }).waitFor();
  await capturar('anexos-soltando');
  await soltar.dispatchEvent('drop', { dataTransfer: transferencia });
  await p.locator('.soltar').waitFor({ state: 'detached' });
  const pdf = secao.locator(ANEXO_GUARDADO, { hasText: 'regulamento.pdf' });
  await pdf.locator('.cu-anexo-miniatura.pdf').waitFor();
  const falha = secao.locator('.cu-anexo-falha', { hasText: 'regulamento.pdf' });
  await falha.waitFor();
  assert.match(await falha.textContent(), /o Trello não recebeu regulamento\.pdf; ficou só no PROMeiro/);
  await capturar('anexos-trello-falhou');
  trelloFalso.recusar = false;
  await falha.getByRole('button', { name: 'tentar de novo' }).click();
  await falha.waitFor({ state: 'detached' });
  // o clique abre o arquivo guardado pelo PROMeiro
  const href = await pdf.locator('a').getAttribute('href');
  assert.match(href, /^\/api\/anexos\/[0-9a-f-]{36}\/regulamento\.pdf$/);
  const aberto = await p.evaluate(async (h) => { const r = await fetch(h); return { status: r.status, tipo: r.headers.get('content-type') }; }, href);
  assert.deepEqual(aberto, { status: 200, tipo: 'application/pdf' }, `${nome}: o PDF abre`);
  await capturar('anexos');
  // tirar, com a caixinha do desfazer; o desfazer devolve
  await pdf.hover();
  await pdf.getByRole('button', { name: 'Tirar o anexo regulamento.pdf' }).click();
  await p.locator('.desfazer', { hasText: 'Tirou o anexo' }).waitFor();
  await pdf.waitFor({ state: 'detached' });
  await capturar('anexo-tirado');
  await p.locator('.desfazer').getByRole('button', { name: 'Desfazer' }).click();
  await secao.locator(ANEXO_GUARDADO, { hasText: 'regulamento.pdf' }).waitFor();
  // o tipo de fora é recusado com a mensagem clara, antes de subir
  await soltar.dispatchEvent('drop', { dataTransfer: await p.evaluateHandle(() => { const dt = new DataTransfer(); dt.items.add(new File(['x'], 'video.mp4', { type: 'video/mp4' })); return dt; }) });
  await painel.getByText(/video\.mp4 não é um tipo aceito/).waitFor();
}

/**
 * #253, a Descrição do card, só no PROMeiro: vazia, só o "+ descrição"; a designer escreve com os atalhos do markdown
 * (a lista, o link, o negrito), salva sozinha (guardada em markdown), e a caixinha desfaz o texto inteiro de uma vez. A
 * seção fica recolhida de início, com a primeira linha. O editor também escreve. Nada vai ao Trello.
 */
async function aDescricao({ p, painel, funcao, nome, db, festaId, chamadasAoTrello, capturar }) {
  const guardada = () => db.prepare('SELECT descricao FROM producoes WHERE id = ?').get(festaId).descricao;
  const esperarGuardada = async (esperado) => {
    for (let i = 0; i < 60 && guardada() !== esperado; i++) await p.waitForTimeout(100);
    assert.equal(guardada(), esperado, `${nome}: a descrição guardada em markdown`);
  };
  const trelloAntes = chamadasAoTrello.length;
  const campo = painel.locator('.cu-descricao-texto[contenteditable="true"]');
  if (funcao === 'designer') {
    assert.equal(await painel.locator('[data-secao="descricao"]').count(), 0, `${nome}: vazia, sem o bloco`);
    const mais = painel.getByRole('button', { name: '+ descrição' });
    await mais.scrollIntoViewIfNeeded();
    await capturar('descricao-vazia');
    await mais.click();
    await campo.waitFor();
    // o "+ descrição" abre já no campo
    await p.waitForFunction(() => document.activeElement?.classList.contains('cu-descricao-texto'));
    await p.keyboard.type('Atenção ao **logo novo** ');
    await p.keyboard.press('Enter');
    await p.keyboard.type('- usar a versão clara');
    await p.keyboard.press('Enter');
    await p.keyboard.type('ver o [guia](https://exemplo.com/guia) ');
    const md = 'Atenção ao **logo novo**\n\n- usar a versão clara\n- ver o [guia](https://exemplo.com/guia)';
    await esperarGuardada(md);
    assert.equal(await campo.locator('ul li').count(), 2, `${nome}: a lista`);
    assert.equal(await campo.locator('a[href="https://exemplo.com/guia"]').count(), 1, `${nome}: o link`);
    await p.locator('.desfazer', { hasText: 'Descrição salva' }).waitFor();
    await capturar('descricao-escrita');
    // o desfazer volta o texto inteiro de uma vez: a Descrição vazia de novo
    await p.locator('.desfazer').getByRole('button', { name: 'Desfazer' }).click();
    await esperarGuardada('');
    await campo.locator('ul').waitFor({ state: 'detached' });
    // de novo, e fica: #408, o bloco em destaque, que não recolhe; o "editar" leva ao campo
    await p.locator('.cu-descricao-destaque .cu-descricao-editar').click();
    await p.waitForFunction(() => document.activeElement?.classList.contains('cu-descricao-texto'));
    await p.keyboard.type('Atenção ao **logo novo** ');
    await p.keyboard.press('Enter');
    await p.keyboard.type('- usar a versão clara');
    await esperarGuardada('Atenção ao **logo novo**\n\n- usar a versão clara');
    assert.equal(await painel.locator('.cu-descricao-destaque .cu-rotulo button, .cu-descricao-destaque [aria-expanded]').count(), 0, `${nome}: a Descrição em destaque não recolhe`);
    // #441: a linha do tempo no pé; aberta, a caixa com as ações
    await abrirOTempo(painel);
    await painel.locator('.cu-tempo-caixa .lt-item', { hasText: 'editou a descrição' }).first().waitFor({ state: 'attached' });
    await painel.getByRole('button', { name: 'Linha do tempo', exact: true }).click();
    await painel.locator('.cu-gaveta:not(.aberta)').waitFor({ state: 'attached' });
  } else {
    // o editor também escreve: o bloco em destaque, no topo, com o texto, e ele acrescenta
    const secao = painel.locator('.cu-descricao-destaque');
    await secao.waitFor();
    await secao.evaluate((e) => Promise.all(e.getAnimations({ subtree: true }).map((a) => a.finished)));
    await campo.locator('li').last().click();
    await p.waitForFunction(() => document.activeElement?.classList.contains('cu-descricao-texto'));
    // o ProseMirror lê a seleção do clique no selectionchange, logo depois: a tecla no mesmo instante (só o robô é tão
    // rápido) ainda acharia o cursor no começo
    await p.waitForTimeout(150);
    await p.keyboard.press('End');
    await p.keyboard.press('Enter');
    await p.keyboard.type('corte no fim');
    await esperarGuardada('Atenção ao **logo novo**\n\n- usar a versão clara\n- corte no fim');
    await capturar('descricao-do-editor');
  }
  assert.deepEqual(semAsLeituras(chamadasAoTrello.slice(trelloAntes)), [], `${nome}: a descrição não vai ao Trello`);
}

/** #253: a Descrição é a primeira da coluna do card (no celular, logo depois do texto do roteiro), logo abaixo do título.
    #408 (o #409): no bloco próprio, em destaque (o fundo levemente tingido, o rótulo, o "editar" e o texto maior), sem
    faixa na borda, sem passar da coluna (nada vaza) e sem texto explicativo à vista. Com a Descrição escrita (a designer
    escreve no computador claro, antes). */
async function aDescricaoNaColuna({ p, painel, nome, tela, capturar }) {
  const secao = painel.locator('.cu-descricao-destaque');
  if (!(await secao.count())) return;
  await p.locator('.card-aberto').evaluate((e) => Promise.race([Promise.allSettled(e.getAnimations({ subtree: true }).filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished)), new Promise((ok) => setTimeout(ok, 3000))]));
  // #471 (c8d9463): a Descrição saiu da lista das seções. #459: no card do editor, logo acima do Roteiro; #501: no da
  // designer, com o roteiro ao lado, no topo da coluna das seções e, numa coluna só, logo abaixo do Roteiro (a ordem e a
  // geometria do editor têm o e2e `descricao-acima-do-roteiro`)
  const acima = await painel.evaluate((card) => {
    const funcao = card.querySelector('.cu')?.dataset.funcao;
    const desc = card.querySelector('.cu-descricao-destaque');
    const d = desc?.getBoundingClientRect();
    const t = card.querySelector('.cu-texto-col .cu-texto-caixa, .cu-secao[data-secao="texto"]')?.getBoundingClientRect();
    const aoLado = !!card.querySelector('.cu-texto-col');
    return d && t ? { funcao, aoLado, primeiraDasSecoes: desc.parentElement?.matches('.cu-lado-rola') && desc.parentElement.firstElementChild === desc, descTopo: d.top, descBase: d.bottom, textoTopo: t.top, textoBase: t.bottom } : null;
  });
  const certo = !acima
    ? false
    : acima.funcao === 'editor'
      ? acima.descBase <= acima.textoTopo + 1 && acima.textoTopo - acima.descBase < 80
      : acima.aoLado
        ? acima.primeiraDasSecoes
        : acima.textoBase <= acima.descTopo + 1 && acima.descTopo - acima.textoBase < 80;
  assert.ok(certo, `${nome}: a Descrição no lugar dela, junto do roteiro (${JSON.stringify(acima)})`);
  const medidas = await secao.evaluate((e) => {
    const c = getComputedStyle(e);
    const papel = getComputedStyle(e.closest('.card-aberto')).backgroundColor;
    const texto = e.querySelector('.cu-descricao-texto');
    const coluna = e.closest('.cu-lado-rola, .cu-rola, .cu-texto-col').getBoundingClientRect();
    const b = e.getBoundingClientRect();
    return { fundo: c.backgroundColor, papel, borda: parseFloat(c.borderLeftWidth), sombra: c.boxShadow, fonte: getComputedStyle(texto).fontSize, dentro: b.left >= coluna.left - 0.5 && b.right <= coluna.right + 0.5, rotulo: e.querySelector('h3')?.textContent };
  });
  assert.notEqual(medidas.fundo, medidas.papel, `${nome}: o fundo levemente tingido (${JSON.stringify(medidas)})`);
  assert.ok(medidas.borda <= 1 && !/inset/.test(medidas.sombra), `${nome}: sem faixa na borda`);
  assert.equal(medidas.fonte, '16.5px', `${nome}: o texto maior`);
  assert.ok(medidas.dentro, `${nome}: o bloco não passa da coluna`);
  assert.equal(medidas.rotulo, 'Descrição');
  assert.equal((await secao.locator('.cu-descricao').innerText()).includes('Salva sozinha'), false, `${nome}: sem texto explicativo`);
  assert.ok((await secao.locator('.cu-descricao ul li').count()) >= 1, `${nome}: a lista, com o marcador`);
  assert.equal(await secao.locator('.cu-descricao ul').evaluate((e) => getComputedStyle(e).listStyleType), 'disc', `${nome}: o marcador da lista`);
  if (tela !== 'tablet') {
    await secao.scrollIntoViewIfNeeded();
    // o ponteiro fora do card, para a captura não pegar o hover
    if (tela === 'computador') await p.mouse.move(2, 2);
    if (capturar) await capturar('descricao');
  }
}

/** #349: o roteiro aparece uma vez só no card: não entra nos Anexos (nem na conta). #408 (a C do #409): o texto do roteiro
    fica no card (à esquerda; no celular, a seção que recolhe), e o "Roteiro · Ver" sai: o "abrir a revisão" no pé do texto
    abre a tela do roteiro, e o voltar traz o card de volta. */
async function oRoteiroUmaVez({ p, painel, secao, nome, capturar }) {
  assert.equal(await secao.locator('.cu-anexo.roteiro, .cu-anexo-miniatura.roteiro').count(), 0, `${nome}: o roteiro não está nos anexos`);
  assert.doesNotMatch((await secao.locator('.cu-rotulo').innerText()).trim(), /roteiro/i, `${nome}: nada de "roteiro" ao lado de Anexos`);
  assert.equal(await painel.locator('.cu-secao[data-secao="roteiro"]').count(), 0, `${nome}: sem o "Roteiro · Ver" da ficha`);
  // "roteiro" uma vez só nas colunas do card (o título do texto), fora os nomes dos arquivos anexados
  const vezes = await painel.locator('.cu-corpo-do-card').evaluate((c) => {
    const copia = c.cloneNode(true);
    copia.querySelectorAll('.cu-anexo').forEach((a) => a.remove());
    document.body.append(copia);
    const t = copia.innerText;
    copia.remove();
    return (t.match(/roteiro/gi) ?? []).length;
  });
  assert.equal(vezes, 1, `${nome}: "roteiro" uma vez só no card (${vezes})`);
  // no celular, a seção do texto começa recolhida, com o resumo; aberta, o texto e o pé
  const doTexto = painel.locator('.cu-secao[data-secao="texto"]');
  if (await doTexto.count()) {
    if (await doTexto.evaluate((e) => e.classList.contains('fechada'))) {
      assert.match((await doTexto.locator('.cu-resumo').innerText()).trim(), /^\d+ artes? · v\d+/, `${nome}: o resumo do texto recolhido`);
      await doTexto.locator('.cu-rotulo button').click();
    }
    await doTexto.locator('.cu-dobra:not(.fechada)').waitFor();
  }
  const abrir = painel.locator('.cu-texto-pe .cu-texto-revisao');
  assert.equal((await abrir.innerText()).trim(), 'abrir a revisão', `${nome}: o "abrir a revisão"`);
  assert.match((await painel.locator('.cu-texto-pe .cu-texto-redator').innerText()).replace(/\s+/g, ' ').trim(), /Redator.*Rita/i, `${nome}: o redator no pé do texto`);
  await capturar('roteiro-no-texto');
  const tituloAntes = (await painel.locator('.cu-titulo-linha').first().innerText()).trim();
  await abrir.click();
  await p.locator('article.folha .texto').waitFor({ timeout: 15000 });
  const voltar = p.locator('.topo .aberto-voltar');
  await voltar.waitFor();
  assert.equal((await voltar.innerText()).trim(), 'Produções', `${nome}: o voltar diz o destino`);
  await capturar('roteiro-aberto-pelo-ver');
  // o voltar traz as Produções com o card aberto de novo
  await voltar.click();
  // #417: no celular, a seção do texto volta recolhida, com o pé também na linha dela (dois no DOM): basta um
  await painel.locator('.cu-texto-pe .cu-texto-revisao').first().waitFor({ state: 'attached', timeout: 15000 });
  await capturar('de-volta-ao-card');
  // o card reaberto é o mesmo de antes: o título com o código das versões ("(A)")
  assert.equal((await painel.locator('.cu-titulo-linha').first().innerText()).trim(), tituloAntes, `${nome}: o título do card reaberto igual ao de antes`);
}

/**
 * #366: a Lia sem a escala da arte (o padrão sem turno): a diária da Festa é "sem escala", com o nome dela no title, só
 * para a arte; o editor não vê as diárias. Nas duas visões, no computador e no celular, no claro e no escuro, com as
 * capturas. A escala volta no fim. Os designers da peça são os de agora e os que já entraram e saíram (#225): na
 * sequência toda, o card aberto (#160) atribui o Caio à Festa e tira de novo; #394: como ele ficou menos de 1 hora (pegou
 * e saiu), não entra no title.
 */
async function semEscalaNoCard(navegador, url, api, db, festaId) {
  // (#225: o Caio conta se já entrou na Festa, mesmo tendo saído; #394: mas não quando ficou menos de 1 hora, pegou e
  // saiu, como o card aberto faz na sequência toda)
  const idas = db.prepare("SELECT tipo, quando FROM eventos WHERE producao_id = ? AND ((tipo = 'designer-entrou' AND depois = 'Caio Prates') OR (tipo = 'designer-saiu' AND antes = 'Caio Prates')) ORDER BY quando").all(festaId);
  let caioFicou = 0;
  for (let i = 0; i < idas.length; i++) if (idas[i].tipo === 'designer-entrou') caioFicou += Date.parse(idas[i + 1]?.tipo === 'designer-saiu' ? idas[i + 1].quando : new Date().toISOString()) - Date.parse(idas[i].quando);
  const caioConta = idas.length > 0 && caioFicou >= 3_600_000;
  const titulo = `Sem escala: ${caioConta ? 'Lia Moraes e Caio Prates' : 'Lia Moraes'}`;
  const padrao = (corpo) => fetch(`${api}/escala-da-arte/padrao`, { method: 'PUT', headers: { 'cf-access-authenticated-user-email': CHEFE, 'content-type': 'application/json' }, body: JSON.stringify({ email: LIA, ...corpo }) });
  assert.equal((await padrao({ turno: null, dias: [] })).status, 200, 'a Lia sem escala');
  for (const funcao of ['designer', 'editor'])
    for (const [tela, opcoes] of [['computador', { viewport: { width: 1440, height: 900 } }], ['celular', devices['iPhone 13']]])
      for (const tema of esquemasDaRodada()) {
        const nome = `${funcao}-${tela}-${tema === 'dark' ? 'escuro' : 'claro'}`;
        const { ctx, p, erros } = await abrir(navegador, url, { ...opcoes, colorScheme: tema }, '#/designer/producoes', { email: funcao === 'designer' ? LIA : EDU });
        await p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
        const sp = p.locator('.prod-bloco.recolhido[data-praca="SP"]');
        if (await sp.count()) {
          await (tela === 'celular' ? sp.tap() : sp.click());
          await p.locator('.prod-bloco:not(.recolhido)[data-praca="SP"]').waitFor();
        }
        const festa = cardDe(p, 'Festa na Praça').locator('.prod-claquete');
        await festa.scrollIntoViewIfNeeded();
        await (tela === 'celular' ? festa.tap() : festa.click());
        const painel = p.getByRole('dialog');
        await painel.locator(':is(.cu-colunas, .cu-corpo-do-card)').waitFor();
        await painel.locator('.cu-linha .cu-praca').waitFor();
        if (funcao === 'designer') {
          const diaria = painel.locator('.cu-linha .cu-diarias');
          await diaria.waitFor();
          assert.equal(await diaria.textContent(), 'sem escala', `${nome}: "sem escala", e não 0`);
          assert.equal(await diaria.getAttribute('data-dica'), titulo, `${nome}: quem está sem escala no title`);
        } else assert.equal(await painel.locator('.cu-diarias').count(), 0, `${nome}: o editor não vê as diárias`);
        await semRolagemDeLado(p, `${nome}: o card sem escala`);
        await capturarOCard(p, `366-sem-escala-${nome}`);
        assert.deepEqual(erros, []);
        await ctx.close();
      }
  assert.equal((await padrao({ turno: 'manha', dias: [0, 1, 2, 3, 4, 5, 6] })).status, 200, 'a escala da Lia de volta');
  console.log('ok (#366): sem a escala da arte, a diária é "sem escala", com quem está sem escala no title; o editor não vê');
}

/**
 * #383: o papel da Lia (o Produtor do design) sem ponto: a escala dela só com os dias (todos), e a Festa, que ela pegou
 * há dois dias, conta 1 diária inteira por dia trabalhado, sem fração de hora; #394: a ponta (anteontem, ou hoje) só
 * conta com meio dia ou mais: ontem e uma das pontas, "2 diárias até agora" (às 12h em ponto, as duas). O editor não vê as diárias. Nas duas visões, no computador e no celular, no claro e no escuro, com as capturas.
 * A marca e a escala voltam no fim.
 */
async function semPontoNoCard(navegador, url, api) {
  const comoChefe = (caminho, corpo, method = 'POST') => fetch(`${api}${caminho}`, { method, headers: { 'cf-access-authenticated-user-email': CHEFE, 'content-type': 'application/json' }, body: JSON.stringify(corpo) });
  const ponto = (liga) => comoChefe('/configuracao/papeis', { acao: 'ponto', papel: 'produtor', liga });
  const desligou = await ponto(false);
  assert.equal(desligou.status, 200, await desligou.clone().text());
  assert.equal((await desligou.json()).papel.batePonto, false, 'o Produtor do design sem ponto');
  const padrao = await comoChefe('/escala-da-arte/padrao', { email: LIA, turno: 'manha', dias: [0, 1, 2, 3, 4, 5, 6] }, 'PUT');
  assert.equal((await padrao.json()).padrao.turno, null, 'sem ponto, o padrão guarda só os dias');
  // #394: o pegou foi há 48 horas: a ponta de anteontem tem 24h menos a hora de agora; a de hoje, a hora de agora
  const [hh, mm] = new Date().toLocaleTimeString('en-GB', { timeZone: 'America/Sao_Paulo', hour12: false }).split(':').map(Number);
  const agoraEmHoras = hh + mm / 60;
  const esperadas = 1 + (24 - agoraEmHoras >= 12 ? 1 : 0) + (agoraEmHoras >= 12 ? 1 : 0);
  for (const funcao of ['designer', 'editor'])
    for (const [tela, opcoes] of [['computador', { viewport: { width: 1440, height: 900 } }], ['celular', devices['iPhone 13']]])
      for (const tema of esquemasDaRodada()) {
        const nome = `${funcao}-${tela}-${tema === 'dark' ? 'escuro' : 'claro'}`;
        const { ctx, p, erros } = await abrir(navegador, url, { ...opcoes, colorScheme: tema }, '#/designer/producoes', { email: funcao === 'designer' ? LIA : EDU });
        await p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
        const sp = p.locator('.prod-bloco.recolhido[data-praca="SP"]');
        if (await sp.count()) {
          await (tela === 'celular' ? sp.tap() : sp.click());
          await p.locator('.prod-bloco:not(.recolhido)[data-praca="SP"]').waitFor();
        }
        const festa = cardDe(p, 'Festa na Praça').locator('.prod-claquete');
        await festa.scrollIntoViewIfNeeded();
        await (tela === 'celular' ? festa.tap() : festa.click());
        const painel = p.getByRole('dialog');
        await painel.locator(':is(.cu-colunas, .cu-corpo-do-card)').waitFor();
        await painel.locator('.cu-linha .cu-praca').waitFor();
        if (funcao === 'designer') {
          const diaria = painel.locator('.cu-linha .cu-diarias');
          await diaria.waitFor();
          assert.equal(await diaria.textContent(), `${esperadas} diárias até agora`, `${nome}: um dia inteiro por dia trabalhado; a ponta, com meio dia ou mais`);
        } else assert.equal(await painel.locator('.cu-diarias').count(), 0, `${nome}: o editor não vê as diárias`);
        await semRolagemDeLado(p, `${nome}: o card sem ponto`);
        await capturarOCard(p, `383-sem-ponto-${nome}`);
        assert.deepEqual(erros, []);
        await ctx.close();
      }
  assert.equal((await ponto(true)).status, 200, 'o ponto do Produtor do design de volta');
  assert.equal((await comoChefe('/escala-da-arte/padrao', { email: LIA, turno: 'manha', dias: [0, 1, 2, 3, 4, 5, 6] }, 'PUT')).status, 200, 'a escala da Lia de volta');
  console.log(`ok (#383, #394): o papel sem ponto conta 1 diária inteira por dia trabalhado no card, a ponta com meio dia ou mais ("${esperadas} diárias até agora"); o editor não vê`);
}

/**
 * #233, o card aberto universal nas Produções, nos dois papéis. A designer (a Lia, Produtora do design) vê as Artes, as
 * Alterações e os Anexos na coluna larga, a ficha e o resto ao lado; o fogo; os três caminhos (as bases, a saída da arte
 * em destaque e o projeto), sem a troca Windows / Mac, pela atração do cadastro, e sem atração o pedaço que falta
 * tracejado, com "Ligar a atração" (ligada, os caminhos entram); o redator no Roteiro com a bolinha e o balão; o "Ver o
 * roteiro" à vista mesmo com a seção fechada; o card guarda, por pessoa, a seção fechada; o ícone do Trello. O editor
 * (o Edu, papel Editor) vê a Edição e editor, os Caminhos e o Roteiro na larga; sem o fogo, sem o projeto, sem o Trello,
 * sem o Entregar; a atração, as campanhas e os designers só para ler. No computador, no tablet e no celular, no claro
 * e no escuro, com as capturas.
 */
async function oCardUniversal(navegador, url, db, api, trelloFalso, chamadasAoTrello = []) {
  db.prepare("UPDATE usuarios SET papel = 'produtor' WHERE email = ?").run(LIA);
  db.prepare("INSERT INTO usuarios (email, nome, visto_em, papel, papel_por, papel_em) VALUES (?, 'Edu Lopes', '', 'editor', 'teste', ?) ON CONFLICT (email) DO UPDATE SET papel = 'editor'").run(EDU, new Date().toISOString());
  db.prepare("UPDATE producoes SET atracao = NULL, designers = '[]' WHERE claquete LIKE 'Festa na Praça%'").run();
  // as diárias (#225): a Lia na escala da arte (de manhã, todo dia) e pegou a Festa há dois dias
  const escala = await fetch(`${api}/escala-da-arte/padrao`, { method: 'PUT', headers: { 'cf-access-authenticated-user-email': CHEFE, 'content-type': 'application/json' }, body: JSON.stringify({ email: LIA, turno: 'manha', dias: [0, 1, 2, 3, 4, 5, 6] }) });
  assert.equal(escala.status, 200, 'a escala da arte da Lia');
  const festaId = db.prepare("SELECT id FROM producoes WHERE claquete LIKE 'Festa na Praça%'").get().id;
  const haDois = new Date(Date.now() - 2 * 86_400_000).toISOString();
  db.prepare("INSERT INTO eventos (id, producao_id, tipo, depois, quem_nome, quando, anotado_em) VALUES ('ev-e2e-diarias', ?, 'designer-entrou', 'Lia Moraes', 'Lia Moraes', ?, ?) ON CONFLICT (id) DO NOTHING").run(festaId, haDois, haDois);
  const TELAS = [
    ['computador', { viewport: { width: 1440, height: 900 } }],
    ['tablet', devices['iPad Mini']],
    ['celular', devices['iPhone 13']],
  ];
  const unhas = (painel) => painel.evaluate((raiz) => [...raiz.querySelectorAll('*')].filter((e) => { const c = getComputedStyle(e); return parseFloat(c.borderLeftWidth) > 1 || /inset \d{2,}px 0/.test(c.boxShadow) || parseFloat(c.borderInlineStartWidth) > 1; }).map((e) => e.className));
  let n = 80;
  for (const funcao of ['designer', 'editor'])
    for (const [tela, opcoes] of TELAS)
      for (const tema of esquemasDaRodada()) {
        const nome = `${funcao}-${tela}-${tema === 'dark' ? 'escuro' : 'claro'}`;
        const celular = tela === 'celular';
        const { ctx, p, erros, aoTrello } = await abrir(navegador, url, { ...opcoes, colorScheme: tema }, '#/designer/producoes', { email: funcao === 'designer' ? LIA : EDU });
        const tocar = (l) => (celular || tela === 'tablet' ? l.tap() : l.click());
        const abrirAFesta = async () => {
          await p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
          // a praça SP recolhida (o que não cabe) abre antes
          const sp = p.locator('.prod-bloco.recolhido[data-praca="SP"]');
          if (await sp.count()) {
            await tocar(sp);
            await p.locator('.prod-bloco:not(.recolhido)[data-praca="SP"]').waitFor();
          }
          const festa = cardDe(p, 'Festa na Praça').locator('.prod-claquete');
          await festa.scrollIntoViewIfNeeded();
          await tocar(festa);
        };
        await abrirAFesta();
        const painel = p.getByRole('dialog');
        const card = painel.locator('.cu');
        await card.locator(':is(.cu-colunas, .cu-corpo-do-card)').waitFor();
        // as medidas do cabeçalho (o Status, o balão da conversa) só depois de o card terminar de crescer: no meio da
        // abertura (a escala de 0,98), o Status ficava uns pixels acima da área que rola
        await p.locator('.card-aberto').evaluate((e) => Promise.all(e.getAnimations({ subtree: true }).filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished.catch(() => {}))));
        // (para o editor, as Artes ficam fechadas ao lado: estão na página, recolhidas)
        await painel.locator('.cu-secao[data-secao="artes"] .pa-arte').first().waitFor({ state: 'attached' });
        assert.equal(await card.getAttribute('data-funcao'), funcao, `${nome}: a função de quem olha`);
        // a ordem: as da função primeiro (#441: uma lista só, a `ORDEM` da função, na coluna das seções)
        const primeiras = await painel.locator(':is(.cu-lado-rola, .cu-rola) > .cu-secao:not([data-secao="texto"])').evaluateAll((l) => l.map((e) => e.dataset.secao));
        // a Descrição (#253), quando tem texto, vem antes de todas; vazia, é só o "+ descrição" no mesmo lugar
        // #260: os Caminhos na larga também para a designer; a Edição e editor só com a claquete na Pauta
        // #459 e #501: as Alterações dentro do Design (a seção 'artes'); a ordem de cada card aprovado
        // #408 (a C do #409): com o texto do roteiro, o "Roteiro · Ver" sai (o redator e o "abrir a revisão" ficam no pé do texto)
        await painel.locator('.cu-texto-caixa .texto').waitFor({ state: 'attached' });
        const comTexto = await card.evaluate((e) => e.classList.contains('com-texto'));
        assert.ok(comTexto, `${nome}: a Festa tem o texto do roteiro no card`);
        assert.deepEqual(primeiras.filter((x) => x !== 'descricao' && x !== 'edicao'), funcao === 'designer' ? ['artes', 'caminhos', 'anexos'] : ['caminhos', 'artes', 'anexos'], `${nome}: a coluna do card`);
        // #441: a ficha (Campanhas, Designers, PRAZO) na cabeça, por cima do corpo
        const [ficha, corpo] = await Promise.all(['.cu-cab-ficha', '.cu-corpo-do-card'].map(async (c) => (await painel.locator(c).waitFor(), painel.locator(c).boundingBox())));
        assert.ok(ficha.y + ficha.height <= corpo.y + 1, `${nome}: a ficha na cabeça (${JSON.stringify([ficha, corpo])})`);
        // #459: o card do editor é uma coluna só em toda tela (o Roteiro entre as seções)
        if (funcao === 'editor') assert.equal(await painel.locator('.cu-texto-col').count(), 0, `${nome}: o editor numa coluna só`);
        else if (tela !== 'celular') {
          // #441: o texto à esquerda e as seções à direita, cada um rolando por dentro; o fim do texto e o corte da coluna
          // das seções na mesma altura
          const [texto, caixa, lado] = await Promise.all(['.cu-texto-col', '.cu-texto-col > .cu-texto-caixa', '.cu-lado-rola'].map((c) => painel.locator(c).boundingBox()));
          assert.ok(texto.x + texto.width <= lado.x + 1, `${nome}: o texto à esquerda das seções (${JSON.stringify([texto, lado])})`);
          assert.ok(Math.abs(caixa.y + caixa.height - (lado.y + lado.height)) <= 1, `${nome}: o fim do texto no corte das seções (${JSON.stringify([caixa, lado])})`);
        } else assert.equal(await painel.locator('.cu-rola').count(), 1, `${nome}: uma rolagem só`);
        // o cabeçalho: o estado com a bolinha, a claquete no título (o clique edita o apelido), a praça e "vai ao ar"
        assert.match(await painel.locator('.cu-sobre').textContent(), /Entrada|Produzindo|Entregue/);
        assert.match(await painel.locator('#prod-aberta-titulo').textContent(), /Festa na Praça/);
        assert.equal(await painel.locator('.cu-linha .cu-praca').textContent(), 'SP');
        assert.equal(await painel.locator('.cda-sistema').count(), 0, `${nome}: sem a troca Windows / Mac`);
        // #349: a linha do tempo vem recolhida; o balão da conversa inteiro, dentro da área que rola; o Status (as
        // etiquetas da arte) é a mesma peça do balão da conversa, no mesmo tamanho e fundo
        assert.equal(await painel.getByRole('button', { name: 'Linha do tempo', exact: true }).getAttribute('aria-expanded'), 'false', `${nome}: a linha do tempo recolhida`);
        const [conversa, area] = await Promise.all([painel.locator('.cu-conversa').boundingBox(), p.locator('.card-aberto-rolar').boundingBox()]);
        assert.ok(conversa.y >= area.y + 2, `${nome}: o balão da conversa inteiro (${JSON.stringify([conversa, area])})`);
        const botaoDoStatus = painel.getByRole('button', { name: 'Status' });
        // #459 e #501: no celular, o Status vai para o menu "…" do card
        assert.equal(await botaoDoStatus.count(), funcao === 'designer' && !celular ? 1 : 0, `${nome}: o Status para quem atribui arte`);
        if (funcao === 'designer' && celular) assert.ok((await itensDoMenuDoCard(painel)).some((i) => i.nome === 'Status'), `${nome}: o Status no menu do card`);
        if (funcao === 'designer' && !celular) {
          const [st, cv] = await Promise.all([botaoDoStatus, painel.locator('.cu-conversa')].map((l) => l.evaluate((e) => { const r = e.getBoundingClientRect(); const c = getComputedStyle(e); const i = e.querySelector('svg').getBoundingClientRect(); return { h: Math.round(r.height), fundo: c.backgroundColor, icone: Math.round(i.width), centro: Math.abs(r.top + r.height / 2 - (i.top + i.height / 2)) <= 1 }; })));
          assert.deepEqual(st, cv, `${nome}: o Status no mesmo peso e tamanho do balão da conversa`);
          assert.ok(await botaoDoStatus.boundingBox().then((b) => b.y >= area.y + 2), `${nome}: o Status inteiro`);
        }
        // as diárias da peça (#225), discretas, só para a arte (e a coordenação); a peça em andamento, "até agora"
        if (funcao === 'designer') assert.match(await painel.locator('.cu-linha .cu-diarias').textContent(), /^\d+(,\d+)? diárias? até agora$/);
        else assert.equal(await painel.locator('.cu-diarias').count(), 0, `${nome}: o editor não vê as diárias`);
        // o tempo e o selo do roteiro, à vista (o editor fecha a chamada no tempo). #441: na linha da versão do texto (no
        // celular, recolhido, ao lado de "Texto do roteiro")
        // (#459: o Roteiro do editor também começa recolhido, entre as seções)
        const textoRecolhido = (await painel.locator('.cu-secao[data-secao="texto"].fechada').count()) > 0;
        assert.equal(await painel.locator(textoRecolhido ? '.cu-secao[data-secao="texto"] > .cu-rotulo .cu-tempo-da-chamada' : '.cu-texto-sobre .cu-tempo-da-chamada').textContent(), "até 30''");
        // #471 (c8d9463): no celular, recolhido, o selo é o chip da barra do texto ("selo: A12"), que some se a linha não couber
        if (textoRecolhido) assert.match(await painel.locator('.cu-secao[data-secao="texto"] .cu-barra-selo').textContent(), /A12$/);
        else assert.equal(await painel.locator('.cu-texto-sobre .cu-selo').textContent(), 'A12');
        // sem atração (a Novela, uma vez, pela designer): o pedaço que falta tracejado, depois da raiz das atrações, e o
        // convite; ligada a atração, os caminhos entram animados
        if (funcao === 'designer' && tela === 'computador' && tema === 'light') {
          await p.keyboard.press('Escape');
          await painel.waitFor({ state: 'detached' });
          const novela = cardDe(p, 'Novela Sinfonia').locator('.prod-claquete');
          await novela.scrollIntoViewIfNeeded();
          await tocar(novela);
          // #294: sem atração e sem caminho digitado, os campos dos caminhos aparecem vazios: nada montado pela metade,
          // sem as lacunas, sem caminho de exemplo e sem frase; o copiar travado
          const secaoDosCaminhos = painel.locator('.cu-secao[data-secao="caminhos"]');
          await secaoDosCaminhos.locator('.cdc-caminho[data-vazio]').first().waitFor();
          assert.deepEqual(await secaoDosCaminhos.locator('.cdc-caminho').evaluateAll((l) => l.map((e) => [e.dataset.caminho, e.hasAttribute('data-vazio')])), [['base', true], ['saida', true], ['projeto', true]], `${nome}: os três campos, vazios`);
          assert.equal(await secaoDosCaminhos.locator('.cdc-falta, .cdc-linha, .vazio-a-mao').count(), 0, `${nome}: sem lacuna e sem caminho pela metade`);
          assert.doesNotMatch(await secaoDosCaminhos.innerText(), /Ligue a atração|sem caminhos|categoria|arte-ficticia/i, `${nome}: sem frase e sem exemplo`);
          assert.ok(await secaoDosCaminhos.locator('.cdc-caminho[data-vazio] .copiar-caminho-icone').evaluateAll((l) => l.length === 3 && l.every((b) => b.disabled)), `${nome}: o copiar travado no campo vazio`);
          for (const campo of ['Bases · EDIT RJ', 'Saída da arte', 'Projeto']) assert.equal(await secaoDosCaminhos.getByRole('combobox', { name: `O caminho: ${campo}` }).inputValue(), '', `${campo}: o campo aberto, vazio`);
          await capturarOCard(p, `${n++}-sem-atracao-${nome}`);
          // #300: o convite sem a frase de explicação, só o botão
          assert.equal((await painel.locator('.cu-convite').innerText()).trim(), 'Ligar a atração', 'o convite sem texto explicativo');
          // #294: digitar direto no campo, com o autocompletar: o começo conhecido pelo que se digita, o Tab aceita e as
          // pastas seguintes já se oferecem; nada se preenche sozinho
          const campoDaSaida = secaoDosCaminhos.getByRole('combobox', { name: 'O caminho: Saída da arte' });
          await campoDaSaida.click();
          assert.equal(await campoDaSaida.getAttribute('aria-expanded'), 'false', 'o campo vazio não abre a lista sozinho');
          await campoDaSaida.pressSequentially('ar');
          await secaoDosCaminhos.getByRole('option', { name: /arte-ficticia/ }).first().waitFor();
          await campoDaSaida.press('Tab');
          assert.equal(await campoDaSaida.inputValue(), '\\\\arte-ficticia\\', 'o Tab aceita o começo, com a barra no fim');
          await secaoDosCaminhos.getByRole('option', { name: 'PROMO' }).waitFor();
          await campoDaSaida.press('Tab');
          assert.equal(await campoDaSaida.inputValue(), '\\\\arte-ficticia\\PROMO');
          await campoDaSaida.pressSequentially('\\AV');
          assert.equal(await campoDaSaida.getAttribute('aria-expanded'), 'false', 'sem pasta conhecida que comece assim, nada');
          await campoDaSaida.pressSequentially('ULSOS');
          await campoDaSaida.press('Enter');
          await secaoDosCaminhos.locator('.cda-saida[data-completo][data-ajustado]').waitFor();
          assert.equal((await secaoDosCaminhos.locator('.cda-saida .cdc-texto').getAttribute('aria-label')).replace(/\s/g, ''), '\\\\arte-ficticia\\PROMO\\AVULSOS');
          // digitado, ele fica: o card aberto de novo mostra a saída; as bases e o projeto continuam vazios
          await p.keyboard.press('Escape');
          await painel.waitFor({ state: 'detached' });
          await tocar(novela);
          await painel.locator('.cda-saida[data-completo][data-ajustado]').waitFor();
          assert.deepEqual(await secaoDosCaminhos.locator('.cdc-caminho[data-vazio]').evaluateAll((l) => l.map((e) => e.dataset.caminho)), ['base', 'projeto'], `${nome}: só o digitado deixa de ser vazio`);
          db.prepare("UPDATE producoes SET caminhos_a_mao = NULL WHERE claquete LIKE 'Novela Sinfonia%'").run();
          await p.keyboard.press('Escape');
          await painel.waitFor({ state: 'detached' });
          await tocar(novela);
          await secaoDosCaminhos.locator('.cda-saida[data-vazio]').waitFor();
          // #300: os "+ …" (o BotaoDeIncluir) sem sublinhado; ele aparece no hover e no foco do teclado, com o foco à vista
          const sublinhado = (l) => l.evaluate((e) => getComputedStyle(e).textDecorationLine);
          const maisArte = painel.getByRole('button', { name: '+ arte' });
          for (const rotulo of ['+ descrição', '+ arte', '+ alteração']) assert.equal(await sublinhado(painel.getByRole('button', { name: rotulo })), 'none', `${rotulo} sem sublinhado`);
          await maisArte.hover();
          assert.equal(await sublinhado(maisArte), 'underline', 'o sublinhado no hover');
          await p.mouse.move(2, 2);
          assert.equal(await sublinhado(maisArte), 'none');
          await painel.getByRole('button', { name: '+ descrição' }).focus();
          await p.keyboard.press('Tab');
          await p.keyboard.press('Shift+Tab');
          const foco = await painel.getByRole('button', { name: '+ descrição' }).evaluate((e) => ({ foco: e.matches(':focus-visible'), contorno: getComputedStyle(e).outlineStyle, linha: getComputedStyle(e).textDecorationLine }));
          assert.deepEqual(foco, { foco: true, contorno: 'solid', linha: 'underline' }, 'o foco do teclado à vista, com o sublinhado');
          await painel.locator('.cu-convite').getByRole('button', { name: 'Ligar a atração' }).click();
          await painel.getByRole('textbox', { name: 'Buscar atração' }).fill('festa');
          await painel.getByRole('option', { name: 'Festa na Praça' }).click();
          // #294: ligada a atração, os campos se preenchem pela regra, com as partes entrando
          await painel.locator('.cdc-caminho.novo').first().waitFor();
          await painel.locator('.cda-saida[data-completo]').waitFor();
          assert.equal(await secaoDosCaminhos.locator('.cdc-caminho[data-vazio]').count(), 0, `${nome}: ligada a atração, nenhum vazio`);
          await p.keyboard.press('Escape');
          await painel.waitFor({ state: 'detached' });
          db.prepare("UPDATE producoes SET atracao = NULL WHERE claquete LIKE 'Novela Sinfonia%'").run();
          await abrirAFesta();
          await painel.locator('.cda-saida[data-completo]').waitFor();
          // #349: o título usa a largura do card e só quebra quando não cabe: a claquete do exemplo numa linha
          await painel.locator('button.cu-titulo').click();
          await painel.getByRole('textbox', { name: 'Apelido da claquete' }).fill('VC NO BBB 1/12 (H)');
          await p.keyboard.press('Enter');
          const titulo = painel.locator('button.cu-titulo');
          await titulo.filter({ hasText: 'VC NO BBB 1/12' }).waitFor();
          const linhasDoTitulo = await titulo.evaluate((e) => { const r = document.createRange(); r.selectNodeContents(e); const tops = [...r.getClientRects()].filter((x) => x.width > 1).map((x) => x.top).sort((a, b) => a - b); return tops.filter((t, i) => !i || t - tops[i - 1] > 8).length; });
          assert.equal(linhasDoTitulo, 1, `${nome}: o título numa linha (${linhasDoTitulo})`);
          await capturarOCard(p, `${n++}-titulo-numa-linha-${nome}`);
          await painel.locator('.cu-original').getByRole('button', { name: 'voltar ao original' }).click();
          await painel.locator('.cu-original').waitFor({ state: 'detached' });
          // o estado do cabeçalho é um controle (#233): o balão das etapas muda a da arte, com a caixinha do desfazer
          const status = painel.locator('.cu-status');
          const antes = (await status.textContent()).trim();
          const outra = antes === 'Produzindo' ? 'Entrada' : 'Produzindo';
          await status.click();
          const balao = p.locator('.cu-balao-status');
          await balao.waitFor();
          // #349: "Etapa da produção" no lugar de "A etapa da arte"
          assert.match(await balao.innerText(), /^Etapa da produção/, 'o título do menu da etapa');
          assert.deepEqual(await textos(balao.locator('li .n')), ['Entrada', 'Produzindo', 'Entregue']);
          assert.equal(await balao.locator('[aria-current="true"] .n').textContent(), antes, 'a etapa atual marcada');
          await capturarOCard(p, `${n++}-status-${nome}`);
          await balao.locator('li button', { hasText: outra }).click();
          await painel.locator('.cu-status', { hasText: outra }).waitFor();
          await p.locator('.desfazer', { hasText: `Mudou para ${outra}` }).waitFor();
          await p.locator('.desfazer').getByRole('button', { name: 'Desfazer' }).click();
          await painel.locator('.cu-status', { hasText: antes }).waitFor();
        }
        const caminhos = await painel.locator('.caminhos-do-card .cda-caminho').evaluateAll((l) => l.map((e) => e.dataset.caminho));
        assert.deepEqual(caminhos, funcao === 'designer' ? ['base', 'saida', 'projeto'] : ['base', 'saida'], `${nome}: o editor não vê o projeto`);
        assert.equal((await painel.locator('.cda-saida .cdc-texto').getAttribute('aria-label')).replace(/\s/g, ''), '\\\\arte-ficticia\\PROMO\\OUTPUT\\FESTANAPRAÇA');
        // #349: o projeto é só a pasta, sem o nome do arquivo (.aep), no que se vê e no que se copia
        if (funcao === 'designer') {
          assert.equal((await painel.locator('.cda-projeto .cdc-texto').getAttribute('aria-label')).replace(/\s/g, ''), '\\\\arte-ficticia\\PROMO\\PROJETOS\\FESTANAPRAÇA');
          assert.doesNotMatch(await painel.locator('.cda-projeto').innerText(), /\.aep/i, `${nome}: o projeto sem o .aep`);
        }
        assert.doesNotMatch(await painel.locator('.cda-base .cdc-texto').getAttribute('aria-label'), /\(A\)/, `${nome}: as bases sem o código das versões`);
        // o fogo (#501, #515): ver é indiferente; mudar, só quem é da arte (o do editor, quando aparece, fica desabilitado)
        const fogos = await painel.locator('.cu-secao[data-secao="artes"] .cx').evaluateAll((l) => l.map((b) => !b.disabled));
        if (funcao === 'designer') assert.ok(fogos.length > 0 && fogos.every(Boolean), `${nome}: a arte muda o fogo`);
        else assert.ok(!fogos.some(Boolean), `${nome}: o editor não muda o fogo`);
        // #408: o "abrir a revisão" no pé do texto (no celular, dentro da seção do texto, recolhida de início); sem o Roteiro.
        // #417: no celular, com a seção recolhida, o mesmo pé também está na linha dela (dois no DOM): basta um
        await painel.locator('.cu-texto-pe .cu-texto-revisao').first().waitFor({ state: 'attached' });
        assert.equal(await painel.locator('.cu-secao[data-secao="roteiro"]').count(), 0, `${nome}: sem o "Roteiro · Ver"`);
        // o Trello: o ícone só para quem é da arte (e para a coordenação)
        assert.equal((await itensDoMenuDoCard(painel)).filter((i) => i.nome === 'Abrir no Trello').length, funcao === 'designer' ? 1 : 0, `${nome}: o Trello no menu "…"`);
        // o estado: a arte muda pelo cabeçalho; o editor, fora da Pauta, só lê
        assert.equal(await painel.locator('.cu-status').count(), funcao === 'designer' ? 1 : 0, `${nome}: o estado como controle`);
        // o pé: o Entregar e o Voltar são da arte
        assert.equal(await painel.locator('.cu-pe .prod-mudar').count() > 0, funcao === 'designer', `${nome}: a etapa só para a arte`);
        // a ficha: o editor só lê (sem o "+", sem o seletor da atração)
        assert.equal(await painel.getByRole('button', { name: 'Atribuir um designer' }).count(), funcao === 'designer' ? 1 : 0, `${nome}: o "+" dos designers`);
        assert.equal(await painel.locator(':is(.cu-ficha, .cu-cab-atracao) .pa-valor').isDisabled(), funcao === 'editor', `${nome}: o seletor da atração`);
        assert.equal(await painel.getByRole('button', { name: 'Ligar a uma campanha' }).count(), funcao === 'designer' ? 1 : 0, `${nome}: o "+ campanha"`);
        if (tela === 'computador' && tema === 'light') {
          // o redator (#408: no pé do texto): a bolinha e o balão da pessoa (o lugar da foto e o nome completo); o editor
          // não tira ninguém
          // (#459: com o Roteiro recolhido, o redator da barra; a caixa do texto fica dobrada)
          const rita = painel.locator('.cu-texto-pe .cu-pessoa:visible', { hasText: 'Rita' }).first();
          await rita.click();
          const balao = p.locator('.cu-balao-pessoa');
          await balao.waitFor();
          assert.match(await balao.textContent(), /Rita Sousa.*Redator.*a foto virá do Microsoft 365/);
          assert.equal(await balao.locator('.cu-tirar').count(), 0, 'o redator não sai pelo balão');
          await capturarOCard(p, `${n++}-balao-da-pessoa-${nome}`);
          await p.keyboard.press('Escape');
          await balao.waitFor({ state: 'detached' });
          // as alterações (#234): a lista própria, dentro do Design (#459); a designer e o editor incluem (o editor não
          // inclui arte do pedido)
          const design = painel.locator('.cu-secao[data-secao="artes"]');
          if (await design.evaluate((e) => e.classList.contains('fechada'))) await design.locator('.cu-rotulo button').click();
          await design.locator('.cu-dobra:not(.fechada)').waitFor();
          const secao = design.locator('.cu-sub-alteracoes');
          const texto = funcao === 'designer' ? 'sorteio dia 13' : 'selo a12';
          await secao.getByRole('button', { name: '+ alteração' }).click();
          await secao.getByRole('textbox', { name: 'O texto da alteração nova' }).fill(texto);
          await p.keyboard.press('Enter');
          const nova = secao.locator('li.alteracao', { hasText: texto.toUpperCase() });
          await nova.waitFor();
          assert.doesNotMatch(await nova.textContent(), /ALTERAÇÃO:/, 'a lista mostra a alteração sem o prefixo do checklist');
          assert.match(await secao.locator('.cu-conta').textContent(), /0 de \d/);
          assert.equal(await painel.getByRole('button', { name: '+ arte' }).count(), funcao === 'designer' ? 1 : 0, `${nome}: o editor não inclui arte do pedido`);
          // a nota: o balão de comentário da escrita, preso à alteração; escrita, o ícone fica cheio
          await nova.locator('.cu-nota').click();
          const balaoDaNota = secao.locator('.nota-da-alteracao .balao-comentario');
          await balaoDaNota.getByRole('textbox', { name: 'O seu comentário' }).fill(funcao === 'designer' ? 'Era dia 12: só troca a data.' : 'O selo mudou na grade.');
          await p.keyboard.press('Enter');
          await balaoDaNota.locator('.comentario-texto').waitFor();
          await nova.locator('.cu-nota.tem').waitFor();
          await capturarOCard(p, `${n++}-alteracoes-${nome}`);
          await balaoDaNota.getByRole('button', { name: 'Fechar a nota' }).click();
          if (funcao === 'designer') {
            // as etiquetas da arte (#237): a automática "Alteração" (a alteração não está pronta); pôr e tirar uma do quadro
            const sobre = painel.locator('.cu-sobre');
            await sobre.locator('.etiqueta-do-card.automatica', { hasText: 'Alteração' }).waitFor();
            // #349: na tela, as etiquetas da arte se chamam "Status"
            await sobre.getByRole('button', { name: 'Status' }).click();
            const balaoDasEtiquetas = p.locator('.cu-balao-etiquetas');
            assert.match(await balaoDasEtiquetas.innerText(), /^Status/, '#349: o balão se chama Status');
            assert.deepEqual(await textos(balaoDasEtiquetas.locator('li .n')), ['AGUARDANDO MATERIAL', 'CAIU'], 'as escolhas: as do quadro, sem o IGNORAR e sem as automáticas');
            await balaoDasEtiquetas.locator('li button', { hasText: 'AGUARDANDO MATERIAL' }).click();
            await sobre.locator('.etiqueta-do-card:not(.automatica)', { hasText: 'AGUARDANDO MATERIAL' }).waitFor();
            await p.locator('.desfazer', { hasText: 'Pôs a etiqueta' }).waitFor();
            // #391: o marcador (o status lido do Trello) saiu do cabeçalho: o Status não se repete
            assert.equal(await painel.locator('.cu-marcador').count(), 0, '#391: o cabeçalho do card aberto não repete o Status');
            await p.keyboard.press('Escape');
            await capturarOCard(p, `${n++}-etiquetas-arte-${nome}`);
            await p.locator('.desfazer').getByRole('button', { name: 'Desfazer' }).click();
            await sobre.locator('.etiqueta-do-card', { hasText: 'AGUARDANDO MATERIAL' }).waitFor({ state: 'detached' });
            // a automática troca: a alteração pronta tira a "Alteração"; a última arte marcada põe o "Em aprovação"
            await nova.locator('button.b').click();
            await sobre.locator('.etiqueta-do-card', { hasText: 'Alteração' }).waitFor({ state: 'detached' });
            const hoje = painel.locator('.cu-secao[data-secao="artes"] li.pa-arte', { hasText: 'HOJE' });
            await hoje.locator('button.b').click();
            await sobre.locator('.etiqueta-do-card.automatica', { hasText: 'Em aprovação' }).waitFor();
            await capturarOCard(p, `${n++}-etiqueta-automatica-${nome}`);
            await hoje.locator('button.b').click();
            await sobre.locator('.etiqueta-do-card', { hasText: 'Em aprovação' }).waitFor({ state: 'detached' });
            // de volta: a alteração por fazer (a "Alteração" volta)
            await nova.locator('button.b').click();
            await sobre.locator('.etiqueta-do-card.automatica', { hasText: 'Alteração' }).waitFor();
          }
          if (funcao === 'designer') {
            // o card guarda a seção fechada, por pessoa: fecha o Design (#459, as Artes), recarrega, continua fechada; e abre de novo
            await painel.locator('#cu-rotulo-artes').click();
            await painel.locator('.cu-secao[data-secao="artes"].fechada').waitFor();
            await p.waitForTimeout(300);
            await p.reload();
            await abrirAFesta();
            await painel.locator('.cu-secao[data-secao="artes"].fechada').waitFor();
            await painel.locator('.cu-texto-pe .cu-texto-revisao').waitFor();
            await painel.locator('#cu-rotulo-artes').click();
            await painel.locator('.cu-secao[data-secao="artes"]:not(.fechada)').waitFor();
            // a linha do tempo aberta, na largura toda
            await abrirOTempo(painel);
            await capturarOCard(p, `${n++}-linha-do-tempo-${nome}`);
            await painel.getByRole('button', { name: 'Linha do tempo', exact: true }).click();
          }
        }
        await osAnexos({ p, painel, funcao, tela, tema, nome, trelloFalso, capturar: (o) => capturarOCard(p, `${n++}-${o}-${nome}`) });
        if (tela === 'computador' && tema === 'light') await aDescricao({ p, painel, funcao, nome, db, festaId, chamadasAoTrello, capturar: (o) => capturarOCard(p, `${n++}-${o}-${nome}`) });
        await aDescricaoNaColuna({ p, painel, nome, tela, capturar: tela === 'tablet' ? null : (o) => capturarOCard(p, `${n++}-${o}-${nome}`) });
        if (celular) {
          await semRolagemDeLado(p, `${nome}: o card`);
          await p.locator('.card-aberto').evaluate((e) => Promise.all(e.getAnimations().map((a) => a.finished)));
          const caixa = await p.locator('.card-aberto').boundingBox();
          assert.ok(caixa.x <= 1 && Math.abs(caixa.width - 390) <= 1, `${nome}: a tela toda (${JSON.stringify(caixa)})`);
        }
        assert.deepEqual(await unhas(painel), [], `${nome}: nada de unha`);
        // #255: nenhum texto explicativo no lugar da lista vazia: sem alteração, só o "+ alteração"
        assert.doesNotMatch(await painel.innerText(), /nenhuma altera/i, `${nome}: sem o "nenhuma alteração"`);
        assert.deepEqual(await checksVerdes(p), [], `${nome}: nada de check verde`);
        assert.deepEqual([...(await letraAMao(p)), ...(await textosInclinados(p))], [], `${nome}: nada de check verde · sem letra à mão nem texto torto (#262)`);
        assert.deepEqual(await rolagemNosCantos(p), [], `#254, a barra fora do canto: ${`${nome}: nada de check verde`}`);
        await capturarOCard(p, `${n++}-producoes-${nome}`);
        assert.deepEqual(aoTrello, [], 'nada vai ao Trello pelo navegador');
        assert.deepEqual(erros, []);
        await ctx.close();
      }
  // com o movimento reduzido, nada anima
  const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 }, reducedMotion: 'reduce' });
  await cardDe(p, 'Festa na Praça').locator('.prod-claquete').click();
  const painel = p.getByRole('dialog');
  await painel.locator('.cda-saida').waitFor();
  assert.equal(await painel.locator('.cda-saida').evaluate((e) => e.getAnimations().length), 0, 'com o movimento reduzido, o caminho não anima');
  assert.equal(await painel.locator('.cu-dobra').first().evaluate((e) => getComputedStyle(e).transitionDuration), '0s', 'a dobra não anima');
  assert.deepEqual(erros, []);
  await ctx.close();
  await semEscalaNoCard(navegador, url, api, db, festaId);
  await semPontoNoCard(navegador, url, api);
  console.log('ok: o card aberto universal nas Produções (#233): a ordem pelo papel, as duas colunas, os três caminhos pela atração, o redator e o balão, o "abrir a revisão" no pé do texto, as seções guardadas, e o editor só lendo, sem projeto, sem fogo e sem Trello');
}

/** Os passos desta parte, na ordem da bateria (o nome é o do DESDE=). */
const passos = [
  ['oCardUniversal', (c) => oCardUniversal(c.navegador, c.url, c.db, c.api, c.trelloFalso, c.chamadasAoTrello)],
];

module.exports = { passos, funcoes: { osAnexos, aDescricao, aDescricaoNaColuna, oRoteiroUmaVez, semEscalaNoCard, semPontoNoCard, oCardUniversal } };
