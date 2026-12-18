/*
 * A cópia do card que sai do Trello e o Recriar dela (#67, #68), com o registro no SQLite do PROMeiro (a tabela
 * `duplicadas_registro`, de antes do #604: o nome fica, e ela entra no backup do banco). Uma linha por ação, sem apagar
 * nenhuma. O SQL é o comum ao SQLite e ao Postgres.
 *
 * Apagar no Trello (`apagarNoTrello`), depois do desfazer do apagar da Produção (servidor/apagar-do-card.mjs): relê a
 * linha do card no Teable, guarda a cópia (a linha da produção da arte inteira e o que o PROMeiro tem do card) com o
 * estado 'em-curso' e só então apaga no Trello; no fim, 'feito' (o card saiu) ou 'falhou' (nada foi apagado; a cópia diz
 * o que foi desfeito e o que não deu). O card apagado ('feito') não volta às Duplicadas, mesmo antes de o n8n tirar a
 * linha da produção. Pela lixeira das Duplicadas, a cópia leva o card que fica, as artes do acervo que passaram para
 * ele e o roteiro guardado, que também passa a ele.
 *
 * Recriar (`recriar`), pelo desfazer dos Resolvidos das Pendências (#596): um card novo feito só da cópia e do que o
 * PROMeiro e o Teable sabem (nada lido do Trello), pelo caminho do envio. Desfaz a religação do apagar: anota no
 * registro → cria o card → a linha da produção (como no envio, sem dobrar a que o n8n já tenha criado) → as artes do
 * acervo → o roteiro guardado → o PDF guardado → comenta no card que tinha ficado. A falha desfaz tudo, o card novo
 * incluído. Uma vez só por cópia: feito, o apagar passa a 'recriado'.
 *
 * As linhas de ignorar e reabrir são da tela antiga das Duplicadas (#66, saiu no #604): ninguém mais grava, e as
 * Duplicadas das Pendências leem as que ficaram (servidor/duplicadas-das-pendencias.mjs).
 */
import { codigoDoCard, grupoDoCard } from '../src/modelo/duplicadas.ts';
import { pracasDaConfiguracao } from '../src/modelo/pracas.ts';

/** As ações da tela antiga das Duplicadas, que ficam nas linhas guardadas. */
export const ACOES_DA_TELA_ANTIGA = ['ignorar', 'reabrir'];
/** As ações que se gravam agora: apagar (#67) e recriar (#68). */
const ACOES = ['apagar', 'recriar'];
/** O estado de apagar e de recriar: em curso, feito, ou parou (desfeito); o apagar recriado depois (#68), 'recriado'. */
const ESTADOS = ['em-curso', 'feito', 'falhou', 'recriado'];

