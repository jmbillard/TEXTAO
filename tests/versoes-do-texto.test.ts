import { describe, expect, it } from 'vitest';
import { NA_ANTERIOR, conteudoEscrito, fraseDaVersao, juntarNoTempo, semAsIguais, semOArquivoDoRoteiro, soOTexto, soUmTrechoAMais } from '../src/modelo/versoesDoTexto';

/* #345: as versões guardadas do texto viram eventos da linha do tempo da lateral da revisão. */

const v = (motivo: string, nome: string | null = 'Lia') => ({ n: 1, criadoEm: '2026-12-01T10:00:00.000Z', por: nome ? { nome } : null, motivo });

describe('a frase da versão na linha do tempo', () => {
  it('quem e o quê, como o resto da linha do tempo', () => {
    expect(fraseDaVersao(v('edição', 'Jean'))).toBe('Jean editou o texto');
    expect(fraseDaVersao(v('criação'))).toBe('Lia subiu o roteiro');
    expect(fraseDaVersao(v('exportou'))).toBe('Lia exportou o texto');
    expect(fraseDaVersao(v('restaurou a versão 3'))).toBe('Lia restaurou a versão 3');
    expect(fraseDaVersao(v('mudou a arte no Trello: A → B', 'Trello'))).toBe('Trello mudou a arte no Trello: A → B');
    expect(fraseDaVersao(v('enviado'))).toBe('Lia enviou o texto');
  });
  it('#417: a primeira versão que veio de um arquivo ou de um colado é de quem subiu; a escrita no PROMeiro, de quem escreveu', () => {
    // subido na Fila (o arquivo ou o colado lido na Entrada)
    expect(fraseDaVersao(v('criação', 'Cris'))).toBe('Cris subiu o roteiro');
    // começado de fora na escrita (o Novo roteiro aberto de um arquivo ou de um colado)
    expect(fraseDaVersao(v('começou do arquivo', 'Cris'))).toBe('Cris subiu o roteiro');
    expect(fraseDaVersao(v('começou do colado', 'Cris'))).toBe('Cris subiu o roteiro');
    // escrito do zero no PROMeiro (o Novo roteiro), e a cópia que o Enviar dele pôs na Fila
    expect(fraseDaVersao(v('começou', 'Bia'))).toBe('Bia começou o texto');
    expect(fraseDaVersao({ ...v('criação', 'Bia'), doEscrito: true })).toBe('Bia criou o texto');
  });
  it('sem o nome, a frase começa em maiúscula', () => {
    expect(fraseDaVersao(v('edição', null))).toBe('Editou o texto');
  });
});

describe('#472: o card não mostra o arquivo de roteiro (o roteiro é sempre embutido)', () => {
  it('a frase do card tira o "do arquivo X.docx"; a da revisão continua com ele', () => {
    const e = v('enviado: do arquivo Brasa_final.docx');
    expect(fraseDaVersao(e, true)).toBe('Lia enviou o texto');
    expect(fraseDaVersao(e)).toBe('Lia enviou o texto (do arquivo Brasa_final.docx)');
  });
  it('tira o nome terminado em .docx, .rtf ou .pdf onde estiver e guarda o resto da nota', () => {
    expect(semOArquivoDoRoteiro('corrigi a claquete (Brasa_v2.pdf)')).toBe('corrigi a claquete');
    expect(semOArquivoDoRoteiro('veio de Brasa.rtf, com a locução nova')).toBe('veio de , com a locução nova'.replace(' ,', ','));
    expect(semOArquivoDoRoteiro('locução nova')).toBe('locução nova');
    expect(semOArquivoDoRoteiro('texto novo (superchef-v2.rtf) e do arquivo superchef-v3.pdf')).toBe('texto novo');
    expect(fraseDaVersao(v('enviado: locução nova do fim'), true)).toBe('Lia enviou o texto (locução nova do fim)');
  });
});

