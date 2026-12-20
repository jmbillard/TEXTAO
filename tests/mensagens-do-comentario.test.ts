import { describe, expect, it, vi } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { criarMensagensDoComentario, ehAcaoDaMensagem } from '../servidor/mensagens-do-comentario.mjs';

/* As mensagens dos comentários (#610, extraídas no #612): a menção a uma equipe acha cada pessoa dela (e os designers
   da tabela que ainda não entraram), e só quem escreveu corrige ou apaga a própria mensagem. Nomes inventados. */

const ANA = { nome: 'Ana Lima', email: 'ana@exemplo.com' };
const BIA = { nome: 'Bia Souza', email: 'bia@exemplo.com' };
const CAIO = { nome: 'Caio Reis', email: 'caio@exemplo.com' };

function montar({ mensagem = { autor: ANA, texto: 'olha aqui', fio: null } as Record<string, unknown>, comenta = true } = {}) {
  const avisados: unknown[] = [];
  const comentarios = {
    um: vi.fn(() => mensagem),
    editar: vi.fn(),
    apagar: vi.fn(),
    desapagar: vi.fn(),
    avisarDe: vi.fn((_id: string, _cid: string, avisos: unknown[]) => avisados.push(...avisos)),
  };
  const m = criarMensagensDoComentario({
    comentarios,
    citaveis: async () => [ANA, BIA, CAIO],
    papelDe: async (email: string) => (email === BIA.email ? 'arte' : 'redacao'),
    designers: () => [{ nome: 'Duda Ramos', email: 'DUDA@exemplo.com' }, { nome: 'Saiu', email: 'saiu@exemplo.com', ativo: false }],
    acesso: () => ({ ler: true }),
    pode: () => comenta,
  });
  return { m, comentarios, avisados };
}

describe('as mensagens do comentário', () => {
  it('a menção a uma pessoa acha ela; a do Design acha os designers, também os da tabela', async () => {
    const { m } = montar();
    expect((await m.citadasDoTexto('@Caio Reis veja')).map((p: { email: string }) => p.email)).toEqual([CAIO.email]);
    expect((await m.citadasDoTexto('@Design veja')).map((p: { email: string }) => p.email)).toEqual([BIA.email, 'duda@exemplo.com']);
  });

  it('só quem escreveu corrige ou apaga', async () => {
    const { m, comentarios } = montar();
    const outro = await m.mexer({ eu: BIA, id: 'r1', cid: 'c1', acao: 'apagar', agora: 'agora', lerTexto: async () => '' });
    expect(outro.status).toBe(403);
    expect(comentarios.apagar).not.toHaveBeenCalled();
    const meu = await m.mexer({ eu: ANA, id: 'r1', cid: 'c1', acao: 'apagar', agora: 'agora', lerTexto: async () => '' });
    expect(meu.status).toBe(200);
    expect(comentarios.apagar).toHaveBeenCalledWith('r1', 'c1', 'agora');
  });

  it('sem a permissão de comentar, nem a própria mensagem', async () => {
    const { m } = montar({ comenta: false });
    expect((await m.mexer({ eu: ANA, id: 'r1', cid: 'c1', acao: 'desapagar', agora: 'agora', lerTexto: async () => '' })).status).toBe(403);
  });

  it('corrigir avisa só quem passou a ser citado', async () => {
    const { m, comentarios, avisados } = montar({ mensagem: { autor: ANA, texto: 'oi @Caio Reis', fio: null } });
    const r = await m.mexer({ eu: ANA, id: 'r1', cid: 'c1', acao: 'editar', agora: 'agora', lerTexto: async () => 'oi @Caio Reis e @Bia Souza' });
    expect(r.status).toBe(200);
    expect(comentarios.editar).toHaveBeenCalledWith('r1', 'c1', 'oi @Caio Reis e @Bia Souza', 'agora');
    expect(avisados).toEqual([expect.objectContaining({ email: BIA.email, motivo: 'mencao' })]);
  });

  it('corrigir para o vazio não muda nada', async () => {
    const { m, comentarios } = montar();
    expect((await m.mexer({ eu: ANA, id: 'r1', cid: 'c1', acao: 'editar', agora: 'agora', lerTexto: async () => '   ' })).status).toBe(400);
    expect(comentarios.editar).not.toHaveBeenCalled();
  });

  it('as ações da mensagem', () => {
    expect(['editar', 'apagar', 'desapagar', 'resolver'].map(ehAcaoDaMensagem)).toEqual([true, true, true, false]);
  });
});
