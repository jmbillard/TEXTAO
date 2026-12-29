/* As peças do dia aberto da Pauta: a coluna de cada equipe, o bloco da pessoa no turno, a claquete em linha do Design e o
   painel do que está para escalar. Só o desenho: quem usa dá os textos e o conteúdo (PautaNaSanfona.tsx). */
import { Children, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Icone, type NomeIcone } from './icones';
import { BolinhaDeEstado, Conta } from './pecas';
import { ContaDaColuna } from './pecasDaPauta';
import { PessoaNoCard } from './pecasDoCard';
import { horarioNaTela } from '../modelo/escala';
import './diaDaPauta.css';

/** A coluna de uma equipe no dia aberto (Edição, Design): o título, a conta e, embaixo, os turnos dela. */
export function ColunaDaEquipe({ equipe, titulo, icone, n, rotulo, children }: { equipe: 'edicao' | 'design'; titulo: string; icone: NomeIcone; n: number; rotulo: string; children: ReactNode }) {
  return (
    <section className="pauta-equipe" data-equipe={equipe} aria-label={titulo}>
      <h3 className="pauta-equipe-titulo">
        <Icone nome={icone} tam={16} traco={1.8} />
        {titulo}
        {n > 0 && <Conta n={n} rotulo={rotulo} />}
      </h3>
      {children}
    </section>
  );
}

const NO_TURNO = 'no turno agora';
const SEM_HORARIO = 'sem horário';

/** Se o nome e o horário não cabem na mesma linha. Mede o tamanho natural dos dois, que não muda quando o horário desce. */
function useHorarioDesce(escrito: string) {
  const bloco = useRef<HTMLDivElement>(null);
  const [desce, setDesce] = useState(false);
  useLayoutEffect(() => {
    const el = bloco.current;
    if (!el) return;
    const medir = () => {
      const [topo, pilula, nome, horario] = ['.pauta-turno-editor-topo', '.cu-pessoa', '.cu-nome', '.pauta-horario'].map((s) => el.querySelector<HTMLElement>(s));
      if (!topo || !pilula || !nome || !horario) return setDesce(false);
      const emVolta = nome.getBoundingClientRect().left - topo.getBoundingClientRect().left + parseFloat(getComputedStyle(pilula).paddingRight);
      setDesce(emVolta + nome.scrollWidth + parseFloat(getComputedStyle(topo).columnGap) + horario.offsetWidth > topo.clientWidth);
    };
    // a letra que chega depois muda a largura do nome sem mudar a do bloco. O evento, e não o `fonts.ready`, que refaz o
    // layout da página a cada leitura
    document.fonts?.addEventListener('loadingdone', medir);
    // o observador mede uma vez ao começar, com o bloco já na tela
    const o = new ResizeObserver(medir);
    o.observe(el);
    return () => {
      document.fonts?.removeEventListener('loadingdone', medir);
      o.disconnect();
    };
  }, [escrito]);
  return { bloco, desce };
}

export interface PropsDoBloco {
  nome: string;
  papel: 'Editor' | 'Designer';
  eu?: boolean;
  /** como a pessoa aparece quando outra do dia tem o mesmo primeiro nome (`comoChamar`) */
  chamado?: string;
  ilha?: string;
  sub?: readonly string[];
  /** o ⚑ e o balão de info, na linha da ilha: não empurram o nome nem o horário */
  marcas?: ReactNode;
  /** "6h às 15h"; '' mostra o `semHorario` */
  horario: string;
  /** no lugar do horário que falta; vazio, nada */
  semHorario?: string;
  /** quanto do turno já passou, de 0 a 1; null fora dele. No turno, a barra embaixo do horário fica cheia até agora */
  andamento?: number | null;
  /** o `data-solta` do bloco que recebe a claquete arrastada, e se ela vem ou está por cima */
  solta?: string;
  recebe?: 'indo' | 'sobre';
  children: ReactNode;
}

