// A Dica (#502): o balão do PROMeiro no lugar do tooltip do navegador. `NODE_PATH=$(npm root -g) npm run e2e:dica`
// 1. nenhum `title` nativo sobra na página (o observador move para `data-dica`), nem depois de abrir o card;
// 2. o mouse parado abre depois de ~400 ms (antes disso, nada); o vizinho abre na hora, seco;
// 3. o atalho vai no chip ("Buscar [/]"); o balão fica dentro da janela, a 8 px das bordas;
// 4. o foco do teclado abre; o Esc no × fecha a Dica e o card juntos;
// 5. perto da borda de baixo, o balão vira para cima; o clique fecha e a Dica fica calada até o mouse sair;
//    o aria da dica (nome ou descrição) segue o texto à vista, também quando a largura muda e na tela aberta no celular;
// 6. no celular, segurar o dedo num botão mostra a Dica e não dispara a ação; o toque normal dispara.
// Nomes fictícios. Com CAPTURAS=pasta, grava as capturas.
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { montar, abrir, assentou, LIA } = require('./producoes/comum.cjs');
const { abrirCard } = require('./chegar.cjs');

const CAPTURAS = process.env.CAPTURAS || '';
if (CAPTURAS) mkdirSync(CAPTURAS, { recursive: true });
const foto = async (p, nome) => { if (CAPTURAS) await p.screenshot({ path: join(CAPTURAS, `${nome}.png`) }); };

/** O balão aberto: o texto, o chip, o lado, se abriu seco e onde está. */
const balao = (p) =>
  p.evaluate(() => {
    const l = document.querySelector('.dica-lugar');
    if (!l) return null;
    const b = l.querySelector('.dica-balao');
    const r = l.getBoundingClientRect();
    return {
      texto: b.querySelector('.dica-texto')?.textContent ?? '',
      tecla: b.querySelector('.dica-tecla')?.textContent ?? null,
      lado: l.getAttribute('data-lado'),
      seca: b.hasAttribute('data-seca'),
      oculta: b.getAttribute('aria-hidden'),
      caixa: { top: r.top, left: r.left, right: r.right, bottom: r.bottom },
      janela: { w: document.documentElement.clientWidth, h: innerHeight },
    };
  });
const titlesNativos = (p) => p.evaluate(() => [...document.querySelectorAll('[title]')].map((e) => `${e.tagName.toLowerCase()}.${e.className}: ${e.getAttribute('title')}`));
const meio = async (l) => {
  const b = await l.boundingBox();
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
};
/** Os elementos cujo aria da dica não segue o texto à vista (com texto, a descrição; sem texto, o nome). A escolha
    certa sai num lote quando o navegador fica ocioso (#533): espera o ócio antes de olhar. */
const nomesCoerentes = (p) =>
  p.evaluate(async () => {
    await new Promise((ok) => requestIdleCallback(() => ok()));
    return [...document.querySelectorAll('[data-dica-aria]')].filter((e) => {
      const visto = e.innerText.trim();
      const como = e.getAttribute('data-dica-aria');
      return como === 'aria-label' ? !!visto : como === 'aria-description' ? !visto : false;
    }).map((e) => `${e.className}: ${e.getAttribute('data-dica-aria')}`);
  });
const dentroDaJanela = (d, onde) => {
  assert.ok(d.caixa.left >= 8 - 0.5 && d.caixa.right <= d.janela.w - 8 + 0.5 && d.caixa.top >= 8 - 0.5 && d.caixa.bottom <= d.janela.h - 8 + 0.5, `${onde}: o balão dentro da janela, a 8 px das bordas (${JSON.stringify(d)})`);
};

