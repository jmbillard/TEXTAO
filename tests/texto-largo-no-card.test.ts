// @vitest-environment node
/* O texto largo no card aberto (#417): no Safari do iPhone, a palavra longa do roteiro (o caminho de arquivo, a linha
   sem espaço) entrava inteira na largura mínima do texto (o `break-word` não a quebra nessa conta) e a dobra da seção
   "Texto do roteiro", com a coluna `auto`, alargava até ela: o card passava da tela. Aqui se confere, nos fontes, o que
   não pode voltar; o `e2e:texto-largo` mede o card no navegador, com um roteiro fictício em .docx. */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ler = (f: string) => readFileSync(join(__dirname, '..', 'src', f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
/** As declarações da regra cujo seletor é exatamente `seletor` (a primeira, fora ou dentro de um @media). */
const regra = (css: string, seletor: string) => {
  const i = css.split(/[{}]/).findIndex((parte) => parte.trim() === seletor);
  return i < 0 ? '' : css.split(/[{}]/)[i + 1];
};

describe('o texto largo no card aberto (#417)', () => {
  it('a dobra das seções do card não alarga com a largura mínima do que vai dentro', () => {
    expect(regra(ler('ui/cardUniversal.css'), '.cu-dobra, .lt-dobra')).toMatch(/grid-template-columns:\s*minmax\(0,\s*1fr\)/);
  });

  it('o texto do roteiro quebra até no meio da palavra, também contra o break-word do ProseMirror', () => {
    expect(regra(ler('estilos.css'), '.texto, .texto.ProseMirror')).toMatch(/overflow-wrap:\s*anywhere/);
  });

  it('no celular, o card lê o texto com a mesma letra da revisão (a mesma regra, não uma cópia)', () => {
    expect(regra(ler('estilos.css'), ':is(.pagina.editor, .cu-texto-rolar) .texto p')).toMatch(/font-size:\s*16\.5px/);
    // a letra menor do card fica só no computador
    expect(ler('ui/textoDoCard.css')).not.toMatch(/^\.cu-texto-rolar \.texto p\s*\{/m);
  });
});
