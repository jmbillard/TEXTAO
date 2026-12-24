/* Uma posição do dia no Montar a pauta, com as medidas do bloco do editor da Pauta: a pessoa (a pílula do app) e, sozinho
   na ponta direita, o horário; embaixo do nome, a ilha; depois as claquetes, num card cada uma, com as infos dentro; os
   avisos e o "+ aviso", onde o aviso entra; e a lixeira na ponta da última linha. */
import { useContext, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { pecaNova } from '../../base/PecaNova';
import { horarioEntendido, horarioNoPadrao, infoNoPadrao, lerDemanda, lerHorario, nomeComparavel, primeiroNome, rotuloDaIlha, situacaoNoDia } from '../../base/montar';
import type { PosicaoDaEscala, SituacaoNoDia, TurnoDaEscala } from '../../../src/modelo/escala';
import { quemEstaNaIlha, salaPeloId, type Ilha } from '../../../src/modelo/ilhas';
import { rubricaDoNome } from '../../../src/modelo/cardResumido';
import { CampoDaIlha } from '../../../src/ui/CampoDaIlha';
import { Alca, motivoEscrito, SoParaLer, TravaDaClaquete, useForaDaBusca, type Arraste, type Destino } from '../../../src/ui/ColunaDaPauta';
import { Icone } from '../../../src/ui/icones';
import { BotaoDeIncluir } from '../../../src/ui/pecas';
import { DIAS_DA_SEMANA, partes } from '../../../src/ui/pecasDaPauta';
import { Bolinha } from '../../../src/ui/pecasDoCard';
import { PessoaDaPauta } from './PecasDaPauta';
import { PorEm } from './PorEm';
import './posicaoDoDia.css';

/** Onde o foco vai depois de desenhar: um campo de uma posição (e, nas infos e nos avisos, a linha). */
export type Foco = { posicao: string; campo: 'editor' | 'ilha' | 'horario' | 'demanda' | 'aviso'; demanda?: string; aviso?: string; fim?: boolean } | null;
type Demanda = PosicaoDaEscala['demandas'][number];

const novoId = (prefixo: string) => `${prefixo}-${crypto.randomUUID?.() ?? Math.random().toString(36).slice(2)}`;
const infoVazia = () => ({ id: novoId('d'), texto: '' });
const avisoVazio = () => ({ id: novoId('a'), texto: '' });
const ehClaquete = (texto: string, dia: string) => lerDemanda(texto, dia).tipo === 'claquete';
const minutosEscritos = (min: number) => `${Math.floor(min / 60)}h${min % 60 ? String(min % 60).padStart(2, '0') : ''}`;
const nomeDoTurno = (turnos: readonly TurnoDaEscala[], id: string) => turnos.find((t) => t.id === id)?.nome.toLowerCase() ?? id;
const textoDaSituacao = (s: SituacaoNoDia, turnos: readonly TurnoDaEscala[]) => (s.tipo === 'livre' ? 'livre' : `já na ${s.turnos.map((t) => nomeDoTurno(turnos, t)).join(' e na ')}`);

interface PropsDaCelula {
  p: PosicaoDaEscala;
  dia: string;
  posicoes: PosicaoDaEscala[];
  turnos: readonly TurnoDaEscala[];
  editores: readonly string[];
  /** os primeiros nomes de mais de uma pessoa: a pílula leva a inicial do último */
  xaras: ReadonlySet<string>;
  ilhas: readonly Ilha[];
  costume: Readonly<Record<string, string>>;
  mudar: (f: (p: PosicaoDaEscala) => PosicaoDaEscala) => void;
  tirar: () => void;
  /** apaga uma info ou um aviso (o que tinha texto volta pelo Desfazer) */
  apagar: (onde: 'demandas' | 'avisos', id: string) => void;
  focar: (f: Foco) => void;
  /** o motivo de cada demanda que o Distribuir pôs (#151), pela posição e pelo id ("posicao|id") */
  motivos: ReadonlyMap<string, string>;
  /** a claquete que acabou de chegar (#199): o sopro do laranja */
  chegou: string | null;
  /** a pauta (as claquetes e os avisos) e a escala (o editor, a ilha, o horário e tirar a posição), #373 */
  pode: { pauta: boolean; escala: boolean };
  /** o arrastar (#126): quem arrasta, onde está, e o "Mover para…" das demandas (#163: em qualquer largura) */
  arraste: Arraste & { destinos: readonly Destino[]; mover: (id: string, destino: string) => void };
}

/** Uma posição: o editor, o horário e as demandas, cada campo com o que o PROMeiro entendeu embaixo. */
export const PosicaoDoDia = pecaNova('posição do dia', function PosicaoDoDia({ p, dia, posicoes, turnos, editores, xaras, ilhas, costume, mudar, tirar, apagar, focar, motivos, chegou, pode, arraste }: PropsDaCelula) {
  const trava = useContext(TravaDaClaquete);
  // a claquete de cada demanda (a info é da claquete de cima, #199), para travar as infos da de outra praça (#212)
  const travadas = new Map<string, string | null>();
  let travaDeCima: string | null = null;
  for (const d of p.demandas) {
    if (ehClaquete(d.texto, dia)) travaDeCima = trava(d.texto);
    travadas.set(d.id, travaDeCima);
  }
  const travaDaPosicao = p.demandas.map((d) => (ehClaquete(d.texto, dia) ? travadas.get(d.id) : null)).find(Boolean) ?? null;
  const [naHora, setNaHora] = useState(false);
  const horario = lerHorario(p.horario);
  const situacao = p.editor.trim() ? situacaoNoDia(p.editor, posicoes, p.id) : null;
  const naLista = !p.editor.trim() || editores.some((e) => nomeComparavel(e) === nomeComparavel(p.editor));
  const linha = (id: string, texto: string) => mudar((x) => ({ ...x, demandas: x.demandas.map((d) => (d.id === id ? { ...d, texto } : d)) }));

  /** As infos da posição (#199): as demandas que não são claquete; as setas andam só entre elas. */
  const infoAntes = (i: number) => p.demandas.slice(0, i).map((d, j) => [d, j] as const).filter(([d]) => !ehClaquete(d.texto, dia)).at(-1)?.[0];
  const infoDepois = (i: number) => p.demandas.slice(i + 1).find((d) => !ehClaquete(d.texto, dia));
  /** Abre uma info nova logo depois da claquete `i` e das infos que ela já tem. */
  const novaInfo = (i: number) => {
    const nova = infoVazia();
    mudar((x) => {
      let j = i + 1;
      while (j < x.demandas.length && !ehClaquete(x.demandas[j].texto, dia)) j++;
      return { ...x, demandas: [...x.demandas.slice(0, j), nova, ...x.demandas.slice(j)] };
    });
    focar({ posicao: p.id, campo: 'demanda', demanda: nova.id });
  };
  const teclaNaInfo = (e: React.KeyboardEvent<HTMLTextAreaElement>, i: number) => {
    const d = p.demandas[i];
    if (e.key === 'Enter') {
      // Enter abre outra info logo abaixo (a de agora vai para o padrão)
      e.preventDefault();
      const nova = infoVazia();
      mudar((x) => {
        const ds = x.demandas.map((y) => (y.id === d.id ? { ...y, texto: infoNoPadrao(y.texto) } : y));
        return { ...x, demandas: [...ds.slice(0, i + 1), nova, ...ds.slice(i + 1)] };
      });
      focar({ posicao: p.id, campo: 'demanda', demanda: nova.id });
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const antes = infoAntes(i);
      focar(antes ? { posicao: p.id, campo: 'demanda', demanda: antes.id } : { posicao: p.id, campo: 'horario' });
    } else if (e.key === 'ArrowDown' && (infoDepois(i) || p.avisos.length)) {
      e.preventDefault();
      const depois = infoDepois(i);
      focar(depois ? { posicao: p.id, campo: 'demanda', demanda: depois.id } : { posicao: p.id, campo: 'aviso', aviso: p.avisos[0].id });
    } else if (e.key === 'Backspace' && !e.currentTarget.value) {
      // Backspace na info vazia a apaga; o foco vai à info de cima (ou à de baixo)
      e.preventDefault();
      const vai = infoAntes(i) ?? infoDepois(i);
      mudar((x) => ({ ...x, demandas: x.demandas.filter((y) => y.id !== d.id) }));
      if (vai) focar({ posicao: p.id, campo: 'demanda', demanda: vai.id });
    }
  };

  /** Os avisos da posição (#125): Enter cria outro, as setas andam (de cima, as demandas), Backspace na vazia apaga. */
  const textoDoAviso = (id: string, texto: string) => mudar((x) => ({ ...x, avisos: x.avisos.map((a) => (a.id === id ? { ...a, texto } : a)) }));
  const novoAviso = (depois = p.avisos.length - 1) => {
    const novo = avisoVazio();
    mudar((x) => ({ ...x, avisos: [...x.avisos.slice(0, depois + 1), novo, ...x.avisos.slice(depois + 1)] }));
    focar({ posicao: p.id, campo: 'aviso', aviso: novo.id });
  };
  const teclaNoAviso = (e: React.KeyboardEvent<HTMLTextAreaElement>, i: number) => {
    const a = p.avisos[i];
    if (e.key === 'Enter') {
      e.preventDefault();
      novoAviso(i);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const ultimaInfo = infoAntes(p.demandas.length);
      focar(i > 0 ? { posicao: p.id, campo: 'aviso', aviso: p.avisos[i - 1].id } : ultimaInfo ? { posicao: p.id, campo: 'demanda', demanda: ultimaInfo.id } : { posicao: p.id, campo: 'horario' });
    } else if (e.key === 'ArrowDown' && i < p.avisos.length - 1) {
      e.preventDefault();
      focar({ posicao: p.id, campo: 'aviso', aviso: p.avisos[i + 1].id });
    } else if (e.key === 'Backspace' && !e.currentTarget.value) {
      // a vazia sai; o foco vai ao aviso de cima (ou ao de baixo; sem nenhum, à última demanda)
      e.preventDefault();
      const vai = p.avisos[i - 1] ?? p.avisos[i + 1];
      mudar((x) => ({ ...x, avisos: x.avisos.filter((y) => y.id !== a.id) }));
      const ultimaInfo = infoAntes(p.demandas.length);
      focar(vai ? { posicao: p.id, campo: 'aviso', aviso: vai.id } : ultimaInfo ? { posicao: p.id, campo: 'demanda', demanda: ultimaInfo.id } : { posicao: p.id, campo: 'horario' });
    }
  };
  /** As claquetes, cada uma com as infos dela; a info sem claquete em cima (de um rascunho antigo) abre um grupo só dela. */
  const grupos: { claquete: [Demanda, number] | null; infos: [Demanda, number][] }[] = [];
  p.demandas.forEach((d, i) => {
    if (ehClaquete(d.texto, dia)) grupos.push({ claquete: [d, i], infos: [] });
    else if (grupos.length) grupos[grupos.length - 1].infos.push([d, i]);
    else grupos.push({ claquete: null, infos: [[d, i]] });
  });
  const chegando = arraste.arrastado && arraste.arrastado.tipo !== 'pessoa';
  const sobreAqui = arraste.sobre.split(':')[1] === p.id && /^(posicao|demanda):/.test(arraste.sobre);
  const semDono = !p.editor.trim();

  const ilha = ilhas.find((x) => x.id === p.ilha);
  const entendido = horario && horarioEntendido(horario) ? horario : null;
  const duracao = entendido ? `${minutosEscritos(entendido.minutos)}${entendido.viraODia ? ', vira o dia' : ''}` : '';
  const daHora = horario && 'erro' in horario ? horario.erro : entendido && entendido.padrao !== p.horario.trim() ? `grava ${entendido.padrao}` : '';
  // com o horário tocado (ou com o foco), o balão embaixo dele: o que grava e a duração
  const noBalao = [daHora, naHora && duracao].filter(Boolean).join(' · ');
  const ocupada = quemEstaNaIlha(p.ilha, p.turno, posicoes, p.id, salaPeloId(ilhas));
  const alertas = [ocupada.length > 0 && `ocupada: ${ocupada.map((o) => o.editor.trim() || 'uma posição sem editor').join(' e ')} na ${nomeDoTurno(turnos, p.turno)}`, situacao?.tipo === 'escalado' && textoDaSituacao(situacao, turnos)].filter(Boolean);
  return (
    <div className="pr-editor pr-posicao" data-recebe={sobreAqui ? 'sobre' : undefined} data-solta={`posicao:${p.id}`}>
      <EditorDaPosicao p={p} posicoes={posicoes} turnos={turnos} editores={editores} xaras={xaras} papel={['Editor', ilha && rotuloDaIlha(ilha), p.horario].filter(Boolean).join(' · ')} soLer={!pode.escala} mudar={(editor) => mudar(({ vaga, ...x }) => (editor.trim() ? { ...x, editor } : { ...x, editor, ...(vaga ? { vaga } : {}) }))} depois={() => focar({ posicao: p.id, campo: 'ilha' })} />
      <label className="pr-horario" title={duracao || undefined}>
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
          readOnly={!pode.escala}
          size={Math.max(7, p.horario.length)}
          onChange={(e) => mudar((x) => ({ ...x, horario: e.target.value }))}
          onFocus={() => setNaHora(true)}
          onBlur={(e) => {
            setNaHora(false);
            if (pode.escala && horarioNoPadrao(e.target.value) !== e.target.value) mudar((x) => ({ ...x, horario: horarioNoPadrao(x.horario) }));
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === 'ArrowDown') {
              e.preventDefault();
              const primeira = infoDepois(-1);
              if (primeira) focar({ posicao: p.id, campo: 'demanda', demanda: primeira.id });
              else if (p.avisos.length) focar({ posicao: p.id, campo: 'aviso', aviso: p.avisos[0].id });
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              focar({ posicao: p.id, campo: 'ilha' });
            }
          }}
        />
      </label>
      {/* a linha da ilha tem altura fixa: os alertas entram nela, sem descer as claquetes */}
      <div className="pr-posicao-sub" data-ocupada={ocupada.length > 0 || undefined} title={alertas.join(' · ') || undefined}>
        <CampoDaIlha p={p} posicoes={posicoes} turnos={turnos} ilhas={ilhas} costume={costume} mudar={(nova) => mudar((x) => ({ ...x, ilha: nova }))} depois={() => focar({ posicao: p.id, campo: 'horario' })} antes={() => focar({ posicao: p.id, campo: 'editor' })} soLer={!pode.escala} />
        {ocupada.length > 0 && <span className="montar-alerta">ocupada: {ocupada.map((o) => primeiroNome(o.editor.trim()) || 'sem editor').join(' e ')}</span>}
        {situacao?.tipo === 'escalado' && <span className="montar-alerta">{textoDaSituacao(situacao, turnos)}</span>}
        {!naLista && <span className="montar-tag" title="Não está nos Cadastros: fica pendente, para um administrador cadastrar ou ligar a quem já existe">nome novo</span>}
        {p.vaga && semDono && (
          <span className="montar-vaga">
            <b>vaga</b> · {p.vaga}
          </span>
        )}
      </div>
      {noBalao && <span className={`pr-da-hora${horario && 'erro' in horario ? ' montar-alerta' : ''}`}>{noBalao}</span>}
      <ul className="pr-mexidas" aria-label="Claquetes">
        {grupos.map(({ claquete, infos }) => {
          const linhas = infos.map(([d, i]) => <LinhaDaInfo key={d.id} posicao={p.id} id={d.id} texto={d.texto} travada={!!travadas.get(d.id)} mudar={(t) => linha(d.id, t)} tecla={(e) => teclaNaInfo(e, i)} apagar={() => apagar('demandas', d.id)} arraste={arraste} />);
          if (!claquete) return <li key={infos[0][0].id} className="pr-mexe">{linhas}</li>;
          const [d, i] = claquete;
          return (
            <CardDaClaquete key={d.id} posicao={p.id} id={d.id} texto={d.texto} dia={dia} motivo={motivos.get(`${p.id}|${d.id}`)} travada={travadas.get(d.id) ?? null} calada={!pode.pauta} chegou={chegou === d.id} maisInfo={() => novaInfo(i)} arraste={arraste}>
              {linhas}
            </CardDaClaquete>
          );
        })}
        {!p.demandas.length && <li className="pr-solte">{chegando ? 'solte aqui' : 'sem claquete'}</li>}
      </ul>
      {p.avisos.length > 0 && (
        <ul className="pr-avisos" aria-label="Avisos">
          {p.avisos.map((a, i) => (
            <li key={a.id}>
              <span aria-hidden="true">⚑</span>
              <textarea className="pr-escreve" rows={1} data-posicao={p.id} data-campo="aviso" data-aviso={a.id} value={a.texto} placeholder="aviso para o editor" aria-label="Aviso" title={pode.pauta ? 'Enter: outro aviso. Backspace no aviso vazio: apaga' : undefined} maxLength={200} readOnly={!pode.pauta} onChange={(e) => textoDoAviso(a.id, e.target.value)} onBlur={(e) => pode.pauta && !e.target.value.trim() && apagar('avisos', a.id)} onKeyDown={pode.pauta ? (e) => teclaNoAviso(e, i) : undefined} />
              {pode.pauta && <Apagar rotulo="Apagar o aviso" fazer={() => apagar('avisos', a.id)} />}
            </li>
          ))}
        </ul>
      )}
      {(pode.pauta || pode.escala) && (
        <div className={`pr-pe${pode.pauta ? '' : ' pr-pe-so'}`}>
          {pode.pauta && <BotaoDeIncluir onClick={() => novoAviso()}>+ aviso</BotaoDeIncluir>}
          {/* a posição com claquete de outra praça (#212) não sai: tirar levaria a claquete junto */}
          {pode.escala && (
            <button type="button" className="botao-icone pequeno pr-tirar" title={travaDaPosicao ? `Tem claquete de outra praça. ${motivoEscrito(travaDaPosicao)}.` : 'Tirar esta posição'} aria-label={`Tirar a posição de ${p.editor.trim() || 'ninguém'}`} disabled={!!travaDaPosicao} onClick={tirar}>
              <Icone nome="lixo" tam={14} />
            </button>
          )}
        </div>
      )}
    </div>
  );
});

