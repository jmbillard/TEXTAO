/* Os caminhos do card aberto universal (#233): a saída da arte (o output, onde a arte fica e de onde a edição pega) e
   o projeto (o `.aep`), por enquanto só pelo cadastro das atrações (as pastas da atração: os campos de
   TEABLE_CAMPOS_CAMINHO que começam com output e projeto). O projeto é o `.aep` da claquete, sem o código das versões,
   dentro da pasta de projetos da atração. Sem atração (ou sem a pasta), o pedaço que falta aparece marcado ("atração"),
   depois da raiz conhecida (a pasta de cima mais comum entre as atrações), e o caminho não se copia.
   O caminho aparece no sistema de quem vê (o Windows sem saber); a pasta que só existe no outro fica nele.
   Regra pura, sem rede; só sintaxe que o Node apaga (o servidor usa as pastas e as raízes). */

import { nomeDaPastaDaBase } from './basesDaEdicao.ts';
import { nosDoisSistemas } from './caminhosDaArte.ts';
import { nomeSemOCodigo } from './versoesDoRoteiro.ts';
import { preencherTokens, temTokens, type ContextoDosTokens } from './tokensDoCaminho.ts';

export type Sistema = 'win' | 'mac';

/** As pastas de uma atração (no jeito que o cadastro escreve, o do Windows); '' na que ela não tem. */
export interface PastasDaAtracao {
  saida: string;
  projeto: string;
}

/** Uma parte do caminho: `fim` é a última, em destaque; `falta`, o pedaço que não se sabe (tracejado). */
export interface ParteDoCaminho {
  texto: string;
  fim?: true;
  falta?: true;
}

export interface CaminhoDoCard {
  partes: ParteDoCaminho[];
  completo: boolean;
  /** o caminho para copiar ('' quando falta algum pedaço) */
  texto: string;
  /** o sistema em que o caminho está (o de quem vê ou, sem ele, o outro) */
  sistema: Sistema;
}

/** O que o cadastro escreve quando não sabe o caminho não é pasta. */
const SEM_CAMINHO = /^(cole_aqui_o_caminho|caminho_nao_encontrado)$/;
const pasta = (v: unknown) => {
  const t = String(v ?? '').trim();
  return t && !SEM_CAMINHO.test(t) ? t : '';
};

/** As pastas da atração pelos campos de caminho do cadastro: o primeiro que começa com output (a saída) e com projeto
    (o projeto), o do Windows antes. */
export function pastasDaAtracao(caminhos: Record<string, string>): PastasDaAtracao {
  const doTipo = (tipo: string) => {
    const campos = Object.keys(caminhos)
      .filter((c) => c.trim().toLowerCase().startsWith(tipo))
      .sort((a, b) => Number(!/win/i.test(a)) - Number(!/win/i.test(b)));
    for (const c of campos) {
      const p = pasta(caminhos[c]);
      if (p) return p;
    }
    return '';
  };
  return { saida: doTipo('output'), projeto: doTipo('projeto') };
}

const pai = (caminho: string) => caminho.replace(/[\\/]+$/, '').replace(/[\\/][^\\/]*$/, '');

/** As raízes da saída e do projeto: a pasta de cima mais comum entre as pastas das atrações ('' sem nenhuma). */
export function raizesDasPastas(lista: readonly PastasDaAtracao[]): PastasDaAtracao {
  const maisComum = (tipo: keyof PastasDaAtracao) => {
    const conta = new Map<string, number>();
    for (const p of lista) {
      // a pasta com tokens (#244): a de cima é a que vem antes do primeiro token
      const t = p[tipo];
      const c = t && (temTokens(t) ? t.slice(0, t.indexOf('{')).replace(/[\\/][^\\/]*$/, '') : pai(t));
      if (c) conta.set(c, (conta.get(c) ?? 0) + 1);
    }
    return [...conta].sort((a, b) => b[1] - a[1])[0]?.[0] ?? '';
  };
  return { saida: maisComum('saida'), projeto: maisComum('projeto') };
}

/** O caminho em partes, no sistema: a raiz (o servidor e o volume, ou o volume montado, ou a letra do disco) numa só. */
function emPartes(caminho: string, sistema: Sistema): { partes: string[]; sep: string; sistema: Sistema } | null {
  const nos = nosDoisSistemas(caminho);
  if (!nos) return null;
  const s: Sistema = nos[sistema] ? sistema : sistema === 'win' ? 'mac' : 'win';
  const texto = nos[s];
  if (!texto) return null;
  if (s === 'mac') {
    const m = /^(\/Volumes\/[^/]+)(.*)$/.exec(texto);
    const raiz = m ? m[1] : '';
    return { partes: [raiz, ...(m ? m[2] : texto).split('/').filter(Boolean)].filter(Boolean), sep: '/', sistema: s };
  }
  const m = /^(\\\\[^\\]+\\[^\\]+|[A-Za-z]:)(.*)$/.exec(texto);
  return { partes: [m ? m[1] : '', ...(m ? m[2] : texto).split('\\').filter(Boolean)].filter(Boolean), sep: '\\', sistema: s };
}

function caminho(pastaDaAtracao: string, raiz: string, arquivo: string, sistema: Sistema, contexto: ContextoDosTokens): CaminhoDoCard {
  // os tokens (#244) trocados pela atração aberta; o que não se sabe fica tracejado e o caminho não se copia
  const cheio = pastaDaAtracao && emPartes(preencherTokens(pastaDaAtracao, contexto), sistema);
  if (cheio) {
    const partes = [...cheio.partes, ...(arquivo ? [arquivo] : [])];
    const completo = !partes.some(temTokens);
    return {
      partes: partes.map((texto, i) => (temTokens(texto) ? { texto, falta: true } : i === partes.length - 1 ? { texto, fim: true } : { texto })),
      completo,
      texto: completo ? partes.join(cheio.sep).replace(/^\/\//, '/') : '',
      sistema: cheio.sistema,
    };
  }
  const deCima = raiz ? emPartes(raiz, sistema) : null;
  return { partes: [...(deCima?.partes ?? []).map((texto) => ({ texto })), { texto: 'atração', falta: true }], completo: false, texto: '', sistema: deCima?.sistema ?? sistema };
}

/** O nome do `.aep` da claquete: o nome da pasta (como nas bases), sem o código das versões. */
export const nomeDoProjeto = (claquete: string) => `${nomeDaPastaDaBase(nomeSemOCodigo(claquete))}.aep`;

/** A saída da arte e o projeto da claquete, pelas pastas da atração (null sem atração), no sistema de quem vê, com os
    tokens das pastas (#244) já trocados pelo contexto (a atração, a categoria, a praça; a claquete entra sozinha). */
export function caminhosDoCard({ claquete, pastas, raizes, sistema, contexto = {} }: { claquete: string; pastas: PastasDaAtracao | null; raizes: PastasDaAtracao; sistema: Sistema; contexto?: ContextoDosTokens }) {
  const ctx = { claquete, ...contexto };
  return {
    saida: caminho(pastas?.saida ?? '', raizes.saida, '', sistema, ctx),
    projeto: caminho(pastas?.projeto ?? '', raizes.projeto, nomeDoProjeto(claquete), sistema, ctx),
  };
}
