import { useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import { createPortal } from 'react-dom';
import { caminhoParaOTexto, caminhoProposto, chaveDoTamanho, EVENTO_DO_MATERIAL_SOLTO, tamanhoDoMaterial, tamanhoNaTela, type ItemDosArquivos, type MaterialSolto } from '../modelo/arquivoAdicionado';
import type { DadosDoArquivo } from '../modelo/tipos';
import { DialogoDoArquivo } from './DialogoDoArquivo';
import { caminhoNaTela, comMontagem, montagemLimpa, pastaDe, type ArquivoDoRoteiro } from '../modelo/materialDoRoteiro';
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

/** O tipo do item da lista arrastado para a folha (19/12/2026): leva o caminho; quem solta cita no texto. */
export const TIPO_DO_ITEM_ARRASTADO = 'application/x-promeiro-arquivo';

/** Um item da lista: o do texto (a vitrine, a edição antiga) é citado; o registrado diz se está no texto. */
type Item = ArquivoDoRoteiro & Partial<Pick<ItemDosArquivos, 'registrado' | 'citado'>>;

/** O caminho na tela com o lugar de quebrar depois de cada barra, para a linha não partir o nome da pasta. */
const CaminhoQueQuebra = ({ c }: { c: string }) => <>{caminhoNaTela(c).split(/(?<=[\\/])/).map((p, i) => (i ? [<wbr key={i} />, p] : p))}</>;

interface Props<T extends Item> {
  arquivos: readonly T[];
  /** a edição: "Material", com o ponto de montagem; sem ela, "Arquivos" (quem escreve) */
  edicao?: { montagem: string; guardarMontagem: (montagem: string) => void };
  recolhida: boolean;
  alternar: () => void;
  ir: (a: T) => void;
  avisar: (texto: string) => void;
  /** o roteiro dos arquivos: a miniatura sobe para ele, e só quem o edita a envia */
  roteiro?: string;
  /** o que o navegador leu dos arquivos adicionados (a meta do roteiro), pela chave do caminho */
  dados?: Readonly<Record<string, DadosDoArquivo>>;
  /** quem escreve: o arquivo arrastado para a tela ou escolhido, com a pasta proposta; o Gravar registra na lista */
  adicionar?: { pasta: string; gravar: (caminho: string, dados: DadosDoArquivo) => void };
  /** quem escreve: citar o item no texto, no lugar do cursor (o arrastar para a folha, quem solta trata) */
  citar?: (a: T) => void;
  /** quem escreve: o lápis do item reabre o diálogo; o caminho novo troca as citações no texto (`todas`, as do mesmo
      caminho, que a lista mostra numa linha só) */
  editar?: (a: T, caminho: string, dados: DadosDoArquivo, todas: readonly T[]) => void;
  /** quem escreve: tirar o arquivo da lista (e as citações do texto, `todas`; o Ctrl+Z traz de volta) */
  tirar?: (a: T, todas: readonly T[]) => void;
}

/** O adicionar arquivo (19/12/2026): o botão abre o seletor do sistema; o arquivo escolhido (ou largado em cima da
    lista) abre o `DialogoDoArquivo`. */
function BotaoDeAdicionar({ escolher }: { escolher: (f: File) => void }) {
  const seletor = useRef<HTMLInputElement>(null);
  return (
    <div className="material-adicionar">
      <button type="button" className="botao-texto material-adicionar-botao" title="Escolha o arquivo no computador ou arraste para a lista: o nome, o tamanho e a miniatura vêm dele, e você diz o caminho na rede." onClick={() => seletor.current?.click()}>
        <Icone nome="mais" tam={14} traco={2.2} /> Adicionar arquivo
      </button>
      <input
        ref={seletor}
        type="file"
        hidden
        aria-hidden
        tabIndex={-1}
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) escolher(f);
        }}
      />
    </div>
  );
}

/** As pastas dos arquivos citados, para o autocompletar do caminho no diálogo. */
const pastasDe = (arquivos: readonly Item[]) => [...new Set(arquivos.filter((a) => !a.semPasta && a.caminho !== a.nome).map((a) => a.caminho.slice(0, a.caminho.length - a.nome.length)))];