/** A claquete da posição, num card: o nome com o código das versões, o "+ info", o "Mover para…" e as infos dela embaixo. */
function CardDaClaquete({ posicao, id, texto, dia, motivo, travada, calada, chegou, maisInfo, arraste, children }: { calada: boolean; posicao: string; id: string; texto: string; dia: string; motivo?: string; travada: string | null; chegou: boolean; maisInfo: () => void; arraste: PropsDaCelula['arraste']; children: React.ReactNode }) {
  const l = lerDemanda(texto, dia);
  const indo = arraste.arrastado?.tipo === 'demanda' && arraste.arrastado.id === id;
  const fora = useForaDaBusca(texto);
  const data = l.tipo === 'claquete' ? l.data : null;
  // o que o PROMeiro entendeu vai na dica: na tela, repetiria o nome. A falta da data, que pede conserto, fica à vista
  const quando = data ? `${DIAS_DA_SEMANA[partes(data).semana]} ${partes(data).dia}/${partes(data).mes + 1}` : '';
  const leitura = l.tipo === 'claquete' && quando ? `${l.atracao} · ${quando}` : '';
  return (
    <li
      className={`pr-mexe${travada ? '' : ' pr-arrasta'}${chegou ? ' m-chegou' : ''}${indo ? ' pr-indo' : ''}${arraste.sobre === `demanda:${posicao}:${id}` ? ' pr-antes' : ''}${motivo ? ' pr-distribuida' : ''}${fora ? ' fora-da-busca' : ''}`}
      title={motivo ? `Distribuída: ${motivo}` : leitura || undefined}
      data-solta={`demanda:${posicao}:${id}`}
      data-demanda-id={id}
      onPointerDown={travada ? undefined : arraste.iniciar({ tipo: 'demanda', id })}
    >
      <div className="pr-mexe-topo">
        {!travada && <Alca />}
        <span className="pr-mexe-nome" tabIndex={0} data-posicao={posicao} data-campo="demanda" data-demanda={id}>
          {texto}
        </span>
        {!travada && (
          <span className="pr-mexe-acoes">
            <button type="button" className="botao-icone pequeno pr-mais-info" title="Escrever uma info para o editor" aria-label={`Uma info em ${texto.trim()}`} onClick={maisInfo}>
              <Icone nome="comentario" tam={15} />
            </button>
            <PorEm className="pr-mover" titulo={`Mover ${texto.trim()} para…`} nota={quando || undefined} destinos={arraste.destinos} escolher={(v) => arraste.mover(id, v)} />
          </span>
        )}
      </div>
      {(!data || (travada && !calada)) && (
        <span className="pr-mexe-nota">
          {!data && <span className="montar-alerta">sem data</span>}
          {travada && !calada && <SoParaLer motivo={travada} />}
        </span>
      )}
      {children}
    </li>
  );
}

