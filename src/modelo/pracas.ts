/* As praças como dado: cada uma diz como aparece no nome da claquete, como pode vir escrita (no "PGM:", no nome do
   arquivo, na opção do campo Praça do Trello) e para onde o card dela vai (a entrada, a saída e a opção do campo
   Praça). Uma é a padrão: a que vale quando nenhuma regra bate. A ordem decide quando duas regras batem.
   A praça sem opção no Trello (#282: os Filmes e os VTs) é só um bloco das Produções: não tem opção no campo Praça, usa
   listas que já existem e não diz a praça da claquete (a do card no Trello continua a que ele tem). A regra dela pode
   ser também "tem a etiqueta" (a do card no Trello).
   O mesmo módulo serve ao navegador e ao servidor (o servidor importa este .ts direto): só sintaxe que o Node apaga,
   sem importar nada. */

/** Como a praça aparece no nome da claquete: termina em uma das palavras (" SP") ou começa por uma delas ("RIO "); ou,
    só na praça sem opção no Trello (#282), o card tem uma das etiquetas ("FILMES"); ou, só na praça do Trello (#560),
    "pelo campo do card": a claquete não diz a praça, que vem só da opção do campo Praça do card (sem palavras). */
export interface RegraDaPraca {
  onde: 'fim' | 'comeco' | 'etiqueta' | 'campo';
  palavras: string[];
}

export interface Praca {
  /** A chave da praça em todo lugar (as listas do Trello, o banco, as pessoas, o n8n): não muda. */
  sigla: string;
  nome: string;
  /** #560: as duas letras do selo da praça (no card, na Configuração), à parte da sigla ("FI" é a FILMES). */
  letras: string;
  /** #560: o nome do ícone do selo (um do `Icone`). */
  icone: string;
  /** Como o filtro das Produções mostra a praça: as letras do selo ou o ícone (a escolha é de cada praça). Ausente: as letras. */
  noFiltro?: PracasNoFiltro;
  /** A que vale quando nenhuma regra bate (uma só). */
  padrao: boolean;
  /** Sem regra, a praça só é reconhecida pela sigla e pelo "também lida como" (a padrão, em geral). */
  regra: RegraDaPraca | null;
  /** Outras grafias da praça no "PGM:", no nome do arquivo e na opção do Trello ("REDE" é a G5). */
  tambem: string[];
  /** A lista de entrada no Trello (id). */
  entrada: string;
  /** A lista de saída no Trello (id): para onde o card vai quando a arte fica pronta. */
  saida: string;
  /** A opção da praça no campo Praça do Trello (id). */
  opcao: string;
  /** A praça sem opção no Trello (#282): só um bloco das Produções (os Filmes, os VTs), que não diz a praça da claquete
      nem cria opção no campo Praça. Ausente nas outras. */
  semOpcao?: true;
  /** #365: a praça dos cards de filme (uma só, sem opção no Trello): o card que a regra dela põe no bloco é card de
      filme, e o card da prévia fica nela. Outra praça com regra de etiqueta não vira filme. Ausente nas outras. */
  filmes?: true;
}

/** A palavra que, no fim da claquete, diz "todas as praças" ("QUEM AMA 20/11 PRACAS"): não é uma praça. */
export const MARCA_TODAS = 'PRACAS';

const sem = { entrada: '', saida: '', opcao: '' };

/** As praças de fábrica: as de sempre, na ordem em que as regras são conferidas (o Rio antes de SP: "RIO SHOW SP" é
    do Rio; os VTs antes do Rio: "RIO VT …" é VT). Os Filmes e os VTs (#282) são praças sem opção no Trello: só os
    blocos das Produções; os Filmes antes das regras da claquete, para o card da prévia nunca ir para uma praça. Valem enquanto nenhuma coleção de praças foi salva na Configuração. */
export const PRACAS_DE_FABRICA: readonly Praca[] = Object.freeze([
  { sigla: 'G5', nome: 'G5', letras: 'G5', icone: 'tela', padrao: true, regra: null, tambem: ['REDE', 'MG', 'DF', 'PE'], ...sem },
  { sigla: 'FILMES', nome: 'Filmes', letras: 'FI', icone: 'filme', noFiltro: 'icone', padrao: false, regra: { onde: 'etiqueta', palavras: ['FILMES', 'FILME'] }, tambem: [], ...sem, semOpcao: true, filmes: true },
  { sigla: 'VTS', nome: 'VTs', letras: 'VT', icone: 'camera', padrao: false, regra: { onde: 'comeco', palavras: ['VT', 'RIO VT'] }, tambem: [], ...sem, semOpcao: true },
  { sigla: 'RJ', nome: 'Rio', letras: 'RJ', icone: 'pino', padrao: false, regra: { onde: 'comeco', palavras: ['RIO'] }, tambem: [], ...sem },
  { sigla: 'SP', nome: 'São Paulo', letras: 'SP', icone: 'pino', padrao: false, regra: { onde: 'fim', palavras: ['SP'] }, tambem: [], ...sem },
  // #560: a Internacional vem só do campo Praça do card no Trello (a opção "Internacional" é lida pelo "também lida como")
  { sigla: 'IN', nome: 'Internacional', letras: 'IN', icone: 'megafone', padrao: false, regra: { onde: 'campo', palavras: [] }, tambem: ['INTER', 'INTERNACIONAL'], ...sem },
] satisfies Praca[]);

