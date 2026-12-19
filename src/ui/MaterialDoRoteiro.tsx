import { useEffect, useRef, useState, type DragEvent } from 'react';
import { caminhoProposto, caminhoQueOTextoLe, chaveDoTamanho, EVENTO_DO_MATERIAL_SOLTO, tamanhoDoMaterial, tamanhoNaTela, type MaterialSolto } from '../modelo/arquivoAdicionado';
import { caminhoNaTela, comMontagem, montagemLimpa, type ArquivoDoRoteiro } from '../modelo/materialDoRoteiro';
import { CartaoQueRecolhe } from './ArtesQueRecolhem';
import { BotaoDeCopiar } from './CaminhosDaArte';
import { Icone } from './icones';
import { estadoDosArquivos } from '../modelo/estadoDasListas';
import './materialDoRoteiro.css';

/* O Material da edição (#460, a vista de quem monta a chamada): as pastas e os arquivos citados no roteiro, cada um com
   o caminho e o copiar; o clique leva ao trecho. Para a edição, o ponto de montagem do MC deste computador fica em cima
   da lista, e o copiar leva o caminho com ele na frente. O arquivo sem a pasta escrita ganha a pasta tirada do roteiro,
   "a confirmar", e o copiar avisa. */

/** O ponto de montagem do MC neste computador: na primeira vez, a pergunta; depois, a linha com o "trocar". */
export function PontoDeMontagem({ valor, guardar }: { valor: string; guardar: (montagem: string) => void }) {
  const [editando, setEditando] = useState(!valor);
  const [escrito, setEscrito] = useState(valor);
  if (valor && !editando)
    return (
      <p className="ponto-de-montagem">
        <span className="ponto-de-montagem-rotulo">Neste computador, o MC está em</span>
        <code className="ponto-de-montagem-valor">{valor}</code>
        <button
          type="button"
          className="botao-texto"
          onClick={() => {
            setEscrito(valor);
            setEditando(true);
          }}
        >
          trocar
        </button>
      </p>
    );
  return (
    <form
      className="ponto-de-montagem ponto-de-montagem-campo"
      onSubmit={(e) => {
        e.preventDefault();
        if (!escrito.trim()) return;
        guardar(montagemLimpa(escrito));
        setEditando(false);
      }}
    >
      <label>
        <span className="ponto-de-montagem-rotulo">Onde o MC está montado neste computador? Vale para todo roteiro, nesta ilha.</span>
        <input value={escrito} placeholder="/Volumes/PROMO_MC ou M:\" aria-label="O ponto de montagem do MC" spellCheck={false} autoComplete="off" onChange={(e) => setEscrito(e.target.value)} />
      </label>
      <button type="submit" className="botao" disabled={!escrito.trim()}>
        Guardar
      </button>
    </form>
  );
}

/** O caminho na tela com o lugar de quebrar depois de cada barra, para a linha não partir o nome da pasta. */
const CaminhoQueQuebra = ({ c }: { c: string }) => <>{caminhoNaTela(c).split(/(?<=[\\/])/).map((p, i) => (i ? [<wbr key={i} />, p] : p))}</>;

interface Props {
  arquivos: readonly ArquivoDoRoteiro[];
  /** a edição: "Material", com o ponto de montagem; sem ela, "Arquivos" (quem escreve) */
  edicao?: { montagem: string; guardarMontagem: (montagem: string) => void };
  recolhida: boolean;
  alternar: () => void;
  ir: (a: ArquivoDoRoteiro) => void;
  avisar: (texto: string) => void;
  /** o tamanho dos arquivos adicionados (a meta do roteiro), pela chave do caminho */
  tamanhos?: Readonly<Record<string, number>>;
  /** quem escreve: o adicionar arquivo, com a pasta proposta; o caminho entra no texto, no lugar do cursor */
  adicionar?: { pasta: string; incluir: (caminho: string, tamanho: number) => void };
  /** quem escreve: tirar o arquivo da lista apaga aquela citação do texto (o Ctrl+Z traz de volta) */
  tirar?: (a: ArquivoDoRoteiro) => void;
}

/** O adicionar arquivo (19/12/2026): o arquivo escolhido (ou largado em cima da lista) dá o nome e o tamanho; o
    navegador não diz de que pasta ele veio, então o campo pede o caminho na rede, com a pasta proposta na frente. */
