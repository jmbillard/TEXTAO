/* Um Teable de mentira para a descoberta das tabelas (#76): as bases, as tabelas da base (com o nome no Postgres) e os
   campos de cada uma (por padrão, todas as colunas que o PROMeiro usa, do mapa src/modelo/tabelasDoTeable.ts). Os ids
   e nomes são inventados. Serve aos testes do Vitest e aos e2e (import dinâmico). Com `opcoes.registros`, as tabelas
   dadas também têm linhas, que se leem, criam e mudam pela API (a tabela designers da seção Pessoas, #77), e que o
   Postgres de mentira (`.consultar`, ou `.abrirPg` para o criarApp) devolve inteiras (a carga das Produções, #86).
   Apagar um registro (DELETE) também vale, para a pauta que o PROMeiro grava depois da virada (#134). Cada registro
   pode ter a hora da última mudança (`lastModifiedTime`): a API devolve, o PATCH renova (com a hora de agora) e o
   Postgres de mentira mostra como "__last_modified_time" (a conferência da correção de grafia, #115). O PATCH de
   vários registros de uma vez (`records`) também vale, e `estado.falhar(metodo, caminho, corpo)` faz um pedido
   responder 500 (juntar atrações, #117: a falha no meio). A subida de um anexo (`uploadAttachment`, o pôster do filme,
   #216) põe o arquivo no fim do campo, com um token novo. Com `opcoes.unicos`, criar ou mudar um registro com o valor
   de outro no campo único responde 400, como o Teable. */
import { TABELAS_DO_TEABLE } from '../../src/modelo/tabelasDoTeable.ts';

/** O endereço e o token do Teable falso (vão no env do teste). */
export const TEABLE_FALSO = { TEABLE_URL: 'http://teable-falso', TEABLE_TOKEN: 'token-falso' };

const resposta = (status, dados) => ({ ok: status < 400, status, json: async () => dados, text: async () => JSON.stringify(dados) });

/**
 * @param nomes { [tabela do PROMeiro]: nome no Postgres } (as tabelas que existem na base)
 * @param opcoes.base o id da base (o esquema); opcoes.nomeDaBase; opcoes.bases as outras bases ({ [id]: { nome, nomes } });
 *   opcoes.faltando { [tabela]: [colunas que não existem] }; opcoes.ids { [tabela]: id na API } (padrão tblFalso_<tabela>);
 *   opcoes.url o endereço (padrão o de TEABLE_FALSO); opcoes.outro o fetch para o que não é do Teable;
 *   opcoes.registros { [tabela]: [{ id, fields, lastModifiedTime? }] } as linhas (o array é o mesmo: o teste vê o que foi
 *   gravado); opcoes.esquemas { [tabela]: esquema } o esquema do dbTableName, quando não é o da base (uma tabela que
 *   não é da base do PROMeiro); opcoes.campos { [tabela]: [{ name, type, ligaA? }] } os campos a mais da tabela (o link
 *   dos designers na produção da arte, #176: `ligaA` é a tabela a que o link liga, pelo nome do PROMeiro; `isComputed`, o
 *   campo calculado); opcoes.formulas { [tabela]: { [coluna]: expressão com os campos pelo nome } } as colunas que são
 *   fórmulas (#432: a cópia não grava nelas); opcoes.unicos { [tabela]: [campos únicos] }
 * @returns fetch, com `.estado` (`fora = true` derruba o Teable; `pedidos` guarda o que foi pedido; `falhar`, quando
 *   dado, responde 500 ao pedido em que devolve true, ou o status que devolver; `perderResposta(metodo, caminho)`, quando
 *   dado e devolve true, faz o pedido valer e a resposta não chegar), `.consultar` e
 *   `.abrirPg` (o Postgres do Teable: o SELECT de uma tabela da base devolve as linhas dela, com o "__id", sem olhar o
 *   WHERE, a não ser o "alterado desde" da releitura nas linhas com `lastModifiedTime`; `estado.consultas` guarda o SQL e `estado.parametros`, os parâmetros de cada uma)
 */
