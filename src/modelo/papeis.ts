/* Os papéis do PROMeiro (#203): o que cada papel pode, numa lista fixa de permissões, e quem tem qual papel. Uma
   pessoa, um papel; o papel vem só do SQLite do PROMeiro (ADR 0009), nunca do Teable. As regras sem rede, as mesmas no
   servidor (que decide) e no navegador (que só esconde o que a pessoa não pode). Só sintaxe que o Node apaga. */
import { nomeComparavel } from './ligarPeloNome.ts';

/** A lista fixa de permissões, tirada do levantamento de toda checagem de papel do código (#203). A ordem é a da tela. */
export const PERMISSOES = [
  { id: 'ver', nome: 'Ver o PROMeiro', oque: 'as telas e as listas; sem ela, a pessoa vê só a tela de espera' },
  { id: 'revisar', nome: 'Revisar e enviar roteiros', oque: 'subir, revisar e apagar o roteiro da fila, mandar ao Trello, sugerir ao escrito e dar o apelido' },
  { id: 'filmes', nome: 'Revisar e enviar filmes', oque: 'as prévias dos filmes e o envio ao Trello' },
  { id: 'escrever', nome: 'Escrever roteiros', oque: 'começar um Roteiro no PROMeiro; dá a área Redator' },
  { id: 'escrever-da-equipe', nome: 'Escrever nos roteiros da equipe', oque: 'escrever no Roteiro visível de outra pessoa' },
  { id: 'editar', nome: 'Editar chamadas', oque: 'a área Editor: os roteiros que a pessoa edita e o que sobrou na Pauta' },
  { id: 'comentar', nome: 'Comentar', oque: 'comentar nos Roteiros escritos no PROMeiro' },
  { id: 'aprovar-roteiro', nome: 'Aprovar roteiro', oque: 'aprovar e reprovar o Roteiro escrito no PROMeiro que foi mandado para aprovação (#425)' },
  { id: 'producoes', nome: 'Atribuir arte e mudar a prioridade', oque: 'pegar, entregar e mexer no card aberto das Produções (com o designer ligado)' },
  { id: 'prazo', nome: 'Definir o prazo', oque: 'definir, mudar e tirar o prazo das Produções (quem criou a Produção também define o dela)' },
  { id: 'pedir-arte', nome: 'Pedir arte', oque: 'o pedido avulso na Entrada das Produções: juntar a uma Produção ou criar o card novo, sem roteiro' },
  { id: 'campanhas', nome: 'Campanhas', oque: 'criar, renomear, ligar e tirar Produções das campanhas' },
  { id: 'cadastrar', nome: 'Cadastrar', oque: 'atrações, redatores, editores e keys' },
  { id: 'ilhas', nome: 'Ilhas', oque: 'cadastrar, mudar, juntar e remover as ilhas da escala da edição' },
  { id: 'pauta', nome: 'Montar e publicar a pauta', oque: 'o que cada editor edita (as claquetes, as infos e os avisos), o recado do dia, o rascunho, publicar e o que ficou de fora; não as posições da escala da edição' },
  { id: 'escala-edicao', nome: 'Escala da edição', oque: 'as posições do dia no Montar (o editor, o turno, a ilha e o horário), as ausências (com o motivo), o Repetir e os turnos da edição' },
  { id: 'escala-arte', nome: 'Escala da arte', oque: 'o padrão de cada designer (o turno e os dias) e as exceções: folga, férias, troca e plantão' },
  { id: 'cadastros', nome: 'Cuidar dos cadastros', oque: 'o e-mail dos cadastros, ligar pessoas e cadastros, os nomes novos da pauta e os Padeiros' },
  { id: 'apagar', nome: 'Apagar', oque: 'remover cadastros e keys, apagar o Roteiro de outra pessoa, apagar e recriar duplicadas' },
  { id: 'acervo', nome: 'Acervo', oque: 'importar, desfazer e retomar a importação, as regras da atração e o pacote gráfico' },
  { id: 'manutencao', nome: 'Manutenção', oque: 'as Duplicadas, as Produções inteiras, a correção de grafia e o resumo da pauta' },
  { id: 'ver-arquivo', nome: 'Ver o arquivo', oque: 'buscar e abrir qualquer roteiro antigo no Arquivo de roteiros' },
  { id: 'excluir-arquivo', nome: 'Excluir do arquivo', oque: 'apagar roteiros guardados no Arquivo de roteiros' },
  { id: 'roteiros-de-todos', nome: 'Roteiros de todos', oque: 'ver os roteiros de todos no Redator e no Editor, com o "de quem"' },
  { id: 'configuracao', nome: 'Configuração', oque: 'a Configuração (com as Pessoas e os Papéis) e o Andamento' },
] as const;

