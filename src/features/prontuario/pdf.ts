import { PDFDocument, StandardFonts, PageSizes, rgb } from "pdf-lib";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { z } from "zod";
import { dataBr, idade, local } from "@/shared/datas";
import type { Paciente } from "../pacientes/schema";
import { profissional } from "./repository";
import { resumo, type Prontuario } from "./service";

export async function gerarPdf(p: Paciente, prontuario: Prontuario) {
  const config = z
    .object({ nome: z.string(), crp: z.string() })
    .parse(await profissional());
  const doc = await PDFDocument.create();
  const fonte = await doc.embedFont(StandardFonts.TimesRoman);
  const titulo = await doc.embedFont(StandardFonts.HelveticaBold);
  const suportados = new Set(fonte.getCharacterSet());
  const margem = 50;
  const novaPagina = () => {
    const pagina = doc.addPage(PageSizes.A4);
    pagina.drawText("SIGILOSO     /     Prontuário psicológico", {
      x: margem,
      y: 794,
      size: 12,
      font: titulo,
      color: rgb(0.58, 0.28, 0.19),
    });
    pagina.drawText(
      "Uso restrito    ·    " +
        dataBr(local()) +
        "    ·    Página " +
        doc.getPageCount(),
      { x: margem, y: 30, font: fonte, size: 10 },
    );
    return pagina;
  };
  let pagina = novaPagina(),
    y = 760;
  function escrever(texto: string, cabecalho = false) {
    const font = cabecalho ? titulo : fonte,
      size = cabecalho ? 12 : 11;
    const imprimir = (linha: string) => {
      if (y < 60) {
        pagina = novaPagina();
        y = 760;
      }
      pagina.drawText(linha, { x: margem, y, font, size });
      y -= 16;
    };
    for (const paragrafo of texto.normalize("NFC").split(/\r?\n/)) {
      let linha = "";
      for (const parte of paragrafo.split(/\s+/)) {
        const palavra = Array.from(parte, (c) =>
          suportados.has(c.codePointAt(0)!)
            ? c
            : "[U+" + c.codePointAt(0)!.toString(16).toUpperCase() + "]",
        ).join("");
        const completa = linha ? linha + " " + palavra : palavra;
        if (font.widthOfTextAtSize(completa, size) <= 495) {
          linha = completa;
          continue;
        }
        if (linha) imprimir(linha);
        linha = "";
        for (const c of palavra) {
          if (font.widthOfTextAtSize(linha + c, size) > 495) {
            imprimir(linha);
            linha = "";
          }
          linha += c;
        }
      }
      imprimir(linha);
    }
    y -= 5;
  }
  escrever("Identificação", true);
  if (config.nome || config.crp)
    escrever(
      [config.nome, config.crp && "CRP " + config.crp]
        .filter(Boolean)
        .join(" · "),
    );
  escrever(
    [
      p.nome,
      p.nome_social,
      p.nascimento && dataBr(p.nascimento),
      idade(p.nascimento, local()),
    ]
      .filter(Boolean)
      .join(" · "),
  );
  const a = prontuario.anamnese;
  if (a) {
    escrever(a.rascunho ? "Anamnese em elaboração" : "Anamnese", true);
    for (const [campo, valor] of resumo(a)) escrever(campo + " · " + valor);
  }
  if (prontuario.avaliacoes.length)
    escrever("Avaliações de risco de suicídio", true);
  for (const v of prontuario.avaliacoes) {
    escrever(dataBr(v.data) + " · " + v.nivel, true);
    if (v.observado) escrever("Observado · " + v.observado);
    if (v.conduta) escrever("Conduta · " + v.conduta);
    if (v.editado_em)
      escrever("Editado em " + dataBr(v.editado_em.slice(0, 10)));
  }
  escrever("Registros de sessão", true);
  for (const r of prontuario.registros) {
    escrever(dataBr(r.data) + " · " + r.demanda, true);
    if (r.chegou) escrever("Chegou · " + r.chegou);
    if (r.humor) escrever("Humor · " + r.humor);
    if (r.saiu) escrever("Saiu · " + r.saiu);
    if (r.anotacoes) escrever(r.anotacoes);
    if (r.retomar) escrever("Retomar na próxima sessão · " + r.retomar);
    if (r.editado_em)
      escrever("Editado em " + dataBr(r.editado_em.slice(0, 10)));
  }
  return doc.save();
}

export async function exportar(p: Paciente, dados: Prontuario) {
  const pdf = await gerarPdf(p, dados);
  if (isTauri())
    return invoke<string>("exportar_pdf", { bytes: Array.from(pdf) });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([new Uint8Array(pdf)], { type: "application/pdf" }),
  );
  a.download = "prontuario.pdf";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  return "Downloads/prontuario.pdf";
}
