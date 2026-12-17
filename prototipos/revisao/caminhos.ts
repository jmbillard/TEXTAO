/* Os caminhos das Pendências: no sistema de quem vê, e curtos quando parados. A troca é a do app (`caminhoNoSistema`,
   sobre o `nosDoisSistemas`); aqui só se escolhe o sistema e se corta a raiz para mostrar. */
import { caminhoNoSistema, ehMac, servidoresDosCaminhos } from '../../src/ui/util';
import { ATRACOES, PASTAS_CONHECIDAS } from './dados';

/** O sistema de quem vê: o do navegador (o `ehMac` do app) ou, para testar o outro, `sistema=mac` ou `sistema=win` no endereço. */
const noEndereco = typeof location === 'undefined' ? null : new URLSearchParams(location.hash.slice(1)).get('sistema');
export const SISTEMA: 'win' | 'mac' = noEndereco === 'mac' || noEndereco === 'win' ? noEndereco : ehMac ? 'mac' : 'win';
/** O servidor de cada volume, tirado dos caminhos de rede que as atrações já têm ou sugerem. */
const SERVIDORES = servidoresDosCaminhos([...PASTAS_CONHECIDAS, ...ATRACOES.flatMap((a) => [a.palpites.projeto?.valor ?? '', a.palpites.output?.valor ?? ''])]);

export const noSistema = (caminho: string) => caminhoNoSistema(caminho, SISTEMA, SERVIDORES);
export const PASTAS = PASTAS_CONHECIDAS.map(noSistema);

/** O fim do caminho, para o campo parado: a raiz, seja de qual servidor for, vira reticências, e fica a última pasta. */
export function fimDoCaminho(caminho: string): string {
  const barra = caminho.includes('\\') ? '\\' : '/';
  const partes = caminho.split(/[\\/]/).filter(Boolean);
  if (partes.length < 3) return caminho;
  return `…${barra}${partes[partes.length - 1]}${/[\\/]$/.test(caminho) ? barra : ''}`;
}
