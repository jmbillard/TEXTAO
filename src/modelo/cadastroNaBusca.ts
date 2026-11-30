import { atracaoParecida } from './correcaoDeGrafia';
import { semAcento } from './vocabularios';

/**
 * O "Cadastrar «nome»" do seletor de atração (#281): o nome da busca, quando nenhuma atração tem esse nome (sem caixa
 * nem acento), e a cadastrada de grafia parecida (#118), que a lista mostra antes de cadastrar outra. null quando a
 * busca está vazia ou o nome já existe.
 */
export function cadastroDaBusca(busca: string, atracoes: readonly string[]): { nome: string; parecida: string | null } | null {
  const nome = busca.replace(/\s+/g, ' ').trim();
  if (!nome) return null;
  const chave = semAcento(nome).toLowerCase();
  if (atracoes.some((a) => semAcento(a.replace(/\s+/g, ' ').trim()).toLowerCase() === chave)) return null;
  return { nome, parecida: atracaoParecida(nome, atracoes.map((a) => ({ id: a, nome: a })))?.ficha.nome ?? null };
}
