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
      -- #460: a praça e a duração (JSON) junto com o texto: a faixa do aprovador diz o que mudou na claquete
      claquete TEXT,
      PRIMARY KEY (roteiro_id, n)
    );
  `);
  if (!db.prepare('PRAGMA table_info(aprovacoes_do_roteiro)').all().some((c) => c.name === 'claquete')) db.exec('ALTER TABLE aprovacoes_do_roteiro ADD COLUMN claquete TEXT');
}

/** #460: a praça e a duração da meta, como a aprovação guarda. */
const claqueteDe = (meta) => JSON.stringify({ praca: typeof meta?.praca === 'string' ? meta.praca : '', duracaoAlvoSeg: typeof meta?.duracaoAlvoSeg === 'number' ? meta.duracaoAlvoSeg : null });

/** #645: a caixinha do desfazer fica 8 s à vista; a folga é da rede. */
export const PRAZO_DO_DESFAZER_MS = 15_000;

const PASSO_DA_ACAO = { mandar: 'mandou', aprovar: 'aprovou', reprovar: 'reprovou' };

export function criarAprovacao(db) {
  criarTabelaDaAprovacao(db);
  const q = {
    passos: db.prepare('SELECT passo, por_email, por_nome, em, motivo FROM aprovacoes_do_roteiro WHERE roteiro_id = ? ORDER BY n'),
    ultimo: db.prepare('SELECT n, passo, texto, por_email, em FROM aprovacoes_do_roteiro WHERE roteiro_id = ? ORDER BY n DESC LIMIT 1'),
    aprovado: db.prepare("SELECT texto FROM aprovacoes_do_roteiro WHERE roteiro_id = ? AND passo = 'aprovou' ORDER BY n DESC LIMIT 1"),
    gravar: db.prepare('INSERT INTO aprovacoes_do_roteiro (roteiro_id, n, passo, por_email, por_nome, em, motivo, texto, claquete) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'),
    tirar: db.prepare("DELETE FROM aprovacoes_do_roteiro WHERE roteiro_id = ? AND n = ? AND passo IN ('mandou', 'reprovou')"),
    // #460: os passos que guardam o texto (mandou, mudou, aprovou), do mais novo ao mais velho
    lidos: db.prepare('SELECT passo, texto, claquete FROM aprovacoes_do_roteiro WHERE roteiro_id = ? AND texto IS NOT NULL ORDER BY n DESC LIMIT 2'),
    // o último passo de cada roteiro: o estado de todos de uma vez (as listas, o Hoje e os avisos)
    estados: db.prepare(
      `SELECT a.roteiro_id, a.passo FROM aprovacoes_do_roteiro a
       JOIN (SELECT roteiro_id, MAX(n) AS n FROM aprovacoes_do_roteiro GROUP BY roteiro_id) u ON u.roteiro_id = a.roteiro_id AND u.n = a.n`,
    ),
    mandaram: db.prepare("SELECT DISTINCT roteiro_id FROM aprovacoes_do_roteiro WHERE por_email = ? AND passo IN ('mandou', 'mudou')"),
  };
  /** Quem desfez por último cada roteiro e o passo em que ele ficou: o mesmo pedido outra vez (a resposta que se perdeu) ouve que desfez. */
  const desfeitos = new Map();
  const passosDe = (id) => q.passos.all(id).map((l) => ({ passo: l.passo, por: { nome: l.por_nome, email: l.por_email }, em: l.em, motivo: l.motivo }));
  const estadoDe = (id) => ESTADO_DO_PASSO[q.ultimo.get(id)?.passo] ?? null;
  const gravar = (id, passo, quem, { motivo = '', texto = null, claquete = null, em = new Date().toISOString() } = {}) => {
    const n = (q.ultimo.get(id)?.n ?? 0) + 1;
    q.gravar.run(id, n, passo, quem.email, quem.nome ?? quem.email, em, motivo, texto, claquete);
  };

  return {
    /** O resumo da aprovação do roteiro (src/modelo/aprovacao.ts), ou null: sendo escrito e nunca mandado. */
    deUm: (id) => resumoDaAprovacao(passosDe(id)),
    /** #427: quando o roteiro voltou para corrigir (o ISO da reprovação), ou null fora do "para corrigir". */
    paraCorrigirDesde: (id) => {
      const u = q.ultimo.get(id);
      return u?.passo === 'reprovou' ? u.em : null;
    },
    /**
     * #460: o que o aprovador leu antes desta ida para aprovação: o texto (`textoParaAprovar`) e a claquete (a praça e a
     * duração) do passo anterior ao último mandar (a ida que ele reprovou, ou o aprovado que mudou). Só em aprovação e
     * na volta; null na primeira ida ou sem o texto guardado.
     */
    leitura: (id) => {
      const [agora, antes] = q.lidos.all(id);
      if (!antes || estadoDe(id) !== 'em-aprovacao' || (agora.passo !== 'mandou' && agora.passo !== 'mudou')) return null;
      let claquete = null;
      try {
        claquete = antes.claquete ? JSON.parse(antes.claquete) : null;
      } catch {
        /* a claquete ilegível fica de fora: o texto basta */
      }
      return { texto: antes.texto, claquete };
    },
    /**
     * P18 (teste de uso, 19/12/2026): em aprovação, o texto de agora (`doc`) já não é o que foi mandado. A faixa diz
     * "mudou depois de mandar", para quem escreve e para quem aprova. Fora de aprovação, false.
     */
    mudouDepoisDeMandar(id, doc) {
      const u = q.ultimo.get(id);
      if (!u || ESTADO_DO_PASSO[u.passo] !== 'em-aprovacao' || u.texto == null) return false;
      return textoParaAprovar(doc) !== u.texto;
    },
    /** Os passos, do mais velho ao mais novo. */
    passos: passosDe,
    /** O estado de cada roteiro com algum passo: { id: estado }. */
    estados: () => Object.fromEntries(q.estados.all().map((l) => [l.roteiro_id, ESTADO_DO_PASSO[l.passo]])),
    /** Os roteiros que esta pessoa mandou (ou mudou depois de aprovado) alguma vez: ela é um dos redatores dele. */
    mandadosPor: (email) => new Set(q.mandaram.all(email).map((l) => l.roteiro_id)),
    /**
     * Mandar, aprovar ou reprovar. `doc` e `meta`: o texto e a meta de agora (o mandar e o aprovar guardam o texto, a
     * praça e a duração). Devolve o
     * resumo novo, ou { erro } quando a transição não vale (quem pode é o app.mjs que confere).
     */
    agir(id, acao, quem, { doc = null, meta = null, motivo = '' } = {}) {
      const t = transicao(estadoDe(id), acao);
      if ('erro' in t) return t;
      const reprova = acao === 'reprovar';
      gravar(id, PASSO_DA_ACAO[acao], quem, { motivo: reprova ? motivo : '', texto: reprova ? null : textoParaAprovar(doc), claquete: reprova ? null : claqueteDe(meta) });
      return { aprovacao: resumoDaAprovacao(passosDe(id)) };
    },
    /**
     * #645: o mandar ou o reprovar que a pessoa acabou de fazer sai, e o roteiro volta ao estado de antes. Só ela, só o
     * último passo e só no prazo: se alguém já agiu depois, fica como está. Devolve o resumo, ou { erro }.
     */
    desfazer(id, quem) {
      const u = q.ultimo.get(id);
      const antes = desfeitos.get(id);
      const jaDesfez = antes?.email === quem.email && antes.n === u?.n;
      if (!jaDesfez) {
        if (u?.por_email !== quem.email || u.passo === 'aprovou') return { erro: 'Não deu mais para desfazer: o roteiro já foi adiante.' };
        if (Date.now() - Date.parse(u.em) > PRAZO_DO_DESFAZER_MS) return { erro: 'Não deu mais tempo de desfazer.' };
        if (Number(q.tirar.run(id, u.n).changes) !== 1) return { erro: 'Não deu mais para desfazer: o roteiro já foi adiante.' };
        desfeitos.set(id, { email: quem.email, n: q.ultimo.get(id)?.n });
      }
      return { aprovacao: resumoDaAprovacao(passosDe(id)) };
    },
    /**
     * O texto do roteiro foi gravado (a sala ou o PUT): o aprovado cujo texto mudou volta para aprovação (o passo
     * "mudou", por quem mudou). O título, as marcas e os comentários não contam. Devolve true quando voltou.
     */
    textoGravado(id, doc, quem, meta = null) {
      if (estadoDe(id) !== 'aprovado') return false;
      const texto = textoParaAprovar(doc);
      if (texto === (q.aprovado.get(id)?.texto ?? null)) return false;
      gravar(id, 'mudou', quem, { texto, claquete: claqueteDe(meta) });
      return true;
    },
  };
}
