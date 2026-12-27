/* O Montar a pauta na tela, com cada permissão (#373): quem tem só a pauta mexe nas claquetes, nos avisos e no recado,
   e vê as posições, a escala e as ausências só para ler; quem tem só a Escala da edição mexe nas posições, no
   "+ posição", no "Sem escala" e nas ausências, e vê as claquetes só para ler, sem a coluna das Produções, o recado,
   os avisos e a publicação. O Colar da planilha (as duas juntas) pede as duas. Nomes e claquetes fictícios. */
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DiaDaEscala } from '../src/modelo/escala';

const quem = vi.hoisted(() => ({ pode: { entra: true, pauta: true, escala: true, colar: true } }));
const DIA = '2026-11-27';
const diaLido = (): DiaDaEscala => ({
  dia: DIA,
  estado: 'rascunho',
  posicoes: [{ id: 'pos-1', turno: 'manha', editor: 'Rui Teixeira', ilha: '', horario: '6h às 15h', demandas: [{ id: 'd-1', texto: 'Noite de Gala 27/11' }], avisos: [{ id: 'a-1', texto: 'chega cedo' }] }],
  recado: 'recado de antes',
  semana: [{ dia: DIA, estado: 'rascunho' }],
  turnos: [{ id: 'manha', nome: 'Manhã', horario: '6h às 15h' }],
  editores: ['Rui Teixeira', 'Elis Furtado'],
  ilhas: [],
  costume: {},
  ocupadas: [],
  gravadoEm: null,
  gravadoPor: null,
  publicacao: null,
  historico: [],
  dispensadas: [],
  paraDistribuir: [],
  repetir: null,
  versao: 1,
});
const pedidos = vi.hoisted(() => ({ claquetes: 0, comAGradeNaTela: false }));
/** O aviso ao vivo de uma Produção, dado logo depois do primeiro pedido das claquetes. */
const aoVivo = vi.hoisted(() => ({ noPedido: false, avisar: () => {} }));
vi.mock('../src/dados/armazenamento', async (original) => ({
  ...(await original<object>()),
  noMontar: () => quem.pode,
  motivoDaClaquete: () => null,
  lerRascunhoDoDia: () => Promise.resolve(diaLido()),
  lerAsClaquetesDoMontar: () => (pedidos.claquetes++, (pedidos.comAGradeNaTela = !!document.querySelector('.montar-turno')), aoVivo.noPedido && pedidos.claquetes === 1 && queueMicrotask(() => aoVivo.avisar()), Promise.resolve({ dia: DIA, claquetes: [], deFora: [] })),
  lerAusencias: () => Promise.resolve({ dia: DIA, ausencias: [], fora: [], noPublicado: [], paraDistribuir: [] }),
  lerAFotoDoDia: () => Promise.resolve({ dia: DIA, foto: null, daFoto: null, diferencas: null }),
  gravarRascunhoDoDia: () => Promise.resolve(diaLido()),
}));
vi.mock('../src/ui/JuntosNoDia', async (original) => ({ ...(await original<object>()), useSalaDoDia: () => ({ outros: [], estarEm: () => {} }) }));

vi.mock('../src/ui/aoVivo', async (original) => ({
  ...(await original<object>()),
  useAoMudar: (interesse: { roteiros?: boolean } | null, reler: () => void) => void (interesse?.roteiros && (aoVivo.avisar = reler)),
}));

import { MontarPauta } from '../src/ui/MontarPauta';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let caixa: HTMLDivElement;
let raiz: Root;
beforeEach(() => {
  pedidos.claquetes = 0;
  aoVivo.noPedido = false;
  caixa = document.createElement('div');
  document.body.append(caixa);
  raiz = createRoot(caixa);
});
afterEach(() => {
  act(() => raiz.unmount());
  caixa.remove();
});

async function abrir(pode: typeof quem.pode) {
  quem.pode = pode;
  await act(async () => raiz.render(createElement(MontarPauta, { dia: DIA, irPara: () => {}, voltar: () => {} })));
  await act(async () => new Promise((ok) => setTimeout(ok, 20)));
}
const campo = (rotulo: string) => caixa.querySelector<HTMLInputElement | HTMLTextAreaElement>(`[aria-label="${rotulo}"]`)!;
const botao = (texto: string) => [...caixa.querySelectorAll('button')].find((b) => b.textContent?.includes(texto));
const caixaDaColuna = (rotulo: string) => caixa.querySelector(`section[aria-label="${rotulo}"]`);

