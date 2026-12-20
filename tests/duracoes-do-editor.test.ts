import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { msDoToken } from '../src/ui/msDoToken';

/* As durações do editor de roteiro (#610): o movimento anda nos tokens (`--rapido`, `--medio`, `--dobra`, `--aceso`),
   no CSS e no que o código espera de uma animação; nenhuma duração solta nas peças novas. */

afterEach(() => document.documentElement.removeAttribute('style'));

describe('a duração de um token', () => {
  it('lê em segundos ou em milissegundos', () => {
    document.documentElement.style.setProperty('--dobra', '0.36s');
    document.documentElement.style.setProperty('--medio', '200ms');
    expect(msDoToken('--dobra')).toBe(360);
    expect(msDoToken('--medio')).toBe(200);
  });
});

const ler = (f: string) => readFileSync(f, 'utf8');
const soltas = (css: string) => css.split('\n').filter((l) => /(animation|transition)\s*:[^;]*\b\d*\.?\d+m?s\b/.test(l));

describe('nenhuma duração solta no editor (#610)', () => {
  it('o CSS da etapa da claquete e a marca de salvo andam nos tokens', () => {
    expect(soltas(ler('src/ui/etapaDaClaquete.css'))).toEqual([]);
    expect(soltas(ler('src/ui/escrita.css')).filter((l) => l.includes('marca-de-salvo'))).toEqual([]);
  });
  it('a cápsula da claquete e as esperas pela claquete aberta andam nos tokens', () => {
    expect(ler('src/ui/EtapaDaClaquete.tsx')).not.toMatch(/duration:\s*\d|setTimeout\(pousar|, 700\)/);
    expect(ler('src/ui/TelaDeEscrita.tsx')).not.toMatch(/claquete \? 320|, 380\)/);
  });
  it('a seleção do texto usa as cores dos tokens', () => {
    expect(ler('src/estilos.css').split('\n').filter((l) => l.includes('::selection') && /rgb\(|#fff/.test(l))).toEqual([]);
  });
});
