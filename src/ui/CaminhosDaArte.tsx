import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import { nomeNoFim, pastaDoProjeto, type CaminhosDaArte as Caminhos, type NosDoisSistemas } from '../modelo/caminhosDaArte';
import { REGRA_DAS_BASES, baseDaEdicao, pastaDaEdicao } from '../modelo/basesDaEdicao';
import { categoriaDaAtracao } from '../modelo/vocabularios';
import { caminhosNoSistema } from '../modelo/caminhoDasPendencias';
import { caminhosDoCard, caminhosVazios, partesQueCabem, pastasQueValem, pedacoConhecido, referenciasSobABase, subpastaDoTexto, type AjusteDosCaminhos, type ParteDoCaminho, type PastasDaAtracao, type QualCaminho, type Sistema, type SubpastaDaSaida, type SubpastaDoCard } from '../modelo/caminhosDoCard';
import type { ContextoDosTokens } from '../modelo/tokensDoCaminho';
import type { CaminhosDoFilme as CaminhosDeUmFilme, QualCaminhoDoFilme } from '../modelo/caminhosDoFilme';
import { CampoDeCaminho } from './CampoDeCaminho';
import { SUAVE } from './cena';
import { depoisDoClique } from './depoisDoClique';
import { Icone, type NomeIcone } from './icones';
import { msDoToken } from './msDoToken';
import { copiarTexto, semMovimento, SISTEMA_DE_QUEM_VE } from './util';
import { Vagas } from './vagas';
import './caminhosDaArte.css';

/* Os caminhos da arte (#202): o output (em destaque: é de onde a edição pega o render) e o projeto (o `.aep`)
   de uma Produção, cada um com o copiar, no sistema de quem vê (#233). A mesma peça na ficha da claquete da Pauta e no card aberto
   de Produções. Sem caminho, quem usa não põe a peça: nada aparece. */

const NOME_DO_SISTEMA: Record<Sistema, string> = { win: 'Windows', mac: 'Mac' };
const outro = (s: Sistema): Sistema => (s === 'win' ? 'mac' : 'win');

/**
 * O botão de copiar um caminho: copia e troca o texto por "Copiado" (em laranja, nunca um ✓) por um instante; a falha
 * diz "Não consegui copiar". O mesmo dos caminhos dos Filmes e dos caminhos da arte.
 * @param aoCopiar o aviso de quem usa (o dos Filmes), depois de copiar ou de falhar
 * @param icone só o ícone, fixo na quina do cartão (#254: os caminhos do card e as subpastas), com o nome no `title` e
 *   no `aria-label`; o "Copiado" pinta o ícone de laranja e vai no `title` e no leitor de tela
 */
export function BotaoDeCopiar({ texto, rotulo = 'Copiar caminho', descricao, primario = false, aoCopiar, icone = false }: { texto: string; rotulo?: string; descricao?: string; primario?: boolean; aoCopiar?: (ok: boolean) => void; icone?: boolean }) {
  const [copiado, setCopiado] = useState<'sim' | 'nao' | null>(null);
  useEffect(() => {
    if (!copiado) return;
    const t = setTimeout(() => setCopiado(null), 1800);
    return () => clearTimeout(t);
  }, [copiado]);
  const copiar = () =>
    void copiarTexto(texto).then(
      () => (setCopiado('sim'), aoCopiar?.(true)),
      () => (setCopiado('nao'), aoCopiar?.(false)),
    );
  if (icone)
    return (
      <button type="button" className={`botao-icone pequeno cdc-acao copiar-caminho-icone${copiado ? ` ${copiado === 'sim' ? 'copiado' : 'falhou'}` : ''}`} aria-label={descricao ?? rotulo} title={copiado === 'sim' ? 'Copiado' : copiado === 'nao' ? 'Não consegui copiar' : (descricao ?? rotulo)} disabled={!texto} onClick={copiar}>
        <Icone nome="copiar" tam={15} traco={1.8} />
        <span className="visualmente-escondido" aria-live="polite">
          {copiado === 'sim' ? 'Copiado' : copiado === 'nao' ? 'Não consegui copiar' : ''}
        </span>
      </button>
    );
  return (
    <button
      type="button"
      className={`botao copiar-caminho${primario ? ' primario' : ''}${copiado === 'sim' ? ' copiado' : ''}`}
      aria-label={descricao}
      onClick={copiar}
    >
      <Icone nome="copiar" tam={14} traco={1.8} />
      <span className="copiar-caminho-texto" key={copiado ?? 'parado'} aria-live="polite">
        {copiado === 'sim' ? 'Copiado' : copiado === 'nao' ? 'Não consegui copiar' : rotulo}
      </span>
    </button>
  );
}

/** Um caminho da arte: o rótulo, o caminho no sistema escolhido (ou, sem ele, no outro, com o aviso) e o copiar. */
function UmCaminho({ tipo, caminho, sistema, ordem }: { tipo: 'saida' | 'projeto'; caminho: NosDoisSistemas; sistema: Sistema; ordem: number }) {
  const noSistema = caminho[sistema] ? sistema : outro(sistema);
  const saida = tipo === 'saida';
  // #366: o projeto é só a pasta, sem o .aep (como o card, #349), no que se vê e no que se copia
  const texto = saida ? caminho[noSistema] : pastaDoProjeto(caminho[noSistema]);
  const nome = saida ? '' : nomeNoFim(texto);
  const pasta = nome ? texto.slice(0, texto.length - nome.length) : texto;
  return (
    <div className={`cda-caminho cda-${tipo}`} data-caminho={tipo} data-sistema={noSistema} style={{ '--ordem': ordem } as React.CSSProperties}>
      <div className="cda-cabeca-do-caminho">
        <span className="cda-rotulo">
          <Icone nome={saida ? 'producao' : 'arquivo'} tam={14} traco={1.8} />
          {saida ? 'Output' : 'Projeto'}
        </span>
        {saida && <span className="cda-dica">a edição pega o render aqui</span>}
        {noSistema !== sistema && <span className="cda-so">só no {NOME_DO_SISTEMA[noSistema]}</span>}
      </div>
      <code className="cda-texto" key={noSistema} title={texto}>
        {pasta}
        {nome && <b>{nome}</b>}
      </code>
      <BotaoDeCopiar texto={texto} rotulo="Copiar" primario={saida} descricao={`Copiar o caminho ${saida ? 'do output' : 'do projeto'} (${NOME_DO_SISTEMA[noSistema]})`} />
    </div>
  );
}

