import { it, expect } from "vitest";
import { dataIso, dataBr, local, mes, dia, idade } from "./index";
import { centavos, reais } from "../format";
it("datas locais, virada de mês e idade", () => {
  expect(local(new Date(2026, 11, 31, 23, 59))).toBe("2026-12-31");
  expect(dataIso.parse("29-02-2024")).toBe("2024-02-29");
  expect(dataIso.safeParse("29-02-2025").success).toBe(false);
  expect(dataBr(dia("2026-12-31", 1))).toBe("01-01-2027");
  expect(mes("2026-01", -1)).toBe("2025-12");
  expect(idade("2000-01-02", "2026-01-01")).toBe("25 anos");
  expect(idade("2000-01-02", "2026-01-02")).toBe("26 anos");
});
it("formata valores sem arredondar centavos", () => {
  expect(centavos.parse("1.234,56")).toBe(123456);
  expect(centavos.parse("89.99")).toBe(8999);
  expect(reais(123456)).toBe("R$ 1.234,56");
});
