// A montagem comum das baterias do texto do card (#556): o servidor com o Teable falso e a Produção fictícia
// "SUPERCHEF 5/12 SP", com o roteiro ligado e os eventos do card. Nomes, e-mails e ids fictícios.
const { join } = require('node:path');
const { subir } = require('../tour.e2e.cjs');
const RAIZ = join(__dirname, '..', '..', '..');

const LIA = 'lia.moraes@exemplo.com';
const CHEFE = 'chefe.ficticia@exemplo.com';
const EDU = 'edu.lopes@exemplo.com';
const VOCAB = { programas: [], redatores: ['Bia Nunes'], editores: ['Eva Manhã'], pauta: [] };
const ID = 'roteiro-superchef-proto';
const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
const mais = (iso, n) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const sp = (iso, h) => new Date(`${iso}T${h}:00-03:00`).toISOString();
const CLAQUETE = 'SUPERCHEF 5/12 SP';
const ARTES = ['ESTREIA SÁBADO', 'OS 12 COZINHEIROS', 'A GRANDE FINAL AO VIVO', 'VOTE NO APP'];
const ARTE = [{ id: 'recArteChef', fields: { card_ID: '', claquete: CLAQUETE, status: '["PRODUZINDO"]', entregue: false, arquivado: false, designers: '["Dora Lima","Lia Moraes"]', artes: ARTES.join(' | '), praca: null, filme: null, data_entrada: sp(mais(hoje, -3), '16:05') } }];
const DESIGNERS = [
  { id: 'recDesDora', fields: { designer: 'Dora Lima', email: 'dora.lima@exemplo.com', status: 'ativo' } },
  { id: 'recDesCaio', fields: { designer: 'Caio Reis', email: 'caio.reis@exemplo.com', status: 'ativo' } },
  { id: 'recDesLia', fields: { designer: 'Lia Moraes', email: LIA, status: 'ativo' } },
];
const AUTO = 'automação do Trello';
// os eventos do card (fictícios)
const EVENTOS = [
  ['criada', null, null, null, 'Bia Nunes', sp(mais(hoje, -3), '16:05')],
  ['etiqueta', 'SP', null, 'automatica', AUTO, sp(mais(hoje, -3), '16:06')],
  ['campo', 'prazo', null, `${mais(hoje, 2)}T18:00:00-03:00`, AUTO, sp(mais(hoje, -3), '16:06')],
  ['campo', 'prioridade', null, 'ALTA', 'Eva Manhã', sp(mais(hoje, -3), '17:20')],
  ['designer-entrou', null, null, 'Dora Lima', 'Dora Lima', sp(mais(hoje, -2), '09:41')],
  ['etapa', null, 'entrada', 'produzindo', AUTO, sp(mais(hoje, -2), '09:41')],
  ['arte-marcada', null, null, 'ESTREIA SÁBADO', 'Dora Lima', sp(mais(hoje, -2), '15:02')],
  ['designer-entrou', null, null, 'Lia Moraes', 'Dora Lima', sp(mais(hoje, -1), '10:15')],
  ['anexo-incluido', null, null, 'logo-superchef.png', 'Lia Moraes', sp(mais(hoje, -1), '11:30')],
  ['arte-marcada', null, null, 'OS 12 COZINHEIROS', 'Lia Moraes', sp(mais(hoje, -1), '18:47')],
  ['campo', 'prazo', `${mais(hoje, 2)}T18:00:00-03:00`, `${mais(hoje, 1)}T15:00:00-03:00`, 'Eva Manhã', sp(hoje, '08:55')],
  ['arte-incluida', null, null, 'VOTE NO APP', AUTO, sp(hoje, '09:02')],
  ['abriu-o-projeto', null, null, 'Lia Moraes', 'Lia Moraes', sp(hoje, '10:20')],
];

const P = (...partes) => ({ type: 'paragraph', content: partes.map((x) => (typeof x === 'string' ? { type: 'text', text: x } : { type: 'text', text: x.a, marks: [{ type: 'arte', attrs: { id: x.id, subtipo: '', grupo: null, obs: '', sugerido: false } }] })) });
const doc = (fala, quem = 'DOZE COZINHEIROS, UMA COZINHA SÓ: ') => ({
  type: 'doc',
  content: [P('TÉC: abre na cozinha do programa, panelas no fogo.'), P('LOC: ', { a: 'ESTREIA SÁBADO', id: 'c1' }, ` ${fala}`), P(quem, { a: 'OS 12 COZINHEIROS', id: 'c2' }), P('E NO FIM DA TEMPORADA, ', { a: 'A GRANDE FINAL AO VIVO', id: 'c3' }, '.'), P('QUEM FICA? QUEM SAI? ', { a: 'VOTE NO APP', id: 'c4' })],
});

