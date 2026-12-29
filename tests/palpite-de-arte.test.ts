import { afterEach, describe, expect, it } from 'vitest';
import { Editor } from '@tiptap/core';
import { extensoesDoRoteiro } from '../src/editor/extensoes';
import { aceitarPalpiteDeArte, Escrita, palpiteDeArteEm, palpitesDeArteNoDoc, palpitesDoNo, recusarPalpiteDeArte } from '../src/editor/escrita';
import { artesDoTexto, palpitesDeArte } from '../src/modelo/trecho';
import { dicaDe, ligarATroca } from '../src/ui/Dica';
import type { NoJSON } from '../src/modelo/tipos';

/* O palpite de arte (#464): o trecho com LOGO, ASSINA, CARTELA… que parece arte e não foi sublinhado. Só sugere ao
   redator sublinhar; o sublinhado continua sendo a regra. Textos inventados. */

const achados = (texto: string) => palpitesDeArte(texto).map((p) => p.texto);

describe('o palpite de arte pelo texto (#464)', () => {
  it('dentro de (( )) e de ( ): do termo até o fim do parêntese, sem o verbo da edição', () => {
    expect(achados('((Encerra Logo Mais Programa))')).toEqual(['Logo Mais Programa']);
    expect(achados('NESTE SÁBADO, NA NOVELA. (BATE CARTELA COM O SITE)')).toEqual(['CARTELA COM O SITE']);
    expect(achados('(Assina Programa)')).toEqual(['Assina Programa']);
    expect(achados('(assinatura da novela)')).toEqual(['assinatura da novela']);
  });

  it('sem diferenciar caixa e acento', () => {
    expect(achados('((ENCERRA LOGO NOVELA))')).toEqual(['LOGO NOVELA']);
    expect(achados('(bate cartela)')).toEqual(['cartela']);
  });

  it('o rótulo com dois-pontos: a arte é o que vem depois ("LETTERING: …", "GC: …", "(ARTE: …)")', () => {
    expect(achados('LETTERING: TODO SÁBADO')).toEqual(['TODO SÁBADO']);
    expect(achados('GC: Fulana, atriz')).toEqual(['Fulana, atriz']);
    expect(achados('(ARTE: CONSULTE O REGULAMENTO)')).toEqual(['CONSULTE O REGULAMENTO']);
    expect(achados('LETTERING:')).toEqual([]);
  });

  it('fora do parêntese, só a linha que começa com o termo (ou com o verbo e ele), até o fim da frase', () => {
    expect(achados('BATE LOGO DA NOVELA. Corta para a cena.')).toEqual(['LOGO DA NOVELA']);
    expect(achados('Cartela do programa')).toEqual(['Cartela do programa']);
    expect(achados('LOGO: PROGRAMA')).toEqual(['PROGRAMA']);
    expect(achados('Encerra com cartela: exemplo.com/novela')).toEqual(['exemplo.com/novela']);
    expect(achados('NESTE SÁBADO\nBATE LOGO PROGRAMA')).toEqual(['LOGO PROGRAMA']);
  });

  it('falsos positivos: o "logo" advérbio, o termo no meio da fala e a palavra maior', () => {
    expect(achados('ASSINATURA ANUAL COM DESCONTO')).toEqual([]);
    expect(achados('Assina Programa')).toEqual([]);
    expect(achados('BATE ASSINATURA DA NOVELA.')).toEqual([]);
    expect(achados('LOGO PROGRAMA')).toEqual([]);
    expect(achados('LOGO NA SEQUÊNCIA, A NOVELA')).toEqual([]);
    expect(achados('(assina o programa)')).toEqual(['assina o programa']);
    expect(achados('LOGO MAIS, NA NOVELA DAS NOVE.')).toEqual([]);
    expect(achados('Logo depois do jornal')).toEqual([]);
    expect(achados('LOGO APÓS O FUTEBOL')).toEqual([]);
    expect(achados('Logo, a família decide.')).toEqual([]);
    expect(achados('VOLTE LOGO PARA CASA, FULANA.')).toEqual([]);
    expect(achados('FAÇA SUA ASSINATURA E ASSISTA.')).toEqual([]);
    expect(achados('Fulana, de Ribeirão: o logotipo da loja era azul.')).toEqual([]);
    expect(achados('A LOGOMARCA NOVA')).toEqual([]);
    expect(achados('(Cap.77/bl03) 13.35 Fulana: ela assina o contrato')).toEqual([]);
  });

  it('as posições batem com o texto', () => {
    const texto = 'TEXTO ((Encerra Logo Programa)) FIM';
    const [p] = palpitesDeArte(texto);
    expect(texto.slice(p.ini, p.fim)).toBe('Logo Programa');
  });
});

/* Todo editor criado entra na lista e é destruído no fim de cada teste: um teste que monta dois editores não pode deixar
   o primeiro vivo, senão o observador do ProseMirror dispara depois de o jsdom sair (#486). */
const criados: Editor[] = [];
afterEach(() => {
  criados.splice(0).forEach((e) => e.destroy());
});

const montar = (...textos: string[]) => {
  const editor = new Editor({
    extensions: [...extensoesDoRoteiro(), Escrita],
    content: { type: 'doc', content: textos.map((t) => ({ type: 'paragraph', content: [{ type: 'text', text: t }] })) },
  });
  criados.push(editor);
  return editor;
};
const artes = (e: Editor) => artesDoTexto(e.getJSON() as NoJSON).map((a) => a.texto);
const palpites = (e: Editor) => {
  const out: string[] = [];
  e.state.doc.forEach((no) => out.push(...palpitesDoNo(no).map((p) => p.texto)));
  return out;
};

