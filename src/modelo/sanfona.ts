/* A sanfona da semana (#378): os 7 dias lado a lado, com o dia escolhido largo. As regras puras da peça, que a Pauta
   usa e a Agenda vai usar (#379): a faixa de largura, qual dia fica aberto, as colunas da grade e o rótulo do dia. O
   mesmo módulo serve ao navegador e aos testes: só sintaxe que o Node apaga. */

/** As três faixas: no celular, o seletor e só o dia escolhido; no tablet, a sanfona deitada com o seletor em cima das
    colunas; no computador, a sanfona com o cabeçalho de cada dia e a espiada. */
export type FaixaDaSanfona = 'celular' | 'tablet' | 'computador';

/** Até onde vai o celular e de onde começa o computador, em px (o tablet fica no meio). */
export const ATE_O_CELULAR = 700;
export const DESDE_O_COMPUTADOR = 1240;

export function faixaDaSanfona(largura: number): FaixaDaSanfona {
  if (largura <= ATE_O_CELULAR) return 'celular';
  return largura >= DESDE_O_COMPUTADOR ? 'computador' : 'tablet';
}

/** O dia aberto: o pedido, quando é da semana; senão hoje, quando é da semana; senão o primeiro (a segunda). */
export function diaEscolhidoNaSanfona(dias: readonly string[], pedido: string | null | undefined, hoje: string): string {
  if (pedido && dias.includes(pedido)) return pedido;
  return dias.includes(hoje) ? hoje : dias[0];
}

/** As colunas da grade: o dia aberto (e o espiado, do mesmo tamanho) com o `peso`; os fechados dividem o resto. */
export function colunasDaSanfona(dias: readonly string[], aberto: string, o: { peso: number; espiado?: string | null }): string {
  return dias.map((d) => (d === aberto || d === o.espiado ? `minmax(0, ${o.peso}fr)` : 'minmax(0, 1fr)')).join(' ');
}

const SEMANA = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'];
const vizinho = (iso: string, n: number) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

/** O rótulo do dia: aberto, "Hoje · TER 1/12" (ou "Amanhã", "Ontem"; nos outros, "QUI 3/12"); fechado, "QUA 2/12". */
export function rotuloDoDiaNaSanfona(dia: string, hoje: string, aberto: boolean): string {
  const d = new Date(`${dia}T12:00:00Z`);
  const curto = `${SEMANA[d.getUTCDay()]} ${d.getUTCDate()}/${d.getUTCMonth() + 1}`;
  if (!aberto) return curto;
  const rel = dia === hoje ? 'Hoje' : dia === vizinho(hoje, 1) ? 'Amanhã' : dia === vizinho(hoje, -1) ? 'Ontem' : '';
  return rel ? `${rel} · ${curto}` : curto;
}

/** O texto do dia vazio: no dia que passou, nenhum (o vazio fica em branco); em hoje e nos dias que vêm, o `texto`. */
export const textoDoDiaVazio = (dia: string, hoje: string, texto: string): string => (dia < hoje ? '' : texto);

/** O dia marcado no seletor (#455). Nas colunas (todos os dias à vista, um embaixo de cada célula), o marcado é hoje,
    e numa semana sem hoje, nenhum: o escolhido não aparece (ele é só do celular, um dia por vez). Um dia por vez, o
    marcado é o escolhido. */
export function diaMarcadoNaSanfona(dias: readonly string[], o: { emColunas: boolean; escolhido: string; hoje: string }): string | null {
  if (!o.emColunas) return o.escolhido;
  return dias.includes(o.hoje) ? o.hoje : null;
}

/** A coluna está rolada (a sombra da fenda no alto dela)? Com folga, como as Produções (#452): liga acima de 2 px e,
    ligada, só desliga perto do zero; sem a folga, o vaivém de poucos px ligava e desligava a cada quadro. */
export const roladaComFolga = (estava: boolean, topo: number): boolean => (estava ? topo > 0.5 : topo > 2);
