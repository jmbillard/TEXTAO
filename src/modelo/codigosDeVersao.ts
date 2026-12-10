/* O universo dos códigos de versão (#442): os códigos das versões da chamada que o PROMeiro aceita, cada um com o que
   quer dizer, como dado da Configuração. A pauta da edição manda, mas só vale o código que está no universo; o que não
   está nele é nome (o título ou o complemento), nunca versão (#439). Sem nada salvo, valem os de fábrica.

   As seis letras do dia (M D P N A H) combinam entre si ("AH", "PNAH") e saem na ordem de exibição (#280); qualquer
   outro código (MNT, PRO, o que o admin criar) é inteiro. DIA, MES/MÊS e MANUT são outras grafias de D, M e MNT e só
   valem enquanto eles estão no universo.

   O mesmo módulo serve ao navegador e ao servidor (o servidor importa este .ts direto): só sintaxe que o Node apaga. O
   navegador registra o universo que o servidor manda (no /api/eu); o servidor registra o da configuração de agora a
   cada vez que ela muda. */

/** Um código do universo. O id não muda quando o código ou o significado mudam (o histórico diz "renomeou"). */
export interface CodigoDeVersao {
  id: string;
  /** o código no padrão: letras maiúsculas, sem acento ("A", "MNT", "PRO") */
  codigo: string;
  /** o que quer dizer ("amanhã", "manutenção da grade"); nas letras N, P, D e M, o de fábrica sai da data */
  significado: string;
}

/** A ordem de exibição das versões (#280): M D P N A H, do mais longe ao mais perto. São as letras que combinam. */
export const ORDEM_DAS_VERSOES = ['M', 'D', 'P', 'N', 'A', 'H'] as const;

/** Os de fábrica (decisão do usuário, 03/12/2026): as seis letras do dia, a manutenção da grade e o prólogo. */
export const CODIGOS_DE_FABRICA: readonly CodigoDeVersao[] = Object.freeze([
  { id: 'm', codigo: 'M', significado: 'em <mês>' },
  { id: 'd', codigo: 'D', significado: 'dia <número>' },
  { id: 'p', codigo: 'P', significado: 'próxima <dia da semana>' },
  { id: 'n', codigo: 'N', significado: 'nesta <dia da semana>' },
  { id: 'a', codigo: 'A', significado: 'amanhã' },
  { id: 'h', codigo: 'H', significado: 'hoje' },
  { id: 'mnt', codigo: 'MNT', significado: 'manutenção da grade' },
  { id: 'pro', codigo: 'PRO', significado: 'prólogo' },
]);

/** As outras grafias de um código do universo: valem enquanto ele está nele. */
export const OUTRAS_GRAFIAS: Readonly<Record<string, string>> = Object.freeze({ DIA: 'D', MES: 'M', MANUT: 'MNT' });

const semAcento = (t: string) => String(t ?? '').normalize('NFD').replace(/\p{M}/gu, '').toUpperCase();
/** Uma combinação das letras do dia, cada uma uma vez. */
const LETRAS = /^(?!.*(.).*\1)[MDPNAH]{1,6}$/;

/** A letra ou o código do padrão de um código escrito (DIA é D, MES e MÊS são M, MANUT é MNT); o resto, sem acento e
    em maiúsculas. Não confere o universo. */
export const letraDoPadrao = (codigo: string): string => {
  const c = semAcento(codigo).trim();
  return OUTRAS_GRAFIAS[c] ?? c;
};

/**
 * O código escrito ("ha", "Dia", "MANUT", "PRO"), lido pelo universo: o código no padrão e os códigos de cada versão,
 * na ordem de exibição. null quando ele não está no universo (é nome, nunca versão).
 */
export function lerCodigoDeVersao(escrito: string, universo: readonly CodigoDeVersao[] = codigosRegistrados()): { padrao: string; codigos: string[] } | null {
  const c = letraDoPadrao(escrito);
  if (!c) return null;
  const tem = new Set(universo.map((u) => u.codigo));
  if (LETRAS.test(c) && [...c].every((l) => tem.has(l))) {
    const codigos = ORDEM_DAS_VERSOES.filter((l) => c.includes(l));
    return { padrao: codigos.join(''), codigos };
  }
  return tem.has(c) && !(c.length > 1 && LETRAS.test(c)) ? { padrao: c, codigos: [c] } : null;
}

