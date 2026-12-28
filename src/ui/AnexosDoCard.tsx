import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { AnexoDoCard } from '../dados/armazenamento';
import { ACEITAR_NO_SELETOR, extensao as extensaoDoNome, tipoAceito } from '../modelo/anexosDoCard';
import { AvisoDeSoltar, BolinhaDeEstado, Vazio, useSeletorDeArquivos } from './pecas';
import { Icone } from './icones';
import { Vagas } from './vagas';
import { ehMac } from './util';
import { horaCurta } from '../modelo/prazo';
import { horaEmSaoPaulo } from '../modelo/pauta';

/* Os anexos do card aberto universal (#235; o protótipo aprovado): a imagem com a miniatura, o PDF e os outros
   documentos com o ícone, o nome e quem incluiu; o clique abre o arquivo (guardado pelo PROMeiro). No fim da grade, a
   área "Cole uma imagem · Ctrl+V ou solte um documento aqui", que também abre o seletor de arquivos (no celular, é por
   ela que o anexo entra). Com o card aberto, o Ctrl+V fora dos campos e o arquivo solto em qualquer lugar da janela
   (com o "Pode soltar" de sempre) vão para os anexos: a marca `data-soltar-aqui` tira o soltar da janela (os roteiros
   para a fila) do caminho. O Trello que não recebeu um anexo aparece embaixo, com o "tentar de novo". O roteiro ligado
   não entra nos anexos (#349: ele abre pelo "Ver" da seção Roteiro).
   #260: a zona de soltar é só o ícone de mais no cartão tracejado (o convite no `title` e no `aria-label`); com `lista`
   (a coluna estreita do card), os anexos são linhas (o ícone, o nome e quem mandou) e a zona de soltar no fim. */

/** O convite da zona de soltar, no title e no aria-label (#260: nada de texto à vista): no toque, escolher o arquivo. */
function conviteDeSoltar(): string {
  const toque = typeof matchMedia === 'function' && matchMedia('(hover: none) and (pointer: coarse)').matches;
  return toque ? 'Escolher um arquivo: imagem, PDF ou documento' : `Cole uma imagem (${ehMac ? '⌘' : 'Ctrl'} + V) ou solte um documento aqui`;
}

/**
 * O arquivo colado (Ctrl+V) ou solto na janela, enquanto `ativo`: devolve se há um arquivo sendo arrastado. Opções
 * (#526, a conversa do card por cima do card): `primeiro` recebe antes dos outros que ouvem a janela, e eles não recebem;
 * `campos` é a área cujos campos também recebem o colar, quando o que foi copiado não traz texto.
 */
export function useAnexarNaJanela(ativo: boolean, anexar: (arquivos: File[]) => void, { primeiro = false, campos }: { primeiro?: boolean; campos?: () => HTMLElement | null } = {}) {
  const [soltando, setSoltando] = useState(false);
  const agora = useRef(anexar);
  agora.current = anexar;
  const areaDosCampos = useRef(campos);
  areaDosCampos.current = campos;
  useEffect(() => {
    if (!ativo) return;
    const emCampo = (alvo: EventTarget | null) => {
      const campo = (alvo as HTMLElement | null)?.closest?.('input, textarea, select, [contenteditable="true"]');
      return !!campo && !areaDosCampos.current?.()?.contains(campo);
    };
    const so = (e: Event) => primeiro && e.stopPropagation();
    const colar = (e: ClipboardEvent) => {
      if (emCampo(e.target) || emCampo(document.activeElement)) return;
      const arquivos = [...(e.clipboardData?.files ?? [])];
      if (!arquivos.length) return;
      // no campo, o texto copiado junto (a célula do Excel traz a imagem dela) vai para o campo
      if ((e.target as HTMLElement | null)?.closest?.('input, textarea, [contenteditable="true"]') && e.clipboardData?.getData('text/plain')) return;
      e.preventDefault();
      so(e);
      agora.current(arquivos);
    };
    let dentro = 0;
    const temArquivo = (e: DragEvent) => !!e.dataTransfer?.types.includes('Files');
    const entrar = (e: DragEvent) => {
      if (!temArquivo(e)) return;
      so(e);
      dentro++;
      setSoltando(true);
    };
    const sair = (e: DragEvent) => {
      if (!temArquivo(e)) return;
      so(e);
      dentro = Math.max(0, dentro - 1);
      if (!dentro) setSoltando(false);
    };
    const sobre = (e: DragEvent) => {
      if (!temArquivo(e)) return;
      so(e);
      e.preventDefault();
    };
    const soltar = (e: DragEvent) => {
      if (!temArquivo(e)) return;
      e.preventDefault();
      so(e);
      dentro = 0;
      setSoltando(false);
      const arquivos = [...(e.dataTransfer?.files ?? [])];
      if (arquivos.length) agora.current(arquivos);
    };
    const eventos = [
      ['paste', colar],
      ['dragenter', entrar],
      ['dragleave', sair],
      ['dragover', sobre],
      ['drop', soltar],
    ] as const;
    for (const [nome, f] of eventos) window.addEventListener(nome, f as EventListener, primeiro);
    return () => {
      for (const [nome, f] of eventos) window.removeEventListener(nome, f as EventListener, primeiro);
      setSoltando(false);
    };
  }, [ativo, primeiro]);
  return soltando;
}