/** O cartão das pastas e dos arquivos do roteiro, na lateral (a cabeça dos cartões, a `CartaoQueRecolhe` em bloco). */
export function MaterialDoRoteiro<T extends Item>({ arquivos, edicao, recolhida, alternar, ir, avisar, roteiro, dados, adicionar, citar, editar, tirar }: Props<T>) {
  const montagem = edicao?.montagem ?? '';
  // o diálogo do arquivo (19/12/2026): o escolhido agora (adicionar) ou o item da lista (editar)
  const [aberto, setAberto] = useState<{ arquivo: File } | { item: T; todas: readonly T[] } | null>(null);
  // P38 (teste de uso, 20/12/2026): vários vídeos de uma vez (o "Abrir o vídeo" da Decupagem, o arrastar): um diálogo
  // depois do outro, na ordem em que vieram
  const fila = useRef<File[]>([]);
  const abertoAgora = useRef(aberto);
  abertoAgora.current = aberto;
  const escolher = (arquivo: File) => {
    if (abertoAgora.current) fila.current.push(arquivo);
    else setAberto((abertoAgora.current = { arquivo }));
  };
  const fechar = () => {
    const proximo = fila.current.shift();
    setAberto((abertoAgora.current = proximo ? { arquivo: proximo } : null));
  };
  // P39 (teste de uso, 20/12/2026): um item por caminho; o mesmo arquivo citado em dois trechos é uma linha só, com
  // "2 trechos", e o clique vai a um trecho de cada vez
  const grupos = useMemo(() => {
    const porCaminho = new Map<string, T[]>();
    for (const a of arquivos) {
      const k = chaveDoTamanho(a.caminho);
      porCaminho.set(k, [...(porCaminho.get(k) ?? []), a]);
    }
    return [...porCaminho.values()];
  }, [arquivos]);
  const [vez, setVez] = useState<Record<string, number>>({});
  const [sobre, setSobre] = useState(false);
  // 19/12/2026: o subtítulo diz o tamanho do material (os adicionados) e o que ainda pede algo (a confirmar, sem pasta,
  // repetidos) ou em quantas pastas ele está
  const estado = estadoDosArquivos(arquivos, tamanhoDoMaterial(arquivos, dados));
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
      for (const f of e.dataTransfer.files) escolher(f);
    },
  };
  return (
    <CartaoQueRecolhe
      className="material-do-roteiro"
      n={grupos.length}
      palavras={['arquivo', 'arquivos']}
      rotulo={edicao ? 'Material' : 'Arquivos'}
      bloco
      cabeca={{
        icone: 'pasta',
        seta: 'na-ponta',
        estado,
        ajuda: edicao
          ? 'As pastas e os arquivos citados no texto. O copiar leva o caminho com o ponto de montagem deste computador na frente.'
          : 'Os arquivos arrastados para a tela e os caminhos escritos no texto. Arraste o item para a folha para citá-lo no texto; o clique leva ao trecho onde ele está. O arquivo escrito sem a pasta ganha a pasta citada no roteiro (o "CAMINHO:"), a confirmar.',
      }}
      recolhida={recolhida}
      alternar={alternar}
    >
      {edicao && <PontoDeMontagem valor={montagem} guardar={edicao.guardarMontagem} />}
      <div className="material-corpo" data-sobre={sobre ? '' : undefined} {...largar}>
      {arquivos.length ? (
        <ul className="material-lista">
          {grupos.map((todas) => {
            const a = todas[0];
            const citadas = todas.filter((x) => x.citado !== false);
            const k = chaveDoTamanho(a.caminho);
            const irAUma = () => {
              const i = (vez[k] ?? 0) % citadas.length;
              ir(citadas[i]);
              setVez((v) => ({ ...v, [k]: i + 1 }));
            };
            const copiavel = comMontagem(a.caminho, montagem);
            const naFrente = copiavel !== a.caminho ? copiavel.slice(0, copiavel.length - a.caminho.length) : '';
            const pasta = pastaDe(a);
            const tamanho = dados?.[chaveDoTamanho(a.caminho)]?.tamanho;
            const citado = a.citado !== false;
            return (
              <li
                key={citado ? `${a.trecho}:${a.ini}` : `r:${a.caminho}`}
                className="material-item"
                data-fora={citado ? undefined : ''}
                draggable={!!citar}
                onDragStart={(e) => {
                  e.dataTransfer.setData(TIPO_DO_ITEM_ARRASTADO, a.caminho);
                  e.dataTransfer.setData('text/plain', caminhoParaOTexto(a.caminho));
                  e.dataTransfer.effectAllowed = 'copy';
                }}
              >
                <button
                  type="button"
                  className="material-ir"
                  title={citado ? (citadas.length > 1 ? `Ir ao próximo trecho com ${a.nome}` : `Ir ao trecho: ${a.caminho}`) : `${a.caminho}: ainda não está no texto`}
                  onClick={() => (citado ? irAUma() : editar && setAberto({ item: a, todas }))}
                >
                  <Icone nome={a.semPasta || /\.\w{2,4}$/.test(a.nome) ? 'arquivo' : 'pasta'} tam={14} traco={1.9} />
                  <span className="material-nome">
                    {a.nome}
                    {tamanho ? <small className="material-tamanho">{tamanhoNaTela(tamanho)}</small> : null}
                    {!citado && <small className="material-fora">fora do texto</small>}
                    {citadas.length > 1 && <small className="material-vezes">{citadas.length} trechos</small>}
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
                {citar && (
                  <button type="button" className="botao-icone pequeno material-citar" aria-label={`Citar ${a.nome} no texto`} title="Citar no texto, onde está o cursor" onClick={() => citar(a)}>
                    <Icone nome="citar" tam={13} traco={2} />
                  </button>
                )}
                {editar && (
                  <button type="button" className="botao-icone pequeno material-editar" aria-label={`Editar ${a.nome}`} title="Editar: a miniatura, os dados e o caminho na rede" onClick={() => setAberto({ item: a, todas })}>
                    <Icone nome="lapis" tam={13} traco={2} />
                  </button>
                )}
                {tirar && (
                  <button type="button" className="botao-icone pequeno material-tirar" aria-label={`Tirar ${a.nome} da lista`} title={citado ? 'Tirar da lista e do texto (Ctrl+Z traz o texto de volta)' : 'Tirar da lista'} onClick={() => tirar(a, todas)}>
                    <Icone nome="lixo" tam={13} traco={2} />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="suave pequeno material-vazio">Os arquivos arrastados para a tela e os caminhos do texto aparecem aqui.</p>
      )}
      {adicionar && <BotaoDeAdicionar escolher={escolher} />}
      </div>
      {aberto &&
        createPortal(
        ('arquivo' in aberto
          ? adicionar && (
              <DialogoDoArquivo
                arquivo={aberto.arquivo}
                dados={{ nome: aberto.arquivo.name, tamanho: aberto.arquivo.size, tipo: aberto.arquivo.type || undefined, modificado: aberto.arquivo.lastModified || undefined }}
                caminho={caminhoProposto(adicionar.pasta, aberto.arquivo.name)}
                referencias={pastasDe(arquivos)}
                key={`${aberto.arquivo.name}:${aberto.arquivo.lastModified}`}
                fechar={fechar}
                avisar={avisar}
                roteiro={roteiro}
                gravar={(caminho, d) => {
                  adicionar.gravar(caminho, d);
                  fechar();
                }}
              />
            )
          : editar && (
              <DialogoDoArquivo
                dados={dados?.[chaveDoTamanho(aberto.item.caminho)] ?? { nome: aberto.item.nome, tamanho: 0 }}
                caminho={aberto.item.caminho}
                referencias={pastasDe(arquivos)}
                fechar={fechar}
                avisar={avisar}
                roteiro={roteiro}
                gravar={(caminho, d) => {
                  editar(aberto.item, caminho, d, aberto.todas);
                  fechar();
                }}
              />
            )),
        document.body,
        )}
    </CartaoQueRecolhe>
  );
}
