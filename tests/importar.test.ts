import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { interpretar, lerArquivo, montarDoc } from '../src/importar';
import { exportar, roteiroDoJson } from '../src/modelo/exportar';
import type { Roteiro } from '../src/modelo/tipos';

// #342: a data do nome do arquivo é lida pelo contexto; as fixtures são de outubro de 2026
async function importar(nome: string, hoje = '2026-10-25') {
  const dados = new Uint8Array(readFileSync(join(__dirname, 'fixtures', nome)));
  const imp = interpretar(await lerArquivo(dados, nome), { anoPadrao: 2026, hoje });
  const roteiro: Roteiro = { id: 'teste', meta: imp.meta, doc: montarDoc(imp), revisao: 1, criadoEm: '', atualizadoEm: '' };
  return { imp, saida: exportar(roteiro, new Date('2026-10-27T12:00:00Z')) };
}
const textos = (xs: { texto: string }[]) => xs.map((x) => x.texto);

describe('Quem Ama Cuida · Prólogo (.docx, Ilustração | Áudio)', async () => {
  const { imp, saida } = await importar('Quem_AmaPrologo26_10_Rede.docx');

  it('cabeçalho', () => {
    expect(saida.roteiro).toMatchObject({
      programa: 'Quem Ama Cuida', tipoPrograma: 'novela', dataExibicao: '2026-10-26', capitulo: 137, praca: 'G5',
      locutor: 'DIRCEU VIRTUAL', selo: 'A12', duracaoAlvoSeg: 60, duracaoModo: 'max', layout: 'ilustracao_audio',
      redator: 'Juliana Amorim', titulo: 'Prólogo · cap. 137',
    });
  });
  it('artes', () => {
    expect(textos(saida.artes)).toEqual(['NO CAPÍTULO ANTERIOR...', 'EM DEZ SEGUNDOS, FIQUE COM O CAPÍTULO DE HOJE...']);
    expect(saida.artes.every((a) => a.subtipo === '')).toBe(true);
  });
  it('sonoras com origem, timecode e personagem', () => {
    expect(saida.sonoras.map((s) => [s.origem, s.bloco, s.timecodeEntrada, s.personagem])).toEqual([
      ['MC', 2, '00:10:53', 'Pedro'], ['MC', 2, '00:15:02', 'Pedro'], ['MC', 2, '00:14:50', 'Adriana'],
      ['MC', 3, '00:04:17', 'Pedro'], ['MC', 4, '00:09:42', 'Pilar'], ['MC', 4, '00:08:41', 'Ademir'],
    ]);
    expect(saida.sonoras[0].descricaoImagem).toBe('no tribunal');
    expect(saida.sonoras[0].fala).toMatch(/^A defesa pede que essa revisão/);
  });
  it('marcações do Word', () => {
    // vermelho resolvido sozinho pela legenda; marca-texto vira pergunta
    expect(textos(saida.trechosCortaveis)).toEqual(['14.50 - Adriana senta chorando em casa: Meu Deus, depois de tanto sofrimento,']);
    expect(imp.perguntas.map((p) => [p.estilo, p.nomeCor, p.sugestao])).toEqual([
      ['marca-texto', 'amarelo', 'producao'], ['marca-texto', 'azul', 'producao'],
    ]);
    expect(imp.perguntas[0].trechos).toEqual(['Utilizado CAP 136 (exibido: 24/10)']);
    expect(saida.orientacoes.producao.length).toBeGreaterThanOrEqual(4);
    expect(saida.texto.completo).not.toMatch(/Em vermelho se precisar cortar|FECHAR COM|LOC:/);
  });
});

