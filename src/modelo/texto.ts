/** O texto de um campo que pode chegar torto (#266): o nome de quem vem do Teable chega como texto, como o vínculo
    {id, title} ou como a lista deles. O texto fica; o vínculo vira o title (o primeiro, na lista); número vira texto; o
    resto, vazio. Nunca um objeto, que derrubaria a tela ao ser escrito nela. */
export function texto(v: unknown): string {
  if (typeof v === 'string') return v;
  if (typeof v === 'number') return String(v);
  if (Array.isArray(v)) return v.length ? texto(v[0]) : '';
  if (v && typeof v === 'object' && typeof (v as { title?: unknown }).title === 'string') return (v as { title: string }).title;
  return '';
}