/** O ícone de quem não escolheu (o de antes do #560). */
export const ICONE_DA_PRACA = 'pino';

/** As letras de fábrica da sigla: as da praça de fábrica ou, sem ela, as duas primeiras da sigla. */
export const letrasDeFabrica = (sigla: string) => PRACAS_DE_FABRICA.find((p) => p.sigla === sigla)?.letras ?? sigla.slice(0, 2);
/** O ícone de fábrica da sigla: o da praça de fábrica ou o pino. */
export const iconeDeFabrica = (sigla: string) => PRACAS_DE_FABRICA.find((p) => p.sigla === sigla)?.icone ?? ICONE_DA_PRACA;

/** As letras escritas como o selo aceita: maiúsculas, letras e números, até duas. */
export const letrasDoTexto = (t: string) =>
  String(t ?? '')
    .toUpperCase()
    .normalize('NFD')
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 2);

/** O que há de errado com as letras da praça (#560): "são duas letras", "Rio já usa RJ"; '' quando estão certas. */
export function problemaDasLetras(praca: Pick<Praca, 'sigla' | 'letras'>, todas: readonly Pick<Praca, 'sigla' | 'nome' | 'letras'>[]): string {
  if (!/^[A-Z0-9]{2}$/.test(praca.letras)) return 'são duas letras';
  const dona = todas.find((o) => o.sigla !== praca.sigla && o.letras === praca.letras);
  return dona ? `${dona.nome} já usa ${praca.letras}` : '';
}

/** Como a praça aparece no selo (#560): o nome, as letras e o ícone; a sigla que nenhuma praça tem, ela mesma com o pino. */
export function seloDaPraca(sigla: string, pracas: readonly Praca[] = pracasRegistradas()): Pick<Praca, 'nome' | 'letras' | 'icone'> {
  const p = pracaDaSigla(pracas, sigla);
  return p ? { nome: p.nome, letras: p.letras, icone: p.icone } : { nome: sigla, letras: sigla, icone: ICONE_DA_PRACA };
}

/** #560: como o filtro das Produções mostra uma praça: as duas letras do selo ("VT") ou o ícone dele. A escolha é de cada
    praça, na Configuração (o `noFiltro` dela). */
export type PracasNoFiltro = 'letras' | 'icone';
/** A escolha salva; nada salvo ou ilegível são as letras. */
export const pracasNoFiltroDe = (v: unknown): PracasNoFiltro => (v === 'icone' ? 'icone' : 'letras');
/** A escolha de fábrica da sigla: o ícone nos Filmes (o do layout aprovado), as letras nas outras. */
const noFiltroDeFabrica = (sigla: string): PracasNoFiltro => pracasNoFiltroDe(PRACAS_DE_FABRICA.find((p) => p.sigla === sigla)?.noFiltro);

/** A praça na pílula do filtro das Produções: as letras do selo (as mesmas do card) ou, se a praça escolheu o ícone, o
    ícone dele, com o nome e as letras para o `title` e o `aria-label`. */
export function pracaNoFiltro(sigla: string, pracas: readonly Praca[] = pracasRegistradas()): Pick<Praca, 'nome' | 'letras'> & { icone?: string } {
  const s = seloDaPraca(sigla, pracas);
  return { nome: s.nome, letras: s.letras || '—', ...(pracaDaSigla(pracas, sigla)?.noFiltro === 'icone' ? { icone: s.icone } : {}) };
}

/** As praças que dizem a praça da claquete e têm opção no campo Praça do Trello: todas, menos as sem opção (#282). */
export const pracasDoTrello = (pracas: readonly Praca[]): Praca[] => pracas.filter((p) => !p.semOpcao);

/** #560: uma palavra da regra ou do "também lida como" como se guarda: sem caixa nem acento, com os espaços em um só
    ("rio  vt" → "RIO VT"). Uma palavra pode ter espaço: cada uma é um chip. */
export const palavraDaPraca = (t: string) => comparavel(t).replace(/\s+/g, ' ');

const escapar = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const comparavel = (s: string) =>
  String(s ?? '')
    .trim()
    .toUpperCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');

/** A alternativa de regex das palavras ("INTERNACIONAL|INTER"), escapadas, as mais longas primeiro. */
export const alternativa = (palavras: string[]) =>
  [...new Set(palavras.filter(Boolean))]
    .sort((a, b) => b.length - a.length)
    .map(escapar)
    .join('|');

/** A praça padrão: a marcada, ou a primeira (nunca uma sem opção no Trello, #282). */
export const pracaPadrao = (pracas: readonly Praca[]): Praca => {
  const doTrello = pracasDoTrello(pracas);
  return doTrello.find((p) => p.padrao) ?? doTrello[0] ?? pracas[0];
};

