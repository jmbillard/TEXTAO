import { describe, expect, it } from 'vitest';
import { artesDoEnvio, artesUnicas, exportar } from '../src/modelo/exportar';
import { enderecosNoTexto, pontuacaoSobrando } from '../src/modelo/marcaDaArte';
import { metaVazia, type NoJSON, type Roteiro } from '../src/modelo/tipos';

/* #343: a marca da arte na revisão. A pontuação que sobra na ponta da marca ganha um aviso (nada se limpa sozinho), e a
   marca que toca um endereço (site, @ ou e-mail) pega o endereço inteiro: as marcas no mesmo endereço viram uma arte. */

type Pedaco = string | { a: string; id: string; grupo?: string; subtipo?: string };
const par = (...pedacos: Pedaco[]): NoJSON => ({
  type: 'paragraph',
  content: pedacos.map((x) => (typeof x === 'string' ? { type: 'text', text: x } : { type: 'text', text: x.a, marks: [{ type: 'arte', attrs: { id: x.id, subtipo: x.subtipo ?? '', grupo: x.grupo ?? null, obs: '' } }] })),
});
const roteiro = (...paragrafos: NoJSON[]): Roteiro => ({ id: 't', meta: { ...metaVazia(), redator: 'Fulana', editor: 'Fulano', dataExibicao: '2026-12-01' }, doc: { type: 'doc', content: paragrafos }, revisao: 1, criadoEm: '', atualizadoEm: '' });

describe('pontuação sobrando na marca', () => {
  it('a marca que começa ou termina em ponto, vírgula, dois-pontos, traço ou espaço', () => {
    for (const t of ['. 1 VAGA NO BBB 27', '1 VAGA NO BBB 27.', ', HOJE', 'HOJE,', ': HOJE', 'HOJE:', '- HOJE', 'HOJE -', '– HOJE', 'HOJE —', ' HOJE', 'HOJE ']) expect(pontuacaoSobrando(t), t).toBe(true);
  });
  it('a marca acertada não tem aviso; a pontuação do meio e as outras pontas ficam como estão', () => {
    for (const t of ['1 VAGA NO BBB 27', 'É VOCÊ NO BBB!', 'QUEM VAI SAIR?', 'N. ° 06.054689/2026', 'SORTEIO (13/12)', '']) expect(pontuacaoSobrando(t), t).toBe(false);
  });
});

describe('os endereços no texto', () => {
  const achados = (t: string) => enderecosNoTexto(t).map((e) => t.slice(e.ini, e.fim));
  it('o site, com o caminho, o @ e o e-mail', () => {
    expect(achados('CONSULTE O REGULAMENTO EM EXEMPLO.COM/BBB')).toEqual(['EXEMPLO.COM/BBB']);
    expect(achados('acesse www.exemplo.com.br/bbb27/regulamento.')).toEqual(['www.exemplo.com.br/bbb27/regulamento']);
    expect(achados('SIGA @BBB.OFICIAL NAS REDES')).toEqual(['@BBB.OFICIAL']);
    expect(achados('ESCREVA PARA FALE@EXEMPLO.COM, HOJE')).toEqual(['FALE@EXEMPLO.COM']);
    expect(achados('https://portal.exemplo.com/realities/bbb')).toEqual(['https://portal.exemplo.com/realities/bbb']);
  });
  it('número, data, sigla e frase com ponto não são endereço', () => {
    for (const t of ['NO BBB 27. 1 VAGA', 'N. ° 06.054689/2026', 'SPA/ME', 'AMANHÃ/HOJE', 'DIA 13/12', 'R$ 1.000,00', 'ATENÇÃO.ATENÇÃO']) expect(achados(t), t).toEqual([]);
  });
});

