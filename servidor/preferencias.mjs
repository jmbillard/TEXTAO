/* As preferências de cada pessoa (#101): o lugar único, no SQLite (e por isso no backup), do que o PROMeiro lembra por
   pessoa em qualquer aparelho: a última área usada, a exibição de cada área, o arranjo da Pauta (#98)…
   Uma linha por pessoa e chave, com o valor em JSON: uma preferência nova é só uma chave nova, sem mudar a tabela.
   O SQL é portável (vale também no Postgres): sem json_extract, sem INSERT OR REPLACE. Quem grava e confere cada
   chave é a rota de quem está logado (/api/eu/preferencias). */

import { daArteParaAEdicao } from '../src/modelo/preferenciasDaEdicao.ts';

/** A migração das Produções da edição no quadro: o que a pessoa tinha escolhido nas chaves que a edição dividia com a arte
    vai, uma vez, para as chaves da edição (src/modelo/preferenciasDaEdicao.ts). */
const MIGRACAO_DA_EDICAO = 'producoes-da-edicao-no-quadro';

/** @param db o SQLite do PROMeiro (a tabela `preferencias` é criada aqui) */
export function criarPreferencias(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS preferencias (
    email TEXT NOT NULL,
    chave TEXT NOT NULL,
    valor TEXT NOT NULL,
    em TEXT NOT NULL,
    PRIMARY KEY (email, chave)
  )`);
  const q = {
    todas: db.prepare('SELECT chave, valor FROM preferencias WHERE email = ? ORDER BY chave'),
    gravar: db.prepare('INSERT INTO preferencias (email, chave, valor, em) VALUES (?, ?, ?, ?) ON CONFLICT (email, chave) DO UPDATE SET valor = excluded.valor, em = excluded.em'),
  };
  // as migrações das preferências que rodam uma vez só, pelo nome (como as dos papéis)
  db.exec('CREATE TABLE IF NOT EXISTS preferencias_migracoes (nome TEXT PRIMARY KEY, em TEXT NOT NULL)');
  const minusculo = (email) => String(email ?? '').trim().toLowerCase();
  /** As preferências da pessoa, { chave: valor }; a linha que não dá para ler fica de fora. */
  const ler = (email) => {
    const fora = {};
    for (const l of q.todas.all(minusculo(email))) {
      try {
        fora[l.chave] = JSON.parse(l.valor);
      } catch {
        /* uma linha estragada não derruba as outras */
      }
    }
    return fora;
  };
  if (!db.prepare('SELECT nome FROM preferencias_migracoes WHERE nome = ?').get(MIGRACAO_DA_EDICAO)) {
    const em = new Date().toISOString();
    for (const { email } of db.prepare('SELECT DISTINCT email FROM preferencias').all())
      for (const [chave, valor] of Object.entries(daArteParaAEdicao(ler(email)))) q.gravar.run(email, chave, JSON.stringify(valor), em);
    db.prepare('INSERT INTO preferencias_migracoes (nome, em) VALUES (?, ?)').run(MIGRACAO_DA_EDICAO, em);
  }
  return {
    ler,
    /** Grava (ou troca) uma preferência da pessoa. */
    gravar(email, chave, valor) {
      q.gravar.run(minusculo(email), chave, JSON.stringify(valor), new Date().toISOString());
    },
  };
}
