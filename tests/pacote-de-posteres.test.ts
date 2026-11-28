// @vitest-environment node
import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import { abrirPacote, emBase64, emLotes, filtrarPosteres } from '../src/filmes/pacoteDePosteres';

/* O pacote dos pôsteres das prévias, aberto no navegador antes de subir. Registros e títulos inventados. */

async function pacote(linhas: unknown, arquivos: Record<string, string> = {}) {
  const zip = new JSZip();
  if (linhas !== undefined) zip.file('posteres.json', typeof linhas === 'string' ? linhas : JSON.stringify(linhas));
  for (const [nome, conteudo] of Object.entries(arquivos)) zip.file(nome, conteudo);
  return zip.generateAsync({ type: 'uint8array' });
}

describe('o pacote dos pôsteres', () => {
  it('lê cada filme com a imagem dele; o que falta, o repetido e o sem registro viram aviso', async () => {
    const z = await pacote(
      [
        { rec: 'recFilmeUm0001', titulo: 'O Filme Inventado', ano: 2020, arquivo: 'posteres/recFilmeUm0001.jpg', previa: 'Prévia de março' },
        { rec: 'recFilmeDois002', titulo: 'Outro Filme', ano: null, arquivo: 'posteres/recFilmeDois002.png', previa: '' },
        { rec: 'recFilmeUm0001', titulo: 'O Filme Inventado', ano: 2020, arquivo: 'posteres/recFilmeUm0001.jpg' },
        { rec: 'sem-registro', titulo: 'Sem Registro', arquivo: 'posteres/x.jpg' },
        { rec: 'recFilmeTres003', titulo: 'Sem Imagem', arquivo: 'posteres/recFilmeTres003.jpg' },
      ],
      { 'posteres/recFilmeUm0001.jpg': 'jpg-1', 'posteres/recFilmeDois002.png': 'png-2', 'posteres/x.jpg': 'x' },
    );
    const { posteres, avisos } = await abrirPacote(z);
    expect(posteres.map((p) => [p.rec, p.titulo, p.ano, p.mime, new TextDecoder().decode(p.dados)])).toEqual([
      ['recFilmeUm0001', 'O Filme Inventado', 2020, 'image/jpeg', 'jpg-1'],
      ['recFilmeDois002', 'Outro Filme', null, 'image/png', 'png-2'],
    ]);
    expect(avisos).toEqual([
      '"O Filme Inventado": repetido no pacote (vale o primeiro)',
      '"Sem Registro": sem o registro do filme',
      '"Sem Imagem": a imagem posteres/recFilmeTres003.jpg não está no pacote',
    ]);
  });

  it('recusa o que não é pacote de pôsteres', async () => {
    await expect(abrirPacote(new TextEncoder().encode('não é zip'))).rejects.toThrow('não é um pacote .zip');
    await expect(abrirPacote(await pacote(undefined, { 'outra.txt': 'x' }))).rejects.toThrow('não tem o posteres.json');
    await expect(abrirPacote(await pacote('{quebrado'))).rejects.toThrow('não é um JSON válido');
    await expect(abrirPacote(await pacote({ rec: 'x' }))).rejects.toThrow('não é uma lista');
  });

  it('lotes, base64 e a busca pelo título sem acento', () => {
    expect(emLotes([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
    expect(emBase64(new TextEncoder().encode('pôster'))).toBe(Buffer.from('pôster').toString('base64'));
    const grande = new Uint8Array(100_000).fill(65);
    expect(emBase64(grande)).toBe(Buffer.from(grande).toString('base64'));
    const ps = [
      { rec: 'recA', titulo: 'Coração Valente', ano: 1995, previa: '', mime: 'image/jpeg', dados: new Uint8Array() },
      { rec: 'recB', titulo: 'Outro', ano: 2001, previa: '', mime: 'image/jpeg', dados: new Uint8Array() },
    ];
    expect(filtrarPosteres(ps, 'coracao 1995').map((p) => p.rec)).toEqual(['recA']);
    expect(filtrarPosteres(ps, '  ')).toHaveLength(2);
  });
});
