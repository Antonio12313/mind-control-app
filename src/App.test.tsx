import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import App from "./App";
it("exibe a agenda fictícia com recursos locais", () => {
  const html = renderToStaticMarkup(<App />);
  expect(html).toContain("Agenda do dia");
  expect(html).not.toMatch(/(?:src|href)="https?:/);
});
