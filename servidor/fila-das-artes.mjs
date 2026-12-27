import { chaveDeArte } from '../src/modelo/diferencas.ts';
import { artesAgrupadas } from './trello.mjs';

/**
 * Um pedido por vez para a mesma arte do mesmo card. O pedido escreve no Trello antes de gravar no PROMeiro, e quem repete
 * antes disso (a tela desistiu de esperar, outra pessoa) mandaria tudo de novo: a arte ficaria duas vezes no checklist. Os
 * de artes diferentes seguem juntos.
 * @param producoes o módulo das Produções (servidor/producoes.mjs)
 * @returns (producao, nomes das artes, fazer) => o que o `fazer` devolver
 */
export function criarFilaDasArtes({ producoes }) {
  const aCaminho = new Set();
  return async function naVezDaArte(producao, nomes, fazer) {
    const pedidas = nomes.filter((n) => typeof n === 'string').map(chaveDeArte);
    // a arte de vários tipos ("HOJE") e os itens dela ("HOJE (RDP)") são a mesma
    const grupos = artesAgrupadas(producoes.uma(producao)?.artes ?? []).map((g) => [g.nome, ...g.itens].map(chaveDeArte));
    const chaves = new Set([...pedidas, ...grupos.filter((g) => g.some((k) => pedidas.includes(k))).flat()]);
    const antes = [...aCaminho].filter((p) => p.producao === producao && [...p.chaves].some((k) => chaves.has(k))).map((p) => p.acabou);
    let acabar;
    const este = { producao, chaves, acabou: new Promise((ok) => (acabar = ok)) };
    aCaminho.add(este);
    try {
      await Promise.all(antes);
      return await fazer();
    } finally {
      aCaminho.delete(este);
      acabar();
    }
  };
}
