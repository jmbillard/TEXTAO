import { useSyncExternalStore } from 'react';
import { assinarPreferencias, lembrarTexturaDoPapel, texturaDoPapel } from '../dados/armazenamento';
import type { TexturaDoPapel } from '../modelo/texturaDoPapel';
import './texturaDoPapel.css';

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

const OPCOES: { id: TexturaDoPapel; nome: string }[] = [
  { id: 'com', nome: 'Com' },
  { id: 'sem', nome: 'Sem' },
];

/** "Textura do papel: com / sem", no perfil, logo depois do tema e no mesmo desenho dele (a amostra e o nome). */
export function EscolhaDaTextura() {
  const atual = useTexturaDoPapel();
  return (
    <div className="escolha-tema escolha-textura">
      <div className="rotulo">Textura do papel</div>
      <div className="escolha-tema-opcoes" role="radiogroup" aria-label="Textura do papel">
        {OPCOES.map((o) => (
          <button key={o.id} type="button" role="radio" aria-checked={atual === o.id} onClick={() => void lembrarTexturaDoPapel(o.id)}>
            <span className={`amostra-tema amostra-textura ${o.id}`} aria-hidden />
            {o.nome}
          </button>
        ))}
      </div>
    </div>
  );
}