/** A troca EDIT RJ / EDIT SP do exemplo das bases (a pastilha desliza). */
function TrocaDaPraca({ praca, trocar }: { praca: string; trocar: (praca: 'RJ' | 'SP') => void }) {
  const pasta = pastaDaEdicao(praca);
  return (
    <div className="segmento cda-sistema bde-praca" role="radiogroup" aria-label="A pasta da edição" data-sistema={pasta === 'EDIT SP' ? 'mac' : 'win'}>
      <span className="cda-pastilha" aria-hidden="true" />
      {(['RJ', 'SP'] as const).map((p) => (
        <button key={p} type="button" role="radio" aria-checked={pastaDaEdicao(p) === pasta} onClick={() => trocar(p)}>
          EDIT {p}
        </button>
      ))}
    </div>
  );
}

/**
 * As bases da edição (#220): a pasta por onde a edição manda as bases para o design, pela regra
 * `EDIT RJ / CATEGORIA / ATRAÇÃO / CLAQUETE` (a praça decide RJ ou SP; a claquete sem o código das versões), com o
 * copiar, no sistema de quem vê. O PROMeiro
 * não cria a pasta. Sem categoria (ou sem atração), a parte que falta aparece marcada e o copiar fica travado. Com
 * `exemplo`, na página Atrações da Configuração (no card aberto e na ficha da atração, as bases vão nos Caminhos).
 * @param categoria sem ela, a do cadastro da atração (o vocabulário)
 * @param trocarPraca a troca EDIT RJ / EDIT SP do exemplo
 * @param exemplo a claquete é de exemplo: o rótulo diz
 */
export function BasesDaEdicao({ praca, atracao, claquete, categoria, trocarPraca, exemplo = false }: { praca: string; atracao: string; claquete: string; categoria?: string; trocarPraca?: (praca: 'RJ' | 'SP') => void; exemplo?: boolean }) {
  const sistema = SISTEMA_DE_QUEM_VE;
  const b = baseDaEdicao({ praca, atracao, claquete, categoria: categoria ?? categoriaDaAtracao(atracao) });
  const pasta = pastaDaEdicao(praca);
  const falta = b.partes.filter((p) => p.falta).map((p) => (p.texto === 'CATEGORIA?' ? 'a categoria da atração' : 'a atração'));
  return (
    <section className="bases-da-edicao" aria-label="Bases da edição">
      <div className="cda-cabeca">
        <span className="cda-titulo">Bases da edição</span>
        {trocarPraca && <TrocaDaPraca praca={praca} trocar={trocarPraca} />}
      </div>
      <div className="cda-caminho cda-base" data-caminho="base" data-completa={b.completa || undefined}>
        <div className="cda-cabeca-do-caminho">
          <span className="cda-rotulo">
            <Icone nome="edicao" tam={14} traco={1.8} />
            {exemplo ? 'exemplo' : pasta}
          </span>
          <span className="cda-dica">{exemplo ? 'a praça da claquete decide; o PROMeiro não cria a pasta' : 'a edição põe as bases aqui; o PROMeiro não cria a pasta'}</span>
        </div>
        <code className="cda-texto bde-texto" key={sistema} title={b.completa ? b[sistema] : `Falta ${falta.join(' e ')}`}>
          {b.partes.map((p, i) => (
            <span key={i}>
              {i > 0 && <span className="bde-barra"> / </span>}
              <span className={p.falta ? 'bde-falta' : p.claquete ? 'bde-claquete' : undefined}>{p.texto}</span>
            </span>
          ))}
        </code>
        {b.completa ? (
          <BotaoDeCopiar texto={b[sistema]} rotulo="Copiar" descricao={`Copiar o caminho das bases da edição (${NOME_DO_SISTEMA[sistema]})`} />
        ) : (
          <button type="button" className="botao copiar-caminho" disabled title={`Falta ${falta.join(' e ')}: sem ela, não dá para copiar`}>
            <Icone nome="copiar" tam={14} traco={1.8} />
            <span className="copiar-caminho-texto">Copiar</span>
          </button>
        )}
      </div>
    </section>
  );
}

/**
 * Os caminhos da arte de uma Produção, pelo registro do projeto do Padeiro, no sistema de quem vê.
 * @param titulo o que vem depois de "Caminhos da arte" (a praça, quando a claquete tem várias Produções)
 */
export function CaminhosDaArte({ caminhos, titulo }: { caminhos: Caminhos; titulo?: string }) {
  const sistema = SISTEMA_DE_QUEM_VE;
  const lista = [caminhos.saida && ({ tipo: 'saida', c: caminhos.saida } as const), caminhos.projeto && ({ tipo: 'projeto', c: caminhos.projeto } as const)].filter((x) => !!x);
  if (!lista.length) return null;
  return (
    <section className="caminhos-da-arte" aria-label={`Caminhos da arte${titulo ? ` · ${titulo}` : ''}`}>
      <div className="cda-cabeca">
        <span className="cda-titulo">
          Caminhos da arte
          {titulo && <small>{titulo}</small>}
        </span>
      </div>
      {lista.map(({ tipo, c }, i) => (
        <UmCaminho key={tipo} tipo={tipo} caminho={c} sistema={sistema} ordem={i} />
      ))}
    </section>
  );
}

/** De onde vêm as pastas do card: da atração ou, no card do filme e no da sessão de acervo "do filme" ligado a ele (#312, #390), do filme. */
/** De onde vem o caminho de antes do ajuste: da atração, do filme ou, na ficha do filme (#518), da regra. */
type OrigemDasPastas = 'atração' | 'filme' | 'regra';

/** O que o gravar devolve: `false` (na hora ou na promessa) é que não gravou, e o texto volta ao campo; o aviso é de quem grava. */
type Gravou = void | boolean | Promise<boolean | void>;

/** O editar de um caminho do card (#249): o valor de agora (com os tokens) e o gravar; as referências e o contexto
    são os do campo de caminho (#244). */
interface EditarOCaminho {
  valor: string;
  /** `aoAbrir`: o valor de quando o campo abriu (uma releitura pode trocar o `valor` com o campo aberto) */
  gravar: (v: string, aoAbrir?: string) => Gravou;
  referencias: readonly string[];
  contexto: ContextoDosTokens;
}

/** O campo de caminho aberto no lugar do caminho: Enter ou sair do campo grava; o Esc desiste (o card continua). Saindo por
    um clique noutra peça, só fecha e grava depois dele: a caixa que encolhe tiraria o alvo de baixo do cursor (#411). Com
    `rascunho` (a gravação que falhou), abre com ele, sem tirar o foco de outra peça. */
