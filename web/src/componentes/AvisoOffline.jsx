import { useConexao } from "../hooks/useConexao.js";

// Faixa "Você está sem internet." logo abaixo do cabeçalho, em todas as telas
// (componente "Aviso · Offline" do protótipo). Some sozinha quando a conexão volta.
export default function AvisoOffline() {
  const online = useConexao();
  if (online) return null;
  return (
    <p className="aviso aviso-offline" role="status">
      Você está sem internet.
    </p>
  );
}

// Nota ao lado dos botões de salvar enquanto não há conexão.
export function NotaSemConexao() {
  return (
    <p className="nota-sem-conexao" role="status">
      Sem conexão: não é possível salvar agora. Suas alterações continuam na tela.
    </p>
  );
}
