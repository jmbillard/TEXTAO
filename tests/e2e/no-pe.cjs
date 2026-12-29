/* #645: a caixinha do desfazer fica 12px acima da barra do pé, sem cobrir nada dela. */
const assert = require('node:assert/strict');

/** @param barra o seletor; das que existem, vale a que está na largura da tela (os cards da faixa ficam ao lado) */
async function acimaDaBarra(p, barra, onde) {
  await p
    .waitForFunction(
      (b) => {
        const pe = [...document.querySelectorAll(b)].map((el) => el.getBoundingClientRect()).find((r) => r.height && r.left >= 0 && r.right <= innerWidth);
        const caixinha = [...document.querySelectorAll('.desfazer')].at(-1)?.getBoundingClientRect();
        return pe && caixinha && Math.abs(pe.top - caixinha.bottom - 12) <= 1.5;
      },
      barra,
      { timeout: 3000 },
    )
    .catch(async () => {
      const lugares = await p.evaluate((b) => [b, '.desfazer'].map((s) => [...document.querySelectorAll(s)].map((el) => JSON.stringify(el.getBoundingClientRect()))), barra);
      throw new assert.AssertionError({ message: `${onde}: a caixinha devia ficar 12px acima de ${barra}: ${JSON.stringify(lugares)}` });
    });
}

/** O mesmo onde a tela não tem o que desfazer na hora: com uma caixinha de prova, na frase mais longa. */
async function caberiaACaixinha(p, barra, onde) {
  await p.evaluate(() => {
    const d = document.createElement('div');
    d.className = 'desfazer prova';
    d.innerHTML = '<span class="desfazer-texto"><b class="mono">CHAMADA_20/12</b> ainda não foi desfeito: sem conexão, tentando de novo.</span><button class="botao-texto desfazer-botao">Desfazer</button><button class="desfazer-fechar"></button>';
    document.body.append(d);
  });
  await acimaDaBarra(p, barra, onde);
  await p.evaluate(() => document.querySelector('.desfazer.prova').remove());
}

module.exports = { acimaDaBarra, caberiaACaixinha };
