/*
 * O redator das Produções sem redator (#598, as Pendências). O redator fica no Roteiro ligado, e o Roteiro de várias
 * Produções (uma por praça) recebe um redator só: dar o redator é um item por Roteiro, com as claquetes no contexto.
 * Grava como a revisão grava: a meta junta só o `redator` e o `revisar` refeito pela regra de toda gravação
 * (`revisarDoRoteiro`), no banco e no documento compartilhado, sem pisar no que quem está com o roteiro aberto mudou. O
 * desfazer grava o redator vazio, como o "Deixar em branco" da revisão. Gravar por aqui não guarda versão no histórico do
 * roteiro (decisão do usuário, 17/12/2026): o rastro é o passo nos Resolvidos.
 */
import { revisarDoRoteiro } from './artes.mjs';

export const DAR_O_REDATOR = 'dar-o-redator';

/**
 * @param deps.metaDoRoteiro (id) => { meta, doc, gravar(parte) } | null (sem o Roteiro): a meta como a revisão a vê agora
 *   (a do banco com a do documento compartilhado por cima) e o texto guardado; `gravar` junta só as chaves de `parte`
 * @param deps.roteiroMudou (id, quem) => avisa a fila e as telas das Produções
 * @returns { tipo, dar }: o tipo do passo; `dar(id, redator, quem)` grava e diz se o Roteiro existe
 */
export function criarRedatorDasPendencias({ metaDoRoteiro, roteiroMudou }) {
  /** o redator do Roteiro ('' sem ele; null sem o Roteiro) */
  const redatorDe = (id) => {
    const r = id ? metaDoRoteiro(id) : null;
    return r ? String(r.meta.redator ?? '').trim() : null;
  };
  function dar(id, redator, quem) {
    const r = id ? metaDoRoteiro(id) : null;
    if (!r) return false;
    r.gravar({ redator, revisar: revisarDoRoteiro({ ...r.meta, redator }, r.doc) });
    roteiroMudou(id, quem);
    return true;
  }
  const tipo = {
    // o Roteiro de várias Produções diz as claquetes de todas
    rotulo: ({ contexto: c }) => `${c.claquetes?.join(', ') ?? `${c.claquete}${c.repetida && c.codigo ? ` (${c.codigo})` : ''}`}: redator ${c.redator}`,
    verbo: () => 'Tirar o redator',
    // tirado por fora (a revisão): voltou à lista
    voltou: ({ alvo }) => redatorDe(alvo) === '',
    conferir({ alvo, marca }) {
      const agora = redatorDe(alvo);
      if (agora === null) return 'O Roteiro não está mais no PROMeiro.';
      return agora === marca ? null : `O redator mudou depois: agora é ${agora}.`;
    },
    desfazer: async ({ alvo }, por) => (dar(alvo, '', por) ? {} : { erro: 'O Roteiro não está mais no PROMeiro.' }),
  };
  return { tipo, dar };
}
