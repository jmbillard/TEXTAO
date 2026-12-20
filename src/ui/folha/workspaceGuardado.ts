/* O workspace da Dock guardado neste navegador: o último escolhido vale para todo roteiro que abre, e o roteiro novo
   da etapa da claquete abre no workspace Decupagem só ele (#610: antes, a escolha ficava para todos os roteiros
   abertos depois). */

export type Workspace = 'decupagem' | 'escrita' | 'revisao';

const ESCOLHIDO = 'pr-workspace';
const DO_ROTEIRO = (roteiro: string) => `pr-workspace:${roteiro}`;
const comoWorkspace = (w: string | null): Workspace | null => (w === 'decupagem' || w === 'revisao' || w === 'escrita' ? w : null);

/** O workspace em que o roteiro abre: o dele, se a etapa o deu; senão, o último escolhido; sem nada, a Escrita. */
export function workspaceGuardado(roteiro: string | null): Workspace {
  try {
    return (roteiro && comoWorkspace(localStorage.getItem(DO_ROTEIRO(roteiro)))) || comoWorkspace(localStorage.getItem(ESCOLHIDO)) || 'escrita';
  } catch {
    return 'escrita';
  }
}

/** O workspace escolhido na Dock: vale para os próximos roteiros, também para este (o dele sai). */
export function guardarWorkspace(w: Workspace, roteiro: string | null) {
  try {
    localStorage.setItem(ESCOLHIDO, w);
    if (roteiro) localStorage.removeItem(DO_ROTEIRO(roteiro));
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
