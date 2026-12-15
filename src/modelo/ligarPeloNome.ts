/* Ligar pelo nome: o PROMeiro acha no quadro do Trello o que tem o nome esperado (o campo "Praça", a opção de cada
   praça, a entrada e a saída de cada uma) e guarda o id. A comparação é sem caixa, acento e pontuação. Achou um só:
   liga ("achado pelo nome"); não achou, ou achou mais de um: vira exceção, e alguém escolhe à mão.
   O mesmo módulo serve ao servidor (o estado, a conferência) e ao navegador (a tela refaz o estado a cada mudança):
   só sintaxe que o Node apaga. */
import { MARCA_TODAS, pracasNoFiltroDe, problemaDasLetras, reconhecerPraca, type Praca, type PracasNoFiltro, type RegraDaPraca } from './pracas.ts';

export interface ListaDoTrello {
  id: string;
  nome: string;
  arquivada: boolean;
}
export interface OpcaoDoTrello {
  id: string;
  nome: string;
  /** a cor da opção no Trello (green, red…): diz qual é qual quando duas têm o mesmo nome */
  cor?: string;
}
export interface CampoDoTrello {
  id: string;
  nome: string;
  /** o tipo do campo personalizado no Trello: list, text, date, checkbox, number */
  tipo: string;
  opcoes: OpcaoDoTrello[];
}
export interface EtiquetaDoTrello {
  id: string;
  nome: string;
  /** a cor da etiqueta no Trello (green, red…) */
  cor?: string;
}
/** O que se lê do quadro para ligar pelo nome. */
export interface QuadroLido {
  listas: ListaDoTrello[];
  campos: CampoDoTrello[];
  /** as etiquetas do quadro (os cards de filme, #75) */
  etiquetas?: EtiquetaDoTrello[];
}

/** O resultado de procurar pelo nome. */
export type Achado = { como: 'um'; id: string } | { como: 'nenhum' } | { como: 'dobro'; ids: string[] };

/** Sem caixa, acento e pontuação, com os espaços em um só: "PROMO SP · Entrada" → "PROMO SP ENTRADA". */
export const nomeComparavel = (s: string) =>
  String(s ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, ' ')
    .trim();

const palavrasDe = (s: string) => nomeComparavel(s).split(' ').filter(Boolean);

/** As duas palavras são iguais ou diferem numa letra só (uma a mais, a menos ou trocada). */
export function umaLetraDeDiferenca(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  const [curta, longa] = a.length <= b.length ? [a, b] : [b, a];
  let i = 0;
  while (i < curta.length && curta[i] === longa[i]) i++;
  // trocada: o resto bate depois da letra; a mais: o resto da curta bate com o da longa depois dela
  return curta.length === longa.length ? curta.slice(i + 1) === longa.slice(i + 1) : curta.slice(i) === longa.slice(i + 1);
}

/** Um só que aceita: liga; nenhum ou mais de um: exceção. */
export function casar<T extends { id: string }>(itens: readonly T[], aceita: (item: T) => boolean): Achado {
  const ids = itens.filter(aceita).map((i) => i.id);
  if (ids.length === 1) return { como: 'um', id: ids[0] };
  return ids.length ? { como: 'dobro', ids } : { como: 'nenhum' };
}

/** As palavras que marcam a entrada e a saída no nome da lista. */
export const PALAVRAS_DO_LADO = { entrada: ['ENTRADA'], saida: ['SAIDA', 'ENTREGUE', 'PRONTO'] } as const;
export type Lado = keyof typeof PALAVRAS_DO_LADO;

/** As palavras que dizem a praça no nome de uma lista: a sigla e as palavras da regra (na regra "pelo campo do card",
    #560, sem palavras, o "também lida como": "INTER ENTRADA" é da IN). */
const palavrasDaPraca = (p: Praca) => [p.sigla, ...(p.regra?.onde === 'campo' ? p.tambem : (p.regra?.palavras ?? []))].map(nomeComparavel).filter(Boolean);

/** A entrada ou a saída da praça entre as listas abertas: o nome tem a sigla (ou uma palavra da regra) e a palavra do
    lado (ENTRADA; SAÍDA, ENTREGUE ou PRONTO), como palavras inteiras. */
