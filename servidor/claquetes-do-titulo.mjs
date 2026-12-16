/* As claquetes que já existem, para o título da folha de escrita (#460): o autocompletar propõe os complementos e os
   finais pelo uso de cada atração, o "-2" quando a claquete já existe, e a folha vazia começa "a partir do último"
   (src/modelo/claqueteDoTitulo.ts). Lê só a base do PROMeiro (o SQLite): os roteiros e as Produções da janela, das mais
   novas para as mais velhas, numa consulta cada. O roteiro só entra para quem pode lê-lo (a claquete dele também: o
   título de um roteiro fechado é dele); a Produção é da equipe e entra sempre. Só leitura. */

/** A janela das claquetes: a claquete não tem ano, e a de um ano atrás faria um "-2" que não existe. */
export const DIAS_DAS_CLAQUETES = 180;
/** Até quantas linhas de cada tabela. */
const LIMITE = 4000;

const RE_DATA = /\d{1,2}\/\d{1,2}/;
const metaDe = (json) => {
  try {
    return JSON.parse(json) ?? {};
  } catch {
    return {};
  }
};
const texto = (v) => (typeof v === 'string' ? v.trim() : '');

/** @param {import('node:sqlite').DatabaseSync} db */
export function criarClaquetesDoTitulo(db) {
  // preparadas na primeira leitura: as colunas das Produções chegam depois da abertura do banco
  let q;
  const consultas = () => (q ??= {
    // sem as cópias da fila (#194): a cópia do envio repete a claquete do escrito. Com o que a regra de leitura pede
    // de cada linha, sem outra consulta por roteiro
    roteiros: db.prepare(
      `SELECT r.id, r.meta, r.criado_em, r.dono_email, r.publico, r.escrito, c.email IS NOT NULL AS convidado, COALESCE(c.pode_editar, 0) AS pode_editar
       FROM roteiros r LEFT JOIN compartilhamentos c ON c.roteiro_id = r.id AND c.email = ?
       WHERE r.criado_em >= ? AND r.escrito_de IS NULL ORDER BY r.criado_em DESC LIMIT ?`,
    ),
    // a Produção de uma cópia da fila conta pelo escrito dela
    producoes: db.prepare(
      `SELECT p.claquete, p.atracao, p.criada_em, COALESCE(r.escrito_de, p.roteiro_id) AS roteiro
       FROM producoes p LEFT JOIN roteiros r ON r.id = p.roteiro_id
       WHERE p.criada_em >= ? ORDER BY p.criada_em DESC LIMIT ?`,
    ),
  });
  /** As claquetes da janela, { claquete, atracao, em, roteiro? }, sem repetir o roteiro que virou Produção.
      `podeLer(linha)` diz, pela linha do roteiro (com `convidado` e `pode_editar` de quem pede), se quem pede o lê. */
  function ler(email, podeLer, agora = Date.now()) {
    const desde = new Date(agora - DIAS_DAS_CLAQUETES * 86_400_000).toISOString();
    const vistos = new Set();
    const out = [];
    for (const l of consultas().roteiros.all(email, desde, LIMITE)) {
      const meta = metaDe(l.meta);
      // no roteiro escrito no PROMeiro, o título é a claquete
      const claquete = texto(meta.claquete) || texto(meta.titulo);
      if (!RE_DATA.test(claquete) || !podeLer(l)) continue;
      vistos.add(l.id);
      out.push({ claquete, atracao: texto(meta.programa), em: l.criado_em, roteiro: l.id });
    }
    for (const l of consultas().producoes.all(desde, LIMITE)) {
      if (l.roteiro && vistos.has(l.roteiro)) continue;
      const claquete = texto(l.claquete);
      if (!RE_DATA.test(claquete)) continue;
      out.push({ claquete, atracao: texto(l.atracao), em: l.criada_em });
    }
    return out;
  }
  return { ler };
}
