/* O texto de quem saiu do roteiro sem rede quando ele foi apagado nesse meio-tempo: não tem para onde ir, e quem escreveu
   o recebe de volta para copiar, em qualquer tela (a caixinha do App). */

export interface TextoQueSobrou {
  claquete: string;
  texto: string;
}

const EVENTO = 'promeiro:texto-que-sobrou';

export const devolverOTexto = (detail: TextoQueSobrou) => void window.dispatchEvent(new CustomEvent(EVENTO, { detail }));

export function ouvirOTextoQueSobrou(receber: (t: TextoQueSobrou) => void): () => void {
  const ouvir = (e: Event) => receber((e as CustomEvent<TextoQueSobrou>).detail);
  window.addEventListener(EVENTO, ouvir);
  return () => window.removeEventListener(EVENTO, ouvir);
}