export type Permissao = (typeof PERMISSOES)[number]['id'];

/** Os temas da tabela dos papéis (#219): as permissões agrupadas pelo assunto, na ordem da tela. Cada permissão está
    em um tema só. A Pauta e a Escala são dois (#370): a pauta é o que cada um faz; a escala, quando (e, na edição, em
    que ilha) cada um trabalha. Agrupar não muda o efeito de nenhuma permissão. A Escala da edição (#373) é a parte da
    escala que se monta no Montar a pauta: as posições, as ausências e o Repetir. */
export const TEMAS_DAS_PERMISSOES: readonly { nome: string; permissoes: readonly Permissao[] }[] = [
  { nome: 'Roteiros', permissoes: ['ver', 'revisar', 'escrever', 'escrever-da-equipe', 'comentar', 'aprovar-roteiro', 'roteiros-de-todos'] },
  { nome: 'Filmes e produção', permissoes: ['filmes', 'editar', 'producoes', 'prazo', 'pedir-arte', 'campanhas'] },
  { nome: 'Pauta', permissoes: ['pauta'] },
  { nome: 'Escala', permissoes: ['ilhas', 'escala-edicao', 'escala-arte'] },
  { nome: 'Cadastros', permissoes: ['cadastrar', 'cadastros', 'acervo', 'apagar'] },
  { nome: 'Arquivo e manutenção', permissoes: ['ver-arquivo', 'excluir-arquivo', 'manutencao'] },
  { nome: 'Configuração', permissoes: ['configuracao'] },
];
export const TODAS: readonly Permissao[] = PERMISSOES.map((p) => p.id);
export const ehPermissao = (x: unknown): x is Permissao => TODAS.includes(x as Permissao);

/** Os papéis que não se apagam: o administrador (o topo da configuração), os dois Produtores (o da edição e o do
    design, #215) e o Convidado (quem não tem outro). O id "produtor" é o Produtor do design: era o Produtor de antes
    do #215, e o id fica (as pessoas e o histórico apontam para ele). */
export const FIXOS = ['admin', 'produtor-edicao', 'produtor', 'convidado'] as const;
export const ehFixo = (id: string) => (FIXOS as readonly string[]).includes(id);
/** O papel de quem chega: quem entra pelo Access e ainda não tem função. Com o OK, só vê; sem ele, espera (#203). */
export const CONVIDADO = 'convidado';
export const ADMIN = 'admin';
/** O Produtor da edição (#215): o Editor, e mais a pauta, as ilhas e as campanhas (#218). É o papel da coordenação de antes (#123), a marca
    "produtor" nos Editores dos Cadastros. */
export const PRODUTOR_DA_EDICAO = 'produtor-edicao';
/** O Produtor do design (#215): o Designer, e mais o cuidado da casa. O Produtor de antes do #215 virou ele. */
export const PRODUTOR_DO_DESIGN = 'produtor';
/** Os dois papéis de fábrica que aprovam roteiro (#431): o Redator, e mais o aprovar roteiro, escrever nos roteiros da
    equipe e os roteiros de todos. Não são fixos (o administrador apaga), e no banco que já existe nascem uma vez só. */
