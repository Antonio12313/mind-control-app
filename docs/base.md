# Instalar e restaurar o Sencia Clínica

## Instalação

- **Windows** — Abra o instalador `.exe` da versão para Windows e siga o assistente. O instalador é leve: se o computador já tiver o WebView2 (padrão no Windows 11 e em Windows 10 atualizado), não baixa nada; se faltar, baixa automaticamente o WebView2 pela internet durante a instalação.
- **Mac** — Abra o `.dmg`, arraste o Sencia Clínica para Aplicativos e abra por lá. Se o sistema impedir a abertura da versão com assinatura local, confira a procedência do arquivo antes de usar **Ajustes do Sistema → Privacidade e Segurança → Abrir Mesmo Assim**.

Cada computador mantém seu próprio banco. Antes de inserir dados reais, ative o FileVault no Mac ou o BitLocker no Windows e teste a restauração com um cadastro fictício. O aplicativo não sincroniza o banco entre máquinas.

## Atualização automática

Ao entrar na conta, e a cada 6 horas com o aplicativo aberto, ele consulta o GitHub para saber se há versão nova. É o único acesso do aplicativo à internet, e nenhum dado de paciente é enviado. Sem internet, tudo continua funcionando e nenhum aviso aparece.

Quando houver versão nova, clique em **Atualizar agora** no aviso ou em **Ajustes → Atualizações**. O aplicativo baixa o arquivo, confere a assinatura, guarda a cópia pendente, fecha e abre de novo. Os dados ficam no lugar. A primeira versão com esse recurso (0.2.0) precisa ser instalada pelo instalador.

### Publicar uma versão nova

1. Atualize `version` no `package.json` (única fonte do número) e escreva as mudanças em `docs/novidades.md`, em linguagem simples.
2. Faça o commit, crie a tag com o mesmo número e envie: `git tag v0.2.1 && git push origin v0.2.1`.
3. O GitHub Actions (**Publicar versão**) testa, gera e assina os instaladores e deixa um rascunho em **Releases**.
4. Confira o rascunho e clique em **Publish release**. Só então os aplicativos instalados recebem o aviso.

A chave privada fica em `~/.tauri/sencia.key` e no segredo `TAURI_SIGNING_PRIVATE_KEY` do repositório. Nunca a envie ao Git. **Se ela for perdida, os aplicativos já instalados não aceitam mais atualizações** e será preciso reinstalar pelo instalador. Se o repositório virar privado, as atualizações param.

## Primeiro uso e cópias

1. Crie uma conta com nome, usuário e uma senha longa e exclusiva. Imprima o código de recuperação e guarde-o separado do computador. Ele aparece uma única vez. **Perder a senha e o código impede a recuperação dos dados daquela conta.**
2. Cada conta tem o próprio banco criptografado, com pacientes, agenda, prontuário e dinheiro separados. Para criar outra conta, escolha **Criar outra conta** na tela de entrada. Para trocar de conta, use **Sair / trocar** (ou **Ctrl/Cmd+L**) e escolha a conta desejada. Em **Ajustes** aparecem as contas cadastradas.
3. Em **Ajustes → Cópias de segurança**, escolha uma pasta reservada para as cópias. Pode ser em um disco externo ou numa pasta sincronizada. Mantenha o banco em uso na área local do aplicativo.
4. Clique em **Guardar cópia agora** e confira a data e a hora. Cada conta mantém suas próprias cópias em uma subpasta dentro da pasta escolhida (`contas/<identificador da conta>/sencia-…`), com limite de 30 cópias por conta. Cada pasta `sencia-…` contém o banco cifrado `clinica.db` e `chaves.json`. Preserve os dois juntos. A pasta de destino deve estar disponível e gravável. Cópias antigas feitas antes dessa organização continuam na pasta principal e podem ser restauradas normalmente.
5. O aplicativo guarda as 30 cópias recentes, faz uma cópia diária quando aberto e salva alterações ao bloquear ou fechar normalmente. Se aparecer um aviso, confira o espaço e as permissões da pasta e refaça a cópia. Para sair ou bloquear, use **Ctrl+L** ou **Cmd+L** ou **Sair / trocar**. O tempo de bloqueio por inatividade é configurável em **Ajustes** (padrão: 10 minutos).

## Restauração e recuperação de senha

1. Em uma instalação nova, escolha **Restaurar uma cópia** na tela de entrada. A cópia restaurada entra como uma nova conta; informe o nome da conta e um nome de usuário único para ela neste computador. Se já houver uma conta aberta, desbloqueie o aplicativo e acesse **Ajustes → Restaurar cópia** para substituir os dados dessa conta. Em **Ajustes → Conta** é possível alterar o nome e o usuário da conta atual (o usuário não pode repetir) e, com confirmação por usuário, senha e aviso final, excluir a conta aberta deste computador sem apagar as cópias externas.
2. A cópia não tem senha própria: digite a senha que a conta tinha quando a cópia foi feita ou marque **Usar código de recuperação** dessa conta. Selecione a pasta `sencia-…` desejada e confirme o nome antes de substituir os dados. O aplicativo valida a cópia e guarda uma cópia local do estado anterior na subpasta `seguranca` da conta.
3. Entre com a senha que a conta tinha quando a cópia foi feita. Se precisar criar outra, escolha **Esqueci minha senha**, digite o código de recuperação e confirme a nova senha. Confira o cadastro e a agenda, escolha o destino das cópias na nova máquina e guarde uma nova cópia.

Em **Ajustes → Conta → Alterar senha** é possível trocar a senha da conta atual informando a senha atual, a nova senha e a confirmação; o código de recuperação continua o mesmo e cópias feitas antes da troca continuam usando a senha antiga ou o código.

A área local fica em **Application Support** no Mac e **LocalAppData** no Windows, sob `com.antonioreis.mind-control-app/dados`. A versão de desenvolvimento usa uma pasta separada chamada `desenvolvimento`. PDF e CSV exportados ficam fora da proteção do banco. Guarde-os em local de acesso restrito.

O PDF do prontuário é salvo automaticamente na pasta **Downloads** (ou **Documentos**, se Downloads não estiver disponível) com o nome `sencia-prontuario-….pdf`; o aplicativo mostra o caminho salvo. O CSV financeiro continua usando a janela de escolha de arquivo. PDF e CSV ficam fora da proteção do banco criptografado; guarde-os em local de acesso restrito.
