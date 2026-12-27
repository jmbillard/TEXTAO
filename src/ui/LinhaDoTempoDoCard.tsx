import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { agrupamentoDoTempo, lembrarAgrupamentoDoTempo } from '../dados/armazenamento';
import { primeiroNome } from '../dados/cores';
import { dobrarAutomacao, gruposDaLinhaDoTempo, quemMexeu, type AgrupamentoDoTempo, type GrupoDaLinha } from '../modelo/gruposDaLinhaDoTempo';
import type { ItemDaLinhaDoTempo } from '../modelo/linhaDoTempo';
import { quandoEscrito } from '../modelo/prazo';
import { SeletorComIcones, type OpcaoDoSeletor } from './IconeDoSeletor';
import { Icone } from './icones';
import { BolinhaDeEstado } from './pecas';
import { Bolinha, type PessoaDoCard } from './pecasDoCard';
import { Secao } from './ProducaoAberta';
import { useTelaDeCelular } from './faixa';
import { Vagas } from './vagas';
import { TextoDaBolinha } from './TextoDaBolinha';
import './linhaDoTempo.css';

/* A linha do tempo (#403, a E do #400): a mesma peça no card aberto e na revisão, no lugar da ListaDoTempo de antes.
   Cada evento leva, à esquerda, a bolinha na cor da pessoa (a `Bolinha` do card), o nome e o quando, e à direita a ação;
   um fio liga as bolinhas do grupo. Em cima, a faixa de quem mexeu (cada pessoa com o número de ações; um toque filtra
   só ela, "só X · todos"; a automação do Trello por último). Os grupos são por etapa (o padrão) ou por data, no
   `SeletorComIcones` do rótulo, lembrado por pessoa (`card.tempo.agrupar`), e recolhem. A automação do Trello fica
   discreta (a bolinha pequena e vazada com o raio, o texto menor e cinza), e as ações seguidas dela viram "fez N
   mudanças". Recolhida, a seção mostra só a última ação, sem a faixa. */

/** O evento da linha do tempo com as ações dele embaixo da ação (#345: o "ver" e o "restaurar" das versões do texto). */
export interface ItemDoTempoComAcoes extends ItemDaLinhaDoTempo {
  acoes?: ReactNode;
}

const OPCOES: readonly OpcaoDoSeletor<AgrupamentoDoTempo>[] = [
  { id: 'etapa', nome: 'Etapa', icone: <Icone nome="etapas" tam={14} traco={2} />, dica: 'Por etapa: Entrada, Produzindo, Entregue' },
  { id: 'data', nome: 'Data', icone: <Icone nome="calendario" tam={14} traco={2} />, dica: 'Por data: hoje, ontem…' },
];

/** A bolinha dos grupos de antes do card: a vazada da revisão e, #427, a da aprovação (a mesma do ciclo do roteiro). */
const BOLINHA_DO_GRUPO: Partial<Record<string, string>> = { revisao: 'card', escrita: 'aprovacao' };
const chaveDe = (i: ItemDaLinhaDoTempo) => `${i.quando}|${i.texto}`;
const AUTOMACAO_CURTA = 'automação';

/** O nome à esquerda: o inteiro e o primeiro (no celular e na lateral da revisão, pelo CSS); a automação, "automação". */
function NomeDoTempo({ i }: { i: ItemDaLinhaDoTempo }) {
  if (!i.quem) return null;
  const curto = i.automacao ? AUTOMACAO_CURTA : primeiroNome(i.quem.trim());
  return (
    <span className="lt-nome" title={i.quem}>
      <span className="lt-nome-inteiro">{i.quem}</span>
      {curto !== i.quem && (
        <span className="lt-nome-curto" aria-hidden="true">
          {curto}
        </span>
      )}
    </span>
  );
}

/** A bolinha de quem fez: a da pessoa (na cor dela), a pequena vazada com o raio (a automação) ou o traço (sem quem). */
function BolinhaDoTempo({ i, pessoa }: { i: Pick<ItemDaLinhaDoTempo, 'quem' | 'automacao' | 'quemSemId'>; pessoa: (nome: string) => PessoaDoCard }) {
  if (i.automacao)
    return (
      <span className="lt-mini" aria-hidden="true">
        <Icone nome="raio" tam={9} traco={2.2} />
      </span>
    );
  if (!i.quem)
    return (
      <span className="cu-bolinha lt-sem" aria-hidden="true">
        <TextoDaBolinha texto="–" />
      </span>
    );
  // #403: só com o nome (sem o id de quem fez), as iniciais na cor neutra
  return <Bolinha p={pessoa(i.quem)} neutra={!!i.quemSemId} />;
}

/** Um evento: à esquerda a bolinha, o nome e o quando; à direita a ação (a mudança de etapa com a `BolinhaDeEstado`) e,
    embaixo, as ações dele. Só spans: vai também dentro do botão do resumo. */
