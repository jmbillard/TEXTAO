import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/* #645: as caixinhas do Desfazer do Enviar, do Mandar para aprovar e do Reprovar, que moram no App. */

const dados = vi.hoisted(() => ({ desfazerOEnvio: vi.fn(), desfazerNaAprovacao: vi.fn(), lerOEnvio: vi.fn(), lerAprovacao: vi.fn(), trello: true }));
vi.mock('../src/dados/armazenamento', async (original) => ({
  ...(await original<typeof import('../src/dados/armazenamento')>()),
  desfazerOEnvio: dados.desfazerOEnvio,
  desfazerNaAprovacao: dados.desfazerNaAprovacao,
  lerOEnvio: dados.lerOEnvio,
  lerAprovacao: dados.lerAprovacao,
  temConector: () => dados.trello,
}));
const { useDesfazerOMandar } = await import('../src/ui/desfazerOMandar');
const { CaixinhaDoDesfazer, PRAZO_DO_DESFAZER } = await import('../src/ui/desfazer');

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let raiz: Root;
let oferecer: ReturnType<typeof useDesfazerOMandar>['oferecer'];
const avisar = vi.fn();
const voltarAo = vi.fn();
function App() {
  const mandados = useDesfazerOMandar({ avisar, voltarAo });
  oferecer = mandados.oferecer;
  return createElement(CaixinhaDoDesfazer, { caixinhas: mandados.caixinhas });
}
/** As frases à vista; a caixinha que sai fecha a vaga com a animação. */
const frases = () => mandadosNaTela().map((el) => el.textContent ?? '');
const mandadosNaTela = () => [...document.querySelectorAll('.desfazer')].filter((el) => !el.closest('[inert], .saindo'));
const passar = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const desfazer = (nome: string) =>
  act(async () => {
    mandadosNaTela().find((el) => el.textContent?.includes(nome))!.querySelector<HTMLButtonElement>('.desfazer-botao')!.click();
  });
const semRede = () => new Error('Sem conexão. Tente de novo quando a internet voltar.');
const recusa = (erro: string) => Object.assign(new Error(erro), { status: 409 });
const envio = (n: number) => ({ id: `r${n}`, nome: `CHAMADA_${n}`, oque: 'envio' as const });

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  dados.trello = true;
  dados.desfazerOEnvio.mockResolvedValue(undefined);
  dados.desfazerNaAprovacao.mockResolvedValue(undefined);
  dados.lerOEnvio.mockResolvedValue({ estado: 'criado' });
  raiz = createRoot(document.body.appendChild(document.createElement('div')));
  act(() => raiz.render(createElement(App)));
});
afterEach(() => {
  act(() => raiz.unmount());
  document.body.innerHTML = '';
  vi.useRealTimers();
});

describe('o Desfazer do Mandar (#645)', () => {
  it('dois envios seguidos: duas caixinhas, e cada Desfazer é do roteiro dela', async () => {
    act(() => oferecer(envio(1)));
    act(() => oferecer(envio(2)));
    expect(frases()).toHaveLength(2);
    await desfazer('CHAMADA_1');
    expect(dados.desfazerOEnvio.mock.calls).toEqual([['r1']]);
    expect(voltarAo).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ id: 'r1' }));
    await passar(1000);
    expect(frases()).toHaveLength(1);
    expect(frases()[0]).toContain('CHAMADA_2');
  });

  it('o mesmo roteiro mandado de novo troca a caixinha dele', () => {
    act(() => oferecer(envio(1)));
    act(() => oferecer(envio(1)));
    expect(frases()).toHaveLength(1);
  });

  it('a frase diz para onde foi', () => {
    act(() => oferecer(envio(1)));
    expect(frases()[0]).toContain('vai para o Trello.');
    dados.trello = false;
    act(() => oferecer(envio(1)));
    expect(frases()[0]).toContain('vai para a Produção.');
    act(() => oferecer({ id: 'r1', nome: 'Um', oque: 'aprovacao' }));
    expect(frases()[0]).toContain('foi para aprovação.');
    act(() => oferecer({ id: 'r1', nome: 'Um', oque: 'reprovacao' }));
    expect(frases()[0]).toContain('voltou para corrigir.');
  });

  it('o Mandar para aprovar e o Reprovar desfazem o passo da aprovação', async () => {
    act(() => oferecer({ id: 'r1', nome: 'Um', oque: 'reprovacao' }));
    await desfazer('Um');
    expect(dados.desfazerNaAprovacao).toHaveBeenCalledExactlyOnceWith('r1');
    expect(dados.desfazerOEnvio).not.toHaveBeenCalled();
    expect(voltarAo).toHaveBeenCalledOnce();
  });

  it('tarde demais: diz o motivo e não sai da tela', async () => {
    dados.desfazerOEnvio.mockRejectedValue(recusa('Não deu mais tempo de desfazer: o roteiro já foi enviado.'));
    act(() => oferecer(envio(1)));
    await desfazer('CHAMADA_1');
    expect(avisar).toHaveBeenCalledWith('Não deu mais tempo de desfazer: o roteiro já foi enviado.');
    expect(voltarAo).not.toHaveBeenCalled();
  });

  it('passado o prazo, o que deu certo fica quieto e o erro é contado', async () => {
    act(() => oferecer(envio(1)));
    await passar(PRAZO_DO_DESFAZER + 3000);
    expect(frases()).toHaveLength(0);
    expect(avisar).not.toHaveBeenCalled();
    dados.lerOEnvio.mockResolvedValueOnce({ estado: 'enviando' }).mockResolvedValue({ estado: 'erro', erro: 'o servidor não respondeu' });
    act(() => oferecer(envio(2)));
    await passar(PRAZO_DO_DESFAZER + 5000);
    expect(avisar).toHaveBeenCalledOnce();
    expect(avisar.mock.calls[0][0]).toMatch(/^CHAMADA_2: /);
  });

  it('o reenvio ao card que já existia que falha é contado, mesmo com o envio de antes valendo', async () => {
    dados.lerOEnvio.mockResolvedValue({ estado: 'enviado', url: 'u', volta: { estado: 'erro', erro: 'o card não respondeu' } });
    act(() => oferecer(envio(1)));
    await passar(PRAZO_DO_DESFAZER + 3000);
    expect(avisar).toHaveBeenCalledExactlyOnceWith('CHAMADA_1: Não foi para o Trello: o card não respondeu');
  });
});

