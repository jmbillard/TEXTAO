/* A peça nova das Pendências: uma tela só para corrigir o que está errado nos dados, com o contexto para decidir.
   O esqueleto é a fila: as listas da pessoa nas abas (a `AbaDaLista`), cada linha se resolve na linha, o contexto fica
   ao lado (no computador) ou abre embaixo da linha (no celular e no tablet). Onde é preciso comparar, vira grade: as
   faltas da mesma atração na mesma linha, as Produções agrupadas pela key, um card por linha nas Duplicadas.
   O que é novo por dentro: a Falta (o buraco com o palpite e o motivo à vista), o grupo da key, a comparação dos cards,
   a conferência do lote, o apagar que o Enter não dispara e o pé que guarda o lugar da caixinha do desfazer.
   O resto é peça do app: `AbaDaLista`, `PilulaDeFiltro`, `EscolhaNoBalao`, `BolinhaDeEstado`, `BolinhaDeAviso`,
   `SeloDaPraca`, `BotaoDoTrello`, `CartaoDeAviso`, `EtiquetaDeNovo`, `CaixinhaDoDesfazer`, `Vagas`, `Dobra`, `Vazio`,
   o `CampoDeCaminho` (em linhas, no lugar do caminho que se lê) e os `Chips` das keys. */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { AbaDaLista, BolinhaDeAviso, BolinhaDeEstado, BotaoDoTrello, CartaoDeAviso, PilulaDeFiltro, Vazio } from '../../../src/ui/pecas';
import { Dobra } from '../../../src/ui/ArtesQueRecolhem';
import { EscolhaNoBalao, type OpcaoDaEscolha } from '../../../src/ui/BalaoDeEscolha';
import { CampoDeCaminho } from '../../../src/ui/CampoDeCaminho';
import { EtiquetaDeNovo } from '../../../src/ui/ConversaDoCard';
import { CaixinhaDoDesfazer } from '../../../src/ui/desfazer';
import { Icone, type NomeIcone } from '../../../src/ui/icones';
import { Chips } from '../../../src/ui/pecasDosCadastros';
import { SeloDaPraca } from '../../../src/ui/SeloDaPraca';
import { Vagas } from '../../../src/ui/vagas';
import { pecaNova } from '../../base/PecaNova';
import { ACERVOS, ATRACOES, ATRACOES_PARA_LIGAR, AVISOS, CAMPOS_DA_ATRACAO, CASOS, CATEGORIAS, MOTIVOS_DE_NAO_PRECISAR, NOME_DO_CAMPO, PESSOAS, PRACAS, PRODUCOES, REDATORES } from '../dados';
import type { Atracao, Aviso, Campo, CampoDaAtracao, CampoDaProducao, Card, Caso, ListaId, Palpite, Praca, Producao, Tambem } from '../dados';
import { NAO_PRECISA, useRevisao, type ItemDoPasso, type Passo, type Revisao } from '../estado';
import './revisao.css';

type Aba = ListaId | 'resolvidos';
/** As listas da tela. Um tipo novo de problema entra numa lista (uma pílula a mais) ou vira uma lista nova (uma linha aqui). */
const LISTAS: readonly { id: ListaId; nome: string; icone: NomeIcone; comPraca: boolean }[] = [
  { id: 'atracoes', nome: 'Atrações', icone: 'atracao', comPraca: false },
  { id: 'producoes', nome: 'Produções', icone: 'producao', comPraca: true },
  { id: 'duplicadas', nome: 'Duplicadas', icone: 'paginas', comPraca: true },
  { id: 'manutencao', nome: 'Manutenção', icone: 'ajustes', comPraca: true },
];
const TIPO_DO_AVISO: Record<Aviso['tipo'], { nome: string; icone: NomeIcone }> = {
  fora: { nome: 'fora do Trello', icone: 'semCard' },
  apagar: { nome: 'apagar que falhou', icone: 'lixo' },
  sumiu: { nome: 'projeto do Padeiro que sumiu', icone: 'atencao' },
};

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
const norm = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const emLista = (nomes: string[], max = 3) => (nomes.length <= max ? nomes.join(', ') : `${nomes.slice(0, max).join(', ')} e mais ${nomes.length - max}`);
const porPraca = (ps: readonly Producao[]) => PRACAS.map((s) => [s, ps.filter((p) => p.praca === s).length] as const).filter(([, n]) => n).map(([s, n]) => `${n} ${s === 'RJ' ? 'do' : 'de'} ${s}`).join(' e ');
const entregues = (c: Card) => c.artes.filter((a) => a.entregue).length;
const resumoDasArtes = (c: Card) => (c.artes.length ? `${entregues(c)} de ${c.artes.length}` : 'nenhuma');
const TODAS_AS_PRACAS = 'todas';
/** As pastas que o PROMeiro já conhece (as das atrações e as dos palpites): o autocompletar do campo de caminho. */
const PASTAS_CONHECIDAS = [...new Set(ATRACOES.flatMap((a) => (['projeto', 'output'] as const).flatMap((c) => [a.tem[c], a.palpites[c]?.valor])).filter((v): v is string => !!v))];

/** O que a pessoa usou por último (teclado ou toque) e quando a tela gravou pela última vez: o foco só anda sozinho
    para quem está no teclado, e um Enter nunca vale por duas decisões. */
const uso = { teclado: false, gravou: 0 };
const TRAVA_DO_ENTER = 350;

function useLargo() {
  const [largo, setLargo] = useState(() => window.matchMedia('(min-width: 1100px)').matches);
  useEffect(() => {
    const m = window.matchMedia('(min-width: 1100px)');
    const ouvir = () => setLargo(m.matches);
    m.addEventListener('change', ouvir);
    return () => m.removeEventListener('change', ouvir);
  }, []);
  return largo;
}

/* ─────────────────────────── as peças pequenas ─────────────────────────── */

const Novo = ({ novo }: { novo?: boolean }) => (novo ? <span className="pr-novo"><BolinhaDeAviso rotulo="Chegou desde ontem" /></span> : null);
const Etapa = ({ etapa }: { etapa: string }) => (
  <span className="pr-etapa">
    <BolinhaDeEstado estado={etapa} />
    {etapa}
  </span>
);
/** As keys, uma por etiqueta: a vírgula separa. */
const Keys = ({ valor }: { valor: string }) => (
  <span className="pr-keys">
    {valor.split(',').map((k) => k.trim()).filter(Boolean).map((k) => (
      <span key={k} className="pr-key">{k}</span>
    ))}
  </span>
);
const Valor = ({ campo, valor }: { campo: Campo; valor: string }) => (campo === 'keys' ? <Keys valor={valor} /> : <span className="pr-valor" data-mono={campo === 'projeto' || campo === 'output' || undefined}>{valor}</span>);

function Tambens({ itens, ir }: { itens?: Tambem[]; ir: (t: Tambem) => void }) {
  if (!itens?.length) return null;
  return (
    <p className="pr-tambem">
      <Icone nome="elo" tam={13} />
      <span>
        Também:{' '}
        {itens.map((t, i) => (
          <span key={t.alvo}>
            {i > 0 && '; '}
            {t.texto}{' '}
            <button type="button" className="botao-texto" onClick={() => ir(t)}>
              ver
            </button>
          </span>
        ))}
      </span>
    </p>
  );
}

/** "Não precisa": dispensa a falta e guarda o motivo. Com o motivo sugerido, um toque; sem ele, a lista dos motivos. */
function NaoPrecisa({ campo, sugerido, de, dizer }: { campo: CampoDaProducao; sugerido?: string; de: string; dizer: (motivo: string) => void }) {
  if (sugerido)
    return (
      <button type="button" className="botao pr-botao pr-quieto" onClick={() => dizer(sugerido)}>
        Não precisa: {sugerido}
      </button>
    );
  return <EscolhaNoBalao valor="" opcoes={MOTIVOS_DE_NAO_PRECISAR[campo].map((m) => ({ id: m, nome: m }))} escolher={dizer} rotulo={`Por que ${de} não precisa de ${NOME_DO_CAMPO[campo]}`} titulo="Não precisa porque…" vazio="não precisa" fixo noPeNoCelular className="pr-escolha pr-quieta" />;
}

interface Conferido {
  aviso: string;
  /** o valor não pode ser gravado (a pasta fora da raiz); sem ele, a pessoa pode "usar mesmo assim" */
  barra?: boolean;
}

/**
 * A Falta: o buraco de uma propriedade. Com palpite, mostra o valor, o motivo e o aviso à vista, e o check aceita. O
 * caminho (projeto, output) é sempre o campo de caminho do app, com o check dentro dele, como os ícones do caminho no
 * card: clicar nele edita, sair ou o Enter grava o que mudou, o Esc desiste. Nas keys, o lápis troca o palpite pelos chips. Sem palpite, o campo já vem aberto
 * (escrever) ou a lista (escolher). O valor escrito à mão passa pela conferência antes de gravar (a key que já é de
 * outra atração, a pasta fora da raiz).
 */