function CaminhoEmEdicao({ rotulo, editar, rascunho, fechar, voltar, de = 'atração', emLinhas = false }: { rascunho?: string; /** o caminho inteiro à vista enquanto se edita, em várias linhas */ emLinhas?: boolean; rotulo: string; editar: EditarOCaminho; fechar: () => void; /** #254: o caminho ajustado à mão volta ao da atração daqui (com o desfazer de quem usa) */ voltar?: () => void; /** #304: de onde vem o caminho de antes do ajuste: no card do filme (e no da sessão ligado a ele, #312), do filme */ de?: OrigemDasPastas }) {
  const [aoAbrir] = useState(editar.valor);
  const [texto, setTexto] = useState(rascunho ?? aoAbrir);
  const desistiu = useRef(false);
  const lugar = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (rascunho !== undefined && document.activeElement?.matches('input, textarea, button, a, [contenteditable]')) return;
    const e = lugar.current?.querySelector<HTMLInputElement | HTMLTextAreaElement>('input, textarea');
    e?.focus();
    e?.setSelectionRange(e.value.length, e.value.length);
  }, []);
  return (
    <span
      ref={lugar}
      className="cdc-editando"
      onKeyDown={(e) => {
        if (e.key !== 'Escape') return;
        e.preventDefault();
        e.stopPropagation();
        desistiu.current = true;
        fechar();
      }}
    >
      <CampoDeCaminho
        rotulo={rotulo}
        valor={texto}
        mudar={setTexto}
        referencias={editar.referencias}
        contexto={editar.contexto}
        emLinhas={emLinhas}
        gravar={() => {
          if (desistiu.current) return;
          // contra o da abertura: a rede que chega com o campo aberto troca o `valor` sem a pessoa mexer. O rascunho (a
          // gravação que falhou) se compara com o gravado
          const mudou = texto.trim() !== (rascunho === undefined ? aoAbrir : editar.valor).trim();
          depoisDoClique(() => {
            fechar();
            if (mudou) void editar.gravar(texto.trim(), aoAbrir);
          });
        }}
      />
      {voltar && (
        <button
          type="button"
          className="botao-texto cdc-voltar"
          // o clique não tira o foco do campo antes da hora: sair do campo gravaria o que está nele
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            desistiu.current = true;
            fechar();
            voltar();
          }}
        >
          {de === 'regra' ? 'voltar ao automático' : de === 'filme' ? 'voltar ao do filme' : 'voltar ao da atração'}
        </button>
      )}
    </span>
  );
}

/** O campo de um caminho vazio (#294), já aberto: sem foco de início; Enter ou sair do campo grava o que foi digitado
    (o ajuste do card), e o caminho passa a aparecer como os outros. Em linhas (a ficha da atração), o campo traz o
    convite, e o Esc desiste do que foi digitado. O `rascunho` é o texto que não gravou. */
function CampoVazio({ rotulo, editar, rascunho = '', emLinhas = false }: { rascunho?: string; rotulo: string; editar: EditarOCaminho; emLinhas?: boolean }) {
  const [texto, setTexto] = useState(rascunho);
  return (
    <span
      className="cdc-editando cdc-campo-vazio"
      onKeyDown={(e) => {
        if (!emLinhas || !texto || e.key !== 'Escape') return;
        e.preventDefault();
        e.stopPropagation();
        setTexto('');
      }}
    >
      <CampoDeCaminho rotulo={rotulo} valor={texto} mudar={setTexto} referencias={editar.referencias} contexto={editar.contexto} emLinhas={emLinhas} convite={emLinhas ? 'Digite ou cole o caminho da pasta' : undefined} gravar={() => texto.trim() && depoisDoClique(() => void editar.gravar(texto.trim()))} />
    </span>
  );
}

/** Um botão de ação só com o ícone (#254): fixo, sem expandir; o nome no `title` e no `aria-label`. */
function AcaoDeIcone({ icone, nome, onClick, className = '', tam = 15 }: { icone: NomeIcone; nome: string; onClick: () => void; className?: string; tam?: number }) {
  return (
    <button type="button" className={`botao-icone pequeno cdc-acao ${className}`.trim()} aria-label={nome} title={nome} onClick={onClick}>
      <Icone nome={icone} tam={tam} traco={1.8} />
    </button>
  );
}

/** Uma parte do caminho, com o separador de antes (o da primeira não tem). */
function ParteNaLinha({ p, i, sep, ...resto }: { p: ParteDoCaminho; i: number; sep: string } & React.HTMLAttributes<HTMLSpanElement>) {
  return (
    <span className="cdc-parte" style={{ '--o': i * 2 } as React.CSSProperties} {...resto}>
      {i > 0 && (
        <span className="cdc-sep" aria-hidden="true">
          {sep}
        </span>
      )}
      <span className={p.falta ? 'cdc-falta' : p.fim ? 'cdc-fim' : undefined}>{p.texto}</span>
    </span>
  );
}

/**
 * O caminho numa linha só, truncado no início (#254): "…" e as últimas partes que cabem na largura do cartão (medida
 * com o ResizeObserver, a regra em `partesQueCabem`), cortando sempre na fronteira de uma parte; a última sempre
 * aparece e, se nem ela cabe sozinha, quebra dentro da caixa. As larguras vêm de uma cópia escondida, sem largura (não
 * vaza nem rola). O caminho inteiro fica no `title` e no `aria-label` (e no lápis; o copiar copia ele inteiro).
 */
function CaminhoNumaLinha({ partes, sep, inteiro }: { partes: ParteDoCaminho[]; sep: string; inteiro: string }) {
  const caixa = useRef<HTMLElement>(null);
  const medida = useRef<HTMLSpanElement>(null);
  const [corte, setCorte] = useState({ desde: 0, quebra: false });
  const chave = partes.map((p) => p.texto).join('\u0000');
  useLayoutEffect(() => {
    const c = caixa.current;
    const m = medida.current;
    if (!c || !m) return;
    const medir = () => {
      // a largura do layout (offsetWidth), não a da tela: o card que abre crescendo (a escala) não muda a conta; +1 pelo
      // arredondamento de cada parte
      const larguras = [...m.querySelectorAll<HTMLElement>('[data-parte]')].map((e) => e.offsetWidth + 1);
      const reticencias = (m.querySelector<HTMLElement>('[data-reticencias]')?.offsetWidth ?? 0) + 1;
      // #260: a raiz (o servidor e o volume) aparece inteira quando cabe; é a primeira a virar o "…"
      const novo = partesQueCabem(larguras, reticencias, c.clientWidth - 1);
      setCorte((x) => (x.desde === novo.desde && x.quebra === novo.quebra ? x : novo));
    };
    medir();
    const o = new ResizeObserver(medir);
    o.observe(c);
    o.observe(m.firstElementChild ?? m);
    return () => o.disconnect();
  }, [chave, sep]);
  return (
    <code ref={caixa} className={`cda-texto cdc-texto${corte.quebra ? ' quebra' : ''}`} title={inteiro} aria-label={inteiro} data-cortado={corte.desde > 0 || undefined}>
      <span className="cdc-linha" aria-hidden="true">
        {corte.desde > 0 && <span className="cdc-reticencias">…</span>}
        {partes.map((p, i) => (i >= corte.desde ? <ParteNaLinha key={`${i}-${p.texto}`} p={p} i={i} sep={sep} /> : null))}
      </span>
      <span ref={medida} className="cdc-medida" aria-hidden="true">
        <span>
          <span data-reticencias>…</span>
          {partes.map((p, i) => (
            <ParteNaLinha key={`${i}-${p.texto}`} p={p} i={i} sep={sep} data-parte />
          ))}
        </span>
      </span>
    </code>
  );
}

