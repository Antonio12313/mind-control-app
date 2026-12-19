# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

Aplicativo desktop local em Tauri para Windows e macOS.

## Users

Psicólogas e psicólogos que atendem em consultório próprio, muitas vezes entre uma sessão e outra, com pouco tempo e às vezes com o paciente por perto. Cada profissional usa uma conta separada, com seus próprios pacientes, agenda, prontuário e finanças.

## Product Purpose

Substituir o sistema web antigo por um aplicativo offline que permite responder rapidamente “quem vem agora?”, “o que falta registrar?” e “como está o mês?”, mantendo o prontuário psicológico e o controle financeiro no mesmo lugar.

Sucesso significa conseguir conduzir o dia de atendimentos, registrar sessões e cobranças sem depender de internet, sem perder histórico clínico e sem misturar dados entre profissionais.

## Positioning

Um consultório completo e local-first para psicólogos: dados clínicos e financeiros criptografados no próprio computador, com contas independentes por profissional, registro de sessão em poucos cliques e controle de cobranças que nunca presume pagamento.

## Operating Context

- Uso diário em desktop, em janela de 900 × 650 ou maior.
- Rotina entre sessões: consultar a agenda do dia, concluir uma sessão, registrar a sessão, ver pendências e lançar recebimentos ou despesas.
- Dados de saúde mental sob sigilo profissional e LGPD; o banco em uso fica local e criptografado.
- Backup automático e manual para uma pasta escolhida pela profissional, com restauração validada por senha ou código de recuperação.
- O aplicativo não faz requisições de rede; fontes, ícones e recursos ficam empacotados.

## Capabilities and Constraints

- Stack: Tauri 2, React, TypeScript, Vite, Tailwind v4, shadcn/ui com Radix, SQLite com SQLCipher e Rust para operações nativas, banco, chaves e backup.
- Múltiplas contas locais: cada conta tem banco criptografado, senha e código de recuperação próprios; os dados não são compartilhados entre contas.
- Módulos: Hoje, Agenda, Pacientes, Prontuário, Dinheiro, Cartão parcelado e Ajustes.
- Prontuário com anamnese, registros de sessão, alertas de risco e exportação em PDF; financeiro com contas, transferências, categorias, contas fixas, cartão parcelado, recibos/notas e exportação CSV.
- Regras importantes: conflitos de agenda não podem se sobrepor; concluir sessão exige decidir como cobrar; nunca criar cobrança de R$ 0,00; preço é copiado no agendamento; paciente com histórico é arquivado, não apagado.
- Dinheiro sempre em centavos inteiros; datas exibidas em `DD/MM/AAAA`, armazenadas em `YYYY-MM-DD`; horários locais em `HH:mm`.
- Valores, nomes e prontuário nunca vão para logs, títulos de janela ou `localStorage`.
- Não portar autenticação web, 2FA, passkeys, e-mail, papéis/permissões de servidor, Docker, filas ou paginação de servidor.
- O Windows e o macOS são as únicas plataformas suportadas; não há sincronização entre computadores nem importação de dados do sistema antigo.

## Brand Commitments

- Nome: Sencia Clínica.
- A marca original está em `marca/` (`logo-circulo.svg`, `logo-arco.svg`, `simbolo-circulo.svg`, `simbolo-arco.svg`, `Sencia.pdf`); não redesenhar nem escrever “Sencia” com outra fonte.
- Usar os rótulos “Realizada” e “Convênio”.
- Voz em português simples, direta e acolhedora, sem jargão técnico.
- O aplicativo deve transmitir cuidado, discrição e calma, sem parecer um painel corporativo genérico.

## Evidence on Hand

- `PLANO.md` (fornecido em Downloads) com regras de negócio, modelo de dados e direção de design.
- `docs/inventario.md` com o mapeamento do sistema antigo e os 21 problemas conhecidos.
- `docs/design/` com capturas do protótipo de Hoje, Ficha e Dinheiro em tema claro e escuro, nos tamanhos 1470 × 956 e 900 × 650.
- `docs/base.md` com o guia de instalação, primeiro uso, backup e restauração.
- Marca em `marca/` e ícones gerados em `src-tauri/icons/`.
- Dados de teste são fictícios; não há dados reais de pacientes no repositório.

## Product Principles

1. **Sigilo antes de conveniência:** cada profissional tem sua própria conta e seus dados ficam criptografados no computador.
2. **A próxima ação em primeiro lugar:** a tela Hoje responde o que vem agora, o que falta registrar e quanto entrou no mês.
3. **Cobrança explícita:** o app nunca presume que uma sessão foi paga nem inventa valores.
4. **Histórico é permanente:** pacientes e prontuários são preservados por arquivamento e desfazer, não por exclusão silenciosa.
5. **Português claro:** frases curtas, botões com nomes previsíveis e estados vazios que dizem exatamente o próximo passo.

## Accessibility & Inclusion

- Teclado completo, foco visível e atalhos Ctrl/Cmd+K (busca) e Ctrl/Cmd+L (bloqueio).
- Respeitar `prefers-reduced-motion`; animação apenas quando explica uma mudança.
- Tema claro, escuro ou seguindo o sistema operacional.
- Não usar cor como único sinal: alertas sempre com ícone e texto.
- Layout funcional na janela mínima de 900 × 650, com barra lateral reduzida em telas estreitas.
- Datas e valores em formato brasileiro; textos da interface em português do Brasil.
