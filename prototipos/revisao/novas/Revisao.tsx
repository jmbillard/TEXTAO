/* A peça nova das Pendências: uma tela só para corrigir o que está errado nos dados, com o contexto para decidir.
   O esqueleto é a fila: as listas da pessoa nas abas (a `AbaDaLista`), cada linha se resolve na linha, o contexto fica
   ao lado (no computador) ou abre embaixo da linha (no celular e no tablet). Onde é preciso comparar, vira grade: as
   faltas da mesma atração na mesma linha, um card por linha nas Duplicadas. As Produções são o básico: um item por
   Produção, com o seletor de atração do card aberto ao lado (o `SeletorDeAtracao`); escolheu, gravou.
   O que é novo por dentro: a Falta (o buraco com o palpite e o motivo à vista), a comparação dos cards,
   a conferência do lote, o apagar que o Enter não dispara e o pé que guarda o lugar da caixinha do desfazer.
   O resto é peça do app: `AbaDaLista`, `PilulaDeFiltro`, `EscolhaNoBalao`, `BolinhaDeEstado`, `BolinhaDeAviso`,
   `SeloDaPraca`, `BotaoDoTrello`, `CaixinhaDoDesfazer`, `Vagas`, `Dobra`, `Vazio`,
   o `CampoDeCaminho` (em linhas, no lugar do caminho que se lê) e os `Chips` das keys. */
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { AbaDaLista, BolinhaDeAviso, BolinhaDeEstado, BotaoDoTrello, PilulaDeFiltro, Vazio } from '../../../src/ui/pecas';
import { Dobra } from '../../../src/ui/ArtesQueRecolhem';
import { EscolhaNoBalao, type OpcaoDaEscolha } from '../../../src/ui/BalaoDeEscolha';
import { CampoDeCaminho } from '../../../src/ui/CampoDeCaminho';
import { CaixinhaDoDesfazer } from '../../../src/ui/desfazer';
import { Icone, type NomeIcone } from '../../../src/ui/icones';
import { Chips, MenuLigar, SeletorDeAtracao, SeletorFlutuante } from '../../../src/ui/pecasDosCadastros';
import { SeloDaPraca } from '../../../src/ui/SeloDaPraca';
import { Vagas } from '../../../src/ui/vagas';
import { pecaNova } from '../../base/PecaNova';
import { ACERVOS, ATRACOES, ATRACOES_PARA_LIGAR, AVISOS, CAMPOS_DA_ATRACAO, CASOS, CATEGORIAS, NOME_DO_CAMPO, PASTAS_CONHECIDAS, PESSOAS, PRACAS, PRODUCOES, REDATORES } from '../dados';
import type { Atracao, Aviso, Campo, CampoDaAtracao, CampoDaProducao, Card, Caso, ListaId, Palpite, Praca, Producao, Tambem } from '../dados';
import { useRevisao, type ItemDoPasso, type Passo, type Revisao } from '../estado';
import './revisao.css';

