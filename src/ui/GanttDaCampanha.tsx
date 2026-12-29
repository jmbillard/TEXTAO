import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { MinimapaComJanela } from './Minimapa';
import type { CardDaCampanha } from '../dados/armazenamento';
import { contaDasArtes } from '../modelo/alteracoes';
import { pessoaPeloNome, type PessoaPeloNome } from '../modelo/cardResumido';
import { atracaoAVista } from '../modelo/filmeNoCard';
import { nomeESeloNaTela } from '../modelo/versoesDoRoteiro';
import { apelidoDaProducao, useApelidos } from '../dados/apelidos';
import { ehAClaquete, NomeDaClaquete, SeloDaVersao, versoesDoCard } from './Apelido';
import { barraDaPeca, cargaPorDia, diaDaSemana, diaMais, diasDaLinhaDoTempo, ehAtrasada, gruposDoGantt, type AgrupamentoDoGantt, type BarraDaPeca, type EscalaDoGantt, type EscolhaDoGantt, type GrupoDoGantt, type PapelNoGantt } from '../modelo/ganttDaCampanha';
import { ROTULO_DA_COLUNA } from '../modelo/producoesPorPraca';
import { diaComASemana } from '../modelo/prazo';
import { GrifoDaPrioridade } from './GrifoDaPrioridade';
import { Icone } from './icones';
import { SeletorComIcones, type OpcaoDoSeletor } from './IconeDoSeletor';
import { BolinhaDeEstado, tracoDe } from './pecas';
import { Bolinha } from './pecasDoCard';
import { useMedia } from './useMedia';
import { plural, semMovimento, TELA_DE_CELULAR, trocarComTransicao } from './util';
import { Vagas, useDeslize } from './vagas';
import './ganttDaCampanha.css';

/* O Gantt das peças da campanha (#256; o protótipo aprovado é a alternativa C, com os agrupamentos da A e da B): cada
   peça vira uma barra da entrada até a entrega (a aberta, cheia até hoje e tracejada até o prazo; o atraso em vermelho
   listrado), com o "T" do prazo, o losango da exibição e a linha de hoje. Em cima, a escala (dia ou semana) e o
   agrupamento (por praça, por atração ou por pessoa, a regra do ícone: o `SeletorComIcones`), lembrados por pessoa, e o
   minimapa com a campanha inteira e a janela à vista, que se arrasta. Por pessoa, cada raia (designer, redator, editor)
   tem a carga do dia, e a peça de várias pessoas aparece em cada uma. O clique numa barra (ou na linha) abre o card
   aberto universal. A grade rola de lado num filho de dentro: a barra de rolagem fica entre as linhas e a legenda,
   longe dos cantos. Com o movimento reduzido, nada cresce nem desliza. */

const OPCOES_DA_ESCALA: readonly OpcaoDoSeletor<EscalaDoGantt>[] = [
  { id: 'dia', nome: 'Dia', icone: <Icone nome="calendario" tam={15} traco={1.9} />, dica: 'Escala do dia' },
  { id: 'semana', nome: 'Semana', icone: <Icone nome="semana" tam={15} traco={1.9} />, dica: 'Escala da semana' },
];
const OPCOES_DO_AGRUPAMENTO: readonly OpcaoDoSeletor<AgrupamentoDoGantt>[] = [
  { id: 'praca', nome: 'Praça', icone: <Icone nome="pino" tam={14} traco={2} />, dica: 'Por praça' },
  { id: 'atracao', nome: 'Atração', icone: <Icone nome="atracao" tam={14} traco={2} />, dica: 'Por atração' },
  { id: 'pessoa', nome: 'Pessoa', icone: <Icone nome="pessoas" tam={14} traco={2} />, dica: 'Por pessoa: designer, redator e editor' },
];
const NOME_DO_PAPEL: Record<PapelNoGantt, string> = { designer: 'designer', redator: 'redator', editor: 'editor' };
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const LETRAS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
/** No máximo quantas peças entram na cascata das barras. */
const NA_CASCATA = 12;

/** A coluna da grade onde começa o dia `i` (a coluna 1 é o nome). */
const col = (i: number) => i + 2;
const diaCurto = (dia: string) => `${Number(dia.slice(8))}/${Number(dia.slice(5, 7))}`;