/** O abrir e o fechar da edição de um caminho. A gravação que falha reabre o campo com o texto que não gravou
    (`rascunho`). Grava pelo `editar` de agora: o clique que tirou o foco do campo pode ter mudado o que está na tela. */
function useEdicaoDoCaminho(editar: EditarOCaminho | undefined) {
  const [editando, setEditando] = useState(false);
  const [rascunho, setRascunho] = useState<string>();
  const agora = useRef(editar);
  agora.current = editar;
  const fechar = () => {
    setEditando(false);
    setRascunho(undefined);
  };
  const gravar = async (v: string, aoAbrir?: string) => {
    fechar();
    if ((await agora.current?.gravar(v, aoAbrir)) !== false) return;
    setRascunho(v);
    setEditando(true);
  };
  return { editando, rascunho, abrir: () => setEditando(true), fechar, editar: editar && { ...editar, gravar } };
}

/** O caminho inteiro à vista (a ficha da atração), em quantas linhas precisar: quebra depois de um separador ou, no nome
    comprido demais, dentro dele. */
function CaminhoEmLinhas({ partes, sep, inteiro }: { partes: ParteDoCaminho[]; sep: string; inteiro: string }) {
  return (
    <code className="cda-texto cdc-texto quebra" aria-label={inteiro}>
      <span className="cdc-linha" aria-hidden="true">
        {partes.map((p, i) => (
          <ParteNaLinha key={`${i}-${p.texto}`} p={p} i={i} sep={sep} />
        ))}
      </span>
    </code>
  );
}

/** A caixa que muda de altura (o texto que vira campo, o campo da subpasta que abre) vai da altura velha à nova numa
    animação só. As `Vagas` de dentro começam na altura velha e andam sozinhas. */
function useAlturaQueDesliza(caixa: RefObject<HTMLElement | null>, ligada: boolean) {
  const emCurso = useRef<Animation | null>(null);
  const antes = ligada && !semMovimento() ? caixa.current?.offsetHeight : 0;
  useLayoutEffect(() => {
    const el = caixa.current;
    if (!antes || !el) return;
    emCurso.current?.cancel();
    const agora = el.offsetHeight;
    if (agora !== antes) emCurso.current = el.animate([{ height: `${antes}px`, overflow: 'clip' }, { height: `${agora}px`, overflow: 'clip' }], { duration: msDoToken('--medio'), easing: SUAVE });
  });
}

/** Um dos caminhos do card (#233): o rótulo e a dica, o caminho em partes (as barras do sistema em cinza, o fim
    em destaque, o pedaço que falta tracejado) e o copiar, só com o caminho inteiro. Com `editar` (#249), o "editar"
    abre o campo de caminho no lugar; com `ajustado`, a marca discreta e o "voltar ao da atração" (o "voltar ao do
    filme", com `de` 'filme', #304). Com `inteiro` (a ficha da atração), o caminho não abrevia: quebra em linhas, no texto e
    no campo, e a caixa desliza até a altura nova. */
function CaminhoEmPartes({ tipo, rotulo, partes, texto, sistema, ordem, novo, semPasta, editar: editarFora, ajustado = false, voltar, de, vazio = false, mais, onde = 'só neste card', marca, inteiro = false, children }: { inteiro?: boolean; /** o que vai embaixo do caminho, dentro da caixa (as subpastas) */ children?: ReactNode; /** #408: o "+" logo depois do rótulo (a subpasta nova, no output) */ mais?: { nome: string; abrir: () => void }; /** #518: o asterisco depois do rótulo, com o porquê na Dica */ marca?: string; /** #518: onde a edição vale, no nome do lápis */ onde?: string; tipo: 'base' | 'saida' | 'projeto'; rotulo: string; partes: ParteDoCaminho[]; texto: string; sistema: Sistema; ordem: number; novo: boolean; /** #294: sem regra (sem atração nem filme) e nada digitado: o campo vazio (aberto, com `editar`) */ vazio?: boolean; /** a atração ligada não tem esta pasta no cadastro: o aviso no lugar do caminho (#241) */ semPasta?: { de: OrigemDasPastas; pasta: string }; editar?: EditarOCaminho; ajustado?: boolean; voltar?: () => void; de?: OrigemDasPastas }) {
  const sep = sistema === 'mac' ? '/' : '\\';
  const { editando, rascunho, abrir, fechar, editar } = useEdicaoDoCaminho(editarFora);
  const caixa = useRef<HTMLDivElement>(null);
  useAlturaQueDesliza(caixa, inteiro);
  return (
    <div ref={caixa} className={`cda-caminho cda-${tipo} cdc-caminho${novo ? ' novo' : ''}${inteiro ? ' cdc-inteiro' : ''}`} data-caminho={tipo} data-sistema={sistema} data-completo={(!vazio && !!texto) || undefined} data-vazio={vazio || undefined} data-ajustado={ajustado || undefined} style={{ '--ordem': ordem } as React.CSSProperties}>
      {/* #254: só o rótulo e os ícones (o lápis e o copiar) na mesma linha, os ícones fixos na quina. Nada de etiqueta:
          o "voltar ao da atração" fica no modo de edição, só no caminho ajustado à mão */}
      <div className="cda-cabeca-do-caminho cdc-cabeca">
        <span className="cda-rotulo">
          {rotulo}
          {marca && (
            <span className="cdc-marca" title={marca} tabIndex={0}>
              *
            </span>
          )}
          {mais && <AcaoDeIcone icone="mais" nome={mais.nome} onClick={mais.abrir} className="cdc-mais" tam={14} />}
        </span>
        {/* #260: o copiar sempre no mesmo lugar, em todos os caminhos; travado enquanto falta um pedaço (o tracejado) */}
        {vazio ? (
          <span className="cdc-acoes">
            <BotaoDeCopiar icone texto="" rotulo="Copiar" descricao={`Copiar o caminho: ${rotulo}`} />
          </span>
        ) : !editando && (
          <span className="cdc-acoes">
            {editar && <AcaoDeIcone icone="lapis" nome={`Editar o caminho: ${rotulo} (${onde})`} onClick={abrir} className="cdc-editar" />}
            {/* #266: sem um pedaço (a atração), copia o que já se conhece, para completar no Explorer */}
            <BotaoDeCopiar icone texto={texto || pedacoConhecido(partes, sep)} rotulo="Copiar" descricao={texto ? `Copiar o caminho ${tipo === 'saida' ? 'do output' : tipo === 'projeto' ? 'do projeto' : 'das bases da edição'} (${NOME_DO_SISTEMA[sistema]})` : pedacoConhecido(partes, sep) ? `Copiar o começo do caminho: ${rotulo} (falta ${partes.filter((p) => p.falta).map((p) => p.texto).join(' e ')})` : `Falta ${partes.filter((p) => p.falta).map((p) => p.texto).join(' e ') || 'um pedaço'}: sem ele, não dá para copiar`} />
          </span>
        )}
      </div>
      {vazio ? (
        editar ? <CampoVazio key={rascunho} rascunho={rascunho} rotulo={`O caminho: ${rotulo}`} editar={editar} emLinhas={inteiro} /> : inteiro ? <p className="cdc-sem-caminho">sem caminho</p> : <code className="cda-texto cdc-texto cdc-vazio" aria-label={`${rotulo}: vazio`} />
      ) : editando && editar ? (
        <CaminhoEmEdicao rotulo={`O caminho: ${rotulo}`} editar={editar} rascunho={rascunho} fechar={fechar} voltar={ajustado ? voltar : undefined} de={de} emLinhas={inteiro} />
      ) : semPasta ? (
        <p className="cdc-sem-pasta">
          {semPasta.de === 'filme' ? 'o filme' : 'a atração'} não tem {semPasta.pasta} · <a href={semPasta.de === 'filme' ? '#/configuracao/filmes' : '#/configuracao/atracoes'}>completar na Configuração</a>
        </p>
      ) : inteiro ? (
        <CaminhoEmLinhas partes={partes} sep={sep} inteiro={texto || partes.map((p) => p.texto).join(sep)} />
      ) : (
        <CaminhoNumaLinha partes={partes} sep={sep} inteiro={texto || partes.map((p) => p.texto).join(sep)} />
      )}
      {children}
    </div>
  );
}

