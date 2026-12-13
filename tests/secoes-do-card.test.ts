import { describe, expect, it } from 'vitest';
import { CHAVE_DAS_SECOES, comASecao, funcaoDaArea, funcaoNoCard, lembraASecao, ORDEM, recusaDasSecoesDoCard, secoesAbertas } from '../src/modelo/secoesDoCard';

/* O card aberto universal (#233): a função de quem olha (o papel) decide a ordem e o que abre; o card guarda, por pessoa,
   as seções que ela abriu ou fechou. */

describe('a função de quem olha', () => {
  it('a área Editor é a da edição; as outras, a da arte', () => {
    expect(funcaoDaArea('editor')).toBe('editor');
    expect(funcaoDaArea('designer')).toBe('designer');
    expect(funcaoDaArea('redator')).toBe('designer');
    expect(funcaoDaArea(null)).toBe('designer');
  });
});

describe('a função pelo papel', () => {
  it('quem edita e não mexe nas Produções é da edição; quem mexe e não edita, da arte', () => {
    expect(funcaoNoCard({ permissoes: ['ver', 'editar', 'comentar'], area: 'designer' })).toBe('editor');
    expect(funcaoNoCard({ permissoes: ['ver', 'producoes', 'revisar'], area: 'editor' })).toBe('designer');
  });
  it('quem faz os dois (o administrador) ou nenhum: pela área em que está', () => {
    expect(funcaoNoCard({ permissoes: ['editar', 'producoes'], area: 'editor' })).toBe('editor');
    expect(funcaoNoCard({ permissoes: ['editar', 'producoes'], area: 'designer' })).toBe('designer');
    expect(funcaoNoCard({ permissoes: ['ver'], area: 'redator' })).toBe('designer');
  });
});

describe('a ordem das seções', () => {
  it('#501: a Descrição no topo; o designer: Design (as artes e as alterações juntas), Edição, Caminhos, Anexos e Roteiro', () => {
    expect(ORDEM.designer).toEqual(['descricao', 'artes', 'edicao', 'caminhos', 'anexos', 'roteiro']);
  });
  it('#459: o editor: Roteiro, Caminhos, Design e Anexos (a edição vai na ficha da cabeça: o Editor e o Prazo)', () => {
    expect(ORDEM.editor).toEqual(['descricao', 'roteiro', 'caminhos', 'artes', 'anexos']);
  });
});

describe('as seções abertas', () => {
  it('de início, as da função (os caminhos abertos também para o designer); a linha do tempo fechada', () => {
    // a Descrição (#253), no topo, começa aberta (com texto, aparece inteira); #441: o roteiro começa ao lado
    expect([...secoesAbertas({}, 'designer')].sort()).toEqual(['anexos', 'artes', 'caminhos', 'descricao', 'texto-ao-lado']);
    expect([...secoesAbertas({}, 'editor')].sort()).toEqual(['artes', 'caminhos', 'descricao', 'roteiro', 'texto-ao-lado']);
  });
  it('o que a pessoa abriu ou fechou vale por função, e as outras continuam como eram', () => {
    let pref: Record<string, unknown> = {};
    pref = { [CHAVE_DAS_SECOES]: comASecao(pref[CHAVE_DAS_SECOES], 'designer', 'artes', false) };
    pref = { [CHAVE_DAS_SECOES]: comASecao(pref[CHAVE_DAS_SECOES], 'designer', 'tempo', true) };
    expect(secoesAbertas(pref, 'designer').has('artes')).toBe(false);
    // #349: a linha do tempo vem sempre recolhida, mesmo para quem a abriu antes
    expect(secoesAbertas(pref, 'designer').has('tempo')).toBe(false);
    expect(secoesAbertas(pref, 'designer').has('anexos')).toBe(true);
    expect(secoesAbertas(pref, 'editor').has('tempo')).toBe(false);
  });
  it('o valor estragado vale como nenhum', () => {
    expect([...secoesAbertas({ [CHAVE_DAS_SECOES]: 'x' }, 'editor')].sort()).toEqual(['artes', 'caminhos', 'descricao', 'roteiro', 'texto-ao-lado']);
    expect([...secoesAbertas({ [CHAVE_DAS_SECOES]: { editor: { edicao: 'sim' } } }, 'editor')].sort()).toEqual(['artes', 'caminhos', 'descricao', 'roteiro', 'texto-ao-lado']);
  });
});

describe('o Roteiro no celular (#575)', () => {
  const abriuORoteiro = { [CHAVE_DAS_SECOES]: { designer: { texto: true }, editor: { texto: true } } };
  it('no celular, o Roteiro abre sempre recolhido, mesmo para quem o abriu da outra vez', () => {
    expect(secoesAbertas(abriuORoteiro, 'designer', { celular: true }).has('texto')).toBe(false);
    expect(secoesAbertas(abriuORoteiro, 'editor', { celular: true }).has('texto')).toBe(false);
  });
  it('fora do celular, o Roteiro abre como ficou', () => {
    expect(secoesAbertas(abriuORoteiro, 'editor').has('texto')).toBe(true);
    expect(secoesAbertas(abriuORoteiro, 'editor', { celular: false }).has('texto')).toBe(true);
  });
  it('as outras seções do celular seguem o que a pessoa escolheu', () => {
    const pref = { [CHAVE_DAS_SECOES]: { designer: { artes: false, texto: true } } };
    expect(secoesAbertas(pref, 'designer', { celular: true }).has('artes')).toBe(false);
    expect(secoesAbertas(pref, 'designer', { celular: true }).has('anexos')).toBe(true);
  });
  it('abrir o Roteiro no celular não fica guardado (nem a linha do tempo, em tela nenhuma)', () => {
    expect(lembraASecao('texto', { celular: true })).toBe(false);
    expect(lembraASecao('texto', { celular: false })).toBe(true);
    expect(lembraASecao('artes', { celular: true })).toBe(true);
    expect(lembraASecao('tempo', { celular: false })).toBe(false);
  });
});

describe('a preferência que o servidor aceita', () => {
  it('um objeto por função, com as seções conhecidas e sim ou não', () => {
    expect(recusaDasSecoesDoCard({ designer: { artes: false }, editor: { tempo: true } })).toBe('');
    expect(recusaDasSecoesDoCard({})).toBe('');
  });
  it('recusa o resto', () => {
    expect(recusaDasSecoesDoCard(null)).not.toBe('');
    expect(recusaDasSecoesDoCard({ redator: {} })).not.toBe('');
    expect(recusaDasSecoesDoCard({ designer: { lixo: true } })).not.toBe('');
    expect(recusaDasSecoesDoCard({ designer: { artes: 1 } })).not.toBe('');
  });
});

describe('o tempo do roteiro no card (#233)', () => {
  it('o alvo como a ficha escreve; no máximo, "até"; sem ele, a estimada; sem nada, nada', async () => {
    const { tempoDoRoteiro } = await import('../src/modelo/trecho');
    expect(tempoDoRoteiro({ alvo: 30, modo: 'fechar' })).toEqual({ texto: "30''", estimada: false });
    expect(tempoDoRoteiro({ alvo: 30, modo: 'max' })).toEqual({ texto: "até 30''", estimada: false });
    expect(tempoDoRoteiro({ alvo: null, estimada: 27.6 })).toEqual({ texto: "≈ 28''", estimada: true });
    expect(tempoDoRoteiro({ alvo: null, estimada: null })).toBeNull();
  });
});