/** O "×" de uma info ou de um aviso, na ponta da linha, como o das claquetes de "Para distribuir". */
const Apagar = ({ rotulo, fazer }: { rotulo: string; fazer: () => void }) => (
  <button type="button" className="botao-icone pequeno pr-apagar" title={rotulo} aria-label={rotulo} onClick={fazer}>
    <Icone nome="fechar" tam={13} />
  </button>
);

/** Uma info para o editor (#199), presa à claquete de cima. */
function LinhaDaInfo({ posicao, id, texto, travada, mudar, tecla, apagar, arraste }: { posicao: string; id: string; texto: string; travada: boolean; apagar: () => void; mudar: (t: string) => void; tecla: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void; arraste: PropsDaCelula['arraste'] }) {
  const ao = useRef(texto);
  const padrao = infoNoPadrao(texto);
  const fora = useForaDaBusca(texto);
  return (
    <div className={`pr-info${fora ? ' fora-da-busca' : ''}${arraste.sobre === `demanda:${posicao}:${id}` ? ' pr-antes' : ''}`} data-solta={`demanda:${posicao}:${id}`}>
      <span className="pr-info-marca" aria-hidden="true">
        info
      </span>
      <textarea
        className="pr-escreve"
        rows={1}
        data-posicao={posicao}
        data-campo="demanda"
        data-demanda={id}
        value={texto}
        placeholder="info para o editor"
        aria-label="Info para o editor"
        title={travada ? undefined : 'Enter: outra info. Backspace na info vazia: apaga'}
        maxLength={200}
        readOnly={travada}
        onFocus={() => (ao.current = texto)}
        onChange={(e) => mudar(e.target.value)}
        onBlur={(e) => {
          if (travada) return;
          if (!e.target.value.trim()) apagar();
          else if (e.target.value !== ao.current && padrao !== e.target.value) mudar(padrao);
        }}
        onKeyDown={travada ? undefined : tecla}
      />
      {!travada && <Apagar rotulo="Apagar a info" fazer={apagar} />}
    </div>
  );
}

