import { useSyncExternalStore } from 'react';
import { assinarPreferencias, copiarPreferenciaNoNavegador, lembrarTexturaDoPapel, texturaDoPapel } from '../dados/armazenamento';
import type { TexturaDoPapel } from '../modelo/texturaDoPapel';
import { Interruptor } from './pecas';

/* A textura do papel (#262): a escolha da pessoa nas Preferências, junto do tema, lembrada no servidor. Sem a textura, a raiz
   leva `data-textura="sem"` e os tokens das fibras, do grão e dos pontos (#460: a folha de escrita e a da revisão)
   viram nada: toda folha fica lisa, com o fundo e a sombra.
   O navegador guarda só uma cópia da última escolha, para a folha não piscar com a textura antes do servidor responder
   (o index.html aplica a mesma chave antes do app carregar); quem manda é a preferência. */

const COPIA = 'promeiro.textura';

/** Põe a textura na raiz (e a cópia no navegador). */
export function aplicarTexturaDoPapel(textura: TexturaDoPapel) {
  const raiz = document.documentElement;
  if (textura === 'sem') raiz.setAttribute('data-textura', 'sem');
  else raiz.removeAttribute('data-textura');
  copiarPreferenciaNoNavegador(COPIA, textura === 'sem' ? 'sem' : null);
}

/** Liga a raiz à preferência: a cada mudança das preferências (a chegada do servidor, a escolha no perfil), aplica. */
export function ligarTexturaDoPapel(): () => void {
  return assinarPreferencias(() => aplicarTexturaDoPapel(texturaDoPapel()));
}

export function useTexturaDoPapel(): TexturaDoPapel {
  return useSyncExternalStore(assinarPreferencias, texturaDoPapel, texturaDoPapel);
}

/** "Textura do papel" nas Preferências, na Aparência: o `Interruptor`, ligado com a textura e desligado sem ela, como o
    código das versões e os enfeites. */
export function EscolhaDaTextura() {
  const com = useTexturaDoPapel() === 'com';
  return (
    <Interruptor className="escolha-textura" ligado={com} mudar={(v) => void lembrarTexturaDoPapel(v ? 'com' : 'sem')}>
      Textura do papel
    </Interruptor>
  );
}
