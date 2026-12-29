import { describe, expect, it } from 'vitest';
import { chaveSemAsVersoes } from '../src/modelo/versoesDoRoteiro';
import { atracaoAlemDoNome, claqueteDaLetraAnterior, nomeSemALetra } from '../src/modelo/claquete';
import { cruzarComAProducao, linhaDaPauta, type LinhaDaPauta, type ProducaoNaPauta } from '../src/modelo/pauta';
import { apelidoDaLinhaDaPauta } from '../src/modelo/transformacoes';

/* A Claquete com id (ADR 0015, #492): as contas sem banco. O nome no padrão (a planilha da edição e a letra nova o usam),
   a letra nova que entra na Claquete da anterior (mesmo nome sem a letra, mesma praça, até 92 dias antes) e a Pauta, que
   casa pelo nome e mostra o apelido da Claquete da Produção casada. Claquetes fictícias. */

describe('chaveSemAsVersoes: o nome no padrão', () => {
  it('sem pontuação, caixa, acento, o código das versões e a praça no fim', () => {
    expect(chaveSemAsVersoes('Show Fictício 27/11 (AH)')).toBe('SHOW FICTICIO 27 11');
    expect(chaveSemAsVersoes('show ficticio 27/11 AH')).toBe('SHOW FICTICIO 27 11');
    expect(chaveSemAsVersoes('Show Fictício 27/11 (H) RJ')).toBe('SHOW FICTICIO 27 11');
    expect(chaveSemAsVersoes('Chef(Fut)3/11 (MES)')).toBe(chaveSemAsVersoes('CHEF (FUT) 3/11 (M)'));
    expect(chaveSemAsVersoes('Outro Show 25/11')).not.toBe(chaveSemAsVersoes('Show 25/11'));
    expect(chaveSemAsVersoes('  ')).toBe('');
  });
});

describe('nomeSemALetra: o nome que a letra nova procura', () => {
  it('tira a letra do fim e a versão do roteiro; sem letra, é a A', () => {
    expect(nomeSemALetra('Chef(Fut)3/11', null, [])).toEqual({ chave: 'CHEF FUT 3 11', letra: 'A' });
    expect(nomeSemALetra('Chef(Fut)3/11 B', null, [])).toEqual({ chave: 'CHEF FUT 3 11', letra: 'B' });
    expect(nomeSemALetra('Chef(Fut)3/11 B V2', null, [])).toEqual({ chave: 'CHEF FUT 3 11', letra: 'B' });
    expect(nomeSemALetra('Chef(Fut)3/11 V2', null, [])).toEqual({ chave: 'CHEF FUT 3 11', letra: 'A' });
  });

  it.each(['B', 'D', 'M', 'P', 'N', 'H'])('a %s é a letra da chamada; o código entre parênteses, não', (letra) => {
    expect(nomeSemALetra(`Chef(Fut)3/11 ${letra}`, null, [])).toEqual({ chave: 'CHEF FUT 3 11', letra });
    expect(nomeSemALetra('Chef(Fut)3/11 (D)', null, [])).toEqual({ chave: 'CHEF FUT 3 11', letra: 'A' });
  });

  it.each(['A', 'A V2', 'AH', 'Dp', 'Manut', '(N)'])('"%s" no fim é a primeira chamada, na mesma chave', (fim) => {
    expect(nomeSemALetra(`Chef(Fut)3/11 ${fim}`, null, [])).toEqual({ chave: 'CHEF FUT 3 11', letra: 'A' });
  });

  it('a letra guardada no roteiro (#166) vale sobre o nome', () => {
    expect(nomeSemALetra('Chef(Fut)3/11', 'C', [])).toEqual({ chave: 'CHEF FUT 3 11', letra: 'C' });
  });
});

describe('claqueteDaLetraAnterior: a letra nova entra na Claquete da anterior', () => {
  const da = (id: string, criadaEm: string, praca = 'G5', chave = 'CHEF FUT 3 11') => ({ id, chave, pracas: [praca], criadaEm });
  const b = (quando: string, praca = 'G5') => ({ chave: 'CHEF FUT 3 11', letra: 'B', praca, quando });

  it('a mais recente de mesmo nome e praça que nasceu até 92 dias antes', () => {
    const candidatas = [da('ano-passado', '2025-10-30T12:00:00Z'), da('a', '2026-10-30T12:00:00Z'), da('depois', '2026-11-05T12:00:00Z')];
    expect(claqueteDaLetraAnterior(candidatas, b('2026-11-02T12:00:00Z'))).toBe('a');
  });

  it('não herda fora dos 92 dias', () => {
    expect(claqueteDaLetraAnterior([da('a', '2026-08-01T12:00:00Z')], b('2026-11-02T12:00:00Z'))).toBeNull();
    expect(claqueteDaLetraAnterior([da('a', '2026-08-03T12:00:00Z')], b('2026-11-02T12:00:00Z'))).toBe('a');
  });

  it('não herda de outra praça nem de outro nome', () => {
    expect(claqueteDaLetraAnterior([da('sp', '2026-10-30T12:00:00Z', 'SP')], b('2026-11-02T12:00:00Z'))).toBeNull();
    expect(claqueteDaLetraAnterior([da('outra', '2026-10-30T12:00:00Z', 'G5', 'CHEF FUT 4 11')], b('2026-11-02T12:00:00Z'))).toBeNull();
  });

  it('a Claquete com Produções de várias praças (associadas à mão) serve à letra de qualquer uma delas', () => {
    const filme = { id: 'filme', chave: 'CHEF FUT 3 11', pracas: ['FILMES', 'G5'], criadaEm: '2026-10-30T12:00:00Z' };
    expect(claqueteDaLetraAnterior([filme], b('2026-11-02T12:00:00Z', 'G5'))).toBe('filme');
    expect(claqueteDaLetraAnterior([filme], b('2026-11-02T12:00:00Z', 'SP'))).toBeNull();
  });

  it('a A (sem letra) não procura: nasce numa Claquete nova', () => {
    expect(claqueteDaLetraAnterior([da('a', '2026-10-30T12:00:00Z')], { ...b('2026-11-02T12:00:00Z'), letra: 'A' })).toBeNull();
  });
});

