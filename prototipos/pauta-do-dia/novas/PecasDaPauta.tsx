/* As peças que a Pauta da edição e o Montar a pauta dividem: o cartão com fios, a pessoa, o bloco do editor (com o horário na
   ponta), o bloco do que está distribuído e o seletor em cima da semana. Só o desenho: quem usa dá os textos e o
   conteúdo. */
import { useRef, useState, type ReactNode } from 'react';
import { pecaNova } from '../../base/PecaNova';
import { Icone } from '../../../src/ui/icones';
import { rubricaDoNome } from '../../../src/modelo/cardResumido';
import { BolinhaDeEstado, Conta } from '../../../src/ui/pecas';
import { BalaoDaPessoa, Bolinha, PessoaNoCard } from '../../../src/ui/pecasDoCard';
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

/** O que o balão diz da pessoa, numa linha: "Editor · AVID 46 · 6h às 15h". */
const papelNoBalao = (papel: string, ...partes: (string | undefined)[]) => [papel, ...partes].filter(Boolean).join(' · ');

/** O sinal de quem está no turno agora: a bolinha de estado no canto do retrato ou o relógio do horário aceso. */
export type SinalDoTurno = 'bolinha' | 'relogio';
const NO_TURNO = 'no turno agora';

/** A pessoa na Pauta: a `PessoaNoCard` do app. Com `xara` (outra pessoa do dia tem o mesmo primeiro nome), o nome leva a
    inicial do último, a rubrica do app; na implementação isso vira uma opção da `PessoaNoCard`. `trocar`: a troca da pessoa,
    no balão (o Montar a pauta). */
export const PessoaDaPauta = pecaNova('pessoa da pauta', function PessoaDaPauta({ nome, papel, eu = false, xara = false, noTurno = false, trocar }: { nome: string; papel: string; eu?: boolean; xara?: boolean; noTurno?: boolean; trocar?: { rotulo: string; fazer: () => void } }) {
  const [aberto, setAberto] = useState(false);
  const botao = useRef<HTMLButtonElement>(null);
  const p = { nome, email: '', papel };
  return (
    <span className="pr-pessoa">
      {xara ? (
        <span className="cu-pessoa-lugar">
          <button ref={botao} type="button" className={`cu-pessoa${eu ? ' voce' : ''}`} aria-label={eu ? `${nome} (você)` : nome} aria-expanded={aberto} aria-haspopup="dialog" title={nome} onClick={() => setAberto((v) => !v)}>
            <Bolinha p={p} />
            <span className="cu-nome">{rubricaDoNome(nome)}</span>
          </button>
          {aberto && botao.current && <BalaoDaPessoa p={p} ancora={botao.current.getBoundingClientRect()} trocar={trocar} fechar={() => setAberto(false)} />}
        </span>
      ) : (
        <PessoaNoCard p={p} voce={eu} trocar={trocar} />
      )}
      {noTurno && (
        <span className="pr-no-turno">
          <BolinhaDeEstado estado="ok" tam="ficha" rotulo={NO_TURNO} />
        </span>
      )}
    </span>
  );
});

/** O bloco do editor, num `li` do `CartaoComFios`: a pessoa e o horário na linha de cima; embaixo do nome, a ilha e as
    marcas (o ⚑ e o balão de info), que não empurram o nome nem o horário. */
export const BlocoDoEditor = pecaNova('bloco do editor', function BlocoDoEditor({ nome, eu = false, xara = false, ilha = '', sub = [], marcas, horario, noTurno = false, sinal = 'bolinha', recebe, solta, children }: { nome: string; eu?: boolean; xara?: boolean; ilha?: string; sub?: readonly string[]; marcas?: ReactNode; horario: string; noTurno?: boolean; sinal?: SinalDoTurno; recebe?: 'indo' | 'sobre'; solta?: string; children: ReactNode }) {
  const aceso = noTurno && sinal === 'relogio';
  const linhaDeBaixo = [ilha, ...sub].filter(Boolean).join(' · ');
  return (
    <div className="pr-editor" data-editor={nome} data-solta={solta} data-recebe={recebe}>
      <div className="pr-editor-topo">
        <PessoaDaPauta nome={nome} eu={eu} xara={xara} noTurno={noTurno && sinal === 'bolinha'} papel={papelNoBalao('Editor', ilha, horario, noTurno ? NO_TURNO : undefined)} />
        <span className={`pr-horario${horario ? '' : ' pr-sem'}${aceso ? ' pr-aceso' : ''}`} title={noTurno ? NO_TURNO : undefined}>
          <Icone nome="relogio" tam={14} />
          {horario || 'sem horário'}
          {aceso && <span className="pauta-leitor">, {NO_TURNO}</span>}
        </span>
      </div>
      {(linhaDeBaixo || marcas) && (
        <div className="pr-editor-sub">
          {linhaDeBaixo && <span>{linhaDeBaixo}</span>}
          {marcas}
        </div>
      )}
      <div className="pr-editor-corpo">{children}</div>
    </div>
  );
});

/** Uma claquete em linha fina: a bolinha e o nome; à direita, quem faz (`quem`); com `nota`, o que falta. Clicar abre o card. */
export const ClaqueteFina = pecaNova('claquete em linha', function ClaqueteFina({ estado, nome, nota, quem, abrir }: { estado: string; nome: ReactNode; nota?: string; quem?: ReactNode; abrir: (origem: HTMLElement) => void }) {
  return (
    <div className="pr-fina">
      <button type="button" className="pr-fina-botao" aria-haspopup="dialog" onClick={(e) => abrir(e.currentTarget)}>
        <BolinhaDeEstado estado={estado} />
        <span>
          {nome}
          {nota && <small>{nota}</small>}
        </span>
      </button>
      {quem}
    </div>
  );
});

/** O bloco de quem já tem claquetes (o designer), num `li` do `CartaoComFios`: a pessoa, a conta e as claquetes dela, com
    as mesmas medidas do bloco do editor. */
export const BlocoDoDistribuido = pecaNova('bloco do distribuído', function BlocoDoDistribuido({ nome, papel, eu = false, xara = false, n, rotulo, children }: { nome: string; papel: string; eu?: boolean; xara?: boolean; n: number; rotulo: string; children: ReactNode }) {
  return (
    <div className="pr-editor">
      <div className="pr-editor-topo">
        <PessoaDaPauta nome={nome} papel={papelNoBalao(papel, rotulo)} eu={eu} xara={xara} />
        <Conta n={n} rotulo={rotulo} />
      </div>
      <ul className="pr-editor-corpo pr-finas">{children}</ul>
    </div>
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
