/* Pauta da edição: quem está com cada claquete.
   Sem o Teable conectado (nem TEABLE_URL nem TEABLE_PG_URL, #424, ADR 0013), o PROMeiro manda: a Pauta é feita dos dias
   publicados no Montar a pauta (a rota junta) e das linhas que a carga inicial trouxe do Teable (pauta-do-promeiro.mjs),
   com a origem 'promeiro'. Com TEABLE_PG_URL, pergunta direto ao Postgres do Teable (só leitura): uma consulta por chave, sem depender
   de visão nem de paginação. Se o banco não responder, vale a pauta lida pela API (vocabulario.mjs). */

import { tabelaNoPg } from './tabelas-do-teable.mjs';
import { MARCA_TODAS, pracasDaConfiguracao, semPracaNoFim } from '../src/modelo/pracas.ts';
import { chaveDaLinhaDeManutencao, ehLinhaDeManutencao } from '../src/modelo/vocabularios.ts';
import { chaveDoNome, chaveSemAsVersoes } from '../src/modelo/versoesDoRoteiro.ts';
import { codigoDasVersoes, colunasDoDia, diaEmSaoPaulo, diaVizinho, diasDaSemana, lerVersoesConhecidas, linhaDaPauta, nomeDoEditor, ordemDosEditores, periodoDosDias } from '../src/modelo/pauta.ts';

const NOME = /^[A-Za-z0-9_]+$/;
const DIAS = 45; // a mesma chave volta a existir no ano seguinte ("QUEM AMA 20 11"); só vale a pauta recente
/* A cópia de reserva da Semana e do Dia (#99): as linhas da pauta, como vieram do Postgres, de cada dia copiado, com a
   hora em que cada dia foi copiado. Cobre de DIAS antes de hoje até ADIANTE dias depois (a pauta publicada), e cada
   leitura boa de um período renova os dias dele que têm mais de RENOVAR. É a única cópia da pauta (#205): o editor da
   claquete com o Postgres fora também sai dela (a chave de cada linha vem junto), e a hora de cada dia copiado fica na
   memória, para a leitura boa não abrir a cópia inteira só para saber se precisa renovar. */
const COPIA_DAS_LINHAS = 'pauta-pg-linhas';
const ADIANTE = 21;
const RENOVAR = 5 * 60 * 1000;

export async function abrirPg(url) {
  const { default: pg } = await import('pg');
  return new pg.Pool({ connectionString: url, max: 2, idleTimeoutMillis: 30000, connectionTimeoutMillis: 5000, statement_timeout: 5000 });
}

