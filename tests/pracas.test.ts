import { describe, expect, it } from 'vitest';
import { interpretar } from '../src/importar/interpretar';
import { grupoDoCard } from '../src/modelo/duplicadas';
import {
  MARCA_TODAS,
  pracaComDe,
  pracaComEm,
  PRACAS_DE_FABRICA,
  comoAsPracasAparecem,
  normalizarPraca,
  pracaPadrao,
  pracasDeFabrica,
  pracasDaConfiguracao,
  pracasParaONavegador,
  pracasRegistradas,
  reconhecerPraca,
  registrarPracas,
  semPracaNoComeco,
  semPracaNoFim,
  siglasDasPracas,
  letrasDoTexto,
  problemaDasLetras,
  seloDaPraca,
  palavraDaPraca,
  pracaNoFiltro,
  pracaSalva,
  pracasNoFiltroDe,
  soPeloCampo,
  type Praca,
} from '../src/modelo/pracas';

describe('reconhecer a praça na claquete, com as praças de fábrica', () => {
  const r = (claquete: string) => reconhecerPraca(claquete, PRACAS_DE_FABRICA);

  it('o Rio começa por RIO e um separador; SP termina com a sigla; a IN não sai da claquete (#560); o resto é a padrão (G5)', () => {
    expect(['Rio Fut 21/11', 'Rio(Vim De La)21/11-2', 'RIO SHOW 5/12', 'Rio_Show', 'rio-mira 21/11'].map(r)).toEqual(['RJ', 'RJ', 'RJ', 'RJ', 'RJ']);
    expect(['Encontro 19/11 SP', 'Festa 2/12 sp', 'Chamada 3/12 IN', 'Chamada 3/12 Internacional'].map(r)).toEqual(['SP', 'SP', 'G5', 'G5']);
    expect(['Encontro 19/11', 'RIOS DO BRASIL 5/12', 'RIOGRANDENSE', 'RIO', 'FESTA_SP', 'FESTA 19/11 REDE', 'FESTA 19/11 MG'].map(r)).toEqual(['G5', 'G5', 'G5', 'G5', 'G5', 'G5', 'G5']);
  });
});

/** Uma configuração de teste: MG passa a ser praça (termina em MG) e sai do "também lida como" da G5. */
const COM_MG: Praca[] = [
  { ...PRACAS_DE_FABRICA[0], tambem: ['REDE', 'DF', 'PE'] },
  ...PRACAS_DE_FABRICA.slice(1),
  { sigla: 'MG', nome: 'Minas', letras: 'MG', icone: 'pino', padrao: false, regra: { onde: 'fim', palavras: ['MG', 'MINAS'] }, tambem: ['BH'], entrada: 'listaMG', saida: '', opcao: 'opMG' },
];

describe('uma praça nova, a ordem e a padrão', () => {
  it('a praça nova é reconhecida pela regra dela; as outras continuam iguais', () => {
    expect(['FESTA 19/11 MG', 'FESTA 19/11 Minas', 'FESTA 19/11 SP', 'RIO FESTA 19/11', 'FESTA 19/11'].map((c) => reconhecerPraca(c, COM_MG))).toEqual(['MG', 'MG', 'SP', 'RJ', 'G5']);
  });

  it('o "também lida como" no fim da claquete vale quando nenhuma regra bate', () => {
    expect(['FESTA 19/11 BH', 'RIO FESTA 19/11 BH'].map((c) => reconhecerPraca(c, COM_MG))).toEqual(['MG', 'RJ']);
    expect(reconhecerPraca('RIO SHOW 5/12 REDE', PRACAS_DE_FABRICA)).toBe('RJ');
  });

  it('quando duas regras batem, vale a primeira na ordem', () => {
    expect(reconhecerPraca('RIO SHOW 5/12 SP', PRACAS_DE_FABRICA)).toBe('RJ');
    const de = (sigla: string) => PRACAS_DE_FABRICA.find((p) => p.sigla === sigla)!;
    const spAntes = [de('G5'), de('SP'), de('RJ'), de('IN')];
    expect(reconhecerPraca('RIO SHOW 5/12 SP', spAntes)).toBe('SP');
  });

  it('sem regra que bata, vale a padrão, esteja onde estiver na lista', () => {
    const rjPadrao = PRACAS_DE_FABRICA.map((p) => ({ ...p, padrao: p.sigla === 'RJ' }));
    expect(reconhecerPraca('FESTA 19/11', rjPadrao)).toBe('RJ');
    expect(normalizarPraca('XYZ', rjPadrao)).toBe('RJ');
    expect(reconhecerPraca('FESTA 19/11 SP', rjPadrao)).toBe('SP');
  });
});

