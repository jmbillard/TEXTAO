/* As propostas da passada das telas (protótipo `passada-das-telas`): a peça desenha o "depois" da proposta ligada; sem
   nenhuma (o app), nada muda. Aprovada, a proposta vira o desenho da peça e sai daqui. */
import { createContext, useContext } from 'react';

export type PropostaDaPassada = 'fila' | 'sessoes' | 'roteiros' | 'revisao' | 'configuracao' | 'sistema' | 'design' | 'atalhos';

export const PassadaDasTelas = createContext<ReadonlySet<PropostaDaPassada>>(new Set());
/** A proposta está ligada? */
export const usePassada = (proposta: PropostaDaPassada) => useContext(PassadaDasTelas).has(proposta);