export function acharLista(listas: readonly ListaDoTrello[], praca: Praca, lado: Lado): Achado {
  const daPraca = palavrasDaPraca(praca);
  const doLado: readonly string[] = PALAVRAS_DO_LADO[lado];
  return casar(listas, (l) => {
    if (l.arquivada) return false;
    const ps = palavrasDe(l.nome);
    return ps.some((p) => daPraca.includes(p)) && ps.some((p) => doLado.includes(p));
  });
}

/** O campo pelo nome e pelo tipo: um campo com o nome certo e o tipo errado não liga. */
export const acharCampo = (campos: readonly CampoDoTrello[], nome: string, tipo: string): Achado =>
  casar(campos, (c) => c.tipo === tipo && nomeComparavel(c.nome) === nomeComparavel(nome));

/** A opção da praça no campo: a sigla ou o nome da praça. */
export function acharOpcao(campo: CampoDoTrello | undefined, praca: Praca): Achado {
  const nomes = [praca.sigla, praca.nome].map(nomeComparavel).filter(Boolean);
  return casar(campo?.opcoes ?? [], (o) => nomes.includes(nomeComparavel(o.nome)));
}

/* ---------- as praças ---------- */

/** O que a seção Praças liga: as praças (com os ids da entrada, da saída e da opção), o campo Praça e o que foi
    ligado à mão (as chaves: "campo", "SP.entrada", "SP.saida", "SP.opcao"). */
export interface LigacoesDasPracas {
  pracas: Praca[];
  campoPraca: string;
  aMao: string[];
}
export type Ponta = 'entrada' | 'saida' | 'opcao';
export const PONTAS: readonly Ponta[] = ['entrada', 'saida', 'opcao'];
/** As pontas que a praça liga: a sem opção no Trello (#282) só as listas (as que já existem). */
export const pontasDa = (p: Pick<Praca, 'semOpcao'>): readonly Ponta[] => (p.semOpcao ? ['entrada', 'saida'] : PONTAS);
export const chaveDa = (sigla: string, ponta: Ponta) => `${sigla}.${ponta}`;
export const CHAVE_DO_CAMPO = 'campo';
/** O nome e o tipo do campo Praça no Trello. */
export const CAMPO_PRACA = { nome: 'Praça', tipo: 'list' };

export type Problema = '' | 'nenhum' | 'dobro' | 'sumiu' | 'arquivada' | 'tipo';
export interface Ligacao {
  chave: string;
  /** o id guardado ('' = nada ligado) */
  id: string;
  /** o nome lido agora no Trello ('' quando não há ou sumiu) */
  nome: string;
  /** 'criar': a opção da praça nova, que o PROMeiro cria no campo Praça ao salvar */
  como: 'nome' | 'mao' | 'criar' | '';
  problema: Problema;
  /** no dobro: os que o nome achou, para escolher */
  candidatos: string[];
  /** a outra praça que usa a mesma lista */
  divididaCom?: string;
}
export interface EstadoDasPracas {
  campo: Ligacao;
  pracas: { sigla: string; entrada: Ligacao; saida: Ligacao; opcao: Ligacao }[];
  /** o que a tela mostra: os problemas e o ligado à mão */
  excecoes: Ligacao[];
  /** a linha de estado da seção ("4 praças · tudo ligado") */
  resumo: string;
}

/** O que o nome acha para cada ponta da praça. */
function achadoDa(ponta: Ponta, praca: Praca, quadro: QuadroLido, campo: CampoDoTrello | undefined): Achado {
  return ponta === 'opcao' ? acharOpcao(campo, praca) : acharLista(quadro.listas, praca, ponta);
}

/**
 * Liga pelo nome o que está vazio (achou um só: guarda o id). O que já tem id fica como está: renomear no Trello não
 * quebra. Na primeira vez (nada salvo ainda; os ids vêm do Portainer), o id que o nome não acharia fica marcado como
 * ligado à mão (a G5 nas listas do RJ).
 */
