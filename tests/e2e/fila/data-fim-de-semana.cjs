// Ponta a ponta da data "D E D/MM" da claquete (#405), rodado à parte do vitest:
// NODE_PATH=$(npm root -g) PARTE=data-fim-de-semana node tests/e2e/fila.e2e.cjs
//
// Sobe o servidor e o Vite como o e2e do tour (banco temporário, dados fictícios, nada sai para a rede). Solta na Fila
// um .docx com o nome "FDS(ESPORTE)<d>_E_<d+1>_<mês>.docx" (o fim de semana) e confere que a Fila mostra o período a
// partir do começo, que o roteiro guarda a data de exibição no primeiro dia e que, já no Trello, a Agenda põe a
// claquete no primeiro dia, com o "até" do último. Com CAPTURAS=pasta, as capturas da Fila e da Agenda.
process.env.TZ = 'America/Sao_Paulo';
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { subir, contexto } = require('../tour.e2e.cjs');
const { docxInventado } = require('../docx-inventado.cjs');
const { semCheckVerde } = require('../coerencia.cjs');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) PARTE=data-fim-de-semana node tests/e2e/fila.e2e.cjs');
  process.exit(2);
}

const CAPTURAS = process.env.CAPTURAS || '';
const OUTRA = 'outra.pessoa@exemplo.com';
const isoLocal = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const diaMais = (n) => {
  const h = new Date();
  return new Date(h.getFullYear(), h.getMonth(), h.getDate() + n);
};
// o fim de semana fictício: dois dias seguidos no mesmo mês, a partir de daqui a 3 dias
const n = [3, 4, 5].find((i) => diaMais(i).getMonth() === diaMais(i + 1).getMonth());
const [sabado, domingo] = [diaMais(n), diaMais(n + 1)];
const mes = sabado.getMonth() + 1;
const ARQUIVO = `FDS(ESPORTE)${sabado.getDate()}_E_${domingo.getDate()}_${mes}.docx`;
const CLAQUETE = `FDS(ESPORTE)${sabado.getDate()} E ${domingo.getDate()}/${mes}`;
const dd = (d) => String(d.getDate()).padStart(2, '0');

let falhou = false;
const conferir = (ok, texto) => {
  console.log(`${ok ? 'ok ' : 'FALHOU'} ${texto}`);
  if (!ok) falhou = true;
};
const capturar = async (p, nome) => {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  await p.waitForTimeout(450);
  await p.screenshot({ path: join(CAPTURAS, `${nome}.png`) });
};

