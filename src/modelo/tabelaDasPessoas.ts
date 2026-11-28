/* A tabela das Pessoas da Configuração (#219): os filtros (o papel, a praça e a busca da lupa), a ordem pelas colunas,
   quem se marca e a ação em grupo (o papel ou as praças de várias pessoas de uma vez, com a volta do desfazer).
   Regras puras, sem rede. */

/** O que a tabela usa de cada pessoa (a `PessoaComPapel` do armazenamento cabe aqui). */
export interface PessoaDaTabela {
  email: string;
  nome: string;
  papel: string;
  /** null: todas as praças */
  pracas: string[] | null;
  /** quando entrou no PROMeiro pela primeira vez; vazio, ainda não entrou */
  entrouEm: string;
  mestra: boolean;
  eu?: boolean;
}

export type ColunaDaOrdem = 'nome' | 'papel' | 'pracas' | 'entrou';
export interface OrdemDaTabela {
  coluna: ColunaDaOrdem;
  sentido: 'asc' | 'desc';
}
export interface FiltroDasPessoas {
  /** o id do papel, ou null para todos */
  papel: string | null;
  /** a sigla da praça (quem tem ela na lista), "todas" (quem não tem limite) ou null para todas as pessoas */
  praca: string | null;
  /** o texto da lupa: o nome, o e-mail ou o papel */
  busca: string;
}
/** Uma mudança de uma pessoa: o papel ou as praças (null: todas). */
export type MudancaDaPessoa = { email: string; papel: string } | { email: string; pracas: string[] | null };

const semAcento = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const nomeDe = (p: PessoaDaTabela) => p.nome || p.email;
export const textoDasPracas = (pracas: string[] | null) => (pracas ? pracas.join(', ') : 'todas');
const porNome = (a: PessoaDaTabela, b: PessoaDaTabela) => nomeDe(a).localeCompare(nomeDe(b), 'pt-BR', { sensitivity: 'base' });

/** Você e a chave-mestra não entram na seleção: o seu papel não muda, e a chave-mestra é sempre administradora. */
export const marcavel = (p: PessoaDaTabela) => !p.eu && !p.mestra;

/**
 * As pessoas à vista, filtradas e na ordem pedida. O desempate é sempre pelo nome; por quando entrou, quem ainda não
 * entrou fica no fim nos dois sentidos.
 * @param papeis os papéis na ordem da tela (a ordem do "papel" e o nome dele na busca)
 */
export function pessoasDaTabela<T extends PessoaDaTabela>(pessoas: readonly T[], papeis: readonly { id: string; nome: string }[], filtro: FiltroDasPessoas, ordem: OrdemDaTabela): T[] {
  const termo = semAcento(filtro.busca.trim());
  const nomeDoPapel = (id: string) => papeis.find((x) => x.id === id)?.nome ?? id;
  const lista = pessoas.filter(
    (p) =>
      (!filtro.papel || p.papel === filtro.papel) &&
      (!filtro.praca || (filtro.praca === 'todas' ? !p.pracas : !!p.pracas?.includes(filtro.praca))) &&
      (!termo || semAcento(`${p.nome} ${p.email} ${nomeDoPapel(p.papel)}`).includes(termo)),
  );
  const posDoPapel = (id: string) => {
    const i = papeis.findIndex((x) => x.id === id);
    return i < 0 ? papeis.length : i;
  };
  const sinal = ordem.sentido === 'asc' ? 1 : -1;
  const comparar = (a: T, b: T): number => {
    if (ordem.coluna === 'entrou') {
      // quem ainda não entrou fica no fim, nos dois sentidos
      if (!a.entrouEm !== !b.entrouEm) return a.entrouEm ? -1 : 1;
      return sinal * (a.entrouEm.localeCompare(b.entrouEm) || porNome(a, b));
    }
    if (ordem.coluna === 'papel') return sinal * (posDoPapel(a.papel) - posDoPapel(b.papel) || porNome(a, b));
    if (ordem.coluna === 'pracas') return sinal * ((a.pracas ? 1 : 0) - (b.pracas ? 1 : 0) || textoDasPracas(a.pracas).localeCompare(textoDasPracas(b.pracas)) || porNome(a, b));
    return sinal * porNome(a, b);
  };
  return [...lista].sort(comparar);
}

/** O clique no cabeçalho: a mesma coluna inverte o sentido; outra começa de cima. */
export const proximaOrdem = (atual: OrdemDaTabela, coluna: ColunaDaOrdem): OrdemDaTabela =>
  atual.coluna === coluna ? { coluna, sentido: atual.sentido === 'asc' ? 'desc' : 'asc' } : { coluna, sentido: 'asc' };

/** Os números dos filtros: quantas pessoas em cada papel e em cada praça ("todas": sem limite). */
export function contagensDasPessoas(pessoas: readonly PessoaDaTabela[]) {
  const porPapel: Record<string, number> = {};
  const porPraca: Record<string, number> = {};
  for (const p of pessoas) {
    porPapel[p.papel] = (porPapel[p.papel] ?? 0) + 1;
    for (const s of p.pracas ?? ['todas']) porPraca[s] = (porPraca[s] ?? 0) + 1;
  }
  return { porPapel, porPraca };
}

/** A caixa do topo da tabela: nenhuma, algumas ou todas as marcáveis à vista estão marcadas. */
export function estadoDaMarcacao(visiveis: readonly PessoaDaTabela[], marcadas: ReadonlySet<string>): 'nenhuma' | 'algumas' | 'todas' {
  const podem = visiveis.filter(marcavel);
  const n = podem.filter((p) => marcadas.has(p.email)).length;
  return n === 0 ? 'nenhuma' : n === podem.length ? 'todas' : 'algumas';
}

const mesmasPracas = (a: string[] | null, b: string[] | null) => textoDasPracas(a) === textoDasPracas(b);

/**
 * A ação em grupo: o papel ou as praças das pessoas marcadas. Só entra quem muda de verdade (e quem se marca); a volta
 * devolve o de antes de cada uma, para o desfazer.
 */
export function mudancasDoGrupo(pessoas: readonly PessoaDaTabela[], marcadas: ReadonlySet<string>, mudanca: { papel: string } | { pracas: string[] | null }): { ida: MudancaDaPessoa[]; volta: MudancaDaPessoa[] } {
  const ida: MudancaDaPessoa[] = [];
  const volta: MudancaDaPessoa[] = [];
  for (const p of pessoas) {
    if (!marcadas.has(p.email) || !marcavel(p)) continue;
    if ('papel' in mudanca) {
      if (p.papel === mudanca.papel) continue;
      ida.push({ email: p.email, papel: mudanca.papel });
      volta.push({ email: p.email, papel: p.papel });
    } else {
      if (mesmasPracas(p.pracas, mudanca.pracas)) continue;
      ida.push({ email: p.email, pracas: mudanca.pracas });
      volta.push({ email: p.email, pracas: p.pracas });
    }
  }
  return { ida, volta };
}
