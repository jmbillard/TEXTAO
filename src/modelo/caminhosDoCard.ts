/* Os caminhos do card aberto universal (#233): o output (onde a arte fica e de onde a edição pega) e
   o projeto, por enquanto só pelo cadastro das atrações (as pastas da atração: os campos de
   TEABLE_CAMPOS_CAMINHO que começam com output e projeto). O projeto é a pasta de projetos da atração, sem o nome do
   arquivo (#349: nada de `.aep`). Sem atração (ou sem a pasta), o pedaço que falta aparece marcado ("atração"),
   depois da raiz conhecida (a pasta de cima mais comum entre as atrações), e o caminho não se copia.
   O caminho aparece no sistema de quem vê (o Windows sem saber); a pasta que só existe no outro fica nele. O
   `/Volumes/…` ganha no Windows o servidor do volume pelas redes conhecidas (`redesConhecidas`).
   Desde o #249, o output tem uma base (a pasta) e, embaixo, subpastas com rótulo (SERVIÇO, CRÉDITOS…) ou
   outputs soltos (um caminho inteiro, com o rótulo); as subpastas vêm da atração, como padrão. E os caminhos do card se
   ajustam à mão, só naquele card: o **ajuste** (a exceção guardada na Produção) vale sobre o da atração, um caminho por
   vez (as bases, o output, o projeto e a lista das subpastas), e "voltar ao da atração" tira só aquele.
   Regra pura, sem rede; só sintaxe que o Node apaga (o servidor usa as pastas e as raízes). */

import { baseDaEdicao } from './basesDaEdicao.ts';
import { nosDoisSistemas, pastaDoProjeto, servidoresDosCaminhos } from './caminhosDaArte.ts';
import { nomeSemOCodigo } from './versoesDoRoteiro.ts';
import { preencherTokens, temTokens, type ContextoDosTokens } from './tokensDoCaminho.ts';

export type Sistema = 'win' | 'mac';

/** Uma subpasta do output (#249): o rótulo e o caminho embaixo da base (com os tokens), ou, `solta`, um caminho inteiro. */
export interface SubpastaDaSaida {
  rotulo: string;
  caminho: string;
  solta?: true;
}

/** As pastas de uma atração (no jeito que o cadastro escreve, o do Windows); '' na que ela não tem. As subpastas da
    output (#249) são o padrão da atração, guardado no PROMeiro. */
export interface PastasDaAtracao {
  saida: string;
  projeto: string;
  subpastas?: SubpastaDaSaida[];
  /** #312: as pastas são as do filme ligado ao card (as da ficha, na tabela dos filmes): o projeto é a pasta do filme,
      sem o .aep da claquete */
  doFilme?: true;
}

/** O ajuste à mão dos caminhos de um card (#249), só nele: cada caminho presente vale sobre o da atração. As bases são
    a regra com os tokens (ou um caminho inteiro); o projeto, a pasta (#349: o card mostra só a pasta). */
export interface AjusteDosCaminhos {
  bases?: string;
  saida?: string;
  projeto?: string;
  subpastas?: SubpastaDaSaida[];
}
export type QualCaminho = keyof AjusteDosCaminhos;
export const CAMINHOS_DO_AJUSTE: readonly QualCaminho[] = ['bases', 'saida', 'projeto', 'subpastas'];
/** Os limites do que se guarda: as subpastas de um output, o rótulo e o caminho. */
export const LIMITES_DOS_CAMINHOS = { subpastas: 12, rotulo: 40, caminho: 400 };

/** Uma parte do caminho: `fim` é a última, em destaque; `falta`, o pedaço que não se sabe (tracejado). */
export interface ParteDoCaminho {
  texto: string;
  fim?: true;
  falta?: true;
}

export interface CaminhoDoCard {
  partes: ParteDoCaminho[];
  completo: boolean;
  /** o caminho para copiar ('' quando falta algum pedaço) */
  texto: string;
  /** o sistema em que o caminho está (o de quem vê ou, sem ele, o outro) */
  sistema: Sistema;
}

/** O que o cadastro escreve quando não sabe o caminho não é pasta. */
const SEM_CAMINHO = /^(cole_aqui_o_caminho|caminho_nao_encontrado)$/;
const pasta = (v: unknown) => {
  const t = String(v ?? '').trim();
  return t && !SEM_CAMINHO.test(t) ? t : '';
};

/** As pastas da atração pelos campos de caminho do cadastro: o primeiro que começa com output (o output) e com projeto
    (o projeto), o do Windows antes. */