export function ligarPeloNome(c: LigacoesDasPracas, quadro: QuadroLido, { primeiraVez }: { primeiraVez: boolean }): LigacoesDasPracas {
  const aMao = new Set(c.aMao);
  const pelaPrimeira = (chave: string, id: string, achado: Achado) => {
    if (primeiraVez && id && !(achado.como === 'um' && achado.id === id)) aMao.add(chave);
  };
  const doCampo = acharCampo(quadro.campos, CAMPO_PRACA.nome, CAMPO_PRACA.tipo);
  pelaPrimeira(CHAVE_DO_CAMPO, c.campoPraca, doCampo);
  const campoPraca = c.campoPraca || (doCampo.como === 'um' ? doCampo.id : '');
  const campo = quadro.campos.find((x) => x.id === campoPraca);
  const pracas = c.pracas.map((p) => {
    const nova = { ...p };
    for (const ponta of pontasDa(p)) {
      const achado = achadoDa(ponta, p, quadro, campo);
      pelaPrimeira(chaveDa(p.sigla, ponta), p[ponta], achado);
      if (!p[ponta] && achado.como === 'um') nova[ponta] = achado.id;
    }
    return nova;
  });
  const chaves = [CHAVE_DO_CAMPO, ...c.pracas.flatMap((p) => PONTAS.map((ponta) => chaveDa(p.sigla, ponta)))];
  return { ...c, pracas, campoPraca, aMao: chaves.filter((k) => aMao.has(k)) };
}

/** Desfaz o ligado à mão destas chaves: volta o que o nome acha (um só) ou fica vazio (vira exceção). */
export function desfazerAMao(c: LigacoesDasPracas, quadro: QuadroLido, chaves: readonly string[]): LigacoesDasPracas {
  const doNome = (a: Achado) => (a.como === 'um' ? a.id : '');
  const campoPraca = chaves.includes(CHAVE_DO_CAMPO) ? doNome(acharCampo(quadro.campos, CAMPO_PRACA.nome, CAMPO_PRACA.tipo)) : c.campoPraca;
  const campo = quadro.campos.find((x) => x.id === campoPraca);
  const pracas = c.pracas.map((p) => {
    const nova = { ...p };
    for (const ponta of pontasDa(p)) if (chaves.includes(chaveDa(p.sigla, ponta))) nova[ponta] = doNome(achadoDa(ponta, p, quadro, campo));
    return nova;
  });
  return { ...c, pracas, campoPraca, aMao: c.aMao.filter((k) => !chaves.includes(k)) };
}

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

/** A linha de estado de uma seção, pelas ligações dela: os problemas contados (ou "tudo ligado") e o à mão. */
export function resumoDasLigacoes(todas: readonly Ligacao[]): string[] {
  const conta = (f: (l: Ligacao) => boolean) => todas.filter(f).length;
  const nenhum = conta((l) => l.problema === 'nenhum');
  const dobro = conta((l) => l.problema === 'dobro');
  const sumiu = conta((l) => l.problema === 'sumiu' || l.problema === 'arquivada');
  const tipo = conta((l) => l.problema === 'tipo');
  const mao = conta((l) => l.como === 'mao');
  return [
    ...(nenhum || dobro || sumiu || tipo
      ? [nenhum && plural(nenhum, 'não achado', 'não achados'), sumiu && plural(sumiu, 'sumiu', 'sumiram'), dobro && `${dobro} em dobro`, tipo && `${tipo} de tipo errado`]
      : ['tudo ligado']),
    mao && `${mao} à mão`,
  ].filter((x): x is string => !!x);
}

/** As praças de `novo` que não estão em `antes` (as siglas): as criadas agora. */
export const pracasNovas = (novo: LigacoesDasPracas, antes: LigacoesDasPracas) => novo.pracas.filter((p) => !antes.pracas.some((a) => a.sigla === p.sigla)).map((p) => p.sigla);

/** O estado de cada ligação (como foi ligada, o que há de errado), as exceções e a linha de estado. `novas`: as siglas
    das praças criadas agora; a opção delas que o nome não acha não é exceção: o PROMeiro cria ao salvar. */
