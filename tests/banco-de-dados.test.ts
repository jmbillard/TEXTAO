import { describe, expect, it, vi } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { erroDoBanco, pedirAoBanco } from '../servidor/banco-de-dados.mjs';

/* O que a tela lê quando o banco falha, e o que vai para o log do administrador. Endereços e chaves fictícios. */

describe('a falha do banco de dados', () => {
  it.each([400, 404, 409, 422])('%s é recusa: não aceitou, sem mandar repetir', (status) => {
    expect(erroDoBanco(status)).toMatchObject({ message: 'o banco de dados não aceitou a gravação, fale com o administrador', recusa: true });
  });

  it.each([408, 429, 500, 502, 503])('%s é falta de resposta: tente de novo', (status) => {
    expect(erroDoBanco(status)).toMatchObject({ message: 'o banco de dados não respondeu, tente de novo em instantes', recusa: false });
  });

  it('o pedido sem resposta vira a mesma frase, e o motivo vai para o log sem a chave', async () => {
    const log = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const buscar = async () => {
      throw new Error('connect ECONNREFUSED postgres://usuario:senha@banco.exemplo:5432');
    };
    await expect(pedirAoBanco(buscar, 'https://teable.exemplo/api', {}, '[teste]')).rejects.toThrow('o banco de dados não respondeu, tente de novo em instantes');
    expect(log.mock.calls.join()).toContain('ECONNREFUSED postgres://***@banco.exemplo');
    log.mockRestore();
  });

  it('o log guarda o status e o texto da resposta, sem chave nem credencial', async () => {
    const log = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const buscar = async () => new Response('campo inválido; chave-ficticia; Bearer abc.def; https://u:s3nha@banco.exemplo/x', { status: 422 });
    const r = await pedirAoBanco(buscar, 'https://teable.exemplo/api', { headers: { authorization: 'Bearer chave-ficticia' } }, '[teste]');
    expect(r.status).toBe(422);
    const linha = log.mock.calls.join();
    expect(linha).toContain('[teste] o Teable respondeu 422: campo inválido');
    expect(linha).not.toMatch(/chave-ficticia|abc\.def|s3nha/);
    log.mockRestore();
  });

  it('o log mascara o e-mail, o access_token, o "token" e o Basic', async () => {
    const log = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const texto = 'de ana@empresa.com; /x?access_token=abc123&y=1; {"token":"segredo-um"}; Authorization: Basic dXN1YXJpbzpzZW5oYQ==';
    await pedirAoBanco(async () => new Response(texto, { status: 422 }), 'https://teable.exemplo/api', {}, '[teste]');
    const linha = log.mock.calls.join();
    expect(linha).not.toMatch(/ana@empresa|abc123|segredo-um|dXN1YXJpbzpzZW5oYQ/);
    expect(linha).toContain('&y=1');
    log.mockRestore();
  });

  it('o 404 vai para o log, e a falta de resposta diz o código da causa', async () => {
    const log = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await pedirAoBanco(async () => new Response('tabela não encontrada', { status: 404 }), 'https://teable.exemplo/api', {}, '[acervo]', { registrar404: true });
    expect(log.mock.calls.join()).toContain('[acervo] o Teable respondeu 404: tabela não encontrada');
    const semResposta = async () => {
      throw Object.assign(new TypeError('fetch failed'), { cause: { code: 'ENOTFOUND' } });
    };
    await expect(pedirAoBanco(semResposta, 'https://teable.exemplo/api', {}, '[padeiro]')).rejects.toThrow('não respondeu');
    expect(log.mock.calls.join()).toContain('[padeiro] o Teable não respondeu: fetch failed (ENOTFOUND)');
    log.mockRestore();
  });
});
