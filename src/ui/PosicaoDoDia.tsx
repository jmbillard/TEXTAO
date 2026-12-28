/* Uma posição do dia no Montar a pauta: a pessoa (a pílula do app) e, sozinho na ponta direita, o horário; embaixo do
   nome, a ilha; depois as claquetes, um card cada uma, com as infos dentro; os avisos e o "+ aviso", onde o aviso entra;
   e a lixeira na ponta da última linha. As demandas são só claquetes escolhidas das Produções (#199, ADR 0008) e as infos
   delas, em texto; o que o PROMeiro entendeu fica na dica do card, e a falta da data, que pede conserto, à vista. */
import { useContext, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { nomeCurto, nomeNoDia } from '../modelo/cardResumido';
import { horarioNaTela, horarioEntendido, horarioNoPadrao, lerDemanda, lerHorario, situacaoNoDia, type PosicaoDaEscala, type SituacaoNoDia, type TurnoDaEscala } from '../modelo/escala';
import { rotuloDaIlha, type Ilha } from '../modelo/ilhas';
import { nomeComparavel } from '../modelo/ligarPeloNome';
import { infoNoPadrao } from '../modelo/pauta';
import { NomeDaClaquete } from './Apelido';
import { CampoDaIlha } from './CampoDaIlha';
import { Alca, bateNaBusca, BuscaNoMontar, EscolherDestino, motivoEscrito, SoParaLer, TravaDaClaquete, VersoesNoMontar, type Arraste, type Destino } from './ColunaDaPauta';
import { Icone } from './icones';
import { BotaoDeIncluir, CampoQueQuebra } from './pecas';
import { DIAS_DA_SEMANA, partes } from './pecasDaPauta';
import { Bolinha, PessoaNoCard } from './pecasDoCard';
import { TextoDaBolinha } from './TextoDaBolinha';
import './posicaoDoDia.css';

/** Onde o foco vai depois de desenhar: um campo de uma posição (e, nas infos e nos avisos, a linha). */
export type Foco = { posicao: string; campo: 'editor' | 'ilha' | 'horario' | 'demanda' | 'aviso'; demanda?: string; aviso?: string } | null;
type Demanda = PosicaoDaEscala['demandas'][number];
/** As duas listas da posição de que se apaga uma linha: as infos moram nas demandas. */
export type ListaDaPosicao = 'demandas' | 'avisos';

/** O que a posição pede à tela, pelo id dela. As funções não mudam entre os desenhos: a posição que não mudou não se
    redesenha quando a pessoa digita em outra. */
export interface AcoesDaPosicao {
  mudar: (id: string, f: (p: PosicaoDaEscala) => PosicaoDaEscala) => void;
  tirar: (id: string) => void;
  /** apaga uma info ou um aviso (o que tinha texto volta pelo Desfazer) */
  apagar: (id: string, lista: ListaDaPosicao, item: string) => void;
  focar: (f: Foco) => void;
  mover: (demanda: string, destino: string) => void;
}

export const novoId = (prefixo: string) => `${prefixo}-${(crypto.randomUUID?.() ?? Math.random().toString(36).slice(2) + Date.now().toString(36)).slice(0, 24)}`;
/** Uma linha nova (a info ou o aviso), vazia, para digitar; a vazia não é gravada. */
const linhaVazia = (prefixo: 'd' | 'a') => ({ id: novoId(prefixo), texto: '' });
/** A demanda é uma claquete (a escolhida das Produções); o resto é info (ou a tarefa de um rascunho de antes do #199). */
const ehClaquete = (texto: string, dia: string) => lerDemanda(texto, dia).tipo === 'claquete';
const minutosEscritos = (min: number) => `${Math.floor(min / 60)}h${min % 60 ? String(min % 60).padStart(2, '0') : ''}`;
const nomeDoTurno = (turnos: readonly TurnoDaEscala[], id: string) => turnos.find((t) => t.id === id)?.nome.toLowerCase() ?? id;
const textoDaSituacao = (s: SituacaoNoDia, turnos: readonly TurnoDaEscala[]) => (s.tipo === 'livre' ? 'livre' : `já na ${s.turnos.map((t) => nomeDoTurno(turnos, t)).join(' e na ')}`);
const semEspacoAMais = (texto: string) => texto.trim().replace(/\s+/g, ' ');

interface Props {
  p: PosicaoDaEscala;
  dia: string;
  /** o editor, o turno e a ilha de cada posição do dia: só muda quando um deles muda */
  escala: readonly PosicaoDaEscala[];
  turnos: readonly TurnoDaEscala[];
  editores: readonly string[];
  /** os primeiros nomes de mais de uma pessoa: a pílula leva a inicial do último */
  xaras: ReadonlySet<string>;
  ilhas: readonly Ilha[];
  costume: Readonly<Record<string, string>>;
  acoes: AcoesDaPosicao;
  /** o motivo de cada demanda que o Distribuir pôs (#151), pela posição e pelo id ("posicao|id") */
  motivos: ReadonlyMap<string, string>;
  /** a claquete que acabou de chegar (#199): o sopro do laranja */
  chegou: string | null;
  /** a pauta (as claquetes e os avisos) e a escala (o editor, a ilha, o horário e tirar a posição), #373 */
  pode: { pauta: boolean; escala: boolean };
  arraste: Arraste;
  /** para onde cada claquete da posição pode ir (#163) */
  destinos: readonly Destino[];
}

export function PosicaoDoDia({ p, dia, escala, turnos, editores, xaras, ilhas, costume, acoes, motivos, chegou, pode, arraste, destinos }: Props) {
  const trava = useContext(TravaDaClaquete);
  const termo = useContext(BuscaNoMontar);
  const versoesDoTexto = useContext(VersoesNoMontar);
  const { focar } = acoes;
  const mudar = (f: (p: PosicaoDaEscala) => PosicaoDaEscala) => acoes.mudar(p.id, f);
  const grupos = emGrupos(p.demandas, dia).map((g) => ({ ...g, trava: g.claquete ? trava(g.claquete.texto) : null }));
  const travaDaPosicao = grupos.find((g) => g.trava)?.trava ?? null;
  const foraDaBusca = (texto: string) => !!termo && !bateNaBusca(termo, texto, versoesDoTexto(texto));

  /** As infos da posição (#199), na ordem da tela: as setas andam só entre elas. */
  const infos = grupos.flatMap((g) => g.infos);
  const naInfo = (d: Demanda): Foco => ({ posicao: p.id, campo: 'demanda', demanda: d.id });
  const noAviso = (a: { id: string }): Foco => ({ posicao: p.id, campo: 'aviso', aviso: a.id });
  const noHorario: Foco = { posicao: p.id, campo: 'horario' };
  const primeiroAviso = p.avisos.length ? noAviso(p.avisos[0]) : null;

  /** Abre uma linha nova depois de `depoisDe` (sem ele, na frente), com o foco nela; a info de cima vai para o padrão. */
  const novaLinha = (lista: ListaDaPosicao, depoisDe: string | undefined) => {
    const nova = linhaVazia(lista === 'avisos' ? 'a' : 'd');
    mudar((x) => {
      const linhas = lista === 'avisos' ? x.avisos : x.demandas.map((d) => (d.id === depoisDe && !ehClaquete(d.texto, dia) ? { ...d, texto: infoNoPadrao(d.texto) } : d));
      const onde = linhas.findIndex((l) => l.id === depoisDe) + 1;
      return { ...x, [lista]: [...linhas.slice(0, onde), nova, ...linhas.slice(onde)] };
    });
    focar(lista === 'avisos' ? noAviso(nova) : naInfo(nova));
  };
  /**
   * O teclado da info e do aviso: Enter abre outra linha, as setas andam (das infos para os avisos e de volta, e da
   * primeira para o horário) e o Backspace na vazia a apaga e volta para a vizinha.
   */
  const tecla = (e: KeyboardEvent<HTMLTextAreaElement>, lista: ListaDaPosicao, linha: { id: string }) => {
    const linhas: readonly { id: string }[] = lista === 'avisos' ? p.avisos : infos;
    const i = linhas.findIndex((l) => l.id === linha.id);
    const naLinha = (l: { id: string }) => (lista === 'avisos' ? noAviso(l) : naInfo(l as Demanda));
    const antes = linhas[i - 1] ? naLinha(linhas[i - 1]) : lista === 'avisos' && infos.length ? naInfo(infos[infos.length - 1]) : noHorario;
    const depois = linhas[i + 1] ? naLinha(linhas[i + 1]) : lista === 'demandas' ? primeiroAviso : null;
    if (e.key === 'Enter') novaLinha(lista, linha.id);
    else if (e.key === 'ArrowUp') focar(antes);
    else if (e.key === 'ArrowDown' && depois) focar(depois);
    else if (e.key === 'Backspace' && !e.currentTarget.value) {
      focar(linhas[i - 1] || !linhas[i + 1] ? antes : depois);
      acoes.apagar(p.id, lista, linha.id);
    } else return;
    e.preventDefault();
  };
  const texto = (lista: ListaDaPosicao, id: string, novo: string) => mudar((x) => ({ ...x, [lista]: x[lista].map((l) => (l.id === id ? { ...l, texto: novo } : l)) }));

  const chegando = arraste.arrastado && arraste.arrastado.tipo !== 'pessoa';
  const sobreAqui = arraste.sobre.split(':')[1] === p.id && /^(posicao|demanda):/.test(arraste.sobre);
  const nome = p.editor.trim();
  const ilha = ilhas.find((x) => x.id === p.ilha);
  const situacao = nome ? situacaoNoDia(nome, escala, p.id) : null;
  const cadastrado = !nome || editores.some((e) => nomeComparavel(e) === nomeComparavel(nome));
  return (
    <li className="montar-celula" data-recebe={sobreAqui ? 'sobre' : undefined} data-posicao-id={p.id} data-solta={`posicao:${p.id}`}>
      <EditorDaPosicao
        p={p}
        escala={escala}
        turnos={turnos}
        editores={editores}
        xaras={xaras}
        papel={['Editor', ilha && rotuloDaIlha(ilha), horarioNaTela(p.horario)].filter(Boolean).join(' · ')}
        soLer={!pode.escala}
        // a vaga que o Repetir deixou (#129) perde o motivo quando ganha editor
        mudar={(editor) => mudar(({ vaga, ...x }) => ({ ...x, editor, ...(vaga && !editor.trim() ? { vaga } : {}) }))}
        depois={() => focar({ posicao: p.id, campo: 'ilha' })}
      />
      {/* a linha da ilha tem altura fixa: os alertas entram nela, sem descer as claquetes */}
      <div className="montar-sub">
        <CampoDaIlha p={p} posicoes={escala} turnos={turnos} ilhas={ilhas} costume={costume} mudar={(nova) => mudar((x) => ({ ...x, ilha: nova }))} depois={() => focar(noHorario)} antes={() => focar({ posicao: p.id, campo: 'editor' })} soLer={!pode.escala} />
        {situacao?.tipo === 'escalado' && (
          <span className="montar-alerta" title={`${nome}: ${textoDaSituacao(situacao, turnos)}`}>
            {textoDaSituacao(situacao, turnos)}
          </span>
        )}
        {!cadastrado && <span className="montar-tag" title="Não está nos Cadastros: fica pendente, para um administrador cadastrar ou ligar a quem já existe">nome novo</span>}
        {p.vaga && !nome && (
          <span className="montar-vaga">
            <b>vaga</b> · {p.vaga}
          </span>
        )}
      </div>
      <HorarioDaPosicao p={p} soLer={!pode.escala} mudar={(horario) => mudar((x) => ({ ...x, horario }))} antes={() => focar({ posicao: p.id, campo: 'ilha' })} depois={() => focar(infos.length ? naInfo(infos[0]) : primeiroAviso)} />
      <ul className="montar-demandas" aria-label="Claquetes">
        {grupos.map((g) => {
          const daClaquete = g.infos.map((d) => (
            <LinhaDaInfo key={d.id} posicao={p.id} d={d} travada={!!g.trava} fora={foraDaBusca(d.texto)} sobre={arraste.sobre === `demanda:${p.id}:${d.id}`} mudar={(t) => texto('demandas', d.id, t)} tecla={(e) => tecla(e, 'demandas', d)} apagar={() => acoes.apagar(p.id, 'demandas', d.id)} />
          ));
          // a info sem claquete em cima (de um rascunho antigo) fica num card só dela
          if (!g.claquete)
            return (
              <li key={g.infos[0].id} className="montar-demanda so-infos" data-demanda-id={g.infos[0].id}>
                {daClaquete}
              </li>
            );
          const d = g.claquete;
          const ultima = g.infos[g.infos.length - 1] ?? d;
          return (
            <CardDaClaquete key={d.id} posicao={p.id} d={d} dia={dia} motivo={motivos.get(`${p.id}|${d.id}`)} travada={g.trava} calada={!pode.pauta} fora={[d, ...g.infos].every((x) => foraDaBusca(x.texto))} chegou={chegou === d.id} maisInfo={() => novaLinha('demandas', ultima.id)} arraste={arraste} destinos={destinos} mover={acoes.mover}>
              {daClaquete}
            </CardDaClaquete>
          );
        })}
        {!p.demandas.length && <li className="montar-solte">{chegando ? 'solte aqui' : 'sem claquete'}</li>}
      </ul>
      {p.avisos.length > 0 && (
        <ul className="montar-avisos" aria-label="Avisos">
          {p.avisos.map((a) => (
            <li key={a.id}>
              <span aria-hidden="true">⚑</span>
              <CampoQueQuebra data-posicao={p.id} data-campo="aviso" data-aviso={a.id} value={a.texto} placeholder="aviso para o editor" aria-label="Aviso" title={pode.pauta ? 'Enter: outro aviso. Backspace no aviso vazio: apaga' : undefined} maxLength={200} readOnly={!pode.pauta} onChange={(t) => texto('avisos', a.id, t)} onBlur={(e) => pode.pauta && !e.target.value.trim() && acoes.apagar(p.id, 'avisos', a.id)} onKeyDown={pode.pauta ? (e) => tecla(e, 'avisos', a) : undefined} />
              {pode.pauta && <Apagar rotulo="Apagar o aviso" fazer={() => acoes.apagar(p.id, 'avisos', a.id)} />}
            </li>
          ))}
        </ul>
      )}
      {(pode.pauta || pode.escala) && (
        <div className={`montar-pe${pode.pauta ? '' : ' so-a-lixeira'}`}>
          {pode.pauta && <BotaoDeIncluir onClick={() => novaLinha('avisos', p.avisos[p.avisos.length - 1]?.id)}>+ aviso</BotaoDeIncluir>}
          {/* a posição com claquete de outra praça (#212) não sai: tirar levaria a claquete junto */}
          {pode.escala && (
            <button type="button" className="botao-icone pequeno montar-tirar" title={travaDaPosicao ? `Tem claquete de outra praça. ${motivoEscrito(travaDaPosicao)}.` : 'Tirar esta posição'} aria-label={`Tirar a posição de ${nome || 'ninguém'}`} disabled={!!travaDaPosicao} onClick={() => acoes.tirar(p.id)}>
              <Icone nome="lixo" tam={14} />
            </button>
          )}
        </div>
      )}
    </li>
  );
}

/** As claquetes da posição, cada uma com as infos dela (a info é da claquete de cima, #199). */
function emGrupos(demandas: readonly Demanda[], dia: string) {
  const grupos: { claquete: Demanda | null; infos: Demanda[] }[] = [];
  for (const d of demandas) {
    if (ehClaquete(d.texto, dia)) grupos.push({ claquete: d, infos: [] });
    else if (grupos.length) grupos[grupos.length - 1].infos.push(d);
    else grupos.push({ claquete: null, infos: [d] });
  }
  return grupos;
}

/** O horário, escrito de qualquer jeito e gravado no padrão. Com o foco nele, o balão diz o que grava, a duração e se vira
    o dia; o que não é horário fica dito mesmo sem o foco. */
function HorarioDaPosicao({ p, soLer, mudar, antes, depois }: { p: PosicaoDaEscala; soLer: boolean; mudar: (horario: string) => void; antes: () => void; depois: () => void }) {
  const [comFoco, setComFoco] = useState(false);
  const lido = lerHorario(p.horario);
  const entendido = lido && horarioEntendido(lido) ? lido : null;
  const erro = lido && !horarioEntendido(lido) ? lido.erro : '';
  const duracao = entendido ? `${minutosEscritos(entendido.minutos)}${entendido.viraODia ? ', vira o dia' : ''}` : '';
  const grava = entendido && entendido.padrao !== p.horario.trim() ? `grava ${entendido.padrao}` : '';
  const noBalao = erro || [grava, comFoco && duracao].filter(Boolean).join(' · ');
  return (
    <>
      <label className="montar-horario" title={duracao || undefined}>
        <Icone nome="relogio" tam={14} />
        <input
          className="montar-in hora"
          data-posicao={p.id}
          data-campo="horario"
          value={p.horario}
          placeholder="horário"
          spellCheck={false}
          autoComplete="off"
          aria-label="Horário"
          readOnly={soLer}
          size={Math.max(7, p.horario.length)}
          onChange={(e) => mudar(e.target.value)}
          onFocus={() => setComFoco(true)}
          onBlur={(e) => {
            setComFoco(false);
            if (!soLer && horarioNoPadrao(e.target.value) !== e.target.value) mudar(horarioNoPadrao(e.target.value));
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === 'ArrowDown') depois();
            else if (e.key === 'ArrowUp') antes();
            else return;
            e.preventDefault();
          }}
        />
      </label>
      {noBalao && <span className={`montar-da-hora${erro ? ' montar-alerta' : ''}`}>{noBalao}</span>}
    </>
  );
}

