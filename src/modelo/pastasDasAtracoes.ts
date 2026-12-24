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
   Sem ela, o servidor (servidor/cadastros.mjs) é o que as outras atrações mais usam; sem nenhum, o Windows fica com o
   que veio no caminho digitado, só com as barras trocadas. Os tokens do caminho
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

/** O caminho do Mac no campo do Windows (`\Volumes\VFX\…`): a pasta calculada quando nenhum servidor era conhecido. */
export const semServidor = (win: unknown) => /^\\{1,2}Volumes\\/i.test(texto(win));
/** O caminho de rede do Windows, com o servidor de verdade (`\\servidor\VFX\…`). */
export const comServidor = (win: unknown) => texto(win).startsWith('\\\\') && !semServidor(win);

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

/** Os compartilhamentos que as pastas das atrações usam, pela mesma regra: o Projeto no VFX ou no promo_ber, o Output
    no EDIT_IN_PLACE. O Mac monta cada um em /Volumes/<VOLUME>. */
export const COMPARTILHAMENTOS_DAS_PASTAS = [
  { area: 'projeto', volume: 'VFX', mac: '/Volumes/VFX' },
  { area: 'projeto', volume: 'promo_ber', mac: '/Volumes/PROMO_BER' },
  { area: 'output', volume: 'EDIT_IN_PLACE', mac: '/Volumes/EDIT_IN_PLACE' },
] as const;
type Compartilhamento = (typeof COMPARTILHAMENTOS_DAS_PASTAS)[number];

/** As pastas de uma atração como a página lê (o Projeto e o Output, no jeito que o cadastro escreve). */
interface PastasDeUmaAtracao {
  projeto: string;
  saida: string;
}

/** A raiz de uma área num compartilhamento: a pasta que todas as atrações dele dividem. */
export interface RaizDaPasta {
  area: Compartilhamento['area'];
  volume: string;
  caminho: string;
  atracoes: number;
}

/** O caminho em pedaços, com o compartilhamento em que ele está (null fora dos da regra). */
function noCompartilhamento(caminho: string, area: Compartilhamento['area']) {
  const p = caminho.trim().replace(/\\/g, '/');
  const m = /^\/\/([^/]+)\/([^/]+)(\/.*)?$/.exec(p) ?? /^\/Volumes\/()([^/]+)(\/.*)?$/i.exec(p);
  if (!m) return null;
  const c = COMPARTILHAMENTOS_DAS_PASTAS.find((x) => x.area === area && x.volume.toLowerCase() === m[2].toLowerCase());
  if (!c) return null;
  const rede = p.startsWith('//');
  // a pasta de cima: sem a da atração (a última) e sem nada a partir do primeiro token
  const resto = (m[3] ?? '').split('/').filter(Boolean);
  const comToken = resto.findIndex((s) => s.includes('{'));
  const acima = comToken < 0 ? resto.slice(0, -1) : resto.slice(0, comToken);
  return { c, servidor: m[1], rede, raiz: rede ? `//${m[1]}/${m[2]}` : `/Volumes/${m[2]}`, acima };
}

const PASTA_DA_AREA = { projeto: 'projeto', output: 'saida' } as const;

/** As raízes das pastas: em cada compartilhamento de cada área, a parte do caminho que as atrações dele dividem (no
    Windows com a barra dele). Só os compartilhamentos que alguma atração usa, na ordem da regra. */
export function raizesPorCompartilhamento(pastas: readonly PastasDeUmaAtracao[]): RaizDaPasta[] {
  return COMPARTILHAMENTOS_DAS_PASTAS.flatMap((c): RaizDaPasta[] => {
    const nele = pastas.map((p) => noCompartilhamento(p[PASTA_DA_AREA[c.area]], c.area)).filter((x) => x?.c === c);
    if (!nele.length) return [];
    const primeiro = nele[0]!;
    let comum = primeiro.acima;
    for (const x of nele) {
      let i = 0;
      while (i < comum.length && i < x!.acima.length && comum[i].toLowerCase() === x!.acima[i].toLowerCase()) i++;
      comum = comum.slice(0, i);
    }
    const caminho = [primeiro.raiz, ...comum].join('/');
    return [{ area: c.area, volume: c.volume, caminho: primeiro.rede ? caminho.replace(/\//g, '\\') : caminho, atracoes: nele.length }];
  });
}

/** Um compartilhamento das pastas: o caminho de rede no Windows ('' sem o servidor conhecido) e o volume no Mac. */
export interface CompartilhamentoDasPastas {
  area: Compartilhamento['area'];
  volume: string;
  win: string;
  mac: string;
  atracoes: number;
}

/** Os compartilhamentos da regra que alguma atração usa: o servidor do Windows sai dos caminhos de rede das próprias
    atrações (é o da configuração, que a fórmula põe), o Mac sai da regra. */
export function compartilhamentosDasPastas(pastas: readonly PastasDeUmaAtracao[]): CompartilhamentoDasPastas[] {
  return COMPARTILHAMENTOS_DAS_PASTAS.flatMap((c): CompartilhamentoDasPastas[] => {
    const nele = pastas.map((p) => noCompartilhamento(p[PASTA_DA_AREA[c.area]], c.area)).filter((x) => x?.c === c);
    if (!nele.length) return [];
    const servidor = nele.find((x) => x!.rede)?.servidor;
    return [{ area: c.area, volume: c.volume, win: servidor ? `\\\\${servidor}\\${c.volume}` : '', mac: c.mac, atracoes: nele.length }];
  });
}
