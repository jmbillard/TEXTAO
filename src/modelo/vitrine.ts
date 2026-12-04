/* A Vitrine (#445): a tela escondida do PROMeiro que mostra cada peça do catálogo (`docs/componentes.md`) com as
   variações, no claro e no escuro, com dados fictícios. Aqui, sem tela: a leitura do catálogo (a Vitrine mostra o que o
   catálogo diz de cada peça, sem copiar o texto), o endereço de cada peça e quem entra. */

/** Uma linha das tabelas das peças do catálogo. */
export interface EntradaDoCatalogo {
  /** o primeiro nome da linha, sem o ponto do CSS (`.botao` → `botao`): a âncora da peça na Vitrine */
  id: string;
  /** os nomes da primeira coluna, na ordem */
  nomes: string[];
  /** a seção do catálogo (o título `##`) */
  secao: string;
  ondeMora: string;
  oQueE: string;
  quandoUsar: string;
  /** a âncora para a qual o link "vitrine" da linha aponta (null sem o link) */
  vitrine: string | null;
  /** a linha no arquivo (para o aviso do teste) */
  linha: number;
}

const CABECA_DAS_PECAS = /^\|\s*Peça\s*\|\s*Onde mora\s*\|\s*O que é\s*\|\s*Quando usar\s*\|/;

/** As células de uma linha de tabela, sem cortar no `|` que está dentro do código. */
function celulas(linha: string): string[] {
  const saida: string[] = [];
  let atual = '';
  let noCodigo = false;
  for (const ch of linha.trim().replace(/^\|/, '').replace(/\|$/, '')) {
    if (ch === '`') noCodigo = !noCodigo;
    if (ch === '|' && !noCodigo) {
      saida.push(atual.trim());
      atual = '';
    } else atual += ch;
  }
  saida.push(atual.trim());
  return saida;
}

/** O id de um nome do catálogo (a âncora): sem o ponto do CSS. */
export const idDoNome = (nome: string) => nome.replace(/^\./, '');

/** Lê as tabelas das peças do catálogo (as de "Peça | Onde mora | O que é | Quando usar"). */
export function lerCatalogo(md: string): EntradaDoCatalogo[] {
  const linhas = md.split('\n');
  const entradas: EntradaDoCatalogo[] = [];
  let secao = '';
  let naTabela = false;
  linhas.forEach((l, i) => {
    if (l.startsWith('## ')) {
      secao = l.slice(3).trim();
      naTabela = false;
      return;
    }
    if (CABECA_DAS_PECAS.test(l)) {
      naTabela = true;
      return;
    }
    if (!l.startsWith('|')) {
      naTabela = false;
      return;
    }
    if (!naTabela || /^\|\s*-/.test(l)) return;
    const [peca = '', ondeMora = '', oQueE = '', quandoUsar = ''] = celulas(l);
    const semLink = peca.replace(/\[[^\]]*\]\([^)]*\)/g, '');
    const nomes = [...semLink.matchAll(/`([^`]+)`/g)].map((m) => m[1]);
    if (!nomes.length) return;
    const link = /\]\([^)]*#\/vitrine\/([^)\s]+)\)/.exec(peca);
    entradas.push({ id: idDoNome(nomes[0]), nomes, secao, ondeMora, oQueE, quandoUsar, vitrine: link ? decodeURIComponent(link[1]) : null, linha: i + 1 });
  });
  return entradas;
}

/** O endereço da Vitrine, ou da peça nela. */
export const hashDaVitrine = (peca?: string) => `#/vitrine${peca ? `/${encodeURIComponent(peca)}` : ''}`;

/** A Vitrine no endereço (com a peça, quando há); null fora dela. */
export function vitrineDoHash(h: string): { peca?: string } | null {
  const m = /^#\/vitrine(?:\/([^/]*))?\/?$/.exec(h);
  if (!m) return null;
  return m[1] ? { peca: decodeURIComponent(m[1]) } : {};
}

/** Quem entra na Vitrine: o administrador; em desenvolvimento (o Vite), todos (o agente que prototipa, sem servidor). */
export const podeVerAVitrine = ({ admin, dev }: { admin: boolean; dev: boolean }) => admin || dev;