/** A claquete da posição (#199), num card: o nome com o código das versões, o botão da info, o "Mover para…" e as infos
    dela embaixo. A escolhida das Produções não se edita. */
function CardDaClaquete({ posicao, d, dia, motivo, travada, calada, fora, chegou, maisInfo, arraste, destinos, mover, children }: { posicao: string; d: Demanda; dia: string; motivo?: string; travada: string | null; /** quem não monta a pauta não lê o motivo em cada card: a tela já diz uma vez */ calada: boolean; fora: boolean; chegou: boolean; maisInfo: () => void; arraste: Arraste; destinos: readonly Destino[]; mover: (id: string, destino: string) => void; children: ReactNode }) {
  const versoes = useContext(VersoesNoMontar)(d.texto);
  const l = lerDemanda(d.texto, dia);
  const data = l.tipo === 'claquete' ? l.data : null;
  const quando = data ? `${DIAS_DA_SEMANA[partes(data).semana]} ${partes(data).dia}/${partes(data).mes + 1}` : '';
  const leitura = l.tipo === 'claquete' && quando ? `${l.atracao} · ${quando}` : undefined;
  const indo = arraste.arrastado?.tipo === 'demanda' && arraste.arrastado.id === d.id;
  const solta = `demanda:${posicao}:${d.id}`;
  const motivoNaTela = travada && !calada ? travada : null;
  return (
    <li
      className={`montar-demanda t-claquete${travada ? ' travada' : ' arrastavel'}${chegou ? ' m-chegou' : ''}${indo ? ' indo' : ''}${arraste.sobre === solta ? ' antes' : ''}${motivo ? ' distribuida' : ''}${fora ? ' fora-da-busca' : ''}`}
      title={motivo ? `Distribuída: ${motivo}` : leitura}
      data-solta={solta}
      data-demanda-id={d.id}
      onPointerDown={travada ? undefined : arraste.iniciar({ tipo: 'demanda', id: d.id })}
    >
      <div className="montar-demanda-topo">
        {!travada && <Alca />}
        {/* o foco do "Corrigir" da conferência cai aqui: a claquete não é campo */}
        <span className="montar-claquete" tabIndex={0} data-posicao={posicao} data-campo="demanda" data-demanda={d.id}>
          <NomeDaClaquete naPauta nome={d.texto} versoes={versoes} deQueTexto="da claquete" />
        </span>
        {!travada && (
          <span className="montar-demanda-acoes">
            <button type="button" className="botao-icone pequeno montar-mais-info" title="Escrever uma info para o editor" aria-label={`Uma info em ${d.texto.trim()}`} onClick={maisInfo}>
              <Icone nome="comentario" tam={15} />
            </button>
            <EscolherDestino className="montar-mover" titulo={`Mover ${d.texto.trim()} para…`} nota={quando || undefined} destinos={destinos} escolher={(v) => mover(d.id, v)} />
          </span>
        )}
      </div>
      {(!data || motivoNaTela) && (
        <span className="montar-nota">
          {!data && <span className="montar-alerta">sem data</span>}
          {motivoNaTela && <SoParaLer motivo={motivoNaTela} />}
        </span>
      )}
      {children}
    </li>
  );
}

