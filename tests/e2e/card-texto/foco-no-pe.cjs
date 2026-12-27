// O foco pelo teclado no card aberto em pé (#267), rodado à parte do vitest:
// `NODE_PATH=$(npm root -g) PARTE=foco-no-pe npm run e2e:card-texto`.
//
// A 390 px, a faixa do papel cobre os 24 px acima do pé. Num card com 11 artes, como a designer (Lia) e como o chefe,
// no claro e no escuro (na conferência, só o claro), o Tab desce o card inteiro e o Shift+Tab volta: cada botão focado fica com o anel inteiro à
// vista, abaixo do topo de quem rola e acima da faixa.
// Com CAPTURAS=<pasta>, guarda a tela no botão focado mais perto do pé e no mais perto do topo.
// Nomes, e-mails e ids fictícios.
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { abrirTela, abrirCard } = require('../chegar.cjs');
const { temasDaRodada } = require('../variantes.cjs');

const { LIA, CHEFE, VOCAB, CLAQUETE, ARTE, subirComTeable, semear } = require('./comum.cjs');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) PARTE=foco-no-pe npm run e2e:card-texto');
  process.exit(2);
}
const CAPTURAS = process.env.CAPTURAS || '';
const FAIXA = 24;
const CARD = [{ id: ARTE[0].id, fields: { ...ARTE[0].fields, artes: 'A | B | C | D | E | F | G | H | I | J | K' } }];

/** Onde o anel do foco fica em relação à rolagem do card; null fora dela. */
const anelDoFoco = (p) =>
  p.evaluate((faixa) => {
    const a = document.activeElement;
    const rola = a?.closest('.card-aberto .cu-rola');
    if (!rola) return null;
    const estilo = getComputedStyle(a);
    const anel = estilo.outlineStyle === 'none' ? 0 : Math.max(0, parseFloat(estilo.outlineWidth) + parseFloat(estilo.outlineOffset));
    const c = a.getBoundingClientRect();
    const pe = document.querySelector('.card-aberto .cu-pe').getBoundingClientRect().top;
    return {
      nome: (a.getAttribute('aria-label') || a.textContent || a.className).trim().slice(0, 30),
      sobra: Math.round(pe - faixa - (c.bottom + anel)),
      folga: Math.round(c.top - anel - rola.getBoundingClientRect().top),
    };
  }, FAIXA);

/** Aperta a tecla até o foco voltar ao primeiro botão; devolve o anel de cada botão focado na rolagem. */
async function percorrer(p, tecla, foto) {
  const vistos = [];
  for (let i = 0; i < 150; i++) {
    await p.keyboard.press(tecla);
    // a cabeça e a rolagem assentam
    await p.waitForTimeout(150);
    const r = await anelDoFoco(p);
    if (!r) {
      if (vistos.length) break;
      continue;
    }
    vistos.push(r);
    if (foto) await foto(r);
  }
  return vistos;
}

async function principal() {
  const s = await subirComTeable({ arte: CARD });
  await semear(s, { versoes: [['O REALITY MAIS SABOROSO DA TV. '.repeat(20), undefined, 'DOZE: ']], descricao: 'Descrição. '.repeat(20) });
  const nav = await chromium.launch();
  let falhou = false;
  try {
    for (const tema of temasDaRodada())
      for (const [quem, pessoa] of [['lia', LIA], ['chefe', CHEFE]]) {
        const nome = `${quem}-${tema}`;
        const tela = await abrirTela(nav, s, 'producoes', { pessoa, tema, aparelho: 'celular', vocab: VOCAB, contexto: { viewport: { width: 390, height: 844 } } });
        const { p, erros } = tela;
        await abrirCard(tela, { claquete: CLAQUETE });
        await p.getByRole('dialog').locator('.cu-rola').waitFor();
        await p.waitForTimeout(600);
        for (const [tecla, lado] of [['Tab', 'sobra'], ['Shift+Tab', 'folga']]) {
          let menor = Infinity;
          const vistos = await percorrer(
            p,
            tecla,
            CAPTURAS &&
              (async (r) => {
                if (r[lado] >= menor) return;
                menor = r[lado];
                mkdirSync(CAPTURAS, { recursive: true });
                await p.screenshot({ path: join(CAPTURAS, `${nome}-${tecla === 'Tab' ? 'descendo' : 'subindo'}.png`) });
              }),
          );
          assert.ok(vistos.length > 20, `${nome}: o ${tecla} passa pelos botões do card (${vistos.length})`);
          const cortados = vistos.filter((r) => r.sobra < 0 || r.folga < 0);
          assert.deepEqual(cortados, [], `${nome}: com o ${tecla}, o anel do foco inteiro à vista`);
          console.log(`ok: ${nome}, ${tecla}: ${vistos.length} botões com o anel inteiro à vista`);
        }
        assert.deepEqual(erros, [], `${nome}: sem erros na página`);
        await tela.ctx.close();
      }
  } catch (e) {
    falhou = true;
    console.error(e);
  } finally {
    await nav.close();
    await s.descer();
  }
  process.exit(falhou ? 1 : 0);
}

module.exports = { rodar: principal };
