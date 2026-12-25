/* A Claquete com id (ADR 0015, #492): a chamada que pede arte, com id próprio no PROMeiro. O texto (`Chef(Fut)3/11`) é
   o nome dela, uma propriedade; o roteiro (todas as versões), as letras da chamada e a Produção apontam para o id
   (`roteiros.claquete_id`, `producoes.claquete_id`), e o apelido mora nele, com as versões à mão (#152). Só no PROMeiro:
   o Teable e o Trello continuam com o nome da claquete original (o envio lê o roteiro guardado, não esta tabela).

   A Claquete nasce com o primeiro roteiro ou a primeira Produção que a tem. A praça não é dela: é do roteiro e da
   Produção (cada um tem uma). Pode ter várias Produções (cards): a arte nova que a edição pede depois vira outro card,
   e o card do filme e o da sessão que passa o filme, em praças diferentes, podem ser da mesma Claquete (a associação à
   mão é o #494); a relação é Produção → Claquete. O que nasce sozinho segue a praça (abaixo). Quem entra numa Claquete que já existe (`acertar`, que roda antes de cada leitura e
   cobre todos os caminhos que criam roteiro ou Produção: o envio, o aviso do Trello, a releitura e a carga do Teable,
   o card de filme, o Pedido avulso e a aprovação do escrito):
   - o roteiro que cai numa Produção que já existe (o V2, o reenvio, a releitura do card) entra na Claquete dela;
   - a Produção que nasce do roteiro (o envio) entra na Claquete dele;
   - a letra nova (B, C…) entra na Claquete da letra anterior: o mesmo nome sem a letra, com um roteiro ou uma Produção
     na mesma praça, a mais recente que nasceu até 92 dias antes (src/modelo/claquete.ts);
   - fora disso, nasce uma Claquete nova, sem apelido: a do ano seguinte, com o mesmo nome, não herda nada.
   A Claquete mostra o nome do roteiro mais novo. Sem migração: o apelido guardado pelo nome (#154) foi descartado.
   No SQLite do PROMeiro (e por isso no backup), com SQL portável. */

import { randomUUID } from 'node:crypto';
import { codigoAMao, versoesDaChamada } from '../src/modelo/versoesDoRoteiro.ts';
import { normalizarPraca, pracasRegistradas, reconhecerPraca, semPracaNoFim } from '../src/modelo/pracas.ts';
import { claqueteDaLetraAnterior, nomeSemALetra } from '../src/modelo/claquete.ts';

/** O apelido mais longo que o PROMeiro guarda. */
export const APELIDO_MAXIMO = 200;

const metaDe = (meta) => {
  try {
    return JSON.parse(meta) ?? {};
  } catch {
    return {};
  }
};
const lidasDe = (json) => {
  try {
    return json ? JSON.parse(json) : [];
  } catch {
    return [];
  }
};