(async () => {
  const c = await montar();
  let falhou = false;
  try {
    // ---------------------------------------------------------------- o computador
    {
      const { ctx, p, erros } = await abrir(c.navegador, c.url, { viewport: { width: 1440, height: 900 } });
      await assentou(p);
      assert.deepEqual(await titlesNativos(p), [], 'as Produções sem title nativo');
      const perfil = p.locator('.barra-topo .perfil-botao');
      assert.equal(await perfil.getAttribute('data-dica'), 'Seu perfil', 'o perfil com a dica');

      // o hover: nada antes de ~400 ms, o balão depois
      await p.mouse.move(5, 300);
      const ondePerfil = await meio(perfil);
      await p.mouse.move(ondePerfil.x, ondePerfil.y);
      await p.waitForTimeout(200);
      assert.equal(await balao(p), null, 'aos 200 ms, ainda sem a Dica');
      await p.waitForTimeout(350);
      const dPerfil = await balao(p);
      assert.ok(dPerfil, 'depois de ~400 ms, a Dica do perfil');
      assert.equal(dPerfil.texto, 'Seu perfil');
      assert.equal(dPerfil.lado, 'baixo', 'embaixo do botão');
      assert.equal(dPerfil.seca, false, 'a primeira abre com a entrada');
      assert.equal(dPerfil.oculta, 'true', 'o balão é aria-hidden');
      dentroDaJanela(dPerfil, 'o perfil, no canto');
      await foto(p, 'perfil');

      // o vizinho: a lupa abre na hora, seca, com o atalho no chip
      const lupa = p.locator('.barra-topo .lupa-da-barra');
      const ondeLupa = await meio(lupa);
      await p.mouse.move(ondeLupa.x, ondeLupa.y, { steps: 3 });
      await p.waitForTimeout(80);
      const dLupa = await balao(p);
      assert.ok(dLupa && dLupa.texto === 'Buscar' && dLupa.tecla === '/', `o vizinho abre na hora, com o atalho no chip (${JSON.stringify(dLupa)})`);
      assert.equal(dLupa.seca, true, 'o vizinho abre seco');
      await foto(p, 'lupa');
      await p.mouse.move(5, 500);
      await p.waitForTimeout(100);
      assert.equal(await balao(p), null, 'o mouse saiu: a Dica fecha');

      // perto da borda de baixo, vira para cima; o clique fecha e fica calada
      await p.evaluate(() => {
        const b = document.createElement('button');
        b.id = 'dica-no-pe';
        b.textContent = '?';
        b.title = 'Um botão no pé da página';
        b.style.cssText = 'position: fixed; bottom: 2px; left: 2px; z-index: 50; width: 30px; height: 30px';
        document.body.append(b);
      });
      const pe = p.locator('#dica-no-pe');
      assert.equal(await pe.getAttribute('data-dica'), 'Um botão no pé da página', 'o elemento novo também troca o title');
      assert.equal(await pe.getAttribute('title'), null);
      assert.equal(await pe.getAttribute('aria-description'), 'Um botão no pé da página', 'com texto, a dica vai no aria-description');
      await p.waitForTimeout(600);
      const ondePe = await meio(pe);
      await p.mouse.move(ondePe.x, ondePe.y);
      await p.waitForTimeout(550);
      const dPe = await balao(p);
      assert.ok(dPe, 'a Dica do pé abriu');
      assert.equal(dPe.lado, 'cima', 'perto da borda de baixo, vira para cima');
      dentroDaJanela(dPe, 'o pé, no canto de baixo');
      await foto(p, 'pe-vira');
      await p.mouse.down();
      await p.mouse.up();
      await p.waitForTimeout(700);
      assert.equal(await balao(p), null, 'o clique fecha, e a Dica fica calada com o mouse parado no mesmo botão');
      await p.mouse.move(ondePe.x + 3, ondePe.y);
      await p.waitForTimeout(600);
      assert.equal(await balao(p), null, 'mexer no mesmo botão não a traz de volta');
      await p.mouse.move(5, 500);
      await p.evaluate(() => document.getElementById('dica-no-pe')?.remove());

      // o que aparece debaixo do mouse parado depois do clique (o seletor do card que cresce) não abre a Dica sozinha
      await p.evaluate(() => {
        const botao = document.createElement('button');
        botao.id = 'dica-que-surge';
        botao.textContent = 'abrir';
        botao.style.cssText = 'position: fixed; left: 40px; top: 300px; z-index: 99;';
        botao.onclick = () => {
          const novo = document.createElement('button');
          novo.id = 'dica-surgiu';
          novo.title = 'Uma opção que surgiu';
          novo.textContent = 'opção';
          novo.style.cssText = 'position: fixed; left: 20px; top: 280px; width: 160px; height: 60px; z-index: 100;';
          document.body.append(novo);
        };
        document.body.append(botao);
      });
      await p.locator('#dica-que-surge').click();
      await p.waitForTimeout(900);
      assert.equal(await balao(p), null, 'o que surge debaixo do mouse parado fica calado');
      // apontado de verdade (sai e volta), abre
      await p.mouse.move(5, 500);
      const onde = await meio(p.locator('#dica-surgiu'));
      await p.mouse.move(onde.x, onde.y);
      await p.locator('.dica-lugar .dica-texto', { hasText: 'Uma opção que surgiu' }).waitFor();
      await p.mouse.move(5, 500);
      await p.evaluate(() => document.querySelectorAll('#dica-que-surge, #dica-surgiu').forEach((e) => e.remove()));

      // o card aberto: nenhum title nativo; o foco do teclado no × abre; o Esc fecha a Dica e o card
      await abrirCard(p, { claquete: 'Festa na Praça' });
      await p.getByRole('dialog').locator('.cu-area').waitFor();
      await assentou(p);
      assert.deepEqual(await titlesNativos(p), [], 'o card aberto sem title nativo');
      // o foco que o Esc devolve a quem abriu não abre a Dica; o que chega pelo Tab abre
      const mais = p.locator('.card-aberto .cu-mais-acoes');
      await mais.focus();
      await p.keyboard.press('Enter');
      await p.locator('[role="menu"]').waitFor();
      await p.keyboard.press('Escape');
      await p.waitForTimeout(500);
      assert.ok(await mais.evaluate((e) => e === document.activeElement), 'o Esc do menu devolve o foco ao "Mais ações"');
      assert.equal(await balao(p), null, 'o foco devolvido não abre a Dica');
      await p.keyboard.press('Shift+Tab');
      await p.keyboard.press('Tab');
      await p.waitForTimeout(80);
      assert.equal((await balao(p))?.texto, 'Mais ações', 'o foco pelo Tab abre a Dica');
      const x = p.locator('.card-aberto .card-aberto-fechar');
      assert.equal(await x.getAttribute('data-dica'), 'Fechar a Produção (Esc)');
      await p.keyboard.press('Shift');
      await x.focus();
      assert.ok(await x.evaluate((e) => e.matches(':focus-visible')), 'o foco do teclado no ×');
      await p.waitForTimeout(80);
      const dX = await balao(p);
      assert.ok(dX && dX.texto === 'Fechar a Produção' && dX.tecla === 'Esc', `o foco do teclado abre a Dica do × (${JSON.stringify(dX)})`);
      dentroDaJanela(dX, 'o × do card');
      await foto(p, 'card-fechar');
      await p.keyboard.press('Escape');
      await p.waitForTimeout(500);
      assert.equal(await balao(p), null, 'o Esc fecha a Dica');
      assert.equal(await p.locator('section.card-aberto').count(), 0, 'e o mesmo Esc fecha o card');
      assert.deepEqual(await titlesNativos(p), [], 'nenhum title nativo no fim');
      // o leitor de tela, como era com o title: com texto à vista, a dica é a descrição; sem texto (o CSS que esconde o
      // texto numa largura menor), é o nome. A escolha acompanha a largura da janela.
      assert.deepEqual(await nomesCoerentes(p), [], 'no computador, o aria da dica segue o texto à vista');
      await p.setViewportSize({ width: 390, height: 844 });
      await p.waitForTimeout(600);
      assert.deepEqual(await nomesCoerentes(p), [], 'na largura do celular, também (o nome muda com o texto escondido)');
      assert.deepEqual(erros, [], 'sem erro na página');
      await ctx.close();
      console.log('ok computador: o hover de ~400 ms, o vizinho na hora, o chip, a virada, o clique, o foco e o Esc');
    }

    // ---------------------------------------------------------------- o celular
    {
      const { ctx, p, erros } = await abrir(c.navegador, c.url, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
      await assentou(p);
      assert.deepEqual(await titlesNativos(p), [], 'no celular, sem title nativo');
      assert.deepEqual(await nomesCoerentes(p), [], 'aberta no celular, o aria da dica segue o texto que o CSS deixou à vista');
      const perfil = p.locator('.barra-topo .perfil-botao');
      const ponto = await meio(perfil);
      const cdp = await p.context().newCDPSession(p);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [ponto] });
      await p.waitForTimeout(700);
      const dDedo = await balao(p);
      assert.ok(dDedo && dDedo.texto === 'Seu perfil', `segurar o dedo mostra a Dica (${JSON.stringify(dDedo)})`);
      dentroDaJanela(dDedo, 'o perfil no celular');
      await foto(p, 'celular-segurar');
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await p.waitForTimeout(400);
      assert.equal(await p.locator('.perfil-painel').count(), 0, 'segurar e soltar não abre o perfil');
      assert.ok(await balao(p), 'a Dica fica um instante depois de soltar');
      await p.waitForTimeout(1500);
      assert.equal(await balao(p), null, 'e sai sozinha');
      // o toque normal dispara a ação, sem Dica
      await p.touchscreen.tap(ponto.x, ponto.y);
      await p.locator('.perfil-painel').waitFor({ timeout: 3000 });
      assert.equal(await balao(p), null, 'o toque não mostra a Dica');
      await cdp.detach();
      assert.deepEqual(erros, [], 'sem erro na página');
      await ctx.close();
      console.log('ok celular: segurar mostra a Dica e não dispara a ação; o toque dispara');
    }
  } catch (e) {
    falhou = true;
    console.error(e);
  } finally {
    await c.descer();
  }
  process.exit(falhou ? 1 : 0);
})();
