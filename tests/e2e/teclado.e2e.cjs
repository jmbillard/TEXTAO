// Ponta a ponta do teclado (#628), rodado à parte do vitest: `npm run e2e:teclado`.
//
// Só com o teclado (Tab, Shift+Tab, Enter, Espaço e Esc): o Esc da lupa do topo recolhe a busca com o foco nela; o Esc e o
// Cancelar do nome da campanha nova devolvem o foco ao "Nova campanha"; na folha de escrita o Tab segue a tela (a Dock,
// o minimapa, a folha e as listas); os botões das listas da Dock têm o nome fixo, com o `aria-pressed` de à vista e o
// `aria-expanded` de aberta; na Configuração cada "?" diz de que seção é, a dica do interruptor fica fora do nome, o "?"
// dos atalhos é o último do Tab e o cartão dele leva o foco e o devolve. Cada menu e balão devolve o foco a quem abriu no
// Esc, fecha quando o Tab sai dele, não reabre com o Enter preso e sai esmaecendo sem segurar o próximo; os diálogos do
// Montar a pauta, de conferir as praças, de trocar a base e o Comparar prendem o Tab; a Dock
// guarda o foco ao abrir e recolher, com o anel inteiro. Os passos rodam todos, mesmo com um deles falho.
//
// Com SO=trecho, só os passos com o trecho no nome.
// Nomes e e-mails fictícios. Precisa do Playwright com o Chromium: NODE_PATH=$(npm root -g) npm run e2e:teclado
const assert = require('node:assert/strict');
const { montar, abrir, CHEFE, LIA, RITA, ROTEIRO } = require('./temas.cjs');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:teclado');
  process.exit(2);
}

/** O elemento com o foco: onde ele está, o nome dele e se o contorno aparece. */
const foco = (p) =>
  p.evaluate(() => {
    const e = document.activeElement;
    if (!e || e === document.body) return { tag: 'body' };
    const caixa = e.closest('.busca') ?? e;
    return {
      tag: e.tagName,
      classe: String(e.className),
      nome: e.getAttribute('aria-label') ?? e.textContent.trim(),
      contorno: getComputedStyle(caixa).outlineStyle !== 'none',
    };
  });

/** Aperta Tab até o foco chegar no que casa com `seletor`. */
async function tabAte(p, seletor, tecla = 'Tab') {
  for (let i = 0; i < 200; i++) {
    await p.keyboard.press(tecla);
    if (await p.evaluate((s) => !!document.activeElement?.matches(s), seletor)) return;
  }
  assert.fail(`o ${tecla} não chega em ${seletor}`);
}

/** Os botões de `raiz` com o anel do foco cortado pela área que rola (`rola`): os lados que faltam de cada um. */
const aneisCortados = (p, raiz, rola) =>
  p.evaluate(([raiz, rola]) => {
    const fora = [];
    for (const b of document.querySelectorAll(`${raiz} button`)) {
      if (!b.checkVisibility()) continue;
      b.focus({ focusVisible: true });
      b.scrollIntoView({ block: 'nearest' });
      const cs = getComputedStyle(b);
      const anel = parseFloat(cs.outlineWidth) + parseFloat(cs.outlineOffset);
      const [x, r] = [b.getBoundingClientRect(), b.closest(rola).getBoundingClientRect()];
      const lados = [x.left - anel < r.left - 0.5 && 'esquerda', x.right + anel > r.right + 0.5 && 'direita', x.top - anel < r.top - 0.5 && 'em cima', x.bottom + anel > r.bottom + 0.5 && 'embaixo'].filter(Boolean);
      if (lados.length) fora.push(`${b.getAttribute('aria-label') ?? b.textContent}: ${lados.join(', ')}`);
    }
    return fora;
  }, [raiz, rola]);

async function dialogoPrende(p, botao, nome) {
  const abre = typeof botao === 'string' ? p.locator(botao).first() : p.getByRole('button', { name: botao }).first();
  await abre.focus();
  await p.keyboard.press('Enter');
  const janela = p.getByRole('dialog', { name: nome });
  await janela.waitFor();
  const dentro = () => janela.evaluate((e) => e.contains(document.activeElement));
  await p.waitForTimeout(300);
  assert.ok(await dentro(), 'o foco vem para o diálogo ao abrir');
  for (const tecla of ['Tab', 'Shift+Tab'])
    for (let i = 0; i < 14; i++) {
      await p.keyboard.press(tecla);
      assert.ok(await dentro(), `o ${i + 1}º ${tecla} fica no diálogo`);
    }
  await p.keyboard.press('Escape');
  await janela.waitFor({ state: 'detached' });
  assert.ok(await abre.evaluate((e) => e === document.activeElement), `o foco volta ao botão, não ao ${JSON.stringify(await foco(p))}`);
}

