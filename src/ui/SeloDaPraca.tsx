import { seloDaPraca, type Praca } from '../modelo/pracas';
import { Icone, NOMES_DOS_ICONES, type NomeDoTraco } from './icones';
import type { OpcaoDaEscolha } from './BalaoDeEscolha';
import './seloDaPraca.css';

/* O selo da praça (#560): o ícone e as duas letras que o admin escolhe na Configuração, no lugar da sigla, que fica só
   como chave. É o mesmo no card leve das Produções, na linha da praça do card resumido e do card aberto e no quadrado
   da praça na Configuração; quem usa só diz a forma e a classe do lugar. */

/** Os ícones que a praça pode ter, com o nome que a dica mostra. */
export const ICONES_DA_PRACA: readonly (readonly [NomeDoTraco, string])[] = [
  ['pino', 'Pino'],
  ['tela', 'Tela'],
  ['filme', 'Filme'],
  ['camera', 'Câmera'],
  ['sol', 'Sol'],
  ['lua', 'Lua'],
  ['raio', 'Raio'],
  ['estrela', 'Estrela'],
  ['brilho', 'Brilho'],
  ['megafone', 'Megafone'],
  ['microfone', 'Microfone'],
  ['sirene', 'Sirene'],
  ['atracao', 'Atração'],
  ['pessoas', 'Pessoas'],
  ['calendario', 'Calendário'],
  ['relogio', 'Relógio'],
  ['chave', 'Chave'],
  ['controle', 'Controle'],
  ['quadrado', 'Quadrado'],
  ['folha', 'Folha'],
];

/** As opções da escolha do ícone (a grade da `EscolhaNoBalao`). */
export const OPCOES_DO_ICONE: OpcaoDaEscolha[] = ICONES_DA_PRACA.map(([id, nome]) => ({ id, nome, icone: id }));

/** O ícone guardado, se o `Icone` sabe desenhar; senão, o pino. */
export const iconeDoSelo = (icone: string): NomeDoTraco => ((NOMES_DOS_ICONES as string[]).includes(icone) ? (icone as NomeDoTraco) : 'pino');

/**
 * O selo da praça: o ícone e as letras, com "Praça <nome>" no `title`.
 * @param praca a sigla (o selo vem das praças registradas) ou a própria praça (o rascunho da Configuração)
 * @param forma `etiqueta`, a do card leve; `solta`, só o ícone e as letras, no desenho de quem usa (`className`)
 */
export function SeloDaPraca({ praca, forma = 'etiqueta', className = '', tam = 11 }: { praca: string | Pick<Praca, 'nome' | 'letras' | 'icone'>; forma?: 'etiqueta' | 'solta'; className?: string; tam?: number }) {
  const s = typeof praca === 'string' ? seloDaPraca(praca) : praca;
  return (
    <span className={`selo-da-praca ${className}`.trim()} data-forma={forma} title={`Praça ${s.nome}`}>
      <Icone nome={iconeDoSelo(s.icone)} tam={tam} traco={2} />
      {s.letras}
    </span>
  );
}
