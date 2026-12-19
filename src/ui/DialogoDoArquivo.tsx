import { useEffect, useRef, useState } from 'react';
import { dataNaTela, duracaoNaTela, ehPastaLocal, extensaoDe, previaDoArquivo, tamanhoNaTela } from '../modelo/arquivoAdicionado';
import type { DadosDoArquivo } from '../modelo/tipos';
import { CampoDeCaminho } from './CampoDeCaminho';
import { Icone } from './icones';
import { JanelaDoDialogo } from './JanelaDoDialogo';

/* O arquivo dos Arquivos da escrita (19/12/2026, Jean: "um popup na tela com um thumb do arquivo, os metadados dele e
   um campo de caminho similar ao que temos nos itens do banco de atrações; e um botão de editar no item"): a
   `JanelaDoDialogo` com a miniatura (um quadro do vídeo ou a imagem, que o navegador abre; o .mxf e o resto ganham a
   moldura de vídeo vazia com o ícone dentro), o que o navegador lê do arquivo e o `CampoDeCaminho` do caminho na rede.
   O navegador não diz de que pasta o arquivo veio: o caminho vem proposto com a pasta do roteiro. Para editar, os dados
   guardados na meta e o caminho do texto. O caminho entra como foi escrito; a pasta deste computador ganha um aviso. */

const LARGURA_DA_MINIATURA = 320;

/** Um quadro do vídeo ou a imagem num JPEG pequeno (a miniatura que fica guardada na meta). */
function miniaturaDe(fonte: HTMLVideoElement | HTMLImageElement, largura: number, altura: number): string | undefined {
  if (!largura || !altura) return undefined;
  try {
    const c = document.createElement('canvas');
    c.width = LARGURA_DA_MINIATURA;
    c.height = Math.round((LARGURA_DA_MINIATURA * altura) / largura);
    const g = c.getContext('2d');
    if (!g) return undefined;
    g.drawImage(fonte, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.72);
  } catch {
    return undefined;
  }
}

