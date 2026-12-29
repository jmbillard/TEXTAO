import { Fragment, useEffect, useLayoutEffect, useRef, useState, type HTMLAttributes, type ReactNode, type Ref } from 'react';
import { acentuar } from '../modelo/acento';
import { atualizarVocabulario, exemplosDaKey, lerCadastros, sugerirLigacao, temCadastros, zerarAcervo, type AcervoDaAtracao, type AtracaoCadastro, type KeyCadastro, type KeySemCadastro } from '../dados/armazenamento';
import { acharPrograma, atracoesDaKeyEmConflito, atracoesSugeridasPorDentro, categoriaDaAtracao, keysDaAtracao, quantasAtracoes, semAcento } from '../modelo/vocabularios';
import { atracaoNaBusca, categoriaSugerida, sugeridasPelaClaquete } from '../modelo/ligarAtracao';
import { keyComparavel } from '../modelo/atracoesDaConfiguracao';
import { cadastroDaBusca } from '../modelo/cadastroNaBusca';
import { semPracaNoComeco, semPracaNoFim } from '../modelo/pracas';
import { Icone, type NomeIcone } from './icones';
import { EscolhaNoBalao } from './BalaoDeEscolha';
import { SeletorComIcones } from './IconeDoSeletor';
import { plural, semMovimento } from './util';
import { usePresenca } from './BuscaDasProducoes';
import { useFecharNoTab, useFocoDeQuemAbriu } from './porCima';
import { linhaDoTotal } from './regrasDaComemoracao';
// o balão do `SeletorFlutuante` (`.seletor-atracao`) mora no CSS do card: quem usa o seletor fora dele o traz junto
import './cardUniversal.css';

/* As peças dos cadastros das atrações (#220: vieram da tela Cadastros, que saiu): a key como a pauta escreve, o nome
   da atração pela claquete, a busca de ligar (MenuLigar), a linha do Sem cadastro, as keys (o chip, o "+ key"), o
   acervo e o novo pacote. A página Atrações da Configuração e o "Ligar a…" da fila usam as mesmas. */

/** A key como a pauta escreve: a regra única das keys (`keyComparavel`, a mesma do servidor). */
export const comoKey = keyComparavel;

const MINUSCULAS = new Set(['da', 'de', 'do', 'das', 'dos', 'na', 'no', 'nas', 'nos', 'e', 'a', 'o', 'em', 'com']);
/** Claquete que veio do nome do arquivo está toda em maiúsculas: o nome da atração sai em caixa de título. */
const caixaDeTitulo = (s: string) =>
  s === s.toUpperCase()
    ? s.toLowerCase().replace(/\p{L}+/gu, (p, i: number) => (i > 0 && MINUSCULAS.has(p) ? p : p[0].toUpperCase() + p.slice(1)))
    : s;

