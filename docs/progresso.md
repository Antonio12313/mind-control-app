# Retomada do Sencia Clínica

Branch de trabalho autorizada para envio e testes no GitHub em `testes/sencia-desktop`. Manter a main remota intacta, sem release. O proprietário dispensou novos pedidos de OK e pediu trabalho em paralelo. Consultar o PLANO.md fornecido em Downloads, CLAUDE.md e docs/inventario.md.

- Fase 0 salva em 126f2a8. Teste de compilação do SQLCipher e workflow em 76cfca4. O teste passou no Mac. Conferir a execução mais recente do GitHub Actions antes de entregar.
- Protótipo em docs/design com dados fictícios. Integração concluída em 9abe099. Nenhum dado real deve ser usado durante o desenvolvimento.
- Base em src-tauri/src e src/app/Base.tsx. Módulos em src/features. O contrato usa uma conexão SQLite e migração inicial única, datas ISO no banco, minutos desde meia-noite na agenda e centavos inteiros.
- Verificar `git status` antes de retomar. Preservar alterações locais. Rodar os comandos de CLAUDE.md, testes Rust e confirmar a abertura no Tauri. Verificar a cópia e a restauração com dados fictícios.
- Integração concluída: `main.tsx` usa `Base`; `App.tsx` liga Hoje, Agenda, Pacientes, Ficha, Dinheiro e Ajustes aos serviços reais. Criados busca global (Ctrl/Cmd+K), Ajustes de nome/CRP e tema persistido no banco. Removidos rascunhos duplicados de migration e dados fictícios não usados.
- Verificações após a integração: `lint`, `format:check`, `types:check`, 25 testes Vitest, Clippy e 4 testes Rust passaram. A janela abriu com `pnpm tauri dev`.
- Entrega conferida: `.dmg` local gerado com assinatura ad-hoc em `src-tauri/target/release/bundle/dmg/Sencia Clínica_0.1.0_aarch64.dmg`. GitHub Actions (execução 50515885555, commit 9abe099) passou no Windows e no macOS e gerou os artefatos `Sencia-Windows` (`.exe`) e `Sencia-macOS` (`.dmg`). Cópia e restauração são cobertas pelos testes Rust com banco SQLCipher real em pasta temporária e dados fictícios; o guia está em `docs/base.md`. Antes de dados reais, validar restauração manualmente seguindo o guia.
- Correção visual: o CSS global foi religado em `main.tsx` (`@/styles/app.css`); o bundle de produção voltou a incluir fontes, tokens e o layout aprovado. Gerar novamente o `.dmg` e os artefatos do GitHub Actions após esta correção.
