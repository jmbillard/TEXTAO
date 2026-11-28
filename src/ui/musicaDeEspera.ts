/* A musiquinha de espera (#203): uma bossinha de elevador original, feita no navegador com o WebAudio (osciladores e um
   chiado de chocalho), em loop curto de quatro compassos e volume baixo. Nada de música existente nem de arquivo de
   áudio. A partitura é dado (testada à parte); o motor só a toca, com o agendamento adiantado de sempre do WebAudio. */

/** O andamento, em batidas por minuto (uma bossa calma). */
export const ANDAMENTO = 88;
/** Quantas batidas tem o loop: quatro compassos de quatro. */
export const BATIDAS_DO_LOOP = 16;
/** O volume de tudo: baixo, para tocar ao fundo. */
export const VOLUME = 0.07;

/** Uma nota: quando começa (em batidas, desde o começo do loop), quanto dura (em batidas) e a altura (MIDI). */
export interface Nota {
  em: number;
  dura: number;
  altura: number;
}

/** A frequência de uma altura MIDI (o lá 69 = 440 Hz). */
export const frequencia = (altura: number) => 440 * 2 ** ((altura - 69) / 12);

/* A harmonia: ii–V–I–VI em dó (Dm9, G13, Cmaj9, A7♭9), um acorde por compasso, as vozes perto umas das outras. */
const ACORDES: number[][] = [
  [50, 53, 57, 60, 64], // Dm9: ré fá lá dó mi
  [43, 53, 57, 59, 64], // G13: sol fá lá si mi
  [48, 52, 55, 59, 62], // Cmaj9: dó mi sol si ré
  [45, 52, 55, 58, 61], // A7(♭9): lá mi sol si♭ dó♯
];

/** Os acordes do teclado, no ritmo da bossa: a batida do um e a antecipação do "e" do dois, em cada compasso. */
export const ACORDES_DO_LOOP: Nota[] = ACORDES.flatMap((acorde, c) =>
  [
    { em: 0, dura: 1.2 },
    { em: 1.5, dura: 0.9 },
    { em: 2.5, dura: 1.3 },
  ].flatMap((g) => acorde.slice(1).map((altura) => ({ em: c * 4 + g.em, dura: g.dura, altura }))),
);

/** O baixo: a fundamental no um, a quinta no três (com a passagem do "e" do dois), uma oitava abaixo. */
export const BAIXO_DO_LOOP: Nota[] = ACORDES.flatMap((acorde, c) => {
  const raiz = acorde[0] - 12;
  return [
    { em: c * 4, dura: 1.4, altura: raiz },
    { em: c * 4 + 1.5, dura: 0.4, altura: raiz + 7 },
    { em: c * 4 + 2, dura: 1.4, altura: raiz + 7 },
    { em: c * 4 + 3.5, dura: 0.4, altura: raiz },
  ];
});

/** A melodia, original: uma frase que sobe e respira, em cima de cada acorde. */
export const MELODIA_DO_LOOP: Nota[] = [
  // Dm9
  { em: 0.5, dura: 0.5, altura: 76 },
  { em: 1, dura: 0.5, altura: 77 },
  { em: 1.5, dura: 1.5, altura: 81 },
  { em: 3.5, dura: 0.5, altura: 79 },
  // G13
  { em: 4, dura: 1, altura: 77 },
  { em: 5, dura: 0.5, altura: 76 },
  { em: 5.5, dura: 2, altura: 74 },
  // Cmaj9
  { em: 8.5, dura: 0.5, altura: 72 },
  { em: 9, dura: 0.5, altura: 74 },
  { em: 9.5, dura: 1, altura: 76 },
  { em: 10.5, dura: 1.5, altura: 79 },
  // A7(♭9)
  { em: 12.5, dura: 0.5, altura: 78 },
  { em: 13, dura: 0.5, altura: 76 },
  { em: 13.5, dura: 0.5, altura: 73 },
  { em: 14, dura: 1.5, altura: 76 },
];

/** O chocalho: as colcheias, com o acento no contratempo, como na bossa. */
export const CHOCALHO_DO_LOOP: { em: number; forte: boolean }[] = Array.from({ length: BATIDAS_DO_LOOP * 2 }, (_, i) => ({ em: i / 2, forte: i % 2 === 1 }));

type Contexto = AudioContext;
type Som = { saida: GainNode; ruido: AudioBuffer };