interface Props {
  pecas: readonly CardDaCampanha[];
  hoje: string;
  agora: number;
  escolha: EscolhaDoGantt;
  escolher: (e: Partial<EscolhaDoGantt>) => void;
  /** os editores da Pauta de cada peça */
  editoresDe: (id: string) => readonly string[];
  /** quem as bolinhas mostram, com o e-mail: a cor é a mesma das outras telas */
  pessoas?: readonly PessoaPeloNome[];
  abrir: (c: CardDaCampanha, origem: HTMLElement) => void;
  /** a busca da página: o que fica de fora não aparece (a linha do tempo não muda) */
  combina: (c: CardDaCampanha) => boolean;
  vazio: ReactNode;
  /** os filtros do Gantt, ao lado das escolhas (as arquivadas) */
  filtros?: ReactNode;
}

export function GanttDaCampanha({ pecas, hoje, agora, escolha, escolher, editoresDe, pessoas = [], abrir, combina, vazio, filtros = null }: Props) {
  const semana = escolha.escala === 'semana';
  // no celular, ao lado da barra a conta das artes seria cortada: vai na linha de texto, como na semana
  const contaNoNome = useMedia(TELA_DE_CELULAR) || semana;
  // a linha do tempo é da campanha inteira (a busca não a encolhe); os grupos, do que a busca deixou
  const { inicio, n } = useMemo(() => diasDaLinhaDoTempo(pecas, hoje), [pecas, hoje]);
  const dias = useMemo(() => Array.from({ length: n }, (_, i) => diaMais(inicio, i)), [inicio, n]);
  const h = dias.indexOf(hoje);
  const vistas = useMemo(() => pecas.filter(combina), [pecas, combina]);
  const grupos = useMemo(() => gruposDoGantt(vistas, escolha.agrupamento, hoje, editoresDe), [vistas, escolha.agrupamento, hoje, editoresDe]);
  const barras = useMemo(() => new Map(pecas.map((p) => [p.id, barraDaPeca(p, inicio, hoje)])), [pecas, inicio, hoje]);

  // a rolagem: começa perto de hoje; o minimapa acompanha a janela à vista
  const rolo = useRef<HTMLDivElement>(null);
  const [janela, setJanela] = useState({ ini: 0, fim: 1 });
  const medir = useCallback(() => {
    const r = rolo.current;
    const trilho = r?.querySelector<HTMLElement>('.gantt-trilho');
    if (!r || !trilho) return null;
    // a coluna do nome; no celular, com o nome em cima da barra, ela não tem largura
    const nome = parseFloat(getComputedStyle(trilho).getPropertyValue('--nome')) || 0;
    const tw = Math.max(1, r.scrollWidth - nome);
    return { r, nome, tw, dia: tw / n };
  }, [n]);
  const acompanhar = useCallback(() => {
    const m = medir();
    if (!m) return;
    const ini = Math.max(0, m.r.scrollLeft / m.tw);
    const fim = Math.min(1, (m.r.scrollLeft + m.r.clientWidth - m.nome) / m.tw);
    setJanela((j) => (Math.abs(j.ini - ini) < 0.001 && Math.abs(j.fim - fim) < 0.001 ? j : { ini, fim }));
  }, [medir]);
  useLayoutEffect(() => {
    const m = medir();
    if (m && m.r.scrollWidth > m.r.clientWidth + 1) m.r.scrollLeft = Math.max(0, (Math.max(h, 0) - (semana ? 7 : 2)) * m.dia);
    acompanhar();
  }, [semana, inicio, n, h, medir, acompanhar]);
  useEffect(() => {
    let quadro = 0;
    const depois = () => {
      cancelAnimationFrame(quadro);
      quadro = requestAnimationFrame(acompanhar);
    };
    const r = rolo.current;
    r?.addEventListener('scroll', depois, { passive: true });
    window.addEventListener('resize', depois);
    return () => {
      cancelAnimationFrame(quadro);
      r?.removeEventListener('scroll', depois);
      window.removeEventListener('resize', depois);
    };
  }, [acompanhar]);

  /** Leva a janela para que o ponto `x` (0 a 1 da campanha) fique no meio. */
  const irPara = useCallback(
    (x: number, liso = false) => {
      const m = medir();
      if (!m) return;
      const visivel = m.r.clientWidth - m.nome;
      const alvo = Math.max(0, Math.min(m.tw - visivel, x * m.tw - visivel / 2));
      m.r.scrollTo({ left: alvo, behavior: liso && !semMovimento() ? 'smooth' : 'auto' });
    },
    [medir],
  );
  /** #345: o quadro pego anda a rolagem do ponto em que foi pego, sem pular para o meio dele */
  const pegar = useCallback(() => {
    const m = medir();
    if (!m) return () => {};
    const de = m.r.scrollLeft;
    return (andou: number) => m.r.scrollTo({ left: de + andou * m.tw, behavior: 'auto' });
  }, [medir]);

  // a posição de cada linha na cascata da entrada, contada na ordem da tela
  const ordem = new Map(grupos.flatMap((g) => g.pecas.map((p) => `${g.chave}|${p.id}`)).map((k, i) => [k, i]));
  const trocar = (e: Partial<EscolhaDoGantt>) => trocarComTransicao(() => escolher(e));
  // #267: trocar o agrupamento desliza cada peça do lugar de antes para o novo (o FLIP das Vagas, `useDeslize`, pelo
  // data-card da linha), como as visões das Produções; os grupos novos chegam, sem contar como vagas (a key)
  const linhas = useRef<HTMLDivElement>(null);
  useDeslize(linhas, '.gantt-peca[data-card]', escolha.agrupamento, true);
  return (
    <section className="gantt" aria-label="O Gantt das peças">
      <div className="gantt-ferramentas">
        <span className="gantt-escolhas">
          <SeletorComIcones className="gantt-escala" rotulo="Escala" dado="escala" opcoes={OPCOES_DA_ESCALA} escolhida={escolha.escala} escolher={(escala) => trocar({ escala })} />
          <SeletorComIcones className="gantt-agrupamento" rotulo="Agrupamento" dado="agrupamento" opcoes={OPCOES_DO_AGRUPAMENTO} escolhida={escolha.agrupamento} escolher={(agrupamento) => escolher({ agrupamento })} />
          {filtros}
        </span>
        <Minimapa pecas={pecas} barras={barras} n={n} hoje={h} dias={dias} janela={janela} irPara={irPara} pegar={pegar} />
      </div>
      <div ref={rolo} className="gantt-rolo">
        <div className={`gantt-trilho${semana ? ' em-semana' : ''}`} style={{ '--n': n } as CSSProperties} data-agrupamento={escolha.agrupamento}>
          <Cabecalho dias={dias} hoje={h} semana={semana} canto={escolha.agrupamento === 'pessoa' ? 'Pessoa · carga do dia' : 'Peça'} />
          <div ref={linhas} className="gantt-linhas">
            <Fundo dias={dias} hoje={h} />
            {/* o grupo e a peça que entram com um filtro abrem a vaga, e os que saem fecham (#261); a troca de escala ou de
                agrupamento, o deslize das peças (a key do agrupamento: os grupos novos não contam como vagas) */}
            <Vagas key={escolha.agrupamento} itens={grupos} chave={(g) => g.chave} vazio={<div className="gantt-vazio">{vazio}</div>}>
              {(g) => (
                <Grupo g={g} pessoas={pessoas} dias={dias} hoje={hoje} agora={agora} inicio={inicio} semana={semana}>
                  <Vagas itens={g.pecas.map((p) => ({ p, i: ordem.get(`${g.chave}|${p.id}`) ?? 0 }))} chave={(x) => x.p.id}>
                    {({ p, i }) => <LinhaDaPeca p={p} b={barras.get(p.id) ?? barraDaPeca(p, inicio, hoje)} i={i} n={n} agora={agora} sub={subDaPeca(p, g, escolha.agrupamento)} contaNoNome={contaNoNome} pessoas={pessoas} comAvatar={escolha.agrupamento !== 'pessoa'} abrir={abrir} />}
                  </Vagas>
                </Grupo>
              )}
            </Vagas>
          </div>
        </div>
      </div>
      <Legenda />
    </section>
  );
}