(async () => {
  const s = await montar();
  const b = await chromium.launch();
  const falhas = [];
  const passo = async (nome, email, hash, pronto, fazer) => {
    if (process.env.SO && !nome.includes(process.env.SO)) return;
    const { ctx, p, erros } = await abrir(b, s, email, hash, { modo: 'claro' });
    try {
      await p.locator(pronto).first().waitFor({ timeout: 30000 });
      await p.waitForTimeout(500);
      await fazer(p);
      assert.deepEqual(erros, [], 'sem erro na página');
      console.log(`ok: ${nome}`);
    } catch (e) {
      falhas.push(nome);
      console.error(`FALHOU: ${nome}\n${e.message}`);
    } finally {
      await ctx.close();
    }
  };
  try {
    await passo('o Esc da lupa recolhe a busca e o foco fica nela', CHEFE, '#/designer/producoes', '.lupa-do-topo .busca.lupa', async (p) => {
      const campo = p.locator('.lupa-do-topo input');
      const aberta = () => p.locator('.lupa-do-topo .busca.lupa.aberta').count();
      await tabAte(p, '.lupa-do-topo input');
      await p.keyboard.type('cozinha');
      await p.keyboard.press('Escape');
      let f = await foco(p);
      assert.equal(f.tag, 'INPUT', `o foco na lupa, não no ${f.tag}`);
      assert.ok(f.contorno, 'o contorno à vista');
      assert.equal(await campo.inputValue(), '');
      assert.equal(await aberta(), 0, 'recolhida');
      for (const tecla of ['Enter', 'Space', '/']) {
        await p.keyboard.press(tecla);
        assert.equal(await aberta(), 1, `o ${tecla} reabre`);
        assert.equal(await campo.inputValue(), '', `o ${tecla} não escreve`);
        await p.keyboard.press('Escape');
        assert.equal(await aberta(), 0);
      }
      await p.keyboard.type('a');
      assert.equal(await aberta(), 1, 'digitar reabre');
      assert.equal(await campo.inputValue(), 'a');
      await p.keyboard.press('Escape');
      await p.keyboard.press('Tab');
      f = await foco(p);
      assert.match(f.classe, /perfil/, 'o Tab segue para o perfil');
    });

    await passo('o Esc e o Cancelar da campanha nova devolvem o foco ao botão', CHEFE, '#/campanhas', '.camp-nova', async (p) => {
      await tabAte(p, '.camp-nova');
      await p.keyboard.press('Enter');
      await p.locator('.camp-nome-campo input').waitFor();
      await p.keyboard.press('Escape');
      let f = await foco(p);
      assert.match(f.classe ?? '', /camp-nova/, `o Esc devolve o foco, não ao ${f.tag}`);
      assert.ok(f.contorno, 'o contorno à vista');
      await p.keyboard.press('Enter');
      await p.locator('.camp-nome-campo input').waitFor();
      await tabAte(p, '.camp-nome-campo button[type="button"]');
      await p.keyboard.press('Space');
      f = await foco(p);
      assert.match(f.classe ?? '', /camp-nova/, `o Cancelar devolve o foco, não ao ${f.tag}`);
    });

    await passo('o Tab da escrita segue a tela: a Dock, o minimapa, a folha e as listas', RITA, `#/roteiros/${ROTEIRO}`, '.minimapa-trilho.pronto', async (p) => {
      const ordem = [];
      // a folha abre com o cursor no texto: o percurso começa no topo
      await p.locator('.barra-topo :is(a, button)').first().focus();
      for (let i = 0; i < 80; i++) {
        await p.keyboard.press('Tab');
        const onde = await p.evaluate(() => {
          const e = document.activeElement;
          const r = ['.dock-do-editor', '.minimapa-trilho', '.folha-escrita', '.escrita-lado'].find((c) => e?.closest(c));
          return { r: r ?? null, noTexto: !!e?.closest('.texto-escrita') };
        });
        if (onde.r && ordem.at(-1) !== onde.r) ordem.push(onde.r);
        // no texto o Tab é do tipo da linha: o Esc solta
        if (onde.noTexto) await p.keyboard.press('Escape');
        if (onde.r === '.escrita-lado') break;
      }
      assert.deepEqual(ordem, ['.dock-do-editor', '.minimapa-trilho', '.folha-escrita', '.escrita-lado']);
    });

    await passo('as listas da Dock: o nome fixo, o aria-pressed de à vista e o aria-expanded de aberta', RITA, `#/roteiros/${ROTEIRO}`, '.dock-do-editor [role="group"][aria-label="As listas ao lado da folha"]', async (p) => {
      const grupo = p.locator('.dock-do-editor [role="group"][aria-label="As listas ao lado da folha"]');
      const botao = grupo.getByRole('button', { name: 'Claquete', exact: true });
      assert.equal(await botao.count(), 1, 'o nome é o da lista');
      await p.locator('.barra-topo :is(a, button)').first().focus();
      await tabAte(p, '.dock-do-editor [role="group"][aria-label="As listas ao lado da folha"] button:first-child');
      const estado = () => botao.evaluate((e) => [e.getAttribute('aria-pressed'), e.getAttribute('aria-expanded'), e.dataset.dica ?? e.title]);
      const vistos = [];
      for (let i = 0; i < 4; i++) {
        const [pressed, expanded, dica] = await estado();
        vistos.push(`${pressed} ${expanded}`);
        const acao = pressed === 'false' ? 'Mostrar a lista Claquete' : expanded === 'true' ? 'Esconder a lista Claquete' : 'Abrir Claquete';
        assert.equal(dica, acao, 'o balão diz a ação');
        await p.keyboard.press(i % 2 ? 'Space' : 'Enter');
        await p.waitForTimeout(300);
      }
      assert.ok(vistos.includes('true true') && vistos.includes('false false'), `aberta e escondida: ${vistos.join(', ')}`);
    });

    await passo('cada "?" da Configuração diz de que seção é', CHEFE, '#/configuracao/edicao', '.cfg-ajuda', async (p) => {
      const nomes = await p.locator('.cfg-ajuda > button').evaluateAll((bs) => bs.map((e) => e.getAttribute('aria-label')));
      assert.ok(nomes.length > 1 && new Set(nomes).size === nomes.length, `nomes sem repetir: ${nomes.join(' · ')}`);
      assert.ok(nomes.every((n) => /^O que é (?!isto).+\?$/.test(n)), nomes.join(' · '));
      await tabAte(p, '.cfg-ajuda > button');
      await p.keyboard.press('Enter');
      await p.locator('.cfg-ajuda-texto').waitFor();
    });

    await passo('a dica do interruptor fica fora do nome, na descrição', CHEFE, '#/configuracao/preferencias', '.preferencia-codigo-versoes', async (p) => {
      const chave = p.getByRole('switch', { name: 'Mostrar o código das versões', exact: true });
      assert.equal(await chave.count(), 1, 'o nome é só o rótulo');
      assert.equal(await chave.evaluate((e) => document.getElementById(e.getAttribute('aria-describedby'))?.textContent), 'O código no fim do nome, como "(AH)"');
      await tabAte(p, '.preferencia-codigo-versoes');
      const antes = await chave.getAttribute('aria-checked');
      await p.keyboard.press('Space');
      assert.notEqual(await chave.getAttribute('aria-checked'), antes);
    });

    await passo('o cartão dos atalhos leva e devolve o foco: pela tecla e pela linha do menu do perfil', CHEFE, '#/configuracao', '.perfil-botao', async (p) => {
      await p.keyboard.press('?');
      await p.locator('.atalhos-cartao').waitFor();
      let f = await foco(p);
      assert.match(f.classe ?? '', /atalhos-cartao/, `o foco no cartão, não no ${f.tag}`);
      assert.ok(f.contorno, 'o contorno à vista');
      await p.keyboard.press('Escape');
      await p.locator('.atalhos-cartao').waitFor({ state: 'detached' });
      await tabAte(p, '.perfil-botao');
      await p.keyboard.press('Enter');
      const linha = p.getByRole('button', { name: /^Atalhos/ });
      await linha.waitFor();
      for (let i = 0; i < 20 && !(await linha.evaluate((b) => b === document.activeElement)); i++) await p.keyboard.press('Tab');
      await p.keyboard.press('Enter');
      await p.locator('.atalhos-cartao').waitFor();
      assert.match((await foco(p)).classe, /atalhos-cartao/);
      await p.keyboard.press('Escape');
      await p.locator('.atalhos-cartao').waitFor({ state: 'detached' });
      f = await foco(p);
      assert.match(f.classe ?? '', /perfil-botao/, `o Esc devolve ao botão do perfil, não ao ${f.tag}`);
      assert.ok(f.contorno);
    });

    const abrirOCard = async (p) => {
      await p.locator('.prod-claquete', { hasText: 'Cozinha de Vó' }).first().click();
      await p.locator('.card-aberto .cu-cab-ficha').waitFor();
      await p.waitForTimeout(500);
    };
    // onde, o botão que abre, o que abre e se o Tab sai dele (o balão com foco dentro o prende)
    const MENUS = [
      ['o menu do perfil', CHEFE, '#/campanhas', '.camp-nova', null, '.perfil-botao', '.perfil-painel', true],
      ['o "Ver como"', CHEFE, '#/campanhas', '.camp-nova', null, '.seletor-area', '.areas-menu', true],
      ['o "Quem vê" da escrita', RITA, `#/roteiros/${ROTEIRO}`, '.escrita-visibilidade', null, '.escrita-visibilidade .visibilidade', '.painel-compartilhar', true],
      ['o "···" da escrita', RITA, `#/roteiros/${ROTEIRO}`, '#escrita-mais', null, '#escrita-mais', '.menu-exportar', true],
      ['o "···" do card', LIA, '#/designer/producoes', '.prod-card', abrirOCard, '.cu-mais-acoes', '.menu-de-contexto', true],
      ['a busca da campanha no card', LIA, '#/designer/producoes', '.prod-card', abrirOCard, '.campanhas-do-card .cu-mais', '.pa-menu-campanha', true],
      ['a busca da atração no card', LIA, '#/designer/producoes', '.prod-card', abrirOCard, '.cu-cab-atracao .cu-valor', '.seletor-atracao', true],
      ['o balão do Status no card', LIA, '#/designer/producoes', '.prod-card', abrirOCard, '.cu-status', '.cfg-escolher', false],
    ];
    for (const [nome, email, hash, pronto, antes, botao, menu, saiNoTab] of MENUS)
      await passo(`${nome}: o Esc devolve o foco, o Tab não o deixa aberto e o Enter preso não o reabre`, email, hash, pronto, async (p) => {
        await antes?.(p);
        const aberto = p.locator(`${menu}:not([inert])`);
        const noBotao = () => p.evaluate((s) => !!document.activeElement?.matches(s), botao);
        await p.locator(botao).first().focus();
        await p.keyboard.press('Enter');
        await aberto.first().waitFor();
        // a busca da atração já abre com o foco no campo, o único dela
        if (menu !== '.seletor-atracao') await p.keyboard.press('Tab');
        assert.ok(await p.evaluate((s) => !!document.activeElement?.closest(s), menu), 'o foco entra');
        await p.keyboard.press('Escape');
        await p.waitForTimeout(50);
        assert.equal(await aberto.count(), 0, 'o Esc fecha');
        assert.ok(await noBotao(), `o foco volta ao botão, não ao ${JSON.stringify(await foco(p))}`);
        if (antes) assert.equal(await p.locator('.card-aberto').count(), 1, 'o card continua aberto');
        await p.keyboard.press('Enter');
        await aberto.first().waitFor();
        for (let i = 0; i < 40; i++) {
          await p.keyboard.press('Tab');
          if (!(await p.evaluate((s) => !!document.activeElement?.closest(s), menu))) break;
        }
        await p.waitForTimeout(50);
        assert.equal(await aberto.count(), saiNoTab ? 0 : 1, saiNoTab ? 'fecha quando o Tab sai' : 'o Tab dá a volta dentro dele');
      });

    await passo('o menu do perfil aberto pelo mouse no Safari, que não dá foco ao botão: o Esc leva o foco de dentro ao botão', CHEFE, '#/campanhas', '.camp-nova', async (p) => {
      await p.locator('.perfil-botao').evaluate((b) => b.click());
      await p.locator('.perfil-link').last().focus();
      await p.keyboard.press('Escape');
      await p.locator('.perfil-painel').waitFor({ state: 'detached' });
      assert.match((await foco(p)).classe ?? '', /perfil-botao/);
    });

    await passo('o Enter preso na opção do "Ver como" não abre o menu de novo', CHEFE, '#/campanhas', '.camp-nova', async (p) => {
      await p.locator('.seletor-area').focus();
      await p.keyboard.press('Enter');
      await p.locator('.areas-menu').waitFor();
      await p.keyboard.press('Tab');
      await p.keyboard.down('Enter');
      for (let i = 0; i < 5; i++) await p.keyboard.down('Enter');
      await p.keyboard.up('Enter');
      await p.waitForTimeout(50);
      assert.equal(await p.locator('.areas-menu:not([inert])').count(), 0);
      assert.match((await foco(p)).classe ?? '', /seletor-area/);
      await p.keyboard.press('Enter');
      await p.locator('.areas-menu:not([inert])').waitFor({ timeout: 1000 });
    });

    await passo('a saída: o que fecha esmaece sem segurar o clique, a tecla nem o próximo', CHEFE, '#/campanhas', '.camp-nova', async (p) => {
      const estado = () => p.evaluate(() => {
        const s = document.querySelector('.que-sai');
        return { sai: s && { inerte: s.inert, papel: s.getAttribute('role'), opacidade: Number(getComputedStyle(s).opacity) }, abertos: document.querySelectorAll('.perfil-painel:not([inert]), .areas-menu:not([inert])').length };
      });
      await p.locator('.perfil-botao').click();
      await p.waitForTimeout(300);
      const logo = await p.evaluate(async () => {
        const quadro = () => new Promise((ok) => requestAnimationFrame(ok));
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        await quadro();
        await quadro();
        const s = document.querySelector('.que-sai');
        const meio = s && [s.inert, s.getAttribute('role'), getComputedStyle(s).pointerEvents];
        // o próximo abre com o outro ainda saindo
        document.querySelector('.seletor-area').click();
        await quadro();
        return { meio, juntos: !!document.querySelector('.que-sai') && !!document.querySelector('.areas-menu:not([inert])') };
      });
      assert.deepEqual(logo, { meio: [true, null, 'none'], juntos: true });
      await p.waitForTimeout(400);
      assert.deepEqual(await estado(), { sai: null, abertos: 1 }, 'a cópia sai da página');
      await p.emulateMedia({ reducedMotion: 'reduce' });
      await p.keyboard.press('Escape');
      assert.deepEqual(await estado(), { sai: null, abertos: 0 }, 'com movimento reduzido, troca direto');
    });

    await passo('o tipo do trecho: o Tab para a etiqueta seguinte o fecha, e o Esc deixa o foco na etiqueta', RITA, `#/roteiros/${ROTEIRO}`, '.tipo-na-margem', async (p) => {
      await p.locator('.texto-escrita').first().click();
      await p.keyboard.type('NESTE SÁBADO, A FESTA COMEÇA.');
      await p.keyboard.press('Enter');
      await p.keyboard.type('NÃO PERCA.');
      const [um, dois] = [0, 1].map((i) => p.locator('.tipo-na-margem').nth(i));
      await dois.waitFor();
      const menu = p.locator('.menu-do-tipo:not([inert])');
      await um.focus();
      await p.keyboard.press('Space');
      await menu.waitFor();
      await p.keyboard.press('Escape');
      assert.equal(await menu.count(), 0);
      assert.ok(await um.evaluate((e) => e === document.activeElement), 'o foco continua na etiqueta');
      await p.keyboard.press('Space');
      await menu.waitFor();
      await p.keyboard.press('Tab');
      assert.ok(await dois.evaluate((e) => e === document.activeElement));
      assert.equal(await menu.count(), 0, 'fecha quando o Tab sai');
    });

    for (const [onde, email, hash] of [['escrita', RITA, `#/roteiros/${ROTEIRO}`], ['Produções', LIA, '#/designer/producoes']])
      await passo(`a Dock (${onde}): recolher e abrir pelo teclado guardam o foco, e o anel aparece inteiro`, email, hash, '.dock .dock-conteudo', async (p) => {
        if (await p.locator('.dock-recolher').count()) await p.locator('.dock-recolher').click();
        await p.locator('.dock-abrir').focus();
        await p.keyboard.press('Enter');
        assert.match((await foco(p)).classe ?? '', /dock-recolher/);
        await p.keyboard.press('Enter');
        assert.match((await foco(p)).classe ?? '', /dock-abrir/);
        await p.waitForTimeout(400);
        assert.deepEqual(await aneisCortados(p, '.dock[data-forma="recolhida"]', '.dock-conteudo'), []);
      });

    await passo('Montar a pauta: na coluna da esquerda, o anel do foco aparece inteiro, também no pé', CHEFE, '#/pauta/montar', '.montar-coluna', async (p) => {
      assert.ok(await p.locator('.montar-coluna').evaluate((e) => ((e.style.maxHeight = '260px'), e.scrollHeight > e.clientHeight + 20)), 'a coluna rola');
      assert.deepEqual(await aneisCortados(p, '.montar-coluna', '.montar-coluna'), []);
    });

    await passo('Configuração › Edição: o nome da etiqueta mostra o foco na borda, como os outros campos', CHEFE, '#/configuracao/edicao', '.cfg-etiqueta-nome', async (p) => {
      const campo = p.locator('.cfg-etiqueta-nome').first();
      const borda = () => campo.evaluate((e) => getComputedStyle(e).borderTopColor);
      const antes = await borda();
      await campo.focus();
      await p.waitForTimeout(250);
      assert.notEqual(await borda(), antes);
    });

    await passo('o diálogo "Marcar ausência" prende o Tab e devolve o foco', CHEFE, '#/pauta/montar', '.montar-corpo', (p) => dialogoPrende(p, /ausência/i, 'Marcar ausência'));
    await passo('o diálogo "Colar da planilha" prende o Tab e devolve o foco', CHEFE, '#/pauta/montar', '.montar-corpo', (p) => dialogoPrende(p, /planilha/i, 'Colar da planilha'));
    await passo('o diálogo de conferir as praças prende o Tab e devolve o foco', CHEFE, '#/configuracao/trello', '.cfg-praca .cfg-alca', async (p) => {
      await p.locator('.cfg-praca .cfg-alca').first().press('ArrowDown');
      await dialogoPrende(p, '.cfg-barra-salvar', /./);
    });
    await passo('o diálogo de trocar a base prende o Tab e devolve o foco', CHEFE, '#/configuracao/sistema', '.cfg-secao', async (p) => {
      const secao = p.locator('.cfg-secao[data-secao="conexoes"]');
      if (await secao.getAttribute('data-recolhido') !== null) await secao.locator('.prod-grupo-chev').click();
      await dialogoPrende(p, '.cfg-con-l:has-text("Base do Teable") .botao', /./);
    });
    await passo('o Comparar prende o Tab e devolve o foco ao Revisar', LIA, '#/designer', '.barra-topo', async (p) => {
      const agora = new Date().toISOString();
      const exibe = new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10);
      const claquete = `CHAMADA_TECLADO_${Number(exibe.slice(8))}/${Number(exibe.slice(5, 7))}`;
      const doc = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'LOC: TEXTO FICTÍCIO.' }] }] };
      for (const [id, extra] of [['teclado-a', {}], ['teclado-b', { substitui: 'teclado-a' }]]) {
        const meta = { claquete, titulo: claquete, programa: 'Programa Fictício', tipoPrograma: 'variedades', dataExibicao: exibe, capitulo: null, edicao: '', praca: 'RJ', redator: 'Redator Fictício', editor: 'Editora Fictícia', locutor: '', selo: '', duracaoAlvoSeg: 30, revisar: ['Data sem programa na grade'], ...extra };
        const r = await fetch(`${s.api}/roteiros/${id}`, { method: 'PUT', headers: { 'content-type': 'application/json', 'cf-access-authenticated-user-email': LIA }, body: JSON.stringify({ roteiro: { id, meta, doc, revisao: 1, criadoEm: agora, atualizadoEm: agora, publico: true }, nArtes: 1 }) });
        assert.ok(r.ok, `semear ${id}: ${r.status}`);
      }
      await p.reload();
      await dialogoPrende(p, '.ficha:has(.ficha-versao) .botao.primario:has-text("Revisar")', /^Comparar com/);
    });
  } finally {
    await b.close();
    await s.descer();
  }
  if (falhas.length) console.error(`\n${falhas.length} passo(s) falharam.`);
  process.exit(falhas.length ? 1 : 0);
})();