/** Tolera aspas, espaços e "esquema.tabela" numa variável só, como aparece no Postgres. */
export const nomeLimpoPg = (v) => String(v || '').trim().replace(/^["'`]+|["'`]+$/g, '').replace(/"/g, '');
/** O esquema (TEABLE_PG_ESQUEMA) e uma tabela, já limpos; "esquema.tabela" na tabela vale pelos dois. */
export function nomesDoPg(env, tabelaBruta) {
  let esquema = nomeLimpoPg(env.TEABLE_PG_ESQUEMA);
  let tabela = nomeLimpoPg(tabelaBruta);
  if (tabela.includes('.')) [esquema, tabela] = [tabela.split('.')[0] || esquema, tabela.split('.').pop()];
  return { esquema, tabela };
}

/** Os dias em blocos de dias seguidos, cada bloco uma consulta do período (#637): ['1/12', '2/12', '7/12'] → [['1/12', '2/12'], ['7/12']]. */
function blocosDeDiasSeguidos(dias) {
  const blocos = [];
  for (const d of [...new Set(dias)].sort()) {
    const ultimo = blocos.at(-1);
    if (ultimo && diaVizinho(ultimo.at(-1), 1) === d) ultimo.push(d);
    else blocos.push([d]);
  }
  return blocos;
}

/** A pauta não pôde ser lida (sem o Postgres, ou ele não respondeu): a rota responde 503 com a mensagem. */
export class ForaDaPauta extends Error {
  status = 503;
}

/** O Teable está conectado para a pauta? (a API ou o Postgres configurados) Sem ele, o PROMeiro é a única fonte (#424). */
export const teableNaPauta = (env) => !!(String(env?.TEABLE_URL ?? '').trim() || String(env?.TEABLE_PG_URL ?? '').trim());

/** Por que a pauta da edição não pode ser lida do Postgres (#582): sem o Teable, a Pauta não está ligada; com ele, o
    Postgres dele é que falta. A frase é para quem usa a tela; o que falta ligar vai para o log. */
export function motivoSemOPostgres(env) {
  if (!teableNaPauta(env)) return 'A Pauta da edição não está ligada nesta instância.';
  console.warn('[pauta] sem o Postgres do Teable (TEABLE_PG_URL): a pauta da edição não tem de onde ser lida');
  return 'A Pauta não respondeu.';
}

/** @param carga a carga inicial da pauta do Teable no PROMeiro (criarCargaDaPauta), ou null */
export function criarPauta(env, vocabulario, abrir = abrirPg, cache = null, copia = null, carga = null) {
  const { esquema, tabela } = nomesDoPg(env, tabelaNoPg(env, 'EDICAO_producao'));
  const comBanco = !!(env.TEABLE_PG_URL && NOME.test(esquema) && NOME.test(tabela));
  const doPROMeiro = !teableNaPauta(env);
  // a chave sem a praça do fim ("QUEM AMA 20 11 SP" → "QUEM AMA 20 11") ainda acha o editor
  const pracas = pracasDaConfiguracao(env);
  const semPraca = (chave) => semPracaNoFim(chave, pracas, [MARCA_TODAS]);
  let banco = null;

  // to_jsonb: se a coluna "claquete" mudar de nome numa atualização do Teable, o editor continua vindo
  const sql = `SELECT t."editor"->>'title' AS editor, to_jsonb(t)->>'claquete' AS claquete
    FROM "${esquema}"."${tabela}" t
    WHERE UPPER(t."key") = UPPER($1) AND t."data"::date >= CURRENT_DATE - ${DIAS}
    ORDER BY t."data" DESC NULLS LAST LIMIT 1`;

  async function noBanco(chave) {
    banco ??= await abrir(env.TEABLE_PG_URL);
    const r = await banco.query(sql, [chave]);
    return r.rows[0] ?? null;
  }
  async function naApi(chave) {
    const linha = (await vocabulario.ler()).pauta.find((p) => p.chave === chave);
    return linha ? { editor: linha.editor, claquete: linha.claquete ?? '' } : null;
  }
  // cópia da pauta recente do Postgres, renovada a cada 10 minutos, para quando o banco do Teable cair: as linhas
  // inteiras dos dias recentes e dos já publicados, para a Semana e o Dia (#99) e para o editor de cada claquete
  async function copiarPauta() {
    banco ??= await abrir(env.TEABLE_PG_URL);
    const primeiro = diaVizinho(diaEmSaoPaulo(), -DIAS);
    const dias = Array.from({ length: DIAS + ADIANTE + 1 }, (_, i) => diaVizinho(primeiro, i));
    const { rows } = await banco.query(sqlDoPeriodo, periodoDosDias(primeiro, dias.length));
    copiarDias(dias, rows);
    return rows.length;
  }
  /** A hora de cada dia copiado: lida da cópia uma vez só, e mantida aqui a cada cópia nova. */
  let diasCopiados = null;
  const horasDosDias = () => (diasCopiados ??= copia?.ler(COPIA_DAS_LINHAS)?.dados?.dias ?? {});
  /** Guarda as linhas brutas destes dias na cópia, no lugar das de antes, com a hora de agora; esquece os dias velhos. */
  function copiarDias(dias, rows) {
    if (!copia) return;
    const antes = copia.ler(COPIA_DAS_LINHAS)?.dados ?? { dias: {}, linhas: [] };
    const em = new Date().toISOString();
    const cobertos = new Set(dias);
    const desde = diaVizinho(diaEmSaoPaulo(), -DIAS - 7);
    const novas = rows.flatMap((bruta) => {
      const dia = linhaDaPauta({ ...bruta, id: bruta.id ?? bruta.__id })?.dia;
      return dia && cobertos.has(dia) ? [{ ...bruta, dia }] : [];
    });
    const linhas = [...antes.linhas.filter((l) => !cobertos.has(l.dia) && l.dia >= desde), ...novas];
    const copiados = Object.fromEntries(Object.entries(antes.dias).filter(([d]) => d >= desde));
    for (const d of dias) copiados[d] = em;
    copia.guardar(COPIA_DAS_LINHAS, { dias: copiados, linhas });
    diasCopiados = copiados;
    // as claquetes lidas da cópia de antes não valem mais
    planilha.em = 0;
  }
  /** As linhas brutas destes dias na cópia e a hora da cópia (a do dia copiado há mais tempo); null se falta um dia. */
  function linhasDaCopia(dias) {
    const guardada = copia?.ler(COPIA_DAS_LINHAS)?.dados;
    if (!guardada || !dias.every((d) => guardada.dias[d])) return null;
    const noPeriodo = new Set(dias);
    const copiaEm = dias.map((d) => guardada.dias[d]).sort()[0];
    return { rows: guardada.linhas.filter((l) => noPeriodo.has(l.dia)), copiaEm };
  }
  /** Uma leitura boa renova a cópia dos dias dela que estão faltando ou velhos. */
  function renovarACopia(dias, rows) {
    const copiados = horasDosDias();
    if (dias.some((d) => !copiados[d] || Date.now() - Date.parse(copiados[d]) > RENOVAR)) copiarDias(dias, rows);
  }
  let relogio = null;
  let primeira = null;
  if (comBanco && copia) {
    const renovar = () => copiarPauta().catch((e) => console.error('[pauta] não consegui copiar a pauta do Postgres:', e.message));
    primeira = setTimeout(renovar, 3000);
    primeira.unref?.();
    relogio = setInterval(renovar, 10 * 60 * 1000);
    relogio.unref?.();
  }
  /** O editor da claquete na cópia das linhas: a linha mais recente dos últimos DIAS com a chave (e com editor). */
  function naCopia(chave) {
    const guardada = copia?.ler(COPIA_DAS_LINHAS)?.dados;
    if (!guardada) return null;
    const alvo = chave.toUpperCase();
    const desde = diaVizinho(diaEmSaoPaulo(), -DIAS);
    let achada = null;
    for (const bruta of guardada.linhas) {
      if (String(bruta.key ?? '').toUpperCase() !== alvo || bruta.dia < desde) continue;
      const editor = linhaDaPauta({ ...bruta, id: bruta.id ?? bruta.__id })?.editor;
      if (editor && (!achada || bruta.dia >= achada.dia)) achada = { dia: bruta.dia, editor, claquete: String(bruta.claquete ?? '') };
    }
    return achada && { editor: achada.editor, claquete: achada.claquete };
  }

  /** As claquetes da planilha pelo nome no padrão (`chaveSemAsVersoes`, #334), refeitas no máximo a cada 30 segundos.
      A linha "28/12 (N)" vem também em `letra:… 28 12 N`: é assim que a pauta grava a Produção "28/12 N". */
  let planilha = { em: 0, porChave: new Map() };
  function planilhaPorChave() {
    if (Date.now() - planilha.em < 30_000) return planilha.porChave;
    const porChave = new Map();
    const quando = new Map();
    const guardar = (k, t, dia) => {
      if (quando.has(k) && quando.get(k) > dia) return;
      porChave.set(k, t);
      quando.set(k, dia);
    };
    const por = (texto, dia) => {
      const t = String(texto ?? '').trim();
      const k = t && chaveSemAsVersoes(t, pracas);
      if (!k) return;
      guardar(k, t, dia);
      const letra = /^\(([MPNH])\)$/.exec(codigoDasVersoes(lerVersoesConhecidas(t, dia).versoes))?.[1];
      if (letra) guardar(`letra:${k} ${letra}`, t, dia);
    };
    for (const p of vocabulario?.naHora?.()?.pauta ?? []) por(p.claquete, '');
    for (const bruta of copia?.ler(COPIA_DAS_LINHAS)?.dados?.linhas ?? []) por(bruta.claquete, String(bruta.dia ?? ''));
    planilha = { em: Date.now(), porChave };
    return porChave;
  }

  async function procurar(chave) {
    if (comBanco) {
      try {
        return await noBanco(chave);
      } catch (e) {
        console.error('[pauta] o Postgres não respondeu, usando a cópia local e a API:', e.message);
        const guardada = naCopia(chave);
        if (guardada) return guardada;
      }
    }
    return naApi(chave);
  }

  /* A Semana (#94) e o Dia (#97): as linhas da pauta do período, direto do Postgres (só leitura), com o editor do link,
     o expediente e a caixinha de anotação. Uma consulta por bloco de dias seguidos (#637); o filtro vale de novo aqui,
     pelo dia da pauta. */
  const sqlDoPeriodo = `SELECT t."__id" AS id, t."key", to_jsonb(t)->>'claquete' AS claquete, t."editor", t."data", t."expediente_inicio",
      t."expediente_fim", t."anotacao", t."alterado_em"
    FROM "${esquema}"."${tabela}" t
    WHERE t."data" >= $1::timestamptz AND t."data" < $2::timestamptz
    ORDER BY t."data", t."expediente_inicio" NULLS LAST, t."__auto_number"`;
  /**
   * As linhas da pauta de alguns dias, seguidos ou não (#637), já lidas (#94, #97), a hora da última alteração entre
   * elas e de onde vieram (#99): do banco ou, com ele fora do ar, da última cópia local daqueles dias, com a hora dela.
   */
  async function lerDias(dias) {
    // sem o Teable (#424): o que a carga inicial trouxe; os dias publicados entram na rota, por cima
    if (doPROMeiro) return { linhas: carga?.linhas(dias) ?? [], alteradoEm: null, origem: 'promeiro', copiaEm: null };
    if (!comBanco) throw new ForaDaPauta(motivoSemOPostgres(env));
    let rows;
    let copiaEm = null;
    try {
      banco ??= await abrir(env.TEABLE_PG_URL);
      rows = [];
      for (const bloco of blocosDeDiasSeguidos(dias)) rows.push(...(await banco.query(sqlDoPeriodo, periodoDosDias(bloco[0], bloco.length))).rows);
    } catch (e) {
      console.error('[pauta] o Postgres não respondeu à pauta:', e.message);
      const guardada = linhasDaCopia(dias);
      if (!guardada) throw new ForaDaPauta('A Pauta não respondeu. Tente de novo em instantes.');
      ({ rows, copiaEm } = guardada);
    }
    if (!copiaEm) renovarACopia(dias, rows);
    const noPeriodo = new Set(dias);
    const linhas = [];
    let alteradoEm = null;
    for (const bruta of rows) {
      const l = linhaDaPauta({ ...bruta, id: bruta.id ?? bruta.__id });
      if (!l || !noPeriodo.has(l.dia)) continue;
      linhas.push(l);
      const alterada = bruta.alterado_em ? new Date(bruta.alterado_em) : null;
      if (alterada && !Number.isNaN(alterada.getTime()) && (!alteradoEm || alterada > alteradoEm)) alteradoEm = alterada;
    }
    // na ordem dos dias; dentro do dia, a da pauta (a ordenação é estável)
    linhas.sort((a, b) => a.dia.localeCompare(b.dia));
    return { linhas, alteradoEm: alteradoEm?.toISOString() ?? null, origem: copiaEm ? 'copia' : 'banco', copiaEm };
  }
  async function semana(segunda) {
    const dias = diasDaSemana(segunda);
    const { linhas, ...resto } = await lerDias(dias);
    return { inicio: segunda, dias, editores: ordemDosEditores(linhas), linhas, ...resto };
  }
  /* O Dia (#97): as linhas de um dia só, com os editores na ordem de início do turno daquele dia. */
  async function dia(qual) {
    const { linhas, ...resto } = await lerDias([qual]);
    return { dia: qual, editores: colunasDoDia(linhas).map((c) => c.editor), linhas, ...resto };
  }

  /** Os ids das linhas do dia no Teable com uma destas horas (ISO) no alterado_em, lidos na hora, nunca da cópia; null sem
      o Postgres configurado (#648). */
  async function idsAlteradosEm(qual, horas) {
    if (!comBanco) return null;
    banco ??= await abrir(env.TEABLE_PG_URL);
    const { rows } = await banco.query(sqlDoPeriodo, periodoDosDias(qual, 1));
    const instantes = new Set(horas.map((h) => Date.parse(h)));
    return rows.filter((l) => l.alterado_em && instantes.has(new Date(l.alterado_em).getTime())).map((l) => l.id);
  }

  /** A carga inicial (#424): com o Postgres do Teable, a pauta recente vem para o PROMeiro, uma vez só. Devolve quantas
      linhas vieram, ou null quando não roda (sem o Postgres, sem a carga ou já feita). */
  async function carregar() {
    if (!comBanco || !carga || carga.feita()) return null;
    const primeiro = diaVizinho(diaEmSaoPaulo(), -DIAS);
    const dias = Array.from({ length: DIAS + ADIANTE + 1 }, (_, i) => diaVizinho(primeiro, i));
    banco ??= await abrir(env.TEABLE_PG_URL);
    // as colunas inteiras (t.*): a carga lê o que a Pauta lê, numa consulta só, à parte da leitura do período
    const sqlDaCarga = `SELECT t."__id" AS id, t.* FROM "${esquema}"."${tabela}" t
      WHERE t."data" >= $1::timestamptz AND t."data" < $2::timestamptz ORDER BY t."data", t."__auto_number"`;
    const { rows } = await banco.query(sqlDaCarga, periodoDosDias(primeiro, dias.length));
    const noPeriodo = new Set(dias);
    const linhas = rows.map((bruta) => linhaDaPauta({ ...bruta, id: bruta.id ?? bruta.__id })).filter((l) => l && noPeriodo.has(l.dia));
    linhas.sort((a, b) => a.dia.localeCompare(b.dia));
    carga.guardar(linhas);
    return linhas.length;
  }

  return {
    comBanco,
    /** sem o Teable conectado (#424): a Pauta é só do PROMeiro, e o dia publicado vale inteiro */
    doPROMeiro,
    carregar,
    semana,
    dia,
    idsAlteradosEm,
    /** As linhas da pauta de alguns dias, seguidos ou não (o histórico da continuidade do distribuir, #151; o Repetir do dia vazio, #630). */
    dias: (dias) => lerDias(dias),
    parar: () => {
      clearTimeout(primeira);
      clearInterval(relogio);
      const b = banco;
      banco = null;
      return b?.end?.().catch(() => {});
    },
    /**
     * A claquete como a planilha da edição a escreve (#334), pelo nome no padrão (a claquete no padrão, sem o código
     * e sem a praça no fim): de onde vêm as versões da chamada quando ninguém as deu à mão. Na hora, sem esperar o
     * Teable: das linhas da cópia da pauta (o Postgres, dos últimos DIAS até ADIANTE) e da pauta lida pela API
     * (vocabulario.mjs). Na mesma chave, vale a linha mais recente. '' sem a linha.
     */
    claqueteDaPlanilha(claquete) {
      const k = claquete ? chaveDoNome(String(claquete), pracas) : '';
      if (!k) return '';
      const linhas = planilhaPorChave();
      return linhas.get(k) || linhas.get(`letra:${k}`) || '';
    },
    /** Quem está com a claquete. A grafia só vem quando a chave bate inteira. */
    async achar(chave) {
      chave = String(chave || '').trim().slice(0, 200);
      if (!chave) return { editor: '', claquete: '' };
      // a pauta muda ao longo do dia: o que achou vale 5 minutos; o que não achou, 1 minuto
      const guardado = await cache?.ler(`pauta:${chave}`);
      if (guardado) return guardado;
      const achado = await this.consultar(chave);
      await cache?.guardar(`pauta:${chave}`, achado, achado.editor ? 300 : 60);
      return achado;
    },
    async consultar(chave) {
      const exata = await procurar(chave);
      // o nome como texto, também quando a linha traz o vínculo inteiro: a tela grava o que receber no roteiro (#626)
      if (exata?.editor) return { editor: nomeDoEditor(exata.editor), claquete: exata.claquete ?? '' };
      const curta = semPraca(chave);
      const outra = curta !== chave ? await procurar(curta) : null;
      const daLinha = chaveDaLinhaDeManutencao(chave);
      if (outra?.editor || !daLinha) return { editor: nomeDoEditor(outra?.editor), claquete: '' };
      for (const k of new Set([daLinha, semPraca(daLinha)])) {
        const linha = await procurar(k);
        if (linha?.editor && ehLinhaDeManutencao(linha.claquete ?? '')) return { editor: nomeDoEditor(linha.editor), claquete: k === daLinha ? linha.claquete : '' };
      }
      return { editor: '', claquete: '' };
    },
    /** Para o log da partida. */
    async testar() {
      if (!comBanco) {
        if (!env.TEABLE_PG_URL) return null;
        const falta = [
          !NOME.test(esquema) && `TEABLE_PG_ESQUEMA ${esquema ? `inválido ("${esquema}")` : 'vazio'}`,
          !NOME.test(tabela) && 'a tabela EDICAO_producao não foi achada na base do Teable',
        ].filter(Boolean);
        return `Postgres desligado: ${falta.join(' e ')}. Use só letras, números e _ (ex.: bseXXXX e demandasXXXX).`;
      }
      try {
        banco ??= await abrir(env.TEABLE_PG_URL);
        const r = await banco.query(`SELECT count(*)::int AS n FROM "${esquema}"."${tabela}" t WHERE t."data"::date >= CURRENT_DATE - ${DIAS}`);
        return `Postgres do Teable ligado: ${r.rows[0].n} linhas de pauta nos últimos ${DIAS} dias`;
      } catch (e) {
        return `não consegui consultar o Postgres do Teable: ${e.message}`;
      }
    },
  };
}
