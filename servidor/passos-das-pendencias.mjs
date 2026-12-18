/*
 * Os Resolvidos das Pendências (#593, #596): cada ação da tela é um passo guardado no SQLite do PROMeiro, com um item
 * por registro que ela mexeu. A aba Resolvidos mostra os passos que a pessoa deu hoje (o dia de São Paulo), menos os
 * itens já desfeitos. O desfazer vale até o fim do dia, para o passo inteiro ou para um item, e só se o registro não
 * mudou desde o passo; o que mudou volta com o porquê.
 *
 * O passo guarda só dados: o item tem o `tipo`, o `alvo` (o registro), a `marca` (o que o registro tinha logo depois do
 * passo) e o `contexto` (o que a frase precisa e o registro pode não ter mais). O que se mostra e o que se faz vem do
 * tipo, na hora da leitura (`tipos`, que quem cria passa). Cada função recebe o item ({ alvo, marca, contexto }):
 *   - rotulo(item): a frase do item;
 *   - verbo(item, lido): o que o desfazer faz agora (muda com o estado do registro);
 *   - voltou(item, lido): o registro voltou por fora (outro desfazer): o item conta como desfeito;
 *   - conferir(item, lido): por que não se desfaz mais (o registro mudou, o desfazer sempre falharia), ou null;
 *   - confirma(item, lido)?: o que a tela mostra antes de desfazer, quando o desfazer pede confirmação, ou null;
 *   - desfazer(item, por, lido)?: Promise<{ erro } | { producao?, recriado? }>; o tipo sem ele não se desfaz (o
 *     `conferir` diz por quê);
 *   - caixinhaMs?: o prazo da caixinha do desfazer do tipo (o apagar, #604): dentro dele, contado da hora do passo, o
 *     desfazer vale mesmo depois da virada do dia;
 *   - preparar()?: Promise<lido>, o que o tipo precisa ler antes (o cadastro das atrações): roda uma vez por leitura ou
 *     desfazer, e só quando há item daquele tipo; o `lido` vai às outras funções.
 * O item cuja frase foi gravada pronta (a tabela de antes, com o `contexto.rotulo`) mostra a frase como veio.
 */
import { hojeEmBrasilia } from '../src/modelo/vocabularios.ts';

const HORAS_36 = 36 * 3_600_000;
const DIA = 86_400_000;
const ID = /^\d{1,12}$/;

/** As Produções, os casos e os avisos das Pendências são os dos últimos 90 dias. */
export const JANELA_EM_DIAS = 90;
/** O começo da janela das Pendências (ISO), a partir de `agora`. */
export const inicioDaJanela = (agora) => new Date(agora.getTime() - JANELA_EM_DIAS * DIA).toISOString();

/**
 * O dia de `agora` em São Paulo: `desde` é o corte da consulta (36 h antes, folga para qualquer fuso) e `tem(iso)` diz se
 * o instante cai nesse dia.
 */
export function diaDe(agora) {
  const hoje = hojeEmBrasilia(agora);
  return { desde: new Date(agora.getTime() - HORAS_36).toISOString(), tem: (iso) => hojeEmBrasilia(new Date(iso)) === hoje };
}

