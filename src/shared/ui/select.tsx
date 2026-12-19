import { useRef, useState, type ReactNode } from "react";
import * as SelectPrimitive from "@radix-ui/react-select";
import { Check, ChevronDown } from "lucide-react";
import "./select.css";

export type OpcaoSelect =
  string | { valor: string; rotulo: ReactNode; desabilitado?: boolean };

const VAZIO = "__vazio__";

function normalizar(opcao: OpcaoSelect) {
  return typeof opcao === "string"
    ? { valor: opcao, rotulo: opcao, desabilitado: false }
    : opcao;
}

export function Select({
  valor,
  inicial = "",
  aoMudar,
  onChange,
  nome,
  opcoes,
  obrigatorio = false,
  desabilitado = false,
  placeholder = "Selecione",
  rotuloAcessivel,
}: {
  valor?: string;
  inicial?: string;
  aoMudar?: (valor: string) => void;
  onChange?: (evento: { target: { value: string } }) => void;
  nome?: string;
  opcoes: OpcaoSelect[];
  obrigatorio?: boolean;
  desabilitado?: boolean;
  placeholder?: string;
  rotuloAcessivel?: string;
}) {
  const [interno, definirInterno] = useState(inicial);
  const oculto = useRef<HTMLInputElement>(null);
  const raiz = useRef<HTMLSpanElement>(null);
  const [portal, definirPortal] = useState<HTMLElement>();
  function aoAbrir(aberto: boolean) {
    if (aberto)
      definirPortal(
        raiz.current?.closest<HTMLElement>("dialog[open]") ?? undefined,
      );
  }
  const atual = valor ?? interno;
  const itens = opcoes.map(normalizar);
  const temVazio = itens.some((item) => item.valor === "");
  const valorRadix = atual !== "" ? atual : temVazio ? VAZIO : undefined;
  function mudar(bruto: string) {
    const escolhido = bruto === VAZIO ? "" : bruto;
    if (valor === undefined) definirInterno(escolhido);
    aoMudar?.(escolhido);
    onChange?.({ target: { value: escolhido } });
    raiz.current
      ?.querySelector(".select-trigger")
      ?.classList.remove("campo-invalido");
    oculto.current?.dispatchEvent(new Event("change", { bubbles: true }));
  }
  return (
    <span ref={raiz} className="select-raiz">
      {(nome || obrigatorio) && (
        <input
          ref={oculto}
          className="select-validacao"
          name={nome}
          value={atual}
          onChange={() => {}}
          required={obrigatorio}
          tabIndex={-1}
          aria-hidden="true"
          autoComplete="off"
          onInvalid={(e) => {
            e.preventDefault();
            const trigger =
              raiz.current?.querySelector<HTMLButtonElement>(".select-trigger");
            trigger?.classList.add("campo-invalido");
            trigger?.focus();
          }}
        />
      )}
      <SelectPrimitive.Root
        value={valorRadix}
        onValueChange={mudar}
        onOpenChange={aoAbrir}
        disabled={desabilitado}
        required={obrigatorio}
      >
        <SelectPrimitive.Trigger
          className="select-trigger"
          aria-label={rotuloAcessivel}
          aria-required={obrigatorio || undefined}
        >
          <SelectPrimitive.Value placeholder={placeholder} />
          <SelectPrimitive.Icon className="select-icone">
            <ChevronDown size={16} aria-hidden="true" />
          </SelectPrimitive.Icon>
        </SelectPrimitive.Trigger>
        <SelectPrimitive.Portal container={portal}>
          <SelectPrimitive.Content
            className="select-conteudo"
            position="popper"
            sideOffset={4}
            collisionPadding={8}
          >
            <SelectPrimitive.Viewport className="select-lista">
              {itens.map((item) => (
                <SelectPrimitive.Item
                  key={item.valor || VAZIO}
                  value={item.valor === "" ? VAZIO : item.valor}
                  disabled={item.desabilitado}
                  className="select-item"
                >
                  <SelectPrimitive.ItemText>
                    {item.rotulo || placeholder}
                  </SelectPrimitive.ItemText>
                  <SelectPrimitive.ItemIndicator className="select-marcador">
                    <Check size={15} aria-hidden="true" />
                  </SelectPrimitive.ItemIndicator>
                </SelectPrimitive.Item>
              ))}
            </SelectPrimitive.Viewport>
          </SelectPrimitive.Content>
        </SelectPrimitive.Portal>
      </SelectPrimitive.Root>
    </span>
  );
}
