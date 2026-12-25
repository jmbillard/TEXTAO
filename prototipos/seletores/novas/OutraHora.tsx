/* A variação que a `EscolhaNoBalao` não dá: o campo do valor livre com o texto próprio, sem a lupa e sem ganhar o foco
   ao abrir (no celular, o teclado não sobe sozinho). Na peça real, vira uma opção dela. */
import { pecaNova } from '../../base/PecaNova';

export const CampoDaOutraHora = pecaNova('outra hora', function CampoDaOutraHora({ texto, escrever, usar }: { texto: string; escrever: (t: string) => void; usar: () => void }) {
  return (
    <label className="cfg-escolher-busca">
      <input value={texto} onChange={(e) => escrever(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), usar())} placeholder="Outra hora, ex.: 15h30" aria-label="Outra hora" />
    </label>
  );
});
