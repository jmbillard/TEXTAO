/* O espelho dos caminhos dos filmes no Teable (#315): o Projeto e o Output que o PROMeiro grava na tabela dos filmes
   (#312, servidor/pastas-dos-filmes.mjs) vão também para dois campos de TEXTO da tabela filmes do Teable, que o
   usuário cria à mão. Os campos são ligados pelo nome na Configuração › Filmes e passam pela conferência: o campo
   existe na tabela filmes e é de texto (os de projeto e output de hoje são fórmulas, que não aceitam escrita). Sem os
   campos ligados (ou com a conferência falhando), nada é espelhado e nada quebra. O que o PROMeiro grava vale; o
   Teable é espelho. As regras sem rede, compartilhadas com o navegador. */
import { nomeComparavel } from './ligarPeloNome.ts';

export type CampoDoEspelho = 'projeto' | 'saida';

/** Os dois campos do espelho: a variável da Configuração que guarda o nome e o nome sugerido para criar no Teable. */
export const CAMPOS_DO_ESPELHO: readonly { id: CampoDoEspelho; variavel: string; rotulo: string; sugerido: string }[] = [
  { id: 'projeto', variavel: 'TEABLE_FILMES_CAMPO_PROJETO', rotulo: 'Projeto', sugerido: 'projeto_promeiro' },
  { id: 'saida', variavel: 'TEABLE_FILMES_CAMPO_SAIDA', rotulo: 'Output', sugerido: 'saida_promeiro' },
];

/** Os tipos de campo do Teable que aceitam o caminho como texto: o texto de uma linha e o texto longo. */
export const TIPOS_DE_TEXTO: readonly string[] = ['singleLineText', 'longText'];

/** Um campo da tabela filmes como a descoberta guarda (o nome e o tipo da API do Teable). */
export interface CampoDosFilmes {
  nome: string;
  tipo: string;
}

/** O que impede o campo de espelhar: não existe na tabela, não é de texto, é o mesmo do outro, ou não li os campos. */
export type ProblemaDoEspelho = 'naoExiste' | 'naoETexto' | 'repetido' | 'semCampos';

/** A ligação de um campo do espelho: o nome salvo, o campo achado no Teable (o nome dele lá) e o problema. */
export interface LigacaoDoEspelho {
  id: CampoDoEspelho;
  /** o nome salvo na Configuração ('' sem ligação) */
  nome: string;
  /** o nome do campo no Teable, quando a conferência passa ('' senão) */
  campo: string;
  problema?: ProblemaDoEspelho;
  /** o tipo do campo achado, quando não é de texto */
  tipo?: string;
}

const limpo = (v: unknown) => String(v ?? '').trim();

/**
 * Confere os dois nomes contra os campos da tabela filmes: cada um existe (pelo nome, sem caixa nem acento) e é de
 * texto, e os dois não são o mesmo campo.
 * @param campos os campos da tabela filmes; null quando não foram lidos (o Teable fora na primeira vez, sem a tabela)
 */
export function ligarOEspelho(nomes: Partial<Record<CampoDoEspelho, string>>, campos: readonly CampoDosFilmes[] | null): Record<CampoDoEspelho, LigacaoDoEspelho> {
  const um = (id: CampoDoEspelho): LigacaoDoEspelho => {
    const nome = limpo(nomes[id]);
    if (!nome) return { id, nome: '', campo: '' };
    if (!campos) return { id, nome, campo: '', problema: 'semCampos' };
    const achado = campos.find((c) => c.nome === nome) ?? campos.find((c) => nomeComparavel(c.nome) === nomeComparavel(nome));
    if (!achado) return { id, nome, campo: '', problema: 'naoExiste' };
    if (!TIPOS_DE_TEXTO.includes(achado.tipo)) return { id, nome, campo: '', problema: 'naoETexto', tipo: achado.tipo };
    return { id, nome, campo: achado.nome };
  };
  const projeto = um('projeto');
  const saida = um('saida');
  if (projeto.campo && projeto.campo === saida.campo) return { projeto, saida: { ...saida, campo: '', problema: 'repetido' } };
  return { projeto, saida };
}

/** Os nomes salvos na Configuração (as duas variáveis). */
export const nomesDoEspelho = (valores: Record<string, unknown>): Record<CampoDoEspelho, string> =>
  Object.fromEntries(CAMPOS_DO_ESPELHO.map((c) => [c.id, limpo(valores[c.variavel])])) as Record<CampoDoEspelho, string>;

/** Os campos do Teable que recebem o espelho ('' no que não está ligado ou não passou na conferência). */
export const camposQueEspelham = (l: Record<CampoDoEspelho, LigacaoDoEspelho>): Record<CampoDoEspelho, string> => ({ projeto: l.projeto.campo, saida: l.saida.campo });

/** O nome legível do tipo de campo do Teable, para o problema "não é texto". */
const TIPOS: Record<string, string> = {
  formula: 'fórmula',
  number: 'número',
  date: 'data',
  attachment: 'anexo',
  link: 'vínculo',
  singleSelect: 'seleção',
  multipleSelect: 'seleção múltipla',
  checkbox: 'caixa de marcar',
  rollup: 'resumo',
  lookup: 'consulta',
};

/** O que a tela diz do campo com problema (sem o nome do campo, que a linha já mostra). */
export function textoDoProblemaDoEspelho(l: LigacaoDoEspelho): string {
  if (l.problema === 'naoExiste') return 'não existe na tabela filmes do Teable';
  if (l.problema === 'naoETexto') return `não é de texto (é ${TIPOS[l.tipo ?? ''] ?? l.tipo ?? 'outro tipo'})`;
  if (l.problema === 'repetido') return 'é o mesmo campo do Projeto';
  if (l.problema === 'semCampos') return 'não consegui ler os campos da tabela filmes do Teable';
  return '';
}
