import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { LIMITE_DA_VOZ, avisoDoMicrofone, duracaoEscrita, formatoDaVoz, nomeDaVoz } from '../modelo/arquivosDaConversa';
import { Icone } from './icones';
import { BolinhaDeEstado } from './pecas';
import './mensagemDeVoz.css';

/* A mensagem de voz da conversa do card (#529). O microfone, ao lado do clipe: um toque pede o acesso e começa a gravar,
   com o tempo correndo em cima do campo; outro toque para. A gravação para sozinha em 5 minutos, com um aviso. O que foi
   gravado segue o caminho dos arquivos: sobe e espera em cima do campo, com o player para ouvir e o × para descartar; o
   enviar manda. Na conversa, o player: o tocar e pausar, a barra e a duração, que vira o tempo que falta enquanto toca. */

/** Só um player toca por vez: o que começa pausa o outro. */
let tocandoAgora: HTMLAudioElement | null = null;

/** O tempo em segundos cheios (o relógio que corre não arredonda para cima). */
const cheio = (ms: number) => duracaoEscrita(Math.floor(ms / 1000) * 1000);

/**
 * O player da mensagem de voz (e de todo áudio da conversa). A `duracao` (ms) é a gravada com o arquivo: o webm do Chrome
 * não diz a dele. Sem ela (o áudio do clipe), vale a do arquivo.
 */
export function PlayerDeVoz({ src, duracao, nome }: { src: string; duracao?: number; nome: string }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [tocando, setTocando] = useState(false);
  const [posicao, setPosicao] = useState(0);
  const [doArquivo, setDoArquivo] = useState(0);
  const total = duracao || doArquivo;
  useEffect(() => {
    if (!tocando) return;
    let quadro = 0;
    const seguir = () => {
      if (audio.current) setPosicao(audio.current.currentTime * 1000);
      quadro = requestAnimationFrame(seguir);
    };
    quadro = requestAnimationFrame(seguir);
    return () => cancelAnimationFrame(quadro);
  }, [tocando]);
  useEffect(() => {
    const a = audio.current;
    return () => {
      if (tocandoAgora === a) tocandoAgora = null;
    };
  }, []);
  const alternar = () => {
    const a = audio.current;
    if (!a) return;
    if (a.paused) void a.play().catch(() => setTocando(false));
    else a.pause();
  };
  const onde = Math.min(posicao, total);
  const andou = total ? (onde / total) * 100 : 0;
  const rotulo = duracao ? `Mensagem de voz, ${duracaoEscrita(duracao)}` : nome;
  return (
    <div className={`player-de-voz${tocando ? ' tocando' : ''}`} role="group" aria-label={rotulo} title={duracao ? undefined : nome}>
      <button type="button" className="player-de-voz-tocar" aria-label={tocando ? 'Pausar' : 'Tocar'} title={tocando ? 'Pausar' : 'Tocar'} onClick={alternar}>
        <Icone nome={tocando ? 'pausa' : 'tocar'} tam={15} traco={2.4} />
      </button>
      <input
        type="range"
        className="player-de-voz-barra"
        min={0}
        max={Math.max(total, 1)}
        step={100}
        value={onde}
        aria-label="Posição"
        aria-valuetext={`${cheio(onde)} de ${duracaoEscrita(total)}`}
        style={{ '--andou': `${andou}%` } as CSSProperties}
        onChange={(e) => {
          const ms = Number(e.target.value);
          setPosicao(ms);
          if (audio.current) audio.current.currentTime = ms / 1000;
        }}
      />
      <span className="player-de-voz-tempo">{tocando || onde > 0 ? cheio(total - onde) : duracaoEscrita(total)}</span>
      <audio
        ref={audio}
        src={src}
        preload="metadata"
        onLoadedMetadata={(e) => Number.isFinite(e.currentTarget.duration) && setDoArquivo(e.currentTarget.duration * 1000)}
        onPlay={(e) => {
          if (tocandoAgora && tocandoAgora !== e.currentTarget) tocandoAgora.pause();
          tocandoAgora = e.currentTarget;
          setTocando(true);
        }}
        onPause={() => setTocando(false)}
        onEnded={() => {
          setTocando(false);
          setPosicao(0);
        }}
      />
    </div>
  );
}

export type EstadoDoGravador = 'parado' | 'pedindo' | 'gravando';

/**
 * O gravador da mensagem de voz: o `MediaRecorder` do navegador, no formato que ele oferece (`formatoDaVoz`). O `gravou`
 * recebe o arquivo e a duração (ms). O `aviso` é o do microfone negado ou ausente e o da parada dos 5 minutos, ao lado
 * do microfone (no celular, a conversa cobre o aviso do card). Sair da tela gravando descarta.
 */
