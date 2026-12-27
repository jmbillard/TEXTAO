/** O que se diz quando o pedido não chega ao servidor. */
export const SEM_CONEXAO = 'Sem conexão. Tente de novo quando a internet voltar.';

/** O pedido (ou a leitura da resposta dele) que a rede cortou diz isso em português: o navegador só diz em inglês, cada um
    com o seu texto ("Failed to fetch", "Load failed"). O cancelado e a recusa seguem como vieram. */
export async function semORuidoDaRede<T>(pedido: Promise<T>): Promise<T> {
  try {
    return await pedido;
  } catch (e) {
    throw e instanceof TypeError ? new Error(SEM_CONEXAO, { cause: e }) : e;
  }
}

/** O `fetch`, com a falha da rede em português. */
export const buscar = (endereco: string, init?: RequestInit) => semORuidoDaRede(fetch(endereco, init));
