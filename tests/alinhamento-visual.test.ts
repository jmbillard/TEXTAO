// @vitest-environment node
/* O alinhamento visual das telas (#264): as peças e os tokens do app no lugar do que cada tela fazia por conta. Aqui
   se confere, nos fontes, o que não pode voltar: o <select> do navegador (a escolha é a EscolhaNoBalao), a Bebas Neue
   (a agenda de filmes usa as fontes do app), o lambe-lambe da agenda de filmes, as sombras com cor própria fora dos
   tokens nas folhas e as larguras de página fora dos dois tokens. */
import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const RAIZ = join(__dirname, '..');

function arquivos(pasta: string, fim: RegExp): string[] {
  const fora: string[] = [];
  for (const nome of readdirSync(pasta)) {
    const caminho = join(pasta, nome);
    if (statSync(caminho).isDirectory()) fora.push(...arquivos(caminho, fim));
    else if (fim.test(nome)) fora.push(caminho);
  }
  return fora;
}

const FONTES = arquivos(join(RAIZ, 'src'), /\.(css|tsx?)$/);
const TSX = FONTES.filter((f) => f.endsWith('.tsx'));
const CSS = FONTES.filter((f) => f.endsWith('.css'));
const ler = (f: string) => readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const onde = (f: string) => relative(RAIZ, f);

