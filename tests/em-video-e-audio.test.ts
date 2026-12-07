import { describe, expect, it } from 'vitest';
import { emVideoEAudio } from '../src/modelo/trecho';
import type { NoJSON } from '../src/modelo/tipos';

/* #459: o roteiro numa coluna só, repartido em Vídeo e Áudio no card do editor (textos fictícios). */
const p = (texto: string, tipo?: string): NoJSON => ({ type: 'paragraph', ...(tipo ? { attrs: { tipo, confirmado: true } } : {}), content: [{ type: 'text', text: texto }] });
const textoDe = (n: NoJSON): string => (n.text ?? '') + (n.content ?? []).map(textoDe).join('');
/** O texto de cada célula da linha (o vídeo e o áudio). */
const textos = (linha: NoJSON): string[] => (linha.content ?? []).map(textoDe);

describe('emVideoEAudio', () => {
  it('reparte pela coluna do tipo: as indicações no vídeo, a locução e a fala no áudio, nos grupos da folha', () => {
    const doc: NoJSON = { type: 'doc', content: [p('abre na cozinha', 'edicao'), p('ESTREIA SÁBADO NA TV', 'locucao'), p('MARIA: que delícia', 'sonora'), p('lettering do programa', 'arte'), p('VOTE NO APP', 'locucao')] };
    const r = emVideoEAudio(doc);
    expect(r.content?.map((n) => n.type)).toEqual(['linha', 'linha']);
    expect(textos(r.content![0])).toEqual(['abre na cozinha', 'ESTREIA SÁBADO NA TVMARIA: que delícia']);
    expect(textos(r.content![1])).toEqual(['lettering do programa', 'VOTE NO APP']);
  });

  it('a coluna sem trecho no grupo fica com o parágrafo vazio, e a locação na linha inteira', () => {
    const r = emVideoEAudio({ type: 'doc', content: [p('BOA NOITE', 'locucao'), p('EXTERNA, PRAÇA', 'locacao'), p('plano aberto', 'producao')] });
    expect(r.content?.map((n) => n.type)).toEqual(['linha', 'paragraph', 'linha']);
    expect(r.content![0].content![0]).toEqual({ type: 'celula', content: [{ type: 'paragraph' }] });
    expect(r.content![2].content![1]).toEqual({ type: 'celula', content: [{ type: 'paragraph' }] });
  });

  it('sem tipo guardado, o palpite pelo texto (a caixa alta é locução, no áudio); o parágrafo vazio sai', () => {
    const r = emVideoEAudio({ type: 'doc', content: [p('Produção: falar com a equipe'), { type: 'paragraph' }, p('O REALITY MAIS SABOROSO DA TV')] });
    expect(r.content).toHaveLength(1);
    expect(textos(r.content![0])).toEqual(['Produção: falar com a equipe', 'O REALITY MAIS SABOROSO DA TV']);
  });

  it('a indicação sem tipo confirmado (o "TÉC:") vai para o vídeo; o "texto" confirmado fica no áudio', () => {
    const r = emVideoEAudio({ type: 'doc', content: [p('TÉC: abre na cozinha, panelas no fogo.'), p('LOC: ESTREIA SÁBADO NA TV'), p('fala do apresentador', 'texto')] });
    expect(r.content).toHaveLength(1);
    expect(textos(r.content![0])).toEqual(['TÉC: abre na cozinha, panelas no fogo.', 'LOC: ESTREIA SÁBADO NA TVfala do apresentador']);
  });

  it('o documento que já tem as colunas volta como está', () => {
    const doc: NoJSON = { type: 'doc', content: [{ type: 'linha', content: [{ type: 'celula', content: [p('a')] }, { type: 'celula', content: [p('B')] }] }] };
    expect(emVideoEAudio(doc)).toBe(doc);
  });
});
