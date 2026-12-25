import type { ComponentProps, ReactNode } from 'react';
import { minhasPaginasDaConfiguracao } from '../dados/armazenamento';
import { BancoDeAtracoes } from './AtracoesDaConfiguracao';
import { BotaoDeVoltar } from './pecas';
import { ResumoQueConta, TopoDaAgenda, type PalavrasDoResumo } from './topoDaAgenda';
import './bancoDeAtracoes.css';

/* O banco de atrações na Agenda da Fila (#510): o cadastro inteiro das atrações (a `BancoDeAtracoes`, em
   AtracoesDaConfiguracao.tsx, ao lado da ficha) no lugar da semana, com o topo da Agenda. */

/** As palavras da contagem do banco de atrações: "N atrações". */
const PALAVRAS_DO_BANCO: PalavrasDoResumo = [
  ['atração', 'atrações'],
  ['', ''],
];

/** O banco de atrações na Agenda da Fila (#510), no modelo do banco de filmes: o topo da Agenda (`TopoDaAgenda`) com o
    título "Banco de atrações", as abas, a contagem e o "+ Nova atração", e a troca Grade · Tabela na ponta; o banco no lugar da semana. A lupa do topo busca nele. No celular, o "‹ Atrações"
    em cima volta à página Atrações da Configuração, para quem a vê. */
export function BancoNaAgenda({ abas, ...banco }: { abas: ReactNode } & Omit<ComponentProps<typeof BancoDeAtracoes>, 'topo'>) {
  return (
    <section className="secao-trello encolhida banco-na-agenda" aria-label="Banco de atrações">
      {banco.celular && minhasPaginasDaConfiguracao().some((p) => p.id === 'atracoes') && <BotaoDeVoltar rotulo="Atrações" voltar={() => (window.location.hash = '#/configuracao/atracoes')} />}
      <BancoDeAtracoes
        {...banco}
        topo={(t) => (
          <TopoDaAgenda
            titulo="Banco de atrações"
            celular={banco.celular}
            abas={abas}
            conta={
              t.total !== null && (
                <>
                  <ResumoQueConta total={t.total} entregues={0} palavras={PALAVRAS_DO_BANCO} />
                  {t.nova}
                </>
              )
            }
            nav={t.vista}
            navNaConta
          />
        )}
      />
    </section>
  );
}