export const COORDENADOR_DE_PROMO = 'coordenador-de-promo';
export const DIRETOR_DE_PROMO = 'diretor-de-promo';
export const PAPEIS_DE_PROMO: readonly string[] = [COORDENADOR_DE_PROMO, DIRETOR_DE_PROMO];
/** O Coordenador de design (#438), no mesmo nível do Produtor do design: nasce como tudo dele, sem nada a mais (o
    administrador liga o que quiser a mais). Não é fixo, e no banco que já existe nasce uma vez só. */
export const COORDENADOR_DE_DESIGN = 'coordenador-de-design';

export interface Papel {
  id: string;
  nome: string;
  /** as permissões a mais: as do próprio papel, fora as que vêm do papel de base */
  permissoes: Permissao[];
  /** o papel de base (#215): este tem tudo o que ele tem, e mais as permissões a mais; null, sem base */
  herda?: string | null;
  /** #383: bate ponto (o turno com horário, na escala da arte). Sem a marca, bate: os papéis de antes seguem como
      estavam. É do próprio papel: não vem da base. */
  batePonto?: boolean;
  /** #394: faz plantão (a escala da arte oferece o plantão a quem o tem). Sem a marca, faz. É do próprio papel. */
  fazPlantao?: boolean;
}

/** O papel bate ponto (#383)? Sem a marca, bate. */
export const batePonto = (papel: { batePonto?: boolean } | null | undefined) => papel?.batePonto !== false;

/** Os e-mails (minúsculos) das pessoas cujo papel não bate ponto (#383): na escala da arte, elas têm só os dias, sem
    turno e sem horário, e cada dia trabalhado conta uma diária inteira. */
export const semPontoDe = (pessoas: readonly { email: string; papel: string }[], papeis: readonly { id: string; batePonto?: boolean }[]): string[] =>
  pessoas.filter((p) => { const papel = papeis.find((x) => x.id === p.papel); return !!papel && !batePonto(papel); }).map((p) => p.email.trim().toLowerCase());

/** O papel faz plantão (#394)? Sem a marca, faz. */
export const fazPlantao = (papel: { fazPlantao?: boolean } | null | undefined) => papel?.fazPlantao !== false;

/** Os e-mails (minúsculos) das pessoas cujo papel não faz plantão (#394): a escala da arte não lhes oferece o plantão, e
    o servidor recusa. */
export const semPlantaoDe = (pessoas: readonly { email: string; papel: string }[], papeis: readonly { id: string; fazPlantao?: boolean }[]): string[] =>
  pessoas.filter((p) => { const papel = papeis.find((x) => x.id === p.papel); return !!papel && !fazPlantao(papel); }).map((p) => p.email.trim().toLowerCase());

/** O Designer IV (#394), pelo nome ("Designer IV" ou "Designer 4", sem caixa): um papel que o administrador cria. */
export const ehDesignerIV = (nome: string) => /^DESIGNER ?(IV|4)$/.test(nomeComparavel(nome));

/** A base de quem trabalha: ver, revisar e enviar (roteiros e filmes), comentar e cadastrar (o que todo mundo logado
    fazia antes do #203), e ver o Arquivo de roteiros (#206). */
const BASE: Permissao[] = ['ver', 'revisar', 'filmes', 'comentar', 'cadastrar', 'ver-arquivo'];
/** O que os papéis de promo (#431) somam ao Redator, na ordem da lista. */
const APROVADOR: Permissao[] = ['escrever-da-equipe', 'aprovar-roteiro', 'roteiros-de-todos'];

