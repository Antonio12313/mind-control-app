import { Button } from "@/shared/ui/button";
import { useEffect, useState, type FormEvent } from "react";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { confirmar } from "@/shared/confirmar";
import { Atualizacoes } from "@/app/Atualizacao";
import { Seguranca } from "@/app/Base";
import { Input } from "@/shared/ui/form";
import { TutorialAjustes } from "@/features/tutorial/Tutorial";
import { TamanhoTela } from "@/shared/ui/TamanhoTela";
import {
  limparErrosFormulario,
  marcarErroCampo,
  marcarErroZod,
} from "@/shared/ui/validacao";
import { alterarSenhaConta, contaDados } from "@/shared/conta";
import { mensagem } from "@/features/pacientes/schema";
import { carregarProfissional, salvarProfissional } from "./service";

type Profissional = { nome: string; crp: string; tempo_bloqueio: number };
type Conta = { id: string; nome: string; usuario: string };

function SenhaAjustes() {
  const [senhaAtual, definirSenhaAtual] = useState("");
  const [nova, definirNova] = useState("");
  const [confirmacao, definirConfirmacao] = useState("");
  const [erro, avisar] = useState("");
  const [salvo, confirmarSalvo] = useState(false);
  const [ocupado, aguarde] = useState(false);

  if (!isTauri()) return null;

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (ocupado) return;
    const form = e.currentTarget;
    limparErrosFormulario(form);
    aguarde(true);
    avisar("");
    confirmarSalvo(false);
    try {
      const dados = alterarSenhaConta.parse({
        senha_atual: senhaAtual,
        nova,
        confirmacao,
      });
      await invoke("alterar_senha", {
        atual: dados.senha_atual,
        nova: dados.nova,
      });
      definirSenhaAtual("");
      definirNova("");
      definirConfirmacao("");
      confirmarSalvo(true);
    } catch (error) {
      if (!marcarErroZod(form, error)) {
        const texto = typeof error === "string" ? error : "";
        if (texto.includes("atual") || texto.includes("incorreta")) {
          if (
            !marcarErroCampo(form.querySelector('[name="senha_atual"]'), texto)
          )
            avisar(texto);
        } else if (texto.includes("senha") || texto.includes("diferente")) {
          if (!marcarErroCampo(form.querySelector('[name="nova"]'), texto))
            avisar(texto);
        } else {
          avisar(mensagem(error));
        }
      }
    } finally {
      aguarde(false);
    }
  }

  return (
    <section className="painel base-config">
      <h2>Alterar senha</h2>
      <form className="grid gap-4" onSubmit={enviar} autoComplete="off">
        <p>
          O código de recuperação continua o mesmo. As cópias de segurança
          feitas antes da troca continuam abrindo com a senha antiga ou com o
          código de recuperação.
        </p>
        <label>
          Senha atual
          <Input
            name="senha_atual"
            type="password"
            value={senhaAtual}
            onChange={(e) => definirSenhaAtual(e.target.value)}
            required
            autoComplete="off"
          />
        </label>
        <label>
          Nova senha
          <Input
            name="nova"
            type="password"
            value={nova}
            onChange={(e) => definirNova(e.target.value)}
            required
            autoComplete="new-password"
          />
        </label>
        <label>
          Confirme a nova senha
          <Input
            name="confirmacao"
            type="password"
            value={confirmacao}
            onChange={(e) => definirConfirmacao(e.target.value)}
            required
            autoComplete="new-password"
          />
        </label>
        {erro && (
          <p role="alert" className="alerta">
            {erro}
          </p>
        )}
        {salvo && <p role="status">Senha alterada.</p>}
        <Button className="primario" disabled={ocupado}>
          {ocupado ? "Salvando…" : "Alterar senha"}
        </Button>
      </form>
    </section>
  );
}