describe('Encontro (.docx, Instruções | Texto)', async () => {
  const { imp, saida } = await importar('Encontro_27_10.docx');

  it('cabeçalho', () => {
    expect(saida.roteiro).toMatchObject({
      programa: 'Encontro', tipoPrograma: 'ao_vivo', dataExibicao: '2026-10-27', locutor: 'WALMIR',
      layout: 'instrucoes_texto', redator: 'Ana Flycariao', versoes: ['AMANHÃ', 'HOJE'],
    });
    expect(imp.faltando).toEqual(['selo', 'duração']);
  });
  it('artes: cada versão é uma arte', () => {
    expect(textos(saida.artes)).toEqual(['AMANHÃ', 'HOJE', '9:30', 'DEBORAH EVELYN']);
    expect(saida.artes.map((a) => a.subtipo)).toEqual(['', '', '', '']);
    expect(saida.artes[0].grupoVersoes).toBe(saida.artes[1].grupoVersoes);
    expect(saida.artes[0].grupoVersoes).not.toBeNull();
  });
  it('orientações', () => {
    expect(imp.perguntas.map((p) => [p.estilo, p.nomeCor, p.sugestao, p.trechos])).toEqual([['cor', 'vermelho', 'locutor', ['(lê-se vêipi)']]]);
    expect(textos(saida.orientacoes.locutor)).toEqual(['(lê-se vêipi)']);
    expect(textos(saida.orientacoes.sonoplastia)).toEqual(['Atenção sonoplasta: usa plim plim no final', '((plim plim))']);
    expect(textos(saida.orientacoes.edicao)).toEqual(['((Encerra logo Encontro))']);
    expect(saida.texto.locucao).toMatch(/^NO ENCONTRO DE AMANHÃ\.\.\./);
    expect(saida.texto.locucao).not.toMatch(/vêipi|plim/i);
  });
});

