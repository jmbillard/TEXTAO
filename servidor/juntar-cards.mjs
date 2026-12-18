/*
 * Juntar cards (#495, ADR 0015 item 8; GLOSSARY "Associar e juntar cards"): quem quer um card só junta o card novo no
 * outro da mesma praça. O de destino fica com o nome e a claquete dele.
 *
 * A junção é uma lista de mudanças no card de destino, a mesma forma do card aberto e do Pedido avulso: as artes do
 * card que sai entram (`arte-incluida`), com o estado e quem fez (`arte-marcada` em nome de quem marcou, ou de quem
 * entregou o card que sai); os designers que faltam entram (`designer-entrou`), com os das artes (`designer-da-arte`); o
 * destino entregue que recebe arte por fazer reabre pela regra do Reabrir (#382, #567: nada é marcado por isso); e a
 * linha do tempo registra (`cards-juntados`). O fogo, o uso de IA, os anexos e as notas das Alterações passam junto. O
 * card que sai é apagado pelo apagar de sempre (`como: 'juntada'`: não conta mais como linha da produção da arte).
 *
 * No Trello, antes do PROMeiro e tudo ou nada (`executar`): os itens no checklist do destino (o checklist que falta é
 * criado uma vez), os membros, o destino reaberto de volta à entrada, e o card que sai ganha o comentário com o link do
 * destino e é arquivado. Cada passo leva o próprio contrário, em dados, guardado na junção a cada passo feito. O card
 * que não está no Trello (sem card, ou fora do Trello) junta só no PROMeiro: nada é comentado nem arquivado.
 *
 * Concorrência: um card que está sendo juntado (como o que sai, ou como o destino) recusa outro juntar e o desfazer até
 * terminar (`ocupadas`), e as leituras do Trello esperam (`emCurso`). Dentro da transação, o plano é refeito: se uma das
 * duas sumiu ou o destino mudou desde o plano, nada se grava e o Trello volta.
 *
 * O desfazer (até DESFAZER_MS, a caixinha de 60 s com a folga da rede) grava as mudanças contrárias com `desfaz`, por
 * `doPROMeiro`, e só se o destino não mudou depois da junção. No Trello, os contrários na ordem inversa; o que o Trello
 * já não tem (404) conta como feito, e o que falhar fica guardado para a próxima tentativa.
 *
 * Na subida (`retomar`), a junção que parou no meio do Trello (o servidor caiu) é desfeita lá.
 */
import { randomUUID } from 'node:crypto';
import { chaveDeArte } from '../src/modelo/diferencas.ts';
import { destinosDoJuntar, mesmaPraca } from '../src/modelo/juntarCards.ts';
import { nomeComparavel } from '../src/modelo/ligarPeloNome.ts';
import { pracaDasListas } from '../src/modelo/pracas.ts';
import { PRAZO_DO_APAGAR_MS } from './apagar-do-card.mjs';
import { passosDoChecklist } from './card-da-producao.mjs';
import { executar, passoDoMembro, reabrir } from './etapa-da-producao.mjs';
import { json, lerCorpo } from './http.mjs';
import { artesFeitas } from './producoes.mjs';

/** Até quando a junção se desfaz: a caixinha (60 s) e a folga da rede. */
export const DESFAZER_MS = PRAZO_DO_APAGAR_MS + 5_000;
/** Os caminhos da rota. */
export const CAMINHOS = ['/api/producoes/juntar', '/api/producoes/juntar/desfazer'];

const NAO_ESTA = { status: 404, corpo: { erro: 'Esse card não está mais na tela.' } };
const OCUPADA = { status: 409, corpo: { erro: 'Um destes cards está sendo juntado agora. Tente de novo daqui a pouco.' } };
const motivo = (e) => (e instanceof Error ? e.message : String(e));
const semTrello = (t) => !t?.config?.chave || !t?.config?.token || !t.arquivarCard;
/** O card que o Trello tem: com card e não fora do Trello. */
const noTrello = (p) => !!p.cardId && !p.foraDoTrello;
const lerJson = (texto, padrao) => {
  try {
    return texto ? JSON.parse(texto) : padrao;
  } catch {
    return padrao;
  }
};