function ContaAjustes() {
  const [conta, definir] = useState<Conta>();
  const [nome, definirNome] = useState("");
  const [usuario, definirUsuario] = useState("");
  const [erro, avisar] = useState("");
  const [salvo, confirmarSalvo] = useState(false);
  const [ocupado, aguarde] = useState(false);
  const [excluindo, definirExcluindo] = useState(false);
  const [confirmacaoExclusao, definirConfirmacaoExclusao] = useState("");
  const [senhaExclusao, definirSenhaExclusao] = useState("");
  const [ciente, definirCiente] = useState(false);
  const [erroExclusao, avisarExclusao] = useState("");
  const [ocupadoExclusao, aguardeExclusao] = useState(false);

  useEffect(() => {
    if (!isTauri()) return;
    void invoke<Conta>("conta_atual").then(
      (atual) => {
        definir(atual);
        definirNome(atual.nome);
        definirUsuario(atual.usuario);
      },
      () => avisar("Não foi possível carregar os dados da conta."),
    );
  }, []);

  if (!isTauri()) return null;

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (ocupado) return;
    const form = e.currentTarget;
    limparErrosFormulario(form);
    aguarde(true);
    avisar("");
    confirmarSalvo(false);
    try {
      const campos = contaDados.parse({ nome, usuario });
      const atual = await invoke<Conta>("atualizar_conta", campos);
      definir(atual);
      definirNome(atual.nome);
      definirUsuario(atual.usuario);
      confirmarSalvo(true);
    } catch (error) {
      if (!marcarErroZod(form, error)) {
        const texto = typeof error === "string" ? error : "";
        if (texto.includes("usuário")) {
          if (marcarErroCampo(form.querySelector('[name="usuario"]'), texto))
            avisar("");
          else avisar(texto);
        } else if (texto.includes("nome")) {
          if (marcarErroCampo(form.querySelector('[name="nome"]'), texto))
            avisar("");
          else avisar(texto);
        } else avisar(mensagem(error));
      }
    } finally {
      aguarde(false);
    }
  }

  async function excluir(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (ocupadoExclusao || !conta) return;
    const form = e.currentTarget;
    limparErrosFormulario(form);
    avisarExclusao("");
    if (confirmacaoExclusao.trim() !== conta.usuario) {
      marcarErroCampo(
        form.querySelector('[name="confirmacao"]'),
        `Digite exatamente o usuário @${conta.usuario}.`,
      );
      return;
    }
    if (!ciente) return;
    if (
      !(await confirmar(
        `Excluir definitivamente a conta "${conta.nome}" (@${conta.usuario})? Todos os dados desta conta neste computador serão apagados. As cópias de segurança da sua pasta de backup não serão apagadas.`,
      ))
    )
      return;
    aguardeExclusao(true);
    try {
      await invoke("excluir_conta", {
        confirmacao: confirmacaoExclusao.trim(),
        senha: senhaExclusao,
      });
      window.location.reload();
    } catch (error) {
      const texto = typeof error === "string" ? error : "";
      if (texto.includes("Senha")) {
        if (!marcarErroCampo(form.querySelector('[name="senha"]'), texto))
          avisarExclusao(texto);
      } else if (texto.includes("usuário")) {
        if (!marcarErroCampo(form.querySelector('[name="confirmacao"]'), texto))
          avisarExclusao(texto);
      } else {
        avisarExclusao(mensagem(error));
      }
      aguardeExclusao(false);
    }
  }

  function cancelarExclusao() {
    definirExcluindo(false);
    definirConfirmacaoExclusao("");
    definirSenhaExclusao("");
    definirCiente(false);
    avisarExclusao("");
  }

  return (
    <>
      <section className="painel base-config">
        <h2>Conta</h2>
        {conta ? (
          <form className="grid gap-4" onSubmit={enviar} autoComplete="off">
            <p>
              Ajuste o nome e o usuário desta conta. O nome pode ser igual ao de
              outra conta, mas o usuário precisa ser único.
            </p>
            <label>
              Nome da conta
              <Input
                name="nome"
                value={nome}
                onChange={(e) => definirNome(e.target.value)}
                maxLength={120}
                required
                autoComplete="off"
              />
            </label>
            <label>
              Usuário
              <Input
                name="usuario"
                value={usuario}
                onChange={(e) => definirUsuario(e.target.value)}
                maxLength={60}
                required
                autoComplete="off"
              />
            </label>
            {erro && (
              <p role="alert" className="alerta">
                {erro}
              </p>
            )}
            {salvo && <p role="status">Conta atualizada.</p>}
            <Button className="primario" disabled={ocupado}>
              {ocupado ? "Salvando…" : "Salvar conta"}
            </Button>
          </form>
        ) : erro ? (
          <p role="alert" className="alerta">
            {erro}
          </p>
        ) : (
          <p role="status">Carregando conta…</p>
        )}
      </section>
      <SenhaAjustes />
      {conta && (
        <section className="painel base-config conta-exclusao">
          <h2>Excluir conta</h2>
          {!excluindo ? (
            <>
              <p>
                Apaga permanentemente os dados da conta que está aberta agora (
                <strong>{conta.nome}</strong> · @{conta.usuario}) neste
                computador. As cópias de segurança da sua pasta de backup não
                são apagadas, mas não é possível desfazer a exclusão.
              </p>
              <div>
                <Button
                  type="button"
                  className="contorno conta-excluir"
                  onClick={() => {
                    definirExcluindo(true);
                    avisarExclusao("");
                  }}
                >
                  Excluir conta
                </Button>
              </div>
            </>
          ) : (
            <form className="grid gap-4" onSubmit={excluir} autoComplete="off">
              <p>
                <strong>Atenção:</strong> todos os pacientes, a agenda, o
                prontuário e o financeiro desta conta serão apagados deste
                computador. Esta ação não pode ser desfeita.
              </p>
              <label>
                Digite o usuário <strong>@{conta.usuario}</strong> para
                confirmar
                <Input
                  name="confirmacao"
                  value={confirmacaoExclusao}
                  onChange={(e) => definirConfirmacaoExclusao(e.target.value)}
                  autoFocus
                  required
                  autoComplete="off"
                />
              </label>
              <label>
                Senha da conta
                <Input
                  name="senha"
                  type="password"
                  value={senhaExclusao}
                  onChange={(e) => definirSenhaExclusao(e.target.value)}
                  required
                  autoComplete="off"
                />
              </label>
              <fieldset className="conta-ciencia">
                <label>
                  <input
                    type="checkbox"
                    name="ciente"
                    required
                    checked={ciente}
                    onChange={(e) => definirCiente(e.target.checked)}
                  />
                  <span>
                    Entendo que esta ação é permanente e que os dados desta
                    conta neste computador serão apagados.
                  </span>
                </label>
              </fieldset>
              {erroExclusao && (
                <p role="alert" className="alerta">
                  {erroExclusao}
                </p>
              )}
              <div className="flex flex-wrap gap-3">
                <Button
                  className="excluir-confirmar"
                  disabled={ocupadoExclusao}
                >
                  {ocupadoExclusao ? "Excluindo…" : "Excluir definitivamente"}
                </Button>
                <Button
                  type="button"
                  className="contorno"
                  disabled={ocupadoExclusao}
                  onClick={cancelarExclusao}
                >
                  Cancelar
                </Button>
              </div>
            </form>
          )}
        </section>
      )}
    </>
  );
}

