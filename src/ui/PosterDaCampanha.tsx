import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { desfazerPosterDaCampanha, tirarPosterDaCampanha, trocarPosterDaCampanha } from '../dados/armazenamento';
import { tomDaCampanha } from '../modelo/campanhas';
import { useAnexarNaJanela } from './AnexosDoCard';
import { Icone } from './icones';
import { AvisoDeSoltar, useSeletorDeArquivos } from './pecas';
import { ehMac } from './util';
import './cardUniversal.css';

/* O pôster da campanha (#256): a imagem que a campanha ganha, no topo da página e como o ícone dela na lista; sem ele,
   o megafone no tom da campanha (o mesmo da etiqueta). Sobe como os anexos do card: colando (Ctrl+V), soltando na
   janela (com o "Pode soltar" de sempre) ou escolhendo o arquivo na área tracejada (`cu-soltar`); trocar e tirar têm a
   caixinha do desfazer. */

/** Os tipos de imagem que viram pôster (os mesmos que o servidor confere, os do pôster do filme e os da imagem da
    atração, #514). */
export const TIPOS_DO_POSTER = ['image/jpeg', 'image/png', 'image/webp'];

/** O arquivo em base64, sem o "data:…," da frente. */
export const emBase64 = (arquivo: File) =>
  new Promise<string>((ok, falhou) => {
    const leitor = new FileReader();
    leitor.onload = () => ok(String(leitor.result).replace(/^data:[^,]*,/, ''));
    leitor.onerror = () => falhou(leitor.error ?? new Error('não li o arquivo'));
    leitor.readAsDataURL(arquivo);
  });

/** O ícone da campanha: o pôster, ou o megafone no tom dela. `tam` é o lado do quadrado (o pôster fica em pé). */
export function IconeDaCampanha({ id, poster, tam = 'pagina' }: { id: string; poster?: string | null; tam?: 'pagina' | 'lista' }) {
  const [falhou, setFalhou] = useState(false);
  useEffect(() => setFalhou(false), [poster]);
  if (poster && !falhou)
    return (
      <span className={`camp-icone com-poster tam-${tam}`} aria-hidden="true">
        <img src={poster} alt="" onError={() => setFalhou(true)} />
      </span>
    );
  return (
    <span className={`camp-icone tam-${tam}`} data-tom={tomDaCampanha(id)} aria-hidden="true">
      <Icone nome="megafone" tam={tam === 'lista' ? 16 : 24} traco={1.8} />
    </span>
  );
}

/**
 * O pôster no topo da página: o ícone e, para quem mexe, o clique que abre a área de trocar (colar, soltar ou
 * escolher) e o "Tirar o pôster".
 * @param oferecer abre a caixinha do desfazer com a frase e o que desfaz
 * @param mudou o endereço novo (null sem pôster)
 */
export function PosterDaCampanha({ id, nome, poster, podeMudar, mudou, oferecer, avisar }: { id: string; nome: string; poster: string | null; podeMudar: boolean; mudou: (poster: string | null) => void; oferecer: (texto: ReactNode, desfazer: () => void) => void; avisar: (texto: string) => void }) {
  const [aberto, setAberto] = useState(false);
  const [subindo, setSubindo] = useState(false);
  const desfazer = (mudanca: string) => () =>
    desfazerPosterDaCampanha(id, mudanca).then(
      (r) => mudou(r.poster),
      (e) => avisar(`Não desfez: ${e instanceof Error ? e.message : 'o servidor não respondeu.'}`),
    );
  const trocar = async (arquivos: File[]) => {
    const arquivo = arquivos.find((a) => TIPOS_DO_POSTER.includes(a.type));
    if (!arquivo) return avisar('O pôster é uma imagem JPEG, PNG ou WebP.');
    if (subindo) return;
    setSubindo(true);
    try {
      const r = await trocarPosterDaCampanha(id, { mime: arquivo.type, dados: await emBase64(arquivo) });
      mudou(r.poster);
      setAberto(false);
      oferecer(poster ? 'Pôster trocado.' : 'Pôster posto.', desfazer(r.mudanca));
    } catch (e) {
      avisar(`Não trocou o pôster: ${e instanceof Error ? e.message : 'o servidor não respondeu.'}`);
    } finally {
      setSubindo(false);
    }
  };
  const tirar = () =>
    tirarPosterDaCampanha(id).then(
      (r) => {
        mudou(null);
        setAberto(false);
        oferecer('Pôster tirado.', desfazer(r.mudanca));
      },
      (e) => avisar(`Não tirou o pôster: ${e instanceof Error ? e.message : 'o servidor não respondeu.'}`),
    );
  const seletor = useSeletorDeArquivos((a) => void trocar(a), true, TIPOS_DO_POSTER.join(','));
  const soltando = useAnexarNaJanela(podeMudar && aberto, (a) => void trocar(a));
  // o Esc fecha a área
  useEffect(() => {
    if (!aberto) return;
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && !e.defaultPrevented && (e.preventDefault(), setAberto(false));
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [aberto]);
  const icone = <IconeDaCampanha id={id} poster={poster} />;
  if (!podeMudar) return icone;
  return (
    <span className="camp-poster">
      <button type="button" className={`camp-poster-botao${aberto ? ' aberto' : ''}`} aria-expanded={aberto} aria-label={poster ? `Trocar o pôster de ${nome}` : `Pôr um pôster em ${nome}`} title={poster ? 'Trocar o pôster' : 'Pôr um pôster'} onClick={() => setAberto((x) => !x)}>
        {icone}
      </button>
      {aberto && (
        <span className="camp-poster-area" role="group" aria-label="O pôster da campanha">
          <button type="button" className={`cu-soltar camp-poster-soltar${soltando ? ' sobre' : ''}`} data-soltar-aqui="" onClick={seletor.abrir} disabled={subindo} aria-busy={subindo || undefined}>
            <span className="no-computador">
              <b>{subindo ? 'Guardando o pôster…' : poster ? 'Trocar o pôster' : 'Pôr um pôster'}</b>
              <span>
                cole (<kbd>{ehMac ? '⌘' : 'Ctrl'}</kbd>+<kbd>V</kbd>) ou solte a imagem aqui
              </span>
            </span>
            <span className="no-celular">
              <b>{subindo ? 'Guardando o pôster…' : 'Escolher a imagem'}</b>
              <span>JPEG, PNG ou WebP</span>
            </span>
          </button>
          {poster && (
            <button type="button" className="botao-texto camp-poster-tirar" onClick={() => void tirar()} disabled={subindo}>
              Tirar o pôster
            </button>
          )}
          <button type="button" className="botao-texto" onClick={() => setAberto(false)}>
            Fechar
          </button>
          {seletor.elemento}
        </span>
      )}
      {soltando && createPortal(<AvisoDeSoltar texto="Vira o pôster da campanha: JPEG, PNG ou WebP" />, document.body)}
    </span>
  );
}
