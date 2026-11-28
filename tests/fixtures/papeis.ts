/* Dar um papel direto no SQLite do PROMeiro (#203), para os testes que precisam de alguém com um papel certo (o
   Editor, que não cria campanhas; o Convidado). É o que a Configuração › Pessoas grava, na tabela das pessoas. */
type Banco = { prepare: (sql: string) => { run: (...a: unknown[]) => unknown } };

export function darPapel(db: Banco, email: string, papel: string, nome = '') {
  const e = email.trim().toLowerCase();
  const em = new Date().toISOString();
  db.prepare("INSERT INTO usuarios (email, nome, visto_em, papel, papel_por, papel_em) VALUES (?, ?, '', ?, 'teste', ?) ON CONFLICT (email) DO UPDATE SET papel = excluded.papel, papel_por = excluded.papel_por").run(e, nome, papel, em);
}