export function Ajustes({ oculto = false }: { oculto?: boolean }) {
  const [dados, definir] = useState<Profissional>();
  const [erro, avisar] = useState("");
  const [salvo, confirmar] = useState(false);
  const [ocupado, aguarde] = useState(false);

  useEffect(() => {
    let ativo = true;
    carregarProfissional().then(
      (valor) => {
        if (ativo) definir(valor);
      },
      () => {
        if (ativo) avisar("Não foi possível abrir os ajustes.");
      },
    );
    return () => {
      ativo = false;
    };
  }, []);

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (ocupado) return;
    const form = e.currentTarget;
    limparErrosFormulario(form);
    aguarde(true);
    avisar("");
    confirmar(false);
    try {
      const campos = Object.fromEntries(new FormData(form));
      await salvarProfissional(campos);
      window.dispatchEvent(new Event("sencia-config"));
      confirmar(true);
    } catch (error) {
      if (!marcarErroZod(form, error)) avisar(mensagem(error));
    } finally {
      aguarde(false);
    }
  }

  return (
    <>
      <header className="topo">
        <div>
          <h1>Ajustes</h1>
          <p>
            Dados da profissional, da conta e cópias de segurança do
            consultório.
          </p>
        </div>
      </header>
      {oculto ? (
        <div className="painel">
          <p>
            Nome, CRP e conta estão ocultos pelo modo de privacidade. Mostre os
            nomes e valores para editar os ajustes.
          </p>
        </div>
      ) : !dados ? (
        erro ? (
          <div className="painel">
            <p role="alert" className="alerta">
              {erro}
            </p>
            <Button
              className="contorno"
              onClick={() => {
                avisar("");
                void carregarProfissional().then(definir, () =>
                  avisar("Não foi possível abrir os ajustes."),
                );
              }}
            >
              Tentar novamente
            </Button>
          </div>
        ) : (
          <p role="status">Carregando ajustes…</p>
        )
      ) : (
        <form className="painel grid gap-4" onSubmit={enviar}>
          <h2>Profissional</h2>
          <label>
            Nome profissional
            <Input
              name="nome"
              defaultValue={dados.nome}
              maxLength={255}
              autoComplete="off"
            />
          </label>
          <label>
            CRP
            <Input
              name="crp"
              defaultValue={dados.crp}
              maxLength={60}
              autoComplete="off"
            />
          </label>
          <label>
            Bloqueio automático por inatividade (minutos)
            <Input
              name="tempo_bloqueio"
              type="number"
              min={1}
              max={120}
              required
              defaultValue={dados.tempo_bloqueio}
            />
          </label>
          {erro && (
            <p role="alert" className="alerta">
              {erro}
            </p>
          )}
          {salvo && <p role="status">Ajustes salvos.</p>}
          <Button className="primario" disabled={ocupado}>
            {ocupado ? "Salvando…" : "Salvar ajustes"}
          </Button>
        </form>
      )}
      <TutorialAjustes />
      <TamanhoTela />
      {!oculto && <ContaAjustes />}
      <Seguranca />
      <Atualizacoes />
    </>
  );
}