/**
 * O campo da subpasta nova (#254): digita-se `/NOME DA PASTA` e o Enter inclui (o rótulo é o nome da pasta); o caminho
 * inteiro (`\\servidor…`, `/Volumes/…`) vira o output solto. O campo de caminho do #244, com os tokens e o autocompletar
 * das pastas que o PROMeiro conhece embaixo da base. Sair do campo sem o Enter não inclui nada.
 * #349: o campo só abre pelo "+" (nada de campo vazio pronto), já com o foco; como o "+ arte" (o `MaisArte`), o
 * Enter inclui e deixa o campo do próximo aberto; o Enter no vazio, o Esc e sair do campo fecham (`fechar`). A que não
 * gravou volta ao campo, que não fecha enquanto ela está indo.
 */
export function CampoDaSubpasta({ incluir, fechar, referencias, contexto }: { incluir: (s: SubpastaDaSaida) => Gravou; fechar: () => void; referencias: readonly string[]; contexto: ContextoDosTokens }) {
  const [texto, setTexto] = useState('');
  const comEnter = useRef(false);
  const indo = useRef<Promise<boolean> | null>(null);
  const lugar = useRef<HTMLSpanElement>(null);
  const campo = () => lugar.current?.querySelector('input');
  useEffect(() => {
    campo()?.focus();
  }, []);
  return (
    <span
      ref={lugar}
      className="cdc-subpasta-nova"
      onKeyDownCapture={(e) => {
        // o Enter com a lista aberta escolhe a sugestão; só o Enter com ela fechada inclui
        comEnter.current = e.key === 'Enter' && (e.target as HTMLElement).getAttribute('aria-expanded') !== 'true';
      }}
      onKeyDown={(e) => {
        // o Esc com a lista aberta fecha só a lista (o campo para a propagação); sem ela, fecha o campo, não o card
        if (e.key !== 'Escape') return;
        e.preventDefault();
        e.stopPropagation();
        comEnter.current = false;
        fechar();
      }}
    >
      <CampoDeCaminho
        rotulo="A subpasta nova"
        valor={texto}
        mudar={setTexto}
        referencias={referencias}
        contexto={contexto}
        gravar={() => {
          const s = comEnter.current ? subpastaDoTexto(texto) : null;
          comEnter.current = false;
          // vazio, fecha; saindo por um clique noutra peça (o "tirar" de outra subpasta), só depois dele (#411)
          if (!s) return depoisDoClique(() => (indo.current ? void indo.current.then((foi) => foi && fechar()) : fechar()));
          setTexto('');
          const esta = Promise.resolve(incluir(s)).then((r) => {
            if (indo.current === esta) indo.current = null;
            if (r === false) setTexto((t) => t || texto);
            return r !== false;
          });
          indo.current = esta;
          // o campo do próximo, com o foco (o Enter tirou o foco para gravar)
          requestAnimationFrame(() => campo()?.focus());
        }}
      />
      {!texto && (
        <span className="cdc-subpasta-dica" aria-hidden="true">
          /subpasta
        </span>
      )}
    </span>
  );
}

/** O texto da subpasta como se edita (#254): `/2026/CRÉDITOS` embaixo da base; a solta, o caminho inteiro. */
const textoDaSubpasta = (s: SubpastaDaSaida) => (s.solta ? s.caminho : `/${s.caminho.replace(/\\/g, '/')}`);

/** Uma linha da listinha das subpastas (#254): o ícone da pasta, o nome (a solta, só o último nome; o caminho inteiro no
    `title`) e, à direita, os ícones fixos: renomear (o campo de caminho no lugar do nome), copiar e tirar. */