/**
 * Os papéis iniciais. O administrador pode tudo (também o prazo, #222); o designer, o redator e o editor têm a base e o que o cadastro de cada
 * um dava; o Convidado, nada. Os dois Produtores (#215) são incrementais: o da edição é o Editor e mais a pauta, a escala da edição (#373), as
 * ilhas (cadastrar, juntar e remover, #218), as campanhas (#218), escrever nos roteiros da equipe e os roteiros de todos; os dois definem o prazo das Produções (#222); o do design é o Designer e mais a escala da arte (#224), os filmes,
 * os cadastros, o acervo, a manutenção, apagar, excluir do arquivo e os roteiros de todos. Pedir arte (#211) nasce no
 * Designer e no Editor (e por isso nos dois Produtores, que herdam deles). "Cadastrar" e "revisar e
 * enviar filmes" já vêm da base: ficam na lista do usuário, mas o papel não os guarda (vêm herdados). O Coordenador e o
 * Diretor de promo (#431) são o Redator e mais o aprovar roteiro, escrever nos roteiros da equipe e os roteiros de todos
 * (o comentar vem do Redator), no fim da lista. O Coordenador de design (#438) é tudo do Produtor do design, sem nada a
 * mais, depois deles.
 */
export const PAPEIS_INICIAIS: readonly Papel[] = [
  { id: 'admin', nome: 'Administrador', permissoes: [...TODAS] },
  { id: PRODUTOR_DA_EDICAO, nome: 'Produtor da edição', herda: 'editor', permissoes: ['escrever-da-equipe', 'prazo', 'campanhas', 'ilhas', 'pauta', 'escala-edicao', 'roteiros-de-todos'] },
  { id: PRODUTOR_DO_DESIGN, nome: 'Produtor do design', herda: 'designer', permissoes: ['prazo', 'escala-arte', 'cadastros', 'apagar', 'acervo', 'manutencao', 'excluir-arquivo', 'roteiros-de-todos'] },
  { id: 'designer', nome: 'Designer', permissoes: [...BASE, 'producoes', 'pedir-arte', 'campanhas'] },
  { id: 'redator', nome: 'Redator', permissoes: [...BASE, 'escrever', 'campanhas'] },
  { id: 'editor', nome: 'Editor', permissoes: [...BASE, 'editar', 'pedir-arte'] },
  { id: 'convidado', nome: 'Convidado', permissoes: [] },
  { id: COORDENADOR_DE_PROMO, nome: 'Coordenador de promo', herda: 'redator', permissoes: [...APROVADOR] },
  { id: DIRETOR_DE_PROMO, nome: 'Diretor de promo', herda: 'redator', permissoes: [...APROVADOR] },
  { id: COORDENADOR_DE_DESIGN, nome: 'Coordenador de design', herda: PRODUTOR_DO_DESIGN, permissoes: [] },
];

/* ---------- a herança (#215): um papel tem tudo o que o de base tem, e mais as permissões a mais ---------- */

/** Os papéis que não herdam nem servem de base: o administrador já pode tudo, e o Convidado não mexe em nada. */
const FORA_DA_HERANCA = [ADMIN, CONVIDADO];

/** Os papéis de base de um papel, do mais perto ao mais longe ("Produtor da edição" → Editor), parando num ciclo ou
    num papel que sumiu (o banco pode ter um, de antes da recusa). */
export function basesDe(id: string, papeis: readonly Pick<Papel, 'id' | 'herda'>[]): string[] {
  const bases: string[] = [];
  let atual = papeis.find((p) => p.id === id)?.herda ?? null;
  while (atual && atual !== id && !bases.includes(atual) && papeis.some((p) => p.id === atual)) {
    bases.push(atual);
    atual = papeis.find((p) => p.id === atual)?.herda ?? null;
  }
  return bases;
}

/** As permissões que vêm da base (as de todos os papéis de base), na ordem da lista. */
export function permissoesHerdadas(id: string, papeis: readonly Papel[]): Permissao[] {
  const tem = new Set(basesDe(id, papeis).flatMap((b) => papeis.find((p) => p.id === b)?.permissoes ?? []));
  return TODAS.filter((p) => tem.has(p));
}

