/* As regras puras do Roteiro escrito no PROMeiro (#189): quem lê e quem escreve, as abas da lista de "Roteiros" e a
   busca. Nomes inventados. */
import { describe, expect, it } from 'vitest';
import { ABAS_DOS_ROTEIROS, abaDeEntrada, abaDosRoteiros, bateComABusca, descarteDoEscrito, emBranco, ehEscritoNoPromeiro, metaDoNovo, podeComecar, regraDoEscrito, tituloLimpo, tituloParaMostrar } from '../src/modelo/escrito';

const quem = (q: Partial<Parameters<typeof regraDoEscrito>[0]> = {}) => ({ autor: false, convite: null, visivel: true, coordenaOuAdministra: false, ...q });

describe('quem lê e quem escreve o roteiro sendo escrito', () => {
  it('visível: a equipe lê; escrevem o autor, a coordenação e o administrador', () => {
    expect(regraDoEscrito(quem())).toEqual({ ler: true, escrever: false });
    expect(regraDoEscrito(quem({ autor: true }))).toEqual({ ler: true, escrever: true });
    expect(regraDoEscrito(quem({ coordenaOuAdministra: true }))).toEqual({ ler: true, escrever: true });
  });

  it('fechado: só o autor e os convidados; a coordenação sem convite não vê', () => {
    expect(regraDoEscrito(quem({ visivel: false }))).toEqual({ ler: false, escrever: false });
    expect(regraDoEscrito(quem({ visivel: false, coordenaOuAdministra: true }))).toEqual({ ler: false, escrever: false });
    expect(regraDoEscrito(quem({ visivel: false, autor: true }))).toEqual({ ler: true, escrever: true });
    expect(regraDoEscrito(quem({ visivel: false, convite: 'ler' }))).toEqual({ ler: true, escrever: false });
    expect(regraDoEscrito(quem({ visivel: false, convite: 'escrever' }))).toEqual({ ler: true, escrever: true });
  });

  it('quem começa: o redator, a coordenação e o administrador', () => {
    expect(podeComecar({ redator: true, coordenacao: false, admin: false })).toBe(true);
    expect(podeComecar({ redator: false, coordenacao: true, admin: false })).toBe(true);
    expect(podeComecar({ redator: false, coordenacao: false, admin: true })).toBe(true);
    expect(podeComecar({ redator: false, coordenacao: false, admin: false })).toBe(false);
  });

  it('o roteiro novo: sem claquete, com o título limpo, o redator e o status de rascunho', () => {
    expect(tituloLimpo('  Desafio \n da   Brasa ')).toBe('Desafio da Brasa');
    expect(tituloLimpo(42)).toBe('');
    expect(metaDoNovo('Final', 'Marina Teles')).toMatchObject({ titulo: 'Final', claquete: '', redator: 'Marina Teles', status: 'rascunho' });
    expect(tituloParaMostrar({ titulo: ' ', claquete: '' })).toBe('Sem título');
    expect(tituloParaMostrar({ titulo: '', claquete: 'CHEF 3/12' })).toBe('CHEF 3/12');
  });
});