export function estadoDasPracas(c: LigacoesDasPracas, quadro: QuadroLido, novas: readonly string[] = []): EstadoDasPracas {
  const aMao = new Set(c.aMao);
  const montar = (chave: string, id: string, achado: Achado, existe: { nome: string; problema: Problema } | null): Ligacao => {
    const base = { chave, id, candidatos: [] as string[] };
    if (!id) return { ...base, nome: '', como: '', problema: achado.como === 'dobro' ? 'dobro' : 'nenhum', candidatos: achado.como === 'dobro' ? achado.ids : [] };
    if (!existe) return { ...base, nome: '', como: aMao.has(chave) ? 'mao' : 'nome', problema: 'sumiu' };
    return { ...base, nome: existe.nome, como: aMao.has(chave) ? 'mao' : 'nome', problema: existe.problema };
  };
  const campoLido = quadro.campos.find((x) => x.id === c.campoPraca);
  const campo = montar(CHAVE_DO_CAMPO, c.campoPraca, acharCampo(quadro.campos, CAMPO_PRACA.nome, CAMPO_PRACA.tipo), campoLido ? { nome: campoLido.nome, problema: campoLido.tipo === CAMPO_PRACA.tipo ? '' : 'tipo' } : null);
  const pracas = c.pracas.map((p) => {
    const lig = (ponta: Ponta): Ligacao => {
      const id = p[ponta];
      // a praça sem opção no Trello (#282): sem opção, e a lista vazia não é problema (vale a da praça do card)
      if (p.semOpcao && (ponta === 'opcao' || !id)) return { chave: chaveDa(p.sigla, ponta), id: '', nome: '', como: '', problema: '', candidatos: [] };
      let existe: { nome: string; problema: Problema } | null = null;
      if (ponta === 'opcao') {
        const o = campoLido?.opcoes.find((x) => x.id === id);
        existe = o ? { nome: o.nome, problema: '' } : null;
      } else {
        const l = quadro.listas.find((x) => x.id === id);
        existe = l ? { nome: l.nome, problema: l.arquivada ? 'arquivada' : '' } : null;
      }
      const achado = achadoDa(ponta, p, quadro, campoLido);
      if (ponta === 'opcao' && !id && campoLido && achado.como === 'nenhum' && novas.includes(p.sigla))
        return { chave: chaveDa(p.sigla, ponta), id, nome: '', como: 'criar', problema: '', candidatos: [] } satisfies Ligacao;
      const l = montar(chaveDa(p.sigla, ponta), id, achado, existe);
      const outra = ponta !== 'opcao' && id ? c.pracas.find((o) => o !== p && o[ponta] === id) : undefined;
      return outra ? { ...l, divididaCom: outra.sigla } : l;
    };
    return { sigla: p.sigla, entrada: lig('entrada'), saida: lig('saida'), opcao: lig('opcao') };
  });
  const todas = [campo, ...pracas.flatMap((p) => [p.entrada, p.saida, p.opcao])].filter((l) => l.id || l.problema || l.como);
  const excecoes = todas.filter((l) => l.problema || l.como === 'mao');
  return { campo, pracas, excecoes, resumo: [plural(c.pracas.length, 'praça', 'praças'), ...resumoDasLigacoes(todas)].join(' · ') };
}

/* ---------- conferir antes de salvar ---------- */

export interface ItemDaConferencia {
  tipo: 'ok' | 'aviso' | 'erro';
  titulo: string;
  detalhe: string;
}
export interface Mudanca {
  oque: string;
  antes: string;
  depois: string;
  /** #560: antes e depois são ícones (o id do `Icone`): a conferência mostra o desenho */
  icone?: true;
}
/** As claquetes recentes que mudariam de praça com as regras novas. */
export interface ClaquetesQueMudam {
  dias: number;
  /** quantas claquetes diferentes foram conferidas */
  total: number;
  mudam: { claquete: string; antes: string; depois: string }[];
}
export interface ConferenciaDasPracas {
  /** sem erro: pode salvar (aviso não impede) */
  ok: boolean;
  itens: ItemDaConferencia[];
  muda: Mudanca[];
  /** só quando a conferência recebeu as claquetes recentes */
  claquetes?: ClaquetesQueMudam;
}
/** As claquetes recentes (a fila do PROMeiro e a produção da arte), para contar as que mudariam de praça. */
export interface ClaquetesRecentes {
  dias: number;
  claquetes: string[];
}