function LinhaDaSubpasta({ s, mostrada, mudar, tirar, referencias, contexto, rascunho, esquecer }: { s: SubpastaDaSaida; mostrada: SubpastaDoCard; mudar?: (nova: SubpastaDaSaida, texto: string) => void; tirar?: () => void; referencias: readonly string[]; contexto: ContextoDosTokens; /** o nome novo que não gravou: o campo reabre com ele */ rascunho?: string; esquecer: () => void }) {
  const [aberta, setAberta] = useState(false);
  const editando = aberta || rascunho !== undefined;
  const texto = mostrada.caminho.texto;
  return (
    <div className="cdc-subpasta" data-caminho="subpasta" data-rotulo={s.rotulo} data-solta={s.solta || undefined} data-completo={!!texto || undefined}>
      <Icone nome="pasta" tam={15} traco={1.8} />
      {editando && mudar ? (
        <CaminhoEmEdicao
          rotulo={`Renomear a subpasta ${s.rotulo}`}
          editar={{ valor: textoDaSubpasta(s), gravar: (v) => { const nova = subpastaDoTexto(v); if (nova) mudar(nova, v); }, referencias, contexto }}
          rascunho={rascunho}
          fechar={() => {
            setAberta(false);
            esquecer();
          }}
        />
      ) : (
        <span className="cdc-subpasta-nome" title={texto || mostrada.caminho.partes.map((p) => p.texto).join(' / ')}>
          {s.rotulo}
          {s.solta && <small> · solta</small>}
        </span>
      )}
      {!editando && (
        <span className="cdc-acoes">
          {mudar && <AcaoDeIcone icone="lapis" nome={`Renomear a subpasta ${s.rotulo}`} onClick={() => setAberta(true)} className="cdc-editar" />}
          <BotaoDeCopiar icone texto={texto} rotulo="Copiar" descricao={`Copiar o caminho da subpasta ${s.rotulo}`} />
          {tirar && <AcaoDeIcone icone="lixo" tam={14} nome={`Tirar a subpasta ${s.rotulo}`} onClick={tirar} className="cdc-tirar" />}
        </span>
      )}
    </div>
  );
}

/** A chave de cada subpasta na lista (#261): o rótulo e o caminho, com o número da repetição quando há duas iguais. */
function comChave(subpastas: readonly SubpastaDaSaida[], mostradas: readonly SubpastaDoCard[]) {
  const vistas = new Map<string, number>();
  return subpastas.map((s, i) => {
    const base = `${s.rotulo}|${s.caminho}`;
    const n = vistas.get(base) ?? 0;
    vistas.set(base, n + 1);
    return { s, i, mostrada: mostradas[i], k: n ? `${base}#${n}` : base };
  });
}

/** As subpastas do output (#249) como uma listinha (#254): uma linha por subpasta, sem cartão nem o caminho inteiro à
    vista. O campo da nova (`/nome` + Enter) abre pelo "+" no rótulo do output (#408, `incluir`). Com `gravar`,
    renomear, tirar (o desfazer é de quem grava) e incluir. O card (o ajuste) e a ficha da atração (o padrão) usam o
    mesmo. O `titulo` aparece só com alguma subpasta ou com o campo aberto. */
export function SubpastasEditaveis({ subpastas, mostradas, gravar, voltar, referencias, contexto, de = 'atração', titulo, incluir }: { incluir: { aberto: boolean; fechar: () => void }; subpastas: readonly SubpastaDaSaida[]; mostradas: readonly SubpastaDoCard[]; gravar?: (l: SubpastaDaSaida[]) => Gravou; /** as subpastas ajustadas à mão no card voltam às da atração (#254: junto do campo, que é a edição da lista) */ voltar?: () => void; referencias: readonly string[]; contexto: ContextoDosTokens; /** #304: as do filme, no card do filme */ de?: OrigemDasPastas; /** o título da lista (o do card), só com subpasta ou com o campo aberto */ titulo?: ReactNode }) {
  const [rascunho, setRascunho] = useState<{ chave: string; texto: string } | null>(null);
  // o nome novo se grava depois do clique que fechou o campo, e o clique pode ter mudado a lista (tirou outra subpasta)
  const agora = useRef({ subpastas, gravar });
  agora.current = { subpastas, gravar };
  const renomear = async (chave: string, s: SubpastaDaSaida, i: number, nova: SubpastaDaSaida, texto: string) => {
    const { subpastas: lista, gravar: gravarAgora } = agora.current;
    const mesma = (x: SubpastaDaSaida | undefined) => x?.rotulo === s.rotulo && x.caminho === s.caminho;
    const onde = mesma(lista[i]) ? i : lista.findIndex(mesma);
    if (onde < 0) return;
    if ((await gravarAgora?.(lista.map((x, k) => (k === onde ? nova : x)))) === false) setRascunho({ chave, texto });
  };
  return (
    <>
      {titulo && (subpastas.length > 0 || incluir.aberto) && titulo}
      {/* a subpasta incluída abre a vaga e a tirada fecha (#261); a lista fica montada vazia (e some pelo CSS) para a última
          que sai fechar a dela */}
      <ul className="cdc-subpastas" aria-label="Subpastas do output">
        <Vagas como="li" itens={comChave(subpastas, mostradas)} chave={(x) => x.k}>
          {({ s, i, mostrada, k: chave }) => (
            <LinhaDaSubpasta
              s={s}
              mostrada={mostrada}
              mudar={gravar ? (nova, texto) => void renomear(chave, s, i, nova, texto) : undefined}
              tirar={gravar ? () => void gravar(subpastas.filter((_, k) => k !== i)) : undefined}
              rascunho={rascunho?.chave === chave ? rascunho.texto : undefined}
              esquecer={() => setRascunho(null)}
              referencias={referencias}
              contexto={contexto}
            />
          )}
        </Vagas>
      </ul>
      {gravar && incluir.aberto && <CampoDaSubpasta incluir={(s) => gravar([...subpastas, s])} fechar={incluir.fechar} referencias={referencias} contexto={contexto} />}
      {gravar && voltar && (
        <button type="button" className="botao-texto cdc-voltar" onClick={voltar}>
          {de === 'filme' ? 'voltar às do filme' : 'voltar às da atração'}
        </button>
      )}
    </>
  );
}

const SEM_CAMINHOS: readonly string[] = [];

/** As subpastas com a solta no sistema de quem vê, e o gravar que devolve como estava a que a pessoa não mexeu. */
function subpastasNoSistema(gravadas: readonly SubpastaDaSaida[], noSistema: (c: string) => string) {
  const subpastas = gravadas.map((s) => (s.solta ? { ...s, caminho: noSistema(s.caminho) } : s));
  return { subpastas, comoGravadas: (l: readonly SubpastaDaSaida[]) => l.map((s) => gravadas[subpastas.indexOf(s)] ?? s) };
}

