/* A passada das telas: as telas de verdade, no servidor de mentira, com cada proposta ligada ou desligada. A proposta e o
   caso são a tela da moldura ("fila/cheia"); o antes e o depois, a alternativa dela. */
import { useMemo } from 'react';
import { createRoot } from 'react-dom/client';
import { AppDeMentira } from '../base/appNoServidorDeMentira';
import { useMoldura } from '../base/moldura';
import { PassadaDasTelas, type PropostaDaPassada } from '../../src/ui/passadaDasTelas';
import { CENAS } from './cenas';

function Prototipo() {
  const { tela, alt } = useMoldura();
  const [proposta] = tela.split('/') as [PropostaDaPassada];
  // os atalhos no menu valem no "depois" de todas: o "?" não fica solto em nenhuma
  const ligadas = useMemo(() => new Set<PropostaDaPassada>(alt === 'depois' ? [proposta, 'atalhos'] : []), [alt, proposta]);
  const cena = CENAS[tela];
  if (!cena) return null;
  return <AppDeMentira key={tela} hash={cena.hash} dados={cena.dados} naSala={cena.naSala} embrulho={(app) => <PassadaDasTelas.Provider value={ligadas}>{app}</PassadaDasTelas.Provider>} />;
}

createRoot(document.getElementById('raiz')!).render(<Prototipo />);