/** Tudo o que o papel pode: as permissões a mais e as que vêm da base, na ordem da lista. É o que o `pode()` confere. */
export function permissoesDoPapel(id: string, papeis: readonly Papel[]): Permissao[] {
  const proprio = papeis.find((p) => p.id === id);
  if (!proprio) return [];
  const tem = new Set([...proprio.permissoes, ...permissoesHerdadas(id, papeis)]);
  return permissoesLimpas(id, TODAS.filter((p) => tem.has(p)));
}

/** Por que o papel não pode herdar desta base, ou null quando pode (base null: sem base, sempre pode). Recusa o ciclo
    (a base que herda, direto ou não, deste papel). */
export function recusaDaHeranca(id: string, base: string | null, papeis: readonly Pick<Papel, 'id' | 'nome' | 'herda'>[]): string | null {
  if (!base) return null;
  if (FORA_DA_HERANCA.includes(id)) return id === ADMIN ? 'O administrador já pode tudo: não tem papel de base.' : 'O Convidado não mexe em nada: não tem papel de base.';
  const dela = papeis.find((p) => p.id === base);
  if (!dela) return 'Esse papel de base não existe mais.';
  if (FORA_DA_HERANCA.includes(base)) return `O ${dela.nome} não serve de base.`;
  if (base === id) return 'Um papel não herda dele mesmo.';
  if (basesDe(base, papeis).includes(id)) return `O ${dela.nome} já herda do ${papeis.find((p) => p.id === id)?.nome ?? id}: seria uma volta.`;
  return null;
}

/* ---------- as funções que não se misturam (#326) ---------- */

/** As funções do trabalho, pela permissão que dá cada uma: o Redator escreve roteiros, o Editor edita chamadas e o
    Designer atribui arte. O Redator não se mistura com as outras duas (o Editor e o Designer juntos, sim). */
const FUNCOES: readonly { nome: string; permissao: Permissao }[] = [
  { nome: 'Redator', permissao: 'escrever' },
  { nome: 'Editor', permissao: 'editar' },
  { nome: 'Designer', permissao: 'producoes' },
];

/** As funções que o papel mistura (["Redator", "Editor"]), ou [] quando não mistura. O Administrador pode tudo e não
    conta; os Produtores herdam só os da sua equipe. */
export function funcoesMisturadas(id: string, permissoes: readonly string[]): string[] {
  if (id === ADMIN || !permissoes.includes('escrever')) return [];
  const outras = FUNCOES.slice(1).filter((f) => permissoes.includes(f.permissao));
  return outras.length ? [FUNCOES[0].nome, ...outras.map((f) => f.nome)] : [];
}

/** "Redator e Editor", "Redator, Editor e Designer". */
export const textoDaMistura = (funcoes: readonly string[]) => (funcoes.length > 1 ? `${funcoes.slice(0, -1).join(', ')} e ${funcoes.at(-1)}` : (funcoes[0] ?? ''));

/**
 * Por que a mudança nos papéis (de `antes` para `depois`) não vale: um papel, ou quem herda dele, passaria a misturar o
 * Redator com o Editor ou com o Designer. A mistura que já havia antes (o conflito de antes, para o administrador
 * resolver) não trava as outras mudanças nem o desligar; só não pode crescer.
 */
export function recusaDaMistura(antes: readonly Papel[], depois: readonly Papel[]): string | null {
  for (const p of depois) {
    const agora = funcoesMisturadas(p.id, permissoesDoPapel(p.id, depois));
    if (!agora.length) continue;
    const era = antes.some((a) => a.id === p.id) ? funcoesMisturadas(p.id, permissoesDoPapel(p.id, antes)) : [];
    if (agora.some((f) => !era.includes(f))) return `O ${p.nome} ficaria ${textoDaMistura(agora)}: o Redator não se mistura com o Editor nem com o Designer.`;
  }
  return null;
}

