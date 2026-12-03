/* Os conectores desta instância, como o navegador lê (#436, ADR 0013): o Trello e o Teable são opcionais. Sem um
   deles configurado, nenhuma tela fala dele nem avisa por falta dele; com ele, os textos e os avisos são os de sempre.
   Quem diz é o servidor (`conectoresDe`, pelas variáveis). Puro. */

export interface Conectores {
  trello: boolean;
  teable: boolean;
}

export const TODOS_OS_CONECTORES: Conectores = Object.freeze({ trello: true, teable: true });
export const SEM_CONECTORES: Conectores = Object.freeze({ trello: false, teable: false });

/** O que o servidor disse. O servidor que não diz (o de antes do #436) vale como com todos: nada muda na tela. */
export function conectoresLidos(x: unknown): Conectores {
  const c = x && typeof x === 'object' ? (x as Partial<Record<keyof Conectores, unknown>>) : {};
  return { trello: c.trello !== false, teable: c.teable !== false };
}

/** Onde o roteiro está no passo Produzindo: "no Trello", com ele; sem ele, "na produção". */
export const ondeProduz = (trello: boolean) => (trello ? 'no Trello' : 'na produção');

/** A tela dos Filmes existe nesta instância (#436)? Com a prévia ligada (o n8n e a pasta) ou com o Teable, de onde a
    agenda e o banco de filmes são lidos. Sem os dois (a demonstração), ela não aparece, nem pelo endereço. */
export const haTelaDeFilmes = ({ previa, teable }: { previa: boolean; teable: boolean }) => previa || teable;
