/* Os temas visuais do PROMeiro (#265): a pele do app, escolhida por pessoa no perfil (a preferência `tema.estilo`), ao
   lado do claro/escuro e da textura do papel. O Clássico é o de sempre (a serifa, o grifo, o rabisco, a claquete preta,
   a textura e as ilustrações); os outros só acrescentam: o Gradientes (laranja → rosa → lilás), o Careta (só cinzas,
   tudo em Inter, sem grifo, claquete preta, textura nem ilustração), o Retrô 8-bit (as fontes pixel e nada redondo) e
   o Cyberpunk (o neon e as quinas cortadas). Cada um no claro e no escuro. O layout das telas é
   o mesmo em todos. Regra pura, sem rede; só sintaxe que o Node apaga (o servidor confere a preferência com ela). */

export type EstiloVisual = 'classico' | 'gradientes' | 'careta' | 'retro' | 'cyber';
/** Os cinco, na ordem do perfil, com o nome. */
export const ESTILOS_VISUAIS: readonly { id: EstiloVisual; nome: string }[] = [
  { id: 'classico', nome: 'Clássico' },
  { id: 'gradientes', nome: 'Gradientes' },
  { id: 'careta', nome: 'Careta' },
  { id: 'retro', nome: 'Retrô 8-bit' },
  { id: 'cyber', nome: 'Cyberpunk' },
];
/** Sem escolha: o Clássico. */
export const ESTILO_DE_FABRICA: EstiloVisual = 'classico';
/** A chave das preferências da pessoa com o tema visual. */
export const CHAVE_DO_ESTILO = 'tema.estilo';

/** A recusa do valor da preferência: '' quando vale. */
export const recusaDoEstilo = (valor: unknown): string => (ESTILOS_VISUAIS.some((e) => e.id === valor) ? '' : 'Tema inválido: mande classico, gradientes, careta, retro ou cyber.');
/** O tema que a pessoa escolheu; o que não vale conta como nenhum. */
export const estiloDe = (preferencias: Record<string, unknown> | undefined): EstiloVisual => {
  const v = preferencias?.[CHAVE_DO_ESTILO];
  return recusaDoEstilo(v) ? ESTILO_DE_FABRICA : (v as EstiloVisual);
};

/** A forma do risco sob o que está escolhido (o `Rabisco`, #292): à mão no Clássico, nenhum no Gradientes (o escolhido
    fica só na cor e no peso) e a linha reta no Careta, no Retrô 8-bit e no Cyberpunk. */
export type RiscoDoEstilo = 'mao' | 'nenhum' | 'reto';
export const riscoDoEstilo = (estilo: EstiloVisual): RiscoDoEstilo => (estilo === 'classico' ? 'mao' : estilo === 'gradientes' ? 'nenhum' : 'reto');
