import { DIAS_DA_SEMANA, ORDEM_NA_TELA, horaNoPadrao, type HorarioDoCartao } from '../modelo/horariosDoCartao';
import type { CartaoDoTeamsDaConfiguracao } from '../dados/armazenamento';
import { EscolhaNoBalao } from './BalaoDeEscolha';
import { Icone } from './icones';
import { BotaoDeIncluir } from './pecas';
import { TextoDaBolinha } from './TextoDaBolinha';
import { horaCurta } from '../modelo/prazo';
import './cartaoDoTeamsDaConfiguracao.css';

/* A seção "Cartão do Teams" da Configuração (#135): a linha de estado (o endereço que falta na Configuração › Teams,
   #388, ou o último
   envio) e a lista dos horários, como a dos turnos: cada horário com a hora (no relógio de São Paulo), os dias da
   semana e a pauta que leva (a de hoje ou a de amanhã); tirar e "+ Novo horário". O que muda fica no rascunho da tela
   até "Conferir e salvar". No celular, só consulta. */

const LETRA = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
/** As duas pautas que o cartão pode mandar (#264: na EscolhaNoBalao, no lugar do <select>). */
const PAUTAS_DO_CARTAO = [
  { id: 'hoje', nome: 'a pauta de hoje' },
  { id: 'amanha', nome: 'a pauta de amanhã' },
];

/** "27/11 às 7h29" (no relógio de quem olha: a equipe está em São Paulo). */
function quando(iso: string) {
  const d = new Date(iso);
  const dia = d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
  const hora = horaCurta(d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }));
  return `${dia} às ${hora}`;
}

/** A hora digitada no nome do botão: na forma da tela quando já é uma hora, como está enquanto se digita. */
const horaDita = (h: string) => (/^\d{1,2}:\d\d$/.test(h) ? horaCurta(h) : h || 'horas');

/** A linha de estado: o endereço que falta na Configuração › Teams (nada é mandado), ou o último envio. */
export function EstadoDoCartao({ teams }: { teams: CartaoDoTeamsDaConfiguracao }) {
  if (teams.falta.length)
    return (
      <p className="cfg-teams-estado falta" role="status">
        <Icone nome="atencao" tam={14} /> Falta o endereço do cartão da pauta na Configuração › Teams: nenhum cartão vai ao Teams.
      </p>
    );
  const u = teams.ultimo;
  return (
    <p className={`cfg-teams-estado ${u && !u.ok ? 'falta' : ''}`} role="status">
      {!u
        ? 'Ligado. Nenhum cartão mandado ainda.'
        : `Último cartão: ${u.tipo === 'alterada' ? 'pauta alterada' : 'pauta'} de ${u.dia.slice(8, 10)}/${u.dia.slice(5, 7)}, ${quando(u.em)}${u.ok ? '.' : ` — não foi (${u.erro ?? 'o Teams não respondeu'}); tenta de novo no minuto seguinte.`}`}
    </p>
  );
}

interface Props {
  horarios: HorarioDoCartao[];
  podeMudar: boolean;
  mudar: (horarios: HorarioDoCartao[]) => void;
}

export function ListaDosHorarios({ horarios, podeMudar, mudar }: Props) {
  const trocar = (i: number, m: Partial<HorarioDoCartao>) => mudar(horarios.map((h, k) => (k === i ? { ...h, ...m } : h)));
  const alternar = (i: number, d: number) => {
    const dias = horarios[i].dias.includes(d) ? horarios[i].dias.filter((x) => x !== d) : [...horarios[i].dias, d].sort((a, b) => a - b);
    trocar(i, { dias });
  };
  return (
    <>
      {horarios.length ? (
        <ul className="cfg-teams" aria-label="Horários do cartão">
          {horarios.map((h, i) => (
            <li key={i} className="cfg-teams-h">
              {podeMudar ? (
                <>
                  <input
                    className="entrada-cad cfg-teams-hora"
                    aria-label="Hora do cartão"
                    value={h.hora}
                    placeholder="7:29"
                    spellCheck={false}
                    onChange={(e) => trocar(i, { hora: e.target.value })}
                    onBlur={() => horaNoPadrao(h.hora) !== h.hora && trocar(i, { hora: horaNoPadrao(h.hora) })}
                  />
                  <span className="cfg-teams-dias" role="group" aria-label={`Dias das ${horaDita(h.hora)}`}>
                    {ORDEM_NA_TELA.map((d) => (
                      <button key={d} type="button" className="cfg-teams-dia" aria-pressed={h.dias.includes(d)} aria-label={DIAS_DA_SEMANA[d]} title={DIAS_DA_SEMANA[d]} onClick={() => alternar(i, d)}>
                        <TextoDaBolinha texto={LETRA[d]} />
                      </button>
                    ))}
                  </span>
                  <EscolhaNoBalao className="cfg-teams-pauta" rotulo={`Pauta das ${horaDita(h.hora)}`} titulo="Pauta do cartão" valor={h.pauta} opcoes={PAUTAS_DO_CARTAO} escolher={(v) => trocar(i, { pauta: v === 'amanha' ? 'amanha' : 'hoje' })} />
                  <button type="button" className="botao-icone pequeno" aria-label={`Tirar as ${horaDita(h.hora)}`} onClick={() => mudar(horarios.filter((_, k) => k !== i))}>
                    <Icone nome="lixo" tam={13} />
                  </button>
                </>
              ) : (
                <>
                  <b className="cfg-teams-hora">{horaCurta(h.hora)}</b>
                  <span className="cfg-teams-dias">{ORDEM_NA_TELA.filter((d) => h.dias.includes(d)).map((d) => DIAS_DA_SEMANA[d].slice(0, 3)).join(', ')}</span>
                  <span className="cfg-teams-pauta">{h.pauta === 'amanha' ? 'a pauta de amanhã' : 'a pauta de hoje'}</span>
                </>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="cfg-teams-vazio">Nenhum horário: o cartão não vai ao Teams.</p>
      )}
      {podeMudar && (
        <div className="cfg-teams-mais">
          <BotaoDeIncluir onClick={() => mudar([...horarios, { hora: '', dias: [1, 2, 3, 4, 5], pauta: 'hoje' }])}>
            + Novo horário
          </BotaoDeIncluir>
        </div>
      )}
    </>
  );
}
