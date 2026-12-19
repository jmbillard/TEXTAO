/* O preenchimento da claquete na folha de escrita (19/12/2026, pedido do usuário): quantas informações da claquete já
   estão no roteiro, para a barra fina no alto da folha. As mesmas da claquete preta da lateral: o título (a claquete), a
   atração, a exibição, a praça, a duração e a classificação. A duração e a classificação valem também lidas do texto (o
   palpite da claquete), como lá. */
import { duracaoDaChamada, seloDaChamada } from './tempoDaChamada';
import type { Meta, NoJSON } from './tipos';

export interface CampoDaClaquete {
  nome: string;
  feito: boolean;
}

export function camposDaClaquete(meta: Meta, doc: NoJSON): CampoDaClaquete[] {
  return [
    { nome: 'título', feito: !!(meta.titulo || meta.claquete).trim() },
    { nome: 'atração', feito: !!meta.programa.trim() },
    { nome: 'exibição', feito: !!meta.dataExibicao },
    { nome: 'praça', feito: !!meta.praca.trim() },
    { nome: 'duração', feito: !!duracaoDaChamada(meta.duracaoAlvoSeg, doc) },
    { nome: 'classificação', feito: !!seloDaChamada(meta.selo, doc) },
  ];
}
