/* A pauta publicada no Teable (#134, ADR 0006): a virada. Com a chave da Configuração ligada (PAUTA_NO_TEABLE, só o
   administrador liga), publicar grava o dia na tabela da pauta (EDICAO_producao) da base do PROMeiro, pela API
   do Teable, no formato que o fluxo do n8n grava (src/modelo/pautaPublicada.ts, registrosDoDia): uma linha por demanda
   e uma por aviso, e o recado do dia, com a caixinha de anotação. Desligada (o padrão), nada vai ao Teable.
   - O Teable é o espelho da publicação que vale: publicar e desfazer chamam `gravar(dia)`, que deixa o dia no Teable
     igual a ela (desfeita a última, a anterior; sem nenhuma, o dia sai). O rascunho nunca vai.
   - pauta_no_teable, no SQLite: o vínculo de cada item publicado (a demanda, o aviso, o recado) com o registro do
     Teable, e os campos como foram gravados. Republicar só mexe no que mudou: cria o item novo, muda o que mudou (o
     alterado_em vai junto, só nele), apaga o que saiu. O registro que alguém apagou no Teable é criado de novo.
   - O dia é do PROMeiro: das linhas que o n8n gravou da planilha, lidas do Postgres do Teable antes de gravar, são
     apagadas a que a publicação substitui e a que o PROMeiro mostrou a quem monta a pauta e não foi publicada (a pessoa a
     tirou do dia). A que ele nunca mostrou fica: a que chegou depois, ou que não casa com card nenhum. Sem o Postgres,
     ficam todas, e isso é dito no erro.
   - pauta_no_teable_mostradas: as linhas do Teable que quem monta a pauta já viu, até o dia ser gravado.
   - pauta_no_teable_dias: o dia gravado (quando, e o erro, se não deu). O dia que está aqui é o que vale pelo PROMeiro
     na Pauta (juntarAPublicada, `vale`). Com o Teable fora do ar, a publicação fica no PROMeiro e o erro é guardado:
     publicar de novo termina o que faltou, sem duplicar (cada registro criado entra no vínculo na hora).
   - pauta_no_teable_sem_resposta: a publicação cujo criar não teve resposta (#648). O Teable pode ter gravado as linhas
     sem o PROMeiro saber os ids. Elas têm no alterado_em a hora dessa publicação, e a gravação seguinte do dia as acha
     por ela e as apaga. Se não consegue ler o dia, não cria nada.
   - Um dia por vez: duas publicações do mesmo dia esperam uma pela outra. */
import { erroDoBanco, pedirAoBanco } from './banco-de-dados.mjs';
import { nomeComparavel } from '../src/modelo/ligarPeloNome.ts';
import { registrosDoDia } from '../src/modelo/pautaPublicada.ts';

/** A chave da virada: ligada só com '1' (ou sim/true/on); vazia é desligada. */
export const CHAVE_DA_VIRADA = 'PAUTA_NO_TEABLE';
export const viradaLigada = (env) => /^(1|sim|true|on)$/i.test(String(env?.[CHAVE_DA_VIRADA] ?? '').trim());

const limpo = (v) => String(v ?? '').trim();
const POR_POST = 100;

/**
 * @param db o SQLite do PROMeiro (as tabelas são criadas aqui)
 * @param o.escala a escala (a publicação que vale de cada dia)
 * @param o.env () => o env dos módulos de agora (a chave, o endereço, o token e a tabela descoberta na base)
 * @param o.buscar fetch (o Teable de verdade ou um falso)
 * @param o.editores async () => os editores do cadastro ({ id, nome, keys })
 * @param o.idsDoDia async (dia, publicada, { nossos, jaGravado, mostradas }) => os ids dos registros que o dia tem no Teable e a publicação
 *   substitui, ou que estão entre as `mostradas` (do Postgres), menos os que o PROMeiro já gravou (`nossos`), ou null sem ele;
 *   `jaGravado`, o dia já foi gravado inteiro antes
 * @param o.criadasEm async (dia, horas) => os ids das linhas do dia no Teable com uma destas horas no alterado_em (null sem
 *   ter de onde ler; lança se a leitura falhar)
 */