function AdicionarArquivo({ pasta, incluir, escolhido, escolher }: NonNullable<Props['adicionar']> & { escolhido: File | null; escolher: (f: File | null) => void }) {
  const seletor = useRef<HTMLInputElement>(null);
  const [caminho, setCaminho] = useState('');
  const [tentou, setTentou] = useState(false);
  const [antes, setAntes] = useState<File | null>(null);
  if (escolhido !== antes) {
    setAntes(escolhido);
    setCaminho(escolhido ? caminhoProposto(pasta, escolhido.name) : '');
    setTentou(false);
  }
  const valido = caminhoQueOTextoLe(caminho);
  if (!escolhido)
    return (
      <div className="material-adicionar">
        <button
          type="button"
          className="botao-texto material-adicionar-botao"
          title="Escolha o arquivo no computador ou arraste para a lista: o nome e o tamanho vêm dele, e você diz o caminho na rede."
          onClick={() => seletor.current?.click()}
        >
          <Icone nome="mais" tam={14} traco={2.2} /> Adicionar arquivo
        </button>
        <input
          ref={seletor}
          type="file"
          hidden
          aria-hidden
          tabIndex={-1}
          onChange={(e) => {
            const f = e.target.files?.[0] ?? null;
            e.target.value = '';
            escolher(f);
          }}
        />
      </div>
    );
  return (
    <form
      className="material-adicionar material-adicionar-campo"
      onSubmit={(e) => {
        e.preventDefault();
        setTentou(true);
        if (!valido) return;
        incluir(caminho.trim(), escolhido.size);
        escolher(null);
      }}
    >
      <p className="material-adicionar-arquivo">
        <Icone nome="arquivo" tam={14} traco={1.9} />
        <span className="material-nome">{escolhido.name}</span>
        <small className="material-tamanho">{tamanhoNaTela(escolhido.size)}</small>
      </p>
      <input
        value={caminho}
        aria-label={`O caminho de ${escolhido.name} na rede`}
        title="O caminho na rede, como a edição acha o arquivo: o navegador não diz de que pasta ele veio. Entra no texto onde o cursor estava."
        aria-invalid={tentou && !valido ? true : undefined}
        spellCheck={false}
        autoComplete="off"
        autoFocus
        onChange={(e) => setCaminho(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.preventDefault();
            escolher(null);
          }
        }}
      />
      {tentou && !valido && (
        <small className="material-adicionar-erro" role="alert">
          Esse caminho não vira arquivo no texto: comece pelo servidor (\\…), /Volumes ou smb://, sem espaço.
        </small>
      )}
      <span className="material-adicionar-acoes">
        <button type="submit" className="botao">
          Incluir no texto
        </button>
        <button type="button" className="botao-texto" onClick={() => escolher(null)}>
          Cancelar
        </button>
      </span>
    </form>
  );
}