describe('a Internacional é IN (a INTER de antes continua lida)', () => {
  it('a sigla é de duas letras e a INTER escrita vira IN', () => {
    expect(PRACAS_DE_FABRICA.map((p) => p.sigla).filter((s) => s.length > 2 && !['FILMES', 'VTS'].includes(s))).toEqual([]);
    expect(normalizarPraca('INTER')).toBe('IN');
    expect(normalizarPraca('Internacional')).toBe('IN');
  });
  it('as variáveis salvas com INTER seguem valendo', () => {
    const doIn = pracasDeFabrica({ TRELLO_LISTA_INTER: 'listaVelha', TRELLO_PRACAS: 'INTER=opVelha' }).find((p) => p.sigla === 'IN')!;
    expect([doIn.entrada, doIn.opcao]).toEqual(['listaVelha', 'opVelha']);
    expect(pracasDeFabrica({ TRELLO_LISTA_IN: 'listaNova', TRELLO_LISTA_INTER: 'listaVelha' }).find((p) => p.sigla === 'IN')!.entrada).toBe('listaNova');
  });
});

describe('a praça "pelo campo do card" (#560)', () => {
  it('reconhecerPraca não olha a regra nem o "também lida como" dela: a claquete fica na padrão', () => {
    const doIn = PRACAS_DE_FABRICA.find((p) => p.sigla === 'IN')!;
    expect(doIn.regra).toEqual({ onde: 'campo', palavras: [] });
    expect(['FESTA 12/12 INTER', 'FESTA 12/12 IN', 'FESTA 12/12 INTERNACIONAL'].map((c) => reconhecerPraca(c, PRACAS_DE_FABRICA))).toEqual(['G5', 'G5', 'G5']);
    // a mesma praça com a regra pela claquete volta a ser reconhecida
    const pelaClaquete = PRACAS_DE_FABRICA.map((p) => (p.sigla === 'IN' ? { ...p, regra: { onde: 'fim' as const, palavras: ['IN'] } } : p));
    expect(reconhecerPraca('FESTA 12/12 IN', pelaClaquete)).toBe('IN');
  });
  it('a opção do campo Praça do Trello continua lida (normalizarPraca); sem ela, a padrão', () => {
    expect(['IN', 'Internacional', 'INTER', ''].map((x) => normalizarPraca(x, PRACAS_DE_FABRICA))).toEqual(['IN', 'IN', 'IN', 'G5']);
  });
  it('a regra salva "pelo campo do card" vale só na praça do Trello', () => {
    const lidas = pracasDaConfiguracao({ PRACAS: JSON.stringify([
      { sigla: 'G5', padrao: true },
      { sigla: 'IN', regra: { onde: 'campo', palavras: ['IN'] } },
      { sigla: 'EVENTOS', semOpcao: true, regra: { onde: 'campo', palavras: [] } },
    ]) });
    expect(lidas.map((p) => p.regra)).toEqual([null, { onde: 'campo', palavras: [] }, null]);
  });
  it('a IN (ou a INTER) salva antes com a regra pela claquete é lida "pelo campo do card"; as palavras vão para o "também"', () => {
    const lidas = pracasDaConfiguracao({ PRACAS: JSON.stringify([
      { sigla: 'G5', padrao: true },
      { sigla: 'IN', regra: { onde: 'fim', palavras: ['IN', 'INTERNACIONAL'] }, tambem: ['INTER'] },
      { sigla: 'INTER', regra: { onde: 'comeco', palavras: ['INTER'] } },
      { sigla: 'SP', regra: { onde: 'fim', palavras: ['SP'] } },
    ]) });
    expect(lidas.map((p) => [p.sigla, p.regra, p.tambem])).toEqual([
      ['G5', null, []],
      ['IN', { onde: 'campo', palavras: [] }, ['INTER', 'IN', 'INTERNACIONAL']],
      ['INTER', { onde: 'campo', palavras: [] }, ['INTER']],
      ['SP', { onde: 'fim', palavras: ['SP'] }, []],
    ]);
    expect(reconhecerPraca('FESTA 12/12 IN', lidas)).toBe('G5');
    expect(normalizarPraca('Internacional', lidas)).toBe('IN');
  });
  it('só a IN (ou a INTER) do Trello é lida só pelo campo do card; a sem opção e as outras, não', () => {
    expect(['IN', 'INTER', 'SP', 'G5'].map((sigla) => soPeloCampo({ sigla }))).toEqual([true, true, false, false]);
    expect(soPeloCampo({ sigla: 'IN', semOpcao: true })).toBe(false);
  });
  it('a praça "pelo campo do card" não é a padrão: a padrão salva nela volta à de fábrica (G5)', () => {
    const lidas = pracasDaConfiguracao({ PRACAS: JSON.stringify([
      { sigla: 'SP', regra: { onde: 'fim', palavras: ['SP'] } },
      { sigla: 'G5' },
      { sigla: 'IN', padrao: true, regra: { onde: 'fim', palavras: ['IN'] } },
    ]) });
    expect(lidas.filter((p) => p.padrao).map((p) => p.sigla)).toEqual(['G5']);
    // sem a G5, a primeira que pode ser padrão
    const semG5 = pracasDaConfiguracao({ PRACAS: JSON.stringify([
      { sigla: 'IN', padrao: true, regra: { onde: 'campo', palavras: [] } },
      { sigla: 'SP', regra: { onde: 'fim', palavras: ['SP'] } },
    ]) });
    expect(semG5.filter((p) => p.padrao).map((p) => p.sigla)).toEqual(['SP']);
  });
});