/** O "×" de uma info ou de um aviso, na ponta da linha, como o das claquetes de "Para distribuir". */
const Apagar = ({ rotulo, fazer }: { rotulo: string; fazer: () => void }) => (
  <button type="button" className="botao-icone pequeno montar-apagar" title={rotulo} aria-label={rotulo} onClick={fazer}>
    <Icone nome="fechar" tam={13} />
  </button>
);

/** Uma info para o editor (#199), presa à claquete de cima. A que o PROMeiro não leria como info (iria como tarefa, fora
    da Pauta) ganha "OBS:" na frente ao sair do campo; a que fica vazia some. A da claquete de outra praça só se lê. */
function LinhaDaInfo({ posicao, d, travada, fora, sobre, mudar, tecla, apagar }: { posicao: string; d: Demanda; travada: boolean; fora: boolean; sobre: boolean; mudar: (t: string) => void; tecla: (e: KeyboardEvent<HTMLTextAreaElement>) => void; apagar: () => void }) {
  const aoEntrar = useRef(d.texto);
  return (
    <div className={`montar-info${fora ? ' fora-da-busca' : ''}${sobre ? ' antes' : ''}`} data-solta={`demanda:${posicao}:${d.id}`}>
      <span className="montar-info-marca" aria-hidden="true">
        info
      </span>
      <CampoQueQuebra
        data-posicao={posicao}
        data-campo="demanda"
        data-demanda={d.id}
        value={d.texto}
        placeholder="info para o editor"
        aria-label="Info para o editor"
        title={travada ? undefined : 'Enter: outra info. Backspace na info vazia: apaga'}
        maxLength={200}
        readOnly={travada}
        onFocus={() => (aoEntrar.current = d.texto)}
        onChange={mudar}
        onBlur={(e) => {
          if (travada) return;
          const texto = e.target.value;
          if (!texto.trim()) apagar();
          else if (texto !== aoEntrar.current && infoNoPadrao(texto) !== texto) mudar(infoNoPadrao(texto));
        }}
        onKeyDown={travada ? undefined : tecla}
      />
      {!travada && <Apagar rotulo="Apagar a info" fazer={apagar} />}
    </div>
  );
}