describe('Nobreza do Amor (.docx, coluna da esquerda vazia)', async () => {
  const { imp, saida } = await importar('Nobreza_27_10.docx');

  it('cabeçalho', () => {
    expect(saida.roteiro).toMatchObject({
      programa: 'Nobreza do Amor', dataExibicao: '2026-10-27', capitulo: 184, locutor: 'DIRCEU', duracaoAlvoSeg: 30,
      duracaoModo: 'fechar', selo: 'Verifique a classificação indicativa', redator: 'Mila Teixeira', layout: 'coluna_unica',
    });
    expect(imp.faltando).toEqual([]);
  });
  it('artes', () => {
    expect(saida.artes.map((a) => [a.texto, a.subtipo])).toEqual([
      ['A NOBREZA DO AMOR', ''], ['ÚLTIMAS SEMANAS', ''], ['AMANHÃ', ''], ['HOJE', ''], ['A NOBREZA DO AMOR', ''],
    ]);
  });
  it('sonoras herdam a origem de "FRAME IO ONLINE BLOCO 01"', () => {
    expect(saida.sonoras.map((s) => [s.origem, s.bloco, s.timecodeEntrada, s.personagem])).toEqual([
      ['FRAME_IO', 1, '00:05:02', 'Fortunato'], ['FRAME_IO', 1, '00:06:36', 'Manoel'], ['FRAME_IO', 2, '00:04:56', 'Jendal'],
    ]);
    expect(saida.sonoras[2].fala).toMatch(/\/enx\//);
    expect(textos(saida.orientacoes.sonoplastia)).toEqual(['PLIM PLIM']);
    expect(imp.perguntas).toEqual([]);
  });
});

describe('Futebol Brasileirão (.docx, coluna única)', async () => {
  const { saida } = await importar('FutBrasileirao28_10_Sp.docx');

  it('cabeçalho', () => {
    expect(saida.roteiro).toMatchObject({
      programa: 'Futebol Brasileirão', tipoPrograma: 'esporte', dataExibicao: '2026-10-28', praca: 'SP', locutor: 'WALMIR',
      duracaoAlvoSeg: 15, layout: 'coluna_unica', redator: 'Guilherme Heizer', versoes: ['QUARTA', 'AMANHÃ', 'HOJE'],
    });
  });
  it('artes', () => {
    expect(saida.artes.map((a) => [a.texto, a.subtipo])).toEqual([
      ['RETA FINAL', ''], ['QUARTA', ''], ['AMANHÃ', ''], ['HOJE', ''],
      ['BAHIA X SÃO PAULO', ''], ['BRASILEIRÃO', ''], ['GLOBO', ''],
    ]);
    expect(new Set(saida.artes.slice(1, 4).map((a) => a.grupoVersoes)).size).toBe(1);
  });
  it('locução sem o cabeçalho', () => {
    expect(saida.texto.locucao.split('\n')[0]).toBe('É RETA FINAL! CADA PONTO VALE MUITO.');
    expect(saida.texto.completo).not.toMatch(/LOC:|15”/);
    expect(saida.sonoras).toEqual([]);
  });
});

describe('Eliana (.rtf, cp1252)', async () => {
  const { imp, saida } = await importar('Eliana_20_9.rtf', '2026-09-19');

  it('cabeçalho', () => {
    expect(saida.roteiro).toMatchObject({
      programa: 'Eliana', tipoPrograma: 'auditorio', dataExibicao: '2026-09-20', edicao: 'PGM 23', locutor: 'MCK',
      selo: 'Verifique a classificação indicativa', duracaoAlvoSeg: 30, layout: 'coluna_unica',
      versoes: ['DOMINGO', 'AMANHÃ', 'HOJE'],
    });
    expect(imp.faltando).toEqual(['quem escreveu']);
  });
  it('artes com acentos corretos', () => {
    expect(saida.artes.map((a) => [a.texto, a.subtipo])).toEqual([
      ['DOMINGO', ''], ['AMANHÃ', ''], ['HOJE', ''], ['PRISCILLA', ''], ['GUILHERME & BENUTO', ''],
      ['TAÍS ARAUJO', ''], ['2:30', ''], ['EM FAMÍLIA COM ELIANA', ''],
    ]);
    expect(new Set(saida.artes.slice(0, 3).map((a) => a.grupoVersoes)).size).toBe(1);
  });
  it('sonoras', () => {
    expect(saida.sonoras.map((s) => [s.origem, s.bloco, s.timecodeEntrada, s.personagem])).toEqual([
      ['PGM', 1, '00:00:14', 'Eliana'], ['PGM', 1, '00:03:04', 'Benuto'], ['PGM', 1, '00:10:52', 'Eliana'],
      ['outro', null, '00:05:59', 'Eliana'], ['outro', null, '00:01:26', 'Eliana'],
      ['outro', null, '00:00:57', 'Tio Silvinho'], ['outro', null, '00:04:00', 'Lázaro Ramos'],
    ]);
    expect(saida.sonoras[0].fala).toBe('Vai ter diversão, vai ter emoção do jeitinho que a gente ama');
  });
  it('orientações reconhecidas pelo texto', () => {
    expect(textos(saida.orientacoes.edicao)).toEqual(['/EDT e ilustra totalmente a fala seguinte/', '(BATE LOGO EM FAMÍLIA COM ELIANA)']);
    expect(textos(saida.orientacoes.sonoplastia)).toEqual(['(seguir com música até o final da chamada)']);
    expect(saida.texto.locucao).toContain('E AINDA TEM MAIS! TAÍS ARAUJO TÁ NA ÁREA!');
  });
});

describe('RTF em tabela de duas colunas (fictício)', async () => {
  const { imp, saida } = await importar('Ficticio_Tabela_10-12-1.rtf');

  it('a tabela vira as duas colunas do roteiro', () => {
    const tabela = imp.bruto.blocos.find((b) => b.tipo === 'tabela');
    // uma linha, duas células; a da esquerda com o selo, o locutor e o caminho das locs
    expect(tabela?.tipo === 'tabela' && tabela.linhas.map((l) => l.length)).toEqual([2]);
    expect(saida.roteiro.layout).toBe('instrucoes_texto');
  });
  it('"INSERIR SELO VERIFIQUE" é o selo da classificação indicativa', () => {
    expect(saida.roteiro.selo).toBe('Verifique a classificação indicativa');
  });
  it('"LOC SERVIÇO: DIRCEU VIRTUAL" é o locutor', () => {
    expect(saida.roteiro.locutor).toBe('DIRCEU VIRTUAL');
    expect(saida.texto.completo).not.toMatch(/INSERIR SELO|LOC SERVI/);
  });
  it('as artes sublinhadas dentro das células', () => {
    expect(textos(saida.artes)).toEqual(['AMANHÃ', 'HOJE', 'FESTA NA VILA']);
    expect(saida.artes[0].grupoVersoes).toBe(saida.artes[1].grupoVersoes);
  });
});

describe('selo e locutor escritos de outros jeitos', () => {
  const cabecalho = async (linhas: string[]) =>
    interpretar(await lerArquivo(new TextEncoder().encode(linhas.join('\n')), 'cabecalho.txt'), { anoPadrao: 2026 }).meta;

  it.each(['INSERIR SELO VERIFIQUE', 'SELO VERIFIQUE', 'INSERIR SELO: VERIFIQUE', 'inserir selo verifique.'])('"%s" → Verifique a classificação indicativa', async (linha) => {
    expect((await cabecalho([linha, 'TEXTO DA CHAMADA'])).selo).toBe('Verifique a classificação indicativa');
  });
  it('"LOC <nota>: <nome>" só vale com um locutor da lista', async () => {
    expect((await cabecalho(['LOC SERVIÇO: DIRCEU VIRTUAL', 'TEXTO'])).locutor).toBe('DIRCEU VIRTUAL');
    expect((await cabecalho(['LOC OFF: BOA NOITE', 'TEXTO'])).locutor).toBe('');
  });
});

describe('o redator no cabeçalho', () => {
  const cabecalho = async (linhas: string[]) =>
    interpretar(await lerArquivo(new TextEncoder().encode(linhas.join('\n')), 'cabecalho.txt'), { anoPadrao: 2026 }).meta;

  it.each(['REDATOR: FULANA PRADO', 'Redatora: Fulana Prado', 'Redação: Fulana Prado', 'REDAÇÃO: FULANA PRADO', 'Redacao: Fulana Prado', 'Redação/Texto: Fulana Prado', 'Texto: Fulana Prado', 'REDAÇÃO - FULANA PRADO'])('"%s" → Fulana Prado', async (linha) => {
    expect((await cabecalho([linha, 'TEXTO DA CHAMADA'])).redator).toBe('Fulana Prado');
  });
  it('"Redação" no meio de uma frase não é o cabeçalho', async () => {
    expect((await cabecalho(['A REDAÇÃO DO JORNAL FICOU EM SILÊNCIO.', 'TEXTO'])).redator).toBe('');
  });
});

describe('o autor do arquivo', () => {
  const comAutor = (autor: string) => interpretar({ arquivo: 'CHAMADA_20_11.docx', formato: 'docx', autor, blocos: [{ tipo: 'p', par: [{ t: 'TEXTO DA CHAMADA' }] }] }, { anoPadrao: 2026 }).meta;

  it('quem não é redator cadastrado não vira o redator: o roteiro fica sem redator', async () => {
    const { registrarVocabulario } = await import('../src/modelo/vocabularios');
    registrarVocabulario({ programas: [], redatores: [{ nome: 'Fulana Prado', keys: ['FPRADO'], ativo: true }] });
    try {
      expect(comAutor('Usuario Generico').redator).toBe('');
      expect(comAutor('FULANA PRADO').redator).toBe('FULANA PRADO');
      expect(comAutor('fprado').redator).toBe('fprado');
    } finally {
      registrarVocabulario(null);
    }
  });
  it('sem a lista de redatores (servidor sem Teable), o autor continua valendo', () => {
    expect(comAutor('Usuario Generico').redator).toBe('Usuario Generico');
  });
});

describe('ida e volta pelo .json', async () => {
  it('reabre o roteiro como estava', async () => {
    const { saida } = await importar('Nobreza_27_10.docx');
    const de_volta = roteiroDoJson(JSON.parse(JSON.stringify(saida)));
    const de_novo = exportar(de_volta, new Date('2026-10-27T12:00:00Z'));
    expect(de_novo.artes).toEqual(saida.artes);
    expect(de_novo.roteiro).toEqual(saida.roteiro);
    expect(de_novo.blocos).toEqual(saida.blocos);
  });
});