function Falta({ campo, de, palpite, opcoes, gravar, conferir, extra, dica, depois, semRotulo }: { campo: Campo; de: string; palpite?: Palpite; opcoes?: OpcaoDaEscolha[]; gravar: (valor: string) => void; conferir?: (valor: string) => Conferido | null; extra?: ReactNode; dica?: string; depois?: ReactNode; semRotulo?: boolean }) {
  const [escrevendo, setEscrevendo] = useState(false);
  const caminho = campo === 'projeto' || campo === 'output';
  // o caminho é sempre o campo, como no card: com palpite, o campo já vem com ele
  const [texto, setTexto] = useState(caminho ? (palpite?.valor ?? '') : '');
  const [pendente, setPendente] = useState<Conferido | null>(null);
  /** nas keys, o que está digitado e ainda não virou chip */
  const [solto, setSolto] = useState(false);
  const desistiu = useRef(false);
  const lugar = useRef<HTMLSpanElement>(null);
  const nome = NOME_DO_CAMPO[campo];
  // o lápis das keys abre os chips já com o foco
  useEffect(() => {
    const el = escrevendo ? lugar.current?.querySelector<HTMLInputElement | HTMLTextAreaElement>('input, textarea') : null;
    if (!el) return;
    el.focus({ preventScroll: true });
    el.setSelectionRange(el.value.length, el.value.length);
  }, [escrevendo]);
  const escrever = (valor: string) => {
    desistiu.current = false;
    setTexto(valor);
    setEscrevendo(true);
  };
  const desistir = () => {
    desistiu.current = true;
    setEscrevendo(false);
    setPendente(null);
    setSolto(false);
  };
  const mudar = (valor: string) => (setTexto(valor), setPendente(null));
  const tentar = (valor: string, mesmoAssim = false) => {
    const v = valor.trim();
    if (!v) return;
    const c = mesmoAssim ? null : (conferir?.(v) ?? null);
    if (c) return setPendente(c);
    setPendente(null);
    setEscrevendo(false);
    setTexto('');
    setSolto(false);
    gravar(v);
  };
  /** Sair do campo de caminho ou o Enter, como no card: grava o que mudou. O palpite sem mudança espera o aceitar, e o
      campo esvaziado volta ao palpite. */
  const sairDoCaminho = () => {
    if (desistiu.current) return;
    if (palpite && (!texto.trim() || texto.trim() === palpite.valor)) return setTexto(palpite.valor);
    tentar(texto);
  };
  const tecla = (e: KeyboardEvent) => {
    if (caminho) {
      if (e.key !== 'Escape') return;
      // o Esc desiste: o campo volta ao palpite (ou ao vazio) e perde o foco, sem gravar
      desistiu.current = true;
      setTexto(palpite?.valor ?? '');
      setPendente(null);
      (e.target as HTMLElement).blur();
      desistiu.current = false;
      return;
    }
    if (e.key === 'Escape' && palpite) return desistir();
    // nas keys, o Enter no campo vazio guarda os chips (com texto, o Enter cria o chip)
    if (campo === 'keys' && e.key === 'Enter' && !e.repeat && (e.target as HTMLInputElement).value === '') tentar(texto);
  };
  const comPalpite = !!palpite && !escrevendo;
  const mudado = caminho && !!palpite && texto.trim() !== palpite.valor;
  return (
    <div className="pr-falta" data-campo={campo}>
      {!semRotulo && <span className="pr-falta-campo">{nome}</span>}
      <div className="pr-falta-valor">
        {caminho ? (
          <>
            <span className="pr-campo" {...(palpite && !palpite.aviso ? {} : { 'data-foco': '' })} onKeyDown={tecla}>
              <CampoDeCaminho
                emLinhas
                rotulo={`${nome} de ${de}`}
                valor={texto}
                mudar={mudar}
                gravar={sairDoCaminho}
                referencias={PASTAS_CONHECIDAS}
                dentro={
                  palpite && !palpite.aviso ? (
                    <button type="button" className="botao-icone pr-aceitar-dentro" data-foco data-mudado={mudado || undefined} tabIndex={mudado ? -1 : undefined} title="Aceitar a sugestão" aria-label={`Aceitar a sugestão: ${nome} de ${de}`} onClick={() => tentar(palpite.valor, true)}>
                      <Icone nome="certo" tam={16} />
                    </button>
                  ) : undefined
                }
              />
            </span>
            {pendente ? (
              <span className="pr-aviso" role="alert">
                <BolinhaDeEstado estado="falta" /> {pendente.aviso}
              </span>
            ) : (
              <span className="pr-motivo">
                {palpite ? palpite.motivo : (dica ?? 'sem palpite')}
                {palpite && extra}
              </span>
            )}
            {palpite?.aviso && !mudado && (
              <span className="pr-aviso">
                <BolinhaDeEstado estado="falta" /> {palpite.aviso}
              </span>
            )}
          </>
        ) : comPalpite ? (
          <>
            <Valor campo={campo} valor={palpite.valor} />
            <span className="pr-motivo">
              {palpite.motivo}
              {extra}
            </span>
            {palpite.aviso && (
              <span className="pr-aviso">
                <BolinhaDeEstado estado="falta" /> {palpite.aviso}
              </span>
            )}
          </>
        ) : opcoes ? (
          <span className="pr-motivo">{dica ?? 'sem palpite: escolha na lista'}</span>
        ) : (
          <>
            <span ref={lugar} className="pr-campo" data-foco onKeyDown={tecla} onInput={(e) => setSolto((e.target as HTMLInputElement).value.trim() !== '')}>
              <Chips className="pr-chips" itens={texto.split(',').map((k) => k.trim()).filter(Boolean)} mudar={(ks) => mudar(ks.join(', '))} rotulo={`${nome} de ${de}`} placeholder="key (várias com vírgula)" />
            </span>
            {pendente ? (
              <span className="pr-aviso" role="alert">
                <BolinhaDeEstado estado="falta" /> {pendente.aviso}
              </span>
            ) : (
              <span className="pr-motivo">
                {palpite ? palpite.motivo : (dica ?? 'sem palpite: nenhuma claquete chegou com este nome em 90 dias')}
                {palpite && extra}
              </span>
            )}
          </>
        )}
      </div>
      <div className="pr-falta-acoes">
        {palpite?.aviso && (comPalpite || (caminho && !mudado)) && (
          <button type="button" className="botao pr-botao pr-agir" onClick={() => tentar(palpite.valor, true)}>
            Usar mesmo assim
          </button>
        )}
        {palpite && !palpite.aviso && comPalpite && !caminho && (
          <button type="button" className="botao pr-botao pr-aceitar" data-foco title="Aceitar a sugestão" aria-label={`Aceitar a sugestão: ${nome} de ${de}`} onClick={() => tentar(palpite.valor, true)}>
            <Icone nome="certo" tam={16} />
          </button>
        )}
        {caminho ? null : opcoes ? (
          <EscolhaNoBalao valor={palpite?.valor ?? ''} opcoes={opcoes} escolher={(v) => tentar(v, true)} rotulo={palpite ? `Trocar ${nome} de ${de}` : `Escolher ${nome} de ${de}`} titulo={palpite ? `Trocar ${nome}` : `Escolher ${nome}`} vazio={`escolher ${nome}`} fixo icone={palpite ? <Icone nome="lapis" tam={15} /> : undefined} noPeNoCelular className="pr-escolha" dados={palpite && !palpite.aviso ? undefined : { 'data-foco': '' }} />
        ) : comPalpite ? (
          <button type="button" className="botao-icone pr-lapis" {...(palpite.aviso ? { 'data-foco': '' } : {})} title={`Escrever outro valor para ${nome}`} aria-label={`Escrever outro valor para ${nome} de ${de}`} onClick={() => escrever(palpite.valor)}>
            <Icone nome="lapis" tam={15} />
          </button>
        ) : (
          <>
            {pendente && !pendente.barra && (
              <button type="button" className="botao pr-botao pr-agir" onClick={() => tentar(texto, true)}>
                Usar mesmo assim
              </button>
            )}
            {(texto.trim() !== '' || solto) && !pendente && (
              <button type="button" className="botao pr-botao pr-agir" onClick={() => tentar(texto)}>
                Guardar
              </button>
            )}
            {palpite && (
              <button type="button" className="botao pr-botao pr-quieto" onClick={desistir}>
                Cancelar
              </button>
            )}
          </>
        )}
        {depois}
      </div>
    </div>
  );
}

/** O valor gravado nesta sessão continua na linha e dá para corrigir. */
const Gravado = ({ campo, valor, corrigir }: { campo: Campo; valor: string; corrigir: () => void }) => (
  <div className="pr-falta" data-gravado>
    <span className="pr-falta-campo">{NOME_DO_CAMPO[campo]}</span>
    <div className="pr-falta-valor">
      <Valor campo={campo} valor={valor} />
    </div>
    <div className="pr-falta-acoes">
      <span className="pr-motivo">gravado</span>
      <button type="button" className="botao-texto" onClick={corrigir}>
        corrigir
      </button>
    </div>
  </div>
);

/**
 * O apagar: um clique abre a confirmação no lugar dos botões, com o que sai e o que fica. O Enter nunca apaga (o foco
 * abre no Cancelar; o botão de apagar só aceita o clique ou Shift + Enter). Nos casos de risco, pede antes o visto no
 * que vai embora.
 */
function ConfirmarApagar({ rotulo, children, risco, visto, apagar, cancelar }: { rotulo: string; children: ReactNode; risco?: ReactNode; visto?: string; apagar: () => void; cancelar: () => void }) {
  const [viu, setViu] = useState(false);
  const liberado = !visto || viu;
  const voltar = useRef<HTMLButtonElement>(null);
  useEffect(() => voltar.current?.focus({ preventScroll: true }), []);
  const tecla = (e: KeyboardEvent) => {
    if (e.key === 'Escape') (e.preventDefault(), cancelar());
    if (e.key === 'Enter' && e.shiftKey && liberado && !e.repeat) (e.preventDefault(), apagar());
  };
  return (
    <div className="pr-confirmar" role="group" aria-label="Confirmar o apagar" onKeyDown={tecla}>
      <p className="pr-confirmar-texto">{children}</p>
      {risco}
      {visto && (
        <label className="pr-visto">
          <input type="checkbox" checked={viu} onChange={(e) => setViu(e.target.checked)} />
          <span>{visto}</span>
        </label>
      )}
      <div className="pr-acoes">
        <button ref={voltar} type="button" className="botao pr-botao pr-botao" onClick={cancelar}>
          Cancelar
        </button>
        <button type="button" className="botao pr-botao pr-perigo" data-apagar disabled={!liberado} onKeyDown={(e) => ((e.key === 'Enter' || e.key === ' ') && !e.shiftKey ? e.preventDefault() : undefined)} onKeyUp={(e) => (e.key === ' ' ? e.preventDefault() : undefined)} onClick={apagar}>
          <Icone nome="lixo" tam={15} /> {rotulo}
        </button>
        <span className="pr-motivo">O Enter não apaga: clique, ou Shift + Enter. Dá para recriar depois, nos Resolvidos.</span>
      </div>
    </div>
  );
}

/* ─────────────────────────── o contexto ─────────────────────────── */

