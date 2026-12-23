# Sencia Clínica

Aplicativo local para uma psicóloga em um computador Windows ou macOS. Usar português simples. Explicar o que rodar e o que esperar. Trabalhar com pnpm, Tauri 2, React, TypeScript, Vite, Tailwind v4 e shadcn/ui com Radix.

## Como trabalhar

- Seguir o PLANO.md fornecido pelo proprietário, uma fase por vez. Antes de cada fase, reler no site de referência (`../mind-control-2`, somente leitura) os arquivos indicados em [docs/inventario.md](docs/inventario.md). Apresentar um plano curto de arquivos e decisões e esperar o OK.
- Perguntar sobre divergências e regras ausentes. Avisar antes de contornar incompatibilidades de bibliotecas. O inventário registra as decisões sobre humores e observações financeiras.
- Antes de escrever código, verificar simplicidade, legibilidade, manutenção, consistência e se há solução mais clara. Preferir nomes autoexplicativos. Comentar só quando necessário.
- Reutilizar componentes, serviços e tipos. Evitar duplicação. Justificar cada dependência. Preservar padrões e evitar grandes refatorações sem pedido.
- Ao terminar a fase, executar as verificações, informar o que passou e o que ficou sem teste, fazer um commit e parar. A Fase 0 requer revisão do inventário. A Fase 1 requer aprovação visual.

## Arquitetura e dados

- `src/app` concentra rotas, layout e bloqueio. `src/features` organiza hoje, agenda, pacientes, prontuario, dinheiro e ajustes. `src/shared` reúne UI, datas, dinheiro, banco e tipos. `src/styles` reúne estilos. O alias `@` aponta para `src`.
- Manter regras de negócio em serviços puros de TypeScript. A tela chama o serviço, que usa o repositório para acessar o banco. Reservar Rust para operações nativas, banco, chaves e backup.
- Validar formulários, parâmetros e arquivos com schemas Zod por entidade nos serviços. Repetir garantias importantes no SQLite com `NOT NULL`, `CHECK`, `UNIQUE` e chaves estrangeiras. Usar SQL parametrizado.
- Testar os serviços com Vitest e SQLite em memória, aplicando as mesmas migrations numeradas de `src-tauri/migrations`. Cada bug corrigido recebe um teste de regressão.
- Dinheiro em centavos inteiros. Datas locais em `DD/MM/YYYY` na interface, PDF e CSV, `YYYY-MM-DD` no banco. Usar `HH:mm` sem UTC e centralizar conversões em `shared/datas`. Evitar controles nativos de data que variam pelo sistema.
- Sem Docker. Zod substitui Form Requests. Na Fase 2, usar Argon2id para proteger a chave do banco e prever recuperação por código. Não guardar dados clínicos em logs, notificações, títulos ou localStorage. Não usar dados reais antes de validar a proteção e a restauração.
- Usar caminhos relativos e APIs de diretório do Tauri. Aplicativo offline, recursos locais e permissões mínimas. A única exceção de rede é a consulta de atualização no GitHub, feita pelo Rust e sem dados do usuário. Manter o desenho da marca em `marca/`. Usar Realizada e Convênio.
- Em fases de interface, conferir teclado, foco, movimento reduzido, temas, janela mínima de 900 × 650, larguras de 320 a 760 px (zoom, `src/styles/celular.css`), estados vazios, erros e carregamento.

## Comandos na raiz

| Comando                                                                          | O que verificar                                                                                          |
| -------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `pnpm install --frozen-lockfile`                                                 | Instala as versões do arquivo de dependências.                                                           |
| `pnpm tauri dev`                                                                 | Abre o app no desktop. O Vite local inicia junto na porta 1420. Feche a janela ou use Ctrl+C para parar. |
| `pnpm dev`                                                                       | Inicia somente a interface web local.                                                                    |
| `pnpm lint`                                                                      | ESLint sem avisos.                                                                                       |
| `pnpm format`                                                                    | Aplica a formatação do Prettier.                                                                         |
| `pnpm format:check`                                                              | Verifica formatação sem alterar arquivos.                                                                |
| `pnpm types:check`                                                               | Confere tipos da interface e da configuração do Vite.                                                    |
| `pnpm test`                                                                      | Executa Vitest uma vez.                                                                                  |
| `cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings` | Confere o código Rust e trata avisos como erros.                                                         |
| `pnpm build`                                                                     | Verifica tipos e compila a interface para `dist/`.                                                       |

São obrigatórios em cada fase lint, format:check, types:check, test, Clippy e abrir a janela com tauri dev. Atualizar este arquivo quando mudarem os comandos ou as regras.
