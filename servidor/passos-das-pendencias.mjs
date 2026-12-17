/*
 * Os Resolvidos das Pendências (#593, #596): cada ação da tela é um passo guardado no SQLite do PROMeiro, com um item
 * por registro que ela mexeu. A aba Resolvidos mostra os passos que a pessoa deu hoje (o dia de São Paulo), menos os
 * itens já desfeitos. O desfazer vale até o fim do dia, para o passo inteiro ou para um item, e só se o registro não
 * mudou desde o passo; o que mudou volta com o porquê.
 *
 * O que um item guarda, confere e desfaz depende do tipo dele (`tipos`, que quem cria passa): o item tem o `tipo`, o
 * `alvo` (o registro) e a `marca` (o que o registro tinha logo depois do passo). Cada tipo diz se o registro mudou
 * (`conferir`, que devolve o porquê ou null) e como desfazer (`desfazer`, que devolve { producao? } ou { erro }).
 */
import { hojeEmBrasilia } from '../src/modelo/vocabularios.ts';

const HORAS_36 = 36 * 3_600_000;

/**
 * @param deps.db o SQLite do PROMeiro
 * @param deps.tipos { [tipo]: { conferir(alvo, marca) → porquê | null, desfazer(alvo, por) → Promise<{ producao? } | { erro }> } }
 * @param deps.relogio () => o instante de agora
 * @returns { registrar, doDia, desfazer, desfeito }
 */
export function criarPassosDasPendencias({ db, tipos, relogio = () => new Date() }) {
  db.exec(`CREATE TABLE IF NOT EXISTS pendencias_passos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    quem TEXT NOT NULL,
    lista TEXT NOT NULL,
    texto TEXT NOT NULL,
    verbo TEXT NOT NULL,
    em TEXT NOT NULL,
    itens TEXT NOT NULL
  )`);
  db.exec('CREATE INDEX IF NOT EXISTS pendencias_passos_quem_em ON pendencias_passos (quem, em)');
  const q = {
    inserir: db.prepare('INSERT INTO pendencias_passos (quem, lista, texto, verbo, em, itens) VALUES (?, ?, ?, ?, ?, ?)'),
    um: db.prepare('SELECT * FROM pendencias_passos WHERE id = ?'),
    recentes: db.prepare('SELECT * FROM pendencias_passos WHERE quem = ? AND em >= ? ORDER BY em DESC, id DESC'),
    recentesDeTodos: db.prepare('SELECT * FROM pendencias_passos WHERE em >= ?'),
    mudarItens: db.prepare('UPDATE pendencias_passos SET itens = ? WHERE id = ?'),
  };
  const ler = (l) => ({ ...l, itens: JSON.parse(l.itens) });
  const deHoje = (l) => hojeEmBrasilia(new Date(l.em)) === hojeEmBrasilia(relogio());
  /** As linhas de hoje (a consulta pega 36 h para trás e o dia de São Paulo decide). */
  const linhasDeHoje = (quem) => {
    const desde = new Date(relogio().getTime() - HORAS_36).toISOString();
    return (quem ? q.recentes.all(quem, desde) : q.recentesDeTodos.all(desde)).map(ler).filter(deHoje);
  };
  const recusaDe = (item) => (tipos[item.tipo] ? tipos[item.tipo].conferir(item.alvo, item.marca) : 'O PROMeiro não sabe mais desfazer este registro.');
  const marcarDesfeitos = (l, indices) => {
    const em = relogio().toISOString();
    q.mudarItens.run(JSON.stringify(l.itens.map((x, i) => (indices.includes(i) ? { ...x, desfeito: em } : x))), l.id);
  };

  /**
   * Guarda um passo. @param p { quem (o e-mail), lista, texto, verbo, itens: [{ tipo, alvo, marca, rotulo }] }
   * @returns o id do passo
   */
  function registrar({ quem, lista, texto, verbo, itens }) {
    const r = q.inserir.run(quem, lista, texto, verbo, relogio().toISOString(), JSON.stringify(itens.map(({ tipo, alvo, marca, rotulo }) => ({ tipo, alvo, marca, rotulo, desfeito: null }))));
    return String(r.lastInsertRowid);
  }

  /** Os passos que a pessoa deu hoje, como a aba Resolvidos mostra (só os itens não desfeitos, cada um com a recusa). */
  function doDia(quem) {
    return linhasDeHoje(quem).flatMap((l) => {
      const itens = l.itens.filter((x) => !x.desfeito).map((x) => ({ rotulo: x.rotulo, recusa: recusaDe(x) }));
      return itens.length ? [{ id: String(l.id), lista: l.lista, texto: l.texto, verbo: l.verbo, em: l.em, itens }] : [];
    });
  }

  /**
   * Desfaz o passo inteiro ou só o item `item` (a posição na lista do passo, contando só os não desfeitos). O passo
   * inteiro só se desfaz se nenhum registro mudou; se um desfazer falha no meio, os anteriores ficam desfeitos.
   * @returns { status, corpo }: 200 { producoes } (as Produções que voltaram) | 404 | 409 { erro }
   */
  async function desfazer(id, { item = null, quem, por }) {
    const linha = /^\d{1,12}$/.test(String(id)) ? q.um.get(Number(id)) : null;
    const l = linha && linha.quem === quem ? ler(linha) : null;
    if (!l) return { status: 404, corpo: { erro: 'Este passo não está nos seus Resolvidos.' } };
    if (!deHoje(l)) return { status: 409, corpo: { erro: 'Este passo é de outro dia: o desfazer vale só até o fim do dia do passo.' } };
    const vivos = l.itens.flatMap((x, i) => (x.desfeito ? [] : [i]));
    const alvos = item === null ? vivos : vivos.filter((_, n) => n === item);
    if (!alvos.length) return { status: 409, corpo: { erro: 'Este passo já foi desfeito.' } };
    const recusas = alvos.flatMap((i) => {
      const r = recusaDe(l.itens[i]);
      return r ? [alvos.length > 1 ? `${l.itens[i].rotulo}: ${r}` : r] : [];
    });
    if (recusas.length) return { status: 409, corpo: { erro: `Não desfiz. ${recusas.join(' ')}` } };
    const producoes = [];
    for (const i of alvos) {
      const x = l.itens[i];
      const r = await tipos[x.tipo].desfazer(x.alvo, por);
      if (r.erro) return { status: 409, corpo: { erro: producoes.length ? `Desfiz ${producoes.length} de ${alvos.length} e parei: ${r.erro}` : r.erro, producoes } };
      marcarDesfeitos(l, [i]);
      l.itens[i] = { ...x, desfeito: true };
      if (r.producao) producoes.push(r.producao);
    }
    return { status: 200, corpo: { feito: true, producoes } };
  }

  /** O registro voltou por fora dos Resolvidos (a caixinha do desfazer): os itens de hoje dele saem da aba. */
  function desfeito(tipo, alvo) {
    for (const l of linhasDeHoje(null)) {
      const indices = l.itens.flatMap((x, i) => (!x.desfeito && x.tipo === tipo && x.alvo === alvo ? [i] : []));
      if (indices.length) marcarDesfeitos(l, indices);
    }
  }

  return { registrar, doDia, desfazer, desfeito };
}