/** As siglas, na ordem das praças (o seletor da claquete): só as do Trello. */
export const siglasDasPracas = (pracas: readonly Praca[]) => pracasDoTrello(pracas).map((p) => p.sigla);

/** As praças que se dizem com artigo ("do Rio", "no G5"), e como; as outras vão pela sigla, sem artigo ("de SP", "em SP"). */
const COM_ARTIGO: ReadonlyMap<string, string> = new Map([['RJ', 'Rio'], ['G5', 'G5']]);
const naFrase = (sigla: string, comArtigo: string, semArtigo: string) => {
  const nome = COM_ARTIGO.get(sigla.toUpperCase());
  return nome ? `${comArtigo} ${nome}` : `${semArtigo} ${sigla}`;
};
/** A praça com o "de", para a frase: "de SP", "do Rio", "do G5". */
export const pracaComDe = (sigla: string) => naFrase(sigla, 'do', 'de');
/** A praça com o "em", para a frase: "em SP", "no Rio", "no G5". */
export const pracaComEm = (sigla: string) => naFrase(sigla, 'no', 'em');

/** A praça desta sigla (sem caixa), ou undefined. */
export const pracaDaSigla = (pracas: readonly Praca[], sigla: string) => pracas.find((p) => comparavel(p.sigla) === comparavel(sigla));

/** Como a praça pode vir escrita num texto (o "PGM:", o nome do arquivo): a sigla e o "também lida como" de cada uma,
    na ordem das praças. */
export const comoAsPracasAparecem = (pracas: readonly Praca[]) => [...new Set(pracasDoTrello(pracas).flatMap((p) => [p.sigla, ...p.tambem]))];

/** A palavra da regra "começa com" já está no começo da claquete? false na praça de outra regra. */
export const comecaComAPraca = (claquete: string, praca: Praca) => praca.regra?.onde === 'comeco' && !!reDoComeco(praca.regra.palavras)?.test(claquete);

/** As palavras que, no começo da claquete, dizem a praça ("RIO"). */
export const palavrasDoComeco = (pracas: readonly Praca[]) => pracasDoTrello(pracas).flatMap((p) => (p.regra?.onde === 'comeco' ? p.regra.palavras : []));

/** As palavras que, no fim da claquete, dizem a praça: as regras "termina em", as siglas e o "também lida como". */
export const palavrasDoFim = (pracas: readonly Praca[]) => [
  ...new Set(pracasDoTrello(pracas).flatMap((p) => [...(p.regra?.onde === 'fim' ? p.regra.palavras : []), p.sigla, ...p.tambem])),
];

/** O regex montado das palavras ou das praças, uma vez por lista (null sem nenhuma palavra). */
function rePor<L extends object>(montar: (lista: L) => RegExp | null): (lista: L) => RegExp | null {
  const montados = new WeakMap<L, RegExp | null>();
  return (lista) => {
    let re = montados.get(lista);
    if (re === undefined) montados.set(lista, (re = montar(lista)));
    return re;
  };
}
const comAsPalavras = (palavras: string[], fonte: (alternativas: string) => string, opcoes: string) => {
  const alternativas = alternativa(palavras);
  return alternativas ? new RegExp(fonte(alternativas), opcoes) : null;
};
const reDoComeco = rePor((palavras: string[]) => comAsPalavras(palavras, (a) => `^(?:${a})[^\\p{L}\\d]`, 'iu'));
const reDoFim = rePor((palavras: string[]) => comAsPalavras(palavras, (a) => ` (?:${a})$`, 'iu'));
const rePracaNoComeco = rePor((pracas: readonly Praca[]) => comAsPalavras(palavrasDoComeco(pracas), (a) => `^(?:${a})\\s+`, 'i'));
const rePracaNoFim = rePor((pracas: readonly Praca[]) => comAsPalavras(palavrasDoFim(pracas), (a) => `\\s+(?:${a})$`, 'i'));
const rePracaOuTodasNoFim = rePor((pracas: readonly Praca[]) => comAsPalavras([...palavrasDoFim(pracas), MARCA_TODAS], (a) => `\\s+(?:${a})$`, 'i'));

/** A sigla ou o "também lida como" de uma praça no fim. A da praça "pelo campo do card" (IN), só em maiúsculas. */
const reDaPracaNoFim = rePor((p: Praca) => comAsPalavras([p.sigla, ...p.tambem], (a) => ` (?:${a})$`, p.regra?.onde === 'campo' ? 'u' : 'iu'));
/** A letra da chamada e a versão do roteiro no fim do nome ("… - D", "… B V2", "… V1"): a praça pode vir antes delas. */
const LETRA_E_VERSAO_NO_FIM = /(?:[\s_-]+[Vv][1-9]\d{0,2}|\s+(?:[-–]\s*)?[A-Z](?:[\s_-]+[Vv][1-9]\d{0,2})?)$/;
const rePadraoNoFim = rePor((pracas: readonly Praca[]) => comAsPalavras([pracaPadrao(pracas).sigla, ...pracaPadrao(pracas).tambem], (a) => `\\s+(?:${a})$`, 'i'));

/** A regra bate na claquete? "Começa com": a palavra e um separador ("RIO ", "Rio(", "Rio_"; não "RIOS");
    "termina em": um espaço e a palavra (" SP"). */
