/* As etiquetas do card aberto universal (#237), no SQLite do PROMeiro (entram no backup).
   - Da arte: as postas e as tiradas no PROMeiro, por Produção (a leitura do card do Trello continua trazendo as que
     forem postas lá, pelo status do Teable); e as automáticas da última vez, para saber quando uma entrou ou saiu.
   - Da edição: a lista (a Configuração › Pauta e escala edita; nasce com as quatro iniciais) e as postas em cada
     claquete, pela posição da Pauta (o dia e a claquete, como a marca de editada).
   O SQL é portável. */
import { ETIQUETAS_DA_EDICAO_INICIAIS, etiquetaComparavel } from '../src/modelo/etiquetas.ts';
import { chaveDaEditada } from './editadas.mjs';

/** @param db o SQLite do PROMeiro (as tabelas são criadas aqui) */
export function criarEtiquetas(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS etiquetas_da_producao (
    producao TEXT NOT NULL, chave TEXT NOT NULL, nome TEXT NOT NULL, estado TEXT NOT NULL, por_email TEXT NOT NULL, em TEXT NOT NULL,
    PRIMARY KEY (producao, chave)
  )`);
  db.exec(`CREATE TABLE IF NOT EXISTS etiquetas_automaticas (producao TEXT PRIMARY KEY, nomes TEXT NOT NULL, em TEXT NOT NULL)`);
  db.exec(`CREATE TABLE IF NOT EXISTS etiquetas_da_edicao_lista (id INTEGER PRIMARY KEY CHECK (id = 1), lista TEXT NOT NULL, em TEXT NOT NULL)`);
  db.exec(`CREATE TABLE IF NOT EXISTS etiquetas_da_edicao (
    dia TEXT NOT NULL, claquete TEXT NOT NULL, etiqueta TEXT NOT NULL, por_email TEXT NOT NULL, em TEXT NOT NULL,
    PRIMARY KEY (dia, claquete, etiqueta)
  )`);
  const q = {
    daProducao: db.prepare('SELECT nome, estado FROM etiquetas_da_producao WHERE producao = ? ORDER BY em'),
    mudarArte: db.prepare('INSERT INTO etiquetas_da_producao (producao, chave, nome, estado, por_email, em) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (producao, chave) DO UPDATE SET nome = excluded.nome, estado = excluded.estado, por_email = excluded.por_email, em = excluded.em'),
    automaticas: db.prepare('SELECT nomes FROM etiquetas_automaticas WHERE producao = ?'),
    guardarAutomaticas: db.prepare('INSERT INTO etiquetas_automaticas (producao, nomes, em) VALUES (?, ?, ?) ON CONFLICT (producao) DO UPDATE SET nomes = excluded.nomes, em = excluded.em'),
    lista: db.prepare('SELECT lista FROM etiquetas_da_edicao_lista WHERE id = 1'),
    salvarLista: db.prepare('INSERT INTO etiquetas_da_edicao_lista (id, lista, em) VALUES (1, ?, ?) ON CONFLICT (id) DO UPDATE SET lista = excluded.lista, em = excluded.em'),
    porNaEdicao: db.prepare('INSERT INTO etiquetas_da_edicao (dia, claquete, etiqueta, por_email, em) VALUES (?, ?, ?, ?, ?) ON CONFLICT (dia, claquete, etiqueta) DO NOTHING'),
    copiarNaEdicao: db.prepare('INSERT INTO etiquetas_da_edicao (dia, claquete, etiqueta, por_email, em) SELECT dia, ?, etiqueta, por_email, em FROM etiquetas_da_edicao WHERE dia = ? AND claquete = ? ON CONFLICT (dia, claquete, etiqueta) DO NOTHING'),
    tirarTodasDaEdicao: db.prepare('DELETE FROM etiquetas_da_edicao WHERE dia = ? AND claquete = ?'),
    tirarDaEdicao: db.prepare('DELETE FROM etiquetas_da_edicao WHERE dia = ? AND claquete = ? AND etiqueta = ?'),
    daEdicaoNoPeriodo: db.prepare('SELECT dia, claquete, etiqueta FROM etiquetas_da_edicao WHERE dia >= ? AND dia <= ? ORDER BY em'),
  };
  const agora = () => new Date().toISOString();
  return {
    /** As postas e as tiradas no PROMeiro, da Produção. */
    daArte(producao) {
      const linhas = q.daProducao.all(producao);
      return { postas: linhas.filter((l) => l.estado === 'posta').map((l) => l.nome), tiradas: linhas.filter((l) => l.estado === 'tirada').map((l) => l.nome) };
    },
    /** Põe (ou tira) a etiqueta da arte da Produção. */
    mudarArte: (producao, nome, poe, email) => q.mudarArte.run(producao, etiquetaComparavel(nome), nome, poe ? 'posta' : 'tirada', String(email ?? '').toLowerCase(), agora()),
    /** As automáticas da última vez (null quando nunca se contou). */
    automaticas(producao) {
      const l = q.automaticas.get(producao);
      return l ? JSON.parse(l.nomes) : null;
    },
    guardarAutomaticas: (producao, nomes) => q.guardarAutomaticas.run(producao, JSON.stringify(nomes), agora()),
    /** A lista das etiquetas da edição (a inicial, antes de a Configuração mexer). */
    listaDaEdicao() {
      const l = q.lista.get();
      return l ? JSON.parse(l.lista) : ETIQUETAS_DA_EDICAO_INICIAIS.map((e) => ({ ...e }));
    },
    salvarListaDaEdicao: (lista) => q.salvarLista.run(JSON.stringify(lista), agora()),
    /** Põe (ou tira) a etiqueta da edição na claquete da posição. */
    mudarEdicao({ dia, claquete, etiqueta, poe, email }) {
      if (poe) q.porNaEdicao.run(dia, chaveDaEditada(claquete), etiqueta, String(email ?? '').toLowerCase(), agora());
      else q.tirarDaEdicao.run(dia, chaveDaEditada(claquete), etiqueta);
    },
    /** A claquete do dia passou a se chamar `para` (com a "PRACAS" separada, vários nomes): as etiquetas vão junto. */
    levarNaEdicao(dia, de, para) {
      for (const nome of para) q.copiarNaEdicao.run(chaveDaEditada(nome), dia, chaveDaEditada(de));
      q.tirarTodasDaEdicao.run(dia, chaveDaEditada(de));
    },
    /** As da edição de um período: { "dia|CLAQUETE": [ids] }. */
    daEdicaoNoPeriodo(de, ate) {
      const m = new Map();
      for (const l of q.daEdicaoNoPeriodo.all(de, ate)) {
        const k = `${l.dia}|${l.claquete}`;
        m.set(k, [...(m.get(k) ?? []), l.etiqueta]);
      }
      return m;
    },
  };
}
