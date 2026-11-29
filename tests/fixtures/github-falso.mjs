/* Um GitHub de mentira para o painel da meta (#92, #242): a API REST da lista de issues (abertas e fechadas, com os
   rótulos e o corpo), só leitura. Repositório, números, títulos e corpos inventados. Serve aos testes do Vitest e aos
   e2e (import dinâmico). */

/** O repositório e o token falsos (vão no env do teste). */
export const GITHUB_FALSO = { GITHUB_REPO: 'exemplo/pomar', GITHUB_TOKEN: 'token-falso-do-github' };

const resposta = (status, dados) => ({ ok: status < 400, status, json: async () => dados, text: async () => JSON.stringify(dados) });

/** Há quantos dias, a partir de agora (o "fechados na semana" conta da hora do teste). */
const ha = (dias) => new Date(Date.now() - dias * 86_400_000).toISOString();

const CORPO_DA_ETAPA_1 = [
  '## Etapa 1 · Colheita',
  '',
  'A meta da etapa: toda fruta do pomar aparece na cesta.',
  '',
  '## Critérios de saída',
  '',
  '- [x] 1. **Cesta:** toda fruta colhida vai para a cesta.',
  '- [ ] 2. **Celeiro:** a cesta chega ao celeiro sem perder nada.',
  '- [ ] 3. **Balança:** tudo é pesado antes de sair.',
].join('\n');

/**
 * As issues do pomar: a issue da etapa 1 (a 243, como no código) com três critérios, um marcado; tickets da etapa 1
 * que apoiam os critérios (em andamento, abertos e fechados), um da etapa 2, os que esperam o usuário, um sem etapa,
 * um fechado na semana e um antigo, e um PR (que nunca entra).
 * @returns { issues: Map<numero, issue> }
 */
export function pomar(repo = GITHUB_FALSO.GITHUB_REPO) {
  const issue = (number, title, rotulos = [], extra = {}) => ({
    number,
    title,
    state: 'open',
    html_url: `https://github.com/${repo}/issues/${number}`,
    closed_at: null,
    labels: rotulos.map((name) => ({ name })),
    body: '',
    ...extra,
  });
  const fechada = (dias) => ({ state: 'closed', closed_at: ha(dias) });
  const lista = [
    issue(243, 'Etapa 1 · Colheita: critérios de saída', ['etapa:espelho', 'pronto-para-humano'], { body: CORPO_DA_ETAPA_1 }),
    issue(301, 'Cesta: a alça nova', ['etapa:espelho', 'em-andamento', 'pronto-para-agente'], { body: 'A alça.\n\nApoia o critério 1.' }),
    issue(302, 'Celeiro: a porta de correr', ['etapa:espelho', 'pronto-para-agente'], { body: 'apoia o critério 2' }),
    issue(303, 'Celeiro: o trinco e a balança', ['etapa:espelho', 'em-andamento', 'pronto-para-agente'], { body: 'apoia os critérios 2 e 3' }),
    issue(304, 'Balança: o prato de inox', ['etapa:espelho'], { ...fechada(2), body: 'apoia o critério 3' }),
    issue(305, 'Celeiro: a tranca velha', ['etapa:espelho'], { ...fechada(20), body: 'apoia o critério 2' }),
    issue(306, 'Horta: o canteiro alto', ['etapa:manda', 'precisa-info'], { body: 'apoia o critério 1' }),
    issue(307, 'Pomar: a dúvida das mudas', ['precisa-triagem']),
    issue(308, 'Pomar: a cerca do fundo', []),
    issue(309, 'Pomar: o regador furado', ['bug'], fechada(1)),
    issue(310, 'Pomar: o PR da cesta', ['etapa:espelho'], { pull_request: { url: 'x' } }),
    issue(311, 'Cesta: prove a fruta', ['etapa:espelho', 'pronto-para-humano'], { body: 'apoia o critério 1' }),
  ];
  return { issues: new Map(lista.map((i) => [i.number, i])) };
}

/**
 * @param dados o que o GitHub tem (de `pomar()`); opcoes.repo; opcoes.token o token que ele aceita
 * @returns fetch, com `.estado` (`fora = true` derruba o GitHub; `pedidos` guarda os endereços pedidos)
 */
export function githubFalso(dados = pomar(), opcoes = {}) {
  const repo = opcoes.repo ?? GITHUB_FALSO.GITHUB_REPO;
  const token = opcoes.token ?? GITHUB_FALSO.GITHUB_TOKEN;
  const estado = { fora: false, pedidos: [] };
  const buscar = async (endereco, init = {}) => {
    const url = new URL(endereco);
    if (url.origin !== 'https://api.github.com') throw new Error(`pedido inesperado: ${url.href}`);
    if ((init.method ?? 'GET') !== 'GET') throw new Error(`o Andamento só lê do GitHub: ${init.method} ${url.href}`);
    estado.pedidos.push(url.pathname + url.search);
    if (estado.fora) return resposta(503, { message: 'Service Unavailable' });
    const cabecalhos = new Headers(init.headers ?? {});
    if (cabecalhos.get('authorization') !== `Bearer ${token}`) return resposta(401, { message: 'Bad credentials' });
    const base = `/repos/${repo}`;
    if (!url.pathname.startsWith(base)) return resposta(404, { message: 'Not Found' });
    const rota = url.pathname.slice(base.length);
    if (rota === '/issues') {
      const situacao = url.searchParams.get('state') ?? 'open';
      const porPagina = Number(url.searchParams.get('per_page') ?? 30);
      const pagina = Number(url.searchParams.get('page') ?? 1);
      const todas = [...dados.issues.values()].filter((i) => situacao === 'all' || i.state === situacao).sort((a, b) => b.number - a.number);
      return resposta(200, todas.slice((pagina - 1) * porPagina, pagina * porPagina));
    }
    return resposta(404, { message: 'Not Found' });
  };
  buscar.estado = estado;
  return buscar;
}