/** O que vai embaixo da claquete: a praça ou a atração, o que o grupo ainda não diz. */
function subDaPeca(p: CardDaCampanha, g: GrupoDoGantt<CardDaCampanha>, agrupamento: AgrupamentoDoGantt): string[] {
  const partes: string[] = [];
  if (agrupamento !== 'praca' && p.praca) partes.push(p.praca);
  const atracao = atracaoAVista(p);
  if (agrupamento !== 'atracao' && atracao && g.papel === undefined) partes.push(atracao);
  return partes;
}

/* ---------- o cabeçalho e o fundo ---------- */

function Cabecalho({ dias, hoje, semana, canto }: { dias: string[]; hoje: number; semana: boolean; canto: string }) {
  // os meses: do primeiro dia de cada um à virada
  const meses: { de: number; ate: number; nome: string }[] = [];
  dias.forEach((d, i) => {
    const m = Number(d.slice(5, 7)) - 1;
    const ultimo = meses.at(-1);
    if (ultimo && ultimo.nome === MESES[m]) ultimo.ate = i;
    else meses.push({ de: i, ate: i, nome: MESES[m] });
  });
  return (
    <div className="gantt-grid gantt-dias">
      <span className="gantt-canto">{canto}</span>
      {meses.map((m) => (
        <span key={`${m.nome}${m.de}`} className="gantt-mes" style={{ gridColumn: `${col(m.de)} / ${col(m.ate) + 1}` }}>
          <span>{m.nome}</span>
        </span>
      ))}
      {semana
        ? Array.from({ length: Math.ceil(dias.length / 7) }, (_, s) => {
            const de = s * 7;
            const ate = Math.min(de + 6, dias.length - 1);
            const agora = hoje >= de && hoje <= ate;
            return (
              <span key={de} className={`gantt-semana${agora ? ' agora' : ''}`} style={{ gridColumn: `${col(de)} / ${col(ate) + 1}` }} title={`${diaCurto(dias[de])} a ${diaCurto(dias[ate])}`}>
                sem. {diaCurto(dias[de])}
              </span>
            );
          })
        : dias.map((d, i) => {
            const fds = [0, 6].includes(diaDaSemana(d));
            return (
              <span key={d} className={`gantt-dia${fds ? ' fds' : ''}${i === hoje ? ' hoje' : ''}`} style={{ gridColumn: col(i) }} title={diaComASemana(d)}>
                <i>{i === hoje ? 'hoje' : LETRAS[diaDaSemana(d)]}</i>
                <span>{Number(d.slice(8))}</span>
              </span>
            );
          })}
    </div>
  );
}

