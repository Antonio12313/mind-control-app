import { useState, type ComponentProps } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Button } from "./button";
import { Input } from "./form";

/** Password input with a button to show or hide what was typed. */
export function CampoSenha(props: Omit<ComponentProps<typeof Input>, "type">) {
  const [visivel, mostrar] = useState(false);
  const rotulo = visivel ? "Ocultar o que digitei" : "Mostrar o que digitei";
  return (
    <span className="campo-senha">
      <Input
        {...props}
        type={visivel ? "text" : "password"}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
      />
      <Button
        type="button"
        title={rotulo}
        aria-label={rotulo}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => mostrar(!visivel)}
      >
        {visivel ? <EyeOff /> : <Eye />}
      </Button>
    </span>
  );
}