export function pastasDaAtracao(caminhos: Record<string, string>): PastasDaAtracao {
  const doTipo = (tipo: string) => {
    const campos = Object.keys(caminhos)
      .filter((c) => c.trim().toLowerCase().startsWith(tipo))
      .sort((a, b) => Number(!/win/i.test(a)) - Number(!/win/i.test(b)));
    for (const c of campos) {
      const p = pasta(caminhos[c]);
      if (p) return p;
    }
    return '';
  };
  return { saida: doTipo('output'), projeto: doTipo('projeto') };
}

const pai = (caminho: string) => caminho.replace(/[\\/]+$/, '').replace(/[\\/][^\\/]*$/, '');

/** As raízes do output e do projeto: a pasta de cima mais comum entre as pastas das atrações ('' sem nenhuma). */
export function raizesDasPastas(lista: readonly PastasDaAtracao[]): PastasDaAtracao {
  const maisComum = (tipo: 'saida' | 'projeto') => {
    const conta = new Map<string, number>();
    for (const p of lista) {
      // a pasta com tokens (#244): a de cima é a que vem antes do primeiro token
      const t = p[tipo];
      const c = t && (temTokens(t) ? t.slice(0, t.indexOf('{')).replace(/[\\/][^\\/]*$/, '') : pai(t));
      if (c) conta.set(c, (conta.get(c) ?? 0) + 1);
    }
    return [...conta].sort((a, b) => b[1] - a[1])[0]?.[0] ?? '';
  };
  return { saida: maisComum('saida'), projeto: maisComum('projeto') };
}

/** O caminho em partes, no sistema: a raiz (o servidor e o volume, ou o volume montado, ou a letra do disco) numa só. */
function emPartes(caminho: string, sistema: Sistema, servidores: Record<string, string>): { partes: string[]; sep: string; sistema: Sistema } | null {
  const nos = nosDoisSistemas(caminho, servidores);
  if (!nos) return null;
  const s: Sistema = nos[sistema] ? sistema : sistema === 'win' ? 'mac' : 'win';
  const texto = nos[s];
  if (!texto) return null;
  if (s === 'mac') {
    const m = /^(\/Volumes\/[^/]+)(.*)$/.exec(texto);
    const raiz = m ? m[1] : '';
    return { partes: [raiz, ...(m ? m[2] : texto).split('/').filter(Boolean)].filter(Boolean), sep: '/', sistema: s };
  }
  const m = /^(\\\\[^\\]+\\[^\\]+|[A-Za-z]:)(.*)$/.exec(texto);
  return { partes: [m ? m[1] : '', ...(m ? m[2] : texto).split('\\').filter(Boolean)].filter(Boolean), sep: '\\', sistema: s };
}

