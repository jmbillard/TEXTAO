// O comentário preso num ponto da folha (o app de mesa, 19/12): a âncora com o pino, sem trecho, que o servidor aceita.
import { describe, expect, it } from 'vitest';
import { acharAncora, ancoraValida, pinoValido } from '../src/modelo/comentarios';

describe('o pino do comentário preso na folha', () => {
  it('na imagem: a ordem da imagem e o ponto em fração', () => {
    expect(ancoraValida({ pino: { imagem: 0, fx: 0.62, fy: 0.42 } })).toEqual({ trecho: '', antes: '', depois: '', pos: 0, pino: { imagem: 0, fx: 0.62, fy: 0.42 } });
  });
  it('na margem de um trecho: a ordem do trecho, o dy em px (arredondado) e o fx', () => {
    expect(ancoraValida({ pino: { trecho: 2, dy: 13.6, fx: 0.92 } })?.pino).toEqual({ trecho: 2, dy: 14, fx: 0.92 });
  });
  it('o trecho que vier junto do pino sai', () => {
    expect(ancoraValida({ trecho: 'qualquer', antes: 'a', pino: { imagem: 1, fx: 0, fy: 1 } })).toMatchObject({ trecho: '', antes: '', pino: { imagem: 1 } });
  });
  it('recusa o pino fora da folha ou torto', () => {
    expect(ancoraValida({ pino: { imagem: 0, fx: 1.2, fy: 0.5 } })).toBeNull();
    expect(ancoraValida({ pino: { imagem: -1, fx: 0.5, fy: 0.5 } })).toBeNull();
    expect(ancoraValida({ pino: { imagem: 0.5, fx: 0.5, fy: 0.5 } })).toBeNull();
    expect(ancoraValida({ pino: { trecho: 1, fx: 0.5 } })).toBeNull();
    expect(ancoraValida({ pino: 'imagem' })).toBeNull();
    expect(pinoValido({ trecho: 1, dy: Number.NaN, fx: 0.5 })).toBeNull();
  });
  it('sem pino, continua pedindo o trecho', () => {
    expect(ancoraValida({ trecho: '  ' })).toBeNull();
    expect(ancoraValida({ trecho: 'A NOVA NOVELA', antes: '', depois: '', pos: 3 })).toMatchObject({ trecho: 'A NOVA NOVELA', pos: 3 });
  });
  it('o pino não se acha no texto: fica preso ao lugar', () => {
    expect(acharAncora('qualquer texto', ancoraValida({ pino: { imagem: 0, fx: 0.5, fy: 0.5 } })!)).toBeNull();
  });
});