/**
 * O editor da posição: a pílula do app, com o "Trocar o editor" no balão. Trocar (ou digitar com o foco nela) abre o
 * campo com a lista no mesmo lugar; sem editor, o campo já está aberto. A caixa leva o `data-campo`, para o foco pedido
 * pela tela (a posição nova, o "Corrigir" da conferência) abrir o campo.
 */
function EditorDaPosicao({ papel, ...campo }: PropsDoCampo & { papel: string }) {
  const { p, soLer, xaras } = campo;
  const caixa = useRef<HTMLSpanElement>(null);
  const [editando, setEditando] = useState(false);
  const nome = p.editor.trim();
  const naCaixa = () => caixa.current?.querySelector('input');
  useLayoutEffect(() => {
    if (editando) (naCaixa()?.focus(), naCaixa()?.select());
  }, [editando]);
  const trocar = () => setEditando(true);
  if (nome && !editando)
    return (
      <span
        className="pr-quem"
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
        <PessoaDaPauta nome={nome} papel={papel} xara={xaras.has(primeiroNome(nome))} trocar={soLer ? undefined : { rotulo: 'Trocar o editor', fazer: trocar }} />
        {!soLer && (
          <button type="button" className="botao-icone pequeno pr-trocar" title="Trocar o editor" aria-label={`Trocar ${nome}`} onClick={trocar}>
            <Icone nome="baixo" tam={14} />
          </button>
        )}
      </span>
    );
  return (
    <span ref={caixa} className="pr-quem pr-escolhendo" onFocus={() => setEditando(true)} onBlur={() => setEditando(false)}>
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

interface PropsDoCampo {
  p: PosicaoDaEscala;
  posicoes: PosicaoDaEscala[];
  turnos: readonly TurnoDaEscala[];
  editores: readonly string[];
  xaras: ReadonlySet<string>;
  mudar: (editor: string) => void;
  depois: () => void;
  soLer?: boolean;
}

/** As opções da lista dos editores: os cadastrados que casam com o que foi escrito, os livres primeiro. */
function opcoesDoEditor(escrito: string, p: PosicaoDaEscala, posicoes: readonly PosicaoDaEscala[], editores: readonly string[]) {
  const q = nomeComparavel(escrito);
  const casa = (nome: string) => !q || nomeComparavel(nome).startsWith(q) || nomeComparavel(nome).split(' ').some((w) => w.startsWith(q));
  return editores
    .filter(casa)
    .map((nome) => ({ nome, situacao: situacaoNoDia(nome, posicoes, p.id) }))
    .sort((a, b) => Number(a.situacao.tipo !== 'livre') - Number(b.situacao.tipo !== 'livre'));
}

/**
 * O editor da posição: o campo com a lista dos cadastrados (a situação de cada um no dia), pelo teclado. O nome que não
 * está na lista ganha, no fim dela, o "usar como nome novo" (#132): fica como foi escrito, publica assim e aparece nos
 * Cadastros como pendente, para um administrador cadastrar ou ligar a quem já existe.
 */
function CampoDoEditor({ p, posicoes, turnos, editores, xaras, mudar, depois, soLer = false }: PropsDoCampo) {
  const [aberta, setAberta] = useState(false);
  // filtrar: a pessoa digitou desde que entrou no campo (antes disso, a lista mostra todos)
  const [filtrar, setFiltrar] = useState(false);
  const [ativo, setAtivo] = useState(0);
  const opcoes = aberta ? opcoesDoEditor(filtrar ? p.editor : '', p, posicoes, editores) : [];
  const escrito = p.editor.trim().replace(/\s+/g, ' ');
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
  // sem espaço embaixo, a lista abre para cima do campo
  const caixa = useRef<HTMLDivElement>(null);
  const [paraCima, setParaCima] = useState(false);
  useLayoutEffect(() => {
    const r = aberta && caixa.current?.getBoundingClientRect();
    if (r) setParaCima(r.bottom + 330 > window.innerHeight && r.top > 330);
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
        aria-label="Editor"
        role="combobox"
        aria-expanded={aberta && total > 0}
        aria-controls={lista}
        aria-autocomplete="list"
        readOnly={soLer}
        onFocus={() => !soLer && (setAberta(true), setFiltrar(false), setAtivo(0))}
        onBlur={() => !soLer && (setAberta(false), p.editor !== p.editor.trim().replace(/\s+/g, ' ') && mudar(p.editor.trim().replace(/\s+/g, ' ')))}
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
            // Tab completa com a opção da lista (e segue para o horário); no nome novo, fica o escrito
            escolher(noNomeNovo ? escrito : opcoes[i].nome);
          }
        }}
      />
      {aberta && total > 0 && (
        <div className={`menu montar-lista pr-editores${paraCima ? ' pr-para-cima' : ''}`} id={lista} role="listbox" aria-label="Editores cadastrados">
          {opcoes.map((o, k) => (
            <div
              key={o.nome}
              role="option"
              aria-selected={k === i}
              className={`menu-item${k === i ? ' ativo' : ''}`}
              title={o.nome}
              // sem tirar o foco do campo
              onMouseDown={(e) => (e.preventDefault(), escolher(o.nome))}
            >
              <Bolinha p={{ nome: o.nome, email: '', papel: 'Editor' }} neutra />
              <strong>{xaras.has(primeiroNome(o.nome)) ? rubricaDoNome(o.nome) : primeiroNome(o.nome)}</strong>
              <small className={o.situacao.tipo === 'livre' ? '' : 'escalado'}>{textoDaSituacao(o.situacao, turnos)}</small>
            </div>
          ))}
          {nomeNovo && (
            <div
              role="option"
              aria-selected={noNomeNovo}
              className={`menu-item montar-nome-novo${noNomeNovo ? ' ativo' : ''}`}
              onMouseDown={(e) => (e.preventDefault(), escolher(escrito))}
            >
              <span className="pauta-avatar">+</span>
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
