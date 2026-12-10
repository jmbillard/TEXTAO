import { describe, expect, it } from 'vitest';
import { CODIGOS_DE_FABRICA, codigosArrumados, codigosDaConfiguracao, conferirCodigos, lerCodigoDeVersao } from '../src/modelo/codigosDeVersao';
import { codigoDasVersoes, linhaDaPauta, lerVersoesConhecidas, leituraDasVersoes } from '../src/modelo/pauta';
import { nomeComOSufixo, versoesDaChamada, versoesDoRoteiro } from '../src/modelo/versoesDoRoteiro';
import { propostaDaClaquete } from '../src/modelo/correcaoDeGrafia';

const HOJE = '2026-12-03';
const codigo = (v: { lista: { codigo: string }[] }) => v.lista.map((x) => x.codigo).join('');

/* #442: o universo dos códigos de versão é uma configuração. A pauta manda, mas só vale o código que está no universo;
   o que não está nele é nome (título ou complemento), nunca versão. */

describe('lerCodigoDeVersao: o código no universo de fábrica', () => {
  it('os de fábrica são M, D, P, N, A, H, MNT e PRO', () => {
    expect(CODIGOS_DE_FABRICA.map((c) => c.codigo)).toEqual(['M', 'D', 'P', 'N', 'A', 'H', 'MNT', 'PRO']);
  });

  it('as letras combinam, na ordem de exibição; MNT e PRO são inteiros', () => {
    expect(lerCodigoDeVersao('ha')).toEqual({ padrao: 'AH', codigos: ['A', 'H'] });
    expect(lerCodigoDeVersao('NAHP')).toEqual({ padrao: 'PNAH', codigos: ['P', 'N', 'A', 'H'] });
    expect(lerCodigoDeVersao('mnt')).toEqual({ padrao: 'MNT', codigos: ['MNT'] });
    expect(lerCodigoDeVersao('PRO')).toEqual({ padrao: 'PRO', codigos: ['PRO'] });
  });

  it('as outras grafias: DIA é D, MES e MÊS são M, MANUT é MNT', () => {
    expect(lerCodigoDeVersao('Dia')).toEqual({ padrao: 'D', codigos: ['D'] });
    expect(lerCodigoDeVersao('MÊS')).toEqual({ padrao: 'M', codigos: ['M'] });
    expect(lerCodigoDeVersao('Manut')).toEqual({ padrao: 'MNT', codigos: ['MNT'] });
  });

  it('o que está fora do universo é nome: INST, GERAL, PIL, PILULA, TEASER, DAI, letra repetida', () => {
    for (const fora of ['INST', 'GERAL', 'PIL', 'PILULA', 'TEASER', 'DAI', 'AA', 'Making Maes', '']) expect(lerCodigoDeVersao(fora)).toBeNull();
  });
});

describe('lerCodigoDeVersao: o universo configurado', () => {
  const sem = (...codigos: string[]) => CODIGOS_DE_FABRICA.filter((c) => !codigos.includes(c.codigo));

  it('o código que saiu do universo deixa de ser versão, e a grafia dele também', () => {
    const universo = sem('P', 'MNT');
    expect(lerCodigoDeVersao('PNAH', universo)).toBeNull();
    expect(lerCodigoDeVersao('NAH', universo)).toEqual({ padrao: 'NAH', codigos: ['N', 'A', 'H'] });
    expect(lerCodigoDeVersao('MNT', universo)).toBeNull();
    expect(lerCodigoDeVersao('MANUT', universo)).toBeNull();
  });

  it('o código criado pelo admin é inteiro, mesmo com uma letra só', () => {
    const universo = [...CODIGOS_DE_FABRICA, { id: 'esp', codigo: 'ESP', significado: 'especial' }, { id: 'x', codigo: 'X', significado: 'extra' }];
    expect(lerCodigoDeVersao('esp', universo)).toEqual({ padrao: 'ESP', codigos: ['ESP'] });
    expect(lerCodigoDeVersao('X', universo)).toEqual({ padrao: 'X', codigos: ['X'] });
    expect(lerCodigoDeVersao('XA', universo)).toBeNull();
  });
});

