/* A marca da arte no texto (#343), regras puras e compartilhadas (o navegador e o servidor). Só sintaxe que o Node apaga.
   - A pontuação sobrando: a marca que começa ou termina em ponto, vírgula, dois-pontos, traço ou espaço ganha um aviso
     na revisão, para quem revisa acertar a marca. Nada se limpa sozinho: o aviso traz o "tirar a pontuação", que encolhe
     a marca até o miolo (`pontasQueSobram`), e o roteiro não muda.
   - O dividir: a arte com barras, vírgulas ou reticências se divide nos pedaços (`partesDaArte`), no texto e no card.
   - O endereço é uma coisa só: a marca que toca um endereço (site, @ ou e-mail) pega o endereço inteiro, e as marcas no
     mesmo endereço viram uma arte só (a regra mora em `exportar`, que usa `enderecosNoTexto`). */

/** As pontas que sobram na marca: ponto, vírgula, dois-pontos, o traço (hífen, meia-risca e travessão) e o espaço. */
const PONTA_QUE_SOBRA = /^[\s.,:\-–—]|[\s.,:\-–—]$/u;

/** A marca começa ou termina em pontuação (ou espaço) que não é da arte: ". 1 VAGA NO BBB 27". */
export const pontuacaoSobrando = (textoDaMarca: string): boolean => PONTA_QUE_SOBRA.test(textoDaMarca);

/** O texto da marca sem a pontuação (e o espaço) que sobra nas pontas (#345): ". 1 VAGA" é "1 VAGA". */
export const semAPontaQueSobra = (textoDaMarca: string): string => textoDaMarca.replace(/^[\s.,:\-–—]+|[\s.,:\-–—]+$/gu, '');

/** Quantos caracteres sobram no começo e no fim da marca, as mesmas pontas do aviso: ". 1 VAGA." é { inicio: 2, fim: 1 }. */
export function pontasQueSobram(textoDaMarca: string): { inicio: number; fim: number } {
  const inicio = /^[\s.,:\-–—]*/u.exec(textoDaMarca)![0].length;
  const fim = /[\s.,:\-–—]*$/u.exec(textoDaMarca.slice(inicio))![0].length;
  return { inicio, fim };
}

/** Onde uma arte se divide: barras, vírgulas, ponto e vírgula, dois-pontos, travessões, reticências e fim de frase. */
const RE_DIVISAO = /\s*(?:[/|;,•·]+|:\s|\s[-–—]\s|\.{2,}|…|[.!?](?=\s))\s*/g;

/** Os pedaços de uma arte (início e fim no texto), sem os separadores e sem espaços nas pontas. */
export function partesDaArte(texto: string): { ini: number; fim: number; texto: string }[] {
  const out: { ini: number; fim: number; texto: string }[] = [];
  let ini = 0;
  const fechar = (fim: number) => {
    const bruto = texto.slice(ini, fim);
    const a = bruto.length - bruto.trimStart().length;
    const miolo = bruto.trim();
    if (miolo) out.push({ ini: ini + a, fim: ini + a + miolo.length, texto: miolo });
  };
  for (const m of texto.matchAll(RE_DIVISAO)) {
    if (!m[0].trim()) continue;
    fechar(m.index!);
    ini = m.index! + m[0].length;
  }
  fechar(texto.length);
  return out;
}

/** O aviso, como a revisão escreve. */
export const AVISO_DA_PONTUACAO = 'pontuação sobrando';

/** Os finais de site que o texto da chamada usa (o resto, "ATENÇÃO.ATENÇÃO", não é endereço). */
const FINAIS = 'com|br|net|org|tv|gov|edu|globo|io|app|info|me|co|art|blog|online|site|store|pt|us|uk';
const LETRA = '\\p{L}\\p{N}';
/** O e-mail, o @ da rede e o site (com o http e o caminho); o ponto e a vírgula no fim ficam fora. */
const RE_ENDERECO = new RegExp(
  [
    `[${LETRA}._%+-]+@[${LETRA}-]+(?:\\.[${LETRA}-]+)*\\.(?:${FINAIS})\\b`,
    `(?<![${LETRA}@])@[${LETRA}_]+(?:\\.[${LETRA}_]+)*`,
    `(?:https?:\\/\\/)?(?<![${LETRA}.@])(?:[${LETRA}-]+\\.)+(?:${FINAIS})(?![${LETRA}])(?:\\/[^\\s]*)?`,
  ].join('|'),
  'giu',
);

/** Onde estão os endereços do texto: [ini, fim), sem a pontuação que fecha a frase. */
export function enderecosNoTexto(texto: string): { ini: number; fim: number }[] {
  const out: { ini: number; fim: number }[] = [];
  for (const m of texto.matchAll(RE_ENDERECO)) {
    const inteiro = m[0].replace(/[.,;:!?)\]]+$/u, '');
    if (inteiro.length < 3) continue;
    out.push({ ini: m.index!, fim: m.index! + inteiro.length });
  }
  return out;
}