describe('a marca que toca um endereço pega o endereço inteiro', () => {
  it('duas marcas no mesmo endereço viram uma arte só, com o endereço inteiro (o caso do BBB)', () => {
    // o redator sublinhou "CONSULTE O REGULAMENTO EM EXEMPLO.COM/BBB" e a barra separou as duas (como as versões)
    const s = exportar(roteiro(par({ a: 'CONSULTE O REGULAMENTO EM EXEMPLO.COM', id: 'a1', grupo: 'g1' }, '/', { a: 'BBB', id: 'a2', grupo: 'g1' })));
    expect(s.artes.map((a) => a.texto)).toEqual(['CONSULTE O REGULAMENTO EM EXEMPLO.COM/BBB']);
    expect(s.artes[0].id).toBe('a1');
    // a outra marca é a mesma arte: a lista, o número no texto e o balão a acham
    expect(s.artes[0].juntas).toEqual(['a2']);
    expect(artesUnicas(s.artes)[0].ids).toEqual(['a1', 'a2']);
    // uma arte só não é uma versão da chamada
    expect(s.artes[0].grupoVersoes).toBeNull();
    expect(s.roteiro.versoes).toEqual([]);
  });

  it('a marca que corta o endereço no meio se estende até o fim dele', () => {
    const s = exportar(roteiro(par('ACESSE ', { a: 'EXEMPLO', id: 'a1' }, '.COM/BBB AGORA')));
    expect(s.artes.map((a) => a.texto)).toEqual(['EXEMPLO.COM/BBB']);
    expect(s.artes[0].juntas).toBeUndefined();
  });

  it('o @ e o e-mail também', () => {
    const s = exportar(roteiro(par('SIGA ', { a: '@BBB', id: 'a1' }, '.OFICIAL'), par('ESCREVA PARA ', { a: 'FALE', id: 'a2' }, '@', { a: 'EXEMPLO.COM', id: 'a3' })));
    expect(s.artes.map((a) => a.texto)).toEqual(['@BBB.OFICIAL', 'FALE@EXEMPLO.COM']);
    expect(s.artes[1].juntas).toEqual(['a3']);
  });

  it('a marca que não toca o endereço fica como está, e o envio leva a arte uma vez', () => {
    const s = exportar(roteiro(par({ a: 'CONSULTE O REGULAMENTO', id: 'a1' }, ' EM EXEMPLO.COM/BBB'), par({ a: 'AMANHÃ', id: 'a2', grupo: 'g2' }, '/', { a: 'HOJE', id: 'a3', grupo: 'g2' })));
    expect(s.artes.map((a) => a.texto)).toEqual(['CONSULTE O REGULAMENTO', 'AMANHÃ', 'HOJE']);
    expect(s.artes[1].grupoVersoes).toBe('g2');
    expect(artesDoEnvio(exportar(roteiro(par({ a: 'EM EXEMPLO.COM', id: 'a1' }, '/', { a: 'BBB', id: 'a2' }))), metaVazia()).map((a) => a.texto)).toEqual(['EM EXEMPLO.COM/BBB']);
  });
});

describe('#345: o ⌘U e o importador não partem um endereço', () => {
  it('a barra do endereço não é a barra das versões: "GSHOW.COM/BBB" fica numa marca só', async () => {
    const { ehVersoes } = await import('../src/importar/interpretar');
    expect(ehVersoes('EXEMPLO.COM/BBB')).toBe(false);
    expect(ehVersoes('CONSULTE O REGULAMENTO EM EXEMPLO.COM/BBB')).toBe(false);
    expect(ehVersoes('www.exemplo.com.br/bbb27/regulamento')).toBe(false);
    // as versões continuam versões
    expect(ehVersoes('AMANHÃ/HOJE')).toBe(true);
    expect(ehVersoes('SPA/ME')).toBe(true);
  });
});

