/* O preenchimento da claquete na folha de escrita (19/12/2026, pedido do usuário): quantas informações da claquete já
   estão no roteiro, para a barra fina no alto da folha. As mesmas da claquete preta da lateral: o título (a claquete), a
   atração, a exibição, a praça, o redator, a duração e a classificação. A duração e a classificação valem também lidas do texto (o
   palpite da claquete), como lá. */
import { duracaoDaChamada, seloDaChamada } from './tempoDaChamada';
import { acharPrograma, dataDaClaquete } from './vocabularios';
import type { Meta, NoJSON } from './tipos';

export interface CampoDaClaquete {
  nome: string;
  feito: boolean;
}

/**
 * A atração e a exibição que a claquete mostra enquanto se escreve: as escolhidas ou, sem elas, as lidas do título (a
 * claquete escrita nele, "KEY D/M"), a mesma leitura que o Enviar e o Mandar fazem (`propostaDaClaquete`). Antes, a
 * claquete da escrita só as mostrava depois do envio.
 */
export function atracaoEExibicao(meta: Pick<Meta, 'titulo' | 'claquete' | 'programa' | 'dataExibicao' | 'semAtracao'>, hoje = new Date()): { programa: string; dataExibicao: string } {
  const titulo = (meta.titulo || meta.claquete || '').trim();
  return {
    // "Deixar em branco" (19/12/2026, Jean): a atração fica vazia, sem a lida do título
    programa: meta.programa.trim() || (!meta.semAtracao && titulo && acharPrograma(titulo)?.nome) || '',
    dataExibicao: meta.dataExibicao || (titulo && dataDaClaquete(titulo, hoje)) || '',
  };
}

export function camposDaClaquete(meta: Meta, doc: NoJSON, hoje = new Date()): CampoDaClaquete[] {
  const lidas = atracaoEExibicao(meta, hoje);
  return [
    { nome: 'título', feito: !!(meta.titulo || meta.claquete).trim() },
    { nome: 'atração', feito: !!lidas.programa },
    { nome: 'exibição', feito: !!lidas.dataExibicao },
    { nome: 'praça', feito: !!meta.praca.trim() },
    // 19/12/2026 (Jean): o redator também é dado básico do roteiro; sem ele, a barra não fecha
    { nome: 'redator', feito: !!meta.redator.trim() },
    { nome: 'duração', feito: !!duracaoDaChamada(meta.duracaoAlvoSeg, doc) },
    { nome: 'classificação', feito: !!seloDaChamada(meta.selo, doc) },
  ];
}