/**
 * Os caminhos do card aberto universal (#233), no sistema de quem vê: as bases da edição (a regra do #220, sem o
 * código das versões), o output (em destaque), as subpastas do output (#249) e o projeto (a pasta, sem o `.aep`, #349; sem
 * `projeto`, para o editor, que não tem acesso à pasta). Só o rótulo, o caminho e o copiar (#241: sem o texto de
 * ajuda). O output e o projeto vêm das pastas da atração no cadastro; sem atração, o pedaço que falta aparece
 * tracejado; com a atração ligada e sem a pasta no cadastro, o aviso "a atração não tem pasta de output · completar na
 * Configuração". O caminho longo quebra nos separadores, dentro do cartão. Com `novo` (a atração acabou de ser
 * ligada), as partes entram uma depois da outra.
 * Com `ajuste` (#249), o que foi ajustado à mão neste card vale sobre o da atração e leva a marca "ajustado à mão";
 * com `mudar` (quem mexe na Produção), cada caminho tem o "editar" e o "voltar ao da atração", e as subpastas, o editor.
 * #294: sem atração e sem o filme (`caminhosVazios`), as bases, o output e o projeto ficam vazios, sem nada montado pela
 * metade: com `mudar`, o campo já aberto para digitar (o que se digita fica guardado como o ajuste); sem, só o rótulo,
 * com o copiar travado. Ligada a atração (ou com o filme), a regra preenche.
 */
export function CaminhosDoCard({ praca, atracao, categoria, claquete, pastas, raizes, novo = false, projeto = true, ajuste = null, mudar, referencias = SEM_CAMINHOS, caminhosDeRede = SEM_CAMINHOS }: { caminhosDeRede?: readonly string[]; praca: string; atracao: string; categoria?: string; claquete: string; pastas: PastasDaAtracao | null; raizes: PastasDaAtracao; novo?: boolean; projeto?: boolean; ajuste?: AjusteDosCaminhos | null; mudar?: (qual: QualCaminho, valor: string | SubpastaDaSaida[] | null) => Gravou; referencias?: readonly string[] }) {
  const sistema = SISTEMA_DE_QUEM_VE;
  // #260: a categoria vem do cadastro pelo servidor (a leitura do card); o vocabulário da tela só quando ela não veio
  const tipo = categoria || categoriaDaAtracao(atracao);
  const contexto: ContextoDosTokens = { atracao, tipo, praca, claquete };
  // #390: as pastas são as que o servidor mandou (as do filme só quando o acervo da atração diz, ADR 0011)
  const daAtracao = pastasQueValem({ atracao, pastas });
  const doFilme = !!daAtracao?.doFilme;
  // #304: de onde vêm o output, o projeto e as subpastas (o "voltar ao do filme" no card do filme); as bases são da regra
  const de: OrigemDasPastas = doFilme ? 'filme' : 'atração';
  const semPasta = (pasta: 'saida' | 'projeto') => ((atracao || doFilme) && !daAtracao?.[pasta] && !ajustado(pasta) ? { de, pasta: pasta === 'saida' ? 'pasta de output' : 'pasta de projeto' } : undefined);
  const c = caminhosDoCard({ claquete, pastas: daAtracao, raizes, sistema, contexto: { atracao, tipo, praca }, ajuste, caminhosDeRede });
  // o que se edita e o que se sugere também saem no sistema de quem vê
  const { noSistema } = useMemo(() => caminhosNoSistema(caminhosDeRede, sistema), [caminhosDeRede, sistema]);
  const conhecidas = useMemo(() => referencias.map(noSistema), [referencias, noSistema]);
  const sobABase = useMemo(() => referenciasSobABase(c.saida.texto, conhecidas), [c.saida.texto, conhecidas]);
  const ajustado = (q: QualCaminho) => c.ajustados.includes(q);
  const editar = (q: Exclude<QualCaminho, 'subpastas'>, padrao: string): EditarOCaminho | undefined => (mudar ? { valor: noSistema(ajuste?.[q] ?? padrao), gravar: (v) => mudar(q, v), referencias: conhecidas, contexto } : undefined);
  const voltar = (q: QualCaminho) => (mudar && ajustado(q) ? () => void mudar(q, null) : undefined);
  const { subpastas, comoGravadas } = subpastasNoSistema(ajuste?.subpastas ?? daAtracao?.subpastas ?? [], noSistema);
  // #294: sem atração e sem filme, os caminhos sem nada digitado ficam vazios (nada de lacuna nem de caminho pela metade)
  const vazios = caminhosVazios({ atracao, pastas, ajuste });
  const vazio = (q: Exclude<QualCaminho, 'subpastas'>) => vazios.includes(q);
  // #408: a subpasta nova abre pelo "+" logo depois do rótulo do output (no lugar do "+ subpasta" embaixo)
  const [novaSubpasta, setNovaSubpasta] = useState(false);
  return (
    <div className="caminhos-do-card" aria-label="Caminhos">
      <CaminhoEmPartes tipo="base" rotulo={`Bases · ${pastaDaEdicao(praca)}`} partes={c.bases.partes} texto={c.bases.texto} sistema={c.bases.sistema} ordem={0} novo={novo} vazio={vazio('bases')} editar={editar('bases', REGRA_DAS_BASES)} ajustado={ajustado('bases')} voltar={voltar('bases')} />
      <CaminhoEmPartes tipo="saida" rotulo="Output" partes={c.saida.partes} texto={c.saida.texto} sistema={c.saida.sistema} ordem={1} novo={novo} vazio={vazio('saida')} semPasta={semPasta('saida')} editar={editar('saida', daAtracao?.saida ?? '')} ajustado={ajustado('saida')} voltar={voltar('saida')} de={de} mais={mudar ? { nome: 'Incluir uma subpasta do output (só neste card)', abrir: () => setNovaSubpasta(true) } : undefined} />
      {(c.subpastas.length > 0 || novaSubpasta || ajustado('subpastas')) && (
        <div className="cdc-subpastas-bloco">
          <SubpastasEditaveis titulo={<span className="cda-rotulo cdc-subpastas-titulo">Subpastas do output</span>} subpastas={subpastas} mostradas={c.subpastas} gravar={mudar ? (l) => mudar('subpastas', comoGravadas(l)) : undefined} voltar={voltar('subpastas')} referencias={sobABase} contexto={contexto} de={de} incluir={{ aberto: novaSubpasta, fechar: () => setNovaSubpasta(false) }} />
        </div>
      )}
      {projeto && <CaminhoEmPartes tipo="projeto" rotulo="Projeto" partes={c.projeto.partes} texto={c.projeto.texto} sistema={c.projeto.sistema} ordem={2 + c.subpastas.length} novo={novo} vazio={vazio('projeto')} semPasta={semPasta('projeto')} editar={editar('projeto', daAtracao?.projeto ?? '')} ajustado={ajustado('projeto')} voltar={voltar('projeto')} de={de} />}
    </div>
  );
}

