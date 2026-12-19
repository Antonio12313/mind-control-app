# Capturas de teste

Capturas feitas no modo de desenvolvimento com nomes e valores fictícios, usando o adaptador SQLite em memória (`src/dev/navegador.ts`). Não contêm dados reais.

- `hoje-1400x950.png` e `hoje-900x650.png`: tela Hoje em tema escuro.
- `anamnese-dark.png`: modal amplo da Anamnese com abas e dados fictícios.
- `ficha-dark.png`: ficha fictícia de paciente.
- `dinheiro-dark.png`: resumo financeiro fictício.

O modo de teste no navegador só é ativado com `pnpm dev` quando o app não está no Tauri; no aplicativo desktop o banco criptografado real continua sendo usado.
