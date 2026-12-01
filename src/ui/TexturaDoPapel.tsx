import { useSyncExternalStore } from 'react';
import { assinarPreferencias, lembrarTexturaDoPapel, texturaDoPapel } from '../dados/armazenamento';
import type { TexturaDoPapel } from '../modelo/texturaDoPapel';
import { SeletorComIcones, type OpcaoDoSeletor } from './IconeDoSeletor';
import { Icone } from './icones';

/* A textura do papel (#262): a escolha da pessoa no perfil, junto do tema, lembrada no servidor. Sem a textura, a raiz
   leva `data-textura="sem"` e os tokens das fibras e do grão viram nada: toda folha fica lisa, com o fundo e a sombra.
   O navegador guarda só uma cópia da última escolha, para a folha não piscar com a textura antes do servidor responder
   (o index.html aplica a mesma chave antes do app carregar); quem manda é a preferência. */

const COPIA = 'promeiro.textura';

/** Põe a textura na raiz (e a cópia no navegador). */
export function aplicarTexturaDoPapel(textura: TexturaDoPapel) {
  const raiz = document.documentElement;
  if (textura === 'sem') raiz.setAttribute('data-textura', 'sem');
  else raiz.removeAttribute('data-textura');
  try {
    if (textura === 'sem') localStorage.setItem(COPIA, 'sem');
    else localStorage.removeItem(COPIA);
  } catch {
    /* sem armazenamento: só a preferência do servidor */
  }
}

/** Liga a raiz à preferência: a cada mudança das preferências (a chegada do servidor, a escolha no perfil), aplica. */
export function ligarTexturaDoPapel(): () => void {
  return assinarPreferencias(() => aplicarTexturaDoPapel(texturaDoPapel()));
}

export function useTexturaDoPapel(): TexturaDoPapel {
  return useSyncExternalStore(assinarPreferencias, texturaDoPapel, texturaDoPapel);
}

/* #329: a folha com as fibras (Com) e a folha lisa (Sem) */
const OPCOES: OpcaoDoSeletor<TexturaDoPapel>[] = [
  { id: 'com', nome: 'Com', icone: <Icone nome="papel" tam={16} /> },
  { id: 'sem', nome: 'Sem', icone: <Icone nome="lisa" tam={16} /> },
];

/** "Textura do papel: com / sem", no perfil, logo depois do tema: o mesmo SeletorComIcones do tema e do Estilo (#329: a
    opção que não está escolhida mostra só o ícone, com o nome no title e no aria-label). */
export function EscolhaDaTextura() {
  const atual = useTexturaDoPapel();
  return (
    <div className="escolha-tema escolha-textura">
      <div className="rotulo">Textura do papel</div>
      <SeletorComIcones rotulo="Textura do papel" dado="textura" opcoes={OPCOES} escolhida={atual} escolher={(t) => void lembrarTexturaDoPapel(t)} />
    </div>
  );
}
