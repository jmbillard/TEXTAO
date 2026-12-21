import { useEffect, useRef, useState } from 'react';
import { caminhoComONome, dataNaTela, duracaoNaTela, ehPastaLocal, extensaoDe, pastaSemONome, previaDoArquivo, sufixoDoNome, tamanhoNaTela } from '../modelo/arquivoAdicionado';
import { ehMiniaturaAntiga, miniaturaGuardadaValida } from '../modelo/miniaturaDoArquivo';
import type { DadosDoArquivo } from '../modelo/tipos';
import { subirMiniatura } from '../dados/armazenamento';
import { CampoDeCaminho } from './CampoDeCaminho';
import { Icone } from './icones';
import { JanelaDoDialogo } from './JanelaDoDialogo';

/* O arquivo dos Arquivos da escrita (19/12/2026, Jean: "um popup na tela com um thumb do arquivo, os metadados dele e
   um campo de caminho similar ao que temos nos itens do banco de atrações; e um botão de editar no item"): a
   `JanelaDoDialogo` com a miniatura (um quadro do vídeo ou a imagem, que o navegador abre; o .mxf e o resto ganham a
   moldura de vídeo vazia com o ícone dentro), o que o navegador lê do arquivo e o `CampoDeCaminho` do caminho na rede.
   O navegador não diz de que pasta o arquivo veio: o caminho vem proposto com a pasta do roteiro. Para editar, os dados
   guardados na meta e o caminho do texto. O caminho entra como foi escrito; a pasta deste computador ganha um aviso.
   A miniatura sobe ao banco do PROMeiro no Gravar (21/12/2026), e a meta guarda a referência; se a subida falhar, o
   arquivo é gravado com a miniatura como veio (a data URL), com um aviso, e o servidor a sobe depois (a migração). */

const LARGURA_DA_MINIATURA = 320;

/** Um quadro do vídeo ou a imagem num JPEG pequeno (a miniatura que sobe no Gravar). */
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

/** Onde procurar o quadro da miniatura, em fração da duração: um terço, a metade, dois terços e perto do fim. */
const MOMENTOS = [1 / 3, 1 / 2, 2 / 3, 0.9];
const momentoDaMiniatura = (duracao: number, i: number) => (Number.isFinite(duracao) && duracao > 0 ? duracao * MOMENTOS[i] : 0);

/** O quadro está quase todo preto (a média da luz, num quadro reduzido, abaixo de 6%). Sem como medir, não está. */
function quadroEscuro(v: HTMLVideoElement): boolean {
  try {
    const c = document.createElement('canvas');
    c.width = 32;
    c.height = 18;
    const g = c.getContext('2d', { willReadFrequently: true });
    if (!g) return false;
    g.drawImage(v, 0, 0, c.width, c.height);
    const px = g.getImageData(0, 0, c.width, c.height).data;
    let soma = 0;
    for (let i = 0; i < px.length; i += 4) soma += 0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2];
    return soma / (px.length / 4) < 255 * 0.06;
  } catch {
    return false;
  }
}