describe('#345: acertar a pontuação de uma marca leva o nome limpo ao card, como acerto', () => {
  it('a marca acertada (". 1 VAGA" vira "1 VAGA") renomeia o item do card que ainda tem a pontuação', async () => {
    const { acertosDoTexto } = await import('../src/modelo/checklistDoCard');
    expect(acertosDoTexto({ visto: ['. 1 VAGA NO REALITY 27', 'PAREDAO'], agora: ['1 VAGA NO REALITY 27', 'PAREDAO'], artes: ['. 1 VAGA NO REALITY 27', 'PAREDAO'] })).toEqual([{ antes: '. 1 VAGA NO REALITY 27', depois: '1 VAGA NO REALITY 27' }]);
  });
  it('o card que já tem o nome limpo, a marca que continua com a sobra e o nome que mudou de verdade não são acerto', async () => {
    const { acertosDoTexto } = await import('../src/modelo/checklistDoCard');
    expect(acertosDoTexto({ visto: ['. 1 VAGA'], agora: ['1 VAGA'], artes: ['1 VAGA'] })).toEqual([]);
    expect(acertosDoTexto({ visto: ['. 1 VAGA'], agora: ['1 VAGA,'], artes: ['. 1 VAGA'] })).toEqual([]);
    expect(acertosDoTexto({ visto: ['. 1 VAGA'], agora: ['2 VAGAS'], artes: ['. 1 VAGA'] })).toEqual([]);
    // o miolo que mudou de verdade não é acerto
    expect(acertosDoTexto({ visto: ['. 1 VAGA'], agora: ['1 VAGA NO BBB'], artes: ['. 1 VAGA'] })).toEqual([]);
  });
});

describe('#367: o acerto de acento e de caixa vai ao card, como acerto', () => {
  it('a marca acertada só no acento ou na caixa leva o nome certo ao item do card', async () => {
    const { acertosDoTexto } = await import('../src/modelo/checklistDoCard');
    expect(acertosDoTexto({ visto: ['AMANHA', 'PAREDAO'], agora: ['AMANHÃ', 'PAREDAO'], artes: ['AMANHA', 'PAREDAO'] })).toEqual([{ antes: 'AMANHA', depois: 'AMANHÃ' }]);
    expect(acertosDoTexto({ visto: ['Ao Vivo Hoje'], agora: ['AO VIVO HOJE'], artes: ['Ao Vivo Hoje'] })).toEqual([{ antes: 'Ao Vivo Hoje', depois: 'AO VIVO HOJE' }]);
    // a pontuação sobrando e o acento juntos
    expect(acertosDoTexto({ visto: ['. AMANHA'], agora: ['AMANHÃ'], artes: ['. AMANHA'] })).toEqual([{ antes: '. AMANHA', depois: 'AMANHÃ' }]);
  });
  it('o card que já tem o nome certo, o texto que não mudou e a pontuação do meio não são acerto', async () => {
    const { acertosDoTexto } = await import('../src/modelo/checklistDoCard');
    expect(acertosDoTexto({ visto: ['AMANHA'], agora: ['AMANHÃ'], artes: ['AMANHÃ'] })).toEqual([]);
    // o card com outro acento (mudado no Trello) e o texto que não mudou: o card fica como está
    expect(acertosDoTexto({ visto: ['AMANHA'], agora: ['AMANHA'], artes: ['AMANHÃ'] })).toEqual([]);
    expect(acertosDoTexto({ visto: ['AO VIVO!'], agora: ['AO VIVO'], artes: ['AO VIVO!'] })).toEqual([]);
    // a regra que acha a arte não muda: "AMANHÃ" e "amanhã" são a mesma arte
    const { mudancasDoTexto } = await import('../src/modelo/checklistDoCard');
    expect(mudancasDoTexto({ visto: ['AMANHA'], agora: ['AMANHÃ'], artes: ['AMANHA'] }).renomear).toEqual([]);
  });
});

