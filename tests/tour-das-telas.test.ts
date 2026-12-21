/* O tour de cada tela (#434): o catálogo dos passos, quem recebe qual, os que cabem na tela e quando ele começa
   sozinho. O desenho (o balão, o laço e a seta) é o do tour da revisão; aqui fica o que não tem tela. */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { anterior, proximo, type Tour } from '../src/tour/passos';
import { MAXIMO_DE_PASSOS, TELAS_DO_TOUR, TOURS_DAS_TELAS, comecaSozinho, passosDaTela, passosNaTela, telaDoTourDe, tourQueReabre, type TelaDoTour } from '../src/tour/telas';
import { PAPEIS_INICIAIS, permissoesDoPapel, type Permissao } from '../src/modelo/papeis';

/** O que a pessoa de um papel de fábrica pode (as 13 da demonstração têm estes papéis). */
const podeNoPapel = (papel: string) => {
  const permissoes = permissoesDoPapel(papel, PAPEIS_INICIAIS);
  return (p: Permissao) => permissoes.includes(p);
};
const idsDe = (tela: TelaDoTour, papel: string, demo = true) => passosDaTela(tela, { pode: podeNoPapel(papel), demo }).map((p) => p.id);

describe('o catálogo dos tours das telas', () => {
  it('cobre as telas da demonstração', () => {
    expect([...TELAS_DO_TOUR].sort()).toEqual(['card', 'configuracao', 'escrita', 'fila', 'filmes', 'hoje', 'montar', 'pauta', 'producoes', 'revisao', 'roteiros']);
  });

  it('cada tela tem pelo menos 3 passos, com ids únicos, a anotação, a frase curta e a âncora', () => {
    for (const tela of TELAS_DO_TOUR) {
      const passos = TOURS_DAS_TELAS[tela].passos;
      expect(passos.length, tela).toBeGreaterThanOrEqual(3);
      expect(new Set(passos.map((p) => p.id)).size, tela).toBe(passos.length);
      for (const p of passos) {
        expect(p.etapa.trim(), `${tela}/${p.id}`).not.toBe('');
        expect(p.texto.length, `${tela}/${p.id}: ${p.texto}`).toBeLessThanOrEqual(120);
        expect(p.texto, `${tela}/${p.id}`).toMatch(/[.?]$/);
        expect(p.ancora.trim(), `${tela}/${p.id}`).not.toBe('');
      }
    }
  });

  it('nenhum texto fala de conector nem usa as palavras que o glossário evita', () => {
    const textos = TELAS_DO_TOUR.flatMap((t) => TOURS_DAS_TELAS[t].passos.map((p) => `${p.etapa} ${p.texto}`)).join('\n');
    expect(textos).not.toMatch(/trello|teable|n8n|tutorial|onboarding|\bdemo\b/i);
  });

  it('a âncora de cada passo existe no código: a classe e o valor do atributo aparecem em src/', () => {
    const arquivos = (pasta: string): string[] => readdirSync(pasta, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (e.name === 'tour' ? [] : arquivos(join(pasta, e.name))) : /\.(tsx?|css)$/.test(e.name) ? [join(pasta, e.name)] : []));
    const fonte = arquivos(join(__dirname, '..', 'src')).map((a) => readFileSync(a, 'utf8')).join('\n');
    const faltam: string[] = [];
    for (const tela of TELAS_DO_TOUR)
      for (const p of TOURS_DAS_TELAS[tela].passos) {
        const classes = [...p.ancora.matchAll(/\.([a-zA-Z][\w-]*)/g)].map((m) => m[1]);
        const valores = [...p.ancora.matchAll(/\[[\w-]+[~^$*]?="([^"]+)"\]/g)].map((m) => m[1]);
        const atributos = [...p.ancora.matchAll(/\[([\w-]+)/g)].map((m) => m[1]);
        expect(classes.length + atributos.length, `${tela}/${p.id}: a âncora aponta por classe ou atributo`).toBeGreaterThan(0);
        for (const c of classes) if (!new RegExp(`(^|[^\\w-])${c}($|[^\\w-])`).test(fonte)) faltam.push(`${tela}/${p.id}: .${c}`);
        for (const v of valores) if (!new RegExp(`['"\`]${v}['"\`]`).test(fonte)) faltam.push(`${tela}/${p.id}: "${v}"`);
        for (const a of atributos) if (!fonte.includes(a)) faltam.push(`${tela}/${p.id}: [${a}]`);
      }
    expect(faltam).toEqual([]);
  });

  it('#590: o tour da folha devolve o cursor ao texto quando sai; as outras telas não mexem no foco', () => {
    expect(TOURS_DAS_TELAS.escrita.focoAoSair).toBe('.texto-escrita[contenteditable="true"]');
    expect(TELAS_DO_TOUR.filter((t) => TOURS_DAS_TELAS[t].focoAoSair)).toEqual(['escrita']);
  });
});

describe('o tour segue o papel', () => {
  it('na folha de escrita, a coordenadora recebe o passo de aprovar e o designer não', () => {
    // a Helena Sarmento (Coordenador de promo) e o Téo Arantes (Designer), da demonstração
    expect(idsDe('escrita', 'coordenador-de-promo')).toContain('aprovar');
    expect(idsDe('escrita', 'designer')).not.toContain('aprovar');
    expect(idsDe('escrita', 'redator')).not.toContain('aprovar');
  });

  it('no Hoje, só quem aprova recebe o "Para aprovar"', () => {
    expect(idsDe('hoje', 'coordenador-de-promo')).toContain('aprovar');
    expect(idsDe('hoje', 'designer')).not.toContain('aprovar');
  });

  it('na Pauta, só quem monta a pauta recebe o arrastar e o Montar', () => {
    expect(idsDe('pauta', 'produtor-edicao')).toEqual(expect.arrayContaining(['escalar', 'montar']));
    expect(idsDe('pauta', 'editor')).not.toContain('escalar');
    expect(idsDe('pauta', 'editor')).not.toContain('montar');
  });

  it('nas Produções, só quem pega card recebe o passo de pegar', () => {
    expect(idsDe('producoes', 'designer')).toContain('pegar');
    expect(idsDe('producoes', 'editor')).not.toContain('pegar');
  });

  // #616: no celular, a folha não tem o clique direito nem o tipo na margem: o último passo fala do toque e o mandar
  // entra, ancorado no Mandar da barra do polegar
  it('#616: no celular, a folha tem o mandar na barra do polegar e o passo do comentário fala do toque', () => {
    const passos = passosDaTela('escrita', { pode: podeNoPapel('editor'), demo: true, celular: true });
    const naCelula = new Set(['folha', 'texto', 'artes', 'mandar', 'comentar']);
    expect(passosNaTela(passos, (p) => naCelula.has(p.id)).map((p) => p.id)).toEqual(['folha', 'texto', 'artes', 'mandar', 'comentar']);
    const mandar = passos.find((p) => p.id === 'mandar')!;
    expect(mandar.ancora).toContain('.barra-do-polegar .polegar-mandar');
    const comentar = passos.find((p) => p.id === 'comentar')!.texto;
    expect(comentar).toMatch(/toque no balão da barra de baixo/);
    expect(comentar).toMatch(/comentário/);
    expect(comentar).not.toMatch(/recado|clique direito/);
    expect(comentar.length).toBeLessThanOrEqual(120);
  });

  it('#616: no computador, o passo do comentário usa "comentário" e segue com o clique direito', () => {
    const texto = passosDaTela('escrita', { pode: podeNoPapel('editor'), demo: true, celular: false }).find((p) => p.id === 'comentar')!.texto;
    expect(texto).toMatch(/clique direito/);
    expect(texto).toMatch(/comentário/);
    expect(texto).not.toMatch(/recado/);
  });

  // #591: os passos seguem o que a pessoa pode fazer na tela
  it('na folha, quem veio aprovar começa pelo Aprovar e não recebe o escrever', () => {
    const passos = passosDaTela('escrita', { pode: podeNoPapel('coordenador-de-promo'), demo: true });
    expect(passos[0].id).toBe('aprovar');
    // com o roteiro esperando a aprovação dela (o Aprovar na tela), o escrever, o tipo e o mandar saem
    expect(passosNaTela(passos, () => true).map((p) => p.id)).toEqual(['aprovar', 'folha', 'artes', 'comentar']);
    // no roteiro dela, sem nada para aprovar, a folha é de escrever
    expect(passosNaTela(passos, (p) => p.id !== 'aprovar').map((p) => p.id)).toEqual(['folha', 'texto', 'tipo', 'artes', 'mandar', 'comentar']);
  });

  it('no Hoje, quem monta a pauta recebe o Montar e a edição de hoje, e não a Minha pauta', () => {
    const paula = idsDe('hoje', 'produtor-edicao');
    expect(paula.slice(0, 3)).toEqual(['dia', 'montar', 'edicao']);
    expect(paula).not.toContain('pauta');
    expect(idsDe('hoje', 'editor')).toContain('pauta');
    expect(idsDe('hoje', 'editor')).not.toContain('montar');
  });

  it('na Pauta, quem não monta lê que a pauta é para ver e que quem escala é o Produtor da edição', () => {
    expect(idsDe('pauta', 'designer').slice(0, 2)).toEqual(['semana', 'ver']);
    expect(TOURS_DAS_TELAS.pauta.passos.find((p) => p.id === 'ver')!.texto).toMatch(/escala/);
    expect(idsDe('pauta', 'editor')).toContain('ver');
    expect(idsDe('pauta', 'produtor-edicao')).not.toContain('ver');
  });

  it('o passo do recomeçar só existe na demonstração', () => {
    expect(idsDe('configuracao', 'admin', true)).toContain('recomecar');
    expect(idsDe('configuracao', 'admin', false)).not.toContain('recomecar');
  });

  it('#578: na demonstração, o Hoje termina no roteiro da demonstração, e não nos caminhos do topo; fora dela, nos caminhos', () => {
    expect(idsDe('hoje', 'redator', true).at(-1)).toBe('roteiro-da-demonstracao');
    expect(idsDe('hoje', 'redator', true)).not.toContain('caminhos');
    expect(idsDe('hoje', 'redator', false).at(-1)).toBe('caminhos');
    expect(idsDe('hoje', 'redator', false)).not.toContain('roteiro-da-demonstracao');
  });
});

describe('os passos que cabem na tela', () => {
  const passos = passosDaTela('hoje', { pode: () => true, demo: true });
  it('o passo sem a âncora na tela sai, e a ordem fica', () => {
    const so = new Set(['dia', 'escrevendo', 'roteiro-da-demonstracao']);
    expect(passosNaTela(passos, (p) => so.has(p.id)).map((p) => p.id)).toEqual(['dia', 'escrevendo', 'roteiro-da-demonstracao']);
  });
  it('são no máximo 6: os primeiros e o último', () => {
    expect(passos.length).toBeGreaterThan(MAXIMO_DE_PASSOS);
    const cabem = passosNaTela(passos, () => true);
    expect(cabem).toHaveLength(6);
    expect(cabem.map((p) => p.id)).toEqual([...passos.slice(0, 5).map((p) => p.id), passos.at(-1)!.id]);
  });
});

describe('andar pelos passos (o mesmo `Tour` do tour da revisão)', () => {
  const em = (i: number): Tour => ({ fase: 'passo', i });
  it('o próximo avança e, do último, termina', () => {
    expect(proximo(em(0), 3)).toEqual(em(1));
    expect(proximo(em(2), 3)).toEqual({ fase: 'fora', como: 'terminou' });
  });
  it('o anterior volta e, no primeiro, fica', () => {
    expect(anterior(em(2))).toEqual(em(1));
    expect(anterior(em(0))).toEqual(em(0));
  });
  it('fora dos passos, nada muda', () => {
    const fora: Tour = { fase: 'fora', como: 'pulou' };
    expect(proximo(fora, 3)).toEqual(fora);
    expect(anterior(fora)).toEqual(fora);
  });
});

describe('qual é o tour da tela em que a pessoa está', () => {
  it('cada tela da demonstração tem o seu', () => {
    expect(telaDoTourDe({ t: 'hoje' })).toBe('hoje');
    expect(telaDoTourDe({ t: 'biblioteca' })).toBe('fila');
    expect(telaDoTourDe({ t: 'editor', id: 'abc' })).toBe('revisao');
    expect(telaDoTourDe({ t: 'roteiros' })).toBe('roteiros');
    expect(telaDoTourDe({ t: 'area', area: 'redator' })).toBe('roteiros');
    expect(telaDoTourDe({ t: 'roteiros', id: 'abc' })).toBe('escrita');
    expect(telaDoTourDe({ t: 'producoes' })).toBe('producoes');
    expect(telaDoTourDe({ t: 'producoes' }, { cardAberto: true })).toBe('card');
    expect(telaDoTourDe({ t: 'pauta' })).toBe('pauta');
    expect(telaDoTourDe({ t: 'montar' })).toBe('montar');
    expect(telaDoTourDe({ t: 'filmes' })).toBe('filmes');
    expect(telaDoTourDe({ t: 'configuracao' })).toBe('configuracao');
  });
  it('o exemplo do tour da revisão, o envio em leitura e as telas de fora não têm', () => {
    expect(telaDoTourDe({ t: 'editor', id: 'tour-revisao-exemplo' })).toBeNull();
    expect(telaDoTourDe({ t: 'roteiros', id: 'abc', envio: true })).toBeNull();
    expect(telaDoTourDe({ t: 'area', area: 'redator', roteiro: 'abc' })).toBeNull();
    expect(telaDoTourDe({ t: 'area', area: 'editor' })).toBeNull();
    expect(telaDoTourDe({ t: 'campanhas' })).toBeNull();
    expect(telaDoTourDe({ t: 'comparar', id: 'abc' })).toBeNull();
  });
});

describe('quando o tour da tela começa sozinho', () => {
  it('na demonstração, só o do Hoje, na primeira visita do visitante (#579)', () => {
    expect(comecaSozinho('hoje', { demo: true, vistos: [] })).toBe(true);
  });
  it('na demonstração, nas outras telas, só pelo "?" (#579)', () => {
    for (const tela of TELAS_DO_TOUR.filter((t) => t !== 'hoje')) expect(comecaSozinho(tela, { demo: true, vistos: [] }), tela).toBe(false);
    expect(comecaSozinho('pauta', { demo: true, vistos: ['hoje'] })).toBe(false);
  });
  it('visto (ou pulado), não volta sozinho', () => {
    expect(comecaSozinho('hoje', { demo: true, vistos: ['hoje'] })).toBe(false);
  });
  it('no PROMeiro de verdade, nunca começa sozinho', () => {
    expect(comecaSozinho('hoje', { demo: false, vistos: [] })).toBe(false);
  });
  it('sem tela, ou com o tour da revisão na frente, não começa', () => {
    expect(comecaSozinho(null, { demo: true, vistos: [] })).toBe(false);
    expect(comecaSozinho('hoje', { demo: true, vistos: [], ocupado: true })).toBe(false);
  });
});

describe('o "Tour desta tela", um botão só (#436)', () => {
  it('na Fila e na revisão, no computador, abre o tour da revisão de sempre', () => {
    expect(tourQueReabre('fila', { celular: false })).toBe('revisao');
    expect(tourQueReabre('revisao', { celular: false })).toBe('revisao');
  });

  it('nas outras telas, abre o tour da tela', () => {
    for (const tela of TELAS_DO_TOUR.filter((t) => t !== 'fila' && t !== 'revisao')) expect(tourQueReabre(tela, { celular: false }), tela).toBe('tela');
  });

  it('no celular, onde o tour da revisão não existe, toda tela abre o tour dela', () => {
    for (const tela of TELAS_DO_TOUR) expect(tourQueReabre(tela, { celular: true }), tela).toBe('tela');
  });

  it('a tela sem tour não oferece nada', () => {
    expect(tourQueReabre(null, { celular: false })).toBeNull();
    expect(tourQueReabre(null, { celular: true })).toBeNull();
  });
});