interface PropsDoEditor {
  p: PosicaoDaEscala;
  escala: readonly PosicaoDaEscala[];
  turnos: readonly TurnoDaEscala[];
  editores: readonly string[];
  xaras: ReadonlySet<string>;
  mudar: (editor: string) => void;
  /** Enter: vai ao campo seguinte */
  depois: () => void;
  soLer: boolean;
}

/**
 * O editor da posição: a pílula do app, com o "Trocar o editor" no balão. Trocar (ou digitar com o foco nela) abre o
 * campo com a lista no mesmo lugar; sem editor, o campo já está aberto. A caixa leva o `data-campo`, para o foco pedido
 * pela tela (a posição nova, o "Corrigir" da conferência) abrir o campo.
 */
function EditorDaPosicao({ papel, ...campo }: PropsDoEditor & { papel: string }) {
  const { p, soLer, xaras } = campo;
  const caixa = useRef<HTMLSpanElement>(null);
  const [editando, setEditando] = useState(false);
  const nome = p.editor.trim();
  useLayoutEffect(() => {
    if (editando) caixa.current?.querySelector('input')?.select();
  }, [editando]);
  const trocar = () => setEditando(true);
  if (nome && !editando)
    return (
      <span
        className="montar-quem"
        data-posicao={p.id}
        data-campo="editor"
        tabIndex={-1}
        onFocus={(e) => e.target === e.currentTarget && !soLer && trocar()}
        onKeyDown={(e) => {
          if (soLer || e.key.length !== 1 || e.key === ' ' || e.ctrlKey || e.metaKey || e.altKey || !(e.target as HTMLElement).matches('.cu-pessoa')) return;
          // o campo abre com o nome escolhido: a letra digitada entra no lugar dele
          flushSync(trocar);
        }}
      >
        <PessoaNoCard p={{ nome, email: '', papel }} neutra xara={xaras.has(nomeCurto(nome))} trocar={soLer ? undefined : { rotulo: 'Trocar o editor', fazer: trocar }} />
        {!soLer && (
          <button type="button" className="botao-icone pequeno montar-trocar" title="Trocar o editor" aria-label={`Trocar ${nome}`} onClick={trocar}>
            <Icone nome="baixo" tam={14} />
          </button>
        )}
      </span>
    );
  return (
    <span ref={caixa} className="montar-quem escolhendo" onFocus={trocar} onBlur={() => setEditando(false)}>
      {nome ? (
        <Bolinha p={{ nome, email: '', papel: 'Editor' }} neutra />
      ) : (
        <span className="cu-bolinha neutra" aria-hidden="true">
          <Icone nome="pessoa" tam={13} />
        </span>
      )}
      <CampoDoEditor {...campo} />
    </span>
  );
}