function caminho(pastaDaAtracao: string, raiz: string, arquivo: string, sistema: Sistema, contexto: ContextoDosTokens, servidores: Record<string, string>): CaminhoDoCard {
  // os tokens (#244) trocados pela atração aberta; o que não se sabe fica tracejado e o caminho não se copia
  const cheio = pastaDaAtracao && emPartes(preencherTokens(pastaDaAtracao, contexto), sistema, servidores);
  if (cheio) {
    const partes = [...cheio.partes, ...(arquivo ? [arquivo] : [])];
    const completo = !partes.some(temTokens);
    return {
      partes: partes.map((texto, i) => (temTokens(texto) ? { texto, falta: true } : i === partes.length - 1 ? { texto, fim: true } : { texto })),
      completo,
      texto: completo ? partes.join(cheio.sep).replace(/^\/\//, '/') : '',
      sistema: cheio.sistema,
    };
  }
  const deCima = raiz ? emPartes(raiz, sistema, servidores) : null;
  return { partes: [...(deCima?.partes ?? []).map((texto) => ({ texto })), { texto: 'atração', falta: true }], completo: false, texto: '', sistema: deCima?.sistema ?? sistema };
}

const ABSOLUTO = /^(\\\\|\/|[A-Za-z]:)/;

/** As bases do card: a regra das bases (#220) ou a ajustada (a regra com os tokens, ou um caminho inteiro). */
function basesDoCard(claquete: string, regra: string | undefined, sistema: Sistema, ctx: ContextoDosTokens, servidores: Record<string, string>): CaminhoDoCard {
  if (regra && ABSOLUTO.test(regra)) return caminho(regra, '', '', sistema, { ...ctx, claquete: nomeSemOCodigo(claquete) }, servidores);
  const b = baseDaEdicao({ praca: ctx.praca ?? '', atracao: ctx.atracao ?? '', categoria: ctx.tipo ?? '', claquete, agora: ctx.agora, ...(regra ? { regra } : {}) });
  const partes: ParteDoCaminho[] = b.partes.map((p) => (p.falta ? { texto: p.texto === 'CATEGORIA?' ? 'categoria' : 'atração', falta: true } : p.claquete ? { texto: p.texto, fim: true } : { texto: p.texto }));
  if (partes.length && !partes.some((p) => p.fim || p.falta)) partes[partes.length - 1] = { ...partes[partes.length - 1], fim: true };
  return { partes, completo: b.completa, texto: b.completa ? b[sistema] : '', sistema };
}

/** Uma subpasta do output como o card mostra: o rótulo e o caminho inteiro (a base + a subpasta, ou a solta). */
export interface SubpastaDoCard {
  rotulo: string;
  solta?: true;
  caminho: CaminhoDoCard;
}

/** Os caminhos do card (#233, #249): as bases, o output, as subpastas e o projeto da claquete, pelas pastas da
    atração (null sem atração) e pelo ajuste à mão deste card (que vale sobre elas), no sistema de quem vê, com os
    tokens (#244) já trocados pelo contexto (a atração, a categoria, a praça; a claquete entra sozinha). `ajustados`
    diz quais vêm do ajuste. */
export function caminhosDoCard({ claquete, pastas, raizes, sistema, contexto = {}, ajuste = null, caminhosDeRede = [] }: { claquete: string; pastas: PastasDaAtracao | null; raizes: PastasDaAtracao; sistema: Sistema; contexto?: ContextoDosTokens; ajuste?: AjusteDosCaminhos | null; /** as `redesConhecidas`, para o `/Volumes/…` no Windows */ caminhosDeRede?: readonly string[] }) {
  const servidores = servidoresDosCaminhos(caminhosDeRede);
  const ctx = { claquete, ...contexto };
  const saida = ajuste?.saida ?? pastas?.saida ?? '';
  const projeto = ajuste?.projeto ?? pastas?.projeto ?? '';
  const subpastas = ajuste?.subpastas ?? pastas?.subpastas ?? [];
  return {
    bases: basesDoCard(claquete, ajuste?.bases, sistema, ctx, servidores),
    saida: caminho(saida, raizes.saida, '', sistema, ctx, servidores),
    subpastas: subpastas.map((s): SubpastaDoCard => ({ rotulo: s.rotulo, ...(s.solta ? { solta: true as const } : {}), caminho: caminho(s.solta ? s.caminho : juntarNaBase(saida, s.caminho), s.solta ? '' : raizes.saida, '', sistema, ctx, servidores) })),
    // #312, #349: o projeto é a pasta, sem o .aep da claquete (o do filme, a pasta dele, igual à da ficha)
    projeto: caminho(pastaDoProjeto(projeto), raizes.projeto, '', sistema, ctx, servidores),
    ajustados: CAMINHOS_DO_AJUSTE.filter((q) => ajuste?.[q] !== undefined),
  };
}

const limpo = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max).trim() : '');

/** As subpastas como se guardam: o rótulo e o caminho limpos (o rótulo vazio vira o fim do caminho), a sem caminho fora,
    no máximo 12. */
export function lerSubpastas(v: unknown): SubpastaDaSaida[] {
  if (!Array.isArray(v)) return [];
  return v
    .flatMap((s): SubpastaDaSaida[] => {
      if (!s || typeof s !== 'object') return [];
      const o = s as Record<string, unknown>;
      const caminho = limpo(o.caminho, LIMITES_DOS_CAMINHOS.caminho);
      if (!caminho) return [];
      const rotulo = limpo(o.rotulo, LIMITES_DOS_CAMINHOS.rotulo) || limpo(caminho.replace(/[\\/]+$/, '').split(/[\\/]/).at(-1), LIMITES_DOS_CAMINHOS.rotulo);
      return [{ rotulo, caminho, ...(o.solta === true ? { solta: true as const } : {}) }];
    })
    .slice(0, LIMITES_DOS_CAMINHOS.subpastas);
}

/** O ajuste lido do banco (o JSON) ou do pedido: só os caminhos que valem; null sem nenhum. */
export function lerAjusteDosCaminhos(v: unknown): AjusteDosCaminhos | null {
  let o: unknown = v;
  if (typeof v === 'string') {
    try {
      o = JSON.parse(v);
    } catch {
      return null;
    }
  }
  if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
  const r = o as Record<string, unknown>;
  const ajuste: AjusteDosCaminhos = {};
  for (const qual of ['bases', 'saida', 'projeto'] as const) {
    const t = limpo(r[qual], LIMITES_DOS_CAMINHOS.caminho);
    if (t) ajuste[qual] = t;
  }
  if (Array.isArray(r.subpastas)) ajuste.subpastas = lerSubpastas(r.subpastas);
  return Object.keys(ajuste).length ? ajuste : null;
}

