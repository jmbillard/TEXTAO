/* A pauta do mundo inventado: cada dia do Montar, com o rascunho e a publicação, e o que o Hoje, o card aberto e a
   campanha leem dela. O Montar muda o rascunho; o Hoje lê o publicado, como no app. */
import type { ProducaoAberta } from '../../src/dados/armazenamento';
import { valeNoDia, type Ausencia, type DemandaParaDistribuir, type EscaladaNoDia, type PainelDasAusencias } from '../../src/modelo/ausencias';
import { acrescentarDemanda, distribuirAsClaquetes, escalarNa, historicoDaPauta, linhasParaDistribuir, moverDemanda, tirarDemanda, type ClaqueteDistribuida } from '../../src/modelo/distribuir';
import type { DiaDaEscala, PosicaoDaEscala, PublicacaoDoDia } from '../../src/modelo/escala';
import { nomeComparavel } from '../../src/modelo/ligarPeloNome';
import type { ClaqueteParaEscolher } from '../../src/modelo/pauta';
import { DA_EDICAO, EDITORES, TURNOS, as, cards, claqueteDe, diaMais, mundo, pelaClaquete } from './dados';

interface DiaDoMontar {
  posicoes: PosicaoDaEscala[];
  paraDistribuir: DemandaParaDistribuir[];
  recado: string;
  /** o que está no ar: as claquetes com o editor ('' sem editor); null antes da primeira publicação */
  publicado: { texto: string; editor: string }[] | null;
  historico: (PublicacaoDoDia & { desfeitaEm: string | null })[];
  /** o rascunho mudou depois da publicação */
  mudou: boolean;
}
const dias = new Map<string, DiaDoMontar>();
let versao = 0;

/** O sábado e o domingo. */
export const naoTrabalha = (dia: string) => [0, 6].includes(new Date(`${dia}T12:00:00Z`).getUTCDay());
const fora = (dia: string) => mundo.ausencias.filter((a) => valeNoDia(a, dia)).map((a) => a.editor);
const horarioDe = (turno: string) => TURNOS.find((t) => t.id === turno)?.horario ?? '';
/** A posição de cada editor num dia de semana, com as claquetes do dia que são dele. */
const posicoesDe = (dia: string): PosicaoDaEscala[] =>
  naoTrabalha(dia)
    ? []
    : DA_EDICAO.filter(([editor]) => !fora(dia).includes(editor)).map(([editor, turno, ilha], i) => {
        const id = `${dia}-${i}`;
        const dele = cards().filter((c) => c.exibe === dia && c.editor === editor);
        return { id, turno, editor, ilha, horario: horarioDe(turno), demandas: dele.map((c) => ({ id: `d-${c.id}`, texto: c.claquete })), avisos: [] };
      });
const lista = (textos: string[], dia: string): DemandaParaDistribuir[] => textos.map((texto, i) => ({ id: `l-${dia}-${i}`, texto, deQuem: '' }));
const comEditor = (d: Pick<DiaDoMontar, 'posicoes' | 'paraDistribuir'>) => [...d.posicoes.flatMap((p) => p.demandas.map((x) => ({ texto: x.texto, editor: p.editor }))), ...d.paraDistribuir.map((x) => ({ texto: x.texto, editor: '' }))];

/** A pauta do começo: os dias até hoje publicados, amanhã em rascunho (com uma claquete ainda sem Produção) e o resto
    da semana vazio. */
export function comecarAPauta() {
  dias.clear();
  for (const n of [-2, -1, 0, 1]) {
    const dia = diaMais(n);
    const semEditor = cards().filter((c) => c.exibe === dia && !c.editor).map((c) => c.claquete);
    const d: DiaDoMontar = { posicoes: posicoesDe(dia), paraDistribuir: lista(n === 1 ? [...semEditor, claqueteDe('Feira do Livro', 'SP', 1)] : semEditor, dia), recado: '', publicado: null, historico: [], mudou: false };
    if (n <= 0) Object.assign(d, { publicado: comEditor(d), historico: [{ em: as(n - 1, '18:10'), por: 'Rui Paiva', pendencias: 0, desfeitaEm: null }] });
    dias.set(dia, d);
  }
}
const doDia = (dia: string): DiaDoMontar => {
  if (!dias.has(dia)) dias.set(dia, { posicoes: [], paraDistribuir: [], recado: '', publicado: null, historico: [], mudou: false });
  return dias.get(dia)!;
};
export const estadoDe = (dia: string): DiaDaEscala['estado'] => {
  const d = dias.get(dia);
  return d?.publicado ? (d.mudou ? 'alterado' : 'publicado') : d?.posicoes.length || d?.paraDistribuir.length ? 'rascunho' : 'vazio';
};