/** O código está no universo? */
export const ehCodigoDeVersao = (escrito: string, universo: readonly CodigoDeVersao[] = codigosRegistrados()): boolean => lerCodigoDeVersao(escrito, universo) !== null;

/** As letras do dia que estão no universo, na ordem de exibição (as que o texto do roteiro pode dizer). */
export const letrasDoUniverso = (universo: readonly CodigoDeVersao[] = codigosRegistrados()): string[] => ORDEM_DAS_VERSOES.filter((l) => universo.some((u) => u.codigo === l));

/** O significado de um código no padrão; '' quando ele não está no universo. Nas letras N, P, D e M com o significado
    de fábrica, `doDia` é true: a etiqueta sai da data ("nesta sex", "dia 28"). */
export function significadoDe(codigo: string, universo: readonly CodigoDeVersao[] = codigosRegistrados()): { significado: string; doDia: boolean } {
  const u = universo.find((x) => x.codigo === codigo);
  if (!u) return { significado: '', doDia: false };
  const fabrica = CODIGOS_DE_FABRICA.find((f) => f.codigo === codigo);
  return { significado: u.significado, doDia: ['N', 'P', 'D', 'M'].includes(codigo) && fabrica?.significado === u.significado };
}

/* ---------- a Configuração ---------- */

type Ambiente = Record<string, string | undefined>;

/** A variável da Configuração que guarda o universo, em JSON. */
export const VARIAVEL_DOS_CODIGOS = 'CODIGOS_DE_VERSAO';

/** Uma cópia dos de fábrica (para ninguém mexer na constante). */
export const codigosDeFabrica = (): CodigoDeVersao[] => CODIGOS_DE_FABRICA.map((c) => ({ ...c }));

const ID = /^[a-z0-9-]{1,30}$/;

/**
 * Os códigos como vieram (da Configuração ou do navegador), arrumados: o código sem parênteses, espaços e acento, em
 * maiúsculas; o significado sem os espaços das pontas; no novo (sem id), o id tirado do código, sem repetir. Não
 * confere nada: o vazio e o repetido continuam, para a conferência dizer.
 */
export function codigosArrumados(lista: readonly unknown[]): CodigoDeVersao[] {
  const brutos = lista.filter((t): t is Record<string, unknown> => !!t && typeof t === 'object');
  const usados = new Set(brutos.map((t) => String(t.id ?? '')).filter((id) => ID.test(id)));
  return brutos.map((t) => {
    const codigo = semAcento(String(t.codigo ?? '')).replace(/[()\s]/g, '').slice(0, 12);
    const significado = String(t.significado ?? '').trim().replace(/\s+/g, ' ').slice(0, 60);
    let id = String(t.id ?? '');
    if (!ID.test(id)) {
      const base = codigo.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'codigo';
      id = base;
      for (let n = 2; usados.has(id); n++) id = `${base}-${n}`;
      usados.add(id);
    }
    return { id, codigo, significado };
  });
}

/** Os códigos que valem: os salvos na Configuração ou, sem eles (ou ilegíveis), os de fábrica. */
export function codigosDaConfiguracao(env: Ambiente = {}): CodigoDeVersao[] {
  let salvos: unknown = null;
  try {
    salvos = env[VARIAVEL_DOS_CODIGOS] ? JSON.parse(env[VARIAVEL_DOS_CODIGOS]!) : null;
  } catch {
    salvos = null;
  }
  const lidos = Array.isArray(salvos) ? codigosArrumados(salvos).filter((c) => c.codigo) : [];
  const unicos = lidos.filter((c, i) => lidos.findIndex((o) => o.codigo === c.codigo || o.id === c.id) === i);
  return unicos.length ? unicos : codigosDeFabrica();
}

export interface ItemDosCodigos {
  tipo: 'erro' | 'aviso' | 'ok';
  titulo: string;
  detalhe: string;
}
export interface MudancaNosCodigos {
  oque: string;
  antes: string;
  depois: string;
}

const TITULO = 'Códigos de versão';

