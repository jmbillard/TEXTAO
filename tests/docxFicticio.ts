import JSZip from 'jszip';

/* O .docx FICTÍCIO dos testes da importação (#461, #462): o roteiro em duas colunas, como o Word grava, com o negrito,
   o sublinhado e o marca-texto de cada pedaço. Só nomes, números e caminhos inventados (o repositório é público). */

export type Pedaco = { t: string; u?: boolean; b?: boolean; hl?: string };

const run = ({ t, u, b, hl }: Pedaco) =>
  `<w:r><w:rPr>${b ? '<w:b/>' : ''}${u ? '<w:u w:val="single"/>' : ''}${hl ? `<w:highlight w:val="${hl}"/>` : ''}</w:rPr><w:t xml:space="preserve">${t.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</w:t></w:r>`;

/** Um parágrafo: o texto solto é sem formatação. */
export const par = (...pedacos: (string | Pedaco)[]) => `<w:p>${pedacos.map((r) => run(typeof r === 'string' ? { t: r } : r)).join('')}</w:p>`;
const celula = (pars: string[]) => `<w:tc>${pars.join('')}</w:tc>`;

/** A tabela ILUSTRA | TEXTO com uma linha: os parágrafos da esquerda e os da direita. */
export async function docxEmDuasColunas(esquerda: string[], direita: string[]): Promise<Uint8Array> {
  const zip = new JSZip();
  const corpo = `<w:tbl><w:tr>${celula([par('ILUSTRA')])}${celula([par('TEXTO')])}</w:tr><w:tr>${celula(esquerda)}${celula(direita)}</w:tr></w:tbl>`;
  zip.file('word/document.xml', `<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${corpo}</w:body></w:document>`);
  return zip.generateAsync({ type: 'uint8array' });
}