/** As tabelas da Claquete. A tabela dos apelidos pelo nome (#154) e a dos apelidos por roteiro de antes dele saem. */
function criarTabelas(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS claquetes (
    id TEXT PRIMARY KEY,
    nome TEXT NOT NULL,
    chave TEXT NOT NULL,
    criada_em TEXT NOT NULL,
    apelido TEXT NOT NULL DEFAULT '',
    versoes TEXT,
    apelido_por_email TEXT,
    apelido_por_nome TEXT,
    apelido_em TEXT
  )`);
  // a letra nova procura a anterior pelo nome sem a letra, perto do dia
  db.exec('CREATE INDEX IF NOT EXISTS claquetes_chave ON claquetes (chave, criada_em)');
  const tem = (tabela, coluna) => db.prepare(`PRAGMA table_info(${tabela})`).all().some((c) => c.name === coluna);
  if (!tem('roteiros', 'claquete_id')) db.exec('ALTER TABLE roteiros ADD COLUMN claquete_id TEXT');
  if (!tem('producoes', 'claquete_id')) db.exec('ALTER TABLE producoes ADD COLUMN claquete_id TEXT');
  db.exec('CREATE INDEX IF NOT EXISTS roteiros_claquete ON roteiros (claquete_id)');
  db.exec('CREATE INDEX IF NOT EXISTS producoes_claquete ON producoes (claquete_id)');
  // ADR 0015: sem migração; os apelidos guardados pelo nome são descartados
  db.exec('DROP TABLE IF EXISTS apelidos_por_roteiro');
  db.exec('DROP TABLE IF EXISTS apelidos');
}

/**
 * @param db o SQLite do PROMeiro (`roteiros`, `envios` e `producoes` já existem)
 * @param lerPracas () => as praças da configuração de agora
 * @param planilhaDe (claquete) => a claquete como a planilha da edição a escreve (#334), '' sem ela: as versões da planilha
 */
export function criarClaquetes(db, lerPracas = pracasRegistradas, planilhaDe = () => '') {
  criarTabelas(db);
  const q = {
    nova: db.prepare('INSERT INTO claquetes (id, nome, chave, criada_em) VALUES (?, ?, ?, ?)'),
    uma: db.prepare('SELECT * FROM claquetes WHERE id = ?'),
    candidatas: db.prepare('SELECT id, chave, criada_em FROM claquetes WHERE chave = ?'),
    // as praças de uma Claquete: as das Produções e as dos roteiros dela
    pracasDasProducoes: db.prepare('SELECT praca, claquete FROM producoes WHERE claquete_id = ?'),
    pracasDosRoteiros: db.prepare('SELECT meta FROM roteiros WHERE claquete_id = ?'),
    producoesSem: db.prepare('SELECT id, claquete, praca, roteiro_id, card_id, COALESCE(entrada_em, criada_em) AS quando FROM producoes WHERE claquete_id IS NULL ORDER BY quando, id'),
    // a Claquete do roteiro ligado à Produção: o dela (roteiro_id), senão o enviado para o card dela
    doRoteiroLigado: db.prepare(
      `SELECT claquete_id FROM roteiros WHERE claquete_id IS NOT NULL AND (id = ? OR id IN (SELECT roteiro_id FROM envios WHERE card_id = ? AND card_id <> ''))
       ORDER BY CASE WHEN id = ? THEN 0 ELSE 1 END, criado_em LIMIT 1`,
    ),
    porNaProducao: db.prepare('UPDATE producoes SET claquete_id = ? WHERE id = ?'),
    porNoRoteiro: db.prepare('UPDATE roteiros SET claquete_id = ? WHERE id = ?'),
    // os roteiros ligados a uma Produção de outra Claquete (ou sem nenhuma): pela Produção do roteiro, depois pelo card do envio
    desencontrados: db.prepare(
      `SELECT r.id AS roteiro, r.claquete_id AS atual, p.id AS producao, p.claquete_id AS alvo, 0 AS ordem FROM roteiros r JOIN producoes p ON p.roteiro_id = r.id
         WHERE p.claquete_id IS NOT NULL AND p.apagada IS NULL AND (r.claquete_id IS NULL OR r.claquete_id <> p.claquete_id)
       UNION ALL
       SELECT r.id, r.claquete_id, p.id, p.claquete_id, 1 FROM roteiros r JOIN envios e ON e.roteiro_id = r.id JOIN producoes p ON p.card_id = e.card_id
         WHERE e.card_id IS NOT NULL AND e.card_id <> '' AND p.claquete_id IS NOT NULL AND p.apagada IS NULL AND (r.claquete_id IS NULL OR r.claquete_id <> p.claquete_id)
       ORDER BY ordem`,
    ),
    roteiroDaClaquete: db.prepare('SELECT claquete_id FROM roteiros WHERE id = ?'),
    outrosRoteiros: db.prepare('SELECT COUNT(*) AS n FROM roteiros WHERE claquete_id = ? AND id <> ?'),
    outrasProducoes: db.prepare('SELECT COUNT(*) AS n FROM producoes WHERE claquete_id = ? AND id <> ?'),
    roteirosSem: db.prepare('SELECT id, meta, criado_em, escrito_de FROM roteiros WHERE claquete_id IS NULL ORDER BY criado_em, id'),
    daProducaoDoRoteiro: db.prepare(
      `SELECT claquete_id FROM producoes WHERE claquete_id IS NOT NULL AND apagada IS NULL
         AND (roteiro_id = ? OR card_id IN (SELECT card_id FROM envios WHERE roteiro_id = ? AND card_id IS NOT NULL AND card_id <> ''))
       ORDER BY CASE WHEN roteiro_id = ? THEN 0 ELSE 1 END, COALESCE(entrada_em, criada_em) LIMIT 1`,
    ),
    daProducaoDoCard: db.prepare('SELECT claquete_id FROM producoes WHERE card_id = ? AND claquete_id IS NOT NULL ORDER BY COALESCE(entrada_em, criada_em) LIMIT 1'),
    // as leituras
    comApelido: db.prepare("SELECT * FROM claquetes WHERE apelido <> '' OR versoes IS NOT NULL ORDER BY criada_em, id"),
    roteirosDe: db.prepare('SELECT id, meta, versoes_lidas, criado_em, claquete_id FROM roteiros WHERE claquete_id IN (SELECT value FROM json_each(?)) ORDER BY criado_em, id'),
    producoesDe: db.prepare('SELECT id, claquete, claquete_id, COALESCE(entrada_em, criada_em) AS quando FROM producoes WHERE claquete_id IN (SELECT value FROM json_each(?)) ORDER BY id'),
    daProducao: db.prepare(
      `SELECT p.claquete_id, r.versoes_lidas, c.apelido, c.versoes FROM producoes p
       LEFT JOIN roteiros r ON r.id = p.roteiro_id LEFT JOIN claquetes c ON c.id = p.claquete_id WHERE p.id = ?`,
    ),
    lidasDeVarias: db.prepare(
      "SELECT p.id, r.versoes_lidas FROM producoes p JOIN roteiros r ON r.id = p.roteiro_id WHERE r.versoes_lidas <> '' AND p.id IN (SELECT value FROM json_each(?))",
    ),
    producao: db.prepare('SELECT id, claquete, roteiro_id, claquete_id FROM producoes WHERE id = ?'),
    roteiro: db.prepare('SELECT id, meta, versoes_lidas, claquete_id FROM roteiros WHERE id = ?'),
    roteiroMaisNovo: db.prepare('SELECT meta FROM roteiros WHERE claquete_id = ? ORDER BY criado_em DESC, id DESC LIMIT 1'),
    producaoMaisNova: db.prepare('SELECT claquete FROM producoes WHERE claquete_id = ? ORDER BY COALESCE(entrada_em, criada_em) DESC, id DESC LIMIT 1'),
    gravar: db.prepare('UPDATE claquetes SET apelido = ?, versoes = ?, apelido_por_email = ?, apelido_por_nome = ?, apelido_em = ? WHERE id = ?'),
  };

  const pracaDe = (lida, nome) => {
    const pracas = lerPracas();
    return String(lida ?? '').trim() ? normalizarPraca(String(lida), pracas) : reconhecerPraca(String(nome ?? ''), pracas);
  };

  /** As praças da Claquete: as das Produções e as dos roteiros dela (a praça não é da Claquete). */
  const pracasDa = (id) => [
    ...new Set([
      ...q.pracasDasProducoes.all(id).map((p) => pracaDe(p.praca, p.claquete)),
      ...q.pracasDosRoteiros.all(id).map((r) => {
        const m = metaDe(r.meta);
        return pracaDe(m?.praca, m?.claquete);
      }),
    ]),
  ];

  /** A Claquete da letra anterior, ou uma nova: para o roteiro ou a Produção que não cai em nenhuma Produção que já existe. */
  function daLetraOuNova(nome, letraGuardada, praca, quando) {
    const { chave, letra } = nomeSemALetra(nome, letraGuardada, lerPracas());
    const candidatas = chave && letra !== 'A' ? q.candidatas.all(chave).map((c) => ({ id: c.id, chave: c.chave, pracas: pracasDa(c.id), criadaEm: c.criada_em })) : [];
    const anterior = claqueteDaLetraAnterior(candidatas, { chave, letra, praca, quando });
    if (anterior) return anterior;
    const id = randomUUID();
    q.nova.run(id, String(nome ?? ''), chave, quando || new Date().toISOString());
    return id;
  }

  /** A Claquete que só tem esta Produção e nada dado à mão: a Produção pode ir para a do roteiro dela. */
  function soltaComA(claqueteId, producaoId) {
    const c = q.uma.get(claqueteId);
    if (!c || c.apelido || c.versoes) return false;
    return !q.outrosRoteiros.get(claqueteId, '').n && !q.outrasProducoes.get(claqueteId, producaoId).n;
  }

  /** Põe cada roteiro e cada Produção sem Claquete na dela, e o roteiro ligado a uma Produção na Claquete dela. */
  function acertarSemTransacao() {
    // os roteiros novos: o que cai numa Produção que já existe entra na Claquete dela (também a do card do V2); a cópia
    // do Roteiro escrito no PROMeiro, na do escrito; senão, a da letra anterior ou uma nova
    for (const r of q.roteirosSem.all()) {
      const meta = metaDe(r.meta);
      const daProducao = q.daProducaoDoRoteiro.get(r.id, r.id, r.id)?.claquete_id;
      const doCard = typeof meta?.v2De?.card === 'string' ? q.daProducaoDoCard.get(meta.v2De.card)?.claquete_id : null;
      const doEscrito = r.escrito_de ? q.roteiroDaClaquete.get(r.escrito_de)?.claquete_id : null;
      const nome = String(meta?.claquete ?? '');
      q.porNoRoteiro.run(daProducao ?? doCard ?? doEscrito ?? daLetraOuNova(nome, meta?.letra, pracaDe(meta?.praca, nome), r.criado_em), r.id);
    }
    // as Produções novas: a que nasce do roteiro entra na Claquete dele; senão, a da letra anterior ou uma nova
    for (const p of q.producoesSem.all()) {
      const doRoteiro = q.doRoteiroLigado.get(p.roteiro_id ?? '', p.card_id ?? '', p.roteiro_id ?? '')?.claquete_id;
      q.porNaProducao.run(doRoteiro ?? daLetraOuNova(p.claquete, null, pracaDe(p.praca, p.claquete), p.quando), p.id);
    }
    // o roteiro que passou a cair numa Produção de outra Claquete (o V2 herdado, o card visto depois)
    const vistos = new Set();
    for (const d of q.desencontrados.all()) {
      if (vistos.has(d.roteiro)) continue;
      vistos.add(d.roteiro);
      // a linha pode ter mudado nesta mesma volta
      const atual = q.roteiroDaClaquete.get(d.roteiro)?.claquete_id ?? null;
      if (atual === d.alvo) continue;
      // a Produção que nasceu antes de saber do roteiro (o aviso do card chega antes de o envio terminar), sozinha na
      // Claquete e sem apelido, vai para a Claquete dele; fora isso, o roteiro entra na Claquete da Produção
      if (atual && soltaComA(d.alvo, d.producao)) q.porNaProducao.run(atual, d.producao);
      else q.porNoRoteiro.run(d.alvo, d.roteiro);
    }
  }
  /* #497: o acertar roda antes de cada leitura, e a volta dos desencontrados lê todos os roteiros e Produções (uns 1 ms
     a cada mil Produções). Sem nenhuma escrita no banco desde o último acerto (o `total_changes()` desta conexão e o
     `data_version` das outras), o resultado seria o mesmo: não refaz. Dentro de uma transação, refaz sempre (ela pode
     voltar atrás) e esquece a marca. */
  const marcaDoBanco = db.prepare('SELECT total_changes() AS n');
  const versaoDoBanco = db.prepare('PRAGMA data_version');
  const marca = () => `${marcaDoBanco.get().n}|${versaoDoBanco.get().data_version}`;
  let acertadoEm = null;
  function acertar() {
    if (db.isTransaction) {
      acertadoEm = null;
      return acertarSemTransacao();
    }
    if (acertadoEm !== null && acertadoEm === marca()) return;
    db.exec('BEGIN');
    try {
      acertarSemTransacao();
      db.exec('COMMIT');
    } catch (e) {
      db.exec('ROLLBACK');
      acertadoEm = null;
      throw e;
    }
    acertadoEm = marca();
  }

  /** O nome que a Claquete mostra: o do roteiro mais novo; sem roteiro, o da Produção mais nova; senão, o de quando nasceu. */
  function nomeDa(c) {
    const r = q.roteiroMaisNovo.get(c.id);
    const doRoteiro = r ? String(metaDe(r.meta)?.claquete ?? '') : '';
    if (doRoteiro) return doRoteiro;
    return String(q.producaoMaisNova.get(c.id)?.claquete ?? '') || c.nome;
  }

  const claqueteDoRoteiro = (id) => {
    let r = q.roteiro.get(id);
    if (r && !r.claquete_id) {
      acertar();
      r = q.roteiro.get(id);
    }
    return r?.claquete_id ?? null;
  };
  const claqueteDaProducao = (id) => {
    let p = q.producao.get(id);
    if (p && !p.claquete_id) {
      acertar();
      p = q.producao.get(id);
    }
    return p?.claquete_id ?? null;
  };

  return {
    acertar,
    /**
     * As Claquetes com apelido ou versões à mão, como a rota devolve: { id, original, apelido, versoes,
     * versoesDaChamada, por, em, roteiros, producoes }: o nome que ela mostra (o do roteiro mais novo), as
     * versões à mão ('' sem elas), as que valem (#334), os roteiros e as Produções dela. O apelido só com as versões tem o nome ''.
     * @param podeLer (id) => a pessoa lê o roteiro: o roteiro que ela não vê fica fora da lista, e a Claquete que só tem
     *   roteiros que ela não vê também (a que tem Produção fica, sem esses roteiros)
     */
    todos(podeLer = () => true) {
      acertar();
      const linhas = q.comApelido.all();
      if (!linhas.length) return [];
      const ids = JSON.stringify(linhas.map((l) => l.id));
      const juntar = (mapa, k, v) => mapa.set(k, [...(mapa.get(k) ?? []), v]);
      const roteiros = new Map();
      for (const r of q.roteirosDe.all(ids)) juntar(roteiros, r.claquete_id, r);
      const producoes = new Map();
      for (const p of q.producoesDe.all(ids)) juntar(producoes, p.claquete_id, p);
      return linhas.flatMap((l) => {
        const todosOsRoteiros = roteiros.get(l.id) ?? [];
        const vistos = todosOsRoteiros.filter((r) => podeLer(r.id));
        // a Produção é de todo mundo: o card dela mostra o apelido mesmo sem o roteiro à vista (que fica de fora)
        if (todosOsRoteiros.length && !vistos.length && !producoes.has(l.id)) return [];
        // o nome e as versões que valem, pelo roteiro mais novo que a pessoa vê
        const r = vistos.at(-1);
        const meta = r ? metaDe(r.meta) : null;
        const daProducao = [...(producoes.get(l.id) ?? [])].sort((a, b) => String(b.quando ?? '').localeCompare(String(a.quando ?? '')))[0];
        const original = String(meta?.claquete ?? '') || String(daProducao?.claquete ?? '') || l.nome;
        const versoes = l.versoes ?? '';
        return [
          {
            id: l.id, original, apelido: l.apelido, versoes,
            versoesDaChamada: versoesDaChamada({ lidas: lidasDe(r?.versoes_lidas), claquete: semPracaNoFim(original, lerPracas()), planilha: planilhaDe(original), apelido: l.apelido, mao: versoes, dia: String(meta?.dataExibicao ?? '') }),
            por: l.apelido_por_nome ?? '', em: l.apelido_em ?? '',
            roteiros: vistos.map((x) => x.id), producoes: (producoes.get(l.id) ?? []).map((p) => p.id),
          },
        ];
      });
    },
    /** O apelido ('' sem apelido) e as versões à mão ('' sem elas, #152) da Claquete do roteiro: as versões do card da agenda. */
    doRoteiro(id) {
      const c = q.uma.get(claqueteDoRoteiro(id) ?? '');
      return { apelido: c?.apelido ?? '', mao: c?.versoes ?? '' };
    },
    /** O roteiro da Produção (#121): as versões lidas dele (vazia sem roteiro) e, pela Claquete dela, o apelido ('' sem
        apelido) e as versões à mão ('' sem elas, #152). */
    roteiroDaProducao(id) {
      let p = q.daProducao.get(id);
      if (p && !p.claquete_id) {
        acertar();
        p = q.daProducao.get(id);
      }
      return { lidas: lidasDe(p?.versoes_lidas), apelido: p?.apelido ?? '', mao: p?.versoes ?? '' };
    },
    /** As versões lidas dos roteiros de muitas Produções, numa consulta só (o Montar a pauta lê milhares): Map do id da
        Produção às versões, sem as que não têm nenhuma. */
    lidasDasProducoes: (ids) => new Map(q.lidasDeVarias.all(JSON.stringify(ids)).map((l) => [l.id, lidasDe(l.versoes_lidas)]).filter(([, lidas]) => lidas.length)),
    /** O id da Claquete do roteiro; null quando ele não existe. */
    claqueteDoRoteiro,
    /** O id da Claquete da Produção; null quando ela não existe. */
    claqueteDaProducao,
    /**
     * A versão nova que substitui a anterior (o herdarDe, #340): entra na Claquete dela, mesmo antes de a anterior ter
     * card. Sem Claquete na anterior, nada muda (o acertar decide).
     */
    herdar(novo, anterior) {
      const c = claqueteDoRoteiro(anterior);
      if (c && q.roteiro.get(novo)) q.porNoRoteiro.run(c, novo);
    },
    /**
     * Dá (ou troca) o nome e as versões à mão do apelido da Claquete; o que não vem no pedido (undefined) fica como
     * está. O nome vazio, ou igual ao nome da Claquete, volta ao original; as versões vazias voltam ao valor inicial.
     * @param id o id da Claquete
     * @param mudanca { apelido?, versoes? }: o nome e o código das versões à mão ("ah", "(MNT)")
     * @returns a recusa, ou '' quando gravou
     */
    gravar(id, { apelido, versoes } = {}, eu) {
      const antes = q.uma.get(String(id ?? ''));
      if (!antes) return 'A claquete não existe.';
      let nome = antes.apelido ?? '';
      if (apelido !== undefined) {
        nome = String(apelido ?? '').trim();
        if (nome.length > APELIDO_MAXIMO) return `O apelido tem mais de ${APELIDO_MAXIMO} caracteres.`;
        if (nome === nomeDa(antes).trim()) nome = '';
      }
      let codigo = antes.versoes ?? '';
      if (versoes !== undefined) {
        const lido = codigoAMao(versoes ?? '');
        if ('recusa' in lido) return lido.recusa;
        codigo = lido.codigo;
      }
      if (!nome && !codigo) q.gravar.run('', null, null, null, null, antes.id);
      else q.gravar.run(nome, codigo || null, eu.email, eu.nome, new Date().toISOString(), antes.id);
      return '';
    },
  };
}
