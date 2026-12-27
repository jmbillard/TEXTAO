/*
 * Uma leitura cara do banco, guardada enquanto nada do que ela lê muda. A marca é a versão das mudanças
 * (servidor/mudancas.mjs): os gatilhos a sobem na mesma gravação, venha ela de onde vier, então a leitura seguinte à
 * gravação já é a nova. Não há validade nem limpeza a chamar. O que se lê aqui tem de estar nos gatilhos
 * (o que não está usa a `criarLeituraDoBancoInteiro`).
 */

/** Quantas leituras diferentes ficam (o dia da Pauta que cada pessoa abriu). */
const LEITURAS = 12;

/** A versão do banco inteiro: muda com qualquer escrita (o `total_changes()` desta conexão e o `data_version` das
    outras). */
export function criarVersaoDoBanco(db) {
  const daqui = db.prepare('SELECT total_changes() AS n');
  const dasOutras = db.prepare('PRAGMA data_version');
  return () => `${daqui.get().n}|${dasOutras.get().data_version}`;
}

/** @param outros () => [...] o que não é do banco e muda a leitura, comparado por referência */
export function criarLeituraGuardada(db, outros = () => []) {
  let versao = null;
  let marca = [];
  const lidas = new Map();
  return {
    /** Antes dos gatilhos existirem (a subida, o banco solto nos testes), nada é guardado. */
    ligar: (v) => void (versao = v),
    /** O resultado é repartido entre os pedidos: ninguém o muda. */
    ler(chave, conta) {
      // no meio de uma transação, a marca pode voltar atrás com ela
      if (!versao || db.isTransaction) return conta();
      const agora = [versao(), ...outros()];
      if (agora.some((x, i) => x !== marca[i])) lidas.clear();
      marca = agora;
      if (!lidas.has(chave)) {
        if (lidas.size >= LEITURAS) lidas.delete(lidas.keys().next().value);
        lidas.set(chave, conta());
      }
      return lidas.get(chave);
    },
  };
}

/** A leitura guardada do que não está nos gatilhos: vale até a próxima escrita em qualquer tabela. */
export function criarLeituraDoBancoInteiro(db, outros) {
  const guardada = criarLeituraGuardada(db, outros);
  guardada.ligar(criarVersaoDoBanco(db));
  return guardada;
}