describe('o alinhamento visual das telas (#264)', () => {
  it('nenhum <select> do navegador: a escolha é a EscolhaNoBalao', () => {
    expect(TSX.filter((f) => /<select\b/.test(ler(f))).map(onde)).toEqual([]);
  });

  it('a Bebas Neue saiu: nenhuma regra nem arquivo dela', () => {
    expect(FONTES.filter((f) => /bebas/i.test(ler(f))).map(onde)).toEqual([]);
  });

  it('a agenda de filmes sem o lambe-lambe: sem a parede, a fita, a tarja e o selo de cor própria', () => {
    const css = ler(join(RAIZ, 'src', 'ui', 'agendaDeFilmes.css'));
    for (const resto of ['.muro', '.fita', '.tarja', '.selo', '.amassado', '#e2532b']) expect(css, resto).not.toContain(resto);
  });

  it('as sombras das folhas e dos cartões que sobem são os tokens, sem cor própria', () => {
    const fora: string[] = [];
    for (const f of CSS)
      for (const m of ler(f).matchAll(/box-shadow:\s*([^;}]+)/g))
        // o que é linha desenhada (0 0 0 Npx, 1px 0 0, inset) não é sombra; sombra com desfoque e cor própria, sim
        if (/(^|,)\s*-?[\d.]+(px)?\s+-?[\d.]+px\s+[\d.]+px(\s+-?[\d.]+px)?\s+rgb\(/.test(m[1]) && !/inset/.test(m[1])) fora.push(`${onde(f)}: ${m[1].trim()}`);
    expect(fora).toEqual([]);
  });

  it('as páginas usam as duas larguras (--largura-leitura e --largura-quadro)', () => {
    const css = ler(join(RAIZ, 'src', 'estilos.css'));
    expect(css).toMatch(/--largura-leitura:\s*\d+px/);
    expect(css).toMatch(/--largura-quadro:\s*\d+px/);
    for (const pagina of ['.biblioteca', '.cad-topo', '.importar', '.barra-topo', '.secao-trello', '.previa'])
      expect(css, pagina).toMatch(new RegExp(`\\${pagina} \\{[^}]*max-width: var\\(--largura-(leitura|quadro)\\)`));
  });

  // #267: o que sobrou do alinhamento; #284 reaberto (pedido do usuário): no computador, o nome da praça fechada fica
  // na vertical, com o mesmo giro do nome da coluna fina; fora dessa regra do computador, a linha deitada de sempre
  it('as Produções: a praça fechada com o nome na vertical só no computador e a fenda pelo token (#450)', () => {
    const css = ler(join(RAIZ, 'src', 'ui', 'producoes.css'));
    expect(css).not.toMatch(/--fenda/);
    expect(css).toMatch(/h3::after \{[^}]*background: var\(--sombra-fenda\)/);
    expect(ler(join(RAIZ, 'src', 'estilos.css'))).toMatch(/--sombra-fenda: linear-gradient\(/);
    const doComputador = /@media \(min-width: 601px\) \{ \.prod-recolhido h2 \{([^}]*)\} \}/;
    const vertical = css.match(doComputador)?.[1] ?? '';
    expect(vertical).toMatch(/writing-mode:\s*vertical-rl/);
    expect(vertical).toMatch(/transform:\s*rotate\(180deg\)/);
    const giroDaFina = css.match(/\.prod-coluna\.fina \.prod-coluna-nome \{([^}]*)\}/)?.[1] ?? '';
    expect(giroDaFina).toMatch(/writing-mode:\s*vertical-rl;\s*transform:\s*rotate\(180deg\)/);
    const resto = [...css.replace(doComputador, '').matchAll(/\.prod-recolhido h2 \{([^}]*)\}/g)].map((m) => m[1]).join(' ');
    expect(resto).not.toMatch(/writing-mode:\s*vertical/);
  });

  it('o Montar a pauta: a foto da planilha sem a mono, e o nome do turno na serifa dos títulos (o protótipo aprovado em 25/12/2026)', () => {
    const lado = ler(join(RAIZ, 'src', 'ui', 'ladoALado.css'));
    expect(lado).not.toMatch(/var\(--mono\)/);
    const cartao = ler(join(RAIZ, 'src', 'ui', 'cartaoComFios.css'));
    expect(cartao).toMatch(/\.cartao-com-fios-cabeca > :is\(h2, h4\) \{[^}]*var\(--serifa\)/);
    expect(cartao).not.toMatch(/var\(--mono\)/);
  });

  it('os horários, a ilha e os turnos na Inter, no Montar e na Pauta (#332): a mono é só para a claquete', () => {
    const css = ['montarPauta.css', 'posicaoDoDia.css', 'conferirPauta.css', 'campoDaIlha.css', 'pauta.css'].map((f) => ler(join(RAIZ, 'src', 'ui', f))).join('\n');
    const regras = [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)].map(([, sel, corpo]) => ({ sel: sel.trim(), corpo }));
    const comMono = regras.filter((r) => /var\(--mono\)/.test(r.corpo)).map((r) => r.sel);
    const numeros = /\.montar-in\.hora|\.montar-in\.ilha|\.ilha-rotulo|\.montar-da-hora|\.montar-sub|\.bloco-horario|\.bloco-ilha|\.pauta-turno|\.pauta-minha-meta|\.pauta-turno-hora|\.pauta-turno-editor-meta/;
    expect(comMono.filter((s) => numeros.test(s))).toEqual([]);
    // nada de número em itálico (#264): a ilha e o horário do editor na Pauta (#378) ficam em pé
    expect(regras.filter((r) => /\.pauta-turno-(editor-meta|hora)/.test(r.sel) && /italic/.test(r.corpo)).map((r) => r.sel)).toEqual([]);
  });

  it('nenhum botão de escolha em laranja cheio (o .cats) e as amostras do tema sem a sombra de cor própria', () => {
    const css = ler(join(RAIZ, 'src', 'estilos.css'));
    expect(css).not.toMatch(/\.cats button\[aria-(checked|pressed)='true'\][^{]*\{[^}]*background: var\(--ultra\)/);
    expect(css).not.toMatch(/\.amostra-tema[^{]*\{[^}]*box-shadow/);
  });

  it('a Correção de grafia é uma página da Configuração, e não uma tela à parte', () => {
    const app = ler(join(RAIZ, 'src', 'App.tsx'));
    expect(app).not.toMatch(/t: 'correcoes'/);
    expect(ler(join(RAIZ, 'src', 'ui', 'Configuracao.tsx'))).toMatch(/PaginaDaCorrecaoDeGrafia/);
  });
});
