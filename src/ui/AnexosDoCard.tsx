import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { AnexoDoCard } from '../dados/armazenamento';
import { ACEITAR_NO_SELETOR, tipoAceito } from '../modelo/anexosDoCard';
import { AvisoDeSoltar, BolinhaDeEstado, Vazio, useSeletorDeArquivos } from './pecas';
import { Icone } from './icones';
import { Vagas } from './vagas';
import { ehMac } from './util';

/* Os anexos do card aberto universal (#235; o protótipo aprovado): a imagem com a miniatura, o PDF e os outros
   documentos com o ícone, o nome e quem incluiu; o clique abre o arquivo (guardado pelo PROMeiro). No fim da grade, a
   área "Cole uma imagem · Ctrl+V ou solte um documento aqui", que também abre o seletor de arquivos (no celular, é por
   ela que o anexo entra). Com o card aberto, o Ctrl+V fora dos campos e o arquivo solto em qualquer lugar da janela
   (com o "Pode soltar" de sempre) vão para os anexos: a marca `data-soltar-aqui` tira o soltar da janela (os roteiros
   para a fila) do caminho. O Trello que não recebeu um anexo aparece embaixo, com o "tentar de novo". Com o `roteiro`
   (#252), o roteiro ligado vem antes de todos, na miniatura dos documentos: um atalho para a tela do roteiro, não um
   anexo de verdade (sem o ×, não conta nos anexos).
   #260: a zona de soltar é só o ícone de mais no cartão tracejado (o convite no `title` e no `aria-label`); com `lista`
   (a coluna estreita do card), os anexos são linhas (o ícone, o nome e quem mandou), o roteiro primeiro e a zona de
   soltar no fim. */

/** O convite da zona de soltar, no title e no aria-label (#260: nada de texto à vista): no toque, escolher o arquivo. */
function conviteDeSoltar(): string {
  const toque = typeof matchMedia === 'function' && matchMedia('(hover: none) and (pointer: coarse)').matches;
  return toque ? 'Escolher um arquivo: imagem, PDF ou documento' : `Cole uma imagem (${ehMac ? '⌘' : 'Ctrl'} + V) ou solte um documento aqui`;
}

/** O roteiro ligado ao card, como o primeiro dos anexos: o nome ("Roteiro · claquete · V2"), o redator, o dia e o
    link da tela do roteiro. */
export interface RoteiroNosAnexos {
  nome: string;
  quem: string;
  em: string;
  href: string;
}

/** O arquivo colado (Ctrl+V) ou solto na janela, enquanto `ativo`: devolve se há um arquivo sendo arrastado. */
export function useAnexarNaJanela(ativo: boolean, anexar: (arquivos: File[]) => void) {
  const [soltando, setSoltando] = useState(false);
  const agora = useRef(anexar);
  agora.current = anexar;
  useEffect(() => {
    if (!ativo) return;
    const emCampo = (alvo: EventTarget | null) => !!(alvo as HTMLElement | null)?.closest?.('input, textarea, select, [contenteditable="true"]');
    const colar = (e: ClipboardEvent) => {
      if (emCampo(e.target) || emCampo(document.activeElement)) return;
      const arquivos = [...(e.clipboardData?.files ?? [])];
      if (!arquivos.length) return;
      e.preventDefault();
      agora.current(arquivos);
    };
    let dentro = 0;
    const temArquivo = (e: DragEvent) => !!e.dataTransfer?.types.includes('Files');
    const entrar = (e: DragEvent) => {
      if (!temArquivo(e)) return;
      dentro++;
      setSoltando(true);
    };
    const sair = () => {
      dentro = Math.max(0, dentro - 1);
      if (!dentro) setSoltando(false);
    };
    const sobre = (e: DragEvent) => temArquivo(e) && e.preventDefault();
    const soltar = (e: DragEvent) => {
      if (!temArquivo(e)) return;
      e.preventDefault();
      dentro = 0;
      setSoltando(false);
      const arquivos = [...(e.dataTransfer?.files ?? [])];
      if (arquivos.length) agora.current(arquivos);
    };
    window.addEventListener('paste', colar);
    window.addEventListener('dragenter', entrar);
    window.addEventListener('dragleave', sair);
    window.addEventListener('dragover', sobre);
    window.addEventListener('drop', soltar);
    return () => {
      window.removeEventListener('paste', colar);
      window.removeEventListener('dragenter', entrar);
      window.removeEventListener('dragleave', sair);
      window.removeEventListener('dragover', sobre);
      window.removeEventListener('drop', soltar);
      setSoltando(false);
    };
  }, [ativo]);
  return soltando;
}

