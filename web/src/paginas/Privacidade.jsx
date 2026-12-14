import Cabecalho from "../componentes/Cabecalho.jsx";
import { useTitulo } from "../hooks/useTitulo.js";
import { Link } from "../roteador.jsx";

// Aviso de privacidade (LGPD): o que o site coleta e guarda.
export default function Privacidade() {
  useTitulo("Privacidade");

  return (
    <>
      <Cabecalho />
      <main className="pagina-texto">
        <Link to="/" className="link-voltar">
          Voltar ao catálogo
        </Link>
        <h1>Privacidade</h1>
        <p>O Repositório GEPEN foi feito para coletar o mínimo possível de dados.</p>

        <h2>Quem consulta o catálogo</h2>
        <p>
          Não precisa de conta. Não usamos cookies de rastreamento nem ferramentas de
          análise de visitas.
        </p>

        <h2>Ao reportar um problema</h2>
        <p>
          Guardamos apenas o que você escreve no formulário e um código gerado a partir do
          seu endereço de internet (IP). Esse código não permite descobrir o IP nem
          identificar você. Ele serve só para impedir envios repetidos. Não pedimos nome
          nem e-mail.
        </p>

        <h2>No seu aparelho</h2>
        <p>
          O site guarda algumas informações para funcionar melhor: a cópia do catálogo
          para uso sem internet, as recomendações que você já reportou nas últimas 24
          horas e se você dispensou o convite para instalar o app. Você pode apagar tudo
          limpando os dados do site no navegador.
        </p>

        <h2>Contas da equipe</h2>
        <p>
          Contas de professores e bolsistas guardam nome, e-mail, papel e a senha
          criptografada. Os e-mails enviados pelo sistema servem só para acesso e
          recuperação de senha.
        </p>

        <h2>Serviços usados</h2>
        <p>
          O site é hospedado na Vercel, e o banco de dados fica no Neon. Ao abrir o site,
          seu navegador se conecta à Vercel.
        </p>

        <h2>Seus direitos (LGPD)</h2>
        <p>
          Para pedir informações, correção ou exclusão de dados, escreva para{" "}
          <a href="mailto:gepenufc@gmail.com">gepenufc@gmail.com</a>.
        </p>
      </main>
    </>
  );
}
