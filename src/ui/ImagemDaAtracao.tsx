import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { desfazerImagemDaAtracao, tirarImagemDaAtracao, trocarImagemDaAtracao } from '../dados/armazenamento';
import { useAnexarNaJanela } from './AnexosDoCard';
import { CapaDoBanco } from './GradeDoBanco';
import { AvisoDeSoltar, useSeletorDeArquivos } from './pecas';
import { TIPOS_DO_POSTER, emBase64 } from './PosterDaCampanha';
import { ehMac } from './util';

/* A imagem própria da atração (#514), na ficha: guardada no PROMeiro (não no Teable), como o pôster da campanha (#256).
   A capa quadrada (a `CapaDoBanco`: a imagem em cover centralizado, ou a capa reserva com o ícone e o nome); a original
   fica guardada, o quadrado é só na tela. Quem muda a atração clica na capa e abre a área tracejada (`cu-soltar`) para
   colar (Ctrl+V), soltar na janela (o `useAnexarNaJanela`, com o "Pode soltar") ou escolher a imagem, e o "Tirar a
   imagem"; trocar e tirar têm a caixinha do desfazer (`oferecer`). Sem a permissão, só a capa. */

/**
 * @param imagem o endereço da imagem (ausente sem ela)
 * @param mudou a imagem nova (null sem ela), depois de trocar, tirar ou desfazer
 * @param oferecer abre a caixinha do desfazer com a frase e o que desfaz
 */
export function ImagemDaAtracao({ id, nome, imagem, podeMudar, mudou, oferecer, avisar }: { id: string; nome: string; imagem?: string | null; podeMudar: boolean; mudou: (imagem: string | null) => void; oferecer: (texto: ReactNode, desfazer: () => void) => void; avisar: (texto: string) => void }) {
  const [aberto, setAberto] = useState(false);
  const [subindo, setSubindo] = useState(false);
  const desfazer = (mudanca: string) => () =>
    desfazerImagemDaAtracao(id, mudanca).then(
      (r) => mudou(r.imagem),
      (e) => avisar(`Não desfez: ${e instanceof Error ? e.message : 'o servidor não respondeu.'}`),
    );
  const trocar = async (arquivos: File[]) => {
    const arquivo = arquivos.find((a) => TIPOS_DO_POSTER.includes(a.type));
    if (!arquivo) return avisar('A imagem da atração é JPEG, PNG ou WebP.');
    if (subindo) return;
    setSubindo(true);
    try {
      const r = await trocarImagemDaAtracao(id, { mime: arquivo.type, dados: await emBase64(arquivo) });
      mudou(r.imagem);
      setAberto(false);
      oferecer(imagem ? <>Imagem de <b>{nome}</b> trocada.</> : <>Imagem posta em <b>{nome}</b>.</>, desfazer(r.mudanca));
    } catch (e) {
      avisar(`Não trocou a imagem: ${e instanceof Error ? e.message : 'o servidor não respondeu.'}`);
    } finally {
      setSubindo(false);
    }
  };
  const tirar = () =>
    tirarImagemDaAtracao(id).then(
      (r) => {
        mudou(null);
        setAberto(false);
        oferecer(<>Imagem de <b>{nome}</b> tirada.</>, desfazer(r.mudanca));
      },
      (e) => avisar(`Não tirou a imagem: ${e instanceof Error ? e.message : 'o servidor não respondeu.'}`),
    );
  const seletor = useSeletorDeArquivos((a) => void trocar(a), true, TIPOS_DO_POSTER.join(','));
  const soltando = useAnexarNaJanela(podeMudar && aberto, (a) => void trocar(a));
  // o Esc fecha a área (e não o card aberto)
  useEffect(() => {
    if (!aberto) return;
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && !e.defaultPrevented && (e.preventDefault(), e.stopPropagation(), setAberto(false));
    window.addEventListener('keydown', tecla, true);
    return () => window.removeEventListener('keydown', tecla, true);
  }, [aberto]);
  const capa = <CapaDoBanco imagem={imagem} icone="atracao" nome={nome} proporcao="quadrada" />;
  return (
    <div className="campo-cad cfg-atr-imagem">
      <span>
        Imagem <small>· quadrada no banco de atrações</small>
      </span>
      <div className="cfg-atr-imagem-linha">
        {podeMudar ? (
          <button type="button" className={`cfg-atr-imagem-capa${aberto ? ' aberto' : ''}`} aria-expanded={aberto} aria-label={imagem ? `Trocar a imagem de ${nome}` : `Pôr uma imagem em ${nome}`} title={imagem ? 'Trocar a imagem' : 'Pôr uma imagem'} onClick={() => setAberto((x) => !x)}>
            {capa}
          </button>
        ) : (
          <span className="cfg-atr-imagem-capa">{capa}</span>
        )}
        {podeMudar && aberto && (
          <span className="cfg-atr-imagem-area" role="group" aria-label="A imagem da atração">
            <button type="button" className={`cu-soltar cfg-atr-imagem-soltar${soltando ? ' sobre' : ''}`} data-soltar-aqui="" onClick={seletor.abrir} disabled={subindo} aria-busy={subindo || undefined}>
              <span className="no-computador">
                <b>{subindo ? 'Guardando a imagem…' : imagem ? 'Trocar a imagem' : 'Pôr uma imagem'}</b>
                <span>
                  cole (<kbd>{ehMac ? '⌘' : 'Ctrl'}</kbd>+<kbd>V</kbd>) ou solte a imagem aqui
                </span>
              </span>
              <span className="no-celular">
                <b>{subindo ? 'Guardando a imagem…' : 'Escolher a imagem'}</b>
                <span>JPEG, PNG ou WebP</span>
              </span>
            </button>
            <span className="cfg-atr-imagem-botoes">
              {imagem && (
                <button type="button" className="botao-texto" onClick={() => void tirar()} disabled={subindo}>
                  Tirar a imagem
                </button>
              )}
              <button type="button" className="botao-texto" onClick={() => setAberto(false)}>
                Fechar
              </button>
            </span>
          </span>
        )}
      </div>
      {seletor.elemento}
      {soltando && createPortal(<AvisoDeSoltar texto="Vira a imagem da atração: JPEG, PNG ou WebP" />, document.body)}
    </div>
  );
}