export function criarTabelaDoRegistro(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS duplicadas_registro (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    acao TEXT NOT NULL CHECK (acao IN (${[...ACOES_DA_TELA_ANTIGA, ...ACOES].map((a) => `'${a}'`).join(', ')})),
    caso TEXT NOT NULL, claquete TEXT NOT NULL, praca TEXT NOT NULL,
    cards TEXT NOT NULL, card TEXT, fica TEXT,
    por_email TEXT NOT NULL, por_nome TEXT NOT NULL, em TEXT NOT NULL,
    motivo TEXT NOT NULL DEFAULT '', copia TEXT
  )`);
  db.exec('CREATE INDEX IF NOT EXISTS duplicadas_registro_caso ON duplicadas_registro (caso, id)');
  // o estado de apagar (#67), na tabela que já existia (a consulta vazia diz se a coluna existe, sem nada que só o
  // SQLite tenha); as outras ações ficam sem estado
  try {
    db.prepare('SELECT estado FROM duplicadas_registro LIMIT 0').all();
  } catch {
    db.exec('ALTER TABLE duplicadas_registro ADD COLUMN estado TEXT');
  }
  db.exec('CREATE INDEX IF NOT EXISTS duplicadas_registro_card ON duplicadas_registro (card, acao)');
}

/** O registro: anotar e concluir (o apagar e o recriar), os cards apagados, uma ação, marcar recriado e o recriar em curso. */
function criarRegistro(db) {
  criarTabelaDoRegistro(db);
  const q = {
    anotar: db.prepare(
      `INSERT INTO duplicadas_registro (acao, caso, claquete, praca, cards, card, fica, por_email, por_nome, em, motivo, copia, estado)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', ?, ?)`,
    ),
    concluir: db.prepare('UPDATE duplicadas_registro SET estado = ?, copia = ? WHERE id = ?'),
    // os cards apagados de verdade: não voltam à lista (o em curso que ficou para trás, numa queda do servidor, não
    // esconde o card)
    apagados: db.prepare("SELECT card FROM duplicadas_registro WHERE acao = 'apagar' AND estado IN ('feito', 'recriado') AND card IS NOT NULL"),
    umaAcao: db.prepare('SELECT * FROM duplicadas_registro WHERE id = ?'),
    marcar: db.prepare('UPDATE duplicadas_registro SET estado = ? WHERE id = ?'),
    // o recriar deste card em curso (ou o que ficou para trás, numa queda do servidor) ou feito: não recria de novo
    recriando: db.prepare("SELECT id FROM duplicadas_registro WHERE acao = 'recriar' AND card = ? AND estado IN ('em-curso', 'feito')"),
  };
  return {
    /** @param a { acao: 'apagar' | 'recriar', caso, claquete, praca, cards, card?, fica?, por: { email, nome }, copia, estado } */
    anotar(a) {
      if (!ACOES.includes(a.acao)) throw new Error(`Ação desconhecida no registro: ${a.acao}`);
      const em = new Date().toISOString();
      const r = q.anotar.run(a.acao, a.caso, a.claquete, a.praca, JSON.stringify(a.cards), a.card ?? null, a.fica ?? null, a.por.email, a.por.nome, em, JSON.stringify(a.copia), a.estado);
      return { id: Number(r.lastInsertRowid), em };
    },
    /** Fecha o apagar ou o recriar: 'feito' ou 'falhou', com a cópia completada (o que foi feito, desfeito e o erro). */
    concluir(id, estado, copia) {
      if (!ESTADOS.includes(estado)) throw new Error(`Estado desconhecido no registro: ${estado}`);
      q.concluir.run(estado, JSON.stringify(copia), id);
    },
    apagados: () => new Set(q.apagados.all().map((l) => String(l.card))),
    /** O apagar `id` com a cópia, ou null (outra ação, ou sem cópia). */
    apagar(id) {
      const l = q.umaAcao.get(id);
      if (l?.acao !== 'apagar' || !l.copia) return null;
      return { id: l.id, caso: l.caso, claquete: l.claquete, praca: l.praca, cards: JSON.parse(l.cards), card: l.card ?? null, fica: l.fica ?? null, estado: l.estado ?? null, copia: JSON.parse(l.copia) };
    },
    marcarRecriado: (id) => q.marcar.run('recriado', id),
    recriando: (card) => !!q.recriando.get(card),
  };
}

const erroDe = (e) => (e instanceof Error ? e.message : String(e));

/**
 * @param deps.db o SQLite do PROMeiro
 * @param deps.trello () => o cliente do Trello de agora (`ligado`, `apagarCard`, `producaoDosCards`, `recriarCard`,
 *   `linhaDoCardRecriado`, `apagarLinhaDaProducao`, `comentar`, `apagarComentario`; `config.pracas`)
 * @param deps.acervo () => o acervo de artes de agora (`religar`)
 * @param deps.promeiro o que o PROMeiro guarda do card no SQLite (servidor/app.mjs): doCard(card) → { roteiros,
 *   anexos, producoes }, reapontar(roteiros, card) e devolver(roteiros), os envios dos roteiros guardados; para recriar,
 *   pdfDe(anexos) (o PDF mais recente da lista) e religarPdfs(ids, de, para) (a ligação do PDF com o card)
 * @returns { apagarNoTrello, recriar, recusaDoRecriar, cardParaRecriar, apagados }
 */
