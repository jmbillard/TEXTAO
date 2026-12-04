import { describe, expect, it } from 'vitest';
import { interpretar, lerArquivo } from '../src/importar';
import { comecoDaImportacao } from '../src/importar/paraEscrever';
import { analisarSonoras } from '../src/modelo/sonora';
import { contagemDoTexto, fichasDoTexto, textoDoTrecho, tipoDoTrecho } from '../src/modelo/trecho';
import type { NoJSON } from '../src/modelo/tipos';
import { docxEmDuasColunas, par } from './docxFicticio';

/* #462: o "/edit/" no meio da sonora é o corte da edição: o que vem depois é outro trecho do material, às vezes com o
   ponto seguinte ("/edit/ 03.59 …") e a indicação da imagem ("Palmas + Carão …", "+ Abraço"). Nomes inventados. */

const COM_CORTE = '(Cap.77/bl03) 13.35 Fulana: Hoje a gente inaugura a horta... /edit/ e quem cuida dela é a Beltrana! Palmas + Carão Sicrana';
const CORTE_COM_PONTO = '(Cap.77/bl03) 03.38 Fulana p/ Beltrana: Eu tava precisando de um tempo... /edit/ 03.59 Fulana e Beltrana se olham';
const IMAGEM_NO_FIM = '(Cap.77/bl03) 20.50 Sicrano: Me dá uma chance. + Abraço';

const fichas = (texto: string) => fichasDoTexto(texto).map((f) => [f.tipo, f.texto, f.completo ?? f.texto]);
const sonoras = (texto: string) => analisarSonoras(texto).map((s) => ({ tc: s.timecodeEntrada, bloco: s.bloco, quem: s.personagem, fala: s.fala, imagem: s.descricaoImagem }));

describe('o /edit/ no texto escrito no app', () => {
  it('vira a ficha do corte, na mesma linguagem das fichas de timecode e de arquivo', () => {
    expect(fichas(COM_CORTE)).toEqual([
      ['timecode', '(Cap.77/bl03) 13.35', '(Cap.77/bl03) 13.35'],
      ['corte', '/edit/', '/edit/'],
    ]);
    expect(fichas('Fala um. /EDIT/ Fala dois.')).toEqual([['corte', '/EDIT/', '/EDIT/']]);
  });

  it('o ponto logo depois do /edit/ vira ficha de timecode, com o capítulo e o bloco da sonora', () => {
    expect(fichas(CORTE_COM_PONTO)).toEqual([
      ['timecode', '(Cap.77/bl03) 03.38', '(Cap.77/bl03) 03.38'],
      ['corte', '/edit/', '/edit/'],
      ['timecode', '03.59', '(Cap.77/bl03) 03.59'],
    ]);
    // sem a origem antes, o ponto depois do corte é só o ponto
    expect(fichas('Fala um. /edit/ 03.59 as duas se olham')).toEqual([
      ['corte', '/edit/', '/edit/'],
      ['timecode', '03.59', '03.59'],
    ]);
  });

  it('a fala sem o /edit/; a indicação da imagem depois do corte fica fora dela', () => {
    expect(sonoras(COM_CORTE)).toEqual([{ tc: '00:13:35', bloco: 3, quem: 'Fulana', fala: 'Hoje a gente inaugura a horta... e quem cuida dela é a Beltrana!', imagem: 'Palmas + Carão Sicrana' }]);
    expect(sonoras(CORTE_COM_PONTO)).toEqual([
      { tc: '00:03:38', bloco: 3, quem: 'Fulana', fala: 'Eu tava precisando de um tempo...', imagem: 'p/ Beltrana' },
      { tc: '00:03:59', bloco: 3, quem: '', fala: '', imagem: 'Fulana e Beltrana se olham' },
    ]);
    expect(sonoras(IMAGEM_NO_FIM)).toEqual([{ tc: '00:20:50', bloco: 3, quem: 'Sicrano', fala: 'Me dá uma chance.', imagem: 'Abraço' }]);
  });

  it('a imagem não conta no tempo da sonora nem como locução', () => {
    const doc = (texto: string): NoJSON => ({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: texto }] }] });
    const so = contagemDoTexto(doc('(Cap.77/bl03) 20.50 Sicrano: Me dá uma chance.'));
    expect(contagemDoTexto(doc(IMAGEM_NO_FIM)).segundos).toBe(so.segundos);
    expect(contagemDoTexto(doc(COM_CORTE)).locucao).toBe(0);
  });
});

describe('o /edit/ no roteiro de fora (.docx fictício)', async () => {
  const dados = await docxEmDuasColunas(
    [par('CAP. 77')],
    [
      par('(Cap.77/bl03) 13.35 Fulana: ', { t: 'Hoje a gente inaugura a horta...', b: true }, ' /edit/ ', { t: 'e quem cuida dela é a Beltrana!', b: true }, ' Palmas + Carão Sicrana'),
      par(),
      par('(Cap.77/bl03) 03.38 Fulana p/ Beltrana: ', { t: 'Eu tava precisando de um tempo...', b: true }, ' /edit/ 03.59 Fulana e Beltrana se olham'),
      par(),
      par('(Cap.77/bl03) 20.50 Sicrano: ', { t: 'Me dá uma chance.', b: true }, ' + Abraço'),
    ],
  );
  const { doc } = comecoDaImportacao(interpretar(await lerArquivo(dados, 'NovelaPrologo11_4.docx'), { hoje: '2026-12-04' }));
  const trechos = (no: NoJSON): NoJSON[] => (no.type === 'paragraph' ? [no] : (no.content ?? []).flatMap(trechos));
  const lidos = trechos(doc).filter((p) => textoDoTrecho(p).trim());

  it('cada sonora chega como sonora, com o corte e os pontos como fichas', () => {
    expect(lidos.map(textoDoTrecho)).toEqual([COM_CORTE, CORTE_COM_PONTO, IMAGEM_NO_FIM]);
    expect(lidos.map((p) => tipoDoTrecho(p).tipo)).toEqual(['sonora', 'sonora', 'sonora']);
    expect(fichas(textoDoTrecho(lidos[1])).map((f) => f[2])).toEqual(['(Cap.77/bl03) 03.38', '/edit/', '(Cap.77/bl03) 03.59']);
  });

  it('a fala e a imagem separadas, como no texto escrito', () => {
    expect(sonoras(textoDoTrecho(lidos[0]))[0]).toMatchObject({ fala: 'Hoje a gente inaugura a horta... e quem cuida dela é a Beltrana!', imagem: 'Palmas + Carão Sicrana' });
    expect(sonoras(textoDoTrecho(lidos[1]))[1]).toMatchObject({ tc: '00:03:59', bloco: 3, imagem: 'Fulana e Beltrana se olham' });
  });
});
