import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { abrirRoteiro, gravacaoEmMemoria, marcaDeSalvo, textoEmMemoria, type OpcoesDoRoteiroAberto } from '../src/dados/roteiroAberto';
import { juntar, salaEmMemoria } from '../src/dados/colaboracao';
import { metaVazia, type Roteiro } from '../src/modelo/tipos';

/* O Roteiro aberto (#482, spec #478): o núcleo da sala ao vivo e da gravação, sem React, com a sala e a gravação em
   memória. */

const doc = (texto: string): Roteiro['doc'] => ({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: texto }] }] });
const roteiro = (extra: Partial<Roteiro> = {}): Roteiro => ({ id: 'r1', meta: { ...metaVazia(), titulo: 'Chamada' }, doc: doc('um'), revisao: 1, criadoEm: '2026-12-01T10:00:00.000Z', atualizadoEm: '2026-12-01T10:00:00.000Z', ...extra }) as Roteiro;
const LIA = { nome: 'Lia', email: 'lia@exemplo.com' };

/** Abre o roteiro com a gravação e o texto em memória; o roteiro gravado assina quem mexeu, como a revisão. */
function abrir(opcoes: Partial<OpcoesDoRoteiroAberto> = {}) {
  const gravacao = opcoes.gravacao ?? gravacaoEmMemoria();
  const texto = textoEmMemoria(doc('um'));
  const aberto = abrirRoteiro({
    inicial: roteiro(),
    sala: null,
    gravacao,
    escreve: true,
    espera: 500,
    montar: (base, mexeu) => ({ ...base, ...(mexeu ? { alteradoPor: LIA } : {}) }),
    ...opcoes,
  });
  aberto.ligarTexto(texto);
  return { aberto, gravacao: gravacao as ReturnType<typeof gravacaoEmMemoria>, texto };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('Roteiro aberto: quem mexeu e o salvar parado', () => {
  it('a mudança grava depois de 500 ms parado, assinada por quem mexeu', async () => {
    const { aberto, gravacao } = abrir();
    aberto.mudarMeta({ titulo: 'Novo' });
    expect(aberto.ler().salvamento).toBe('salvando');
    await vi.advanceTimersByTimeAsync(499);
    expect(gravacao.gravados).toEqual([]);
    await vi.advanceTimersByTimeAsync(1);
    expect(gravacao.gravados).toHaveLength(1);
    expect(gravacao.gravados[0].roteiro.meta.titulo).toBe('Novo');
    expect(gravacao.gravados[0].roteiro.alteradoPor).toEqual(LIA);
    expect(gravacao.gravados[0].automatico).toBe(false);
    expect(aberto.ler().salvamento).toBe('salvo');
  });

  it('cada mudança empurra a gravação: só grava parado, uma vez', async () => {
    const { aberto, gravacao } = abrir();
    aberto.textoMudou();
    await vi.advanceTimersByTimeAsync(300);
    aberto.textoMudou();
    await vi.advanceTimersByTimeAsync(300);
    aberto.mudarMeta({ titulo: 'Outro' });
    await vi.advanceTimersByTimeAsync(499);
    expect(gravacao.gravados).toEqual([]);
    await vi.advanceTimersByTimeAsync(1);
    expect(gravacao.gravados).toHaveLength(1);
  });

  it('o que muda enquanto a gravação vai e volta não fica salvo: grava na próxima', async () => {
    const { aberto, gravacao } = abrir();
    gravacao.segurar();
    aberto.mudarMeta({ titulo: 'A' });
    await vi.advanceTimersByTimeAsync(500);
    aberto.mudarMeta({ titulo: 'B' });
    gravacao.soltar();
    await vi.advanceTimersByTimeAsync(0);
    expect(aberto.ler().salvamento).toBe('salvando');
    await vi.advanceTimersByTimeAsync(500);
    expect(gravacao.gravados.map((g) => g.roteiro.meta.titulo)).toEqual(['A', 'B']);
    expect(aberto.ler().salvamento).toBe('salvo');
  });

  it('a meta mudada pelo app sozinho grava, mas não assina', async () => {
    const { aberto, gravacao } = abrir();
    aberto.mudarMeta({ revisar: [] }, { silencioso: true });
    await vi.advanceTimersByTimeAsync(500);
    expect(gravacao.gravados).toHaveLength(1);
    expect(gravacao.gravados[0].roteiro.alteradoPor).toBeUndefined();
    expect(aberto.mexeu()).toBe(false);
  });

  it('a gravação de quem ainda não mexeu vai como automática: o servidor não marca quem abriu como revisor (#638)', async () => {
    const { aberto, gravacao } = abrir();
    // o "o que pede revisão" recalculado ao abrir
    aberto.mudarMeta({ revisar: [] }, { silencioso: true });
    await vi.advanceTimersByTimeAsync(500);
    aberto.textoMudou();
    await vi.advanceTimersByTimeAsync(500);
    expect(gravacao.gravados.map((g) => g.automatico)).toEqual([true, false]);
  });

  it('a meta que chega (da sala, do servidor) não grava nem assina', async () => {
    const { aberto, gravacao } = abrir();
    aberto.receberMeta({ titulo: 'De outra pessoa' });
    expect(aberto.ler().meta.titulo).toBe('De outra pessoa');
    expect(aberto.ler().salvamento).toBe('salvo');
    await vi.advanceTimersByTimeAsync(1000);
    expect(gravacao.gravados).toEqual([]);
    expect(aberto.mexeu()).toBe(false);
  });

  it('a gravação que falha deixa o erro e avisa; a mudança seguinte tenta de novo', async () => {
    const aoFalhar = vi.fn();
    const { aberto, gravacao } = abrir({ aoFalhar });
    gravacao.falhar(new Error('Sem conexão.'));
    aberto.textoMudou();
    await vi.advanceTimersByTimeAsync(500);
    expect(aberto.ler().salvamento).toBe('erro');
    expect(aoFalhar).toHaveBeenCalledWith(new Error('Sem conexão.'));
    gravacao.falhar(null);
    aberto.textoMudou();
    await vi.advanceTimersByTimeAsync(500);
    expect(aberto.ler().salvamento).toBe('salvo');
  });

  it('quem não escreve não grava', async () => {
    const { aberto, gravacao } = abrir({ escreve: false });
    aberto.textoMudou();
    await vi.advanceTimersByTimeAsync(1000);
    aberto.sair();
    expect(gravacao.gravados).toEqual([]);
  });

  it('a espera é de cada tela', async () => {
    const { aberto, gravacao } = abrir({ espera: 600 });
    aberto.textoMudou();
    await vi.advanceTimersByTimeAsync(500);
    expect(gravacao.gravados).toEqual([]);
    await vi.advanceTimersByTimeAsync(100);
    expect(gravacao.gravados).toHaveLength(1);
  });
});

describe('Roteiro aberto: salvar ao sair', () => {
  it('com algo por gravar, grava de uma vez, com o marco', async () => {
    const { aberto, gravacao } = abrir();
    aberto.marcar('exportou');
    aberto.sair();
    expect(gravacao.gravados).toHaveLength(1);
    expect(gravacao.marcos()).toEqual(['exportou']);
    // a gravação parada não sai depois
    await vi.advanceTimersByTimeAsync(1000);
    expect(gravacao.gravados).toHaveLength(1);
  });

  it('sem ninguém ter mexido, ou já gravado, não grava', async () => {
    const { aberto, gravacao } = abrir();
    aberto.sair();
    expect(gravacao.gravados).toEqual([]);
    aberto.textoMudou();
    await vi.advanceTimersByTimeAsync(500);
    aberto.sair();
    expect(gravacao.gravados).toHaveLength(1);
  });
});

describe('Roteiro aberto: o marco', () => {
  it('o marco vai com a gravação seguinte, uma vez só', async () => {
    const { aberto, gravacao } = abrir();
    aberto.marcar('exportou');
    await vi.advanceTimersByTimeAsync(500);
    aberto.textoMudou();
    await vi.advanceTimersByTimeAsync(500);
    expect(gravacao.gravados.map((g) => g.marco)).toEqual(['exportou', undefined]);
  });

  it('o marco ainda não gravado grava antes de um novo tomar o lugar dele', async () => {
    const { aberto, gravacao } = abrir();
    aberto.marcar('exportou');
    aberto.marcar('exportou de novo');
    await vi.advanceTimersByTimeAsync(500);
    expect(gravacao.marcos()).toEqual(['exportou', 'exportou de novo']);
  });
});

describe('Roteiro aberto: restaurar e desfazer', () => {
  const V1 = { doc: doc('o texto da versão 1'), meta: { ...metaVazia(), titulo: 'Versão 1' } };

  it('restaurar põe o texto e a meta da versão, como um marco, e guarda o desfazer', async () => {
    const { aberto, gravacao, texto } = abrir({ gravacao: gravacaoEmMemoria({ 1: V1 }) });
    expect(await aberto.restaurar(1)).toBe(true);
    expect(texto.doc).toEqual(V1.doc);
    expect(aberto.ler().meta.titulo).toBe('Versão 1');
    expect(aberto.ler().volta).toMatchObject({ n: 1 });
    await vi.advanceTimersByTimeAsync(500);
    expect(gravacao.gravados).toHaveLength(1);
    expect(gravacao.gravados[0]).toMatchObject({ marco: 'restaurou a versão 1', roteiro: { doc: V1.doc, alteradoPor: LIA } });
  });

  it('restaurou e desfez antes da gravação: os dois marcos ficam, cada um com o seu texto (8fff656)', async () => {
    const { aberto, gravacao, texto } = abrir({ gravacao: gravacaoEmMemoria({ 1: V1 }) });
    await aberto.restaurar(1);
    aberto.desfazerAVolta();
    expect(texto.doc).toEqual(doc('um'));
    expect(aberto.ler().meta.titulo).toBe('Chamada');
    expect(aberto.ler().volta).toBeNull();
    await vi.advanceTimersByTimeAsync(500);
    expect(gravacao.marcos()).toEqual(['restaurou a versão 1', 'desfez a volta à versão 1']);
    expect(gravacao.gravados.map((g) => g.roteiro.doc)).toEqual([V1.doc, doc('um')]);
  });

  it('a versão que não veio não muda nada', async () => {
    const { aberto, gravacao, texto } = abrir();
    expect(await aberto.restaurar(7)).toBe(false);
    expect(texto.doc).toEqual(doc('um'));
    expect(aberto.ler().volta).toBeNull();
    await vi.advanceTimersByTimeAsync(1000);
    expect(gravacao.gravados).toEqual([]);
  });

  it('com a caixinha fechada, a volta não se desfaz mais', async () => {
    const { aberto, texto } = abrir({ gravacao: gravacaoEmMemoria({ 1: V1 }) });
    await aberto.restaurar(1);
    aberto.esquecerAVolta();
    aberto.desfazerAVolta();
    expect(texto.doc).toEqual(V1.doc);
  });
});

describe('Roteiro aberto: a sala ao vivo', () => {
  it('a meta mudada aqui chega ao colega pela sala', () => {
    const sala = salaEmMemoria();
    const colega = salaEmMemoria();
    juntar(sala, colega);
    const { aberto } = abrir({ sala });
    aberto.liberar();
    aberto.mudarMeta({ titulo: 'Junto', claquete: undefined });
    expect(colega.meta.get('titulo')).toBe('Junto');
    expect(colega.meta.has('claquete')).toBe(false);
  });

  it('antes de a sala liberar a folha, nada grava; ao liberar, o que mudou grava', async () => {
    const sala = salaEmMemoria();
    const { aberto, gravacao } = abrir({ sala });
    aberto.mudarMeta({ revisar: [] }, { silencioso: true });
    await vi.advanceTimersByTimeAsync(1000);
    aberto.sair();
    expect(gravacao.gravados).toEqual([]);
    aberto.liberar();
    await vi.advanceTimersByTimeAsync(500);
    expect(gravacao.gravados).toHaveLength(1);
  });

  it('na sala que grava, o texto e a meta vão por ela; por aqui, só o resto (quem vê)', async () => {
    const sala = salaEmMemoria();
    const { aberto, gravacao } = abrir({ sala, salaGrava: true });
    aberto.liberar();
    aberto.textoMudou();
    aberto.mudarMeta({ titulo: 'Pela sala' });
    await vi.advanceTimersByTimeAsync(1000);
    aberto.sair();
    expect(gravacao.gravados).toEqual([]);
    expect(sala.meta.get('titulo')).toBe('Pela sala');
    expect(aberto.ler().salvamento).toBe('salvo');
    aberto.mudou();
    await vi.advanceTimersByTimeAsync(500);
    expect(gravacao.gravados).toHaveLength(1);
  });

  it('sem sala (o modo navegador e o tour) é o mesmo núcleo, liberado desde o começo', async () => {
    const { aberto, gravacao } = abrir({ sala: null });
    aberto.mudarMeta({ titulo: 'No navegador' });
    await vi.advanceTimersByTimeAsync(500);
    expect(gravacao.gravados[0].roteiro.meta.titulo).toBe('No navegador');
  });
});

describe('Roteiro aberto: a revisão (#483)', () => {
  const V1 = { doc: doc('o texto da versão 1'), meta: { ...metaVazia(), titulo: 'Versão 1' } };
  /** a revisão: a sala ao vivo que não grava (o texto e a meta vão pela gravação daqui), liberada, com 500 ms */
  function abrirNaRevisao(opcoes: Partial<OpcoesDoRoteiroAberto> = {}) {
    const sala = salaEmMemoria();
    const colega = salaEmMemoria();
    juntar(sala, colega);
    const r = abrir({ sala, gravacao: gravacaoEmMemoria({ 1: V1 }), ...opcoes });
    r.aberto.liberar();
    return { ...r, colega };
  }

  it('restaurou e desfez antes da gravação: os dois marcos gravam por aqui, cada um com o seu texto, e a meta vai à sala (8fff656)', async () => {
    const { aberto, gravacao, texto, colega } = abrirNaRevisao();
    expect(await aberto.restaurar(1)).toBe(true);
    expect(colega.meta.get('titulo')).toBe('Versão 1');
    aberto.desfazerAVolta();
    expect(texto.doc).toEqual(doc('um'));
    expect(colega.meta.get('titulo')).toBe('Chamada');
    await vi.advanceTimersByTimeAsync(500);
    expect(gravacao.marcos()).toEqual(['restaurou a versão 1', 'desfez a volta à versão 1']);
    expect(gravacao.gravados.map((g) => [g.roteiro.doc, g.roteiro.meta.titulo])).toEqual([
      [V1.doc, 'Versão 1'],
      [doc('um'), 'Chamada'],
    ]);
    expect(gravacao.gravados.every((g) => g.roteiro.alteradoPor)).toBe(true);
  });

  it('o exportou não toma o lugar do restaurou ainda não gravado', async () => {
    const { aberto, gravacao } = abrirNaRevisao();
    await aberto.restaurar(1);
    aberto.marcar('exportou');
    await vi.advanceTimersByTimeAsync(500);
    expect(gravacao.marcos()).toEqual(['restaurou a versão 1', 'exportou']);
  });

  it('o que pede revisão, recalculado pelo app, grava sem assinar; e não grava de uma vez ao sair', async () => {
    const { aberto, gravacao } = abrirNaRevisao();
    aberto.mudarMeta({ revisar: ['arte sem tipo'] }, { silencioso: true });
    aberto.sair();
    expect(gravacao.gravados).toEqual([]);
    aberto.mudarMeta({ revisar: [] }, { silencioso: true });
    await vi.advanceTimersByTimeAsync(500);
    expect(gravacao.gravados).toHaveLength(1);
    expect(gravacao.gravados[0].roteiro.alteradoPor).toBeUndefined();
  });

  it('quem só lê exporta sem nada ficar por gravar: a marca continua salva', async () => {
    const { aberto, gravacao } = abrirNaRevisao({ escreve: false });
    aberto.marcar('exportou');
    aberto.mudou();
    expect(aberto.ler().salvamento).toBe('salvo');
    expect(aberto.mexeu()).toBe(false);
    await vi.advanceTimersByTimeAsync(1000);
    aberto.sair();
    expect(gravacao.gravados).toEqual([]);
  });
});

describe('Roteiro aberto: a marca de salvo', () => {
  it('junta a gravação daqui com a da sala: o erro e a falta de conexão vencem, depois o gravando', () => {
    expect(marcaDeSalvo('salvo', 'salvo')).toBe('salvo');
    expect(marcaDeSalvo('salvo', 'salvando')).toBe('salvando');
    expect(marcaDeSalvo('salvando', 'salvo')).toBe('salvando');
    expect(marcaDeSalvo('salvando', 'sem-conexao')).toBe('erro');
    expect(marcaDeSalvo('salvo', 'recusada')).toBe('erro');
    expect(marcaDeSalvo('erro', 'salvo')).toBe('erro');
  });
});

describe('Roteiro aberto: o texto trocado por fora', () => {
  it.each([409, 410])('a gravação recusada com %i: a tela lê de novo uma vez, sem aviso de falha, e nada mais se grava', async (status) => {
    const aoTrocar = vi.fn();
    const aoFalhar = vi.fn();
    const { aberto, gravacao } = abrir({ aoTrocar, aoFalhar });
    gravacao.falhar(Object.assign(new Error('recusado'), { status }));
    aberto.textoMudou();
    await vi.advanceTimersByTimeAsync(500);
    expect(aoTrocar).toHaveBeenCalledTimes(1);
    expect(aoFalhar).not.toHaveBeenCalled();
    const antes = gravacao.gravados.length;
    aberto.textoMudou();
    aberto.sair();
    aberto.largar();
    await vi.advanceTimersByTimeAsync(5000);
    expect(gravacao.gravados).toHaveLength(antes);
    expect(aoTrocar).toHaveBeenCalledTimes(1);
  });

  it('a sala encerrou com algo por gravar: grava antes de a tela ler de novo; sem nada, só lê', async () => {
    const vezes: string[] = [];
    const comTexto = abrir({ aoTrocar: () => vezes.push(`leu com ${comTexto.gravacao.gravados.length}`) });
    comTexto.aberto.textoMudou();
    comTexto.aberto.largar();
    await vi.advanceTimersByTimeAsync(0);
    const semNada = abrir({ aoTrocar: () => vezes.push(`leu com ${semNada.gravacao.gravados.length}`) });
    semNada.aberto.largar();
    await vi.advanceTimersByTimeAsync(0);
    expect(vezes).toEqual(['leu com 1', 'leu com 0']);
  });

  it('o servidor ainda não recebeu o que faltava: a tela não lê de novo, avisa uma vez e insiste até entregar', async () => {
    const aoTrocar = vi.fn();
    const aoFalhar = vi.fn();
    const { aberto, gravacao } = abrir({ aoTrocar, aoFalhar });
    aberto.textoMudou();
    gravacao.falhar(new Error('sem rede'));
    aberto.largar();
    await vi.advanceTimersByTimeAsync(11_000);
    expect(gravacao.gravados).toHaveLength(3);
    expect(aberto.ler().salvamento).toBe('erro');
    expect(aoFalhar).toHaveBeenCalledTimes(1);
    expect(aoTrocar).not.toHaveBeenCalled();
    gravacao.falhar(Object.assign(new Error('recusado'), { status: 410 }));
    await vi.advanceTimersByTimeAsync(5000);
    expect(aoTrocar).toHaveBeenCalledTimes(1);
  });

  it('quem sai antes de o servidor receber tenta uma última vez, e para', async () => {
    const { aberto, gravacao } = abrir();
    aberto.textoMudou();
    gravacao.falhar(new Error('sem rede'));
    aberto.largar();
    await vi.advanceTimersByTimeAsync(0);
    aberto.sair();
    await vi.advanceTimersByTimeAsync(30_000);
    expect(gravacao.gravados).toHaveLength(2);
  });
});

describe('Roteiro aberto: o texto do colega que espera a composição', () => {
  /** O texto com uma mudança de colega esperando fora do documento. */
  const comAlgoEsperando = () => {
    const r = abrir({ gravacao: gravacaoEmMemoria({ 1: { doc: doc('antigo'), meta: metaVazia() } }) });
    const espera = { texto: 'um BETO' as string | null };
    r.aberto.ligarTexto(
      Object.assign(r.texto, {
        esperando: () => espera.texto !== null,
        soltar: () => {
          if (espera.texto !== null) r.texto.doc = doc(espera.texto);
          espera.texto = null;
        },
      }),
    );
    return r;
  };
  const gravados = (g: ReturnType<typeof gravacaoEmMemoria>) => g.gravados.map((x) => x.roteiro.doc);

  it('a gravação com espera aguarda o que o colega mudou entrar', async () => {
    const { aberto, gravacao, texto } = comAlgoEsperando();
    aberto.textoMudou();
    await vi.advanceTimersByTimeAsync(3000);
    expect(gravados(gravacao)).toEqual([]);
    expect(aberto.ler().salvamento).toBe('salvando');
    (texto as unknown as { soltar: () => void }).soltar();
    await vi.advanceTimersByTimeAsync(500);
    expect(gravados(gravacao)).toEqual([doc('um BETO')]);
    expect(aberto.ler().salvamento).toBe('salvo');
  });

  it.each([
    ['o Ctrl+S', (a: ReturnType<typeof abrir>['aberto']) => a.gravarJa()],
    ['sair da tela', (a: ReturnType<typeof abrir>['aberto']) => a.sair()],
    ['a versão nova que toma o lugar', (a: ReturnType<typeof abrir>['aberto']) => a.largar()],
  ])('%s não espera, e leva o que o colega mudou', (_nome, fazer) => {
    const { aberto, gravacao } = comAlgoEsperando();
    aberto.textoMudou();
    fazer(aberto);
    expect(gravados(gravacao)).toEqual([doc('um BETO')]);
  });

  it('o marco que grava antes do novo, e o desfazer da volta a uma versão, levam o que o colega mudou', async () => {
    const { aberto, gravacao } = comAlgoEsperando();
    aberto.marcar('exportou');
    await aberto.restaurar(1);
    aberto.desfazerAVolta();
    await vi.advanceTimersByTimeAsync(500);
    expect(gravados(gravacao)).toEqual([doc('um BETO'), doc('antigo'), doc('um BETO')]);
  });

  it('o que se desenha não mexe no que espera; o que se envia ou se exporta leva', () => {
    const { aberto } = comAlgoEsperando();
    expect(aberto.naTela().doc).toEqual(doc('um'));
    expect(aberto.roteiro().doc).toEqual(doc('um BETO'));
  });
});
