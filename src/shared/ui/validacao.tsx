import { useEffect } from "react";
import { ZodError } from "zod";

type Controle = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

type Alvo = {
  chave: HTMLElement;
  focar: HTMLElement;
  aria: HTMLElement[];
  classe: HTMLElement[];
  inserir: (erro: HTMLElement) => void;
};

const erros = new WeakMap<HTMLElement, { no: HTMLElement; alvo: Alvo }>();
const descricoes = new WeakMap<HTMLElement, string | null>();
const ativos = new Set<HTMLElement>();
let sequencia = 0;

export function mensagemValidade(el: Controle) {
  const v = el.validity;
  const select =
    el instanceof HTMLSelectElement ||
    el.classList.contains("select-validacao");
  const radio = el instanceof HTMLInputElement && el.type === "radio";
  if (v.valueMissing) {
    if (select || radio) return "Selecione uma opção.";
    if (el.closest(".campo-data")) return "Informe uma data.";
    if (el instanceof HTMLTextAreaElement) return "Preencha este campo.";
    return "Campo obrigatório.";
  }
  if (v.customError) return el.validationMessage || "Confira este campo.";
  if (v.typeMismatch) {
    if (el instanceof HTMLInputElement && el.type === "email")
      return "Informe um e-mail válido.";
    if (el instanceof HTMLInputElement && el.type === "url")
      return "Informe um endereço válido.";
    return "Informe um valor válido.";
  }
  if (v.patternMismatch) return el.title || "Confira o formato deste campo.";
  if (v.rangeUnderflow || v.rangeOverflow) {
    const min = el.getAttribute("min") ?? "";
    const max = el.getAttribute("max") ?? "";
    if (min && max) return `Informe um valor entre ${min} e ${max}.`;
    if (v.rangeUnderflow && min) return `Informe um valor a partir de ${min}.`;
    if (v.rangeOverflow && max) return `Informe um valor até ${max}.`;
    return "Valor fora do intervalo permitido.";
  }
  if (v.badInput || v.stepMismatch) return "Informe um número válido.";
  if (v.tooShort) {
    const min = el.getAttribute("minlength") ?? "";
    return min ? `Use pelo menos ${min} caracteres.` : "Texto muito curto.";
  }
  if (v.tooLong) return "Diminua o tamanho do texto.";
  return "Confira este campo.";
}

function comoControle(valor: EventTarget | Element | null | undefined) {
  if (
    valor instanceof HTMLInputElement ||
    valor instanceof HTMLTextAreaElement ||
    valor instanceof HTMLSelectElement
  )
    return valor;
  if (valor instanceof Element) {
    const interno = valor.querySelector<Controle>(
      "input:not([type=hidden]):not(.select-validacao), textarea, select",
    );
    if (interno) return interno;
  }
  return null;
}

function controleVisivel(el: Controle): Controle | null {
  if (el instanceof HTMLInputElement && el.type === "hidden") {
    const data = el.closest<HTMLElement>(".campo-data");
    if (data) {
      const visivel = data.querySelector<HTMLInputElement>(
        'input:not([type="hidden"])',
      );
      if (visivel) return visivel;
    }
    const anterior = el.previousElementSibling;
    if (
      anterior instanceof HTMLElement &&
      anterior.classList.contains("campo-data")
    ) {
      const visivel = anterior.querySelector<HTMLInputElement>(
        'input:not([type="hidden"])',
      );
      if (visivel) return visivel;
    }
    return null;
  }
  return el;
}

function descrever(bruto: Controle): Alvo | null {
  const el = controleVisivel(bruto);
  if (!el) return null;
  if (el.classList.contains("select-validacao")) {
    const raiz = el.closest<HTMLElement>(".select-raiz");
    const trigger = raiz?.querySelector<HTMLElement>(".select-trigger");
    if (!raiz || !trigger) return null;
    return {
      chave: raiz,
      focar: trigger,
      aria: [trigger],
      classe: [trigger],
      inserir: (erro) => raiz.appendChild(erro),
    };
  }
  if (
    el instanceof HTMLInputElement &&
    (el.type === "radio" || el.type === "checkbox")
  ) {
    const grupo =
      el.closest<HTMLElement>("fieldset") ??
      el.closest<HTMLElement>(".agenda-radios") ??
      el.parentElement;
    if (!grupo) return null;
    return {
      chave: grupo,
      focar: el,
      aria: [el],
      classe: [],
      inserir: (erro) => grupo.appendChild(erro),
    };
  }
  const moldura = el.closest<HTMLElement>(".campo-data, .campo-senha");
  if (moldura) {
    return {
      chave: moldura,
      focar: el,
      aria: [el],
      classe: [el],
      inserir: (erro) => moldura.insertAdjacentElement("afterend", erro),
    };
  }
  if (!el.parentElement) return null;
  return {
    chave: el,
    focar: el,
    aria: [el],
    classe: [el],
    inserir: (erro) => el.insertAdjacentElement("afterend", erro),
  };
}

