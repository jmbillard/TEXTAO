/* O preenchimento da claquete na folha de escrita (19/12/2026, pedido do usuário): quantas informações da claquete já
   estão no roteiro, para a barra fina no alto da folha. As mesmas da claquete preta da lateral: o título (a claquete), a
   atração, a exibição, a praça, o redator, a duração e a classificação. A duração e a classificação valem também lidas do texto (o
   palpite da claquete), como lá. */
import { duracaoDaChamada, seloDaChamada } from './tempoDaChamada';
import { acharPrograma, dataDaClaquete } from './vocabularios';
import type { Meta, NoJSON } from './tipos';
import { pracasRegistradas } from './pracas';

/** O campo da claquete pelo que ele é (a revisão termonuclear, 19/12/2026: quem leva ao campo não depende do rótulo). */
export type IdDoCampoDaClaquete = 'titulo' | 'atracao' | 'exibicao' | 'praca' | 'redator' | 'duracao' | 'classificacao';
export interface CampoDaClaquete {
  id: IdDoCampoDaClaquete;
  /** o nome na tela (o que falta, no title e no leitor de tela) */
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

/** @param siglas as praças registradas: a praça conta como feita só com uma delas, a regra do Mandar (`faltaParaMandar`) */
export function camposDaClaquete(meta: Meta, doc: NoJSON, hoje = new Date(), siglas: readonly string[] = pracasRegistradas().map((p) => p.sigla)): CampoDaClaquete[] {
  const lidas = atracaoEExibicao(meta, hoje);
  const praca = meta.praca.trim();
  return [
    { id: 'titulo', nome: 'título', feito: !!(meta.titulo || meta.claquete).trim() },
    // #610: "Deixar em branco" é uma resposta: a atração fica vazia de propósito
    { id: 'atracao', nome: 'atração', feito: !!lidas.programa || !!meta.semAtracao },
    { id: 'exibicao', nome: 'exibição', feito: !!lidas.dataExibicao },
    { id: 'praca', nome: 'praça', feito: !!praca && siglas.includes(praca) },
    // 19/12/2026 (Jean): o redator também é dado básico do roteiro; sem ele, a barra não fecha
    { id: 'redator', nome: 'redator', feito: !!meta.redator.trim() },
    { id: 'duracao', nome: 'duração', feito: !!duracaoDaChamada(meta.duracaoAlvoSeg, doc) },
    // #610: o "Sem selo" escolhido é uma resposta (o selo da chamada continua vazio)
    { id: 'classificacao', nome: 'classificação', feito: meta.selo === 'Sem selo' || !!seloDaChamada(meta.selo, doc) },
  ];
}
