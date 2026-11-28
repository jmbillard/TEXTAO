import { useEffect, useState } from 'react';
import { apagarSenhaDaRede, lerSenhaDaRede, mudarSenhaDaRede, type SenhaDaRede as Estado } from '../dados/armazenamento';
import { BolinhaDeEstado } from './pecas';

/* A senha da rede local do próprio administrador (#213), na Configuração › Pessoas: definir, trocar (com a senha
   atual) e apagar. Com ela, o administrador entra pelo IP ou pelo nome da máquina, sem o Cloudflare Access. O servidor
   guarda só o hash (scrypt, com sal). No celular, só o estado. */
export function SenhaDaRede({ podeMudar }: { podeMudar: boolean }) {
  const [estado, setEstado] = useState<Estado | null>(null);
  const [campos, setCampos] = useState({ atual: '', nova: '', repetir: '' });
  const [aberto, setAberto] = useState(false);
  const [falha, setFalha] = useState('');
  const [feito, setFeito] = useState('');
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => {
    lerSenhaDaRede()
      .then(setEstado)
      .catch((e) => setFalha(e instanceof Error ? e.message : String(e)));
  }, []);
  if (!estado) return falha ? <p className="cfg-falha">{falha}</p> : null;

  const minimo = estado.minimo;
  const curta = campos.nova.length > 0 && campos.nova.length < minimo;
  const diferente = campos.repetir.length > 0 && campos.repetir !== campos.nova;
  const pronto = campos.nova.length >= minimo && campos.repetir === campos.nova && (!estado.tem || campos.atual.length > 0);
  const fazer = async (f: () => Promise<Estado>, texto: string) => {
    setOcupado(true);
    setFalha('');
    setFeito('');
    try {
      setEstado(await f());
      setCampos({ atual: '', nova: '', repetir: '' });
      setAberto(false);
      setFeito(texto);
    } catch (e) {
      setFalha(e instanceof Error ? e.message : String(e));
    } finally {
      setOcupado(false);
    }
  };

  return (
    <div className="cfg-senha" data-senha={estado.tem ? 'tem' : 'nenhuma'}>
      <h3 className="cfg-grupo">a sua senha da rede local</h3>
      <p className="cfg-senha-estado">
        <BolinhaDeEstado estado={estado.tem ? 'ok' : 'entrada'} tam="ficha" />
        {estado.tem ? 'Definida: você entra pelo IP ou pelo nome da máquina, com o seu e-mail e esta senha.' : 'Sem senha: pela rede local, sem o Cloudflare, ninguém entra como você.'}
      </p>
      {podeMudar && !aberto && (
        <div className="cfg-senha-acoes">
          <button type="button" className="botao" onClick={() => (setAberto(true), setFeito(''))}>
            {estado.tem ? 'Trocar a senha' : 'Definir a senha'}
          </button>
          {estado.tem && (
            <button type="button" className="botao-texto" disabled={ocupado} onClick={() => void fazer(apagarSenhaDaRede, 'A senha saiu: pela rede local, você não entra mais.')}>
              Apagar a senha
            </button>
          )}
        </div>
      )}
      {podeMudar && aberto && (
        <form
          className="cfg-senha-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (pronto) void fazer(() => mudarSenhaDaRede(campos.nova, campos.atual), estado.tem ? 'Senha trocada.' : 'Senha definida.');
          }}
        >
          {estado.tem && (
            <label>
              <span>Senha atual</span>
              <input type="password" value={campos.atual} onChange={(e) => setCampos({ ...campos, atual: e.target.value })} autoComplete="current-password" autoFocus />
            </label>
          )}
          <label>
            <span>Senha nova</span>
            <input type="password" value={campos.nova} onChange={(e) => setCampos({ ...campos, nova: e.target.value })} autoComplete="new-password" autoFocus={!estado.tem} aria-describedby="cfg-senha-dica" />
          </label>
          <label>
            <span>Repita a senha nova</span>
            <input type="password" value={campos.repetir} onChange={(e) => setCampos({ ...campos, repetir: e.target.value })} autoComplete="new-password" />
          </label>
          <p id="cfg-senha-dica" className={`cfg-senha-dica${curta || diferente ? ' falta' : ''}`}>
            {curta ? `Faltam ${minimo - campos.nova.length} caracteres.` : diferente ? 'As duas não são iguais.' : `${minimo} caracteres ou mais. Uma frase comprida é boa senha.`}
          </p>
          <div className="cfg-senha-acoes">
            <button className="botao primario" disabled={!pronto || ocupado}>
              {ocupado ? 'Guardando…' : estado.tem ? 'Trocar' : 'Definir'}
            </button>
            <button type="button" className="botao-texto" onClick={() => (setAberto(false), setCampos({ atual: '', nova: '', repetir: '' }), setFalha(''))}>
              Cancelar
            </button>
          </div>
        </form>
      )}
      {falha && <p className="cfg-falha">{falha}</p>}
      {feito && (
        <p className="cfg-senha-feito" role="status">
          {feito}
        </p>
      )}
    </div>
  );
}
