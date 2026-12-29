import { horarioEntendido, horarioNoPadrao, lerHorario, type TurnoDaEscala, horarioNaTela } from '../modelo/escala';
import { DOS_TURNOS, type QualTurno } from '../modelo/turnos';
import { useRef } from 'react';
import { Icone } from './icones';
import { useDeslize, Vagas } from './vagas';
import { BotaoDeIncluir } from './pecas';
import './turnosDaConfiguracao.css';

/* A lista das seções Turnos da edição (#124), Turnos da arte (#175) e Turnos de plantão (#384) da Configuração, como a das praças: cada turno com o nome e o horário padrão de uma
   posição nova (escrito de qualquer jeito, gravado no padrão), a ordem da grade (↑ ↓), tirar e "+ Novo turno". O
   que muda fica no rascunho da tela até "Conferir e salvar". O id do turno (que as posições guardam) não aparece: o
   nome muda sem mexer nas posições. No celular, só consulta. As listas são a mesma: só muda o nome da lista e
   a dica do tirar (os da arte ainda não estão em nenhum dia). Os códigos de versão (#442) usam a mesma lista, sem a
   ordem (a das versões é a de exibição) e sem a leitura do horário: o código no lugar do nome, o que quer dizer no
   lugar do horário. */

/** Os códigos de versão (#442): a mesma lista, com o código e o que quer dizer. */
type QualLista = QualTurno | 'versoes';

interface Props {
  /** qual das listas (#175, #442); sem dizer, a da edição */
  qual?: QualLista;
  turnos: TurnoDaEscala[];
  podeMudar: boolean;
  mudar: (turnos: TurnoDaEscala[]) => void;
}

const DICA_DO_TIRAR: Record<QualLista, string> = { edicao: 'Tirar (os dias já montados continuam com as posições)', arte: 'Tirar', plantao: 'Tirar (os plantões já marcados continuam com o horário)', versoes: 'Tirar (a claquete com ele fica com o código no nome)' };

/** Os textos de cada lista: o título, os campos e o incluir. */
const TEXTOS: Record<QualLista, { titulo: string; nome: string; vazio: string; segundo: string; exemplo: string; incluir: string }> = {
  edicao: { titulo: DOS_TURNOS.edicao.titulo, nome: 'Nome do turno', vazio: 'o turno', segundo: 'Horário padrão', exemplo: 'ex.: 6h às 15h', incluir: '+ Novo turno' },
  arte: { titulo: DOS_TURNOS.arte.titulo, nome: 'Nome do turno', vazio: 'o turno', segundo: 'Horário padrão', exemplo: 'ex.: 6h às 15h', incluir: '+ Novo turno' },
  plantao: { titulo: DOS_TURNOS.plantao.titulo, nome: 'Nome do turno', vazio: 'o turno', segundo: 'Horário padrão', exemplo: 'ex.: 6h às 15h', incluir: '+ Novo turno' },
  versoes: { titulo: 'Códigos de versão', nome: 'Código', vazio: 'o código', segundo: 'O que quer dizer', exemplo: 'ex.: prólogo', incluir: '+ Novo código' },
};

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
  const textos = TEXTOS[qual];
  const versoes = qual === 'versoes';
  return (
    <>
      <ul className={`cfg-turnos${versoes ? ' sem-ordem' : ''}`} aria-label={textos.titulo} ref={lista}>
        <Vagas como="li" itens={comChave} chave={(x) => x.k}>
        {({ t, i, k }) => {
          const h = versoes ? null : lerHorario(t.horario);
          const padrao = horarioNoPadrao(t.horario);
          return (
            <div className={`cfg-turno${t.id ? '' : ' novo'}`} data-card={k}>
              {podeMudar ? (
                <>
                  {!versoes && (
                    <span className="cfg-turno-ordem">
                      <button type="button" className="botao-icone pequeno" aria-label={`Subir ${t.nome || textos.vazio}`} disabled={i === 0} onClick={() => mover(i, i - 1)}>
                        <Icone nome="baixo" tam={13} style={{ transform: 'rotate(180deg)' }} />
                      </button>
                      <button type="button" className="botao-icone pequeno" aria-label={`Descer ${t.nome || textos.vazio}`} disabled={i === turnos.length - 1} onClick={() => mover(i, i + 1)}>
                        <Icone nome="baixo" tam={13} />
                      </button>
                    </span>
                  )}
                  <input className="entrada-cad cfg-turno-nome" aria-label={textos.nome} value={t.nome} placeholder={textos.nome.toLowerCase()} spellCheck={!versoes} onChange={(e) => trocar(i, { nome: versoes ? e.target.value.toUpperCase() : e.target.value })} />
                  <span className="cfg-turno-h">
                    <input
                      className="entrada-cad"
                      aria-label={`${textos.segundo}${t.nome ? ` de ${t.nome}` : ''}`}
                      value={t.horario}
                      placeholder={textos.exemplo}
                      spellCheck={versoes}
                      onChange={(e) => trocar(i, { horario: e.target.value })}
                      onBlur={() => !versoes && padrao !== t.horario && trocar(i, { horario: padrao })}
                    />
                    {!versoes && <small className={h && !horarioEntendido(h) ? 'erro' : ''}>{!h ? 'sem horário' : horarioEntendido(h) ? (h.padrao !== t.horario.trim() ? `grava ${h.padrao}` : h.viraODia ? 'vira o dia' : '') : h.erro}</small>}
                  </span>
                  <button type="button" className="botao-icone pequeno" aria-label={`Tirar ${t.nome || textos.vazio}`} title={DICA_DO_TIRAR[qual]} onClick={() => mudar(turnos.filter((_, k) => k !== i))}>
                    <Icone nome="lixo" tam={13} />
                  </button>
                </>
              ) : (
                <>
                  <b className="cfg-turno-nome">{t.nome}</b>
                  <span className="cfg-turno-h">{horarioNaTela(t.horario)}</span>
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
            {textos.incluir}
          </BotaoDeIncluir>
        </div>
      )}
    </>
  );
}
