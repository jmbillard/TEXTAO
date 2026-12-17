import { describe, expect, it } from 'vitest';
import { aplicarSugestao, referenciasDoCampo, sugestoesDoCaminho } from '../src/modelo/sugestoesDoCaminho';

/* O autocompletar do campo de caminho (#244): depois de \ ou /, as próximas pastas possíveis, tiradas dos caminhos que
   o PROMeiro já conhece (os das outras atrações, os da regra de cada área e os projetos que o Padeiro registrou); depois
   de {, os tokens, com o valor de exemplo da atração aberta. O PROMeiro não lê o servidor de arquivos. Servidores e
   pastas inventados. */

const REFS = [
  '\\\\arte-srv\\PROMO\\PROJETOS\\DONA DA CASA',
  '\\\\arte-srv\\PROMO\\PROJETOS\\ARENA\\{ano}',
  '\\\\arte-srv\\PROMO\\OUTPUT\\DONA DA CASA',
  '\\\\arte-srv\\PROMO\\OUTPUT\\ARENA',
  '//arte-srv/PROMO/PROJETOS/FESTA',
  '\\\\outro-srv\\SAIDA\\X',
];
const NOV = new Date(2026, 10, 29, 10);
const no = (texto: string, cursor = texto.length) => sugestoesDoCaminho({ texto, cursor, referencias: REFS, contexto: { atracao: 'Arena Domingo', agora: NOV } });
const nomes = (s: ReturnType<typeof no>) => s?.opcoes.map((o) => o.rotulo) ?? [];

describe('as pastas, depois da barra', () => {
  it('depois de \\\\servidor\\PROMO\\, as pastas que vêm depois nos caminhos conhecidos, a mais comum primeiro', () => {
    const s = no('\\\\arte-srv\\PROMO\\');
    expect(s?.tipo).toBe('pastas');
    expect(nomes(s)).toEqual(['PROJETOS', 'OUTPUT']);
  });

  it('as primeiras vêm no alto da lista, antes das mais comuns, e não se repetem', () => {
    const s = sugestoesDoCaminho({ texto: '\\\\arte-srv\\PROMO\\PROJETOS\\', cursor: 26, referencias: REFS, primeiras: ['\\\\arte-srv\\PROMO\\PROJETOS\\FESTA', '\\\\arte-srv\\PROMO\\PROJETOS\\NOVA DAQUI'] });
    expect(nomes(s)).toEqual(['FESTA', 'NOVA DAQUI', 'ARENA', 'DONA DA CASA']);
    // a primeira que não cabe no que se digitou não entra
    expect(nomes(sugestoesDoCaminho({ texto: '\\\\arte-srv\\PROMO\\OUTPUT\\', cursor: 24, referencias: REFS, primeiras: ['\\\\arte-srv\\PROMO\\PROJETOS\\NOVA DAQUI'] }))).toEqual(['ARENA', 'DONA DA CASA']);
  });

  it('a barra normal e a invertida valem igual, sem caixa', () => {
    expect(nomes(no('//arte-srv/promo/projetos/'))).toEqual(['ARENA', 'DONA DA CASA', 'FESTA']);
  });

  it('o que se digita depois da barra filtra pelo começo', () => {
    const s = no('\\\\arte-srv\\PROMO\\PROJETOS\\do');
    expect(nomes(s)).toEqual(['DONA DA CASA']);
    expect(s?.de).toBe('\\\\arte-srv\\PROMO\\PROJETOS\\'.length);
  });

  it('logo depois de \\\\, os servidores', () => {
    expect(nomes(no('\\\\'))).toEqual(['arte-srv', 'outro-srv']);
  });

  it('a pasta com token mostra o valor de exemplo', () => {
    const s = no('\\\\arte-srv\\PROMO\\PROJETOS\\ARENA\\');
    expect(s?.opcoes).toEqual([{ valor: '{ano}', rotulo: '{ano}', nota: '2026', tipo: 'pasta' }]);
  });

  it('sem barra, com a pasta já inteira ou sem nada que siga, nenhuma sugestão', () => {
    expect(no('\\\\arte-srv\\PROMO')).toBeNull();
    expect(no('\\\\arte-srv\\PROMO\\OUTPUT\\ARENA\\')).toBeNull();
    expect(no('Z:\\nada\\')).toBeNull();
  });

  it('só olha o que está antes do cursor', () => {
    expect(nomes(no('\\\\arte-srv\\PROMO\\XYZ', '\\\\arte-srv\\PROMO\\'.length))).toEqual(['PROJETOS', 'OUTPUT']);
  });
});

