/* O pedido que ficou sem resposta (#645): a rede caiu, ou o servidor falhou no meio. Pode ter valido, e a tela só diz
   que foi, ou que não foi, depois de ouvir isso do servidor. */

const esperar = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
/** O pedido preso na rede ruim não segura a tentativa seguinte. */
const PEDIDO_PRESO_MS = 4000;
export const semPrender = <T,>(p: Promise<T>) => Promise.race([p, esperar(PEDIDO_PRESO_MS).then<T>(() => Promise.reject(new Error('O pedido ficou preso.')))]);
/** O servidor respondeu que não; sem o status (a rede) ou com a falha dele, não dá para saber. */
export const recusou = (e: unknown) => {
  const status = (e as { status?: number }).status ?? 0;
  return status >= 400 && status < 500;
};

/** Até quando perguntar; depois disso, a tela fica com "não sei". */
const DESISTIR_MS = 120_000;
/** O tempo que uma queda curta tem para voltar antes de a tela dizer que não sabe. */
const AVISAR_MS = 5000;
const PERGUNTAR_MS = 1000;

export class SemSaberSeValeu extends Error {
  constructor() {
    super('Sem conexão: não sei se valeu. Recarregue a página antes de tentar de novo.');
  }
}

/**
 * Manda e, sem a resposta, pergunta ao servidor como ficou.
 * @param valeu pergunta ao servidor: true, ou o motivo de não ter valido
 * @param semSaber a resposta está demorando: a hora de dizer que não sabe
 * @returns `resposta` (null quando valeu e a resposta se perdeu) e `tarde`, quando a tela já tinha dito que não sabia;
 *   lança a recusa, ou `SemSaberSeValeu`
 */
export async function mandarEConfirmar<T>(mandar: () => Promise<T>, valeu: () => Promise<true | { motivo?: string }>, semSaber: () => void): Promise<{ resposta: T | null; tarde: boolean }> {
  try {
    return { resposta: await mandar(), tarde: false };
  } catch (e) {
    if (recusou(e)) throw e;
  }
  let naos = 0;
  let tarde = false;
  for (const desde = Date.now(); Date.now() - desde < DESISTIR_MS; ) {
    await esperar(PERGUNTAR_MS);
    const r = await semPrender(valeu()).catch(() => null);
    if (r === true) return { resposta: null, tarde };
    // o pedido ainda pode estar a caminho: vale o segundo "não"
    if (r && ++naos > 1) throw new Error(r.motivo || 'a ligação com o servidor caiu. Tente de novo.');
    if (!r && !tarde && Date.now() - desde >= AVISAR_MS) {
      tarde = true;
      semSaber();
    }
  }
  throw new SemSaberSeValeu();
}
