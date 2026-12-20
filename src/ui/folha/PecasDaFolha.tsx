/* As peças por cima da folha de escrita (Jean, 19/12/2026: "Trazer a Dock pra web"), as mesmas do app de mesa: a Dock
   com os workspaces (Decupagem, Escrita, Revisão), o layout, a folha, o minimapa, os pontos e as listas; a Decupagem em
   cima da folha (os trechos na meta do roteiro, pela sala); a barra da seleção com os favoritos; o buscar e substituir;
   as teclas da folha; o expandir a folha; os atalhos do rodapé; e o comentário preso num ponto da folha (no servidor).
   Elas acham a folha pelo que ela monta (`useElemento`) e mexem nela pelos controles que ela já tem. */
import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useElemento } from './pagina';
import { DockDoEditor } from './DockDoEditor';
import { BarraDaSelecao } from './BarraDaSelecao';
import { BuscarNaFolha } from './BuscarNaFolha';
import { TeclasDaFolha } from './TeclasDaFolha';
import { ExpandirAFolha } from './ExpandirAFolha';
import { AtalhosDoRodape } from './AtalhosDoRodape';
import { ComentarioNaFolha, type PinoNaFolha } from './ComentarioNaFolha';
import { DecupagemDoZero, type ArquivoDaLista } from './DecupagemDoZero';
import { salaAberta } from '../roteiroAberto';
import type { DadosDoArquivo } from '../../modelo/tipos';
import { lerComentarios, ouvirComentarios } from '../../dados/comentarios';
import { fiosDosComentarios, type Quem } from '../../modelo/comentarios';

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

/** As peças, montadas uma vez no app: aparecem quando a folha de escrita está aberta. Os avisos delas (o evento
    `pr-avisar`) vão para o aviso do app. */
export function PecasDaFolha({ avisar, eu }: { avisar: (t: string) => void; eu?: Quem }) {
  const main = useElemento<HTMLElement>('main.escrita');
  const artigo = useElemento<HTMLElement>('main.escrita > article.folha-escrita');
  const atalhos = useElemento<HTMLElement>('.rodape-da-escrita .atalhos-da-escrita');
  const roteiro = useRoteiroAberto(artigo);
  const { pinos, setPinos, pessoas } = usePinos(artigo ? roteiro : null);
  const [pinando, setPinando] = useState(false);
  const [aberto, setAberto] = useState<string | null>(null);
  const parar = useCallback(() => setPinando(false), []);
  useEffect(() => {
    const ouvir = (e: Event) => avisar((e as CustomEvent<string>).detail);
    addEventListener('pr-avisar', ouvir);
    return () => removeEventListener('pr-avisar', ouvir);
  }, [avisar]);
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
      {artigo && roteiro && createPortal(<ComentarioNaFolha artigo={artigo} roteiro={roteiro} pinos={pinos} mudar={setPinos} pinando={pinando} parar={parar} aberto={aberto} abrir={setAberto} eu={eu} pessoas={pessoas} avisar={avisar} />, artigo)}
      {artigo && createPortal(<ExpandirAFolha artigo={artigo} />, artigo)}
      {artigo && createPortal(<BarraDaSelecao artigo={artigo} />, document.body)}
      {artigo && createPortal(<BuscarNaFolha artigo={artigo} />, document.body)}
      {artigo && createPortal(<TeclasDaFolha artigo={artigo} />, document.body)}
      {atalhos && createPortal(<AtalhosDoRodape />, atalhos)}
    </>
  );
}
