import { useSyncExternalStore } from 'react';
import { assinarPreferencias, copiarPreferenciaNoNavegador, estiloVisual, lembrarEstiloVisual } from '../dados/armazenamento';
import { ESTILOS_VISUAIS, type EstiloVisual } from '../modelo/estiloVisual';
import { EscolhaNoBalao, type OpcaoDaEscolha } from './BalaoDeEscolha';
import type { NomeIcone } from './icones';

/* O tema visual (#265): a escolha da pessoa nas Preferências, ao lado do Tema (claro/escuro), lembrada no servidor (a
   preferência `tema.estilo`). Fora do Clássico, a raiz leva `data-estilo` (gradientes, careta, retro ou cyber) e os
   tokens daquele tema valem por cima dos de sempre (estilosVisuais.css); no Clássico, a raiz fica sem o atributo e nada
   muda. As peças que mudam de forma (o rabisco, o grifo, a claquete, as ilustrações) leem o tema com `useEstiloVisual`.
   O navegador guarda só uma cópia da última escolha, para a tela não piscar no Clássico antes do servidor responder (o
   index.html aplica a mesma chave antes do app carregar); quem manda é a preferência. */

const COPIA = 'promeiro.estilo';

/** Põe o tema na raiz (e a cópia no navegador). */
export function aplicarEstiloVisual(estilo: EstiloVisual) {
  const raiz = document.documentElement;
  if (estilo === 'classico') raiz.removeAttribute('data-estilo');
  else raiz.setAttribute('data-estilo', estilo);
  copiarPreferenciaNoNavegador(COPIA, estilo === 'classico' ? null : estilo);
}

/** O tema na raiz de agora (o que o index.html aplicou da cópia, enquanto a preferência não chega). */
const naRaiz = (): EstiloVisual => (document.documentElement.getAttribute('data-estilo') as EstiloVisual | null) ?? 'classico';

/** Liga a raiz à preferência: a cada mudança das preferências (a chegada do servidor, a escolha no perfil), aplica. */
export function ligarEstiloVisual(): () => void {
  return assinarPreferencias(() => aplicarEstiloVisual(estiloVisual()));
}

/* As peças leem o tema da raiz (que a preferência põe): assim a cópia do navegador vale também para elas, antes do
   servidor responder. */
function assinarRaiz(f: () => void) {
  const o = new MutationObserver(f);
  o.observe(document.documentElement, { attributes: true, attributeFilter: ['data-estilo'] });
  return () => o.disconnect();
}
const noServidor = () => 'classico' as EstiloVisual;

/** O tema de agora, para as peças que mudam de forma por tema (a opção por tema fica dentro da peça). */
export function useEstiloVisual(): EstiloVisual {
  return useSyncExternalStore(assinarRaiz, naRaiz, noServidor);
}

const ICONES: Record<EstiloVisual, NomeIcone> = { classico: 'pena', gradientes: 'brilho', careta: 'quadrado', retro: 'controle', cyber: 'chip' };
/** As opções do estilo, com o ícone de cada um: as das Preferências e as da Vitrine (#445). */
export const OPCOES_DO_ESTILO: OpcaoDaEscolha[] = ESTILOS_VISUAIS.map((e) => ({ id: e.id, nome: e.nome, icone: ICONES[e.id] }));

/** "Estilo", nas Preferências, ao lado do Tema: a `EscolhaNoBalao` (cinco opções não cabem no `SeletorComIcones`, que
    serve para até três). A pílula mostra o ícone e o nome do estilo, na altura do Tema ao lado (sem o `alvoDeToque`,
    que a deixaria mais alta no celular); o balão abre alinhado à pílula, com cada estilo com o ícone e o nome. */
export function EscolhaDoEstilo() {
  const atual = useSyncExternalStore(assinarPreferencias, estiloVisual, estiloVisual);
  return (
    <div className="escolha-estilo">
      <div className="rotulo">Estilo</div>
      <EscolhaNoBalao rotulo="Estilo" valor={atual} opcoes={OPCOES_DO_ESTILO} escolher={(e) => void lembrarEstiloVisual(e as EstiloVisual)} largura={220} pelaEsquerda />
    </div>
  );
}
