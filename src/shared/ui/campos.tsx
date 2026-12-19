import { useState } from "react";
import { Input } from "./form";

const digitos = (v: string) => v.replace(/\D/g, "");

const cpfValido = (valor: string) => {
  const cpf = digitos(valor);
  if (cpf.length !== 11 || /^(\d)\1{10}$/.test(cpf)) return false;
  return [9, 10].every((i) => {
    const soma = [...cpf.slice(0, i)].reduce(
      (total, d, k) => total + Number(d) * (i + 1 - k),
      0,
    );
    return ((soma * 10) % 11) % 10 === Number(cpf[i]);
  });
};

export const formatarCpf = (valor: string) => {
  let v = digitos(valor).slice(0, 11);
  if (v.length > 3) v = v.replace(/^(\d{3})(\d)/, "$1.$2");
  if (v.length > 7) v = v.replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3");
  if (v.length > 9)
    v = v.replace(/^(\d{3})\.(\d{3})\.(\d{3})(\d)/, "$1.$2.$3-$4");
  return v;
};

export const formatarTelefone = (valor: string) => {
  const d = digitos(valor).slice(0, 11);
  if (!d) return "";
  if (d.length <= 2) return `(${d}`;
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10)
    return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
};

export const formatarHora = (valor: string) => {
  const d = digitos(valor).slice(0, 4);
  return d.length > 2 ? d.slice(0, 2) + ":" + d.slice(2) : d;
};

export const formatarMoeda = (valor: string) => {
  const negativo = valor.trim().startsWith("-");
  const v = valor.replace(/[^\d,]/g, "");
  const partes = v.split(",");
  const inteiro = (partes[0] ?? "").replace(/^0+(?=\d)/, "").slice(0, 7);
  const fracao = partes.slice(1).join("").slice(0, 2);
  const inteiroFmt = inteiro ? Number(inteiro).toLocaleString("pt-BR") : "";
  const resultado = v.includes(",") ? inteiroFmt + "," + fracao : inteiroFmt;
  return (negativo ? "-" : "") + resultado;
};

export const moedaInicial = (centavos: number | null | undefined) =>
  centavos == null
    ? ""
    : formatarMoeda(
        (centavos < 0 ? "-" : "") +
          Math.floor(Math.abs(centavos) / 100) +
          "," +
          String(Math.abs(centavos) % 100).padStart(2, "0"),
      );

export function CampoCPF({
  nome,
  inicial,
  required,
  autoFocus,
}: {
  nome: string;
  inicial?: string | null;
  required?: boolean;
  autoFocus?: boolean;
}) {
  const [valor, definir] = useState(formatarCpf(inicial ?? ""));
  return (
    <Input
      name={nome}
      value={valor}
      onChange={(e) => {
        e.target.setCustomValidity("");
        definir(formatarCpf(e.target.value));
      }}
      onBlur={(e) =>
        e.target.setCustomValidity(
          !valor || cpfValido(valor) ? "" : "Confira os dígitos do CPF.",
        )
      }
      inputMode="numeric"
      placeholder="000.000.000-00"
      pattern="\d{3}\.\d{3}\.\d{3}-\d{2}"
      title="Digite os 11 dígitos do CPF."
      required={required}
      autoFocus={autoFocus}
      autoComplete="off"
    />
  );
}

export function CampoTelefone({
  nome,
  inicial,
  autoFocus,
}: {
  nome: string;
  inicial?: string | null;
  autoFocus?: boolean;
}) {
  const [valor, definir] = useState(formatarTelefone(inicial ?? ""));
  return (
    <Input
      name={nome}
      value={valor}
      onChange={(e) => {
        e.target.setCustomValidity("");
        definir(formatarTelefone(e.target.value));
      }}
      onBlur={(e) => {
        const n = digitos(valor).length;
        e.target.setCustomValidity(
          !valor || n === 10 || n === 11 ? "" : "Informe telefone com DDD.",
        );
      }}
      inputMode="tel"
      placeholder="(00) 00000-0000"
      autoFocus={autoFocus}
      autoComplete="off"
    />
  );
}

export function CampoHora({
  nome,
  inicial = "09:00",
  required = true,
}: {
  nome: string;
  inicial?: string;
  required?: boolean;
}) {
  const [valor, definir] = useState(formatarHora(inicial));
  return (
    <Input
      name={nome}
      value={valor}
      onChange={(e) => definir(formatarHora(e.target.value))}
      inputMode="numeric"
      placeholder="HH:mm"
      pattern="([01][0-9]|2[0-3]):[0-5][0-9]"
      title="Use o formato HH:mm, por exemplo 09:30."
      required={required}
      autoComplete="off"
    />
  );
}

export function CampoMoeda({
  nome = "valor",
  inicial,
  rotulo,
  required = true,
  permiteNegativo = false,
  valor: controlado,
  onChange,
}: {
  nome?: string;
  inicial?: number | null;
  rotulo: string;
  required?: boolean;
  permiteNegativo?: boolean;
  valor?: string;
  onChange?: (valor: string) => void;
}) {
  const [interno, definirInterno] = useState(moedaInicial(inicial));
  const valor = controlado ?? interno;
  return (
    <label>
      {rotulo}
      <Input
        name={nome}
        value={valor}
        onChange={(e) => {
          const texto = permiteNegativo
            ? e.target.value
            : e.target.value.replace(/^-/, "");
          const formatado = formatarMoeda(texto);
          if (onChange) onChange(formatado);
          else definirInterno(formatado);
        }}
        inputMode="decimal"
        placeholder="0,00"
        required={required}
        autoComplete="off"
      />
    </label>
  );
}
