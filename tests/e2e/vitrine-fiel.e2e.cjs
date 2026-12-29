// Ponta a ponta da fidelidade da Vitrine (#445), rodado à parte do vitest: `npm run e2e:vitrine-fiel`.
//
// A Vitrine (`#/vitrine`, só do administrador) tem de mostrar cada peça como o app mostra: o mesmo CSS, as mesmas
// cores. A cor da aba e a etiqueta dos novos moram em CSS que depende do lugar onde a peça fica (`.abas-cad`,
// `.espera-frase`); se a vitrine esquece o lugar, o traço sai preto e grosso. Confere, no claro e no escuro, no
// computador e no celular:
// (a) a aba escolhida (`AbaDaLista`) fica no laranja que se lê (`--titulo-de-secao`, #625), sem rabisco, com o número na bolinha laranja (o `--no-ultra`
//     no `--ultra`); a fechada, com o número na bolinha monocromática;
// (b) o rabisco da `FraseAMao` é fino e na cor `--ultra`;
// (c) a etiqueta dos novos e a "mudou" têm o fundo `--tinta` e a letra `--papel`, como na regra do app;
// (d) nenhum elemento de nenhuma peça passa da caixa do cartão (nada vaza; numa área que rola de lado, conta a parte à
//     vista) e a página não rola para o lado;
// (f) nenhum texto colapsa numa coluna fina (uma ou duas letras por linha, como o título do convite compacto quando
//     a largura da peça some): texto de 8 letras ou mais em 4 linhas ou mais e com mais de uma linha a cada 3 letras;
// (g) nenhuma palavra curta (3 a 8 letras) quebra no meio dentro de uma peça: "QUI" e "hoje" uma letra por linha é o
//     cabeçalho do dia sem largura, não texto que quebra;
// (h) os botões lado a lado escrevem na mesma linha de base (#645);
// (e) a caixinha do desfazer fica dentro da caixa da variação, à vista (não metade fora da tela).
//
// Nomes e e-mails fictícios. Precisa do Playwright com o Chromium: NODE_PATH=$(npm root -g) npm run e2e:vitrine-fiel
const assert = require('node:assert/strict');
const { montar, abrir, CHEFE } = require('./temas.cjs');
const { linhasDeBaseTortas } = require('./coerencia.cjs');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:vitrine-fiel');
  process.exit(2);
}

/** Lê as cores computadas e as caixas das peças que importam. */
const medir = (p) =>
  p.evaluate(() => {
    const raiz = getComputedStyle(document.documentElement);
    const tok = (n) => {
      const t = document.createElement('i');
      t.style.color = `var(${n})`;
      document.body.append(t);
      const c = getComputedStyle(t).color;
      t.remove();
      return c;
    };
    const cor = (e, k) => (e ? getComputedStyle(e)[k] : null);
    const aba = document.querySelector('#peca-AbaDaLista .abas-cad button[aria-selected="true"]');
    const frase = document.querySelector('#peca-criarPalco .frase .risco path');
    const novo = document.querySelector('#peca-EtiquetaDeNovo .cu-conversa-novos');
    const mudou = document.querySelector('#peca-EtiquetaMudou .cu-conversa-novos');
    const caixa = document.querySelector('#peca-CaixinhaDoDesfazer .desfazer');
    const palco = caixa?.closest('.vitrine-palco');
    const cx = caixa?.getBoundingClientRect();
    const pc = palco?.getBoundingClientRect();
    const vazam = [];
    for (const peca of document.querySelectorAll('.vitrine-peca')) {
      const pr = peca.getBoundingClientRect();
      for (const e of peca.querySelectorAll('*')) {
        if (e.closest('svg') && e.tagName !== 'svg') continue;
        const cs = getComputedStyle(e);
        // o invisível não vaza (a régua escondida que mede o caminho, recortada na caixa dela)
        if (cs.display === 'none' || cs.position === 'fixed' || cs.visibility === 'hidden') continue;
        const b = e.getBoundingClientRect();
        if (!b.width || !b.height) continue;
        // o que mora numa área que rola de lado (o quadro, a faixa da Dock) aparece só até a borda dela: conta o pedaço
        // à vista; a própria área que rola continua conferida como qualquer elemento
        let { left, right } = b;
        for (let a = e.parentElement; a && a !== peca; a = a.parentElement) {
          if (getComputedStyle(a).overflowX === 'visible') continue;
          const ab = a.getBoundingClientRect();
          left = Math.max(left, ab.left);
          right = Math.min(right, ab.right);
        }
        if (right <= left) continue;
        if (right > pr.right + 1 || left < pr.left - 1) {
          vazam.push(`${peca.id} <${e.tagName.toLowerCase()}.${String(e.className).slice(0, 30)}>`);
          break;
        }
      }
    }
    const colapsos = [];
    for (const peca of document.querySelectorAll('.vitrine-peca')) {
      const w = document.createTreeWalker(peca, NodeFilter.SHOW_TEXT);
      let t;
      while ((t = w.nextNode())) {
        const txt = t.textContent.trim();
        const el = t.parentElement;
        if (txt.length < 8 || el.closest('svg')) continue;
        const cs = getComputedStyle(el);
        if (cs.display === 'none' || cs.visibility === 'hidden') continue;
        const r = document.createRange();
        r.selectNodeContents(t);
        const linhas = new Set([...r.getClientRects()].map((q) => Math.round(q.top))).size;
        if (linhas >= 4 && linhas > txt.length / 3) colapsos.push(`${peca.id} "${txt.slice(0, 24)}" em ${linhas} linhas`);
      }
    }
    const quebradas = [];
    for (const palco of document.querySelectorAll('.vitrine-palco')) {
      const w = document.createTreeWalker(palco, NodeFilter.SHOW_TEXT);
      let t;
      while ((t = w.nextNode())) {
        const el = t.parentElement;
        if (el.closest('svg')) continue;
        const cs = getComputedStyle(el);
        if (cs.display === 'none' || cs.visibility === 'hidden') continue;
        const txt = t.textContent;
        // o "_" junta as palavras (o nome de arquivo, o caminho): para o navegador, é uma palavra só, longa, que quebra onde precisar
        const letra = /[\p{L}\p{N}_]/u;
        for (const m of txt.matchAll(/[\p{L}\p{N}]{3,8}/gu)) {
          if (letra.test(txt[m.index - 1] ?? '') || letra.test(txt[m.index + m[0].length] ?? '')) continue;
          const r = document.createRange();
          r.setStart(t, m.index);
          r.setEnd(t, m.index + m[0].length);
          if (new Set([...r.getClientRects()].map((q) => Math.round(q.top))).size > 1) {
            quebradas.push(`${palco.closest('.vitrine-peca').id} "${m[0]}"`);
            break;
          }
        }
      }
    }
    return {
      colapsos,
      quebradas,
      ultra: tok('--ultra'),
      ultraDeLer: tok('--titulo-de-secao'),
      tinta: tok('--tinta'),
      papel: tok('--papel'),
      abaCor: cor(aba, 'color'),
      abaConta: cor(aba?.querySelector('.rot .prod-conta'), 'color'),
      abaContaFundo: cor(aba?.querySelector('.rot .prod-conta'), 'backgroundColor'),
      fechadaContaFundo: cor(document.querySelector('#peca-AbaDaLista .abas-cad button[aria-selected="false"] .prod-conta'), 'backgroundColor'),
      noUltra: tok('--no-ultra'),
      abaRisco: !!aba?.querySelector('svg.sub'),
      fraseTraco: cor(frase, 'stroke'),
      fraseLargura: cor(frase, 'strokeWidth'),
      novoFundo: cor(novo, 'backgroundColor'),
      novoLetra: cor(novo, 'color'),
      mudouFundo: cor(mudou, 'backgroundColor'),
      caixaDentro: !!cx && !!pc && cx.left >= pc.left - 1 && cx.right <= pc.right + 1 && cx.top >= pc.top - 1 && cx.bottom <= pc.bottom + 1,
      vazam,
      rolaLado: document.documentElement.scrollWidth > document.documentElement.clientWidth,
      raiz: raiz.getPropertyValue('--ultra').trim(),
    };
  });

