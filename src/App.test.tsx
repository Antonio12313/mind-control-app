import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import App from "./App";
it("abre na tela Hoje sem recursos externos", () => {
  const html = renderToStaticMarkup(<App />);
  expect(html).toContain("Hoje");
  expect(html).toContain("Nova sessão");
  expect(html).not.toMatch(/(?:src|href)="https?:/);
});