describe('as letras e o ícone do selo (#560)', () => {
  it('as de fábrica: G5, FI, VT, RJ, SP, IN, com o ícone de cada uma', () => {
    expect(PRACAS_DE_FABRICA.map((p) => [p.sigla, p.letras, p.icone])).toEqual([
      ['G5', 'G5', 'tela'], ['FILMES', 'FI', 'filme'], ['VTS', 'VT', 'camera'], ['RJ', 'RJ', 'pino'], ['SP', 'SP', 'pino'], ['IN', 'IN', 'megafone'],
    ]);
  });
  it('o JSON salvo sem as letras e o ícone ganha os de fábrica pela sigla (a sigla nova, as duas primeiras letras e o pino)', () => {
    const antigo = [
      { sigla: 'G5', nome: 'G5', padrao: true, regra: null, tambem: ['REDE'] },
      { sigla: 'FILMES', nome: 'Filmes', semOpcao: true, regra: { onde: 'etiqueta', palavras: ['FILMES'] } },
      { sigla: 'MINAS', nome: 'Minas Gerais', regra: { onde: 'fim', palavras: ['MG'] } },
      { sigla: 'SP', nome: 'São Paulo', letras: 'sã', icone: 'sol', regra: { onde: 'fim', palavras: ['SP'] } },
    ];
    expect(pracasDaConfiguracao({ PRACAS: JSON.stringify(antigo) }).map((p) => [p.sigla, p.letras, p.icone])).toEqual([
      ['G5', 'G5', 'tela'], ['FILMES', 'FI', 'filme'], ['MINAS', 'MI', 'pino'], ['SP', 'SA', 'sol'],
    ]);
    // letras que não são duas, ou o ícone que não é um nome, ficam as de fábrica
    expect(pracasDaConfiguracao({ PRACAS: JSON.stringify([{ sigla: 'RJ', padrao: true, letras: 'R', icone: '<b>' }]) }).map((p) => [p.letras, p.icone])).toEqual([['RJ', 'pino']]);
  });
  it('as letras são duas e não se repetem entre as praças', () => {
    const todas = PRACAS_DE_FABRICA;
    expect(problemaDasLetras({ sigla: 'SP', letras: 'SP' }, todas)).toBe('');
    expect(problemaDasLetras({ sigla: 'SP', letras: 'RJ' }, todas)).toBe('Rio já usa RJ');
    expect(problemaDasLetras({ sigla: 'SP', letras: 'S' }, todas)).toBe('são duas letras');
    expect(letrasDoTexto('são paulo')).toBe('SA');
  });
  it('o selo de uma sigla: o nome, as letras e o ícone; a sigla sem praça, ela mesma com o pino', () => {
    expect(seloDaPraca('FILMES', PRACAS_DE_FABRICA)).toEqual({ nome: 'Filmes', letras: 'FI', icone: 'filme' });
    expect(seloDaPraca('XYZ', PRACAS_DE_FABRICA)).toEqual({ nome: 'XYZ', letras: 'XYZ', icone: 'pino' });
  });
});