function Fundo({ dias, hoje }: { dias: string[]; hoje: number }) {
  return (
    <>
      <div className="gantt-grid gantt-grade" aria-hidden="true">
        {dias.map((d, i) => {
          const s = diaDaSemana(d);
          return <span key={d} className={`${s === 0 || s === 6 ? 'fds' : ''}${s === 1 ? ' seg' : ''}`} style={{ gridColumn: col(i) }} />;
        })}
      </div>
      {hoje >= 0 && (
        <div className="gantt-grid gantt-hoje-camada" aria-hidden="true">
          <span style={{ gridColumn: col(hoje) }} />
        </div>
      )}
    </>
  );
}

/* ---------- os grupos e as linhas ---------- */

function Grupo({ g, pessoas, dias, hoje, agora, inicio, semana, children }: { g: GrupoDoGantt<CardDaCampanha>; pessoas: readonly PessoaPeloNome[]; dias: string[]; hoje: string; agora: number; inicio: string; semana: boolean; children: ReactNode }) {
  const atrasadas = g.pecas.filter((p) => ehAtrasada(p, agora)).length;
  const emAberto = g.pecas.filter((p) => p.etapa !== 'entregue').length;
  const atrasoEscrito = atrasadas > 0 && <em className="gantt-atrasou">{plural(atrasadas, 'atrasada', 'atrasadas')}</em>;
  if (!g.papel)
    return (
      <>
        <div className="gantt-grid gantt-linha gantt-grupo" data-grupo={g.chave}>
          <div className="gantt-nome">
            <b>{g.nome}</b>
            <small>
              {plural(g.pecas.length, 'peça', 'peças')}
              {atrasoEscrito && <> · {atrasoEscrito}</>}
            </small>
          </div>
        </div>
        {children}
      </>
    );
  const carga = cargaPorDia(g.pecas, inicio, dias.length, hoje);
  return (
    <>
      <div className="gantt-grid gantt-linha gantt-raia-cab" data-grupo={g.chave}>
        <div className="gantt-nome">
          <Bolinha p={pessoaPeloNome(pessoas, g.nome, NOME_DO_PAPEL[g.papel])} />
          <span className="gantt-quem">
            <b>{g.nome}</b>
            <small>
              {NOME_DO_PAPEL[g.papel]} · {emAberto} em aberto{atrasoEscrito && <> · {atrasoEscrito}</>}
            </small>
          </span>
        </div>
        {carga.map((c, x) =>
          c ? (
            <span key={x} className={`gantt-carga n${Math.min(c, 4)}`} style={{ gridColumn: col(x) }} title={`${plural(c, 'peça', 'peças')} de ${g.nome} em ${diaComASemana(dias[x])}`}>
              {semana ? '' : c}
            </span>
          ) : null,
        )}
      </div>
      {children}
    </>
  );
}

