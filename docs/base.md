# Instalar e restaurar o Sencia Clínica

## Instalação

- **Windows** — Abra o instalador `.exe` da versão para Windows e siga o assistente.
- **Mac** — Abra o `.dmg`, arraste o Sencia Clínica para Aplicativos e abra por lá. Se o sistema impedir a abertura da versão com assinatura local, confira a procedência do arquivo antes de usar **Ajustes do Sistema → Privacidade e Segurança → Abrir Mesmo Assim**.

Cada computador mantém seu próprio banco. Antes de inserir dados reais, ative o FileVault no Mac ou o BitLocker no Windows e teste a restauração com um cadastro fictício. O aplicativo não sincroniza o banco entre máquinas.

## Primeiro uso e cópias

1. Crie uma senha longa e exclusiva. Imprima o código de recuperação e guarde-o separado do computador. Ele aparece uma única vez. **Perder a senha e o código impede a recuperação dos dados.**
2. Em **Ajustes → Cópias de segurança**, escolha uma pasta reservada para as cópias. Pode ser em um disco externo ou numa pasta sincronizada. Mantenha o banco em uso na área local do aplicativo.
3. Clique em **Guardar cópia agora** e confira a data e a hora. Cada pasta `sencia-…` contém o banco cifrado `clinica.db` e `chaves.json`. Preserve os dois juntos. A pasta de destino deve estar disponível e gravável.
4. O aplicativo guarda as 30 cópias recentes, faz uma cópia diária quando aberto e salva alterações ao bloquear ou fechar normalmente. Se aparecer um aviso, confira o espaço e as permissões da pasta e refaça a cópia. Para bloquear, use **Ctrl+L** ou **Cmd+L**. O bloqueio também ocorre após dez minutos sem uso.

## Restauração e recuperação de senha

1. Em uma instalação nova, escolha **Restaurar uma cópia** na primeira tela. Se já houver um banco, desbloqueie o aplicativo e acesse **Ajustes → Restaurar cópia**.
2. Digite a senha que valia quando a cópia foi feita ou marque **Usar código de recuperação**. Selecione a pasta `sencia-…` desejada e confirme o nome antes de substituir os dados. O aplicativo valida a cópia e guarda uma cópia local do estado anterior na subpasta `seguranca` da área de dados.
3. Entre com a senha da cópia. Se precisar criar outra, escolha **Esqueci minha senha**, digite o código de recuperação e confirme a nova senha. Confira o cadastro e a agenda, escolha o destino das cópias na nova máquina e guarde uma nova cópia.

A área local fica em **Application Support** no Mac e **LocalAppData** no Windows, sob `com.antonioreis.mind-control-app/dados`. A versão de desenvolvimento usa uma pasta separada chamada `desenvolvimento`. PDF e CSV exportados ficam fora da proteção do banco. Guarde-os em local de acesso restrito.