describe('o palpite de arte no editor da escrita (#464)', () => {
  it('não conta como arte enquanto não é sublinhado', () => {
    const e = montar('NESTE SÁBADO, NA NOVELA.', '((Encerra Logo Programa))');
    expect(palpites(e)).toEqual(['Logo Programa']);
    expect(artes(e)).toEqual([]);
  });

  it('aceitar sublinha o trecho (vira arte) e o palpite some', () => {
    const e = montar('((Encerra Logo Programa))');
    // o cursor dentro do palpite
    e.commands.setTextSelection(14);
    expect(palpiteDeArteEm(e.state, e.state.selection.from)?.texto).toBe('Logo Programa');
    expect(aceitarPalpiteDeArte(e)).toBe(true);
    expect(artes(e)).toEqual(['Logo Programa']);
    expect(palpites(e)).toEqual([]);
  });

  it('fora do palpite, aceitar não faz nada (o Tab segue trocando o tipo)', () => {
    const e = montar('NESTE SÁBADO ((Encerra Logo Programa))');
    e.commands.setTextSelection(3);
    expect(aceitarPalpiteDeArte(e)).toBe(false);
    expect(artes(e)).toEqual([]);
  });

  it('recusar some e não volta naquele trecho, mesmo mexendo no texto; o outro trecho segue com o dele', () => {
    const e = montar('((Encerra Logo Programa))', '(Bate cartela)');
    expect(recusarPalpiteDeArte(e, 14)).toBe(true);
    expect(palpites(e)).toEqual(['cartela']);
    e.commands.setTextSelection(10);
    e.commands.insertContent('x');
    expect(palpites(e)).toEqual(['cartela']);
    expect(artes(e)).toEqual([]);
  });

  it('o trecho já sublinhado e o trecho do tipo arte não têm palpite', () => {
    const e = montar('((Encerra Logo Programa))');
    e.commands.setTextSelection(14);
    aceitarPalpiteDeArte(e);
    expect(palpites(e)).toEqual([]);
    const f = montar('LOGO PROGRAMA');
    f.commands.setTextSelection(3);
    f.commands.command(({ tr }) => {
      tr.setNodeMarkup(0, undefined, { ...f.state.doc.child(0).attrs, tipo: 'arte', confirmado: true });
      return true;
    });
    expect(palpites(f)).toEqual([]);
  });
});

describe('os palpites de arte à espera, para o aviso do Mandar (#645)', () => {
  const esperando = (e: Editor) => palpitesDeArteNoDoc(e.state.doc);

  it('nenhum, um e vários, na ordem do texto, com o começo de cada um', () => {
    expect(esperando(montar('NESTE SÁBADO, NA NOVELA.'))).toEqual([]);
    const um = montar('NESTE SÁBADO', '((Encerra Logo Programa))');
    expect(esperando(um)).toHaveLength(1);
    const [p] = esperando(um);
    expect(um.state.doc.textBetween(p.de, p.de + 4)).toBe('Logo');
    expect(um.state.doc.nodeAt(p.trecho)?.textContent).toBe('((Encerra Logo Programa))');
    expect(esperando(montar('((Encerra Logo Programa))', 'FALA', '(Bate cartela)'))).toHaveLength(2);
  });

  it('o recusado e o confirmado não contam', () => {
    const e = montar('((Encerra Logo Programa))', '(Bate cartela)');
    recusarPalpiteDeArte(e, 14);
    expect(esperando(e)).toHaveLength(1);
    aceitarPalpiteDeArte(e, esperando(e)[0].de + 1);
    expect(esperando(e)).toEqual([]);
  });

  it('o trecho igual a uma arte que já existe não conta, e as artes não mudam', () => {
    const e = montar('((Encerra Logo Programa))', '((BATE LOGO PROGRAMA))');
    expect(esperando(e)).toHaveLength(2);
    expect(artes(e)).toEqual([]);
    aceitarPalpiteDeArte(e, 14);
    expect(esperando(e)).toEqual([]);
    expect(artes(e)).toEqual(['Logo Programa']);
  });
});

describe('o palpite de arte com a Dica ligada (#502)', () => {
  it('a Dica vem pronta, sem title: a troca e o ProseMirror não brigam pelo atributo (a página travava)', async () => {
    const onde = document.body.appendChild(document.createElement('div'));
    const editor = new Editor({
      element: onde,
      extensions: [...extensoesDoRoteiro(), Escrita],
      content: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: '((Encerra Logo Programa))' }] }] },
    });
    criados.push(editor);
    const desligar = ligarATroca(() => {}, () => {});
    let mudancas = 0;
    // no laço, as micro-tarefas não acabam e o teste não chega ao fim: passou de 100, a troca se desliga e o teste falha
    const contar = new MutationObserver((ms) => {
      mudancas += ms.length;
      if (mudancas > 100) desligar();
    });
    contar.observe(onde, { subtree: true, attributes: true });
    try {
      await new Promise((r) => setTimeout(r, 50));
      const palpite = onde.querySelector('.palpite-de-arte');
      expect(palpite?.hasAttribute('title')).toBe(false);
      expect(dicaDe(palpite)).toBe('Parece arte: clique ou Tab para sublinhar');
      expect(mudancas).toBe(0);
    } finally {
      contar.disconnect();
      desligar();
      onde.remove();
    }
  });
});
