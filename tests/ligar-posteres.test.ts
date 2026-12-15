// @vitest-environment node
import { describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { ligarPosteres } from '../servidor/filmes.mjs';

/* A página fictícia tem duas fileiras: em cima, três pôsteres com a data no alto da coluna; embaixo, um da Sessão da
   Tarde. As legendas dos dois primeiros de cima vêm grudadas numa linha só, como o texto do PDF às vezes chega: o
   segundo filme não acha o título e fica sem pôster pela regra da legenda. */
const caixa = (x: number, y: number) => ({ caixa: { x, y, width: 200, height: 300 } });
const linha = (str: string, x: number, top: number, width = 120) => ({ str, x, top, width, height: 12, base: top + 12 });
const POSTERES = [caixa(100, 100), caixa(400, 100), caixa(700, 100), caixa(100, 600)];
const filme = (titulo: string, data: string, sessao = 'SESSÃO FICTÍCIA') => ({ titulo, data, sessao, ano: '2000', inedito: false });

function pagina(alto: string[][] = [['06/03'], ['07/03'], ['07/03']]) {
  return [
    ...alto.flatMap((linhas, k) => linhas.map((str, j) => linha(str, POSTERES[k].caixa.x + 20, 30 + j * 20, 60))),
    // as legendas dos dois primeiros, grudadas
    linha('O BARCO AMARELO A TORRE DE VIDRO', 100, 410, 520),
    linha('O RELÓGIO PARADO', 700, 410),
    linha('A CASA DO LAGO', 100, 910),
  ];
}
const LIDOS = [
  filme('A CASA DO LAGO', '2027-03-08', 'SESSÃO DA TARDE'),
  filme('O BARCO AMARELO', '2027-03-06'),
  filme('A TORRE DE VIDRO', '2027-03-07', 'OUTRA SESSÃO'),
  filme('O RELÓGIO PARADO', '2027-03-07', 'TERCEIRA SESSÃO'),
];
const posterDe = (ligados: { titulo: string; poster: number | null }[], titulo: string) => ligados.find((f) => f.titulo === titulo)?.poster;

describe('ligarPosteres: o filme sem pôster e o pôster sem filme da mesma coluna', () => {
  it('a legenda grudada deixa o filme sem pôster; a data do alto da coluna liga o filme ao único pôster livre dela', () => {
    const ligados = ligarPosteres(LIDOS, POSTERES, pagina());
    expect(posterDe(ligados, 'O BARCO AMARELO')).toBe(0);
    expect(posterDe(ligados, 'O RELÓGIO PARADO')).toBe(2);
    expect(posterDe(ligados, 'A CASA DO LAGO')).toBe(3);
    expect(posterDe(ligados, 'A TORRE DE VIDRO')).toBe(1);
  });

  it('dois filmes sem pôster no mesmo dia e dois pôsteres livres desse dia: na dúvida, ficam como estão', () => {
    // um filme a mais que pôsteres, para a ordem não ligar ninguém
    const lidos = [...LIDOS.slice(0, 3), filme('O MAPA RASGADO', '2027-03-07', 'TERCEIRA SESSÃO'), filme('O GATO AZUL', '2027-03-09')];
    const ligados = ligarPosteres(lidos, POSTERES, pagina());
    expect(posterDe(ligados, 'A TORRE DE VIDRO')).toBeNull();
    expect(posterDe(ligados, 'O MAPA RASGADO')).toBeNull();
  });

  it('o pôster livre com outra data no alto, ou sem data, não pega o filme', () => {
    expect(posterDe(ligarPosteres(LIDOS, POSTERES, pagina([['06/03'], ['09/03'], ['07/03']])), 'A TORRE DE VIDRO')).toBeNull();
    expect(posterDe(ligarPosteres(LIDOS, POSTERES, pagina([['06/03'], [], ['07/03']])), 'A TORRE DE VIDRO')).toBeNull();
  });

  it('o pôster livre com a sessão de outro filme da página escrita no alto não pega o filme', () => {
    const ligados = ligarPosteres(LIDOS, POSTERES, pagina([['06/03'], ['07/03', 'TERCEIRA SESSÃO'], ['07/03']]));
    expect(posterDe(ligados, 'A TORRE DE VIDRO')).toBeNull();
  });

  it('com a sessão do próprio filme escrita no alto, liga', () => {
    const ligados = ligarPosteres(LIDOS, POSTERES, pagina([['06/03'], ['07/03', 'OUTRA SESSÃO'], ['07/03']]));
    expect(posterDe(ligados, 'A TORRE DE VIDRO')).toBe(1);
  });
});

describe('ligarPosteres: a legenda grudada fica com o pôster do começo dela (F1)', () => {
  it('o título do começo da linha grudada vai para o pôster embaixo do trecho dele, mesmo que o vizinho cubra mais da linha', () => {
    // como na prévia de janeiro: a linha das duas legendas passa um pouco do primeiro pôster e cobre o segundo inteiro
    const posteres = [{ caixa: { x: 508, y: 162, width: 200, height: 317 } }, { caixa: { x: 758, y: 161, width: 225, height: 319 } }];
    const textos = [
      linha('10/01', 576, 67, 51),
      linha('10/01', 885, 66, 51),
      linha('CAMPEÕES DE BILHETERIA', 774, 92, 243),
      linha('JURASSIC WORLD: DOMÍNIO SHAZAM! FÚRIA DOS DEUSES', 476, 494, 525),
    ];
    const lidos = [filme('SHAZAM! FÚRIA DOS DEUSES', '2027-01-10', 'CAMPEÕES DE BILHETERIA (LOCAL)'), filme('JURASSIC WORLD: DOMÍNIO', '2027-01-10', 'TEMPERATURA MÁXIMA')];
    const ligados = ligarPosteres(lidos, posteres, textos);
    expect(posterDe(ligados, 'JURASSIC WORLD: DOMÍNIO')).toBe(0);
    expect(posterDe(ligados, 'SHAZAM! FÚRIA DOS DEUSES')).toBe(1);
  });
});