async function main() {
  const amb = await subir();
  const navegador = await chromium.launch();
  try {
    const { ctx, p, erros } = await contexto(navegador, 'about:blank', { viewport: { width: 1440, height: 900 }, colorScheme: 'light' });
    await ctx.route((u) => u.pathname === '/api/eu/tour', (r) => r.fulfill({ json: { ok: true } }));
    await p.goto(`${amb.url}#/designer`);
    await p.waitForSelector('.convite-compacto, .fila-vazia, .secao-trello');

    // solto na Fila: o nome do arquivo com o fim de semana
    const base64 = (await docxInventado()).toString('base64');
    const salvo = p.waitForRequest((r) => r.method() === 'PUT' && /\/api\/roteiros\/[^/]+$/.test(new URL(r.url()).pathname), { timeout: 20000 });
    await p.evaluate(
      ({ nome, base64 }) => {
        const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
        const dt = new DataTransfer();
        dt.items.add(new File([bytes], nome, { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }));
        window.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true }));
      },
      { nome: ARQUIVO, base64 },
    );
    const id = new URL((await salvo).url()).pathname.split('/').pop();
    const corpo = JSON.parse((await salvo).postData() ?? '{}');
    conferir(corpo.roteiro?.meta?.claquete === CLAQUETE, `a claquete do nome é "${CLAQUETE}" (veio "${corpo.roteiro?.meta?.claquete}")`);
    conferir(corpo.roteiro?.meta?.dataExibicao === isoLocal(sabado), `a data de exibição é o começo, ${isoLocal(sabado)} (veio "${corpo.roteiro?.meta?.dataExibicao}")`);

    // a Fila mostra o período inteiro, do começo ao fim
    const ficha = p.locator('.ficha', { hasText: 'FDS' }).first();
    await ficha.waitFor({ timeout: 15000 });
    await p.waitForFunction(() => !document.querySelector('.ficha.lendo'), null, { timeout: 15000 });
    const texto = await ficha.innerText();
    conferir(texto.includes(`${dd(sabado)}/${String(mes).padStart(2, '0')} a `) && texto.includes(`${dd(domingo)}/${String(mes).padStart(2, '0')}`), `a Fila mostra o período a partir do dia ${sabado.getDate()} (veio "${texto.replace(/\s+/g, ' ')}")`);
    // redator e editor, o mesmo desenho na ficha
    const gente = await ficha.locator('.ficha-gente > span').evaluateAll((els) => els.map((e) => `${getComputedStyle(e).fontSize} ${getComputedStyle(e.querySelector('.duvida i') ?? e).fontSize}`));
    conferir(gente.length === 2 && gente[0] === gente[1], `redator e editor no mesmo corpo (${gente.join(' | ')})`);
    await semCheckVerde(p, 'a Fila: nada de ✓ verde');
    // a claquete entra na ficha letra a letra: a captura espera ela inteira
    await p.waitForFunction((c) => [...document.querySelectorAll('.ficha')].some((f) => f.innerText.replace(/\s+/g, '').includes(c)), CLAQUETE.replace(/\s+/g, ''), { timeout: 10000 }).catch(() => {});
    await capturar(p, '405-fila-claro');

    // já no Trello, a Agenda põe a claquete no primeiro dia, com o "até" do último
    const t = await fetch(`${amb.api}/roteiros/${id}/trello`, { method: 'POST', headers: { 'content-type': 'application/json', 'cf-access-authenticated-user-email': OUTRA }, body: JSON.stringify({ jaEsta: { card: 'cardfds405' } }) });
    conferir(t.ok, `o roteiro foi para a Agenda (${t.status})`);
    await p.reload();
    await p.waitForSelector('.secao-trello .sanfona', { timeout: 15000 });
    await p.waitForTimeout(1200);
    // o dia do começo conta o card, e o do fim não (a Conta do seletor); #455: a coluna do dia que vem, com a claquete
    // e o "até"
    const conta = (dia) => p.evaluate((d) => document.querySelector(`.secao-trello .sanfona-celula[data-dia="${d}"] .prod-conta`)?.textContent.trim() ?? '', dia);
    conferir((await conta(isoLocal(sabado))) === '1', `a Agenda conta a claquete no dia ${isoLocal(sabado)}`);
    conferir(!['1'].includes(await conta(isoLocal(domingo))), `e não no dia ${isoLocal(domingo)}`);
    const aberto = p.locator(`.secao-trello [data-coluna-dia="${isoLocal(sabado)}"] .agenda-dia-aberto`).first();
    await aberto.waitFor({ timeout: 5000 });
    await p.waitForTimeout(600);
    const noDia = (await aberto.innerText()).replace(/\s+/g, ' ');
    conferir(noDia.replace(/\s+/g, '').includes(CLAQUETE.replace(/\s+/g, '')), `aberto, o dia ${isoLocal(sabado)} mostra "${CLAQUETE}" (veio "${noDia}")`);
    conferir(noDia.includes(`até ${domingo.getDate()}/${mes}`), `com o "até ${domingo.getDate()}/${mes}" junto do dia`);
    await p.evaluate(() => scrollTo(0, document.querySelector('.secao-trello').getBoundingClientRect().top + scrollY - 8));
    await capturar(p, '405-agenda-claro');

    conferir(erros.length === 0, `nenhum erro na página${erros.length ? `: ${erros.join(' | ')}` : ''}`);
    await ctx.close();
  } catch (e) {
    conferir(false, e instanceof Error ? e.stack : String(e));
  } finally {
    await navegador.close();
    await amb.descer();
  }
  process.exit(falhou ? 1 : 0);
}

module.exports = { rodar: main };
