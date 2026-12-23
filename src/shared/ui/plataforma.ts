const mac =
  typeof navigator !== "undefined" &&
  /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

/** Label of the shortcut key on this computer. */
export const teclaComando = mac ? "⌘" : "Ctrl";
