# Revisão visual do protótipo

Capturas históricas de 14-12-2026 do protótipo da Fase 1, com nomes fictícios e relógio fixo, pelo Chromium em área de conteúdo de tela inteira (1470 × 956) e na dimensão mínima (900 × 650). Os dados ilustram os estados de cada tela. **Estas imagens ainda usam o formato antigo de data com hífen e rótulos do protótipo; o app atual usa `DD/MM/AAAA` e deve ser conferido diretamente na janela do Tauri.**

| Tela     | Ampla                                                               | Mínima                                                            |
| -------- | ------------------------------------------------------------------- | ----------------------------------------------------------------- |
| Hoje     | [Claro](hoje-1470-light.png) · [Escuro](hoje-1470-dark.png)         | [Claro](hoje-900-light.png) · [Escuro](hoje-900-dark.png)         |
| Ficha    | [Claro](ficha-1470-light.png) · [Escuro](ficha-1470-dark.png)       | [Claro](ficha-900-light.png) · [Escuro](ficha-900-dark.png)       |
| Dinheiro | [Claro](dinheiro-1470-light.png) · [Escuro](dinheiro-1470-dark.png) | [Claro](dinheiro-900-light.png) · [Escuro](dinheiro-900-dark.png) |

A régua deixa claros os intervalos, mas a ação Ver ficha quebra em duas linhas na janela mínima. Na integração, manter a ação em uma linha, encurtar a identificação de sessões breves e aproximar a rolagem do horário atual. A ficha mantém o alerta junto ao nome e o texto legível, embora a primeira anotação ocupe boa parte da janela pequena. No financeiro, os valores ficam alinhados e a lista exige rolagem na altura mínima. Manter navegação por teclado e texto junto à cor de atraso.