/** "Festa na Praça 19/11 Rede" → "Festa na Praça": o que vem antes da data. */
export const atracaoDaClaquete = (claquete: string) =>
  caixaDeTitulo(
    semPracaNoFim(semPracaNoComeco(claquete.trimStart()).split(/\s*\(|\s+\d{1,2}\s*\/\s*\d{1,2}|\s+\d{1,2}[_ ]\d{1,2}\b/)[0]).trim(),
  );

/** A atração sugerida pela claquete (#266), para ligar com um clique no card: a que tem o nome da claquete (o que vem
    antes da data) ou, sem ela, a mais longa que começa a claquete (palavra inteira), sem caixa nem acento; '' sem
    nenhuma parecida. */
export function atracaoSugerida(claquete: string, atracoes: readonly string[]): string {
  const chave = (s: string) => semAcento(s).toLowerCase().replace(/\s+/g, ' ').trim();
  const nome = chave(atracaoDaClaquete(claquete));
  if (!nome) return '';
  const igual = atracoes.find((a) => chave(a) === nome);
  if (igual) return igual;
  const comeco = atracoes.filter((a) => chave(a) && `${nome} `.startsWith(`${chave(a)} `));
  return comeco.sort((x, y) => chave(y).length - chave(x).length)[0] ?? '';
}

/** A atração nova que o "+ Nova atração" do balão manda para os cadastros: o nome inicial e a key a ligar. */
export interface AtracaoNova {
  nome: string;
  key: string;
}

/** "+ Nova atração" no "Ligar a…": o nome que a atração nova já traz. Com texto na busca, o texto; com a busca
    vazia, a key como aparece na claquete (uma claquete que dá a mesma key, com acento) ou em caixa de título, com
    os acentos que dá para pôr (a grafia das claquetes e das atrações cadastradas, ou o dicionário: acentuar). */
export function nomeDaAtracaoNova(busca: string, key: string, claquetes: string[] = [], cadastradas: string[] = []) {
  if (busca.trim()) return busca.trim();
  const k = comoKey(key);
  const daClaquete = claquetes.map(atracaoDaClaquete).find((n) => n && comoKey(n) === k);
  return acentuar(daClaquete ?? caixaDeTitulo(k), [...claquetes, ...cadastradas]);
}

/** Sem cadastro: a linha que a folha de rascunho cobre, a da primeira key da lista que está no rascunho (-1: nenhuma,
    e a folha entra no alto da lista). */
export function linhaDoRascunho(keysDaLista: string[], keysDoRascunho: string[]) {
  const doRascunho = new Set(keysDoRascunho.map(comoKey));
  return keysDaLista.findIndex((k) => doRascunho.has(comoKey(k)));
}

/** Prévia do caminho: as fórmulas do Teable com os campos trocados pelo que está digitado. */
export function previaDoCaminho(formula: string, valores: Record<string, string>) {
  if (!formula) return '';
  return formula
    .split('&')
    .map((p) => p.trim())
    .map((p) => {
      const aspas = /^"(.*)"$/s.exec(p);
      if (aspas) return aspas[1].replace(/\\\\/g, '\\');
      const campo = /^\{(.+)\}$/.exec(p);
      if (campo) return valores[campo[1]] || '…';
      return '…';
    })
    .join('');
}

/** O que o "Cadastrar «nome»" manda gravar (#351): se é outra que a parecida, as keys e a categoria do miniformulário. */
export interface OpcoesDoCadastro {
  outra: boolean;
  keys?: string[];
  categoria?: string;
}

/**
 * As atrações que a claquete sugere no "ligar uma atração" (#351), na ordem: a leitura da claquete que o app já faz (a
 * key no começo, as do conflito de key, a do nome antes da data), as achadas só dentro do complemento (#448: sem nada
 * na cabeça, elas vêm primeiro) e as que têm uma key escrita na claquete.
 */
function sugeridasDaClaquete(claquete: string, atracoes: readonly string[]): string[] {
  if (!claquete.trim()) return [];
  const lidas = [acharPrograma(claquete)?.nome ?? '', ...atracoesDaKeyEmConflito(claquete), atracaoSugerida(claquete, atracoes), ...atracoesSugeridasPorDentro(claquete)].filter(Boolean);
  return sugeridasPelaClaquete(claquete, atracoes, keysDaAtracao, lidas);
}

/** #351: as keys das atrações vêm do vocabulário da casa, que nem toda tela carrega (as Produções não): quem busca
    pelas keys o carrega na primeira vez e se desenha de novo quando ele chega. */
function useVocabularioCarregado(precisa: boolean) {
  const [, setChegou] = useState(0);
  useEffect(() => {
    if (!precisa || quantasAtracoes() || !temCadastros()) return;
    let vivo = true;
    void atualizarVocabulario().then(() => vivo && setChegou((n) => n + 1));
    return () => {
      vivo = false;
    };
  }, [precisa]);
}

/** Uma opção da lista do `MenuLigar`. */
export interface OpcaoDoMenuLigar {
  chave: string;
  conteudo: ReactNode;
  className?: string;
  dica?: string;
  /** o dia que passou no calendário da claquete: não se marca */
  desligada?: boolean;
}

/**
 * A caixa e a lista do `MenuLigar`, sem o campo: a marcada (as setas ficam com quem tem o campo), o mouse que marca, o
 * clique que escolhe sem tirar o foco do campo. `antes` vem em cima da lista (a busca e o "+ Nova"; o mês do
 * calendário), `fimDaLista` são as opções que não são da lista (o "Cadastrar «nome»", o "Nenhuma") e `pe`, o que fica
 * embaixo dela. O `MenuLigar` é ela com a busca; a lista da claquete no título (#460) é ela com o título no lugar da busca.
 */
export function ListaDoMenuLigar({ opcoes, marcada, marcar, escolher, rotulo, antes, fimDaLista, pe, oculta = false, refDaLista, ref, className = '', ...caixa }: { opcoes: readonly OpcaoDoMenuLigar[]; marcada: number; marcar: (k: number) => void; escolher: (k: number) => void; rotulo: string; antes?: ReactNode; fimDaLista?: ReactNode; pe?: ReactNode; oculta?: boolean; refDaLista?: Ref<HTMLUListElement>; ref?: Ref<HTMLDivElement> } & HTMLAttributes<HTMLDivElement>) {
  return (
    <div {...caixa} ref={ref} className={`escolha-nome-menu menu-ligar${className ? ` ${className}` : ''}`}>
      {antes}
      <ul role="listbox" aria-label={rotulo} ref={refDaLista} hidden={oculta}>
        {opcoes.map((o, k) => (
          <li key={o.chave} role="option" aria-selected={k === marcada} aria-disabled={o.desligada || undefined} title={o.dica} className={`${k === marcada ? 'marcado' : ''}${o.className ? ` ${o.className}` : ''}`.trim() || undefined} onMouseEnter={() => !o.desligada && marcar(k)} onMouseDown={(e) => e.preventDefault()} onClick={() => escolher(k)}>
            {o.conteudo}
          </li>
        ))}
        {fimDaLista}
      </ul>
      {pe}
    </div>
  );
}

/**
 * A busca para ligar um nome de uma lista (a atração do cadastro; #178, a campanha do card aberto): o campo, o "+ Nova"
 * preso embaixo dele e a lista filtrada sem caixa e acento, pelas setas e pelo Enter. A rolagem da lista acompanha só
 * o teclado (#351): passar o mouse marca a opção, mas não rola.
 * @param dica o que o campo pede (padrão: "Buscar atração"); rotuloDaNova, o botão de criar (padrão: "+ Nova atração")
 * @param keysDe #351: as keys de cada nome; a busca acha também por elas
 * @param cadastrar #281: sem o nome na lista, a última opção é "Cadastrar «nome»" (a busca como foi escrita; a de grafia
 *   parecida vem antes, e cadastrar mesmo assim vai com `outra`). #351: ela abre o miniformulário (o nome, as keys e a
 *   categoria sugeridas), e "Cadastrar e ligar" grava; enquanto grava, "Cadastrando…".
 * @param claquete #351: a claquete de quem liga: com `keysDe`, as atrações que ela sugere vêm no topo da lista, com a marca
 *   "sugerida", e as keys do miniformulário saem dela; keyDoCadastro, a key já escrita (o "Ligar a…" da fila)
 * @param pe o que vem embaixo da lista, dentro da caixa (o "Desligar a atração")
 */
export function MenuLigar({ atracoes, ligar, nova, cadastrar, fechar, dentro = false, dica = 'Buscar atração', rotuloDaNova = '+ Nova atração', pedirONome, pe, keysDe, claquete = '', keyDoCadastro = '' }: { atracoes: string[]; ligar: (nome: string) => void; nova?: (busca: string) => void; cadastrar?: (nome: string, opcoes: OpcoesDoCadastro) => Promise<unknown>; fechar: () => void; dentro?: boolean; dica?: string; rotuloDaNova?: string; /** #350: com a busca vazia, o "+ Nova" pede o nome no próprio campo (o texto dele, "Nome da nova campanha") */ pedirONome?: string; pe?: ReactNode; keysDe?: (nome: string) => readonly string[]; claquete?: string; keyDoCadastro?: string }) {
  const [busca, setBusca] = useState('');
  // #350: o campo pedindo o nome da nova (o "+ Nova" com a busca vazia): sem a lista, o Enter cria, o Esc volta à busca
  const [nomeando, setNomeando] = useState(false);
  const [marcado, setMarcado] = useState(0);
  useVocabularioCarregado(!!keysDe);
  // #351: o miniformulário do "Cadastrar «nome»" aberto no lugar da lista
  const [cadastro, setCadastro] = useState<{ nome: string; outra: boolean; categoria: string } | null>(null);
  const caixa = useRef<HTMLDivElement>(null);
  const campo = useRef<HTMLInputElement>(null);
  // #351: a lista rola só quando a marcada mudou pelas setas
  const peloTeclado = useRef(false);
  const naBusca = (a: string) => atracaoNaBusca(busca, a, keysDe?.(a) ?? []);
  const achadas = atracoes.filter(naBusca);
  const doTopo = keysDe ? sugeridasDaClaquete(claquete, atracoes).filter(naBusca) : [];
  const ordenadas = doTopo.length ? [...doTopo, ...achadas.filter((a) => !doTopo.includes(a))] : achadas;
  // #281: o nome que não está na lista se cadastra dali; a de grafia parecida aparece primeiro
  const oferta = cadastrar ? cadastroDaBusca(busca, atracoes) : null;
  const lista = oferta?.parecida && !ordenadas.includes(oferta.parecida) ? [oferta.parecida, ...ordenadas] : ordenadas;
  // -1 é o "+ Nova atração", preso embaixo da busca; sem nenhuma achada, ele já vem marcado. O "Cadastrar «nome»" é o
  // depois da última da lista
  const NOVA = -1;
  const CADASTRAR = lista.length;
  useEffect(() => {
    if (dentro) return; // dentro de um balão, quem fecha com o clique fora é o balão
    const fora = (e: MouseEvent) => {
      if (caixa.current?.contains(e.target as Node)) return;
      // o balão aberto de dentro do menu (a Categoria do cadastro) vem depois, no corpo da página: escolher nele não fecha
      const balao = e.target instanceof Element ? e.target.closest('.cfg-escolher') : null;
      if (balao && caixa.current && caixa.current.compareDocumentPosition(balao) & Node.DOCUMENT_POSITION_FOLLOWING) return;
      /* #459: no `SeletorFlutuante`, o toque no botão que o abriu (o do lado dele, com o `aria-expanded`) não conta como
         fora: o clique nesse botão é que fecha. Senão, o mousedown fechava e o clique abria de novo */
      const gatilho = e.target instanceof Element ? e.target.closest('[aria-expanded]') : null;
      if (gatilho && caixa.current?.closest('.seletor-atracao')?.parentElement?.contains(gatilho)) return;
      fechar();
    };
    document.addEventListener('mousedown', fora);
    return () => document.removeEventListener('mousedown', fora);
  }, [fechar, dentro]);
  // do balão é também o pé dele e o botão que o abriu
  const doBalao = (alvo: Element) => {
    const balao = caixa.current?.closest('.seletor-atracao') ?? caixa.current;
    return !!balao && (balao.contains(alvo) || (alvo.matches('[aria-expanded]') && !!balao.parentElement?.contains(alvo)));
  };
  useFecharNoTab(!dentro, doBalao, fechar);
  // o foco no campo sem rolar a página: quem abre a lista arruma o lugar dela antes (#281)
  useEffect(() => {
    if (!cadastro) campo.current?.focus({ preventScroll: true });
  }, [cadastro]);
  const ul = useRef<HTMLUListElement>(null);
  useEffect(() => {
    setMarcado(lista.length ? 0 : oferta ? CADASTRAR : nova ? NOVA : 0);
    if (ul.current) ul.current.scrollTop = 0;
  }, [busca]); // eslint-disable-line react-hooks/exhaustive-deps
  // a marcada pelas setas à vista rolando só a lista (o scrollIntoView rolaria também o card e a página atrás, #281);
  // a marcada pelo mouse já está à vista: rolar ali faria a lista andar sob o mouse (#351)
  useEffect(() => {
    if (!peloTeclado.current) return;
    peloTeclado.current = false;
    const l = ul.current;
    const m = l?.querySelector<HTMLElement>('.marcado');
    if (!l || !m) return;
    if (m.offsetTop < l.scrollTop) l.scrollTop = m.offsetTop;
    else if (m.offsetTop + m.offsetHeight > l.scrollTop + l.clientHeight) l.scrollTop = m.offsetTop + m.offsetHeight - l.clientHeight;
  }, [marcado]);
  const abrirOCadastro = () => {
    if (!oferta || !cadastrar) return;
    // #351: a categoria que as parecidas sugerem (as da claquete e as que a busca acha)
    const parecidas = [...doTopo, ...(oferta.parecida ? [oferta.parecida] : []), ...achadas];
    setCadastro({ nome: oferta.nome, outra: !!oferta.parecida, categoria: categoriaSugerida(parecidas, categoriaDaAtracao)?.valor ?? '' });
  };
  /** O "+ Nova": com o nome (a busca), cria; com a busca vazia e `pedirONome`, o campo passa a pedir o nome. */
  const fazerANova = () => {
    if (!nova) return;
    if (busca.trim() || !pedirONome) return nova(busca);
    setNomeando(true);
    setMarcado(NOVA);
    campo.current?.focus({ preventScroll: true });
  };
  const escolher = (k: number) => (nomeando ? fazerANova() : k >= 0 && k < lista.length ? ligar(lista[k]) : k === CADASTRAR && oferta ? abrirOCadastro() : fazerANova());
  const ultima = lista.length - (oferta ? 0 : 1);
  if (cadastro && cadastrar)
    return (
      <div className="escolha-nome-menu menu-ligar" ref={caixa}>
        <CadastroRapido
          inicio={cadastro}
          claquete={claquete}
          keyDoCadastro={keyDoCadastro}
          cadastrar={cadastrar}
          voltar={() => setCadastro(null)}
          fechar={fechar}
        />
      </div>
    );
  const mover = (m: number) => {
    peloTeclado.current = true;
    setMarcado(m);
  };
  return (
    <ListaDoMenuLigar
      ref={caixa}
      refDaLista={ul}
      rotulo={dica}
      oculta={nomeando}
      opcoes={lista.map((a) => ({
        chave: a,
        conteudo: (
          <>
            <span className="nome-da-opcao">{a}</span>
            {doTopo.includes(a) && (
              <span className="marca-da-opcao" aria-hidden="true" title="Sugerida pela claquete">
                sugerida
              </span>
            )}
          </>
        ),
      }))}
      marcada={marcado}
      marcar={setMarcado}
      escolher={escolher}
      antes={
        <>
          <input
            ref={campo}
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder={nomeando ? pedirONome : dica}
            aria-label={nomeando ? pedirONome : dica}
            onKeyDown={(e) => {
              if (e.key === 'Escape' && nomeando) (e.preventDefault(), e.stopPropagation(), setNomeando(false), setBusca(''));
              else if (e.key === 'Escape') fechar();
              // a tecla presa não repete: um Enter, uma escolha (senão liga a primeira nas Produções seguintes)
              else if (e.key === 'Enter' && e.repeat) e.preventDefault();
              else if (nomeando) {
                if (e.key === 'Enter') (e.preventDefault(), fazerANova());
              }
              else if (e.key === 'ArrowDown') (e.preventDefault(), mover(Math.min(ultima, marcado + 1)));
              else if (e.key === 'ArrowUp') (e.preventDefault(), mover(Math.max(nova ? NOVA : 0, marcado - 1)));
              else if (e.key === 'Enter') (e.preventDefault(), escolher(marcado));
            }}
          />
          {nova && (
            <button type="button" className={`nova-ligar ${marcado === NOVA || nomeando ? 'marcado' : ''}`} disabled={nomeando && !busca.trim()} onMouseEnter={() => setMarcado(NOVA)} onMouseDown={(e) => e.preventDefault()} onClick={fazerANova}>
              {nomeando && busca.trim() ? `Criar «${busca.trim()}»` : rotuloDaNova}
            </button>
          )}
        </>
      }
      fimDaLista={
        <>
          {oferta && (
            <li
              role="option"
              aria-selected={marcado === CADASTRAR}
              className={`cadastrar-ligar${marcado === CADASTRAR ? ' marcado' : ''}`}
              onMouseEnter={() => setMarcado(CADASTRAR)}
              onMouseDown={(e) => e.preventDefault()}
              onClick={abrirOCadastro}
            >
              <Icone nome="mais" tam={14} traco={2.2} />
              <span>{`Cadastrar «${oferta.nome}»`}</span>
            </li>
          )}
          {!lista.length && !oferta && busca.trim() && <li className="vazio-ligar">Nenhuma com “{busca}”</li>}
        </>
      }
      pe={pe}
    />
  );
}

/** A escolha da categoria: as opções do campo do Teable e, com uma marcada, "Sem categoria", que a tira. A da ficha
    da atração, da atração nova e do miniformulário do cadastro (#351). */
export function EscolhaDaCategoria({ categorias, valor, mudar, desligado = false }: { categorias: string[]; valor: string; mudar: (c: string) => void; desligado?: boolean }) {
  const opcoes = [...categorias.map((c) => ({ id: c, nome: c, icone: 'etiqueta' as const })), ...(valor ? [{ id: '', nome: 'Sem categoria', icone: 'fechar' as const }] : [])];
  return <EscolhaNoBalao rotulo="Categoria" valor={valor} opcoes={opcoes} escolher={(c) => c !== valor && mudar(c)} disabled={desligado} alvoDeToque />;
}

/**
 * O miniformulário do "Cadastrar «nome»" (#351), no lugar da lista do seletor: o nome (o da busca), as keys sugeridas
 * pela claquete (a key da atração na claquete, sem a data, a versão, a letra e a praça: a leitura do servidor, a mesma
 * do "Ligar a…" da fila), que se tiram e com o "+ key", e a categoria que as parecidas sugerem. "Cadastrar e ligar"
 * grava pela mesma rota da Configuração › Atrações (as mesmas regras) e liga; "Voltar" volta à lista.
 */
function CadastroRapido({ inicio, claquete, keyDoCadastro, cadastrar, voltar, fechar }: { inicio: { nome: string; outra: boolean; categoria: string }; claquete: string; keyDoCadastro: string; cadastrar: (nome: string, opcoes: OpcoesDoCadastro) => Promise<unknown>; voltar: () => void; fechar: () => void }) {
  const [nome, setNome] = useState(inicio.nome);
  const [keys, setKeys] = useState<string[] | null>(() => (keyDoCadastro.trim() ? [comoKey(keyDoCadastro)] : claquete.trim() && temCadastros() ? null : [comoKey(inicio.nome)].filter(Boolean)));
  const [categoria, setCategoria] = useState(inicio.categoria);
  const [categorias, setCategorias] = useState<string[]>(inicio.categoria ? [inicio.categoria] : []);
  const [indo, setIndo] = useState(false);
  const campoDoNome = useRef<HTMLInputElement>(null);
  useEffect(() => campoDoNome.current?.focus({ preventScroll: true }), []);
  useEffect(() => {
    let vivo = true;
    const doNome = [comoKey(inicio.nome)].filter(Boolean);
    const cadastros = temCadastros() ? lerCadastros().catch(() => null) : Promise.resolve(null);
    void cadastros.then((d) => vivo && d?.categorias.length && setCategorias(d.categorias));
    if (keys === null)
      Promise.all([sugerirLigacao(claquete), cadastros]).then(
        ([r, d]) => {
          // a key da claquete que já é de uma atração não serve para a nova (a key é de uma atração só): vai a do nome
          const k = comoKey(r.key);
          const usada = !!d?.atracoes.some((a) => a.keys.some((x) => comoKey(x.key) === k));
          if (vivo) setKeys(k && !usada ? [k] : doNome);
        },
        () => vivo && setKeys(doNome),
      );
    return () => {
      vivo = false;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const pronto = !!nome.trim() && !!keys?.length && !indo;
  const salvar = () => {
    if (!pronto) return;
    setIndo(true);
    cadastrar(nome.replace(/\s+/g, ' ').trim(), { outra: inicio.outra && nome.trim() === inicio.nome, keys: keys!, categoria }).then(
      () => setIndo(false),
      () => setIndo(false),
    );
  };
  return (
    // o Esc do balão da categoria chega aqui pelo portal do React: é só dele
    <div className="cadastro-rapido" role="group" aria-label="Cadastrar atração" onKeyDown={(e) => e.key === 'Escape' && e.currentTarget.contains(e.target as Node) && !(e.target as HTMLElement).classList.contains('editando') && (e.stopPropagation(), fechar())}>
      <label className="campo-cad">
        <span>Nome</span>
        <input ref={campoDoNome} className="entrada-cad" value={nome} aria-label="Nome da atração" onChange={(e) => setNome(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), salvar())} />
      </label>
      <div className="campo-cad">
        <span>Keys</span>
        <div className="keys" role="group" aria-label="Keys">
          {keys === null ? (
            <span className="cadastro-rapido-lendo">lendo a claquete…</span>
          ) : (
            keys.map((k) => <ChipKey key={k} k={{ id: k, key: k }} recem={false} remover={() => setKeys(keys.filter((x) => x !== k))} />)
          )}
          {keys !== null && (
            <NovaKey
              salvar={async (k) => {
                if (!keys.includes(k)) setKeys([...keys, k]);
                return true;
              }}
            />
          )}
        </div>
      </div>
      {categorias.length > 0 && (
        <div className="campo-cad">
          <span>Categoria</span>
          <EscolhaDaCategoria categorias={categorias} valor={categoria} mudar={setCategoria} />
        </div>
      )}
      <div className="cadastro-rapido-acoes">
        <button type="button" className="botao" onClick={voltar}>
          Voltar
        </button>
        <button type="button" className="botao primario" disabled={!pronto} onClick={salvar}>
          {indo ? 'Cadastrando…' : 'Cadastrar e ligar'}
        </button>
      </div>
    </div>
  );
}

/** Quanto tempo a lista do seletor leva para sumir ao fechar. */
const SAIDA_DO_SELETOR_MS = 140;

/**
 * O seletor de atração (#281), o mesmo em todo lugar que liga uma atração (o card aberto, na ficha e no convite dos
 * caminhos; o Pedido avulso): o `MenuLigar` flutuando por cima, preso embaixo do botão que abriu, sem mover nada da
 * página. Abre e fecha animado; não passa da janela nem do card aberto (desliza de lado para caber e, sem lugar
 * embaixo, abre para cima). Com `cadastrar`, o "Cadastrar «nome»"; com `desligar`, o "Desligar a atração" no pé.
 */
export function SeletorDeAtracao({ aberto, atracoes, ligar, cadastrar, desligar, fechar, claquete = '', tituloNoPe }: { aberto: boolean; atracoes: string[]; ligar: (nome: string) => void; cadastrar?: (nome: string, opcoes: OpcoesDoCadastro) => Promise<unknown>; desligar?: () => void; fechar: () => void; claquete?: string; /** o `tituloNoPe` do `SeletorFlutuante` */ tituloNoPe?: string }) {
  return (
    <SeletorFlutuante aberto={aberto} tituloNoPe={tituloNoPe}>
      <MenuLigar
        atracoes={atracoes}
        ligar={ligar}
        cadastrar={cadastrar}
        fechar={fechar}
        keysDe={keysDaAtracao}
        claquete={claquete}
        pe={
          desligar && (
            <button type="button" className="pa-desligar" onMouseDown={(e) => e.preventDefault()} onClick={desligar}>
              Desligar a atração
            </button>
          )
        }
      />
    </SeletorFlutuante>
  );
}

/**
 * O balão flutuante dos seletores do card aberto (#281; #350: também o das campanhas): o que vai dentro (o `MenuLigar`)
 * por cima de tudo, preso embaixo do botão que abriu, sem mover nada da página. Abre e fecha animado; não passa da
 * janela nem do card aberto (desliza de lado para caber e, sem lugar embaixo, abre para cima).
 */
/** O pé da tela crescendo (o `--medio`), antes de o item subir para cima da folha. */
const DURACAO_DO_PE = 220;

export function SeletorFlutuante({ aberto, children, className = '', tituloNoPe }: { aberto: boolean; children: ReactNode; className?: string; /** no celular (até 600px), o seletor é a folha que sobe do pé da tela, com este título (de quem é a escolha), e não cobre o item (`--sobe-da-folha`) */ tituloNoPe?: string }) {
  const noPe = !!tituloNoPe && typeof window !== 'undefined' && window.innerWidth <= 600;
  // a saída animada: montado um pouco além do fechar (a mesma presença da busca das Produções)
  const { montado: visivel } = usePresenca(aberto, SAIDA_DO_SELETOR_MS);
  const caixa = useRef<HTMLDivElement>(null);
  useFocoDeQuemAbriu(aberto, { caixa });
  // cada abertura começa da lista vazia (#351: reaberto ainda saindo, o miniformulário de antes não volta)
  const [vez, setVez] = useState(0);
  useEffect(() => {
    if (aberto) setVez((v) => v + 1);
  }, [aberto]);
  /** A folha no pé: a altura dela vai em `--sobe-da-folha`, na raiz (a tela que a usa cresce o pé, e o fim da lista
      continua alcançável), e o item que pediu a escolha sobe para cima dela depois que o pé cresce. */
  const folhaNoPe = (el: HTMLDivElement) => {
    const raiz = document.documentElement;
    raiz.style.setProperty('--sobe-da-folha', `${el.offsetHeight + 12}px`);
    const item = el.parentElement?.closest<HTMLElement>('[data-linha]') ?? el.parentElement;
    const rapido = semMovimento();
    const t = setTimeout(() => item?.scrollIntoView({ block: 'nearest', behavior: rapido ? 'auto' : 'smooth' }), rapido ? 0 : DURACAO_DO_PE);
    return () => {
      clearTimeout(t);
      raiz.style.removeProperty('--sobe-da-folha');
    };
  };
  /** O lugar do seletor: dentro do card e da janela, de lado; sem lugar embaixo, para cima. */
  const arrumar = (el: HTMLDivElement) => {
    if (noPe) return;
    el.style.translate = '';
    el.classList.remove('para-cima');
    // as medidas sem a animação de abrir (a escala e o deslize): o canto de cima à esquerda e o tamanho de verdade
    const canto = el.getBoundingClientRect();
    const botao = el.parentElement?.getBoundingClientRect();
    const top = botao ? botao.bottom + 4 : canto.top;
    const r = { left: canto.left, right: canto.left + el.offsetWidth, top, bottom: top + el.offsetHeight, height: el.offsetHeight };
    const card = el.closest('.card-aberto')?.getBoundingClientRect();
    const rolar = el.closest('.card-aberto-rolar')?.getBoundingClientRect();
    const folga = 8;
    // de lado: dentro do card (e da janela)
    const direita = Math.min(card?.right ?? innerWidth, innerWidth) - folga;
    const esquerda = Math.max(card?.left ?? 0, 0) + folga;
    let dx = r.right > direita ? direita - r.right : 0;
    if (r.left + dx < esquerda) dx = esquerda - r.left;
    if (dx) el.style.translate = `${Math.round(dx)}px 0`;
    // sem lugar embaixo (na parte do card à vista) e com lugar em cima, abre para cima
    const embaixo = Math.min(rolar?.bottom ?? innerHeight, innerHeight) - folga;
    const emCima = Math.max(rolar?.top ?? 0, 0) + folga;
    if (r.bottom > embaixo && botao && botao.top - r.height - 4 >= emCima) el.classList.add('para-cima');
  };
  useLayoutEffect(() => {
    const el = caixa.current;
    if (!aberto || !el) return;
    if (noPe) return folhaNoPe(el);
    arrumar(el);
    // #351: o miniformulário do cadastro tem outra altura: o lugar se arruma de novo quando ele entra ou sai (a busca,
    // que muda a altura da lista enquanto se digita, não mexe no lugar)
    const comFormulario = () => !!el.querySelector('.cadastro-rapido');
    let antes = comFormulario();
    const obs = new ResizeObserver(() => {
      if (comFormulario() === antes) return;
      antes = !antes;
      arrumar(el);
    });
    obs.observe(el);
    return () => obs.disconnect();
  }, [aberto]);
  if (!visivel) return null;
  return (
    // o grupo do balão: o clique nele faz só o que já fazia, nunca marca o item em que ele mora (o `useMarcar`)
    <div className={`seletor-atracao${noPe ? ' no-pe' : ''}${className ? ` ${className}` : ''}${aberto ? '' : ' saindo'}`} role="group" aria-label={tituloNoPe} ref={caixa} inert={!aberto || undefined}>
      {noPe && <p className="seletor-atracao-titulo">{tituloNoPe}</p>}
      <Fragment key={vez}>{children}</Fragment>
    </div>
  );
}

/** "As 142 claquetes dos últimos 90 dias têm atração.", com o número em destaque. */
export function LinhaDoTotal({ total }: { total: number }) {
  const l = linhaDoTotal(total);
  return (
    <>
      {l.antes}
      <b>{l.numero}</b>
      {l.depois}
    </>
  );
}

/** Hoje, curto, como na claquete ("25/11"). */
export const hojeCurto = () => {
  const d = new Date();
  return `${d.getDate()}/${String(d.getMonth() + 1).padStart(2, '0')}`;
};

/** Uma key sem atração (#232): a key e "N roteiros" (um clique abre o card no contexto, com onde ela aparece), as
    claquetes de exemplo, a atração parecida, o "Ligar…" (o mesmo card) e o ignorar. */
export function LinhaSemCadastro({ k, abrir, ligar, ignorar }: { k: KeySemCadastro; abrir: (origem: HTMLElement) => void; ligar: (nome: string) => void; ignorar: () => void }) {
  return (
    <div className="item-cad sem-cad" data-key={k.key}>
      <div className="nome">
        <button type="button" className="key grande abrir-key" title={`Onde ${k.key} aparece, e ligar`} onClick={(e) => abrir(e.currentTarget)}>
          {k.key}
        </button>
        <span className="qtd">{plural(k.roteiros, 'roteiro', 'roteiros')}</span>
      </div>
      <div className="lado-cad">
        {k.sugestao && (
          <button type="button" className="ligar-sug" title={`Pôr a key ${k.key} em ${k.sugestao}`} onClick={() => ligar(k.sugestao)}>
            {k.sugestao}?
          </button>
        )}
        <button type="button" className="botao ligar-key" aria-label={`Ligar ${k.key} a uma atração`} onClick={(e) => abrir(e.currentTarget)}>
          Ligar…
        </button>
      </div>
      <div className="exemplos">{exemplosDaKey(k).map((e) => <span key={e}>{e}</span>)}</div>
      <button type="button" className="ignorar-key" title="Ignorar: não é atração" aria-label={`Ignorar ${k.key}`} onClick={ignorar}>
        <Icone nome="fechar" tam={11} traco={2.4} />
      </button>
    </div>
  );
}

/**
 * A entrada de chips: cada item é um chip com o tirar. O Enter, a vírgula e sair do campo criam o chip; o Backspace no
 * campo vazio tira o último; colar um texto com vírgulas (ou uma por linha) cria vários. Repetido não entra. O Esc joga
 * fora o que se digitava (não vira chip ao sair do campo).
 * @param comoItem como o texto vira item (padrão: a key, `comoKey`); o que fica vazio não entra
 * @param foco o campo é para onde o foco vai depois de um passo nas Pendências (`data-foco`)
 */
export function Chips({ itens, mudar, rotulo, placeholder, comoItem = comoKey, className = '', foco = false }: { itens: string[]; mudar: (k: string[]) => void; rotulo: string; placeholder: string; comoItem?: (t: string) => string; className?: string; foco?: boolean }) {
  const [texto, setTexto] = useState('');
  const incluir = (partes: string[]) => {
    const novos = [...new Set(partes.map(comoItem).filter(Boolean))].filter((k) => !itens.includes(k));
    if (novos.length) mudar([...itens, ...novos]);
    setTexto('');
  };
  return (
    <div className={`entrada-cad chips ${className}`.trim()} onClick={(e) => (e.currentTarget.querySelector('input') as HTMLInputElement | null)?.focus()}>
      {itens.map((k) => (
        <span key={k} className="key">
          {k}
          <button type="button" aria-label={`Tirar ${k}`} onClick={() => mudar(itens.filter((x) => x !== k))}>
            <Icone nome="lixo" tam={10} traco={2.6} />
          </button>
        </span>
      ))}
      <input
        aria-label={rotulo}
        data-foco={foco || undefined}
        value={texto}
        placeholder={itens.length ? '' : placeholder}
        onChange={(e) => setTexto(e.target.value)}
        onPaste={(e) => {
          const colado = e.clipboardData.getData('text');
          if (!/[,;\n]/.test(colado)) return;
          e.preventDefault();
          incluir(`${texto},${colado}`.split(/[,;\n]+/));
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ',') {
            e.preventDefault();
            incluir([texto]);
          } else if (e.key === 'Backspace' && !texto && itens.length) mudar(itens.slice(0, -1));
          else if (e.key === 'Escape') setTexto('');
        }}
        onBlur={() => incluir([texto])}
      />
    </div>
  );
}

/** "+ key" que vira um campo ali mesmo, na linha. */
export function NovaKey({ salvar }: { salvar: (k: string) => Promise<boolean> }) {
  const [aberta, setAberta] = useState(false);
  const [texto, setTexto] = useState('');
  const [salvando, setSalvando] = useState(false);
  const enviando = useRef(false);
  if (!aberta)
    return (
      <button type="button" className="key nova" onClick={() => setAberta(true)}>
        <Icone nome="mais" tam={11} traco={2.4} /> key
      </button>
    );
  const enviar = async () => {
    if (enviando.current) return;
    const k = comoKey(texto);
    if (!k) return setAberta(false);
    enviando.current = true;
    setSalvando(true);
    if (await salvar(k)) {
      setTexto('');
      setAberta(false);
    }
    setSalvando(false);
    enviando.current = false;
  };
  return (
    <input
      className="key editando"
      autoFocus
      disabled={salvando}
      value={texto}
      aria-label="Key nova"
      placeholder="NOVA KEY"
      onChange={(e) => setTexto(e.target.value.toUpperCase())}
      onKeyDown={(e) => {
        if (e.key === 'Enter') void enviar();
        if (e.key === 'Escape') setAberta(false);
      }}
      onBlur={() => (texto.trim() ? void enviar() : setAberta(false))}
      size={Math.max(8, texto.length + 1)}
    />
  );
}

export function ChipKey({ k, recem, remover }: { k: KeyCadastro; recem: boolean; remover?: () => void }) {
  return (
    <span className={`key ${recem ? 'recem' : ''}`}>
      {k.key}
      {remover && (
        <button type="button" className="tirar-key" aria-label={`Remover a key ${k.key}`} title="Remover a key" onClick={remover}>
          <Icone nome="lixo" tam={10} traco={2.6} />
        </button>
      )}
    </span>
  );
}

/** Lixeira: some na hora e a caixinha preta embaixo oferece desfazer (só administradores). */
export function Remover({ pode, nome, remover }: { pode: boolean; nome: string; remover: () => void }) {
  if (!pode)
    return (
      <span className="lixo-cad travado" title="Só administradores removem">
        <Icone nome="lixo" />
      </span>
    );
  return (
    <button type="button" className="lixo-cad" aria-label={`Remover ${nome}`} title="Remover (o nome continua no Trello, nos cards antigos)" onClick={remover}>
      <Icone nome="lixo" />
    </button>
  );
}

/** Pacote gráfico novo: as artes da atração no acervo deixam de valer (só administradores). */
export function NovoPacote({ nome, avisar, depois }: { nome: string; avisar: (t: string) => void; depois: () => void }) {
  const [conferindo, setConferindo] = useState(false);
  const [indo, setIndo] = useState(false);
  if (conferindo)
    return (
      <span className="remover-conferir">
        Pacote gráfico novo? As artes de {nome} deixam de valer.
        <button type="button" className="botao-texto" onClick={() => setConferindo(false)}>Não</button>
        <button
          type="button"
          className="botao-texto perigo"
          disabled={indo}
          onClick={async () => {
            setIndo(true);
            try {
              const r = await zerarAcervo(nome);
              avisar(r.zeradas ? `${nome}: ${plural(r.zeradas, 'arte deixou', 'artes deixaram')} de valer. As próximas entram como novas.` : `${nome} não tinha artes no acervo.`);
              depois();
            } catch (e) {
              avisar(e instanceof Error ? e.message : 'Não consegui trocar o pacote.');
            }
            setIndo(false);
            setConferindo(false);
          }}
        >
          Trocar
        </button>
      </span>
    );
  return (
    <button type="button" className="botao-texto pacote-cad" title="Pacote gráfico novo: as artes da atração no acervo deixam de valer" onClick={() => setConferindo(true)}>
      novo pacote
    </button>
  );
}

/** O acervo da atração, como aparece na tela (próprio é o padrão). */
export const ACERVOS: { valor: AcervoDaAtracao; rotulo: string; dica: string; icone: NomeIcone }[] = [
  { valor: 'proprio', rotulo: 'próprio', dica: 'As artes prontas são da atração.', icone: 'arte' },
  { valor: 'filme', rotulo: 'do filme', dica: 'Sessão de filme: as artes prontas são do filme do dia.', icone: 'filme' },
  { valor: 'sem', rotulo: 'sem acervo', dica: 'Sem acervo: nenhuma arte fica guardada.', icone: 'semCard' },
];
export const rotuloDoAcervo = (a: AcervoDaAtracao) => ACERVOS.find((x) => x.valor === a)?.rotulo ?? 'próprio';

/** A escolha do acervo: as três opções, uma sempre marcada. */
export function EscolhaDoAcervo({ valor, mudar, desligado = false }: { valor: AcervoDaAtracao; mudar: (a: AcervoDaAtracao) => void; desligado?: boolean }) {
  const opcoes = ACERVOS.map((a) => ({ id: a.valor, nome: a.rotulo, dica: a.dica, icone: <Icone nome={a.icone} tam={14} traco={2} /> }));
  return <SeletorComIcones rotulo="Acervo" dado="acervo" opcoes={opcoes} escolhida={valor} escolher={mudar} desligado={desligado} enterAplica />;
}

/** O acervo de uma atração da lista: a marca (do filme, sem acervo; o próprio só aparece ao passar o mouse), que abre
    as três opções para trocar. */
export function AcervoNaLista({ atracao, trocar }: { atracao: AtracaoCadastro; trocar: (a: AcervoDaAtracao) => Promise<void> }) {
  const [aberto, setAberto] = useState(false);
  const [indo, setIndo] = useState(false);
  if (aberto)
    return (
      <span className="acervo-trocar" onKeyDown={(e) => e.key === 'Escape' && setAberto(false)}>
        <EscolhaDoAcervo
          valor={atracao.acervo}
          desligado={indo}
          mudar={async (a) => {
            if (a !== atracao.acervo) {
              setIndo(true);
              await trocar(a);
              setIndo(false);
            }
            setAberto(false);
          }}
        />
      </span>
    );
  return (
    <button type="button" className={`acervo-cad ${atracao.acervo}`} onClick={() => setAberto(true)}>
      {atracao.acervo === 'proprio' ? 'acervo próprio' : rotuloDoAcervo(atracao.acervo)}
    </button>
  );
}
