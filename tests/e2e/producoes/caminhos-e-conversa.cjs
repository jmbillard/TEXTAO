// Os caminhos editáveis do card e a conversa dele.
const assert = require('node:assert/strict');
const { join } = require('node:path');
const { letraAMao, textosInclinados, movimentoDaVaga, rolagemNosCantos, vagaSemSalto, semCheckVerde } = require('../coerencia.cjs');
const { filtrosDaTela, CAPTURAS, EDU, GRAVACOES, LIA, abrir, abrirOTempo, assentou, capturar, capturarOCard, cardDe, devices, ehLeituraDoChecklist, frasesDoTempo, semRolagemDeLado, textos } = require('./comum.cjs');
const { esquemasDaRodada } = require('../variantes.cjs');

/**
 * #249, os caminhos do card editáveis, só neste card; #254, os ícones no canto, a subpasta por /nome + Enter e nada que
 * vaze. A designer (a Lia) edita o output da Festa pelo lápis (o campo de caminho, com os tokens), vê "ajustado à
 * mão", desfaz pela caixinha, edita de novo e põe duas subpastas pelo campo só (`/SERVIÇO` e `/{ano}/CRÉDITOS`, com o
 * nome da pasta no rótulo), cada uma com o seu copiar; tira uma e desfaz; um caminho longo sem separador quebra dentro
 * do cartão; volta o output ao da atração; a linha do tempo conta. A atração não muda. O editor (o Edu) vê o ajuste só
 * para ler: sem o lápis, sem o tirar, sem o campo. No claro e no escuro, no computador e no celular, com as capturas.
 */
