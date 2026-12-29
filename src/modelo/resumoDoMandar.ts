/* O resumo do Mandar para aprovar (#460): o balão que o botão abre sempre. Os 7 campos da claquete são a mesma conta da
   barra do preenchimento (`camposDaClaquete`, P2 do teste de uso, 19/12/2026), mas só o título e a praça barram, a regra
   do #433 que o servidor confere (#610: a atração em branco, o redator vazio e o "Sem selo" travavam o Mandar para
   sempre); os outros campos que faltam avisam. O resto só avisa, as artes sem tipo também, e os palpites
   (os tipos dos trechos e a duração lida do texto) vão à parte, com o "Confirmar todos" (D2a); com palpites, o botão
   principal confirma e manda. */
import type { IdDoCampoDaClaquete } from './progressoDaClaquete';
import { comoDuracao } from './tempoDaChamada';
import { textoDoTrecho } from './trecho';
import type { NoJSON } from './tipos';

export type AvisoDoMandar = { id: 'tempo'; segundos: number; duracao: number } | { id: 'igual'; claquete: string } | { id: 'comentarios'; n: number } | { id: 'parece-arte'; n: number };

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

/** Os campos da claquete que barram o Mandar quando faltam (#433), os mesmos que o servidor confere. */
const BARRAM: readonly IdDoCampoDaClaquete[] = ['titulo', 'praca'];

export interface ResumoDoMandar {
  /** os campos que barram e faltam, na ordem da claquete */
  barra: IdDoCampoDaClaquete[];
  /** os outros campos da claquete que faltam: avisam sem barrar */
  faltam: IdDoCampoDaClaquete[];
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
 * @param parecemArte quantos palpites de arte ninguém confirmou nem recusou (`palpitesDeArteNoDoc`)
 * @param igualA a claquete de onde o texto veio ("a partir do último"), quando ele ainda está igual
 */
export function resumoDoMandar(e: {
  campos: readonly { id: IdDoCampoDaClaquete; feito: boolean }[];
  artesSemTipo?: readonly ArteSemTipo[];
  segundos: number;
  duracao: { seg: number; palpite: boolean } | null;
  comentariosAbertos: number;
  tiposEmPalpite: number;
  parecemArte?: number;
  igualA: string | null;
}): ResumoDoMandar {
  const vazios = e.campos.filter((c) => !c.feito).map((c) => c.id);
  const barra = vazios.filter((id) => BARRAM.includes(id));
  const faltam = vazios.filter((id) => !BARRAM.includes(id));
  const artesSemTipo = [...(e.artesSemTipo ?? [])];
  const avisos: AvisoDoMandar[] = [];
  if (e.duracao && e.segundos > e.duracao.seg) avisos.push({ id: 'tempo', segundos: e.segundos, duracao: e.duracao.seg });
  if (e.igualA) avisos.push({ id: 'igual', claquete: e.igualA });
  if (e.comentariosAbertos > 0) avisos.push({ id: 'comentarios', n: e.comentariosAbertos });
  if (e.parecemArte) avisos.push({ id: 'parece-arte', n: e.parecemArte });
  const duracaoEmPalpite = e.duracao?.palpite ? e.duracao.seg : null;
  const palpites = e.tiposEmPalpite > 0 || duracaoEmPalpite !== null ? { tipos: e.tiposEmPalpite, duracao: duracaoEmPalpite } : null;
  // P2: a arte sem tipo só avisa (Jean, 20/12: "Só avisar")
  const pode = barra.length === 0;
  const nAvisos = faltam.length + avisos.length + artesSemTipo.length;
  return {
    barra,
    faltam,
    artesSemTipo,
    avisos,
    palpites,
    pode,
    titulo: pode ? 'Pronto para mandar' : 'Falta para mandar',
    subtitulo: pode ? (nAvisos ? plural(nAvisos, 'aviso', 'avisos') : 'nada falta') : plural(barra.length, 'coisa', 'coisas'),
  };
}

/**
 * O título do resumo do Enviar da revisão (B-S1): nada barra o envio, as pendências de "Para revisar" só avisam.
 * @param pendencias quantas pendências a revisão ainda mostra
 * @param rotulo o nome do botão principal ("Enviar" ou "Atualizar")
 */
export function resumoDoEnviar(pendencias: number, rotulo: string): { titulo: string; subtitulo: string } {
  return { titulo: `Pronto para ${rotulo.toLowerCase()}`, subtitulo: pendencias ? plural(pendencias, 'aviso', 'avisos') : 'nada falta' };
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
