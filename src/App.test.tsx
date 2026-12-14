import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import App from "./App";

it("exibe a marca local e informa o limite da versão de desenvolvimento", () => {
  const html = renderToStaticMarkup(<App />);
  expect(html).toContain('alt="Sencia Clínica"');
  expect(html).toContain("logo-arco.svg");
  expect(html).toContain("Versão de desenvolvimento");
  expect(html).not.toMatch(/(?:src|href)="https?:/);
});