describe('#560: a praça no filtro das Produções (a escolha é de cada praça)', () => {
  const com = (siglas: Record<string, 'letras' | 'icone'>) => PRACAS_DE_FABRICA.map((p) => ({ ...p, noFiltro: siglas[p.sigla] ?? 'letras' }));

  it('de fábrica, só os Filmes no ícone (o do layout aprovado); as outras nas letras do selo, as mesmas do card', () => {
    expect(pracaNoFiltro('FILMES', PRACAS_DE_FABRICA)).toEqual({ nome: 'Filmes', letras: 'FI', icone: 'filme' });
    expect(pracaNoFiltro('VTS', PRACAS_DE_FABRICA)).toEqual({ nome: 'VTs', letras: 'VT' });
    expect(pracaNoFiltro('SP', PRACAS_DE_FABRICA).letras).toBe(seloDaPraca('SP', PRACAS_DE_FABRICA).letras);
    // sem praça: o traço
    expect(pracaNoFiltro('', PRACAS_DE_FABRICA).letras).toBe('—');
  });

  it('praças misturadas: cada uma pela escolha dela, com o nome e as letras para o title', () => {
    const pracas = com({ VTS: 'icone', G5: 'letras', SP: 'icone' });
    expect(pracaNoFiltro('VTS', pracas)).toEqual({ nome: 'VTs', letras: 'VT', icone: 'camera' });
    expect(pracaNoFiltro('SP', pracas)).toEqual({ nome: 'São Paulo', letras: 'SP', icone: 'pino' });
    expect(pracaNoFiltro('G5', pracas)).toEqual({ nome: 'G5', letras: 'G5' });
    expect(pracaNoFiltro('FILMES', pracas)).toEqual({ nome: 'Filmes', letras: 'FI' });
  });

  it('a escolha salva: só "icone" é o ícone; ilegível são as letras', () => {
    expect([undefined, '', 'letras', 'ICONE', 'x', null].map(pracasNoFiltroDe)).toEqual(['letras', 'letras', 'letras', 'letras', 'letras', 'letras']);
    expect(pracasNoFiltroDe('icone')).toBe('icone');
  });

  it('vem registrada com as praças; a praça sem a escolha fica nas letras', () => {
    try {
      registrarPracas(com({ VTS: 'icone' }));
      expect(pracaNoFiltro('VTS').icone).toBe('camera');
      expect(pracaNoFiltro('G5').icone).toBeUndefined();
      registrarPracas(null);
      expect(pracaNoFiltro('VTS').icone).toBeUndefined();
    } finally {
      registrarPracas(null);
    }
  });

  it('migração: a escolha global de antes (PRACAS_NO_FILTRO) vale para toda praça salva sem a dela; a escolha da praça vence', () => {
    const salvas = JSON.stringify([
      { sigla: 'G5', nome: 'G5', padrao: true },
      { sigla: 'SP', nome: 'São Paulo', regra: { onde: 'fim', palavras: ['SP'] } },
      { sigla: 'RJ', nome: 'Rio', regra: { onde: 'comeco', palavras: ['RIO'] }, noFiltro: 'letras' },
    ]);
    const com_antigo = pracasDaConfiguracao({ PRACAS: salvas, PRACAS_NO_FILTRO: 'icone' });
    expect(com_antigo.map((p) => p.noFiltro)).toEqual(['icone', 'icone', 'letras']);
    // sem a chave antiga: letras (o padrão)
    expect(pracasDaConfiguracao({ PRACAS: salvas }).map((p) => p.noFiltro)).toEqual(['letras', 'letras', 'letras']);
    // as de fábrica (nada salvo): o global de antes vale para todas; sem ele, só os Filmes no ícone
    expect(pracasDaConfiguracao({ PRACAS_NO_FILTRO: 'icone' }).every((p) => p.noFiltro === 'icone')).toBe(true);
    expect(pracasDaConfiguracao({}).filter((p) => p.noFiltro === 'icone').map((p) => p.sigla)).toEqual(['FILMES']);
  });
});

