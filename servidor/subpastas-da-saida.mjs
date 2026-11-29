/*
 * As subpastas da saída de cada atração (#249), no SQLite do PROMeiro: o padrão que o card aberto mostra embaixo da
 * saída da arte (SERVIÇO, CRÉDITOS…) e as saídas soltas, com o rótulo. O cadastro das atrações no Teable não tem o
 * campo: a lista fica aqui, pelo id da atração no cadastro, e cada card a ajusta como exceção (o ajuste da Produção).
 * A forma da lista é a de `lerSubpastas` (src/modelo/caminhosDoCard.ts).
 */
import { lerSubpastas } from '../src/modelo/caminhosDoCard.ts';

export function criarSubpastasDaSaida(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS subpastas_da_saida (
    atracao_id TEXT PRIMARY KEY, subpastas TEXT NOT NULL, por TEXT NOT NULL, em TEXT NOT NULL
  )`);
  const q = {
    uma: db.prepare('SELECT subpastas FROM subpastas_da_saida WHERE atracao_id = ?'),
    todas: db.prepare('SELECT atracao_id, subpastas FROM subpastas_da_saida'),
    gravar: db.prepare(
      `INSERT INTO subpastas_da_saida (atracao_id, subpastas, por, em) VALUES (?, ?, ?, ?)
       ON CONFLICT (atracao_id) DO UPDATE SET subpastas = excluded.subpastas, por = excluded.por, em = excluded.em`,
    ),
    tirar: db.prepare('DELETE FROM subpastas_da_saida WHERE atracao_id = ?'),
  };
  const ler = (t) => {
    try {
      return lerSubpastas(JSON.parse(t));
    } catch {
      return [];
    }
  };
  return {
    /** As subpastas da atração ([] sem nenhuma). */
    de: (id) => (id ? ler(q.uma.get(id)?.subpastas ?? '[]') : []),
    /** As subpastas de todas as atrações que têm: Map(id → lista). */
    todas: () => new Map(q.todas.all().map((l) => [l.atracao_id, ler(l.subpastas)]).filter(([, l]) => l.length)),
    /** Grava a lista da atração (a vazia tira todas); devolve a lista como ficou. */
    gravar(id, lista, por, em = new Date().toISOString()) {
      const limpa = lerSubpastas(lista);
      if (limpa.length) q.gravar.run(id, JSON.stringify(limpa), String(por ?? ''), em);
      else q.tirar.run(id);
      return limpa;
    },
    /** As atrações do cadastro com as subpastas delas (só na que tem). */
    nasAtracoes(atracoes) {
      const mapa = this.todas();
      return (atracoes ?? []).map((a) => (mapa.has(a.id) ? { ...a, subpastas: mapa.get(a.id) } : a));
    },
  };
}
