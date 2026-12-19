import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/* Os riscos à mão em todo o app (#240): o texto riscado (a arte pronta ou que já existe, o item feito, o que saiu, o de
   antes, o desfeito) usa o `Riscado` (src/ui/Riscado.tsx), nunca o `line-through` reto. Ficam de fora só os riscos que
   moram dentro do texto do editor (o ProseMirror redesenha o texto, e nada vai dentro dele) e o campo de texto da arte
   na conferência do acervo (um <input>: o risco não atravessa o que se digita). */

const RAIZ = join(__dirname, '..', 'src');
const EXCECOES = [
  // a sugestão de apagar, dentro do texto da folha de escrita
  'ui/comentarios.css',
  // a etiqueta "cortável", dentro do texto do roteiro
  "estilos.css:.texto .etq[data-tipo='cortavel']",
  // o campo da arte na conferência do acervo (um <input>)
  'estilos.css:.conf-linha.e-ja .arte',
  // o termo trocado na linha livre da etapa da claquete: o risco fica no espelho debaixo de um <input>
  'ui/etapaDaClaquete.css:.etapa-linha-achado[data-trocado]',
];

function cssDe(pasta: string): string[] {
  return readdirSync(pasta, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? cssDe(join(pasta, e.name)) : e.name.endsWith('.css') ? [join(pasta, e.name)] : []));
}

describe('os riscos à mão (#240)', () => {
  it('nenhum line-through no CSS, fora as exceções de dentro do texto do editor e do campo da arte', () => {
    const achados = cssDe(RAIZ).flatMap((arq) =>
      readFileSync(arq, 'utf8')
        .split('\n')
        .filter((l) => /line-through/.test(l))
        .map((l) => `${arq.slice(RAIZ.length + 1)}:${l.trim()}`),
    );
    expect(achados.filter((a) => !EXCECOES.some((x) => a.startsWith(x)))).toEqual([]);
  });
});
