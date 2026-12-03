// @vitest-environment node
/* O campo que não é obrigatório diz "(opcional)" (#436, pedido do usuário): um jeito só em toda a interface, nunca
   "(se quiser)". Lê os textos das telas (src/ui) e confere o rótulo do Reprovar e o placeholder do nome da pessoa. */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const UI = join(__dirname, '..', 'src', 'ui');
const telas = readdirSync(UI).filter((f) => f.endsWith('.tsx')).map((f) => ({ f, texto: readFileSync(join(UI, f), 'utf8') }));

describe('o rótulo do campo opcional (#436)', () => {
  it('nenhuma tela escreve "(se quiser)"', () => {
    expect(telas.filter((t) => /\(se quiser\)/i.test(t.texto)).map((t) => t.f)).toEqual([]);
  });

  it('o motivo do Reprovar e o nome da pessoa nova dizem "(opcional)"', () => {
    const de = (f: string) => telas.find((t) => t.f === f)?.texto ?? '';
    expect(de('AprovacaoDoRoteiro.tsx')).toContain('<span>Motivo (opcional)</span>');
    expect(de('PessoasDaConfiguracao.tsx')).toContain('placeholder="o nome (opcional)"');
  });
});