async function osCaminhosEditaveis(navegador, url, db) {
  db.prepare("UPDATE usuarios SET papel = 'produtor' WHERE email = ?").run(LIA);
  db.prepare("INSERT INTO usuarios (email, nome, visto_em, papel, papel_por, papel_em) VALUES (?, 'Edu Lopes', '', 'editor', 'teste', ?) ON CONFLICT (email) DO UPDATE SET papel = 'editor'").run(EDU, new Date().toISOString());
  db.prepare("UPDATE producoes SET atracao = 'Festa na Praça', caminhos_a_mao = NULL WHERE claquete LIKE 'Festa na Praça%'").run();
  const festaId = db.prepare("SELECT id FROM producoes WHERE claquete LIKE 'Festa na Praça%'").get().id;
  const ano = String(new Date().getFullYear());
  const unhas = (painel) => painel.evaluate((raiz) => [...raiz.querySelectorAll('*')].filter((e) => { const c = getComputedStyle(e); return parseFloat(c.borderLeftWidth) > 1 || /inset \d{2,}px 0/.test(c.boxShadow) || parseFloat(c.borderInlineStartWidth) > 1; }).map((e) => e.className));
  /** As partes de caminho que passam da borda do cartão delas (#254): vazio é o certo. */
  const vazamentos = (secao) => secao.evaluate((raiz) => [...raiz.querySelectorAll('.cda-caminho, .cdc-subpasta')].flatMap((c) => { const b = c.getBoundingClientRect(); return [...c.querySelectorAll('.cdc-linha .cdc-parte, .cdc-texto, .cdc-acoes, .cdc-subpasta-nome')].filter((x) => { const r = x.getBoundingClientRect(); return r.right > b.right + 0.5 || r.left < b.left - 0.5; }).map((x) => `${c.dataset.caminho}: ${x.textContent.slice(0, 40)}`).concat(c.scrollWidth > c.clientWidth + 1 ? [`${c.dataset.caminho}: rola de lado`] : []); }));
  const abrirOsCaminhos = async (p, opcoes = {}) => {
    const festa = cardDe(p, 'Festa na Praça').locator('.prod-claquete');
    const sp = p.locator('.prod-bloco.recolhido[data-praca="SP"]');
    await p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
    if (await sp.count()) await sp.click();
    await festa.scrollIntoViewIfNeeded();
    await (opcoes.tocar ? festa.tap() : festa.click());
    const painel = p.getByRole('dialog');
    await painel.locator(':is(.cu-colunas, .cu-corpo-do-card)').waitFor();
    const secao = painel.locator('.cu-secao[data-secao="caminhos"]');
    if (await secao.evaluate((e) => e.classList.contains('fechada'))) await secao.locator('.cu-rotulo button').click();
    await secao.locator('.cu-dobra:not(.fechada)').waitFor();
    await secao.scrollIntoViewIfNeeded();
    return { painel, secao };
  };
  const umaLinhaGeral = (cartao) => cartao.locator('.cdc-linha').evaluate((l) => {
    const alturas = new Set([...l.querySelectorAll('.cdc-parte, .cdc-reticencias')].map((e) => Math.round(e.getBoundingClientRect().top)));
    return { linhas: alturas.size, comeca: l.textContent.trim().startsWith('…'), ultima: l.querySelector('.cdc-parte:last-child')?.textContent.replace(/^[\\/]/, '').trim() ?? '' };
  });
  /** Os ícones de todo cartão de caminho na quina, na linha do rótulo (#254). */
  const naQuinaGeral = (secao) => secao.evaluate((raiz) => [...raiz.querySelectorAll('.cdc-caminho')].every((c) => { const b = c.getBoundingClientRect(); const q = c.querySelector('.cdc-cabeca .cdc-acoes')?.getBoundingClientRect(); const r = c.querySelector('.cdc-cabeca .cda-rotulo').getBoundingClientRect(); return !q || (b.right - q.right < 14 && q.top - b.top < 16 && Math.abs(q.top + q.height / 2 - (r.top + r.height / 2)) < 6); }));
  const ajusteAgora = (p) => p.evaluate(async (id) => (await (await fetch(`/api/producoes/aberta?producao=${id}`)).json()).ajusteDosCaminhos, festaId);
  const saidaDaAtracao = '\\\\arte-ficticia\\PROMO\\OUTPUT\\FESTA NA PRAÇA';
  const especial = '\\\\arte-ficticia\\PROMO\\ESPECIAIS\\FESTA NA PRACA';
  {
    const { ctx, p, erros, aoTrello } = await abrir(navegador, url, { viewport: { width: 1440, height: 1000 } }, '#/designer/producoes', { email: LIA });
    const { painel, secao } = await abrirOsCaminhos(p);
    const saida = secao.locator('.cda-saida:not(.cdc-sub)');
    assert.equal((await saida.locator('.cdc-texto').getAttribute('aria-label')).replace(/\s/g, ''), saidaDaAtracao.replace(/\s/g, ''));
    // #254: o lápis e o copiar são só ícones, fixos na quina de cima à direita, na linha do rótulo; não se expandem
    const acoes = saida.locator('.cdc-cabeca .cdc-acoes');
    const nomes = await acoes.locator('button').evaluateAll((l) => l.map((b) => [b.getAttribute('aria-label'), b.getAttribute('data-dica')]));
    assert.equal(nomes.length, 2);
    assert.match(nomes[0][0], /^Editar o caminho: Output/);
    assert.match(nomes[1][0], /^Copiar o caminho do output/);
    assert.ok(nomes.every(([a, t]) => a && t), 'o nome no aria-label e no title');
    const naQuina = async (cartao) => {
      const [c, q, r] = await Promise.all([cartao.boundingBox(), cartao.locator('.cdc-cabeca .cdc-acoes').boundingBox(), cartao.locator('.cdc-cabeca .cda-rotulo').boundingBox()]);
      return c.x + c.width - (q.x + q.width) < 14 && q.y - c.y < 16 && Math.abs(q.y + q.height / 2 - (r.y + r.height / 2)) < 6;
    };
    assert.ok(await naQuina(saida), 'os ícones na quina, na linha do rótulo');
    const copiar = saida.locator('.copiar-caminho-icone');
    const antes = (await copiar.boundingBox()).width;
    await copiar.hover();
    await assentou(p);
    assert.equal((await copiar.boundingBox()).width, antes, 'o copiar não se expande no hover');
    assert.ok(antes <= 30, `só o ícone (${antes}px)`);
    // o ícone centralizado no botão
    const [bb, ib] = await Promise.all([copiar.boundingBox(), copiar.locator('svg').boundingBox()]);
    assert.ok(Math.abs(bb.x + bb.width / 2 - (ib.x + ib.width / 2)) < 1 && Math.abs(bb.y + bb.height / 2 - (ib.y + ib.height / 2)) < 1, 'o ícone no centro do botão');
    // editar o output: o campo de caminho no lugar, com os tokens em pílulas
    await saida.locator('.cdc-editar').click();
    const campo = secao.getByRole('combobox', { name: 'O caminho: Output' });
    await campo.waitFor();
    assert.equal(await campo.inputValue(), saidaDaAtracao, 'o campo começa com o caminho da atração');
    // o Esc desiste, sem gravar e sem fechar o card
    await campo.fill('Z:\\NADA');
    await p.keyboard.press('Escape');
    await campo.waitFor({ state: 'detached' });
    assert.ok(await painel.isVisible(), 'o Esc no campo não fecha o card');
    assert.equal(await saida.getAttribute('data-ajustado'), null, 'desistir não ajusta');
    await saida.locator('.cdc-editar').click();
    await campo.fill('\\\\arte-ficticia\\PROMO\\ESPECIAIS\\{atracao}');
    await secao.locator('.campo-caminho .pilula-token', { hasText: '{atracao}' }).waitFor();
    await capturarOCard(p, '254b-01-editando-a-saida');
    await p.keyboard.press('Enter');
    await secao.locator('.cda-saida[data-ajustado]').waitFor();
    assert.equal((await saida.locator('.cdc-texto').getAttribute('aria-label')).replace(/\s/g, ''), especial.replace(/\s/g, ''), 'o token trocado pela atração');
    // o desfazer volta ao de antes. #411: logo depois da mudança, enquanto a caixinha está à vista (ela fecha em 8 s;
    // com as conferências de antes no meio e a máquina carregada, fechava antes do clique)
    await p.locator('.desfazer', { hasText: 'O output mudou só neste card' }).waitFor();
    await p.locator('.desfazer').getByRole('button', { name: 'Desfazer' }).click();
    await secao.locator('.cda-saida:not(.cdc-sub):not([data-ajustado])').waitFor();
    for (let i = 0; i < 50 && (await ajusteAgora(p)) !== null; i++) await p.waitForTimeout(100);
    assert.equal(await ajusteAgora(p), null, 'o desfazer tirou o ajuste');
    // de novo
    await saida.locator('.cdc-editar').click();
    await campo.fill('\\\\arte-ficticia\\PROMO\\ESPECIAIS\\{atracao}');
    await p.keyboard.press('Enter');
    await secao.locator('.cda-saida[data-ajustado]').waitFor();
    // #254: nada de etiqueta no cartão ("ajustado à mão", "só no Mac"): só o título e os ícones na quina; o "voltar ao
    // da atração" aparece no modo de edição, só no caminho ajustado
    assert.equal(await secao.locator('.cdc-ajustado, .cda-so').count(), 0, 'nenhuma etiqueta nos cartões');
    assert.ok(await naQuina(saida), 'os ícones na quina');
    await saida.locator('.cdc-editar').click();
    await saida.getByRole('button', { name: 'voltar ao da atração' }).waitFor();
    await p.keyboard.press('Escape');
    await campo.waitFor({ state: 'detached' });
    assert.equal(await secao.locator('.cda-base').getByRole('button', { name: 'voltar ao da atração' }).count(), 0, 'o caminho que não foi ajustado não tem o voltar');
    await secao.locator('.cda-base .cdc-editar').click();
    await secao.getByRole('combobox', { name: /O caminho: Bases/ }).waitFor();
    assert.equal(await secao.locator('.cda-base').getByRole('button', { name: 'voltar ao da atração' }).count(), 0, 'nem na edição');
    await p.keyboard.press('Escape');
    // com a saída em edição, o clique no lápis do Projeto vale, também com o botão do mouse apertado um tempo: a caixa só
    // encolhe depois do clique
    const doProjeto = secao.getByRole('combobox', { name: 'O caminho: Projeto' });
    for (const ms of [90, 160]) {
      await saida.locator('.cdc-editar').click();
      await campo.waitFor();
      await assentou(p);
      await secao.locator('.cda-projeto .cdc-editar').click({ delay: ms });
      await doProjeto.waitFor({ timeout: 5000 });
      await campo.waitFor({ state: 'detached' });
      await p.keyboard.press('Escape');
      await doProjeto.waitFor({ state: 'detached' });
    }
    // a gravação que falha deixa o texto no campo, aberto, com o aviso
    await p.route('**/api/producoes/**', (r) => (r.request().method() !== 'GET' && (r.request().postData() ?? '').includes('NAO GRAVOU') ? r.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ erro: 'O caminho passa de 200 caracteres.' }) }) : r.fallback()));
    await saida.locator('.cdc-editar').click();
    await campo.fill('NAO GRAVOU');
    await p.keyboard.press('Enter');
    await painel.getByText('O caminho passa de 200 caracteres.').waitFor();
    await campo.waitFor();
    assert.equal(await campo.inputValue(), 'NAO GRAVOU');
    await p.unroute('**/api/producoes/**');
    await campo.press('Escape');
    await campo.waitFor({ state: 'detached' });
    // o mouse fora dos ícones: as conferências de cor de baixo são sem o hover
    await p.mouse.move(0, 0);
    await capturarOCard(p, '254b-02-ajustado-icones-na-quina');
    // as duas subpastas pelo campo só: /nome e Enter
    const nova = secao.getByRole('combobox', { name: 'A subpasta nova' });
    const subs = secao.locator('[data-caminho="subpasta"]');
    const caminhoDe = async (l) => (await l.locator('.cdc-subpasta-nome').getAttribute('data-dica')).replace(/\s/g, '');
    // #349: nenhum campo de subpasta vazio pronto (nem o título da lista vazia); #408: o "+" logo depois do
    // rótulo "Output", dentro do campo, abre o campo, já com o foco; o Esc fecha só o campo, sem fechar o card
    assert.equal(await nova.count(), 0, 'nenhum campo de subpasta vazio');
    assert.equal(await secao.locator('.cdc-subpastas-titulo').count(), 0, 'sem o título da lista vazia');
    const maisSubpasta = secao.locator('.cda-saida .cda-rotulo').getByRole('button', { name: 'Incluir uma subpasta do output (só neste card)' });
    assert.equal(await secao.getByRole('button', { name: '+ subpasta' }).count(), 0, '#408: sem o "+ subpasta" embaixo');
    // 19/12/2026: o Output sem destaque no rótulo e nos ícones: o mesmo cinza e o mesmo peso das outras pastas
    const estiloDoRotulo = (caminho) => secao.locator(`${caminho} .cda-rotulo`).first().evaluate((r) => ({ cor: getComputedStyle(r).color, peso: getComputedStyle(r).fontWeight }));
    assert.deepEqual(await estiloDoRotulo('.cda-saida'), await estiloDoRotulo('.cda-projeto'), 'o rótulo do Output igual ao do Projeto');
    const lapis = secao.locator('.cda-saida .cdc-editar');
    const lapisDoProjeto = secao.locator('.cda-projeto .cdc-editar');
    if (await lapisDoProjeto.count()) {
      const cor = (b) => b.evaluate((e) => getComputedStyle(e).color);
      // a cor muda com transição (o mouse ficou onde abriu o card): sem o hover e com a animação assentada
      await p.mouse.move(0, 0);
      await assentou(p);
      assert.equal(await cor(lapis), await cor(lapisDoProjeto), 'o lápis do Output na cor do lápis do Projeto');
    }
    await maisSubpasta.click();
    await nova.waitFor();
    assert.ok(await nova.evaluate((e) => e === document.activeElement), 'o campo abre com o foco');
    await p.keyboard.press('Escape');
    await nova.waitFor({ state: 'detached' });
    assert.ok(await painel.isVisible(), 'o Esc no campo da subpasta não fecha o card');
    await maisSubpasta.click();
    await nova.fill('/SERVIÇO');
    await nova.press('Enter');
    await subs.first().waitFor();
    assert.equal(await nova.inputValue(), '', 'o campo fica vazio para a próxima');
    await nova.fill('/{ano}/CRÉDITOS');
    await nova.press('Enter');
    await subs.nth(1).waitFor();
    assert.deepEqual(await subs.evaluateAll((l) => l.map((e) => e.dataset.rotulo)), ['SERVIÇO', 'CRÉDITOS'], 'o rótulo é o nome da pasta');
    // #254: a listinha: o nome, sem cartão e sem o caminho inteiro à vista (ele fica no title)
    assert.deepEqual(await textos(subs.locator('.cdc-subpasta-nome')), ['SERVIÇO', 'CRÉDITOS']);
    assert.equal(await subs.locator('.cdc-texto, .cda-caminho').count(), 0, 'nada de cartão nem do caminho inteiro');
    assert.equal(await caminhoDe(subs.nth(0)), `${especial}\\SERVIÇO`.replace(/\s/g, ''));
    assert.equal(await caminhoDe(subs.nth(1)), `${especial}\\${ano}\\CRÉDITOS`.replace(/\s/g, ''), 'o token na subpasta');
    for (const k of [0, 1]) assert.deepEqual(await subs.nth(k).locator('.cdc-acoes button').evaluateAll((l) => l.map((b) => b.getAttribute('aria-label').split(' ')[0])), ['Renomear', 'Copiar', 'Tirar'], 'renomear, copiar e tirar, à direita');
    await secao.getByRole('button', { name: 'voltar às da atração' }).waitFor();
    // o output solto: só o último nome, o caminho inteiro no title
    await nova.fill('\\\\outro-ficticio\\SOCIAL\\REDES');
    await nova.press('Enter');
    await subs.nth(2).waitFor();
    assert.equal((await subs.nth(2).locator('.cdc-subpasta-nome').textContent()).trim(), 'REDES · solta');
    assert.equal(await caminhoDe(subs.nth(2)), '\\\\outro-ficticio\\SOCIAL\\REDES');
    await capturarOCard(p, '254b-03-subpastas-em-lista');
    // renomear: o campo de caminho no lugar do nome
    await subs.nth(1).locator('.cdc-editar').click();
    const renomear = secao.getByRole('combobox', { name: 'Renomear a subpasta CRÉDITOS' });
    assert.equal(await renomear.inputValue(), '/{ano}/CRÉDITOS');
    await renomear.fill('/{ano}/CRÉDITOS FINAIS');
    await renomear.press('Enter');
    await secao.locator('[data-rotulo="CRÉDITOS FINAIS"]').waitFor();
    // tirar tem o desfazer; #261, as vagas: a subpasta tirada fecha o espaço aos poucos e a que volta abre, e o campo de
    // baixo não pula
    await assentou(p);
    const tirou = await movimentoDaVaga(p, {
      item: '[data-caminho="subpasta"][data-rotulo="REDES"]',
      vizinho: '.cda-projeto',
      acao: () => secao.locator('[data-rotulo="REDES"] .cdc-tirar').click(),
      filmar: GRAVACOES ? join(GRAVACOES, 'card-subpasta-tirar') : '',
    });
    assert.deepEqual(vagaSemSalto(tirou), [], '#261, a subpasta tirada');
    await secao.locator('[data-rotulo="REDES"]').waitFor({ state: 'detached' });
    const voltou = await movimentoDaVaga(p, {
      item: '[data-caminho="subpasta"][data-rotulo="REDES"]',
      vizinho: '.cda-projeto',
      acao: () => p.locator('.desfazer', { hasText: 'As subpastas do output mudaram' }).getByRole('button', { name: 'Desfazer' }).click(),
      filmar: GRAVACOES ? join(GRAVACOES, 'card-subpasta-desfazer') : '',
    });
    assert.deepEqual(vagaSemSalto(voltou), [], '#261, a subpasta que volta pelo desfazer');
    await secao.locator('[data-rotulo="REDES"]').waitFor();
    await secao.locator('[data-rotulo="REDES"] .cdc-tirar').click();
    await secao.locator('[data-rotulo="REDES"]').waitFor({ state: 'detached' });
    for (let i = 0; i < 50 && ((await ajusteAgora(p))?.subpastas ?? []).length !== 2; i++) await p.waitForTimeout(100);
    assert.deepEqual(((await ajusteAgora(p))?.subpastas ?? []).map((x) => x.rotulo), ['SERVIÇO', 'CRÉDITOS FINAIS']);
    assert.deepEqual(await vazamentos(secao), [], 'nada vaza');
    await capturarOCard(p, '254b-04-duas-subpastas');
    // um caminho longo, sem separador (o "cdesign_…" do usuário), quebra dentro do cartão
    await saida.locator('.cdc-editar').click();
    await campo.fill('/Volumes/EDIT_IN_PLACE/PROMO/cdesign_promocional_longo_sem_separador_nenhum_0123456789_abcdefghijklmnopqrstuvwxyz/{atracao}');
    await p.keyboard.press('Enter');
    await p.waitForFunction(() => document.querySelector('.cda-saida .cdc-texto')?.getAttribute('aria-label')?.includes('cdesign_'));
    assert.deepEqual(await vazamentos(secao), [], 'o caminho longo não vaza');
    // #254: numa linha só, truncado no início ("… \ …"), com a última parte à vista
    const umaLinha = async (cartao) => cartao.locator('.cdc-linha').evaluate((l) => {
      const alturas = new Set([...l.querySelectorAll('.cdc-parte, .cdc-reticencias')].map((e) => Math.round(e.getBoundingClientRect().top)));
      return { linhas: alturas.size, comeca: l.textContent.trim().startsWith('…'), ultima: l.querySelector('.cdc-parte:last-child')?.textContent.replace(/^[\\/]/, '').trim() ?? '' };
    });
    const linha = await umaLinha(saida);
    assert.deepEqual(linha, { linhas: 1, comeca: true, ultima: 'FESTA NA PRACA' }, `uma linha, com o "…" e a última parte (${JSON.stringify(linha)})`);
    assert.ok((await saida.locator('.cdc-texto').getAttribute('data-dica')).includes('cdesign_promocional_longo'), 'o caminho inteiro no title');
    // no lápis, o caminho inteiro
    await saida.locator('.cdc-editar').click();
    assert.ok((await campo.inputValue()).includes('cdesign_promocional_longo_sem_separador'), 'o lápis mostra o caminho inteiro');
    await p.keyboard.press('Escape');
    await campo.waitFor({ state: 'detached' });
    assert.ok(await naQuina(saida), 'com "só no Mac" e "ajustado à mão", os ícones continuam na quina');
    await capturarOCard(p, '254b-05-caminho-longo');
    // voltar o output ao da atração, pelo lápis (o modo de edição), com o desfazer: as subpastas seguem, agora embaixo da
    // base da atração
    const voltarAoDaAtracao = async () => {
      await saida.locator('.cdc-editar').click();
      await saida.getByRole('button', { name: 'voltar ao da atração' }).click();
      await secao.locator('.cda-saida:not(.cdc-sub):not([data-ajustado])').waitFor();
    };
    await voltarAoDaAtracao();
    await p.locator('.desfazer', { hasText: 'O output voltou ao da atração' }).getByRole('button', { name: 'Desfazer' }).click();
    await secao.locator('.cda-saida[data-ajustado]').waitFor();
    // #261, as vagas: com a linha do tempo aberta, o que acontece entra no topo (#295) abrindo a vaga (sem vizinho: o lápis da
    // saída, que a ação abre e fecha, também mexe no que vem embaixo)
    await abrirOTempo(painel);
    // #397: o voltar, o desfazer e o voltar de novo são da própria pessoa (só o eco do Trello se junta): o segundo
    // "voltou ao da atração" entra como um item novo
    await assentou(p);
    // o item novo é o de chave (data-card) que não estava lá: marcado a cada quadro, mesmo se a lista for redesenhada
    await p.evaluate(() => {
      const conhecidos = new Set([...document.querySelectorAll('.cu-tempo-item')].map((e) => e.dataset.card));
      const marcar = () => {
        for (const e of document.querySelectorAll('.cu-tempo-item:not([data-novo])')) if (!conhecidos.has(e.dataset.card)) e.setAttribute('data-novo', '');
        if (!window.__pararDeMarcar) requestAnimationFrame(marcar);
      };
      window.__pararDeMarcar = false;
      requestAnimationFrame(marcar);
    });
    // #465: a linha do tempo aberta fica por cima do card (o clique fora a fecha): a ação vai pelo click sem o pointerdown, com ela aberta
    const voltarComOTempoAberto = async () => {
      await saida.locator('.cdc-editar').dispatchEvent('click');
      await saida.getByRole('button', { name: 'voltar ao da atração' }).dispatchEvent('click');
      await secao.locator('.cda-saida:not(.cdc-sub):not([data-ajustado])').waitFor();
    };
    const noTempo = await movimentoDaVaga(p, {
      item: '.cu-tempo-item[data-novo]',
      acao: voltarComOTempoAberto,
      ms: 1500,
      filmar: GRAVACOES ? join(GRAVACOES, 'card-linha-do-tempo') : '',
    });
    await p.evaluate(() => (window.__pararDeMarcar = true));
    assert.deepEqual(vagaSemSalto(noTempo), [], '#261, o item novo da linha do tempo');
    await p.waitForFunction(() => document.querySelector('[data-caminho="subpasta"] .cdc-subpasta-nome')?.dataset.dica?.replace(/\s/g, '').includes('OUTPUT'));
    assert.equal(await caminhoDe(subs.nth(0)), `${saidaDaAtracao}\\SERVIÇO`.replace(/\s/g, ''));
    // a linha do tempo conta
    await abrirOTempo(painel);
    assert.match((await frasesDoTempo(painel)).join('\n'), /Lia Moraes ajustou as subpastas do output deste card/);
    assert.match((await frasesDoTempo(painel)).join('\n'), /Lia Moraes voltou o output ao da atração/);
    // #397: a ação repetida da própria pessoa aparece toda: o desfazer do primeiro ajuste, o voltar e o voltar de novo
    // (depois do desfazer, com o mesmo antes) são três "voltou"; com a regra de antes, o segundo voltar sumia
    const voltas = (await frasesDoTempo(painel)).join('\n').match(/Lia Moraes voltou o output ao da atração/g) ?? [];
    assert.equal(voltas.length, 3, '#397: os três "voltou ao da atração" na linha do tempo');
    await painel.getByRole('button', { name: 'Linha do tempo', exact: true }).click();
    // só neste card: a atração não ganhou subpastas, e o ajuste está na Produção
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM subpastas_da_saida').get().n, 0, 'a atração não muda');
    assert.deepEqual(JSON.parse(db.prepare('SELECT caminhos_a_mao FROM producoes WHERE id = ?').get(festaId).caminhos_a_mao).subpastas.map((x) => x.rotulo), ['SERVIÇO', 'CRÉDITOS FINAIS']);
    assert.deepEqual(await unhas(painel), [], 'nada de unha');
    await semCheckVerde(p, 'a tela');
    assert.deepEqual([...(await letraAMao(p)), ...(await textosInclinados(p))], [], 'nada de check verde · sem letra à mão nem texto torto (#262)');
    assert.deepEqual(await rolagemNosCantos(p), [], 'nenhuma barra por cima de um canto arredondado');
    assert.deepEqual(aoTrello, [], 'nada vai ao Trello pelo navegador');
    assert.deepEqual(erros, []);
    await ctx.close();
  }
  // as duas visões do mesmo card (#254: o card é o que designers e editores mais usam), a designer (a Lia) e o editor
  // (o Edu), no computador e no celular, no claro e no escuro: as subpastas cabem, nada vaza, os ícones na quina; o
  // editor só lê (sem o lápis, sem o tirar, sem o campo, sem o projeto)
  // o output com o caminho longo (o "cdesign_…" do usuário): numa linha só, truncada no início, nas duas visões
  {
    const agora = JSON.parse(db.prepare('SELECT caminhos_a_mao FROM producoes WHERE id = ?').get(festaId).caminhos_a_mao);
    db.prepare('UPDATE producoes SET caminhos_a_mao = ? WHERE id = ?').run(JSON.stringify({ ...agora, saida: '/Volumes/EDIT_IN_PLACE/PROMO/cdesign_promocional_longo_sem_separador_nenhum_0123456789_abcdefghijklmnopqrstuvwxyz/{atracao}' }), festaId);
  }
  for (const visao of ['designer', 'editor'])
    for (const [tela, base] of [['computador', { viewport: { width: 1440, height: 1000 } }], ['celular', devices['iPhone 13']]])
      for (const tema of esquemasDaRodada()) {
        const nome = `${visao}-${tela}-${tema === 'dark' ? 'escuro' : 'claro'}`;
        const { ctx, p, erros } = await abrir(navegador, url, { ...base, colorScheme: tema }, '#/designer/producoes', { email: visao === 'designer' ? LIA : EDU });
        const { secao } = await abrirOsCaminhos(p, { tocar: tela === 'celular' });
        await secao.locator('[data-caminho="subpasta"]').nth(1).waitFor();
        if (tela === 'celular') await semRolagemDeLado(p, `#254 no ${nome}`);
        assert.deepEqual(await vazamentos(secao), [], `${nome}: nada vaza`);
        assert.ok(await naQuinaGeral(secao), `${nome}: os ícones na quina`);
        assert.equal(await secao.locator('.cdc-ajustado, .cda-so').count(), 0, `${nome}: nenhuma etiqueta`);
        const longa = await umaLinhaGeral(secao.locator('.cda-saida'));
        // (#459: no computador, o card do editor é uma coluna larga só, e o caminho cabe inteiro, sem o "…")
        const inteiro = visao === 'editor' && tela === 'computador';
        assert.deepEqual(longa, { linhas: 1, comeca: !inteiro, ultima: 'FESTA NA PRACA' }, `${nome}: o caminho longo numa linha, com o "…" e a última parte`);
        // os ícones centralizados nos botões
        const fora = await secao.evaluate((raiz) => [...raiz.querySelectorAll('.cdc-acao')].filter((b) => { const r = b.getBoundingClientRect(); const i = b.querySelector('svg').getBoundingClientRect(); return Math.abs(r.left + r.width / 2 - (i.left + i.width / 2)) > 1 || Math.abs(r.top + r.height / 2 - (i.top + i.height / 2)) > 1; }).length);
        assert.equal(fora, 0, `${nome}: os ícones no centro dos botões`);
        // os ícones das subpastas terminam na mesma coluna dos ícones dos cartões
        const direitas = await secao.evaluate((raiz) => [...raiz.querySelectorAll('.cdc-cabeca .cdc-acoes, .cdc-subpasta .cdc-acoes')].map((b) => Math.round(b.getBoundingClientRect().right)));
        assert.ok(Math.max(...direitas) - Math.min(...direitas) <= 1, `${nome}: os ícones alinhados à direita (${direitas})`);
        assert.deepEqual(await rolagemNosCantos(p), [], `${nome}: nenhuma barra no canto`);
        if (visao === 'editor') {
          assert.equal(await secao.locator('.cdc-editar').count(), 0, 'o editor não edita');
          assert.equal(await secao.locator('.cdc-tirar').count(), 0, 'nem tira subpasta');
          assert.equal(await secao.getByRole('combobox', { name: 'A subpasta nova' }).count() + (await secao.getByRole('button', { name: /^Incluir uma subpasta|^\+ subpasta$/ }).count()), 0, 'nem inclui');
          assert.equal(await secao.getByRole('button', { name: /voltar a/ }).count(), 0, 'nem volta ao da atração');
          assert.equal(await secao.locator('.cda-projeto').count(), 0, 'o editor não vê o projeto');
        }
        await p.mouse.move(1, 1);
        await capturarOCard(p, `254b-visao-${nome}`);
        assert.deepEqual(erros, []);
        await ctx.close();
      }
  db.prepare('UPDATE producoes SET caminhos_a_mao = NULL WHERE id = ?').run(festaId);
  console.log('ok: os caminhos do card (#249, #254): o lápis e o copiar no canto, editar o output com os tokens, o desfazer, as subpastas por /nome + Enter com o copiar e o tirar com desfazer, o caminho longo sem vazar, o "voltar ao da atração", a linha do tempo e o editor só lendo');
}

