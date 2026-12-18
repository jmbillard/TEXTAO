/* As páginas da Configuração (#218): uma por assunto, numa coluna à esquerda que recolhe até ficar só com os ícones e
   as bolinhas de atenção. Cada página só aparece para quem tem a permissão dela; as Preferências, que não pedem
   permissão, abrem a coluna, e o Sistema fica no pé. A
   coluna recolhida é lembrada por pessoa, em qualquer aparelho (as preferências, #101). Regras puras, as mesmas no
   servidor (que confere a preferência) e no navegador. */
import type { Permissao } from './papeis';

export type IdDaPagina = 'preferencias' | 'pessoas' | 'atracoes' | 'padeiros' | 'edicao' | 'design' | 'filmes' | 'trello' | 'teams' | 'sistema';

/** O ícone de cada página (o nome em icones.tsx). */
export type IconeDaPagina = 'pessoa' | 'pessoas' | 'atracao' | 'chave' | 'edicao' | 'arte' | 'filme' | 'trello' | 'fala' | 'ajustes' | 'pino';

export interface PaginaDaConfiguracao {
  id: IdDaPagina;
  nome: string;
  icone: IconeDaPagina;
  /** quem vê, na etiqueta do topo da página */
  quem: string;
  /** basta uma destas para ver a página; `'nenhuma'`: a página não pede permissão (as Preferências) */
  permissoes: readonly Permissao[] | 'nenhuma';
  /** o lugar na coluna: no topo, antes da porta das Pendências (as Preferências), ou no pé, separada das outras (o
      Sistema); sem dizer, no meio */
  lugar?: 'topo' | 'pe';
  /** a página existe nesta instância? Sem dizer, existe sempre. */
  existe?: (instancia: InstanciaDasPaginas) => boolean;
}

/** As páginas, na ordem da coluna. Pessoas e papéis, Filmes, Trello e praças e Sistema são do administrador; Atrações,
    de quem cadastra (#220). A Pauta e escala virou duas (#368): Edição (os turnos da edição, as ilhas, as etiquetas, o
    cartão do Teams) e Design (os turnos do design e a escala do design, com o plantão; chamava Arte até o pedido do
    usuário de 12/12/2026). As duas, como a antiga, de quem monta a pauta e de quem cuida das ilhas ou da escala do
    design (#224), e mais de quem tem a Escala da edição (#373). O Teams (#388), os endereços dos cartões que vão ao
    canal: de quem monta a pauta (o cartão da pauta), cuida da escala do design (o do plantão) ou tem os filmes (o dos
    filmes, #396; a permissão vem na base de todo mundo). */
export const PAGINAS_DA_CONFIGURACAO: readonly PaginaDaConfiguracao[] = [
  // as Preferências: as escolhas de cada pessoa que moravam no menu do perfil (o tema, a textura, o estilo, o código das
  // versões, os enfeites, a cor e o cursor); sem permissão: toda pessoa vê, até o Convidado e sem servidor
  { id: 'preferencias', nome: 'Preferências', icone: 'pessoa', quem: 'cada pessoa, as suas', permissoes: 'nenhuma', lugar: 'topo' },
  { id: 'pessoas', nome: 'Pessoas e papéis', icone: 'pessoas', quem: 'só o admin', permissoes: ['configuracao'] },
  // as Atrações (#220): comuns a redação, design e edição; cada área muda só as pastas dela
  { id: 'atracoes', nome: 'Atrações', icone: 'atracao', quem: 'quem tem cadastrar', permissoes: ['cadastrar'] },
  // os Padeiros (#603): a lista que morava com as Duplicadas, de quem cuida dos cadastros
  { id: 'padeiros', nome: 'Padeiros', icone: 'chave', quem: 'quem cuida dos cadastros', permissoes: ['cadastros'], existe: (i) => !i.demonstracao },
  { id: 'edicao', nome: 'Edição', icone: 'edicao', quem: 'quem tem pauta ou escala', permissoes: ['pauta', 'ilhas', 'escala-edicao', 'escala-arte'] },
  { id: 'design', nome: 'Design', icone: 'arte', quem: 'quem tem pauta ou escala', permissoes: ['pauta', 'ilhas', 'escala-edicao', 'escala-arte'] },
  { id: 'filmes', nome: 'Filmes', icone: 'filme', quem: 'só o admin', permissoes: ['configuracao'], existe: (i) => i.trello || i.filmes },
  { id: 'trello', nome: 'Trello e praças', icone: 'trello', quem: 'só o admin', permissoes: ['configuracao'] },
  { id: 'teams', nome: 'Teams', icone: 'fala', quem: 'quem tem a pauta, os filmes ou a escala do design', permissoes: ['configuracao', 'pauta', 'escala-arte', 'filmes'], existe: (i) => i.teams },
  { id: 'sistema', nome: 'Sistema', icone: 'ajustes', quem: 'só o admin', permissoes: ['configuracao'], lugar: 'pe' },
];

