/*
 * A imagem própria da atração (#514), no SQLite do PROMeiro, como o pôster da campanha (#256): o cadastro das atrações
 * no Teable não tem o campo, então a imagem fica aqui, pelo id da atração no cadastro. A original é guardada como veio
 * (JPEG, PNG ou WebP, a mesma conferência do pôster); o quadrado é só na tela (o cover centralizado). Trocar e tirar
 * guardam a de antes (`atracoes_imagens_mudancas`) para o desfazer, por um dia.
 */
import { randomUUID } from 'node:crypto';
import { motivoDeRecusaDaImagem } from './posteres-da-previa.mjs';

/** Quanto tempo a mudança espera o desfazer. */
const GUARDA_DA_MUDANCA_MS = 86_400_000;

export function criarImagensDasAtracoes(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS atracoes_imagens (
      atracao_id TEXT PRIMARY KEY,
      mime TEXT NOT NULL,
      dados BLOB NOT NULL,
      por TEXT,
      em TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS atracoes_imagens_mudancas (
      id TEXT PRIMARY KEY,
      atracao_id TEXT NOT NULL,
      mime TEXT,
      dados BLOB,
      antes_em TEXT,
      por TEXT,
      em TEXT NOT NULL
    );
  `);
  const q = {
    uma: db.prepare('SELECT mime, dados, por, em FROM atracoes_imagens WHERE atracao_id = ?'),
    quando: db.prepare('SELECT atracao_id, em FROM atracoes_imagens'),
    gravar: db.prepare('INSERT INTO atracoes_imagens (atracao_id, mime, dados, por, em) VALUES (?, ?, ?, ?, ?) ON CONFLICT (atracao_id) DO UPDATE SET mime = excluded.mime, dados = excluded.dados, por = excluded.por, em = excluded.em'),
    tirar: db.prepare('DELETE FROM atracoes_imagens WHERE atracao_id = ?'),
    anotar: db.prepare('INSERT INTO atracoes_imagens_mudancas (id, atracao_id, mime, dados, antes_em, por, em) VALUES (?, ?, ?, ?, ?, ?, ?)'),
    mudanca: db.prepare('SELECT id, atracao_id, mime, dados, antes_em FROM atracoes_imagens_mudancas WHERE id = ?'),
    esquecer: db.prepare('DELETE FROM atracoes_imagens_mudancas WHERE id = ?'),
    tirarMudancas: db.prepare('DELETE FROM atracoes_imagens_mudancas WHERE atracao_id = ?'),
    velhas: db.prepare('DELETE FROM atracoes_imagens_mudancas WHERE em < ?'),
  };

  /** O endereço da imagem (com a marca da troca, para o navegador não mostrar a de antes); null sem ela. */
  const endereco = (id, em) => (em ? `/api/cadastros/atracoes/${encodeURIComponent(id)}/imagem?v=${Date.parse(em) || 0}` : null);

  /** Guarda a imagem de agora como a de antes da mudança (para o desfazer) e esquece as mudanças de mais de um dia. */
  function anotarAntes(id, quem, em) {
    q.velhas.run(new Date(Date.now() - GUARDA_DA_MUDANCA_MS).toISOString());
    const antes = q.uma.get(id);
    const mudanca = randomUUID();
    q.anotar.run(mudanca, id, antes?.mime ?? null, antes ? Buffer.from(antes.dados) : null, antes?.em ?? null, String(quem ?? ''), em);
    return mudanca;
  }

  return {
    /** A imagem da atração ({ mime, dados }), para servir; null sem ela. */
    imagem(id) {
      const l = id ? q.uma.get(id) : null;
      return l ? { mime: l.mime, dados: Buffer.from(l.dados) } : null;
    },
    /** As atrações do cadastro com o endereço da imagem (só na que tem). */
    nasAtracoes(atracoes) {
      const mapa = new Map(q.quando.all().map((l) => [l.atracao_id, l.em]));
      return (atracoes ?? []).map((a) => (mapa.has(a.id) ? { ...a, imagem: endereco(a.id, mapa.get(a.id)) } : a));
    },
    /** A atração saiu do cadastro (#516): a imagem e as mudanças guardadas dela saem juntas. @returns se havia imagem */
    apagar(id) {
      if (!id) return false;
      const havia = q.tirar.run(id).changes > 0;
      q.tirarMudancas.run(id);
      return havia;
    },
    /**
     * Juntar atrações (#117, #516): a imagem da que sai vai para a que fica; se as duas têm, fica a da que fica. A da
     * que sai e as mudanças dela são apagadas. @returns se a imagem passou
     */
    passar(de, para) {
      if (!de || !para || de === para) return false;
      const dela = q.uma.get(de);
      const passou = !!dela && !q.uma.get(para);
      if (passou) {
        q.gravar.run(para, dela.mime, Buffer.from(dela.dados), dela.por, dela.em);
      }
      q.tirar.run(de);
      q.tirarMudancas.run(de);
      return passou;
    },
    /**
     * Troca (ou põe) a imagem: { mime, dados (Buffer) }.
     * @returns { status, corpo: { mudanca, imagem (o endereço) } } ou a recusa
     */
    trocar(id, { mime, dados }, quem) {
      const tipo = String(mime ?? '').toLowerCase();
      const motivo = motivoDeRecusaDaImagem(tipo, dados ?? Buffer.alloc(0));
      if (motivo) return { status: 400, corpo: { erro: `A imagem não entrou: ${motivo}.` } };
      const em = new Date().toISOString();
      const mudanca = anotarAntes(id, quem, em);
      q.gravar.run(id, tipo, dados, String(quem ?? ''), em);
      return { status: 200, corpo: { mudanca, imagem: endereco(id, em) } };
    },
    /** Tira a imagem (volta a capa reserva), com o desfazer. */
    tirar(id, quem) {
      if (!q.uma.get(id)) return { status: 404, corpo: { erro: 'Essa atração não tem imagem.' } };
      const mudanca = anotarAntes(id, quem, new Date().toISOString());
      q.tirar.run(id);
      return { status: 200, corpo: { mudanca, imagem: null } };
    },
    /** O desfazer da troca ou do tirar: volta a imagem de antes (ou nenhuma). */
    desfazer(id, mudanca, quem) {
      const m = typeof mudanca === 'string' && mudanca ? q.mudanca.get(mudanca.slice(0, 100)) : null;
      if (!m || m.atracao_id !== id) return { status: 404, corpo: { erro: 'Não há o que desfazer na imagem.' } };
      const em = m.antes_em ?? new Date().toISOString();
      if (m.dados) q.gravar.run(id, m.mime, Buffer.from(m.dados), String(quem ?? ''), em);
      else q.tirar.run(id);
      q.esquecer.run(m.id);
      return { status: 200, corpo: { imagem: m.dados ? endereco(id, em) : null } };
    },
  };
}