/** As pastas que valem no card (#390): o navegador segue o que o servidor manda, sem decidir de novo entre o filme e a
    atração (a regra do acervo fica só no servidor, ADR 0011). As do filme (`doFilme`) valem com ou sem atração; as da
    atração, só com ela ligada (a atração tirada na tela não deixa a pasta de antes). */
export function pastasQueValem({ atracao, pastas }: { atracao: string; pastas: PastasDaAtracao | null | undefined }): PastasDaAtracao | null {
  return pastas && (pastas.doFilme || atracao.trim()) ? pastas : null;
}

/** Os caminhos do card vazios (#294): sem a atração ligada e sem as pastas do filme (#312), não há regra para montar as
    bases, o output e o projeto; cada um fica vazio (nada pela metade, sem as lacunas "categoria"/"atração") até alguém
    digitar nele. Com a atração ou o filme, nenhum: a regra preenche. */
export function caminhosVazios({ atracao, pastas, ajuste }: { atracao: string; pastas: PastasDaAtracao | null; ajuste: AjusteDosCaminhos | null | undefined }): Exclude<QualCaminho, 'subpastas'>[] {
  if (atracao.trim() || pastas?.doFilme) return [];
  return (['bases', 'saida', 'projeto'] as const).filter((q) => !ajuste?.[q]?.trim());
}

/** Os caminhos digitados à mão nos cards (#294), para o autocompletar dos outros: as bases, o output, o projeto e as
    subpastas soltas (as de baixo da base são só um nome), sem repetir. */
export function caminhosDigitados(ajustes: readonly (AjusteDosCaminhos | null | undefined)[]): string[] {
  const todos = ajustes.flatMap((a) => (a ? [a.bases, a.saida, a.projeto, ...(a.subpastas ?? []).filter((s) => s.solta).map((s) => s.caminho)] : []));
  return [...new Set(todos.map((x) => x?.trim() ?? '').filter(Boolean))];
}

/** O ajuste com um caminho mudado (`valor`) ou de volta ao da atração (null ou vazio); null sem nada ajustado. */
export function ajusteCom(ajuste: AjusteDosCaminhos | null | undefined, qual: QualCaminho, valor: string | readonly SubpastaDaSaida[] | null): AjusteDosCaminhos | null {
  const { [qual]: _fora, ...resto } = ajuste ?? {};
  const novo = valor === null || valor === '' ? resto : { ...resto, [qual]: valor };
  return lerAjusteDosCaminhos(novo);
}

/** A subpasta embaixo da base, no separador da base, sem barra repetida ('' sem base). */
export function juntarNaBase(base: string, sub: string): string {
  const b = base.trim().replace(/[\\/]+$/, '');
  if (!b) return '';
  const sep = b.startsWith('/') || (!b.includes('\\') && b.includes('/')) ? '/' : '\\';
  const pedacos = sub.trim().split(/[\\/]+/).filter(Boolean);
  return pedacos.length ? `${b}${sep}${pedacos.join(sep)}` : b;
}

const NOME_DO_CAMINHO: Record<QualCaminho, string> = { bases: 'as bases', saida: 'o output', projeto: 'o projeto', subpastas: 'as subpastas do output' };

/** A frase da linha do tempo do ajuste (o evento "campo: caminhos", antes → depois, em JSON). */
export function fraseDoAjuste(antes: string | null, depois: string | null): string {
  const a = lerAjusteDosCaminhos(antes) ?? {};
  const d = lerAjusteDosCaminhos(depois) ?? {};
  const igual = (q: QualCaminho) => JSON.stringify(a[q] ?? null) === JSON.stringify(d[q] ?? null);
  const mudou = CAMINHOS_DO_AJUSTE.filter((q) => !igual(q));
  const ajustou = mudou.filter((q) => d[q] !== undefined);
  const voltou = mudou.filter((q) => d[q] === undefined);
  const lista = (qs: QualCaminho[]) => qs.map((q) => NOME_DO_CAMINHO[q]).join(' e ');
  if (ajustou.length) return `ajustou ${lista(ajustou)} deste card`;
  if (voltou.length) return `voltou ${lista(voltou)} ao da atração`;
  return 'ajustou os caminhos deste card';
}

/** O caminho inteiro (#254, #601): começa num servidor (`\\servidor`, `//servidor`), num volume do Mac (`/Volumes/…`) ou
    numa letra de disco (`Z:\`). A pasta local (`/Users/…`) e o caminho que começa numa pasta (`\VFX\…` ou `/VFX/…`,
    nos dois sistemas) não são. É o que vira output solto, e não subpasta, e o único caminho que as Pendências gravam. */