/** Os papéis que herdam deste (direto ou não): os que perdem a base se ele sair. */
export const herdeirosDe = (id: string, papeis: readonly Pick<Papel, 'id' | 'herda'>[]) => papeis.filter((p) => p.id !== id && basesDe(p.id, papeis).includes(id)).map((p) => p.id);

/** As permissões que não se mudam: o administrador sempre tem a Configuração (para ninguém se trancar fora) e o
    Convidado nunca tem nada (ele só vê a tela de espera). */
export function travada(papel: string, permissao: Permissao): string | null {
  if (papel === ADMIN && permissao === 'configuracao') return 'O administrador sempre tem a Configuração: é por ela que se mudam os papéis.';
  if (papel === CONVIDADO) return 'O Convidado não mexe em nada: com o OK, só vê; sem ele, espera na tela de espera.';
  return null;
}

/** O que o Convidado pode (#203): com o OK, ver tudo sem mexer em nada; sem ele, nada (a tela de espera). O OK vem das
    tabelas de pessoas do Teable (designers, editores e redatores, pelo e-mail) ou do administrador. */
export const permissoesDoConvidado = (ok: boolean): Permissao[] => (ok ? ['ver'] : []);

/** As permissões na ordem da lista, sem repetir e sem o que não é permissão; o administrador sempre com a Configuração
    e o Convidado sem nada. */
export function permissoesLimpas(papel: string, lista: readonly unknown[]): Permissao[] {
  if (papel === CONVIDADO) return [];
  const tem = new Set(lista.filter(ehPermissao));
  if (papel === ADMIN) tem.add('configuracao');
  return TODAS.filter((p) => tem.has(p));
}

/** O nome do papel: sem espaços sobrando, até 40 letras, e sem repetir outro (sem caixa, acento e pontuação). */
export function nomeDoPapel(nome: unknown, outros: readonly Pick<Papel, 'id' | 'nome'>[], proprio = ''): { nome: string } | { erro: string } {
  const limpo = typeof nome === 'string' ? nome.replace(/\s+/g, ' ').trim().slice(0, 40) : '';
  if (!nomeComparavel(limpo)) return { erro: 'Dê um nome para o papel.' };
  const igual = outros.find((p) => p.id !== proprio && nomeComparavel(p.nome) === nomeComparavel(limpo));
  if (igual) return { erro: `Já existe o papel ${igual.nome}.` };
  return { nome: limpo };
}

/** O id de um papel novo, pelo nome ("Designer 4" → designer-4), sem repetir. */
export function idDoPapel(nome: string, ids: readonly string[]): string {
  const base = nomeComparavel(nome).toLowerCase().replace(/\s+/g, '-').slice(0, 30) || 'papel';
  let id = base;
  for (let n = 2; ids.includes(id); n++) id = `${base}-${n}`;
  return id;
}

/** O que a semeadura (#203) lê de uma pessoa nos cadastros de antes, uma vez só. */
export interface ReconhecidaAntes {
  admin?: boolean;
  coordenacao?: boolean;
  designer?: boolean;
  redator?: boolean;
  editor?: boolean;
}

/** As tabelas de pessoas do Teable, na ordem da dica. */
const TABELAS = ['designer', 'editor', 'redator'] as const;

/**
 * O que a semeadura dá: o administrador salvo fica administrador, a coordenação vira Produtor da edição (#215) e quem está numa só das
 * tabelas de pessoas do Teable ganha o papel dela. Quem está em duas ou mais fica Convidado com o OK (vê tudo) e a dica
 * das tabelas, para o administrador escolher o papel; quem não era nada, Convidado sem OK.
 */
