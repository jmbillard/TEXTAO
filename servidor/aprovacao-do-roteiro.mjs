/* A aprovação do roteiro (#425, spec #421, ADR 0013): os passos de cada Roteiro escrito no PROMeiro (mandou, aprovou,
   reprovou, mudou), no SQLite, e o estado que sai deles pela regra de src/modelo/aprovacao.ts. O app.mjs decide quem
   pode (quem escreve manda; quem tem "aprovar roteiro" aprova e reprova) e avisa as telas; aqui só se guarda e se lê.
   Os avisos ficam dentro do PROMeiro: o Hoje e a bolinha laranja. Nada sai para o Trello nem para o Teable. */
import { ESTADO_DEPOIS_DO_PASSO as ESTADO_DO_PASSO, resumoDaAprovacao, textoParaAprovar, transicao } from '../src/modelo/aprovacao.ts';

/** A tabela dos passos (criada no criarApp, antes dos gatilhos das mudanças, que avisam as telas a cada passo). */
export function criarTabelaDaAprovacao(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS aprovacoes_do_roteiro (
      roteiro_id TEXT NOT NULL REFERENCES roteiros (id) ON DELETE CASCADE,
      n INTEGER NOT NULL,
      passo TEXT NOT NULL,
      por_email TEXT NOT NULL,
      por_nome TEXT NOT NULL,
      em TEXT NOT NULL,
      motivo TEXT NOT NULL DEFAULT '',
      -- o texto (textoParaAprovar) no mandar e no aprovar: o aprovado que muda volta para aprovação
      texto TEXT,
      PRIMARY KEY (roteiro_id, n)
    );
  `);
}

const PASSO_DA_ACAO = { mandar: 'mandou', aprovar: 'aprovou', reprovar: 'reprovou' };

export function criarAprovacao(db) {
  criarTabelaDaAprovacao(db);
  const q = {
    passos: db.prepare('SELECT passo, por_email, por_nome, em, motivo FROM aprovacoes_do_roteiro WHERE roteiro_id = ? ORDER BY n'),
    ultimo: db.prepare('SELECT n, passo, texto, por_email, em FROM aprovacoes_do_roteiro WHERE roteiro_id = ? ORDER BY n DESC LIMIT 1'),
    aprovado: db.prepare("SELECT texto FROM aprovacoes_do_roteiro WHERE roteiro_id = ? AND passo = 'aprovou' ORDER BY n DESC LIMIT 1"),
    gravar: db.prepare('INSERT INTO aprovacoes_do_roteiro (roteiro_id, n, passo, por_email, por_nome, em, motivo, texto) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'),
    // o último passo de cada roteiro: o estado de todos de uma vez (as listas, o Hoje e os avisos)
    estados: db.prepare(
      `SELECT a.roteiro_id, a.passo FROM aprovacoes_do_roteiro a
       JOIN (SELECT roteiro_id, MAX(n) AS n FROM aprovacoes_do_roteiro GROUP BY roteiro_id) u ON u.roteiro_id = a.roteiro_id AND u.n = a.n`,
    ),
    mandaram: db.prepare("SELECT DISTINCT roteiro_id FROM aprovacoes_do_roteiro WHERE por_email = ? AND passo IN ('mandou', 'mudou')"),
  };
  const passosDe = (id) => q.passos.all(id).map((l) => ({ passo: l.passo, por: { nome: l.por_nome, email: l.por_email }, em: l.em, motivo: l.motivo }));
  const estadoDe = (id) => ESTADO_DO_PASSO[q.ultimo.get(id)?.passo] ?? null;
  const gravar = (id, passo, quem, { motivo = '', texto = null, em = new Date().toISOString() } = {}) => {
    const n = (q.ultimo.get(id)?.n ?? 0) + 1;
    q.gravar.run(id, n, passo, quem.email, quem.nome ?? quem.email, em, motivo, texto);
  };

  return {
    /** O resumo da aprovação do roteiro (src/modelo/aprovacao.ts), ou null: sendo escrito e nunca mandado. */
    deUm: (id) => resumoDaAprovacao(passosDe(id)),
    /** #427: quando o roteiro voltou para corrigir (o ISO da reprovação), ou null fora do "para corrigir". */
    paraCorrigirDesde: (id) => {
      const u = q.ultimo.get(id);
      return u?.passo === 'reprovou' ? u.em : null;
    },
    /** Os passos, do mais velho ao mais novo. */
    passos: passosDe,
    /** O estado de cada roteiro com algum passo: { id: estado }. */
    estados: () => Object.fromEntries(q.estados.all().map((l) => [l.roteiro_id, ESTADO_DO_PASSO[l.passo]])),
    /** Os roteiros que esta pessoa mandou (ou mudou depois de aprovado) alguma vez: ela é um dos redatores dele. */
    mandadosPor: (email) => new Set(q.mandaram.all(email).map((l) => l.roteiro_id)),
    /**
     * Mandar, aprovar ou reprovar. `doc`: o texto de agora (o mandar e o aprovar guardam a marca dele). Devolve o
     * resumo novo, ou { erro } quando a transição não vale (quem pode é o app.mjs que confere).
     */
    agir(id, acao, quem, { doc = null, motivo = '' } = {}) {
      const t = transicao(estadoDe(id), acao);
      if ('erro' in t) return t;
      gravar(id, PASSO_DA_ACAO[acao], quem, { motivo: acao === 'reprovar' ? motivo : '', texto: acao === 'reprovar' ? null : textoParaAprovar(doc) });
      return { aprovacao: resumoDaAprovacao(passosDe(id)) };
    },
    /**
     * O texto do roteiro foi gravado (a sala ou o PUT): o aprovado cujo texto mudou volta para aprovação (o passo
     * "mudou", por quem mudou). O título, as marcas e os comentários não contam. Devolve true quando voltou.
     */
    textoGravado(id, doc, quem) {
      if (estadoDe(id) !== 'aprovado') return false;
      const texto = textoParaAprovar(doc);
      if (texto === (q.aprovado.get(id)?.texto ?? null)) return false;
      gravar(id, 'mudou', quem, { texto });
      return true;
    },
  };
}
