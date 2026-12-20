/* O resumo do Mandar para aprovar (#460): o balão que o botão abre sempre. O que barra: os 7 campos da claquete, a mesma
   conta da barra do preenchimento (`camposDaClaquete`; antes, só o título e a praça do #433, e o balão dizia "nada
   falta" com a barra em 5 de 7; P2 do teste de uso, 19/12/2026). O resto só avisa, as artes sem tipo também, e os palpites
   (os tipos dos trechos e a duração lida do texto) vão à parte, com o "Confirmar todos" (D2a); com palpites, o botão
   principal confirma e manda. */
import type { IdDoCampoDaClaquete } from './progressoDaClaquete';
import { comoDuracao } from './tempoDaChamada';
import { textoDoTrecho } from './trecho';
import type { NoJSON } from './tipos';

export type AvisoDoMandar = { id: 'tempo'; segundos: number; duracao: number } | { id: 'igual'; claquete: string } | { id: 'comentarios'; n: number };

/** Os palpites que o "Confirmar todos" confirma: quantos tipos de trecho e a duração lida do texto (null sem ela). */
export interface PalpitesDoMandar {
  tipos: number;
  duracao: number | null;
}

/** A arte sem tipo que barra o mandar: o nome e a marca dela no texto (null sem marca), para o "escolher o tipo". */
export interface ArteSemTipo {
  texto: string;
  marca: string | null;
}

export interface ResumoDoMandar {
  /** os campos da claquete que faltam, na ordem da claquete */
  barra: IdDoCampoDaClaquete[];
  artesSemTipo: ArteSemTipo[];
  avisos: AvisoDoMandar[];
  palpites: PalpitesDoMandar | null;
  pode: boolean;
  titulo: string;
  subtitulo: string;
}

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

/**
 * @param campos os 7 campos da claquete (`camposDaClaquete`)
 * @param artesSemTipo as artes do texto ainda sem tipo
 * @param segundos o tempo da chamada (`tempoDaChamada`)
 * @param duracao a duração da claquete, a escolhida ou a lida do texto (`duracaoDaChamada`)
 * @param tiposEmPalpite quantos trechos estão em palpite (`trechosEmPalpite`)
 * @param igualA a claquete de onde o texto veio ("a partir do último"), quando ele ainda está igual
 */
export function resumoDoMandar(e: {
  campos: readonly { id: IdDoCampoDaClaquete; feito: boolean }[];
  artesSemTipo?: readonly ArteSemTipo[];
  segundos: number;
  duracao: { seg: number; palpite: boolean } | null;
  comentariosAbertos: number;
  tiposEmPalpite: number;
  igualA: string | null;
}): ResumoDoMandar {
  const barra = e.campos.filter((c) => !c.feito).map((c) => c.id);
  const artesSemTipo = [...(e.artesSemTipo ?? [])];
  const avisos: AvisoDoMandar[] = [];
  if (e.duracao && e.segundos > e.duracao.seg) avisos.push({ id: 'tempo', segundos: e.segundos, duracao: e.duracao.seg });
  if (e.igualA) avisos.push({ id: 'igual', claquete: e.igualA });
  if (e.comentariosAbertos > 0) avisos.push({ id: 'comentarios', n: e.comentariosAbertos });
  const duracaoEmPalpite = e.duracao?.palpite ? e.duracao.seg : null;
  const palpites = e.tiposEmPalpite > 0 || duracaoEmPalpite !== null ? { tipos: e.tiposEmPalpite, duracao: duracaoEmPalpite } : null;
  // P2: a arte sem tipo só avisa (Jean, 20/12: "Só avisar"); barram os campos da claquete
  const pode = barra.length === 0;
  const nAvisos = avisos.length + artesSemTipo.length;
  return {
    barra,
    artesSemTipo,
    avisos,
    palpites,
    pode,
    titulo: pode ? 'Pronto para mandar' : 'Falta para mandar',
    subtitulo: pode ? (nAvisos ? plural(nAvisos, 'aviso', 'avisos') : 'nada falta') : plural(barra.length, 'coisa', 'coisas'),
  };
}

/** "22 tipos do trecho e a duração 30''": o que o "Confirmar todos" do balão confirma. */
export function fraseDosPalpites(p: PalpitesDoMandar): string {
  const partes = [p.tipos ? plural(p.tipos, 'tipo do trecho', 'tipos do trecho') : '', p.duracao !== null ? `a duração ${comoDuracao(p.duracao)}` : ''].filter(Boolean);
  return partes.join(' e ');
}

/** O botão principal com palpites (P2): "Confirmar os 3 tipos e mandar"; sem palpites, "Mandar para aprovar". */
export function rotuloDoMandar(p: PalpitesDoMandar | null): string {
  if (!p) return 'Mandar para aprovar';
  if (p.tipos && p.duracao !== null) return 'Confirmar os palpites e mandar';
  if (p.tipos) return p.tipos === 1 ? 'Confirmar o tipo e mandar' : `Confirmar os ${p.tipos} tipos e mandar`;
  return 'Confirmar a duração e mandar';
}

/** O texto do roteiro, um trecho por linha, sem os vazios: o que se compara para dizer "igual ao de onde veio". */
export const textoCorrido = (doc: NoJSON) =>
  (doc.content ?? [])
    .map((p) => textoDoTrecho(p).trim())
    .filter(Boolean)
    .join('\n');
