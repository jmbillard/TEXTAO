/** Uma escrita de várias linhas no SQLite, inteira ou nada. Dentro da transação de quem chama, vale como parte dela. */
export function tudoOuNada(db, fazer) {
  db.exec('SAVEPOINT tudo_ou_nada');
  try {
    const r = fazer();
    db.exec('RELEASE tudo_ou_nada');
    return r;
  } catch (e) {
    db.exec('ROLLBACK TO tudo_ou_nada');
    db.exec('RELEASE tudo_ou_nada');
    throw e;
  }
}