/** O contrário de cada mudança do destino, para o desfazer. */
const CONTRARIO = {
  'arte-incluida': (m) => ({ tipo: 'arte-apagada', antes: m.depois }),
  'arte-marcada': (m) => ({ tipo: 'arte-desmarcada', antes: m.depois }),
  'designer-entrou': (m) => ({ tipo: 'designer-saiu', antes: m.depois }),
  'designer-da-arte': (m) => ({ tipo: 'designer-da-arte', campo: m.campo, antes: m.depois, depois: null }),
  etapa: (m) => ({ tipo: 'etapa', antes: m.depois, depois: m.antes }),
};

/**
 * @param deps.db o SQLite do PROMeiro (a tabela `juntadas` é criada aqui)
 * @param deps.producoes o módulo das Produções
 * @param deps.anexos os anexos do card (`doCard`, `umDoCard`, `passarParaAProducao`, `noTrello`)
 * @param deps.notas as notas das Alterações (`passar`, `voltar`)
 * @param deps.trello () => o Trello de agora
 * @param deps.pracas () => as praças da Configuração
 * @param deps.designers () => os designers ativos do cadastro: [{ nome, membro }]
 * @param deps.depois async (id) => o que muda depois no destino (as etiquetas automáticas)
 * @param deps.tela o que a rota lê da tela: { pode(eu), recusaNaPraca(eu, id), porDe(eu), leitura: async () =>
 *   { atracaoDaClaquete, keysDe }, apelidoDe(id), claqueteDe(id), umCard(card), cards(cards) }
 * @returns { juntar, desfazer, mudouDesde, voltou, emCurso, retomar, rota, caminhos }
 */
