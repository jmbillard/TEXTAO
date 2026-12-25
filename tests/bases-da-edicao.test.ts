import { describe, expect, it } from 'vitest';
import { REGRA_DAS_BASES, baseDaEdicao, nomeDaPastaDaBase, pastaDaEdicao } from '../src/modelo/basesDaEdicao';

/* A regra das bases da edição (#220): EDIT RJ / CATEGORIA / ATRAÇÃO / CLAQUETE. A praça decide RJ ou SP; o PROMeiro
   só mostra o caminho, não cria a pasta. Nomes inventados. */

describe('a pasta da edição pela praça', () => {
  it('SP vai para EDIT SP; as outras (e sem praça) para EDIT RJ', () => {
    expect(pastaDaEdicao('SP')).toBe('EDIT SP');
    expect(pastaDaEdicao('sp')).toBe('EDIT SP');
    expect(pastaDaEdicao('RJ')).toBe('EDIT RJ');
    expect(pastaDaEdicao('G5')).toBe('EDIT RJ');
    expect(pastaDaEdicao('')).toBe('EDIT RJ');
  });
});

describe('o nome de cada pasta', () => {
  it('em maiúsculas, com o acento, sem o que o Windows recusa (a barra da data vira hífen)', () => {
    expect(nomeDaPastaDaBase('A Dona do Sítio')).toBe('A DONA DO SÍTIO');
    expect(nomeDaPastaDaBase('Chef(Fut)3/11')).toBe('CHEF(FUT)3-11');
    expect(nomeDaPastaDaBase('  O "Show": Ao Vivo?  ')).toBe('O SHOW AO VIVO');
    expect(nomeDaPastaDaBase('Tela * Quente <SP> | 2')).toBe('TELA QUENTE SP 2');
  });
  it('sem ponto nem espaço no fim (o Windows também recusa)', () => {
    expect(nomeDaPastaDaBase('Novelas.')).toBe('NOVELAS');
  });
});

describe('a base da edição', () => {
  it('a regra é escrita com os tokens do Padeiro (#244)', () => {
    expect(REGRA_DAS_BASES).toBe('{edit}\\{categoria}\\{atracao}\\{claquete}');
  });

  it('EDIT RJ / CATEGORIA / ATRAÇÃO / CLAQUETE, com o caminho no Windows e no Mac; a atração como o Padeiro escreve a pasta (sem acento)', () => {
    const b = baseDaEdicao({ praca: 'RJ', categoria: 'Novela', atracao: 'A Dona do Sítio', claquete: 'DONASITIO CH1 14/12' });
    expect(b.partes.map((p) => p.texto)).toEqual(['EDIT RJ', 'NOVELA', 'A DONA DO SITIO', 'DONASITIO CH1 14-12']);
    expect(b.partes.every((p) => !p.falta)).toBe(true);
    expect(b.completa).toBe(true);
    expect(b.win).toBe('EDIT RJ\\NOVELA\\A DONA DO SITIO\\DONASITIO CH1 14-12');
    expect(b.mac).toBe('EDIT RJ/NOVELA/A DONA DO SITIO/DONASITIO CH1 14-12');
  });

  it('outra regra, com os mesmos tokens: a pasta do ano entre a atração e a claquete', () => {
    const b = baseDaEdicao({ praca: 'SP', categoria: 'Esporte', atracao: 'Arena Domingo', claquete: 'ARENA 6/12', regra: '{edit}/{categoria}/{atracao}/{ano}/{claquete}', agora: new Date(2026, 11, 6) });
    expect(b.mac).toBe('EDIT SP/ESPORTE/ARENA DOMINGO/2026/ARENA 6-12');
    expect(b.partes.at(-1)).toEqual({ texto: 'ARENA 6-12', claquete: true });
  });

  it('a praça SP leva para EDIT SP', () => {
    expect(baseDaEdicao({ praca: 'SP', categoria: 'Esporte', atracao: 'Arena Domingo', claquete: 'ARENA 6/12 SP' }).partes[0].texto).toBe('EDIT SP');
  });

  it('sem categoria: "CATEGORIA?" marcado e a base incompleta (não dá para copiar)', () => {
    const b = baseDaEdicao({ praca: 'RJ', categoria: '', atracao: 'Festival das Luzes', claquete: 'FESTLUZ 2/12' });
    expect(b.partes[1]).toEqual({ texto: 'CATEGORIA?', falta: true });
    expect(b.completa).toBe(false);
    expect(b.win).toBe('');
  });

  it('sem atração: "ATRAÇÃO?" marcado', () => {
    const b = baseDaEdicao({ praca: 'RJ', categoria: '', atracao: '', claquete: 'XYZ 2/12' });
    expect(b.partes.map((p) => p.texto)).toEqual(['EDIT RJ', 'CATEGORIA?', 'ATRAÇÃO?', 'XYZ 2-12']);
    expect(b.partes.filter((p) => p.falta).length).toBe(2);
  });

  it('a claquete é a última parte, em destaque', () => {
    const b = baseDaEdicao({ praca: 'RJ', categoria: 'Filme', atracao: 'Cine Madrugada', claquete: 'cine madrugada 3/12' });
    expect(b.partes.at(-1)).toEqual({ texto: 'CINE MADRUGADA 3-12', claquete: true });
  });
});
