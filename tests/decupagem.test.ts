import { describe, expect, it } from 'vitest';
import { decupagemDoTexto, tcCurto, temTcNoDoc, textoDoTc, trechosComTexto, type TrechoDaFolha } from '../src/modelo/decupagem';
import { exportar } from '../src/modelo/exportar';
import { palpiteDoTipo, type TipoDoTrecho } from '../src/modelo/trecho';

/* A Decupagem do Roteiro (#460): cada TC do texto uma vez, na ordem do material, com o que é, quem
   fala, a origem e o trecho onde aparece. A mesma na folha de escrita, na vista da edição e na tela do roteiro. */

type Dado = string | [string, TipoDoTrecho];
/** Os trechos com o tipo dado ou, sem ele, o palpite pelo texto (como o roteiro que chega de fora). */
const trechos = (...t: Dado[]): TrechoDaFolha[] => t.map((x, i) => (typeof x === 'string' ? { texto: x, tipo: palpiteDoTipo(x), onde: i * 10 } : { texto: x[0], tipo: x[1], onde: i * 10 }));
const resumo = (t: Dado[]) => decupagemDoTexto(trechos(...t)).map((x) => `${x.origem ? `${x.origem} ` : ''}${tcCurto(x.tc)} | ${x.oque}`);

describe('a Decupagem do roteiro', () => {
  it('o TC curto volta como no texto', () => {
    expect(tcCurto('00:03:59:00')).toBe('03:59');
    expect(tcCurto('00:12:41:08')).toBe('00:12:41:08');
  });

  it('a imagem: o TC no começo do trecho de edição e a descrição depois', () => {
    expect(decupagemDoTexto(trechos(['04:39 Luvas analisam arma', 'edicao']))).toEqual([
      { chave: '|00:04:39:00', tc: '00:04:39:00', escrito: '', origem: '', oque: 'Luvas analisam arma', quem: '', imagem: '', saida: '', tipo: 'imagem', onde: 0, vezes: 1, trecho: 1, sonora: 0 },
    ]);
  });

  it('a fala: na sonora, quem fala sai do texto e a sonora ganha o número', () => {
    const [t] = decupagemDoTexto(trechos(['03:00 Clara Dias: Nosso banco de dados', 'sonora']));
    expect(t).toMatchObject({ tc: '00:03:00:00', oque: 'Nosso banco de dados', quem: 'Clara Dias', tipo: 'fala', sonora: 1 });
  });

  it('o TC completo no trecho de edição, sem quem fala, é imagem e não ganha número de sonora', () => {
    const [img, fala] = decupagemDoTexto(trechos(['00:12:41:08 Plano aberto da churrasqueira', 'edicao'], ['Dona Zélia: Aqui ninguém leva carne crua 00:13:10:00', 'sonora']));
    expect(img).toMatchObject({ tc: '00:12:41:08', oque: 'Plano aberto da churrasqueira', tipo: 'imagem', sonora: 0 });
    expect(fala).toMatchObject({ tc: '00:13:10:00', quem: 'Dona Zélia', tipo: 'fala', sonora: 1 });
  });

  it('na ordem do material, cada TC uma vez, com as vezes e o trecho (os vazios não contam)', () => {
    const lidos = decupagemDoTexto(trechos(['LOCUÇÃO SEM TC', 'locucao'], ['', 'texto'], ['05:30 Mãos com luvas', 'edicao'], ['02:59 Braçadeira', 'edicao'], ['de novo 02:59', 'edicao']));
    expect(lidos.map((t) => [tcCurto(t.tc), t.trecho, t.vezes])).toEqual([
      ['02:59', 3, 2],
      ['05:30', 2, 1],
    ]);
    expect(trechosComTexto(trechos('a', ' ', 'b'))).toBe(2);
  });

  it('o "aos 1\'20\'\'" é ponto do material, escrito como o redator escreveu, com o trecho de origem', () => {
    const lidos = decupagemDoTexto(trechos(["Close na brasa aos 1'20''", 'edicao'], ['NESTE SÁBADO, A BRASA DECIDE.', 'locucao']));
    expect(lidos.map((t) => [t.tc, t.escrito, t.trecho, t.tipo, t.oque])).toEqual([['00:01:20:00', "1'20''", 1, 'imagem', 'Close na brasa']]);
  });

  it('o "aos 1\'20\'\'" da sonora entra como fala', () => {
    const lidos = decupagemDoTexto(trechos(["Valdecy: Nosso banco aos 1'20''", 'sonora']));
    expect(lidos.map((t) => [t.tc, t.escrito, t.tipo])).toEqual([['00:01:20:00', "1'20''", 'fala']]);
  });

  it("o 1'20'' sem \"aos\" é a duração da chamada: fora da lista", () => {
    expect(decupagemDoTexto(trechos(["Chamada de 1'20''", 'edicao'], ["DURAÇÃO 1'20''", 'texto']))).toEqual([]);
  });

  it("o \"aos 1'20''\" fica na ordem do tempo junto com MM:SS e HH:MM:SS:FF", () => {
    const lidos = decupagemDoTexto(trechos(['01:00:00:05 Fim', 'edicao'], ["Meio aos 1'20''", 'edicao'], ['02:59 Começo', 'edicao'], ['00:05:00:00 Depois', 'edicao']));
    expect(lidos.map((t) => t.tc)).toEqual(['00:01:20:00', '00:02:59:00', '00:05:00:00', '01:00:00:05']);
  });

  // E2 da revisão: só vira TC o que tem forma de TC e está onde o TC vai
  it('número no começo do trecho não é TC: a quantidade, o preço e a hora na locução', () => {
    expect(resumo(['10.000 PESSOAS NO ESTÁDIO.', '20.50 REAIS O INGRESSO', '12:30 DE SÁBADO, AO VIVO', ['3.5 milhões de pessoas', 'texto']])).toEqual([]);
    expect(resumo([['10.000 PESSOAS NO ESTÁDIO.', 'edicao'], ['20.50 REAIS O INGRESSO', 'locucao'], ['Às 21:30, depois da novela', 'texto'], ['SÁBADO 21:30', 'arte']])).toEqual([]);
  });

  it('no trecho sem tipo, o take entre colchetes com o TC abrindo entra, com o que o colchete diz (o protótipo conta)', () => {
    expect(resumo([['DOMINGO... Descortinar lettering da porta no take [12:19 Porta de equipamento fechando.]', 'texto']])).toEqual(['12:19 | Porta de equipamento fechando.']);
    // a hora no meio do texto, fora do colchete, continua fora; na locução e na arte, nem entre colchetes
    expect(resumo([['Às 21:30 [ao vivo]', 'texto'], ['NO TAKE [12:19 PORTA]', 'locucao'], ['[12:19 Porta]', 'arte']])).toEqual([]);
  });

  it('o documento com TC e sem TC (a tela do roteiro decide o lado por isto)', () => {
    const p = (tipo: string, text: string) => ({ type: 'paragraph', attrs: { tipo, confirmado: true }, content: [{ type: 'text', text }] });
    expect(temTcNoDoc({ type: 'doc', content: [p('locucao', 'NESTE SÁBADO.'), p('edicao', '00:02 Fogo acendendo')] })).toBe(true);
    expect(temTcNoDoc({ type: 'doc', content: [p('locucao', '10.000 PESSOAS NA ARQUIBANCADA.')] })).toBe(false);
  });

  it('o TC no começo da edição sem virar ficha ("01.10 Abertura") entra; seguido de dígito, não', () => {
    expect(resumo([['01.10 Abertura do programa', 'edicao'], ['12;22 Plateia', 'edicao']])).toEqual(['01:10 | Abertura do programa', '12:22 | Plateia']);
  });

  it('o bloco de decupagem é um item só: o bloco é a origem, com a entrada, a saída e a observação', () => {
    const [b, ...resto] = decupagemDoTexto(trechos(['BL 01 - 00:08:23:18 - 00:08:29:20 no palco', 'edicao']));
    expect(resto).toEqual([]);
    expect(b).toMatchObject({ tc: '00:08:23:18', saida: '00:08:29:20', origem: 'BL 01', oque: 'no palco', tipo: 'imagem' });
    expect(resumo(['BL 03 - 00:03:39:26'])).toEqual(['BL 03 00:03:39:26 | ']);
  });

  // A3 da revisão: a origem faz parte do ponto
  it('o mesmo TC de dois capítulos são dois itens, cada um com a origem', () => {
    const lidos = decupagemDoTexto(trechos(['(Cap.77/bl03) 03.59 Fulana: Eu volto amanhã.', 'sonora'], ['(Cap.78/bl01) 03.59 Beltrana: Não volta.', 'sonora'], ['(cap.77 / BL03) 03.59 Fulana: Eu volto amanhã.', 'sonora']));
    expect(lidos.map((t) => [t.origem, tcCurto(t.tc), t.quem, t.vezes])).toEqual([
      ['Cap.77/bl03', '03:59', 'Fulana', 2],
      ['Cap.78/bl01', '03:59', 'Beltrana', 1],
    ]);
  });

  it('o ponto depois do corte leva a origem da sonora; a avulsa é a origem do ponto', () => {
    expect(resumo([['(Cap.77/bl03) 13.35 Fulana: a horta... /edit/ 03.59 Fulana e Beltrana se olham', 'sonora'], ['Av1 no Tc: 01.08', 'producao']])).toEqual([
      'Av1 01:08 | ',
      'Cap.77/bl03 03:59 | Fulana e Beltrana se olham',
      'Cap.77/bl03 13:35 | a horta...',
    ]);
  });

  it('a linha de contexto dá a origem; o TC sozinho na linha vale para a fala de baixo', () => {
    const lidos = decupagemDoTexto(trechos('FRAME IO ONLINE BLOCO 01', '05:02 – Fortunato: Ninguém sai daqui.', '00:03:40:01', 'MARIA LUZ: HOJE TEM FESTA', '00:09:00:00'));
    expect(lidos.map((t) => [tcCurto(t.tc), t.origem, t.quem, t.oque, t.tipo])).toEqual([
      ['00:03:40:01', 'FRAME IO ONLINE BLOCO 01', 'MARIA LUZ', 'HOJE TEM FESTA', 'fala'],
      ['05:02', 'FRAME IO ONLINE BLOCO 01', 'Fortunato', 'Ninguém sai daqui.', 'fala'],
      ['09:00', 'FRAME IO ONLINE BLOCO 01', '', '', 'imagem'],
    ]);
  });

  // D6: a tabela das sonoras sai da tela do roteiro; tudo o que ela mostrava fica na Decupagem
  it('cada sonora da antiga tabela (o exportar) está na Decupagem, com o TC, a origem, quem fala, a imagem e a fala', () => {
    const linhas = [
      'FRAME IO ONLINE BLOCO 01',
      '05:02 – Fortunato: Ninguém sai daqui.',
      'MC/BL02/10.53 – Pedro no tribunal: Eu não fiz nada.',
      'FRAME.IO/BL01/06.06 – Plateia aplaude + Gabriel: Valeu a pena.',
      '(PGM 23 - Bloco 1) 00.00.14 Eliana: Boa noite!',
      '00:01:36:16 MARIA LUZ: Hoje tem festa',
      'BL1 VS DIA DO GAUCHO CUT09 00:03:30//00:03:38 – Peão no laço: Segura!',
      'EP.1 - 00.03.19 – Lina p/ Teo: É tão curioso.',
      'Débora: Vamos botar a sessentona pra jogo?',
      '00:03:40:01',
      'MARIA LUZ: HOJE TEM FESTA',
      'NESTE SÁBADO, A FESTA É NOSSA.',
    ];
    const doc = { type: 'doc', content: linhas.map((t) => ({ type: 'paragraph', content: [{ type: 'text', text: t }] })) };
    const { sonoras } = exportar({ id: 't', meta: { layout: 'padrao' } as never, doc, revisao: 1, criadoEm: '', atualizadoEm: '' });
    const lidos = decupagemDoTexto(trechos(...linhas));
    expect(sonoras.length).toBe(9);
    for (const s of sonoras.filter((x) => x.timecodeEntrada)) {
      const achado = lidos.find((t) => t.oque === s.fala && t.quem === s.personagem);
      expect(achado, `${s.personagem}: ${s.fala}`).toBeDefined();
      expect(achado!.tc.slice(0, 8)).toBe(s.timecodeEntrada);
      expect(achado!.imagem).toBe(s.descricaoImagem);
      if (s.origemOriginal) expect(s.origemOriginal.toLowerCase()).toContain(achado!.origem.toLowerCase());
    }
    // a fala sem TC não entra: a lista é dos TCs
    expect(lidos.some((t) => t.quem === 'Débora')).toBe(false);
  });

  // o arrasto escreve o TC como no roteiro: lido de novo, é o mesmo TC
  it('o texto do TC, lido de novo, dá o mesmo TC, com quem fala, a origem e a saída', () => {
    const casos: [string, TipoDoTrecho][] = [
      ['03:00 Clara Dias: Nosso banco de dados', 'sonora'],
      ['06:28 Sede da polícia', 'edicao'],
      ['00:12:41:08 Plano aberto', 'edicao'],
      ['(Cap.77/bl03) 03.59 Fulana: Eu volto amanhã.', 'sonora'],
      ['BL 01 - 00:08:23:18 - 00:08:29:20 no palco', 'edicao'],
    ];
    for (const [texto, tipo] of casos) {
      const [t] = decupagemDoTexto(trechos([texto, tipo]));
      const escrito = textoDoTc(t);
      const [de, ...resto] = decupagemDoTexto(trechos([escrito, tipo]));
      expect(resto, escrito).toEqual([]);
      expect({ ...de, onde: 0 }, escrito).toEqual({ ...t, onde: 0 });
    }
    expect(textoDoTc(decupagemDoTexto(trechos(['03:00 Clara Dias: Nosso banco', 'sonora']))[0])).toBe('03:00 Clara Dias: Nosso banco');
  });

  it('P39 (teste de uso, 20/12/2026): o trecho que a decupagem leva é um item só, entrada e saída, sem o recorte', () => {
    const lidos = decupagemDoTexto(
      trechos(['Ele olha pela janela, 00:00:01:00 a 00:00:03:12, em "\\\\srv\\bruto\\cena 1.mp4"', 'edicao'], ['00:00:05:00 a 00:00:07:00, em C:\\a\\b.mp4', 'edicao']),
    ).map((t) => [t.tc, t.saida, t.oque]);
    expect(lidos).toEqual([
      ['00:00:01:00', '00:00:03:12', 'Ele olha pela janela'],
      ['00:00:05:00', '00:00:07:00', ''],
    ]);
  });
});
