/* A claquete que a etapa entrega à folha (Jean, 19/12: voltar do roteiro traz a etapa como estava, para editar).
   A etapa não grava a meta: deixa a claquete aqui, e a folha, ao abrir com a sala liberada, passa para a meta o que
   mudou (`tirarDaEtapa`). A folha também lembra a claquete de agora (`lembrarDaFolha`), para a etapa voltar com ela
   mesmo antes da gravação chegar ao servidor. */
import type { ClaqueteDaEtapa } from '../modelo/linhaDaClaquete';
import type { Meta } from '../modelo/tipos';
import { exibicaoPelaClaquete } from '../modelo/vocabularios';

const pendentes = new Map<string, Partial<Meta>>();
const lembradas = new Map<string, ClaqueteDaEtapa>();

/** Os campos da meta que a etapa mexe. */
export const claqueteDaMeta = (m: Partial<Meta>): ClaqueteDaEtapa => ({
  titulo: m.titulo ?? '',
  programa: m.programa ?? '',
  redator: m.redator ?? '',
  praca: m.praca ?? '',
  selo: m.selo ?? '',
  duracaoAlvoSeg: m.duracaoAlvoSeg ?? null,
  dataExibicao: m.dataExibicao ?? '',
});

/** A meta do roteiro que nasce da etapa (o Novo roteiro): só o que a claquete traz de fora do título. A data só vai
    quando a linha a tinha, para o roteiro cair no dia dele na lista desde o começo (#615). */
export const metaDoRoteiroNovo = (c: ClaqueteDaEtapa): Partial<Meta> => ({
  programa: c.programa,
  praca: c.praca,
  selo: c.selo,
  duracaoAlvoSeg: c.duracaoAlvoSeg,
  ...(c.dataExibicao ? { dataExibicao: c.dataExibicao } : {}),
});

/** O dia da data lida só vale se existe no calendário ("31/2" não vira 3/3). */
export const diaQueExiste = (iso: string) => (iso && new Date(`${iso}T12:00:00Z`).toISOString().slice(0, 10) === iso ? iso : '');

/** A exibição que o título escreve (#620): o dia da data no fim da claquete, para a meta, a claquete da folha e a lista
    o seguirem quando a pessoa troca o dia no título. Título sem data (ou com dia que não existe) não escreve nada:
    tirar a data do título não apaga a exibição que veio da claquete ou do seletor.
    @param gravada a exibição que o roteiro já tem: mexer no título sem trocar o dia não troca o ano dela */
export function exibicaoDoTitulo(titulo: string, hoje = new Date(), gravada = ''): Pick<Partial<Meta>, 'dataExibicao'> {
  const dia = diaQueExiste(exibicaoPelaClaquete(titulo, gravada, hoje));
  return dia ? { dataExibicao: dia } : {};
}

/** O que a etapa quer na meta do roteiro, só o que difere da meta de agora. */
export function mudancasDaEtapa(c: Partial<ClaqueteDaEtapa>, meta: Partial<Meta>): Partial<Meta> {
  const agora = claqueteDaMeta(meta);
  return Object.fromEntries((Object.keys(c) as (keyof ClaqueteDaEtapa)[]).filter((k) => c[k] !== agora[k]).map((k) => [k, c[k]])) as Partial<Meta>;
}

/** Deixa para a folha o que a pessoa mudou na etapa. Com a claquete de partida (o roteiro que já existe), só os campos
    que diferem dela: o resto pode ter mudado por outra pessoa no meio-tempo e não é desta etapa. Sem ela (o Novo
    roteiro), a claquete inteira. */
export function guardarDaEtapa(id: string, c: ClaqueteDaEtapa, partida?: ClaqueteDaEtapa | null) {
  const mexidos = partida ? Object.fromEntries(Object.entries(c).filter(([k, v]) => v !== partida[k as keyof ClaqueteDaEtapa])) : c;
  pendentes.set(id, { ...(pendentes.get(id) ?? {}), ...mexidos } as Partial<Meta>);
  lembradas.set(id, c);
}
/** A claquete deixada pela etapa para este roteiro (e ela sai daqui). */
export function tirarDaEtapa(id: string): Partial<Meta> | null {
  const p = pendentes.get(id) ?? null;
  pendentes.delete(id);
  return p;
}
export const lembrarDaFolha = (id: string, meta: Partial<Meta>) => void lembradas.set(id, claqueteDaMeta(meta));
export const claqueteLembrada = (id: string): ClaqueteDaEtapa | null => lembradas.get(id) ?? null;
