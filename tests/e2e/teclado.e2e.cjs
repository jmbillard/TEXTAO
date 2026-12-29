// Ponta a ponta do teclado (#628), rodado à parte do vitest: `npm run e2e:teclado`.
//
// Só com o teclado (Tab, Shift+Tab, Enter, Espaço e Esc): o Esc da lupa do topo recolhe a busca com o foco nela; o Esc e o
// Cancelar do nome da campanha nova devolvem o foco ao "Nova campanha"; na folha de escrita o Tab segue a tela (a Dock,
// o minimapa, a folha e as listas); os botões das listas da Dock têm o nome fixo, com o `aria-pressed` de à vista e o
// `aria-expanded` de aberta; na Configuração cada "?" diz de que seção é, a dica do interruptor fica fora do nome, o "?"
// dos atalhos é o último do Tab e o cartão dele leva o foco e o devolve. Os passos rodam todos, mesmo com um deles falho.
//
// Nomes e e-mails fictícios. Precisa do Playwright com o Chromium: NODE_PATH=$(npm root -g) npm run e2e:teclado
const assert = require('node:assert/strict');
const { montar, abrir, CHEFE, RITA, ROTEIRO } = require('./temas.cjs');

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

(async () => {
  const s = await montar();
  const b = await chromium.launch();
  const falhas = [];
  const passo = async (nome, email, hash, pronto, fazer) => {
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
  } finally {
    await b.close();
    await s.descer();
  }
  if (falhas.length) console.error(`\n${falhas.length} passo(s) falharam.`);
  process.exit(falhas.length ? 1 : 0);
})();