/** O que esta instância tem (#436, ADR 0013): o Trello configurado, a tela dos Filmes e (#437) o Teams. Sem dizer, tem
    tudo. */
export interface InstanciaDasPaginas {
  trello: boolean;
  filmes: boolean;
  teams: boolean;
  /** a demonstração (#583): sem Padeiro de verdade, a página dos Padeiros (#603) não existe */
  demonstracao: boolean;
}
const COM_TUDO: InstanciaDasPaginas = { trello: true, filmes: true, teams: true, demonstracao: false };

/** O nome da página nesta instância: sem o Trello, a "Trello e praças" é só "Praças" (as praças são do PROMeiro), e o
    ícone (`paginasQueVe`) deixa de ser o logo do Trello (#582). */
export const nomeDaPagina = (p: Pick<PaginaDaConfiguracao, 'id' | 'nome'>, { trello }: Pick<InstanciaDasPaginas, 'trello'> = COM_TUDO): string => (p.id === 'trello' && !trello ? 'Praças' : p.nome);

/** A página pede permissão? As Preferências não pedem. */
export const pedePermissao = (p: Pick<PaginaDaConfiguracao, 'permissoes'>): p is { permissoes: readonly Permissao[] } => p.permissoes !== 'nenhuma';

/** As páginas que a pessoa vê, na ordem da coluna, com o nome desta instância: as Preferências sempre. Sem o Trello e sem a tela dos Filmes (#436), a página dos Filmes não tem o que configurar e sai; sem o Teams
    (#437), a dele. */
export const paginasQueVe = (permissoes: readonly string[], instancia: InstanciaDasPaginas = COM_TUDO): PaginaDaConfiguracao[] =>
  PAGINAS_DA_CONFIGURACAO.filter((p) => (!pedePermissao(p) || p.permissoes.some((x) => permissoes.includes(x))) && (p.existe?.(instancia) ?? true)).map((p) => (nomeDaPagina(p, instancia) === p.nome ? p : { ...p, nome: nomeDaPagina(p, instancia), icone: p.id === 'trello' ? 'pino' : p.icone }));

/** A página que abre: a pedida, se a pessoa a vê; senão, a primeira dela (as Preferências). */
export function paginaQueAbre(pedida: string | undefined, permissoes: readonly string[], instancia: InstanciaDasPaginas = COM_TUDO): IdDaPagina {
  const minhas = paginasQueVe(permissoes, instancia);
  return (minhas.find((p) => p.id === pedida) ?? minhas[0]).id;
}

/** O aviso de quem não é admin e pede o Histórico, o Portainer ou o Andamento (#219, #242), que não são de assunto. */
export function avisoDaConfiguracaoFechada(pagina: 'historico' | 'portainer' | 'andamento'): string {
  if (pagina === 'historico') return 'O Histórico da Configuração é só do admin.';
  if (pagina === 'portainer') return 'O "Pode apagar do Portainer" é só do admin.';
  return 'O Andamento é só do admin.';
}

export const ehPaginaDaConfiguracao = (x: unknown): x is IdDaPagina => PAGINAS_DA_CONFIGURACAO.some((p) => p.id === x);

