/*
 * As Duplicadas (#65): as linhas da produção da arte com a mesma claquete, praça e versão, no lugar do relatório
 * "PROMO: CLAQUETES DUPLICADAS" do n8n. A fila é uma aba das Pendências (#594; a tela antiga dos Cadastros saiu, #604).
 *
 * Os casos saem só da produção da arte (as Produções do PROMeiro, #355; o Teable de reserva, ARTE_producao lida pelo
 * Postgres como o andamento): as linhas com card_ID que não são de filme e entraram no período (data_entrada), abertas
 * e arquivadas (coluna arquivado). A leitura do Teable fica guardada por alguns minutos (a das Produções do PROMeiro,
 * não). Nada é lido do Trello. O agrupamento é o módulo puro src/modelo/duplicadas.ts. O card que não existe mais no
 * Trello (a marca "fora do Trello" de apagado, #297) não conta.
 *
 * Os casos ignorados na tela antiga (#66) continuam fora: o registro (servidor/registro-das-duplicadas.mjs) guarda a
 * assinatura do grupo (os ids dos cards), e o caso volta sozinho quando entra card novo no grupo.
 *
 * Apagar o card no Trello (`apagarDoCard`, #297), depois do desfazer do apagar da Produção: guarda a cópia no Registro
 * e só então apaga no Trello. Pela lixeira das Duplicadas (#596), a cópia leva o card que fica, as artes do acervo que
 * passaram para ele e o roteiro guardado, que também passa a ele.
 *
 * Recriar (#68), pelo desfazer dos Resolvidos das Pendências (#596) e só fora do modo só olhar: um card novo feito só
 * da cópia e do que o PROMeiro e o Teable sabem (nada lido do Trello), pelo caminho do envio. Desfaz a religação do
 * apagar: anota no registro → cria o card → a linha da produção (como no envio, sem dobrar a que o n8n já tenha criado)
 * → as artes do acervo → o roteiro guardado → o PDF guardado → comenta no card que tinha ficado. A falha desfaz tudo,
 * o card novo incluído. Uma vez só por cópia.
 */
import { codigoDoCard, duplicadasDaProducao, grupoDoCard, linhasDoPeriodo } from '../src/modelo/duplicadas.ts';
import { pracasDaConfiguracao } from '../src/modelo/pracas.ts';

const DIA = 86_400_000;
const DIAS_PADRAO = 90;

/**
 * @param deps.trello o cliente da produção da arte (`temProducao`, `producaoDoPeriodo`; `config` para as praças)
 * @param deps.acervo o acervo de artes (`artesPorRegistro`)
 * @param deps.registro o registro das ações (servidor/registro-das-duplicadas.mjs): os casos ignorados saem da lista
 * @param deps.guardarMs por quanto tempo a leitura da produção vale (5 min)
 * @param deps.soOlhar o modo só olhar (#67): não recria (para comparar com o relatório do n8n nos primeiros dias)
  * @param deps.promeiro o que o PROMeiro guarda do card no SQLite (servidor/app.mjs): doCard(card) → { roteiros,
 *   anexos, producoes }, reapontar(roteiros, card) e devolver(roteiros), os envios dos roteiros guardados; para recriar
 *   (#68), pdfDe(anexos) (o PDF mais recente da lista) e religarPdfs(ids, de, para) (a ligação do PDF com o card)
 */
