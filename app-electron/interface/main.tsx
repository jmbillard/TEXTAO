/* A interface do app do PROMeiro (o app-electron): o PROMeiro da web inteiro (src/main.tsx), com as peças do protótipo
   do editor de 19/12 por cima da folha de escrita real (prototipos/dock-do-editor). As peças mexem na folha pelos
   controles que ela já tem, como no protótipo; os dados são os do servidor, pelas rotas de sempre.
   A Dock, a barra da seleção, o buscar e substituir, as teclas da folha, o expandir a folha e os atalhos do rodapé só
   mexem na tela. O comentário preso na folha vai para o servidor (o pino na âncora, sem trecho). */
import '../../src/main';
import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { useElemento } from './pagina';
import { DockDoEditor } from './novas/DockDoEditor';
import { BarraDaSelecao } from './novas/BarraDaSelecao';
import { BuscarNaFolha } from './novas/BuscarNaFolha';
import { TeclasDaFolha } from './novas/TeclasDaFolha';
import { ExpandirAFolha } from './novas/ExpandirAFolha';
import { AtalhosDoRodape } from './novas/AtalhosDoRodape';
import { ComentarioNaFolha, type PinoNaFolha } from './novas/ComentarioNaFolha';
import { EtapaDaClaquete, type ClaqueteNova } from './novas/EtapaDaClaquete';
import { DecupagemDoZero, type ArquivoDaLista } from './novas/DecupagemDoZero';
import { salaAberta } from '../../src/ui/roteiroAberto';
import type { DadosDoArquivo } from '../../src/modelo/tipos';
import { carregarVocabulario } from './vocabulario';
import { MarcaDoTopo } from '../../src/ui/pecas';
import { Icone } from '../../src/ui/icones';
import { lerComentarios, ouvirComentarios } from '../../src/dados/comentarios';
import { fiosDosComentarios, type Quem } from '../../src/modelo/comentarios';

// o app de mesa marca a raiz: o CSS do app esconde o que as peças daqui já mostram (os presos, na lista da folha)
document.documentElement.dataset.appDeMesa = '';
const estilo = document.createElement('style');
estilo.textContent = 'html[data-app-de-mesa] .comentarios-presos { display: none; }';
document.head.appendChild(estilo);

/** Os avisos das peças (o evento pr-avisar), na pílula do `.aviso` do app. */
function Avisos() {
  const [aviso, setAviso] = useState<{ n: number; t: string } | null>(null);
  useEffect(() => {
    const ouvir = (e: Event) => {
      const n = Date.now();
      setAviso({ n, t: (e as CustomEvent<string>).detail });
      setTimeout(() => setAviso((a) => (a?.n === n ? null : a)), 2800);
    };
    addEventListener('pr-avisar', ouvir);
    return () => removeEventListener('pr-avisar', ouvir);
  }, []);
  return aviso ? (
    <div className="avisos" role="status">
      <div key={aviso.n} className="aviso">
        {aviso.t}
      </div>
    </div>
  ) : null;
}

const avisar = (texto: string) => dispatchEvent(new CustomEvent('pr-avisar', { detail: texto }));

/** O roteiro aberto na folha, pelo endereço (#/roteiros/<id>). O app troca o endereço também pelo history (sem o
    hashchange): lido de novo quando a folha monta (`chave`, o elemento dela), no popstate e no hashchange. */
const roteiroDoEndereco = () => {
  const id = /^#\/roteiros\/([^/?#]+)/.exec(location.hash)?.[1];
  return id ? decodeURIComponent(id) : null;
};
function useRoteiroAberto(chave: unknown): string | null {
  const [id, setId] = useState(roteiroDoEndereco);
  useEffect(() => setId(roteiroDoEndereco()), [chave]);
  useEffect(() => {
    const mudou = () => setId(roteiroDoEndereco());
    addEventListener('hashchange', mudou);
    addEventListener('popstate', mudou);
    return () => {
      removeEventListener('hashchange', mudou);
      removeEventListener('popstate', mudou);
    };
  }, []);
  return id;
}

