/* A variação que a `EscolhaNoBalao` não dá: o campo do valor livre com o texto próprio, sem a lupa e sem ganhar o foco
   ao abrir (no celular, o teclado não sobe sozinho). Sair do campo vale como o Enter. Quem lê a hora é o balão do
   prazo do app (`horaDigitada`: "15h30", "1530", "15.30"). Na peça real, vira uma opção da `EscolhaNoBalao`. */
import { pecaNova } from '../../base/PecaNova';

export const CampoDaOutraHora = pecaNova('outra hora', function CampoDaOutraHora({ texto, escrever, usar }: { texto: string; escrever: (t: string) => void; usar: () => void }) {
  return (
    <label className="cfg-escolher-busca">
      <input
        inputMode="numeric"
        maxLength={5}
        value={texto}
        onChange={(e) => escrever(e.target.value)}
        onBlur={usar}
        onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), usar())}
        placeholder="Outra hora, ex.: 15h30"
        aria-label="Outra hora"
      />
    </label>
  );
});
