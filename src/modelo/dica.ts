/**
 * A Dica (#502), a parte pura: onde o balão fica, quando ele não abre (o `title` que só repete o texto à vista) e o
 * atalho que vai no chip à parte. Quem mede a página e desenha é `src/ui/Dica.tsx`.
 */

/** Com o mouse parado em cima, quanto a Dica espera para abrir. */
export const ESPERA_MS = 400;
/** Depois de uma Dica fechar, por quanto tempo a próxima abre na hora, seca (passar de um botão para o vizinho). */
export const QUENTE_MS = 500;
/** A distância mínima do balão até a borda da janela. */
export const MARGEM = 8;
/** O vão entre o botão e o balão (a setinha mora nele). */
export const VAO = 10;
/** O raio do balão: a setinha nunca entra no canto arredondado. */
export const RAIO = 9;
/** Meia largura da setinha (o quadrado girado de 10 px) mais a folga. */
const MEIA_SETA = 7;

export type ComoAbriu = 'mouse' | 'foco' | 'toque';
export type LadoDaDica = 'baixo' | 'cima' | 'direita';

export interface CaixaDoAlvo {
  top: number;
  bottom: number;
  left: number;
  width: number;
}

export interface LugarDaDica {
  top: number;
  left: number;
  lado: LadoDaDica;
  /** onde a ponta da setinha fica, em px a partir da esquerda do balão (ao lado, a partir do alto) */
  seta: number;
}

const limitar = (v: number, de: number, ate: number) => Math.max(de, Math.min(v, ate));

/**
 * Onde o balão fica: embaixo do alvo (no toque, em cima, porque o dedo cobre o que fica embaixo dele), centrado nele;
 * vira para o outro lado quando não cabe, e nunca chega a menos de `MARGEM` das bordas da janela. A setinha aponta para
 * o meio do alvo, presa fora do canto arredondado.
 * @param prefere o lado que o botão pede (#521, o `data-dica-lado`: o recolher da Dock, que não cobre o seletor embaixo);
 *   vale quando cabe
 */
export function lugarDaDica(alvo: CaixaDoAlvo, balao: { largura: number; altura: number }, janela: { largura: number; altura: number }, como: ComoAbriu, prefere?: LadoDaDica): LugarDaDica {
  const { largura: w, altura: h } = balao;
  // ao lado, à direita (P26 do teste de uso, 20/12/2026: o ícone do fim da linha de uma lista, que embaixo cobriria a
  // linha seguinte); no toque e sem lugar à direita, embaixo ou em cima, como os outros
  if (prefere === 'direita' && como !== 'toque' && alvo.left + alvo.width + VAO + w <= janela.largura - MARGEM) {
    const meio = (alvo.top + alvo.bottom) / 2;
    const top = limitar(meio - h / 2, MARGEM, janela.altura - MARGEM - h);
    return { top, left: alvo.left + alvo.width + VAO, lado: 'direita', seta: limitar(meio - top, RAIO, Math.max(RAIO, h - RAIO)) };
  }
  const cabeEmbaixo = alvo.bottom + VAO + h <= janela.altura - MARGEM;
  const cabeEmCima = alvo.top - VAO - h >= MARGEM;
  let lado: LadoDaDica;
  if (!cabeEmbaixo && !cabeEmCima) lado = janela.altura - alvo.bottom >= alvo.top ? 'baixo' : 'cima';
  else if (prefere === 'cima' || (como === 'toque' && prefere !== 'baixo')) lado = cabeEmCima ? 'cima' : 'baixo';
  else lado = cabeEmbaixo ? 'baixo' : 'cima';
  const top = limitar(lado === 'baixo' ? alvo.bottom + VAO : alvo.top - VAO - h, MARGEM, janela.altura - MARGEM - h);
  const centro = alvo.left + alvo.width / 2;
  const left = limitar(centro - w / 2, MARGEM, janela.largura - MARGEM - w);
  const seta = limitar(centro - left, RAIO + MEIA_SETA, Math.max(RAIO + MEIA_SETA, w - RAIO - MEIA_SETA));
  return { top, left, lado, seta };
}

const junto = (t: string) => t.replace(/\s+/g, ' ').trim();

/**
 * O `title` só repete o texto que já está inteiro à vista: a Dica não abre (ela não diria nada de novo). Com o texto
 * cortado (as reticências), ela abre.
 * @param cortado o texto passa da caixa (medido com um `Range` na página)
 */
export function repeteOTexto(titulo: string, textoAVista: string, cortado: boolean): boolean {
  return !cortado && junto(titulo) === junto(textoAVista);
}

/** As teclas que a Dica mostra no chip: Esc, Enter, Tab, as combinações com modificador e um sinal só ("?", "/"). */
const TECLA = /^(.*\S)\s*\(((?:Esc|Enter|Tab|Del|Ctrl|Alt|Shift|⌘|⌥|⇧)(?:\s*\+\s*[^\s()]{1,6})*|[^\sA-Za-z0-9()])\)$/;

/** "Fechar a Produção (Esc)" → ["Fechar a Produção", "Esc"]: o atalho vai no chip à parte. Sem atalho, a tecla é null. */
export function separarATecla(texto: string): [string, string | null] {
  const m = texto.match(TECLA);
  return m ? [m[1], m[2]] : [texto, null];
}