export function ItemDoTempo({ i, pessoa, ultimo = false, acao }: { i: ItemDoTempoComAcoes; pessoa: (nome: string) => PessoaDoCard; ultimo?: boolean; /** no lugar da ação (o "fez N mudanças") */ acao?: ReactNode }) {
  const q = quandoEscrito(i.quando);
  return (
    <span className={`cu-tempo-item lt-item${i.automacao ? ' automacao' : ''}${ultimo ? ' ultimo' : ''}${i.doPROMeiro ? ' promeiro' : ''}`} data-card={chaveDe(i)}>
      <span className="lt-quem">
        <BolinhaDoTempo i={i} pessoa={pessoa} />
        <span className="lt-nome-e-quando">
          <NomeDoTempo i={i} />
          <time dateTime={i.quando} title={q.completo}>
            {q.curto}
          </time>
        </span>
      </span>
      <span className="lt-acao">
        {acao ?? (
          <span className="cu-tempo-texto">
            {i.abreEtapa && i.etapa && <BolinhaDeEstado estado={i.etapa} />}
            {i.acao}
          </span>
        )}
        {!acao && i.acoes && <span className="cu-tempo-acoes">{i.acoes}</span>}
      </span>
    </span>
  );
}

/** A faixa de quem mexeu: cada pessoa com o número de ações; um toque filtra só ela (de novo, ou o "todos", volta). */
function FaixaDeQuemMexeu({ itens, filtro, filtrar, pessoa }: { itens: readonly ItemDaLinhaDoTempo[]; filtro: string | null; filtrar: (q: string | null) => void; pessoa: (nome: string) => PessoaDoCard }) {
  const quem = quemMexeu(itens);
  if (!quem.length) return null;
  const doFiltro = quem.find((q) => q.quem === filtro);
  return (
    <div className="lt-faixa" role="group" aria-label="Quem mexeu">
      {quem.map((q) => (
        <button key={q.quem} type="button" className={`lt-pessoa${q.automacao ? ' automacao' : ''}`} aria-pressed={filtro === q.quem} aria-label={`Só ${q.automacao ? 'a ' : ''}${q.quem}: ${q.n}`} title={`${q.quem}: ${q.n}`} onClick={() => filtrar(filtro === q.quem ? null : q.quem)}>
          <BolinhaDoTempo i={q} pessoa={pessoa} />
          <span className="lt-n" aria-hidden="true">
            <TextoDaBolinha contagem texto={q.n} />
          </span>
        </button>
      ))}
      {doFiltro && (
        <span className="lt-filtro">
          só {doFiltro.automacao ? 'a automação' : primeiroNome(doFiltro.quem)} ·{' '}
          <button type="button" className="botao-texto" onClick={() => filtrar(null)}>
            todos
          </button>
        </span>
      )}
    </div>
  );
}

/** O quando do grupo: por data, o dia curto ("qua 2/12"); por etapa, desde o primeiro evento (e até o último, na que passou). */
function sobreOGrupo(g: GrupoDaLinha, atual: boolean) {
  if (g.dia !== undefined) return g.dia === g.nome ? '' : g.dia;
  const de = quandoEscrito(g.itens[g.itens.length - 1].quando).curto;
  return atual || g.itens.length === 1 ? `desde ${de}` : `${de} → ${quandoEscrito(g.itens[0].quando).curto}`;
}