function bate(regra: RegraDaPraca, claquete: string): boolean {
  if (regra.onde === 'etiqueta') return false;
  const re = regra.onde === 'comeco' ? reDoComeco(regra.palavras) : reDoFim(regra.palavras);
  return !!re && re.test(claquete);
}

/** A praça da claquete (a sigla): a primeira, na ordem, cuja regra bate; sem regra que bata, a primeira cujo "também
    lida como" termina a claquete (" BH"); nenhuma, a padrão. (Com as de fábrica, só a padrão tem "também lida como":
    "RIO SHOW REDE" continua do Rio.) A praça "pelo campo do card" (#560, a IN) não sai da claquete. */
export function reconhecerPraca(claquete: string, pracas: readonly Praca[] = pracasRegistradas()): string {
  return (pracaEscritaNoNome(claquete, pracas) ?? pracaPadrao(pracas).sigla);
}

/** A praça que a claquete escreve (a sigla), ou null quando o nome não diz nenhuma: a mesma leitura do
    `reconhecerPraca`, sem cair na padrão. As Duplicadas usam para o nome valer sobre a coluna da linha. */
export function pracaEscritaNoNome(claquete: string, pracas: readonly Praca[] = pracasRegistradas()): string | null {
  const c = String(claquete ?? '').trim();
  const doTrello = pracasDoTrello(pracas).filter((p) => p.regra?.onde !== 'campo');
  const pelaRegra = doTrello.find((p) => p.regra && bate(p.regra, c));
  const peloTambem = pelaRegra ? null : doTrello.find((p) => bate({ onde: 'fim', palavras: p.tambem }, c));
  return (pelaRegra ?? peloTambem)?.sigla ?? null;
}

/**
 * A praça escrita numa linha da pauta, sem o código das versões (a sigla): a do `pracaEscritaNoNome` e também a sigla ou o
 * "também lida como" no fim ("… IN"), com ou sem a letra e a versão depois ("… SP - D", "… SP V1"). A IN também é
 * palavra ("Drive In", "DRIVE IN"): só vale em maiúsculas e num nome com data ou ano. A praça
 * que se escreve no começo (o Rio) não se lê no fim. null sem praça escrita ou com a palavra da praça padrão ("Rede").
 */
export function pracaNaLinha(claquete: string, pracas: readonly Praca[] = pracasRegistradas()): string | null {
  const padrao = pracaPadrao(pracas).sigla;
  const nome = String(claquete ?? '').trim();
  const doNome = (t: string) => {
    const escrita = pracaEscritaNoNome(t, pracas);
    if (escrita && escrita !== padrao) return escrita;
    return pracasDoTrello(pracas).find((p) => p.sigla !== padrao && p.regra?.onde !== 'comeco' && reDaPracaNoFim(p)?.test(t) && (p.regra?.onde !== 'campo' || /\d/.test(t)))?.sigla ?? null;
  };
  const semCodigo = nome.replace(/\s*\([^()]*\)$/, '');
  for (const t of new Set([nome, nome.replace(LETRA_E_VERSAO_NO_FIM, ''), semCodigo, semCodigo.replace(LETRA_E_VERSAO_NO_FIM, '')])) {
    const praca = doNome(t);
    if (praca) return praca;
  }
  return null;
}

/**
 * O nome da claquete com a praça do card, o mesmo na Pauta, no Montar e na Agenda da fila: a palavra da regra no fim
 * (" SP") ou no começo ("RIO "), e a sigla no fim na praça sem palavra na regra (IN). Uma vez só: a que já a escreve,
 * também antes da letra ou da versão ("… SP - D"), fica como está. A da praça padrão não leva
 * nada.
 * @param claquete o nome sem o código das versões (com ele, `claqueteComPraca`)
 */
export function comAPraca(claquete: string, sigla: string, pracas: readonly Praca[] = pracasRegistradas()): string {
  const praca = pracasDoTrello(pracas).find((p) => p.sigla === sigla);
  if (!praca || praca === pracaPadrao(pracas)) return claquete;
  const palavra = praca.regra?.palavras[0];
  if (palavra && praca.regra?.onde === 'comeco') return comecaComAPraca(claquete, praca) ? claquete : `${palavra} ${semAPracaPadrao(claquete, pracas)}`;
  const noFim = reDaPracaNoFim(praca) ?? /$^/;
  const fim = LETRA_E_VERSAO_NO_FIM.exec(claquete)?.[0] ?? '';
  const base = claquete.slice(0, claquete.length - fim.length);
  if (noFim.test(claquete) || noFim.test(base) || pracaNaLinha(claquete, pracas) === sigla) return claquete;
  const marca = palavra ?? praca.sigla;
  // depois do traço, a letra fica no fim: "… SP - D"
  return /^\s+[-–]/.test(fim) ? `${semAPracaPadrao(base, pracas)} ${marca}${fim}` : `${semAPracaPadrao(claquete, pracas)} ${marca}`;
}