/** Os comentários presos na folha do roteiro aberto, do servidor (e de novo a cada aviso ao vivo de comentário). */
function usePinos(roteiro: string | null) {
  const [pinos, setPinos] = useState<PinoNaFolha[]>([]);
  const [pessoas, setPessoas] = useState<Quem[]>([]);
  const ler = useCallback(() => {
    if (!roteiro) return;
    void lerComentarios(roteiro).then(
      (r) => {
        const presos = fiosDosComentarios(r.comentarios).filter((f) => f.ancora?.pino && !f.resolvido);
        // o pino que ainda não foi escrito (só aberto aqui) continua
        setPinos((antes) => [...presos.map((f) => ({ id: f.id, onde: f.ancora!.pino!, fio: [f, ...f.respostas] })), ...antes.filter((p) => !p.fio.length)]);
        setPessoas(r.pessoas);
      },
      () => {},
    );
  }, [roteiro]);
  useEffect(() => {
    setPinos([]);
    ler();
    return ouvirComentarios((a) => {
      if (a.tipo === 'reconectou' || (a.tipo === 'comentarios' && a.id === roteiro)) ler();
    });
  }, [roteiro, ler]);
  return { pinos, setPinos, pessoas };
}

function PecasDoEditor() {
  const main = useElemento<HTMLElement>('main.escrita');
  const artigo = useElemento<HTMLElement>('main.escrita > article.folha-escrita');
  const atalhos = useElemento<HTMLElement>('.rodape-da-escrita .atalhos-da-escrita');
  const roteiro = useRoteiroAberto(artigo);
  const { pinos, setPinos, pessoas } = usePinos(artigo ? roteiro : null);
  const [pinando, setPinando] = useState(false);
  const [aberto, setAberto] = useState<string | null>(null);
  const parar = useCallback(() => setPinando(false), []);
  useEffect(() => {
    if (!artigo) return;
    artigo.dataset.prPinos = '';
    return () => void delete artigo.dataset.prPinos;
  }, [artigo]);
  // o material da Decupagem: os arquivos da lista (a meta do roteiro, na sala) e os caminhos citados no texto da folha
  const materialDoRoteiro = useCallback((): ArquivoDaLista[] => {
    if (!roteiro) return [];
    const daMeta = (salaAberta(roteiro)?.meta.get('arquivos') ?? {}) as Record<string, DadosDoArquivo>;
    const registrados = Object.values(daMeta).flatMap((d) => (d?.caminho ? [{ nome: d.caminho.split(/[\\/]/).pop() ?? d.nome, caminho: d.caminho, em: d.registradoEm ?? 0 }] : []));
    const texto = document.querySelector('main.escrita .texto-escrita')?.textContent ?? '';
    const doTexto = [...texto.matchAll(/(?:\\\\|[A-Za-z]:\\|\/Volumes\/|\/Users\/)[^"\n]*?\.[A-Za-z0-9]{2,5}(?=[\s"”.,;]|$)/g)].map((m) => ({ nome: m[0].split(/[\\/]/).pop() ?? m[0], caminho: m[0], em: Infinity }));
    const vistos = new Set<string>();
    return [...registrados.sort((a, b) => a.em - b.em), ...doTexto].filter((a) => !vistos.has(a.nome.toLowerCase()) && vistos.add(a.nome.toLowerCase())).map(({ nome, caminho }) => ({ nome, caminho }));
  }, [roteiro]);
  return (
    <>
      {artigo && roteiro && createPortal(<DecupagemDoZero key={roteiro} roteiro={roteiro} artigo={artigo} arquivos={materialDoRoteiro} />, artigo)}
      {main && createPortal(<DockDoEditor main={main} arranjo="cada" pinando={pinando} alternarPino={() => setPinando((v) => !v)} />, main)}
      {artigo && roteiro && createPortal(<ComentarioNaFolha artigo={artigo} roteiro={roteiro} pinos={pinos} mudar={setPinos} pinando={pinando} parar={parar} aberto={aberto} abrir={setAberto} pessoas={pessoas} avisar={avisar} />, artigo)}
      {artigo && createPortal(<ExpandirAFolha artigo={artigo} />, artigo)}
      {artigo && createPortal(<BarraDaSelecao artigo={artigo} />, document.body)}
      {artigo && createPortal(<BuscarNaFolha artigo={artigo} />, document.body)}
      {artigo && createPortal(<TeclasDaFolha artigo={artigo} />, document.body)}
      {atalhos && createPortal(<AtalhosDoRodape />, atalhos)}
      <Avisos />
    </>
  );
}

