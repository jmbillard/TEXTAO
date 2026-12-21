// Ponta a ponta dos sublinhados de texto-botão (#469), rodado à parte do vitest: `npm run e2e:sem-sublinhado`.
//
// A regra do "+ …" (#300) no app todo: nenhum botão ou link de texto tem o sublinhado parado; ele aparece só no hover e
// no foco do teclado, e o foco fica sempre à vista (o contorno do :focus-visible). Varre a Vitrine (todas as peças, com
// o "Ler tudo" aberto) e as telas principais, e confere com o `sublinhadosParados` (`coerencia.cjs`). Os sublinhados com
// significado (o trecho de arte, o texto do roteiro…) estão na lista de exceções, `EXCECOES_DO_SUBLINHADO`. Confere
// também que o "Ler tudo e quando usar" ganha o sublinhado no hover e no foco, e que o foco mostra o contorno. E as
// sugestões ("SP? RJ?"): nenhuma opção com o próprio sublinhado; um traço só (a troca dele é o e2e:sugestoes-risco).
//
// Nomes e e-mails fictícios. Precisa do Playwright com o Chromium: NODE_PATH=$(npm root -g) npm run e2e:sem-sublinhado
const assert = require('node:assert/strict');
const { montar, abrir, CHEFE, LIA, BRUNO, RITA, ROTEIRO } = require('./temas.cjs');
const { sublinhadosParados } = require('./coerencia.cjs');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:sem-sublinhado');
  process.exit(2);
}

(async () => {
  const s = await montar();
  const b = await chromium.launch();
  let falhou = false;
  try {
    // a Vitrine: todas as peças, com o texto inteiro
    {
      const { ctx, p, erros } = await abrir(b, s, CHEFE, '#/vitrine', { modo: 'claro' });
      await p.locator('.vitrine-cabeca').waitFor({ timeout: 30000 });
      await p.waitForTimeout(800);
      assert.deepEqual(await sublinhadosParados(p), [], 'a vitrine sem sublinhado parado');
      await p.evaluate(() => document.querySelectorAll('.vitrine-ler-tudo').forEach((x) => x.click()));
      await p.waitForTimeout(300);
      assert.deepEqual(await sublinhadosParados(p), [], 'a vitrine com o "Ler tudo" aberto, sem sublinhado parado');
      // o hover e o foco do teclado sublinham; o foco mostra o contorno
      const ler = p.locator('.vitrine-ler-tudo').first();
      await ler.scrollIntoViewIfNeeded();
      const decoracao = () => ler.evaluate((e) => getComputedStyle(e).textDecorationLine);
      await ler.hover();
      assert.equal(await decoracao(), 'underline', 'o hover sublinha');
      await p.mouse.move(0, 0);
      await ler.evaluate((e) => e.blur());
      assert.equal(await decoracao(), 'none', 'parado, sem sublinhado');
      // o foco pelo teclado: depois de uma tecla, o foco no botão é o :focus-visible
      await p.keyboard.press('Shift');
      await ler.focus();
      assert.ok(await ler.evaluate((e) => e.matches(':focus-visible')), 'o foco do teclado');
      assert.equal(await decoracao(), 'underline', 'o foco do teclado sublinha');
      assert.notEqual(await ler.evaluate((e) => getComputedStyle(e).outlineStyle), 'none', 'o foco fica à vista');
      // as sugestões: um traço só, sem sublinhado em nenhuma opção; o risco se anima por trim (e2e:sugestoes-risco, #470)
      const sug = p.locator('#peca-SugestoesEmBotoes .sugestoes-em-botoes').first();
      await sug.scrollIntoViewIfNeeded();
      const traco = async () => sug.evaluate((g) => {
        const t = g.querySelector('.sug-traco');
        return { n: g.querySelectorAll('.sug-traco').length, vista: t ? getComputedStyle(t).opacity : null, depois: [...g.querySelectorAll('.ligar-sug')].map((b) => getComputedStyle(b, '::after').content) };
      });
      await sug.locator('.ligar-sug').nth(0).hover();
      await p.waitForTimeout(500);
      const emSP = await traco();
      assert.equal(emSP.n, 1, 'um traço só');
      assert.ok(emSP.depois.every((c) => c === 'none' || c === 'normal'), 'nenhuma opção com o próprio sublinhado');
      assert.equal(emSP.vista, '1', 'o traço à vista no hover');
      await p.mouse.move(0, 0);
      await p.waitForTimeout(500);
      assert.equal((await traco()).vista, '0', 'sem hover, foco nem escolhida, o traço some');
      assert.deepEqual(erros, [], 'a vitrine sem erro na página');
      await ctx.close();
    }
    // as telas principais
    const telas = [
      ['Hoje', LIA, '#/', '.hoje-arranjo'],
      ['Produções', LIA, '#/designer/producoes', '.prod-card'],
      ['Fila', LIA, '#/designer', '.barra-topo .perfil'],
      ['Pauta', BRUNO, '#/pauta', '.pauta-cabeca'],
      ['Roteiros', RITA, '#/roteiros', '.meus-roteiros'],
      ['Folha do roteiro', RITA, `#/roteiros/${ROTEIRO}`, '.folha-escrita'],
      ['Campanhas', LIA, '#/campanhas', '.barra-topo .perfil'],
      ['Configuração', CHEFE, '#/configuracao', '.barra-topo .perfil'],
    ];
    for (const [tela, email, hash, pronto] of telas) {
      for (const celular of [false, true]) {
        const { ctx, p, erros } = await abrir(b, s, email, hash, { modo: 'claro', celular });
        await p.locator(pronto).first().waitFor({ timeout: 15000 });
        await p.waitForTimeout(500);
        const onde = `${tela} (${celular ? 'celular' : 'computador'})`;
        assert.deepEqual(await sublinhadosParados(p), [], `${onde}: sem sublinhado parado`);
        // a busca da folha aberta, com o Substituir escolhido (#610): o botão escolhido não sublinha parado
        if (tela === 'Folha do roteiro' && !celular) {
          // o atalho abre a busca (o evento busca-na-folhar, que abria antes, saiu com o #612)
          await p.keyboard.press('Control+f');
          await p.locator('.busca-na-folha-texto').click();
          await p.locator('.busca-na-folha-texto[aria-expanded="true"]').waitFor({ timeout: 5000 });
          await p.mouse.move(0, 0);
          await p.locator('.busca-na-folha-texto').evaluate((e) => e.blur());
          assert.deepEqual(await sublinhadosParados(p), [], `${onde}, com a busca e o Substituir abertos: sem sublinhado parado`);
        }
        assert.deepEqual(erros, [], `${onde}: sem erro na página`);
        await ctx.close();
      }
    }
    console.log('e2e sem sublinhado: ok');
  } catch (e) {
    falhou = true;
    console.error(e);
  } finally {
    await b.close();
    await s.descer();
  }
  process.exit(falhou ? 1 : 0);
})();
