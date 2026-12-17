/* A aba Atrações das Pendências (#600): as faltas de cada atração do cadastro e os palpites, regra pura: o servidor
   monta a lista e confere a key antes de gravar; o navegador usa os tipos e lê as keys do campo.

   - Falta: a atração sem key ou sem categoria. O acervo vazio vale "próprio" e não é falta. O projeto e o output são do
     #601.
   - O palpite das keys: as keys das claquetes que chegaram sem achar atração e que se parecem com esta atração (a
     `sugestao` do Sem cadastro, a mesma da Configuração). Firme quando toda key é o começo do nome, palavra por palavra;
     senão, incerto, com o aviso.
   - O palpite da categoria: a das atrações com uma palavra do nome em comum. Firme quando duas ou mais concordam e
     nenhuma discorda; com uma só, ou com discordância, incerto. Sem nenhuma, sem palpite.
   - As Produções que a key liga: as Produções sem atração cuja claquete acha esta atração com as keys dela somadas às
     de todas (a mesma leitura da claquete do servidor, `atracaoPelaEstrutura`).
   Só sintaxe que o Node apaga. */
import { keyComparavel } from './atracoesDaConfiguracao.ts';
import { atracaoPelaEstrutura, type AtracaoComKeys } from './estruturaDaClaquete.ts';
import type { Praca } from './pracas.ts';
import { semAcento } from './vocabularios.ts';

export type CampoDaAtracao = 'keys' | 'categoria';

export const NOME_DO_CAMPO: Record<CampoDaAtracao, string> = { keys: 'keys', categoria: 'categoria' };

export interface Palpite {
  valor: string;
  /** com aviso, o palpite é incerto: leva o "?" e nunca o check */
  aviso?: string;
}

export interface FaltaDaAtracao {
  campo: CampoDaAtracao;
  palpite?: Palpite;
}

/** Uma Produção sem atração, como o contexto da atração mostra. */
export interface ProducaoSemAtracao {
  id: string;
  claquete: string;
  praca: string;
}

/** Uma atração com falta, como a aba Atrações mostra. */
export interface AtracaoDasPendencias {
  id: string;
  nome: string;
  /** '' sem categoria */
  categoria: string;
  /** as keys de hoje */
  keys: string[];
  faltas: FaltaDaAtracao[];
  /** as claquetes que chegaram com a key do palpite e não acharam atração */
  claquetes: string[];
  /** as Produções sem atração que a key de hoje ou a do palpite liga */
  ligaveis: ProducaoSemAtracao[];
}

/** A atração do cadastro, como a regra lê. */
export interface AtracaoDoCadastro {
  id: string;
  nome: string;
  categoria?: string;
  /** o acervo: vazio vale "próprio" */
  acervo?: string;
  keys: readonly { key: string }[];
}

/** Uma key do Sem cadastro: a key das claquetes que não acharam atração, as claquetes e a atração parecida. */
export interface KeySemCadastro {
  key: string;
  claquetes: readonly string[];
  /** o nome da atração parecida ('' sem nenhuma) */
  sugestao: string;
}

/** O que falta na atração, na ordem dos campos do cartão. O acervo nunca falta: vazio vale "próprio". */
export function faltasDaAtracao(a: Pick<AtracaoDoCadastro, 'categoria' | 'keys'>): CampoDaAtracao[] {
  return [...(a.keys.some((k) => k.key.trim()) ? [] : (['keys'] as const)), ...((a.categoria ?? '').trim() ? [] : (['categoria'] as const))];
}

const palavras = (t: string) =>
  semAcento(t)
    .toUpperCase()
    .split(/[^A-Z0-9]+/)
    .filter(Boolean);

/** As keys sugeridas para a atração: as do Sem cadastro parecidas com ela. Firme quando toda key começa o nome. */
export function palpiteDasKeys(nome: string, semCadastro: readonly KeySemCadastro[]): Palpite | undefined {
  const keys = semCadastro.filter((k) => k.sugestao === nome).map((k) => keyComparavel(k.key));
  if (!keys.length) return undefined;
  const doNome = palavras(nome).join(' ');
  const comeca = keys.every((k) => `${doNome} `.startsWith(`${k} `));
  return { valor: keys.join(', '), ...(comeca ? {} : { aviso: 'A key se parece com o nome, mas não é o começo dele: confira.' }) };
}

/** Palavras curtas e comuns demais para dizer que duas atrações são parecidas. */
const COMUNS = new Set(['COM', 'DAS', 'DOS', 'PARA', 'PELA', 'PELO', 'NOVO', 'NOVA', 'ESPECIAL', 'GLOBO']);
const marcantes = (nome: string) => new Set(palavras(nome).filter((p) => p.length >= 4 && !COMUNS.has(p)));

