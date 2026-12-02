// Ponta a ponta da rubrica de quem revisou na ficha da Fila, rodado à parte do vitest:
// NODE_PATH=$(npm root -g) node tests/e2e/rubrica-da-revisao.e2e.cjs
//
// A ficha do roteiro revisado diz "rev. <nome>" só com o texto, como o card resumido da agenda: o estado vai na
// `BolinhaDeEstado` da ficha, nunca num ✓ (CLAUDE.md, regras de UI). Sobe o servidor e o Vite como o e2e do tour (banco
// temporário, dados fictícios, nada sai para a rede).
process.env.TZ = 'America/Sao_Paulo';
const assert = require('node:assert/strict');
const { subir, contexto } = require('./tour.e2e.cjs');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) node tests/e2e/rubrica-da-revisao.e2e.cjs');
  process.exit(2);
}

const OUTRA = 'outra.pessoa@exemplo.com';
const isoLocal = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

async function principal() {
  const amb = await subir();
  const navegador = await chromium.launch();
  try {
    const d = new Date();
    d.setDate(d.getDate() + 2);
    const claquete = `CHAMADA_FICTICIA_${d.getDate()}/${d.getMonth() + 1}`;
    const agora = new Date().toISOString();
    const meta = { claquete, titulo: claquete, programa: 'Programa Fictício', tipoPrograma: 'variedades', dataExibicao: isoLocal(d), capitulo: null, edicao: '', praca: 'RJ', redator: 'Redator Fictício', editor: 'Bruno Teixeira', locutor: '', selo: '', duracaoAlvoSeg: 30, duracaoModo: 'fechar', layout: 'padrao', status: 'rascunho' };
    const doc = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'LOC: TEXTO FICTÍCIO.' }] }] };
    const r = await fetch(`${amb.api}/roteiros/revficticio`, { method: 'PUT', headers: { 'content-type': 'application/json', 'cf-access-authenticated-user-email': OUTRA }, body: JSON.stringify({ roteiro: { id: 'revficticio', meta, doc, revisao: 1, criadoEm: agora, atualizadoEm: agora, publico: true }, nArtes: 2 }) });
    assert.ok(r.ok, `o roteiro fictício entrou (${r.status})`);
    amb.db.prepare('UPDATE roteiros SET revisado_email = ?, revisado_nome = ? WHERE id = ?').run(OUTRA, 'Outra Pessoa', 'revficticio');

    const { ctx, p, erros } = await contexto(navegador, 'about:blank', { viewport: { width: 1440, height: 900 } });
    await ctx.route((u) => u.pathname === '/api/eu/tour', (x) => x.fulfill({ json: { ok: true } }));
    await p.goto(`${amb.url}#/designer`);
    const rubrica = p.locator('.ficha .rubrica').first();
    await rubrica.waitFor({ timeout: 20000 });
    const texto = (await rubrica.innerText()).trim();
    assert.equal(texto, 'rev. Outra', `a rubrica é só o texto (veio "${texto}")`);
    const marca = await p.evaluate(() => document.querySelector('.ficha .rubrica')?.closest('.ficha')?.querySelector('.ficha-marca')?.innerHTML ?? '(sem marca)');
    assert.match(marca, /bolinha-estado/, `o estado da ficha vai na bolinha (veio "${marca}")`);
    console.log('ok: a ficha revisada diz "rev. Outra", sem ✓, e o estado vai na bolinha');
    assert.deepEqual(erros, [], 'nenhum erro na página');
    await ctx.close();
  } finally {
    await navegador.close();
    await amb.descer();
  }
}

principal().then(
  () => process.exit(0),
  (e) => {
    console.error(e);
    process.exit(1);
  },
);