/** O Novo roteiro começa pela etapa da claquete (Jean, 19/12: tudo começa preenchendo a claquete): o clique no "Novo
    roteiro" do app abre a etapa por cima da tela; o Seguir cria o roteiro no servidor já com os campos da claquete
    (a rota de sempre, com a meta) e abre a folha na Decupagem. O × e o Esc fecham sem criar nada. */
function NovoPelaClaquete() {
  const [aberta, setAberta] = useState(false);
  const [redator, setRedator] = useState('');
  const [seguindo, setSeguindo] = useState(false);
  useEffect(() => {
    const clique = (e: MouseEvent) => {
      const botao = (e.target as Element | null)?.closest?.('button.novo-roteiro');
      if (!botao || (botao as HTMLButtonElement).disabled) return;
      e.preventDefault();
      e.stopPropagation();
      void Promise.all([carregarVocabulario(), fetch('/api/eu', { credentials: 'same-origin' }).then((r) => r.json() as Promise<{ nome?: string }>).catch(() => ({ nome: '' }))]).then(([, eu]) => {
        setRedator(eu.nome ?? '');
        setAberta(true);
      });
    };
    document.addEventListener('click', clique, true);
    return () => document.removeEventListener('click', clique, true);
  }, []);
  useEffect(() => {
    if (!aberta) return;
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !seguindo) setAberta(false);
    };
    addEventListener('keydown', esc);
    return () => removeEventListener('keydown', esc);
  }, [aberta, seguindo]);
  if (!aberta) return null;
  const seguir = async (c: ClaqueteNova) => {
    setSeguindo(true);
    try {
      const r = await fetch('/api/roteiros-escritos', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ titulo: c.titulo, meta: { programa: c.programa, praca: c.praca, selo: c.selo, duracaoAlvoSeg: c.duracaoAlvoSeg } }),
      });
      const corpo = (await r.json().catch(() => ({}))) as { id?: string; erro?: string };
      if (!r.ok || !corpo.id) throw new Error(corpo.erro || 'Não consegui começar o roteiro.');
      try {
        localStorage.setItem('pr-workspace', 'decupagem');
      } catch {
        // sem armazenamento, a folha abre na Escrita
      }
      setAberta(false);
      location.hash = `#/roteiros/${encodeURIComponent(corpo.id)}`;
    } catch (e) {
      avisar(e instanceof Error ? e.message : 'Não consegui começar o roteiro.');
    } finally {
      setSeguindo(false);
    }
  };
  return (
    <div className="pagina app-etapa-da-claquete" role="dialog" aria-label="Novo roteiro: a claquete">
      <header className="barra-topo">
        <MarcaDoTopo />
        <span className="espaco" />
        <button type="button" className="botao-icone" aria-label="Fechar" title="Fechar (Esc)" disabled={seguindo} onClick={() => setAberta(false)}>
          <Icone nome="fechar" tam={18} traco={2} />
        </button>
      </header>
      <EtapaDaClaquete seguir={(c) => void seguir(c)} redator={redator} seguindo={seguindo} />
    </div>
  );
}

const estiloDaEtapa = document.createElement('style');
estiloDaEtapa.textContent = '.app-etapa-da-claquete { position: fixed; inset: 0; z-index: 58; background: var(--mesa); overflow: auto; }';
document.head.appendChild(estiloDaEtapa);

const lugar = document.createElement('div');
lugar.id = 'pecas-do-app';
document.body.appendChild(lugar);
createRoot(lugar).render(
  <>
    <PecasDoEditor />
    <NovoPelaClaquete />
  </>,
);