export function diaDoMontar(dia: string, distribuidas?: ClaqueteDistribuida[]): DiaDaEscala {
  const d = doDia(dia);
  const segunda = diaMais(-((new Date(`${dia}T12:00:00Z`).getUTCDay() + 6) % 7), dia);
  return {
    dia,
    estado: estadoDe(dia),
    posicoes: d.posicoes,
    recado: d.recado,
    semana: Array.from({ length: 7 }, (_, i) => diaMais(i, segunda)).map((x) => ({ dia: x, estado: estadoDe(x) })),
    turnos: TURNOS,
    editores: EDITORES,
    ilhas: ['1', '2', '3', '4'].map((numero) => ({ id: `avid${numero}`, tipo: 'AVID', numero, nome: '' })),
    costume: Object.fromEntries(DA_EDICAO.map(([nome, , ilha]) => [nomeComparavel(nome), ilha])),
    ocupadas: [],
    gravadoEm: d.posicoes.length ? as(0, '09:40') : null,
    gravadoPor: d.posicoes.length ? 'Rui Paiva' : null,
    publicacao: d.historico.find((h) => !h.desfeitaEm) ?? null,
    historico: d.historico,
    dispensadas: [],
    paraDistribuir: d.paraDistribuir,
    versao,
    ...(distribuidas && { distribuidas }),
  };
}
export const ausenciasDoMontar = (dia: string): PainelDasAusencias => ({ dia, ausencias: mundo.ausencias, fora: mundo.ausencias.filter((a) => valeNoDia(a, dia)), noPublicado: [], paraDistribuir: doDia(dia).paraDistribuir });

const daSemanaEmDiante = (dia: string) => cards().filter((c) => (c.exibe ?? '') >= dia);
const paraEscolher = (dia: string): ClaqueteParaEscolher[] => {
  const ja = new Set(comEditor(doDia(dia)).map((x) => nomeComparavel(x.texto)));
  return daSemanaEmDiante(dia).filter((c) => !ja.has(nomeComparavel(c.claquete))).map((c) => ({ claquete: c.claquete, chave: nomeComparavel(c.claquete), pracas: [c.praca], etapa: c.etapa, producoes: [c.id] }));
};
export function claquetesDoMontar(dia: string) {
  const daProducao = (texto: string) => {
    const c = pelaClaquete(texto);
    return c && { etapa: c.etapa, pracas: [c.praca] };
  };
  return {
    dia,
    claquetes: paraEscolher(dia),
    paraDistribuir: Object.fromEntries(doDia(dia).paraDistribuir.flatMap((x) => [[x.id, daProducao(x.texto)]]).filter(([, p]) => p)),
    producoesDoDia: cards()
      .filter((c) => c.exibe === dia)
      .map((c) => ({ id: c.id, claquete: c.claquete, praca: c.praca, etapa: c.etapa, artes: c.artes.aProduzir, prontas: c.artes.entregues, designers: c.designers, alta: c.alta, entradaEm: c.entradaEm ?? null, entregaEm: c.entregaEm, atracao: c.atracao })),
    deFora: [],
  };
}

