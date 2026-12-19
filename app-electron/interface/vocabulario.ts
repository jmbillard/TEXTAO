/* As atrações e os redatores do cadastro, do servidor (/api/vocabulario), para a etapa da claquete. As listas são as
   mesmas (mudam no lugar) e ficam cheias antes da etapa abrir (`carregarVocabulario`). Os redatores ficam vazios: no
   app, o redator do roteiro novo é quem entrou (o servidor decide), e a linha não troca o redator. */
export const ATRACOES: { nome: string; chaves: string[] }[] = [];
export const REDATORES: string[] = [];

let carregado: Promise<void> | null = null;
export function carregarVocabulario(): Promise<void> {
  carregado ??= fetch('/api/vocabulario', { credentials: 'same-origin' })
    .then((r) => (r.ok ? r.json() : { programas: [] }))
    .then((v: { programas?: { nome: string; chaves?: string[] }[] }) => {
      ATRACOES.splice(0, ATRACOES.length, ...(v.programas ?? []).map((p) => ({ nome: p.nome, chaves: p.chaves ?? [] })));
    })
    .catch(() => {
      carregado = null;
    });
  return carregado;
}
