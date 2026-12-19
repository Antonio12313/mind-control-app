import { useState, useRef, useEffect } from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { dataBr, dataIso, local, mes, dia, titulo } from "@/shared/datas";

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
  const popup = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const anterior = useRef(value);
  useEffect(() => {
    if (value && value !== anterior.current) {
      set("");
      input.current?.setCustomValidity("");
    }
    anterior.current = value;
  }, [value]);
  const primeiro = periodo + "-01";
  function escolher(iso: string) {
    onChange(iso);
    set("");
    input.current?.setCustomValidity("");
    popup.current?.close();
  }
  return (
    <span className="campo-data">
      <input
        ref={input}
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
      {name && <input type="hidden" name={name} value={value} />}
      <button
        type="button"
        aria-label="Escolher data"
        onClick={() => {
          mudar(mes(value || local()));
          popup.current?.showModal();
        }}
      >
        <CalendarDays />
      </button>
      <dialog className="calendario" ref={popup} aria-label="Calendário">
        <header>
          <button
            type="button"
            aria-label="Voltar mês"
            onClick={() => mudar(mes(periodo, -1))}
          >
            <ChevronLeft />
          </button>
          {titulo(primeiro, { month: "long", year: "numeric" })}
          <button
            type="button"
            aria-label="Avançar mês"
            onClick={() => mudar(mes(periodo, 1))}
          >
            <ChevronRight />
          </button>
        </header>
        <span className="grid grid-cols-7 text-center">
          {"DSTQQSS".split("").map((d, i) => (
            <small key={i}>{d}</small>
          ))}
          {Array.from({ length: 31 }, (_, i) => dia(primeiro, i))
            .filter((d) => d.startsWith(periodo))
            .map((d, i) => (
              <button
                key={d}
                type="button"
                style={
                  i
                    ? {}
                    : {
                        gridColumnStart:
                          new Date(primeiro + "T12:00").getDay() + 1,
                      }
                }
                className={d === value ? "primario" : ""}
                onClick={() => escolher(d)}
              >
                {i + 1}
              </button>
            ))}
        </span>
        <span className="par">
          <button
            type="button"
            className="link"
            onClick={() => escolher(local())}
          >
            Hoje
          </button>
          <button type="button" onClick={() => popup.current?.close()}>
            Fechar
          </button>
        </span>
      </dialog>
    </span>
  );
}
