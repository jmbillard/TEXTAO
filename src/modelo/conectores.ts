/* Os conectores desta instância, como o navegador lê (#436, ADR 0013): o Trello e o Teable são opcionais. Sem um
   deles configurado, nenhuma tela fala dele nem avisa por falta dele; com ele, os textos e os avisos são os de sempre.
   #437: o mesmo para o n8n, o GitHub (o Andamento) e o Teams. Quem diz é o servidor (`conectoresDe`, pelas
   variáveis). Puro. */

export interface Conectores {
  trello: boolean;
  teable: boolean;
  n8n: boolean;
  github: boolean;
  teams: boolean;
}

const NOMES = ['trello', 'teable', 'n8n', 'github', 'teams'] as const;
const todos = (tem: boolean): Conectores => Object.freeze(Object.fromEntries(NOMES.map((n) => [n, tem])) as unknown as Conectores);
export const TODOS_OS_CONECTORES: Conectores = todos(true);
export const SEM_CONECTORES: Conectores = todos(false);

/** O que o servidor disse. O que ele não diz (o servidor de antes do #436, ou do #437 para os três novos) vale como
    configurado: nada muda na tela. */
export function conectoresLidos(x: unknown): Conectores {
  const c = x && typeof x === 'object' ? (x as Partial<Record<keyof Conectores, unknown>>) : {};
  return Object.fromEntries(NOMES.map((n) => [n, c[n] !== false])) as unknown as Conectores;
}

/** Onde o roteiro está no passo Produzindo: "no Trello", com ele; sem ele, "na produção". */
export const ondeProduz = (trello: boolean) => (trello ? 'no Trello' : 'na produção');

/** A tela dos Filmes existe nesta instância (#436)? Com a prévia ligada (o n8n e a pasta) ou com o Teable, de onde a
    agenda e o banco de filmes são lidos. Sem os dois (a demonstração), ela não aparece, nem pelo endereço. */
export const haTelaDeFilmes = ({ previa, teable }: { previa: boolean; teable: boolean }) => previa || teable;
