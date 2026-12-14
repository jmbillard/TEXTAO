// O relatório interativo da skill `ajuste-de-ui` (auditar e criticar): o HTML sai escapado, com todo item e toda imagem.
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
// @ts-expect-error o montar.mjs é JavaScript puro, fora do `src`
import { arquivosDeImagem, conferir, escrever, montarRelatorio, validar } from '../.claude/skills/ajuste-de-ui/relatorio/montar.mjs';

const DIR = '.claude/skills/ajuste-de-ui/relatorio';
const dados = JSON.parse(readFileSync(`${DIR}/achados.exemplo.json`, 'utf8'));
const temporarias: string[] = [];
afterAll(() => temporarias.forEach((d) => rmSync(d, { recursive: true, force: true })));

describe('relatório do ajuste-de-ui', () => {
  const { html, imagens } = montarRelatorio(dados);

  it('mostra todo achado, com a gravidade e a decisão', () => {
    for (const it of dados.itens) expect(html).toContain(`id="item-${it.id}"`);
    expect((html.match(/data-op="seguir"/g) || []).length).toBe(dados.itens.length);
    expect(html).toContain('<title>Auditoria de Agenda de exemplo</title>');
    expect(html).toContain('<meta name="claude:search"');
  });

  it('escapa o texto que vem do JSON', () => {
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).not.toContain('<script>alert(1)');
    expect(html).toContain('<code>overflow-wrap: anywhere</code>');
    expect(conferir(html, dados, imagens)).toEqual([]);
  });

  it('lista as imagens que vão junto, sem repetir', () => {
    expect(imagens).toEqual(['img/exemplo-1.svg', 'img/exemplo-2.svg', 'img/exemplo-3.svg']);
    expect(arquivosDeImagem(dados)).toEqual(imagens);
    for (const i of imagens) expect(html).toContain(`src="${i}"`);
  });

  it('sem biblioteca nem endereço externo', () => {
    expect(html).not.toMatch(/https?:\/\//);
  });

  it('recusa JSON malformado', () => {
    const ruim = { tela: 'X', itens: [{ id: 'a/b', tipo: 'x', gravidade: 'y', titulo: '', onde: 'o', oque: 'q', capturas: ['../fora.png'] }] };
    expect(() => validar(ruim)).toThrow(/id.*tipo.*gravidade.*titulo.*captura/s);
  });

  it('recusa escrever quando faltam capturas', () => {
    const base = mkdtempSync(join(tmpdir(), 'relatorio-teste-'));
    temporarias.push(base);
    const capturas = join(base, 'capturas');
    const um = { tela: 'T', itens: [{ id: 'F1', tipo: 'bug', gravidade: 'alta', titulo: 't', onde: 'o', oque: 'q', capturas: ['a.png'] }] };
    expect(() => escrever(um, { capturas, saida: join(base, 'saida') })).toThrow(/faltam capturas/);
  });
});
