import { useEffect, useState } from 'react';

/** A consulta de mídia (`(max-width: 600px)`, `(pointer: coarse)`) bate agora? Muda junto com a janela. Sem a
    consulta, não bate (a Dock sem o `sempreRecolhida`). */
export function useMedia(consulta?: string) {
  const [bate, setBate] = useState(() => !!consulta && typeof matchMedia === 'function' && matchMedia(consulta).matches);
  useEffect(() => {
    if (!consulta || typeof matchMedia !== 'function') return setBate(false);
    const m = matchMedia(consulta);
    const mudou = () => setBate(m.matches);
    mudou();
    m.addEventListener('change', mudou);
    return () => m.removeEventListener('change', mudou);
  }, [consulta]);
  return bate;
}
