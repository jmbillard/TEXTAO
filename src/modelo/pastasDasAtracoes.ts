/* As pastas das atrações calculadas pelo PROMeiro (#432, ADR 0013): a mesma regra que, com o Teable, é fórmula lá.
   A atração guarda as pastas digitadas, uma por área (#220), nos campos `projeto` e `output` (é o que o Padeiro manda
   na atração nova, #144, e o que a ficha grava); delas saem os caminhos no Windows e no Mac (projeto_win,
   projeto_mac, output_win, output_mac), que o card, o Hoje e o Padeiro leem.

   A troca é a mesma dos caminhos da arte (caminhosDaArte.ts, nosDoisSistemas): o caminho de rede (\\servidor\VOLUME\…
   ou //servidor/VOLUME/…) dá os dois; o volume montado do Mac (/Volumes/VOLUME/…) dá o Windows quando o servidor do
   volume já aparece numa pasta de rede de outra atração. Os tokens do caminho (#244) ficam no valor calculado: o card
   e a ficha os preenchem na hora de mostrar (tokensDoCaminho.ts), como já faziam com o valor da fórmula.

   O que não se confirmou sem o Teable de verdade (flag do #432): a fórmula de lá não está escrita no repositório; a
   regra foi reconstruída pelos exemplos dos testes (o campo digitado igual ao _win no caminho de rede). Só sintaxe
   que o Node apaga (o servidor usa). */

import { nosDoisSistemas, servidoresDosCaminhos } from './caminhosDaArte.ts';

/** As áreas das pastas: o campo digitado e os dois calculados. */
export const PASTAS_DAS_ATRACOES = [
  { area: 'projeto', campo: 'projeto', win: 'projeto_win', mac: 'projeto_mac' },
  { area: 'output', campo: 'output', win: 'output_win', mac: 'output_mac' },
] as const;

/** Os campos que o PROMeiro calcula (nunca se digitam). */
export const CAMPOS_CALCULADOS: readonly string[] = PASTAS_DAS_ATRACOES.flatMap((p) => [p.win, p.mac]);

const texto = (v: unknown) => (v === null || v === undefined || typeof v === 'object' ? '' : String(v).trim());

/** O servidor de cada volume, das pastas de rede das atrações dadas (os campos calculados ou os digitados). */
export function servidoresDasAtracoes(atracoes: readonly Record<string, unknown>[]): Record<string, string> {
  return servidoresDosCaminhos(atracoes.flatMap((f) => PASTAS_DAS_ATRACOES.flatMap((p) => [texto(f[p.win]), texto(f[p.campo])])).filter(Boolean));
}

/**
 * Os caminhos calculados das pastas digitadas que vieram em `f`: só as áreas cujo campo está em `f` (o que não veio
 * fica como estava). A pasta apagada ('' ou null) apaga os dois calculados (null).
 * @param servidores { volume em minúsculas: servidor } (servidoresDasAtracoes)
 */
export function pastasCalculadas(f: Record<string, unknown>, servidores: Record<string, string> = {}): Record<string, string | null> {
  const saida: Record<string, string | null> = {};
  for (const p of PASTAS_DAS_ATRACOES) {
    if (!(p.campo in f)) continue;
    const n = nosDoisSistemas(texto(f[p.campo]), servidores);
    saida[p.win] = n ? n.win : null;
    saida[p.mac] = n ? n.mac : null;
  }
  return saida;
}