/** Troca o que `re` acha no fim do nome, também antes da letra e da versão ("… REDE - D"). */
function trocarNoFim(claquete: string, re: RegExp, por: string): string {
  if (re.test(claquete)) return claquete.replace(re, por);
  const fim = LETRA_E_VERSAO_NO_FIM.exec(claquete)?.[0] ?? '';
  return claquete.slice(0, claquete.length - fim.length).replace(re, por) + fim;
}

/** A claquete sem a palavra da praça padrão no fim ("Feira 28/12 REDE" → "Feira 28/12"). */
export function semAPracaPadrao(claquete: string, pracas: readonly Praca[] = pracasRegistradas()): string {
  const re = rePadraoNoFim(pracas);
  return re ? trocarNoFim(claquete, re, '') : claquete;
}

const TODAS_NO_FIM = new RegExp(`\\s+${MARCA_TODAS}$`, 'i');
/** A claquete sem a "PRACAS" do fim; null na que não a tem. */
export function semATodas(claquete: string): string | null {
  const sem = trocarNoFim(claquete, TODAS_NO_FIM, '');
  return sem === claquete ? null : sem;
}

/** O nome, sem a letra e sem a praça (ou a "PRACAS") escrita no fim, termina em "RJ"? O "RJ" do fim é texto, e a chave sem a praça o
    ignora: entre dois cards da mesma chave, a linha prefere o que o escreve como ela. */
export function terminaEmRJ(claquete: string, pracas: readonly Praca[] = pracasRegistradas()): boolean {
  const semLetra = (t: string) => t.trim().replace(LETRA_E_VERSAO_NO_FIM, '');
  const semCodigo = semLetra(claquete);
  const nome = semAPracaPadrao(semATodas(semCodigo) ?? semCodigo, pracas);
  const daPraca = pracasDoTrello(pracas).find((p) => p.regra?.onde !== 'comeco' && reDaPracaNoFim(p)?.test(nome));
  return /\sRJ$/i.test(semLetra(daPraca ? nome.replace(reDaPracaNoFim(daPraca)!, '') : nome));
}

/** A praça da pessoa, quando é uma só; com várias, ou com todas (`null`), nenhuma. */
export const unicaPraca = (minhas: readonly string[] | null): string | null => (minhas?.length === 1 ? minhas[0] : null);

/**
 * A praça que a folha de escrita propõe quando o roteiro ainda não tem uma (19/12/2026, proposta aprovada pelo usuário):
 * a que a claquete do título escreve (RIO vira RJ) ou, sem ela, a única praça de quem escreve. Sem nenhuma das duas,
 * nada: a praça padrão não entra sozinha, porque a escolha continua sendo de quem escreve.
 */
export function pracaProposta(titulo: string, minhas: readonly string[] | null, pracas: readonly Praca[] = pracasRegistradas()): string | null {
  return pracaEscritaNoNome(titulo, pracas) ?? unicaPraca(minhas);
}

/* ---------- a regra da praça no card (#282) ---------- */

/** O que a regra da praça olha no card: a claquete, as etiquetas do card no Trello e se ele foi criado pela prévia. */
export interface CardParaARegra {
  claquete: string;
  /** os nomes das etiquetas do card no Trello (as que o PROMeiro sabe) */
  etiquetasDoTrello?: readonly string[];
  /** o card criado pela prévia (o card de filme): conta como tendo a etiqueta, mesmo que ela falte no Trello */
  daPrevia?: boolean;
}

/** Sem caixa, acento e pontuação, com os espaços em um só ("Rio-VT" → "RIO VT"). */
const semPontuacao = (s: string) => comparavel(s).replace(/[^A-Z0-9]+/g, ' ').trim();

/** A regra bate no card? "Começa com": a palavra inteira no começo da claquete ("RIO VT Festa", "VT-Festa"; não "VTV");
    "termina em": a palavra inteira no fim; "tem a etiqueta": uma das etiquetas do card (o card da prévia conta). */
export function bateNoCard(regra: RegraDaPraca | null, card: CardParaARegra): boolean {
  const palavras = (regra?.palavras ?? []).map(semPontuacao).filter(Boolean);
  if (!regra || !palavras.length) return false;
  if (regra.onde === 'etiqueta') return !!card.daPrevia || (card.etiquetasDoTrello ?? []).some((e) => palavras.includes(semPontuacao(e)));
  const nome = semPontuacao(card.claquete);
  return palavras.some((w) => (regra.onde === 'comeco' ? nome === w || nome.startsWith(`${w} `) : nome === w || nome.endsWith(` ${w}`)));
}

/**
 * A praça sem opção no Trello em que o card fica (#282: os Filmes, os VTs), ou null quando ele fica na praça dele. As
 * regras são conferidas na ordem das praças, e a primeira que bate decide: sendo de uma praça do Trello, o card fica na
 * dele ("RIO VT …" com o RJ antes dos VTs é do RJ); sem nenhuma, o "também lida como" das sem opção (no fim da claquete).
 * O card da prévia (`daPrevia`) conta como tendo a etiqueta só na praça dos filmes (#365).
 */
