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
  { id: 'producoes', nome: 'Atribuir arte e mudar a prioridade', oque: 'pegar, entregar e mexer no card aberto das Produções (com o designer ligado)' },
  { id: 'campanhas', nome: 'Campanhas', oque: 'criar, renomear, ligar e tirar Produções das campanhas' },
  { id: 'cadastrar', nome: 'Cadastrar', oque: 'atrações, redatores, editores e keys' },
  { id: 'ilhas', nome: 'Ilhas', oque: 'cadastrar e mudar as ilhas' },
  { id: 'pauta', nome: 'Montar e publicar a pauta', oque: 'o rascunho, publicar, as ausências (com o motivo) e o que ficou de fora' },
  { id: 'cadastros', nome: 'Cuidar dos cadastros', oque: 'o e-mail dos cadastros, ligar pessoas e cadastros, os nomes novos da pauta e os Padeiros' },
  { id: 'apagar', nome: 'Apagar', oque: 'remover cadastros e keys, juntar e remover ilhas, apagar o Roteiro de outra pessoa, apagar e recriar duplicadas' },
  { id: 'acervo', nome: 'Acervo', oque: 'importar, desfazer e retomar a importação, as regras da atração e o pacote gráfico' },
  { id: 'manutencao', nome: 'Manutenção', oque: 'as Duplicadas, as Produções inteiras, a correção de grafia e o resumo da pauta' },
  { id: 'ver-arquivo', nome: 'Ver o arquivo', oque: 'buscar e abrir qualquer roteiro antigo no Arquivo de roteiros' },
  { id: 'excluir-arquivo', nome: 'Excluir do arquivo', oque: 'apagar roteiros guardados no Arquivo de roteiros' },
  { id: 'roteiros-de-todos', nome: 'Roteiros de todos', oque: 'ver os roteiros de todos no Redator e no Editor, com o "de quem"' },
  { id: 'configuracao', nome: 'Configuração', oque: 'a Configuração (com as Pessoas e os Papéis) e o Andamento' },
] as const;

export type Permissao = (typeof PERMISSOES)[number]['id'];
export const TODAS: readonly Permissao[] = PERMISSOES.map((p) => p.id);
export const ehPermissao = (x: unknown): x is Permissao => TODAS.includes(x as Permissao);

/** Os papéis que não se apagam: o administrador (o topo da configuração), o Produtor e o Convidado (quem não tem outro). */
export const FIXOS = ['admin', 'produtor', 'convidado'] as const;
export const ehFixo = (id: string) => (FIXOS as readonly string[]).includes(id);
/** O papel de quem chega: quem entra pelo Access e ainda não tem função. Com o OK, só vê; sem ele, espera (#203). */
export const CONVIDADO = 'convidado';
export const ADMIN = 'admin';

export interface Papel {
  id: string;
  nome: string;
  permissoes: Permissao[];
}

/** A base de quem trabalha: ver, revisar e enviar (roteiros e filmes), comentar e cadastrar (o que todo mundo logado
    fazia antes do #203), e ver o Arquivo de roteiros (#206). */
const BASE: Permissao[] = ['ver', 'revisar', 'filmes', 'comentar', 'cadastrar', 'ver-arquivo'];

/**
 * Os papéis iniciais, com o que cada papel antigo podia no dia da troca (o teste de migração confere rota a rota). O
 * administrador pode tudo; o Produtor (a coordenação de antes) nasce no topo: tudo, menos a Configuração. O designer, o
 * redator e o editor têm a base e o que o cadastro de cada um dava; o Convidado, nada.
 */
export const PAPEIS_INICIAIS: readonly Papel[] = [
  { id: 'admin', nome: 'Administrador', permissoes: [...TODAS] },
  { id: 'produtor', nome: 'Produtor', permissoes: TODAS.filter((p) => p !== 'configuracao') },
  { id: 'designer', nome: 'Designer', permissoes: [...BASE, 'producoes', 'campanhas'] },
  { id: 'redator', nome: 'Redator', permissoes: [...BASE, 'escrever', 'campanhas'] },
  { id: 'editor', nome: 'Editor', permissoes: [...BASE, 'editar'] },
  { id: 'convidado', nome: 'Convidado', permissoes: [] },
];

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
 * O que a semeadura dá: o administrador salvo fica administrador, a coordenação vira Produtor e quem está numa só das
 * tabelas de pessoas do Teable ganha o papel dela. Quem está em duas ou mais fica Convidado com o OK (vê tudo) e a dica
 * das tabelas, para o administrador escolher o papel; quem não era nada, Convidado sem OK.
 */
export function papelDaSemeadura(r: ReconhecidaAntes): { papel: string; ok: boolean; dica: string } {
  if (r.admin) return { papel: 'admin', ok: true, dica: '' };
  if (r.coordenacao) return { papel: 'produtor', ok: true, dica: '' };
  const tabelas = TABELAS.filter((t) => r[t]);
  if (tabelas.length === 1) return { papel: tabelas[0], ok: true, dica: '' };
  if (tabelas.length > 1) return { papel: CONVIDADO, ok: true, dica: `${tabelas.slice(0, -1).join(', ')} e ${tabelas.at(-1)} no Teable` };
  return { papel: CONVIDADO, ok: false, dica: '' };
}

/* ---------- a praça (#203): fica na pessoa, e limita só o que muda as coisas ---------- */

/** As permissões que valem só na praça da pessoa: montar e publicar a pauta, mexer nas Produções (etapa, designer,
    prazo, artes) e ligar a Produção a uma campanha. As outras valem igual para todos. Ver nunca se limita. */
export const PERMISSOES_COM_PRACA: readonly Permissao[] = ['pauta', 'producoes', 'campanhas'];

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
