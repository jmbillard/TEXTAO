// @vitest-environment node
/* O contraste do texto de apoio (#266): o --tinta3 (as datas, as contagens, os estados) e a tinta do laranja
   (--ultra-tinta, o "hoje" e o "você" à mão) passam de 4,5:1 sobre os fundos do app, no claro e no escuro. A conta é a
   da WCAG; os valores vêm dos tokens de estilos.css e, nos temas visuais (#265), de estilosVisuais.css: as 10
   combinações (os 5 temas no claro e no escuro) caem aqui se ficarem abaixo. */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ler = (arquivo: string) => readFileSync(join(__dirname, '..', 'src', arquivo), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const css = ler('estilos.css');
const temas = ler('estilosVisuais.css');

/** Os tokens de um bloco (o :root do claro, o do escuro escolhido no perfil). */
function tokens(seletor: RegExp, de = css): Record<string, string> {
  const bloco = seletor.exec(de)?.[1] ?? '';
  return Object.fromEntries([...bloco.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})\s*;/gi)].map((m) => [m[1], m[2].toLowerCase()]));
}
const CLARO = tokens(/^:root \{([\s\S]*?)\n\}/m);
const ESCURO = tokens(/^:root\[data-theme='dark'\] \{([\s\S]*?)\n\}/m);