describe('o Montar a pauta com cada permissão (#373)', () => {
  it('as claquetes das Produções são pedidas assim que o dia chega, uma vez, antes de a grade se desenhar', async () => {
    await abrir({ entra: true, pauta: true, escala: true, colar: true });
    expect(caixa.querySelector('.montar-turno')).not.toBeNull();
    expect(pedidos).toEqual({ claquetes: 1, comAGradeNaTela: false });
  });

  it('a Produção que muda antes de a grade se desenhar descarta o pedido adiantado: a lista é lida de novo', async () => {
    aoVivo.noPedido = true;
    await abrir({ entra: true, pauta: true, escala: true, colar: true });
    expect(pedidos).toEqual({ claquetes: 2, comAGradeNaTela: true });
  });

  it('só com a pauta: as claquetes, os avisos e o recado mudam; o editor, a ilha, o horário, o "+ posição" e a escala, não', async () => {
    await abrir({ entra: true, pauta: true, escala: false, colar: false });
    // o editor é a pílula, sem o "Trocar"
    expect(caixa.querySelector('.montar-quem .cu-pessoa')).not.toBeNull();
    expect(caixa.querySelector('.montar-trocar')).toBeNull();
    expect(campo('Ilha').readOnly).toBe(true);
    expect(campo('Horário').readOnly).toBe(true);
    expect(caixa.querySelector('.montar-tirar')).toBeNull();
    expect(botao('+ posição')).toBeUndefined();
    expect(botao('Colar da planilha')).toBeUndefined();
    expect(botao('+ marcar ausência')).toBeUndefined();
    // a sua parte
    expect(campo('Aviso').readOnly).toBe(false);
    expect((caixa.querySelector('.montar-recado textarea') as HTMLTextAreaElement).readOnly).toBe(false);
    expect(botao('+ aviso')).toBeDefined();
    expect(caixa.querySelector('.montar-mais-info')).not.toBeNull();
    expect(botao('Conferir e publicar')).toBeDefined();
    expect(caixaDaColuna('Para distribuir')).not.toBeNull();
    expect(pedidos.claquetes).toBe(1);
  });

  it('só com a Escala da edição: o editor, a ilha, o horário, o "+ posição" e as ausências mudam; as claquetes, os avisos, o recado e publicar, não', async () => {
    await abrir({ entra: true, pauta: false, escala: true, colar: false });
    expect(caixa.querySelector('.montar-trocar')).not.toBeNull();
    expect(campo('Ilha').readOnly).toBe(false);
    expect(campo('Horário').readOnly).toBe(false);
    expect(botao('+ posição')).toBeDefined();
    expect(botao('+ marcar ausência')).toBeDefined();
    // as claquetes ficam só para ler, como as de outra praça (#212), com o motivo dito uma vez na tela
    expect(caixa.querySelector('.montar-demanda.travada')).not.toBeNull();
    expect(caixa.querySelector('.montar-so-ler')?.textContent).toBe('As claquetes e os avisos são só para ler.');
    expect(caixa.querySelector('.montar-mais-info')).toBeNull();
    expect(campo('Aviso').readOnly).toBe(true);
    expect(botao('+ aviso')).toBeUndefined();
    expect((caixa.querySelector('.montar-recado textarea') as HTMLTextAreaElement).readOnly).toBe(true);
    expect(botao('Conferir e publicar')).toBeUndefined();
    expect(botao('Colar da planilha')).toBeUndefined();
    // sem a coluna das Produções (nem a leitura delas)
    expect(caixaDaColuna('Para distribuir')).toBeNull();
    expect(pedidos.claquetes).toBe(0);
  });

  it('com as duas: tudo, e o Colar da planilha', async () => {
    await abrir({ entra: true, pauta: true, escala: true, colar: true });
    expect(caixa.querySelector('.montar-trocar')).not.toBeNull();
    expect(campo('Aviso').readOnly).toBe(false);
    expect(botao('+ posição')).toBeDefined();
    expect(botao('Colar da planilha')).toBeDefined();
    expect(botao('Conferir e publicar')).toBeDefined();
  });
});
