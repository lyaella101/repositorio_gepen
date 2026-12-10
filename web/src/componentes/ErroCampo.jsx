export default function ErroCampo({ id, mensagem }) {
  if (!mensagem) return null;
  return (
    <span id={id} className="erro-campo">
      {mensagem}
    </span>
  );
}