describe('#367: o endereço e as versões na mesma marca partem só nas versões', () => {
  it('a barra do endereço fica, a das versões parte', async () => {
    const { ehVersoes, partirNasVersoes } = await import('../src/importar/interpretar');
    expect(ehVersoes('VEJA EM EXEMPLO.COM/BBB AMANHÃ/HOJE')).toBe(true);
    expect(partirNasVersoes('VEJA EM EXEMPLO.COM/BBB AMANHÃ/HOJE')).toEqual(['VEJA EM EXEMPLO.COM/BBB AMANHÃ', 'HOJE']);
    expect(partirNasVersoes('AMANHÃ/HOJE EM EXEMPLO.COM/BBB')).toEqual(['AMANHÃ', 'HOJE EM EXEMPLO.COM/BBB']);
    expect(partirNasVersoes('SÁBADO/AMANHÃ/HOJE')).toEqual(['SÁBADO', 'AMANHÃ', 'HOJE']);
    // o endereço sozinho e a data não partem
    expect(partirNasVersoes('EXEMPLO.COM/BBB')).toEqual(['EXEMPLO.COM/BBB']);
    expect(partirNasVersoes('SÁBADO 15/11')).toEqual(['SÁBADO 15/11']);
    // a data junto com as versões continua sem partir (a regra de antes: toda barra entre letras)
    expect(partirNasVersoes('AMANHÃ/HOJE 15/11')).toEqual(['AMANHÃ/HOJE 15/11']);
  });

  it('vira uma arte por versão, cada uma com o endereço inteiro', () => {
    const s = exportar(roteiro(par({ a: 'VEJA EM EXEMPLO.COM/BBB AMANHÃ', id: 'a1', grupo: 'g1' }, '/', { a: 'HOJE', id: 'a2', grupo: 'g1' })));
    expect(s.artes.map((a) => a.texto)).toEqual(['VEJA EM EXEMPLO.COM/BBB AMANHÃ', 'VEJA EM EXEMPLO.COM/BBB HOJE']);
    expect(s.artes.map((a) => a.grupoVersoes)).toEqual(['g1', 'g1']);
    expect(s.roteiro.versoes).toEqual(['AMANHÃ', 'HOJE']);
    // o endereço no fim também
    const fim = exportar(roteiro(par({ a: 'AMANHÃ', id: 'a1', grupo: 'g1' }, '/', { a: 'HOJE EM EXEMPLO.COM/BBB', id: 'a2', grupo: 'g1' })));
    expect(fim.artes.map((a) => a.texto)).toEqual(['AMANHÃ EM EXEMPLO.COM/BBB', 'HOJE EM EXEMPLO.COM/BBB']);
    // as versões sem endereço ficam como sempre
    const sem = exportar(roteiro(par({ a: 'ESTREIA AMANHÃ', id: 'a1', grupo: 'g1' }, '/', { a: 'HOJE', id: 'a2', grupo: 'g1' })));
    expect(sem.artes.map((a) => a.texto)).toEqual(['ESTREIA AMANHÃ', 'HOJE']);
    // a marca do ⌘U de antes do #345 (o endereço partido em dois): o endereço se junta e vale para as duas versões
    const antiga = exportar(roteiro(par({ a: 'VEJA EM EXEMPLO.COM', id: 'a1', grupo: 'g1' }, '/', { a: 'BBB AMANHÃ', id: 'a2', grupo: 'g1' }, '/', { a: 'HOJE', id: 'a3', grupo: 'g1' })));
    expect(antiga.artes.map((a) => a.texto)).toEqual(['VEJA EM EXEMPLO.COM/BBB AMANHÃ', 'VEJA EM EXEMPLO.COM/BBB HOJE']);
  });

  it('o importador parte só nas versões', async () => {
    const { interpretar, montarDoc } = await import('../src/importar/interpretar');
    const blocos = [{ tipo: 'p' as const, par: [{ t: 'LOC: ' }, { t: 'VEJA EM EXEMPLO.COM/BBB AMANHÃ/HOJE', u: true, b: true }] }];
    const imp = interpretar({ arquivo: 'Teste_1_1.docx', formato: 'docx', autor: 'Fulana de Tal', blocos }, { anoPadrao: 2026, hoje: '2026-10-25' });
    const s = exportar({ id: 't', meta: imp.meta, doc: montarDoc(imp), revisao: 1, criadoEm: '', atualizadoEm: '' });
    expect(s.artes.map((a) => a.texto)).toEqual(['VEJA EM EXEMPLO.COM/BBB AMANHÃ', 'VEJA EM EXEMPLO.COM/BBB HOJE']);
  });
});

