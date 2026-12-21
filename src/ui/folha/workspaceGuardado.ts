/* O workspace da Dock guardado neste navegador: o último escolhido vale para todo roteiro que abre, e o roteiro novo
   da etapa da claquete abre no workspace Decupagem só ele (#610: antes, a escolha ficava para todos os roteiros
   abertos depois). */

export type Workspace = 'decupagem' | 'escrita' | 'revisao';

const ESCOLHIDO = 'promeiro:escrita.workspace';
const DO_ROTEIRO = (roteiro: string) => `${ESCOLHIDO}:${roteiro}`;
/** As chaves do protótipo (#610): lidas quando a nova ainda não tem nada; grava-se só na nova. */
const ESCOLHIDO_ANTES = 'pr-workspace';
const DO_ROTEIRO_ANTES = (roteiro: string) => `${ESCOLHIDO_ANTES}:${roteiro}`;
const ler = (chave: string, antiga: string) => localStorage.getItem(chave) ?? localStorage.getItem(antiga);
const comoWorkspace = (w: string | null): Workspace | null => (w === 'decupagem' || w === 'revisao' || w === 'escrita' ? w : null);

/** O workspace em que o roteiro abre: o dele, se a etapa o deu; senão, o último escolhido; sem nada, a Escrita. */
export function workspaceGuardado(roteiro: string | null): Workspace {
  try {
    return (roteiro && comoWorkspace(ler(DO_ROTEIRO(roteiro), DO_ROTEIRO_ANTES(roteiro)))) || comoWorkspace(ler(ESCOLHIDO, ESCOLHIDO_ANTES)) || 'escrita';
  } catch {
    return 'escrita';
  }
}

/** O workspace escolhido na Dock: vale para os próximos roteiros, também para este (o dele sai). */
export function guardarWorkspace(w: Workspace, roteiro: string | null) {
  try {
    localStorage.setItem(ESCOLHIDO, w);
    localStorage.removeItem(ESCOLHIDO_ANTES);
    if (roteiro) for (const chave of [DO_ROTEIRO(roteiro), DO_ROTEIRO_ANTES(roteiro)]) localStorage.removeItem(chave);
  } catch {
    // sem armazenamento, vale até recarregar
  }
}

/** O roteiro novo que sai da etapa da claquete abre no workspace Decupagem (como no app de mesa). */
export function abrirNaDecupagem(roteiro: string) {
  try {
    localStorage.setItem(DO_ROTEIRO(roteiro), 'decupagem');
  } catch {
    // sem armazenamento, a folha abre no workspace de antes
  }
}
