/* A checagem das regras de UI (#447): as regras do `CLAUDE.md` viram teste. Falha com cor solta fora dos tokens, "unha",
   check verde, o `Rabisco` fora da barra do topo, o `SeletorComIcones` com mais de 3 opções, duração solta, token definido duas vezes no mesmo bloco de tema e componente novo em `src/ui` sem linha no catálogo. O que já existia e quebra a regra está nas listas de
   `tests/ui-excecoes.ts` (cada uma com o motivo): só coisa nova falha. A prova de que a checagem pega fica no fim: um CSS
   e um TSX de exemplo, montados aqui, em memória. */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { parseAst } from 'vite';
import { describe, expect, it } from 'vitest';
import { acharBolinhasSemNome, acharEscolhasAMao, acharChecksVerdes, acharCoresSoltas, acharDuracoesSoltas, acharImagensEmPorcentagem, acharRabiscosForaDoTopo, acharSeletoresComMaisDeTres, acharTamanhosDeBolinhaPorFora, acharTextoForaDaBolinha, acharTokensRepetidos, acharUnhas, caixasComProporcao, componentesExportados, nomesDoCatalogo, semComentarios, type Achado } from '../src/modelo/checagemDeUi';
import { BANCO_NA_TELA_CONHECIDO, CHECKS_VERDES_CONHECIDOS, CORES_SOLTAS_CONHECIDAS, DURACOES_SOLTAS_CONHECIDAS, ESCOLHAS_A_MAO_CONHECIDAS, RABISCOS_FORA_DO_TOPO_CONHECIDOS, SELETORES_COM_MAIS_DE_TRES_CONHECIDOS, SEM_LINHA_NO_CATALOGO, UNHAS_CONHECIDAS, type ExcecaoDeArquivo } from './ui-excecoes';

const RAIZ = join(__dirname, '..');
const listar = (dir: string): string[] => readdirSync(dir).flatMap((n) => (statSync(join(dir, n)).isDirectory() ? listar(join(dir, n)) : [join(dir, n)]));
const todos = [...listar(join(RAIZ, 'src', 'ui')), join(RAIZ, 'src', 'estilos.css'), join(RAIZ, 'src', 'estilosVisuais.css')]
  .filter((f) => /\.(css|tsx?)$/.test(f))
  .map((f) => ({ nome: relative(RAIZ, f).split('\\').join('/'), conteudo: readFileSync(f, 'utf8') }));
const arquivos = todos.filter((f) => !f.nome.endsWith('.ts'));

/** Os achados acima do teto de exceções do arquivo: o que é novo. */
function novos(achados: Achado[], excecoes: Record<string, ExcecaoDeArquivo>): string[] {
  const porArquivo = new Map<string, Achado[]>();
  for (const a of achados) porArquivo.set(a.arquivo, [...(porArquivo.get(a.arquivo) ?? []), a]);
  return [...porArquivo].flatMap(([arq, lista]) => {
    const teto = excecoes[arq]?.max ?? 0;
    return lista.length > teto ? [`${arq}: ${lista.length} achados (o teto conhecido é ${teto}). Os últimos: ${lista.slice(teto).map((a) => `linha ${a.linha} "${a.trecho}"`).join('; ')}`] : [];
  });
}

const paraAchar = [...listar(join(RAIZ, 'src')), ...listar(join(RAIZ, 'servidor'))]
  .filter((f) => /\.(tsx?|mjs)$/.test(f))
  .map((f) => ({ nome: relative(RAIZ, f).split('\\').join('/'), conteudo: readFileSync(f, 'utf8') }));

/** "Teable" ou "Postgres" num texto do código (string, template ou texto do JSX): o que pode chegar à tela. O que vai
    direto ao `console` fica de fora, como os comentários e os nomes (`TEABLE_URL`, `teable`). */
