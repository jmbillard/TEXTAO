import type { ReactNode } from 'react';
import type { ArteDoCard } from '../dados/armazenamento';
import { Riscado } from './Comparar';
import { FogoComTroca } from './fogo';
import { Icone } from './icones';
import './producoes.css';

/* Uma arte da Produção, como a janela do After (#160, #174): a bolinha laranja numerada, a feita riscada (o risco se
   escreve na hora, `desde`), o fogo da complexidade e, para quem muda, apagar. A mesma peça no card aberto de Produções
   e na ficha da claquete da Pauta (o mock-up: as artes da claquete), lá só para ler: sem `marcar`, `subirFogo` e
   `apagar`, nada é clicável. Sem `fogo` (o card aberto universal para quem não é da arte, #233), sem o fogo. A alteração
   (#234): `alteracao` (a bolinha da falta), o `rotulo` sem o prefixo e o balão da nota no `extra`. Vai dentro
   da `ol.artes.so-lista.pa-artes`. */

const NIVEL = { 1: 'BAIXA', 2: 'MÉDIA', 3: 'ALTA' } as const;

export function ArteDaProducao({ arte: a, n, desde, fogo = true, rotulo, extra, alteracao = false, marcar, subirFogo, apagar }: { arte: ArteDoCard; n: number; desde?: number; fogo?: boolean; rotulo?: string; extra?: ReactNode; alteracao?: boolean; marcar?: () => void; subirFogo?: () => void; apagar?: () => void }) {
  const nome = rotulo ?? a.nome;
  return (
    <li className={`pa-arte${a.feita ? ' marcada existe' : ''}${alteracao ? ' alteracao' : ''}`} data-arte={a.nome}>
      <button type="button" className="arte-linha" disabled={!marcar} title={marcar ? (a.feita ? 'Feita · clique para voltar a fazer' : 'Clique: feita') : a.feita ? 'Feita' : undefined} aria-pressed={a.feita} onClick={marcar}>
        <span className="b" data-marca={a.feita ? 'existe' : 'produzir'}>
          <span className="num">{n || ''}</span>
          <Icone nome="certo" tam={11} traco={2.8} />
        </span>
        <span className="txt">
          <b>
            {a.feita ? (
              <Riscado semente={n} desde={desde}>
                {nome}
              </Riscado>
            ) : (
              nome
            )}
          </b>
        </span>
      </button>
      {extra}
      {fogo && (
      <button type="button" className="cx" disabled={!subirFogo} aria-label={`Complexidade ${NIVEL[a.fogo]}`} title={`Complexidade: ${NIVEL[a.fogo]}${subirFogo ? ' · clique sobe um nível' : ''}`} onClick={subirFogo}>
        <FogoComTroca n={a.fogo} />
      </button>
      )}
      {apagar && (
        <button type="button" className="tirar-arte" aria-label={`Apagar ${nome}`} title="Apagar a arte (sai do checklist)" onClick={apagar}>
          <Icone nome="lixo" tam={15} traco={1.7} />
        </button>
      )}
    </li>
  );
}