function mostrarErro(bruto: Controle, texto: string) {
  const alvo = descrever(bruto);
  if (!alvo) return false;
  let registro = erros.get(alvo.chave);
  if (registro && !registro.no.isConnected) {
    erros.delete(alvo.chave);
    ativos.delete(alvo.chave);
    registro = undefined;
  }
  let no: HTMLElement;
  if (registro) {
    no = registro.no;
  } else {
    no = document.createElement("span");
    no.className = "campo-erro";
    no.id = `campo-erro-${++sequencia}`;
    alvo.inserir(no);
    erros.set(alvo.chave, { no, alvo });
    ativos.add(alvo.chave);
  }
  no.textContent = texto;
  for (const c of alvo.classe) c.classList.add("campo-invalido");
  for (const a of alvo.aria) {
    if (!descricoes.has(a))
      descricoes.set(a, a.getAttribute("aria-describedby"));
    const ids = (a.getAttribute("aria-describedby") ?? "")
      .split(/\s+/)
      .filter(Boolean);
    if (!ids.includes(no.id)) ids.push(no.id);
    a.setAttribute("aria-describedby", ids.join(" "));
    a.setAttribute("aria-invalid", "true");
  }
  return true;
}

function limparChave(chave: HTMLElement) {
  const registro = erros.get(chave);
  if (!registro) return;
  registro.no.remove();
  for (const c of registro.alvo.classe) c.classList.remove("campo-invalido");
  for (const a of registro.alvo.aria) {
    a.removeAttribute("aria-invalid");
    const original = descricoes.get(a);
    if (original) a.setAttribute("aria-describedby", original);
    else a.removeAttribute("aria-describedby");
    descricoes.delete(a);
  }
  erros.delete(chave);
  ativos.delete(chave);
}

export function marcarErroCampo(
  bruto: Element | null | undefined,
  texto: string,
) {
  const el = comoControle(bruto);
  if (!el) return false;
  if (!mostrarErro(el, texto)) return false;
  descrever(el)?.focar.focus();
  return true;
}

export function limparErroCampo(bruto: Element | null | undefined) {
  const el = comoControle(bruto);
  if (!el) return;
  const alvo = descrever(el);
  if (alvo) limparChave(alvo.chave);
}

export function limparErrosFormulario(form: HTMLFormElement) {
  for (const chave of [...ativos]) {
    if (!chave.isConnected) {
      ativos.delete(chave);
      erros.delete(chave);
      continue;
    }
    if (form.contains(chave)) limparChave(chave);
  }
}

const textoZod = (msg: string) =>
  /^[A-ZÁÉÍÓÚÂÊÔÃÕÇ]/.test(msg) &&
  !msg.startsWith("Invalid") &&
  !msg.startsWith("Too ")
    ? msg
    : "Confira este campo.";

export function marcarErroZod(
  form: HTMLFormElement,
  erro: unknown,
  campoPadrao?: string,
) {
  if (!(erro instanceof ZodError)) return false;
  const issue = erro.issues[0];
  if (!issue) return false;
  const texto = textoZod(issue.message);
  const primeiro = issue.path[0];
  if (typeof primeiro === "string" && primeiro) {
    const controle = form.querySelector(`[name="${CSS.escape(primeiro)}"]`);
    if (controle && marcarErroCampo(controle, texto)) return true;
  }
  if (campoPadrao) {
    const controle = form.querySelector(`[name="${CSS.escape(campoPadrao)}"]`);
    if (controle && marcarErroCampo(controle, texto)) return true;
  }
  return false;
}

export function ValidacaoCampos() {
  useEffect(() => {
    let primeiro: HTMLElement | null = null;
    let agendado = false;
    function focarPrimeiro() {
      agendado = false;
      const alvo = primeiro;
      primeiro = null;
      alvo?.focus();
    }
    function invalido(evento: Event) {
      const el = comoControle(evento.target);
      evento.preventDefault();
      if (!el) return;
      const alvo = descrever(el);
      if (!alvo) return;
      mostrarErro(el, mensagemValidade(el));
      if (!primeiro) {
        primeiro = alvo.focar;
        if (!agendado) {
          agendado = true;
          queueMicrotask(focarPrimeiro);
        }
      }
    }
    function editou(evento: Event) {
      const el = comoControle(evento.target);
      if (!el) return;
      if (el instanceof HTMLInputElement && el.type === "hidden") return;
      const alvo = descrever(el);
      if (!alvo) return;
      const registro = erros.get(alvo.chave);
      if (!registro) return;
      if (el.validity.valid) limparChave(alvo.chave);
      else registro.no.textContent = mensagemValidade(el);
    }
    document.addEventListener("invalid", invalido, true);
    document.addEventListener("input", editou);
    document.addEventListener("change", editou);
    return () => {
      document.removeEventListener("invalid", invalido, true);
      document.removeEventListener("input", editou);
      document.removeEventListener("change", editou);
    };
  }, []);
  return null;
}
