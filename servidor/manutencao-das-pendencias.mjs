/*
 * A aba Manutenção das Pendências (#602), lida do SQLite do PROMeiro (src/modelo/avisosDaManutencao.ts):
 *   - a Produção cujo card saiu do Trello (a marca "fora do Trello" de apagado ou de movido, #297, #324), não apagada nem
 *     arquivada, dos últimos 90 dias; "Manter sem card" guarda a marca nova em `pendencias_sem_card`, presa à saída de
 *     agora (o card que volta e sai de novo avisa de novo); "Apagar a Produção" é a lixeira de servidor/pendencias.mjs;
 *   - o apagar que parou no meio (servidor/apagar-do-card.mjs: o Teable ou o Trello falhou), com o "Tentar de novo" e o
 *     "Deixar no Teable".
 * Cada aviso diz o caso de Duplicadas ligado a ele (o "Também": um card do caso é o da Produção, pelo id, pelo card ou
 * pela linha do Teable) e, na Produção fora do Trello, o card que a pessoa apagou hoje nas Duplicadas deixando este.
 * Nada aqui escreve no Teable nem no Trello: o que vai lá é do apagar.
 */
import { codigoDoCard } from '../src/modelo/duplicadas.ts';
import { hojeEmBrasilia } from '../src/modelo/vocabularios.ts';
import { artesDoChecklist } from './producoes.mjs';

const DIAS = 90;
const HORAS_36 = 36 * 3_600_000;
const MANTER_SEM_CARD = 'manter-sem-card';
const DEIXAR_NO_TEABLE = 'deixar-no-teable';
const TENTAR_DE_NOVO = 'tentar-de-novo';

const objeto = (json) => {
  try {
    const v = JSON.parse(json ?? 'null');
    return v && typeof v === 'object' ? v : null;
  } catch {
    return null;
  }
};
const idDe = (producao) => (typeof producao === 'string' ? producao.trim().slice(0, 100) : '');

/**
 * @param deps.db o SQLite do PROMeiro
 * @param deps.producoes o módulo das Produções (`uma`, `dasVarias`)
 * @param deps.apagarDoCard o apagar da Produção (servidor/apagar-do-card.mjs)
 * @param deps.registrar (passo) => o id do passo dos Resolvidos
 * @param deps.porDe (eu) => { email, nome }: quem fez
 * @param deps.relogio () => o instante de agora
 * @returns { ler, tipos, acoes }: `ler({ quem, casos })` os avisos; `tipos` os passos dos Resolvidos;
 *   `acoes` as rotas POST (caminho → (corpo, eu) => { status, corpo })
 */
