// @vitest-environment node
import { describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco } from '../servidor/app.mjs';

/* #395: na dúvida entre a versão e uma arte com o mesmo nome ("HOJE"), o PROMeiro não muda nada. As dúvidas desse tipo
   já gravadas (`daVersao`, do #387, ou a forma do #377: uma opção só e sem `antes`) saem na partida, uma vez só; as
   outras dúvidas do #347 ficam. */

describe('#395: a migração das dúvidas da versão', () => {
  it('descarta as da versão (as duas formas) e deixa as outras; a segunda partida não muda nada', async () => {
    // @ts-expect-error módulo JS sem tipos
    const { criarProducoes, criarTabelaDasProducoes } = await import('../servidor/producoes.mjs');
    const db = abrirBanco(':memory:');
    // o banco de antes do #395: as dúvidas gravadas antes da partida
    criarTabelaDasProducoes(db);
    db.exec("DELETE FROM producoes_migracoes WHERE nome = 'duvidas-da-versao-395'");
    const agora = new Date().toISOString();
    const geral = { texto: 'AO VIVO HOJE', antes: 'AO VIVO HOJE XYZ', opcoes: ['AO VIVO HOJE XYZ NA TV', 'AO VIVO HOJE XYZ NO SITE'], quem: null, quando: agora };
    const da387 = { texto: 'VEJA EM EXEMPLO.COM/BBB HOJE', antes: '', opcoes: ['HOJE'], daVersao: true, quem: null, quando: agora };
    const da387Dispensada = { ...da387, texto: 'VEJA EM EXEMPLO.COM/BBB AMANHA', opcoes: ['AMANHA'], dispensada: true };
    const da377 = { texto: 'VEJA EM EXEMPLO.COM/BBB HOJE', antes: '', opcoes: ['HOJE'], quem: null, quando: agora };
    const pôr = db.prepare("INSERT INTO producoes (id, claquete, praca, etapa, designers, criada_em, atualizada_em, artes_em_duvida) VALUES (?, 'Claquete Fictícia 20/11', 'SP', 'entrada', '[]', ?, ?, ?)");
    pôr.run('p1', agora, agora, JSON.stringify([geral, da387, da387Dispensada]));
    pôr.run('p2', agora, agora, JSON.stringify([da377]));
    pôr.run('p3', agora, agora, JSON.stringify([geral]));
    criarProducoes(db);
    const duvidas = (id: string) => JSON.parse(db.prepare('SELECT artes_em_duvida FROM producoes WHERE id = ?').get(id).artes_em_duvida);
    expect(duvidas('p1')).toEqual([geral]);
    expect(duvidas('p2')).toEqual([]);
    expect(duvidas('p3')).toEqual([geral]);
    const antes = db.prepare('SELECT id, artes_em_duvida, atualizada_em FROM producoes ORDER BY id').all();
    criarProducoes(db);
    expect(db.prepare('SELECT id, artes_em_duvida, atualizada_em FROM producoes ORDER BY id').all()).toEqual(antes);
  });
});
