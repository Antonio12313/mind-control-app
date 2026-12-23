import { expect, it } from "vitest";
import { lerZoom, passoDaTecla, proximoZoom } from "./zoom";

const tecla = (key: string, extra = {}) =>
  passoDaTecla({
    key,
    ctrlKey: true,
    metaKey: false,
    altKey: false,
    ...extra,
  });

it("muda o zoom em passos, respeita os limites e volta ao original", () => {
  expect(proximoZoom(100, "aumentar")).toBe(110);
  expect(proximoZoom(100, "diminuir")).toBe(90);
  expect(proximoZoom(200, "aumentar")).toBe(200);
  expect(proximoZoom(80, "diminuir")).toBe(80);
  expect(proximoZoom(175, "original")).toBe(100);
});

it("ignora um tamanho guardado inválido", () => {
  expect(lerZoom("125")).toBe(125);
  expect(lerZoom(null)).toBe(100);
  expect(lerZoom("900")).toBe(100);
});

it("reconhece os atalhos sem atrapalhar a digitação", () => {
  expect(tecla("=")).toBe("aumentar");
  expect(tecla("+")).toBe("aumentar");
  expect(tecla("-")).toBe("diminuir");
  expect(tecla("0")).toBe("original");
  expect(tecla("0", { ctrlKey: false })).toBeUndefined();
  expect(tecla("=", { altKey: true })).toBeUndefined();
});
