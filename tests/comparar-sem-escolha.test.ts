import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { decisaoDaComparacao } from '../src/ui/Comparar';

/* A auditoria de 22/12/2026: na versão nova da fila, o Comparar abre sem escolha e o botão diz o que vai fazer (B-S2);
   o véu por cima da fila é o fundo do tema, opaco e sem desfoque (B-S3). */

describe('a decisão do Comparar (B-S2)', () => {
  it('na versão nova da fila, nada vem escolhido e o botão espera a escolha', () => {
    expect(decisaoDaComparacao({ daFila: true, escolha: null, mesmo: false })).toEqual({ opcao: null, rotulo: 'Revisar' });
  });
  it('o botão diz o que vai fazer', () => {
    expect(decisaoDaComparacao({ daFila: true, escolha: 'substituir', mesmo: false }).rotulo).toBe('Substituir e revisar');
    expect(decisaoDaComparacao({ daFila: true, escolha: 'manter', mesmo: false }).rotulo).toBe('Manter as duas e revisar');
  });
  it('com o que já está na produção da arte, continua: atualizar o card, ou ignorar quando são iguais', () => {
    expect(decisaoDaComparacao({ daFila: false, escolha: null, mesmo: false })).toEqual({ opcao: 'v2', rotulo: 'Revisar' });
    expect(decisaoDaComparacao({ daFila: false, escolha: null, mesmo: true })).toEqual({ opcao: 'mesmo', rotulo: 'Voltar para a fila' });
  });
});

describe('o véu do Comparar (B-S3)', () => {
  const css = readFileSync(join(__dirname, '..', 'src', 'estilos.css'), 'utf8');
  const regras = (seletor: string) => [...css.matchAll(new RegExp(`(?:^|\\n)\\s*${seletor.replace(/[.[\]]/g, '\\$&')}\\s*\\{([^}]*)\\}`, 'g'))].map((m) => m[1]).join(';');
  it('é o fundo do tema, sem transparência', () => {
    expect(regras('.comparar.lightbox')).toMatch(/background:\s*var\(--mesa-fundo, var\(--mesa\)\)/);
    expect(regras('.comparar.lightbox')).not.toMatch(/transparent/);
  });
  it('a fila de trás não leva desfoque', () => {
    expect(css).not.toMatch(/\.pagina\[inert\][^{]*\{[^}]*blur/);
  });
});