export function criarJuntarCards({ db, producoes, anexos, notas, trello, pracas, designers = () => [], depois = async () => {}, tela = null, relogio = () => new Date() }) {
  db.exec(`CREATE TABLE IF NOT EXISTS juntadas (
    id TEXT PRIMARY KEY,
    sai TEXT NOT NULL,
    fica TEXT NOT NULL,
    em TEXT NOT NULL,
    quem_email TEXT NOT NULL,
    quem_nome TEXT NOT NULL,
    estado TEXT NOT NULL,
    plano TEXT NOT NULL,
    voltas TEXT NOT NULL DEFAULT '[]',
    promeiro TEXT,
    desfeita_em TEXT
  )`);
  db.exec('CREATE INDEX IF NOT EXISTS juntadas_sai ON juntadas (sai, em)');
  const q = {
    criar: db.prepare("INSERT INTO juntadas (id, sai, fica, em, quem_email, quem_nome, estado, plano) VALUES (?, ?, ?, ?, ?, ?, 'juntando', ?)"),
    voltas: db.prepare('UPDATE juntadas SET voltas = ? WHERE id = ?'),
    estado: db.prepare('UPDATE juntadas SET estado = ? WHERE id = ?'),
    feita: db.prepare("UPDATE juntadas SET estado = 'feita', em = ?, promeiro = ? WHERE id = ?"),
    desfeita: db.prepare("UPDATE juntadas SET estado = 'desfeita', desfeita_em = ? WHERE id = ?"),
    ultimaDe: db.prepare('SELECT * FROM juntadas WHERE sai = ? ORDER BY em DESC LIMIT 1'),
    juntando: db.prepare("SELECT * FROM juntadas WHERE estado = 'juntando'"),
  };
  const ocupadas = new Set();
  const emAndamento = new Map();
  const membroDe = (nome) => designers().find((d) => nomeComparavel(d.nome) === nomeComparavel(nome)) ?? null;
  const agora = () => relogio().toISOString();

  /**
   * O que juntar `sai` em `fica` muda no destino, sem gravar nada.
   * @returns { sai, fica, mudancas, designersNovos, reabre, artes: [chaves], marcas: { fogo, ia } }
   */
  function plano(sai, fica, por) {
    const jaTem = new Set(fica.artes.map(chaveDeArte));
    const marcadas = new Set(sai.artesMarcadas.map(chaveDeArte));
    const artes = artesFeitas(sai).flatMap((a) => a.itens.filter((i) => !jaTem.has(chaveDeArte(i))).map((item) => ({ item, feita: a.feita || marcadas.has(chaveDeArte(item)) })));
    // quem fez: quem marcou no card que sai; a feita sem marca (o card entregue, #382) é de quem entregou
    const quemMarcou = producoes.quemMarcou(sai.id);
    const u = sai.etapa === 'entregue' ? producoes.ultimaMudanca(sai.id) : null;
    const entregou = u?.depois === 'entregue' && u.quem ? { email: u.quem, nome: u.quemNome ?? u.quem } : null;
    const designersNovos = sai.designers.filter((n) => !fica.designers.some((x) => nomeComparavel(x) === nomeComparavel(n)));
    const dasArtes = producoes.designersDasArtes(sai.id);
    const chaves = artes.map((a) => chaveDeArte(a.item));
    const reabre = fica.etapa === 'entregue' && artes.some((a) => !a.feita);
    const mudancas = [
      ...artes.flatMap(({ item, feita }) => [{ tipo: 'arte-incluida', antes: null, depois: item }, ...(feita ? [{ tipo: 'arte-marcada', antes: null, depois: item, por: quemMarcou.get(chaveDeArte(item)) ?? entregou ?? por }] : [])]),
      ...designersNovos.map((nome) => ({ tipo: 'designer-entrou', antes: null, depois: nome })),
      ...artes.flatMap(({ item }) => (dasArtes[chaveDeArte(item)] ?? []).map((nome) => ({ tipo: 'designer-da-arte', campo: item, antes: null, depois: nome }))),
      ...(reabre ? [reabrir(fica, { trello: null, pracas: [] }).mudanca] : []),
      { tipo: 'cards-juntados', campo: 'recebeu', antes: null, depois: sai.claquete },
    ];
    const deSai = producoes.marcasDasArtes(sai.id);
    const deFica = producoes.marcasDasArtes(fica.id);
    const marcas = Object.fromEntries(['fogo', 'ia'].map((m) => [m, Object.fromEntries(Object.entries(deSai[m]).filter(([k]) => chaves.includes(k) && !(k in deFica[m])))]));
    return { sai, fica, mudancas, designersNovos, reabre, artes: chaves, marcas };
  }
  /** O que o plano muda, para conferir dentro da transação que o destino não mudou. */
  const assinatura = (p) => JSON.stringify([p.mudancas, p.marcas, p.fica.etapa, p.fica.designers]);

  /** Os passos no Trello, cada um com o contrário em dados (`volta()`). */
  async function passosNoTrello(p, t, por) {
    const { sai, fica } = p;
    const passos = [];
    if (noTrello(fica)) {
      passos.push(...passosDoChecklist(fica, p.mudancas, await t.itensDoCard(fica.cardId), t));
      for (const nome of p.designersNovos) {
        const membro = membroDe(nome).membro;
        passos.push({ ...passoDoMembro(fica, true, membro, t), volta: () => [{ tipo: 'membro-saiu', card: fica.cardId, membro }] });
      }
      if (p.reabre) {
        const r = reabrir(fica, { trello: t, pracas: pracas() });
        const saida = pracaDasListas(fica, pracas())?.saida ?? '';
        passos.push(r.passo.erro ? r.passo : { ...r.passo, volta: () => (saida ? [{ tipo: 'card-movido', card: fica.cardId, lista: saida }] : []) });
      }
    }
    if (noTrello(sai)) {
      const destino = noTrello(fica) ? `https://trello.com/c/${fica.cardId}` : 'só no PROMeiro, sem card no Trello';
      let acao = null;
      passos.push({
        nome: 'comentario',
        fazer: async () => void (acao = await t.comentar(sai.cardId, `${por.nome} juntou este card a ${fica.claquete} pelo PROMeiro (${destino}). As artes estão lá agora.`)),
        desfazer: () => (acao ? t.apagarComentario(acao) : Promise.resolve()),
        volta: () => (acao ? [{ tipo: 'comentario-apagado', acao }] : []),
      });
      passos.push({ nome: 'card-arquivado', fazer: () => t.arquivarCard(sai.cardId, true), desfazer: () => t.arquivarCard(sai.cardId, false), volta: () => [{ tipo: 'card-arquivado', card: sai.cardId, arquivar: false }] });
    }
    return passos;
  }

  /** Faz um contrário guardado no Trello; o que o Trello já não tem (404) conta como feito. */
  async function aplicar(t, v) {
    const feitos = {
      'item-apagado': () => t.apagarItemDoCard(v.lista, v.item),
      'checklist-apagado': () => t.apagarChecklist(v.lista),
      'item-marcado': () => t.marcarItemDoCard(v.card, v.item, v.feito),
      'membro-saiu': () => t.sairDoCard(v.card, v.membro),
      'card-movido': () => t.moverCardEmSegundo(v.card, v.lista),
      'comentario-apagado': () => t.apagarComentario(v.acao),
      'card-arquivado': () => t.arquivarCard(v.card, v.arquivar),
    };
    try {
      await feitos[v.tipo]();
    } catch (e) {
      if (!/^Trello respondeu 404 /.test(motivo(e))) throw e;
    }
  }

  /** Os contrários guardados da junção `id`, na ordem inversa; o que falhou (e o resto) fica guardado. @returns '' ou o erro */
  async function voltarNoTrello(id, voltas, t) {
    const faltam = [...voltas];
    while (faltam.length) {
      try {
        await aplicar(t, faltam[faltam.length - 1]);
      } catch (e) {
        q.voltas.run(JSON.stringify(faltam), id);
        return motivo(e);
      }
      faltam.pop();
      q.voltas.run(JSON.stringify(faltam), id);
    }
    return '';
  }

  /** Ocupa os cards durante `f` (as leituras do Trello esperam por `emCurso`), ou recusa quando um já está ocupado. */
  async function ocupando(ids, f) {
    if (ids.some((x) => ocupadas.has(x))) return OCUPADA;
    for (const x of ids) ocupadas.add(x);
    const feito = f();
    for (const x of ids) emAndamento.set(x, feito);
    try {
      return await feito;
    } finally {
      for (const x of ids) {
        ocupadas.delete(x);
        if (emAndamento.get(x) === feito) emAndamento.delete(x);
      }
    }
  }

  /**
   * Junta `producao` (o card que sai) em `destino`. Quem chama confere a permissão.
   * @param por { email, nome } de quem junta
   * @returns { status, corpo: { feito, producao, destino (o id), em } | { erro } }
   */
  function juntar({ producao, destino }, { por }) {
    if (!producao || !destino) return Promise.resolve({ status: 400, corpo: { erro: 'Falta o card que sai e o de destino.' } });
    if (producao === destino) return Promise.resolve({ status: 400, corpo: { erro: 'Escolha outro card: um card não se junta nele mesmo.' } });
    return ocupando([producao, destino], () => juntarJa(producao, destino, por));
  }

  async function juntarJa(producao, destino, por) {
    const sai = producoes.uma(producao);
    const fica = producoes.uma(destino);
    if (!sai || !fica || sai.arquivada || fica.arquivada) return NAO_ESTA;
    if (!mesmaPraca(sai, fica)) return { status: 400, corpo: { erro: `Só se junta na mesma praça: ${sai.claquete} é do ${sai.praca} e ${fica.claquete}, do ${fica.praca}.` } };
    const p = plano(sai, fica, por);
    // o designer que entra no card do Trello precisa do membro (a mesma regra do card aberto)
    if (noTrello(fica)) {
      const semMembro = p.designersNovos.find((n) => !membroDe(n)?.membro);
      if (semMembro) return { status: 403, corpo: { erro: `O cadastro de ${semMembro} não tem o id do membro no Trello, e ${fica.claquete} tem card. Peça a um administrador do PROMeiro para completar o cadastro (Configuração · Pessoas).` } };
    }
    const t = trello();
    const comTrello = noTrello(sai) || noTrello(fica);
    if (comTrello && semTrello(t)) return { status: 503, corpo: { erro: 'O Trello não está configurado: nada mudou.' } };
    const id = randomUUID();
    q.criar.run(id, sai.id, fica.id, agora(), por.email, por.nome, JSON.stringify({ mudancas: p.mudancas, marcas: p.marcas, artes: p.artes, sai: sai.claquete, fica: fica.claquete }));
    const voltas = [];
    if (comTrello) {
      try {
        const passos = (await passosNoTrello(p, t, por)).map((x) =>
          x.erro
            ? x
            : {
                ...x,
                fazer: async () => {
                  if ((await x.fazer()) === false) return false;
                  voltas.push(...(x.volta?.() ?? []));
                  q.voltas.run(JSON.stringify(voltas), id);
                },
              },
        );
        const r = await executar(sai, passos);
        if (r.erro) {
          q.estado.run('falhou', id);
          return { status: 502, corpo: { erro: r.erro } };
        }
      } catch (e) {
        q.estado.run('falhou', id);
        return { status: 502, corpo: { erro: `O Trello recusou: ${motivo(e)}. Nada mudou.` } };
      }
    }
    try {
      gravar(id, p, por);
    } catch (e) {
      // nada foi gravado no PROMeiro: o Trello volta
      const naoVoltou = comTrello ? await voltarNoTrello(id, voltas, t) : '';
      q.estado.run('falhou', id);
      if (e?.recusa) return e.recusa;
      console.warn(`[juntar] não gravei a junção de ${sai.claquete} em ${fica.claquete}: ${motivo(e)}`);
      return { status: 500, corpo: { erro: `Não deu para juntar: ${motivo(e)}.${naoVoltou ? ' Não deu para desfazer tudo no Trello: confira o card.' : ' Nada mudou.'}` } };
    }
    console.log(`[juntar] ${por.email} juntou ${sai.claquete} em ${fica.claquete} (${p.artes.length} arte(s))`);
    await depois(fica.id);
    return { status: 200, corpo: { feito: true, producao: sai.id, destino: fica.id, em: q.ultimaDe.get(sai.id).em } };
  }

  const recusa = (erro) => Object.assign(new Error(erro), { recusa: { status: 409, corpo: { erro } } });

  /** O PROMeiro, numa transação: o plano refeito confere que nada mudou; depois as mudanças, as marcas, os anexos, as
      notas e o card que sai apagado. */
  function gravar(id, antes, por) {
    db.exec('BEGIN');
    try {
      const sai = producoes.uma(antes.sai.id);
      const fica = producoes.uma(antes.fica.id);
      if (!sai || !fica || sai.arquivada || fica.arquivada) throw recusa('Um dos cards saiu da tela enquanto juntava: nada mudou.');
      const p = plano(sai, fica, por);
      if (assinatura(p) !== assinatura(antes)) throw recusa(`${fica.claquete} mudou enquanto juntava: nada mudou. Tente de novo.`);
      const doDestino = producoes.doPROMeiro(fica.id, p.mudancas, por);
      const agoraEm = producoes.marcasDasArtes(fica.id);
      for (const m of ['fogo', 'ia']) if (Object.keys(p.marcas[m]).length) producoes.gravarMarcasDasArtes(fica.id, m, { ...agoraEm[m], ...p.marcas[m] });
      const passaram = anexos.doCard(sai.id).filter((a) => anexos.passarParaAProducao(a.id, sai.id, fica.id, noTrello(fica) ? fica.cardId : null));
      const espelhos = passaram.map((a) => ({ id: a.id, trello: anexos.umDoCard(a.id)?.trello ?? null }));
      // o espelho no Trello fica no card arquivado: no destino, o anexo está só no PROMeiro
      for (const a of espelhos) if (a.trello) anexos.noTrello(a.id, { trello: null });
      const dasNotas = notas.passar(sai.id, fica.id, p.mudancas.filter((m) => m.tipo === 'arte-incluida').map((m) => m.depois));
      const deSai = producoes.doPROMeiro(sai.id, [{ tipo: 'cards-juntados', campo: 'saiu', antes: null, depois: fica.claquete }], por);
      producoes.apagar(sai.id, { quem: por, como: 'juntada' });
      q.feita.run(doDestino.em, JSON.stringify({ desfaz: doDestino.ids.at(-1), desfazSai: deSai.ids[0], marcas: p.marcas, anexos: espelhos, notas: dasNotas }), id);
      db.exec('COMMIT');
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
  }

  /** A junção do card `sai` que ainda se desfaz, ou o porquê de não. @returns { j } | { recusa } */
  function aDesfazer(sai, marca = null) {
    const l = sai ? q.ultimaDe.get(sai) : null;
    if (!l || (marca && l.em !== marca)) return { recusa: { status: 404, corpo: { erro: 'Esse card não foi juntado a outro.' } } };
    if (l.estado === 'desfeita') return { recusa: { status: 409, corpo: { erro: 'A junção já foi desfeita.' } } };
    if (l.estado !== 'feita') return { recusa: { status: 404, corpo: { erro: 'Esse card não foi juntado a outro.' } } };
    if (relogio().getTime() - Date.parse(l.em) > DESFAZER_MS) return { recusa: { status: 409, corpo: { erro: 'Já passou o tempo de desfazer a junção.' } } };
    const fica = producoes.uma(l.fica);
    if (!fica || fica.arquivada) return { recusa: { status: 409, corpo: { erro: 'O card que ficou não está mais na tela: a junção não se desfaz.' } } };
    if (producoes.mudouDepois(l.fica, l.em)) return { recusa: { status: 409, corpo: { erro: `${fica.claquete} mudou depois da junção: não dá mais para desfazer.` } } };
    return { j: { ...l, plano: lerJson(l.plano, {}), voltas: lerJson(l.voltas, []), promeiro: lerJson(l.promeiro, {}), fica } };
  }

  /**
   * O desfazer: o Trello volta (os contrários guardados, na ordem inversa) e, só então, o PROMeiro, com as mudanças
   * contrárias marcadas com `desfaz`.
   * @returns { status, corpo: { feito, producao, destino } | { erro } }
   */
  function desfazer({ producao }, { por }) {
    const sai = typeof producao === 'string' ? producao : '';
    const l = sai ? q.ultimaDe.get(sai) : null;
    if (!l) return Promise.resolve({ status: 404, corpo: { erro: 'Esse card não foi juntado a outro.' } });
    return ocupando([sai, l.fica], async () => {
      const { j, recusa: r } = aDesfazer(sai);
      if (r) return r;
      if (j.voltas.length) {
        const t = trello();
        if (semTrello(t)) return { status: 503, corpo: { erro: 'O Trello não está configurado: nada mudou.' } };
        const erro = await voltarNoTrello(j.id, j.voltas, t);
        if (erro) return { status: 502, corpo: { erro: `Não deu para desfazer tudo no Trello (${erro}). O PROMeiro continua com a junção: tente de novo.` } };
      }
      db.exec('BEGIN');
      try {
        const contrarias = [...j.plano.mudancas].reverse().map((m) => CONTRARIO[m.tipo]?.(m) ?? { tipo: 'cards-juntados', campo: 'desfeita', antes: null, depois: j.plano.sai });
        producoes.doPROMeiro(j.fica.id, contrarias, por, { desfaz: j.promeiro.desfaz });
        const agoraEm = producoes.marcasDasArtes(j.fica.id);
        for (const m of ['fogo', 'ia']) {
          const vieram = Object.entries(j.promeiro.marcas?.[m] ?? {});
          if (vieram.length) producoes.gravarMarcasDasArtes(j.fica.id, m, Object.fromEntries(Object.entries(agoraEm[m]).filter(([k, v]) => !vieram.some(([kk, vv]) => kk === k && vv === v))));
        }
        const p = producoes.uma(sai);
        for (const a of j.promeiro.anexos ?? []) {
          anexos.passarParaAProducao(a.id, j.fica.id, sai, p.cardId);
          if (a.trello) anexos.noTrello(a.id, { trello: a.trello });
        }
        notas.voltar(j.promeiro.notas ?? [], sai);
        producoes.doPROMeiro(sai, [{ tipo: 'cards-juntados', campo: 'desfeita', antes: null, depois: j.plano.fica }], por, { desfaz: j.promeiro.desfazSai });
        producoes.devolver(sai);
        q.desfeita.run(agora(), j.id);
        db.exec('COMMIT');
      } catch (e) {
        db.exec('ROLLBACK');
        console.warn(`[juntar] o desfazer de ${j.plano.sai} não foi gravado: ${motivo(e)}`);
        return { status: 500, corpo: { erro: `O Trello voltou, mas o PROMeiro não: ${motivo(e)}.` } };
      }
      console.log(`[juntar] ${por.email} desfez a junção de ${j.plano.sai} em ${j.plano.fica}`);
      await depois(j.fica.id);
      return { status: 200, corpo: { feito: true, producao: sai, destino: j.fica.id } };
    });
  }

  /** Por que o desfazer da junção de `sai` (a hora dela, `marca`) não vale mais, ou null (os Resolvidos das Pendências). */
  const mudouDesde = (sai, marca) => aDesfazer(sai, marca).recusa?.corpo.erro ?? null;
  /** A junção de `sai` (a hora dela, `marca`) já foi desfeita. */
  const voltou = (sai, marca) => {
    const l = q.ultimaDe.get(sai);
    return !l || l.em !== marca || l.estado === 'desfeita';
  };
  /** A junção em andamento do card `id` (ou de qualquer card, sem ele), para as leituras do Trello esperarem. */
  const emCurso = (id = null) => (id ? emAndamento.get(id) : emAndamento.size ? Promise.all(emAndamento.values()) : undefined)?.catch(() => {});

  /** Na subida: a junção que parou no meio do Trello volta lá (o PROMeiro não chegou a gravar). */
  async function retomar() {
    const paradas = q.juntando.all();
    if (!paradas.length) return;
    const t = trello();
    for (const l of paradas) {
      const voltas = lerJson(l.voltas, []);
      const erro = voltas.length && !semTrello(t) ? await voltarNoTrello(l.id, voltas, t) : voltas.length ? 'o Trello não está configurado' : '';
      q.estado.run('falhou', l.id);
      console.warn(`[juntar] a junção de ${l.sai} em ${l.fica} parou no meio${erro ? ` e não voltou no Trello: ${erro}` : ': o Trello voltou'}`);
    }
  }

  /** A rota: GET ?producao&busca? os destinos; POST { producao, destino } junta; …/desfazer { producao } volta. */
  async function rota(req, res, eu, caminho) {
    if (!tela.pode(eu)) return json(res, 403, { erro: 'Quem não tem a permissão de atribuir arte não junta cards.' });
    const { atracaoDaClaquete, keysDe } = await tela.leitura();
    if (req.method === 'GET' && caminho === CAMINHOS[0]) {
      const busca = new URL(req.url, 'http://x').searchParams;
      const sai = producoes.umaNaTela((busca.get('producao') ?? '').trim().slice(0, 100), atracaoDaClaquete);
      if (!sai) return json(res, 404, NAO_ESTA.corpo);
      const termo = (busca.get('busca') ?? '').trim().slice(0, 120);
      const hoje = relogio().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
      const desde = new Date(relogio().getTime() - 90 * 86_400_000).toISOString();
      const lista = termo ? producoes.naBusca(termo, { porPagina: 500, atracaoDaClaquete, apelidoDe: tela.apelidoDe, keysDe }).cards : producoes.paraOPedido(desde, hoje, atracaoDaClaquete);
      const daClaquete = (c) => ({ ...c, claqueteId: tela.claqueteDe(c.id), apelido: tela.apelidoDe(c.id) });
      const { sugeridos, outros } = destinosDoJuntar(daClaquete(sai), lista.map(daClaquete), pracas());
      const limpo = (c) => {
        const { claqueteId: _, apelido: __, ...card } = c;
        return card;
      };
      return json(res, 200, { sugeridos: tela.cards(sugeridos.map(limpo)), outros: tela.cards(outros.map(limpo)) });
    }
    if (req.method !== 'POST') return json(res, 405, { erro: 'Método não permitido.' });
    const corpo = (await lerCorpo(req, 4096, 'Pedido')) ?? {};
    const id = typeof corpo.producao === 'string' ? corpo.producao.trim().slice(0, 100) : '';
    const juntando = caminho === CAMINHOS[0];
    const destino = juntando ? (typeof corpo.destino === 'string' ? corpo.destino.trim().slice(0, 100) : '') : (q.ultimaDe.get(id)?.fica ?? '');
    // a praça dos dois cards; no desfazer, o destino é o da junção guardada (não o que vem do pedido)
    for (const x of [id, destino].filter(Boolean)) {
      const naPraca = tela.recusaNaPraca(eu, x);
      if (naPraca) return json(res, 403, { erro: naPraca });
    }
    const r = juntando ? await juntar({ producao: id, destino }, { por: tela.porDe(eu) }) : await desfazer({ producao: id }, { por: tela.porDe(eu) });
    if (r.status !== 200) return json(res, r.status, r.corpo);
    return json(res, 200, { ...r.corpo, destino: tela.umCard(producoes.umaNaTela(r.corpo.destino, atracaoDaClaquete)) });
  }

  return { juntar, desfazer, mudouDesde, voltou, emCurso, retomar, rota, caminhos: CAMINHOS };
}