function acharBancoNaTela(arquivo: string, conteudo: string): Achado[] {
  const achados: Achado[] = [];
  const andar = (n: any) => {
    if (!n || typeof n !== 'object') return;
    if (Array.isArray(n)) return n.forEach(andar);
    if (n.type === 'CallExpression' && n.callee?.object?.name === 'console') return;
    const texto = n.type === 'Literal' ? n.value : n.type === 'TemplateElement' ? n.value.cooked : n.type === 'JSXText' ? n.value : null;
    if (typeof texto === 'string' && /\b(Teable|Postgres)\b/.test(texto)) achados.push({ tipo: 'banco-na-tela', arquivo, linha: conteudo.slice(0, n.start).split('\n').length, trecho: texto.trim().slice(0, 80) });
    Object.values(n).forEach(andar);
  };
  andar(parseAst(conteudo, { lang: arquivo.endsWith('.tsx') ? 'tsx' : arquivo.endsWith('.ts') ? 'ts' : 'js' }));
  return achados;
}

describe('as regras de UI (#447)', () => {
  it('nenhum texto que a equipe lê diz "Teable" nem "Postgres", além da Configuração do administrador e do que vai ao log', () => {
    const achados = paraAchar.flatMap((f) => acharBancoNaTela(f.nome, f.conteudo));
    expect(novos(achados, BANCO_NA_TELA_CONHECIDO), 'diga o que aconteceu e o que fazer ("o banco de dados"); a parte técnica vai para o log').toEqual([]);
  });

  it('a busca do "Teable" pega o texto do JSX, o template e a string, e deixa o console e os nomes', () => {
    const tsx = "// o Teable\nconsole.warn('o Teable caiu');\nconst url = env.TEABLE_URL;\nexport const A = () => <p title={`no Teable ${x}`}>Abrir no Teable {'sem o Postgres'}</p>;";
    expect(acharBancoNaTela('src/ui/exemplo.tsx', tsx).map((a) => a.linha)).toEqual([4, 4, 4]);
  });

  it('nenhuma cor solta (hex, rgb, hsl) fora da definição dos tokens, além das exceções conhecidas', () => {
    const achados = arquivos.flatMap((f) => acharCoresSoltas(f.nome, f.conteudo));
    expect(novos(achados, CORES_SOLTAS_CONHECIDAS), 'use um token de src/estilos.css (ou, se for mesmo preciso, ponha na lista de tests/ui-excecoes.ts com o motivo)').toEqual([]);
  });

  it('nenhuma unha (border-left grosso, border-inline-start, box-shadow inset Npx 0 0), além das exceções conhecidas', () => {
    const achados = arquivos.flatMap((f) => acharUnhas(f.nome, f.conteudo));
    expect(novos(achados, UNHAS_CONHECIDAS), 'o estado vai numa bolinha, numa etiqueta, no fundo tingido ou no texto').toEqual([]);
  });

  it('nenhum check verde: o ícone certo (ou o ✓) na cor de sucesso', () => {
    const achados = arquivos.flatMap((f) => acharChecksVerdes(f.nome, f.conteudo));
    expect(novos(achados, CHECKS_VERDES_CONHECIDOS), 'o estado vai na BolinhaDeEstado').toEqual([]);
  });

  it('o rabisco só na barra do topo: as abas de dentro da página são sóbrias (a AbaDaLista, as AbasDeTexto)', () => {
    const achados = arquivos.flatMap((f) => acharRabiscosForaDoTopo(f.nome, f.conteudo));
    expect(novos(achados, RABISCOS_FORA_DO_TOPO_CONHECIDOS), 'fora do topo, a aba vai sem rabisco: use a AbaDaLista ou as AbasDeTexto').toEqual([]);
  });

  it('o número e o texto do app na Inter, nunca na mono (#635): a mono é só claquete, caminho e código', () => {
    const DO_APP = ['.cfg-turno-h', '.cfg-turno-h .entrada-cad', '.cfg-teams-hora', '.cfg-teams-w-hora input', '.c-entrou', '.cfg-matriz-conta .cfg-papel-conta', '.cfg-num input', '.tour-prog', '.desfazer b', '.gantt-dia', '.gantt-semana', '.cu-tempo-da-chamada', '.sequencia-barra .posicao', '.estatisticas b', '.cfg-ilha', '.cfg-filtro b', '.cfg-eti', '.balao-celular .bf-num', '.cu-praca.sem'];
    const regras = todos.filter((f) => f.nome.endsWith('.css')).flatMap((f) => [...semComentarios(f.conteudo, true).matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ seletor: m[1].trim(), corpo: m[2] })));
    const naMono = DO_APP.filter((s) => regras.some((r) => r.seletor === s && r.corpo.includes('var(--mono)')));
    expect(naMono).toEqual([]);
    expect(DO_APP.filter((s) => !regras.some((r) => r.seletor === s && r.corpo.includes('var(--sans)')))).toEqual([]);
  });

  it('nenhum número de issue no texto da tela', () => {
    const fontes = [...todos.filter((f) => !f.nome.includes('/vitrine/')), { nome: 'src/modelo/papeis.ts', conteudo: readFileSync(join(RAIZ, 'src', 'modelo', 'papeis.ts'), 'utf8') }].filter((f) => /\.tsx?$/.test(f.nome));
    // os comentários saem (eles citam issues à vontade), sem mexer no número das linhas
    const semNotas = (c: string) => c.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' ')).replace(/(^|\s)\/\/.*$/gm, '$1');
    const achados = fontes.flatMap((f) => semNotas(f.conteudo).split('\n').flatMap((linha, i) => (/\(#\d{2,4}\)/.test(linha) ? [`${f.nome}:${i + 1}`] : [])));
    expect(achados).toEqual([]);
  });

  it('a escolha de uma não é uma fila de botões de texto feita à mão', () => {
    const achados = arquivos.flatMap((f) => acharEscolhasAMao(f.nome, f.conteudo));
    expect(novos(achados, ESCOLHAS_A_MAO_CONHECIDAS), 'até 3 opções, o SeletorComIcones; com mais, a EscolhaNoBalao').toEqual([]);
  });

  it('acha a escolha feita à mão com os atributos em qualquer ordem e com outras classes', () => {
    const linhas = ['<span role="radiogroup" className="grande cats">', '<div className={`cfg-editor-onde ${x}`} aria-label="x" role="radiogroup">', '<div role="radiogroup" className="catsx">'];
    expect(acharEscolhasAMao('a.tsx', linhas.join('\n')).map((a) => a.linha)).toEqual([1, 2]);
  });

  it('o SeletorComIcones com até 3 opções: com mais, a escolha vai na EscolhaNoBalao', () => {
    const achados = arquivos.flatMap((f) => acharSeletoresComMaisDeTres(f.nome, f.conteudo));
    expect(novos(achados, SELETORES_COM_MAIS_DE_TRES_CONHECIDOS), 'com mais de 3 opções, use a EscolhaNoBalao (com o ícone em cada opção)').toEqual([]);
  });

  it('o texto dentro da bolinha (iniciais, número, "+N", "?") só pelo TextoDaBolinha, que o põe no centro', () => {
    const tsx = arquivos.filter((f) => f.nome.endsWith('.tsx'));
    expect(tsx.flatMap((f) => acharTextoForaDaBolinha(f.nome, f.conteudo)), 'escreva <TextoDaBolinha texto={iniciais(nome)} /> dentro da bolinha').toEqual([]);
    // o miolo da bolinha da arte: o `.b` em volta dele está em quem o usa, no mesmo arquivo
    const FORA = ['src/ui/ArteDaProducao.tsx'];
    expect(tsx.filter((f) => !FORA.includes(f.nome)).flatMap((f) => acharBolinhasSemNome(f.nome, f.conteudo)), 'ponha a classe da bolinha em BOLINHAS_COM_TEXTO (src/modelo/checagemDeUi.ts)').toEqual([]);
  });

  it('o tamanho da bolinha com texto só pelas opções da peça (--bolinha, --letra, --folga, --entre-letras)', () => {
    const achados = arquivos.filter((f) => f.nome.endsWith('.css')).flatMap((f) => acharTamanhosDeBolinhaPorFora(f.nome, f.conteudo));
    expect(achados, 'troque width/height por --bolinha, font-size por --letra e padding por --folga, a caixa com round(…, var(--pixel-da-tela))').toEqual([]);
  });

  it('nenhuma duração solta: o movimento anda nos tokens (--rapido, --medio, --dobra, --aceso, --tempo-do-realce), em todo arquivo (#619)', () => {
    const achados = todos.flatMap((f) => acharDuracoesSoltas(f.nome, f.conteudo));
    expect(novos(achados, DURACOES_SOLTAS_CONHECIDAS), 'use um token de duração de src/estilos.css (no código, o msDoToken), ou crie o token').toEqual([]);
  });

  it('o token é duração ou cor, nunca os dois: o tema que troca a cor apagava a duração de mesmo nome', () => {
    const css = todos.filter((f) => /^src\/estilos(Visuais)?\.css$/.test(f.nome)).map((f) => semComentarios(f.conteudo, true)).join('\n');
    const nomes = (valor: RegExp) => new Set([...css.matchAll(/(--[\w-]+):\s*([^;]+);/g)].filter((m) => valor.test(m[2])).map((m) => m[1]));
    const cores = nomes(/^(#|rgb|hsl|color-mix)/);
    const duracoes = [...nomes(/^[\d.]+m?s$/)];
    expect(duracoes).toContain('--tempo-do-realce');
    expect(duracoes.filter((n) => cores.has(n))).toEqual([]);
  });

  it('nenhum token definido duas vezes no mesmo bloco de tema: o de baixo apaga o de cima', () => {
    const achados = todos.flatMap((f) => acharTokensRepetidos(f.nome, f.conteudo));
    expect(achados.map((a) => `${a.arquivo}:${a.linha} ${a.trecho}`), 'dê um nome para cada valor').toEqual([]);
  });

  it('nenhuma imagem com width/height em % dentro de caixa com aspect-ratio, fora do position: absolute (#537)', () => {
    const caixas = new Set(arquivos.filter((f) => f.nome.endsWith('.css')).flatMap((f) => caixasComProporcao(f.conteudo)));
    const achados = arquivos.filter((f) => f.nome.endsWith('.css')).flatMap((f) => acharImagensEmPorcentagem(f.nome, f.conteudo, caixas));
    expect(
      achados.map((a) => `${a.arquivo}:${a.linha} ${a.trecho}`),
      'no WebKit (o Safari do iPhone), cada imagem assim trava a rolagem ao carregar: ponha position: absolute; inset: 0 na imagem (a caixa com position: relative)',
    ).toEqual([]);
  });

  it('nenhum componente novo em src/ui sem linha no catálogo (docs/componentes.md)', () => {
    const catalogo = nomesDoCatalogo(readFileSync(join(RAIZ, 'docs', 'componentes.md'), 'utf8'));
    const sem: string[] = [];
    // as montagens da Vitrine (src/ui/vitrine/) mostram as peças; não são peças do catálogo
    for (const f of arquivos.filter((a) => a.nome.endsWith('.tsx') && !a.nome.startsWith('src/ui/vitrine/'))) {
      const conhecidos = new Set(SEM_LINHA_NO_CATALOGO[f.nome]?.nomes ?? []);
      for (const n of componentesExportados(f.conteudo)) if (!catalogo.has(n) && !conhecidos.has(n)) sem.push(`${f.nome}: ${n}`);
    }
    expect(sem, 'ponha a linha no catálogo (com o link da vitrine) e a peça em src/ui/vitrine/pecasDaVitrine.tsx').toEqual([]);
  });

  it('a pasta do render se chama Output: nenhum texto de src/ui, src/modelo e servidor diz "saída da arte"', () => {
    const com = ['src/ui', 'src/modelo', 'servidor']
      .flatMap((d) => listar(join(RAIZ, d)))
      .filter((f) => /\.(css|tsx?|mjs)$/.test(f))
      // a quebra de linha (e o asterisco do comentário) no meio do nome não esconde
      .filter((f) => /sa[ií]das? da arte/i.test(readFileSync(f, 'utf8').replace(/\s*\n\s*(\*|\/\/)?\s*/g, ' ')))
      .map((f) => relative(RAIZ, f));
    expect(com, 'o nome é Output').toEqual([]);
  });

  it('as listas de exceções não guardam nome que já está no catálogo nem arquivo que sumiu', () => {
    const catalogo = nomesDoCatalogo(readFileSync(join(RAIZ, 'docs', 'componentes.md'), 'utf8'));
    const existentes = new Set(todos.map((a) => a.nome));
    const velhas = Object.entries(SEM_LINHA_NO_CATALOGO).flatMap(([arq, e]) => e.nomes.filter((n) => catalogo.has(n)).map((n) => `${arq}: ${n}`));
    expect(velhas, 'já está no catálogo: tire da lista').toEqual([]);
    for (const lista of [CORES_SOLTAS_CONHECIDAS, UNHAS_CONHECIDAS, CHECKS_VERDES_CONHECIDOS, DURACOES_SOLTAS_CONHECIDAS, RABISCOS_FORA_DO_TOPO_CONHECIDOS, SELETORES_COM_MAIS_DE_TRES_CONHECIDOS, SEM_LINHA_NO_CATALOGO]) {
      for (const [arq, e] of Object.entries(lista)) {
        expect(existentes.has(arq), `${arq} sumiu: tire a exceção`).toBe(true);
        expect(e.motivo.length, `${arq}: falta o motivo`).toBeGreaterThan(15);
      }
    }
  });
});

describe('a prova de que a checagem pega (#447)', () => {
  it('acusa a cor solta e a unha de um CSS de exemplo, e deixa passar o que usa token', () => {
    const css = `
.item { background: var(--papel); border: 1px solid var(--regua); }
.item.pronto { border-left: 3px solid var(--ultra); }
.item.alerta { box-shadow: inset 4px 0 0 var(--perigo); }
.item.lado { border-inline-start: 2px solid red; }
.item.cor { color: #ff8800; background: rgb(10 20 30 / 40%); }
/* comentário com #abc123 e border-left: 5px solid x não conta */
.item.regua { border-left: 1px solid var(--regua); box-shadow: inset 1px 0 0 var(--regua); }
.item.zero { border-left: 0; }
`;
    const unhas = acharUnhas('src/ui/exemplo.css', css);
    expect(unhas.map((a) => a.linha)).toEqual([3, 4, 5]);
    const cores = acharCoresSoltas('src/ui/exemplo.css', css);
    expect(cores.map((a) => a.trecho.slice(0, 7))).toEqual(['#ff8800', 'rgb(10 ']);
    // a mesma cor na definição de um token de estilos.css passa; fora dele, não
    expect(acharCoresSoltas('src/estilos.css', ':root {\n  --laranja: #ff6a00;\n}\n')).toEqual([]);
    expect(acharCoresSoltas('src/estilos.css', '.x { color: #ff6a00; }')).toHaveLength(1);
    expect(acharCoresSoltas('src/ui/exemplo.css', ':root { --meu: #ff6a00; }')).toHaveLength(1);
    // e a lista de exceções não esconde: um arquivo novo com 1 achado passa do teto 0
    expect(novos([...cores, ...unhas], {})).toHaveLength(1);
    expect(novos(cores, { 'src/ui/exemplo.css': { max: 2, motivo: 'exemplo da prova do teste' } })).toEqual([]);
    expect(novos([...cores, ...unhas], { 'src/ui/exemplo.css': { max: 2, motivo: 'exemplo da prova do teste' } })).toHaveLength(1);
  });

  it('acusa o token definido duas vezes no mesmo bloco de tema, e deixa passar o do outro tema', () => {
    const css = `
:root { --realce: #fde5da; /* --realce: em comentário não conta */
  --rapido: 0.15s;
  --realce: 1.6s; }
@media (prefers-color-scheme: dark) { :root:not([data-theme='light']) { --realce: #2b201b; } }
:root[data-theme='dark'] { --realce: #2b201b; }
:root { --rapido: 0.2s; }
.item { --colunas: 1fr; --colunas: 2fr; }
`;
    expect(acharTokensRepetidos('src/estilos.css', css).map((a) => [a.linha, a.trecho])).toEqual([[4, '--realce: 1.6s'], [7, '--rapido: 0.2s']]);
  });

  it('acusa a cor solta, a unha e o check verde de um TSX de exemplo', () => {
    const tsx = `
export function Exemplo() {
  return (
    <li style={{ borderLeft: '3px solid #2f6b47', color: 'rgb(0, 0, 0)' }}>
      <Icone nome="certo" tam={14} style={{ color: 'var(--ok)' }} />
      <a href="#/designer">fila</a> <svg><use href="#icone" /></svg> {/* #441 e #fff em comentário */}
      <Icone nome="certo" tam={14} />
    </li>
  );
}
`;
    expect(acharCoresSoltas('src/ui/Exemplo.tsx', tsx).map((a) => a.linha)).toEqual([4, 4]);
    expect(acharUnhas('src/ui/Exemplo.tsx', tsx).map((a) => a.linha)).toEqual([4]);
    expect(acharChecksVerdes('src/ui/Exemplo.tsx', tsx).map((a) => a.linha)).toEqual([5]);
    const cssCheck = '.lista .certo { color: var(--ok); }\n.lista .bolinha { color: var(--ok); }\n.menu-item::after { content: "✓"; color: var(--ultra); }';
    expect(acharChecksVerdes('src/ui/exemplo.css', cssCheck).map((a) => a.trecho)).toEqual(['.lista .certo']);
  });

  it('acusa a duração solta no CSS e no código, e deixa passar o token, o zero e a definição do token', () => {
    const css = `
:root { --rapido: 0.15s; }
.a { transition: opacity var(--rapido) var(--suave); }
.b { transition: opacity 0.14s var(--suave); }
.c { animation: entra 1.6s var(--suave) forwards; }
.d { transition: overflow 0s var(--dobra); animation-delay: 120ms; }
/* transition: opacity 0.3s no comentário não conta */
`;
    expect(acharDuracoesSoltas('src/ui/exemplo.css', css).map((a) => a.linha)).toEqual([4, 5, 6]);
    const tsx = `
el.animate(quadros, { duration: 300, easing: 'ease-out' });
el.animate(quadros, { duration: msDoToken('--dobra') });
const estilo = { transition: 'opacity 0.2s ease', animationDelay: '.6s' };
const parado = { transition: 'none', duration: 0 };
`;
    expect(acharDuracoesSoltas('src/ui/Exemplo.tsx', tsx).map((a) => a.linha)).toEqual([2, 4, 4]);
  });

  it('acusa as iniciais fora do TextoDaBolinha e o tamanho da bolinha escrito por fora', () => {
    const tsx = `
const iniciaisDe = (nome: string) => nome.split(' ').map((x) => x[0]).join('');
<span className="cu-bolinha">{iniciais(p.nome)}</span>;
<span className="cu-bolinha"><TextoDaBolinha texto={iniciais(p.nome)} /></span>;
<span className="presente">{x.nome.split(' ').map((n) => n[0]).join('')}</span>;
<span className="prod-conta"><span className="num algarismos">{n}</span></span>;
<span className="bolinha-inventada"><TextoDaBolinha texto="3" /></span>;
<p>{iniciaisDe(p.nome)}</p>; // iniciais(x) no comentário não conta
<span className="prod-conta">{n}</span>;
<span className={\`cu-bolinha \${cor}\`}>?</span>;
<span className={x ? 'presente' : ''}>{p.nome.slice(0, 2)}</span>;
<span className="cu-bolinha">{foto ? <img src={foto} /> : p.nome[0]}</span>;
<span className="cu-bolinha">{foto ? <img src={foto} /> : <TextoDaBolinha texto={a > b ? iniciais(x) : '?'} />}</span>;
<span className="b">{pronta && <Icone nome="x" />}{children}</span>;
`;
    expect(acharTextoForaDaBolinha('src/ui/Exemplo.tsx', tsx).map((a) => a.linha)).toEqual([3, 5, 6, 8, 9, 10, 11, 12]);
    expect(acharBolinhasSemNome('src/ui/Exemplo.tsx', tsx).map((a) => a.linha)).toEqual([7]);
    const css = `
.cu-bolinha { width: round(var(--bolinha, 24px), var(--pixel-da-tela)); font: 600 var(--letra, 10px)/1 var(--sans); }
.hoje-pessoa .cu-bolinha { --bolinha: 30px; --letra: 11px; margin: 0; }
.hoje-pessoa .cu-bolinha { width: 30px; }
.lista :is(.pauta-avatar, .x) { font-size: 9px; }
.lista .prod-conta { padding: 0 4px; }
.lt-topo .lt-n { padding: 0; min-width: 0; }
.cu-bolinha .outra, .cu-bolinhas, .cu-bolinha::after { width: 3px; }
.x .texto-da-bolinha { line-height: 1; }
.presente { height: var(--bolinha, 28px); }
.presente { block-size: 20px; }
`;
    expect(acharTamanhosDeBolinhaPorFora('src/ui/exemplo.css', css).map((a) => a.linha)).toEqual([4, 5, 6, 9, 10, 11]);
  });

  it('acusa o Rabisco fora da barra do topo, e deixa passar o do topo e o do comentário', () => {
    const tsx = `
export function Abas() {
  return <span className="rot">Pessoas <Rabisco /></span>; {/* o <Rabisco /> do comentário não conta */}
}
`;
    expect(acharRabiscosForaDoTopo('src/ui/Exemplo.tsx', tsx).map((a) => a.linha)).toEqual([3]);
    // #635: o risco desenhado direto no SVG (classe em texto ou em template) e o `Riscado` de enfeite também contam
    const svg = `<svg className="risco" viewBox="0 0 100 14" />\n<svg ref={x} className="risco-titulo" />\n<svg className="camada-riscos" />\n<svg className={\`sug-traco sub\${reto}\`} />\n<Riscado className="outra">o PDF</Riscado>\n<svg className="tracos" />`;
    expect(acharRabiscosForaDoTopo('src/ui/Exemplo.tsx', svg).map((a) => a.linha)).toEqual([1, 2, 4, 5]);
    // #638: o `ref` com seta antes do className e o className entre chaves com aspas também contam
    const outros = `<svg ref={(e) => guardar(e)} className="risco" />\n<svg className={"risco"} />\n<svg className={'rabisco-sob'} />\n<svg ref={(e) => guardar(e)} className="tracos" />`;
    expect(acharRabiscosForaDoTopo('src/ui/Exemplo.tsx', outros).map((a) => a.linha)).toEqual([1, 2, 3]);
    // o do texto riscado (Riscado.tsx) passa
    expect(acharRabiscosForaDoTopo('src/ui/Exemplo.tsx', "import { Riscado } from './Riscado';\n<Riscado className=\"apagado\">antes</Riscado>")).toEqual([]);
    expect(acharRabiscosForaDoTopo('src/ui/SeletorDeArea.tsx', tsx)).toEqual([]);
    expect(acharRabiscosForaDoTopo('src/ui/Exemplo.tsx', '<RabiscoGrande />')).toEqual([]);
  });

  it('acusa o SeletorComIcones com mais de 3 opções que dá para contar, e deixa passar o de 3 e o que vem de fora', () => {
    const tsx = `
const TRES = [
  { id: 'a', nome: 'A, primeira', icone: <Icone nome="lista" tam={14} /> },
  { id: 'b', nome: 'B', icone: <Icone nome="quadro" tam={14} /> },
  { id: 'c', nome: 'C', icone: <Icone nome="semana" tam={14} /> },
];
const QUATRO: readonly OpcaoDoSeletor<X>[] = [...TRES.slice(0, 1), { id: 'd' }, { id: 'e' }, { id: 'f' }];
const CINCO = ['a', 'b', 'c', 'd', 'e',].map((id) => ({ id, nome: id }));
export function Exemplo() {
  return (
    <>
      <SeletorComIcones rotulo="Tres" opcoes={TRES} escolhida="a" escolher={f} />
      <SeletorComIcones rotulo="Quatro" opcoes={QUATRO} escolhida="a" escolher={f} />
      <SeletorComIcones rotulo="Cinco" opcoes={CINCO} escolhida="a" escolher={f} />
      <SeletorComIcones rotulo="Solta" opcoes={[{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }]} escolhida="a" escolher={f} />
      <SeletorComIcones rotulo="De fora" opcoes={OPCOES_DE_FORA} escolhida="a" escolher={f} />
      <SeletorComIcones rotulo="Filtrada" opcoes={CINCO.filter((o) => o.id !== 'a')} escolhida="a" escolher={f} />
    </>
  );
}
`;
    expect(acharSeletoresComMaisDeTres('src/ui/Exemplo.tsx', tsx).map((a) => `${a.linha} ${a.trecho.split(':')[0]}`)).toEqual(['13 4 opções', '14 5 opções', '15 4 opções']);
  });

  it('acusa o componente exportado que o catálogo não cita', () => {
    const catalogo = nomesDoCatalogo('| `BolinhaDeEstado` | `pecas.tsx` | x | y |\n| `.botao` | `estilos.css` | x | y |');
    const fonte = 'export function BolinhaDeEstado() {}\nexport const PecaNova = () => <i />;\nexport function PecaNovaDois() {}\nexport function usaAlgo() {}';
    const exportados = componentesExportados(fonte);
    expect(exportados).toEqual(['BolinhaDeEstado', 'PecaNovaDois', 'PecaNova']);
    expect(exportados.filter((n) => !catalogo.has(n)).sort()).toEqual(['PecaNova', 'PecaNovaDois']);
    expect(catalogo.has('botao')).toBe(true);
  });

  it('acusa a imagem em % dentro da caixa com aspect-ratio, e deixa passar a absoluta e a da caixa em px (#537)', () => {
    const css = `
.capa { position: relative; aspect-ratio: 2 / 3; }
.grade[data-x='1'] .quadro, .outra { aspect-ratio: 1 / 1; }
.icone { width: 32px; height: 32px; }
.capa img { display: block; width: 100%; height: 100%; object-fit: cover; }
.lista .quadro > img.carregou { width: 100%; height: 100%; }
.capa img.solta { position: absolute; inset: 0; width: 100%; height: 100%; }
.icone img { width: 100%; height: 100%; }
.capa img.so-largura { width: 100%; }
.sem-proporcao { aspect-ratio: auto; }
.sem-proporcao img { width: 100%; height: 100%; }
`;
    const caixas = new Set(caixasComProporcao(css));
    expect([...caixas].sort()).toEqual(['capa', 'outra', 'quadro']);
    expect(acharImagensEmPorcentagem('src/ui/exemplo.css', css, caixas).map((a) => a.linha)).toEqual([5, 6]);
    // a caixa pode estar em outro arquivo
    expect(acharImagensEmPorcentagem('src/ui/outro.css', '.capa img { width: 100%; height: 100%; }', caixas)).toHaveLength(1);
  });

  it('o leitor tira os comentários sem mexer nas linhas nem nos textos', () => {
    expect(semComentarios('a /* x\ny */ b // c\nd "http://x" e', false)).toBe('a     \n     b     \nd "http://x" e');
  });
});
