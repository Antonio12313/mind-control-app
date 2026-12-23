// getRandomValues also works on origins where randomUUID is unavailable.
export const novoId = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