export function criarPautaNoTeable(db, { escala, env, buscar = fetch, editores, idsDoDia = async () => null, criadasEm = async () => null }) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS pauta_no_teable (
      dia TEXT NOT NULL,
      item TEXT NOT NULL,
      registro TEXT NOT NULL,
      campos TEXT NOT NULL,
      em TEXT NOT NULL,
      PRIMARY KEY (dia, item)
    );
    CREATE TABLE IF NOT EXISTS pauta_no_teable_dias (
      dia TEXT PRIMARY KEY,
      em TEXT,
      erro TEXT
    );
    CREATE TABLE IF NOT EXISTS pauta_no_teable_mostradas (
      dia TEXT NOT NULL,
      registro TEXT NOT NULL,
      PRIMARY KEY (dia, registro)
    );
    CREATE TABLE IF NOT EXISTS pauta_no_teable_sem_resposta (
      dia TEXT NOT NULL,
      publicada_em TEXT NOT NULL,
      PRIMARY KEY (dia, publicada_em)
    );
  `);
  const q = {
    vinculos: db.prepare('SELECT item, registro, campos FROM pauta_no_teable WHERE dia = ?'),
    ligar: db.prepare('INSERT INTO pauta_no_teable (dia, item, registro, campos, em) VALUES (?, ?, ?, ?, ?) ON CONFLICT (dia, item) DO UPDATE SET registro = excluded.registro, campos = excluded.campos, em = excluded.em'),
    desligar: db.prepare('DELETE FROM pauta_no_teable WHERE dia = ? AND item = ?'),
    dia: db.prepare('SELECT em, erro FROM pauta_no_teable_dias WHERE dia = ?'),
    dias: db.prepare('SELECT dia FROM pauta_no_teable_dias WHERE dia >= ? AND dia <= ?'),
    anotar: db.prepare('INSERT INTO pauta_no_teable_dias (dia, em, erro) VALUES (?, ?, ?) ON CONFLICT (dia) DO UPDATE SET em = COALESCE(excluded.em, pauta_no_teable_dias.em), erro = excluded.erro'),
    mostrar: db.prepare('INSERT INTO pauta_no_teable_mostradas (dia, registro) VALUES (?, ?) ON CONFLICT (dia, registro) DO NOTHING'),
    mostradas: db.prepare('SELECT registro FROM pauta_no_teable_mostradas WHERE dia = ?'),
    esquecerMostradas: db.prepare('DELETE FROM pauta_no_teable_mostradas WHERE dia = ?'),
    semResposta: db.prepare('SELECT publicada_em FROM pauta_no_teable_sem_resposta WHERE dia = ?'),
    marcarSemResposta: db.prepare('INSERT INTO pauta_no_teable_sem_resposta (dia, publicada_em) VALUES (?, ?) ON CONFLICT (dia, publicada_em) DO NOTHING'),
    tirarSemResposta: db.prepare('DELETE FROM pauta_no_teable_sem_resposta WHERE dia = ? AND publicada_em = ?'),
    esquecer: db.prepare('DELETE FROM pauta_no_teable_dias WHERE dia = ?'),
  };

  /** O Teable da configuração de agora: o endereço, o token e o id da tabela da pauta achada na base (ou ''). */
  function doTeable() {
    const e = env();
    return { url: limpo(e.TEABLE_URL).replace(/\/+$/, ''), token: limpo(e.TEABLE_TOKEN || e.TEABLE_TOKEN_ESCRITA), tabela: limpo(e.tabelas?.EDICAO_producao?.id) };
  }
  async function pedir(metodo, caminho, corpo) {
    const { url, token } = doTeable();
    const r = await pedirAoBanco(buscar, `${url}/api${caminho}`, {
      method: metodo,
      headers: { authorization: `Bearer ${token}`, ...(corpo ? { 'content-type': 'application/json' } : {}) },
      body: corpo ? JSON.stringify(corpo) : undefined,
      signal: AbortSignal.timeout(15_000),
    }, '[pauta]');
    if (r.status === 404) return null;
    if (!r.ok) throw r.status === 401 || r.status === 403 ? Object.assign(new Error('o PROMeiro não tem permissão para gravar na pauta, fale com o administrador'), { recusa: true }) : erroDoBanco(r.status);
    return r.json().catch(() => ({}));
  }

  /** Os campos do Teable de cada registro, com o editor ligado ao cadastro pelo nome (ou por uma key dele). */
  async function camposDoDia(publicada) {
    const lista = await editores();
    const porNome = new Map();
    for (const e of lista ?? []) for (const n of [e.nome, ...(e.keys ?? []).map((k) => k.key)]) if (limpo(n) && !porNome.has(nomeComparavel(n))) porNome.set(nomeComparavel(n), e.id);
    return registrosDoDia(publicada).map(({ item, editor, anotacao, ...r }) => {
      const id = editor ? porNome.get(nomeComparavel(editor)) : null;
      return { item, campos: { claquete: r.claquete, editor: id ? { id } : null, data: r.data, expediente_inicio: r.expediente_inicio, expediente_fim: r.expediente_fim, anotacao: anotacao ? true : null } };
    });
  }

  /** As linhas que um criar sem resposta deixou no dia, fora as que têm vínculo: { horas, ids }. */
  async function linhasSemResposta(dia, vinculadas) {
    const horas = q.semResposta.all(dia).map((l) => l.publicada_em);
    if (!horas.length) return { horas, ids: [] };
    const ids = await criadasEm(dia, horas).catch((e) => {
      console.warn(`[pauta-no-teable] ${dia}: não li as linhas de um criar sem resposta: ${e instanceof Error ? e.message : e}`);
      throw erroDoBanco(0);
    });
    return { horas, ids: (ids ?? []).filter((id) => !vinculadas.has(id)) };
  }

  /** Cria as linhas e guarda os vínculos. A publicação fica marcada antes do pedido (vale também se o PROMeiro cair no
      meio), e a marca sai quando o Teable responde. */
  async function criar(caminho, dia, publicada, lote) {
    const marcouAgora = q.marcarSemResposta.run(dia, publicada.em).changes > 0;
    const r = await pedir('POST', caminho, { fieldKeyType: 'name', typecast: true, records: lote.map((n) => ({ fields: n.fields })) }).catch((e) => {
      if (e?.recusa && marcouAgora) q.tirarSemResposta.run(dia, publicada.em);
      throw e;
    });
    const criados = r?.records ?? [];
    if (criados.length !== lote.length || criados.some((c) => !c?.id)) throw new Error('o banco de dados não devolveu as linhas criadas na pauta');
    const agora = new Date().toISOString();
    lote.forEach((n, j) => q.ligar.run(dia, n.item, criados[j].id, JSON.stringify(n.campos), agora));
    if (marcouAgora) q.tirarSemResposta.run(dia, publicada.em);
  }

  /** Deixa o dia no Teable igual à publicação (null: sem publicação, o dia sai). Lança no primeiro erro do Teable. */
  async function espelhar(dia, publicada) {
    const { tabela } = doTeable();
    if (!tabela) throw new Error('a tabela da pauta não foi achada, fale com o administrador');
    const caminho = `/table/${encodeURIComponent(tabela)}/record`;
    const agora = new Date().toISOString();
    const desejados = publicada ? await camposDoDia(publicada) : [];
    const vinculos = new Map(q.vinculos.all(dia).map((v) => [v.item, v]));
    // o que o dia tem e a publicação substitui, lido antes de gravar: depois, as linhas novas ficariam com os cards das
    // antigas, e as antigas pareceriam sem Produção
    const antes = q.dia.get(dia);
    const vinculadas = new Set([...vinculos.values()].map((v) => v.registro));
    const perdidas = await linhasSemResposta(dia, vinculadas);
    const saem = publicada ? await idsDoDia(dia, publicada, { nossos: new Set([...vinculadas, ...perdidas.ids]), jaGravado: !!antes?.em && !antes.erro, mostradas: new Set(q.mostradas.all(dia).map((m) => m.registro)) }).catch(() => null) : null;
    const novos = [];
    for (const { item, campos } of desejados) {
      const v = vinculos.get(item);
      if (v && v.campos === JSON.stringify(campos)) continue;
      // o alterado_em vai só na linha que mudou: a hora da publicação que a mudou
      const fields = { ...campos, alterado_em: publicada.em };
      if (v) {
        const r = await pedir('PATCH', `${caminho}/${encodeURIComponent(v.registro)}`, { fieldKeyType: 'name', typecast: true, record: { fields } });
        if (r) {
          q.ligar.run(dia, item, v.registro, JSON.stringify(campos), agora);
          continue;
        }
      }
      // o item novo, ou o registro que alguém apagou no Teable
      novos.push({ item, campos, fields });
    }
    for (let i = 0; i < novos.length; i += POR_POST) await criar(caminho, dia, publicada, novos.slice(i, i + POR_POST));
    // o que saiu da publicação
    const ficam = new Set(desejados.map((d) => d.item));
    for (const v of vinculos.values()) {
      if (ficam.has(v.item)) continue;
      await pedir('DELETE', `${caminho}/${encodeURIComponent(v.registro)}`);
      q.desligar.run(dia, v.item);
    }
    for (const id of perdidas.ids) await pedir('DELETE', `${caminho}/${encodeURIComponent(id)}`);
    for (const hora of perdidas.horas) q.tirarSemResposta.run(dia, hora);
    // o dia publicado é do PROMeiro: o que o n8n tinha gravado da planilha e a publicação substitui
    // sai; sem publicação, o dia deixa de ser dele, e só as linhas que ele gravou saem
    if (!publicada) return null;
    if (!saem) return 'não consegui ler o dia no banco de dados: as linhas que não são do PROMeiro ficaram lá';
    const nossos = new Set(q.vinculos.all(dia).map((v) => v.registro));
    for (const id of saem) if (!nossos.has(id)) await pedir('DELETE', `${caminho}/${encodeURIComponent(id)}`);
    q.esquecerMostradas.run(dia);
    return null;
  }

  const filas = new Map();
  /** Um dia por vez: a gravação espera a anterior do mesmo dia. */
  function naFila(dia, f) {
    const antes = filas.get(dia) ?? Promise.resolve();
    const agora = antes.then(f, f);
    filas.set(dia, agora);
    void agora.finally(() => filas.get(dia) === agora && filas.delete(dia)).catch(() => {});
    return agora;
  }

  /** O estado do dia no Teable, como a montagem mostra: a chave, quando foi gravado e o erro da última vez. */
  const estado = (dia) => {
    const d = q.dia.get(dia);
    return { ligada: viradaLigada(env()), gravadoEm: d?.em ?? null, erro: d?.erro ?? null };
  };

  return {
    ligada: () => viradaLigada(env()),
    /** Quem monta a pauta viu estas linhas do Teable ({ dia, id }): publicar o dia sem elas as tira de lá. */
    mostrou(linhas) {
      if (!linhas.length) return;
      db.exec('BEGIN');
      try {
        for (const { dia, id } of linhas) q.mostrar.run(dia, id);
        db.exec('COMMIT');
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
    },
    /** A tabela da pauta foi achada na base (sem ela, ligar a chave é recusado). */
    temTabela: () => !!doTeable().tabela,
    estado,
    /** Os dias do período que o PROMeiro gravou no Teable (os que valem por ele na Pauta), com a chave ligada. */
    gravados(primeiro, ultimo) {
      if (!viradaLigada(env())) return new Set();
      return new Set(q.dias.all(primeiro, ultimo).map((l) => l.dia));
    },
    /**
     * Grava o dia no Teable como a publicação que vale agora (depois de publicar ou desfazer). Com a chave desligada,
     * não faz nada. Nunca lança: o erro fica guardado no dia. @returns o estado do dia
     */
    gravar(dia) {
      if (!viradaLigada(env())) return Promise.resolve(estado(dia));
      return naFila(dia, async () => {
        const publicada = escala.publicadas(dia, dia)[0] ?? null;
        try {
          const aviso = await espelhar(dia, publicada);
          if (publicada) q.anotar.run(dia, new Date().toISOString(), aviso);
          else q.esquecer.run(dia);
          if (aviso) console.warn(`[pauta-no-teable] ${dia}: ${aviso}`);
          console.log(`[pauta-no-teable] ${publicada ? 'gravei' : 'tirei'} ${dia} no Teable`);
        } catch (e) {
          const erro = `Não gravei o dia: ${e instanceof Error ? e.message : e}.${e?.recusa ? '' : ' Publique de novo para tentar.'}`;
          q.anotar.run(dia, null, erro);
          console.warn(`[pauta-no-teable] ${dia}: ${erro}`);
        }
        return estado(dia);
      });
    },
  };
}
