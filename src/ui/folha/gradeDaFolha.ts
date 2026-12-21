/* A grade da folha de escrita com a Dock (#612): as colunas (a Dock, o minimapa e a folha, as listas) medidas pela
   largura da janela. A `TelaDeEscrita` põe o resultado no `main` (o estilo e as marcas `data-*` da grade), e o CSS só
   posiciona cada filho na coluna dele, sem `!important`. */
import type { CSSProperties } from 'react';
import { LARGURA_DA_DOCK, type FormaDaDock } from '../Dock';

/** As medidas da escrita de antes da Dock (escrita.css e minimapa.css): a folha fica com a mesma largura, e a Dock
    abre só quando cabe ao lado dela, sem nunca cobrir o texto. */
const LARGURA = 1320;
const RECUO = 32;
const VAO = 24;
const MAPA = 80;
const DOCK = LARGURA_DA_DOCK;
/** A página do modo Folha: uma A4 na tela (escrita.css). */
const FOLHA_FOCADA = 794;
/** A folha mais larga que o app (Jean, 19/12: "a folha está me parecendo muito estreita"): ela fica com a sobra da
    janela, da largura de antes até este máximo. A Dock e as listas não mudam; só a folha cresce. */
const FOLHA_MAXIMA = 960;
/** Abaixo disto, as listas não cabem ao lado da folha (a grade média). */
const LARGA_A_PARTIR = 1180;

const larguraDoLado = (vw: number) => Math.min(340, Math.max(280, 280 + (vw - 1280) * 0.375));
/** O minimapa só aparece com espaço para ele (minimapa.css). */
export const comMapa = (vw: number) => vw >= 1360;
/** A largura da folha antes da Dock. */
const folhaDeAntes = (vw: number) => LARGURA - 2 * RECUO - (comMapa(vw) ? MAPA + VAO : 0) - larguraDoLado(vw) - VAO;
/* O minimapa fica colado na folha, como no app (Jean, 19/12): ele e o vão de 24 px entram na coluna da folha, e só os
   vãos entre as colunas e as bordas crescem com a sobra da janela. */
const recuoDoMapa = (vw: number, mapa: boolean) => (comMapa(vw) && mapa ? MAPA + VAO : 0);
/** As colunas da grade larga: a Dock, a folha (com o minimapa no começo) e as listas. */
function colunas(vw: number, dock: number, semLado: boolean, mapa: boolean): number[] {
  const lado = semLado ? 0 : larguraDoLado(vw) + VAO;
  const sobra = vw - 2 * RECUO - dock - VAO - lado - recuoDoMapa(vw, mapa);
  const folha = recuoDoMapa(vw, mapa) + Math.max(folhaDeAntes(vw), Math.min(FOLHA_MAXIMA, sobra));
  return [dock, folha, semLado ? 0 : larguraDoLado(vw)];
}
/** No modo Folha (focado): a Dock, a folha no meio e o mesmo espaço do outro lado; sem o mapa e sem as listas. */
const colunasDaFolha = (dock: number) => [dock, FOLHA_FOCADA, dock];
const precisa = (cols: number[]) => cols.reduce((a, b) => a + b, 0) + VAO * (cols.length - 1) + 2 * RECUO;

export interface Janela {
  /** a largura da janela */
  vw: number;
  naFolha: boolean;
  /** nenhuma lista à vista */
  semLado: boolean;
  /** o minimapa ligado na Dock */
  mapa: boolean;
}

/** A Dock aberta cabe ao lado da folha, sem cobrir o texto. */
export function cabeADock({ vw, naFolha, semLado, mapa }: Janela): boolean {
  if (naFolha) return vw > 600 && precisa(colunasDaFolha(DOCK.aberta)) <= vw;
  return vw > LARGA_A_PARTIR && precisa(colunas(vw, DOCK.aberta, semLado, mapa)) <= vw;
}

export type Grade = 'faixa' | 'folha' | 'larga' | 'media';

export interface GradeDaFolha {
  grade: Grade;
  /** o estilo do `main`: as colunas e a largura máxima */
  estilo: CSSProperties;
  /** as marcas do `main`, que o CSS da Dock lê */
  dados: Record<string, string | undefined>;
}

/** A grade do `main` para a forma da Dock, a janela e o que está à vista. */
export function gradeDaFolha(janela: Janela & { forma: FormaDaDock; celular: boolean; gaveta: boolean }): GradeDaFolha {
  const { vw, naFolha, semLado, mapa, forma, celular, gaveta } = janela;
  const grade: Grade = celular ? 'faixa' : naFolha ? 'folha' : vw > LARGA_A_PARTIR ? 'larga' : 'media';
  const dock = forma === 'aberta' ? DOCK.aberta : DOCK.recolhida;
  const dados = {
    'data-forma-da-dock': forma,
    'data-grade-da-folha': grade,
    'data-na-folha': naFolha ? '' : undefined,
    'data-sem-lado': semLado ? '' : undefined,
    'data-gaveta': gaveta ? '' : undefined,
  };
  if (grade === 'folha') {
    const cols = colunasDaFolha(dock);
    return { grade, dados, estilo: { gridTemplateColumns: `${cols[0]}px minmax(0, ${FOLHA_FOCADA}px) ${cols[2]}px`, maxWidth: precisa(cols), columnGap: VAO } };
  }
  if (grade === 'media') return { grade, dados, estilo: { gridTemplateColumns: `${DOCK.recolhida}px minmax(0, 1fr)`, columnGap: 18 } };
  if (grade === 'faixa') return { grade, dados, estilo: {} };
  const cols = colunas(vw, dock, semLado, mapa);
  return {
    grade,
    dados,
    estilo: {
      gridTemplateColumns: `${cols[0]}px minmax(0, ${cols[1]}px) ${cols[2]}px`,
      // os vãos de sempre (24 px) e as bordas de 32 px: as listas coladas na folha (Jean, 19/12: a crítica da margem
      // era a sombra das listas, não os vãos da página)
      maxWidth: precisa(cols),
      ['--recuo-do-mapa' as string]: `${recuoDoMapa(vw, mapa)}px`,
    },
  };
}