/** O cartão das pastas e dos arquivos do roteiro, na lateral (a cabeça dos cartões, a `CartaoQueRecolhe` em bloco). */
export function MaterialDoRoteiro({ arquivos, edicao, recolhida, alternar, ir, avisar, tamanhos, adicionar, tirar }: Props) {
  const montagem = edicao?.montagem ?? '';
  const [escolhido, escolher] = useState<File | null>(null);
  const [sobre, setSobre] = useState(false);
  // 19/12/2026: o subtítulo diz o tamanho do material (os adicionados) e o que ainda pede algo (a confirmar, sem pasta,
  // repetidos) ou em quantas pastas ele está
  const estado = estadoDosArquivos(arquivos, tamanhoDoMaterial(arquivos, tamanhos));
  // o material solto na folha (o vídeo, o som: o começar de um arquivo manda para cá): a lista abre com ele
  const recolhidaAgora = useRef({ recolhida, alternar });
  recolhidaAgora.current = { recolhida, alternar };
  const podeAdicionar = !!adicionar;
  useEffect(() => {
    if (!podeAdicionar) return;
    const pegar = (e: Event) => {
      const pedido = (e as CustomEvent<MaterialSolto>).detail;
      if (!pedido || pedido.aceito) return;
      pedido.aceito = true;
      escolher(pedido.arquivo);
      if (recolhidaAgora.current.recolhida) recolhidaAgora.current.alternar();
    };
    window.addEventListener(EVENTO_DO_MATERIAL_SOLTO, pegar);
    return () => window.removeEventListener(EVENTO_DO_MATERIAL_SOLTO, pegar);
  }, [podeAdicionar]);
  const comArquivo = (e: DragEvent) => [...e.dataTransfer.types].includes('Files');
  const largar = adicionar && {
    onDragOver: (e: DragEvent) => {
      if (!comArquivo(e)) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
      setSobre(true);
    },
    onDragLeave: (e: DragEvent) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setSobre(false);
    },
    onDrop: (e: DragEvent) => {
      if (!comArquivo(e)) return;
      e.preventDefault();
      setSobre(false);
      const f = e.dataTransfer.files[0];
      if (f) escolher(f);
    },
  };
  return (
    <CartaoQueRecolhe
      className="material-do-roteiro"
      n={arquivos.length}
      palavras={['arquivo', 'arquivos']}
      rotulo={edicao ? 'Material' : 'Arquivos'}
      bloco
      cabeca={{
        icone: 'pasta',
        seta: 'na-ponta',
        estado,
        ajuda: edicao
          ? 'As pastas e os arquivos citados no texto. O copiar leva o caminho com o ponto de montagem deste computador na frente.'
          : 'Os arquivos e as pastas citados no texto: o clique leva ao trecho, o ícone copia o caminho. O arquivo escrito sem a pasta ganha a pasta citada no roteiro (o "CAMINHO:"), a confirmar.',
      }}
      recolhida={recolhida}
      alternar={alternar}
    >
      {edicao && <PontoDeMontagem valor={montagem} guardar={edicao.guardarMontagem} />}
      <div className="material-corpo" data-sobre={sobre ? '' : undefined} {...largar}>
      {arquivos.length ? (
        <ul className="material-lista">
          {arquivos.map((a) => {
            const copiavel = comMontagem(a.caminho, montagem);
            const naFrente = copiavel !== a.caminho ? copiavel.slice(0, copiavel.length - a.caminho.length) : '';
            const pasta = a.caminho.slice(0, a.caminho.length - a.nome.length).replace(/[\\/\s]+$/, '');
            const tamanho = tamanhos?.[chaveDoTamanho(a.caminho)];
            return (
              <li key={`${a.trecho}:${a.ini}`} className="material-item">
                <button type="button" className="material-ir" title={`Ir ao trecho: ${a.caminho}`} onClick={() => ir(a)}>
                  <Icone nome={a.semPasta || /\.\w{2,4}$/.test(a.nome) ? 'arquivo' : 'pasta'} tam={14} traco={1.9} />
                  <span className="material-nome">
                    {a.nome}
                    {tamanho ? <small className="material-tamanho">{tamanhoNaTela(tamanho)}</small> : null}
                  </span>
                  {pasta && (
                    <small className="material-caminho">
                      {naFrente && (
                        <span className="material-montagem">
                          {naFrente}
                          <wbr />
                        </span>
                      )}
                      <CaminhoQueQuebra c={pasta} />
                      {a.aConfirmar && <i className="material-a-confirmar">a confirmar</i>}
                    </small>
                  )}
                </button>
                <BotaoDeCopiar
                  texto={copiavel}
                  icone
                  descricao={`Copiar ${copiavel}`}
                  aoCopiar={(ok) => ok && avisar(a.aConfirmar ? `Copiado. A pasta de ${a.nome} está a confirmar: o redator tirou do roteiro.` : `Copiado: ${copiavel}`)}
                />
                {tirar && (
                  <button type="button" className="botao-icone pequeno material-tirar" aria-label={`Tirar ${a.nome} da lista`} title="Tirar da lista: o caminho sai do texto (Ctrl+Z traz de volta)" onClick={() => tirar(a)}>
                    <Icone nome="fechar" tam={13} traco={2} />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="suave pequeno material-vazio">Os arquivos e os caminhos do texto aparecem aqui.</p>
      )}
      {adicionar && <AdicionarArquivo {...adicionar} escolhido={escolhido} escolher={escolher} />}
      </div>
    </CartaoQueRecolhe>
  );
}
