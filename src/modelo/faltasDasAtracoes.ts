/* A aba Atrações das Pendências (#600): as faltas de cada atração do cadastro e os palpites, regra pura: o servidor
   monta a lista; o navegador usa os tipos.

   - Falta: a atração sem key ou sem categoria. O acervo vazio vale "próprio" e não é falta. O projeto e o output são do
     #601.
   - O palpite das keys: as keys das claquetes que chegaram sem achar atração e que se parecem com esta atração (a
     `sugestao` do Sem cadastro, a mesma da Configuração). Firme só quando toda key é o começo do nome, palavra por
     palavra, nenhuma outra atração tem nome que comece por ela e a semelhança não empatou com outra atração; senão,
     incerto, com o porquê.
   - O palpite da categoria: o das atrações com uma palavra marcante do nome em comum (o ano, o número e a palavra
     genérica não contam), pela regra única do `categoriaSugerida` (a mesma do "Cadastrar «nome»").
   - As Produções que a key liga: as Produções sem atração cuja claquete acha esta atração com as keys dela somadas às
     de todas (a mesma leitura da cabeça da claquete do servidor, `atracaoPelaEstrutura`).
   Só sintaxe que o Node apaga. */
import { keyComparavel } from './atracoesDaConfiguracao.ts';
import { palavrasDaBusca } from './buscaDoCard.ts';
import { cabecaComparavel, keyNaLeitura, keysQueAbrem, nomeNoTrecho, tamanhoDaKeyQueAbre, type AtracaoComKeys } from './estruturaDaClaquete.ts';
import { categoriaSugerida } from './ligarAtracao.ts';
import { nomeComparavel } from './ligarPeloNome.ts';
import type { Praca } from './pracas.ts';

/** A sugestão para uma falta. Com aviso, o palpite é incerto: leva o "?" e nunca o check. */
export interface Palpite<V> {
  valor: V;
  aviso?: string;
}

/** O que falta numa atração, com o palpite: as keys são uma lista, a categoria um nome. */
export type FaltaDaAtracao = { campo: 'keys'; palpite?: Palpite<string[]> } | { campo: 'categoria'; palpite?: Palpite<string> };

export type CampoDaAtracao = FaltaDaAtracao['campo'];

/** O que se grava numa atração pelas Pendências: as keys (a lista) ou a categoria. */
export type GravarNaAtracao = { campo: 'keys'; valor: string[] } | { campo: 'categoria'; valor: string };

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
  /** outra atração se parece com a key tanto quanto a `sugestao` */
  empate?: boolean;
}

/** O que falta na atração, na ordem dos campos do cartão. O acervo nunca falta: vazio vale "próprio". */
export function faltasDaAtracao(a: Pick<AtracaoDoCadastro, 'categoria' | 'keys'>): CampoDaAtracao[] {
  return [...(a.keys.some((k) => k.key.trim()) ? [] : (['keys'] as const)), ...((a.categoria ?? '').trim() ? [] : (['categoria'] as const))];
}

/** O nome começa pela key, palavra por palavra. */
const comecaPor = (nome: string, key: string) => `${nomeComparavel(nome)} `.startsWith(`${nomeComparavel(key)} `);

/**
 * As keys sugeridas para a atração: as do Sem cadastro parecidas com ela. Firme só quando toda key começa o nome,
 * nenhuma outra atração (`nomes`, as do cadastro) começa por ela e a semelhança não empatou; senão, incerto, com o porquê.
 */
export function palpiteDasKeys(nome: string, semCadastro: readonly KeySemCadastro[], nomes: readonly string[] = []): Palpite<string[]> | undefined {
  const minhas = semCadastro.filter((k) => k.sugestao === nome);
  const keys = [...new Set(minhas.map((k) => keyComparavel(k.key)))];
  if (!keys.length) return undefined;
  const fora = keys.find((k) => !comecaPor(nome, k));
  if (fora) return { valor: keys, aviso: `${fora} se parece com o nome, mas não é o começo dele.` };
  for (const k of keys) {
    const outra = nomes.find((n) => n !== nome && comecaPor(n, k));
    if (outra) return { valor: keys, aviso: `${outra} também começa por ${k}.` };
  }
  if (minhas.some((k) => k.empate)) return { valor: keys, aviso: 'A key se parece também com outra atração.' };
  return { valor: keys };
}

/** Palavras comuns demais para dizer que duas atrações são parecidas. */
const GENERICAS = new Set(['PARA', 'PELA', 'PELO', 'COMO', 'NOVO', 'NOVA', 'ESPECIAL', 'GLOBO', 'BRASIL', 'EDICAO', 'TEMPORADA', 'PROGRAMA', 'ESTREIA', 'FINAL', 'MELHORES', 'ANOS']);
/** As palavras que dizem que duas atrações são parecidas: de 4 letras ou mais, sem número (o ano não conta) e não genéricas. */
const marcantes = (nome: string) => new Set(palavrasDaBusca(nome).filter((p) => p.length >= 4 && !/\d/.test(p) && !GENERICAS.has(p)));

/** As atrações de cada palavra marcante, para achar as parecidas sem comparar cada par. */
function indiceDasPalavras(atracoes: readonly AtracaoDoCadastro[]): Map<string, AtracaoDoCadastro[]> {
  const indice = new Map<string, AtracaoDoCadastro[]>();
  for (const a of atracoes) for (const p of marcantes(a.nome)) (indice.get(p) ?? indice.set(p, []).get(p)!).push(a);
  return indice;
}

