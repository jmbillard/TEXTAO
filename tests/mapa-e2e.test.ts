import { createRequire } from 'node:module';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const { TELAS, TRANSVERSAIS, COMUNS, AJUDAS, MODULOS_DE_BATERIA, ORFAOS, RAIZ, arquivosDaUi, bateriasDoPackage, escolher } = createRequire(import.meta.url)('./e2e/mapa.cjs');

type Tela = { fontes: string[]; baterias: string[] };
const telas = Object.entries(TELAS) as [string, Tela][];
const doPackage = bateriasDoPackage() as Record<string, string>;
const nomesDoPackage = Object.keys(doPackage);
const fontesDoMapa = new Set<string>(telas.flatMap(([, t]) => t.fontes));

describe('o mapa de tela para baterias (#557)', () => {
  it('toda bateria do mapa existe no package.json', () => {
    const faltam = [...telas.flatMap(([nome, t]) => t.baterias.map((b) => `${nome}: ${b}`)), ...TRANSVERSAIS.map((b: string) => `transversais: ${b}`)].filter((l) => !doPackage[l.split(': ')[1]]);
    expect(faltam, 'bateria no mapa sem script e2e:* no package.json (renomeada ou removida?): acerte tests/e2e/mapa.cjs').toEqual([]);
  });

  it('toda bateria do package.json está numa tela ou nas transversais', () => {
    const noMapa = new Set<string>([...telas.flatMap(([, t]) => t.baterias), ...TRANSVERSAIS]);
    expect(nomesDoPackage.filter((n) => !noMapa.has(n)), 'bateria nova sem tela: ponha em TELAS (ou em TRANSVERSAIS) de tests/e2e/mapa.cjs').toEqual([]);
  });

  it('toda fonte do mapa existe', () => {
    const faltam = [...fontesDoMapa].filter((f) => !existsSync(join(RAIZ, f)));
    expect(faltam, 'arquivo ou pasta do mapa que não existe mais: acerte tests/e2e/mapa.cjs').toEqual([]);
  });

  it('todo arquivo de src/ui está numa tela ou nos comuns', () => {
    const soltos = (arquivosDaUi as string[]).filter((f) => !COMUNS.includes(f) && ![...fontesDoMapa].some((m) => (m.endsWith('/') ? f.startsWith(m) : f === m)));
    expect(soltos, 'arquivo novo em src/ui sem tela: ponha em TELAS ou em COMUNS de tests/e2e/mapa.cjs').toEqual([]);
  });

  it('todo arquivo de tests/e2e é bateria, ajuda, ferramenta ou órfão declarado', () => {
    const ferramentas = ['mapa', 'orquestrador', 'tudo', 'mexidas', 'itens'].map((n) => `${n}.cjs`);
    const dasBaterias = new Set<string>(Object.values(doPackage).map((c) => c.replace('tests/e2e/', '')));
    const orfaos = (ORFAOS as string[]).map((n) => `${n}.e2e.cjs`);
    const soltos = readdirSync(join(RAIZ, 'tests/e2e')).filter((a) => a.endsWith('.cjs') && ![...dasBaterias, ...AJUDAS, ...ferramentas, ...orfaos, ...Object.keys(MODULOS_DE_BATERIA)].includes(a));
    expect(soltos, 'arquivo em tests/e2e sem bateria no package.json: declare em AJUDAS ou ORFAOS de tests/e2e/mapa.cjs').toEqual([]);
  });

  it('a escolha: o módulo de uma bateria (o raio-e-risco) roda a bateria dele, o temas', () => {
    const r = escolher(['tests/e2e/raio-e-risco.cjs']);
    expect(r.completa).toBe(false);
    expect(r.baterias).toEqual(['temas']);
  });

  it('a escolha: um arquivo de tela traz as baterias dela', () => {
    const r = escolher(['src/ui/Hoje.tsx']);
    expect(r.completa).toBe(false);
    expect(r.baterias).toEqual(expect.arrayContaining(['hoje']));
    expect(r.baterias).not.toContain('producoes');
    expect(r.visual).toBe(true);
  });

  it('a escolha: só documento e vitest não rodam bateria e não são visuais', () => {
    const r = escolher(['docs/testes/levantamento-e2e.md', 'tests/mapa-e2e.test.ts', 'package.json']);
    expect(r).toMatchObject({ baterias: [], completa: false, visual: false });
  });

  it('a escolha: lógica sem tela leva à completa, mas só é visual se mexe no visual', () => {
    const r = escolher(['src/modelo/acento.ts']);
    expect(r.completa).toBe(true);
    expect(r.visual).toBe(false);
    expect(r.baterias).toHaveLength(nomesDoPackage.length);
  });

  it('a escolha: o chegar.cjs leva à completa com o abrir-o-card na frente', () => {
    const r = escolher(['tests/e2e/chegar.cjs']);
    expect(r.completa).toBe(true);
    expect(r.baterias[0]).toBe('abrir-o-card');
    expect(new Set(r.baterias).size).toBe(nomesDoPackage.length);
  });

  it('a escolha: o arquivo da própria bateria a escolhe, a das Produções também pelas partes', () => {
    expect(escolher(['tests/e2e/dica.e2e.cjs']).baterias).toEqual(['dica']);
    expect(escolher(['tests/e2e/producoes/prazo.cjs']).baterias).toEqual(['producoes']);
    expect(escolher(['tests/e2e/dica.e2e.cjs']).visual).toBe(false);
  });
});
