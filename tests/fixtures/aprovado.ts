/* O roteiro escrito já aprovado, direto no SQLite (#426): para os testes do Enviar e do reenvio, que exercitam a rota
   do Enviar do escrito (só o aprovado vai para a fila) sem o nascimento da Produção que a rota da aprovação faz. O texto
   aprovado é o que está gravado agora: mudar o texto depois volta o roteiro para aprovação, como na rota. */
import { textoParaAprovar } from '../../src/modelo/aprovacao';

type Banco = { prepare: (sql: string) => { get: (...a: unknown[]) => unknown; run: (...a: unknown[]) => unknown } };

/** Aprova o roteiro no banco, se ele ainda não está aprovado (o texto mudado depois volta para aprovação). */
export function aprovadoNoBanco(db: Banco, id: string, quem = { email: 'chefe@empresa.com', nome: 'Chefe' }) {
  const linha = db.prepare('SELECT doc FROM roteiros WHERE id = ?').get(id) as { doc: string } | undefined;
  if (!linha) throw new Error(`o roteiro ${id} não existe`);
  // já aprovado (e sem texto mudado depois): nada a fazer
  const ultimo = db.prepare('SELECT n, passo FROM aprovacoes_do_roteiro WHERE roteiro_id = ? ORDER BY n DESC LIMIT 1').get(id) as { n: number; passo: string } | undefined;
  if (ultimo?.passo === 'aprovou') return;
  const n = (ultimo?.n ?? 0) + 1;
  db.prepare("INSERT INTO aprovacoes_do_roteiro (roteiro_id, n, passo, por_email, por_nome, em, motivo, texto) VALUES (?, ?, 'aprovou', ?, ?, ?, '', ?)").run(id, n, quem.email, quem.nome, new Date().toISOString(), textoParaAprovar(JSON.parse(linha.doc)));
}