describe('#560: as palavras da regra em chips', () => {
  it('cada palavra salva é um chip: a lista guardada já separa "VT" de "RIO VT"', () => {
    const vts = pracaSalva({ sigla: 'VTS', nome: 'VTs', semOpcao: true, regra: { onde: 'comeco', palavras: ['VT', 'RIO VT'] }, tambem: ['RIO  vt'] });
    expect(vts?.regra?.palavras).toEqual(['VT', 'RIO VT']);
    expect(vts?.tambem).toEqual(['RIO VT']);
  });

  it('o texto do chip vira a palavra como se guarda: sem caixa nem acento, com um espaço só', () => {
    expect(['  rio   vt ', 'São Paulo', 'vt'].map(palavraDaPraca)).toEqual(['RIO VT', 'SAO PAULO', 'VT']);
  });
});

describe('normalizar a praça lida (PGM:, nome do arquivo, opção do Trello)', () => {
  it('com as de fábrica: SP e RJ ficam; IN e INTERNACIONAL são IN; REDE, MG, DF, PE e o resto são G5', () => {
    expect(['SP', 'rj', 'IN', 'Internacional', 'REDE', 'G5', 'MG', 'DF', 'PE', 'XX', ''].map((p) => normalizarPraca(p, PRACAS_DE_FABRICA))).toEqual([
      'SP', 'RJ', 'IN', 'IN', 'G5', 'G5', 'G5', 'G5', 'G5', 'G5', 'G5',
    ]);
  });

  it('com a praça nova, a sigla e o "também lida como" dela', () => {
    expect(['MG', 'bh', 'REDE', 'DF'].map((p) => normalizarPraca(p, COM_MG))).toEqual(['MG', 'MG', 'G5', 'G5']);
  });

  it('como as praças aparecem escritas: a sigla e o "também lida como" de cada uma', () => {
    expect([...comoAsPracasAparecem(PRACAS_DE_FABRICA)].sort()).toEqual(['DF', 'G5', 'IN', 'INTER', 'INTERNACIONAL', 'MG', 'PE', 'REDE', 'RJ', 'SP']);
  });
});

describe('tirar a praça da chave', () => {
  it('do fim: as regras "termina em", as siglas e o "também lida como"; do começo: as regras "começa com"', () => {
    expect(['FESTA 19 11 SP', 'FESTA 19 11 REDE', 'FESTA 19 11 INTERNACIONAL', 'FESTA 19 11', 'FESTA SPA'].map((c) => semPracaNoFim(c, PRACAS_DE_FABRICA))).toEqual([
      'FESTA 19 11', 'FESTA 19 11', 'FESTA 19 11', 'FESTA 19 11', 'FESTA SPA',
    ]);
    expect(semPracaNoFim('QUEM AMA 20 11 PRACAS', PRACAS_DE_FABRICA, [MARCA_TODAS])).toBe('QUEM AMA 20 11');
    expect(['RIO FESTA 19 11', 'RIOS DO BRASIL'].map((c) => semPracaNoComeco(c, PRACAS_DE_FABRICA))).toEqual(['FESTA 19 11', 'RIOS DO BRASIL']);
    expect(semPracaNoFim('FESTA 19 11 MINAS', COM_MG)).toBe('FESTA 19 11');
  });
});

