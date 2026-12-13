import { useId } from 'react';
import { arrumarPessoasDaDemo, type PessoaDaDemo } from '../dados/demonstracao';
import './pessoasDaDemo.css';

/** Uma pessoa fictícia, num botão: o nome, o papel e o que ela faz; a do começo sugerido (#576) leva a frase dela. */
function CartaoDaPessoa({ pessoa, escolher, atual, desligada }: { pessoa: PessoaDaDemo; escolher: (pessoa: PessoaDaDemo) => void; atual?: string; desligada: boolean }) {
  return (
    <button type="button" className={`espera-pessoa${pessoa.comeco ? ' comeco' : ''}`} disabled={desligada} aria-current={pessoa.email === atual || undefined} onClick={() => escolher(pessoa)}>
      <strong>{pessoa.nome}</strong>
      <span>
        {pessoa.papel}
        {pessoa.faz ? ` · ${pessoa.faz}` : ''}
      </span>
      {pessoa.comeco && <span className="espera-pessoa-frase">{pessoa.comeco}</span>}
    </button>
  );
}

/** As pessoas fictícias da demonstração (#428): a escolha da tela "Quem você vai ser?" e a da etiqueta "demonstração"
    do topo, que troca de pessoa (#577). #576: o começo sugerido sozinho no alto ("Para começar") e as outras por
    equipe (`arrumarPessoasDaDemo`). Com `atual`, a pessoa de agora fica no fundo tingido. */
export function PessoasDaDemo({ pessoas, escolher, atual, desligada = false }: { pessoas: PessoaDaDemo[]; escolher: (pessoa: PessoaDaDemo) => void; atual?: string; desligada?: boolean }) {
  const { comeco, equipes } = arrumarPessoasDaDemo(pessoas);
  const tituloDoComeco = useId();
  return (
    <div className="espera-escolha">
      {comeco && (
        <section className="espera-comeco" aria-labelledby={tituloDoComeco}>
          <h3 id={tituloDoComeco} className="espera-grupo-titulo">
            Para começar
          </h3>
          <CartaoDaPessoa pessoa={comeco} escolher={escolher} atual={atual} desligada={desligada} />
        </section>
      )}
      <div className="espera-equipes">
        {equipes.map((e) => (
          <section key={e.nome} className="espera-equipe">
            {e.nome && <h3 className="espera-grupo-titulo">{e.nome}</h3>}
            <ul className="espera-pessoas" aria-label={e.nome || 'As pessoas da demonstração'}>
              {e.pessoas.map((p) => (
                <li key={p.email}>
                  <CartaoDaPessoa pessoa={p} escolher={escolher} atual={atual} desligada={desligada} />
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