/** Um grupo: o cabeçalho que recolhe (fechado, as bolinhas de quem mexeu e a conta) e os eventos, com o fio. */
function GrupoDoTempo({ g, atual, aberto, alternar, pessoa, ultimo }: { g: GrupoDaLinha<ItemDoTempoComAcoes>; atual: boolean; aberto: boolean; alternar: () => void; pessoa: (nome: string) => PessoaDoCard; ultimo: ItemDaLinhaDoTempo | undefined }) {
  const [dobras, setDobras] = useState<ReadonlySet<string>>(new Set());
  const pessoas = [...new Set(g.itens.filter((i) => i.quem && !i.automacao).map((i) => i.quem as string))];
  const passos = dobrarAutomacao(g.itens).flatMap((p) => (p.tipo === 'automacao' && dobras.has(chaveDe(p.itens[0])) ? p.itens.map((item) => ({ tipo: 'item' as const, item })) : [p]));
  const sobre = sobreOGrupo(g, atual);
  return (
    <section className="lt-grupo" data-grupo={g.id}>
      <button type="button" className="lt-cab" aria-expanded={aberto} onClick={alternar}>
        {g.etapa && <BolinhaDeEstado estado={BOLINHA_DO_GRUPO[g.etapa] ?? g.etapa} tam="ficha" />}
        <b>{g.nome}</b>
        {sobre && <span className="lt-sobre">{sobre}</span>}
        <span className="lt-fio" />
        {!aberto && (
          <span className="lt-pilha" aria-hidden="true">
            {pessoas.slice(0, 4).map((q) => (
              <Bolinha key={q} p={pessoa(q)} neutra={g.itens.every((i) => i.quem !== q || i.quemSemId)} />
            ))}
          </span>
        )}
        <span className="lt-conta">{g.itens.length}</span>
        <Icone nome="baixo" tam={13} traco={2} />
      </button>
      <div className={`lt-dobra${aberto ? '' : ' fechada'}`} inert={!aberto}>
        <div>
          <ol className="cu-tempo-lista lt-lista" aria-label={`Linha do tempo: ${g.nome}`}>
            <Vagas como="li" itens={passos} chave={(p) => (p.tipo === 'item' ? chaveDe(p.item) : `dobra|${chaveDe(p.itens[0])}`)}>
              {(p) =>
                p.tipo === 'item' ? (
                  <ItemDoTempo i={p.item} pessoa={pessoa} ultimo={p.item === ultimo} />
                ) : (
                  <ItemDoTempo
                    i={p.itens[0]}
                    pessoa={pessoa}
                    acao={
                      <button type="button" className="lt-mais" onClick={() => setDobras((d) => new Set([...d, chaveDe(p.itens[0])]))}>
                        fez {p.itens.length} mudanças
                      </button>
                    }
                  />
                )
              }
            </Vagas>
          </ol>
        </div>
      </div>
    </section>
  );
}

/** Sem evento, o lugar fica sem texto, e só o leitor de tela ouve que não há. */
export const SemEventos = () => <span className="lt-leitor">nenhum evento</span>;

/**
 * A linha do tempo inteira, na `Secao` do card que recolhe: aberta, a conta e o agrupamento no rótulo, a faixa de quem
 * mexeu e os grupos; recolhida, só a última ação. #408: o rótulo sem o total (cada grupo tem a conta dele).
 * #441: com `naCaixa`, só o conteúdo, para a caixa da linha do tempo aberta do card (o rótulo e a última ação ficam no
 * pé, no `TempoNoPe`): em cima, a faixa de quem mexeu (o número ao lado de cada bolinha) e o Etapa · Data à direita; os
 * grupos rolam por dentro, longe dos cantos.
 * @param pessoa a pessoa pelo nome (o e-mail dá a cor da bolinha, como no card)
 */
export function LinhaDoTempoDoCard({ id, itens, aberta, alternar, pessoa, naCaixa = false }: { id: string; itens: readonly ItemDoTempoComAcoes[]; aberta: boolean; alternar: () => void; pessoa: (nome: string) => PessoaDoCard; naCaixa?: boolean }) {
  const [por, setPor] = useState<AgrupamentoDoTempo>(agrupamentoDoTempo);
  const [filtro, setFiltro] = useState<string | null>(null);
  const [abertos, setAbertos] = useState<Record<string, boolean>>({});
  const escolher = (a: AgrupamentoDoTempo) => {
    if (a === por) return;
    setPor(a);
    void lembrarAgrupamentoDoTempo(a);
  };
  const filtroValido = filtro && itens.some((i) => i.quem === filtro) ? filtro : null;
  const grupos = gruposDaLinhaDoTempo(itens, { por, filtro: filtroValido });
  const atual = gruposDaLinhaDoTempo(itens, { por })[0]?.id;
  const ultimo = itens[0];
  const resumo = ultimo ? <ItemDoTempo i={{ ...ultimo, acoes: undefined }} pessoa={pessoa} ultimo /> : <SemEventos />;
  const seletor = (
    <span className="lt-extra">
      {/* #408: sem o número solto do total (cada grupo já tem a conta dele) */}
      <SeletorComIcones className="lt-agrupar" rotulo="Agrupar a linha do tempo" dado="agrupar" opcoes={OPCOES} escolhida={por} escolher={escolher} />
    </span>
  );
  /* #498 (o topo do protótipo do #459): à esquerda o que já ficava lá (o título; na caixa, a faixa de quem mexeu), no
     meio o Etapa · Data e, na ponta direita, o × que recolhe a linha do tempo, como o clique no título */
  const fechar = (
    <button type="button" className="botao-icone pequeno lt-fechar" aria-label="Fechar a linha do tempo" title="Fechar a linha do tempo" onClick={() => {
      alternar();
      // o foco volta ao rótulo que abre (o do pé, na caixa; o título, na seção), como no Esc da caixa
      document.getElementById(`cu-rotulo-${id}`)?.focus({ preventScroll: true });
    }}>
      <Icone nome="fechar" tam={15} traco={1.9} />
    </button>
  );
  const osGrupos = (
    <div className="lt-grupos">
      {grupos.map((g) => {
        const k = `${por}|${g.id}`;
        const aberto = abertos[k] ?? g.abertoDeInicio;
        return <GrupoDoTempo key={k} g={g} atual={g.id === atual} aberto={aberto} alternar={() => setAbertos((a) => ({ ...a, [k]: !aberto }))} pessoa={pessoa} ultimo={filtroValido ? undefined : ultimo} />;
      })}
    </div>
  );
  // sem evento, o pé não abre (`TempoNoPe`): não há caixa a desenhar
  if (naCaixa)
    return itens.length ? (
      <div className="lt lt-na-caixa" data-agrupar={por} id={`cu-corpo-${id}`} aria-labelledby={`cu-rotulo-${id}`} role="region">
        <div className="lt-topo">
          <FaixaDeQuemMexeu itens={itens} filtro={filtroValido} filtrar={setFiltro} pessoa={pessoa} />
          {seletor}
          {fechar}
        </div>
        <div className="lt-rola">{osGrupos}</div>
      </div>
    ) : null;
  return (
    <Secao id={id} titulo="Linha do tempo" resumo={resumo} aberta={aberta} alternar={alternar} extra={aberta ? <span className="lt-topo-do-rotulo">{itens.length > 0 && seletor}{fechar}</span> : undefined}>
      {itens.length ? (
        <div className="lt" data-agrupar={por}>
          <FaixaDeQuemMexeu itens={itens} filtro={filtroValido} filtrar={setFiltro} pessoa={pessoa} />
          {osGrupos}
        </div>
      ) : (
        <SemEventos />
      )}
    </Secao>
  );
}

