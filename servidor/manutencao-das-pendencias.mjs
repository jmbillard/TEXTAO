/*
 * A aba Manutenção das Pendências (#602), lida do SQLite do PROMeiro (src/modelo/avisosDaManutencao.ts):
 *   - a Produção cujo card saiu do Trello (a marca "fora do Trello" de apagado ou de movido, #297, #324), não apagada nem
 *     arquivada, da janela das Pendências; "Manter sem card" guarda a marca nova em `pendencias_sem_card`, presa à saída
 *     de agora (o card que volta e sai de novo avisa de novo); "Apagar a Produção" apaga só no PROMeiro: a linha fica no
 *     Teable, com as artes do acervo, e o card não é tocado (o que voltou ao Trello é recusado);
 *   - o apagar que parou no meio (servidor/apagar-do-card.mjs: o Teable ou o Trello falhou), com o "Tentar de novo" e o
 *     "Deixar no Teable";
 *   - a junção de cards que não valeu (ou foi desfeita) e deixou no Trello o que ele não aceita voltar (#608,
 *     servidor/juntar-cards.mjs), com o "Tentar de novo" e o "Deixar assim".
 * Cada aviso diz o caso de Duplicadas ligado a ele (o "Também": um card do caso é o da Produção, pelo id, pelo card ou
 * pela linha do Teable) e, na Produção fora do Trello, o card que a pessoa apagou hoje nas Duplicadas deixando este.
 * Nada aqui escreve no Teable nem no Trello: o que vai lá é do apagar.
 *
 * O módulo segue o contrato das listas das Pendências: { ler, tipos, acoes }. Cada ação devolve { status, corpo, passo? }
 * e quem guarda o passo é servidor/pendencias.mjs (o `junto` grava na mesma transação do passo).
 */
import { codigoDoCard } from '../src/modelo/duplicadas.ts';
import { ESPERA_DO_TRELLO_MS } from './apagar-do-card.mjs';
import { diaDe } from './passos-das-pendencias.mjs';
import { artesDoChecklist } from './producoes.mjs';

const MANTER_SEM_CARD = 'manter-sem-card';
const DEIXAR_NO_TEABLE = 'deixar-no-teable';
const TENTAR_DE_NOVO = 'tentar-de-novo';
const DEIXAR_O_TRELLO = 'deixar-o-trello';
const APAGAR_FORA_DO_TRELLO = 'apagar-fora-do-trello';

/** O id da Produção que veio no pedido ('' sem ele). */
export const idDe = (producao) => (typeof producao === 'string' ? producao.trim().slice(0, 100) : '');

/**
 * @param deps.db o SQLite do PROMeiro
 * @param deps.producoes o módulo das Produções (`uma`, `dasVarias`, `saidaDoTrello`, `apagadasDesde`)
 * @param deps.apagarDoCard o apagar da Produção (servidor/apagar-do-card.mjs)
 * @param deps.juntarCards o juntar cards (`avisos`, `tentarDeNovo`, `deixarAssim`, `deixado`, `voltarAAvisar`)
 * @param deps.porDe (eu) => { email, nome }: quem fez
 * @param deps.relogio () => o instante de agora
 * @returns { ler, tipos, acoes, apagar }: `ler({ quem, casos, desde })` os avisos; `tipos` os passos dos Resolvidos;
 *   `acoes` as rotas POST (caminho → (corpo, eu) => { status, corpo, passo? }); `apagar` o Apagar da Produção fora do
 *   Trello (a lixeira das Pendências com `lista: 'manutencao'`)
 */