export function pracaSemOpcaoDoCard(card: CardParaARegra, pracas: readonly Praca[] = pracasRegistradas()): Praca | null {
  // #365: o card da prévia conta como tendo a etiqueta só na praça dos filmes
  const semPrevia = card.daPrevia ? { ...card, daPrevia: false } : card;
  const pelaRegra = pracas.find((p) => bateNoCard(p.regra, p.filmes ? card : semPrevia));
  if (pelaRegra) return pelaRegra.semOpcao ? pelaRegra : null;
  return pracas.find((p) => p.semOpcao && bateNoCard({ onde: 'fim', palavras: p.tambem }, card)) ?? null;
}

/** As listas do card no Trello (a entrada e a saída): as da praça sem opção em que ele fica (#282), as que ela tiver
    (listas que já existem, como a G5 usa as do RJ); o que ela não tiver, as da praça dele. undefined sem as duas. */
export function pracaDasListas(card: CardParaARegra & { praca: string | null }, pracas: readonly Praca[] = pracasRegistradas()): Praca | undefined {
  const daPraca = pracas.find((p) => p.sigla === card.praca);
  const semOpcao = pracaSemOpcaoDoCard(card, pracas);
  if (!semOpcao || (!semOpcao.entrada && !semOpcao.saida)) return daPraca;
  return { ...(daPraca ?? semOpcao), entrada: semOpcao.entrada || daPraca?.entrada || '', saida: semOpcao.saida || daPraca?.saida || '' };
}

/** A claquete com a marca da praça sem opção (#282, o pedido avulso): a primeira palavra da regra "começa com" na
    frente ("Festa" → "VT Festa") ou a da "termina em" no fim, quando a claquete ainda não bate. A da etiqueta, como veio. */
export function claqueteDaPraca(claquete: string, praca: Praca): string {
  const c = String(claquete ?? '').trim();
  const r = praca.regra;
  if (!r || r.onde === 'etiqueta' || !r.palavras.length || bateNoCard(r, { claquete: c })) return c;
  return r.onde === 'comeco' ? `${r.palavras[0]} ${c}`.trim() : `${c} ${r.palavras[0]}`.trim();
}

/** A praça de uma grafia lida ("REDE", "sp", a opção "Internacional" do Trello): a praça da sigla ou, sem nenhuma,
    a do "também lida como"; o que não é de nenhuma vira a padrão. */
export function normalizarPraca(lida: string, pracas: readonly Praca[] = pracasRegistradas()): string {
  const t = comparavel(lida);
  const doTrello = pracasDoTrello(pracas);
  // a sigla vale antes do "também lida como" de outra: criada a MG, "MG" é dela, mesmo com a G5 ainda lendo MG
  const daSigla = doTrello.find((p) => comparavel(p.sigla) === t);
  return (daSigla ?? doTrello.find((p) => p.tambem.some((x) => comparavel(x) === t)) ?? pracaPadrao(pracas)).sigla;
}

/** O texto sem a praça escrita no começo ("RIO FESTA 19 11" → "FESTA 19 11"): a palavra e os espaços depois dela. */
export function semPracaNoComeco(texto: string, pracas: readonly Praca[] = pracasRegistradas()): string {
  const re = rePracaNoComeco(pracas);
  return re ? texto.replace(re, '') : texto;
}

/** A chave da claquete sem a praça e sem a marca de todas ("FEIRA 28 12 SP" e "FEIRA 28 12 SP D" → "FEIRA 28 12" e
    "FEIRA 28 12 D"), para cruzar a pauta com as Produções. Na chave, a IN só sai depois de um número. */
export function chaveSemPraca(chave: string, pracas: readonly Praca[] = pracasRegistradas()): string {
  const tirar = (k: string) => {
    const sem = semPracaNoFim(k, pracas, [MARCA_TODAS]);
    const doCampo = sem !== k && pracasDoTrello(pracas).some((p) => p.regra?.onde === 'campo' && reDaPracaNoFim(p)?.test(k));
    return doCampo && !/\d/.test(sem) ? k : sem;
  };
  const direta = tirar(chave);
  if (direta !== chave) return direta;
  const fim = /(?: [A-Z])?(?: V\d{1,3})?$/.exec(chave)![0];
  return fim ? tirar(chave.slice(0, -fim.length)) + fim : chave;
}

/** O texto sem a praça escrita no fim ("FESTA 19 11 SP" → "FESTA 19 11"): os espaços e a palavra. `extras`: a marca
    que também sai (a `MARCA_TODAS`). */
export function semPracaNoFim(texto: string, pracas: readonly Praca[] = pracasRegistradas(), extras: [] | [typeof MARCA_TODAS] = []): string {
  const re = extras.length ? rePracaOuTodasNoFim(pracas) : rePracaNoFim(pracas);
  return re ? texto.replace(re, '') : texto;
}

/* ---------- as praças da configuração ---------- */

type Ambiente = Record<string, string | undefined>;

/** "G5=abc,SP=def" → { G5: 'abc', SP: 'def' } */
const pares = (v: string | undefined) =>
  Object.fromEntries(
    String(v || '')
      .split(',')
      .map((p) => p.split('=').map((x) => x.trim()))
      .filter(([k, val]) => k && val),
  ) as Record<string, string>;

