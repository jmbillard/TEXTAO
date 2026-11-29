import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/inter';
import '@fontsource-variable/newsreader';
import '@fontsource-variable/newsreader/wght-italic.css';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/500.css';
import './estilos.css';
import { App } from './App';
import { ligarTexturaDoPapel } from './ui/TexturaDoPapel';

// a textura do papel (#262) segue a preferência da pessoa desde a chegada do servidor
ligarTexturaDoPapel();

createRoot(document.getElementById('raiz')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
