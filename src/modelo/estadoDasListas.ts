/* A linha embaixo do título de cada lista da lateral da escrita (19/12/2026, Jean: "o subtítulo das listas precisa ser
   mais útil, como 2 artes ainda sem tipo"): o que ainda pede algo de quem escreve, tirado do roteiro de agora; sem nada
   pendente, o resumo do que a lista tem. O tamanho do material vem dos arquivos adicionados pelos Arquivos (o nome e o
   tamanho lidos do arquivo escolhido): o caminho só escrito no texto não diz o tamanho no navegador. */
import { tamanhoNaTela } from './arquivoAdicionado';

const contar = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

/** As artes: as sem tipo primeiro, depois as citadas mais de uma vez; sem pendência, "todas com tipo". */
export function estadoDasArtes(artes: readonly { subtipo: string; vezes: number }[]): string {
  if (!artes.length) return 'nenhuma no texto';
  const semTipo = artes.filter((a) => !a.subtipo).length;
  if (semTipo) return semTipo === artes.length ? `${semTipo === 1 ? 'ainda sem tipo' : 'todas ainda sem tipo'}` : `${contar(semTipo, 'arte ainda sem tipo', 'artes ainda sem tipo')}`;
  const repetidas = artes.filter((a) => a.vezes > 1).length;
  if (repetidas) return `todas com tipo · ${contar(repetidas, 'repetida', 'repetidas')} no texto`;
  return artes.length === 1 ? 'com tipo' : 'todas com tipo';
}

/** Os arquivos citados: o tamanho do material (quando há arquivo adicionado com tamanho), depois os caminhos a
    confirmar, os sem pasta ou os repetidos; sem tamanho e sem pendência, em quantas pastas estão. */
export function estadoDosArquivos(arquivos: readonly { caminho: string; nome: string; aConfirmar: boolean; semPasta: boolean }[], bytes = 0): string {
  if (!arquivos.length) return 'nenhum citado';
  const material = bytes > 0 ? `${tamanhoNaTela(bytes)} de material` : '';
  const com = (pendencia: string) => (material ? `${material} · ${pendencia}` : pendencia);
  const aConfirmar = arquivos.filter((a) => a.aConfirmar).length;
  if (aConfirmar) return com(`${contar(aConfirmar, 'caminho', 'caminhos')} a confirmar`);
  const semPasta = arquivos.filter((a) => a.semPasta).length;
  if (semPasta) return com(`${contar(semPasta, 'arquivo', 'arquivos')} sem pasta`);
  const vistos = new Map<string, number>();
  for (const a of arquivos) vistos.set(a.caminho.toLowerCase(), (vistos.get(a.caminho.toLowerCase()) ?? 0) + 1);
  const repetidos = [...vistos.values()].filter((n) => n > 1).length;
  const pastas = new Set(arquivos.map((a) => a.caminho.slice(0, a.caminho.length - a.nome.length).replace(/[\\/\s]+$/, '').toLowerCase()).filter(Boolean)).size;
  const emPastas = material || (pastas ? `em ${contar(pastas, 'pasta', 'pastas')}` : 'caminhos completos');
  return repetidos ? `${emPastas} · ${contar(repetidos, 'citado', 'citados')} mais de uma vez` : emPastas;
}

/** A decupagem: os TCs que ainda não entraram no texto; todos usados, "todos no roteiro". */
export function estadoDaDecupagem(tcs: readonly { vezes: number }[]): string {
  if (!tcs.length) return 'nenhum TC ainda';
  const fora = tcs.filter((t) => t.vezes === 0).length;
  if (!fora) return tcs.length === 1 ? 'no roteiro' : 'todos no roteiro';
  return fora === tcs.length ? (fora === 1 ? 'ainda fora do texto' : 'todos ainda fora do texto') : `${contar(fora, 'TC', 'TCs')} ainda fora do texto`;
}