/** O servidor de teste: o Teable falso com a `arte` e os `designers` dados (os da Produção fictícia, se nada for dito). */
async function subirComTeable({ arte = ARTE, designers = DESIGNERS } = {}) {
  const { TEABLE_FALSO, teableFalso } = await import(join(RAIZ, 'tests', 'fixtures', 'teable-falso.mjs'));
  const { comTabelas } = await import(join(RAIZ, 'servidor', 'tabelas-do-teable.mjs'));
  const { criarCadastros } = await import(join(RAIZ, 'servidor', 'cadastros.mjs'));
  const teable = teableFalso({ EDICAO_producao: 'pauta_e2e', ARTE_producao: 'arte_e2e', designers: 'designers_e2e' }, { registros: { ARTE_producao: arte, designers, EDICAO_producao: [] } });
  const PG = { TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso' };
  const env = { CADASTRO_ADMINS: CHEFE, ...TEABLE_FALSO, ...PG };
  return subir({ teable, pg: teable.abrirPg, trello: { env: { ...PG, ...comTabelas({ ARTE_producao: 'arte_e2e' }) }, consultar: teable.consultar }, cadastros: criarCadastros(env, { buscar: teable }), env });
}

/**
 * Liga o roteiro à Produção SUPERCHEF: o tour dos três, o Edu como editor, as versões guardadas (`versoes`, uma lista de
 * `[fala, marco, quem]`), a arte renomeada na revisão e os eventos. `meta` e `descricao` completam o que cada bateria usa.
 */
async function semear(s, { versoes, meta: extra = {}, descricao } = {}) {
  const como = (email) => (caminho, init = {}) => fetch(`${s.api}${caminho}`, { ...init, headers: { 'content-type': 'application/json', 'cf-access-authenticated-user-email': email, ...init.headers } });
  await s.app.releituraPronta;
  for (const email of [CHEFE, LIA, EDU]) await como(email)('/eu/tour', { method: 'POST' });
  const meta = { claquete: CLAQUETE, titulo: 'Superchef', programa: '', tipoPrograma: 'outro', dataExibicao: mais(hoje, 3), capitulo: null, edicao: '', praca: 'SP', redator: 'Bia Nunes', editor: 'Eva Manhã', locutor: '', selo: '', duracaoAlvoSeg: 30, duracaoModo: 'fechar', layout: 'padrao', status: 'rascunho', ...extra };
  const guardar = async ([fala, marco, quem]) => {
    const r = await como(LIA)(`/roteiros/${ID}`, { method: 'PUT', body: JSON.stringify({ roteiro: { id: ID, meta, doc: doc(fala, quem), revisao: 1, criadoEm: sp(mais(hoje, -3), '15:48'), atualizadoEm: new Date().toISOString() }, nArtes: 4, marco }) });
    if (!r.ok) throw new Error(`roteiro: ${r.status} ${await r.text()}`);
  };
  s.db.prepare("INSERT INTO usuarios (email, nome, visto_em, papel, papel_por, papel_em) VALUES (?, ?, '', 'editor', 'teste', ?) ON CONFLICT (email) DO UPDATE SET papel = excluded.papel").run(EDU, 'Edu Lopes', new Date().toISOString());
  for (const v of versoes) await guardar(v);
  s.db.prepare('UPDATE producoes SET roteiro_id = ? WHERE claquete = ?').run(ID, CLAQUETE);
  const producao = s.db.prepare('SELECT id FROM producoes WHERE claquete = ?').get(CLAQUETE).id;
  s.db.prepare('UPDATE producoes SET artes_mudadas = ? WHERE id = ?').run(JSON.stringify([{ arte: 'A GRANDE FINAL AO VIVO', antes: 'A FINAL AO VIVO', deOnde: 'revisao', quem: 'Bia Nunes', quando: sp(hoje, '09:30') }]), producao);
  if (descricao) s.db.prepare('UPDATE producoes SET descricao = ? WHERE id = ?').run(descricao, producao);
  const ev = s.db.prepare('INSERT INTO eventos (id, producao_id, tipo, campo, antes, depois, quem_id, quem_nome, quando, trello_acao, chave, anotado_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL, ?)');
  EVENTOS.forEach(([tipo, campo, antes, depois, quem, quando], i) => ev.run(`ev-chef-${i}`, producao, tipo, campo, antes, depois, quem ? `membro-${quem.normalize('NFD').replace(/[^a-z]/gi, '').toLowerCase()}` : null, quem, quando, quando));
}

module.exports = { LIA, CHEFE, EDU, VOCAB, ID, hoje, mais, sp, CLAQUETE, ARTES, ARTE, DESIGNERS, EVENTOS, P, doc, subirComTeable, semear, RAIZ };