describe('o começo do caminho, antes da primeira barra (#294)', () => {
  it('o que se digita no campo vazio filtra os começos conhecidos (o servidor, com as barras), o mais comum primeiro', () => {
    const s = no('ar');
    expect(s?.tipo).toBe('pastas');
    expect(s?.de).toBe(0);
    // a barra normal e a invertida do mesmo servidor contam como um só
    expect(s?.opcoes.map((o) => [o.rotulo, o.valor])).toEqual([['\\\\arte-srv', '\\\\arte-srv\\']]);
    expect(nomes(no('o'))).toEqual(['\\\\outro-srv']);
  });

  it('a escolha entra com a barra no fim: as pastas seguintes já se oferecem', () => {
    const s = no('ar')!;
    const depois = aplicarSugestao('ar', 2, s, s.opcoes[0]);
    expect(depois.texto).toBe('\\\\arte-srv\\');
    expect(nomes(no(depois.texto))).toEqual(['PROMO']);
  });

  it('o campo vazio não abre nada sozinho; nenhum começo parecido, nada', () => {
    expect(no('')).toBeNull();
    expect(no('zz')).toBeNull();
  });
});

describe('os tokens, depois da chave', () => {
  it('todos, com o valor de exemplo para a atração aberta (ou o que ele é, sem valor)', () => {
    const s = no('\\\\arte-srv\\PROMO\\{');
    expect(s?.tipo).toBe('tokens');
    expect(s?.opcoes[0]).toEqual({ valor: '{atracao}', rotulo: '{atracao}', nota: 'ARENA DOMINGO', tipo: 'token' });
    expect(s?.opcoes.find((o) => o.valor === '{ano_producao}')?.nota).toMatch(/ano de produção/);
    expect(s?.de).toBe('\\\\arte-srv\\PROMO\\'.length);
  });

  it('o que se digita filtra (o começo antes do meio)', () => {
    expect(nomes(no('…\\{ano'))).toEqual(['{ano}', '{ano_proximo_mes}', '{ano_producao}']);
    expect(nomes(no('…\\{mes_'))).toEqual(['{mes_extenso}', '{proximo_mes_num}']);
    expect(nomes(no('…\\{extenso'))).toEqual(['{mes_extenso}']);
  });

  it('a chave já fechada não abre os tokens', () => {
    expect(no('…\\{ano}')).toBeNull();
  });
});

describe('aplicar a escolha', () => {
  it('a pasta entra no lugar do que se digitou, e o cursor vai para o fim dela', () => {
    const texto = '\\\\arte-srv\\PROMO\\PROJETOS\\do';
    const s = no(texto)!;
    expect(aplicarSugestao(texto, texto.length, s, s.opcoes[0])).toEqual({ texto: '\\\\arte-srv\\PROMO\\PROJETOS\\DONA DA CASA', cursor: '\\\\arte-srv\\PROMO\\PROJETOS\\DONA DA CASA'.length });
  });
  it('o token entra no lugar da chave aberta, e a chave fechada que já estava depois não duplica', () => {
    const texto = 'X\\{at}\\Y';
    const s = no(texto, 'X\\{at'.length)!;
    expect(aplicarSugestao(texto, 'X\\{at'.length, s, s.opcoes[0])).toEqual({ texto: 'X\\{atracao}\\Y', cursor: 'X\\{atracao}'.length });
  });
});

describe('as referências de um campo do cadastro', () => {
  // a fórmula do Teable escreve a barra invertida em dobro dentro das aspas
  it('os caminhos inteiros e, sem o começo fixo da fórmula, o pedaço que o campo escreve', () => {
    const r = referenciasDoCampo({ formula: '"\\\\\\\\arte-srv\\\\PROMO\\\\PROJETOS\\\\" & {pasta}', campo: 'pasta', caminhos: ['\\\\arte-srv\\PROMO\\PROJETOS\\ARENA\\{ano}', '\\\\outro\\X'], valores: ['DONA DA CASA', ''] });
    expect(r).toEqual(['\\\\arte-srv\\PROMO\\PROJETOS\\ARENA\\{ano}', '\\\\outro\\X', 'ARENA\\{ano}', 'DONA DA CASA']);
  });
});
