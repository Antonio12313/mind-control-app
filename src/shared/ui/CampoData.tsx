import { Button } from "@/shared/ui/button";
import { useEffect, useRef, useState } from "react";
import * as Popover from "@radix-ui/react-popover";
import { CalendarDays } from "lucide-react";
import { dataBr, dataIso, local, mes } from "@/shared/datas";
import { Calendar } from "./calendar";
import { Input } from "./form";
import { limparErroCampo } from "./validacao";

const emData = (iso: string) => new Date(iso + "T12:00:00");

export function CampoData({
  value,
  onChange,
  required,
  name,
}: {
  value: string;
  onChange: (iso: string) => void;
  required?: boolean;
  name?: string;
}) {
  const [parcial, set] = useState("");
  const [periodo, mudar] = useState(mes(value || local()));
  const [aberto, definirAberto] = useState(false);
  const [portal, definirPortal] = useState<HTMLElement>();
  const raiz = useRef<HTMLSpanElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const anterior = useRef(value);
  useEffect(() => {
    if (value && value !== anterior.current) {
      set("");
      mudar(mes(value));
      input.current?.setCustomValidity("");
      if (input.current) limparErroCampo(input.current);
    }
    anterior.current = value;
  }, [value]);
  function escolher(iso: string) {
    onChange(iso);
    set("");
    input.current?.setCustomValidity("");
    if (input.current) limparErroCampo(input.current);
    definirAberto(false);
  }
  function abrir(proximo: boolean) {
    if (proximo) {
      mudar(mes(value || local()));
      definirPortal(
        raiz.current?.closest<HTMLElement>("dialog[open]") ?? undefined,
      );
    }
    definirAberto(proximo);
  }
  return (
    <span className="campo-data" ref={raiz}>
      <Input
        ref={input}
        name={name}
        placeholder="DD/MM/AAAA"
        inputMode="numeric"
        required={required}
        value={parcial || dataBr(value)}
        onChange={(e) => {
          const texto = e.target.value
            .replace(/\D/g, "")
            .slice(0, 8)
            .replace(/^(\d{2})(\d)/, "$1/$2")
            .replace(/^(\d{2}\/\d{2})(\d)/, "$1/$2");
          const data = dataIso.safeParse(texto);
          e.target.setCustomValidity(
            texto && !data.success
              ? "Confira a data no formato DD/MM/AAAA."
              : "",
          );
          set(data.success ? "" : texto);
          onChange(data.data ?? "");
        }}
      />
      <Popover.Root open={aberto} onOpenChange={abrir}>
        <Popover.Trigger asChild>
          <Button type="button" aria-label="Escolher data">
            <CalendarDays />
          </Button>
        </Popover.Trigger>
        <Popover.Portal container={portal}>
          <Popover.Content
            className="calendario"
            align="end"
            sideOffset={8}
            collisionPadding={12}
            aria-label="Calendário"
          >
            <Calendar
              mode="single"
              required
              selected={value ? emData(value) : undefined}
              month={emData(periodo + "-01")}
              onMonthChange={(d) => mudar(mes(local(d)))}
              onSelect={(d) => {
                if (d) escolher(local(d));
              }}
            />
            <span className="par">
              <Button
                type="button"
                className="link"
                onClick={() => escolher(local())}
              >
                Hoje
              </Button>
              <Button type="button" onClick={() => definirAberto(false)}>
                Fechar
              </Button>
            </span>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </span>
  );
}