export function papelDaSemeadura(r: ReconhecidaAntes): { papel: string; ok: boolean; dica: string } {
  if (r.admin) return { papel: 'admin', ok: true, dica: '' };
  if (r.coordenacao) return { papel: PRODUTOR_DA_EDICAO, ok: true, dica: '' };
  const tabelas = TABELAS.filter((t) => r[t]);
  if (tabelas.length === 1) return { papel: tabelas[0], ok: true, dica: '' };
  if (tabelas.length > 1) return { papel: CONVIDADO, ok: true, dica: `${tabelas.slice(0, -1).join(', ')} e ${tabelas.at(-1)} no Teable` };
  return { papel: CONVIDADO, ok: false, dica: '' };
}

/* ---------- a praça (#203): fica na pessoa, e limita só o que muda as coisas ---------- */

/** As permissões que valem só na praça da pessoa: montar e publicar a pauta, mexer nas Produções (etapa, designer,
    artes), definir o prazo (#222), pedir arte (#211) e ligar a Produção a uma campanha. As outras valem igual para todos. Ver nunca se limita. */
export const PERMISSOES_COM_PRACA: readonly Permissao[] = ['pauta', 'producoes', 'prazo', 'pedir-arte', 'campanhas'];

/** As praças de uma pessoa: null é "todas"; senão, a lista (sem caixa, sem repetir). */
export function pracasLimpas(pracas: unknown): string[] | null {
  if (pracas === null || pracas === undefined || pracas === 'todas') return null;
  if (!Array.isArray(pracas)) return null;
  const lista = [...new Set(pracas.filter((p): p is string => typeof p === 'string').map((p) => p.trim().toUpperCase()).filter((p) => /^[A-Z0-9]{1,12}$/.test(p)))];
  return lista;
}

/** Por que a pessoa não pode, nesta praça ("só para quem é do SP"), ou null quando pode. Sem praça (o que não tem),
    vale a permissão; a permissão sem praça não se limita. */
export function recusaDaPraca(quem: { permissoes?: readonly string[]; pracas?: readonly string[] | null } | null | undefined, permissao: Permissao, praca?: string | null): string | null {
  if (!quem?.permissoes?.includes(permissao)) return null;
  if (!praca || !PERMISSOES_COM_PRACA.includes(permissao) || !quem.pracas) return null;
  const p = praca.trim().toUpperCase();
  if (quem.pracas.includes(p)) return null;
  return soParaQuemE(quem.pracas);
}

/** "só para quem é do SP", "só para quem é de SP, RJ ou INTER": as praças da pessoa, no motivo da recusa. */
const soParaQuemE = (pracas: readonly string[]) => `só para quem é ${pracas.length === 1 ? `do ${pracas[0]}` : `de ${pracas.slice(0, -1).join(', ')} ou ${pracas.at(-1)}`}`;

/**
 * Por que a pessoa não pode mexer nesta claquete no Montar a pauta (#212: o Produtor só mexe nas claquetes da praça
 * dele), ou null quando pode. As praças da claquete são as das Produções que casam com ela: basta uma ser da pessoa (a
 * claquete de duas praças é das duas). A claquete sem praça (sem Produção, ou com a Produção sem praça) não é de
 * nenhuma praça: só quem tem todas mexe nela. Quem não tem a pauta, ou tem todas as praças, não é recusado aqui.
 * @returns o motivo curto ("é do RJ: só para quem é do SP"), que a tela mostra e o servidor completa
 */
export function recusaDaClaquete(quem: { permissoes?: readonly string[]; pracas?: readonly string[] | null } | null | undefined, pracasDaClaquete: readonly string[]): string | null {
  if (!quem?.permissoes?.includes('pauta') || !quem.pracas) return null;
  const minhas = quem.pracas;
  const dela = [...new Set(pracasDaClaquete.map((p) => p.trim().toUpperCase()).filter(Boolean))].sort();
  if (!dela.length) return 'não tem praça: só para quem é de todas as praças';
  if (dela.some((p) => minhas.includes(p))) return null;
  return `é ${dela.length === 1 ? `do ${dela[0]}` : `de ${dela.slice(0, -1).join(', ')} e ${dela.at(-1)}`}: ${soParaQuemE(minhas)}`;
}