/** A etapa da barra: a cor (a entrada listrada, produzindo, entregue). */
const etapaDaBarra = (p: CardDaCampanha) => (p.etapa === 'entregue' ? 'entregue' : p.etapa === 'produzindo' ? 'produzindo' : 'entrada');
/** O estado escrito embaixo da claquete: a etapa, ou "Arquivada" (a que entra pelo filtro). */
const estadoDaPeca = (p: CardDaCampanha) => (p.arquivada ? { bolinha: 'arquivada', nome: 'Arquivada' } : { bolinha: etapaDaBarra(p), nome: ROTULO_DA_COLUNA[etapaDaBarra(p)] });

function LinhaDaPeca({ p, b, i, n, agora, sub, contaNoNome, pessoas, comAvatar, abrir }: { p: CardDaCampanha; b: BarraDaPeca; i: number; n: number; agora: number; sub: string[]; contaNoNome: boolean; pessoas: readonly PessoaPeloNome[]; comAvatar: boolean; abrir: (c: CardDaCampanha, origem: HTMLElement) => void }) {
  useApelidos();
  const apelido = apelidoDaProducao(p.producao ?? p.id);
  const atrasada = ehAtrasada(p, agora);
  const etapa = etapaDaBarra(p);
  // a claquete como nos cards: o apelido, o código das versões no padrão e a letra e a versão só no selo
  const nome = apelido || p.claquete;
  const { nome: nomeNaTela, selo } = nome ? nomeESeloNaTela(nome, p.letraEVersao) : { nome: 'Sem claquete', selo: '' };
  const estado = estadoDaPeca(p);
  const resumo = [nomeNaTela, estado.nome, atrasada ? 'atrasada' : '', p.designers.join(', ')].filter(Boolean).join(' · ');
  const atraso = Math.min(i, NA_CASCATA);
  const st = (a: number, z: number, extra: CSSProperties = {}): CSSProperties => ({ gridColumn: `${col(a)} / ${col(z) + 1}`, '--i': atraso, ...extra }) as CSSProperties;
  // a aberta para na linha de hoje (o meio do dia): meio dia a menos, na fração da área que ela ocupa
  const meio = (k: number) => `calc(50% / ${Math.max(1, k)})`;
  const k = b.ate - b.ent + 1;
  const designer = p.designers[0];
  const longe = Math.max(b.ate, b.prazo ?? -1, b.exibe ?? -1);
  const dirOuEsq = longe + 4 <= n - 1 ? { gridColumn: `${col(longe + 1)} / span 4` } : b.ent >= 4 ? { gridColumn: `${col(b.ent - 4)} / ${col(b.ent)}` } : null;
  // a conta das artes aparece uma vez: ao lado da barra; sem lugar lá (ou com `contaNoNome`: a semana, o celular), embaixo da claquete
  const artes = p.artes.aProduzir ?? 0;
  const contaAoLado = !contaNoNome && !!dirOuEsq && artes > 0;
  const partes = contaAoLado || !artes ? sub : [...sub, contaDasArtes(p.artes.entregues, artes, p.etapa, { palavra: true }).texto];
  return (
    <div className={`gantt-grid gantt-linha gantt-peca${p.arquivada ? ' arquivada' : ''}`} data-producao={p.id} data-card={p.id} onClick={(e) => abrir(p, e.currentTarget)}>
      <div className="gantt-nome">
        <b className="gantt-claq">
          <GrifoDaPrioridade alvo={{ producoes: [p.id] }} alta={p.alta} praca={p.praca} traco={tracoDe(p.id)} nome={nomeNaTela} ehClaquete={ehAClaquete(p.claquete, apelido)} depois={<SeloDaVersao marca={selo} />}>
            <span title={apelido ? `Claquete: ${p.claquete}` : undefined}>{nome ? <NomeDaClaquete nome={nome} versoes={versoesDoCard(p)} marca={p.letraEVersao} comSelo={false} /> : 'Sem claquete'}</span>
          </GrifoDaPrioridade>
        </b>
        <span className="gantt-sub">
          <BolinhaDeEstado estado={estado.bolinha} />
          <span>{estado.nome}</span>
          {atrasada && <em className="gantt-atrasou">atrasada</em>}
          {partes.map((s) => (
            <span key={s} className="gantt-sub-parte">
              {s}
            </span>
          ))}
        </span>
      </div>
      <button
        type="button"
        className={`gantt-barra ${etapa}`}
        style={st(b.ent, b.ate, b.aberta ? { marginRight: meio(k) } : {})}
        title={resumo}
        aria-label={`Abrir ${resumo}`}
        onClick={(e) => {
          e.stopPropagation();
          abrir(p, e.currentTarget.closest<HTMLElement>('.gantt-peca') ?? e.currentTarget);
        }}
      >
        {comAvatar && designer ? <Bolinha p={pessoaPeloNome(pessoas, designer, 'designer')} /> : <BolinhaDeEstado estado={etapa} />}
      </button>
      {b.atraso && <span className="gantt-atraso" style={st(b.atraso[0], b.atraso[1], b.aberta ? { marginRight: meio(b.atraso[1] - b.atraso[0] + 1) } : {})} aria-hidden="true" />}
      {b.resto && <span className="gantt-resto" style={st(b.resto[0], b.resto[1], { marginLeft: meio(b.resto[1] - b.resto[0] + 1) })} aria-hidden="true" />}
      {b.prazo !== null && b.prazo >= 0 && <span className={`gantt-prazo${b.atraso ? ' atrasou' : ''}`} style={{ gridColumn: col(b.prazo), '--i': atraso } as CSSProperties} aria-hidden="true" />}
      {b.exibe !== null && b.exibe >= 0 && <span className={`gantt-exibe${b.exibe < b.ate && !b.aberta ? ' foi' : ''}`} style={{ gridColumn: col(b.exibe), '--i': atraso } as CSSProperties} aria-hidden="true" />}
      {dirOuEsq && contaAoLado ? (
        <span className={`gantt-rotulo${longe + 4 <= n - 1 ? ' dir' : ' esq'}`} style={{ ...dirOuEsq, '--i': atraso } as CSSProperties} aria-hidden="true">
          <Icone nome="arte" tam={12} traco={2} />
          {/* #569: a conta de toda tela ("1 de 3"); #382: na entregue, só as artes */}
          {contaDasArtes(p.artes.entregues, artes, p.etapa).numero}
        </span>
      ) : null}
    </div>
  );
}