export function teableFalso(nomes, opcoes = {}) {
  const bases = { [opcoes.base ?? 'bseFalso']: { nome: opcoes.nomeDaBase ?? 'Base falsa', nomes, faltando: opcoes.faltando ?? {}, ids: opcoes.ids ?? {} }, ...(opcoes.bases ?? {}) };
  const estado = { fora: false, pedidos: [], consultas: [], parametros: [], falhar: null, perderResposta: null };
  // os ids dos registros criados, sem repetir (mesmo com vários no mesmo POST, ou depois de apagar)
  let criados = 0;
  const idDe = (b, nome) => bases[b].ids?.[nome] ?? `tblFalso_${b}_${nome}`;
  const responder = async (endereco, init = {}) => {
    const url = new URL(endereco);
    if (url.origin !== new URL(opcoes.url ?? TEABLE_FALSO.TEABLE_URL).origin) {
      if (opcoes.outro) return opcoes.outro(endereco, init);
      throw new Error(`pedido inesperado: ${url.href}`);
    }
    const metodo = init.method ?? 'GET';
    estado.pedidos.push(`${metodo} ${url.pathname}`);
    if (estado.fora) throw new Error('fetch failed (Teable fora do ar)');
    const falha = estado.falhar?.(metodo, url.pathname, typeof init.body === 'string' ? JSON.parse(init.body) : null);
    if (falha) return resposta(typeof falha === 'number' ? falha : 500, { message: 'falha de mentira' });
    // a subida de um anexo (o pôster do filme, #216): o arquivo do FormData entra no fim do campo, com um token novo
    const doAnexo = /^\/api\/table\/([^/]+)\/record\/([^/]+)\/([^/]+)\/uploadAttachment$/.exec(url.pathname);
    if (doAnexo && metodo === 'POST') {
      const id = decodeURIComponent(doAnexo[1]);
      const nome = Object.entries(bases).flatMap(([b, base]) => Object.keys(base.nomes).filter((n) => idDe(b, n) === id))[0];
      const linha = nome && opcoes.registros?.[nome]?.find((l) => l.id === decodeURIComponent(doAnexo[2]));
      if (!linha) return resposta(404, { message: 'registro não encontrado' });
      const t = TABELAS_DO_TEABLE.find((x) => x.nome === nome);
      const colunas = [...new Set([...(t?.api ?? []), ...(t?.pg ?? [])])];
      const campo = colunas[Number(/^fld(\d+)$/.exec(doAnexo[3])?.[1] ?? -1)] ?? doAnexo[3];
      const arquivo = init.body?.get?.('file');
      const anexo = { name: arquivo?.name ?? 'arquivo', token: `tokFalso${++criados}`, mimetype: arquivo?.type ?? '', size: arquivo?.size ?? 0 };
      linha.fields[campo] = [...(Array.isArray(linha.fields[campo]) ? linha.fields[campo] : []), anexo];
      return resposta(200, structuredClone(linha));
    }
    const deRegistros = /^\/api\/table\/([^/]+)\/record(?:\/([^/]+))?$/.exec(url.pathname);
    if (deRegistros) {
      const id = decodeURIComponent(deRegistros[1]);
      const nome = Object.entries(bases).flatMap(([b, base]) => Object.keys(base.nomes).filter((n) => idDe(b, n) === id))[0];
      const linhas = nome && opcoes.registros?.[nome];
      if (!linhas) return resposta(404, { message: 'tabela sem registros no Teable falso' });
      if (metodo === 'GET' && deRegistros[2]) {
        const linha = linhas.find((l) => l.id === decodeURIComponent(deRegistros[2]));
        return linha ? resposta(200, structuredClone(linha)) : resposta(404, { message: 'registro não encontrado' });
      }
      if (metodo === 'GET' && !deRegistros[2]) {
        const pular = Number(url.searchParams.get('skip') ?? 0);
        const tomar = Number(url.searchParams.get('take') ?? 100);
        return resposta(200, { records: linhas.slice(pular, pular + tomar) });
      }
      if (metodo === 'DELETE' && deRegistros[2]) {
        const i = linhas.findIndex((l) => l.id === decodeURIComponent(deRegistros[2]));
        if (i < 0) return resposta(404, { message: 'registro não encontrado' });
        linhas.splice(i, 1);
        return resposta(200, {});
      }
      const corpo = JSON.parse(String(init.body ?? '{}'));
      /** O campo único com um valor que outro registro já tem (undefined sem repetição). */
      const repetido = (fields, menos = null) => opcoes.unicos?.[nome]?.find((c) => fields?.[c] != null && linhas.some((l) => l.id !== menos && l.fields[c] === fields[c]));
      const recusa = (campo) => resposta(400, { message: `Field ${campo} must have a unique value`, status: 400, code: 'validation_error' });
      if (metodo === 'POST' && !deRegistros[2]) {
        const campo = (corpo.records ?? []).map((r) => repetido(r.fields)).find(Boolean);
        if (campo) return recusa(campo);
        const novos = (corpo.records ?? []).map((r) => ({ id: `recFalso${++criados}`, fields: { ...r.fields } }));
        linhas.push(...novos);
        return resposta(200, { records: novos });
      }
      if (metodo === 'PATCH' && !deRegistros[2]) {
        // tudo ou nada, como o Teable
        const mudados = (corpo.records ?? []).map((r) => [linhas.find((l) => l.id === r.id), r.fields ?? {}]);
        if (mudados.some(([l]) => !l)) return resposta(404, { message: 'registro não encontrado' });
        for (const [l, f] of mudados) Object.assign(l.fields, f);
        return resposta(200, mudados.map(([l]) => l));
      }
      if (metodo === 'PATCH' && deRegistros[2]) {
        const linha = linhas.find((l) => l.id === decodeURIComponent(deRegistros[2]));
        if (!linha) return resposta(404, { message: 'registro não encontrado' });
        const campo = repetido(corpo.record?.fields, linha.id);
        if (campo) return recusa(campo);
        Object.assign(linha.fields, corpo.record?.fields ?? {});
        // a hora de agora, sempre depois da anterior (dois PATCH no mesmo milissegundo ainda mudam a hora)
        if ('lastModifiedTime' in linha) linha.lastModifiedTime = new Date(Math.max(Date.now(), Date.parse(linha.lastModifiedTime ?? '') + 1 || 0)).toISOString();
        return resposta(200, linha);
      }
    }
    if (metodo !== 'GET') throw new Error(`a descoberta só lê: ${metodo} ${url.pathname}`);
    if (url.pathname === '/api/base/access/all') return resposta(200, Object.entries(bases).map(([id, b]) => ({ id, name: b.nome })));
    let m = /^\/api\/base\/([^/]+)\/table$/.exec(url.pathname);
    if (m) {
      const b = bases[decodeURIComponent(m[1])];
      if (!b) return resposta(404, { message: 'not found' });
      return resposta(200, Object.entries(b.nomes).map(([nome, pg]) => ({ id: idDe(m[1], nome), name: nome, dbTableName: `${opcoes.esquemas?.[nome] ?? m[1]}.${pg}` })));
    }
    m = /^\/api\/base\/([^/]+)$/.exec(url.pathname);
    if (m) return bases[m[1]] ? resposta(200, { id: m[1], name: bases[m[1]].nome }) : resposta(404, {});
    m = /^\/api\/table\/([^/]+)\/field$/.exec(url.pathname);
    if (m) {
      const id = decodeURIComponent(m[1]);
      for (const [b, base] of Object.entries(bases))
        for (const nome of Object.keys(base.nomes)) {
          if (idDe(b, nome) !== id) continue;
          const t = TABELAS_DO_TEABLE.find((x) => x.nome === nome);
          const faltam = base.faltando?.[nome] ?? [];
          const colunas = [...new Set([...(t?.api ?? []), ...(t?.pg ?? [])])].filter((c) => !faltam.includes(c));
          const aMais = (opcoes.campos?.[nome] ?? []).map((c, i) => ({ id: `fldMais${i}`, name: c.name, dbFieldName: c.dbFieldName ?? c.name, type: c.type, ...(c.isComputed ? { isComputed: true } : {}), ...(c.ligaA ? { options: { foreignTableId: idDe(b, c.ligaA) } } : {}) }));
          // as fórmulas (#432): a coluna vira calculada, com a expressão citando os campos pelo id ({projeto} → {fld5})
          const formulas = opcoes.formulas?.[nome] ?? {};
          const idDaColuna = (n) => `fld${colunas.indexOf(n)}`;
          const comoCampo = (c, i) =>
            c in formulas
              ? { id: `fld${i}`, name: c, dbFieldName: c, type: 'formula', isComputed: true, options: { expression: formulas[c].replace(/\{(\w+)\}/g, (_, n) => `{${idDaColuna(n)}}`) } }
              : { id: `fld${i}`, name: c, dbFieldName: c, type: c === 'poster' ? 'attachment' : 'singleLineText' };
          return resposta(200, [...colunas.map(comoCampo), ...aMais]);
        }
      return resposta(404, {});
    }
    if (opcoes.outro) return opcoes.outro(endereco, init);
    return resposta(404, { message: `rota falsa sem resposta: ${url.pathname}` });
  };
  const buscar = async (endereco, init = {}) => {
    const r = await responder(endereco, init);
    if (estado.perderResposta?.(init.method ?? 'GET', new URL(endereco).pathname)) throw new Error('fetch failed (a resposta se perdeu)');
    return r;
  };
  buscar.estado = estado;
  buscar.consultar = async (sql, params = []) => {
    estado.consultas.push(sql);
    estado.parametros.push(params);
    if (estado.fora) throw new Error('connect ECONNREFUSED (Teable fora do ar)');
    const m = /FROM\s+"([^"]+)"\."([^"]+)"/i.exec(sql);
    const base = m && bases[m[1]];
    const nome = base && Object.keys(base.nomes).find((n) => base.nomes[n] === m[2]);
    // a linha inteira (to_jsonb(p) AS "inteira"), quando o SQL pede
    const inteira = /AS\s+"inteira"/i.test(sql);
    // a hora da última mudança, quando o registro tem (a correção de grafia confere, #115)
    const hora = (r) => ('lastModifiedTime' in r ? { __last_modified_time: r.lastModifiedTime ? new Date(r.lastModifiedTime) : null } : {});
    // o id com o nome que o SQL dá ("__id" AS id, como o acervo lê)
    const comoId = /"__id"\s+AS\s+id\b/i.test(sql);
    // o "alterado desde" da releitura ("__last_modified_time" >= $1): a linha com a hora de uma mudança mais velha fica de
    // fora, como no Teable. Sem isso, cada releitura (a cada minuto de relógio) trazia todas as linhas de novo e desfazia
    // o que o teste mudou, mais vezes quanto mais lenta a máquina (#183). A linha sem a hora continua vindo sempre
    const desde = /"__last_modified_time"\s*>=\s*\$1/i.test(sql) && params[0] ? Date.parse(params[0]) : null;
    const mudouDesde = (r) => desde === null || !r.lastModifiedTime || Date.parse(r.lastModifiedTime) >= desde;
    // o período da pauta (t."data" >= $1 AND t."data" < $2, #637): a linha de fora do período não vem, e a sem data
    // também não, como no Postgres. O dia sem hora ("2026-12-08") vale a meia-noite de São Paulo
    const comPeriodo = /"data"\s*>=\s*\$1::timestamptz\s+AND\s+t\."data"\s*<\s*\$2::timestamptz/i.test(sql);
    const instanteDaData = (v) => Date.parse(/^\d{4}-\d{2}-\d{2}$/.test(String(v)) ? `${v}T00:00:00-03:00` : String(v));
    const noPeriodo = (r) => !comPeriodo || (instanteDaData(r.fields?.data) >= Date.parse(params[0]) && instanteDaData(r.fields?.data) < Date.parse(params[1]));
    return (opcoes.registros?.[nome] ?? [])
      .filter(mudouDesde)
      .filter(noPeriodo)
      .map((r) => ({ __id: r.id, ...(comoId ? { id: r.id } : {}), ...hora(r), ...r.fields, ...(inteira ? { inteira: { __id: r.id, ...r.fields } } : {}) }));
  };
  buscar.abrirPg = async () => ({ query: async (sql, params) => ({ rows: await buscar.consultar(sql, params) }), end: async () => {} });
  return buscar;
}
