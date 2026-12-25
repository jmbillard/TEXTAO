/* A conversa do card aberto universal (#246): os comentários da Produção, no painel de conversa ao lado do card. O fio é
   o da escrita (o comentário e as respostas, um nível), com a marca de editado e o apagar com desfazer (o apagado fica
   guardado até o desfazer: some da leitura, com as respostas). Os avisos de menção (o aviso no topo) e a última visita
   de cada pessoa a cada card (os "novos desde a sua última visita"). Fica só no PROMeiro (no SQLite, entra no backup):
   nada vai ao Trello. O SQL é portável.
   Os arquivos do comentário (#526): na tabela `anexos` (criada por criarAnexos, antes desta), com o tipo 'conversa', a
   Produção na chave, quem mandou (o e-mail) e o comentário. O arquivo sobe antes do comentário (solto, sem comentário) e
   se liga a ele quando o comentário sai. O comentário apagado esconde os arquivos dele; depois de um dia, eles somem do
   banco, como o arquivo que subiu e nunca virou comentário. A mensagem de voz (#529) guarda a duração (em ms) na
   coluna `duracao`; a transcrição (#531) fica em `transcricao`, e `transcrevendo` marca a que está a caminho. */
import { randomUUID } from 'node:crypto';
import { ROTA_DOS_ANEXOS } from './anexos.mjs';

/** O arquivo solto e o do comentário apagado ficam um dia (o desfazer do apagar devolve os dois). */
const UM_DIA = 86_400_000;

/**
 * @param db o SQLite do PROMeiro (as tabelas da conversa são criadas aqui; a dos anexos já existe)
 * @param o.ondeEsta (id) => o card em que a Produção está agora (a juntada a outra, #608): o comentário e o arquivo que
 *   chegam durante a junção vão para ele
 */