type Aba = ListaId | 'resolvidos';
/** As listas da tela. Um tipo novo de problema entra numa lista (uma pílula a mais) ou vira uma lista nova (uma linha aqui). */
const LISTAS: readonly { id: ListaId; nome: string; icone: NomeIcone; comPraca: boolean }[] = [
  { id: 'atracoes', nome: 'Atrações', icone: 'atracao', comPraca: false },
  { id: 'producoes', nome: 'Produções', icone: 'colunas', comPraca: true },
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
/** "o card PR-4120": o código já vem com "card" nos dados de verdade. */
const oCard = (codigo: string) => (/^card /i.test(codigo) ? `o ${codigo}` : `o card ${codigo}`);
/** A parte certa de um caminho sugerido: até a pasta da categoria, com a barra no fim. Sem essa pasta, não há sugestão. */
function parteCerta(valor: string | undefined, categoria: string | undefined): string | undefined {
  if (!valor || !categoria) return undefined;
  const barra = valor.includes('\\') ? '\\' : '/';
  const partes = valor.split(barra);
  const i = partes.map(norm).lastIndexOf(norm(categoria));
  return i < 0 ? undefined : partes.slice(0, i + 1).join(barra) + barra;
}
const entregues = (c: Card) => c.artes.filter((a) => a.entregue).length;
const resumoDasArtes = (c: Card) => (c.artes.length ? `${entregues(c)} de ${c.artes.length}` : 'nenhuma');
const TODAS_AS_PRACAS = 'todas';
/** A pasta com o nome da própria atração, logo depois da parte certa do caminho, escrita como as pastas vizinhas (a
    caixa, o acento e o que separa as palavras). Sem vizinhas, vai em maiúsculas, sem acento e com espaço. */
function pastaDaAtracao(certo: string, nome: string): string {
  const barra = certo.includes('\\') ? '\\' : '/';
  const vizinhas = PASTAS_CONHECIDAS.filter((p) => p.toUpperCase().startsWith(certo.toUpperCase())).map((p) => p.slice(certo.length).split(barra)[0]).filter(Boolean);
  const maioria = (teste: (v: string) => boolean, de = vizinhas) => de.filter(teste).length * 2 >= de.length;
  const semAcento = (v: string) => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  let pasta = nome.replace(/[\\/:*?"<>|]/g, ' ').replace(/\s+/g, ' ').trim();
  if (maioria((v) => v === v.toUpperCase())) pasta = pasta.toUpperCase();
  if (maioria((v) => v === semAcento(v))) pasta = semAcento(pasta);
  // sem vizinha de mais de uma palavra, vale o costume das outras pastas conhecidas
  const deVarias = (vs: string[]) => vs.filter((v) => /[ _]/.test(v));
  const compostas = deVarias(vizinhas).length ? deVarias(vizinhas) : deVarias(PASTAS_CONHECIDAS.map((p) => p.split(/[\\/]/).filter(Boolean).pop() ?? ''));
  if (compostas.length && maioria((v) => !v.includes(' '), compostas)) pasta = pasta.replace(/ /g, '_');
  return certo + pasta;
}

/** O que a pessoa usou por último (teclado ou toque) e quando a tela gravou pela última vez: o foco só anda sozinho
    para quem está no teclado, e um Enter nunca vale por duas decisões. */
const uso = { teclado: false, gravou: 0 };
const TRAVA_DO_ENTER = 350;
const TOQUE_LONGO = 450;
/** onde o clique faz só o que já fazia, e nunca marca o cartão */
const NUNCA_MARCA = 'button:not(.pr-circulo), a, input, textarea, select, label, [role="dialog"], [role="listbox"], [role="menu"]';

/** O círculo que marca um cartão: vazio à espera, preenchido no cartão marcado. */
const Circulo = ({ marcado, rotulo, marcar }: { marcado: boolean; rotulo: string; marcar: () => void }) => (
  <button type="button" className="pr-circulo" tabIndex={-1} aria-pressed={marcado} aria-label={rotulo} title={rotulo} onClick={(e) => (e.stopPropagation(), marcar())}>
    <span />
  </button>
);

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
function Falta({ campo, de, palpite, certo, opcoes, gravar, conferir, extra, depois, semRotulo }: { campo: Campo; de: string; palpite?: Palpite; /** no caminho, a parte certa da sugestão (até a pasta da categoria) */ certo?: string; opcoes?: OpcaoDaEscolha[]; gravar: (valor: string) => void; conferir?: (valor: string) => Conferido | null; extra?: ReactNode; depois?: ReactNode; semRotulo?: boolean }) {
  const [escrevendo, setEscrevendo] = useState(false);
  const caminho = campo === 'projeto' || campo === 'output';
  // o caminho é sempre o campo, como no card: a sugestão vai só até a parte certa, e a pessoa completa
  const [texto, setTexto] = useState(caminho ? (certo ?? '') : '');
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
  /** Sair do campo de caminho ou o Enter, como no card: grava o que a pessoa completou. A sugestão sem mudança não se
      grava, e o campo esvaziado volta a ela. */
  const sairDoCaminho = () => {
    if (desistiu.current) return;
    if (!texto.trim() || texto.trim() === certo) return setTexto(certo ?? '');
    tentar(texto);
  };
  const tecla = (e: KeyboardEvent) => {
    if (caminho) {
      if (e.key !== 'Escape') return;
      // o Esc desiste: o campo volta à sugestão (ou ao vazio) e perde o foco, sem gravar
      desistiu.current = true;
      setTexto(certo ?? '');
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
  const completo = caminho && !!texto.trim() && texto.trim() !== certo;
  return (
    <div className="pr-falta" data-campo={campo}>
      {!semRotulo && <span className="pr-falta-campo">{nome}</span>}
      <div className="pr-falta-valor">
        {caminho ? (
          <>
            <span className="pr-campo" data-foco onKeyDown={tecla}>
              <CampoDeCaminho
                emLinhas
                rotulo={`${nome} de ${de}`}
                valor={texto}
                mudar={mudar}
                gravar={sairDoCaminho}
                referencias={PASTAS_CONHECIDAS}
                primeiras={certo ? [pastaDaAtracao(certo, de)] : undefined}
                sugerirNoFoco
                depois={certo && !completo ? <span className="pr-incompleto" title="Complete o caminho">?</span> : undefined}
                dentro={
                  completo ? (
                    <button type="button" className="botao-icone pr-aceitar-dentro" title="Gravar o caminho" aria-label={`Gravar: ${nome} de ${de}`} onClick={() => tentar(texto)}>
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
            ) : null}
          </>
        ) : opcoes ? (
          /* a falta que um seletor resolve: só a resposta, que abre o seletor; o palpite firme leva o check ao lado, e o
             incerto, o "?" do caminho */
          <span className="pr-resposta">
            <EscolhaNoBalao valor={palpite?.valor ?? ''} opcoes={opcoes} escolher={(v) => tentar(v, true)} rotulo={palpite ? `Trocar ${nome} de ${de}` : `Escolher ${nome} de ${de}`} titulo={palpite ? `Trocar ${nome}` : `Escolher ${nome}`} vazio={`escolher ${nome}`} noPeNoCelular className="pr-escolha" dados={palpite && !palpite.aviso ? undefined : { 'data-foco': '' }} />
            {palpite?.aviso && (
              <span className="pr-incompleto" title={palpite.aviso}>
                ?
              </span>
            )}
            {palpite && !palpite.aviso && (
              <button type="button" className="botao-icone pr-aceitar" data-foco title="Aceitar a sugestão" aria-label={`Aceitar a sugestão: ${nome} de ${de}`} onClick={() => tentar(palpite.valor, true)}>
                <Icone nome="certo" tam={16} />
              </button>
            )}
          </span>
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
              palpite && (
                <span className="pr-motivo">
                  {palpite.motivo}
                  {extra}
                </span>
              )
            )}
          </>
        )}
      </div>
      <div className="pr-falta-acoes">
        {palpite?.aviso && comPalpite && !caminho && !opcoes && (
          <button type="button" className="botao pr-botao pr-agir" onClick={() => tentar(palpite.valor, true)}>
            Usar mesmo assim
          </button>
        )}
        {palpite && !palpite.aviso && comPalpite && !caminho && !opcoes && (
          <button type="button" className="botao pr-botao pr-aceitar" data-foco title="Aceitar a sugestão" aria-label={`Aceitar a sugestão: ${nome} de ${de}`} onClick={() => tentar(palpite.valor, true)}>
            <Icone nome="certo" tam={16} />
          </button>
        )}
        {caminho || opcoes ? null : comPalpite ? (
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

function ContextoDaAtracao({ a, r, ligaveis }: { a: Atracao; r: Revisao; ligaveis: Producao[] }) {
  const v = (c: CampoDaAtracao) => r.valor(a.id, c) ?? a.tem[c];
  return (
    <div className="pr-contexto">
      <Ficha
        linhas={[
          ...(v('keys') ? [['keys', <Keys valor={v('keys')!} />] as [string, ReactNode]] : []),
          ...(v('projeto') ? [['projeto', <span className="pr-valor" data-mono>{v('projeto')}</span>] as [string, ReactNode]] : []),
          ...(v('output') ? [['output', <span className="pr-valor" data-mono>{v('output')}</span>] as [string, ReactNode]] : []),
          ...(v('acervo') ? [['acervo', v('acervo')] as [string, ReactNode]] : []),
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
      <button type="button" className="botao-texto" title="No app, abre a ficha da atração nos Cadastros">
        Abrir a ficha
      </button>
    </div>
  );
}

/* ─────────────────────────── as Duplicadas ─────────────────────────── */

/** Os avisos do caso. Nenhum deles diz qual card sai. */
function analisar(c: Caso, abertos: Card[]): string[] {
  if (c.mesmoCard) return [`As duas linhas são do mesmo card (${c.cards[0].codigo}). Apagar a Produção tiraria o card: tire só a linha repetida.`];
  const alertas: string[] = [];
  if (new Set(abertos.map((x) => x.claquete)).size > 1) alertas.push('As claquetes dos cards não são iguais (a diferença está marcada). Pode ser outra versão ou outro pedido.');
  if (abertos.length > 2) alertas.push(`São ${abertos.length} cards. O caso fecha quando sobra um.`);
  if (c.alertaDeFora) alertas.push(`${c.alertaDeFora}.`);
  return alertas;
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

function PainelDoCaso({ c, r, agir, ir }: { c: Caso; r: Revisao; agir: Agir; ir: (t: Tambem) => void }) {
  const abertos = r.cardsAbertos(c);
  const alertas = analisar(c, abertos);
  const [apagando, setApagando] = useState<string | null>(null);
  const [tempo, setTempo] = useState(false);
  const nomes = [...new Set(abertos.flatMap((x) => x.artes.map((a) => a.nome)))];
  const difere = (f: (x: Card) => string) => new Set(abertos.map(f)).size > 1;
  const apagar = (card: Card) => {
    setApagando(null);
    agir(c.id, 'duplicadas', `${c.titulo}: apagada a Produção ${card.codigo}. O card sai do Trello ao fim do Desfazer. Fica ${abertos.filter((x) => x !== card).map((x) => `o ${x.codigo}`).join(' e ')}`, [{ rotulo: `${c.titulo}: apagado o ${card.codigo}`, pares: [[`card:${card.codigo}`, 'apagado']] }], 'Recriar a Produção');
  };
  return (
    <div className="pr-caso">
      <h3 className="pr-caso-titulo">{c.titulo}</h3>
      {alertas.map((a) => (
        <p key={a} className="pr-aviso">
          <BolinhaDeEstado estado="falta" /> {a}
        </p>
      ))}
      <div className="pr-cards" role="table" aria-label={`Os cards de ${c.titulo}`}>
        <div className="pr-cards-cabeca" role="row">
          <span role="columnheader">card (a claquete como está nele)</span>
          <span role="columnheader">entrou</span>
          <span role="columnheader">etapa</span>
          <span role="columnheader">designer</span>
          <span role="columnheader">artes</span>
          <span role="columnheader">roteiro</span>
          <span />
        </div>
        <Vagas itens={abertos.map((card, i) => ({ card, i }))} chave={(x) => `${x.card.codigo}:${x.i}`}>
          {({ card }) => {
            const entreguesDele = card.artes.filter((a) => a.entregue).map((a) => a.nome);
            const ficam = abertos.filter((x) => x !== card);
            return (
              <div className="pr-card-vaga">
              <div className="pr-card" role="row">
                <span role="cell" className="pr-card-nome">
                  {(difere((x) => x.claquete) || card.claquete !== c.titulo) && (
                    <b>
                      <ClaqueteExata card={card} todos={abertos} />
                    </b>
                  )}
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
                <span role="cell" className="pr-card-lixo">
                  {!c.mesmoCard && (
                    <button type="button" className="botao-icone pr-lixo" title={`Apagar ${oCard(card.codigo)}`} aria-label={`Apagar ${oCard(card.codigo)}`} aria-expanded={apagando === card.codigo} onClick={() => setApagando((a) => (a === card.codigo ? null : card.codigo))}>
                      <Icone nome="lixo" tam={16} />
                    </button>
                  )}
                </span>
              </div>
              <Dobra dobrada={apagando !== card.codigo}>
                {apagando === card.codigo && (
                  <ConfirmarApagar
                    rotulo={`Apagar ${oCard(card.codigo)}`}
                    visto={entreguesDele.length === 1 ? 'Vi a arte entregue que sai' : entreguesDele.length ? `Vi as ${entreguesDele.length} artes entregues que saem` : undefined}
                    risco={
                      entreguesDele.length > 0 ? (
                        <ul className="pr-lista-simples pr-saem">
                          {entreguesDele.map((a) => (
                            <li key={a}>{a}</li>
                          ))}
                        </ul>
                      ) : undefined
                    }
                    apagar={() => apagar(card)}
                    cancelar={() => setApagando(null)}
                  >
                    Apaga a Produção <b>{card.codigo}</b> e o card do Trello.{' '}
                    {ficam.map((x) => (
                      <span key={x.codigo}>
                        Fica o <b>{x.codigo}</b> ({x.designer || 'sem designer'}, {resumoDasArtes(x)} artes).{' '}
                      </span>
                    ))}
                  </ConfirmarApagar>
                )}
              </Dobra>
              </div>
            );
          }}
        </Vagas>
      </div>
      {nomes.length > 0 && !c.mesmoCard && (
        <div className="pr-bloco">
          <p className="pr-bloco-titulo">Artes de cada card</p>
          <div className="pr-artes" data-cards={abertos.length}>
            <span className="pr-artes-cabeca" />
            {abertos.map((x) => (
              <span key={x.codigo} className="pr-artes-cabeca pr-codigo">
                {x.codigo}
              </span>
            ))}
            {nomes.map((nome) => {
              return [
                <span key={nome} className="pr-arte-nome">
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
                        <span className="pr-nao-tem">não tem</span>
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
      {c.mesmoCard && (
        <div className="pr-caso-acoes">
          <div className="pr-acoes">
            <button type="button" className="botao pr-botao pr-agir" onClick={() => agir(c.id, 'duplicadas', `${c.titulo}: tirada a linha repetida do ${c.cards[0].codigo}. O card fica`, [{ rotulo: `${c.titulo}: tirada a linha repetida`, pares: [[`card:${c.id}:1`, 'linha']] }], 'Devolver a linha')}>
              Tirar a linha repetida
            </button>
            <span className="pr-motivo">O card e as artes não mudam.</span>
          </div>
        </div>
      )}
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

/**
 * O seletor do card aberto, na linha da Produção: o mesmo botão do card ("ligar uma atração") e o mesmo balão por
 * cima. A atração usa o `SeletorDeAtracao` (a busca, as sugeridas pela claquete e o "Cadastrar «nome»"). O card não tem
 * seletor de redator: aqui ele usa as mesmas peças do balão (`SeletorFlutuante` e `MenuLigar`). Escolheu, gravou.
 */
function SeletorDaProducao({ campo, de, claquete = '', opcoes, escolher }: { campo: CampoDaProducao; /** de quem é a escolha: a claquete, ou as marcadas */ de: string; claquete?: string; opcoes: string[]; escolher: (nome: string, categoria?: string) => void }) {
  const [aberto, setAberto] = useState(false);
  const fechar = () => setAberto(false);
  const ligar = (nome: string) => (fechar(), escolher(nome));
  return (
    <span className="cu-pessoa-lugar pr-seletor" data-campo={campo}>
      <button type="button" className="cu-valor pa-valor vazio" data-foco aria-label={`${campo === 'atracao' ? 'Atração' : 'Redator'} de ${de}`} aria-expanded={aberto} onClick={() => setAberto((a) => !a)}>
        <span>{campo === 'atracao' ? 'ligar uma atração' : 'escolher o redator'}</span>
        <Icone nome="baixo" tam={12} traco={2} />
      </button>
      {campo === 'atracao' ? (
        <SeletorDeAtracao aberto={aberto} atracoes={opcoes} ligar={ligar} cadastrar={async (nome, o) => (fechar(), escolher(nome, o.categoria || 'PROGRAMAS'))} fechar={fechar} claquete={claquete} tituloNoPe={de} />
      ) : (
        <SeletorFlutuante aberto={aberto} tituloNoPe={de}>
          <MenuLigar atracoes={opcoes} ligar={ligar} fechar={fechar} dica="Buscar redator" />
        </SeletorFlutuante>
      )}
    </span>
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
  /** as Produções que a pessoa marcou para resolver juntas */
  const [marcadas, setMarcadas] = useState<ReadonlySet<string>>(new Set());

  /* o que cada lista mostra: a praça da pessoa, o filtro de praça e a busca valem para os números também */
  const naPraca = (p?: Praca) => (!pessoa.pracas || (!!p && pessoa.pracas.includes(p))) && (!praca || p === praca);
  const casa = (texto: string) => !busca.trim() || norm(texto).includes(norm(busca.trim()));
  const atracoes = ATRACOES.filter((a) => r.faltasDaAtracao(a).length > 0 && casa(a.nome));
  const producoes = PRODUCOES.filter((p) => naPraca(p.praca) && r.faltasDaProducao(p).length > 0 && casa(`${p.claquete} ${p.key} ${p.codigo}`));
  const casos = CASOS.filter((c) => naPraca(c.praca) && r.casoAberto(c) && casa(`${c.titulo} ${c.cards.map((x) => `${x.codigo} ${x.claquete}`).join(' ')}`));
  const avisos = AVISOS.filter((a) => naPraca(a.praca) && r.avisoAberto(a) && casa(`${a.titulo} ${a.codigo}`));
  const total: Record<ListaId, number> = { atracoes: atracoes.length, producoes: producoes.length, duplicadas: casos.length, manutencao: avisos.length };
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
    setMarcadas(new Set());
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
      if (!aqui) setAtivo(largo && proxima ? proxima.dataset.linha! : null);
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
  const atracoesAVista = atracoes.filter((a) => (!pilula || r.faltasDaAtracao(a).includes(pilula as CampoDaAtracao) || ficam.has(a.id)));

  /* ── Produções ── */
  /** "18/12" vira 1218, para ordenar; sem data, vai para o fim. */
  const diaDaEntrega = (e: string) => {
    const m = /^(\d{1,2})\/(\d{1,2})/.exec(e);
    return m ? Number(m[2]) * 100 + Number(m[1]) : 9999;
  };
  const producoesAVista = producoes.filter((p) => !pilula || r.faltasDaProducao(p).includes(pilula as CampoDaProducao)).sort((a, b) => diaDaEntrega(a.entrega) - diaDaEntrega(b.entrega));
  // duas Produções com a mesma claquete à vista: o código do card diz qual é qual
  const repetida = (p: Producao) => producoesAVista.some((q) => q !== p && q.claquete === p.claquete);
  const nomeDe = (p: Producao) => (repetida(p) ? `${p.claquete} (${p.codigo})` : p.claquete);
  const ligar = (p: Producao, nome: string, categoria?: string) => {
    const pares: [string, string][] = [[`${p.id}:atracao`, nome]];
    if (categoria) pares.push([`nova:${nome}`, categoria]);
    // ligar a uma atração que ainda não tinha esta key grava a key nela também
    const semKey = ATRACOES.find((a) => a.nome === nome && r.faltasDaAtracao(a).includes('keys'));
    if (semKey) pares.push([`${semKey.id}:keys`, p.key]);
    const texto = `${nomeDe(p)}: ${categoria ? `${nome} cadastrada em ${categoria} e ligada` : `atração ${nome}`}`;
    agir(p.id, 'producoes', texto, [{ rotulo: texto, pares }]);
  };
  /* marcar é escolha de quem usa: com duas ou mais marcadas, elas se juntam num bloco com um seletor só */
  const marcadasAVista = producoesAVista.filter((p) => marcadas.has(p.id));
  const emBloco = marcadasAVista.length > 1;
  const selecionando = marcadasAVista.length > 0;
  /** de onde parte o intervalo do Shift + clique: a última que a pessoa marcou */
  const ancora = useRef<string | null>(null);
  const marcar = (id: string) => {
    ancora.current = id;
    setMarcadas((m) => new Set(m.has(id) ? [...m].filter((x) => x !== id) : [...m, id]));
  };
  const marcarAte = (id: string) => {
    const ids = producoesAVista.map((p) => p.id);
    const de = ids.indexOf(ancora.current ?? id);
    const ate = ids.indexOf(id);
    if (de < 0) return marcar(id);
    setMarcadas((m) => new Set([...m, ...ids.slice(Math.min(de, ate), Math.max(de, ate) + 1)]));
  };
  /** O toque longo começa a seleção no celular. O clique que vem depois dele não desmarca. */
  const toque = useRef<{ espera: number; x: number; y: number; longo: boolean }>({ espera: 0, x: 0, y: 0, longo: false });
  const soltar = () => clearTimeout(toque.current.espera);
  const noCartao = (id: string) => ({
    tabIndex: 0,
    role: 'row',
    'aria-selected': marcadas.has(id),
    onPointerDown: (e: ReactPointerEvent<HTMLElement>) => {
      toque.current.longo = false;
      if (e.pointerType === 'mouse' || !e.currentTarget.contains(e.target as Node) || (e.target as HTMLElement).closest(NUNCA_MARCA)) return;
      toque.current = { x: e.clientX, y: e.clientY, longo: false, espera: window.setTimeout(() => ((toque.current.longo = true), marcar(id)), TOQUE_LONGO) };
    },
    onPointerMove: (e: ReactPointerEvent<HTMLElement>) => {
      if (Math.hypot(e.clientX - toque.current.x, e.clientY - toque.current.y) > 10) soltar();
    },
    onPointerUp: soltar,
    onPointerCancel: soltar,
    onContextMenu: (e: ReactMouseEvent<HTMLElement>) => {
      if (toque.current.longo) e.preventDefault();
    },
    // o Shift + clique marca o intervalo, sem selecionar o texto no caminho
    onMouseDown: (e: ReactMouseEvent<HTMLElement>) => {
      if (e.shiftKey && !(e.target as HTMLElement).closest(NUNCA_MARCA)) e.preventDefault();
    },
    onClick: (e: ReactMouseEvent<HTMLElement>) => {
      if (toque.current.longo) return void (toque.current.longo = false);
      // o seletor, o Trello e os campos fazem só o que já faziam (o menu aberto fora do cartão também não marca)
      if (!e.currentTarget.contains(e.target as Node) || (e.target as HTMLElement).closest(NUNCA_MARCA)) return;
      if (e.shiftKey) return marcarAte(id);
      if (e.ctrlKey || e.metaKey || selecionando) marcar(id);
    },
    onKeyDown: (e: KeyboardEvent<HTMLElement>) => {
      if (e.key !== ' ' || e.target !== e.currentTarget) return;
      e.preventDefault();
      marcar(id);
    },
  });
  // o Esc encerra a seleção, a não ser que esteja fechando um menu ou saindo de um campo
  useEffect(() => {
    if (!selecionando) return;
    const esc = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented || (e.target as HTMLElement).closest?.('input, textarea, [role="dialog"], [role="listbox"], [role="menu"]')) return;
      setMarcadas(new Set());
    };
    addEventListener('keydown', esc);
    return () => removeEventListener('keydown', esc);
  }, [selecionando]);
  const camposDoBloco = (['atracao', 'redator'] as const).filter((c) => (!pilula || c === pilula) && marcadasAVista.some((p) => r.faltasDaProducao(p).includes(c)));
  /** Grava o mesmo valor em todas as marcadas que não têm o campo: um passo só, que o Desfazer desfaz inteiro. A
      marca fica: a que ainda tem outra falta continua marcada, e a que o Desfazer devolve volta ao bloco. */
  const gravarNasMarcadas = (campo: CampoDaProducao, valor: string, categoria?: string) => {
    const alvo = marcadasAVista.filter((p) => r.faltasDaProducao(p).includes(campo));
    const oQue = campo === 'atracao' ? `atração ${valor}` : `redator ${valor}`;
    const itens: ItemDoPasso[] = alvo.map((p) => ({ rotulo: `${nomeDe(p)}: ${oQue}`, pares: [[`${p.id}:${campo}`, valor]] }));
    if (categoria) itens[0].pares.push([`nova:${valor}`, categoria]);
    const semKey = campo === 'atracao' ? ATRACOES.find((a) => a.nome === valor && r.faltasDaAtracao(a).includes('keys')) : undefined;
    if (semKey) itens[0].pares.push([`${semKey.id}:keys`, [...new Set(alvo.map((p) => p.key))].join(', ')]);
    agir(null, 'producoes', `${plural(alvo.length, 'Produção', 'Produções')}: ${oQue}`, itens);
  };
  const cadastradasHoje = Object.keys(r.marcas).filter((k) => k.startsWith('nova:')).map((k) => k.slice(5));
  const atracoesParaLigar = [...new Set([...ATRACOES_PARA_LIGAR, ...cadastradasHoje])];

  /* ── Duplicadas ── */
  const casoAtivo = casos.find((c) => c.id === ativo);

  /* ── o lote: só o que está à vista, com o palpite ── */
  const doLote: DoLote[] = [];
  if (aba === 'atracoes')
    for (const a of atracoesAVista)
      for (const campo of r.faltasDaAtracao(a)) {
        if (pilula && campo !== pilula) continue;
        // o caminho não vai no lote: a sugestão dele é incompleta, e a pessoa completa na linha
        const p = campo === 'projeto' || campo === 'output' ? undefined : a.palpites[campo];
        const liga = p && campo === 'keys' ? esperamPelaKey(p.valor) : [];
        doLote.push({ chave: `${a.id}:${campo}`, nome: a.nome, campo, valor: p?.valor ?? '', monte: !p ? 'sem' : p.aviso ? 'aviso' : 'pronto', nota: p?.aviso ?? (liga.length ? `liga ${plural(liga.length, 'Produção', 'Produções')}: ${porPraca(liga)}` : undefined), item: p ? itemDaAtracao(a, campo, p.valor) : undefined });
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

  /* ── o fim da lista ── */
  const lista = LISTAS.find((l) => l.id === aba);
  const daPraca = pessoa.pracas ? ` de ${pessoa.pracas.join(' e ')}` : praca ? ` ${praca === 'RJ' ? 'do' : 'de'} ${praca}` : '';
  const proxima = minhas.find((l) => l.id !== aba && total[l.id] > 0);
  const filtrando = !!pilula || !!busca.trim();
  // com a praça escolhida, o que ainda há desta lista nas outras praças
  const noutrasPracas = !!praca && (aba === 'producoes' ? PRODUCOES.some((p) => p.praca !== praca && r.faltasDaProducao(p).length > 0) : aba === 'duplicadas' ? CASOS.some((c) => c.praca !== praca && r.casoAberto(c)) : aba === 'manutencao' ? AVISOS.some((a) => a.praca !== praca && r.avisoAberto(a)) : false);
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
          {praca && noutrasPracas ? (
            <button type="button" className="botao pr-botao primario" data-fim onClick={() => setPraca(null)}>
              Ver todas as praças
            </button>
          ) : (
            proxima && (
              <button type="button" className="botao pr-botao primario" data-fim onClick={() => abrir(proxima.id)}>
                Ir para {proxima.nome}
              </button>
            )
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
      ? [...CAMPOS_DA_ATRACAO.map((c) => ({ id: c, nome: `sem ${NOME_DO_CAMPO[c]}`, n: atracoes.filter((a) => r.faltasDaAtracao(a).includes(c)).length }))]
      : aba === 'producoes'
        ? [{ id: 'atracao', nome: 'sem atração', n: producoes.filter((p) => r.faltasDaProducao(p).includes('atracao')).length }, { id: 'redator', nome: 'sem redator', n: producoes.filter((p) => r.faltasDaProducao(p).includes('redator')).length }]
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
  const comPainel = largo && !conferindo && ((aba === 'atracoes' && !!atracaoAtiva) || (aba === 'duplicadas' && !!casoAtivo));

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
        {pessoa.pracas ? (
          <span className="pr-pracas">
            {pessoa.pracas.map((s) => (
              <SeloDaPraca key={s} praca={s} />
            ))}
          </span>
        ) : (
          <EscolhaNoBalao className="pr-praca" valor={praca ?? TODAS_AS_PRACAS} opcoes={[{ id: TODAS_AS_PRACAS, nome: 'Todas as praças' }, ...PRACAS.map((s) => ({ id: s, nome: s }))]} escolher={(id) => (setPraca(id === TODAS_AS_PRACAS ? null : (id as Praca)), setAtivo(null))} rotulo="Filtrar pela praça" titulo="Praça" largura={200} alvoDeToque noPeNoCelular />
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
      {lista && !conferindo && pilulas.some((p) => p.n > 0) && (
        <div className="pr-filtros">
          <span className="pr-pilulas" role="group" aria-label="Filtrar pelo que falta">
            {pilulas.filter((p) => p.n > 0 || pilula === p.id).map((p) => (
              <PilulaDeFiltro key={p.id} ligado={pilula === p.id} n={p.n} alternar={() => (setPilula((x) => (x === p.id ? null : p.id)), setFicam(new Set()), setMarcadas(new Set()), setAtivo(null))}>
                {p.nome}
              </PilulaDeFiltro>
            ))}
          </span>
        </div>
      )}

      <div className="pr-corpo" data-painel={comPainel || undefined}>
        <div className="pr-lista">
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
                        const categoria = r.valor(a.id, 'categoria') ?? a.categoria;
                        const caminho = c === 'projeto' || c === 'output';
                        return <Falta key={c} campo={c} de={a.nome} palpite={caminho ? undefined : p} certo={caminho ? parteCerta(p?.valor, categoria) : undefined} opcoes={opcoesDaAtracao(c, p)} gravar={(v) => gravarNaAtracao(a, c, v)} conferir={conferirNaAtracao(a, c)} extra={liga.length ? ` · liga ${plural(liga.length, 'Produção', 'Produções')}: ${porPraca(liga)}` : undefined} />;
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
              <Dobra dobrada={!emBloco}>
                {emBloco && (
                  <div className="pr-marcadas" role="group" aria-label="Produções marcadas">
                    <div className="pr-marcadas-cabeca">
                      <b>{marcadasAVista.length} Produções marcadas</b>
                      <button type="button" className="botao-texto" onClick={() => setMarcadas(new Set())}>
                        Desmarcar todas
                      </button>
                    </div>
                    <Vagas itens={marcadasAVista} chave={(p) => p.id}>
                      {(p) => (
                        <div className="pr-marcada">
                          <Circulo marcado rotulo={`Desmarcar ${nomeDe(p)}`} marcar={() => marcar(p.id)} />
                          <span className="pr-producao-nome">
                            <span>{p.claquete}</span>
                            <SeloDaPraca praca={p.praca} />
                            {repetida(p) && <span className="pr-codigo">{p.codigo}</span>}
                          </span>
                        </div>
                      )}
                    </Vagas>
                    <div className="pr-producao-seletores">
                      {camposDoBloco.map((c) => (
                        <SeletorDaProducao key={c} campo={c} de="Produções marcadas" opcoes={c === 'atracao' ? atracoesParaLigar : REDATORES} escolher={(v, categoria) => gravarNasMarcadas(c, v, categoria)} />
                      ))}
                    </div>
                  </div>
                )}
              </Dobra>
              <Vagas itens={emBloco ? producoesAVista.filter((p) => !marcadas.has(p.id)) : producoesAVista} chave={(p) => p.id} vazio={emBloco ? undefined : fim}>
                {(p) => {
                  const faltas = r.faltasDaProducao(p).filter((c) => !pilula || c === pilula);
                  return (
                    <div className="pr-linha pr-producao" data-linha={p.id} data-selecionando={selecionando || undefined} {...noCartao(p.id)}>
                      <Circulo marcado={marcadas.has(p.id)} rotulo={`${marcadas.has(p.id) ? 'Desmarcar' : 'Marcar'} ${nomeDe(p)}`} marcar={() => marcar(p.id)} />
                      <div className="pr-producao-quem">
                        <span className="pr-producao-nome">
                          <b>{p.claquete}</b>
                          <SeloDaPraca praca={p.praca} />
                          {repetida(p) && <span className="pr-codigo">{p.codigo}</span>}
                        </span>
                        <span className="pr-frase">
                          entrega {p.entrega} <BotaoDoTrello href="https://trello.com/c/ficticio" pequeno />
                        </span>
                      </div>
                      <div className="pr-producao-seletores">
                        <span className="pr-producao-coluna">{faltas.includes('atracao') && <SeletorDaProducao campo="atracao" de={p.claquete} claquete={p.claquete} opcoes={atracoesParaLigar} escolher={(nome, categoria) => ligar(p, nome, categoria)} />}</span>
                        <span className="pr-producao-coluna">{faltas.includes('redator') && <SeletorDaProducao campo="redator" de={p.claquete} opcoes={REDATORES} escolher={(v) => agir(p.id, 'producoes', `${nomeDe(p)}: redator ${v}`, [{ rotulo: `${nomeDe(p)}: redator ${v}`, pares: [[`${p.id}:redator`, v]] }])} />}</span>
                      </div>
                    </div>
                  );
                }}
              </Vagas>
            </>
          ) : aba === 'duplicadas' ? (
            <Vagas itens={casos} chave={(c) => c.id} vazio={fim}>
              {(c) => {
                const abertos = r.cardsAbertos(c);
                const ativa = casoAtivo?.id === c.id;
                return (
                  <div className="pr-linha pr-linha-caso" data-linha={c.id} data-ativa={ativa || undefined}>
                    <button type="button" className="pr-linha-nome" data-foco aria-expanded={largo ? undefined : ativa} aria-current={largo && ativa ? 'true' : undefined} onClick={() => escolher(c.id)}>
                      <Novo novo={c.novo} />
                      <b>{c.titulo}</b>
                      <SeloDaPraca praca={c.praca} />
                      <span className="pr-sub">{c.mesmoCard ? 'o mesmo card, duas vezes' : plural(abertos.length, 'card', 'cards')}</span>
                      {!largo && <Icone nome="baixo" tam={13} />}
                    </button>
                    {!largo && (
                      <Dobra dobrada={!ativa} className="pr-dobra">
                        {ativa && <PainelDoCaso key={`${c.id}${abertos.length}`} c={c} r={r} agir={agir} ir={ir} />}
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
                {passos.length ? `${plural(passos.reduce((s, p) => s + p.itens.reduce((t, i) => t + i.pares.filter(([k]) => !k.startsWith('nova:')).length, 0), 0), 'registro mexido', 'registros mexidos')}. Dá para desfazer qualquer um, sem prazo.` : 'Nada resolvido hoje ainda.'}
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
            {casoAtivo && aba === 'duplicadas' ? (
              <PainelDoCaso key={`${casoAtivo.id}${r.cardsAbertos(casoAtivo).length}`} c={casoAtivo} r={r} agir={agir} ir={ir} />
            ) : (
              atracaoAtiva && (
                <>
                  <h3>{atracaoAtiva.nome}</h3>
                  <ContextoDaAtracao a={atracaoAtiva} r={r} ligaveis={esperamPelaKey(r.valor(atracaoAtiva.id, 'keys') ?? atracaoAtiva.palpites.keys?.valor ?? '')} />
                </>
              )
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
