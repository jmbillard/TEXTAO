import { horarioEntendido, horarioNoPadrao, lerHorario, type TurnoDaEscala } from '../modelo/escala';
import { DOS_TURNOS, type QualTurno } from '../modelo/turnos';
import { useRef } from 'react';
import { Icone } from './icones';
import { useDeslize, Vagas } from './vagas';
import { BotaoDeIncluir } from './pecas';
import './turnosDaConfiguracao.css';

/* A lista das seções Turnos da edição (#124), Turnos da arte (#175) e Turnos de plantão (#384) da Configuração, como a das praças: cada turno com o nome e o horário padrão de uma
   posição nova (escrito de qualquer jeito, gravado no padrão), a ordem da grade (↑ ↓), tirar e "+ Novo turno". O
   que muda fica no rascunho da tela até "Conferir e salvar". O id do turno (que as posições guardam) não aparece: o
   nome muda sem mexer nas posições. No celular, só consulta. As duas listas são a mesma: só muda o nome da lista e
   a dica do tirar (os da arte ainda não estão em nenhum dia). */

interface Props {
  /** qual das duas listas (#175); sem dizer, a da edição */
  qual?: QualTurno;
  turnos: TurnoDaEscala[];
  podeMudar: boolean;
  mudar: (turnos: TurnoDaEscala[]) => void;
}

const DICA_DO_TIRAR: Record<QualTurno, string> = { edicao: 'Tirar (os dias já montados continuam com as posições)', arte: 'Tirar', plantao: 'Tirar (os plantões já marcados continuam com o horário)' };

export function ListaDosTurnos({ qual = 'edicao', turnos, podeMudar, mudar }: Props) {
  const trocar = (i: number, m: Partial<TurnoDaEscala>) => mudar(turnos.map((t, k) => (k === i ? { ...t, ...m } : t)));
  const mover = (de: number, para: number) => {
    if (para < 0 || para >= turnos.length) return;
    const novos = [...turnos];
    const [t] = novos.splice(de, 1);
    novos.splice(para, 0, t);
    mudar(novos);
  };
  // o turno incluído abre a vaga e o tirado fecha; o que sobe ou desce desliza (#261). O novo ainda não tem id: a chave
  // é a ordem entre os novos
  let novos = 0;
  const comChave = turnos.map((t, i) => ({ t, i, k: t.id || `novo-${novos++}` }));
  const lista = useRef<HTMLUListElement>(null);
  useDeslize(lista, '[data-card]', comChave.map((x) => x.k).join(','), true);
  return (
    <>
      <ul className="cfg-turnos" aria-label={DOS_TURNOS[qual].titulo} ref={lista}>
        <Vagas como="li" itens={comChave} chave={(x) => x.k}>
        {({ t, i, k }) => {
          const h = lerHorario(t.horario);
          const padrao = horarioNoPadrao(t.horario);
          return (
            <div className={`cfg-turno${t.id ? '' : ' novo'}`} data-card={k}>
              {podeMudar ? (
                <>
                  <span className="cfg-turno-ordem">
                    <button type="button" className="botao-icone pequeno" aria-label={`Subir ${t.nome || 'o turno'}`} disabled={i === 0} onClick={() => mover(i, i - 1)}>
                      <Icone nome="baixo" tam={13} style={{ transform: 'rotate(180deg)' }} />
                    </button>
                    <button type="button" className="botao-icone pequeno" aria-label={`Descer ${t.nome || 'o turno'}`} disabled={i === turnos.length - 1} onClick={() => mover(i, i + 1)}>
                      <Icone nome="baixo" tam={13} />
                    </button>
                  </span>
                  <input className="entrada-cad cfg-turno-nome" aria-label="Nome do turno" value={t.nome} placeholder="nome do turno" onChange={(e) => trocar(i, { nome: e.target.value })} />
                  <span className="cfg-turno-h">
                    <input
                      className="entrada-cad"
                      aria-label={`Horário padrão${t.nome ? ` de ${t.nome}` : ''}`}
                      value={t.horario}
                      placeholder="ex.: 6h às 15h"
                      spellCheck={false}
                      onChange={(e) => trocar(i, { horario: e.target.value })}
                      onBlur={() => padrao !== t.horario && trocar(i, { horario: padrao })}
                    />
                    <small className={h && !horarioEntendido(h) ? 'erro' : ''}>{!h ? 'sem horário' : horarioEntendido(h) ? (h.padrao !== t.horario.trim() ? `grava ${h.padrao}` : h.viraODia ? 'vira o dia' : '') : h.erro}</small>
                  </span>
                  <button type="button" className="botao-icone pequeno" aria-label={`Tirar ${t.nome || 'o turno'}`} title={DICA_DO_TIRAR[qual]} onClick={() => mudar(turnos.filter((_, k) => k !== i))}>
                    <Icone nome="fechar" tam={13} />
                  </button>
                </>
              ) : (
                <>
                  <b className="cfg-turno-nome">{t.nome}</b>
                  <span className="cfg-turno-h">{t.horario}</span>
                </>
              )}
            </div>
          );
        }}
        </Vagas>
      </ul>
      {podeMudar && (
        <div className="cfg-turnos-mais">
          <BotaoDeIncluir onClick={() => mudar([...turnos, { id: '', nome: '', horario: '' }])}>
            + Novo turno
          </BotaoDeIncluir>
        </div>
      )}
    </>
  );
}