/** Os fluxos do n8n que têm as praças escritas dentro: a praça nova precisa ser ajustada neles à mão. */
export const FLUXOS_DO_N8N = ['PROMO: UPLOAD ROTEIROS', 'BATCH: TRELLO CARDS → DB', 'PROMO: DB', 'PROMO: CLAQUETES DUPLICADAS'] as const;

/** Uma sigla de praça: letras e números, até 8, e não a marca de "todas as praças". */
export const siglaValida = (sigla: string) => /^[A-Z0-9]{1,8}$/.test(sigla) && sigla !== MARCA_TODAS;

const comparavelDaClaquete = (c: string) => String(c ?? '').trim().replace(/\s+/g, ' ').toUpperCase();

/** As claquetes (sem repetir) cuja praça muda das praças de `antes` para as de `novo`, na ordem em que vieram. */
export function claquetesQueMudam(novo: readonly Praca[], antes: readonly Praca[], recentes: ClaquetesRecentes): ClaquetesQueMudam {
  const vistas = new Set<string>();
  const unicas = recentes.claquetes.filter((c) => {
    const k = comparavelDaClaquete(c);
    if (!k || vistas.has(k)) return false;
    vistas.add(k);
    return true;
  });
  const mudam = unicas
    .map((claquete) => ({ claquete: claquete.trim(), antes: reconhecerPraca(claquete, antes), depois: reconhecerPraca(claquete, novo) }))
    .filter((c) => c.antes !== c.depois);
  return { dias: recentes.dias, total: unicas.length, mudam };
}

/** O item da conferência: quantas mudam, e de onde para onde ("2 de G5 para MG"). */
function itemDasClaquetes({ dias, total, mudam }: ClaquetesQueMudam): ItemDaConferencia {
  const titulo = 'Claquetes recentes';
  if (!total) return { tipo: 'ok', titulo, detalhe: `nenhuma claquete nos últimos ${dias} dias.` };
  if (!mudam.length) return { tipo: 'ok', titulo, detalhe: `nenhuma das ${total} claquetes dos últimos ${dias} dias muda de praça.` };
  const grupos = new Map<string, number>();
  for (const m of mudam) {
    const grupo = `de ${m.antes} para ${m.depois}`;
    grupos.set(grupo, (grupos.get(grupo) ?? 0) + 1);
  }
  const de = [...grupos].map(([g, n]) => `${n} ${g}`).join(', ');
  return { tipo: 'aviso', titulo, detalhe: `${mudam.length} das ${total} claquetes dos últimos ${dias} dias ${mudam.length === 1 ? 'muda' : 'mudam'} de praça: ${de}.` };
}

/** Como a regra se diz: "termina em", "começa com", na praça sem opção no Trello (#282) "tem a etiqueta" e, na do
    Trello (#560), "pelo campo do card". */
export const ONDE_DA_REGRA: Record<RegraDaPraca['onde'], string> = { fim: 'termina em', comeco: 'começa com', etiqueta: 'tem a etiqueta', campo: 'pelo campo do card' };
/** "termina em SP ou PAULISTA", "começa com RIO", "tem a etiqueta FILMES", "pelo campo do card", "sem regra". */
export const descreverRegra = (r: Praca['regra']) => (r?.onde === 'campo' ? ONDE_DA_REGRA.campo : r?.palavras.length ? `${ONDE_DA_REGRA[r.onde]} ${r.palavras.join(' ou ')}` : 'sem regra');
const NOME_DA_PONTA: Record<Ponta, string> = { entrada: 'entrada', saida: 'saída', opcao: 'opção no campo Praça' };
/** #560: a escolha de cada praça no filtro das Produções, como o "o que muda" e o histórico dizem. */
export const NOME_DO_FILTRO: Record<PracasNoFiltro, string> = { letras: 'as letras', icone: 'o ícone' };
const SEM_NADA: Record<Ponta, string> = {
  entrada: 'nada ligado: o card vai para a lista reserva.',
  saida: 'nada ligado: o card fica na entrada.',
  opcao: 'nada ligado: o card vai sem a praça.',
};

