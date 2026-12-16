/* A planilha de decupagem colada (#592): quem decupa numa planilha cola as linhas dela, cada uma com o TC (às vezes a
   saída), quem fala e o texto. Cada linha da planilha vira uma linha de texto, como se escreve a decupagem num
   documento ("01:50 Seu Arlindo: Eu treinei…", "00:12:41:08 - 00:12:44:02 Plano aberto"), e daí a folha e a Decupagem
   leem como leem o digitado. A tabela que não abre as linhas com o TC (o roteiro em colunas do Word) fica como veio. */

const RE_TC = /^\d{1,2}[.:;]\d{2}(?:[.:;]\d{2}){0,2}$/;
/** Quem fala, na coluna do meio: o nome curto com maiúscula, sem dois-pontos e sem o ponto final de uma frase. */
const RE_QUEM = /^\p{Lu}[^:]{0,59}$/u;

/** A linha da planilha como texto: o TC (com a saída), quem fala e a fala; ou as células com texto, uma depois da outra. */
function linhaDaPlanilha(celulas: readonly string[]): string {
  const cheias = celulas.map((c) => c.replace(/\s+/g, ' ').trim()).filter(Boolean);
  if (!RE_TC.test(cheias[0] ?? '')) return cheias.join(' ');
  let tc = cheias[0];
  const resto = cheias.slice(1);
  if (RE_TC.test(resto[0] ?? '')) tc = `${tc} - ${resto.shift()}`;
  if (resto.length >= 2 && RE_QUEM.test(resto[0]) && !/[.!?…]$/.test(resto[0])) return `${tc} ${resto[0]}: ${resto.slice(1).join(' ')}`;
  return [tc, ...resto].join(' ');
}

/** É uma planilha de decupagem: alguma linha de mais de uma célula abre com o TC. */
const ehDecupagem = (linhas: readonly (readonly string[])[]) => linhas.some((l) => l.length > 1 && RE_TC.test(l.find((c) => c.trim())?.trim() ?? ''));

/** O texto da planilha colada (as células separadas por tabulação): uma linha de texto por linha da planilha. */
export function textoDaPlanilha(texto: string): string {
  const linhas = texto.split(/\r?\n/);
  if (!ehDecupagem(linhas.map((l) => l.split('\t')))) return texto;
  return linhas.map((l) => (l.includes('\t') ? linhaDaPlanilha(l.split('\t')) : l)).join('\n');
}

/** O HTML da planilha colada (a tabela): cada linha da tabela de decupagem vira um parágrafo. */
export function htmlDaPlanilha(html: string): string {
  if (typeof DOMParser === 'undefined' || !/<table/i.test(html)) return html;
  const doc = new DOMParser().parseFromString(html, 'text/html');
  let mudou = false;
  for (const tabela of doc.querySelectorAll('table')) {
    const linhas = [...tabela.querySelectorAll('tr')].map((tr) => [...tr.querySelectorAll('td, th')].map((c) => c.textContent ?? ''));
    if (!ehDecupagem(linhas)) continue;
    tabela.replaceWith(
      ...linhas.map((l) => {
        const p = doc.createElement('p');
        p.textContent = linhaDaPlanilha(l);
        return p;
      }),
    );
    mudou = true;
  }
  return mudou ? doc.body.innerHTML : html;
}
