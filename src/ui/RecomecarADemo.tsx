import { useEffect, useRef, useState } from 'react';
import { esperarADemo, recomecarADemo } from '../dados/demonstracao';
import { Dobra } from './ArtesQueRecolhem';
import { dialogoDeCima, useFocoNoDialogo } from './porCima';

/** Volta ao começo depois de um recomeço: o Hoje, com tudo lido de novo. */
const voltarAoComeco = () => {
  location.assign('#/');
  location.reload();
};

/**
 * O Recomeçar da demonstração (#428, #586): só o administrador, no Sistema da Configuração e no menu do perfil, no
 * computador e no celular. A confirmação abre no lugar, porque não tem desfazer: o que foi feito na demonstração some,
 * para todo mundo. `noMenu`: o botão de texto do menu do perfil, no lugar do botão da seção.
 */
export function RecomecarADemo({ noMenu = false }: { noMenu?: boolean }) {
  const [fase, setFase] = useState<'parada' | 'confirmando' | 'recomecando'>('parada');
  const [falha, setFalha] = useState('');
  const recomecar = async () => {
    setFase('recomecando');
    setFalha('');
    try {
      await recomecarADemo();
      voltarAoComeco();
    } catch (e) {
      setFalha(e instanceof Error ? e.message : String(e));
      setFase('parada');
    }
  };
  return (
    <div className={`demo-recomecar${noMenu ? ' no-menu' : ''}`}>
      <button type="button" className={noMenu ? 'botao-texto' : 'botao'} data-demo="recomecar" aria-expanded={fase !== 'parada'} disabled={fase === 'recomecando'} onClick={() => setFase((f) => (f === 'parada' ? 'confirmando' : 'parada'))}>
        Recomeçar a demonstração
      </button>
      <Dobra dobrada={fase !== 'confirmando'}>
        <div className="demo-recomecar-confirmar" role="group" aria-label="Recomeçar a demonstração">
          <p className="demo-recomecar-estado">Tudo o que foi feito nesta demonstração some, para todo mundo que está nela. Não tem desfazer.</p>
          <div className="demo-recomecar-botoes">
            <button type="button" className="botao primario" data-demo="confirmar" onClick={() => void recomecar()}>
              Recomeçar agora
            </button>
            <button type="button" className="botao" onClick={() => setFase('parada')}>
              Cancelar
            </button>
          </div>
        </div>
      </Dobra>
      <Dobra dobrada={fase !== 'recomecando'}>
        <p className="demo-recomecar-estado" role="status" data-demo="recomecando">
          Recomeçando: pondo os dados de partida de novo…
        </p>
      </Dobra>
      {falha && (
        <p className="demo-recomecar-estado falta" role="alert">
          {falha}
        </p>
      )}
    </div>
  );
}

/**
 * O aviso de que a demonstração recomeçou (#586), por cima da tela de quem estava dentro em outra janela ou aparelho:
 * aparece antes de a tela mudar (as telas param de reler, `dados/eventos.ts`), e o "Ver do começo" espera os dados de
 * partida e volta ao Hoje. `por`: quem recomeçou (vazio, quando a página só soube pela rodada nova).
 */
export function AvisoDeQueRecomecou({ por }: { por: string }) {
  const [esperando, setEsperando] = useState(false);
  const [falha, setFalha] = useState('');
  const botao = useRef<HTMLButtonElement>(null);
  useEffect(() => botao.current?.focus(), []);
  const janela = useRef<HTMLDivElement>(null);
  useFocoNoDialogo(janela);
  // por cima de tudo e sem o que cancelar: o Esc não fecha o que está atrás dele
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && dialogoDeCima() === janela.current && e.stopImmediatePropagation();
    addEventListener('keydown', esc, true);
    return () => removeEventListener('keydown', esc, true);
  }, []);
  const ver = async () => {
    setEsperando(true);
    setFalha('');
    try {
      await esperarADemo();
      voltarAoComeco();
    } catch (e) {
      setFalha(e instanceof Error ? e.message : String(e));
      setEsperando(false);
    }
  };
  return (
    <div className="demo-recomecou-veu">
      <div ref={janela} tabIndex={-1} className="demo-recomecou" role="alertdialog" aria-modal="true" aria-labelledby="demo-recomecou-titulo" aria-describedby="demo-recomecou-texto">
        <h2 id="demo-recomecou-titulo">A demonstração recomeçou</h2>
        <p id="demo-recomecou-texto">{por ? `${por} recomeçou a demonstração.` : 'Alguém recomeçou a demonstração.'} O que foi feito nela sumiu, e os dados voltaram ao começo, contados a partir de hoje.</p>
        {falha && (
          <p className="demo-recomecar-estado falta" role="alert">
            {falha}
          </p>
        )}
        <div className="demo-recomecar-botoes">
          <button type="button" className="botao primario" ref={botao} data-demo="ver-do-comeco" disabled={esperando} onClick={() => void ver()}>
            {esperando ? 'Esperando os dados de partida…' : 'Ver do começo'}
          </button>
        </div>
      </div>
    </div>
  );
}
