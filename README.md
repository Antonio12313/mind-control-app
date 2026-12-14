# Sencia Clínica

Aplicativo de consultório para macOS e Windows em preparação. A Fase 0 abre [uma tela com a marca](docs/fase-0-macos.png). Os cadastros e o banco de dados ainda serão implementados.

## Abrir no computador de desenvolvimento

Com Node.js, pnpm, Rust e as ferramentas locais do Tauri instaladas, execute na raiz do projeto.

```sh
pnpm install --frozen-lockfile
pnpm tauri dev
```

Na primeira vez, a compilação do Rust pode demorar. A janela mostra a logo e o aviso de desenvolvimento. Para encerrar, feche a janela ou pressione Ctrl+C no terminal.

O [inventário do site](docs/inventario.md) reúne as regras, os 21 problemas e os destinos no aplicativo. Consulte [CLAUDE.md](CLAUDE.md) para as verificações de cada fase.

## Ferramentas

Tailwind e o plugin do Vite compilam os estilos. O componente Separator do shadcn/ui usa Radix. O utilitário `cn` combina classes com `clsx` e resolve conflitos com `tailwind-merge`. ESLint com TypeScript e React Hooks verifica o código, Prettier padroniza os arquivos e Vitest testa a tela inicial. Os tipos do Node permitem validar a configuração do Vite.

O PNG original e os quatro SVGs estão em `marca/`. Os ícones de desktop foram gerados com `pnpm tauri icon marca/icone-app-1024.png` em pasta temporária, copiando somente os PNGs de desktop, ICO e ICNS para `src-tauri/icons/`. O favicon usa o PNG de 32 pixels.