describe('o Desfazer sem rede (#645)', () => {
  it('a caixinha fica e tenta de novo; quando a rede volta no prazo, desfaz', async () => {
    dados.desfazerOEnvio.mockRejectedValueOnce(semRede()).mockRejectedValueOnce(semRede()).mockResolvedValue({ desfeito: true });
    act(() => oferecer(envio(1)));
    await desfazer('CHAMADA_1');
    expect(frases()[0]).toMatch(/sem conexão/i);
    expect(avisar).not.toHaveBeenCalled();
    await passar(3000);
    expect(voltarAo).toHaveBeenCalledOnce();
    expect(frases()).toHaveLength(0);
  });

  it('sem rede até o fim do prazo: não diz que desfez nem que foi; quando a rede volta, conta o que houve', async () => {
    dados.desfazerOEnvio.mockRejectedValue(semRede());
    dados.lerOEnvio.mockRejectedValue(semRede());
    act(() => oferecer(envio(1)));
    await desfazer('CHAMADA_1');
    await passar(12_000);
    expect(frases()).toHaveLength(0);
    expect(avisar).toHaveBeenCalledExactlyOnceWith('CHAMADA_1: sem conexão, ainda não sei se deu para desfazer. Aviso quando a internet voltar.');
    dados.lerOEnvio.mockResolvedValue({ estado: 'enviado', url: 'u', volta: { estado: 'enviado', url: 'u' } });
    await passar(3000);
    expect(avisar).toHaveBeenLastCalledWith('CHAMADA_1: não deu tempo de desfazer. Foi para o Trello.');
    expect(voltarAo).not.toHaveBeenCalled();
  });

  it('a resposta se perdeu, mas o servidor desfez: conta que desfez', async () => {
    dados.desfazerOEnvio.mockRejectedValue(semRede());
    dados.lerOEnvio.mockRejectedValue(semRede());
    act(() => oferecer(envio(1)));
    await desfazer('CHAMADA_1');
    await passar(12_000);
    dados.lerOEnvio.mockResolvedValue(null);
    await passar(3000);
    expect(avisar).toHaveBeenLastCalledWith('CHAMADA_1: desfeito, o roteiro não foi enviado.');
  });

  it('o da aprovação também: conta se o passo saiu ou ficou', async () => {
    dados.desfazerNaAprovacao.mockRejectedValue(semRede());
    dados.lerAprovacao.mockResolvedValueOnce({ aprovacao: null }).mockResolvedValue({ aprovacao: { estado: 'para-corrigir' } });
    act(() => oferecer({ id: 'r1', nome: 'Um', oque: 'aprovacao' }));
    await desfazer('Um');
    await passar(20_000);
    expect(avisar).toHaveBeenLastCalledWith('Um: desfeito, o roteiro não foi para aprovação.');
    act(() => oferecer({ id: 'r1', nome: 'Um', oque: 'reprovacao' }));
    await desfazer('Um');
    await passar(20_000);
    expect(avisar).toHaveBeenLastCalledWith('Um: não deu tempo de desfazer, o roteiro voltou para corrigir.');
  });

  it('o × enquanto tenta fecha a caixinha, e a tentativa segue até saber', async () => {
    dados.desfazerOEnvio.mockRejectedValueOnce(semRede()).mockResolvedValue({ desfeito: true });
    act(() => oferecer(envio(1)));
    await desfazer('CHAMADA_1');
    act(() => mandadosNaTela()[0].querySelector<HTMLButtonElement>('.desfazer-fechar')!.click());
    await passar(3000);
    expect(voltarAo).not.toHaveBeenCalled();
    expect(avisar).toHaveBeenCalledExactlyOnceWith('CHAMADA_1: desfeito, o roteiro não foi enviado.');
  });
});