describe('as praças da configuração', () => {
  it('sem coleção salva, as de fábrica com a entrada, a saída e a opção das variáveis de hoje', () => {
    const pracas = pracasDaConfiguracao({ TRELLO_LISTA_SP: 'listaSP', TRELLO_SAIDA_SP: 'saidaSP', TRELLO_LISTA_G5: 'listaRJ', TRELLO_PRACAS: 'G5=opG5, SP=opSP' });
    expect(pracas.map((p) => [p.sigla, p.padrao, p.entrada, p.saida, p.opcao])).toEqual([
      ['G5', true, 'listaRJ', '', 'opG5'],
      // #282: os Filmes e os VTs, sem opção no Trello, sem variável
      ['FILMES', false, '', '', ''],
      ['VTS', false, '', '', ''],
      ['RJ', false, '', '', ''],
      ['SP', false, 'listaSP', 'saidaSP', 'opSP'],
      ['IN', false, '', '', ''],
    ]);
  });

  it('a coleção salva vale no lugar das de fábrica; sem padrão marcada, a primeira; ilegível, as de fábrica', () => {
    const salvas = [{ sigla: 'sp', regra: { onde: 'fim', palavras: ['sp'] }, entrada: 'l1' }, { sigla: 'G5', tambem: ['rede'] }];
    const pracas = pracasDaConfiguracao({ PRACAS: JSON.stringify(salvas), TRELLO_LISTA_SP: 'ignorada' });
    expect(pracas.map((p) => [p.sigla, p.padrao, p.entrada, p.tambem])).toEqual([['SP', true, 'l1', []], ['G5', false, '', ['REDE']]]);
    expect(siglasDasPracas(pracasDaConfiguracao({ PRACAS: '{quebrado' }))).toEqual(['G5', 'RJ', 'SP', 'IN']);
    expect(pracaPadrao(pracasDaConfiguracao({ PRACAS: '[]' })).sigla).toBe('G5');
  });
});

describe('as praças do navegador', () => {
  it('até o servidor mandar, valem as de fábrica; depois, as dele; vazio volta às de fábrica', () => {
    expect(reconhecerPraca('FESTA 19/11 MG')).toBe('G5');
    registrarPracas(pracasParaONavegador(COM_MG));
    try {
      expect(reconhecerPraca('FESTA 19/11 MG')).toBe('MG');
      expect(pracasRegistradas().find((p) => p.sigla === 'MG')?.entrada).toBe('');
    } finally {
      registrarPracas(null);
    }
    expect(reconhecerPraca('FESTA 19/11 MG')).toBe('G5');
  });
});

describe('a leitura do roteiro usa as praças registradas', () => {
  const praca = (arquivo: string) => interpretar({ arquivo, formato: 'rtf', autor: '', blocos: [] }, { anoPadrao: 2026 }).meta.praca;

  it('o nome do arquivo e a claquete: com as de fábrica, MG é a G5; com MG registrada, é MG', () => {
    expect([praca('Festa_4_12_MG.rtf'), praca('Festa 4-12 Minas.rtf'), praca('Festa_4_12_SP.rtf')]).toEqual(['G5', 'G5', 'SP']);
    registrarPracas(pracasParaONavegador(COM_MG));
    try {
      expect([praca('Festa_4_12_MG.rtf'), praca('Festa 4-12 Minas.rtf'), praca('Festa_4_12_SP.rtf'), praca('Festa_4_12_BH.rtf')]).toEqual(['MG', 'MG', 'SP', 'MG']);
    } finally {
      registrarPracas(null);
    }
  });
});

describe('a chave das Duplicadas tira a praça escrita', () => {
  it('a praça do fim e a do começo saem da chave e a praça vai à parte; com MG registrada, MG é outra praça', () => {
    const g = (nome: string, pracas: readonly Praca[]) => grupoDoCard({ nome, praca: '' }, pracas).id;
    expect([g('Festa 19/11 SP', PRACAS_DE_FABRICA), g('RIO FESTA 19/11', PRACAS_DE_FABRICA), g('Festa 19/11 REDE', PRACAS_DE_FABRICA)]).toEqual([
      'FESTA 19 11|SP|', 'FESTA 19 11|RJ|', 'FESTA 19 11|G5|',
    ]);
    expect(g('Festa 19/11 MG', COM_MG)).toBe('FESTA 19 11|MG|');
    expect(g('Festa 19/11', COM_MG)).toBe('FESTA 19 11|G5|');
  });
});

describe('a praça na frase', () => {
  it('o Rio vai com "do", as outras com "de"', () => {
    expect(pracaComDe('RJ')).toBe('do Rio');
    expect(pracaComDe('SP')).toBe('de SP');
    expect(pracaComDe('G5')).toBe('do G5');
    expect(['RJ', 'SP', 'G5'].map(pracaComEm)).toEqual(['no Rio', 'em SP', 'no G5']);
  });
});
