import { describe, expect, it } from 'vitest';
import { PAGINAS_DA_CONFIGURACAO, avisoDaConfiguracaoFechada, colunaRecolhida, paginaQueAbre, paginasQueVe, recusaDaColuna, soDaPauta } from '../src/modelo/paginasDaConfiguracao';
import { PAPEIS_INICIAIS, permissoesDoPapel } from '../src/modelo/papeis';

/* As páginas da Configuração (#218): quem vê cada uma, a que abre, a coluna recolhida lembrada e o que quem tem só a
   pauta salva. */

const de = (id: string) => permissoesDoPapel(id, PAPEIS_INICIAIS);
const ids = (permissoes: readonly string[]) => paginasQueVe(permissoes).map((p) => p.id);

describe('as páginas da Configuração', () => {
  it('na ordem da coluna, com o Sistema no pé', () => {
    expect(PAGINAS_DA_CONFIGURACAO.map((p) => p.nome)).toEqual(['Pessoas e papéis', 'Atrações', 'Pauta e escala', 'Filmes', 'Trello e praças', 'Sistema']);
    expect(PAGINAS_DA_CONFIGURACAO.filter((p) => p.noPe).map((p) => p.id)).toEqual(['sistema']);
  });

  it('cada página só aparece para quem tem a permissão dela', () => {
    expect(ids(de('admin'))).toEqual(['pessoas', 'atracoes', 'pauta', 'filmes', 'trello', 'sistema']);
    // o Produtor da edição monta a pauta e cuida das ilhas: as Atrações (todos cadastram) e a Pauta e escala
    expect(ids(de('produtor-edicao'))).toEqual(['atracoes', 'pauta']);
    // quem cuida só das ilhas também vê a página (as ilhas ficam nela)
    expect(ids(['ver', 'ilhas'])).toEqual(['pauta']);
    // as Atrações (#220) são de quem tem "cadastrar": comuns a redação, design e edição
    for (const papel of ['designer', 'redator', 'editor']) expect(ids(de(papel)), papel).toEqual(['atracoes']);
    // o Produtor do design cuida da escala da arte (#224), que fica na Pauta e escala
    expect(ids(de('produtor'))).toEqual(['atracoes', 'pauta']);
    expect(ids(['ver', 'escala-arte'])).toEqual(['pauta']);
    expect(ids(de('convidado'))).toEqual([]);
  });

  it('abre a pedida, se a pessoa a vê; senão, a primeira dela', () => {
    expect(paginaQueAbre('sistema', de('admin'))).toBe('sistema');
    expect(paginaQueAbre(undefined, de('admin'))).toBe('pessoas');
    expect(paginaQueAbre('sistema', de('produtor-edicao'))).toBe('atracoes');
    expect(paginaQueAbre('pauta', de('produtor-edicao'))).toBe('pauta');
    expect(paginaQueAbre('pauta', de('editor'))).toBe('atracoes');
    expect(paginaQueAbre('pauta', de('convidado'))).toBeNull();
  });

  it('a coluna recolhida é uma preferência de verdadeiro ou falso; sem escolha, aberta', () => {
    expect(colunaRecolhida(undefined)).toBe(false);
    expect(colunaRecolhida({ 'configuracao.recolhida': true })).toBe(true);
    expect(colunaRecolhida({ 'configuracao.recolhida': 'sim' })).toBe(false);
    expect(recusaDaColuna(false)).toBeNull();
    expect(recusaDaColuna('recolhida')).toMatch(/recolhida \(true\) ou aberta \(false\)/);
  });

  it('quem tem só a pauta salva só os turnos e o cartão do Teams', () => {
    expect(soDaPauta({ turnos: [] })).toBe(true);
    expect(soDaPauta({ turnosDaArte: [], teams: [] })).toBe(true);
    expect(soDaPauta({ turnos: [], pracas: {} })).toBe(false);
    expect(soDaPauta({ card: {} })).toBe(false);
    expect(soDaPauta({})).toBe(false);
    expect(soDaPauta(null)).toBe(false);
  });
});

describe('o aviso de quem não pode abrir (#219: "só administradores" não é mais verdade)', () => {
  it('sem nenhuma página: diz quem abre a Configuração', () => {
    expect(avisoDaConfiguracaoFechada()).toBe('A Configuração é de quem cadastra atrações, monta a pauta ou cuida das ilhas ou da escala da arte; o resto, só do admin.');
  });
  it('o Histórico e o Portainer: só do admin', () => {
    expect(avisoDaConfiguracaoFechada('historico')).toBe('O Histórico da Configuração é só do admin.');
    expect(avisoDaConfiguracaoFechada('portainer')).toBe('O "Pode apagar do Portainer" é só do admin.');
  });
});
