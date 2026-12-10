// Mensagem para um campo inválido, ou "" se ele estiver válido.
// Um campo pode ter uma mensagem própria para o pattern em data-erro="...".
export function mensagemDeErro(campo) {
  const validade = campo.validity;

  if (validade.valueMissing) {
    return campo.tagName === "SELECT"
      ? "Escolha uma opção."
      : "Preencha este campo.";
  }
  if (validade.typeMismatch) {
    if (campo.type === "email")
      return "Digite um e-mail válido, como nome@ufc.br.";
    if (campo.type === "url")
      return "Digite um link completo, começando com http:// ou https://.";
    return "Valor inválido.";
  }
  if (validade.patternMismatch) {
    return campo.dataset.erro || "Formato inválido.";
  }
  if (validade.tooLong) return `Use no máximo ${campo.maxLength} caracteres.`;
  if (validade.tooShort) return `Use pelo menos ${campo.minLength} caracteres.`;

  return campo.validity.valid ? "" : "Valor inválido.";
}

// Confere todos os campos com nome de um formulário.
// Devolve um objeto { nomeDoCampo: "mensagem" } só com os campos inválidos.
export function validarFormulario(formulario) {
  const erros = {};
  for (const campo of formulario.elements) {
    if (!campo.name || !campo.willValidate || erros[campo.name]) continue;
    if (!campo.checkValidity()) erros[campo.name] = mensagemDeErro(campo);
  }
  return erros;
}

// Atributos de acessibilidade de um campo: com erro, ele fica marcado como
// inválido e ligado à mensagem (id "erro_<nome>"). Use com {...atributosDeErro(erros, "nome")}.
export function atributosDeErro(erros, nome) {
  return erros[nome]
    ? { "aria-invalid": true, "aria-describedby": `erro_${nome}` }
    : {};
}

// Tira o erro de um campo, quando a pessoa começa a corrigir.
export function semErro(erros, nome) {
  if (!erros[nome]) return erros;
  const { [nome]: _removido, ...resto } = erros;
  return resto;
}
