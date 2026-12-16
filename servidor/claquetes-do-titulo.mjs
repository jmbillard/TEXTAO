/* As claquetes que já existem, para o título da folha de escrita (#460): o autocompletar propõe os complementos e os
   finais pelo uso de cada atração, o "-2" quando a claquete já existe, e a folha vazia começa "a partir do último"
   (src/modelo/claqueteDoTitulo.ts). Lê só a base do PROMeiro (o SQLite): os roteiros e as Produções da janela, das mais
   novas para as mais velhas. O roteiro de cada uma só vai para quem pode lê-lo. Só leitura. */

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
    roteiros: db.prepare('SELECT id, meta, criado_em FROM roteiros WHERE criado_em >= ? ORDER BY criado_em DESC LIMIT ?'),
    producoes: db.prepare('SELECT claquete, praca, atracao, criada_em, roteiro_id FROM producoes WHERE criada_em >= ? ORDER BY criada_em DESC LIMIT ?'),
  });
  /** As claquetes da janela: { claquete, atracao, em, praca, roteiro? }, sem repetir o roteiro que virou Produção.
      `podeLer(id)` diz se quem pede lê o roteiro. */
  function ler(podeLer, agora = Date.now()) {
    const desde = new Date(agora - DIAS_DAS_CLAQUETES * 86_400_000).toISOString();
    const vistos = new Set();
    const out = [];
    for (const l of consultas().roteiros.all(desde, LIMITE)) {
      const meta = metaDe(l.meta);
      // no roteiro escrito no PROMeiro, o título é a claquete
      const claquete = texto(meta.claquete) || texto(meta.titulo);
      if (!RE_DATA.test(claquete)) continue;
      vistos.add(l.id);
      out.push({ claquete, atracao: texto(meta.programa), em: l.criado_em, praca: texto(meta.praca), ...(podeLer(l.id) ? { roteiro: l.id } : {}) });
    }
    for (const l of consultas().producoes.all(desde, LIMITE)) {
      if (l.roteiro_id && vistos.has(l.roteiro_id)) continue;
      const claquete = texto(l.claquete);
      if (!RE_DATA.test(claquete)) continue;
      out.push({ claquete, atracao: texto(l.atracao), em: l.criada_em, praca: texto(l.praca) });
    }
    return out;
  }
  return { ler };
}
