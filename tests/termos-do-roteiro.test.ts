import { describe, expect, it } from 'vitest';
import JSZip from 'jszip';
import { interpretar, lerArquivo } from '../src/importar';
import { comecoDaImportacao, tituloDaImportacao, tituloDoArquivo } from '../src/importar/paraEscrever';
import { analisarSonoras } from '../src/modelo/sonora';
import { fichasDoTexto, nomeDoArquivo, palpiteDoTipo, textoDoTrecho, tipoDoTrecho } from '../src/modelo/trecho';
import type { NoJSON } from '../src/modelo/tipos';

/* #461: os termos que um roteiro de novela (prólogo, .docx em duas colunas ILUSTRA | TEXTO) traz e que a importação e o
   editor precisam reconhecer. O .docx é FICTÍCIO, no mesmo formato do real: nomes, telefone, e-mail e caminhos
   inventados (o repositório é público). */

type R = { t: string; u?: boolean; b?: boolean; hl?: string };
const run = ({ t, u, b, hl }: R) =>
  `<w:r><w:rPr>${b ? '<w:b/>' : ''}${u ? '<w:u w:val="single"/>' : ''}${hl ? `<w:highlight w:val="${hl}"/>` : ''}</w:rPr><w:t xml:space="preserve">${t.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</w:t></w:r>`;
const par = (...runs: (string | R)[]) => `<w:p>${runs.map((r) => run(typeof r === 'string' ? { t: r } : r)).join('')}</w:p>`;
const celula = (...pars: string[]) => `<w:tc>${pars.join('')}</w:tc>`;

const ESQUERDA = [
  par('LOC: FULANO'),
  par('CAP. 77'),
  par({ t: 'NOVO SELO DE INDICAÇÃO DE CLASSIFICAÇÃO – MARCAR NA 1ª CENA', hl: 'yellow' }),
  par(),
  par('MATERIAL DISPONÍVEL NO MC, CAMINHO:'),
  par('Projects / Main / PROMOCOES / PASTA_FALSA / NOVELA FICTICIA / INGEST', { t: ' ', b: true }, { t: '/ CAP_077', b: true, hl: 'yellow' }),
  par(),
  par('Arquivos:'),
  par('NOVELA FICTICIA_NF077161_v2.mxf'),
  par('NOVELA FICTICIA_NF077361_v2.mxf'),
  par(),
  par('Av1 no Tc: 01.08'),
  par('Av2 no Tc: 13.52'),
  par(),
  par('PRODUÇÃO: Fulana de Tal / (21) 90000-0000 / nome@exemplo.com'),
];
const DIREITA = [
  par('**tempo: 30”'),
  par(),
  par({ t: 'NO CAPÍTULO ANTERIOR...', u: true, b: true }),
  par(),
  par('(Cap.77/bl03) 13.35 Fulana: ', { t: 'Hoje a gente inaugura a horta da vila...', b: true }, ' /edit/ ', { t: 'e quem cuida dela é a Beltrana!', b: true }, ' Palmas'),
  par(),
  par('(Cap.77/bl03) 20.50 Sicrano: ', { t: 'Me dá uma chance.', b: true }, ' + Abraço'),
  par(),
  par({ t: 'FIQUE AGORA COM O CAPÍTULO DE HOJE', u: true, b: true }),
];

async function docxFicticio(): Promise<Uint8Array> {
  const zip = new JSZip();
  const corpo = `<w:tbl><w:tr>${celula(par('ILUSTRA'))}${celula(par('TEXTO'))}</w:tr><w:tr>${celula(...ESQUERDA)}${celula(...DIREITA)}</w:tr></w:tbl>`;
  zip.file('word/document.xml', `<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${corpo}</w:body></w:document>`);
  return zip.generateAsync({ type: 'uint8array' });
}

const NOME = 'NovelaPrologo11_4.docx';
const importar = async () => interpretar(await lerArquivo(await docxFicticio(), NOME), { hoje: '2026-12-04' });
const trechos = (no: NoJSON): NoJSON[] => (no.type === 'paragraph' ? [no] : (no.content ?? []).flatMap(trechos));
const fichas = (texto: string) => fichasDoTexto(texto).map((f) => [f.tipo, f.texto]);

