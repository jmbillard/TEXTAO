import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/inter';
import '@fontsource-variable/newsreader';
import '@fontsource-variable/newsreader/wght-italic.css';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/500.css';
// as letras dos temas visuais (#265), só baixadas quando o tema que as usa está ligado: as pixel do Retrô 8-bit e a
// técnica do Cyberpunk
import '@fontsource/silkscreen/latin-400.css';
import '@fontsource/silkscreen/latin-700.css';
import '@fontsource/pixelify-sans/latin-600.css';
import '@fontsource/chakra-petch/latin-600.css';
import '@fontsource/chakra-petch/latin-700.css';
import './estilos.css';
import './estilosVisuais.css';
// #477: o CSS das peças e das telas, na ordem da cascata (o pacote de estilos é um só, mesmo com as telas sob demanda)
import './estilosNaOrdem';
import { App } from './App';
import { Dica } from './ui/Dica';
import { ligarTexturaDoPapel } from './ui/TexturaDoPapel';
import { ligarEstiloVisual } from './ui/EstiloVisual';
import { guardarOLugarDaBarra } from './ui/larguraDaBarra';

// a textura do papel (#262) segue a preferência da pessoa desde a chegada do servidor
ligarTexturaDoPapel();
// o tema visual (#265) também
ligarEstiloVisual();
guardarOLugarDaBarra();

// #477: com uma versão nova no ar, o pedaço de uma tela sob demanda da versão velha some do servidor. Em vez da tela
// que não abre, a página recarrega (no mesmo endereço) uma vez; se falhar de novo logo depois, a proteção da tela avisa.
window.addEventListener('vite:preloadError', (e) => {
  try {
    const antes = Number(sessionStorage.getItem('promeiro.recarregou-a-versao') || 0);
    if (Date.now() - antes < 60_000) return;
    sessionStorage.setItem('promeiro.recarregou-a-versao', String(Date.now()));
  } catch {
    return;
  }
  e.preventDefault();
  location.reload();
});

createRoot(document.getElementById('raiz')!).render(
  <StrictMode>
    <App />
    {/* #502: a Dica no lugar do tooltip do navegador, uma vez só, na raiz (também nas telas de espera e de entrar) */}
    <Dica />
  </StrictMode>,
);