export function criarManutencao({ db, producoes, apagarDoCard, registrar, porDe, relogio }) {
  db.exec(`CREATE TABLE IF NOT EXISTS pendencias_sem_card (
    producao TEXT PRIMARY KEY,
    fora_em TEXT NOT NULL,
    em TEXT NOT NULL,
    por TEXT NOT NULL
  )`);
  const q = {
    foras: db.prepare(
      `SELECT p.id, p.fora_do_trello, s.fora_em AS mantida FROM producoes p LEFT JOIN pendencias_sem_card s ON s.producao = p.id
       WHERE p.fora_do_trello IS NOT NULL AND p.apagada IS NULL AND p.arquivada = 0 AND COALESCE(p.entrada_em, p.criada_em) >= ?`,
    ),
    paradas: db.prepare(`SELECT id FROM producoes WHERE apagada IS NOT NULL AND (json_extract(apagada, '$.teable') = 'falhou' OR json_extract(apagada, '$.trello') = 'falhou')`),
    deixaram: db.prepare(`SELECT card_id, apagada FROM producoes WHERE apagada IS NOT NULL AND json_extract(apagada, '$.fica') IS NOT NULL AND json_extract(apagada, '$.em') >= ?`),
    marca: db.prepare('SELECT * FROM pendencias_sem_card WHERE producao = ?'),
    manter: db.prepare('INSERT INTO pendencias_sem_card (producao, fora_em, em, por) VALUES (?, ?, ?, ?) ON CONFLICT (producao) DO UPDATE SET fora_em = excluded.fora_em, em = excluded.em, por = excluded.por'),
    tirar: db.prepare('DELETE FROM pendencias_sem_card WHERE producao = ? AND em = ?'),
    foraDe: db.prepare('SELECT fora_do_trello FROM producoes WHERE id = ?'),
  };
  const agora = () => relogio().toISOString();
  /** a saída do Trello de agora: { como, em }, só a de apagado ou de movido (o arquivado é o caminho normal) */
  const saidaDe = (json) => {
    const f = objeto(json);
    return f?.como === 'apagado' || f?.como === 'movido' ? f : null;
  };

  /** O caso de Duplicadas em que está a Produção (pelo id, pelo card ou pela linha do Teable). */
  function casoDa(p, casos) {
    const daProducao = (l) => l.producao === p.id || (!!p.cardId && l.card === p.cardId) || (!!p.teableRegistro && l.registro === p.teableRegistro);
    const k = casos.find((c) => c.linhas.some(daProducao));
    if (!k) return null;
    const outras = k.linhas.filter((l) => !daProducao(l));
    return { tambem: { caso: k.id, codigos: outras.map((l) => codigoDoCard(l.card)) }, fica: outras.find((l) => l.producao)?.producao ?? null };
  }

  /** As apagadas hoje pela pessoa que deixaram uma Produção (a `fica` do apagar): a que ficou → o código do card apagado. */
  function apagadasHoje(quem) {
    const hoje = hojeEmBrasilia(relogio());
    const desde = new Date(relogio().getTime() - HORAS_36).toISOString();
    const mapa = new Map();
    for (const l of q.deixaram.all(desde)) {
      const a = objeto(l.apagada);
      if (a?.por?.email === quem && hojeEmBrasilia(new Date(a.em)) === hoje) mapa.set(a.fica, l.card_id ? codigoDoCard(l.card_id) : '');
    }
    return mapa;
  }

  /**
   * Os avisos da Manutenção.
   * @param o.quem o e-mail de quem lê (o "você apagou hoje"); sem ele, nenhum
   * @param o.casos os casos pendentes das Duplicadas ([{ id, linhas }])
   */
  function ler({ quem = null, casos = [] } = {}) {
    const desde = new Date(relogio().getTime() - DIAS * 86_400_000).toISOString();
    const foras = q.foras.all(desde).flatMap((l) => {
      const saida = saidaDe(l.fora_do_trello);
      return saida && l.mantida !== saida.em ? [{ id: l.id, saida }] : [];
    });
    const paradas = q.paradas.all().map((l) => l.id);
    const daProducao = producoes.dasVarias([...foras.map((f) => f.id), ...paradas]);
    const hoje = quem ? apagadasHoje(quem) : new Map();
    const base = (p, tipo, em) => ({ id: `${tipo}:${p.id}`, producao: p.id, titulo: p.claquete, praca: p.praca ?? '', codigo: p.cardId ? codigoDoCard(p.cardId) : '', em: em ?? null });
    const avisos = [];
    for (const { id, saida } of foras) {
      const p = daProducao.get(id);
      if (!p) continue;
      const artes = artesDoChecklist({ artes: p.artes, artesMarcadas: p.artesMarcadas, etapa: p.etapa });
      const ligado = casoDa(p, casos);
      avisos.push({
        ...base(p, 'fora', saida.em),
        tipo: 'fora',
        como: saida.como,
        url: saida.como === 'movido' && p.cardId ? `https://trello.com/c/${encodeURIComponent(p.cardId)}` : null,
        artes: { entregues: artes.filter((a) => a.marcada).length, total: artes.length },
        tambem: ligado?.tambem ?? null,
        fica: ligado?.fica ?? null,
        apagadaHoje: hoje.get(id) ?? null,
      });
    }
    for (const id of paradas) {
      const p = daProducao.get(id);
      const falhou = apagarDoCard.queFalhou(p?.apagada);
      if (!falhou) continue;
      avisos.push({ ...base(p, 'apagar', p.apagada.em), tipo: 'apagar', por: p.apagada.por?.nome || p.apagada.por?.email || '', ...falhou, erro: p.apagada.erro ?? null, tambem: casoDa(p, casos)?.tambem ?? null });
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
      rotulo: ({ contexto: c }) => `${c.claquete}: a linha fica no Teable`,
      verbo: () => 'Voltar a avisar',
      voltou: ({ alvo, marca }) => apagadaDe(alvo)?.em !== marca || apagadaDe(alvo)?.teable !== 'deixada',
      conferir: () => null,
      desfazer: ({ alvo }) => apagarDoCard.voltarAAvisar(alvo),
    },
    [TENTAR_DE_NOVO]: {
      rotulo: ({ contexto: c }) => `${c.claquete}: o apagar terminou`,
      verbo: () => '',
      voltou: ({ alvo, marca }) => apagadaDe(alvo)?.em !== marca,
      conferir: () => 'O que faltava do apagar foi feito: não se desfaz por aqui.',
      desfazer: async () => ({ erro: 'O que faltava do apagar foi feito: não se desfaz por aqui.' }),
    },
  };

  const passo = (eu, tipo, p, marca) => registrar({ quem: eu.email, lista: 'manutencao', itens: [{ tipo, alvo: p.id, marca, contexto: contexto(p) }] });

  /** "Manter sem card": a Produção fora do Trello deixa de avisar, até o card sair de novo. */
  function manterSemCard({ producao }, eu) {
    const p = producoes.uma(idDe(producao));
    const saida = p && !p.apagada ? saidaDe(q.foraDe.get(p.id)?.fora_do_trello) : null;
    if (!saida) return { status: 404, corpo: { erro: 'Essa Produção não está mais fora do Trello.' } };
    const em = agora();
    q.manter.run(p.id, saida.em, em, porDe(eu).email);
    return { status: 200, corpo: { feito: true, producao: p.id, passo: passo(eu, MANTER_SEM_CARD, p, em) } };
  }

  /** "Tentar de novo": o apagar que parou refaz o que falhou. */
  async function tentarDeNovo({ producao }, eu) {
    const id = idDe(producao);
    const r = await apagarDoCard.tentarDeNovo(id);
    if (r.status !== 200) return r;
    const p = producoes.uma(id);
    return { status: 200, corpo: { ...r.corpo, passo: passo(eu, TENTAR_DE_NOVO, p, p.apagada.em) } };
  }

  /** "Deixar no Teable": o apagar que parou só no Teable termina com a linha lá. */
  function deixarNoTeable({ producao }, eu) {
    const id = idDe(producao);
    const r = apagarDoCard.deixarNoTeable(id);
    if (r.status !== 200) return r;
    const { marca, ...corpo } = r.corpo;
    return { status: 200, corpo: { ...corpo, passo: passo(eu, DEIXAR_NO_TEABLE, producoes.uma(id), marca) } };
  }

  return {
    ler,
    tipos,
    acoes: { '/api/pendencias/manter-sem-card': manterSemCard, '/api/pendencias/tentar-de-novo': tentarDeNovo, '/api/pendencias/deixar-no-teable': deixarNoTeable },
  };
}