/**
 * Os Caminhos da ficha da atração: um campo por caminho, na ordem e com os nomes do card (as Bases, o Output e o
 * Projeto), com o caminho inteiro, em quantas linhas precisar, o lápis e o copiar. Os caminhos vêm como o cadastro os
 * guarda (até sem o servidor, `\Volumes\COFRE\…`) e aparecem, se copiam e se editam no sistema de quem vê; o servidor de
 * cada volume sai das `caminhosDeRede`, as mesmas do card; os `conhecidos` são as sugestões.
 * As Bases saem da regra, com a pasta da praça do `contexto` no rótulo, como no card, e só se copiam. As subpastas ficam
 * dentro do Output, e o "+" ao lado do rótulo inclui.
 * @param editar as pastas que a pessoa muda: o que está escrito no cadastro (com os tokens) e o gravar
 * @param mudarSubpastas grava a lista inteira; sem ele, só leitura
 */
export function CaminhosDaAtracao({ pastas, conhecidos, caminhosDeRede, contexto, editar = {}, mudarSubpastas }: { caminhosDeRede: readonly string[]; pastas: PastasDaAtracao; conhecidos: readonly string[]; contexto: ContextoDosTokens; editar?: Partial<Record<'saida' | 'projeto', Omit<EditarOCaminho, 'contexto'>>>; mudarSubpastas?: (l: SubpastaDaSaida[]) => Gravou }) {
  const { noSistema } = useMemo(() => caminhosNoSistema(caminhosDeRede, SISTEMA_DE_QUEM_VE), [caminhosDeRede]);
  const [novaSubpasta, setNovaSubpasta] = useState(false);
  const { subpastas, comoGravadas } = subpastasNoSistema(pastas.subpastas ?? [], noSistema);
  const c = caminhosDoCard({ claquete: contexto.claquete ?? '', pastas: { saida: noSistema(pastas.saida), projeto: noSistema(pastas.projeto), subpastas }, raizes: { saida: '', projeto: '' }, sistema: SISTEMA_DE_QUEM_VE, contexto });
  const daPasta = (qual: 'saida' | 'projeto') => {
    const e = editar[qual];
    return {
      ...c[qual],
      vazio: !pastas[qual],
      onde: 'nesta atração',
      inteiro: true,
      novo: false,
      editar: e && { contexto, valor: noSistema(e.valor), referencias: e.referencias.map(noSistema), gravar: (v: string, aoAbrir?: string) => (v === aoAbrir ? undefined : e.gravar(v)) },
    };
  };
  return (
    <div className="caminhos-do-card" aria-label="Caminhos da atração">
      <CaminhoEmPartes tipo="base" rotulo={`Bases · ${pastaDaEdicao(contexto.praca ?? '')}`} {...c.bases} ordem={0} novo={false} inteiro />
      <CaminhoEmPartes tipo="saida" rotulo="Output" {...daPasta('saida')} ordem={1} mais={mudarSubpastas && { nome: 'Incluir uma subpasta do output', abrir: () => setNovaSubpasta(true) }}>
        <div className="cdc-subpastas-dentro">
          <SubpastasEditaveis
            subpastas={subpastas}
            mostradas={c.subpastas}
            gravar={mudarSubpastas && ((l) => mudarSubpastas(comoGravadas(l)))}
            referencias={referenciasSobABase(c.saida.texto, conhecidos.map(noSistema))}
            contexto={contexto}
            incluir={{ aberto: novaSubpasta, fechar: () => setNovaSubpasta(false) }}
          />
        </div>
      </CaminhoEmPartes>
      <CaminhoEmPartes tipo="projeto" rotulo="Projeto" {...daPasta('projeto')} ordem={2} />
    </div>
  );
}

const ROTULO_DO_CAMINHO_DO_FILME: Record<QualCaminhoDoFilme, string> = { projeto: 'Projeto', saida: 'Output' };
const SEM_PASTA_DO_FILME: Record<QualCaminhoDoFilme, string> = { projeto: 'pasta de projeto', saida: 'pasta de output' };

/**
 * Os caminhos do filme na ficha (#518): o Projeto e o Output, no padrão dos caminhos do card (o rótulo, o caminho numa
 * linha, o lápis e o copiar). O automático segue a regra pelo título; com `mudar` (quem tem a permissão de filmes), o
 * lápis abre o campo de caminho com o à mão cru (os tokens como foram escritos; no automático, o caminho): o que se
 * grava fica à mão, e o vazio (ou o "voltar ao automático", só no caminho à mão) volta ao automático. Nenhum selo: o
 * "à mão" se vê pelo "voltar ao automático". A pasta mantida do título antigo leva o asterisco, com o porquê na Dica.
 * Sem caminho, o aviso com o link para a regra (Configuração › Filmes). Com `toqueNoCelular`, os ícones e o "voltar"
 * ganham 44 px de toque no celular, sem mudar a altura da linha.
 */
export function CaminhosDoFilme({ caminhos, mudar, contexto = {}, referencias = [], toqueNoCelular = false, caminhosDeRede = SEM_CAMINHOS }: { caminhosDeRede?: readonly string[]; caminhos: CaminhosDeUmFilme; mudar?: (qual: QualCaminhoDoFilme, valor: string) => Gravou; contexto?: ContextoDosTokens; referencias?: readonly string[]; toqueNoCelular?: boolean }) {
  const c = caminhosDoCard({ claquete: '', pastas: { projeto: caminhos.projeto.caminho, saida: caminhos.saida.caminho, doFilme: true }, raizes: { saida: '', projeto: '' }, sistema: SISTEMA_DE_QUEM_VE, contexto, caminhosDeRede });
  const { noSistema } = useMemo(() => caminhosNoSistema(caminhosDeRede, SISTEMA_DE_QUEM_VE), [caminhosDeRede]);
  const um = (qual: QualCaminhoDoFilme, ordem: number) => {
    const { caminho, aMao, tituloAntigo } = caminhos[qual];
    return (
      <CaminhoEmPartes
        tipo={qual}
        rotulo={ROTULO_DO_CAMINHO_DO_FILME[qual]}
        marca={tituloAntigo ? `Pasta mantida do título antigo: ${tituloAntigo}` : undefined}
        partes={c[qual].partes}
        texto={c[qual].texto}
        sistema={c[qual].sistema}
        ordem={ordem}
        novo={false}
        onde="neste filme"
        semPasta={caminho ? undefined : { de: 'filme', pasta: SEM_PASTA_DO_FILME[qual] }}
        editar={mudar ? { valor: noSistema(aMao ?? caminho), gravar: (v) => mudar(qual, v), referencias: referencias.map(noSistema), contexto } : undefined}
        ajustado={!!aMao}
        voltar={mudar && aMao ? () => void mudar(qual, '') : undefined}
        de="regra"
      />
    );
  };
  return (
    <div className={`caminhos-do-card caminhos-do-filme${toqueNoCelular ? ' cdc-toque-no-celular' : ''}`} aria-label="Caminhos do filme">
      {um('projeto', 0)}
      {um('saida', 1)}
    </div>
  );
}