/** O bloco de uma pessoa no turno, igual para o editor e para o designer: a pessoa e, na ponta, o horário; embaixo do
    nome, a ilha e as marcas. O nome aparece sempre inteiro: se não cabe ao lado do horário, ele desce para a linha da
    ilha, ainda na ponta. */
export function BlocoDaPessoa({ nome, papel, eu = false, chamado, ilha = '', sub = [], marcas, horario, semHorario = SEM_HORARIO, andamento = null, solta, recebe, children }: PropsDoBloco) {
  const noTurno = andamento !== null;
  const linhaDeBaixo = [ilha, ...sub].filter(Boolean).join(' · ');
  const naPontaEscrito = horarioNaTela(horario) || semHorario;
  const { bloco, desce } = useHorarioDesce(`${chamado ?? nome} ${naPontaEscrito} ${noTurno}`);
  const noBalao = [papel, ilha, naPontaEscrito || 'sem turno', noTurno && NO_TURNO].filter(Boolean).join(' · ');
  const naPonta = naPontaEscrito && (
    <span className={`pauta-horario${horario ? '' : ' sem'}${noTurno ? ' aceso' : ''}`} title={noTurno ? NO_TURNO : undefined}>
      {(horario || semHorario === SEM_HORARIO) && <Icone nome="relogio" tam={14} />}
      {naPontaEscrito}
      {noTurno && <span className="pauta-trilho" style={{ '--andou': `${andamento * 100}%` } as CSSProperties} />}
      {noTurno && <span className="pauta-leitor">, {NO_TURNO}</span>}
    </span>
  );
  return (
    <div ref={bloco} className="pauta-turno-editor" data-pessoa={nome} data-editor={papel === 'Editor' ? nome : undefined} data-solta={solta} data-recebe={recebe}>
      <div className="pauta-turno-editor-topo">
        <PessoaNoCard p={{ nome, email: '', papel: noBalao }} neutra voce={eu} chamado={chamado} />
        {!desce && naPonta}
      </div>
      {(linhaDeBaixo || marcas || (desce && naPonta)) && (
        <div className="pauta-turno-editor-meta">
          {linhaDeBaixo && <span>{linhaDeBaixo}</span>}
          {marcas}
          {desce && naPonta}
        </div>
      )}
      <div className="pauta-turno-editor-corpo">{children}</div>
    </div>
  );
}

/** Uma claquete do lado do Design, em linha: a bolinha e o nome; depois dele, a `nota` (quantas artes são da pessoa). O
    resto está do lado da Edição. O clique abre o card. */
export function ClaqueteFina({ linha, estado, nome, nota, abrir, adiantar }: { linha: string; estado: string; nome: ReactNode; nota?: string; abrir: (origem: HTMLElement) => void; adiantar?: object }) {
  return (
    <button type="button" className="pauta-fina" data-linha={linha} aria-haspopup="dialog" onClick={(e) => abrir(e.currentTarget)} {...adiantar}>
      <BolinhaDeEstado estado={estado} />
      <span className="pauta-fina-nome">
        {nome}
        {/* o "·" antes da nota é do CSS: quando ela desce sozinha para a linha de baixo, ele some */}
        {nota && (
          <>
            <span className="pauta-fina-vao"> </span>
            <small>{nota}</small>
          </>
        )}
      </span>
    </button>
  );
}

/** A caixa de rótulo pequeno do "Para escalar" dentro da coluna da Edição, para quem não monta a pauta. */
export function PainelDeApoio({ rotulo, n, conta, children }: { rotulo: string; n: number; conta: string; children: ReactNode }) {
  return (
    <section className="coluna-caixa pauta-painel" aria-label={rotulo}>
      <h4 className="coluna-rotulo">
        {rotulo}
        <ContaDaColuna n={n} rotulo={conta} />
      </h4>
      <ul className="pauta-painel-itens">{Children.map(children, (c) => <li>{c}</li>)}</ul>
    </section>
  );
}