/**
 * Confere a seção Praças antes de salvar: o campo Praça é um campo de lista; cada lista existe e não está arquivada;
 * cada opção existe no campo; nenhuma palavra de regra é a mesma de outra praça. A praça nova (#73) tem sigla válida
 * e que não se repete, entrada e saída; a opção dela, se o nome não acha, o PROMeiro cria ao salvar. Com as claquetes
 * recentes, conta as que mudariam de praça. Diz também o que muda, com os nomes lidos no Trello. Nada aqui salva.
 */
export function conferirPracas(novo: LigacoesDasPracas, antes: LigacoesDasPracas, quadro: QuadroLido, recentes?: ClaquetesRecentes): ConferenciaDasPracas {
  const itens: ItemDaConferencia[] = [];
  const novas = pracasNovas(novo, antes);
  const siglas = novo.pracas.map((p) => p.sigla);
  for (const sigla of new Set(siglas)) {
    if (siglas.filter((s) => s === sigla).length > 1) itens.push({ tipo: 'erro', titulo: `Sigla ${sigla}`, detalhe: 'já é de outra praça. Use outra sigla.' });
    else if (!siglaValida(sigla)) itens.push({ tipo: 'erro', titulo: `Sigla ${sigla}`, detalhe: 'só letras e números, até 8 (e não PRACAS).' });
  }
  const campo = quadro.campos.find((c) => c.id === novo.campoPraca);
  if (!novo.campoPraca) itens.push({ tipo: 'aviso', titulo: 'Campo Praça', detalhe: 'nada ligado: os cards vão sem a praça.' });
  else if (!campo) itens.push({ tipo: 'erro', titulo: 'Campo Praça', detalhe: 'o campo não existe mais no quadro.' });
  else if (campo.tipo !== CAMPO_PRACA.tipo) itens.push({ tipo: 'erro', titulo: 'Campo Praça', detalhe: `"${campo.nome}" não é um campo de lista.` });
  else itens.push({ tipo: 'ok', titulo: 'Campo Praça', detalhe: `"${campo.nome}", campo de lista` });

  for (const p of novo.pracas) {
    const minhas = new Set((p.regra?.palavras ?? []).map(nomeComparavel));
    for (const o of novo.pracas) {
      if (o === p || o.regra?.onde !== p.regra?.onde) continue;
      const repetida = (o.regra?.palavras ?? []).find((x) => minhas.has(nomeComparavel(x)) && novo.pracas.indexOf(o) < novo.pracas.indexOf(p));
      if (repetida) itens.push({ tipo: 'erro', titulo: `${p.sigla}: ${descreverRegra(p.regra)}`, detalhe: `"${repetida}" já é a regra de ${o.sigla}. Use outra palavra.` });
    }
  }

  // #560: as duas letras do selo, sem repetir entre as praças (o erro fica na que vem depois)
  for (const [i, p] of novo.pracas.entries()) {
    const problema = problemaDasLetras(p, novo.pracas.slice(0, i));
    if (problema) itens.push({ tipo: 'erro', titulo: `${p.sigla}: letras ${p.letras || '—'}`, detalhe: `${problema}. Use outras.` });
  }

  // a praça sem regra e sem "também lida como" só vale como padrão: sendo outra, nenhuma claquete chega a ela (a
  // "pelo campo do card", #560, vem do card)
  for (const p of novo.pracas)
    if (!p.padrao && p.regra?.onde !== 'campo' && !p.regra?.palavras.length && !p.tambem.length) itens.push({ tipo: 'aviso', titulo: `${p.sigla}: sem regra`, detalhe: `nenhuma claquete vai ser de ${p.sigla}.` });
  // a praça sem opção no Trello (#282) não cria opção nem lista: é só o bloco das Produções
  for (const p of novo.pracas.filter((x) => x.semOpcao && novas.includes(x.sigla)))
    itens.push({ tipo: 'ok', titulo: `${p.sigla}: sem opção no Trello`, detalhe: 'nenhuma opção nova no campo Praça e nenhuma lista nova: o card fica com a praça dele no Trello.' });

  let listasOk = true;
  let opcoesOk = true;
  for (const p of novo.pracas)
    for (const ponta of pontasDa(p)) {
      const id = p[ponta];
      const titulo = `${p.sigla}: ${NOME_DA_PONTA[ponta]}`;
      const nova = novas.includes(p.sigla);
      // a lista da praça sem opção é opcional (sem ela, vale a da praça do card)
      if (!id && p.semOpcao) continue;
      if (!id && nova && ponta !== 'opcao') {
        // a praça nova sem entrada ou sem saída: o card dela iria para o lugar errado
        listasOk = false;
        itens.push({ tipo: 'erro', titulo, detalhe: `nada ligado: escolha a lista de ${NOME_DA_PONTA[ponta]}.` });
        continue;
      }
      if (!id && nova && campo?.tipo === CAMPO_PRACA.tipo) {
        const achado = acharOpcao(campo, p);
        if (achado.como === 'dobro') {
          opcoesOk = false;
          itens.push({ tipo: 'erro', titulo, detalhe: `o campo Praça tem ${achado.ids.length} opções "${p.sigla}": escolha uma.` });
        } else itens.push({ tipo: 'ok', titulo, detalhe: achado.como === 'um' ? `"${p.sigla}" já existe no campo.` : `não existe: o PROMeiro cria "${p.sigla}" ao salvar.` });
        continue;
      }
      if (!id) {
        itens.push({ tipo: 'aviso', titulo, detalhe: SEM_NADA[ponta] });
        continue;
      }
      if (ponta === 'opcao') {
        if (campo?.opcoes.some((o) => o.id === id)) continue;
        opcoesOk = false;
        itens.push({ tipo: 'erro', titulo, detalhe: 'a opção não existe mais no campo Praça.' });
        continue;
      }
      const l = quadro.listas.find((x) => x.id === id);
      if (l && !l.arquivada) continue;
      listasOk = false;
      itens.push({ tipo: 'erro', titulo, detalhe: l ? `"${l.nome}" está arquivada no Trello.` : 'a lista não existe mais no quadro.' });
    }
  if (listasOk) itens.push({ tipo: 'ok', titulo: 'Listas', detalhe: 'todas existem e estão abertas no quadro' });
  if (opcoesOk && campo) itens.push({ tipo: 'ok', titulo: 'Opções no campo Praça', detalhe: 'todas existem no campo' });

  const claquetes = recentes && claquetesQueMudam(novo.pracas, antes.pracas, recentes);
  if (claquetes) itens.push(itemDasClaquetes(claquetes));

  return { ok: !itens.some((i) => i.tipo === 'erro'), itens, muda: oQueMuda(novo, antes, quadro), ...(claquetes ? { claquetes } : {}) };
}