/** O que muda dos códigos salvos para os novos (pelo id): o que entra, o que sai, o código renomeado e o significado. */
export function oQueMudaNosCodigos(novos: readonly CodigoDeVersao[], salvos: readonly CodigoDeVersao[]): MudancaNosCodigos[] {
  const muda: MudancaNosCodigos[] = [];
  for (const c of novos) {
    const antes = salvos.find((s) => s.id === c.id);
    if (!antes) muda.push({ oque: c.codigo, antes: '—', depois: c.significado || '—' });
    else {
      if (antes.codigo !== c.codigo) muda.push({ oque: `Código ${antes.codigo}`, antes: antes.codigo, depois: c.codigo });
      if (antes.significado !== c.significado) muda.push({ oque: c.codigo, antes: antes.significado || '—', depois: c.significado || '—' });
    }
  }
  for (const s of salvos) if (!novos.some((c) => c.id === s.id)) muda.push({ oque: s.codigo, antes: s.significado || '—', depois: '—' });
  return muda;
}

/**
 * A conferência antes de salvar: ao menos um código; cada um só de letras (até 8), sem repetir, que não seja outra
 * grafia (DIA, MES, MANUT) nem uma combinação das letras do dia ("AH"), e com o significado. O código que sai avisa:
 * a claquete com ele passa a ficar com ele no nome.
 */
export function conferirCodigos(novos: readonly CodigoDeVersao[], salvos: readonly CodigoDeVersao[]): { ok: boolean; itens: ItemDosCodigos[]; muda: MudancaNosCodigos[] } {
  const itens: ItemDosCodigos[] = [];
  const erro = (detalhe: string) => itens.push({ tipo: 'erro', titulo: TITULO, detalhe });
  if (!novos.length) erro('precisa de ao menos um código.');
  const vistos = new Set<string>();
  for (const c of novos) {
    if (!c.codigo) erro('um código está vazio.');
    else if (!/^[A-Z]{1,8}$/.test(c.codigo)) erro(`o código ${c.codigo} não é só de letras (até 8).`);
    else if (OUTRAS_GRAFIAS[c.codigo]) erro(`${c.codigo} já é outra grafia do ${OUTRAS_GRAFIAS[c.codigo]}.`);
    else if (c.codigo.length > 1 && LETRAS.test(c.codigo)) erro(`${c.codigo} já é a combinação das letras ${[...c.codigo].join(', ')}.`);
    else if (vistos.has(c.codigo)) erro(`o código ${c.codigo} aparece duas vezes.`);
    else if (!c.significado) erro(`o código ${c.codigo} está sem o que quer dizer.`);
    vistos.add(c.codigo);
  }
  const saem = salvos.filter((s) => !novos.some((c) => c.id === s.id));
  if (saem.length) itens.push({ tipo: 'aviso', titulo: TITULO, detalhe: `${saem.map((c) => c.codigo).join(' e ')} sai${saem.length > 1 ? 'em' : ''} do universo: a claquete com ${saem.length > 1 ? 'eles' : 'ele'} no fim passa a ficar com o código no nome, sem versão.` });
  const ok = !itens.some((i) => i.tipo === 'erro');
  if (ok) itens.push({ tipo: 'ok', titulo: TITULO, detalhe: `${novos.length} ${novos.length === 1 ? 'código' : 'códigos'}, cada um com o que quer dizer.` });
  return { ok, itens, muda: ok ? oQueMudaNosCodigos(novos, salvos).map((m) => ({ ...m, oque: `${TITULO} · ${m.oque}` })) : [] };
}

/* ---------- o universo registrado ---------- */

/* A leitura das versões é síncrona e chamada em muitos pontos. O navegador registra o universo que o servidor mandou;
   o servidor registra o da configuração de agora (na partida e a cada gravação). Até lá, e sem servidor, valem os de
   fábrica. */
let registrados: readonly CodigoDeVersao[] = CODIGOS_DE_FABRICA;

/** Registra o universo; null, vazio ou ilegível volta aos de fábrica. */
export function registrarCodigosDeVersao(codigos: readonly unknown[] | null | undefined) {
  registrados = codigosDaConfiguracao({ [VARIAVEL_DOS_CODIGOS]: JSON.stringify(Array.isArray(codigos) ? codigos : []) });
}

/** O universo registrado (o de fábrica, até alguém registrar outro). */
export const codigosRegistrados = (): readonly CodigoDeVersao[] => registrados;
