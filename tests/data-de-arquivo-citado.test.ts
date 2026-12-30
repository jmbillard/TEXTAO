import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { interpretar } from '../src/importar/interpretar';
import { registrarVocabulario } from '../src/modelo/vocabularios';

/* O roteiro cita o arquivo da edição no texto ("DOMINGAO 06 12 26 LIMPO PT03.1.new.01.mxf"): o "03.1" é a parte do
   arquivo, não o dia 3/1. A linha fica no texto, e a data continua a do nome do roteiro. */

beforeAll(() => registrarVocabulario({ programas: [{ nome: 'Domingão', chaves: ['DOMINGAO'] }], redatores: [] }));
afterAll(() => registrarVocabulario(null));

const daLinha = (linha: string, arquivo = 'Domingao 13-12.docx') => {
  const imp = interpretar(
    { arquivo, formato: 'docx', autor: '', blocos: ['SELO VERIFIQUE', linha, 'A GRANDE FINAL É AGORA!'].map((t) => ({ tipo: 'p' as const, par: [{ t }] })) },
    { hoje: '2026-12-10' },
  );
  return { data: imp.meta.dataExibicao, titulo: imp.meta.titulo, texto: imp.corrido.map((p) => p.map((r) => r.t).join('')).join('\n') };
};

describe('a data do roteiro importado', () => {
  for (const linha of ['DOMINGAO 06 12 26 LIMPO PT03.1.new.01.mxf', 'DOMINGAO 06 12 26 LIMPO PT03.1.new.01', 'DOMINGAO LIMPO PT03.1', 'DOMINGAO 3-1 LIMPO.mp4'])
    it(linha, () => {
      const r = daLinha(linha);
      expect(r.data).toBe('2026-12-13');
      expect(r.titulo).toBe('Chamada de 13/12');
      expect(r.texto).toContain(linha);
    });

  it('a linha de título com a data continua valendo', () => {
    for (const linha of ['DOMINGAO 20/12', 'DOMINGAO 20.12', 'DOMINGAO 20-12']) {
      const r = daLinha(linha, 'Domingao.docx');
      expect(r.data, linha).toBe('2026-12-20');
      expect(r.texto, linha).not.toContain(linha);
    }
  });

  it('com as duas datas, vale a do nome do arquivo: a do texto sobra do roteiro copiado', () => {
    const r = daLinha('DOMINGAO 13/10 (CAP 19)');
    expect(r.data).toBe('2026-12-13');
    expect(r.titulo).toBe('Cap. 19');
  });
});