async function aConversa(navegador, url, db, api, chamadasAoTrello) {
  const agoraIso = new Date().toISOString();
  db.prepare("UPDATE usuarios SET papel = 'produtor' WHERE email = ?").run(LIA);
  db.prepare("INSERT INTO usuarios (email, nome, visto_em, papel, papel_por, papel_em) VALUES (?, 'Edu Lopes', ?, 'editor', 'teste', ?) ON CONFLICT (email) DO UPDATE SET papel = 'editor', nome = 'Edu Lopes', visto_em = excluded.visto_em").run(EDU, agoraIso, agoraIso);
  db.prepare('UPDATE usuarios SET visto_em = ? WHERE email = ?').run(agoraIso, LIA);
  const festaId = db.prepare("SELECT id FROM producoes WHERE claquete LIKE 'Festa na Praça%'").get().id;
  db.prepare('DELETE FROM conversa_do_card WHERE producao = ?').run(festaId);
  const antesNoTrello = chamadasAoTrello.length;
  const unhas = (el) => el.evaluate((raiz) => [...raiz.querySelectorAll('*')].filter((e) => { const c = getComputedStyle(e); return parseFloat(c.borderLeftWidth) > 1 || /inset \d{2,}px 0/.test(c.boxShadow) || parseFloat(c.borderInlineStartWidth) > 1; }).map((e) => e.className));
  const abrirAFesta = async (p, tocar = (l) => l.click()) => {
    await p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
    const sp = p.locator('.prod-bloco.recolhido[data-praca="SP"]');
    if (await sp.count()) {
      await tocar(sp);
      await p.locator('.prod-bloco:not(.recolhido)[data-praca="SP"]').waitFor();
    }
    const festa = cardDe(p, 'Festa na Praça').locator('.prod-claquete');
    await festa.scrollIntoViewIfNeeded();
    await tocar(festa);
    await p.getByRole('dialog').locator(':is(.cu-colunas, .cu-corpo-do-card)').waitFor();
  };

  // a Lia, no computador: o balão com 0, o painel ao lado do card
  const lia = await abrir(navegador, url, { viewport: { width: 1440, height: 900 } }, '#/designer/producoes', { email: LIA });
  await abrirAFesta(lia.p);
  const balao = lia.p.locator('.cu-conversa');
  await balao.waitFor();
  assert.equal(await balao.locator('.cu-conversa-n').textContent(), '0');
  assert.equal(await lia.p.locator('.conversa-do-card').count(), 0, 'sem novidade, o painel começa fechado');
  await balao.click();
  const painel = lia.p.locator('.conversa-do-card');
  await painel.waitFor();
  await lia.p.locator('.card-aberto').evaluate((e) => Promise.all(e.getAnimations().map((a) => a.finished)));
  await assentou(lia.p);
  const [caixaDoCard, caixaDoPainel] = await Promise.all([lia.p.locator('.card-aberto').boundingBox(), painel.boundingBox()]);
  assert.ok(Math.abs(caixaDoPainel.width - 360) <= 1, `o painel de 360 px (${JSON.stringify(caixaDoPainel)})`);
  assert.ok(caixaDoPainel.x >= caixaDoCard.x + caixaDoCard.width && caixaDoPainel.x + caixaDoPainel.width <= 1440, `o painel ao lado do card, sem cobrir (${JSON.stringify([caixaDoCard, caixaDoPainel])})`);
  assert.doesNotMatch(await painel.textContent(), /fica só no PROMeiro/);
  const enviar = painel.locator('.conversa-pe').getByRole('button', { name: 'Comentar' });
  assert.ok(await enviar.isDisabled(), 'o enviar desabilitado com o campo vazio');
  // a menção com @: o autocompletar acha o Edu
  const escrever = painel.locator('.conversa-pe').getByRole('textbox', { name: 'O seu comentário' });
  await escrever.click();
  await escrever.pressSequentially('@Edu');
  await painel.locator('.mencao-lista li', { hasText: 'Edu Lopes' }).waitFor();
  await lia.p.keyboard.press('Enter');
  await escrever.pressSequentially('as bases já estão no EDIT RJ?');
  // Shift+Enter quebra a linha; Enter envia
  await lia.p.keyboard.press('Shift+Enter');
  await escrever.pressSequentially('Começo pelo QR code.');
  assert.match(await escrever.inputValue(), /\n/);
  await lia.p.keyboard.press('Enter');
  const meu = painel.locator('.conversa-fio').first();
  await meu.locator('.comentario-mencao', { hasText: '@Edu Lopes' }).waitFor();
  assert.match(await meu.locator('.comentario-papel').textContent(), /^design · /);
  await capturar(lia.p, '246-conversa-designer-computador-claro');
  // fecha o painel: o card volta ao meio
  await painel.getByRole('button', { name: 'Fechar a conversa' }).click();
  await painel.waitFor({ state: 'detached' });

  // o Edu: a bolinha nas Produções do topo leva ao card com a conversa aberta
  const edu = await abrir(navegador, url, { viewport: { width: 1440, height: 900 }, colorScheme: 'dark' }, '#/designer/producoes', { email: EDU });
  const aviso = edu.p.locator('.caminhos-do-topo a.topo-producoes .caminho-aviso');
  await aviso.waitFor();
  assert.match(await edu.p.locator('.caminhos-do-topo a.topo-producoes').getAttribute('aria-label'), /chamaram você na conversa de Festa na Praça/);
  await edu.p.locator('.caminhos-do-topo a.topo-producoes').click();
  const painelDoEdu = edu.p.locator('.conversa-do-card');
  await painelDoEdu.waitFor();
  await painelDoEdu.locator('.conversa-fio.novo').waitFor();
  assert.match(await painelDoEdu.locator('.conversa-desde').textContent(), /1 novo desde a sua última visita/);
  // o Edu não edita nem apaga o da Lia
  assert.equal(await painelDoEdu.getByRole('button', { name: 'Editar o comentário' }).count(), 0);
  assert.equal(await painelDoEdu.getByRole('button', { name: 'Apagar o comentário' }).count(), 0);
  await aviso.waitFor({ state: 'detached' });
  await painelDoEdu.getByRole('button', { name: 'responder' }).click();
  await painelDoEdu.getByRole('textbox', { name: 'A sua resposta' }).fill('Já estão, pode pegar.');
  await edu.p.keyboard.press('Enter');
  const resposta = painelDoEdu.locator('.conversa-resposta');
  await resposta.waitFor();
  assert.match(await resposta.locator('.comentario-papel').textContent(), /^edição · /);
  // o balão da pessoa: o nome e o lugar da foto
  await painelDoEdu.locator('.conversa-fio > .comentario-item .conversa-pessoa').first().click();
  await edu.p.locator('.cu-balao-pessoa', { hasText: 'Lia Moraes' }).waitFor();
  await edu.p.keyboard.press('Escape');
  await edu.p.locator('.cu-balao-pessoa').waitFor({ state: 'detached' });
  assert.deepEqual(await unhas(painelDoEdu), [], 'nada de unha no painel');
  await semCheckVerde(edu.p, 'a tela');
  await capturar(edu.p, '246-conversa-editor-computador-escuro');

  // a Lia, com o painel fechado: a resposta chega, o balão sacode e mostra "1 novo" (não a bolinha da etapa)
  const novos = balao.locator('.cu-conversa-novos');
  await novos.waitFor({ timeout: 10000 });
  assert.equal(await novos.textContent(), '1 novo');
  assert.ok(Number(await balao.getAttribute('data-sacudidas')) >= 1, 'o balão sacudiu');
  assert.equal(await balao.locator('.bolinha-estado, .bolinha-aviso').count(), 0, 'o aviso de novo não é uma bolinha');
  await capturar(lia.p, '246-balao-com-novo-computador-claro');
  await balao.click();
  await painel.waitFor();
  await painel.locator('.conversa-resposta', { hasText: 'Já estão, pode pegar.' }).waitFor();
  // editar o dela: a marca "editado"
  await meu.locator('> .comentario-item').getByRole('button', { name: 'Editar o comentário' }).click();
  const editar = meu.getByRole('textbox', { name: 'O comentário editado' });
  await editar.fill('@Edu Lopes as bases já estão no EDIT RJ? Começo pela vinheta.');
  await lia.p.keyboard.press('Enter');
  await meu.locator('> .comentario-item .comentario-editado').waitFor();
  assert.match(await meu.locator('> .comentario-item .comentario-texto').textContent(), /vinheta/);
  // apagar: a caixinha do desfazer devolve
  // #261, as vagas: o comentário apagado fecha o espaço aos poucos; o desfazer o abre de novo
  const apagou = await movimentoDaVaga(lia.p, {
    item: '.conversa-fio',
    acao: () => meu.locator('> .comentario-item').getByRole('button', { name: 'Apagar o comentário' }).click(),
    filmar: GRAVACOES ? join(GRAVACOES, 'card-conversa-apagar') : '',
  });
  assert.deepEqual(vagaSemSalto(apagou), [], '#261, o comentário apagado na conversa do card');
  await painel.locator('.conversa-fio').waitFor({ state: 'detached' });
  await lia.p.locator('.desfazer', { hasText: 'Apagou o comentário' }).waitFor();
  const voltou = await movimentoDaVaga(lia.p, {
    item: '.conversa-fio',
    acao: () => lia.p.locator('.desfazer').getByRole('button', { name: 'Desfazer' }).click(),
    filmar: GRAVACOES ? join(GRAVACOES, 'card-conversa-desfazer') : '',
  });
  assert.deepEqual(vagaSemSalto(voltou), [], '#261, o comentário que volta pelo desfazer');
  await painel.locator('.conversa-resposta', { hasText: 'Já estão' }).waitFor();
  await capturar(lia.p, '246-editado-e-desfeito-computador-claro');
  assert.deepEqual(lia.aoTrello, [], 'nada vai ao Trello pelo navegador (a Lia)');
  assert.deepEqual(edu.aoTrello, [], 'nada vai ao Trello pelo navegador (o Edu)');
  // (abrir o card só lê o checklist dele, #255)
  assert.deepEqual(chamadasAoTrello.slice(antesNoTrello).filter((c) => !ehLeituraDoChecklist(c)), [], 'nada vai ao Trello pelo servidor');
  assert.deepEqual(lia.erros, []);
  assert.deepEqual(edu.erros, []);
  await lia.ctx.close();
  await edu.ctx.close();

  // o tablet (#459: a gaveta presa no topo do card, no formato da linha do tempo) e o celular (a tela toda, com o voltar
  // para o card), no claro e no escuro
  for (const [tela, opcoes] of [['tablet', devices['iPad Mini']], ['celular', devices['iPhone 13']]])
    for (const tema of esquemasDaRodada()) {
      const nome = `${tela}-${tema === 'dark' ? 'escuro' : 'claro'}`;
      const { ctx, p, erros } = await abrir(navegador, url, { ...opcoes, colorScheme: tema }, '#/designer/producoes', { email: LIA });
      // #307: as ferramentas (#521: a faixa da Dock e a Campanha) quebram dentro da página, sem rolar de lado
      // (no aparelho de toque, a página larga demais alarga a janela, o innerWidth junto: a régua é a largura do aparelho)
      await filtrosDaTela(p).last().waitFor();
      if (CAPTURAS) await p.screenshot({ path: join(CAPTURAS, `307-cabeca-${nome}.png`) });
      const larga = await p.evaluate(() => document.documentElement.scrollWidth);
      assert.ok(larga <= p.viewportSize().width + 1, `${nome}: as Produções da designer sem rolar de lado (${larga}px numa tela de ${p.viewportSize().width}px)`);
      await abrirAFesta(p, (l) => l.tap());
      await p.locator('.cu-conversa').tap();
      const lado = p.locator('.conversa-do-card');
      await lado.waitFor();
      await assentou(p);
      const caixa = await lado.boundingBox();
      const largura = p.viewportSize().width;
      if (tela === 'tablet') {
        const doCard = await p.locator('.card-aberto').boundingBox();
        assert.ok(Math.abs(caixa.x - (doCard.x + 20)) <= 1 && Math.abs(caixa.x + caixa.width - (doCard.x + doCard.width - 20)) <= 1 && Math.abs(caixa.y - (doCard.y + 8)) <= 1, `${nome}: a gaveta no topo do card (${JSON.stringify([caixa, doCard])})`);
      }
      else {
        assert.ok(caixa.x <= 1 && Math.abs(caixa.width - largura) <= 1, `${nome}: a tela toda (${JSON.stringify(caixa)})`);
        await semRolagemDeLado(p, `${nome}: a conversa`);
      }
      // a janela só (o painel é fixo: a página inteira o poria no meio)
      if (CAPTURAS) await p.screenshot({ path: join(CAPTURAS, `246-conversa-${nome}.png`) });
      if (tela === 'celular') {
        await lado.getByRole('button', { name: 'Card' }).tap();
        await lado.waitFor({ state: 'detached' });
        await p.getByRole('dialog').locator(':is(.cu-colunas, .cu-corpo-do-card)').waitFor();
      }
      assert.deepEqual(erros, []);
      await ctx.close();
    }

  // com o movimento reduzido, não sacode (a Lia tem um novo do Edu)
  const r = await fetch(`${api}/producoes/${encodeURIComponent(festaId)}/conversa`, { method: 'POST', headers: { 'cf-access-authenticated-user-email': EDU, 'content-type': 'application/json' }, body: JSON.stringify({ texto: 'Mais uma: a trilha chega amanhã.' }) });
  assert.equal(r.status, 201, 'o Edu comenta pela API');
  const parado = await abrir(navegador, url, { viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' }, '#/designer/producoes', { email: LIA });
  await abrirAFesta(parado.p);
  await parado.p.locator('.conversa-do-card').waitFor();
  assert.ok(Number(await parado.p.locator('.cu-conversa').getAttribute('data-sacudidas')) >= 1, 'há novidade: o painel abriu sozinho');
  assert.equal(await parado.p.locator('.cu-conversa').evaluate((e) => e.getAnimations().length), 0, 'com o movimento reduzido, não sacode');
  assert.deepEqual(parado.erros, []);
  await parado.ctx.close();
  console.log('ok: a conversa do card (#246): o painel nos três aparelhos, a menção com o aviso no topo, a resposta, a sacudida e o "1 novo", editar e apagar com desfazer, e nada no Trello');
}

/** Os passos desta parte, na ordem da bateria (o nome é o do DESDE=). */
/**
 * O caminho sai no sistema de quem vê: o ajuste gravado em `/Volumes/…` aparece, se copia e se edita como caminho de
 * rede no Windows (o servidor do volume sai do cadastro das atrações), e o caminho de rede do cadastro sai em
 * `/Volumes/…` no Mac. Ver não muda o que está gravado.
 */
async function oCaminhoNoSistema(navegador, url, db) {
  const festaId = db.prepare("SELECT id FROM producoes WHERE claquete LIKE 'Festa na Praça%'").get().id;
  const gravado = { saida: '/Volumes/PROMO/À MÃO', projeto: '/Volumes/PROMO/PROJETOS/À MÃO', subpastas: [{ rotulo: 'CRÉDITOS', caminho: 'CRÉDITOS' }, { rotulo: 'SOCIAL', caminho: '/Volumes/PROMO/SOCIAL', solta: true }] };
  const ajusteNoBanco = () => JSON.parse(db.prepare('SELECT caminhos_a_mao FROM producoes WHERE id = ?').get(festaId).caminhos_a_mao);
  const semEspacos = (t) => t.replace(/\s/g, '');
  for (const sistema of ['win', 'mac']) {
    db.prepare("UPDATE producoes SET atracao = 'Festa na Praça', caminhos_a_mao = ? WHERE id = ?").run(sistema === 'win' ? JSON.stringify(gravado) : null, festaId);
    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1440, height: 1000 } }, '#/designer/producoes', { email: LIA });
    await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
    await p.goto(`${url}?sistema=${sistema}#/designer/producoes`);
    const festa = cardDe(p, 'Festa na Praça').locator('.prod-claquete');
    await p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
    const sp = p.locator('.prod-bloco.recolhido[data-praca="SP"]');
    if (await sp.count()) await sp.click();
    await festa.click();
    const secao = p.getByRole('dialog').locator('.cu-secao[data-secao="caminhos"]');
    await secao.waitFor();
    if (await secao.evaluate((e) => e.classList.contains('fechada'))) await secao.locator('.cu-rotulo button').click();
    const naTela = async (cartao) => semEspacos(await secao.locator(`${cartao} .cdc-texto`).getAttribute('aria-label'));
    const copiado = async (botao) => {
      await botao.click();
      return p.evaluate(() => navigator.clipboard.readText());
    };
    const esperado = sistema === 'win'
      ? { saida: '\\\\arte-ficticia\\PROMO\\À MÃO', projeto: '\\\\arte-ficticia\\PROMO\\PROJETOS\\À MÃO', subpastas: ['\\\\arte-ficticia\\PROMO\\À MÃO\\CRÉDITOS', '\\\\arte-ficticia\\PROMO\\SOCIAL'] }
      : { saida: '/Volumes/PROMO/OUTPUT/FESTA NA PRAÇA', projeto: '/Volumes/PROMO/PROJETOS/FESTA NA PRAÇA', subpastas: [] };
    for (const qual of ['saida', 'projeto']) {
      assert.equal(await naTela(`.cda-${qual}:not(.cdc-sub)`), semEspacos(esperado[qual]), `${sistema}: o ${qual} na tela`);
      assert.equal(await copiado(secao.locator(`.cda-${qual}:not(.cdc-sub) .copiar-caminho-icone`)), esperado[qual], `${sistema}: o ${qual} copiado`);
    }
    const subs = secao.locator('[data-caminho="subpasta"]');
    assert.equal(await subs.count(), esperado.subpastas.length);
    for (const [i, caminho] of esperado.subpastas.entries()) {
      assert.equal(await subs.nth(i).locator('.cdc-subpasta-nome').getAttribute('data-dica'), caminho, `${sistema}: a subpasta na dica`);
      assert.equal(await copiado(subs.nth(i).getByRole('button', { name: /^Copiar o caminho da subpasta/ })), caminho, `${sistema}: a subpasta copiada`);
    }
    // o lápis abre no sistema de quem vê, e confirmar sem mudar não grava nada
    await secao.locator('.cda-saida:not(.cdc-sub) .cdc-editar').click();
    const campo = secao.getByRole('combobox', { name: 'O caminho: Output' });
    assert.equal(await campo.inputValue(), esperado.saida, `${sistema}: o campo do lápis`);
    await campo.press('Enter');
    await campo.waitFor({ state: 'detached' });
    if (sistema === 'win') {
      assert.deepEqual(ajusteNoBanco(), gravado, 'ver não muda o gravado');
      // tirar uma subpasta grava as outras como estavam
      await secao.locator('[data-rotulo="CRÉDITOS"] .cdc-tirar').click();
      await secao.locator('[data-rotulo="CRÉDITOS"]').waitFor({ state: 'detached' });
      for (let i = 0; i < 50 && ajusteNoBanco().subpastas.length !== 1; i++) await p.waitForTimeout(100);
      assert.deepEqual(ajusteNoBanco().subpastas, [gravado.subpastas[1]]);
    }
    assert.deepEqual(erros, []);
    await ctx.close();
  }
  db.prepare('UPDATE producoes SET caminhos_a_mao = NULL WHERE id = ?').run(festaId);
}

const passos = [
  ['osCaminhosEditaveis', (c) => osCaminhosEditaveis(c.navegador, c.url, c.db)],
  ['oCaminhoNoSistema', (c) => oCaminhoNoSistema(c.navegador, c.url, c.db)],
  ['aConversa', (c) => aConversa(c.navegador, c.url, c.db, c.api, c.chamadasAoTrello)],
];

module.exports = { passos, funcoes: { osCaminhosEditaveis, oCaminhoNoSistema, aConversa } };