/**
 * A linha do tempo no pé do card aberto (#441): o rótulo, que abre e fecha a caixa dela, e, recolhida, a última ação ao
 * lado (quem, quando e o que, como na lista). Quando o que fez não cabe numa linha ao lado (e sempre no celular), fica só
 * a bolinha da pessoa e o que fez, numa linha, cortado no fim com reticências e inteiro no title: a única exceção à regra
 * de nada cortar, só aqui. Sem evento, só o rótulo: nada a abrir.
 */
export function TempoNoPe({ id, itens, aberta, alternar, pessoa }: { id: string; itens: readonly ItemDoTempoComAcoes[]; aberta: boolean; alternar: () => void; pessoa: (nome: string) => PessoaDoCard }) {
  const caixa = useRef<HTMLDivElement>(null);
  const celular = useTelaDeCelular();
  const [compacta, setCompacta] = useState(celular);
  const ultimo = itens[0];
  useLayoutEffect(() => {
    const el = caixa.current;
    if (!el) return;
    const medir = () => {
      const t = el.querySelector<HTMLElement>('.cu-resumo .cu-tempo-texto');
      const r = el.querySelector<HTMLElement>('.cu-resumo');
      if (r && t) r.title = t.textContent ?? '';
      if (!t || celular) return setCompacta(!!t && celular);
      // o teste: o que fez, numa linha só, no lugar da lista (quem e quando à esquerda), cabe?
      el.classList.remove('compacta');
      el.classList.add('medindo');
      const cabe = t.scrollWidth <= t.clientWidth + 1;
      el.classList.remove('medindo');
      el.classList.toggle('compacta', !cabe);
      setCompacta(!cabe);
    };
    medir();
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(medir) : null;
    ro?.observe(el);
    return () => ro?.disconnect();
  }, [celular, aberta, ultimo]);
  if (!ultimo)
    return (
      <div className="cu-rotulo cu-pe-tempo" ref={caixa}>
        <h3>
          <span className="lt-sem-abrir">
            <Icone nome="historico" tam={15} traco={1.8} />
            Linha do tempo
          </span>
        </h3>
        <SemEventos />
      </div>
    );
  return (
    <div className={`cu-rotulo cu-pe-tempo${compacta ? ' compacta' : ''}`} ref={caixa}>
      <h3>
        <button type="button" id={`cu-rotulo-${id}`} aria-expanded={aberta} aria-controls={`cu-corpo-${id}`} onClick={alternar}>
          <Icone nome="historico" tam={15} traco={1.8} />
          Linha do tempo
          <Icone nome="baixo" tam={13} traco={2} />
        </button>
      </h3>
      {/* #465: aberta, a última ação fica no lugar, invisível: o pé não muda de altura e a caixa sobe do mesmo ponto */}
      <button type="button" className={`cu-resumo${aberta ? ' cu-resumo-guardado' : ''}`} tabIndex={-1} aria-hidden={aberta || undefined} onClick={alternar}>
        <ItemDoTempo i={{ ...ultimo, acoes: undefined }} pessoa={pessoa} ultimo />
      </button>
    </div>
  );
}
