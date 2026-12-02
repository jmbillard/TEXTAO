import { describe, expect, it } from 'vitest';
import { pastasCalculadas, servidoresDasAtracoes } from '../src/modelo/pastasDasAtracoes';

/* As pastas das atrações calculadas pelo PROMeiro (#432): a mesma regra que hoje é fórmula no Teable. Os campos
   digitados (`projeto` e `output`, como o Padeiro manda e a ficha grava) dão o caminho no Windows e no Mac
   (projeto_win, projeto_mac, output_win, output_mac). Os casos são os dos testes que já existiam (o projeto da atração
   nova do Padeiro, #144; os tokens nos caminhos, #244), com servidores e atrações inventados. */

describe('as pastas calculadas, iguais às da fórmula para os mesmos dados', () => {
  it('o caminho de rede do Windows fica igual no Windows e vira o volume montado no Mac', () => {
    // padeiro-projeto-servidor.test.ts: projeto e projeto_win iguais
    expect(pastasCalculadas({ projeto: '\\\\servidor-falso\\VFX\\PROGRAMAS\\SHOW DA NOITE\\2026', output: '\\\\servidor-falso\\OUTPUT\\PROGRAMAS\\SHOW DA NOITE' })).toEqual({
      projeto_win: '\\\\servidor-falso\\VFX\\PROGRAMAS\\SHOW DA NOITE\\2026',
      projeto_mac: '/Volumes/VFX/PROGRAMAS/SHOW DA NOITE/2026',
      output_win: '\\\\servidor-falso\\OUTPUT\\PROGRAMAS\\SHOW DA NOITE',
      output_mac: '/Volumes/OUTPUT/PROGRAMAS/SHOW DA NOITE',
    });
  });

  it('o caminho com as barras do Mac (//servidor/…) sai com a barra invertida no Windows', () => {
    const p = pastasCalculadas({ projeto: '//servidor-falso/VFX/PROGRAMAS/LA NA MINHA VILA/2026' });
    expect(p.projeto_win).toBe('\\\\servidor-falso\\VFX\\PROGRAMAS\\LA NA MINHA VILA\\2026');
    expect(p.projeto_mac).toBe('/Volumes/VFX/PROGRAMAS/LA NA MINHA VILA/2026');
  });

  it('os tokens do caminho ficam no valor calculado (o card e a ficha preenchem na hora de mostrar)', () => {
    const p = pastasCalculadas({ projeto: '\\\\arte-srv\\{categoria}\\{atracao}\\{ano}', output: '\\\\arte-srv\\OUT\\{atracao}\\{o_que_e}' });
    expect(p).toEqual({ projeto_win: '\\\\arte-srv\\{categoria}\\{atracao}\\{ano}', projeto_mac: '/Volumes/{categoria}/{atracao}/{ano}', output_win: '\\\\arte-srv\\OUT\\{atracao}\\{o_que_e}', output_mac: '/Volumes/OUT/{atracao}/{o_que_e}' });
  });

  it('do Mac para o Windows, o servidor sai das outras atrações (o mesmo volume já visto num caminho de rede)', () => {
    const servidores = servidoresDasAtracoes([{ projeto_win: '\\\\servidor-falso\\VFX\\NOVELAS\\NOVELA INVENTADA' }]);
    expect(pastasCalculadas({ projeto: '/Volumes/VFX/SHOWS/SHOW INVENTADO' }, servidores)).toMatchObject({ projeto_win: '\\\\servidor-falso\\VFX\\SHOWS\\SHOW INVENTADO', projeto_mac: '/Volumes/VFX/SHOWS/SHOW INVENTADO' });
    // sem o servidor conhecido, o Windows fica vazio
    expect(pastasCalculadas({ projeto: '/Volumes/OUTRO/SHOW INVENTADO' }, servidores)).toMatchObject({ projeto_win: '', projeto_mac: '/Volumes/OUTRO/SHOW INVENTADO' });
  });

  it('só a pasta digitada é calculada; sem nenhuma, nada (o que a atração já tinha fica)', () => {
    expect(pastasCalculadas({ output: '\\\\servidor-falso\\OUTPUT\\X' })).toEqual({ output_win: '\\\\servidor-falso\\OUTPUT\\X', output_mac: '/Volumes/OUTPUT/X' });
    expect(pastasCalculadas({})).toEqual({});
    // a pasta apagada apaga as calculadas
    expect(pastasCalculadas({ projeto: '' })).toEqual({ projeto_win: null, projeto_mac: null });
  });
});
