/* Os blocos de decupagem (#228): as linhas do roteiro que apontam um trecho do bruto pelo bloco e pelo timecode
   ("BL 01 - 00:08:23:18 - 00:08:29:20", "BL 03 - 00:03:39:26 no palco") viram a lista da lateral do roteiro aberto,
   na ordem do texto. Uma regra pura: quem usa passa o texto de cada trecho e onde ele está na folha. */

/** Um trecho do texto: o que ele diz e onde está (a posição no documento, para levar à linha). */
export interface TrechoDoTexto {
  texto: string;
  onde: number;
}

/** Um bloco de decupagem: o número, o rótulo no padrão ("BL 01"), a entrada, a saída ('' sem ela) e a observação. */
export interface BlocoDaDecupagem {
  bloco: number;
  rotulo: string;
  entrada: string;
  saida: string;
  observacao: string;
  onde: number;
}

/** O timecode HH:MM:SS:FF, sem mais um número colado. */
const TC = String.raw`(\d{2}:\d{2}:\d{2}:\d{2})(?![:\d])`;
/** "BL1", "BL 01", "bl 2"; o separador (hífen, meia-risca, travessão ou dois-pontos), a entrada e, se houver, a saída
    (depois de um traço, "a" ou "até"). */
const BLOCO = new RegExp(String.raw`\bBL\s*(\d{1,3})(?!\d)\s*[-–—:]?\s*${TC}(?:(?:\s*[-–—]\s*|\s+(?:a|até)\s+)${TC})?`, 'giu');
/** O que sobra entre o timecode e a observação: os separadores e os espaços. */
const SOBRA = /^[\s\-–—:,;.]+|[\s\-–—:,;]+$/gu;

/** Os blocos de decupagem do texto, na ordem em que aparecem; cada linha do trecho conta à parte. */
export function blocosDaDecupagem(trechos: readonly TrechoDoTexto[]): BlocoDaDecupagem[] {
  const blocos: BlocoDaDecupagem[] = [];
  for (const { texto, onde } of trechos) {
    for (const linha of texto.split('\n')) {
      const achados = [...linha.matchAll(BLOCO)];
      achados.forEach((m, i) => {
        const fim = (m.index ?? 0) + m[0].length;
        const ate = achados[i + 1]?.index ?? linha.length;
        const bloco = Number(m[1]);
        blocos.push({ bloco, rotulo: `BL ${String(bloco).padStart(2, '0')}`, entrada: m[2], saida: m[3] ?? '', observacao: linha.slice(fim, ate).replace(SOBRA, ''), onde });
      });
    }
  }
  return blocos;
}
