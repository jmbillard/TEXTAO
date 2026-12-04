import catalogo from '../../docs/componentes.md?raw';
import { Fragment, useEffect, useLayoutEffect, useMemo, useState, type ReactNode } from 'react';
import { ESTILOS_VISUAIS, type EstiloVisual } from '../modelo/estiloVisual';
import { hashDaVitrine, lerCatalogo, type EntradaDoCatalogo } from '../modelo/vitrine';
import { semAcento } from '../modelo/vocabularios';
import { BuscaDaTela, useBuscaDaTela } from './BuscaDaTela';
import { SeletorComIcones, type OpcaoDoSeletor } from './IconeDoSeletor';
import { Icone, type NomeIcone } from './icones';
import { NadaNaBusca } from './pecas';
import { GRUPOS, VITRINE, type IdDoGrupo, type NaVitrine } from './vitrine/pecasDaVitrine';
import './vitrine/vitrine.css';

/* A Vitrine (#445): a tela escondida (só o administrador e o desenvolvimento) com cada peça do catálogo
   `docs/componentes.md`, na peça de verdade e com dados fictícios, nas variações lado a lado. O texto de cada peça (onde
   mora, o que é, quando usar) é lido do próprio catálogo, para os dois não se desencontrarem; o que cada peça mostra
   está em `vitrine/pecasDaVitrine.tsx`. O claro e o escuro e os cinco estilos trocam aqui mesmo (só enquanto a Vitrine
   está aberta: ao sair, volta o da pessoa), e a lupa do topo acha a peça. Cada peça tem o seu endereço
   (`#/vitrine/<peça>`), que o catálogo aponta. */

type Tema = 'claro' | 'escuro';
const OPCOES_DO_TEMA: OpcaoDoSeletor<Tema>[] = [
  { id: 'claro', nome: 'Claro', icone: <Icone nome="sol" tam={16} /> },
  { id: 'escuro', nome: 'Escuro', icone: <Icone nome="lua" tam={16} /> },
];
const ICONES_DO_ESTILO: Record<EstiloVisual, NomeIcone> = { classico: 'pena', gradientes: 'brilho', careta: 'quadrado', retro: 'controle', cyber: 'chip' };
const OPCOES_DO_ESTILO: OpcaoDoSeletor<EstiloVisual>[] = ESTILOS_VISUAIS.map((e) => ({ id: e.id, nome: e.nome, icone: <Icone nome={ICONES_DO_ESTILO[e.id]} tam={16} /> }));

/** Uma peça da Vitrine: as entradas do catálogo com o mesmo id (a mesma âncora) e o que ela mostra. */
interface PecaDaTela {
  id: string;
  entradas: EntradaDoCatalogo[];
  mostra: NaVitrine;
}

/** Os fundamentos que não são peças do catálogo: os tokens de `estilos.css` (e de cada estilo, em `estilosVisuais.css`). */
const CORES: { titulo: string; tokens: string[] }[] = [
  { titulo: 'Superfícies', tokens: ['--mesa', '--papel', '--cartao', '--neutro', '--folha', '--segmento-ativo'] },
  { titulo: 'Tinta e réguas', tokens: ['--tinta', '--tinta2', '--tinta3', '--regua', '--regua-forte'] },
  { titulo: 'Destaque', tokens: ['--ultra', '--ultra-suave', '--ultra-tinta', '--realce', '--no-ultra'] },
  { titulo: 'Estados', tokens: ['--ok', '--ok-fundo', '--falta', '--falta-fundo', '--perigo', '--producao', '--edicao'] },
  { titulo: 'Os outros', tokens: ['--trello', '--trello-fundo', '--ia', '--locutor', '--sonoplastia', '--claquete-falta'] },
];
const LETRAS = [
  { token: '--serifa', uso: 'os títulos' },
  { token: '--sans', uso: 'o texto de todo dia' },
  { token: '--mono', uso: 'a claquete e o caminho' },
];
const RAIOS = [
  { px: 4, uso: 'a marca pequena' },
  { px: 6, uso: 'a etiqueta e o campo pequeno' },
  { px: 8, uso: 'o botão e o campo' },
  { px: 10, uso: 'o cartão pequeno e o menu' },
  { px: 12, uso: 'o card' },
  { px: 14, uso: 'o bloco e o painel' },
  { px: 999, uso: 'a pílula' },
];
const SOMBRAS = [
  { token: '--sombra-folha', uso: 'a folha, o cartão que sobe no hover, o pôster' },
  { token: '--sombra-menu', uso: 'o que flutua: menus, balões' },
  { token: '--sombra-leve', uso: 'o que se ergue um pouco: a opção escolhida, a bolinha do interruptor' },
  { token: '--sombra-colada', uso: 'o card nas colunas das Produções' },
  { token: '--sombra-fenda', uso: 'o degradê sob o topo preso das colunas' },
];
const FUNDAMENTOS = [
  { id: 'cores', nome: 'Cores', busca: 'cores tokens tinta mesa papel ultra' },
  { id: 'letras', nome: 'Letras', busca: 'letras tipografia fonte serifa mono' },
  { id: 'raios', nome: 'Raios', busca: 'raios cantos arredondado' },
  { id: 'sombras', nome: 'Sombras', busca: 'sombras tokens' },
];

