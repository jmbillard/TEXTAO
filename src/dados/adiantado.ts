/* As leituras da abertura que saem com o HTML. O script do index.html pede o /api/eu, as cores, o vocabulário e o dado
   da tela do endereço antes de o código chegar; aqui, a primeira leitura de cada caminho pega o que já vem a caminho, em
   vez de pedir outra. Só poupa tempo, nunca segura a tela: o que falhou, veio pela metade ou não chegou em ESPERA_MS é
   largado, e o pedido sai como sempre. E só serve inteiro: com os mesmos cabeçalhos (o perfil local e o "ver como"),
   com o /api/eu adiantado aceito (a pessoa é a mesma em todos), por pouco tempo e antes de qualquer gravação ou aviso de
   mudança. O que mudar entre a leitura e a escuta chega pela versão (`eventos.ts`). */

interface Adiantado {
  /** o corpo inteiro, ou null quando o servidor recusou ou não veio JSON */
  texto: Promise<string | null>;
  parar: () => void;
  /** os cabeçalhos do pedido, em JSON */
  cabecalhos: string;
  em: number;
}
declare global {
  interface Window {
    __adiantado?: Record<string, Adiantado>;
  }
}

const VALE_MS = 15_000;
const ESPERA_MS = 3000;
const DA_PESSOA = '/api/eu';

/** Larga o que ainda não foi usado: daqui em diante, toda leitura é nova. */
export function largarOsAdiantados() {
  if (typeof window === 'undefined' || !window.__adiantado) return;
  const todos = Object.values(window.__adiantado);
  delete window.__adiantado;
  for (const a of todos) a.parar();
}

/** O dado adiantado deste caminho, ou undefined quando não há (ou não serve): aí, pede-se como sempre. */
export async function dadoAdiantado<T>(caminho: string, cabecalhos: Record<string, string>): Promise<T | undefined> {
  const a = typeof window === 'undefined' ? undefined : window.__adiantado?.[caminho];
  if (!a) return undefined;
  delete window.__adiantado![caminho];
  let prazo: ReturnType<typeof setTimeout> | undefined;
  try {
    if (Date.now() - a.em > VALE_MS || a.cabecalhos !== JSON.stringify(cabecalhos)) throw new Error('não serve');
    const tarde = new Promise<null>((ok) => (prazo = setTimeout(() => ok(null), ESPERA_MS)));
    const texto = await Promise.race([a.texto, tarde]);
    if (!texto) throw new Error('não veio');
    return JSON.parse(texto) as T;
  } catch {
    a.parar();
    if (caminho === DA_PESSOA) largarOsAdiantados();
    return undefined;
  } finally {
    clearTimeout(prazo);
  }
}