/** A sigla que a praça de fábrica tinha antes (a Internacional era INTER): as variáveis já salvas com ela seguem valendo. */
const SIGLA_ANTIGA: Record<string, string> = { IN: 'INTER' };

/** As praças de fábrica com a entrada, a saída e a opção das variáveis de hoje: TRELLO_LISTA_<SIGLA>,
    TRELLO_SAIDA_<SIGLA> e TRELLO_PRACAS ("G5=opção,SP=opção"). */
export function pracasDeFabrica(env: Ambiente = {}): Praca[] {
  const opcoes = pares(env.TRELLO_PRACAS);
  return PRACAS_DE_FABRICA.map((p) => ({
    ...p,
    noFiltro: env.PRACAS_NO_FILTRO === 'icone' ? ('icone' as const) : p.noFiltro,
    regra: p.regra && { ...p.regra, palavras: [...p.regra.palavras] },
    tambem: [...p.tambem],
    // a praça sem opção no Trello (#282) não tem variável nem opção: as listas dela se escolhem na Configuração
    entrada: p.semOpcao ? '' : String(env[`TRELLO_LISTA_${p.sigla}`] ?? env[`TRELLO_LISTA_${SIGLA_ANTIGA[p.sigla]}`] ?? '').trim(),
    saida: p.semOpcao ? '' : String(env[`TRELLO_SAIDA_${p.sigla}`] ?? env[`TRELLO_SAIDA_${SIGLA_ANTIGA[p.sigla]}`] ?? '').trim(),
    opcao: p.semOpcao ? '' : (opcoes[p.sigla] ?? opcoes[SIGLA_ANTIGA[p.sigla]] ?? ''),
  }));
}

const textos = (v: unknown) => (Array.isArray(v) ? v.map((x) => palavraDaPraca(String(x ?? ''))).filter(Boolean) : []);

/** A praça que só pode vir do campo Praça do card (#560): a IN (INTER), que tem opção no Trello. A regra "termina em" e a
    "começa com" não valem para ela. */
export function soPeloCampo(p: { sigla: string; semOpcao?: boolean }): boolean {
  return !p.semOpcao && (p.sigla === 'IN' || p.sigla === SIGLA_ANTIGA.IN);
}

/** Uma praça salva, com o que faltar preenchido; null se não tem sigla. */
export function pracaSalva(v: unknown, antigoNoFiltro?: unknown): Praca | null {
  if (!v || typeof v !== 'object') return null;
  const o = v as Record<string, unknown>;
  const sigla = comparavel(String(o.sigla ?? ''));
  if (!sigla) return null;
  const r = o.regra as Record<string, unknown> | null | undefined;
  const palavras = textos(r?.palavras);
  const semOpcao = o.semOpcao === true;
  // "tem a etiqueta" é só da praça sem opção no Trello (#282); "pelo campo do card", só da praça do Trello (#560)
  const lida = r?.onde === 'fim' || r?.onde === 'comeco' || (r?.onde === 'etiqueta' && semOpcao) || (r?.onde === 'campo' && !semOpcao) ? r.onde : null;
  // #560: a Internacional salva antes, com a regra pela claquete, passa a vir do campo do card; as palavras dela seguem
  // no "também lida como", que lê a opção do Trello
  const internacionalAntiga = soPeloCampo({ sigla, semOpcao }) && (lida === 'fim' || lida === 'comeco');
  const onde = internacionalAntiga ? 'campo' : lida;
  const tambem = textos(o.tambem);
  // #560: o JSON salvo antes das letras e do ícone fica com os de fábrica da sigla
  const letras = letrasDoTexto(String(o.letras ?? ''));
  const icone = String(o.icone ?? '').trim();
  // a escolha da praça; a salva antes dela segue a escolha global de antes (PRACAS_NO_FILTRO) ou, sem ela, a de fábrica da sigla
  const noFiltro = o.noFiltro === 'letras' || o.noFiltro === 'icone' ? o.noFiltro : antigoNoFiltro === 'icone' ? 'icone' : noFiltroDeFabrica(sigla);
  return {
    sigla,
    nome: String(o.nome ?? '').trim() || sigla,
    letras: letras.length === 2 ? letras : letrasDeFabrica(sigla),
    icone: /^[a-z][a-z0-9-]{0,40}$/.test(icone) ? icone : iconeDeFabrica(sigla),
    noFiltro,
    // a praça que vem do campo do card não é a padrão: o card sem o campo cairia nela mesma
    padrao: o.padrao === true && !semOpcao && onde !== 'campo',
    regra: onde === 'campo' ? { onde, palavras: [] } : onde && palavras.length ? { onde, palavras } : null,
    tambem: internacionalAntiga ? [...tambem, ...palavras.filter((w) => !tambem.includes(w))] : tambem,
    entrada: String(o.entrada ?? '').trim(),
    saida: String(o.saida ?? '').trim(),
    opcao: semOpcao ? '' : String(o.opcao ?? '').trim(),
    ...(semOpcao ? { semOpcao: true as const } : {}),
    // #365: a marca da praça dos filmes, só na sem opção no Trello
    ...(semOpcao && o.filmes === true ? { filmes: true as const } : {}),
  };
}

