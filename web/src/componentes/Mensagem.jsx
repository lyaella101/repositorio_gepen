import { useEffect, useRef } from "react";

export default function Mensagem({ id = "mensagem", mensagem }) {
  const ref = useRef(null);
  const texto = mensagem?.texto ?? "";
  const tipo = mensagem?.tipo ?? "";

  useEffect(() => {
    if (texto && tipo) {
      // Rolagem suave, a menos que a pessoa tenha pedido menos movimento no sistema
      const semMovimento = window.matchMedia?.(
        "(prefers-reduced-motion: reduce)",
      ).matches;
      ref.current?.scrollIntoView({
        behavior: semMovimento ? "auto" : "smooth",
        block: "center",
      });
    }
  }, [texto, tipo]);

  return (
    <p
      id={id}
      ref={ref}
      aria-live="polite"
      className={tipo ? `aviso aviso-${tipo}` : undefined}
    >
      {texto}
    </p>
  );
}
