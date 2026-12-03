/* Os conectores configurados nesta instância (#436, ADR 0013): o PROMeiro é a fonte, e o Trello e o Teable são
   opcionais. Sem um deles configurado, nenhuma tela fala dele nem avisa por falta dele; com ele, tudo fica como sempre.
   É pelas variáveis: o conector fora do ar continua configurado (e aí o aviso vale). Puro. */

const tem = (v) => !!String(v ?? '').trim();

/**
 * @param env as variáveis da instância (na demonstração, as de conector nem chegam)
 * @returns { trello, teable }: o Trello conta com a chave e o token; o Teable, com o endereço e o token (a API) ou com
 *   o Postgres dele
 */
export const conectoresDe = (env) => ({
  trello: tem(env?.TRELLO_KEY) && tem(env?.TRELLO_TOKEN),
  teable: (tem(env?.TEABLE_URL) && tem(env?.TEABLE_TOKEN)) || tem(env?.TEABLE_PG_URL),
});