(async () => {
  const s = await montar();
  const b = await chromium.launch();
  let falhou = false;
  try {
    for (const modo of ['claro', 'escuro']) {
      for (const celular of [false, true]) {
        const { ctx, p, erros } = await abrir(b, s, CHEFE, '#/vitrine', { modo, celular });
        await p.locator('.vitrine-cabeca').waitFor({ timeout: 30000 });
        await p.addStyleTag({ content: '*,*::before,*::after{animation-duration:0s!important;animation-delay:0s!important;transition:none!important}' });
        await p.waitForTimeout(800);
        // abre o "ler tudo" de todas, para o texto inteiro entrar na conferência
        await p.evaluate(() => document.querySelectorAll('.vitrine-ler-tudo').forEach((x) => x.click()));
        const m = await medir(p);
        const onde = `${modo}, ${celular ? 'celular' : 'computador'}`;
        assert.ok(m.abaCor, `a aba escolhida existe (${onde})`);
        assert.equal(m.abaCor, m.ultraDeLer, `a aba escolhida na cor --titulo-de-secao (${onde})`);
        assert.equal(m.abaConta, m.noUltra, `o número da aba escolhida no --no-ultra (${onde})`);
        assert.equal(m.abaContaFundo, m.ultra, `a bolinha da aba escolhida cheia do --ultra (${onde})`);
        assert.equal(m.fechadaContaFundo, m.papel, `a bolinha da aba fechada monocromática, no --papel (${onde})`);
        assert.equal(m.abaRisco, false, `a aba escolhida sem rabisco (${onde})`);
        assert.equal(m.fraseTraco, m.ultra, `o risco da FraseAMao na cor --ultra (${onde})`);
        assert.equal(parseFloat(m.fraseLargura), 2.2, `o risco da FraseAMao fino (${onde})`);
        assert.equal(m.novoFundo, m.tinta, `a etiqueta dos novos em tinta cheia (${onde})`);
        assert.equal(m.novoLetra, m.papel, `a letra da etiqueta dos novos (${onde})`);
        assert.equal(m.mudouFundo, m.novoFundo, `a "mudou" é a mesma etiqueta (${onde})`);
        assert.ok(m.caixaDentro, `a caixinha do desfazer dentro da caixa da variação (${onde})`);
        assert.deepEqual(await linhasDeBaseTortas(p), [], `os botões lado a lado na mesma linha de base (${onde})`);
        assert.deepEqual(m.colapsos, [], `nenhum texto colapsado numa coluna fina (${onde})`);
        assert.deepEqual(m.quebradas, [], `nenhuma palavra curta quebrada no meio (${onde})`);
        assert.deepEqual(m.vazam, [], `nada passa da caixa do cartão (${onde})`);
        assert.equal(m.rolaLado, false, `a página não rola para o lado (${onde})`);
        assert.deepEqual(erros, [], `sem erro na página (${onde})`);
        await ctx.close();
      }
    }
    console.log('e2e vitrine fiel: ok');
  } catch (e) {
    falhou = true;
    console.error(e);
  } finally {
    await b.close();
    await s.descer();
  }
  process.exit(falhou ? 1 : 0);
})();