/** A categoria sugerida pelas atrações com uma palavra marcante do nome em comum. */
export function palpiteDaCategoria(nome: string, atracoes: readonly AtracaoDoCadastro[]): Palpite | undefined {
  const minhas = marcantes(nome);
  if (!minhas.size) return undefined;
  const contagem = new Map<string, number>();
  for (const a of atracoes) {
    const c = (a.categoria ?? '').trim();
    if (!c || a.nome === nome || ![...marcantes(a.nome)].some((p) => minhas.has(p))) continue;
    contagem.set(c, (contagem.get(c) ?? 0) + 1);
  }
  const [melhor] = [...contagem].sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0], 'pt-BR'));
  if (!melhor) return undefined;
  const total = [...contagem.values()].reduce((s, n) => s + n, 0);
  if (contagem.size === 1 && total >= 2) return { valor: melhor[0] };
  return { valor: melhor[0], aviso: total === 1 ? 'Só uma atração parecida é desta categoria.' : `${melhor[1]} das ${total} atrações parecidas são desta categoria.` };
}

/** As keys escritas num campo: separadas por vírgula, como se comparam, sem repetir. */
export const keysDoTexto = (texto: string) => [...new Set(texto.split(/[,;\n]+/).map(keyComparavel).filter(Boolean))];

/** A conferência da key antes de gravar: a primeira que já é de outra atração, com o aviso e o "Usar mesmo assim". */
export function keyDeOutra(keys: readonly string[], atracao: string, atracoes: readonly AtracaoDoCadastro[]): { key: string; dona: string; aviso: string } | null {
  for (const k of keys.map(keyComparavel)) {
    const dona = atracoes.find((a) => a.id !== atracao && a.keys.some((x) => keyComparavel(x.key) === k));
    if (dona) return { key: k, dona: dona.nome, aviso: `${k} já é key de ${dona.nome}.` };
  }
  return null;
}

/** As Produções sem atração que esta atração acharia com as `keys`, pela leitura da claquete de sempre. */
export function producoesQueAKeyLiga(nome: string, keys: readonly string[], todas: readonly AtracaoComKeys[], producoes: readonly ProducaoSemAtracao[], pracas?: readonly Praca[]): ProducaoSemAtracao[] {
  if (!keys.length) return [];
  const com = [...todas.filter((a) => a.nome !== nome), { nome, chaves: keys }];
  return producoes.filter((p) => atracaoPelaEstrutura(p.claquete, com, pracas).naCabeca[0] === nome);
}

/**
 * As atrações com falta, na ordem do nome, cada uma com as faltas e os palpites, as claquetes que chegaram sem achá-la
 * e as Produções que a key liga.
 */
export function atracoesComFalta({ atracoes, semCadastro, producoesSemAtracao = [], pracas }: { atracoes: readonly AtracaoDoCadastro[]; semCadastro: readonly KeySemCadastro[]; producoesSemAtracao?: readonly ProducaoSemAtracao[]; pracas?: readonly Praca[] }): AtracaoDasPendencias[] {
  const todas: AtracaoComKeys[] = atracoes.map((a) => ({ nome: a.nome, chaves: a.keys.map((k) => k.key).filter((k) => k.trim()) }));
  return atracoes
    .flatMap((a): AtracaoDasPendencias[] => {
      const campos = faltasDaAtracao(a);
      if (!campos.length) return [];
      const keys = a.keys.map((k) => k.key).filter((k) => k.trim());
      const palpites: Record<CampoDaAtracao, Palpite | undefined> = { keys: palpiteDasKeys(a.nome, semCadastro), categoria: palpiteDaCategoria(a.nome, atracoes) };
      const doPalpite = semCadastro.filter((k) => k.sugestao === a.nome);
      const comAsKeys = keys.length ? keys : keysDoTexto(palpites.keys?.valor ?? '');
      return [
        {
          id: a.id,
          nome: a.nome,
          categoria: (a.categoria ?? '').trim(),
          keys,
          faltas: campos.map((campo) => ({ campo, ...(palpites[campo] ? { palpite: palpites[campo] } : {}) })),
          claquetes: [...new Set(doPalpite.flatMap((k) => k.claquetes))],
          ligaveis: producoesQueAKeyLiga(a.nome, comAsKeys, todas, producoesSemAtracao, pracas),
        },
      ];
    })
    .sort((x, y) => x.nome.localeCompare(y.nome, 'pt-BR'));
}