function luz(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const contraste = (a: string, b: string) => {
  const [x, y] = [luz(a), luz(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

describe('o contraste do texto de apoio (#266)', () => {
  for (const [nome, t] of [['claro', CLARO], ['escuro', ESCURO]] as const) {
    it(`no ${nome}, o --tinta3 e o --ultra-tinta passam de 4,5:1 sobre a mesa, o papel, o cartão, o neutro, o laranja suave e o realce`, () => {
      for (const texto of ['tinta3', 'ultra-tinta'])
        for (const fundo of ['mesa', 'papel', 'cartao', 'neutro', 'ultra-suave', 'realce']) {
          expect(t[texto], `--${texto}`).toBeTruthy();
          expect(contraste(t[texto], t[fundo]), `--${texto} sobre --${fundo}`).toBeGreaterThanOrEqual(4.5);
        }
    });
  }

  it('o escuro que segue o sistema tem o mesmo --tinta3 do escolhido no perfil', () => {
    const sistema = /prefers-color-scheme: dark\)\s*\{\s*:root:not\(\[data-theme='light'\]\) \{([\s\S]*?)\n {2}\}/.exec(css)?.[1] ?? '';
    expect(/--tinta3:\s*(#\w+)/.exec(sistema)?.[1]).toBe(ESCURO.tinta3);
  });
});

describe('o contraste nos temas visuais (#265)', () => {
  const ESTILOS = ['gradientes', 'careta', 'retro', 'cyber'];
  // o Clássico é o :root de sempre; os outros, os tokens do tema por cima dele
  const combinacoes: [string, Record<string, string>][] = [['classico claro', CLARO], ['classico escuro', ESCURO]];
  for (const e of ESTILOS) {
    combinacoes.push([`${e} claro`, { ...CLARO, ...tokens(new RegExp(`^:root\\[data-estilo='${e}'\\] \\{([\\s\\S]*?)\\n\\}`, 'm'), temas) }]);
    combinacoes.push([`${e} escuro`, { ...ESCURO, ...tokens(new RegExp(`^:root\\[data-estilo='${e}'\\]\\[data-theme='dark'\\] \\{([\\s\\S]*?)\\n\\}`, 'm'), temas) }]);
  }

  it('são as 10 combinações, cada tema com o claro e o escuro', () => {
    expect(combinacoes).toHaveLength(10);
    for (const e of ESTILOS) {
      expect(temas, e).toMatch(new RegExp(`:root\\[data-estilo='${e}'\\] \\{`));
      expect(temas, e).toMatch(new RegExp(`:root\\[data-estilo='${e}'\\]\\[data-theme='dark'\\] \\{`));
    }
  });

  for (const [nome, t] of combinacoes)
    it(`${nome}: o texto (--tinta, --tinta2, --tinta3 e --ultra-tinta) passa de 4,5:1 sobre a mesa, o papel, o cartão, o neutro, o tingido e o realce`, () => {
      for (const texto of ['tinta', 'tinta2', 'tinta3', 'ultra-tinta'])
        for (const fundo of ['mesa', 'papel', 'cartao', 'neutro', 'ultra-suave', 'realce']) {
          expect(t[texto], `--${texto}`).toMatch(/^#/);
          expect(contraste(t[texto], t[fundo]), `--${texto} sobre --${fundo}`).toBeGreaterThanOrEqual(4.5);
        }
    });

  // o --titulo-de-secao é o --ultra-tinta no claro e o --ultra no escuro; a coluna de hoje tinge a mesa com 5% de --ultra
  const regraDe = (seletor: string) => css.slice(css.indexOf(`${seletor} {`)).split('}')[0];
  for (const [nome, t] of combinacoes)
    it(`${nome}: o "ALTA" do rodapé da revisão e o "seg" e o "hoje" da coluna de hoje passam de 4,5:1`, () => {
      for (const seletor of ['.estatisticas .cx-card.n2 b, .estatisticas .cx-card.n3 b', '.coluna.hoje :is(.dia-rel, .dia-sem)']) expect(regraDe(seletor)).toContain('color: var(--titulo-de-secao)');
      const letra = nome.endsWith('claro') ? t['ultra-tinta'] : t.ultra;
      const canais = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
      const hoje = `#${canais(t.mesa).map((v, i) => Math.round(v * 0.95 + canais(t.ultra)[i] * 0.05).toString(16).padStart(2, '0')).join('')}`;
      for (const fundo of [t.mesa, hoje]) expect(contraste(letra, fundo), `sobre ${fundo}`).toBeGreaterThanOrEqual(4.5);
    });

  it('o escuro de cada tema que segue o sistema é o mesmo do escolhido no perfil', () => {
    for (const e of ESTILOS) {
      const sistema = tokens(new RegExp(`:root\\[data-estilo='${e}'\\]:not\\(\\[data-theme='light'\\]\\) \\{([\\s\\S]*?)\\n {2}\\}`), temas);
      const perfil = tokens(new RegExp(`^:root\\[data-estilo='${e}'\\]\\[data-theme='dark'\\] \\{([\\s\\S]*?)\\n\\}`, 'm'), temas);
      expect(Object.keys(perfil).length, e).toBeGreaterThan(10);
      expect(sistema, e).toEqual(perfil);
    }
  });

  it('o Clássico não muda: nenhuma regra dos temas vale sem o data-estilo na raiz', () => {
    const seletores = [...temas.replace(/@media[^{]*\{/g, '').matchAll(/([^{}]+)\{[^{}]*\}/g)].map((m) => m[1].trim()).filter((sel) => sel && !sel.startsWith('@') && !/^(from|to|\d+%)/.test(sel));
    // as partes da lista de seletores, separadas pelas vírgulas de fora dos parênteses
    const partes = (sel: string) => {
      const fora: string[] = [];
      let fundo = 0;
      let atual = '';
      for (const c of sel) {
        if (c === ',' && !fundo) {
          fora.push(atual);
          atual = '';
          continue;
        }
        if (c === '(') fundo++;
        if (c === ')') fundo--;
        atual += c;
      }
      return [...fora, atual];
    };
    const soltos = seletores.filter((sel) => partes(sel).some((parte) => !/data-estilo|^\.(escolha-tema|lq-icone|etiqueta-prioridade)\b/.test(parte.trim())));
    expect(soltos).toEqual([]);
  });
});

/* A revisão do roteiro (#331): o "LOC:" do texto (a `.marca-ed`, no --edicao) e os "???" que faltam na claquete (o
   --claquete-falta) saem dos tokens e passam de 4,5:1 nos 5 temas, no claro e no escuro. A claquete é um objeto: preta
   no Clássico, no Retrô e no Cyber, no gradiente no Gradientes e o cartão neutro no Careta. */
describe('o LOC: e os ??? da revisão (#331)', () => {
  const ESTILOS = ['gradientes', 'careta', 'retro', 'cyber'];
  const doTema = (e: string, escuro: boolean) => tokens(new RegExp(`^:root\\[data-estilo='${e}'\\]${escuro ? "\\[data-theme='dark'\\]" : ''} \\{([\\s\\S]*?)\\n\\}`, 'm'), temas);
  /** o gradiente da claquete do tema (as cores de ponta a ponta) */
  const gradiente = (e: string, escuro: boolean) => {
    const bloco = new RegExp(`^:root\\[data-estilo='${e}'\\]${escuro ? "\\[data-theme='dark'\\]" : ''} \\{([\\s\\S]*?)\\n\\}`, 'm').exec(temas)?.[1] ?? '';
    return [.../--grad-claquete:[^;]*/.exec(bloco)?.[0].matchAll(/#[0-9a-f]{6}/gi) ?? []].map((m) => m[0].toLowerCase());
  };
  const combinacoes: { nome: string; t: Record<string, string>; claquete: string[] }[] = [
    { nome: 'classico claro', t: CLARO, claquete: ['#171614'] },
    { nome: 'classico escuro', t: ESCURO, claquete: ['#171614'] },
  ];
  for (const e of ESTILOS)
    for (const escuro of [false, true]) {
      const t = { ...(escuro ? ESCURO : CLARO), ...doTema(e, escuro) };
      const claquete = e === 'careta' ? [t.cartao] : e === 'gradientes' ? gradiente(e, escuro) : ['#171614'];
      combinacoes.push({ nome: `${e} ${escuro ? 'escuro' : 'claro'}`, t, claquete });
    }

  it('o LOC: (a marca do texto) e os ??? da claquete são tokens, sem o amarelo à mão', () => {
    expect(css).toMatch(/\.texto \.marca-ed \{[^}]*color: var\(--edicao\)/);
    // o amarelo só fica na ripa (a faixa de cores da claquete), nunca na cor de um texto
    const textos = [...(css + temas).matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => /(^|[^-])color:\s*#f5d400/i.test(m[2])).map((m) => m[1].trim());
    expect(textos).toEqual([]);
  });

  for (const { nome, t, claquete } of combinacoes)
    it(`${nome}: o LOC: passa de 4,5:1 sobre o papel e os ??? sobre a claquete`, () => {
      expect(t.edicao, '--edicao').toMatch(/^#/);
      expect(contraste(t.edicao, t.papel), '--edicao sobre --papel').toBeGreaterThanOrEqual(4.5);
      expect(t['claquete-falta'], '--claquete-falta').toMatch(/^#/);
      expect(claquete.length, 'o fundo da claquete').toBeGreaterThan(0);
      for (const fundo of claquete) expect(contraste(t['claquete-falta'], fundo), `--claquete-falta sobre ${fundo}`).toBeGreaterThanOrEqual(4.5);
    });

  it('o escuro que segue o sistema tem o mesmo --claquete-falta do escolhido no perfil', () => {
    const sistema = /prefers-color-scheme: dark\)\s*\{\s*:root:not\(\[data-theme='light'\]\) \{([\s\S]*?)\n {2}\}/.exec(css)?.[1] ?? '';
    expect(/--claquete-falta:\s*(#\w+)/.exec(sistema)?.[1]).toBe(ESCURO['claquete-falta']);
  });
});

/* A linha da ATRAÇÃO na claquete da revisão (#335): no Careta a claquete é o cartão neutro, e o nome da atração (a
   `EscolhaDeNome`), as praças, o "cadastrar" e o "qual é?" da key em duas atrações saem dos tokens, com 4,5:1 sobre o
   cartão, no claro e no escuro (antes, o claro de cima da claquete preta: quase invisível no Careta claro). */
describe('a linha da atração da claquete no Careta (#335)', () => {
  const careta = (escuro: boolean) => ({ ...(escuro ? ESCURO : CLARO), ...tokens(new RegExp(`^:root\\[data-estilo='careta'\\]${escuro ? "\\[data-theme='dark'\\]" : ''} \\{([\\s\\S]*?)\\n\\}`, 'm'), temas) });
  /** A regra do Careta para a peça (o seletor exato) e o token de uma propriedade dela. */
  const tokenDa = (peca: string, prop: 'color' | 'background' | '--praca-tinta') => {
    const regra = [...temas.matchAll(/([^{}]+)\{([^{}]*)\}/g)].find((m) => m[1].trim() === `:root[data-estilo='careta'] ${peca}`);
    expect(regra, `a regra do Careta para ${peca}`).toBeTruthy();
    const valor = new RegExp(`(?:^|;)\\s*${prop}:\\s*var\\(--([\\w-]+)\\)`).exec(regra![2])?.[1];
    expect(valor, `${prop} de ${peca} num token`).toBeTruthy();
    return valor!;
  };
  // o texto de cada peça, sobre o cartão da claquete (a praça escolhida: o texto sobre o fundo dela)
  const pecas: [string, string][] = [
    ['.claquete .escolha-nome-valor', 'cartao'],
    // a praça no seletor compacto (#343), sem fundo próprio, e o redator na claquete (#343)
    // (#435: a tinta da praça é a `--praca-tinta` do `SeletorDePraca`, que a claquete do Careta troca)
    ['.claquete .praca-c', 'cartao'],
    ['.claquete .ir-redator :is(.cu-pessoa, .escolha-nome-valor)', 'cartao'],
    ['.claquete .cadastrar-c', 'cartao'],
    ['.claquete .qual-atracao-c small', 'cartao'],
  ];
  for (const escuro of [false, true])
    it(`careta ${escuro ? 'escuro' : 'claro'}: o nome da atração e as praças passam de 4,5:1 sobre a claquete`, () => {
      const t = careta(escuro);
      for (const [peca, fundo] of pecas) {
        const cor = tokenDa(peca, peca === '.claquete .praca-c' ? '--praca-tinta' : 'color');
        expect(contraste(t[cor], t[fundo]), `${peca} (--${cor}) sobre --${fundo}`).toBeGreaterThanOrEqual(4.5);
      }
    });
});

/* #625 (auditoria de UI): o nome do tipo na margem da folha, a aba escolhida (a AbaDaLista) e a pílula "Visível para a
   equipe" passam de 4,5:1 nas 10 combinações. A cor de cada um é lida da regra no CSS. */
describe('o contraste dos tipos na margem, da aba escolhida e da visibilidade (#625)', () => {
  const escrita = ler('ui/escrita.css');
  const ESTILOS = ['gradientes', 'careta', 'retro', 'cyber'];
  const combinacoes: { nome: string; escuro: boolean; t: Record<string, string> }[] = [
    { nome: 'classico claro', escuro: false, t: CLARO },
    { nome: 'classico escuro', escuro: true, t: ESCURO },
  ];
  for (const e of ESTILOS)
    for (const escuro of [false, true])
      combinacoes.push({ nome: `${e} ${escuro ? 'escuro' : 'claro'}`, escuro, t: { ...(escuro ? ESCURO : CLARO), ...tokens(new RegExp(`^:root\\[data-estilo='${e}'\\]${escuro ? "\\[data-theme='dark'\\]" : ''} \\{([\\s\\S]*?)\\n\\}`, 'm'), temas) } });

  /** A regra do seletor exato, no começo da linha. */
  const regra = (de: string, seletor: string) => {
    const achada = [...de.matchAll(/([^{}]+)\{([^{}]*)\}/g)].find((m) => m[1].trim() === seletor);
    expect(achada, `a regra ${seletor}`).toBeTruthy();
    return achada![2];
  };
  const tokenDa = (de: string, seletor: string) => /(?:^|;)\s*color:\s*var\(--([\w-]+)\)/.exec(regra(de, seletor))![1];
  /** O --titulo-de-secao é um apelido: a tinta do laranja no claro, o laranja no escuro. */
  const cor = (t: Record<string, string>, escuro: boolean, nome: string) => t[nome === 'titulo-de-secao' ? (escuro ? 'ultra' : 'ultra-tinta') : nome];
  const mistura = (cima: string, baixo: string, a: number) =>
    `#${[1, 3, 5].map((i) => Math.round(parseInt(cima.slice(i, i + 2), 16) * a + parseInt(baixo.slice(i, i + 2), 16) * (1 - a)).toString(16).padStart(2, '0')).join('')}`;

  it('o --titulo-de-secao é a tinta do laranja no claro e o laranja no escuro', () => {
    expect(/^:root \{[\s\S]*?--titulo-de-secao:\s*var\(--ultra-tinta\)/m.test(css)).toBe(true);
    expect(/^:root\[data-theme='dark'\] \{[\s\S]*?--titulo-de-secao:\s*var\(--ultra\)/m.test(css)).toBe(true);
    expect(temas).not.toContain('--titulo-de-secao:');
  });

  // cada tipo: o token do `--c` dele (o da arte é trocado na margem)
  const tipos = [...escrita.matchAll(/:where\([^)]*\) (?::is\(([^)]*)\)|(\[data-tipo[^\]]*\])) \{ --c: var\(--([\w-]+)\); \}/g)].flatMap((m) =>
    [...(m[1] ?? m[2]).matchAll(/\[data-tipo(?:='(\w+)')?\]/g)].map((x) => [x[1] ?? 'texto', m[3]] as const),
  );

  it('o nome do tipo na margem não é apagado por opacidade', () => {
    for (const m of escrita.matchAll(/([^{}]*\.tipo-na-margem(?![-\w])[^{}]*)\{([^{}]*)\}/g))
      for (const [, valor] of m[2].matchAll(/(?:^|;)\s*opacity:\s*([\d.]+)/g)) expect([0, 1], m[1].trim()).toContain(Number(valor));
    expect(tipos.map(([tipo]) => tipo)).toContain('arte');
    expect(tipos.length).toBeGreaterThanOrEqual(10);
  });

  for (const { nome, escuro, t } of combinacoes) {
    it(`${nome}: o nome de cada tipo passa de 4,5:1 sobre o papel, também no fundo do cursor`, () => {
      const daArte = tokenDa(escrita, ".tipo-na-margem[data-tipo='arte']");
      const fundoDoCursor = Number(/var\(--c\) (\d+)%/.exec(regra(escrita, '.tipo-na-margem.no-cursor:not(:disabled)'))![1]) / 100;
      for (const [tipo, doTipo] of tipos) {
        const texto = cor(t, escuro, tipo === 'arte' ? daArte : doTipo);
        expect(contraste(texto, t.papel), `${tipo} sobre --papel`).toBeGreaterThanOrEqual(4.5);
        expect(contraste(texto, mistura(cor(t, escuro, doTipo), t.papel, fundoDoCursor)), `${tipo} sobre o fundo do cursor`).toBeGreaterThanOrEqual(4.5);
      }
    });

    it(`${nome}: a aba escolhida passa de 4,5:1 sobre a mesa, o papel e o cartão, e a visibilidade sobre o laranja suave`, () => {
      const aba = cor(t, escuro, tokenDa(css, ".abas-cad button[aria-selected='true']"));
      for (const fundo of ['mesa', 'papel', 'cartao']) expect(contraste(aba, t[fundo]), `a aba sobre --${fundo}`).toBeGreaterThanOrEqual(4.5);
      const pilula = cor(t, escuro, tokenDa(escrita, '.escrita-visivel.publico'));
      expect(contraste(pilula, t['ultra-suave'])).toBeGreaterThanOrEqual(4.5);
    });
  }

  // o celular: os tipos na barra do polegar, sobre a mesa e sobre o fundo do aceso
  it('o nome do tipo na barra do polegar passa de 4,5:1 nas 10 combinações, aceso ou não', () => {
    const doTipo = (fonte: string, seletor: string) => Number(/color:\s*color-mix\(in srgb, var\(--c\) (\d+)%, var\(--tinta\)\)/.exec(regra(fonte, seletor))![1]) / 100;
    const geral = doTipo(escrita, '.polegar-tipo');
    const noRetro = doTipo(temas, ":root[data-estilo='retro'] .polegar-tipo");
    const aceso = Number(/var\(--c\) (\d+)%/.exec(regra(escrita, ".polegar-tipo[aria-pressed='true']"))![1]) / 100;
    expect(regra(escrita, ".polegar-tipo[data-tipo='arte']")).toContain('--c: var(--titulo-de-secao)');
    expect(regra(escrita, '.polegar-tipo')).not.toMatch(/(^|;)\s*opacity:/);
    for (const { nome, escuro, t } of combinacoes)
      for (const [tipo, token] of tipos) {
        const c = cor(t, escuro, tipo === 'arte' ? 'titulo-de-secao' : token);
        const texto = mistura(c, t.tinta, nome.startsWith('retro') ? noRetro : geral);
        expect(contraste(texto, t.mesa), `${nome}: ${tipo} sobre --mesa`).toBeGreaterThanOrEqual(4.5);
        expect(contraste(texto, mistura(c, t.mesa, aceso)), `${nome}: ${tipo} aceso`).toBeGreaterThanOrEqual(4.5);
      }
  });
});

/** A mistura do `color-mix(in srgb, a p%, b)`. */
const mistura = (a: string, b: string, p: number) =>
  '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * p + parseInt(b.slice(i, i + 2), 16) * (1 - p)).toString(16).padStart(2, '0')).join('');

describe('o contraste da cor do estado escrito (o ciclo do roteiro e a etapa da arte)', () => {
  /** o seletor do estado → o token da cor, como as regras de estilos.css e areas.css dizem */
  const areas = ler('ui/areas.css') + css;
  const corDoEstado = (estado: string) => [...areas.matchAll(new RegExp(`\\.estado-nome(?::is\\([^)]*\\.e-${estado}\\b[^)]*\\)|\\.e-${estado}\\b)[^{}]*\\{[^}]*?color: var\\(--([\\w-]+)\\)`, 'g'))].at(-1)?.[1] ?? '';
  const apelidos = (bloco: string) => Object.fromEntries([...bloco.matchAll(/--([\w-]+):\s*var\(--([\w-]+)\)\s*;/g)].map((m) => [m[1], m[2]]));
  const DO_CLASSICO = apelidos(/^:root \{([\s\S]*?)\n\}/m.exec(css)![1]);

  it('cada estado passa de 4,5:1 no cartão, no item sob o mouse e no item seu, nas 10 combinações', () => {
    const combinacoes: [string, Record<string, string>, Record<string, string>][] = [['classico claro', CLARO, DO_CLASSICO], ['classico escuro', ESCURO, DO_CLASSICO]];
    for (const e of ['gradientes', 'careta', 'retro', 'cyber']) {
      const claro = new RegExp(`^:root\\[data-estilo='${e}'\\] \\{([\\s\\S]*?)\\n\\}`, 'm');
      const escuro = new RegExp(`^:root\\[data-estilo='${e}'\\]\\[data-theme='dark'\\] \\{([\\s\\S]*?)\\n\\}`, 'm');
      const nomes = { ...DO_CLASSICO, ...apelidos(claro.exec(temas)![1]) };
      combinacoes.push([`${e} claro`, { ...CLARO, ...tokens(claro, temas) }, nomes]);
      combinacoes.push([`${e} escuro`, { ...ESCURO, ...tokens(escuro, temas) }, nomes]);
    }
    for (const estado of ['revisao', 'produzindo', 'entregue', 'exibido', 'aprovacao', 'corrigir', 'aprovado', 'escrevendo']) {
      const token = corDoEstado(estado);
      expect(token, estado).not.toBe('');
      for (const [nome, t, nomes] of combinacoes) {
        const cor = t[nomes[token] ?? token] ?? t[token];
        for (const [onde, fundo] of [['cartão', t.cartao], ['mouse', mistura(t.neutro, t.cartao, 0.55)], ['seu', mistura(t['ultra-suave'], t.cartao, 0.65)]])
          expect(contraste(cor, fundo), `${estado} (--${token}) no ${nome}, ${onde}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
});