export function criarManutencao({ db, producoes, apagarDoCard, juntarCards, porDe, relogio }) {
  db.exec(`CREATE TABLE IF NOT EXISTS pendencias_sem_card (
    producao TEXT PRIMARY KEY,
    fora_em TEXT NOT NULL,
    em TEXT NOT NULL,
    por TEXT NOT NULL
  )`);
  const q = {
    foras: db.prepare(
      `SELECT p.id, s.fora_em AS mantida FROM producoes p LEFT JOIN pendencias_sem_card s ON s.producao = p.id
       WHERE p.fora_do_trello IS NOT NULL AND p.apagada IS NULL AND p.arquivada = 0 AND COALESCE(p.entrada_em, p.criada_em) >= ?`,
    ),
    marca: db.prepare('SELECT * FROM pendencias_sem_card WHERE producao = ?'),
    manter: db.prepare('INSERT INTO pendencias_sem_card (producao, fora_em, em, por) VALUES (?, ?, ?, ?) ON CONFLICT (producao) DO UPDATE SET fora_em = excluded.fora_em, em = excluded.em, por = excluded.por'),
    tirar: db.prepare('DELETE FROM pendencias_sem_card WHERE producao = ? AND em = ?'),
  };
  /** a saída do Trello que avisa: a de apagado ou de movido (o arquivado é o caminho normal) */
  const saidaQueAvisa = (id) => {
    const f = producoes.saidaDoTrello(id);
    return f?.como === 'apagado' || f?.como === 'movido' ? f : null;
  };

  /** O caso de Duplicadas em que está a Produção (pelo id, pelo card ou pela linha do Teable): o "Também". */
  function tambemDa(p, casos) {
    const daProducao = (l) => l.producao === p.id || (!!p.cardId && l.card === p.cardId) || (!!p.teableRegistro && l.registro === p.teableRegistro);
    const k = casos.find((c) => c.linhas.some(daProducao));
    return k ? { caso: k.id, codigos: k.linhas.filter((l) => !daProducao(l)).map((l) => codigoDoCard(l.card)) } : null;
  }

  /** As apagadas hoje pela pessoa que deixaram uma Produção (a `fica` do apagar): a que ficou → o código do card apagado. */
  function apagadasHoje(quem) {
    const hoje = diaDe(relogio());
    const daPessoa = producoes.apagadasDesde(hoje.desde).filter(({ apagada: a }) => a.fica && a.por?.email === quem && hoje.tem(a.em));
    return new Map(daPessoa.map((x) => [x.apagada.fica, x.cardId ? codigoDoCard(x.cardId) : '']));
  }

  /**
   * Os avisos da Manutenção.
   * @param o.quem o e-mail de quem lê (o "você apagou hoje"); sem ele, nenhum
   * @param o.casos os casos pendentes das Duplicadas ([{ id, linhas }])
   * @param o.desde o começo da janela das Pendências (ISO)
   */
  function ler({ quem = null, casos = [], desde }) {
    const foras = q.foras.all(desde).flatMap((l) => {
      const saida = saidaQueAvisa(l.id);
      return saida && l.mantida !== saida.em ? [{ id: l.id, saida }] : [];
    });
    const paradas = apagarDoCard.paradas();
    const juncoes = juntarCards.avisos();
    const daProducao = producoes.dasVarias([...foras.map((f) => f.id), ...paradas.map((x) => x.id), ...juncoes.flatMap((x) => [x.producao, x.outra])]);
    const hoje = quem ? apagadasHoje(quem) : new Map();
    const base = (p, tipo, em) => ({ id: `${tipo}:${p.id}`, producao: p.id, titulo: p.claquete, praca: p.praca ?? '', codigo: p.cardId ? codigoDoCard(p.cardId) : '', em: em ?? null, url: null, tambem: tambemDa(p, casos) });
    const avisos = [];
    for (const { id, saida } of foras) {
      const p = daProducao.get(id);
      if (!p) continue;
      const artes = artesDoChecklist({ artes: p.artes, artesMarcadas: p.artesMarcadas, etapa: p.etapa });
      avisos.push({
        ...base(p, 'fora', saida.em),
        tipo: 'fora',
        como: saida.como,
        url: saida.como === 'movido' && p.cardId ? `https://trello.com/c/${encodeURIComponent(p.cardId)}` : null,
        artes: { entregues: artes.filter((a) => a.marcada).length, total: artes.length },
        apagadaHoje: hoje.get(id) ?? null,
      });
    }
    for (const { id, apagada, falhou } of paradas) {
      const p = daProducao.get(id);
      if (p) avisos.push({ ...base(p, 'apagar', apagada.em), tipo: 'apagar', por: apagada.por?.nome || apagada.por?.email || '', ...falhou, erro: apagada.erro ?? null });
    }
    for (const j of juncoes) {
      const [p, outra] = [daProducao.get(j.producao), daProducao.get(j.outra)];
      if (p) avisos.push({ ...base(p, 'juntar', j.em), tipo: 'juntar', url: p.cardId ? `https://trello.com/c/${encodeURIComponent(p.cardId)}` : null, outro: { titulo: outra?.claquete ?? '', codigo: outra?.cardId ? codigoDoCard(outra.cardId) : '' }, desfeita: j.desfeita, erro: j.erro });
    }
    return avisos;
  }

  const contexto = (p) => ({ claquete: p.claquete, card: p.cardId ? codigoDoCard(p.cardId) : '' });
  const apagadaDe = (alvo) => producoes.uma(alvo)?.apagada ?? null;

  const tipos = {
    [MANTER_SEM_CARD]: {
      rotulo: ({ contexto: c }) => `${c.claquete}: fica sem card${c.card ? ` (o card ${c.card} saiu do Trello)` : ''}`,
      verbo: () => 'Voltar a avisar',
      voltou: ({ alvo, marca }) => q.marca.get(alvo)?.em !== marca,
      conferir: () => null,
      desfazer: ({ alvo }) => (q.tirar.run(alvo, q.marca.get(alvo)?.em ?? '').changes ? {} : { erro: 'A Produção já voltou a avisar.' }),
    },
    [DEIXAR_NO_TEABLE]: {
      rotulo: ({ contexto: c }) => `${c.claquete}: a linha fica no banco de dados`,
      verbo: () => 'Voltar a avisar',
      voltou: ({ alvo, marca }) => apagadaDe(alvo)?.em !== marca || apagadaDe(alvo)?.teable !== 'deixada',
      conferir: () => null,
      desfazer: ({ alvo }) => apagarDoCard.voltarAAvisar(alvo),
    },
    [DEIXAR_O_TRELLO]: {
      rotulo: ({ contexto: c }) => `${c.claquete}: o Trello fica como está`,
      verbo: () => 'Voltar a avisar',
      voltou: ({ contexto: c, marca }) => juntarCards.deixado(c.juntada) !== marca,
      conferir: () => null,
      desfazer: ({ contexto: c }) => juntarCards.voltarAAvisar(c.juntada),
    },
    // o que faltava do apagar foi feito: sem desfazer
    [TENTAR_DE_NOVO]: {
      rotulo: ({ contexto: c }) => `${c.claquete}: o apagar terminou`,
      verbo: () => '',
      voltou: ({ alvo, marca }) => apagadaDe(alvo)?.em !== marca,
      conferir: () => 'O que faltava do apagar foi feito: não se desfaz por aqui.',
    },
    // a Produção apagada só no PROMeiro: o desfazer a devolve até o fim do dia
    [APAGAR_FORA_DO_TRELLO]: {
      rotulo: ({ contexto: c }) => `${c.claquete}: apagada a Produção${c.card ? ` do card ${c.card}` : ''}, que já tinha saído do Trello`,
      verbo: () => 'Devolver a Produção',
      voltou: ({ alvo, marca }) => apagadaDe(alvo)?.em !== marca,
      conferir: ({ alvo, marca }) => apagarDoCard.mudouDesde(alvo, marca),
      desfazer: ({ alvo }, por) => apagarDoCard.desfazerOuRecriar(alvo, { por }),
      // a caixinha do desfazer vale até o prazo dela, mesmo virando o dia
      caixinhaMs: ESPERA_DO_TRELLO_MS,
    },
  };

  const passo = (tipo, p, marca) => ({ lista: 'manutencao', itens: [{ tipo, alvo: p.id, marca, contexto: contexto(p) }] });

  /** "Manter sem card": a Produção fora do Trello deixa de avisar, até o card sair de novo. */
  function manterSemCard({ producao }, eu) {
    const p = producoes.uma(idDe(producao));
    const saida = p && !p.apagada ? saidaQueAvisa(p.id) : null;
    if (!saida) return { status: 404, corpo: { erro: 'Essa Produção não está mais fora do Trello.' } };
    const em = relogio().toISOString();
    return { status: 200, corpo: { feito: true, producao: p.id }, passo: passo(MANTER_SEM_CARD, p, em), junto: () => q.manter.run(p.id, saida.em, em, porDe(eu).email) };
  }

  /** "Apagar a Produção": só no PROMeiro. O card que voltou ao Trello não se apaga por aqui. */
  function apagar({ producao }, eu) {
    const id = idDe(producao);
    if (!id) return { status: 400, corpo: { erro: 'Falta a Produção.' } };
    const antes = producoes.uma(id);
    if (antes && !antes.apagada && !saidaQueAvisa(id)) return { status: 409, corpo: { erro: 'O card voltou ao Trello: a Produção não está mais fora dele.' } };
    const r = apagarDoCard.apagar(id, { trello: false, linhaDoTeable: false, por: porDe(eu) });
    const p = r.status === 200 ? producoes.uma(id) : null;
    return p?.apagada ? { ...r, passo: passo(APAGAR_FORA_DO_TRELLO, p, p.apagada.em) } : r;
  }

  /** "Tentar de novo": o apagar que parou refaz o que falhou. */
  async function tentarDeNovo({ producao }) {
    const id = idDe(producao);
    const r = await apagarDoCard.tentarDeNovo(id);
    if (r.status !== 200) return r;
    const p = producoes.uma(id);
    return { ...r, passo: passo(TENTAR_DE_NOVO, p, p.apagada.em) };
  }

  /** "Deixar no Teable": o apagar que parou só no Teable termina com a linha lá. */
  function deixarNoTeable({ producao }) {
    const id = idDe(producao);
    const { marca, ...r } = apagarDoCard.deixarNoTeable(id);
    return r.status === 200 ? { ...r, passo: passo(DEIXAR_NO_TEABLE, producoes.uma(id), marca) } : r;
  }

  /** "Tentar de novo" na junção: o que o Trello não aceitou voltar, outra vez. */
  const voltarOTrello = ({ producao }) => juntarCards.tentarDeNovo(idDe(producao));

  /** "Deixar assim": o Trello fica como está. */
  function deixarOTrello({ producao }) {
    const id = idDe(producao);
    const { marca, id: juntada, ...r } = juntarCards.deixarAssim(id);
    const p = producoes.uma(id);
    return r.status === 200 ? { ...r, passo: { lista: 'manutencao', itens: [{ tipo: DEIXAR_O_TRELLO, alvo: id, marca, contexto: { ...contexto(p), juntada } }] } } : r;
  }

  return {
    ler,
    tipos,
    apagar,
    acoes: { '/api/pendencias/manter-sem-card': manterSemCard, '/api/pendencias/tentar-de-novo': tentarDeNovo, '/api/pendencias/deixar-no-teable': deixarNoTeable, '/api/pendencias/voltar-o-trello': voltarOTrello, '/api/pendencias/deixar-o-trello': deixarOTrello },
  };
}