/** O que muda de `antes` para `novo`, com os nomes do Trello: a ordem, a padrão, as regras e as ligações. */
export function oQueMuda(novo: LigacoesDasPracas, antes: LigacoesDasPracas, quadro: QuadroLido): Mudanca[] {
  const muda: Mudanca[] = [];
  // a ordem das que já existiam (a praça nova diz onde entrou na linha dela)
  const novas = pracasNovas(novo, antes);
  const siglas = (c: LigacoesDasPracas) =>
    c.pracas
      .map((p) => p.sigla)
      .filter((s) => !novas.includes(s) && novo.pracas.some((p) => p.sigla === s))
      .join(', ');
  if (siglas(novo) !== siglas(antes)) muda.push({ oque: 'Ordem', antes: siglas(antes), depois: siglas(novo) });
  const padrao = (c: LigacoesDasPracas) => c.pracas.find((p) => p.padrao)?.sigla ?? c.pracas[0]?.sigla ?? '';
  if (padrao(novo) !== padrao(antes)) muda.push({ oque: 'Praça padrão', antes: padrao(antes), depois: padrao(novo) });
  for (const p of novo.pracas) {
    const era = antes.pracas.find((o) => o.sigla === p.sigla);
    if (era && pracasNoFiltroDe(era.noFiltro) !== pracasNoFiltroDe(p.noFiltro)) muda.push({ oque: `${p.sigla}: no filtro das Produções`, antes: NOME_DO_FILTRO[pracasNoFiltroDe(era.noFiltro)], depois: NOME_DO_FILTRO[pracasNoFiltroDe(p.noFiltro)] });
  }
  const campoNome = (id: string) => (id ? (quadro.campos.find((c) => c.id === id)?.nome ?? '(sumiu)') : '—');
  const campoNovo = quadro.campos.find((c) => c.id === novo.campoPraca);
  const nomeDe = (ponta: Ponta, id: string, c: LigacoesDasPracas) => {
    if (!id) return '—';
    if (ponta !== 'opcao') return quadro.listas.find((l) => l.id === id)?.nome ?? '(sumiu)';
    const doCampo = quadro.campos.find((x) => x.id === c.campoPraca) ?? campoNovo;
    return doCampo?.opcoes.find((o) => o.id === id)?.nome ?? '(sumiu)';
  };
  const mao = (c: LigacoesDasPracas, chave: string) => (c.aMao.includes(chave) ? ' (à mão)' : '');
  if (novo.campoPraca !== antes.campoPraca)
    muda.push({ oque: 'Campo Praça', antes: campoNome(antes.campoPraca), depois: campoNome(novo.campoPraca) + mao(novo, CHAVE_DO_CAMPO) });
  const lista = (xs: string[]) => xs.join(', ') || '—';
  for (const p of novo.pracas) {
    const a = antes.pracas.find((x) => x.sigla === p.sigla);
    if (!a) {
      const i = novo.pracas.indexOf(p);
      const onde = i > 0 ? `depois de ${novo.pracas[i - 1].sigla}` : novo.pracas[1] ? `antes de ${novo.pracas[1].sigla}` : '';
      muda.push({ oque: `Praça nova ${p.sigla}`, antes: '—', depois: [descreverRegra(p.regra), p.semOpcao && 'sem opção no Trello', onde].filter(Boolean).join(' · ') });
      for (const ponta of ['entrada', 'saida'] as const) if (!p.semOpcao || p[ponta]) muda.push({ oque: `${p.sigla}: ${NOME_DA_PONTA[ponta]}`, antes: '—', depois: nomeDe(ponta, p[ponta], novo) + mao(novo, chaveDa(p.sigla, ponta)) });
      continue;
    }
    if (descreverRegra(a.regra) !== descreverRegra(p.regra)) muda.push({ oque: `${p.sigla}: regra`, antes: descreverRegra(a.regra), depois: descreverRegra(p.regra) });
    if (lista(a.tambem) !== lista(p.tambem)) muda.push({ oque: `${p.sigla}: também lida como`, antes: lista(a.tambem), depois: lista(p.tambem) });
    // #560: o nome, as letras e o ícone do selo
    if (a.nome !== p.nome) muda.push({ oque: `${p.sigla}: nome`, antes: a.nome, depois: p.nome });
    if (a.letras !== p.letras) muda.push({ oque: `${p.sigla}: letras`, antes: a.letras, depois: p.letras });
    if (a.icone !== p.icone) muda.push({ oque: `${p.sigla}: ícone`, antes: a.icone, depois: p.icone, icone: true });
    for (const ponta of pontasDa(p))
      if (a[ponta] !== p[ponta])
        muda.push({ oque: `${p.sigla}: ${NOME_DA_PONTA[ponta]}`, antes: nomeDe(ponta, a[ponta], antes), depois: nomeDe(ponta, p[ponta], novo) + mao(novo, chaveDa(p.sigla, ponta)) });
  }
  // as opções que o PROMeiro cria no campo Praça ao salvar (a praça nova que o nome não acha)
  const criar = campoNovo?.tipo === CAMPO_PRACA.tipo ? novo.pracas.filter((p) => !p.semOpcao && novas.includes(p.sigla) && !p.opcao && acharOpcao(campoNovo, p).como === 'nenhum') : [];
  if (campoNovo && criar.length) muda.push({ oque: 'Campo Praça', antes: lista(campoNovo.opcoes.map((o) => o.nome)), depois: criar.map((p) => `+ ${p.sigla}`).join(', ') });
  return muda;
}
