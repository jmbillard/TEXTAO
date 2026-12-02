/* A linha do tempo da lateral da revisão (#414): começa recolhida, só com o rótulo e a contagem; um toque abre, e a
   escolha fica lembrada por pessoa em qualquer aparelho (as preferências, #101). Regras puras, as mesmas no servidor
   (que confere a chave) e no navegador. */

/** A preferência da pessoa: true quando ela deixou a linha do tempo da revisão aberta. */
export const CHAVE_DO_TEMPO_DA_REVISAO = 'revisao.tempo.aberta';

/** Sem escolha, a linha do tempo fica recolhida. */
export const tempoDaRevisaoAbertoDe = (preferencias: Record<string, unknown> | undefined): boolean => preferencias?.[CHAVE_DO_TEMPO_DA_REVISAO] === true;

/** O motivo de recusar o valor da preferência, ou null quando ele vale (só true ou false). */
export const recusaDoTempoDaRevisao = (valor: unknown): string | null => (typeof valor === 'boolean' ? null : 'A linha do tempo da revisão fica aberta (true) ou recolhida (false).');