describe('#369: a arte com o endereço espalhado, na marca da versão', () => {
  const doc = () =>
    roteiro(
      par({ a: 'VEJA EM EXEMPLO.COM/BBB AMANHÃ', id: 'a1', grupo: 'g1' }, '/', { a: 'HOJE', id: 'a2', grupo: 'g1' }),
      par('E SÓ ', { a: 'HOJE', id: 'a9' }, ' TEM'),
    );
  it('a lista das artes sabe o trecho da marca da versão', () => {
    const s = exportar(doc());
    expect(s.artes.map((a) => [a.texto, a.noTexto ?? null])).toEqual([
      ['VEJA EM EXEMPLO.COM/BBB AMANHÃ', null],
      ['VEJA EM EXEMPLO.COM/BBB HOJE', 'HOJE'],
      ['HOJE', null],
    ]);
  });
  it('renomear a arte inteira reescreve só a versão, na marca dela', async () => {
    const { renomeiosNasMarcas, reescreverArtes } = await import('../src/modelo/arteNoTexto');
    const espalhadas = exportar(doc()).artes.filter((a) => a.noTexto);
    const r = { antes: 'VEJA EM EXEMPLO.COM/BBB HOJE', depois: 'VEJA EM EXEMPLO.COM/BBB HOJE 22H' };
    const nasMarcas = renomeiosNasMarcas(espalhadas, [r]);
    expect(nasMarcas).toEqual([{ antes: 'HOJE', depois: 'HOJE 22H', id: 'a2', de: r }]);
    const feito = reescreverArtes(doc().doc, nasMarcas);
    expect(feito.reescritas).toEqual(nasMarcas);
    const textos = (feito.doc.content ?? []).flatMap((p) => (p.content ?? []).filter((n) => n.marks?.length).map((n) => n.text));
    // a outra marca "HOJE" (fora do grupo) fica
    expect(textos).toEqual(['VEJA EM EXEMPLO.COM/BBB AMANHÃ', 'HOJE 22H', 'HOJE']);
    expect(exportar({ ...doc(), doc: feito.doc }).artes.map((a) => a.texto)).toEqual(['VEJA EM EXEMPLO.COM/BBB AMANHÃ', 'VEJA EM EXEMPLO.COM/BBB HOJE 22H', 'HOJE']);
    // o nome novo sem o endereço vai inteiro para a marca
    expect(renomeiosNasMarcas(espalhadas, [{ antes: r.antes, depois: 'SÓ HOJE' }])[0]).toMatchObject({ antes: 'HOJE', depois: 'SÓ HOJE', id: 'a2' });
  });
  it('a leitura de antes (a versão sem o endereço) vale como a de agora', async () => {
    const { vistoComOEndereco } = await import('../src/modelo/arteNoTexto');
    const espalhadas = exportar(doc()).artes.filter((a) => a.noTexto);
    expect(vistoComOEndereco(['VEJA EM EXEMPLO.COM/BBB AMANHÃ', 'HOJE (RDP)', 'PAREDAO'], espalhadas)).toEqual(['VEJA EM EXEMPLO.COM/BBB AMANHÃ', 'VEJA EM EXEMPLO.COM/BBB HOJE (RDP)', 'PAREDAO']);
    // a leitura que já tem o nome inteiro fica
    expect(vistoComOEndereco(['VEJA EM EXEMPLO.COM/BBB HOJE', 'HOJE'], espalhadas)).toEqual(['VEJA EM EXEMPLO.COM/BBB HOJE', 'HOJE']);
  });
});