describe('a lista de "Roteiros"', () => {
  it('duas abas só (#231): Meus e Todos', () => {
    expect(ABAS_DOS_ROTEIROS.map((a) => a.id)).toEqual(['meus', 'todos']);
  });

  it('Todos só para quem vê os roteiros de todos; as abas que saíram (e os links antigos) levam à certa', () => {
    expect(abaDosRoteiros('meus', true)).toBe('meus');
    expect(abaDosRoteiros('todos', true)).toBe('todos');
    expect(abaDosRoteiros('todos', false)).toBe('meus');
    for (const velha of ['equipe', 'sendo', 'enviados']) {
      expect(abaDosRoteiros(velha, true)).toBe('todos');
      expect(abaDosRoteiros(velha, false)).toBe('meus');
    }
    expect(abaDosRoteiros(undefined, true)).toBe('meus');
    expect(abaDosRoteiros('qualquer', true)).toBe('meus');
  });

  it('quem vê a aba Todos e não tem roteiro seu entra na Todos, só depois de a lista carregar', () => {
    // a lista dos seus ainda não carregou: nenhuma aba, para não abrir na Meus e pular para a Todos
    expect(abaDeEntrada('meus', true, null)).toBeNull();
    expect(abaDeEntrada(undefined, true, null)).toBeNull();
    // carregou: sem roteiro seu, a Todos; com algum, a Meus
    expect(abaDeEntrada('meus', true, 0)).toBe('todos');
    expect(abaDeEntrada('meus', true, 3)).toBe('meus');
    // quem não vê a Todos fica na Meus, sem esperar
    expect(abaDeEntrada('meus', false, null)).toBe('meus');
    expect(abaDeEntrada('meus', false, 0)).toBe('meus');
    // o pedido da Todos (o link, a entrada de quem não escreve) vale sem esperar
    expect(abaDeEntrada('todos', true, null)).toBe('todos');
    expect(abaDeEntrada('todos', true, 5)).toBe('todos');
  });

  it('o filtro discreto dos escritos no PROMeiro: o sendo escrito e o envio de um escrito; o de fora, não', () => {
    expect(ehEscritoNoPromeiro({ escrito: 'sendo-escrito' })).toBe(true);
    expect(ehEscritoNoPromeiro({ escritoDe: 'x' })).toBe(true);
    expect(ehEscritoNoPromeiro({})).toBe(false);
  });

  it('a busca acha pelo título, pela claquete, pela atração e por quem escreve, sem caixa nem acento', () => {
    const r = { meta: { titulo: 'Desafio da Brasa', claquete: '', programa: 'Chef do Futuro', redator: 'Marina Teles' }, dono: { nome: 'Marina Teles' } };
    expect(bateComABusca(r, '')).toBe(true);
    expect(bateComABusca(r, 'brasa')).toBe(true);
    expect(bateComABusca(r, 'DESAFIO marina')).toBe(true);
    expect(bateComABusca(r, 'futuro')).toBe(true);
    expect(bateComABusca(r, 'teles júlio')).toBe(false);
    expect(bateComABusca({ meta: { titulo: 'Ação' } }, 'acao')).toBe(true);
  });
});

describe('descartar o roteiro (#231)', () => {
  it('o autor descarta o próprio enquanto não foi enviado; depois do Enviar, não', () => {
    expect(descarteDoEscrito({ autor: true, estado: 'sendo-escrito', apaga: false })).toBe('descartar');
    expect(descarteDoEscrito({ autor: true, estado: 'enviado', apaga: false })).toBeNull();
  });

  it('o administrador (quem apaga o Roteiro de outra pessoa) apaga qualquer um; os outros, nenhum', () => {
    expect(descarteDoEscrito({ autor: false, estado: 'sendo-escrito', apaga: true })).toBe('apagar');
    expect(descarteDoEscrito({ autor: false, estado: 'enviado', apaga: true })).toBe('apagar');
    expect(descarteDoEscrito({ autor: true, estado: 'enviado', apaga: true })).toBe('apagar');
    // o próprio, antes do Enviar, é sempre o descartar
    expect(descarteDoEscrito({ autor: true, estado: 'sendo-escrito', apaga: true })).toBe('descartar');
    expect(descarteDoEscrito({ autor: false, estado: 'sendo-escrito', apaga: false })).toBeNull();
  });

  it('em branco: sem título e sem texto nenhum (os espaços não contam)', () => {
    const doc = (...textos: string[]) => ({ type: 'doc', content: textos.map((t) => ({ type: 'paragraph', ...(t ? { content: [{ type: 'text', text: t }] } : {}) })) });
    expect(emBranco({ titulo: '' }, { type: 'doc', content: [{ type: 'paragraph' }] })).toBe(true);
    expect(emBranco({ titulo: '   ' }, doc('', '  \n ', ''))).toBe(true);
    expect(emBranco({}, undefined)).toBe(true);
    expect(emBranco({ titulo: 'Festival' }, doc(''))).toBe(false);
    expect(emBranco({ titulo: '' }, doc('', 'NESTE SÁBADO'))).toBe(false);
    // o texto dentro de uma marca (a arte) também conta
    expect(emBranco({ titulo: '' }, { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'LOGO', marks: [{ type: 'arte' }] }] }] })).toBe(false);
  });
});
