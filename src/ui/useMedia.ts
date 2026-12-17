import { useEffect, useState } from 'react';

/** A consulta de mídia (`(max-width: 600px)`, `(pointer: coarse)`) bate agora? Muda junto com a janela. */
export function useMedia(consulta: string) {
  const [bate, setBate] = useState(() => typeof matchMedia === 'function' && matchMedia(consulta).matches);
  useEffect(() => {
    if (typeof matchMedia !== 'function') return;
    const m = matchMedia(consulta);
    const mudou = () => setBate(m.matches);
    mudou();
    m.addEventListener('change', mudou);
    return () => m.removeEventListener('change', mudou);
  }, [consulta]);
  return bate;
}