/** "29/11 14:05", no fuso de Brasília (também o histórico do filme, #216). */
export const quando = (iso: string) => new Date(iso).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).replace(',', '');

interface Props {
  anexos: AnexoDoCard[];
  /** os nomes dos que estão subindo agora */
  subindo: readonly string[];
  /** quem mexe na Produção: anexa e tira (sem isso, só abre) */
  anexar?: (arquivos: File[]) => void;
  tirar?: (a: AnexoDoCard) => void;
  tentarDeNovo?: (a: AnexoDoCard) => void;
  /** o roteiro ligado, antes de todos (#252); null sem roteiro */
  roteiro?: RoteiroNosAnexos | null;
  /** em lista, uma linha por anexo (#260: a coluna estreita do card); sem isso, a grade das miniaturas */
  lista?: boolean;
}

export function AnexosDoCard({ anexos, subindo, anexar, tirar, tentarDeNovo, roteiro = null, lista = false }: Props) {
  const seletor = useSeletorDeArquivos(anexar, false, ACEITAR_NO_SELETOR);
  const soltando = useAnexarNaJanela(!!anexar, (a) => anexar?.(a));
  const falhas = anexos.filter((a) => a.trelloFalhou);
  return (
    <>
      {anexos.length || subindo.length || anexar || roteiro ? (
        <div className={`cu-anexos${lista ? ' lista' : ''}`}>
          {roteiro && (
            <div className="cu-anexo roteiro" data-anexo={roteiro.nome}>
              <a className="cu-anexo-abrir" href={roteiro.href} title="Ver o roteiro">
                <span className="cu-anexo-miniatura roteiro">
                  <Icone nome="texto" tam={lista ? 16 : 30} />
                  {!lista && <b>ROTEIRO</b>}
                </span>
                <span className="cu-anexo-legenda">
                  <b>{roteiro.nome}</b>
                  <span>{[roteiro.quem, roteiro.em ? quando(roteiro.em) : ''].filter(Boolean).join(' · ')}</span>
                </span>
              </a>
            </div>
          )}
          <Vagas itens={anexos} chave={(a) => a.id} eixo={lista ? 'y' : 'x'}>
            {(a) => {
              const tipo = tipoAceito(a.nome)?.tipo ?? 'documento';
              return (
                <div className="cu-anexo" data-anexo={a.nome}>
                  <a className="cu-anexo-abrir" href={a.caminho} target="_blank" rel="noopener" title={`Abrir ${a.nome}`}>
                    {tipo === 'imagem' ? (
                      <span className="cu-anexo-miniatura imagem">
                        <img src={a.caminho} alt="" loading="lazy" />
                      </span>
                    ) : (
                      <span className={`cu-anexo-miniatura ${tipo}`}>
                        <Icone nome="arquivo" tam={lista ? 16 : 30} />
                        {!lista && <b>{tipo === 'pdf' ? 'PDF' : (/\.(\w+)$/.exec(a.nome)?.[1] ?? '').toUpperCase()}</b>}
                      </span>
                    )}
                    <span className="cu-anexo-legenda">
                      <b>{a.nome}</b>
                      <span>{[a.quem, quando(a.em)].filter(Boolean).join(' · ')}</span>
                    </span>
                  </a>
                  {tirar && (
                    <button type="button" className="cu-anexo-tirar" aria-label={`Tirar o anexo ${a.nome}`} title="Tirar o anexo" onClick={() => tirar(a)}>
                      <Icone nome="fechar" tam={13} traco={2} />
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
            <button type="button" className={`cu-soltar${soltando ? ' sobre' : ''}`} data-soltar-aqui="" aria-label={conviteDeSoltar()} title={conviteDeSoltar()} onClick={seletor.abrir}>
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
