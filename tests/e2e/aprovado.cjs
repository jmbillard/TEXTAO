// O roteiro escrito já aprovado, direto no SQLite (#426): para os e2e que exercitam o Enviar do escrito e o reenvio
// pela rota (só o aprovado vai para a fila), sem o nascimento da Produção que a rota da aprovação faz. O texto aprovado
// é o gravado agora (a regra de src/modelo/aprovacao.ts): mudar o texto depois volta o roteiro para aprovação.
const { join } = require('node:path');
const { textoParaAprovar } = require(join(__dirname, '..', '..', 'src', 'modelo', 'aprovacao.ts'));

/** Aprova o roteiro no banco, se ele ainda não está aprovado. */
function aprovadoNoBanco(db, id, quem = { email: 'chefe.ficticia@exemplo.com', nome: 'Chefe' }) {
  const linha = db.prepare('SELECT doc FROM roteiros WHERE id = ?').get(id);
  if (!linha) throw new Error(`o roteiro ${id} não existe`);
  const ultimo = db.prepare('SELECT n, passo FROM aprovacoes_do_roteiro WHERE roteiro_id = ? ORDER BY n DESC LIMIT 1').get(id);
  if (ultimo?.passo === 'aprovou') return;
  db.prepare("INSERT INTO aprovacoes_do_roteiro (roteiro_id, n, passo, por_email, por_nome, em, motivo, texto) VALUES (?, ?, 'aprovou', ?, ?, ?, '', ?)").run(id, (ultimo?.n ?? 0) + 1, quem.email, quem.nome, new Date().toISOString(), textoParaAprovar(JSON.parse(linha.doc)));
}

module.exports = { aprovadoNoBanco };
