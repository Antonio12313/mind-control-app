import { expect, it } from "vitest";
import {
  formatarCpf,
  formatarHora,
  formatarMoeda,
  formatarTelefone,
} from "./campos";

it("aplica as máscaras de CPF, telefone, hora e dinheiro", () => {
  expect(formatarCpf("52998224725")).toBe("529.982.247-25");
  expect(formatarTelefone("82900000000")).toBe("(82) 90000-0000");
  expect(formatarTelefone("8233334444")).toBe("(82) 3333-4444");
  expect(formatarHora("0930")).toBe("09:30");
  expect(formatarMoeda("1234,5")).toBe("1.234,5");
  expect(formatarMoeda("1234")).toBe("1.234");
  expect(formatarMoeda("-10,00")).toBe("-10,00");
});
