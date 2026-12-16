/* O que mudou no texto desde a leitura do aprovador (#460, decisão 4 do fluxo): o roteiro voltou para aprovação, e a
   folha marca no próprio texto o que entrou e o que saiu desde o texto que ele leu. Trecho por trecho e, no trecho
   mudado, palavra por palavra. Puro: a folha (src/editor/mudancas.ts) transforma isto em marcas, e a faixa conta. */
import { comoDuracao } from './tempoDaChamada';

/**
 * Uma mudança, com o número dela na ordem do texto (as setas da faixa andam por ele).
 * - `mudou`: o trecho `trecho` (o índice no texto de agora) mudou; `entrou` são as faixas [início, fim) das palavras
 *   novas no texto dele, e `saiu`, as palavras que saíram, no lugar `em` do texto de agora;
 * - `novo`: o trecho `trecho` entrou inteiro;
 * - `saiu`: trechos inteiros saíram; ficam antes do trecho `antesDo` do texto de agora (null: no fim).
 */
export type MudancaNoTexto =
  | { n: number; tipo: 'mudou'; trecho: number; entrou: [number, number][]; saiu: { em: number; texto: string }[] }
  | { n: number; tipo: 'novo'; trecho: number }
  | { n: number; tipo: 'saiu'; antesDo: number | null; textos: string[] };

type Passo = { op: 'igual'; i: number; j: number } | { op: 'saiu'; i: number } | { op: 'entrou'; j: number };

/** A maior subsequência comum, como a lista de passos de `a` para `b` (na troca, o que saiu vem antes do que entrou). */
function passos<T>(a: readonly T[], b: readonly T[]): Passo[] {
  const n = a.length;
  const m = b.length;
  const t = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) t[i][j] = a[i] === b[j] ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1]);
  const lista: Passo[] = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) lista.push({ op: 'igual', i: i++, j: j++ });
    else if (t[i + 1][j] >= t[i][j + 1]) lista.push({ op: 'saiu', i: i++ });
    else lista.push({ op: 'entrou', j: j++ });
  }
  while (i < n) lista.push({ op: 'saiu', i: i++ });
  while (j < m) lista.push({ op: 'entrou', j: j++ });
  return lista;
}

const palavrasDe = (t: string) => t.split(/(\s+)/).filter(Boolean);

/** O trecho que mudou, palavra por palavra: onde entrou cada palavra nova e onde fica o que saiu. */
function palavraPorPalavra(antes: string, agora: string) {
  const de = palavrasDe(antes);
  const para = palavrasDe(agora);
  const entrou: [number, number][] = [];
  const saiu: { em: number; texto: string }[] = [];
  let lugar = 0;
  let saindo: string[] = [];
  const soltar = () => {
    const texto = saindo.join('').trim();
    if (texto) saiu.push({ em: lugar, texto });
    saindo = [];
  };
  for (const p of passos(de, para)) {
    if (p.op === 'saiu') {
      saindo.push(de[p.i]);
      continue;
    }
    soltar();
    const palavra = para[p.j];
    if (p.op === 'entrou' && palavra.trim()) entrou.push([lugar, lugar + palavra.length]);
    lugar += palavra.length;
  }
  soltar();
  return { entrou, saiu };
}

/** Dois trechos são o mesmo trecho mudado quando pelo menos metade das palavras do menor ficou. */
function parecidos(a: string, b: string) {
  const pa = a.split(/\s+/).filter(Boolean);
  const pb = b.split(/\s+/).filter(Boolean);
  const iguais = passos(pa, pb).filter((p) => p.op === 'igual').length;
  return iguais > 0 && iguais * 2 >= Math.min(pa.length, pb.length);
}

/** As mudanças de `antes` (os trechos como o aprovador leu) para `agora`, na ordem do texto. */
export function mudancasNoTexto(antes: readonly string[], agora: readonly string[]): MudancaNoTexto[] {
  const lista = passos(antes, agora);
  const mudancas: MudancaNoTexto[] = [];
  for (let k = 0; k < lista.length; ) {
    if (lista[k].op === 'igual') {
      k++;
      continue;
    }
    // os trechos que saíram e entraram juntos são o mesmo trecho mudado; os que sobram saem ou entram inteiros
    const saiu: number[] = [];
    const entrou: number[] = [];
    for (; k < lista.length && lista[k].op !== 'igual'; k++) {
      const p = lista[k];
      if (p.op === 'saiu') saiu.push(p.i);
      else if (p.op === 'entrou') entrou.push(p.j);
    }
    const sobrou: number[] = [];
    entrou.forEach((j, q) => {
      const i = saiu[q];
      if (i !== undefined && parecidos(antes[i], agora[j])) mudancas.push({ n: mudancas.length + 1, tipo: 'mudou', trecho: j, ...palavraPorPalavra(antes[i], agora[j]) });
      else {
        if (i !== undefined) sobrou.push(i);
        mudancas.push({ n: mudancas.length + 1, tipo: 'novo', trecho: j });
      }
    });
    sobrou.push(...saiu.slice(entrou.length));
    if (sobrou.length) {
      const seguinte = entrou.length ? entrou[entrou.length - 1] + 1 : (lista[k] as { j?: number } | undefined)?.j ?? agora.length;
      mudancas.push({ n: mudancas.length + 1, tipo: 'saiu', antesDo: seguinte < agora.length ? seguinte : null, textos: sobrou.map((i) => antes[i]) });
    }
  }
  return mudancas;
}

/** O texto que a aprovação guarda (`textoParaAprovar`: "tipo|texto", um trecho por linha) como a lista dos trechos. */
export const trechosDoTextoGuardado = (texto: string) => (texto ? texto.split('\n').map((l) => l.slice(l.indexOf('|') + 1)) : []);

/** O que a claquete guardada tem e a faixa compara: a praça e a duração. */
export type ClaqueteLida = { praca: string; duracaoAlvoSeg: number | null };

/** "duração 30'' → 45''", "praça RJ → SP" (as duas, com o ·), ou '' quando nada mudou. */
export function mudancaNaClaquete(antes: ClaqueteLida, agora: ClaqueteLida): string {
  const duracao = (s: number | null) => (s ? comoDuracao(s) : 'sem');
  return [
    antes.praca !== agora.praca ? `praça ${antes.praca || 'sem'} → ${agora.praca || 'sem'}` : '',
    (antes.duracaoAlvoSeg ?? null) !== (agora.duracaoAlvoSeg ?? null) ? `duração ${duracao(antes.duracaoAlvoSeg)} → ${duracao(agora.duracaoAlvoSeg)}` : '',
  ]
    .filter(Boolean)
    .join(' · ');
}