describe('a Pauta casa pelo nome e mostra o apelido da Claquete da Produção casada', () => {
  let n = 0;
  const linha = (texto: string, dia = '2026-11-27'): LinhaDaPauta =>
    linhaDaPauta({ id: `r${++n}`, claquete: texto, editor: { id: 'recRita', title: 'Rita Fontes' }, data: `${dia}T03:00:00.000Z`, expediente_inicio: `${dia}T09:00:00.000Z`, expediente_fim: `${dia}T18:00:00.000Z`, anotacao: null })!;
  const producao = (id: string, claquete: string, praca = ''): ProducaoNaPauta => ({ id, claquete, praca, etapa: 'entrada', artes: null, designers: [], alta: false, entradaEm: '2026-11-20T12:00:00.000Z', entregaEm: null });
  const apelidos: Record<string, { apelido: string; mao: string }> = { 'p-show-rj': { apelido: 'A estreia fictícia', mao: 'H' } };
  const daProducao = (id: string) => apelidos[id] ?? { apelido: '', mao: '' };

  it('a linha que casa mostra o apelido da Claquete da Produção dela; a sem Produção, o nome da planilha', () => {
    const [comProducao, semProducao] = cruzarComAProducao([linha('Show Fictício 27/11 (A) RJ'), linha('Festa Fictícia 27/11')], [producao('p-show-rj', 'Show Fictício 27/11 RJ', 'RJ')], (c) => c.replace(/ (SP|RJ)$/, ''));
    expect(apelidoDaLinhaDaPauta(comProducao, daProducao)).toEqual({ apelido: 'A estreia fictícia', mao: 'H' });
    expect(apelidoDaLinhaDaPauta(semProducao, daProducao)).toEqual({ apelido: '', mao: '' });
    expect(semProducao.texto).toBe('Festa Fictícia 27/11');
  });

  it('o apelido de uma praça não vale na outra: a linha de SP fica com a Produção de SP', () => {
    const [sp] = cruzarComAProducao([linha('Show Fictício 27/11 SP')], [producao('p-show-rj', 'Show Fictício 27/11 RJ', 'RJ'), producao('p-show-sp', 'Show Fictício 27/11 SP', 'SP')], (c) => c.replace(/ (SP|RJ)$/, ''));
    expect(apelidoDaLinhaDaPauta(sp, daProducao).apelido).toBe('');
  });
});

describe('a atração que o nome do card já diz não se repete', () => {
  it('sem a data, a praça, a letra, a versão e o código, o nome é a atração', () => {
    for (const nome of ['Cozinha de Vó 28/12 SP', 'COZINHA DE VO 28/12', 'Cozinha de Vó 28/12 (MA) SP', 'Cozinha de Vó 28/12 B V2', 'Cozinha de Vó B', 'Cozinha de Vó'])
      expect(atracaoAlemDoNome('Cozinha de Vó', nome), nome).toBe('');
  });
  it('sem a data, a praça no fim sai antes da letra e da versão', () => {
    for (const nome of ['Cozinha de Vó SP', 'Cozinha de Vó B SP', 'Cozinha de Vó B V2 SP']) expect(atracaoAlemDoNome('Cozinha de Vó', nome), nome).toBe('');
    expect(atracaoAlemDoNome('Bom Dia', 'Bom Dia SP')).toBe('');
    expect(atracaoAlemDoNome('Bom Dia SP', 'Bom Dia SP')).toBe('');
  });
  it('na dúvida, a atração aparece: a letra ou a praça antes da data fazem parte do nome', () => {
    expect(atracaoAlemDoNome('Plano', 'Plano B 28/12 SP')).toBe('Plano');
    expect(atracaoAlemDoNome('Bom Dia', 'Bom Dia SP 28/12 DF')).toBe('Bom Dia');
    expect(atracaoAlemDoNome('Bom Dia SP', 'Bom Dia SP 28/12 DF')).toBe('');
    expect(atracaoAlemDoNome('Plano B', 'Plano B 28/12 SP')).toBe('');
  });
  it('o que o nome não diz fica', () => {
    expect(atracaoAlemDoNome('Cozinha de Vó', 'Receita da Semana 28/12 SP')).toBe('Cozinha de Vó');
    expect(atracaoAlemDoNome('Cozinha de Vó', 'Cozinha 28/12')).toBe('Cozinha de Vó');
    expect(atracaoAlemDoNome('Domingo Show', '')).toBe('Domingo Show');
  });
});