/** A tabela de antes guardava a frase e os itens num JSON dentro do passo: passam para a tabela dos itens. */
function migrarDaTabelaVelha(db, agora) {
  const colunas = db.prepare('PRAGMA table_info(pendencias_passos)').all().map((c) => c.name);
  if (!colunas.includes('itens')) return;
  const inserir = db.prepare('INSERT INTO pendencias_passos_itens (passo_id, posicao, tipo, alvo, marca, contexto, desfeito_em) VALUES (?, ?, ?, ?, ?, ?, ?)');
  db.exec('BEGIN');
  try {
    for (const l of db.prepare('SELECT * FROM pendencias_passos').all()) {
      const itens = JSON.parse(l.itens);
      itens.forEach((x, i) => {
        // a frase pronta de antes: o passo de um item só mostrava a do passo (com o card que fica)
        const rotulo = itens.length === 1 ? l.texto : x.rotulo;
        // o desfeito era a hora ou, no mesmo desfazer, `true`
        const desfeito = typeof x.desfeito === 'string' ? x.desfeito : x.desfeito ? agora : null;
        inserir.run(l.id, i, x.tipo, x.alvo, x.marca, JSON.stringify({ rotulo }), desfeito);
      });
    }
    db.exec(`CREATE TABLE pendencias_passos_nova (id INTEGER PRIMARY KEY AUTOINCREMENT, quem TEXT NOT NULL, lista TEXT NOT NULL, em TEXT NOT NULL)`);
    db.exec('INSERT INTO pendencias_passos_nova (id, quem, lista, em) SELECT id, quem, lista, em FROM pendencias_passos');
    db.exec('DROP TABLE pendencias_passos');
    db.exec('ALTER TABLE pendencias_passos_nova RENAME TO pendencias_passos');
    db.exec('COMMIT');
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}

function criarTabelas(db, agora) {
  db.exec(`CREATE TABLE IF NOT EXISTS pendencias_passos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    quem TEXT NOT NULL,
    lista TEXT NOT NULL,
    em TEXT NOT NULL
  )`);
  db.exec(`CREATE TABLE IF NOT EXISTS pendencias_passos_itens (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    passo_id INTEGER NOT NULL,
    posicao INTEGER NOT NULL,
    tipo TEXT NOT NULL,
    alvo TEXT NOT NULL,
    marca TEXT NOT NULL,
    contexto TEXT NOT NULL DEFAULT '{}',
    desfeito_em TEXT
  )`);
  migrarDaTabelaVelha(db, agora);
  db.exec('CREATE INDEX IF NOT EXISTS pendencias_passos_quem_em ON pendencias_passos (quem, em)');
  db.exec('CREATE INDEX IF NOT EXISTS pendencias_passos_itens_passo ON pendencias_passos_itens (passo_id, posicao)');
  db.exec('CREATE INDEX IF NOT EXISTS pendencias_passos_itens_alvo ON pendencias_passos_itens (tipo, alvo)');
}

/**
 * @param deps.db o SQLite do PROMeiro
 * @param deps.tipos { [tipo]: { rotulo, verbo, voltou, conferir, confirma?, desfazer, caixinhaMs?, preparar? } } (veja o
 *   começo do arquivo)
 * @param deps.relogio () => o instante de agora
 * @returns { registrar, doDia, desfazer }
 */
export function criarPassosDasPendencias({ db, tipos, relogio = () => new Date() }) {
  criarTabelas(db, relogio().toISOString());
  const q = {
    passo: db.prepare('INSERT INTO pendencias_passos (quem, lista, em) VALUES (?, ?, ?)'),
    item: db.prepare('INSERT INTO pendencias_passos_itens (passo_id, posicao, tipo, alvo, marca, contexto) VALUES (?, ?, ?, ?, ?, ?)'),
    um: db.prepare('SELECT * FROM pendencias_passos WHERE id = ?'),
    recentes: db.prepare('SELECT * FROM pendencias_passos WHERE quem = ? AND em >= ? ORDER BY em DESC, id DESC'),
    itensDe: db.prepare('SELECT * FROM pendencias_passos_itens WHERE passo_id = ? ORDER BY posicao'),
    desfeito: db.prepare('UPDATE pendencias_passos_itens SET desfeito_em = ? WHERE id = ? AND desfeito_em IS NULL'),
  };
  /** os itens sendo desfeitos agora (o segundo pedido não espera o primeiro: recusa) */
  const desfazendo = new Set();

  const ehDeHoje = (p) => diaDe(relogio()).tem(p.em);
  /** O passo ainda está no prazo da caixinha do desfazer de todos os itens dele (`caixinhaMs`). */
  const naCaixinha = (p, itens) => itens.every((x) => relogio().getTime() < Date.parse(p.em) + (tipoDe(x)?.caixinhaMs ?? 0));
  const lerItem = (x) => ({ ...x, id: String(x.id), contexto: JSON.parse(x.contexto) });
  const tipoDe = (x) => tipos[x.tipo] ?? null;
  /** O que os tipos destes itens leem antes (o `preparar` de cada tipo presente, uma vez só). */
  async function preparados(itens) {
    const presentes = [...new Set(itens.map((x) => x.tipo))].filter((t) => tipos[t]?.preparar);
    return new Map(await Promise.all(presentes.map(async (t) => [t, await tipos[t].preparar()])));
  }
  /** Os itens que ainda contam: nem desfeitos pelos Resolvidos, nem voltados por fora. */
  const vivos = (itens, lidos) => itens.filter((x) => !x.desfeito_em && !tipoDe(x)?.voltou(x, lidos.get(x.tipo)));
  const naoDesfaz = (x, lidos) => {
    const t = tipoDe(x);
    if (!t) return 'O PROMeiro não sabe mais desfazer este registro.';
    return t.conferir(x, lidos.get(x.tipo)) ?? (t.desfazer ? null : 'Este registro não se desfaz.');
  };
  const rotulo = (x) => x.contexto.rotulo ?? tipoDe(x)?.rotulo(x) ?? x.alvo;

  /**
   * Guarda um passo. @param p { quem (o e-mail), lista, itens: [{ tipo, alvo, marca, contexto }] }
   * @param junto () => o que a ação grava no PROMeiro, na mesma transação do passo
   * @returns o id do passo
   */
  function registrar({ quem, lista, itens }, junto) {
    db.exec('BEGIN');
    try {
      junto?.();
      const id = q.passo.run(quem, lista, relogio().toISOString()).lastInsertRowid;
      itens.forEach((x, i) => q.item.run(id, i, x.tipo, x.alvo, x.marca, JSON.stringify(x.contexto ?? {})));
      db.exec('COMMIT');
      return String(id);
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
  }

  /**
   * Os passos que a pessoa deu hoje, como a aba Resolvidos mostra: só os itens que ainda contam, cada um com a frase,
   * o verbo, o porquê de não se desfazer (`naoDesfaz`) e, quando o desfazer pede confirmação, o que confirmar. A frase
   * do passo é a do item; com vários, a do primeiro e quantos mais.
   */
  async function doDia(quem) {
    const hoje = diaDe(relogio());
    const passos = q.recentes
      .all(quem, hoje.desde)
      .filter((p) => hoje.tem(p.em))
      .map((p) => ({ p, itens: q.itensDe.all(p.id).map(lerItem) }));
    const lidos = await preparados(passos.flatMap((x) => x.itens.filter((i) => !i.desfeito_em)));
    return passos.flatMap(({ p, itens: todos }) => {
      const itens = vivos(todos, lidos).map((x) => {
        const t = tipoDe(x);
        const lido = lidos.get(x.tipo);
        return { id: x.id, rotulo: rotulo(x), verbo: t?.verbo(x, lido) ?? '', naoDesfaz: naoDesfaz(x, lidos), confirma: t?.confirma?.(x, lido) ?? null };
      });
      if (!itens.length) return [];
      const texto = itens.length === 1 ? itens[0].rotulo : `${itens[0].rotulo} e mais ${itens.length - 1}`;
      return [{ id: String(p.id), lista: p.lista, texto, em: p.em, itens }];
    });
  }

  /**
   * Desfaz o passo inteiro ou só o item `item` (o id dele). O passo inteiro só se desfaz se nenhum registro mudou; se
   * um desfazer falha no meio, os anteriores ficam desfeitos.
   * @returns { status, corpo }: 200 { producoes, recriados } | 404 | 409 { erro }
   */
  async function desfazer(id, { item = null, quem, por }) {
    const passo = ID.test(String(id)) ? q.um.get(Number(id)) : null;
    if (!passo || passo.quem !== quem) return { status: 404, corpo: { erro: 'Este passo não está nos seus Resolvidos.' } };
    const doPasso = q.itensDe.all(passo.id).map(lerItem);
    if (!ehDeHoje(passo) && !naCaixinha(passo, doPasso)) return { status: 409, corpo: { erro: 'Este passo é de outro dia: o desfazer vale só até o fim do dia do passo.' } };
    if (item !== null && !doPasso.some((x) => x.id === item)) return { status: 404, corpo: { erro: 'Este registro não é deste passo.' } };
    const lidos = await preparados(doPasso.filter((x) => !x.desfeito_em));
    const todos = vivos(doPasso, lidos);
    const alvos = item === null ? todos : todos.filter((x) => x.id === item);
    if (!alvos.length) return { status: 409, corpo: { erro: 'Este passo já foi desfeito.' } };
    if (alvos.some((x) => desfazendo.has(x.id))) return { status: 409, corpo: { erro: 'Este passo já está sendo desfeito.' } };
    const recusas = alvos.flatMap((x) => {
      const r = naoDesfaz(x, lidos);
      return r ? [alvos.length > 1 ? `${rotulo(x)}: ${r}` : r] : [];
    });
    if (recusas.length) return { status: 409, corpo: { erro: `Não desfiz. ${recusas.join(' ')}` } };
    for (const x of alvos) desfazendo.add(x.id);
    const producoes = [];
    const recriados = [];
    try {
      for (const [n, x] of alvos.entries()) {
        const r = await tipoDe(x).desfazer(x, por, lidos.get(x.tipo));
        if (r.erro) return { status: 409, corpo: { erro: n ? `Desfiz ${n} de ${alvos.length} e parei: ${r.erro}` : r.erro, producoes, recriados } };
        q.desfeito.run(relogio().toISOString(), Number(x.id));
        if (r.producao) producoes.push(r.producao);
        if (r.recriado) recriados.push(r.recriado);
      }
    } finally {
      for (const x of alvos) desfazendo.delete(x.id);
    }
    return { status: 200, corpo: { feito: true, producoes, recriados } };
  }

  return { registrar, doDia, desfazer };
}