const CAMINHO_INTEIRO = /^(\\\\|\/\/|\/Volumes\/|[A-Za-z]:[\\/])/i;
export const caminhoInteiro = (caminho: string) => CAMINHO_INTEIRO.test(caminho.trim());
/** A recusa do caminho que não é inteiro (`oque`: o projeto, o output). */
export const recusaDoCaminho = (oque: string) => `O ${oque} é o caminho inteiro, desde o servidor, o volume ou a letra do disco.`;

/** A subpasta pelo que se digita no campo (#254): `/NOME DA PASTA` (ou `\`, ou várias pastas) fica embaixo da base, com
    o rótulo no nome da última pasta; o caminho inteiro (`\\servidor…`, `/Volumes/…`) vira o output solto. null sem nada. */
export function subpastaDoTexto(texto: string): SubpastaDaSaida | null {
  const t = texto.trim();
  if (caminhoInteiro(t)) return lerSubpastas([{ caminho: t, solta: true }])[0] ?? null;
  const caminho = t.split(/[\\/]+/).filter(Boolean).join('\\');
  return caminho ? (lerSubpastas([{ caminho }])[0] ?? null) : null;
}

/** As referências do autocompletar da subpasta (#254): o que os caminhos conhecidos têm embaixo da base, como
    `/PASTA/…` (o que se digita), e os caminhos inteiros (para o output solto). */
export function referenciasSobABase(base: string, caminhos: readonly string[]): string[] {
  const norm = (c: string) => c.trim().replace(/\\/g, '/').replace(/\/+$/, '');
  const b = norm(base).toLocaleLowerCase('pt-BR');
  const debaixo = b ? caminhos.map(norm).filter((c) => c.toLocaleLowerCase('pt-BR').startsWith(`${b}/`)).map((c) => `/${c.slice(b.length + 1)}`) : [];
  return [...new Set([...debaixo, ...caminhos])];
}

/**
 * O caminho numa linha só (#254), truncado no início: quantas partes do fim cabem na largura, com o "…" antes quando
 * alguma ficou de fora. Corta sempre numa fronteira de parte; a última sempre aparece e, se nem ela cabe sozinha,
 * `quebra` diz que ela quebra dentro da caixa. As larguras são medidas na tela (cada parte com o separador de antes).
 * A raiz (o servidor e o volume, "\\servidor\PROMO" ou "/Volumes/PROMO") é a primeira parte, uma unidade só: aparece
 * inteira quando cabe e é a primeira a virar o "…" quando falta espaço (#260, decisão do usuário).
 * @returns desde: a primeira parte à vista (0: o caminho inteiro, sem o "…")
 */
export function partesQueCabem(larguras: readonly number[], reticencias: number, largura: number): { desde: number; quebra: boolean } {
  const n = larguras.length;
  if (!n) return { desde: 0, quebra: false };
  const total = larguras.reduce((t, l) => t + l, 0);
  if (n === 1 || total <= largura) return { desde: 0, quebra: n === 1 && total > largura };
  let desde = n - 1;
  let soma = reticencias + larguras[desde];
  if (soma > largura) return { desde, quebra: true };
  while (desde > 1 && soma + larguras[desde - 1] <= largura) soma += larguras[--desde];
  return { desde, quebra: false };
}

/** O fim do caminho no campo parado (#601), sem medir: a mesma ideia do `partesQueCabem` (a raiz é a primeira a virar o
    "…"), mas sempre só a última pasta, com a barra do fim quando o caminho tem. */
export function fimDoCaminho(caminho: string): string {
  const barra = caminho.includes('\\') ? '\\' : '/';
  const partes = caminho.split(/[\\/]/).filter(Boolean);
  if (partes.length < 3) return caminho;
  return `…${barra}${partes[partes.length - 1]}${/[\\/]$/.test(caminho) ? barra : ''}`;
}

/** O pedaço do caminho que já se conhece (#266): as partes até a primeira que falta (a atração, a categoria), com a
    barra do sistema no fim, para copiar e completar no Explorer; sem nada faltando, o caminho inteiro. */
export function pedacoConhecido(partes: readonly ParteDoCaminho[], sep: string): string {
  const ate = partes.findIndex((p) => p.falta);
  if (ate < 0) return partes.map((p) => p.texto).join(sep);
  return ate === 0 ? '' : `${partes.slice(0, ate).map((p) => p.texto).join(sep)}${sep}`;
}