/** A categoria sugerida pelas atrações com uma palavra marcante do nome em comum (a regra do `categoriaSugerida`). */
export function palpiteDaCategoria(nome: string, atracoes: readonly AtracaoDoCadastro[], indice = indiceDasPalavras(atracoes)): Palpite<string> | undefined {
  const parecidas = new Set<AtracaoDoCadastro>();
  for (const p of marcantes(nome)) for (const a of indice.get(p) ?? []) if (a.nome !== nome) parecidas.add(a);
  const categoria = new Map([...parecidas].map((a) => [a.nome, a.categoria ?? '']));
  return categoriaSugerida([...categoria.keys()], (n) => categoria.get(n) ?? '');
}

/**
 * As Produções sem atração que cada atração acharia com as keys que se testam (`testes`: nome → keys), pela leitura da
 * cabeça da claquete de sempre: a key mais longa ganha, e no empate fica a outra; sem key, o nome escrito na cabeça. Cada
 * claquete se lê uma vez, e as keys de todas as atrações se comparam uma vez por claquete.
 */
export function producoesQueAsKeysLigam(testes: ReadonlyMap<string, readonly string[]>, todas: readonly AtracaoComKeys[], producoes: readonly ProducaoSemAtracao[], pracas?: readonly Praca[]): Map<string, ProducaoSemAtracao[]> {
  const ligadas = new Map<string, ProducaoSemAtracao[]>();
  const comparaveis = [...testes].map(([nome, keys]) => ({ nome, keys: keys.map(keyNaLeitura).filter(Boolean) })).filter((t) => t.keys.length);
  if (!comparaveis.length) return ligadas;
  for (const p of producoes) {
    const cabeca = cabecaComparavel(p.claquete, pracas);
    if (!cabeca.n) continue;
    const abrem = keysQueAbrem(cabeca, todas);
    let nomeEscrito: string | null | undefined;
    for (const t of comparaveis) {
      const tam = Math.max(0, ...t.keys.map((k) => tamanhoDaKeyQueAbre(cabeca, k)));
      const outras = Math.max(0, ...abrem.filter((a) => a.nome !== t.nome).map((a) => a.tam));
      const liga = tam ? tam > outras : !outras && (nomeEscrito === undefined ? (nomeEscrito = nomeNoTrecho(cabeca, todas)) : nomeEscrito) === t.nome;
      if (liga) (ligadas.get(t.nome) ?? ligadas.set(t.nome, []).get(t.nome)!).push(p);
    }
  }
  return ligadas;
}

/** As Produções sem atração que esta atração acharia com as `keys`. */
export const producoesQueAKeyLiga = (nome: string, keys: readonly string[], todas: readonly AtracaoComKeys[], producoes: readonly ProducaoSemAtracao[], pracas?: readonly Praca[]) =>
  producoesQueAsKeysLigam(new Map([[nome, keys]]), todas, producoes, pracas).get(nome) ?? [];

/**
 * As atrações com falta, na ordem do nome, cada uma com as faltas e os palpites, as claquetes que chegaram sem achá-la
 * e as Produções que a key liga. Sem `palpites` (a contagem), só as faltas: nem palpite, nem claquete, nem Produção.
 */
export function atracoesComFalta({ atracoes, semCadastro = [], producoesSemAtracao = [], pracas, palpites = true }: { atracoes: readonly AtracaoDoCadastro[]; semCadastro?: readonly KeySemCadastro[]; producoesSemAtracao?: readonly ProducaoSemAtracao[]; pracas?: readonly Praca[]; palpites?: boolean }): AtracaoDasPendencias[] {
  const comFalta = atracoes.flatMap((a) => {
    const campos = faltasDaAtracao(a);
    return campos.length ? [{ a, campos, keys: a.keys.map((k) => k.key).filter((k) => k.trim()) }] : [];
  });
  const lista = (x: (typeof comFalta)[number], faltas: FaltaDaAtracao[], claquetes: string[], ligaveis: ProducaoSemAtracao[]): AtracaoDasPendencias => ({ id: x.a.id, nome: x.a.nome, categoria: (x.a.categoria ?? '').trim(), keys: x.keys, faltas, claquetes, ligaveis });
  const emOrdem = (l: AtracaoDasPendencias[]) => l.sort((x, y) => x.nome.localeCompare(y.nome, 'pt-BR'));
  if (!palpites) return emOrdem(comFalta.map((x) => lista(x, x.campos.map((campo) => ({ campo })), [], [])));

  const nomes = atracoes.map((a) => a.nome);
  const indice = indiceDasPalavras(atracoes);
  const montadas = comFalta.map((x) => {
    const faltas = x.campos.map((campo): FaltaDaAtracao => {
      if (campo === 'keys') {
        const palpite = palpiteDasKeys(x.a.nome, semCadastro, nomes);
        return palpite ? { campo, palpite } : { campo };
      }
      const palpite = palpiteDaCategoria(x.a.nome, atracoes, indice);
      return palpite ? { campo, palpite } : { campo };
    });
    const palpiteDeKeys = faltas.find((f) => f.campo === 'keys')?.palpite?.valor;
    return { x, faltas, testadas: x.keys.length ? x.keys : ((palpiteDeKeys ?? []) as readonly string[]) };
  });
  const todas: AtracaoComKeys[] = atracoes.map((a) => ({ nome: a.nome, chaves: a.keys.map((k) => k.key).filter((k) => k.trim()) }));
  const ligadas = producoesQueAsKeysLigam(new Map(montadas.map((m) => [m.x.a.nome, m.testadas])), todas, producoesSemAtracao, pracas);
  return emOrdem(
    montadas.map(({ x, faltas }) => {
      const doPalpite = semCadastro.filter((k) => k.sugestao === x.a.nome);
      return lista(x, faltas, [...new Set(doPalpite.flatMap((k) => k.claquetes))], ligadas.get(x.a.nome) ?? []);
    }),
  );
}