/** Uma ação do Montar no dia: muda o rascunho e devolve o dia. */
export function noMontar(acao: string, dia: string, c: Record<string, never>): unknown {
  const d = doDia(dia);
  const daLista = (id: string) => {
    const item = d.paraDistribuir.find((x) => x.id === id);
    d.paraDistribuir = d.paraDistribuir.filter((x) => x.id !== id);
    return item;
  };
  const mudar = (posicoes: PosicaoDaEscala[] | null) => void (d.posicoes = posicoes ?? d.posicoes);
  let distribuidas: ClaqueteDistribuida[] | undefined;
  if (acao === 'publicar') {
    d.historico = [{ em: as(0, '10:20'), por: 'Rui Paiva', pendencias: 0, desfeitaEm: null }, ...d.historico];
    d.publicado = comEditor(d);
  } else if (acao === 'desfazer') {
    const ultima = d.historico.find((h) => !h.desfeitaEm);
    if (ultima) ultima.desfeitaEm = as(0, '10:20');
    if (!d.historico.some((h) => !h.desfeitaEm)) d.publicado = null;
  } else if (acao === 'gravar') {
    mudar(c.posicoes);
    d.recado = c.recado;
  } else if (acao === 'para-distribuir') d.paraDistribuir = [...d.paraDistribuir, ...linhasParaDistribuir(c.texto).map((texto) => ({ id: `n-${++versao}`, texto, deQuem: '' }))];
  else if (acao === 'para-distribuir/tirar') return daLista(c.id), (d.mudou = true), ausenciasDoMontar(dia);
  else if (acao === 'escolher') {
    const nova = { id: (c.id as string | undefined) ?? `n-${++versao}`, texto: c.claquete };
    if (c.posicao) mudar(acrescentarDemanda(d.posicoes, c.posicao, nova, c.antesDe ?? null));
    else d.paraDistribuir = [...d.paraDistribuir, { ...nova, deQuem: '' }];
  } else if (acao === 'levar') {
    const item = daLista(c.id);
    if (item) mudar(acrescentarDemanda(d.posicoes, c.posicao, { id: item.id, texto: item.texto }, c.antesDe));
  } else if (acao === 'mover') mudar(moverDemanda(d.posicoes, c.demanda, c.posicao, c.antesDe));
  else if (acao === 'devolver') {
    const tirada = tirarDemanda(d.posicoes, c.demanda);
    if (tirada) {
      mudar(tirada.posicoes);
      d.paraDistribuir = [...d.paraDistribuir, { ...tirada.demanda, deQuem: tirada.de }];
    }
  } else if (acao === 'escalar') {
    const nova: PosicaoDaEscala = { id: (c.id as string | undefined) ?? `p-${++versao}`, turno: c.turno, editor: c.editor, ilha: '', horario: horarioDe(c.turno), demandas: [], avisos: [] };
    mudar(escalarNa(d.posicoes, c.editor, c.posicao ? { posicao: c.posicao } : { turno: c.turno, nova }));
  } else if (acao === 'distribuir') {
    const antes = [...dias].filter(([x]) => x < dia).flatMap(([x, y]) => (y.publicado ?? []).map((l) => ({ dia: x, ...l, tipo: 'claquete' })));
    const r = distribuirAsClaquetes({ dia, posicoes: d.posicoes, itens: d.paraDistribuir, historico: historicoDaPauta(antes), fora: fora(dia), sortear: () => 0 });
    mudar(r.posicoes);
    d.paraDistribuir = r.sobraram;
    distribuidas = r.distribuidas;
  } else if (acao === 'desfazer-distribuicao') {
    for (const { id, deQuem } of c.itens as { id: string; deQuem: string }[]) {
      const tirada = tirarDemanda(d.posicoes, id);
      if (!tirada) continue;
      mudar(tirada.posicoes);
      d.paraDistribuir = [...d.paraDistribuir, { ...tirada.demanda, deQuem }];
    }
  } else if (acao === 'tirar') {
    const saem = d.posicoes.filter((p) => p.editor === c.editor);
    d.paraDistribuir = [...d.paraDistribuir, ...saem.flatMap((p) => p.demandas.map((x) => ({ ...x, deQuem: c.editor })))];
    mudar(d.posicoes.map((p) => (saem.includes(p) ? { ...p, editor: '', demandas: [] } : p)));
    return (d.mudou = true), ausenciasDoMontar(dia);
  } else if (acao === 'repetir') mudar(posicoesDe(dia).map((p) => ({ ...p, demandas: [] })));
  else if (acao !== 'conferida') return undefined;
  versao++;
  if (acao !== 'conferida') d.mudou = acao !== 'publicar';
  return diaDoMontar(dia, distribuidas);
}

/** Onde a pessoa está escalada entre dois dias. */
export const ondeEsta = (editor: string, de: string, ate: string): EscaladaNoDia[] =>
  [...dias].filter(([dia, d]) => de <= dia && dia <= ate && d.posicoes.some((p) => p.editor === editor)).map(([dia, d]) => ({ dia, turnos: d.posicoes.filter((p) => p.editor === editor).map((p) => p.turno), publicado: !!d.publicado }));
export function marcarAusencia(dia: string, a: Omit<Ausencia, 'id'>) {
  const marcada = { ...a, id: `a-${++versao}` };
  const escalada = ondeEsta(a.editor, a.de, a.ate);
  mundo.ausencias = [...mundo.ausencias, { ...marcada, por: 'Rui Paiva', em: as(0, '10:20'), apagadaEm: null }];
  return { ...ausenciasDoMontar(dia), marcada, escalada };
}

/* ---------- a pauta publicada, para as outras telas ---------- */

const turnoDe = (editor: string) => {
  const t = DA_EDICAO.find(([nome]) => nome === editor)?.[1];
  return t === 'manha' ? { inicio: '08:00', fim: '17:00' } : t ? { inicio: '14:00', fim: '23:00' } : null;
};
/** As claquetes publicadas, cada uma com a Produção, o dia e o editor. */
export const publicadas = () =>
  [...dias].flatMap(([dia, d]) =>
    (d.publicado ?? []).flatMap(({ texto, editor }) => {
      const c = pelaClaquete(texto);
      return c ? [{ producao: c.id, dia, editor, claquete: texto, turno: turnoDe(editor) }] : [];
    }),
  );
export const naPautaDe = (producao: string): ProducaoAberta['naPauta'] => publicadas().filter((l) => l.producao === producao);
export const rascunhoDe = (dia: string) => doDia(dia);
export const temProducao = (texto: string) => !!pelaClaquete(texto);
