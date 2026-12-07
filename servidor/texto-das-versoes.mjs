import { createHash } from 'node:crypto';

/* #506: a marca do texto de cada versão guardada, lembrada. A lista das versões (a linha do tempo da revisão, o texto do
   card, a escrita na linha do tempo da Produção) compara o texto de cada versão com o da anterior (#401), e tirar o texto
   de uma versão é exportar o roteiro inteiro: com as 200 versões de um roteiro grande, cada leitura levava meio segundo
   de CPU, com o servidor parado, a cada vez que um card abria. A versão guardada não muda (só se insere), então o texto
   dela é tirado uma vez só; fica guardada a marca (o SHA-1), que basta para comparar, e não o texto. */

/**
 * @param {{ calcular: (meta: string, doc: string) => string | null, limite?: number }} opcoes `calcular`: o texto corrido
 *   da versão (o JSON da meta e do doc como estão no banco), ou null quando não lê; `limite`: quantas versões lembrar (as
 *   mais antigas saem primeiro)
 */
export function memoDoTextoDasVersoes({ calcular, limite = 5000 }) {
  const guardadas = new Map();
  return {
    /**
     * A marca do texto da versão: iguais só quando o texto é igual. A chave leva o `criado_em`: o roteiro apagado e
     * criado de novo com o mesmo id recomeça do n 1, com outra data.
     * @param {string} roteiro
     * @param {{ n: number, criado_em: string }} v
     * @param {() => { meta: string, doc: string } | undefined} ler o JSON da versão, só quando ainda não foi lembrada
     */
    marca(roteiro, v, ler) {
      const chave = `${roteiro}\u0000${v.n}\u0000${v.criado_em}`;
      let m = guardadas.get(chave);
      if (m === undefined) {
        const lida = ler();
        const texto = lida ? calcular(lida.meta, lida.doc) : null;
        // a que não lê vale só por ela mesma (nunca igual à vizinha), como antes
        m = texto == null ? `#${v.n}` : createHash('sha1').update(texto).digest('base64');
        guardadas.set(chave, m);
        if (guardadas.size > limite) guardadas.delete(guardadas.keys().next().value);
      }
      return m;
    },
  };
}