/** As opções da lista dos editores: os cadastrados que casam com o que foi escrito, os livres primeiro. */
function opcoesDoEditor(escrito: string, p: PosicaoDaEscala, escala: readonly PosicaoDaEscala[], editores: readonly string[]) {
  const q = nomeComparavel(escrito);
  const casa = (nome: string) => !q || nomeComparavel(nome).startsWith(q) || nomeComparavel(nome).split(' ').some((w) => w.startsWith(q));
  return editores
    .filter(casa)
    .map((nome) => ({ nome, situacao: situacaoNoDia(nome, escala, p.id) }))
    .sort((a, b) => Number(a.situacao.tipo !== 'livre') - Number(b.situacao.tipo !== 'livre'));
}

/** A altura da lista dos editores: sem isso embaixo do campo, ela abre para cima. */
const ALTURA_DA_LISTA = 330;

/**
 * O campo do editor, com a lista dos cadastrados (a situação de cada um no dia), pelo teclado. O nome que não está na
 * lista ganha, no fim dela, o "usar como nome novo" (#132): fica como foi escrito, publica assim e aparece nos Cadastros
 * como pendente, para um administrador cadastrar ou ligar a quem já existe.
 */
function CampoDoEditor({ p, escala, turnos, editores, xaras, mudar, depois, soLer }: PropsDoEditor) {
  const [aberta, setAberta] = useState(false);
  // filtrar: a pessoa digitou desde que entrou no campo (antes disso, a lista mostra todos)
  const [filtrar, setFiltrar] = useState(false);
  const [ativo, setAtivo] = useState(0);
  const opcoes = aberta ? opcoesDoEditor(filtrar ? p.editor : '', p, escala, editores) : [];
  const escrito = semEspacoAMais(p.editor);
  const nomeNovo = aberta && filtrar && !!escrito && !editores.some((e) => nomeComparavel(e) === nomeComparavel(escrito));
  // a última opção, depois dos cadastrados, é o nome novo
  const total = opcoes.length + (nomeNovo ? 1 : 0);
  const i = Math.min(ativo, Math.max(0, total - 1));
  const noNomeNovo = nomeNovo && i === opcoes.length;
  const escolher = (nome: string) => {
    mudar(nome);
    setAberta(false);
    setFiltrar(false);
  };
  const lista = `editores-${p.id}`;
  const caixa = useRef<HTMLDivElement>(null);
  const [paraCima, setParaCima] = useState(false);
  useLayoutEffect(() => {
    const r = aberta && caixa.current?.getBoundingClientRect();
    if (r) setParaCima(r.bottom + ALTURA_DA_LISTA > window.innerHeight && r.top > ALTURA_DA_LISTA);
  }, [aberta]);
  return (
    <div className="montar-campo" ref={caixa}>
      <input
        className={`montar-in editor${p.editor ? '' : ' sem-editor'}`}
        data-posicao={p.id}
        data-campo="editor"
        value={p.editor}
        placeholder="sem editor"
        spellCheck={false}
        autoComplete="off"
        // o "Trocar o editor" abre o campo para escrever
        autoFocus={!!p.editor}
        aria-label="Editor"
        role="combobox"
        aria-expanded={aberta && total > 0}
        aria-controls={lista}
        aria-autocomplete="list"
        readOnly={soLer}
        onFocus={() => !soLer && (setAberta(true), setFiltrar(false), setAtivo(0))}
        onBlur={() => !soLer && (setAberta(false), p.editor !== escrito && mudar(escrito))}
        onChange={(e) => (mudar(e.target.value), setAberta(true), setFiltrar(true), setAtivo(0))}
        onKeyDown={(e) => {
          if (soLer) return;
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            if (!aberta) return setAberta(true);
            setAtivo(Math.max(0, Math.min(total - 1, i + (e.key === 'ArrowDown' ? 1 : -1))));
          } else if (e.key === 'Escape') {
            setAberta(false);
          } else if (e.key === 'Enter') {
            e.preventDefault();
            if (aberta && total && (filtrar || !p.editor)) escolher(noNomeNovo ? escrito : opcoes[i].nome);
            depois();
          } else if (e.key === 'Tab' && !e.shiftKey && aberta && filtrar && escrito && total && (noNomeNovo || nomeComparavel(opcoes[i].nome) !== nomeComparavel(p.editor))) {
            // Tab completa com a opção da lista (e segue para a ilha); no nome novo, fica o escrito
            escolher(noNomeNovo ? escrito : opcoes[i].nome);
          }
        }}
      />
      {aberta && total > 0 && (
        <div className={`menu montar-lista lista-editores${paraCima ? ' para-cima' : ''}`} id={lista} role="listbox" aria-label="Editores cadastrados">
          {opcoes.map((o, k) => (
            // o mousedown escolhe sem tirar o foco do campo
            <div key={o.nome} role="option" aria-selected={k === i} className={`menu-item${k === i ? ' ativo' : ''}`} title={o.nome} onMouseDown={(e) => (e.preventDefault(), escolher(o.nome))}>
              <Bolinha p={{ nome: o.nome, email: '', papel: 'Editor' }} neutra />
              <strong>{nomeNoDia(o.nome, xaras)}</strong>
              <small className={o.situacao.tipo === 'livre' ? '' : 'escalado'}>{textoDaSituacao(o.situacao, turnos)}</small>
            </div>
          ))}
          {nomeNovo && (
            <div role="option" aria-selected={noNomeNovo} className={`menu-item montar-nome-novo${noNomeNovo ? ' ativo' : ''}`} onMouseDown={(e) => (e.preventDefault(), escolher(escrito))}>
              <span className="cu-bolinha neutra" aria-hidden="true"><TextoDaBolinha texto="+" /></span>
              <span className="menu-texto">
                <strong>usar “{escrito}” como nome novo</strong>
                <small>fica pendente nos Cadastros</small>
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