/** "29/11 14h05", no fuso de Brasília (também o histórico do filme, #216). */
export const quando = (iso: string) => {
  const d = new Date(iso);
  return `${d.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit' })} ${horaCurta(horaEmSaoPaulo(d))}`;
};

/** O quadradinho do arquivo que não é imagem: o ícone do tipo (o PDF em vermelho, o áudio, o vídeo, o documento) e, com
    `extensao`, a extensão embaixo do ícone. Nos anexos do card e no cartão do arquivo da conversa (#527). */
export function MiniaturaDoArquivo({ nome, mime = '', tam, extensao = false }: { nome: string; mime?: string; tam: number; extensao?: boolean }) {
  const tipo = tipoAceito(nome)?.tipo ?? 'documento';
  const icone = /^audio\//.test(mime) ? 'sonoplastia' : /^video\//.test(mime) ? 'filme' : 'arquivo';
  return (
    <span className={`cu-anexo-miniatura ${tipo}`}>
      <Icone nome={icone} tam={tam} />
      {extensao && <b>{tipo === 'pdf' ? 'PDF' : extensaoDoNome(nome).toUpperCase()}</b>}
    </span>
  );
}

interface Props {
  anexos: AnexoDoCard[];
  /** os nomes dos que estão subindo agora */
  subindo: readonly string[];
  /** quem mexe na Produção: anexa e tira (sem isso, só abre) */
  anexar?: (arquivos: File[]) => void;
  tirar?: (a: AnexoDoCard) => void;
  tentarDeNovo?: (a: AnexoDoCard) => void;
  /** em lista, uma linha por anexo (#260: a coluna estreita do card); sem isso, a grade das miniaturas */
  lista?: boolean;
}

export function AnexosDoCard({ anexos, subindo, anexar, tirar, tentarDeNovo, lista = false }: Props) {
  const seletor = useSeletorDeArquivos(anexar, false, ACEITAR_NO_SELETOR);
  const soltando = useAnexarNaJanela(!!anexar, (a) => anexar?.(a));
  const falhas = anexos.filter((a) => a.trelloFalhou);
  return (
    <>
      {anexos.length || subindo.length || anexar ? (
        <div className={`cu-anexos${lista ? ' lista' : ''}`}>
          <Vagas itens={anexos} chave={(a) => a.id} eixo={lista ? 'y' : 'x'}>
            {(a) => {
              const tipo = tipoAceito(a.nome)?.tipo ?? 'documento';
              return (
                <div className="cu-anexo" data-anexo={a.nome}>
                  <a className="cu-anexo-abrir" href={a.caminho} target="_blank" rel="noopener">
                    {tipo === 'imagem' ? (
                      <span className="cu-anexo-miniatura imagem">
                        <img src={a.caminho} alt="" loading="lazy" />
                      </span>
                    ) : (
                      <MiniaturaDoArquivo nome={a.nome} mime={a.mime} tam={lista ? 16 : 30} extensao={!lista} />
                    )}
                    <span className="cu-anexo-legenda">
                      <b>{a.nome}</b>
                      <span>{[a.quem, quando(a.em)].filter(Boolean).join(' · ')}</span>
                    </span>
                  </a>
                  {tirar && (
                    <button type="button" className="cu-anexo-tirar" aria-label={`Tirar o anexo ${a.nome}`} title="Tirar o anexo" onClick={() => tirar(a)}>
                      <Icone nome="lixo" tam={13} traco={2} />
                    </button>
                  )}
                </div>
              );
            }}
          </Vagas>
          {/* o que está subindo abre a vaga ao lado dos anexos e a fecha quando vira anexo (#261) */}
          <Vagas itens={subindo.map((n, i) => ({ n, k: `${n}#${subindo.slice(0, i).filter((x) => x === n).length}` }))} chave={(x) => x.k} eixo={lista ? 'y' : 'x'}>
            {({ n }) => (
            <div className="cu-anexo subindo" aria-busy="true">
              <span className="cu-anexo-miniatura documento">
                <Icone nome="subir" tam={lista ? 16 : 24} />
              </span>
              <span className="cu-anexo-legenda">
                <b>{n}</b>
                <span>guardando…</span>
              </span>
            </div>
            )}
          </Vagas>
          {anexar && (
            <button type="button" className={`cu-soltar${soltando ? ' sobre' : ''}`} data-soltar-aqui="" aria-label={conviteDeSoltar()} title="Anexar" onClick={seletor.abrir}>
              <Icone nome="mais" tam={lista ? 16 : 22} traco={2} />
            </button>
          )}
        </div>
      ) : (
        <Vazio pequeno>nenhum anexo</Vazio>
      )}
      {seletor.elemento}
      <Vagas itens={falhas} chave={(a) => a.id}>
        {(a) => (
        <p className="cu-anexo-falha" role="status" title={a.trelloFalhou}>
          <BolinhaDeEstado estado="falta" />
          <span>
            o Trello não recebeu <b>{a.nome}</b>; ficou só no PROMeiro
          </span>
          {tentarDeNovo && (
            <>
              <span aria-hidden="true">·</span>
              <button type="button" className="botao-texto" onClick={() => tentarDeNovo(a)}>
                tentar de novo
              </button>
            </>
          )}
        </p>
        )}
      </Vagas>
      {soltando && createPortal(<AvisoDeSoltar texto="Vai para os anexos do card: imagem, PDF ou documento" />, document.body)}
    </>
  );
}
