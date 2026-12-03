/* As preferências de cada pessoa (#101): o lugar único, no SQLite (e por isso no backup), do que o PROMeiro lembra por
   pessoa em qualquer aparelho: a última área usada, a exibição de cada área, o arranjo da Pauta da edição (#98)…
   Uma linha por pessoa e chave, com o valor em JSON: uma preferência nova é só uma chave nova, sem mudar a tabela.
   O SQL é portável (vale também no Postgres): sem json_extract, sem INSERT OR REPLACE. Quem grava e confere cada
   chave é a rota de quem está logado (/api/eu/preferencias). */

/** A migração do #437: os Filmes e os VTs saem, uma vez, dos blocos recolhidos guardados de cada pessoa nas Produções.
    Antes do #419 os dois nasciam fechados, e quem mexeu nos blocos ficou com eles guardados como recolhidos. */
const MIGRACAO_DOS_FILMES_E_VTS = 'filmes-e-vts-abertos-437';
/** A chave dos blocos recolhidos das Produções (CHAVE_DOS_RECOLHIDOS, em src/modelo/producoesPorPraca.ts). */
const CHAVE_DOS_RECOLHIDOS = 'producoes.recolhidos';
const FILMES_E_VTS = ['FILMES', 'VTS'];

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
  if (!db.prepare('SELECT nome FROM preferencias_migracoes WHERE nome = ?').get(MIGRACAO_DOS_FILMES_E_VTS)) {
    const em = new Date().toISOString();
    for (const l of db.prepare('SELECT email, valor FROM preferencias WHERE chave = ?').all(CHAVE_DOS_RECOLHIDOS)) {
      let recolhidos;
      try {
        recolhidos = JSON.parse(l.valor);
      } catch {
        continue; // a linha estragada fica como está: o ler já a deixa de fora
      }
      if (!Array.isArray(recolhidos) || !recolhidos.some((s) => FILMES_E_VTS.includes(s))) continue;
      q.gravar.run(l.email, CHAVE_DOS_RECOLHIDOS, JSON.stringify(recolhidos.filter((s) => !FILMES_E_VTS.includes(s))), em);
    }
    db.prepare('INSERT INTO preferencias_migracoes (nome, em) VALUES (?, ?)').run(MIGRACAO_DOS_FILMES_E_VTS, em);
  }
  const minusculo = (email) => String(email ?? '').trim().toLowerCase();
  return {
    /** As preferências da pessoa, { chave: valor }; a linha que não dá para ler fica de fora. */
    ler(email) {
      const fora = {};
      for (const l of q.todas.all(minusculo(email))) {
        try {
          fora[l.chave] = JSON.parse(l.valor);
        } catch {
          /* uma linha estragada não derruba as outras */
        }
      }
      return fora;
    },
    /** Grava (ou troca) uma preferência da pessoa. */
    gravar(email, chave, valor) {
      q.gravar.run(minusculo(email), chave, JSON.stringify(valor), new Date().toISOString());
    },
  };
}
