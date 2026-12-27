// A montagem comum das baterias da escrita (#556): o servidor de teste com os Cadastros (redatores e editores) lidos de
// um Teable falso, que só responde a leituras e nunca sai para a rede. Cada parte diz quem está nas tabelas.
const { join } = require('node:path');
const { subir } = require('../tour.e2e.cjs');
const RAIZ = join(__dirname, '..', '..', '..');

const LIA = 'lia.moraes@exemplo.com';
const MARINA = 'marina.teles@exemplo.com';
const ENV_CADASTROS = {
  TEABLE_URL: 'http://teable-falso',
  TEABLE_TOKEN: 'falso',
  TEABLE_REDATORES: 'tblRed',
  TEABLE_KEY_REDATORES: 'tblKeyRed',
  TEABLE_EDITORES: 'tblEdi',
  TEABLE_KEY_EDITORES: 'tblKeyEdi',
};

/** A leitura do Teable falso: devolve os registros da tabela pedida; qualquer outra coisa é erro. */
const buscarEm = (tabelas) => async (url, init = {}) => {
  const u = new URL(url);
  if (u.host !== 'teable-falso' || (init.method ?? 'GET') !== 'GET') throw new Error(`o teste não sai para a rede: ${url}`);
  const [, tabela] = /\/api\/table\/(\w+)\/record/.exec(u.pathname);
  return { ok: true, status: 200, json: async () => ({ records: tabelas[tabela] }), text: async () => '' };
};

/**
 * Sobe o servidor com os Cadastros das `tabelas` (`tblRed`, `tblKeyRed`, `tblEdi`, `tblKeyEdi`). A Lia é administradora,
 * a menos que `semAdministrador` diga o contrário (o `perfil` sobe sem administrador nenhum).
 */
async function subirEscrita(tabelas, { semAdministrador = false } = {}) {
  const { criarCadastros } = await import(join(RAIZ, 'servidor', 'cadastros.mjs'));
  const cadastros = criarCadastros(semAdministrador ? ENV_CADASTROS : { ...ENV_CADASTROS, CADASTRO_ADMINS: LIA }, { buscar: buscarEm(tabelas) });
  return subir(semAdministrador ? { cadastros } : { cadastros, env: { CADASTRO_ADMINS: LIA } });
}

/** As Artes abertas de começo para `emails` (a escolha guardada no servidor): para o teste que lê a lista das artes. */
async function artesAbertas(api, emails) {
  for (const email of emails) await fetch(`${api}/eu/preferencias`, { method: 'PUT', headers: { 'content-type': 'application/json', 'cf-access-authenticated-user-email': email }, body: JSON.stringify({ 'artes.recolhida': false }) });
}

/**
 * A praça mora na claquete (#460, como no protótipo): abre a claquete recolhida e devolve o seletor da praça.
 */
async function pracaDaClaquete(p) {
  const recolhida = p.locator('.claquete-da-escrita .claquete-cabeca[aria-expanded="false"]');
  if (await recolhida.count()) await recolhida.click();
  const praca = p.locator('.claquete-da-escrita .claquete-praca');
  await praca.waitFor({ state: 'visible' });
  // a claquete abre animada: o balão da praça só abre com ela parada
  await praca.scrollIntoViewIfNeeded();
  await p.waitForFunction(
    () =>
      new Promise((ok) => {
        const e = document.querySelector('.claquete-da-escrita .claquete-praca');
        const antes = e?.getBoundingClientRect().top;
        requestAnimationFrame(() => requestAnimationFrame(() => ok(!!e && e.getBoundingClientRect().top === antes)));
      }),
  );
  return praca;
}

/**
 * O Novo roteiro começa pela etapa da claquete (Jean, 19/12): a linha em branco segue para a Decupagem, e a Dock volta ao
 * workspace Escrita, o da folha de antes. Começa na etapa aberta e termina com a folha pedida, no workspace Escrita (no
 * celular em pé, sem workspaces, no texto corrido).
 */
async function novoRoteiroNaEscrita(p) {
  await p.getByRole('button', { name: 'Seguir para a decupagem' }).click();
  // no celular em pé, a faixa da Dock não tem os workspaces: o roteiro fica no texto corrido
  await p.waitForSelector('[data-dock-workspace="escrita"], .dock-faixa');
  if (await p.locator('.dock-faixa').count()) return;
  await p.evaluate(() => document.querySelector('[data-dock-workspace="escrita"]').click());
}

/**
 * O Texto · Colunas mora na Dock (a Dock na web, 19/12): o seletor de baixo do título fica escondido com ela. O `toque`
 * usa o dedo em vez do clique.
 */
async function verComo(p, ver, { toque = false } = {}) {
  const botao = p.locator(`[data-dock-ver="${ver}"]`);
  await (toque ? botao.tap() : botao.click());
  await p.waitForSelector(`.texto-escrita[data-visao="${ver}"]`);
}

/** O modo Folha entra e sai pelo expandir no canto da folha (a Dock na web, 19/12): o "Sair da Folha" do app saiu. */
async function modoFolha(p, ligar) {
  await p.locator(`.expandir-a-folha[aria-pressed="${!ligar}"]`).click();
  await p.waitForSelector(ligar ? '.folha-escrita.modo-folha' : '.folha-escrita:not(.modo-folha)');
  await transicaoParada(p);
}

/** A transição da página (a entrada e a saída da Folha) acabou: enquanto ela anda, o clique vai para a página toda. */
const transicaoParada = (p) => p.waitForFunction(() => !document.getAnimations().some((a) => a.effect?.pseudoElement?.startsWith('::view-transition')));

/** Mostra uma lista ao lado da folha pelo ícone da Dock, pelo balão: escondida ("Mostrar a lista X") ou recolhida ("Abrir X"). */
const mostrarLista = (p, nome) => p.locator(`.dock-do-editor button:is([data-dica="Mostrar a lista ${nome}"], [data-dica="Abrir ${nome}"])`).first().click();

/** As teclas como o CDP as manda (`modifiers`: 2 é o Ctrl, 8 é o Shift). */
const TECLA = {
  home: { key: 'Home', code: 'Home', windowsVirtualKeyCode: 36 },
  end: { key: 'End', code: 'End', windowsVirtualKeyCode: 35 },
  enter: { key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' },
  apagar: { key: 'Backspace', code: 'Backspace', windowsVirtualKeyCode: 8 },
  selecionarADireita: { key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39, modifiers: 8 },
  numero: (n) => ({ key: n, code: `Digit${n}`, windowsVirtualKeyCode: n.charCodeAt(0), text: n }),
  ctrl: (letra) => ({ key: letra, code: `Key${letra.toUpperCase()}`, windowsVirtualKeyCode: letra.toUpperCase().charCodeAt(0), modifiers: 2 }),
};

/** Manda as teclas no ritmo de quem digita, sem esperar a página responder à anterior (o `keyboard.press` esperaria). */
async function semEsperar(cdp, teclas, entreTeclas) {
  const enviadas = [];
  for (const { modifiers = 0, vezes = 1, text, ...tecla } of teclas)
    for (let i = 0; i < vezes; i++) {
      enviadas.push(cdp.send('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', modifiers, text, ...tecla }), cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', modifiers, ...tecla }));
      await new Promise((ok) => setTimeout(ok, entreTeclas));
    }
  await Promise.all(enviadas);
}

module.exports = { LIA, MARINA, ENV_CADASTROS, TECLA, artesAbertas, buscarEm, modoFolha, mostrarLista, novoRoteiroNaEscrita, pracaDaClaquete, semEsperar, subirEscrita, transicaoParada, verComo, RAIZ };
