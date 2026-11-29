/* A textura do papel (#262): as folhas do PROMeiro (a do roteiro, a da ficha, a tira de rascunho…) com as fibras e o
   grão, ou lisas, com o fundo claro e a sombra. A escolha fica por pessoa (a preferência `papel.textura`), no perfil,
   junto do tema; sem escolha, com a textura. Regra pura, sem rede; só sintaxe que o Node apaga (o servidor confere a
   preferência com ela). */

export type TexturaDoPapel = 'com' | 'sem';
export const TEXTURAS_DO_PAPEL: readonly TexturaDoPapel[] = ['com', 'sem'];
/** Sem escolha: com a textura. */
export const TEXTURA_DE_FABRICA: TexturaDoPapel = 'com';
/** A chave das preferências da pessoa com a textura do papel. */
export const CHAVE_DA_TEXTURA = 'papel.textura';

/** A recusa do valor da preferência: '' quando vale. */
export const recusaDaTextura = (valor: unknown): string => ((TEXTURAS_DO_PAPEL as readonly unknown[]).includes(valor) ? '' : 'Textura do papel inválida: mande com ou sem.');
/** A textura que a pessoa escolheu; a que não vale conta como nenhuma. */
export const texturaDe = (preferencias: Record<string, unknown> | undefined): TexturaDoPapel => {
  const v = preferencias?.[CHAVE_DA_TEXTURA];
  return recusaDaTextura(v) ? TEXTURA_DE_FABRICA : (v as TexturaDoPapel);
};