/** Os endereços antigos das páginas: a Pauta e escala (#/configuracao/pauta, #368) leva à Edição, onde a pauta mora, e
    a Arte (#/configuracao/arte) ao Design, o nome novo dela. */
const PAGINAS_ANTIGAS: Readonly<Record<string, IdDaPagina>> = { pauta: 'edicao', arte: 'design' };

/** A página do endereço (#/configuracao/<x>): a de agora, ou a que tomou o lugar da antiga; null quando não é página. */
export const paginaDoEndereco = (x: string): IdDaPagina | null => (ehPaginaDaConfiguracao(x) ? x : (PAGINAS_ANTIGAS[x] ?? null));

/** A preferência da pessoa: true quando ela recolheu a coluna das páginas. */
export const CHAVE_DA_COLUNA = 'configuracao.recolhida';

/** Sem escolha, a coluna fica aberta. */
export const colunaRecolhida = (preferencias: Record<string, unknown> | undefined): boolean => preferencias?.[CHAVE_DA_COLUNA] === true;

/** O motivo de recusar o valor da preferência, ou null quando ele vale (só true ou false). */
export const recusaDaColuna = (valor: unknown): string | null => (typeof valor === 'boolean' ? null : 'A coluna da Configuração fica recolhida (true) ou aberta (false).');

/** As seções da Edição e da Arte que quem não é administrador lê e salva, cada uma pela sua permissão (#373): os
    turnos da edição são da Escala da edição, os da arte, da escala da arte, e o cartão do Teams, da pauta. */
export const SECOES_DA_PAUTA = ['turnos', 'turnosDaArte', 'turnosDePlantao', 'teams'] as const;
/** Os turnos de plantão da arte (#384) são da escala da arte, como os turnos da arte. */
export const permissaoDaSecao: Readonly<Record<(typeof SECOES_DA_PAUTA)[number], Permissao>> = { turnos: 'escala-edicao', turnosDaArte: 'escala-arte', turnosDePlantao: 'escala-arte', teams: 'pauta' };

/** Quem lê essas seções sem a Configuração inteira: quem tem a permissão de uma delas. */
export const veSecoesDaPauta = (permissoes: readonly string[]): boolean => Object.values(permissaoDaSecao).some((p) => permissoes.includes(p));

/** Quem vê cada seção (#380): as duas de turnos, quem tem a pauta, a Escala da edição ou a escala da arte (cada um muda
    só a da sua permissão; a outra fica só para ler); o cartão do Teams, só quem tem a pauta. */
const QUEM_VE_A_SECAO: Readonly<Record<(typeof SECOES_DA_PAUTA)[number], readonly Permissao[]>> = { turnos: ['pauta', 'escala-edicao', 'escala-arte'], turnosDaArte: ['pauta', 'escala-edicao', 'escala-arte'], turnosDePlantao: ['pauta', 'escala-edicao', 'escala-arte'], teams: ['pauta'] };
export const veASecao = (secao: (typeof SECOES_DA_PAUTA)[number], permissoes: readonly string[]): boolean => QUEM_VE_A_SECAO[secao].some((p) => permissoes.includes(p));

/** A seção que a pessoa muda: a dela, e nunca no celular (só consulta). */
export const podeMudarASecao = (secao: (typeof SECOES_DA_PAUTA)[number], permissoes: readonly string[]): boolean => permissoes.includes(permissaoDaSecao[secao]);

/** O pedido de salvar que só leva essas seções, cada uma da permissão da pessoa: quem não é administrador salva só isso. */
export const podeSalvarSecoes = (corpo: unknown, permissoes: readonly string[]): boolean => {
  if (!corpo || typeof corpo !== 'object' || Array.isArray(corpo)) return false;
  const chaves = Object.keys(corpo).filter((k) => (corpo as Record<string, unknown>)[k] !== undefined);
  return chaves.length > 0 && chaves.every((k) => (SECOES_DA_PAUTA as readonly string[]).includes(k) && podeMudarASecao(k as (typeof SECOES_DA_PAUTA)[number], permissoes));
};
