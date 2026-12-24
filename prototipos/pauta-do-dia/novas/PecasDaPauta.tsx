/* As peças que a Pauta da edição e o Montar a pauta dividem: o cartão com fios, o bloco do editor (com o horário na
   ponta), o card do que está distribuído e o seletor em cima da semana. Só o desenho: quem usa dá os textos e o
   conteúdo. */
import type { ReactNode } from 'react';
import { pecaNova } from '../../base/PecaNova';
import { Icone } from '../../../src/ui/icones';
import { BolinhaDeEstado, Conta, VoceAMao } from '../../../src/ui/pecas';
import { RetratoDaPauta } from '../../../src/ui/pecasDaPauta';
import { SetasDoPeriodo, TopoDaAgenda, VoltarParaHoje } from '../../../src/ui/topoDaAgenda';
import './pecasDaPauta.css';

/** O cartão com fios (um turno, o que está sem editor): a cabeça e, embaixo, os `li` separados por um fio reto. */
export const CartaoComFios = pecaNova('cartão com fios', function CartaoComFios({ titulo, nota, n, rotulo, children }: { titulo: string; nota?: ReactNode; n: number; rotulo: string; children: ReactNode }) {
  return (
    <section className="pr-cartao" aria-label={titulo}>
      <header className="pr-cartao-cabeca">
        <h3 className="pr-cartao-titulo">{titulo}</h3>
        {nota && <span className="pr-cartao-nota">{nota}</span>}
        <Conta n={n} rotulo={rotulo} />
      </header>
      <ul className="pr-itens">{children}</ul>
    </section>
  );
});

/** O bloco do editor, num `li` do `CartaoComFios`. `sub`: a linha embaixo do nome; `marcas`: o ⚑ e o balão de info, na
    mesma linha (não empurram o nome nem o horário). */
export const BlocoDoEditor = pecaNova('bloco do editor', function BlocoDoEditor({ nome, eu = false, sub = [], marcas, horario, recebe, solta, children }: { nome: string; eu?: boolean; sub?: readonly string[]; marcas?: ReactNode; horario: string; recebe?: 'indo' | 'sobre'; solta?: string; children: ReactNode }) {
  return (
    <div className="pr-editor" data-editor={nome} data-solta={solta} data-recebe={recebe}>
      <div className={`pr-editor-topo${eu ? ' pr-eu' : ''}`}>
        <RetratoDaPauta nome={nome} />
        <div className="pr-editor-quem">
          <div className="pr-editor-nome">
            <span>{nome}</span>
            {eu && <VoceAMao />}
          </div>
          {(sub.length > 0 || marcas) && (
            <div className="pr-editor-sub">
              {sub.length > 0 && <span>{sub.join(' · ')}</span>}
              {marcas}
            </div>
          )}
        </div>
        <span className={`pr-horario${horario ? '' : ' pr-sem'}`}>
          <Icone nome="relogio" tam={14} />
          {horario || 'sem horário'}
        </span>
      </div>
      <div className="pr-editor-corpo">{children}</div>
    </div>
  );
});

/** Uma claquete em linha fina: a bolinha, o nome e, com `nota`, o que falta. Clicar abre o card. */
export const ClaqueteFina = pecaNova('claquete em linha', function ClaqueteFina({ estado, nome, nota, abrir }: { estado: string; nome: ReactNode; nota?: string; abrir: (origem: HTMLElement) => void }) {
  return (
    <button type="button" className="pr-fina" onClick={(e) => abrir(e.currentTarget)}>
      <BolinhaDeEstado estado={estado} />
      <span>
        {nome}
        {nota && <small>{nota}</small>}
      </span>
    </button>
  );
});

/** O card do que está distribuído a alguém: o retrato, o nome, a conta e as claquetes (`ClaqueteFina`, em `li`). Sem o
    retrato (`semRetrato`), o mesmo card para o que ainda não é de ninguém. */
export const CardDoDistribuido = pecaNova('card do distribuído', function CardDoDistribuido({ nome, n, rotulo, semRetrato = false, children }: { nome: string; n: number; rotulo: string; semRetrato?: boolean; children: ReactNode }) {
  return (
    <section className={`pr-distribuido${semRetrato ? ' pr-sem-retrato' : ''}`} aria-label={nome}>
      <header className="pr-distribuido-topo">
        {!semRetrato && <RetratoDaPauta nome={nome} />}
        <span className="pr-distribuido-nome">{nome}</span>
        <Conta n={n} rotulo={rotulo} />
      </header>
      <ul className="pr-finas">{children}</ul>
    </section>
  );
});

/** O seletor em cima da semana: o topo da Agenda da Fila, com o título, a conta, o "voltar para hoje" e as setas. */
export const TopoDaSemana = pecaNova('seletor em cima da semana', function TopoDaSemana({ titulo, conta, periodo, foraDeHoje, sentido, hoje, anterior, proxima, celular }: { titulo: string; conta?: ReactNode; periodo: ReactNode; foraDeHoje: boolean; sentido: number; hoje: () => void; anterior: () => void; proxima: () => void; celular: boolean }) {
  const setas = <SetasDoPeriodo periodo={periodo} anterior={anterior} proxima={proxima} />;
  const voltar = <VoltarParaHoje ver={foraDeHoje} sentido={sentido} voltar={hoje} abreVaga={!celular} />;
  return (
    <div className="pr-semana">
      <TopoDaAgenda
        titulo={titulo}
        icone="calendario"
        celular={celular}
        conta={celular ? <>{conta}{voltar}</> : conta}
        nav={celular ? setas : <>{voltar}{setas}</>}
      />
    </div>
  );
});