describe('a pauta só produz versões do universo', () => {
  const ESP = { id: 'esp', codigo: 'ESP', significado: 'especial' };

  it('o prólogo, de ponta a ponta: da linha da pauta ao sufixo na tela', () => {
    const linha = linhaDaPauta({ id: 'l1', claquete: 'Terra(Prólogo)3/12 (PRO)', editor: 'Editor Fictício', data: HOJE })!;
    expect(linha.versoes).toEqual([{ codigo: 'PRO', rotulo: 'prólogo', conhecida: true }]);
    expect(codigoDasVersoes(linha.versoes)).toBe('(PRO)');
    const v = versoesDaChamada({ lidas: [], claquete: 'Terra(Prólogo)3/12', planilha: linha.texto, apelido: '', dia: HOJE });
    expect([codigo(v), v.de]).toEqual(['PRO', 'planilha']);
    expect(nomeComOSufixo('Terra(Prólogo)3/12', v.lista, true)).toBe('Terra(Prólogo)3/12 (PRO)');
    expect(leituraDasVersoes(v.lista)).toBe('prólogo');
  });

  it('MANUT é o MNT: lido, mostrado e corrigido no padrão', () => {
    expect(lerVersoesConhecidas('Chef(Manut) 3/12 (MANUT)', HOJE).versoes.map((x) => x.rotulo)).toEqual(['manutenção da grade']);
    expect(codigoDasVersoes(lerVersoesConhecidas('Chef 3/12 (Manut)', HOJE).versoes)).toBe('(MNT)');
    expect(propostaDaClaquete('Chef 3/12 (MANUT)')).toEqual({ tipo: 'corrigir', de: 'Chef 3/12 (MANUT)', para: 'Chef 3/12 (MNT)' });
  });

  it('INST, GERAL, PIL, TEASER e (Dai) ficam no nome: complemento, nunca versão', () => {
    for (const c of ['Rede 3/12 (INST)', 'Rede 3/12 (GERAL)', 'Novela 3/12 (PIL)', 'Filme 3/12 (TEASER)', 'Rensga(Dai)']) expect(lerVersoesConhecidas(c, HOJE)).toEqual({ versoes: [], semVersao: c });
    // o (Dai) no meio é complemento; o (P) no fim é a versão
    expect(lerVersoesConhecidas('Estrelas(Dai)-2 (P)', HOJE).semVersao).toBe('Estrelas(Dai)-2');
  });

  it('o código criado vale; o tirado vira nome', () => {
    const universo = [...CODIGOS_DE_FABRICA.filter((c) => c.codigo !== 'P'), ESP];
    expect(lerVersoesConhecidas('Show 4/12 (ESP)', HOJE, universo)).toEqual({ versoes: [{ codigo: 'ESP', rotulo: 'especial', conhecida: true }], semVersao: 'Show 4/12' });
    expect(lerVersoesConhecidas('Show 4/12 (PNAH)', HOJE, universo)).toEqual({ versoes: [], semVersao: 'Show 4/12 (PNAH)' });
    expect(lerVersoesConhecidas('Show 4/12 NAH', HOJE, universo).versoes.map((x) => x.codigo)).toEqual(['N', 'A', 'H']);
  });

  it('o significado mudado do A vale na dica; o de fábrica de N sai da data', () => {
    const universo = CODIGOS_DE_FABRICA.map((c) => (c.codigo === 'A' ? { ...c, significado: 'no dia seguinte' } : c));
    expect(lerVersoesConhecidas('Show 4/12 (NA)', HOJE, universo).versoes.map((x) => x.rotulo)).toEqual(['nesta sex', 'no dia seguinte']);
  });

  it('o texto do roteiro só escolhe do universo', () => {
    const semA = CODIGOS_DE_FABRICA.filter((c) => c.codigo !== 'A');
    expect(versoesDoRoteiro(['AMANHÃ', 'HOJE'], 'Show 4/12', HOJE).map((x) => x.codigo)).toEqual(['A', 'H']);
    expect(versoesDoRoteiro(['AMANHÃ', 'HOJE'], 'Show 4/12', HOJE, semA).map((x) => x.codigo)).toEqual(['H']);
  });
});