/** A miniatura: o quadro do vídeo, a imagem, a guardada ou a moldura vazia com o ícone do vídeo. */
function Miniatura({ arquivo, dados, ler }: { arquivo?: File; dados: DadosDoArquivo; ler: (parte: Partial<DadosDoArquivo>) => void }) {
  const previa = arquivo ? previaDoArquivo(arquivo.name, arquivo.type) : null;
  const [url, setUrl] = useState<string | null>(null);
  const [abriu, setAbriu] = useState(false);
  const lerRef = useRef(ler);
  lerRef.current = ler;
  useEffect(() => {
    if (!arquivo || !previa || typeof URL.createObjectURL !== 'function') return;
    const u = URL.createObjectURL(arquivo);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [arquivo, previa]);
  const guardada = !arquivo && dados.miniatura;
  return (
    <div className="arquivo-miniatura" data-vazia={!abriu && !guardada ? '' : undefined}>
      {url && previa === 'video' && (
        <video
          src={url}
          muted
          playsInline
          preload="metadata"
          aria-hidden
          onLoadedMetadata={(e) => {
            const v = e.currentTarget;
            lerRef.current({ duracao: Number.isFinite(v.duration) ? v.duration : undefined, largura: v.videoWidth || undefined, altura: v.videoHeight || undefined });
            v.currentTime = Math.min(1, (v.duration || 0) / 3);
          }}
          onSeeked={(e) => {
            const v = e.currentTarget;
            setAbriu(true);
            lerRef.current({ miniatura: miniaturaDe(v, v.videoWidth, v.videoHeight) });
          }}
          onError={() => setAbriu(false)}
        />
      )}
      {url && previa === 'imagem' && (
        <img
          src={url}
          alt=""
          onLoad={(e) => {
            const i = e.currentTarget;
            setAbriu(true);
            lerRef.current({ largura: i.naturalWidth || undefined, altura: i.naturalHeight || undefined, miniatura: miniaturaDe(i, i.naturalWidth, i.naturalHeight) });
          }}
          onError={() => setAbriu(false)}
        />
      )}
      {guardada && <img src={dados.miniatura} alt="" />}
      {!abriu && !guardada && <Icone nome="tocar" tam={28} traco={1.6} />}
    </div>
  );
}

interface Props {
  /** o arquivo escolhido agora (adicionar); sem ele, os dados guardados (editar) */
  arquivo?: File;
  dados: DadosDoArquivo;
  caminho: string;
  /** as pastas que o roteiro já cita, para o autocompletar do caminho */
  referencias: readonly string[];
  gravar: (caminho: string, dados: DadosDoArquivo) => void;
  fechar: () => void;
}

export function DialogoDoArquivo({ arquivo, dados: inicial, caminho: caminhoInicial, referencias, gravar, fechar }: Props) {
  const [dados, setDados] = useState<DadosDoArquivo>(inicial);
  const [caminho, setCaminho] = useState(caminhoInicial);
  // o caminho entra como o redator escreveu (Jean, 19/12: "o que ele colocar tem que entrar"); a pasta deste computador
  // ganha só um aviso
  const local = ehPastaLocal(caminho);
  const vazio = !caminho.trim();
  const novo = !!arquivo;
  const ext = extensaoDe(dados.nome);
  const linhas: [string, string][] = [
    ['Tamanho', dados.tamanho ? tamanhoNaTela(dados.tamanho) : '—'],
    ['Tipo', [ext, dados.tipo && !dados.tipo.endsWith(ext.toLowerCase()) ? dados.tipo : ''].filter(Boolean).join(' · ') || '—'],
    ...(dados.duracao ? ([['Duração', duracaoNaTela(dados.duracao)]] as [string, string][]) : []),
    ...(dados.largura && dados.altura ? ([['Resolução', `${dados.largura} × ${dados.altura}`]] as [string, string][]) : []),
    ...(dados.modificado ? ([['Modificado em', dataNaTela(dados.modificado)]] as [string, string][]) : []),
  ];
  return (
    <JanelaDoDialogo titulo="titulo-do-arquivo" largura={620} fechar={fechar} className="dialogo-do-arquivo">
      <h2 id="titulo-do-arquivo">{novo ? 'Adicionar arquivo' : 'O arquivo'}</h2>
      <form
        className="dialogo-do-arquivo-corpo"
        onSubmit={(e) => {
          e.preventDefault();
          if (vazio) return;
          gravar(caminho.trim(), dados);
        }}
      >
        <div className="dialogo-do-arquivo-topo">
          <Miniatura arquivo={arquivo} dados={dados} ler={(parte) => setDados((d) => ({ ...d, ...parte }))} />
          <div className="dialogo-do-arquivo-dados">
            <p className="dialogo-do-arquivo-nome">{dados.nome}</p>
            <dl>
              {linhas.map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
        <label className="campo-cad dialogo-do-arquivo-caminho" title="O caminho na rede, como a edição acha o arquivo: o navegador não diz de que pasta ele veio. Entra no texto no lugar do cursor.">
          <span>Caminho na rede</span>
          <CampoDeCaminho rotulo="Caminho na rede" valor={caminho} mudar={setCaminho} referencias={referencias} emLinhas />
        </label>
        {local && (
          <p className="dialogo-do-arquivo-aviso" role="status">
            <Icone nome="atencao" tam={14} traco={2} /> Essa pasta é deste computador: quem edita pode não achar o arquivo.
          </p>
        )}
        <div className="dialogo-do-arquivo-acoes">
          <button type="button" className="botao-texto" onClick={fechar}>
            Cancelar
          </button>
          <button type="submit" className="botao primario" disabled={vazio}>
            {novo ? 'Incluir no texto' : 'Gravar'}
          </button>
        </div>
      </form>
    </JanelaDoDialogo>
  );
}