export function criarConversaDoCard(db, { ondeEsta = (id) => id } = {}) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS conversa_do_card (
      id TEXT PRIMARY KEY,
      producao TEXT NOT NULL,
      fio TEXT,
      autor_email TEXT NOT NULL,
      autor_nome TEXT NOT NULL,
      papel TEXT NOT NULL DEFAULT '',
      texto TEXT NOT NULL,
      criado_em TEXT NOT NULL,
      editado_em TEXT,
      apagado_em TEXT,
      apagado_email TEXT
    );
    CREATE INDEX IF NOT EXISTS conversa_do_card_producao ON conversa_do_card (producao, criado_em);
    -- o aviso de quem foi citado com @ (o aviso no topo); some quando a pessoa abre a conversa do card
    CREATE TABLE IF NOT EXISTS avisos_da_conversa (
      email TEXT NOT NULL,
      comentario_id TEXT NOT NULL,
      producao TEXT NOT NULL,
      criado_em TEXT NOT NULL,
      visto_em TEXT,
      PRIMARY KEY (email, comentario_id)
    );
    CREATE INDEX IF NOT EXISTS avisos_da_conversa_email ON avisos_da_conversa (email, visto_em);
    -- a última vez que a pessoa abriu a conversa do card (os novos desde a última visita)
    CREATE TABLE IF NOT EXISTS visitas_da_conversa (
      email TEXT NOT NULL,
      producao TEXT NOT NULL,
      visto_em TEXT NOT NULL,
      PRIMARY KEY (email, producao)
    );
    -- os comentários que passaram de um card a outro ao juntar (#608), uma linha por junção: por ela, o lido num card
    -- continua lido no outro, e o desfazer devolve cada um
    CREATE TABLE IF NOT EXISTS conversa_juntada (
      juntada TEXT NOT NULL,
      comentario_id TEXT NOT NULL,
      de TEXT NOT NULL,
      para TEXT NOT NULL,
      em TEXT NOT NULL,
      PRIMARY KEY (juntada, comentario_id)
    );
    CREATE INDEX IF NOT EXISTS conversa_juntada_comentario ON conversa_juntada (comentario_id);
  `);
  const q = {
    daProducao: db.prepare(
      `SELECT c.* FROM conversa_do_card c LEFT JOIN conversa_do_card pai ON pai.id = c.fio
       WHERE c.producao = ? AND c.apagado_em IS NULL AND (c.fio IS NULL OR pai.apagado_em IS NULL) ORDER BY c.criado_em, c.rowid`,
    ),
    um: db.prepare('SELECT * FROM conversa_do_card WHERE id = ? AND producao = ?'),
    criar: db.prepare('INSERT INTO conversa_do_card (id, producao, fio, autor_email, autor_nome, papel, texto, criado_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'),
    editar: db.prepare('UPDATE conversa_do_card SET texto = ?, editado_em = ? WHERE id = ?'),
    apagar: db.prepare('UPDATE conversa_do_card SET apagado_em = ?, apagado_email = ? WHERE id = ?'),
    voltar: db.prepare('UPDATE conversa_do_card SET apagado_em = NULL, apagado_email = NULL WHERE id = ?'),
    avisar: db.prepare('INSERT OR IGNORE INTO avisos_da_conversa (email, comentario_id, producao, criado_em) VALUES (?, ?, ?, ?)'),
    vistoAvisos: db.prepare('UPDATE avisos_da_conversa SET visto_em = ? WHERE email = ? AND producao = ? AND visto_em IS NULL'),
    visita: db.prepare('SELECT visto_em FROM visitas_da_conversa WHERE email = ? AND producao = ?'),
    visitar: db.prepare('INSERT INTO visitas_da_conversa (email, producao, visto_em) VALUES (?, ?, ?) ON CONFLICT (email, producao) DO UPDATE SET visto_em = excluded.visto_em'),
    // as menções da pessoa desde um instante (#270, os Avisos do Hoje), vistas ou não, dos comentários ainda à vista
    mencoesDe: db.prepare(
      `SELECT c.id, c.producao, c.autor_nome, c.autor_email, c.texto, c.criado_em FROM avisos_da_conversa a JOIN conversa_do_card c ON c.id = a.comentario_id
       WHERE a.email = ? AND c.criado_em >= ? AND c.apagado_em IS NULL ORDER BY c.criado_em DESC`,
    ),
    // os avisos não vistos, só dos comentários que ainda estão à vista
    guardarArquivo: db.prepare("INSERT INTO anexos (id, tipo, chave, nome, mime, dados, em, quem, tamanho, duracao) VALUES (?, 'conversa', ?, ?, ?, ?, ?, ?, ?, ?)"),
    arquivoSolto: db.prepare("SELECT id FROM anexos WHERE tipo = 'conversa' AND id = ? AND chave = ? AND quem = ? AND comentario IS NULL"),
    ligarArquivo: db.prepare("UPDATE anexos SET comentario = ?, chave = ? WHERE tipo = 'conversa' AND id = ?"),
    arquivosDaProducao: db.prepare("SELECT id, nome, mime, tamanho, duracao, transcricao, transcrevendo, comentario FROM anexos WHERE tipo = 'conversa' AND chave = ? AND comentario IS NOT NULL ORDER BY em, rowid"),
    arquivosDoComentario: db.prepare("SELECT id, nome, mime, tamanho, duracao, transcricao, transcrevendo, comentario FROM anexos WHERE tipo = 'conversa' AND comentario = ? ORDER BY em, rowid"),
    // o arquivo de um comentário à vista (nem ele nem o comentário de cima apagados), ou o solto, que ainda vai sair
    arquivo: db.prepare(
      `SELECT a.nome, a.mime, a.dados FROM anexos a LEFT JOIN conversa_do_card c ON c.id = a.comentario LEFT JOIN conversa_do_card pai ON pai.id = c.fio
       WHERE a.tipo = 'conversa' AND a.id = ? AND (a.comentario IS NULL OR (c.apagado_em IS NULL AND pai.apagado_em IS NULL))`,
    ),
    // o arquivo de um comentário à vista desta Produção (o que vai ao card, #530)
    arquivoDoComentario: db.prepare(
      `SELECT a.id, a.nome, a.mime, a.dados FROM anexos a JOIN conversa_do_card c ON c.id = a.comentario LEFT JOIN conversa_do_card pai ON pai.id = c.fio
       WHERE a.tipo = 'conversa' AND a.id = ? AND a.chave = ? AND c.apagado_em IS NULL AND pai.apagado_em IS NULL`,
    ),
    transcrevendo: db.prepare("UPDATE anexos SET transcrevendo = 1, transcricao = NULL WHERE tipo = 'conversa' AND id = ?"),
    transcrita: db.prepare("UPDATE anexos SET transcrevendo = 0, transcricao = ? WHERE tipo = 'conversa' AND id = ?"),
    semTranscricao: db.prepare("UPDATE anexos SET transcrevendo = 0 WHERE tipo = 'conversa' AND id = ?"),
    esquecerTranscricoes: db.prepare("UPDATE anexos SET transcrevendo = 0 WHERE tipo = 'conversa' AND transcrevendo = 1"),
    esquecerArquivos: db.prepare(
      `DELETE FROM anexos WHERE tipo = 'conversa' AND ((comentario IS NULL AND em < ?)
       OR comentario IN (SELECT c.id FROM conversa_do_card c LEFT JOIN conversa_do_card pai ON pai.id = c.fio WHERE c.apagado_em < ? OR pai.apagado_em < ?))`,
    ),
    naoVistos: db.prepare(
      `SELECT a.producao, COUNT(*) AS n, MAX(a.criado_em) AS ultimo FROM avisos_da_conversa a JOIN conversa_do_card c ON c.id = a.comentario_id
       WHERE a.email = ? AND a.visto_em IS NULL AND c.apagado_em IS NULL GROUP BY a.producao ORDER BY ultimo DESC`,
    ),
  };
  const DA_JUNCAO = 'SELECT comentario_id FROM conversa_juntada WHERE juntada = ?';
  const j = {
    anotar: db.prepare('INSERT INTO conversa_juntada (juntada, comentario_id, de, para, em) SELECT ?, id, producao, ?, ? FROM conversa_do_card WHERE producao = ?'),
    passar: ['conversa_do_card SET producao = ? WHERE producao = ?', 'avisos_da_conversa SET producao = ? WHERE producao = ?', "anexos SET chave = ? WHERE tipo = 'conversa' AND chave = ?"].map((s) => db.prepare(`UPDATE ${s}`)),
    soltos: db.prepare("SELECT id FROM anexos WHERE tipo = 'conversa' AND chave = ? AND comentario IS NULL"),
    devolver: [`conversa_do_card SET producao = ? WHERE id IN (${DA_JUNCAO})`, `avisos_da_conversa SET producao = ? WHERE comentario_id IN (${DA_JUNCAO})`, `anexos SET chave = ? WHERE tipo = 'conversa' AND comentario IN (${DA_JUNCAO})`].map((s) => db.prepare(`UPDATE ${s}`)),
    devolverSolto: db.prepare("UPDATE anexos SET chave = ? WHERE tipo = 'conversa' AND id = ? AND comentario IS NULL"),
    // a resposta escrita depois de juntar fica no card que fica, sem o comentário de cima, que volta
    soltarRespostas: db.prepare(`UPDATE conversa_do_card SET fio = NULL WHERE producao = ? AND fio IN (${DA_JUNCAO}) AND id NOT IN (${DA_JUNCAO})`),
    visitasDepois: db.prepare('SELECT email, visto_em FROM visitas_da_conversa WHERE producao = ? AND visto_em >= ?'),
    esquecer: db.prepare('DELETE FROM conversa_juntada WHERE juntada = ?'),
    vieram: db.prepare('SELECT v.comentario_id, v.de, v.para, v.em FROM conversa_juntada v JOIN conversa_do_card c ON c.id = v.comentario_id WHERE c.producao = ? ORDER BY v.rowid'),
  };
  const arquivoParaFora = (a) => ({
    id: a.id,
    nome: a.nome,
    mime: a.mime,
    tamanho: Number(a.tamanho ?? 0),
    caminho: `${ROTA_DOS_ANEXOS}/${a.id}/${encodeURIComponent(a.nome)}`,
    ...(a.duracao ? { duracao: Number(a.duracao) } : {}),
    ...(a.transcricao ? { transcricao: a.transcricao } : a.transcrevendo ? { transcrevendo: true } : {}),
  });
  const paraFora = (l, arquivos = q.arquivosDoComentario.all(l.id)) => ({
    id: l.id,
    fio: l.fio ?? null,
    autor: { nome: l.autor_nome, email: l.autor_email },
    papel: l.papel,
    texto: l.texto,
    criadoEm: l.criado_em,
    editadoEm: l.editado_em ?? null,
    ancora: null,
    resolvido: null,
    arquivos: arquivos.map(arquivoParaFora),
  });
  // a transcrição que estava a caminho quando o servidor parou não volta mais: a voz fica sem ela
  q.esquecerTranscricoes.run();
  /** O comentário (apagado ou não) da Produção, como está no banco. */
  const cru = (producao, id) => q.um.get(id, producao) ?? null;
  return {
    /** Os comentários e as respostas à vista, em ordem de data. O que veio de outro card ao juntar (#608) leva `chegouEm`:
        a hora da junção ou, se `email` já o tinha lido, ''. */
    daProducao: (producao, email = '') => {
      const visita = (id) => q.visita.get(email, id)?.visto_em ?? '';
      const passos = Map.groupBy(j.vieram.all(producao), (v) => v.comentario_id);
      const chegou = (l) => {
        const dele = passos.get(l.id);
        if (!dele) return {};
        const leu = visita(dele[0].de) >= l.criado_em || dele.slice(0, -1).some((v) => visita(v.para) >= v.em);
        return { chegouEm: leu ? '' : dele.at(-1).em };
      };
      const porComentario = new Map();
      for (const a of q.arquivosDaProducao.all(producao)) porComentario.set(a.comentario, [...(porComentario.get(a.comentario) ?? []), a]);
      return q.daProducao.all(producao).map((l) => ({ ...paraFora(l, porComentario.get(l.id) ?? []), ...chegou(l) }));
    },
    cru,
    um: (producao, id) => {
      const l = cru(producao, id);
      return l ? paraFora(l) : null;
    },
    /** Um comentário novo (ou a resposta, com o `fio`), os arquivos que subiram para ele e os avisos dos citados, juntos. */
    criar({ producao: pedida, fio: pai = null, autor, papel, texto, arquivos = [], avisos = [], em }) {
      const id = randomUUID();
      const producao = ondeEsta(pedida);
      // o comentário de cima que voltou para o outro card (o desfazer do juntar) não leva a resposta
      const fio = pai && cru(producao, pai) ? pai : null;
      db.exec('BEGIN');
      try {
        q.criar.run(id, producao, fio, String(autor.email).toLowerCase(), autor.nome, papel, texto, em);
        for (const arquivo of arquivos) q.ligarArquivo.run(id, producao, arquivo);
        for (const email of avisos) q.avisar.run(email, id, producao, em);
        db.exec('COMMIT');
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
      return paraFora(q.um.get(id, producao));
    },
    /** Juntar cards (#608): a conversa inteira de `de` passa para `para`, também o apagado e o arquivo que ainda vai sair.
        Dentro da transação da junção. @returns os arquivos ainda sem comentário, para o `devolver` */
    passar({ juntada, de, para, em }) {
      const soltos = j.soltos.all(de).map((a) => a.id);
      j.anotar.run(juntada, para, em, de);
      for (const mudar of j.passar) mudar.run(para, de);
      return soltos;
    },
    /** O desfazer do `passar`: cada comentário volta para `de`. O escrito depois fica em `para`, e quem leu lá continua com
        os que voltam lidos. */
    devolver({ juntada, de, para, em, soltos }) {
      j.soltarRespostas.run(para, juntada, juntada);
      for (const mudar of j.devolver) mudar.run(de, juntada);
      for (const id of soltos) j.devolverSolto.run(de, id);
      for (const v of j.visitasDepois.all(para, em)) if (v.visto_em > (q.visita.get(v.email, de)?.visto_em ?? '')) q.visitar.run(v.email, de, v.visto_em);
      j.esquecer.run(juntada);
    },
    editar: (id, texto, em) => void q.editar.run(texto, em, id),
    /** Apaga (o desfazer devolve, com os arquivos); o apagado há mais de um dia perde os arquivos de vez. */
    apagar(id, por, em) {
      const ontem = new Date(Date.parse(em) - UM_DIA).toISOString();
      q.esquecerArquivos.run(ontem, ontem, ontem);
      q.apagar.run(em, por.email, id);
    },
    /** Guarda o arquivo que vai num comentário (ainda solto), com a duração da mensagem de voz: o arquivo como a conversa mostra. */
    guardarArquivo({ producao, nome, mime, dados, quem, em, duracao = null }) {
      const id = randomUUID();
      const b = Buffer.from(dados);
      q.guardarArquivo.run(id, ondeEsta(producao), nome, mime, b, em, String(quem).toLowerCase(), b.length, duracao);
      return arquivoParaFora({ id, nome, mime, tamanho: b.length, duracao });
    },
    /** A transcrição da mensagem de voz (#531) saiu para o n8n: o arquivo mostra "a caminho" até ela voltar. */
    transcrevendo: (id) => void q.transcrevendo.run(id),
    /** O texto voltou: fica gravado junto do arquivo. */
    transcrita: (id, texto) => void q.transcrita.run(texto, id),
    /** O n8n falhou ou não devolveu texto: a voz fica sem transcrição. */
    semTranscricao: (id) => void q.semTranscricao.run(id),
    /** O arquivo subiu por esta pessoa, nesta Produção, e ainda não está em nenhum comentário? */
    arquivoSolto: (producao, id, email) => !!q.arquivoSolto.get(String(id), producao, String(email).toLowerCase()),
    /** O arquivo para abrir (o do comentário apagado não abre); null se não existe. */
    arquivo(id) {
      const l = q.arquivo.get(String(id ?? ''));
      return l ? { nome: l.nome, mime: l.mime, dados: Buffer.from(l.dados) } : null;
    },
    /** O arquivo de um comentário à vista desta Produção, com o conteúdo (o que vai ao card, #530); null se não há. */
    arquivoDoComentario(producao, id) {
      const l = q.arquivoDoComentario.get(String(id ?? ''), producao);
      return l ? { id: l.id, nome: l.nome, mime: l.mime, dados: Buffer.from(l.dados) } : null;
    },
    voltar: (id) => void q.voltar.run(id),
    /** A última visita da pessoa à conversa do card (null: nunca abriu). */
    ultimaVisita: (email, producao) => q.visita.get(email, producao)?.visto_em ?? null,
    /** A pessoa abriu a conversa: a visita fica marcada e os avisos dela no card somem. */
    visto(email, producao, em) {
      q.visitar.run(email, producao, em);
      return Number(q.vistoAvisos.run(em, email, producao).changes);
    },
    /** As menções da pessoa desde `desde` (#270), vistas ou não: [{ comentario, producao, autor, texto, quando, arquivos }]. */
    mencoesDe: (email, desde) =>
      q.mencoesDe.all(String(email).toLowerCase(), desde).map((l) => ({ comentario: l.id, producao: l.producao, autor: { nome: l.autor_nome, email: l.autor_email }, texto: l.texto, quando: l.criado_em, arquivos: q.arquivosDoComentario.all(l.id).map(arquivoParaFora) })),
    /** Os avisos não vistos da pessoa, por card (o mais recente primeiro): [{ producao, n }]. */
    naoVistos: (email) => q.naoVistos.all(email).map((l) => ({ producao: l.producao, n: Number(l.n) })),
  };
}
