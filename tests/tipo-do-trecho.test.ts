import { describe, expect, it } from 'vitest';
import { palpiteDoTipo, tipoDoTrecho, trechosEmPalpite } from '../src/modelo/trecho';
import type { NoJSON } from '../src/modelo/tipos';

/* O palpite do tipo do trecho pelo texto (#187): caixa alta é locução, "Nome, de onde:" é sonora, "TRILHA/BG" é
   trilha. Casos inventados, no jeito dos roteiros que chegam. */

describe('o palpite do tipo pelo texto', () => {
  it('caixa alta é locução', () => {
    expect(palpiteDoTipo('NESTE DOMINGO, O GRANDE ENCONTRO DOS OITO CHURRASQUEIROS!')).toBe('locucao');
  });

  it('"Nome, de onde:" é sonora, e também os formatos com timecode que a revisão já reconhece', () => {
    expect(palpiteDoTipo('Dona Cida, de Ribeirão Preto: Eu faço esse pudim desde menina.')).toBe('sonora');
    expect(palpiteDoTipo('Tião Brasa, churrasqueiro de Goiânia: O segredo é o sal grosso.')).toBe('sonora');
    expect(palpiteDoTipo('Débora: Vamos botar a sessentona pra jogo?')).toBe('sonora');
    expect(palpiteDoTipo('MC/BL02/10.53 – Pedro no tribunal: Eu não fiz nada!')).toBe('sonora');
    expect(palpiteDoTipo('00:01:36:16 MARIA LUZ: Ninguém me avisou.')).toBe('sonora');
  });

  it('"TRILHA" e "BG" no começo são trilha, mesmo em caixa alta', () => {
    expect(palpiteDoTipo('TRILHA SOBE: forró animado')).toBe('trilha');
    expect(palpiteDoTipo('BG: viola caipira baixinho')).toBe('trilha');
    expect(palpiteDoTipo('Trilha: sobe a música da abertura')).toBe('trilha');
    expect(palpiteDoTipo('SOBE SOM DA TORCIDA')).toBe('trilha');
    // no meio de uma frase comum, a palavra não faz do trecho uma trilha
    expect(palpiteDoTipo('Trilha sonora nova para a novela das nove.')).toBe('texto');
    expect(palpiteDoTipo('BGS DO BRASIL')).toBe('locucao');
  });

  it('"LOCAÇÃO:" ou "Cenário:" no começo é locação, mesmo em caixa alta', () => {
    expect(palpiteDoTipo('LOCAÇÃO: Cozinha do Brasa Brasil')).toBe('locacao');
    expect(palpiteDoTipo('Cenário: quintal da Dona Cida, fim de tarde')).toBe('locacao');
    expect(palpiteDoTipo('LOCACAO: ESTÚDIO 3')).toBe('locacao');
  });

  it('misturados: cada trecho no seu tipo, e o que não é nada é texto', () => {
    const roteiro = [
      'TRILHA: batucada',
      'LOC: Neste sábado, a disputa esquenta.',
      'NO BRASA BRASIL, HOJE ÀS 21:00 – NA TELA!',
      'Tião Brasa, de Goiânia: Ninguém vai me tirar daqui.',
      'Arte, cartão: OITO CHURRASQUEIROS',
      'LOCAÇÃO: Quintal da Dona Cida',
      'Imagens do Tião acendendo a churrasqueira.',
      '',
    ];
    expect(roteiro.map(palpiteDoTipo)).toEqual(['trilha', 'locucao', 'locucao', 'sonora', 'texto', 'locacao', 'texto', 'texto']);
  });
});

describe('os palpites novos do protótipo (#460)', () => {
  it('"Lettering:" no começo é arte', () => {
    expect(palpiteDoTipo('Lettering: A SÉRIE CONTINUA')).toBe('arte');
    expect(palpiteDoTipo('LETTERING: NO DOMINGO ANIMADO')).toBe('arte');
    // no meio da frase, não
    expect(palpiteDoTipo('Descortinar lettering da porta do equipamento')).toBe('texto');
  });

  it('"FECHAR COM 30\'\'" é produção (a duração, fora do tempo)', () => {
    expect(palpiteDoTipo("FECHAR COM 30''")).toBe('producao');
    expect(palpiteDoTipo('Fechar com 45 segundos')).toBe('producao');
  });

  it('o TC na frente de quem fala é sonora; o TC com a descrição da imagem é edição', () => {
    expect(palpiteDoTipo('03:00 Valdecy: Nosso banco de dados hoje possui mais de 150 milhões de registros.')).toBe('sonora');
    expect(palpiteDoTipo('03:26 Fulano off: O Domingo Animado teve acesso a imagens inéditas!')).toBe('sonora');
    expect(palpiteDoTipo('03:51 AV policial POV em batida (em espanhol compreensível): Es la policía!')).toBe('sonora');
    expect(palpiteDoTipo('00:02 Cenas de aeroporto')).toBe('edicao');
    expect(palpiteDoTipo('13:13 ZOom in colete da POLÍCIA')).toBe('edicao');
    expect(palpiteDoTipo('12;22 Cientistas brasileiras')).toBe('edicao');
    expect(palpiteDoTipo('01:10POR DENTRO DA CAPITAL (vinheta programa)')).toBe('edicao');
  });

  it('a hora na frente da locução continua locução, e o número grande não é TC', () => {
    expect(palpiteDoTipo('21:30 NO DOMINGO ANIMADO')).toBe('locucao');
    expect(palpiteDoTipo('10.000 PESSOAS NA PRAÇA')).toBe('locucao');
  });
});