describe('o roteiro de fora (.docx fictício no formato do prólogo)', async () => {
  const imp = await importar();
  const comeco = comecoDaImportacao(imp);
  const doTexto = (inicio: string) => {
    const p = trechos(comeco.doc).find((x) => textoDoTrecho(x).startsWith(inicio));
    if (!p) throw new Error(`sem o trecho "${inicio}"`);
    return { texto: textoDoTrecho(p), tipo: tipoDoTrecho(p).tipo };
  };

  it('"Av1 no Tc: 01.08" vira a ficha de timecode (a avulsa e o ponto)', () => {
    const t = doTexto('Av1');
    expect(fichas(t.texto)).toEqual([['timecode', 'Av1 no Tc: 01.08']]);
    expect(t.tipo).toBe('producao');
  });

  it('"(Cap.77/bl03) 13.35 Fulana:" vira a ficha de timecode (capítulo, bloco e ponto) e a sonora de quem fala', () => {
    const t = doTexto('(Cap.77/bl03) 13.35');
    expect(fichas(t.texto)[0]).toEqual(['timecode', '(Cap.77/bl03) 13.35']);
    expect(t.tipo).toBe('sonora');
    const [s] = analisarSonoras(t.texto);
    expect([s.bloco, s.timecodeEntrada, s.personagem]).toEqual([3, '00:13:35', 'Fulana']);
  });

  it('"**tempo: 30”" é a duração da chamada: vai para o cabeçalho e sai do texto', () => {
    expect(imp.meta.duracaoAlvoSeg).toBe(30);
    expect(trechos(comeco.doc).some((p) => /tempo/i.test(textoDoTrecho(p)))).toBe(false);
  });

  it('"PRODUÇÃO: nome / telefone / e-mail" é o contato da produção, nunca locução', () => {
    expect(doTexto('PRODUÇÃO:').tipo).toBe('producao');
  });

  it('"MATERIAL DISPONÍVEL NO MC, CAMINHO:" e o caminho "Projects / Main / …" são o material na rede', () => {
    expect(doTexto('MATERIAL DISPONÍVEL').tipo).toBe('producao');
    const caminho = doTexto('Projects');
    expect(caminho.tipo).toBe('producao');
    expect(fichas(caminho.texto)).toEqual([['arquivo', 'Projects / Main / PROMOCOES / PASTA_FALSA / NOVELA FICTICIA / INGEST / CAP_077']]);
    expect(nomeDoArquivo(caminho.texto)).toBe('CAP_077');
  });

  it('o arquivo com espaço no nome antes do sublinhado: a ficha pega o nome inteiro', () => {
    const t = doTexto('NOVELA FICTICIA_NF077161');
    expect(fichas(t.texto)).toEqual([['arquivo', 'NOVELA FICTICIA_NF077161_v2.mxf']]);
    expect(doTexto('Arquivos:').tipo).toBe('producao');
    expect(t.tipo).toBe('producao');
  });

  it('ILUSTRA é o cabeçalho da coluna: sai do texto, sem palpite de locução', () => {
    expect(trechos(comeco.doc).some((p) => textoDoTrecho(p).trim() === 'ILUSTRA')).toBe(false);
  });

  it('o título do nome do arquivo segue a claquete: a cabeça, o prólogo como complemento e a data com a barra', () => {
    expect(tituloDaImportacao(imp)).toBe('Novela(Prologo)11/4');
  });
});

describe('o título pelo nome do arquivo', () => {
  it.each([
    ['NovelaPrologo11_4.docx', 'Novela(Prologo)11/4'],
    ['Quem_AmaPrologo26_10_Rede.docx', 'Quem Ama(Prologo)26/10 Rede'],
    ['Festa_Vila(Prologo)_3_12.docx', 'Festa Vila(Prologo)3/12'],
    ['Desafio_Brasa_14_11.docx', 'Desafio Brasa 14/11'],
    ['Prologo_Especial.docx', 'Prologo Especial'],
  ])('%s → %s', (arquivo, titulo) => expect(tituloDoArquivo(arquivo)).toBe(titulo));
});

describe('o texto escrito no app', () => {
  it('os mesmos termos viram fichas', () => {
    expect(fichas('Av3 no Tc: 03.58')).toEqual([['timecode', 'Av3 no Tc: 03.58']]);
    expect(fichas('(Cap.12/bl01) 00.14 Beltrana: oi')).toEqual([['timecode', '(Cap.12/bl01) 00.14']]);
    expect(fichas('CAMINHO: Projects / Main / PASTA_FALSA / CAP_012')).toEqual([['arquivo', 'Projects / Main / PASTA_FALSA / CAP_012']]);
    expect(fichas('PROGRAMA FICTICIO_PF012_v1.mxf')).toEqual([['arquivo', 'PROGRAMA FICTICIO_PF012_v1.mxf']]);
    expect(fichas('Arquivo: PROGRAMA FICTICIO_PF012_v1.mxf')).toEqual([['arquivo', 'PROGRAMA FICTICIO_PF012_v1.mxf']]);
  });

  it('no meio da frase, o espaço continua separando: só o nome colado é o arquivo', () => {
    expect(fichas('Usar CENA_12.MOV no fim')).toEqual([['arquivo', 'CENA_12.MOV']]);
    expect(fichas('USE O ARQUIVO CENA_12.MOV')).toEqual([['arquivo', 'CENA_12.MOV']]);
  });

  it('o número com ponto solto não é timecode (preço, versão, hora)', () => {
    expect(fichas('Custa 13.35 e a versão é 1.08.')).toEqual([]);
    expect(fichas('(foto 2) 10.30 da manhã')).toEqual([]);
  });

  it('o contato da produção, o material, a duração e o cabeçalho das colunas não têm palpite de locução', () => {
    expect(palpiteDoTipo('PRODUÇÃO: FULANA DE TAL / (21) 90000-0000 / NOME@EXEMPLO.COM')).toBe('producao');
    expect(palpiteDoTipo('MATERIAL DISPONÍVEL NO MC, CAMINHO:')).toBe('producao');
    expect(palpiteDoTipo('ARQUIVOS:')).toBe('producao');
    expect(palpiteDoTipo('NOVELA FICTICIA_NF077161_V2.MXF')).toBe('producao');
    expect(palpiteDoTipo('AV1 NO TC: 01.08')).toBe('producao');
    expect(palpiteDoTipo('**TEMPO: 30”')).toBe('producao');
    expect(palpiteDoTipo('ILUSTRA')).toBe('texto');
    // a locução continua locução
    expect(palpiteDoTipo('NO CAPÍTULO ANTERIOR...')).toBe('locucao');
    expect(palpiteDoTipo('A PRODUÇÃO DA FESTA CHEGOU.')).toBe('locucao');
    expect(palpiteDoTipo('ARQUIVO VIVO: A HISTÓRIA DO SAMBA.')).toBe('locucao');
    expect(palpiteDoTipo('CONTATO IMEDIATO: HOJE, DEPOIS DO JORNAL.')).toBe('locucao');
  });
});