/** A miniatura: o quadro do vídeo, a imagem, a guardada ou a moldura vazia com o ícone do vídeo. */
function Miniatura({ arquivo, dados, ler }: { arquivo?: File; dados: DadosDoArquivo; ler: (parte: Partial<DadosDoArquivo>) => void }) {
  const previa = arquivo ? previaDoArquivo(arquivo.name, arquivo.type) : null;
  const [url, setUrl] = useState<string | null>(null);
  const [abriu, setAbriu] = useState(false);
  const tentativa = useRef(0);
  const lerRef = useRef(ler);
  lerRef.current = ler;
  useEffect(() => {
    if (!arquivo || !previa || typeof URL.createObjectURL !== 'function') return;
    const u = URL.createObjectURL(arquivo);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [arquivo, previa]);
  // a guardada só vale como a referência do PROMeiro ou a antiga em data URL: um endereço de fora na meta (um pixel de
  // rastreio, a revisão termonuclear de 19/12) ou uma imagem enorme não abrem
  const guardada = !arquivo && miniaturaGuardadaValida(dados.miniatura);
  const ehImagem = previaDoArquivo(dados.nome, dados.tipo ?? '') === 'imagem';
  return (
    // a moldura de filme (Jean, 19/12) em volta do vídeo e do quadro vazio; a imagem fica sem ela
    <div className="arquivo-miniatura" data-vazia={!abriu && !guardada ? '' : undefined} data-filme={ehImagem ? undefined : ''}>
      <div className="arquivo-miniatura-quadro">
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
            tentativa.current = 0;
            v.currentTime = momentoDaMiniatura(v.duration, 0);
          }}
          onSeeked={(e) => {
            const v = e.currentTarget;
            // 19/12/2026 (Jean: a miniatura saía toda preta): o vídeo que abre no preto (o fade, a cartela) anda até
            // achar um quadro com imagem; sem nenhum, fica o último tentado
            const proximo = tentativa.current + 1;
            if (quadroEscuro(v) && proximo < MOMENTOS.length) {
              tentativa.current = proximo;
              v.currentTime = momentoDaMiniatura(v.duration, proximo);
              return;
            }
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
  /** o aviso da subida da miniatura que falhou */
  avisar?: (texto: string) => void;
  /** o roteiro a que a miniatura pertence; sem ele, ela fica na meta e sobe depois */
  roteiro?: string;
}

export function DialogoDoArquivo({ arquivo, dados: inicial, caminho: caminhoInicial, referencias, gravar, fechar, avisar, roteiro }: Props) {
  const [dados, setDados] = useState<DadosDoArquivo>(inicial);
  const [subindo, setSubindo] = useState(false);
  const fechou = useRef(false);
  useEffect(() => {
    fechou.current = false;
    return () => void (fechou.current = true);
  }, []);
  const formulario = useRef<HTMLFormElement>(null);
  // a pasta: o nome do arquivo vem sempre no fim, fraquinho (Jean, 19/12); o caminho colado com o nome não dobra
  const [pasta, setPasta] = useState(() => pastaSemONome(caminhoInicial, inicial.nome));
  const caminho = caminhoComONome(pasta, inicial.nome);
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
      {/* o × no canto (Jean, 19/12): faz o mesmo que o Cancelar, mas muita gente vai nele por reflexo */}
      <div className="dialogo-do-arquivo-cabeca">
        <h2 id="titulo-do-arquivo">{novo ? 'Adicionar arquivo' : 'O arquivo'}</h2>
        <button type="button" className="botao-icone" aria-label="Fechar" title="Fechar" onClick={fechar}>
          <Icone nome="fechar" tam={15} />
        </button>
      </div>
      <form
        ref={formulario}
        className="dialogo-do-arquivo-corpo"
        onSubmit={(e) => {
          e.preventDefault();
          // P5 (teste de uso, 19/12/2026): o Gravar fica sempre ativo; sem caminho, leva o cursor ao campo vazio
          if (vazio) return void e.currentTarget.querySelector<HTMLElement>('.dialogo-do-arquivo-caminho textarea, .dialogo-do-arquivo-caminho input')?.focus();
          if (subindo) return;
          if (!roteiro || !ehMiniaturaAntiga(dados.miniatura)) return gravar(caminho.trim(), dados);
          setSubindo(true);
          subirMiniatura(dados.miniatura, roteiro)
            .then(
              (miniatura) => ({ ...dados, miniatura }),
              () => {
                avisar?.(`Não deu para guardar a miniatura de ${dados.nome} no PROMeiro agora: ela fica no roteiro e sobe depois, sozinha.`);
                return dados;
              },
            )
            .then((d) => !fechou.current && gravar(caminho.trim(), d));
        }}
        onKeyDown={(e) => {
          // P5: o Enter no caminho grava (o campo sai de si no Enter; a lista de sugestões aberta fica com o Enter dela)
          const campo = e.target as HTMLElement;
          if (e.key !== 'Enter' || e.shiftKey || !campo.closest('.dialogo-do-arquivo-caminho')) return;
          setTimeout(() => document.activeElement !== campo && formulario.current?.requestSubmit(), 0);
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
          <CampoDeCaminho rotulo="Caminho na rede" valor={pasta} mudar={setPasta} gravar={() => setPasta((p) => pastaSemONome(p, inicial.nome))} sufixo={sufixoDoNome(pasta, inicial.nome)} referencias={referencias} emLinhas />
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
          <button type="submit" className="botao primario" disabled={subindo} aria-busy={subindo || undefined}>
            {subindo ? 'Gravando…' : 'Gravar'}
          </button>
        </div>
      </form>
    </JanelaDoDialogo>
  );
}
