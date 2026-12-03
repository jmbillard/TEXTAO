/* As pastas das atrações calculadas pelo PROMeiro (#432, ADR 0013): a mesma regra das fórmulas da tabela de atrações
   do Teable. A atração guarda as pastas digitadas, uma por área (#220), nos campos de texto `projeto` e `output` (é o
   que o Padeiro manda na atração nova, #144, e o que a ficha grava); delas saem os caminhos no Windows e no Mac
   (projeto_win, projeto_mac, output_win, output_mac) e o ano de cada uma (ano_projeto, ano_output), que o card, o
   Hoje e o Padeiro leem.

   A regra, como as fórmulas de lá:
   - projeto_win: as barras viram "\"; tudo até "\VFX\" vira "\\<servidor do VFX>\VFX\"; depois, tudo até
     "\promo_ber\" (ou "\PROMO_BER\") vira "\\<servidor do PROMO_BER>\promo_ber\";
   - projeto_mac: as barras viram "/"; tudo até "/VFX/" vira "/Volumes/VFX/"; depois, tudo até "/promo_ber/" (ou
     "/PROMO_BER/") vira "/Volumes/PROMO_BER/";
   - output_win: as barras viram "\"; tudo até "_PLACE\" vira "\\<servidor do VFX>\EDIT_IN_PLACE\";
   - output_mac: as barras viram "/"; tudo até "_PLACE/" vira "/Volumes/EDIT_IN_PLACE/";
   - ano_projeto e ano_output: os 4 caracteres a partir do primeiro "20" do campo ('' sem ele).
   "Tudo até" é guloso, como o ".*" do regex (com duas ocorrências, vale a última). Os nomes dos servidores são de
   máquinas de verdade: vêm da configuração (PASTAS_SERVIDOR_VFX e PASTAS_SERVIDOR_PROMO_BER), nunca do código.
   Sem o servidor, o Windows fica com o que veio no caminho digitado, só com as barras trocadas. Os tokens do caminho
   (#244) ficam no valor calculado: o card e a ficha os preenchem na hora de mostrar (tokensDoCaminho.ts). Só sintaxe que o Node apaga (o servidor usa). */

/** Os servidores das pastas (os da configuração; '' sem ele). */
export interface ServidoresDasPastas {
  vfx?: string;
  promoBer?: string;
}

/** As áreas das pastas: o campo digitado e os calculados. */
export const PASTAS_DAS_ATRACOES = [
  { area: 'projeto', campo: 'projeto', win: 'projeto_win', mac: 'projeto_mac', ano: 'ano_projeto' },
  { area: 'output', campo: 'output', win: 'output_win', mac: 'output_mac', ano: 'ano_output' },
] as const;

/** Os campos que o PROMeiro calcula (nunca se digitam). */
export const CAMPOS_CALCULADOS: readonly string[] = PASTAS_DAS_ATRACOES.flatMap((p) => [p.win, p.mac, p.ano]);

const texto = (v: unknown) => (v === null || v === undefined || typeof v === 'object' ? '' : String(v).trim());
/** O servidor como vai no caminho de rede: sem as barras em volta. */
const servidor = (s: string | undefined) => String(s ?? '').trim().replace(/^[\\/]+|[\\/]+$/g, '');

const comBarraWin = (s: string) => s.replace(/\//g, '\\');
const comBarraMac = (s: string) => s.replace(/\\/g, '/');

/** Os caminhos do Projeto, como as fórmulas projeto_win e projeto_mac. */
function doProjeto(p: string, s: ServidoresDasPastas) {
  let win = comBarraWin(p);
  const vfx = servidor(s.vfx);
  const promoBer = servidor(s.promoBer);
  if (vfx) win = win.replace(/^.*\\VFX\\/, () => `\\\\${vfx}\\VFX\\`);
  if (promoBer) win = win.replace(/^.*\\(promo_ber|PROMO_BER)\\/, () => `\\\\${promoBer}\\promo_ber\\`);
  const mac = comBarraMac(p)
    .replace(/^.*\/VFX\//, '/Volumes/VFX/')
    .replace(/^.*\/(promo_ber|PROMO_BER)\//, '/Volumes/PROMO_BER/');
  return { win, mac };
}

/** Os caminhos do Output, como as fórmulas output_win e output_mac. */
function doOutput(p: string, s: ServidoresDasPastas) {
  const vfx = servidor(s.vfx);
  const win = vfx ? comBarraWin(p).replace(/^.*_PLACE\\/, () => `\\\\${vfx}\\EDIT_IN_PLACE\\`) : comBarraWin(p);
  const mac = comBarraMac(p).replace(/^.*_PLACE\//, '/Volumes/EDIT_IN_PLACE/');
  return { win, mac };
}

/** O ano do caminho, como a fórmula: os 4 caracteres a partir do primeiro "20" ('' sem ele). */
export function anoDoCaminho(p: string): string {
  const i = p.indexOf('20');
  return i < 0 ? '' : p.slice(i, i + 4);
}

/**
 * Os campos calculados das pastas digitadas que vieram em `f`: só as áreas cujo campo está em `f` (o que não veio
 * fica como estava). A pasta apagada ('' ou null) apaga os calculados (null), e o ano vazio também sai (null).
 */
export function pastasCalculadas(f: Record<string, unknown>, servidores: ServidoresDasPastas = {}): Record<string, string | null> {
  const saida: Record<string, string | null> = {};
  for (const p of PASTAS_DAS_ATRACOES) {
    if (!(p.campo in f)) continue;
    const digitada = texto(f[p.campo]);
    if (!digitada) {
      saida[p.win] = saida[p.mac] = saida[p.ano] = null;
      continue;
    }
    const c = p.area === 'projeto' ? doProjeto(digitada, servidores) : doOutput(digitada, servidores);
    saida[p.win] = c.win;
    saida[p.mac] = c.mac;
    saida[p.ano] = anoDoCaminho(digitada) || null;
  }
  return saida;
}