describe('os trechos em palpite (o "?" da margem, a linha dos palpites e o Mandar)', () => {
  it('conta o trecho com texto e o tipo sem confirmar; o texto sem tipo e o vazio não contam', () => {
    const doc: NoJSON = {
      type: 'doc',
      content: [
        par('QUANDO A GENTE PISA EM UM AEROPORTO', { tipo: 'locucao', confirmado: false }),
        par('00:02 Cenas de aeroporto'),
        par('A CAPITAL.', { tipo: 'locucao', confirmado: true }),
        par('Imagens soltas, sem tipo'),
        par(''),
        par('', { tipo: 'locucao', confirmado: false }),
        par('03:00 Valdecy: Nosso banco de dados.', { tipo: 'sonora', confirmado: false }),
      ],
    };
    expect(trechosEmPalpite(doc)).toEqual([0, 1, 6]);
  });
});

const par = (texto: string, attrs?: Record<string, unknown>, marks?: NoJSON['marks']): NoJSON => ({
  type: 'paragraph',
  ...(attrs ? { attrs } : {}),
  content: texto ? [{ type: 'text', text: texto, ...(marks ? { marks } : {}) }] : undefined,
});

describe('o tipo guardado no trecho', () => {
  it('o tipo guardado vale sobre o texto, confirmado ou ainda palpite', () => {
    expect(tipoDoTrecho(par('O QUINTAL DA DONA CIDA', { tipo: 'locacao', confirmado: true }))).toEqual({ tipo: 'locacao', confirmado: true });
    expect(tipoDoTrecho(par('Dona Cida conta a história.', { tipo: 'sonora', confirmado: false }))).toEqual({ tipo: 'sonora', confirmado: false });
  });

  it('o trecho de antes, sem tipo guardado, fica com o palpite pelo texto, não confirmado', () => {
    expect(tipoDoTrecho(par('HOJE, DEPOIS DA NOVELA'))).toEqual({ tipo: 'locucao', confirmado: false });
    expect(tipoDoTrecho(par('Imagens do quintal.', { tipo: null, confirmado: null }))).toEqual({ tipo: 'texto', confirmado: false });
    expect(tipoDoTrecho({ type: 'paragraph' })).toEqual({ tipo: 'texto', confirmado: false });
    // um tipo que não existe é como não ter tipo
    expect(tipoDoTrecho(par('HOJE', { tipo: 'vinheta', confirmado: true }))).toEqual({ tipo: 'locucao', confirmado: false });
  });

  it('sem tipo guardado, a arte ou a etiqueta no trecho inteiro dizem o tipo, como na revisão', () => {
    const arte = [{ type: 'arte', attrs: { id: 'a1', subtipo: 'cartao' } }];
    expect(tipoDoTrecho(par('OITO CHURRASQUEIROS', undefined, arte))).toEqual({ tipo: 'arte', confirmado: true });
    const etq = (tipo: string) => [{ type: 'etiqueta', attrs: { id: 'e1', tipo } }];
    expect(tipoDoTrecho(par('forró animado', undefined, etq('sonoplastia')))).toEqual({ tipo: 'trilha', confirmado: true });
    expect(tipoDoTrecho(par('abrir no fogo', undefined, etq('edicao')))).toEqual({ tipo: 'edicao', confirmado: true });
    expect(tipoDoTrecho(par('ler animado', undefined, etq('locutor')))).toEqual({ tipo: 'locutor', confirmado: true });
    expect(tipoDoTrecho(par('pedir a autorização', undefined, etq('producao')))).toEqual({ tipo: 'producao', confirmado: true });
    expect(tipoDoTrecho(par('ver com a direção', undefined, etq('comentario')))).toEqual({ tipo: 'comentario', confirmado: true });
    // a arte no meio da frase não muda o tipo do trecho
    const meio: NoJSON = { type: 'paragraph', content: [{ type: 'text', text: 'SÃO ' }, { type: 'text', text: 'OITO CHURRASQUEIROS', marks: arte }, { type: 'text', text: ' NA DISPUTA' }] };
    expect(tipoDoTrecho(meio)).toEqual({ tipo: 'locucao', confirmado: false });
    // o "pode cortar" não é tipo de trecho
    expect(tipoDoTrecho(par('E MAIS: O PUDIM DA DONA CIDA', undefined, etq('cortavel')))).toEqual({ tipo: 'locucao', confirmado: false });
  });
});
