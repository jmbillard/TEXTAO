/** O que cada texto lembrado pesa além das letras dele (a entrada no mapa e o resultado). */
const PESO_DA_ENTRADA = 100;

/** Lembra o resultado de uma conta pura sobre um texto, para o mesmo texto não refazer a conta. Só vale para a conta que
    depende do texto e de mais nada: a memória é uma para todos os pedidos. Com o teto (em letras), esquece tudo e
    recomeça: a memória não cresce sem fim. O resultado é repartido entre quem pede: ninguém o muda. */
export function lembrarPeloTexto<T>(conta: (texto: string) => T, teto = 5_000_000): (texto: string) => T {
  const lembrados = new Map<string, T>();
  let peso = 0;
  return (texto) => {
    const ja = lembrados.get(texto);
    if (ja !== undefined) return ja;
    const novo = conta(texto);
    const dele = texto.length + PESO_DA_ENTRADA;
    if (dele > teto) return novo;
    if (peso + dele > teto) {
      lembrados.clear();
      peso = 0;
    }
    lembrados.set(texto, novo);
    peso += dele;
    return novo;
  };
}
