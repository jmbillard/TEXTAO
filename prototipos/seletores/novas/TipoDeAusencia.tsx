/* O tipo de ausência numa pílula, com o rótulo em cima como os outros campos. A casa e a cruz médica ainda não existem
   em `icones.tsx`; o sol e o documento são os do app. */
import { useState, type ReactNode } from 'react';
import { BalaoDeEscolha } from '../../../src/ui/BalaoDeEscolha';
import { Icone } from '../../../src/ui/icones';
import { pecaNova } from '../../base/PecaNova';

export type Tipo = 'ferias' | 'folga' | 'dm' | 'licenca';

/** O mesmo traço do `Icone`. */
const Desenho = ({ d, tam }: { d: string; tam: number }) => (
  <svg width={tam} height={tam} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);
const CASA = 'M3.5 11L12 3.5l8.5 7.5 M6 9.5V19a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1V9.5 M10 20v-5.5h4V20';
const CRUZ_MEDICA = 'M7.5 3.5h9a4 4 0 0 1 4 4v9a4 4 0 0 1-4 4h-9a4 4 0 0 1-4-4v-9a4 4 0 0 1 4-4z M10.25 7.5h3.5v2.75h2.75v3.5h-2.75v2.75h-3.5v-2.75H7.5v-3.5h2.75z';

const TIPOS: { id: Tipo; nome: string; dica?: string; icone: (tam: number) => ReactNode }[] = [
  { id: 'ferias', nome: 'Férias', icone: (tam) => <Icone nome="sol" tam={tam} /> },
  { id: 'folga', nome: 'Folga', icone: (tam) => <Desenho d={CASA} tam={tam} /> },
  { id: 'dm', nome: 'DM', dica: 'Dispensa médica', icone: (tam) => <Desenho d={CRUZ_MEDICA} tam={tam} /> },
  { id: 'licenca', nome: 'Licença', icone: (tam) => <Icone nome="arquivo" tam={tam} /> },
];

export const CampoTipoDeAusencia = pecaNova('ícones de ausência', function CampoTipoDeAusencia({ valor, escolher }: { valor: Tipo; escolher: (t: Tipo) => void }) {
  const [ancora, setAncora] = useState<DOMRect | null>(null);
  const atual = TIPOS.find((t) => t.id === valor)!;
  return (
    <div className="aus-rot">
      Tipo
      <span className="escolha-no-balao-caixa aus-tipos">
        <button type="button" className="escolha-no-balao alvo-de-toque" aria-haspopup="dialog" aria-expanded={!!ancora} aria-label={`Tipo: ${atual.nome}`} onClick={(e) => setAncora(ancora ? null : e.currentTarget.getBoundingClientRect())}>
          {atual.icone(15)}
          <span className="escolha-no-balao-valor">{atual.nome}</span>
          <Icone nome="baixo" tam={11} />
        </button>
        {ancora && (
          <BalaoDeEscolha
            titulo="Tipo"
            className="escolha-no-balao-lista com-icones"
            busca={false}
            emOrdem
            teclado
            sobe
            pelaEsquerda
            largura={200}
            ancora={ancora}
            opcoes={TIPOS.map((t) => ({ id: t.id, nome: t.nome, dica: t.dica, nota: '', desligada: false }))}
            candidatos={[]}
            atuais={[valor]}
            pessoa={(nome) => TIPOS.find((t) => t.nome === nome)!.icone(16)}
            escolher={(id) => (setAncora(null), escolher(id as Tipo))}
            fechar={() => setAncora(null)}
          />
        )}
      </span>
    </div>
  );
});