describe('o código no apelido não vence mais a pauta', () => {
  it('a pauta vale sobre o código digitado no apelido e sobre as versões à mão', () => {
    const apelido = versoesDaChamada({ lidas: [], claquete: 'Show 4/12', planilha: 'Show 4/12 (H)', apelido: 'A estreia 4/12 (N)', dia: HOJE });
    expect([codigo(apelido), apelido.de]).toEqual(['H', 'planilha']);
    const mao = versoesDaChamada({ lidas: [], claquete: 'Show 4/12', planilha: 'Show 4/12 (H)', apelido: '', mao: 'AH', dia: HOJE });
    expect([codigo(mao), mao.de]).toEqual(['H', 'planilha']);
  });

  it('sem o código na pauta, o do apelido ainda vale sobre o texto do roteiro', () => {
    const lidas = versoesDoRoteiro(['AMANHÃ'], 'Show 4/12', HOJE);
    const v = versoesDaChamada({ lidas, claquete: 'Show 4/12', planilha: 'Show 4/12', apelido: 'A estreia 4/12 (N)', dia: HOJE });
    expect([codigo(v), v.de]).toEqual(['N', 'apelido']);
  });
});

describe('os códigos na Configuração', () => {
  const fabrica = codigosArrumados([...CODIGOS_DE_FABRICA]);

  it('sem nada salvo (ou ilegível), valem os de fábrica', () => {
    expect(codigosDaConfiguracao({}).map((c) => c.codigo)).toEqual(['M', 'D', 'P', 'N', 'A', 'H', 'MNT', 'PRO']);
    expect(codigosDaConfiguracao({ CODIGOS_DE_VERSAO: '{x' })).toHaveLength(8);
    const salvos = JSON.stringify([{ id: 'a', codigo: 'A', significado: 'amanhã' }, { id: 'esp', codigo: 'ESP', significado: 'especial' }]);
    expect(codigosDaConfiguracao({ CODIGOS_DE_VERSAO: salvos }).map((c) => c.codigo)).toEqual(['A', 'ESP']);
  });

  it('arruma o que veio da tela: o código em maiúsculas, sem acento nem parênteses; o novo ganha o id do código', () => {
    expect(codigosArrumados([{ codigo: ' (esp) ', significado: '  especial  ' }, { id: 'a', codigo: 'a', significado: 'amanhã' }])).toEqual([
      { id: 'esp', codigo: 'ESP', significado: 'especial' },
      { id: 'a', codigo: 'A', significado: 'amanhã' },
    ]);
  });

  it('a conferência recusa o vazio, o repetido, a outra grafia, a combinação de letras, o número e o sem significado', () => {
    const com = (...novos: { codigo: string; significado: string }[]) => conferirCodigos(codigosArrumados([...fabrica, ...novos]), fabrica);
    expect(com({ codigo: 'ESP', significado: 'especial' }).ok).toBe(true);
    expect(com({ codigo: '', significado: 'x' }).ok).toBe(false);
    expect(com({ codigo: 'PRO', significado: 'outro' }).ok).toBe(false);
    expect(com({ codigo: 'DIA', significado: 'dia' }).ok).toBe(false);
    expect(com({ codigo: 'AH', significado: 'amanhã e hoje' }).ok).toBe(false);
    expect(com({ codigo: 'ESP', significado: '' }).ok).toBe(false);
    expect(com({ codigo: '2027', significado: 'ano' }).ok).toBe(false);
    expect(conferirCodigos([], fabrica).ok).toBe(false);
  });

  it('criar, renomear e tirar entram no "o que muda" (o histórico); tirar avisa que o código vira nome', () => {
    const novos = [...fabrica.filter((c) => c.codigo !== 'MNT').map((c) => (c.codigo === 'PRO' ? { ...c, codigo: 'PRL' } : c)), { id: '', codigo: 'ESP', significado: 'especial' }];
    const r = conferirCodigos(codigosArrumados(novos), fabrica);
    expect(r.ok).toBe(true);
    expect(r.muda).toEqual([
      { oque: 'Códigos de versão · Código PRO', antes: 'PRO', depois: 'PRL' },
      { oque: 'Códigos de versão · ESP', antes: '—', depois: 'especial' },
      { oque: 'Códigos de versão · MNT', antes: 'manutenção da grade', depois: '—' },
    ]);
    expect(r.itens.find((i) => i.tipo === 'aviso')?.detalhe).toMatch(/^MNT sai do universo/);
  });
});
