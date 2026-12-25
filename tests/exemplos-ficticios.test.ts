/* #437: os exemplos e os textos de ajuda da interface não trazem nome real de programa: os placeholders e os exemplos
   são fictícios, no estilo dos nomes da demonstração. As listas do reconhecimento (PROGRAMAS e LOCUTORES, em
   src/modelo/vocabularios.ts) ficam como estão: é delas que este teste tira os nomes. */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PROGRAMAS } from '../src/modelo/vocabularios';

const arquivos = (pasta: string): string[] => readdirSync(pasta, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? arquivos(join(pasta, e.name)) : /\.tsx?$/.test(e.name) ? [join(pasta, e.name)] : []));
/** O código sem os comentários (os de bloco, os do JSX e os de linha): só o que pode ir à tela. */
const semComentarios = (t: string) => t.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ' ')).replace(/(^|\s)\/\/.*$/gm, '$1');
const escapar = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** O nome inteiro, como nome próprio (começa com maiúscula): "Encontro" é o programa, "encontro" é uma palavra. As
    palavras do nome podem vir juntas por espaço ou por "_" (o nome de um arquivo de exemplo). */
const NOMES = new RegExp(`(?<![\\p{L}\\p{N}])(${PROGRAMAS.map((p) => escapar(p.nome).replace(/ /g, '[\\s_]+')).join('|')})(?![\\p{L}\\p{N}])`, 'gu');

/** A regra, e não um exemplo: a ajuda da página dos Filmes diz de onde vêm as sessões, e a Sessão da Tarde é uma delas
    pelo nome (src/modelo/ligarOsFilmes.ts). Trocar o nome deixaria a ajuda errada. O resumo do Enviar (V10) diz que a
    Sessão da Tarde vai no card da semana: a regra do envio, pelo nome da sessão. */
const E_A_REGRA = [
  { arquivo: 'src/ui/FilmesDaConfiguracao.tsx', nome: 'Sessão da Tarde' },
  { arquivo: 'src/ui/ResumoDosCards.tsx', nome: 'Sessão da Tarde' },
];

describe('os exemplos da interface são fictícios (#437)', () => {
  it('nenhum nome real de programa nos textos de src, fora das listas do reconhecimento', () => {
    const achados: string[] = [];
    for (const arquivo of arquivos('src')) {
      if (arquivo.endsWith(join('modelo', 'vocabularios.ts'))) continue;
      const linhas = semComentarios(readFileSync(arquivo, 'utf8')).split('\n');
      linhas.forEach((linha, i) => {
        for (const m of linha.matchAll(NOMES)) {
          if (E_A_REGRA.some((r) => arquivo.split('\\').join('/') === r.arquivo && m[0] === r.nome)) continue;
          achados.push(`${arquivo}:${i + 1}: ${m[0]}`);
        }
      });
    }
    expect(achados).toEqual([]);
  });

  it('a claquete de exemplo do roteiro novo é de uma atração inventada', () => {
    const fila = readFileSync('src/ui/Biblioteca.tsx', 'utf8');
    expect(fila).toContain('placeholder="Flor de Sal(Prologo)26/10 Rede"');
    expect(fila).not.toMatch(/Quem[ _]Ama/);
  });
});