/** O que uma pessoa do PROMeiro tem: o papel (id e nome) e as permissões dele. */
export interface PapelDaPessoa {
  papel: { id: string; nome: string };
  permissoes: Permissao[];
  /** as praças da pessoa (null: todas), que limitam as permissões com praça */
  pracas: string[] | null;
  /** o Convidado com o OK (vê tudo, sem mexer); quem tem outro papel, sempre true */
  ok: boolean;
}

/** A pessoa pode? Com a praça (#203), as permissões que mudam as coisas valem só nas praças da pessoa (o mesmo no
    servidor e no navegador). */
export const pode = (quem: { permissoes?: readonly string[]; pracas?: readonly string[] | null } | null | undefined, permissao: Permissao, praca?: string | null): boolean =>
  !!quem?.permissoes?.includes(permissao) && !recusaDaPraca(quem, permissao, praca);

/**
 * Quem mexe nas artes da lista (#339: renomear e marcar, na revisão e no card aberto): quem atribui arte na praça do
 * card (o administrador também: ele pode tudo) ou o designer do card, mesmo sem a ligação de designer de quem atribui.
 * @param podeAtribuir a pessoa tem "atribuir arte" na praça do card
 * @param voce o nome de designer da pessoa (a ligação), ou null
 * @param designers os designers do card
 */
export const podeMexerNaArte = ({ podeAtribuir, voce = null, designers = [] }: { podeAtribuir: boolean; voce?: string | null; designers?: readonly string[] }): boolean =>
  podeAtribuir || (!!voce && designers.some((d) => nomeComparavel(d) === nomeComparavel(voce)));

/**
 * Quem tira a marca "mudou no Trello" (ou "no card") de uma arte ao abrir o roteiro (#364): quem é do card (um dos
 * designers, o redator ou o editor do roteiro ligado, pelo nome do cadastro, ou o autor do escrito) ou quem atribui arte
 * na praça. Quem só lê vê a marca, e ela fica.
 */
export function podeTirarAMarca({ podeAtribuir, voce, card, autorDoEscrito = false }: { podeAtribuir: boolean; voce: { designer?: string | null; redator?: string | null; editor?: string | null }; card: { designers?: readonly string[]; redator?: string | null; editor?: string | null }; autorDoEscrito?: boolean }): boolean {
  if (podeAtribuir || autorDoEscrito) return true;
  const igual = (a?: string | null, b?: string | null) => !!a && !!b && !!nomeComparavel(a) && nomeComparavel(a) === nomeComparavel(b);
  return (card.designers ?? []).some((d) => igual(d, voce.designer)) || igual(card.redator, voce.redator) || igual(card.editor, voce.editor);
}

/**
 * Mudar o papel de alguém sem trancar ninguém fora: ninguém muda o próprio papel, e o último administrador (fora a
 * chave-mestra do Portainer) não deixa de ser.
 * @param admins os e-mails com o papel de administrador agora
 * @param mestra os e-mails do CADASTRO_ADMINS (sempre administradores)
 */
export function recusaDaTroca({ email, papel, eu, admins, mestra }: { email: string; papel: string; eu: string; admins: readonly string[]; mestra: readonly string[] }): string | null {
  const e = email.trim().toLowerCase();
  if (e === eu.trim().toLowerCase()) return 'Não dá para mudar o seu próprio papel.';
  if (mestra.includes(e)) return `${e} está no CADASTRO_ADMINS do Portainer (chave-mestra): é sempre administrador.`;
  const restam = new Set([...admins.filter((a) => a !== e), ...(papel === ADMIN ? [e] : []), ...mestra]);
  if (!restam.size) return 'Sobraria nenhum administrador: o PROMeiro precisa de pelo menos um.';
  return null;
}
