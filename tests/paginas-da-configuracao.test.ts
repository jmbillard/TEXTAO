import { describe, expect, it } from 'vitest';
import { PAGINAS_DA_CONFIGURACAO, avisoDaConfiguracaoFechada, colunaRecolhida, paginaDoEndereco, paginaQueAbre, paginasQueVe, recusaDaColuna, podeSalvarSecoes } from '../src/modelo/paginasDaConfiguracao';
import { PAPEIS_INICIAIS, permissoesDoPapel } from '../src/modelo/papeis';

/* As páginas da Configuração (#218): quem vê cada uma, a que abre, a coluna recolhida lembrada e o que quem tem só a
   pauta salva. */

const de = (id: string) => permissoesDoPapel(id, PAPEIS_INICIAIS);
// as Preferências, de todo mundo, ficam fora da conta de cada papel (têm o teste delas)
const ids = (permissoes: readonly string[]) => paginasQueVe(permissoes).map((p) => p.id).filter((id) => id !== 'preferencias');

describe('as páginas da Configuração', () => {
  it('na ordem da coluna, com o Sistema no pé', () => {
    expect(PAGINAS_DA_CONFIGURACAO.map((p) => p.nome)).toEqual(['Preferências', 'Pessoas e papéis', 'Atrações', 'Padeiros', 'Edição', 'Design', 'Filmes', 'Trello e praças', 'Teams', 'Sistema']);
    expect(PAGINAS_DA_CONFIGURACAO.filter((p) => p.noPe).map((p) => p.id)).toEqual(['sistema']);
  });

  it('cada página só aparece para quem tem a permissão dela', () => {
    expect(ids(de('admin'))).toEqual(['pessoas', 'atracoes', 'padeiros', 'edicao', 'design', 'filmes', 'trello', 'teams', 'sistema']);
    // o Produtor da edição monta a pauta e cuida das ilhas: as Atrações (todos cadastram), a Edição e a Arte (#368: as
    // duas, como a antiga Pauta e escala; os turnos da arte são de quem monta a pauta)
    // o Teams (#388): o endereço do cartão da pauta é de quem monta a pauta
    expect(ids(de('produtor-edicao'))).toEqual(['atracoes', 'edicao', 'design', 'teams']);
    // quem cuida só das ilhas vê as duas, como via a antiga (a escala da arte, todos veem)
    expect(ids(['ver', 'ilhas'])).toEqual(['edicao', 'design']);
    // as Atrações (#220) são de quem tem "cadastrar": comuns a redação, design e edição
    // e o Teams (#396): o endereço do cartão dos filmes é de quem tem a permissão "filmes", que vem na base
    for (const papel of ['designer', 'redator', 'editor']) expect(ids(de(papel)), papel).toEqual(['atracoes', 'teams']);
    // o Produtor do design cuida da escala da arte (#224), que fica na Arte (#368)
    // e o endereço do cartão do plantão (#388), no Teams
    // e os Padeiros (#603): quem cuida dos cadastros, que o Produtor do design tem
    expect(ids(de('produtor'))).toEqual(['atracoes', 'padeiros', 'edicao', 'design', 'teams']);
    expect(ids(['ver', 'cadastros'])).toEqual(['padeiros']);
    for (const papel of ['designer', 'redator', 'editor', 'produtor-edicao']) expect(ids(de(papel)), papel).not.toContain('padeiros');
    expect(ids(['ver', 'escala-arte'])).toEqual(['edicao', 'design', 'teams']);
    // quem tem só a Escala da edição (#373) vê as duas também; quem via antes continua vendo
    expect(ids(['ver', 'escala-edicao'])).toEqual(['edicao', 'design']);
    expect(ids(['ver', 'pauta'])).toEqual(['edicao', 'design', 'teams']);
    // #396: a permissão "filmes" abre o Teams (o cartão dos filmes é de quem a tem, "como uma pasta de projeto")
    expect(ids(['ver', 'filmes'])).toEqual(['teams']);
    expect(ids(de('convidado'))).toEqual([]);
  });

  it('os Padeiros (#603) saem na demonstração, que não tem de onde ligar o designer', () => {
    expect(paginasQueVe(de('admin'), { trello: true, filmes: true, teams: true, demonstracao: true }).map((p) => p.id)).not.toContain('padeiros');
    expect(paginaQueAbre('padeiros', de('admin'), { trello: true, filmes: true, teams: true, demonstracao: true })).toBe('preferencias');
    expect(paginaDoEndereco('padeiros')).toBe('padeiros');
  });

  it('abre a pedida, se a pessoa a vê; senão, a primeira dela', () => {
    expect(paginaQueAbre('sistema', de('admin'))).toBe('sistema');
    expect(paginaQueAbre(undefined, de('admin'))).toBe('preferencias');
    expect(paginaQueAbre('sistema', de('produtor-edicao'))).toBe('preferencias');
    expect(paginaQueAbre('edicao', de('produtor-edicao'))).toBe('edicao');
    expect(paginaQueAbre('design', de('produtor'))).toBe('design');
    expect(paginaQueAbre('edicao', de('editor'))).toBe('preferencias');
    expect(paginaQueAbre('design', de('convidado'))).toBe('preferencias');
  });

  it('o endereço antigo da Pauta e escala leva à Edição (#368), e o da Arte ao Design', () => {
    expect(paginaDoEndereco('pauta')).toBe('edicao');
    expect(paginaDoEndereco('edicao')).toBe('edicao');
    expect(paginaDoEndereco('design')).toBe('design');
    expect(paginaDoEndereco('arte')).toBe('design');
    expect(paginaDoEndereco('sistema')).toBe('sistema');
    expect(paginaDoEndereco('outra')).toBeNull();
  });

  it('a coluna recolhida é uma preferência de verdadeiro ou falso; sem escolha, aberta', () => {
    expect(colunaRecolhida(undefined)).toBe(false);
    expect(colunaRecolhida({ 'configuracao.recolhida': true })).toBe(true);
    expect(colunaRecolhida({ 'configuracao.recolhida': 'sim' })).toBe(false);
    expect(recusaDaColuna(false)).toBeNull();
    expect(recusaDaColuna('recolhida')).toMatch(/recolhida \(true\) ou aberta \(false\)/);
  });

  it('quem não é administrador salva só os turnos e o cartão do Teams, cada um pela sua permissão (#373)', () => {
    const produtor = de('produtor-edicao');
    expect(podeSalvarSecoes({ turnos: [] }, produtor)).toBe(true);
    expect(podeSalvarSecoes({ teams: [] }, produtor)).toBe(true);
    // os turnos da arte passaram para a escala da arte (#373)
    expect(podeSalvarSecoes({ turnosDaArte: [] }, produtor)).toBe(false);
    expect(podeSalvarSecoes({ turnosDaArte: [] }, de('produtor'))).toBe(true);
    expect(podeSalvarSecoes({ turnos: [], pracas: {} }, de('admin'))).toBe(false);
    expect(podeSalvarSecoes({ card: {} }, produtor)).toBe(false);
    expect(podeSalvarSecoes({}, produtor)).toBe(false);
    expect(podeSalvarSecoes(null, produtor)).toBe(false);
  });
});

describe('o aviso de quem não pode abrir (#219: "só administradores" não é mais verdade)', () => {
  it('o Histórico, o Portainer e o Andamento: só do admin', () => {
    expect(avisoDaConfiguracaoFechada('historico')).toBe('O Histórico da Configuração é só do admin.');
    expect(avisoDaConfiguracaoFechada('portainer')).toBe('O "Pode apagar do Portainer" é só do admin.');
    expect(avisoDaConfiguracaoFechada('andamento')).toBe('O Andamento é só do admin.');
  });
});

describe('as Preferências, de todo mundo', () => {
  it('abrem a coluna de todo papel, até do Convidado e de quem não tem permissão nenhuma', () => {
    for (const papel of ['admin', 'produtor', 'designer', 'convidado']) expect(paginasQueVe(de(papel))[0].id, papel).toBe('preferencias');
    expect(paginasQueVe(de('convidado')).map((p) => p.id)).toEqual(['preferencias']);
    expect(paginasQueVe([]).map((p) => p.id)).toEqual(['preferencias']);
  });
  it('têm o endereço delas', () => {
    expect(paginaDoEndereco('preferencias')).toBe('preferencias');
  });
});
