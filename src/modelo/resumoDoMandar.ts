/* O resumo do Mandar para aprovar (#460): o balão que o botão abre sempre. O que barra é a regra do #433 (o título e a
   praça, `faltaParaMandar`); o resto só avisa, e os palpites (os tipos dos trechos e a duração lida do texto) vão à
   parte, com o "Confirmar todos" (D2a). Os palpites que sobram vão como estão: o "?" fica para quem aprova ver. */
import { faltaParaMandar, type FaltaParaMandar } from './aprovacao';
import { comoDuracao } from './tempoDaChamada';
import { textoDoTrecho } from './trecho';
import type { NoJSON } from './tipos';

export type AvisoDoMandar = { id: 'tempo'; segundos: number; duracao: number } | { id: 'igual'; claquete: string } | { id: 'comentarios'; n: number };

/** Os palpites que o "Confirmar todos" confirma: quantos tipos de trecho e a duração lida do texto (null sem ela). */
export interface PalpitesDoMandar {
  tipos: number;
  duracao: number | null;
}

export interface ResumoDoMandar {
  barra: FaltaParaMandar[];
  avisos: AvisoDoMandar[];
  palpites: PalpitesDoMandar | null;
  pode: boolean;
  titulo: string;
  subtitulo: string;
}

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

/**
 * @param segundos o tempo da chamada (`tempoDaChamada`)
 * @param duracao a duração da claquete, a escolhida ou a lida do texto (`duracaoDaChamada`)
 * @param tiposEmPalpite quantos trechos estão em palpite (`trechosEmPalpite`)
 * @param igualA a claquete de onde o texto veio ("a partir do último"), quando ele ainda está igual
 */
export function resumoDoMandar(e: {
  meta: { titulo?: unknown; praca?: unknown };
  siglas: readonly string[];
  segundos: number;
  duracao: { seg: number; palpite: boolean } | null;
  comentariosAbertos: number;
  tiposEmPalpite: number;
  igualA: string | null;
}): ResumoDoMandar {
  const barra = faltaParaMandar(e.meta, e.siglas);
  const avisos: AvisoDoMandar[] = [];
  if (e.duracao && e.segundos > e.duracao.seg) avisos.push({ id: 'tempo', segundos: e.segundos, duracao: e.duracao.seg });
  if (e.igualA) avisos.push({ id: 'igual', claquete: e.igualA });
  if (e.comentariosAbertos > 0) avisos.push({ id: 'comentarios', n: e.comentariosAbertos });
  const duracaoEmPalpite = e.duracao?.palpite ? e.duracao.seg : null;
  const palpites = e.tiposEmPalpite > 0 || duracaoEmPalpite !== null ? { tipos: e.tiposEmPalpite, duracao: duracaoEmPalpite } : null;
  const pode = barra.length === 0;
  return {
    barra,
    avisos,
    palpites,
    pode,
    titulo: pode ? 'Pronto para mandar' : 'Falta para mandar',
    subtitulo: pode ? (avisos.length ? plural(avisos.length, 'aviso', 'avisos') : 'nada falta') : plural(barra.length, 'coisa', 'coisas'),
  };
}

/** "22 tipos do trecho e a duração 30''": o que o "Confirmar todos" do balão confirma. */
export function fraseDosPalpites(p: PalpitesDoMandar): string {
  const partes = [p.tipos ? plural(p.tipos, 'tipo do trecho', 'tipos do trecho') : '', p.duracao !== null ? `a duração ${comoDuracao(p.duracao)}` : ''].filter(Boolean);
  return partes.join(' e ');
}

/** O texto do roteiro, um trecho por linha, sem os vazios: o que se compara para dizer "igual ao de onde veio". */
export const textoCorrido = (doc: NoJSON) =>
  (doc.content ?? [])
    .map((p) => textoDoTrecho(p).trim())
    .filter(Boolean)
    .join('\n');