describe('juntar as versões aos eventos do card', () => {
  it('o mais recente primeiro, das duas listas', () => {
    const card = [{ quando: '2026-12-01T12:00:00Z', texto: 'em produção' }, { quando: '2026-12-01T09:00:00Z', texto: 'chegou' }];
    const versoes = [{ quando: '2026-12-01T11:00:00Z', texto: 'Lia editou o texto' }, { quando: '2026-12-01T08:00:00Z', texto: 'Lia criou o texto' }];
    expect(juntarNoTempo(card, versoes).map((x) => x.texto)).toEqual(['em produção', 'Lia editou o texto', 'chegou', 'Lia criou o texto']);
  });
});

describe('as versões iguais à anterior (#401)', () => {
  it('a "editou o texto" com o texto igual ao da anterior sai; os marcos ficam', () => {
    const l = [
      { n: 1, motivo: 'criação', texto: 'UM' },
      { n: 2, motivo: 'edição', texto: 'UM' },
      { n: 3, motivo: 'edição', texto: 'DOIS' },
      { n: 4, motivo: 'exportou', texto: 'DOIS' },
      { n: 5, motivo: 'edição', texto: 'DOIS' },
      { n: 6, motivo: 'edição', texto: 'UM' },
    ];
    expect(semAsIguais(l).map((v) => v.n)).toEqual([1, 3, 4, 6]);
  });
});

describe('o texto que ficou para trás', () => {
  it('a frase diz quem escreveu e onde', () => {
    expect(fraseDaVersao({ n: 3, criadoEm: '', por: { nome: 'Lia' }, motivo: NA_ANTERIOR })).toBe('Lia escreveu na versão anterior');
  });
  it('só as letras contam: a marca da arte e o parágrafo vazio não mudam o texto', () => {
    const p = (...content: object[]) => ({ type: 'paragraph', content });
    const a = { type: 'doc', content: [p({ type: 'text', text: 'LETTERING: Hoje' }), p()] };
    const b = { type: 'doc', content: [p({ type: 'text', text: 'LETTERING: ' }, { type: 'text', text: 'Hoje', marks: [{ type: 'arte', attrs: { id: 'x' } }] })] };
    expect(soOTexto(a as never)).toBe(soOTexto(b as never));
    expect(soOTexto(a as never)).toBe('LETTERING: Hoje');
  });
  it.each([
    ['no fim', 'um', 'um dois', true],
    ['no meio, com a letra repetida', 'aa fim', 'aaa fim', true],
    ['em dois lugares', 'um fim', 'um dois fim e mais', false],
    ['letras soltas', 'SIM', 'SEGUNDO O MINISTÉRIO', false],
    ['o mesmo texto', 'um', 'um', false],
    ['menos texto', 'um dois', 'um', false],
  ])('um trecho a mais, num lugar só: %s', (_nome, menor, maior, sim) => {
    expect(soUmTrechoAMais(menor, maior)).toBe(sim);
  });
  it('o conteúdo não muda com os vazios nem com o que o app preenche; muda com a marca de arte e com o título', () => {
    const doc = (marks?: object[]) => ({ type: 'doc', content: [{ type: 'paragraph', attrs: { trecho: null }, content: [{ type: 'text', text: 'Hoje', ...(marks ? { marks } : {}) }] }] }) as never;
    const limpo = conteudoEscrito({ titulo: 'Um' }, { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Hoje' }] }] });
    expect(conteudoEscrito({ letra: 'B', titulo: 'Um', selo: '', revisar: ['sem-data'] }, doc())).toEqual(limpo);
    expect(conteudoEscrito({ titulo: 'Um' }, doc([{ type: 'arte', attrs: { id: 'a' } }])).doc).not.toBe(limpo.doc);
    expect(conteudoEscrito({ titulo: 'Dois' }, doc()).meta).not.toBe(limpo.meta);
  });
});