/** Uma voz com o envelope macio (ataque curto, queda até o fim da nota). */
function voz(ctx: Contexto, som: Som, { tipo, altura, quando, dura, volume, filtro }: { tipo: OscillatorType; altura: number; quando: number; dura: number; volume: number; filtro?: number }) {
  const osc = ctx.createOscillator();
  osc.type = tipo;
  osc.frequency.value = frequencia(altura);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, quando);
  g.gain.linearRampToValueAtTime(volume, quando + 0.02);
  g.gain.exponentialRampToValueAtTime(Math.max(volume * 0.4, 0.0001), quando + dura * 0.6);
  g.gain.exponentialRampToValueAtTime(0.0001, quando + dura);
  let ultimo: AudioNode = osc;
  if (filtro) {
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = filtro;
    osc.connect(f);
    ultimo = f;
  }
  ultimo.connect(g);
  g.connect(som.saida);
  osc.start(quando);
  osc.stop(quando + dura + 0.05);
}

function chocalho(ctx: Contexto, som: Som, quando: number, forte: boolean) {
  const fonte = ctx.createBufferSource();
  fonte.buffer = som.ruido;
  const f = ctx.createBiquadFilter();
  f.type = 'highpass';
  f.frequency.value = 6500;
  const g = ctx.createGain();
  const v = forte ? 0.22 : 0.1;
  g.gain.setValueAtTime(v, quando);
  g.gain.exponentialRampToValueAtTime(0.0001, quando + 0.06);
  fonte.connect(f);
  f.connect(g);
  g.connect(som.saida);
  fonte.start(quando);
  fonte.stop(quando + 0.08);
}

/** Toca um loop inteiro a partir de `inicio` (segundos no relógio do contexto). */
function tocarLoop(ctx: Contexto, som: Som, inicio: number) {
  const s = 60 / ANDAMENTO;
  for (const n of ACORDES_DO_LOOP) voz(ctx, som, { tipo: 'triangle', altura: n.altura, quando: inicio + n.em * s, dura: n.dura * s, volume: 0.12, filtro: 1800 });
  for (const n of BAIXO_DO_LOOP) voz(ctx, som, { tipo: 'sine', altura: n.altura, quando: inicio + n.em * s, dura: n.dura * s, volume: 0.5 });
  for (const n of MELODIA_DO_LOOP) voz(ctx, som, { tipo: 'sine', altura: n.altura, quando: inicio + n.em * s, dura: n.dura * s, volume: 0.22 });
  for (const c of CHOCALHO_DO_LOOP) chocalho(ctx, som, inicio + c.em * s, c.forte);
}

/** O que a tela de espera controla: tocar e parar (parar desliga o volume devagar e fecha o contexto). */
export interface Vitrola {
  parar: () => void;
}

/**
 * Começa a musiquinha. Só funciona depois de um gesto da pessoa (o navegador não deixa tocar antes); sem WebAudio,
 * devolve null. Agenda cada loop um pouco antes do fim do anterior, até parar.
 */
export function tocarMusiquinha(): Vitrola | null {
  const Ctx = typeof window !== 'undefined' ? (window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext) : undefined;
  if (!Ctx) return null;
  let ctx: Contexto;
  try {
    ctx = new Ctx();
  } catch {
    return null;
  }
  const saida = ctx.createGain();
  saida.gain.setValueAtTime(0, ctx.currentTime);
  saida.gain.linearRampToValueAtTime(VOLUME, ctx.currentTime + 1.2);
  saida.connect(ctx.destination);
  const ruido = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.1), ctx.sampleRate);
  const dados = ruido.getChannelData(0);
  for (let i = 0; i < dados.length; i++) dados[i] = Math.random() * 2 - 1;
  const som = { saida, ruido };
  const duracao = (BATIDAS_DO_LOOP * 60) / ANDAMENTO;
  let proximo = ctx.currentTime + 0.1;
  const agendar = () => {
    while (proximo < ctx.currentTime + 1.5) {
      tocarLoop(ctx, som, proximo);
      proximo += duracao;
    }
  };
  agendar();
  const relogio = setInterval(agendar, 500);
  return {
    parar() {
      clearInterval(relogio);
      const agora = ctx.currentTime;
      saida.gain.cancelScheduledValues(agora);
      saida.gain.setValueAtTime(saida.gain.value, agora);
      saida.gain.linearRampToValueAtTime(0, agora + 0.4);
      setTimeout(() => void ctx.close().catch(() => {}), 500);
    },
  };
}