/**
 * As praças que valem: a coleção salva na Configuração (PRACAS, em JSON), ou, sem ela (ou ilegível), as de fábrica
 * montadas das variáveis de hoje. Sigla repetida fica só a primeira; sem padrão marcada, a primeira é a padrão.
 */
export function pracasDaConfiguracao(env: Ambiente = {}): Praca[] {
  let salvas: unknown = null;
  try {
    salvas = env.PRACAS ? JSON.parse(env.PRACAS) : null;
  } catch {
    salvas = null;
  }
  const lidas = (Array.isArray(salvas) ? salvas : []).map((v) => pracaSalva(v, env.PRACAS_NO_FILTRO)).filter((p): p is Praca => !!p);
  const unicas = lidas.filter((p, i) => lidas.findIndex((o) => o.sigla === p.sigla) === i);
  if (!unicas.some((p) => !p.semOpcao)) return pracasDeFabrica(env);
  // #560: a padrão salva que deixou de valer (a praça "pelo campo do card") volta à de fábrica
  const perdeuAPadrao = !unicas.some((p) => p.padrao) && (salvas as { padrao?: unknown }[]).some((s) => s?.padrao === true);
  const daFabrica = PRACAS_DE_FABRICA.find((p) => p.padrao)!.sigla;
  const podeSerPadrao = (p: Praca) => !p.semOpcao && p.regra?.onde !== 'campo';
  const padrao =
    unicas.find((p) => p.padrao) ??
    (perdeuAPadrao ? unicas.find((p) => p.sigla === daFabrica && podeSerPadrao(p)) : undefined) ??
    unicas.find(podeSerPadrao) ??
    unicas.find((p) => !p.semOpcao)!;
  const filmes = pracaDosFilmesSalva(unicas);
  return unicas.map((p) => {
    const { filmes: _marca, ...semAMarca } = p;
    return { ...semAMarca, padrao: p === padrao, ...(p === filmes ? { filmes: true as const } : {}) };
  });
}

/**
 * #365: a praça dos filmes da coleção salva: a primeira marcada; na coleção salva antes da marca (nenhuma marcada), a
 * migração compatível: a praça FILMES sem opção no Trello com a regra "tem a etiqueta" (a de fábrica). Sem ela, nenhuma.
 */
function pracaDosFilmesSalva(pracas: readonly Praca[]): Praca | undefined {
  return pracas.find((p) => p.filmes && p.semOpcao) ?? (pracas.some((p) => p.filmes) ? undefined : pracas.find((p) => p.sigla === 'FILMES' && p.semOpcao && p.regra?.onde === 'etiqueta'));
}

/**
 * A coleção salva antes do #282 com as praças sem opção no Trello de fábrica (os Filmes e os VTs) que ela não tem: as
 * duas antes da primeira praça do Trello com regra (os VTs antes do RIO, para "RIO VT …" ser VT), na ordem de fábrica.
 * A coleção que já tem uma praça sem opção (ou a sigla de uma delas) fica como está.
 */
export function comAsSemOpcaoDeFabrica(pracas: readonly Praca[]): Praca[] {
  const faltam = PRACAS_DE_FABRICA.filter((f) => f.semOpcao && !pracas.some((p) => p.sigla === f.sigla));
  if (!faltam.length || pracas.some((p) => p.semOpcao)) return [...pracas];
  const copias = faltam.map((f) => ({ ...f, regra: f.regra && { ...f.regra, palavras: [...f.regra.palavras] }, tambem: [...f.tambem] }));
  const i = pracas.findIndex((p) => !p.semOpcao && p.regra);
  const onde = i < 0 ? pracas.length : i;
  return [...pracas.slice(0, onde), ...copias, ...pracas.slice(onde)];
}

/** O que o navegador precisa saber das praças (sem os ids do Trello). */
export const pracasParaONavegador = (pracas: readonly Praca[]): Praca[] => pracas.map((p) => ({ ...p, ...sem }));

/* ---------- as praças do navegador ---------- */

/* O reconhecimento é síncrono e chamado em muitos pontos (a claquete digitada, a leitura do roteiro, a comparação de
   claquetes). O navegador registra as praças que o servidor mandou (no /api/eu, a primeira coisa que ele pede) e, até
   elas chegarem ou sem servidor, valem as de fábrica. O servidor não registra nada: passa as praças da configuração
   de agora a cada chamada. */
let registradas: readonly Praca[] = PRACAS_DE_FABRICA;

/** Registra as praças (as do servidor); null ou vazio volta às de fábrica. */
export function registrarPracas(pracas: readonly unknown[] | null | undefined) {
  const lidas = pracasDaConfiguracao({ PRACAS: JSON.stringify(pracas ?? []) });
  registradas = pracas?.length && lidas.length ? lidas : PRACAS_DE_FABRICA;
}

/** As praças registradas no navegador (as de fábrica, até o servidor mandar as dele). */
export const pracasRegistradas = (): readonly Praca[] => registradas;
