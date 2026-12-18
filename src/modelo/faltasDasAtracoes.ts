/* A aba Atrações das Pendências (#600): as faltas de cada atração do cadastro e os palpites, regra pura: o servidor
   monta a lista; o navegador usa os tipos.

   - Falta: a atração sem key, sem projeto, sem output ou sem categoria. O acervo vazio vale "próprio" e não é falta. O
     projeto e o output (#601) faltam quando a área tem um campo digitado (o que o cadastro grava) e ele está vazio.
   - O palpite das keys: as keys das claquetes que chegaram sem achar atração e que se parecem com esta atração (a
     `sugestao` do Sem cadastro, a mesma da Configuração). Firme só quando toda key é o começo do nome, palavra por
     palavra, nenhuma outra atração tem nome que comece por ela e a semelhança não empatou com outra atração; senão,
     incerto, com o porquê.
   - O palpite da categoria: o das atrações com uma palavra marcante do nome em comum (o ano, o número e a palavra
     genérica não contam), pela regra única do `categoriaSugerida` (a mesma do "Cadastrar «nome»").
   - O palpite do caminho (#601): só a parte certa, até a pasta da categoria (`caminhoDasPendencias.ts`), tirada dos
     caminhos de rede calculados das outras atrações da mesma categoria (o digitado pode ser uma letra de disco, que
     não vira o caminho do Mac). Sempre incerto, com "Complete o caminho"; sem categoria ou sem a parte certa, nenhum.
   - As Produções que a key liga: as Produções sem atração cuja claquete acha esta atração com as keys dela somadas às
     de todas (a mesma leitura da cabeça da claquete do servidor, `atracaoPelaEstrutura`).
   Só sintaxe que o Node apaga. */
import { keyComparavel, type PastaDaArea } from './atracoesDaConfiguracao.ts';
import { parteCerta } from './caminhoDasPendencias.ts';
import { palavrasDaBusca } from './buscaDoCard.ts';
import { cabecaComparavel, keyNaLeitura, keysQueAbrem, nomeNoTrecho, tamanhoDaKeyQueAbre, type AtracaoComKeys } from './estruturaDaClaquete.ts';
import { categoriaSugerida } from './ligarAtracao.ts';
import { nomeComparavel } from './ligarPeloNome.ts';
import { PASTAS_DAS_ATRACOES } from './pastasDasAtracoes.ts';
import type { Praca } from './pracas.ts';

/** A sugestão para uma falta. Com aviso, o palpite é incerto: leva o "?" e nunca o check. */
export interface Palpite<V> {
  valor: V;
  aviso?: string;
}

/** O valor de cada campo que as Pendências completam numa atração: as keys são uma lista; o caminho de cada área das
    pastas (#601) e a categoria, um texto. */
export interface ValoresDaAtracao extends Record<PastaDaArea, string> {
  keys: string[];
  categoria: string;
}

export type CampoDaAtracao = keyof ValoresDaAtracao;

/** O que falta numa atração, com o palpite: as keys, uma lista; o caminho, só a parte certa (até a pasta da categoria,
    com a barra no fim); a categoria, um nome. */
export type FaltaDaAtracao = { [C in CampoDaAtracao]: { campo: C; palpite?: Palpite<ValoresDaAtracao[C]> } }[CampoDaAtracao];

/** O que se grava numa atração pelas Pendências. */
export type GravarNaAtracao = { [C in CampoDaAtracao]: { campo: C; valor: ValoresDaAtracao[C] } }[CampoDaAtracao];

/** As áreas das pastas, na ordem do cartão. */
const AREAS: readonly PastaDaArea[] = PASTAS_DAS_ATRACOES.map((p) => p.area);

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
  /** o campo digitado de cada área das pastas ('' vazio); a área sem campo digitado não vem, e não falta */
  pastasDigitadas?: Partial<Record<PastaDaArea, string>>;
  /** o caminho de rede calculado de cada área (o do Windows, `\\servidor\…`), de onde sai a parte certa */
  pastasDeRede?: Partial<Record<PastaDaArea, string>>;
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
export function faltasDaAtracao(a: Pick<AtracaoDoCadastro, 'categoria' | 'keys' | 'pastasDigitadas'>): CampoDaAtracao[] {
  const caminhos = AREAS.filter((c) => a.pastasDigitadas?.[c] !== undefined && !a.pastasDigitadas[c]!.trim());
  return [...(a.keys.some((k) => k.key.trim()) ? [] : (['keys'] as const)), ...caminhos, ...((a.categoria ?? '').trim() ? [] : (['categoria'] as const))];
}

/** Os caminhos de rede de cada área, por categoria: de onde sai a parte certa. */
function caminhosPorCategoria(atracoes: readonly AtracaoDoCadastro[]): Map<string, Record<PastaDaArea, string[]>> {
  const indice = new Map<string, Record<PastaDaArea, string[]>>();
  for (const a of atracoes) {
    const categoria = (a.categoria ?? '').trim();
    if (!categoria) continue;
    const daCategoria = indice.get(categoria) ?? indice.set(categoria, { projeto: [], output: [] }).get(categoria)!;
    for (const c of AREAS) if (a.pastasDeRede?.[c]?.trim()) daCategoria[c].push(a.pastasDeRede[c]!.trim());
  }
  return indice;
}

/** O palpite do caminho de uma área: só a parte certa, sempre incerto (falta completar). */
function palpiteDoCaminho(porCategoria: Map<string, Record<PastaDaArea, string[]>>, categoria: string | undefined, area: PastaDaArea): Palpite<string> | undefined {
  const c = (categoria ?? '').trim();
  const certo = c ? parteCerta(porCategoria.get(c)?.[area] ?? [], c) : undefined;
  return certo ? { valor: certo, aviso: 'Complete o caminho' } : undefined;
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
  const caminhos = caminhosPorCategoria(atracoes);
  const montadas = comFalta.map((x) => {
    // sem key de hoje, a falta das keys sempre está lá: o palpite dela também testa as Produções que a key liga
    const dasKeys = x.keys.length ? undefined : palpiteDasKeys(x.a.nome, semCadastro, nomes);
    const palpite: { [C in CampoDaAtracao]: () => Palpite<ValoresDaAtracao[C]> | undefined } = {
      keys: () => dasKeys,
      projeto: () => palpiteDoCaminho(caminhos, x.a.categoria, 'projeto'),
      output: () => palpiteDoCaminho(caminhos, x.a.categoria, 'output'),
      categoria: () => palpiteDaCategoria(x.a.nome, atracoes, indice),
    };
    const faltas = x.campos.map((campo) => {
      const p = palpite[campo]();
      return (p ? { campo, palpite: p } : { campo }) as FaltaDaAtracao;
    });
    return { x, faltas, testadas: x.keys.length ? x.keys : (dasKeys?.valor ?? []) };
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
