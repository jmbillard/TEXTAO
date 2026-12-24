/* O que o Montar a pauta de `src/ui` usa de fora de `src/ui`, para a cópia dele num protótipo (a checagem só deixa
   importar de `src/ui` e da base). */
export { devolverADemanda, desfazerADistribuicao, desfazerAPublicacao, distribuirNoDia, escalarNoDia, escolherAClaquete, gravarRascunhoDoDia, jaDistribuida, lerAsClaquetesDoMontar, lerRascunhoDoDia, levarParaAPosicao, marcarAusencia, marcarPendencia, motivoDaClaquete, moverADemanda, noMontar, publicarODia, repetirAEscala } from '../../src/dados/armazenamento';
export { iniciais, primeiroNome } from '../../src/dados/cores';
export { acrescentarDemanda, escalarNa, lugarDaDemanda, moverDemanda, semEscala, tirarDemanda } from '../../src/modelo/distribuir';
export { horarioEntendido, horarioNoPadrao, lerDemanda, lerHorario, situacaoNoDia } from '../../src/modelo/escala';
export { rotuloDaIlha } from '../../src/modelo/ilhas';
export { juntarODia } from '../../src/modelo/juntarODia';
export { nomeComparavel } from '../../src/modelo/ligarPeloNome';
export { diaEHoraEmSaoPaulo, diaEmSaoPaulo, diaVizinho, infoNoPadrao, ROTULO_DA_ETAPA_NA_PAUTA } from '../../src/modelo/pauta';
export { semAcento } from '../../src/modelo/vocabularios';
