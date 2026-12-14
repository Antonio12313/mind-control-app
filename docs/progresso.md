# Retomada do Sencia Clínica

Branch de trabalho autorizada para envio e testes no GitHub em `testes/sencia-desktop`. Manter a main remota intacta, sem release. O proprietário dispensou novos pedidos de OK e pediu trabalho em paralelo. Consultar o PLANO.md fornecido em Downloads, CLAUDE.md e docs/inventario.md.

- Fase 0 salva em 126f2a8. Teste de compilação do SQLCipher e workflow em 76cfca4. O teste passou no Mac. Conferir a execução mais recente do GitHub Actions antes de entregar.
- Protótipo em docs/design com dados fictícios. Integração em andamento. Nenhum dado real deve ser usado durante o desenvolvimento.
- Base em src-tauri/src e src/app/Base.tsx. Módulos em src/features. O contrato usa uma conexão SQLite e migração inicial única, datas ISO no banco, minutos desde meia-noite na agenda e centavos inteiros.
- Verificar `git status` antes de retomar. Preservar alterações locais. Rodar os comandos de CLAUDE.md, testes Rust e confirmar a abertura no Tauri. Verificar a cópia e a restauração com dados fictícios.
