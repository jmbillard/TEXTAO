/* O "ver como" do Administrador (#276, a spec #268, história 28; o app inteiro desde o #404): o seletor ao lado do logo
   troca todas as telas para a visão de outro papel, sem trocar o perfil. Só a visão muda: com o "ver como", as permissões que valem são as que o
   Administrador tem e o papel visto também tem (nunca uma a mais), no servidor (que confere a cada pedido) e no
   navegador; sem ele, as de sempre. As regras sem rede, as mesmas nos dois. Só sintaxe que o Node apaga. */
import { ADMIN, CONVIDADO, PAPEIS_INICIAIS, TODAS, permissoesDoConvidado, permissoesDoPapel, type Papel, type Permissao } from './papeis.ts';

/** Um papel que o Administrador pode ver: o id, o nome e tudo o que ele pode (com a herança). */
export interface PapelParaVer {
  id: string;
  nome: string;
  permissoes: Permissao[];
}

/** O cabeçalho do pedido que leva o papel visto. */
export const CABECALHO_DO_VER_COMO = 'x-ver-como';
/** O parâmetro da URL do tempo real que leva o papel visto (#404): o WebSocket do navegador não envia cabeçalhos. */
export const PARAMETRO_DO_VER_COMO = 'ver-como';

/** A ordem do seletor: os papéis do dia a dia, as coordenações, os criados depois e o Convidado no fim. */
const ORDEM = ['designer', 'editor', 'redator', 'produtor', 'produtor-edicao'];

/**
 * Os papéis que o Administrador vê no seletor (fora ele mesmo): os iniciais e os criados depois, cada um com tudo o que
 * pode; o Convidado, como o Convidado com o OK (só vê; o sem OK fica na tela de espera e não tem Hoje).
 */
export function papeisParaVer(papeis: readonly Papel[] = PAPEIS_INICIAIS): PapelParaVer[] {
  const posicao = (id: string) => (id === CONVIDADO ? ORDEM.length + 1 : ORDEM.includes(id) ? ORDEM.indexOf(id) : ORDEM.length);
  return papeis
    .filter((p) => p.id !== ADMIN)
    .map((p, i) => ({ p, i }))
    .sort((a, b) => posicao(a.p.id) - posicao(b.p.id) || a.i - b.i)
    .map(({ p }) => ({ id: p.id, nome: p.nome, permissoes: p.id === CONVIDADO ? permissoesDoConvidado(true) : permissoesDoPapel(p.id, papeis) }));
}

/** As permissões que valem no "ver como": as que a pessoa tem e o papel visto também tem, na ordem da lista. */
export const permissoesVistas = (minhas: readonly string[], dele: readonly string[]): Permissao[] => TODAS.filter((p) => minhas.includes(p) && dele.includes(p));

/**
 * O "ver como" pedido (o valor do cabeçalho) de quem pede: o papel visto, ou o motivo da recusa. Só o Administrador
 * (pelo papel, não pela permissão) vê como outro papel; o papel tem de existir.
 */
export function papelVisto(quem: { papel?: { id: string } | null } | null | undefined, pedido: string, papeis: readonly PapelParaVer[]): { papel: PapelParaVer } | { status: number; erro: string } {
  if (quem?.papel?.id !== ADMIN) return { status: 403, erro: 'Só o Administrador vê o PROMeiro como outro papel.' };
  const id = pedido.trim().toLowerCase();
  const papel = papeis.find((p) => p.id === id);
  return papel ? { papel } : { status: 400, erro: 'Esse papel não existe mais.' };
}