function Legenda() {
  return (
    <div className="gantt-legenda" aria-hidden="true">
      <span>
        <i className="gantt-barra entrada" />
        Entrada
      </span>
      <span>
        <i className="gantt-barra produzindo" />
        Produzindo
      </span>
      <span>
        <i className="gantt-barra entregue" />
        Entregue
      </span>
      <span>
        <i className="gantt-atraso" />
        Atraso
      </span>
      <span>
        <i className="gantt-prazo" />
        Prazo
      </span>
      <span>
        <i className="gantt-exibe" />
        Exibição
      </span>
      <span>
        <i className="gantt-hoje-leg" />
        Hoje
      </span>
    </div>
  );
}

/* ---------- o minimapa ---------- */

/** O lugar de uma data no minimapa (a mais larga, "28/12", com um respiro) e o quanto ela pode passar do último dia. */
const LUGAR_DA_DATA = 36;
const FOLGA_A_DIREITA = 8;

/** A campanha inteira, em fios: a janela à vista, que se arrasta (o ponteiro) e anda pelas setas (o teclado), pela
    peça comum dos minimapas (`MinimapaComJanela`, #257). */
function Minimapa({ pecas, barras, n, hoje, dias, janela, irPara, pegar }: { pecas: readonly CardDaCampanha[]; barras: Map<string, BarraDaPeca>; n: number; hoje: number; dias: string[]; janela: { ini: number; fim: number }; irPara: (x: number, liso?: boolean) => void; pegar: () => (andou: number) => void }) {
  const pc = (x: number) => `${(x / n) * 100}%`;
  const ordem = [...pecas].sort((a, b) => (barras.get(a.id)?.ent ?? 0) - (barras.get(b.id)?.ent ?? 0));
  // as linhas dos fios cabem na altura do mapa (até 3 px de passo)
  const passo = Math.min(3.2, 34 / Math.max(1, ordem.length));
  // a largura em que os dias se medem: no mapa estreito ou na campanha longa, a data de uma semana cobria a vizinha
  const [largura, setLargura] = useState(0);
  const medir = useCallback((marca: HTMLElement | null) => {
    const dentro = marca?.parentElement;
    if (!dentro) return;
    setLargura(dentro.clientWidth);
    if (typeof ResizeObserver === 'undefined') return;
    const o = new ResizeObserver(() => setLargura(dentro.clientWidth));
    o.observe(dentro);
    return () => o.disconnect();
  }, []);
  const aCada = largura ? Math.ceil(LUGAR_DA_DATA / ((7 / n) * largura)) : 1;
  const semanas = dias.map((d, i) => ({ d, i })).filter(({ i }) => i % (7 * aCada) === 0 && (!largura || (i / n) * largura + LUGAR_DA_DATA <= largura + FOLGA_A_DIREITA));
  return (
    <MinimapaComJanela
      eixo="x"
      janela={janela}
      irPara={irPara}
      pegar={pegar}
      rotulo="A campanha inteira: arraste a janela para ir a outro dia"
      valorEscrito={dias.length ? `a partir de ${diaComASemana(dias[Math.min(dias.length - 1, Math.floor(janela.ini * n))])}` : undefined}
      passo={1 / n}
      passoGrande={7 / n}
      className="gantt-mapa"
      classeDentro="gantt-mapa-dentro"
      classeJanela="gantt-mapa-janela"
      folga={[8, 8]}
    >
      {ordem.map((p, r) => {
        const b = barras.get(p.id)!;
        const top = `${r * passo}px`;
        const tom = b.aberta && b.atraso ? 'atrasou' : etapaDaBarra(p);
        return (
          <span key={p.id}>
            <span className={`gantt-mapa-fio ${tom}`} style={{ left: pc(b.ent), width: pc(b.ate + (b.aberta ? 0.5 : 1) - b.ent), top }} />
            {b.resto && <span className="gantt-mapa-resto" style={{ left: pc(b.resto[0] + 0.5), width: pc(b.resto[1] + 0.5 - b.resto[0]), top }} />}
            {b.exibe !== null && <span className="gantt-mapa-exibe" style={{ left: pc(b.exibe + 0.5), top: `${r * passo - 1}px` }} />}
          </span>
        );
      })}
      {hoje >= 0 && <span className="gantt-mapa-hoje" style={{ left: pc(hoje + 0.5) }} />}
      <span ref={medir} hidden />
      {semanas.map(({ d, i }) => (
        <span key={d} className="gantt-mapa-sem" style={{ left: pc(i) }}>
          {diaCurto(d)}
        </span>
      ))}
    </MinimapaComJanela>
  );
}