function Ficha({ linhas }: { linhas: [string, ReactNode][] }) {
  return (
    <dl className="pr-ficha">
      {linhas.map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}
const Falta0 = () => <span className="pr-falta-texto">falta</span>;

function ContextoDaAtracao({ a, r, ligaveis }: { a: Atracao; r: Revisao; ligaveis: Producao[] }) {
  const v = (c: CampoDaAtracao) => r.valor(a.id, c) ?? a.tem[c];
  return (
    <div className="pr-contexto">
      <Ficha
        linhas={[
          ['categoria', v('categoria') ?? <Falta0 />],
          ['keys', v('keys') ? <Keys valor={v('keys')!} /> : <Falta0 />],
          ['projeto', v('projeto') ? <span className="pr-valor" data-mono>{v('projeto')}</span> : <Falta0 />],
          ['output', v('output') ? <span className="pr-valor" data-mono>{v('output')}</span> : <Falta0 />],
          ['acervo', v('acervo') ?? <Falta0 />],
          ['em 90 dias', plural(a.producoesEm90Dias, 'Produção', 'Produções')],
        ]}
      />
      {a.claquetes.length > 0 && (
        <div className="pr-bloco">
          <h4>Chegaram sem achar a atração</h4>
          <ul className="pr-lista-simples">
            {a.claquetes.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        </div>
      )}
      {ligaveis.length > 0 && (
        <div className="pr-bloco">
          <h4>A key liga {plural(ligaveis.length, 'Produção que espera', 'Produções que esperam')} por ela</h4>
          <ul className="pr-lista-simples">
            {ligaveis.map((p) => (
              <li key={p.id}>
                {p.claquete} <SeloDaPraca praca={p.praca} />
              </li>
            ))}
          </ul>
        </div>
      )}
      <p className="pr-motivo">O ano faz parte do caminho da pasta. A ficha completa da atração fica nos Cadastros.</p>
      <button type="button" className="botao-texto" title="No app, abre a ficha da atração nos Cadastros">
        Abrir a ficha
      </button>
    </div>
  );
}

function ContextoDaProducao({ p, r, ir }: { p: Producao; r: Revisao; ir: (t: Tambem) => void }) {
  const v = (c: CampoDaProducao) => r.valor(p.id, c) ?? p.tem[c];
  return (
    <div className="pr-contexto">
      <Ficha
        linhas={[
          ['card', <span className="pr-com-trello"><span className="pr-codigo">{p.codigo}</span><BotaoDoTrello href="https://trello.com/c/ficticio" pequeno /></span>],
          ['key', <Keys valor={p.key} />],
          ['atração', v('atracao') ?? <Falta0 />],
          ['redator', p.vertical ? 'vertical não leva redator' : (v('redator') ?? <Falta0 />)],
          ['pedido por', p.pediu],
          ['roteiro', p.roteiro || 'sem roteiro no PROMeiro'],
          ['chegou', p.chegou],
          ['entrega', p.entrega],
          ['etapa', <Etapa etapa={p.etapa} />],
          ['designers', p.designers],
          ['artes', p.artes.join(', ')],
        ]}
      />
      {p.redatoresDaAtracao && (
        <div className="pr-bloco">
          <h4>Quem escreveu as últimas desta atração</h4>
          <ul className="pr-lista-simples">
            {p.redatoresDaAtracao.map(([n, q]) => (
              <li key={n}>
                {n} <span className="pr-motivo">{plural(q, 'claquete', 'claquetes')}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <Tambens itens={p.tambem} ir={ir} />
      <button type="button" className="botao-texto" title="No app, abre o card da Produção">
        Abrir o card
      </button>
    </div>
  );
}

/* ─────────────────────────── as Duplicadas ─────────────────────────── */

type Certeza = 'firme' | 'confira' | 'sem';
const NOME_DA_CERTEZA: Record<Certeza, string> = { firme: 'palpite firme', confira: 'confira', sem: 'sem palpite' };
const BOLINHA_DA_CERTEZA: Record<Certeza, string> = { firme: 'ok', confira: 'falta', sem: 'palpite' };

/** O palpite diz o quanto é seguro: firme só quando todos os sinais concordam; um sinal contra vira "confira". */
function analisar(c: Caso, abertos: Card[]): { certeza: Certeza; alertas: string[] } {
  if (c.mesmoCard) return { certeza: 'confira', alertas: [`As duas linhas são do mesmo card (${c.cards[0].codigo}). Apagar a Produção tiraria o card: tire só a linha repetida.`] };
  if (c.palpite === null) return { certeza: 'sem', alertas: [`Sem palpite: ${c.motivo}.${c.nota ? ` ${c.nota}` : ''}`] };
  const sai = c.cards[c.palpite];
  const ficam = abertos.filter((x) => x !== sai);
  const alertas: string[] = [];
  if (new Set(abertos.map((x) => x.claquete)).size > 1) alertas.push('As claquetes dos cards não são iguais (a diferença está marcada). Pode ser outra versão ou outro pedido.');
  if (abertos.includes(sai) && ficam.length) {
    if (ficam.some((f) => entregues(sai) > entregues(f))) alertas.push(`O palpite de hoje tiraria o ${sai.codigo}, que tem ${plural(entregues(sai), 'arte entregue', 'artes entregues')}.`);
    if (sai.designer) alertas.push(`O ${sai.codigo} tem designer (${sai.designer}).`);
    if (ficam.every((f) => f.etapa === 'arquivada') && sai.etapa !== 'arquivada') alertas.push('O card que ficaria está arquivado.');
    const soDele = sai.artes.filter((a) => !ficam.some((f) => f.artes.some((b) => b.nome === a.nome)));
    if (soDele.length) alertas.push(`${plural(soDele.length, 'arte só existe', 'artes só existem')} no ${sai.codigo}.`);
  }
  if (c.cards.length > 2) alertas.push(`São ${c.cards.length} cards: decida cada um. O caso só fecha quando sobra um, ou quando você diz que os outros ficam.`);
  if (c.alertaDeFora) alertas.push(`${c.alertaDeFora}.`);
  return { certeza: alertas.length ? 'confira' : 'firme', alertas };
}

/** A parte da claquete que difere entre os cards, marcada no texto. */
function ClaqueteExata({ card, todos }: { card: Card; todos: Card[] }) {
  const textos = todos.map((c) => c.claquete);
  if (new Set(textos).size < 2) return <>{card.claquete}</>;
  let ini = 0;
  while (textos.every((t) => ini < t.length && t[ini] === textos[0][ini])) ini++;
  let fim = 0;
  while (textos.every((t) => fim < t.length - ini && t[t.length - 1 - fim] === textos[0][textos[0].length - 1 - fim])) fim++;
  const t = card.claquete;
  const meio = t.slice(ini, t.length - fim);
  return (
    <>
      {t.slice(0, ini)}
      {meio ? <mark className="pr-dif">{meio}</mark> : <span className="pr-dif-vazia" title="Aqui o outro card tem um trecho a mais" />}
      {t.slice(t.length - fim)}
    </>
  );
}

function PainelDoCaso({ c, r, n, de, agir, ir }: { c: Caso; r: Revisao; n: number; de: number; agir: Agir; ir: (t: Tambem) => void }) {
  const abertos = r.cardsAbertos(c);
  const { certeza, alertas } = analisar(c, abertos);
  const palpite = c.palpite !== null && abertos.includes(c.cards[c.palpite]) ? c.cards[c.palpite] : null;
  const [sai, setSai] = useState<string[]>(certeza === 'firme' && palpite ? [palpite.codigo] : []);
  const [confirmando, setConfirmando] = useState(false);
  const [tempo, setTempo] = useState(false);
  const saem = abertos.filter((x) => sai.includes(x.codigo));
  const ficam = abertos.filter((x) => !sai.includes(x.codigo));
  const marcar = (codigo: string) => (setConfirmando(false), setSai((s) => (s.includes(codigo) ? s.filter((x) => x !== codigo) : s.length < abertos.length - 1 ? [...s, codigo] : [...s.slice(1), codigo])));
  const arriscado = certeza !== 'firme' || saem.some((x) => x !== palpite);
  const artesQueSaem = saem.flatMap((x) => x.artes.filter((a) => a.entregue).map((a) => `${a.nome} (${x.codigo})`));
  const nomes = [...new Set(abertos.flatMap((x) => x.artes.map((a) => a.nome)))];
  const difere = (f: (x: Card) => string) => new Set(abertos.map(f)).size > 1;
  const apagar = () => {
    const codigos = saem.map((x) => x.codigo);
    setConfirmando(false);
    setSai([]);
    agir(c.id, 'duplicadas', `${c.titulo}: ${codigos.length === 1 ? 'apagada a Produção' : 'apagadas as Produções'} ${codigos.join(' e ')}. Fica ${ficam.map((x) => `o ${x.codigo}`).join(' e ')}`, codigos.map((k) => ({ rotulo: `${c.titulo}: apagado o ${k}`, pares: [[`card:${k}`, 'apagado']] })), 'Recriar a Produção');
  };
  const naoE = (motivo: string) => agir(c.id, 'duplicadas', `${c.titulo}: ${motivo}`, [{ rotulo: `${c.titulo}: ${motivo}`, pares: [[`fim:${c.id}`, motivo]] }], 'Voltar a cobrar');
  return (
    <div className="pr-caso">
      <div className="pr-caso-cabeca">
        <h3>
          {c.titulo} <SeloDaPraca praca={c.praca} />
        </h3>
        <span className="pr-certeza" data-certeza={certeza}>
          <BolinhaDeEstado estado={BOLINHA_DA_CERTEZA[certeza]} /> {NOME_DA_CERTEZA[certeza]}
        </span>
        <span className="pr-conta">
          caso {n} de {de}
        </span>
      </div>
      {certeza === 'firme' && palpite ? (
        <p className="pr-motivo pr-porque">
          Por que o palpite: o {palpite.codigo} {c.motivo}. As artes são as mesmas nos dois.
        </p>
      ) : (
        <CartaoDeAviso rotulo={certeza === 'sem' ? 'Sem palpite' : 'Confira antes de apagar'} como="div" className="pr-alerta">
          <ul className="pr-lista-simples">
            {alertas.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
        </CartaoDeAviso>
      )}
      <div className="pr-cards" role="table" aria-label={`Os cards de ${c.titulo}`}>
        <div className="pr-cards-cabeca" role="row">
          <span role="columnheader">sai?</span>
          <span role="columnheader">card (a claquete como está nele)</span>
          <span role="columnheader">entrou</span>
          <span role="columnheader">etapa</span>
          <span role="columnheader">designer</span>
          <span role="columnheader">artes</span>
          <span role="columnheader">roteiro</span>
        </div>
        <Vagas itens={abertos.map((card, i) => ({ card, i }))} chave={(x) => `${x.card.codigo}:${x.i}`}>
          {({ card }) => {
            const marcado = sai.includes(card.codigo);
            return (
              <div className="pr-card" role="row" data-sai={marcado || undefined}>
                <span role="cell" className="pr-card-marca">
                  {c.mesmoCard ? (
                    <span className="pr-motivo">mesma linha</span>
                  ) : (
                    <button type="button" className="pr-marca" aria-pressed={marcado} aria-label={`${card.codigo}: ${marcado ? 'sai' : 'fica'}. Trocar`} onClick={() => marcar(card.codigo)}>
                      {marcado ? 'sai' : 'fica'}
                    </button>
                  )}
                </span>
                <span role="cell" className="pr-card-nome">
                  <b>
                    <ClaqueteExata card={card} todos={abertos} />
                  </b>
                  <span className="pr-com-trello">
                    <span className="pr-codigo">{card.codigo}</span>
                    <BotaoDoTrello href="https://trello.com/c/ficticio" pequeno />
                  </span>
                </span>
                <span role="cell" data-rotulo="entrou" data-dif={difere((x) => x.chegou) || undefined}>
                  {card.entrou} <span className="pr-motivo">{card.chegou}</span>
                </span>
                <span role="cell" data-rotulo="etapa" data-dif={difere((x) => x.etapa) || undefined}>
                  <Etapa etapa={card.etapa} />
                </span>
                <span role="cell" data-rotulo="designer" data-dif={difere((x) => x.designer) || undefined}>
                  {card.designer || 'sem designer'}
                </span>
                <span role="cell" data-rotulo="artes" data-dif={difere(resumoDasArtes) || undefined}>
                  {resumoDasArtes(card)} <span className="pr-motivo">{card.artes.length ? 'entregues' : ''}</span>
                </span>
                <span role="cell" data-rotulo="roteiro" data-dif={difere((x) => x.roteiro) || undefined}>
                  {card.roteiro || 'sem roteiro'}
                </span>
              </div>
            );
          }}
        </Vagas>
      </div>
      {nomes.length > 0 && !c.mesmoCard && (
        <div className="pr-bloco">
          <h4>As artes pelo nome</h4>
          <div className="pr-artes" data-cards={abertos.length}>
            <span className="pr-artes-cabeca" />
            {abertos.map((x) => (
              <span key={x.codigo} className="pr-artes-cabeca pr-codigo">
                {x.codigo}
              </span>
            ))}
            {nomes.map((nome) => {
              const so = abertos.filter((x) => x.artes.some((a) => a.nome === nome)).length < abertos.length;
              return [
                <span key={nome} className="pr-arte-nome" data-so={so || undefined}>
                  {nome}
                </span>,
                ...abertos.map((x) => {
                  const arte = x.artes.find((a) => a.nome === nome);
                  return (
                    <span key={`${nome}${x.codigo}`} className="pr-arte-estado">
                      {arte ? (
                        <>
                          <BolinhaDeEstado estado={arte.entregue ? 'entregue' : 'entrada'} /> {arte.entregue ? 'entregue' : 'por fazer'}
                        </>
                      ) : (
                        <span className="pr-motivo">não tem</span>
                      )}
                    </span>
                  );
                }),
              ];
            })}
          </div>
        </div>
      )}
      <Tambens itens={c.tambem} ir={ir} />
      <div className="pr-bloco">
        <button type="button" className="botao-texto" aria-expanded={tempo} onClick={() => setTempo((t) => !t)}>
          {tempo ? 'Esconder a linha do tempo' : 'Ver a linha do tempo'}
        </button>
        <Dobra dobrada={!tempo}>
          <ul className="pr-lista-simples pr-tempo">
            {abertos.flatMap((x) => [
              <li key={`${x.codigo}e`}>
                {x.entrou} · o <span className="pr-codigo">{x.codigo}</span> entrou {x.chegou}
              </li>,
              ...(x.designer ? [<li key={`${x.codigo}d`}>{x.entrou.slice(0, 5)} · {x.designer} assumiu o {x.codigo}</li>] : []),
              ...(entregues(x) ? [<li key={`${x.codigo}a`}>depois · {plural(entregues(x), 'arte entregue', 'artes entregues')} no {x.codigo}</li>] : []),
            ])}
          </ul>
        </Dobra>
      </div>
      <div className="pr-caso-acoes">
        {confirmando ? (
          <ConfirmarApagar
            rotulo={`Apagar ${saem.map((x) => `o ${x.codigo}`).join(' e ')}`}
            visto={arriscado ? (artesQueSaem.length ? `Vi as ${artesQueSaem.length} artes entregues que saem` : 'Conferi: nenhuma arte entregue sai') : undefined}
            risco={
              arriscado && artesQueSaem.length > 0 ? (
                <ul className="pr-lista-simples pr-saem">
                  {artesQueSaem.map((a) => (
                    <li key={a}>{a}</li>
                  ))}
                </ul>
              ) : undefined
            }
            apagar={apagar}
            cancelar={() => setConfirmando(false)}
          >
            Apaga {saem.length === 1 ? 'a Produção' : 'as Produções'} <b>{saem.map((x) => x.codigo).join(' e ')}</b> e a linha do Teable. O card do Trello fica.{' '}
            {ficam.map((x) => (
              <span key={x.codigo}>
                Fica o <b>{x.codigo}</b> ({x.designer || 'sem designer'}, {resumoDasArtes(x)} artes).{' '}
              </span>
            ))}
          </ConfirmarApagar>
        ) : c.mesmoCard ? (
          <div className="pr-acoes">
            <button type="button" className="botao pr-botao pr-agir" onClick={() => agir(c.id, 'duplicadas', `${c.titulo}: tirada a linha repetida do ${c.cards[0].codigo}. O card fica`, [{ rotulo: `${c.titulo}: tirada a linha repetida`, pares: [[`card:${c.id}:1`, 'linha']] }], 'Devolver a linha')}>
              Tirar a linha repetida
            </button>
            <span className="pr-motivo">O card e as artes não mudam.</span>
          </div>
        ) : (
          <div className="pr-acoes">
            <button type="button" className="botao pr-botao pr-agir" disabled={!saem.length} onClick={() => setConfirmando(true)}>
              {saem.length ? `Apagar ${saem.map((x) => `o ${x.codigo}`).join(' e ')}…` : 'Marque o card que sai'}
            </button>
            <button type="button" className="botao pr-botao pr-botao" onClick={() => naoE(abertos.length < c.cards.length ? 'os outros ficam' : 'não é duplicada (pedidos diferentes)')}>
              {abertos.length < c.cards.length ? 'Os outros ficam' : 'Não é duplicada'}
            </button>
            {!saem.length && <span className="pr-motivo">Toque em “fica” no card que deve sair.</span>}
          </div>
        )}
      </div>
    </div>
  );
}

/* ─────────────────────────── a Manutenção ─────────────────────────── */

function CartaoDoAviso({ a, r, agir, ir }: { a: Aviso; r: Revisao; agir: Agir; ir: (t: Tambem) => void }) {
  const [confirmando, setConfirmando] = useState(false);
  const tipo = TIPO_DO_AVISO[a.tipo];
  const fechar = (texto: string, extra: [string, string][] = [], verbo = 'Desfazer') => agir(a.id, 'manutencao', `${a.titulo}: ${texto}`, [{ rotulo: `${a.titulo}: ${texto}`, pares: [[`fim:${a.id}`, texto], ...extra] }], verbo);
  // a decisão tomada nas Duplicadas aparece aqui
  const caso = CASOS.find((c) => a.tambem?.some((t) => t.alvo === c.id));
  const apagadoLa = caso?.cards.find((x) => x.codigo !== a.codigo && r.marcas[`card:${x.codigo}`]);
  const duplicadaAberta = !!caso && r.casoAberto(caso);
  return (
    <article className="pr-aviso-cartao" data-linha={a.id}>
      <header className="pr-aviso-cabeca">
        <span className="pr-tipo">
          <Icone nome={tipo.icone} tam={15} /> {tipo.nome}
        </span>
        <h3>
          <Novo novo={a.novo} />
          {a.titulo} {a.praca && <SeloDaPraca praca={a.praca} />}
        </h3>
        <span className="pr-com-trello">
          <span className="pr-codigo">{a.codigo}</span>
          <BotaoDoTrello href="https://trello.com/c/ficticio" pequeno fora={a.tipo === 'fora'} />
        </span>
      </header>
      <ul className="pr-lista-simples">
        {a.fatos.map((f) => (
          <li key={f}>{f}</li>
        ))}
      </ul>
      {duplicadaAberta && <Tambens itens={a.tambem} ir={ir} />}
      {apagadoLa && (
        <p className="pr-aviso">
          <BolinhaDeEstado estado="falta" /> Você apagou hoje a duplicada dela, o {apagadoLa.codigo}. Este é o card que ficou.
        </p>
      )}
      {confirmando ? (
        <ConfirmarApagar
          rotulo={`Apagar a Produção ${a.codigo}`}
          visto={duplicadaAberta || apagadoLa ? 'Conferi nas Duplicadas qual card deve ficar' : undefined}
          apagar={() => (setConfirmando(false), fechar(`apagada a Produção ${a.codigo}, que já tinha saído do Trello`, [[`card:${a.codigo}`, 'apagado']], 'Recriar a Produção'))}
          cancelar={() => setConfirmando(false)}
        >
          Apaga a Produção <b>{a.codigo}</b> no PROMeiro e a linha do Teable. O card já saiu do Trello.
          {apagadoLa ? ` Você já apagou o ${apagadoLa.codigo}: sem este, não sobra nenhuma Produção desta claquete.` : ''}
        </ConfirmarApagar>
      ) : (
        <div className="pr-acoes">
          {a.tipo === 'fora' && (
            <>
              <button type="button" className="botao pr-botao pr-agir" data-foco onClick={() => fechar('fica sem card')}>
                Manter sem card
              </button>
              <button type="button" className="botao pr-botao pr-botao" onClick={() => setConfirmando(true)}>
                Apagar a Produção (o card já saiu)…
              </button>
            </>
          )}
          {a.tipo === 'apagar' && (
            <>
              <button type="button" className="botao pr-botao pr-agir" data-foco onClick={() => fechar('apagada também no Teable', [[`card:${a.codigo}`, 'apagado']])}>
                Tentar de novo no Teable
              </button>
              <button type="button" className="botao pr-botao pr-botao" onClick={() => fechar('fica no Teable')}>
                Deixar no Teable
              </button>
            </>
          )}
          {a.tipo === 'sumiu' && (
            <>
              <button type="button" className="botao pr-botao pr-agir" data-foco onClick={() => fechar('ciente, o projeto saiu mesmo')}>
                Ciente, o projeto saiu mesmo
              </button>
              <button type="button" className="botao pr-botao pr-botao" onClick={() => fechar('devolvido aos recentes do Padeiro')}>
                Devolver aos recentes do Padeiro
              </button>
            </>
          )}
        </div>
      )}
    </article>
  );
}

/* ─────────────────────────── a conferência do lote ─────────────────────────── */

interface DoLote {
  chave: string;
  nome: string;
  campo: Campo;
  valor: string;
  monte: 'pronto' | 'aviso' | 'sem';
  nota?: string;
  /** não entra pelo lote (a atração nova pede a categoria) */
  travado?: boolean;
  item?: ItemDoPasso;
}

function Conferencia({ itens, gravar, voltar }: { itens: DoLote[]; gravar: (marcados: DoLote[]) => void; voltar: () => void }) {
  const [marcados, setMarcados] = useState(() => new Set(itens.filter((i) => i.monte === 'pronto').map((i) => i.chave)));
  const alternar = (k: string) => setMarcados((m) => (m.has(k) ? new Set([...m].filter((x) => x !== k)) : new Set([...m, k])));
  const escolhidos = itens.filter((i) => marcados.has(i.chave));
  const monte = (qual: DoLote['monte'], titulo: string, explica: string) => {
    const lista = itens.filter((i) => i.monte === qual);
    if (!lista.length) return null;
    return (
      <section className="pr-monte" data-monte={qual}>
        <h3>
          {titulo} <span className="pr-conta">{lista.length}</span>
        </h3>
        <p className="pr-motivo">{explica}</p>
        <ul className="pr-monte-lista">
          {lista.map((i) => {
            const dentro = (
              <>
                <span className="pr-monte-nome">{i.nome}</span>
                <span className="pr-falta-campo">{NOME_DO_CAMPO[i.campo]}</span>
                <span className="pr-monte-valor">
                  {i.valor ? <Valor campo={i.campo} valor={i.valor} /> : <span className="pr-motivo">fica na lista, para resolver à mão</span>}
                  {i.nota && (qual === 'aviso' ? <span className="pr-aviso"><BolinhaDeEstado estado="falta" /> {i.nota}</span> : <span className="pr-motivo">{i.nota}</span>)}
                </span>
              </>
            );
            return (
              <li key={i.chave}>
                {qual === 'sem' || i.travado ? (
                  <div className="pr-monte-linha">
                    <span />
                    {dentro}
                  </div>
                ) : (
                  <label className="pr-monte-linha">
                    <input type="checkbox" checked={marcados.has(i.chave)} onChange={() => alternar(i.chave)} aria-label={`${i.nome}: ${NOME_DO_CAMPO[i.campo]} ${i.valor}`} />
                    {dentro}
                  </label>
                )}
              </li>
            );
          })}
        </ul>
      </section>
    );
  };
  return (
    <div className="pr-conferencia">
      <div className="pr-conferencia-cabeca">
        <h2>Conferência do lote</h2>
        <p className="pr-motivo">Nada foi gravado ainda. Só entra o que está marcado aqui; o resto continua na lista.</p>
      </div>
      {monte('pronto', 'Prontos', 'Sem conflito de key, a pasta existe no disco.')}
      {monte('aviso', 'Com aviso', 'Ficam de fora, a não ser que você marque.')}
      {monte('sem', 'Sem palpite', 'O PROMeiro não tem o que sugerir.')}
      <div className="pr-conferencia-pe">
        <button type="button" className="botao pr-botao primario" data-foco disabled={!escolhidos.length} onClick={() => gravar(escolhidos)}>
          Gravar {escolhidos.length === 1 ? 'o marcado' : `os ${escolhidos.length} marcados`}
        </button>
        <button type="button" className="botao pr-botao pr-botao" onClick={voltar}>
          Voltar sem gravar
        </button>
      </div>
    </div>
  );
}

/* ─────────────────────────── a tela ─────────────────────────── */

type Agir = (linha: string | null, lista: ListaId, texto: string, itens: ItemDoPasso[], verbo?: string) => void;

interface Grupo {
  key: string;
  membros: Producao[];
  /** os membros à vista que esperam a atração */
  esperam: Producao[];
  /** as da mesma key que esperam a atração e estão fora desta lista (outra praça, fora do filtro) */
  fora: Producao[];
}

function GrupoDaKey({ g, r, pessoa, ligar, naoPrecisa }: { g: Grupo; r: Revisao; pessoa: 'A' | 'B'; ligar: (g: Grupo, alvos: Producao[], nome: string, categoria?: string) => void; naoPrecisa: (g: Grupo, motivo: string) => void }) {
  const [cadastrando, setCadastrando] = useState(false);
  const [incluir, setIncluir] = useState(false);
  const p0 = g.esperam[0];
  const bruto = p0.palpites.atracao;
  // a atração cadastrada há pouco (noutra praça) já existe: o verbo passa a ser "Ligar"
  const jaCadastrada = bruto?.nova && r.marcas[`nova:${bruto.valor}`];
  const palpite = bruto && jaCadastrada ? { ...bruto, nova: false, motivo: `a atração ${bruto.valor} foi cadastrada hoje com esta key` } : bruto;
  const [categoria, setCategoria] = useState(palpite?.categoria ?? 'PROGRAMAS');
  const podeIncluir = PESSOAS[pessoa].pracas === null;
  const alvos = incluir && podeIncluir ? [...g.esperam, ...g.fora] : g.esperam;
  const n = alvos.length;
  const sugerido = g.esperam.find((p) => p.naoPrecisa?.atracao)?.naoPrecisa?.atracao;
  return (
    <div className="pr-grupo-cabeca" data-linha={`g:${g.key}`}>
      <div className="pr-grupo-nome">
        <Keys valor={g.key} />
        <span className="pr-motivo">{plural(g.esperam.length, 'Produção espera', 'Produções esperam')} a atração</span>
      </div>
      {cadastrando && palpite ? (
        <div className="pr-confirmar" role="group" aria-label={`Cadastrar ${palpite.valor}`}>
          <p className="pr-confirmar-texto">
            Cadastra a atração <b>{palpite.valor}</b> com a key <b>{g.key}</b> e liga {n === 1 ? 'a Produção' : `as ${n} Produções`}: {emLista(alvos.map((p) => p.claquete))}.
          </p>
          <div className="pr-acoes">
            <span className="pr-falta-campo">categoria</span>
            <EscolhaNoBalao valor={categoria} opcoes={CATEGORIAS.map((c) => ({ id: c, nome: c, nota: c === palpite.categoria ? 'sugerida' : undefined }))} escolher={setCategoria} rotulo={`Categoria de ${palpite.valor}`} noPeNoCelular className="pr-escolha" />
            <button type="button" className="botao pr-botao pr-agir" data-foco onClick={() => (setCadastrando(false), ligar(g, alvos, palpite.valor, categoria))}>
              Cadastrar e ligar {n > 1 ? `as ${n}` : ''}
            </button>
            <button type="button" className="botao pr-botao pr-botao" onClick={() => setCadastrando(false)}>
              Cancelar
            </button>
          </div>
        </div>
      ) : (
        <div className="pr-falta" data-campo="atracao">
          <div className="pr-falta-valor">
            {palpite ? (
              <>
                <span className="pr-valor">
                  {palpite.valor} {palpite.nova && <EtiquetaDeNovo texto="atração nova" titulo="Ainda não existe: o PROMeiro cadastra" />}
                </span>
                <span className="pr-motivo">{palpite.motivo}</span>
              </>
            ) : (
              <span className="pr-motivo">sem palpite: nenhuma atração tem esta key nem um nome parecido</span>
            )}
          </div>
          <div className="pr-falta-acoes">
            {palpite &&
              (palpite.nova ? (
                <button type="button" className="botao pr-botao pr-agir" data-foco onClick={() => setCadastrando(true)}>
                  Cadastrar {palpite.valor}…
                </button>
              ) : (
                <button type="button" className="botao pr-botao pr-agir" data-foco onClick={() => ligar(g, alvos, palpite.valor)}>
                  Ligar {n > 1 ? `as ${n} ` : ''}a {palpite.valor}
                </button>
              ))}
            <EscolhaNoBalao valor="" opcoes={ATRACOES_PARA_LIGAR.map((a) => ({ id: a, nome: a }))} escolher={(nome) => ligar(g, alvos, nome)} rotulo={palpite ? `Ligar ${g.key} a outra atração` : `Escolher a atração de ${g.key}`} titulo={palpite ? 'Ligar a outra atração' : 'Escolher a atração'} vazio="escolher atração" fixo icone={palpite ? <Icone nome="lapis" tam={15} /> : undefined} noPeNoCelular className="pr-escolha" dados={palpite ? undefined : { 'data-foco': '' }} />
            <NaoPrecisa campo="atracao" sugerido={sugerido} de={g.key} dizer={(m) => naoPrecisa(g, m)} />
          </div>
        </div>
      )}
      {g.fora.length > 0 && (
        <p className="pr-fora">
          <span>
            Mais {porPraca(g.fora)} com esta key: {emLista(g.fora.map((p) => p.claquete), 2)}. {podeIncluir ? 'Estão fora do filtro e não entram.' : `Ficam para quem cuida ${g.fora.every((p) => p.praca === 'RJ') ? 'do RJ' : 'das outras praças'}.`}
          </span>
          {podeIncluir && (
            <PilulaDeFiltro ligado={incluir} alternar={() => setIncluir((i) => !i)}>
              ligar também {g.fora.length > 1 ? `as ${g.fora.length}` : 'ela'}
            </PilulaDeFiltro>
          )}
        </p>
      )}
    </div>
  );
}

function Tela({ pessoa: quem, busca, cena }: { pessoa: 'A' | 'B'; busca: string; cena: string | null }) {
  const r = useRevisao();
  const pessoa = PESSOAS[quem];
  const largo = useLargo();
  const raiz = useRef<HTMLDivElement>(null);
  const [praca, setPraca] = useState<Praca | null>(null);
  const [pilula, setPilula] = useState<string | null>(null);
  const [ativo, setAtivo] = useState<string | null>(null);
  const [conferindo, setConferindo] = useState(cena === 'conferencia' && quem === 'A');
  const [ficam, setFicam] = useState<ReadonlySet<string>>(new Set());

  /* o que cada lista mostra: a praça da pessoa, o filtro de praça e a busca valem para os números também */
  const naPraca = (p?: Praca) => (!pessoa.pracas || (!!p && pessoa.pracas.includes(p))) && (!praca || p === praca);
  const casa = (texto: string) => !busca.trim() || norm(texto).includes(norm(busca.trim()));
  const atracoes = ATRACOES.filter((a) => r.faltasDaAtracao(a).length > 0 && casa(a.nome));
  const producoes = PRODUCOES.filter((p) => naPraca(p.praca) && r.faltasDaProducao(p).length > 0 && casa(`${p.claquete} ${p.key} ${p.codigo}`));
  const casos = CASOS.filter((c) => naPraca(c.praca) && r.casoAberto(c) && casa(`${c.titulo} ${c.cards.map((x) => `${x.codigo} ${x.claquete}`).join(' ')}`));
  const avisos = AVISOS.filter((a) => naPraca(a.praca) && r.avisoAberto(a) && casa(`${a.titulo} ${a.codigo}`));
  const total: Record<ListaId, number> = { atracoes: atracoes.length, producoes: producoes.length, duplicadas: casos.length, manutencao: avisos.length };
  const noComeco: Record<ListaId, number> = { atracoes: ATRACOES.length, producoes: PRODUCOES.filter((p) => naPraca(p.praca) && p.faltas.some((c) => !(c === 'redator' && p.vertical))).length, duplicadas: CASOS.filter((c) => naPraca(c.praca)).length, manutencao: AVISOS.filter((a) => naPraca(a.praca)).length };
  const minhas = LISTAS.filter((l) => pessoa.listas.includes(l.id));
  const passos = r.passos.filter((p) => pessoa.listas.includes(p.lista));

  // a tela abre na primeira lista que a pessoa resolve e que tem o que resolver
  const [aba, setAba] = useState<Aba>(() => {
    const daCena = cena === 'conferencia' ? 'atracoes' : (cena as Aba | null);
    if (daCena && (daCena === 'resolvidos' || pessoa.listas.includes(daCena))) return daCena;
    return (minhas.find((l) => total[l.id] > 0) ?? minhas[0]).id;
  });
  const abrir = (nova: Aba, alvo: string | null = null) => {
    setAba(nova);
    setPilula(null);
    setConferindo(false);
    setFicam(new Set());
    setAtivo(alvo);
    scrollTo({ top: 0 });
  };
  const ir = (t: Tambem) => {
    if (!pessoa.listas.includes(t.lista)) return;
    abrir(t.lista, t.alvo);
    setTimeout(() => raiz.current?.querySelector(`[data-linha="${t.alvo}"]`)?.scrollIntoView({ block: 'center' }), 120);
  };

  /* a cena dos Resolvidos chega com um pouco de trabalho feito */
  const preparada = useRef(false);
  useEffect(() => {
    if (cena !== 'resolvidos' || preparada.current) return;
    preparada.current = true;
    r.registrar('producoes', 'Virada de Exemplo: ligada a 3 Produções de SP', [{ rotulo: 'Virada de Exemplo: ligada a Virada de Exemplo 31/12 SP, (Regressiva) e VERT', pares: [['p6:atracao', 'Virada de Exemplo'], ['p7:atracao', 'Virada de Exemplo'], ['p13:atracao', 'Virada de Exemplo']] }]);
    r.registrar('producoes', 'Tarja Mesa Posta 12/12 SP: redator Dora Amostra', [{ rotulo: 'Tarja Mesa Posta 12/12 SP: redator Dora Amostra', pares: [['p18:redator', 'Dora Amostra']] }]);
    if (quem === 'A') {
      r.registrar('atracoes', '3 palpites gravados: keys', ['a0', 'a1', 'a2'].map((id) => ({ rotulo: `${ATRACOES.find((a) => a.id === id)!.nome}: keys ${ATRACOES.find((a) => a.id === id)!.palpites.keys!.valor}`, pares: [[`${id}:keys`, ATRACOES.find((a) => a.id === id)!.palpites.keys!.valor]] as [string, string][] })));
      r.registrar('duplicadas', 'Rei e Rainha da Vila (B) 13/12 RJ: apagada a Produção PR-4127. Fica o PR-4120', [{ rotulo: 'Rei e Rainha da Vila (B) 13/12 RJ: apagado o PR-4127', pares: [['card:PR-4127', 'apagado']] }], 'Recriar a Produção');
      r.registrar('duplicadas', 'Favela Modelo (Tarja) 11/12 RJ: não é duplicada (pedidos diferentes)', [{ rotulo: 'Favela Modelo (Tarja) 11/12 RJ: não é duplicada (pedidos diferentes)', pares: [['fim:d1', 'não é duplicada (pedidos diferentes)']] }], 'Voltar a cobrar');
    }
  }, [cena, quem, r]);

  /* depois de agir: a linha que continua guarda o foco; se ela fechou, o foco e o contexto passam à seguinte; no fim, ao
     "Ir para…". O foco só anda sozinho para quem está no teclado: no toque, nada abre o teclado da tela à revelia. */
  const seguir = (id: string) => {
    const el = raiz.current;
    if (!el) return;
    const vivas = () => [...el.querySelectorAll<HTMLElement>('[data-linha]')].filter((l) => !l.closest('.saindo'));
    const antes = vivas().map((l) => l.dataset.linha!);
    const depois = antes.slice(antes.indexOf(id) + 1);
    const porTeclado = uso.teclado;
    setTimeout(() => {
      const agora = vivas();
      const aqui = agora.find((l) => l.dataset.linha === id);
      const proxima = aqui ?? depois.map((d) => agora.find((l) => l.dataset.linha === d)).find(Boolean) ?? null;
      if (!aqui) setAtivo(largo && proxima ? proxima.dataset.linha!.replace(/^g:.*/, '') || null : null);
      if (!porTeclado) return;
      const marcado = proxima?.querySelector<HTMLElement>('[data-foco]') ?? el.querySelector<HTMLElement>('[data-fim]');
      const alvo = marcado?.matches('button, input') ? marcado : marcado?.querySelector<HTMLElement>('button, input, textarea');
      if (alvo && !(alvo as HTMLButtonElement).disabled) alvo.focus();
      alvo?.scrollIntoView({ block: 'nearest' });
    }, 90);
  };
  const agir: Agir = (linha, lista, texto, itens, verbo) => {
    uso.gravou = performance.now();
    r.registrar(lista, texto, itens, verbo);
    if (linha) seguir(linha);
  };

  /* ── Atrações ── */
  const esperamPelaKey = (keys: string) => {
    const ks = keys.split(',').map((k) => k.trim().toUpperCase());
    return PRODUCOES.filter((p) => ks.includes(p.key) && p.faltas.includes('atracao') && r.valor(p.id, 'atracao') === undefined);
  };
  const itemDaAtracao = (a: Atracao, campo: CampoDaAtracao, bruto: string): ItemDoPasso => {
    const v = campo === 'keys' ? bruto.split(',').map((k) => k.trim().toUpperCase()).filter(Boolean).join(', ') : bruto.trim();
    const ligadas = campo === 'keys' ? esperamPelaKey(v) : [];
    return { rotulo: `${a.nome}: ${NOME_DO_CAMPO[campo]} ${v}${ligadas.length ? ` · ligou ${emLista(ligadas.map((p) => p.claquete))}` : ''}`, pares: [[`${a.id}:${campo}`, v], ...ligadas.map((p) => [`${p.id}:atracao`, a.nome] as [string, string])] };
  };
  const gravarNaAtracao = (a: Atracao, campo: CampoDaAtracao, valor: string) => {
    const item = itemDaAtracao(a, campo, valor);
    if (r.faltasDaAtracao(a).length > 1) setFicam((f) => new Set([...f, a.id]));
    agir(a.id, 'atracoes', item.rotulo, [item]);
  };
  const conferirNaAtracao = (a: Atracao, campo: CampoDaAtracao) => (valor: string) => {
    if (campo === 'keys') {
      for (const k of valor.split(',')) {
        const dona = k.trim() && r.donaDaKey(k, a.id);
        if (dona) return { aviso: `${k.trim().toUpperCase()} já é key de ${dona}` };
      }
      return null;
    }
    const raizDaPasta = campo === 'projeto' ? 'PROJETOS/' : 'OUTPUT/';
    return valor.toUpperCase().startsWith(raizDaPasta) ? null : { aviso: `A pasta de ${campo} fica dentro de ${raizDaPasta}`, barra: true };
  };
  const opcoesDaAtracao = (campo: CampoDaAtracao, palpite?: Palpite): OpcaoDaEscolha[] | undefined => {
    if (campo !== 'acervo' && campo !== 'categoria') return undefined;
    const nomes = campo === 'acervo' ? ACERVOS : CATEGORIAS;
    return [...nomes].sort((x, y) => Number(y === palpite?.valor) - Number(x === palpite?.valor)).map((n) => ({ id: n, nome: n, nota: n === palpite?.valor ? 'sugerido' : undefined }));
  };
  const atracoesAVista = atracoes.filter((a) => (pilula === 'novos' ? a.novo : !pilula || r.faltasDaAtracao(a).includes(pilula as CampoDaAtracao) || ficam.has(a.id)));

  /* ── Produções ── */
  const producoesAVista = producoes.filter((p) => (pilula === 'novos' ? p.novo : !pilula || r.faltasDaProducao(p).includes(pilula as CampoDaProducao)));
  const grupos = useMemo(() => {
    const mapa = new Map<string, Grupo>();
    for (const p of producoesAVista) {
      const espera = r.faltasDaProducao(p).includes('atracao');
      const k = espera ? p.key : `só:${p.id}`;
      const g = mapa.get(k) ?? { key: p.key, membros: [], esperam: [], fora: [] };
      g.membros.push(p);
      if (espera) g.esperam.push(p);
      mapa.set(k, g);
    }
    for (const g of mapa.values()) if (g.esperam.length) g.fora = PRODUCOES.filter((p) => p.key === g.key && !g.membros.includes(p) && p.faltas.includes('atracao') && r.valor(p.id, 'atracao') === undefined);
    return [...mapa.entries()].map(([id, g]) => ({ id, ...g })).sort((x, y) => Number(!x.esperam.length) - Number(!y.esperam.length));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [r.marcas, pilula, praca, busca, quem]);
  const ligar = (g: Grupo, alvos: Producao[], nome: string, categoria?: string) => {
    const pares: [string, string][] = alvos.map((p) => [`${p.id}:atracao`, nome]);
    if (categoria) pares.push([`nova:${nome}`, categoria]);
    // ligar a uma atração que ainda não tinha esta key grava a key nela também
    const semKey = ATRACOES.find((a) => a.nome === nome && r.faltasDaAtracao(a).includes('keys'));
    if (semKey) pares.push([`${semKey.id}:keys`, g.key]);
    const texto = `${nome}: ${categoria ? `cadastrada em ${categoria} e ` : ''}ligada a ${emLista(alvos.map((p) => p.claquete))}`;
    agir(`g:${g.key}`, 'producoes', texto, [{ rotulo: texto, pares }]);
  };
  const dispensar = (ps: Producao[], campo: CampoDaProducao, motivo: string, linha: string) => {
    const texto = `${emLista(ps.map((p) => p.claquete))}: não precisa de ${NOME_DO_CAMPO[campo]} (${motivo})`;
    agir(linha, 'producoes', texto, [{ rotulo: texto, pares: ps.map((p) => [`${p.id}:${campo}`, `${NAO_PRECISA}${motivo}`]) }], 'Voltar a cobrar');
  };
  const opcoesDeRedator = (p: Producao): OpcaoDaEscolha[] => {
    const daAtracao = p.redatoresDaAtracao ?? [];
    return [...daAtracao.map(([n, q]) => ({ id: n, nome: n, nota: `${q} das últimas` })), ...REDATORES.filter((n) => !daAtracao.some(([x]) => x === n)).map((n) => ({ id: n, nome: n }))];
  };
  const verticaisDeFora = PRODUCOES.filter((p) => naPraca(p.praca) && p.vertical && p.faltas.includes('redator')).length;

  /* ── Duplicadas ── */
  const certezaDe = (c: Caso) => analisar(c, r.cardsAbertos(c)).certeza;
  const casosAVista = casos.filter((c) => (pilula === 'novos' ? c.novo : !pilula || certezaDe(c) === pilula));
  const casoAtivo = casosAVista.find((c) => c.id === ativo) ?? (largo ? casosAVista[0] : undefined);

  /* ── o lote: só o que está à vista, com o palpite ── */
  const doLote: DoLote[] = [];
  if (aba === 'atracoes')
    for (const a of atracoesAVista)
      for (const campo of r.faltasDaAtracao(a)) {
        if (pilula && pilula !== 'novos' && campo !== pilula) continue;
        const p = a.palpites[campo];
        const liga = p && campo === 'keys' ? esperamPelaKey(p.valor) : [];
        doLote.push({ chave: `${a.id}:${campo}`, nome: a.nome, campo, valor: p?.valor ?? '', monte: !p ? 'sem' : p.aviso ? 'aviso' : 'pronto', nota: p?.aviso ?? (liga.length ? `liga ${plural(liga.length, 'Produção', 'Produções')}: ${porPraca(liga)}` : undefined), item: p ? itemDaAtracao(a, campo, p.valor) : undefined });
      }
  if (aba === 'producoes') {
    for (const g of grupos) {
      if (g.esperam.length && (!pilula || pilula === 'atracao' || pilula === 'novos')) {
        const p = g.esperam[0].palpites.atracao;
        const nova = p?.nova && !r.marcas[`nova:${p.valor}`];
        const semKey = p && ATRACOES.find((a) => a.nome === p.valor && r.faltasDaAtracao(a).includes('keys'));
        const texto = p ? `${p.valor}: ligada a ${emLista(g.esperam.map((x) => x.claquete))}` : '';
        doLote.push({ chave: `g:${g.key}`, nome: g.key, campo: 'atracao', valor: p?.valor ?? '', monte: !p ? 'sem' : nova ? 'aviso' : 'pronto', travado: !!nova, nota: nova ? 'cadastra uma atração nova: resolva na lista, onde ela pede a categoria' : p ? `liga ${emLista(g.esperam.map((x) => x.claquete))}` : undefined, item: p && !nova ? { rotulo: texto, pares: [...g.esperam.map((x) => [`${x.id}:atracao`, p.valor] as [string, string]), ...(semKey ? [[`${semKey.id}:keys`, g.key] as [string, string]] : [])] } : undefined });
      }
      for (const p of g.membros)
        if (r.faltasDaProducao(p).includes('redator') && (!pilula || pilula === 'redator' || pilula === 'novos')) {
          const pal = p.palpites.redator;
          doLote.push({ chave: `${p.id}:redator`, nome: p.claquete, campo: 'redator', valor: pal?.valor ?? '', monte: pal ? 'pronto' : 'sem', nota: pal?.motivo, item: pal ? { rotulo: `${p.claquete}: redator ${pal.valor}`, pares: [[`${p.id}:redator`, pal.valor]] } : undefined });
        }
    }
  }
  const gravarOLote = (marcados: DoLote[]) => {
    const campos = [...new Set(marcados.map((i) => i.campo))].map((c) => `${marcados.filter((i) => i.campo === c).length} de ${NOME_DO_CAMPO[c]}`);
    setConferindo(false);
    uso.gravou = performance.now();
    r.registrar(aba as ListaId, `${plural(marcados.length, 'palpite gravado', 'palpites gravados')}: ${campos.join(', ')}`, marcados.map((i) => i.item!));
    scrollTo({ top: 0 });
    const porTeclado = uso.teclado;
    setTimeout(() => {
      const marcado = raiz.current?.querySelector<HTMLElement>('[data-linha] [data-foco]') ?? raiz.current?.querySelector<HTMLElement>('[data-fim]');
      const alvo = marcado?.matches('button, input') ? marcado : marcado?.querySelector<HTMLElement>('button, input, textarea');
      if (porTeclado) alvo?.focus();
    }, 120);
  };

  /* ── o andamento e o fim da lista ── */
  const lista = LISTAS.find((l) => l.id === aba);
  const feitas = lista ? noComeco[lista.id] - (lista.id === 'atracoes' ? ATRACOES.filter((a) => r.faltasDaAtracao(a).length > 0).length : lista.id === 'producoes' ? PRODUCOES.filter((p) => naPraca(p.praca) && r.faltasDaProducao(p).length > 0).length : lista.id === 'duplicadas' ? CASOS.filter((c) => naPraca(c.praca) && r.casoAberto(c)).length : AVISOS.filter((a) => naPraca(a.praca) && r.avisoAberto(a)).length) : 0;
  const daPraca = pessoa.pracas ? ` de ${pessoa.pracas.join(' e ')}` : praca ? ` ${praca === 'RJ' ? 'do' : 'de'} ${praca}` : '';
  const proxima = minhas.find((l) => l.id !== aba && total[l.id] > 0);
  const filtrando = !!pilula || !!busca.trim();
  const fim = (
    <div className="pr-fim">
      {filtrando && lista && total[lista.id] > 0 ? (
        <>
          <Vazio>Nada com este filtro.</Vazio>
          <button type="button" className="botao pr-botao pr-botao" data-fim onClick={() => setPilula(null)}>
            Ver {lista.nome.toLowerCase()} sem o filtro
          </button>
        </>
      ) : (
        <>
          <Vazio>{busca.trim() ? `Nada com “${busca.trim()}”.` : `Acabou: nada mais em ${lista?.nome ?? ''}${lista?.comPraca ? daPraca : ''}.`}</Vazio>
          {proxima ? (
            <button type="button" className="botao pr-botao primario" data-fim onClick={() => abrir(proxima.id)}>
              Ir para {proxima.nome} ({total[proxima.id]})
            </button>
          ) : (
            !busca.trim() && <p className="pr-motivo">Tudo o que é seu está em dia.</p>
          )}
        </>
      )}
    </div>
  );

  /* ── a caixinha do desfazer guarda o lugar dela no pé: não cobre botão nem lista ── */
  const passo = r.passos.find((p) => p.n === r.naCaixinha);
  useLayoutEffect(() => {
    const el = raiz.current;
    if (!el) return;
    const caixa = document.querySelector<HTMLElement>('.pr-caixinha:not(.saindo)');
    el.style.setProperty('--pr-pe', passo && caixa ? `${Math.ceil(innerHeight - caixa.getBoundingClientRect().top + 12)}px` : '0px');
  }, [passo?.n, passo?.itens.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const barra = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const b = barra.current;
    if (!b) return;
    const medir = () => raiz.current?.style.setProperty('--pr-barra', `${b.offsetHeight}px`);
    medir();
    const o = new ResizeObserver(medir);
    o.observe(b);
    return () => o.disconnect();
  }, []);

  /* ── as pílulas de cada lista: cada uma conta o que mostra ── */
  const pilulas: { id: string; nome: string; n: number }[] =
    aba === 'atracoes'
      ? [...CAMPOS_DA_ATRACAO.map((c) => ({ id: c, nome: `sem ${NOME_DO_CAMPO[c]}`, n: atracoes.filter((a) => r.faltasDaAtracao(a).includes(c)).length })), { id: 'novos', nome: 'desde ontem', n: atracoes.filter((a) => a.novo).length }]
      : aba === 'producoes'
        ? [{ id: 'atracao', nome: 'sem atração', n: producoes.filter((p) => r.faltasDaProducao(p).includes('atracao')).length }, { id: 'redator', nome: 'sem redator', n: producoes.filter((p) => r.faltasDaProducao(p).includes('redator')).length }, { id: 'novos', nome: 'desde ontem', n: producoes.filter((p) => p.novo).length }]
        : aba === 'duplicadas'
          ? [{ id: 'firme', nome: 'palpite firme', n: casos.filter((c) => certezaDe(c) === 'firme').length }, { id: 'confira', nome: 'confira', n: casos.filter((c) => certezaDe(c) === 'confira').length }, { id: 'sem', nome: 'sem palpite', n: casos.filter((c) => certezaDe(c) === 'sem').length }, { id: 'novos', nome: 'desde ontem', n: casos.filter((c) => c.novo).length }]
          : [];

  const linhaAtiva = (id: string) => ativo === id;
  const escolher = (id: string) => setAtivo((a) => (a === id && !largo ? null : id));
  const nomeDaLinha = (id: string, conteudo: ReactNode) => (
    <button type="button" className="pr-linha-nome" aria-expanded={largo ? undefined : linhaAtiva(id)} aria-current={largo && linhaAtiva(id) ? 'true' : undefined} onClick={() => escolher(id)}>
      {conteudo}
      {!largo && <Icone nome="baixo" tam={13} />}
    </button>
  );
  const atracaoAtiva = aba === 'atracoes' ? atracoesAVista.find((a) => a.id === ativo) : undefined;
  const producaoAtiva = aba === 'producoes' ? producoesAVista.find((p) => p.id === ativo) : undefined;
  const comPainel = largo && !conferindo && (aba === 'atracoes' || aba === 'producoes' || aba === 'duplicadas');

  return (
    <div
      className="pr-tela"
      ref={raiz}
      data-aba={aba}
      onPointerDownCapture={() => (uso.teclado = false)}
      onKeyDownCapture={(e) => {
        uso.teclado = true;
        // um Enter vale por uma decisão: a tecla presa não repete, e o Enter que acabou de gravar não aceita o palpite seguinte
        if (e.key === 'Enter' && (e.target as HTMLElement).tagName === 'BUTTON' && (e.repeat || performance.now() - uso.gravou < TRAVA_DO_ENTER)) e.preventDefault();
      }}
    >
      <div className="pr-titulo">
        <h1>Pendências</h1>
        <p className="pr-quem">
          {pessoa.nome}, {pessoa.papel}. {pessoa.pracas ? `Você resolve as Produções ${daPraca.trim()}.` : 'Você resolve tudo, em todas as praças.'}
        </p>
        {lista && (
          <p className="pr-andamento" aria-live="polite">
            <b>
              {feitas} de {noComeco[lista.id]}
            </b>{' '}
            {lista.id === 'duplicadas' ? 'casos resolvidos' : lista.id === 'manutencao' ? 'avisos resolvidos' : `${lista.nome} em dia`}
            <span className="pr-andamento-trilho" aria-hidden="true">
              <i style={{ width: `${noComeco[lista.id] ? (100 * feitas) / noComeco[lista.id] : 100}%` }} />
            </span>
          </p>
        )}
      </div>

      <div className="pr-barra" ref={barra}>
        <div className="abas-cad pr-abas" role="tablist" aria-label="As listas de pendências">
          {minhas.map((l) => (
            <AbaDaLista key={l.id} nome={l.nome} icone={<Icone nome={l.icone} tam={16} />} classe={total[l.id] ? 'pr-aba pr-aba-pendente' : 'pr-aba pr-aba-vazia'} aba={{ ativa: aba === l.id, total: total[l.id], abrir: () => abrir(l.id) }} />
          ))}
          <AbaDaLista nome="Resolvidos" icone={<Icone nome="historico" tam={16} />} classe={passos.length ? 'pr-aba' : 'pr-aba pr-aba-vazia'} aba={{ ativa: aba === 'resolvidos', total: passos.length, abrir: () => abrir('resolvidos') }} />
        </div>
      </div>
      {lista && !conferindo && (pilulas.some((p) => p.n > 0) || lista.comPraca) && (
        <div className="pr-filtros">
          {lista.comPraca &&
            (pessoa.pracas ? (
              <span className="pr-pracas">
                {pessoa.pracas.map((s) => (
                  <SeloDaPraca key={s} praca={s} />
                ))}
              </span>
            ) : (
              <EscolhaNoBalao className="pr-praca" valor={praca ?? TODAS_AS_PRACAS} opcoes={[{ id: TODAS_AS_PRACAS, nome: 'Todas as praças' }, ...PRACAS.map((s) => ({ id: s, nome: s }))]} escolher={(id) => (setPraca(id === TODAS_AS_PRACAS ? null : (id as Praca)), setAtivo(null))} rotulo="Filtrar pela praça" titulo="Praça" largura={200} alvoDeToque noPeNoCelular />
            ))}
          <span className="pr-pilulas" role="group" aria-label="Filtrar pelo que falta">
            {pilulas.filter((p) => p.n > 0 || pilula === p.id).map((p) => (
              <PilulaDeFiltro key={p.id} ligado={pilula === p.id} n={p.n} alternar={() => (setPilula((x) => (x === p.id ? null : p.id)), setFicam(new Set()), setAtivo(null))}>
                {p.nome}
              </PilulaDeFiltro>
            ))}
          </span>
        </div>
      )}

      <div className="pr-corpo" data-painel={comPainel || undefined}>
        <div className="pr-lista" data-superficie={(!conferindo && (aba === 'atracoes' || aba === 'duplicadas' || aba === 'resolvidos')) || undefined}>
          {conferindo ? (
            <Conferencia itens={doLote} gravar={gravarOLote} voltar={() => setConferindo(false)} />
          ) : aba === 'atracoes' ? (
            <Vagas itens={atracoesAVista} chave={(a) => a.id} vazio={fim}>
              {(a) => {
                const faltas = r.faltasDaAtracao(a);
                const feitos = a.faltas.filter((c) => !faltas.includes(c));
                return (
                  <div className="pr-linha" data-linha={a.id} data-ativa={linhaAtiva(a.id) || undefined}>
                    {nomeDaLinha(
                      a.id,
                      <>
                        <Novo novo={a.novo} />
                        <b>{a.nome}</b>
                        <span className="pr-sub">{r.valor(a.id, 'categoria') ?? (a.categoria || 'sem categoria')}</span>
                      </>,
                    )}
                    <div className="pr-faltas">
                      {feitos.map((c) => (
                        <Gravado key={c} campo={c} valor={r.valor(a.id, c)!} corrigir={() => r.desfazerChave(`${a.id}:${c}`)} />
                      ))}
                      {faltas.map((c) => {
                        const p = a.palpites[c];
                        const liga = p && c === 'keys' ? esperamPelaKey(p.valor) : [];
                        return <Falta key={c} campo={c} de={a.nome} palpite={p} opcoes={opcoesDaAtracao(c, p)} gravar={(v) => gravarNaAtracao(a, c, v)} conferir={conferirNaAtracao(a, c)} extra={liga.length ? ` · liga ${plural(liga.length, 'Produção', 'Produções')}: ${porPraca(liga)}` : undefined} dica={c === 'projeto' || c === 'output' ? (p ? undefined : 'sem palpite') : undefined} />;
                      })}
                    </div>
                    {!largo && (
                      <Dobra dobrada={!linhaAtiva(a.id)} className="pr-dobra">
                        {linhaAtiva(a.id) && <ContextoDaAtracao a={a} r={r} ligaveis={esperamPelaKey(r.valor(a.id, 'keys') ?? a.palpites.keys?.valor ?? '')} />}
                      </Dobra>
                    )}
                  </div>
                );
              }}
            </Vagas>
          ) : aba === 'producoes' ? (
            <>
              <Vagas itens={grupos} chave={(g) => g.id} vazio={fim}>
                {(g) => (
                  <div className="pr-grupo" data-solta={!g.esperam.length || undefined}>
                    {g.esperam.length > 0 && <GrupoDaKey g={g} r={r} pessoa={quem} ligar={ligar} naoPrecisa={(gr, m) => dispensar(gr.esperam, 'atracao', m, `g:${gr.key}`)} />}
                    <Vagas itens={g.membros} chave={(p) => p.id}>
                      {(p) => {
                        const semRedator = r.faltasDaProducao(p).includes('redator');
                        return (
                          <div className="pr-linha pr-membro" data-linha={p.id} data-ativa={linhaAtiva(p.id) || undefined}>
                            {nomeDaLinha(
                              p.id,
                              <>
                                <Novo novo={p.novo} />
                                <b>{p.claquete}</b>
                                <SeloDaPraca praca={p.praca} />
                              </>,
                            )}
                            <p className="pr-frase">
                              pedido por {p.pediu} · {p.roteiro ? `roteiro ${p.roteiro}` : p.chegou} · entrega {p.entrega} · <Etapa etapa={p.etapa} />
                              {p.vertical && ' · vertical, não leva redator'}
                            </p>
                            {p.tambem && <Tambens itens={p.tambem} ir={ir} />}
                            {semRedator && (
                              <div className="pr-faltas">
                                <Falta campo="redator" de={p.claquete} palpite={p.palpites.redator} opcoes={opcoesDeRedator(p)} gravar={(v) => agir(p.id, 'producoes', `${p.claquete}: redator ${v}`, [{ rotulo: `${p.claquete}: redator ${v}`, pares: [[`${p.id}:redator`, v]] }])} dica={p.redatoresDaAtracao ? `sem palpite: as últimas da atração foram de ${emLista(p.redatoresDaAtracao.map(([n]) => n.split(' ')[0]))}` : undefined} depois={<NaoPrecisa campo="redator" de={p.claquete} dizer={(m) => dispensar([p], 'redator', m, p.id)} />} />
                              </div>
                            )}
                            {!largo && (
                              <Dobra dobrada={!linhaAtiva(p.id)} className="pr-dobra">
                                {linhaAtiva(p.id) && <ContextoDaProducao p={p} r={r} ir={ir} />}
                              </Dobra>
                            )}
                          </div>
                        );
                      }}
                    </Vagas>
                  </div>
                )}
              </Vagas>
              {verticaisDeFora > 0 && (!pilula || pilula === 'redator') && <p className="pr-motivo pr-rodape">{plural(verticaisDeFora, 'vertical fica', 'verticais ficam')} de fora de “sem redator”: vertical não leva redator.</p>}
            </>
          ) : aba === 'duplicadas' ? (
            <Vagas itens={casosAVista} chave={(c) => c.id} vazio={fim}>
              {(c) => {
                const abertos = r.cardsAbertos(c);
                const certeza = certezaDe(c);
                const ativa = casoAtivo?.id === c.id;
                const i = casosAVista.indexOf(c);
                return (
                  <div className="pr-linha pr-linha-caso" data-linha={c.id} data-ativa={ativa || undefined}>
                    <button type="button" className="pr-linha-nome" data-foco aria-expanded={largo ? undefined : ativa} aria-current={largo && ativa ? 'true' : undefined} onClick={() => escolher(c.id)}>
                      <Novo novo={c.novo} />
                      <b>{c.titulo}</b>
                      <SeloDaPraca praca={c.praca} />
                      <span className="pr-certeza" data-certeza={certeza}>
                        <BolinhaDeEstado estado={BOLINHA_DA_CERTEZA[certeza]} /> {NOME_DA_CERTEZA[certeza]}
                      </span>
                      <span className="pr-sub">{certeza === 'firme' && c.palpite !== null ? `sairia o ${c.cards[c.palpite].codigo}: ${c.motivo}` : c.mesmoCard ? `o ${abertos[0].codigo}, duas vezes` : abertos.length > 2 ? `${abertos.length} cards: ${abertos.map((x) => x.codigo).join(', ')}` : abertos.map((x) => x.codigo).join(' e ')}</span>
                      {!largo && <Icone nome="baixo" tam={13} />}
                    </button>
                    {!largo && (
                      <Dobra dobrada={!ativa} className="pr-dobra">
                        {ativa && <PainelDoCaso key={`${c.id}${abertos.length}`} c={c} r={r} n={i + 1} de={casosAVista.length} agir={agir} ir={ir} />}
                      </Dobra>
                    )}
                  </div>
                );
              }}
            </Vagas>
          ) : aba === 'manutencao' ? (
            <Vagas itens={avisos} chave={(a) => a.id} vazio={fim}>
              {(a) => <CartaoDoAviso a={a} r={r} agir={agir} ir={ir} />}
            </Vagas>
          ) : (
            <div className="pr-resolvidos">
              <p className="pr-motivo">
                {passos.length ? `${plural(passos.reduce((s, p) => s + p.itens.reduce((t, i) => t + i.pares.filter(([k]) => !k.startsWith('nova:')).length, 0), 0), 'registro mexido', 'registros mexidos')} em ${plural(passos.length, 'passo', 'passos')}. Dá para desfazer qualquer um, sem prazo.` : 'Nada resolvido hoje ainda.'}
              </p>
              <Vagas itens={passos} chave={(p) => String(p.n)}>
                {(p) => <PassoResolvido p={p} r={r} />}
              </Vagas>
            </div>
          )}
        </div>
        {comPainel && (
          <aside className="pr-painel" aria-label="O contexto para decidir">
            <div className="pr-painel-rolo">
            {aba === 'duplicadas' ? (
              casoAtivo ? (
                <PainelDoCaso key={`${casoAtivo.id}${r.cardsAbertos(casoAtivo).length}`} c={casoAtivo} r={r} n={casosAVista.indexOf(casoAtivo) + 1} de={casosAVista.length} agir={agir} ir={ir} />
              ) : (
                <Vazio pequeno>Nenhum caso aberto.</Vazio>
              )
            ) : atracaoAtiva ? (
              <>
                <h3>{atracaoAtiva.nome}</h3>
                <ContextoDaAtracao a={atracaoAtiva} r={r} ligaveis={esperamPelaKey(r.valor(atracaoAtiva.id, 'keys') ?? atracaoAtiva.palpites.keys?.valor ?? '')} />
              </>
            ) : producaoAtiva ? (
              <>
                <h3>
                  {producaoAtiva.claquete} <SeloDaPraca praca={producaoAtiva.praca} />
                </h3>
                <ContextoDaProducao p={producaoAtiva} r={r} ir={ir} />
              </>
            ) : (
              <div className="pr-contexto">
                <h3>O contexto</h3>
                <p className="pr-motivo">Clique no nome de uma linha para ver aqui o que ajuda a decidir. O clique no nome só mostra: nada é gravado sem um botão.</p>
                <p className="pr-motivo">Cada palpite traz o motivo embaixo.</p>
              </div>
            )}
            </div>
          </aside>
        )}
      </div>
      <div className="pr-pe" aria-hidden="true" />
      <CaixinhaDoDesfazer className="pr-caixinha" caixinha={passo ? { id: passo.n, texto: passo.texto, desfazer: () => r.desfazer(passo.n), fechar: r.fecharCaixinha } : null} />
    </div>
  );
}

/** Um passo dos Resolvidos: o lote abre os itens, cada um com o seu desfazer. */
function PassoResolvido({ p, r }: { p: Passo; r: Revisao }) {
  const [aberto, setAberto] = useState(false);
  const varios = p.itens.length > 1;
  return (
    <div className="pr-passo">
      <div className="pr-passo-linha">
        <BolinhaDeEstado estado="ok" />
        <span className="pr-passo-texto">
          {p.texto}
          <span className="pr-motivo">
            {LISTAS.find((l) => l.id === p.lista)?.nome} · {p.hora}
          </span>
        </span>
        {varios && (
          <button type="button" className="botao-texto" aria-expanded={aberto} onClick={() => setAberto((a) => !a)}>
            {aberto ? 'esconder' : `ver os ${p.itens.length}`}
          </button>
        )}
        <button type="button" className="botao pr-botao pr-quieto" onClick={() => r.desfazer(p.n)}>
          {varios ? `${p.verbo} os ${p.itens.length}` : p.verbo}
        </button>
      </div>
      {varios && (
        <Dobra dobrada={!aberto} className="pr-dobra">
          <ul className="pr-passo-itens">
            {p.itens.map((item, i) => (
              <li key={item.rotulo}>
                <span>{item.rotulo}</span>
                <button type="button" className="botao-texto" onClick={() => r.desfazer(p.n, i)}>
                  {p.verbo.toLowerCase()}
                </button>
              </li>
            ))}
          </ul>
        </Dobra>
      )}
    </div>
  );
}

export const Pendencias = pecaNova('Pendências', Tela);