export function criarDuplicadas({ trello, acervo, registro = null, guardarMs = 5 * 60_000, soOlhar = true, promeiro = null, local = null }) {
  const c = trello?.config ?? {};
  // a aba precisa só da produção da arte
  const ligado = !!(trello?.temProducao && trello.producaoDoPeriodo);
  const pracas = c.pracas ?? pracasDaConfiguracao();

  /* ---------- a produção do período, guardada por alguns minutos (uma leitura por período) ---------- */
  const guardadas = new Map(); // dias → { em, linhas } ou a promessa da leitura em curso
  /** #355: as Produções do PROMeiro respondem quando há alguma (os mesmos critérios); o Teable só de reserva. */
  const doPROMeiro = () => !!local && !local.vazia();
  async function lerProducao(dias) {
    const linhas = doPROMeiro() ? local.doPeriodo(dias) : ((await trello.producaoDoPeriodo(dias)) ?? []);
    return { em: new Date().toISOString(), linhas };
  }
  async function producao(dias) {
    // as Produções do PROMeiro são o SQLite: lidas sempre, para o apagar e a marca "fora do Trello" valerem na hora
    if (doPROMeiro()) return lerProducao(dias);
    const ja = guardadas.get(dias);
    if (ja && (ja.then || Date.now() - Date.parse(ja.em) < guardarMs)) return ja;
    const lendo = lerProducao(dias).then(
      (lido) => (guardadas.set(dias, lido), lido),
      (erro) => (guardadas.delete(dias), Promise.reject(erro)),
    );
    guardadas.set(dias, lendo);
    return lendo;
  }

  /** Os casos do período e as linhas que contam (com card, sem filme, no período), pelo card. */
  async function casosDo(dias) {
    const lido = await producao(dias);
    const desde = Date.now() - dias * DIA;
    // o card que o PROMeiro apagou não conta, mesmo antes de o n8n tirar a linha da produção
    const apagados = registro?.apagados?.() ?? new Set();
    const linhas = apagados.size ? lido.linhas.filter((l) => !apagados.has(l.card)) : lido.linhas;
    const casos = duplicadasDaProducao(linhas, { desde, pracas });
    const porId = new Map(linhasDoPeriodo(linhas, desde).map((l) => [l.card, l]));
    return { casos, porId };
  }

  /** O caso ainda ignorado (a última ação dele é ignorar e não entrou card novo), ou null. */
  const ignoradoAgora = (caso, ignorados) => {
    const ignorado = ignorados.get(caso.id);
    return registro?.continuaIgnorado(ignorado, caso.cards) ? ignorado : null;
  };

  /**
   * Os casos pendentes do período para as Pendências (#594): os não ignorados, cada um com as linhas dos cards, do que
   * entrou primeiro ao mais novo. Não lê o Trello.
   * @returns [{ id, praca, linhas }]
   */
  async function casosPendentes({ dias = DIAS_PADRAO } = {}) {
    if (!ligado) return [];
    const { casos, porId } = await casosDo(dias);
    const ignorados = registro?.ignorados() ?? new Map();
    return casos.filter((k) => !ignoradoAgora(k, ignorados)).map((k) => ({ id: k.id, praca: k.praca, linhas: k.cards.map((id) => porId.get(id)) }));
  }

  const erroDe = (e) => (e instanceof Error ? e.message : String(e));

  /**
   * A cópia do card que sai do Trello (#297): o que o PROMeiro e o Teable têm dele, guardada no Registro antes de mexer
   * em qualquer coisa (é dela que o Recriar faz o card novo). Sem `fica` (o card aberto), nada passa a outro card.
   */
  function copiaDoCard({ card, linha, praca, versao = '', fica = null, registroQueFica = null }) {
    const doPROMeiro = promeiro?.doCard(card) ?? { roteiros: [], anexos: [], producoes: [] };
    return {
      codigo: codigoDoCard(card),
      card,
      url: `https://trello.com/c/${card}`,
      fica,
      claquete: linha.claquete,
      praca,
      versao,
      // a linha da produção da arte inteira, como o Postgres do Teable tem
      producaoDaArte: linha.inteira ?? null,
      registro: linha.registro ?? null,
      registroQueFica,
      // o que o PROMeiro guarda do card no SQLite: os envios dos roteiros, os anexos (o PDF fica guardado, pelo id) e as
      // Produções com a linha do tempo
      ...doPROMeiro,
      feito: { religadas: [], roteiros: [], comentario: null },
    };
  }

  /* ---------- apagar o card no Trello (#297) ---------- */
  /**
   * Apaga um card no Trello depois do desfazer do apagar da Produção (#297). Relê a linha do card no Teable para a
   * cópia (sem ela, a cópia leva o que o PROMeiro sabe: a claquete e a praça); guarda a cópia no Registro e só então
   * apaga no Trello. Não depende do modo só olhar.
   * A lixeira das Duplicadas (#596) diz o card que fica (`fica`, com a linha dele, `registroQueFica`) e as artes do
   * acervo que já passaram para ele (`religadas`): a cópia as guarda, e o roteiro guardado também passa ao card que
   * fica. O Recriar devolve os dois ao card novo.
   * @param o { card, claquete, praca, por: { email, nome }, fica?, registroQueFica?, religadas? }
   * @returns { ok, resultado: { registro, card, codigo } } | { status, erro }
   */
  async function apagarDoCard({ card, claquete, praca = '', por, fica = null, registroQueFica = null, religadas = [] }) {
    if (!registro) return { status: 404, erro: 'O Registro das duplicadas não está configurado.' };
    if (!trello?.ligado || !trello.apagarCard) return { status: 503, erro: 'O Trello não está configurado neste servidor.' };
    if (!card) return { status: 400, erro: 'Falta o card.' };
    if (registro.apagados().has(card)) return { status: 409, erro: 'Este card já foi apagado pelo PROMeiro.' };
    let linha = null;
    try {
      linha = ((await trello.producaoDosCards?.([card])) ?? []).find((l) => l.card === card) ?? null;
    } catch (e) {
      console.warn(`[duplicadas] não reli a linha do card apagado no card aberto: ${erroDe(e)}`);
    }
    const copia = copiaDoCard({ card, linha: linha ?? { claquete }, praca: linha?.praca || praca, fica, registroQueFica });
    copia.feito.religadas = religadas;
    const doGrupo = grupoDoCard({ nome: copia.claquete, praca: copia.praca }, pracas);
    copia.versao = doGrupo.versao ?? '';
    const anotado = registro.anotar({ acao: 'apagar', caso: doGrupo.id, claquete: copia.claquete, praca: copia.praca, cards: fica ? [card, fica] : [card], card, fica, por, copia, estado: 'em-curso' });
    try {
      if (fica && copia.roteiros.length) {
        promeiro.reapontar(copia.roteiros, fica);
        copia.feito.roteiros = copia.roteiros;
      }
      await trello.apagarCard(card);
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
      console.warn(`[duplicadas] ${por.email} não apagou no Trello o card …${copia.codigo} (card aberto): ${copia.erro}`);
      return { status: 502, erro: `Parei ao ${copia.erro}.` };
    }
    registro.concluir(anotado.id, 'feito', copia);
    guardadas.clear();
    console.log(`[duplicadas] ${por.email} apagou no Trello o card …${copia.codigo} de ${copia.claquete} (card aberto)`);
    return { ok: true, resultado: { registro: anotado.id, card, codigo: copia.codigo } };
  }

  /* ---------- recriar o card apagado da cópia (#68) ---------- */
  const recriando = new Set(); // os apagares sendo recriados agora nesta instância

  /** Por que o apagar `id` do registro não se recria agora ({ status, erro }), ou null. */
  function recusaDoRecriar(id) {
    if (!registro?.acao || !promeiro) return { status: 404, erro: 'A aba Duplicadas não está configurada.' };
    if (soOlhar) return { status: 403, erro: 'A aba está no modo só olhar: recriar fica desligado enquanto o PROMeiro é comparado com o relatório do n8n.' };
    if (!trello?.ligado || !trello.recriarCard) return { status: 503, erro: 'O Trello não está configurado neste servidor.' };
    const apagado = registro.acao(id);
    if (!apagado || apagado.acao !== 'apagar' || !apagado.copia) return { status: 404, erro: 'Não há card apagado com este número no Registro.' };
    if (apagado.estado === 'recriado' || registro.recriando(apagado.card) || recriando.has(id)) return { status: 409, erro: 'Este card já foi recriado (ou está sendo recriado agora).' };
    if (apagado.estado !== 'feito') return { status: 409, erro: 'Só o card que o PROMeiro apagou de verdade pode ser recriado.' };
    return null;
  }

  /**
   * Recria o card apagado pelo apagar `id` do registro: um card novo, com outro número e link.
   * @returns { ok, resultado } | { status, erro, naoDesfeito? }
   */
  async function recriar(id, { por }) {
    const recusa = recusaDoRecriar(id);
    if (recusa) return recusa;
    const apagado = registro.acao(id);
    recriando.add(id);
    try {
      return await recriarDoApagado(apagado, por);
    } finally {
      recriando.delete(id);
    }
  }

  async function recriarDoApagado(apagado, por) {
    const copia = apagado.copia;
    const { card: antigo, fica } = copia;
    const linha = copia.producaoDaArte ?? { claquete: copia.claquete, praca: copia.praca };
    const pdf = promeiro.pdfDe?.(copia.anexos ?? []) ?? null;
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
      if (feito.comentario) await tentar('o comentário no card que ficou', () => trello.apagarComentario(feito.comentario));
      if (feito.pdfs.length) await tentar('a ligação do PDF', () => promeiro.religarPdfs(feito.pdfs, feito.card.id, antigo));
      if (feito.roteiros.length) await tentar('o roteiro guardado', () => promeiro.devolver(feito.roteiros));
      if (feito.religadas.length) await tentar(feito.religadas.length === 1 ? 'a arte do acervo' : `as ${feito.religadas.length} artes do acervo`, () => acervo.religar({ de: feito.linha, para: copia.registroQueFica, ids: feito.religadas }));
      if (feito.linhaCriada) await tentar('a linha nova da produção da arte', () => trello.apagarLinhaDaProducao(feito.linha));
      if (feito.card) await tentar(`o card novo …${codigoDoCard(feito.card.id)} no Trello`, () => trello.apagarCard(feito.card.id));
      return nao;
    };
    let passo = '';
    try {
      // 1. o card novo, pelo caminho do envio, só com a cópia (nada lido do Trello)
      passo = 'criar o card no Trello';
      const novo = await trello.recriarCard({ linha, praca: copia.praca, pdf });
      feito.card = { id: novo.id, url: novo.url };
      rec.novo = { id: novo.id, url: novo.url, codigo: codigoDoCard(novo.id) };
      rec.avisos = novo.avisos ?? [];
      // 2. a linha da produção da arte, como no envio (a que o n8n já criou para o card novo vale)
      passo = 'criar a linha da produção da arte';
      const nasceu = (await trello.linhaDoCardRecriado?.(linha, novo.id)) ?? { registro: null, criada: false };
      feito.linha = nasceu.registro;
      feito.linhaCriada = nasceu.criada;
      // 3. as artes do acervo voltam do card que ficou ao card novo (precisa da linha nova)
      passo = 'religar as artes do acervo';
      if (artes.length && feito.linha && copia.registroQueFica && acervo?.religar)
        try {
          feito.religadas = await acervo.religar({ de: copia.registroQueFica, para: feito.linha, ids: artes });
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
      // 6. o comentário no card que tinha ficado (o apagado no card aberto, #297, não deixou nenhum)
      passo = 'comentar no card que ficou';
      if (fica) feito.comentario = await trello.comentar(fica, `Card …${copia.codigo} (${copia.claquete}) recriado por ${por.nome} pelo PROMeiro: o card novo é …${codigoDoCard(novo.id)}.`);
    } catch (e) {
      rec.erro = `${passo}: ${erroDe(e)}`;
      rec.naoDesfeito = await desfazer();
      registro.concluir(anotado.id, 'falhou', rec);
      console.warn(`[duplicadas] ${por.email} não recriou o card …${copia.codigo} de ${copia.claquete}: ${rec.erro}`);
      const nao = rec.naoDesfeito.length ? ` Não consegui desfazer: ${rec.naoDesfeito.join('; ')}.` : ' O que tinha sido feito foi desfeito.';
      return { status: 502, erro: `Parei ao ${rec.erro}. Nada ficou no Trello.${nao}`, naoDesfeito: rec.naoDesfeito };
    }
    registro.concluir(anotado.id, 'feito', rec);
    registro.marcarRecriado(apagado.id);
    guardadas.clear();
    console.log(`[duplicadas] ${por.email} recriou o card …${copia.codigo} de ${copia.claquete} (card novo …${rec.novo.codigo})`);
    return {
      ok: true,
      resultado: { registro: anotado.id, card: rec.novo.id, codigo: rec.novo.codigo, url: rec.novo.url, fica, linha: !!feito.linha, religadas: feito.religadas.length, artesSemLinha: feito.linha ? 0 : artes.length, roteiros: feito.roteiros.length, pdfs: feito.pdfs.length, comentou: !!feito.comentario, avisos: rec.avisos },
    };
  }

  return { ligado, soOlhar, casosPendentes, apagarDoCard, recriar, recusaDoRecriar, acao: (id) => registro?.acao?.(id) ?? null };
}
