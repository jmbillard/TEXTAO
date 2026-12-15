/* Os projetos recentes do Padeiro: a lista d'O PROJETISTA (GET /api/padeiro/projetos-recentes), do registro do projeto
   (a tabela `projetos`, #144) e das keys dos designers (KEY_designers: o login da máquina ou a sigla → o designer), os
   dois lidos no Postgres do Teable (só leitura). A regra (um item por `.aep`, os últimos 7 dias, o nome do designer) fica
   em src/modelo/projetosRecentes.ts. Sem a tabela `projetos`, `lerRegistros` devolve null; sem as keys, a lista sai só
   com o que o cadastro do PROMeiro sabe. Lança com o Postgres fora. */
import { abrirPg as abrirPgPadrao, nomesDoPg } from './pauta.mjs';
import { tabelaNoPg } from './tabelas-do-teable.mjs';
import { DIAS_DOS_RECENTES } from '../src/modelo/projetosRecentes.ts';

const NOME_SQL = /^[A-Za-z0-9_]+$/;
/** Quantas linhas a leitura traz, no máximo (a regra fica com um item por `.aep`). */
const LINHAS = 2000;

const texto = (v) => (v === null || v === undefined || typeof v === 'object' ? '' : String(v));
/** O link do Teable (o objeto, a lista ou o JSON em texto) → o primeiro { id, title }. */
function primeiroLink(v) {
  let x = v;
  if (typeof x === 'string') {
    try {
      x = JSON.parse(x);
    } catch {
      return null;
    }
  }
  if (Array.isArray(x)) x = x[0];
  return x && typeof x === 'object' && x.id ? { id: String(x.id), title: texto(x.title) } : null;
}

/**
 * @param env a configuração de agora (TEABLE_PG_URL, TEABLE_PG_ESQUEMA e as tabelas descobertas)
 * @returns { lerRegistros(agora) → linhas | null, lerKeys() → [{ key, designer: { id, title } }], parar }
 */
export function criarProjetosRecentes(env, { abrirPg = abrirPgPadrao } = {}) {
  const tabelaDe = (nome) => {
    const { esquema, tabela } = nomesDoPg(env, tabelaNoPg(env, nome));
    return env.TEABLE_PG_URL && NOME_SQL.test(esquema) && NOME_SQL.test(tabela) ? `"${esquema}"."${tabela}"` : '';
  };
  const projetos = tabelaDe('projetos');
  const keys = tabelaDe('KEY_designers');
  let banco = null;
  async function sql(t, params = []) {
    banco ??= await abrirPg(env.TEABLE_PG_URL);
    return (await banco.query(t, params)).rows;
  }
  return {
    async lerRegistros(agora = Date.now()) {
      if (!projetos) return null;
      const desde = new Date(agora - DIAS_DOS_RECENTES * 86_400_000).toISOString();
      const linhas = await sql(`SELECT "aep", "designer_login", "designer_sigla", "momento", "data" FROM ${projetos} WHERE "data" >= $1::timestamptz ORDER BY "data" DESC NULLS LAST LIMIT ${LINHAS}`, [desde]);
      return linhas.map((l) => ({ aep: texto(l.aep), designer_login: texto(l.designer_login), designer_sigla: texto(l.designer_sigla), momento: texto(l.momento), data: l.data instanceof Date ? l.data.toISOString() : texto(l.data) }));
    },
    async lerKeys() {
      if (!keys) return [];
      const linhas = await sql(`SELECT "key", "designer" FROM ${keys}`);
      return linhas.map((l) => ({ key: texto(l.key).trim(), designer: primeiroLink(l.designer) })).filter((l) => l.key && l.designer);
    },
    parar: () => banco?.end?.().catch(() => {}),
  };
}
