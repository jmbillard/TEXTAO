import { afterEach, describe, expect, it, vi } from 'vitest';
import { esquecerToursVistosNoNavegador, marcarTourVistoNoNavegador, recomecarADemo, toursVistosNoNavegador } from '../src/dados/demonstracao';

/* Na demonstração (#579), o "visto" do tour é do visitante, guardado no navegador, e não da pessoa fictícia. */

afterEach(() => {
  localStorage.clear();
  vi.unstubAllGlobals();
});

describe('os tours vistos no navegador do visitante (#579)', () => {
  it('começa sem nenhum, e guarda cada tela uma vez', () => {
    expect(toursVistosNoNavegador()).toEqual([]);
    marcarTourVistoNoNavegador('hoje');
    marcarTourVistoNoNavegador('roteiros');
    marcarTourVistoNoNavegador('hoje');
    expect(toursVistosNoNavegador()).toEqual(['hoje', 'roteiros']);
  });

  it('o guardado estragado vale como nenhum', () => {
    localStorage.setItem('promeiro:demonstracao:tours-vistos', '{nada');
    expect(toursVistosNoNavegador()).toEqual([]);
    localStorage.setItem('promeiro:demonstracao:tours-vistos', JSON.stringify(['hoje', 3, null]));
    expect(toursVistosNoNavegador()).toEqual(['hoje']);
  });

  it('esquecer zera', () => {
    marcarTourVistoNoNavegador('hoje');
    esquecerToursVistosNoNavegador();
    expect(toursVistosNoNavegador()).toEqual([]);
  });

  it('o recomeçar da demonstração zera o "visto" do navegador de quem recomeçou', async () => {
    marcarTourVistoNoNavegador('hoje');
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ ok: true }), { status: 200, headers: { 'content-type': 'application/json' } })),
    );
    await recomecarADemo(1);
    expect(toursVistosNoNavegador()).toEqual([]);
  });

  it('o recomeçar que falha não zera', async () => {
    marcarTourVistoNoNavegador('hoje');
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ erro: 'não' }), { status: 403 })));
    await expect(recomecarADemo(1)).rejects.toThrow();
    expect(toursVistosNoNavegador()).toEqual(['hoje']);
  });
});