export function criarCopiaDoCard({ db, trello, acervo, promeiro }) {
  const registro = criarRegistro(db);

  /** A cópia do card que sai do Trello: o que o PROMeiro e o Teable têm dele. Sem `fica` (o card aberto), nada passa a
      outro card. */
  function copiaDe({ card, linha, praca, fica, registroQueFica }) {
    return {
      codigo: codigoDoCard(card),
      card,
      url: `https://trello.com/c/${card}`,
      fica,
      claquete: linha.claquete,
      praca,
      versao: '',
      // a linha da produção da arte inteira, como o Postgres do Teable tem
      producaoDaArte: linha.inteira ?? null,
      registro: linha.registro ?? null,
      registroQueFica,
      // o que o PROMeiro guarda do card no SQLite: os envios dos roteiros, os anexos (o PDF fica guardado, pelo id) e as
      // Produções com a linha do tempo
      ...promeiro.doCard(card),
      feito: { religadas: [], roteiros: [], comentario: null },
    };
  }

  /**
   * Apaga um card no Trello depois do desfazer do apagar da Produção. Relê a linha do card no Teable para a cópia (sem
   * ela, a cópia leva o que o PROMeiro sabe: a claquete e a praça); guarda a cópia no registro e só então apaga.
   * A lixeira das Duplicadas diz o card que fica (`fica`, com a linha dele, `registroQueFica`) e as artes do acervo que
   * já passaram para ele (`religadas`): a cópia as guarda, e o roteiro guardado também passa ao card que fica. O Recriar
   * devolve os dois ao card novo.
   * @param o { card, claquete, praca, por: { email, nome }, fica?, registroQueFica?, religadas? }
   * @returns { ok, resultado: { registro, card, codigo } } | { status, erro }
   */
  async function apagarNoTrello({ card, claquete, praca = '', por, fica = null, registroQueFica = null, religadas = [] }) {
    const t = trello();
    if (!t?.ligado || !t.apagarCard) return { status: 503, erro: 'O Trello não está configurado neste servidor.' };
    if (!card) return { status: 400, erro: 'Falta o card.' };
    if (registro.apagados().has(card)) return { status: 409, erro: 'Este card já foi apagado pelo PROMeiro.' };
    let linha = null;
    try {
      linha = ((await t.producaoDosCards?.([card])) ?? []).find((l) => l.card === card) ?? null;
    } catch (e) {
      console.warn(`[copia] não reli a linha do card apagado: ${erroDe(e)}`);
    }
    const copia = copiaDe({ card, linha: linha ?? { claquete }, praca: linha?.praca || praca, fica, registroQueFica });
    copia.feito.religadas = religadas;
    const doGrupo = grupoDoCard({ nome: copia.claquete, praca: copia.praca }, t.config?.pracas ?? pracasDaConfiguracao());
    copia.versao = doGrupo.versao ?? '';
    const anotado = registro.anotar({ acao: 'apagar', caso: doGrupo.id, claquete: copia.claquete, praca: copia.praca, cards: fica ? [card, fica] : [card], card, fica, por, copia, estado: 'em-curso' });
    try {
      if (fica && copia.roteiros.length) {
        promeiro.reapontar(copia.roteiros, fica);
        copia.feito.roteiros = copia.roteiros;
      }
      await t.apagarCard(card);
    } catch (e) {
      copia.erro = `apagar o card no Trello: ${erroDe(e)}`;
      copia.naoDesfeito = [];
      if (copia.feito.roteiros.length)
        try {
          promeiro.devolver(copia.feito.roteiros);
        } catch (e2) {
          copia.naoDesfeito.push(`o roteiro guardado (${erroDe(e2)})`);
        }
      registro.concluir(anotado.id, 'falhou', copia);
      console.warn(`[copia] ${por.email} não apagou no Trello o card …${copia.codigo}: ${copia.erro}`);
      return { status: 502, erro: `Parei ao ${copia.erro}.` };
    }
    registro.concluir(anotado.id, 'feito', copia);
    console.log(`[copia] ${por.email} apagou no Trello o card …${copia.codigo} de ${copia.claquete}`);
    return { ok: true, resultado: { registro: anotado.id, card, codigo: copia.codigo } };
  }

  /* ---------- recriar o card apagado da cópia (#68) ---------- */
  const recriando = new Set(); // os apagares sendo recriados agora nesta instância

  /** Por que o apagar `id` do registro não se recria agora ({ status, erro }), ou null. */
  function recusaDoRecriar(id) {
    const t = trello();
    if (!t?.ligado || !t.recriarCard) return { status: 503, erro: 'O Trello não está configurado neste servidor.' };
    const apagado = registro.apagar(id);
    if (!apagado) return { status: 404, erro: 'Não há cópia do card apagado com este número.' };
    if (apagado.estado === 'recriado' || registro.recriando(apagado.card) || recriando.has(id)) return { status: 409, erro: 'Este card já foi recriado (ou está sendo recriado agora).' };
    if (apagado.estado !== 'feito') return { status: 409, erro: 'Só o card que o PROMeiro apagou de verdade pode ser recriado.' };
    return null;
  }

  /** O card apagado `id` como a confirmação do Recriar mostra (`CardParaRecriar`, src/modelo/duplicadas.ts), ou null. */
  function cardParaRecriar(id) {
    const a = registro.apagar(id);
    if (!a) return null;
    const { copia } = a;
    return {
      codigo: String(copia.codigo ?? ''),
      claquete: a.claquete,
      praca: a.praca,
      fica: a.fica,
      religadas: copia.feito?.religadas?.length ?? 0,
      roteiros: copia.feito?.roteiros?.length ?? 0,
      pdfs: Array.isArray(copia.anexos) ? copia.anexos.filter((x) => x?.tipo === 'roteiro').length : 0,
    };
  }

  /**
   * Recria o card apagado pelo apagar `id` do registro: um card novo, com outro número e link.
   * @returns { ok, resultado } | { status, erro, naoDesfeito? }
   */
  async function recriar(id, { por }) {
    const recusa = recusaDoRecriar(id);
    if (recusa) return recusa;
    recriando.add(id);
    try {
      return await recriarDoApagado(registro.apagar(id), por);
    } finally {
      recriando.delete(id);
    }
  }

  async function recriarDoApagado(apagado, por) {
    const t = trello();
    const doAcervo = acervo();
    const copia = apagado.copia;
    const { card: antigo, fica } = copia;
    const linha = copia.producaoDaArte ?? { claquete: copia.claquete, praca: copia.praca };
    const pdf = promeiro.pdfDe(copia.anexos ?? []);
    const pdfs = pdf ? [pdf.id] : [];
    // as artes e os roteiros que o apagar passou ao card que ficou voltam ao card novo
    const artes = copia.feito?.religadas ?? [];
    const roteiros = (copia.feito?.roteiros ?? []).map((r) => ({ ...r, card: fica, url: `https://trello.com/c/${fica}` }));
    const feito = { card: null, linha: null, linhaCriada: false, religadas: [], roteiros: [], pdfs: [], comentario: null };
    const rec = { de: apagado.id, codigo: copia.codigo, card: antigo, fica, claquete: copia.claquete, novo: null, feito, avisos: [] };
    const anotado = registro.anotar({ acao: 'recriar', caso: apagado.caso, claquete: apagado.claquete, praca: apagado.praca, cards: apagado.cards, card: antigo, fica, por, copia: rec, estado: 'em-curso' });
    const desfazer = async () => {
      const nao = [];
      const tentar = async (o_que, f) => {
        try {
          await f();
        } catch (e) {
          nao.push(`${o_que} (${erroDe(e)})`);
        }
      };
      if (feito.comentario) await tentar('o comentário no card que ficou', () => t.apagarComentario(feito.comentario));
      if (feito.pdfs.length) await tentar('a ligação do PDF', () => promeiro.religarPdfs(feito.pdfs, feito.card.id, antigo));
      if (feito.roteiros.length) await tentar('o roteiro guardado', () => promeiro.devolver(feito.roteiros));
      if (feito.religadas.length) await tentar(feito.religadas.length === 1 ? 'a arte do acervo' : `as ${feito.religadas.length} artes do acervo`, () => doAcervo.religar({ de: feito.linha, para: copia.registroQueFica, ids: feito.religadas }));
      if (feito.linhaCriada) await tentar('a linha nova da produção da arte', () => t.apagarLinhaDaProducao(feito.linha));
      if (feito.card) await tentar(`o card novo …${codigoDoCard(feito.card.id)} no Trello`, () => t.apagarCard(feito.card.id));
      return nao;
    };
    let passo = '';
    try {
      // 1. o card novo, pelo caminho do envio, só com a cópia (nada lido do Trello)
      passo = 'criar o card no Trello';
      const novo = await t.recriarCard({ linha, praca: copia.praca, pdf });
      feito.card = { id: novo.id, url: novo.url };
      rec.novo = { id: novo.id, url: novo.url, codigo: codigoDoCard(novo.id) };
      rec.avisos = novo.avisos ?? [];
      // 2. a linha da produção da arte, como no envio (a que o n8n já criou para o card novo vale)
      passo = 'criar a linha da produção da arte';
      const nasceu = (await t.linhaDoCardRecriado?.(linha, novo.id)) ?? { registro: null, criada: false };
      feito.linha = nasceu.registro;
      feito.linhaCriada = nasceu.criada;
      // 3. as artes do acervo voltam do card que ficou ao card novo (precisa da linha nova)
      passo = 'religar as artes do acervo';
      if (artes.length && feito.linha && copia.registroQueFica && doAcervo?.religar)
        try {
          feito.religadas = await doAcervo.religar({ de: copia.registroQueFica, para: feito.linha, ids: artes });
        } catch (e) {
          feito.religadas = e?.religadas ?? [];
          throw e;
        }
      // 4. o roteiro guardado volta a apontar para o card novo
      passo = 'reapontar o roteiro guardado';
      if (roteiros.length) {
        promeiro.reapontar(roteiros, novo.id, novo.url);
        feito.roteiros = roteiros;
      }
      // 5. o PDF guardado volta a ser do card novo
      passo = 'religar o PDF guardado';
      if (pdfs.length) {
        promeiro.religarPdfs(pdfs, antigo, novo.id);
        feito.pdfs = pdfs;
      }
      // 6. o comentário no card que tinha ficado (o apagado pelo card aberto não deixou nenhum)
      passo = 'comentar no card que ficou';
      if (fica) feito.comentario = await t.comentar(fica, `Card …${copia.codigo} (${copia.claquete}) recriado por ${por.nome} pelo PROMeiro: o card novo é …${codigoDoCard(novo.id)}.`);
    } catch (e) {
      rec.erro = `${passo}: ${erroDe(e)}`;
      rec.naoDesfeito = await desfazer();
      registro.concluir(anotado.id, 'falhou', rec);
      console.warn(`[copia] ${por.email} não recriou o card …${copia.codigo} de ${copia.claquete}: ${rec.erro}`);
      const nao = rec.naoDesfeito.length ? ` Não consegui desfazer: ${rec.naoDesfeito.join('; ')}.` : ' O que tinha sido feito foi desfeito.';
      return { status: 502, erro: `Parei ao ${rec.erro}. Nada ficou no Trello.${nao}`, naoDesfeito: rec.naoDesfeito };
    }
    registro.concluir(anotado.id, 'feito', rec);
    registro.marcarRecriado(apagado.id);
    console.log(`[copia] ${por.email} recriou o card …${copia.codigo} de ${copia.claquete} (card novo …${rec.novo.codigo})`);
    return {
      ok: true,
      resultado: { registro: anotado.id, card: rec.novo.id, codigo: rec.novo.codigo, url: rec.novo.url, fica, linha: !!feito.linha, religadas: feito.religadas.length, artesSemLinha: feito.linha ? 0 : artes.length, roteiros: feito.roteiros.length, pdfs: feito.pdfs.length, comentou: !!feito.comentario, avisos: rec.avisos },
    };
  }

  return { apagarNoTrello, recriar, recusaDoRecriar, cardParaRecriar, apagados: registro.apagados };
}
