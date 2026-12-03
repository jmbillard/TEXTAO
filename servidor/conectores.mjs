/* Os conectores configurados nesta instância (#436, ADR 0013): o PROMeiro é a fonte, e o Trello e o Teable são
   opcionais. Sem um deles configurado, nenhuma tela fala dele nem avisa por falta dele; com ele, tudo fica como sempre.
   É pelas variáveis: o conector fora do ar continua configurado (e aí o aviso vale). #437: o mesmo para o n8n, o
   GitHub (o Andamento) e o Teams. Puro. */
import { faltaParaOAndamento } from './andamento.mjs';
import { ehDemonstracao } from './demonstracao.mjs';

const tem = (v) => !!String(v ?? '').trim();

/**
 * @param env as variáveis da instância (na demonstração, as de conector nem chegam)
 * @returns { trello, teable, n8n, github, teams }: o Trello conta com a chave e o token; o Teable, com o endereço e o
 *   token (a API) ou com o Postgres dele; o n8n, com o endereço da leitura dos filmes ou com o token da foto da
 *   planilha (o que ele chama e o que o deixa chamar); o GitHub, com o que o Andamento precisa para ler. O Teams não
 *   tem variável (os endereços ficam na Configuração › Teams, #388, e é lá que se liga): só fica sem ele a instância
 *   que ignora os conectores, a demonstração
 */
export const conectoresDe = (env) => ({
  trello: tem(env?.TRELLO_KEY) && tem(env?.TRELLO_TOKEN),
  teable: (tem(env?.TEABLE_URL) && tem(env?.TEABLE_TOKEN)) || tem(env?.TEABLE_PG_URL),
  n8n: tem(env?.N8N_FILMES_LER) || tem(env?.EDICAO_FOTO_TOKEN),
  github: faltaParaOAndamento(env ?? {}).length === 0,
  teams: !ehDemonstracao(env),
});