export function useGravadorDeVoz(gravou: (arquivo: File, duracao: number) => void) {
  const [estado, setEstado] = useState<EstadoDoGravador>('parado');
  const [tempo, setTempo] = useState(0);
  const [aviso, setAviso] = useState('');
  const atual = useRef<{ gravador: MediaRecorder; relogio: number; descartar: boolean } | null>(null);
  const vivo = useRef(true);
  const deFora = useRef(gravou);
  deFora.current = gravou;
  const parar = useCallback((sozinha = false) => {
    const g = atual.current;
    if (!g || g.gravador.state === 'inactive') return;
    if (sozinha) setAviso(`A gravação chegou a ${duracaoEscrita(LIMITE_DA_VOZ)} e parou sozinha. Ouça antes de mandar.`);
    g.gravador.stop();
  }, []);
  useEffect(() => {
    vivo.current = true;
    return () => {
      vivo.current = false;
      const g = atual.current;
      if (!g) return;
      g.descartar = true;
      if (g.gravador.state !== 'inactive') g.gravador.stop();
    };
  }, []);
  async function comecar() {
    const formato = typeof MediaRecorder === 'undefined' ? null : formatoDaVoz((m) => MediaRecorder.isTypeSupported(m));
    setAviso('');
    if (!formato || !navigator.mediaDevices?.getUserMedia) return setAviso('Este navegador não grava áudio.');
    setEstado('pedindo');
    let fluxo: MediaStream;
    try {
      fluxo = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (e) {
      setEstado('parado');
      return setAviso(avisoDoMicrofone((e as Error)?.name ?? ''));
    }
    const soltar = () => fluxo.getTracks().forEach((t) => t.stop());
    if (!vivo.current) return soltar();
    const gravador = new MediaRecorder(fluxo, { mimeType: formato.mime });
    const partes: Blob[] = [];
    const inicio = performance.now();
    const g = { gravador, relogio: 0, descartar: false };
    gravador.ondataavailable = (e) => {
      if (e.data.size) partes.push(e.data);
    };
    gravador.onstop = () => {
      clearInterval(g.relogio);
      soltar();
      atual.current = null;
      if (g.descartar) return;
      setEstado('parado');
      setTempo(0);
      const duracao = Math.min(performance.now() - inicio, LIMITE_DA_VOZ);
      if (duracao < 500 || !partes.length) return setAviso('A gravação ficou curta demais: toque no microfone, fale e toque de novo para parar.');
      deFora.current(new File(partes, nomeDaVoz(new Date(), formato), { type: gravador.mimeType || formato.mime }), duracao);
    };
    g.relogio = window.setInterval(() => {
      const t = performance.now() - inicio;
      setTempo(Math.min(t, LIMITE_DA_VOZ));
      if (t >= LIMITE_DA_VOZ) parar(true);
    }, 250);
    atual.current = g;
    gravador.start();
    setTempo(0);
    setEstado('gravando');
  }
  return {
    estado,
    tempo,
    aviso,
    fecharAviso: () => setAviso(''),
    alternar() {
      if (estado === 'gravando') parar();
      else if (estado === 'parado') void comecar();
    },
  };
}

/** O microfone ao lado do campo (o mesmo botão do clipe): grava e, gravando, vira o parar. */
export function BotaoDoGravador({ estado, alternar }: { estado: EstadoDoGravador; alternar: () => void }) {
  const gravando = estado === 'gravando';
  const rotulo = gravando ? 'Parar a gravação' : 'Gravar uma mensagem de voz';
  return (
    <button type="button" className={`caixa-de-comentario-clipe botao-do-gravador${gravando ? ' gravando' : ''}`} aria-label={rotulo} title={rotulo} aria-pressed={gravando} disabled={estado === 'pedindo'} onClick={alternar}>
      <Icone nome={gravando ? 'parar' : 'microfone'} tam={18} traco={1.8} />
    </button>
  );
}

/** Em cima do campo: a gravação em andamento (a bolinha, "Gravando" e o tempo até o limite de 5 minutos) ou o aviso do
    gravador (o do card, `pa-recusa`), com o × que fecha. */
export function GravadorDeVoz({ estado, tempo, aviso, fecharAviso }: { estado: EstadoDoGravador; tempo: number; aviso?: string; fecharAviso?: () => void }) {
  if (estado !== 'gravando')
    return aviso ? (
      <p className="gravador-de-voz-aviso pa-recusa" role="alert">
        <BolinhaDeEstado estado="falta" />
        <span>{aviso}</span>
        {fecharAviso && (
          <button type="button" className="gravador-de-voz-fechar" aria-label="Fechar o aviso" title="Fechar o aviso" onClick={fecharAviso}>
            <Icone nome="fechar" tam={12} traco={2.2} />
          </button>
        )}
      </p>
    ) : null;
  return (
    <div className="gravador-de-voz" role="status">
      <BolinhaDeEstado estado="gravando" tam="ficha" />
      <span className="gravador-de-voz-rotulo">Gravando</span>
      <span className="gravador-de-voz-tempo" aria-hidden="true">
        {cheio(tempo)} <span>de {duracaoEscrita(LIMITE_DA_VOZ)}</span>
      </span>
    </div>
  );
}