/** O texto do catálogo na tela: o negrito em `strong`, o código em `code`; o link vira só o texto. */
function TextoDoCatalogo({ texto }: { texto: string }) {
  const comCodigo = (t: string) => t.split(/(`[^`]+`)/).map((p, i) => (p.length > 1 && p.startsWith('`') && p.endsWith('`') ? <code key={i}>{p.slice(1, -1)}</code> : p));
  return (
    <>
      {texto
        .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
        .split(/(\*\*[^*]+\*\*)/)
        .map((q, i) => (q.length > 4 && q.startsWith('**') && q.endsWith('**') ? <strong key={i}>{comCodigo(q.slice(2, -2))}</strong> : <Fragment key={i}>{comCodigo(q)}</Fragment>))}
    </>
  );
}

/** O tema que vale agora na raiz (o escolhido no perfil ou o do sistema). */
function temaDaRaiz(): Tema {
  const t = document.documentElement.getAttribute('data-theme');
  if (t === 'dark') return 'escuro';
  if (t === 'light') return 'claro';
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'escuro' : 'claro';
}

/** O claro/escuro e o estilo da Vitrine: põe na raiz enquanto ela está aberta e devolve o da pessoa ao sair. */
function usePeleDaVitrine() {
  const [tema, setTema] = useState<Tema>(temaDaRaiz);
  const [estilo, setEstilo] = useState<EstiloVisual>(() => (document.documentElement.getAttribute('data-estilo') as EstiloVisual | null) ?? 'classico');
  useLayoutEffect(() => {
    const raiz = document.documentElement;
    const antes = { tema: raiz.getAttribute('data-theme'), estilo: raiz.getAttribute('data-estilo') };
    return () => {
      for (const [atributo, valor] of [['data-theme', antes.tema], ['data-estilo', antes.estilo]] as const) {
        if (valor === null) raiz.removeAttribute(atributo);
        else raiz.setAttribute(atributo, valor);
      }
    };
  }, []);
  useLayoutEffect(() => {
    document.documentElement.setAttribute('data-theme', tema === 'escuro' ? 'dark' : 'light');
  }, [tema]);
  useLayoutEffect(() => {
    const raiz = document.documentElement;
    if (estilo === 'classico') raiz.removeAttribute('data-estilo');
    else raiz.setAttribute('data-estilo', estilo);
  }, [estilo]);
  return { tema, setTema, estilo, setEstilo };
}

const bate = (termo: string, ...textos: string[]) => {
  const t = semAcento(termo.trim().toLowerCase());
  return !t || textos.some((x) => semAcento(x.toLowerCase()).includes(t));
};

export function Vitrine({ topo, peca }: { topo: ReactNode; peca?: string }) {
  const [busca, setBusca] = useBuscaDaTela();
  const pele = usePeleDaVitrine();
  const pecas = useMemo<PecaDaTela[]>(() => {
    const porId = new Map<string, EntradaDoCatalogo[]>();
    for (const e of lerCatalogo(catalogo)) porId.set(e.id, [...(porId.get(e.id) ?? []), e]);
    // na ordem da Vitrine (dentro do grupo, a peça de todo dia antes da rara), não na do catálogo
    return Object.entries(VITRINE).flatMap(([id, mostra]) => (porId.has(id) ? [{ id, entradas: porId.get(id)!, mostra }] : []));
  }, []);
  const contas = useMemo(() => ({ com: pecas.filter((p) => 'variacoes' in p.mostra).length, dentro: pecas.filter((p) => 'dentro' in p.mostra).length, sem: pecas.filter((p) => 'sem' in p.mostra).length }), [pecas]);
  const grupoDe = (id: IdDoGrupo) => GRUPOS.find((g) => g.id === id)?.nome ?? '';
  const achadas = pecas.filter((p) => bate(busca, ...p.entradas.flatMap((e) => [...e.nomes, e.ondeMora, e.oQueE]), grupoDe(p.mostra.grupo)));
  const fundamentos = FUNDAMENTOS.filter((f) => bate(busca, f.nome, f.busca, 'fundamentos'));

  // a peça do endereço: rola até ela e acende o fundo por um instante
  useEffect(() => {
    if (!peca) return;
    const el = document.getElementById(`peca-${peca}`);
    if (!el) return;
    el.scrollIntoView({ block: 'start', behavior: 'auto' });
    el.setAttribute('data-acesa', '');
    const t = setTimeout(() => el.removeAttribute('data-acesa'), 1600);
    return () => clearTimeout(t);
  }, [peca]);

  return (
    <div className="pagina vitrine">
      {topo}
      <BuscaDaTela valor={busca} mudar={setBusca} ativa dica="Buscar a peça, o arquivo ou o uso" rotulo="Buscar na Vitrine" />
      <div className="vitrine-mesa">
        <header className="vitrine-cabeca">
          <div className="vitrine-titulo">
            <h1>Vitrine</h1>
            <p className="suave">
              As peças do catálogo (<code>docs/componentes.md</code>), cada uma com o componente de verdade e dados fictícios. {pecas.length} peças: {contas.com} com vitrine, {contas.dentro} dentro de outra e {contas.sem} sem vitrine ainda.
            </p>
          </div>
          <div className="vitrine-pele" role="group" aria-label="A pele da Vitrine">
            <SeletorComIcones rotulo="Tema" dado="tema" opcoes={OPCOES_DO_TEMA} escolhida={pele.tema} escolher={pele.setTema} />
            <SeletorComIcones rotulo="Estilo" dado="estilo" opcoes={OPCOES_DO_ESTILO} escolhida={pele.estilo} escolher={pele.setEstilo} />
          </div>
        </header>
        <div className="vitrine-corpo">
          <nav className="vitrine-indice" aria-label="Os grupos da Vitrine">
            <div className="vitrine-indice-rolar">
              {GRUPOS.map((g) => {
                const n = achadas.filter((p) => p.mostra.grupo === g.id).length + (g.id === 'fundamentos' ? fundamentos.length : 0);
                return (
                  <a key={g.id} href={hashDaVitrine(`grupo-${g.id}`)} className="vitrine-indice-grupo" aria-disabled={!n || undefined}>
                    <span>{g.nome}</span>
                    <small>{n}</small>
                  </a>
                );
              })}
            </div>
          </nav>
          <main className="vitrine-grupos">
            {!achadas.length && !fundamentos.length && <NadaNaBusca termo={busca} onde="na Vitrine" />}
            {GRUPOS.map((g) => {
              const doGrupo = achadas.filter((p) => p.mostra.grupo === g.id);
              const extra = g.id === 'fundamentos' ? fundamentos : [];
              if (!doGrupo.length && !extra.length) return null;
              return (
                <section key={g.id} className="vitrine-grupo" id={`peca-grupo-${g.id}`} aria-labelledby={`vitrine-g-${g.id}`}>
                  <header className="vitrine-grupo-cabeca">
                    <h2 id={`vitrine-g-${g.id}`}>{g.nome}</h2>
                    <p className="suave">{g.sub}</p>
                  </header>
                  {extra.map((f) => (
                    <Fundamento key={f.id} id={f.id} nome={f.nome} tema={`${pele.tema}-${pele.estilo}`} />
                  ))}
                  {doGrupo.map((p) => (
                    <Peca key={p.id} p={p} />
                  ))}
                </section>
              );
            })}
          </main>
        </div>
      </div>
    </div>
  );
}

/** Uma peça: o nome, o arquivo, o que é e quando usar (do catálogo), e as variações, a peça de dentro ou o motivo. */
function Peca({ p }: { p: PecaDaTela }) {
  const [e] = p.entradas;
  const m = p.mostra;
  // o texto do catálogo é longo: três linhas do "o que é"; o resto e o "quando usar", ao pedir
  const [lerTudo, setLerTudo] = useState(false);
  return (
    <article className="vitrine-peca" id={`peca-${p.id}`} aria-labelledby={`vitrine-p-${p.id}`} data-mostra={'variacoes' in m ? 'variacoes' : 'dentro' in m ? 'dentro' : 'sem'}>
      <header className="vitrine-peca-cabeca">
        <h3 id={`vitrine-p-${p.id}`}>
          <a href={hashDaVitrine(p.id)} className="vitrine-ancora-da-peca" title="O endereço desta peça">
            {e.nomes.map((n, i) => (
              <Fragment key={n}>
                {i > 0 && <span className="vitrine-ponto"> · </span>}
                <code>{n}</code>
              </Fragment>
            ))}
          </a>
        </h3>
        <p className="vitrine-arquivo">
          <Icone nome="arquivo" tam={13} /> <TextoDoCatalogo texto={e.ondeMora} />
        </p>
      </header>
      <div className="vitrine-texto" data-aberto={lerTudo || undefined}>
        {p.entradas.map((x) => (
          <Fragment key={x.linha}>
            <p className="vitrine-o-que-e">
              <TextoDoCatalogo texto={x.oQueE} />
            </p>
            {lerTudo && x.quandoUsar && (
              <p className="vitrine-quando">
                <span className="rotulo">Quando usar</span> <TextoDoCatalogo texto={x.quandoUsar} />
              </p>
            )}
          </Fragment>
        ))}
        <button type="button" className="botao-texto vitrine-ler-tudo" aria-expanded={lerTudo} onClick={() => setLerTudo((v) => !v)}>
          {lerTudo ? 'Ler menos' : 'Ler tudo e quando usar'}
        </button>
      </div>
      {m.nota && <p className="vitrine-nota">{m.nota}</p>}
      {'variacoes' in m && (
        <ul className="vitrine-variacoes">
          {m.variacoes.map((v) => (
            <li key={v.nome} className="vitrine-variacao" data-largo={v.largo || undefined}>
              <span className="vitrine-variacao-nome">{v.nome}</span>
              <div className="vitrine-palco" inert={v.inerte || undefined}>
                <v.Peca />
              </div>
            </li>
          ))}
        </ul>
      )}
      {'dentro' in m && (
        <p className="vitrine-sem">
          <span className="vitrine-selo">dentro de outra</span> Aparece na vitrine do{' '}
          <a href={hashDaVitrine(m.dentro)}>
            <code>{m.dentro}</code>
          </a>
          .
        </p>
      )}
      {'sem' in m && (
        <p className="vitrine-sem">
          <span className="vitrine-selo">sem vitrine ainda</span> {m.sem}
        </p>
      )}
    </article>
  );
}

/** Um fundamento (as cores, as letras, os raios, as sombras): os tokens à vista, com o valor do tema de agora. */
function Fundamento({ id, nome, tema }: { id: string; nome: string; tema: string }) {
  // o valor de cada token, lido depois que o tema chega na raiz
  const [valores, setValores] = useState<Record<string, string>>({});
  useEffect(() => {
    const css = getComputedStyle(document.documentElement);
    const todos = [...CORES.flatMap((c) => c.tokens), ...LETRAS.map((l) => l.token), ...SOMBRAS.map((s) => s.token)];
    setValores(Object.fromEntries(todos.map((t) => [t, css.getPropertyValue(t).trim()])));
  }, [tema]);
  return (
    <article className="vitrine-peca vitrine-fundamento" id={`peca-${id}`} aria-labelledby={`vitrine-p-${id}`}>
      <header className="vitrine-peca-cabeca">
        <h3 id={`vitrine-p-${id}`}>{nome}</h3>
        <p className="vitrine-arquivo">
          <Icone nome="arquivo" tam={13} /> <code>estilos.css</code>, <code>estilosVisuais.css</code>
        </p>
      </header>
      {id === 'cores' && (
        <div className="vitrine-cores">
          {CORES.map((c) => (
            <section key={c.titulo}>
              <h4 className="rotulo">{c.titulo}</h4>
              <ul>
                {c.tokens.map((t) => (
                  <li key={t}>
                    <span className="vitrine-amostra" style={{ background: `var(${t})` }} />
                    <code>{t}</code>
                    <small>{valores[t]}</small>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
      {id === 'letras' && (
        <ul className="vitrine-letras">
          {LETRAS.map((l) => (
            <li key={l.token}>
              <span style={{ fontFamily: `var(${l.token})` }}>Show da Noite 05/12</span>
              <code>{l.token}</code>
              <small>{l.uso}</small>
            </li>
          ))}
        </ul>
      )}
      {id === 'raios' && (
        <>
          <p className="vitrine-nota">Os raios não são tokens: estes são os mais usados. No Retrô e no Cyberpunk, nada é redondo.</p>
          <ul className="vitrine-raios">
            {RAIOS.map((r) => (
              <li key={r.px}>
                <span className="vitrine-raio" style={{ borderRadius: r.px }} />
                <code>{r.px === 999 ? '999px' : `${r.px}px`}</code>
                <small>{r.uso}</small>
              </li>
            ))}
          </ul>
        </>
      )}
      {id === 'sombras' && (
        <ul className="vitrine-sombras">
          {SOMBRAS.map((s) => (
            <li key={s.token}>
              <span className="vitrine-sombra" style={s.token === '--sombra-fenda' ? { backgroundImage: `var(${s.token})` } : { boxShadow: `var(${s.token})` }} />
              <code>{s.token}</code>
              <small>{s.uso}</small>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}
