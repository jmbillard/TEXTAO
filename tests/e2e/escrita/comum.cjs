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

/**
 * No computador (de 1000 px para cima), na escrita e na tela do roteiro, a Decupagem fica ao lado da folha e a claquete e os outros cartões da lateral
 * (as artes, os envios, o andamento), atrás do botão "Claquete e cartões": espera a coluna da Decupagem e mostra os
 * cartões (se já estão à vista, nada muda). Na tela do roteiro sem TC no texto, não há coluna: os cartões já estão à vista.
 */
async function mostrarOsCartoes(p) {
  await p.waitForSelector('.coluna-da-decupagem .decupagem-cartoes, .area:not(.com-decupagem) > aside.lado');
  if (!(await p.locator('.coluna-da-decupagem').count())) return;
  if (await p.locator('.coluna-da-decupagem.com-cartoes').count()) return;
  await p.click('.coluna-da-decupagem .decupagem-cartoes');
  await p.waitForSelector('.coluna-da-decupagem.com-cartoes');
}

/** As Artes abertas de começo para `emails` (a escolha guardada no servidor): para o teste que lê a lista das artes. */
async function artesAbertas(api, emails) {
  for (const email of emails) await fetch(`${api}/eu/preferencias`, { method: 'PUT', headers: { 'content-type': 'application/json', 'cf-access-authenticated-user-email': email }, body: JSON.stringify({ 'artes.recolhida': false }) });
}

/**
 * A praça mora na claquete (#460, como no protótipo): mostra os cartões ao lado da Decupagem, abre a claquete recolhida
 * e devolve o seletor da praça.
 */
async function pracaDaClaquete(p) {
  if (await p.locator('.coluna-da-decupagem:not(.com-cartoes) .claquete-da-escrita').count()) await mostrarOsCartoes(p);
  const recolhida = p.locator('.claquete-da-escrita .claquete-cabeca[aria-expanded="false"]');
  if (await recolhida.count()) await recolhida.click();
  const praca = p.locator('.claquete-da-escrita .claquete-praca');
  await praca.waitFor({ state: 'visible' });
  // a claquete e os cartões abrem animados: o balão da praça só abre com ela parada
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

module.exports = { LIA, MARINA, ENV_CADASTROS, artesAbertas, buscarEm, mostrarOsCartoes, pracaDaClaquete, subirEscrita, RAIZ };
