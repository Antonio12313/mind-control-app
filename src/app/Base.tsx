import { Button } from "@/shared/ui/button";
import { invoke, isTauri } from "@tauri-apps/api/core";
import {
  useCallback,
  useEffect,
  useState,
  type ReactNode,
  type FormEvent,
} from "react";
import { z } from "zod";
import { CircleAlert, LockKeyhole, Printer } from "lucide-react";
import { confirmar } from "@/shared/confirmar";
import { dataBr, hora, local } from "@/shared/datas";
import { Select } from "@/shared/ui/select";
import { contaDados, nomeConta, novaSenha, usuarioConta } from "@/shared/conta";
import { CampoSenha } from "@/shared/ui/CampoSenha";
import { Input } from "@/shared/ui/form";
import {
  limparErroCampo,
  limparErrosFormulario,
  marcarErroCampo,
  marcarErroZod,
} from "@/shared/ui/validacao";
import { AvisoAtualizacao } from "./Atualizacao";
import "./base.css";

const contaSchema = z.object({
  id: z.string().min(1),
  nome: z.string().min(1),
  usuario: z.string().min(1),
});
type Conta = z.infer<typeof contaSchema>;
const listaContas = z.array(contaSchema);

const destino = z.object({
  pasta: z.string().nullable(),
  ultima: z.number().int().nullable(),
  falha: z.boolean(),
});
type Destino = z.infer<typeof destino>;

const segredo = z
  .string()
  .refine((s) => !!s.trim(), "Preencha a senha ou o código de recuperação.")
  .refine(
    (s) => new TextEncoder().encode(s).length <= 1024,
    "O código é muito longo.",
  );

const novaConta = z
  .object({
    nome: nomeConta,
    usuario: usuarioConta,
    nova: novaSenha,
    confirmacao: z.string(),
  })
  .refine((d) => d.nova === d.confirmacao, {
    message: "As senhas não coincidem.",
    path: ["confirmacao"],
  });

const recuperarAcesso = z
  .object({
    segredo,
    nova: novaSenha,
    confirmacao: z.string(),
  })
  .refine((d) => d.nova === d.confirmacao, {
    message: "As senhas não coincidem.",
    path: ["confirmacao"],
  });

const lerDestino = async () => destino.parse(await invoke("destino"));
const mensagem = (erro: unknown) =>
  erro instanceof z.ZodError
    ? erro.issues[0].message
    : typeof erro === "string"
      ? erro
      : "Não consegui concluir. Tente novamente.";

type Tela =
  | "carregando"
  | "criar"
  | "entrar"
  | "recuperar"
  | "codigo"
  | "aberto"
  | "restaurar";

function Aviso({ texto }: { texto: string }) {
  return texto ? (
    <p role="alert" className="base-aviso">
      <CircleAlert />
      {texto}
    </p>
  ) : null;
}

function Restaurar({
  pronto,
  cancelar,
  ajustes = false,
}: {
  pronto: () => void;
  cancelar: () => void;
  ajustes?: boolean;
}) {
  const [recuperar, mudar] = useState(false),
    [erro, avisar] = useState(""),
    [ocupado, aguarde] = useState(false);
  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (ocupado) return;
    const form = e.currentTarget;
    limparErrosFormulario(form);
    aguarde(true);
    avisar("");
    try {
      const dados = new FormData(form);
      const valor = segredo.parse(dados.get("segredo"));
      const restaurada = ajustes
        ? null
        : contaDados.parse({
            nome: dados.get("nome"),
            usuario: dados.get("usuario"),
          });
      await invoke("restaurar", {
        conta: null,
        segredo: valor,
        recuperar,
        nome: restaurada?.nome ?? null,
        usuario: restaurada?.usuario ?? null,
      });
      pronto();
    } catch (error) {
      if (marcarErroZod(form, error, "segredo")) {
        avisar("");
      } else if (typeof error === "string" && error.includes("usuário")) {
        if (marcarErroCampo(form.querySelector('[name="usuario"]'), error))
          avisar("");
        else avisar(error);
      } else if (typeof error === "string" && error.includes("nome")) {
        if (marcarErroCampo(form.querySelector('[name="nome"]'), error))
          avisar("");
        else avisar(error);
      } else {
        avisar(mensagem(error));
      }
    } finally {
      aguarde(false);
    }
  }
  return (
    <form className="base-form" onSubmit={enviar}>
      <h2>Restaurar uma cópia</h2>
      <p>
        {ajustes
          ? "Selecione a pasta da cópia que contém clinica.db e chaves.json. A cópia não tem uma senha própria: informe a senha que a conta tinha quando a cópia foi feita, ou o código de recuperação dela. Os dados desta conta serão substituídos pelos da cópia; o estado atual fica guardado na pasta interna de segurança."
          : "Selecione a pasta da cópia que contém clinica.db e chaves.json. A cópia restaurada entra como uma nova conta neste computador. Informe a senha que a conta tinha quando a cópia foi feita, ou o código de recuperação dela."}
      </p>
      {!ajustes && (
        <>
          <p>
            Escolha como esta conta aparecerá neste computador. Você poderá
            ajustar esses dados depois em Ajustes.
          </p>
          <label>
            Nome da conta
            <Input
              name="nome"
              required
              maxLength={120}
              autoFocus
              autoComplete="off"
            />
          </label>
          <label>
            Usuário
            <Input name="usuario" required maxLength={60} autoComplete="off" />
          </label>
        </>
      )}
      <label>
        <input
          type="checkbox"
          checked={recuperar}
          onChange={(e) => mudar(e.target.checked)}
        />{" "}
        Usar código de recuperação
      </label>
      <label>
        {recuperar
          ? "Código de recuperação da cópia"
          : "Senha que a conta tinha na cópia"}
        <CampoSenha name="segredo" required autoComplete="off" />
      </label>
      <Aviso texto={erro} />
      <Button disabled={ocupado} className="primario">
        {ocupado ? "Aguarde…" : "Escolher cópia para restaurar"}
      </Button>
      <Button type="button" disabled={ocupado} onClick={cancelar}>
        Cancelar
      </Button>
    </form>
  );
}

const atraso = (d: Destino) =>
  d.falha
    ? "A última cópia falhou. Confira a pasta em Ajustes."
    : !d.ultima
      ? "Escolha uma pasta e guarde uma cópia antes de usar dados reais."
      : Date.now() / 1000 - d.ultima > 604800
        ? "A última cópia tem mais de sete dias. Guarde outra em Ajustes."
        : "";
const atualizado = "sencia-copia";

export function Seguranca() {
  const [dados, set] = useState<Destino>(),
    [erro, avisar] = useState(""),
    [ocupado, aguarde] = useState(false),
    [restaurar, mudar] = useState(false);
  useEffect(() => {
    if (isTauri())
      void lerDestino()
        .then(set)
        .catch((e) => avisar(mensagem(e)));
  }, []);
  if (!isTauri()) return null;
  async function guardar(escolher: boolean) {
    aguarde(true);
    avisar("");
    try {
      const d = destino.parse(await invoke("guardar", { escolher }));
      set(d);
      window.dispatchEvent(new Event(atualizado));
    } catch (e) {
      avisar(mensagem(e));
    } finally {
      aguarde(false);
    }
  }
  const data = dados?.ultima ? new Date(dados.ultima * 1000) : null;
  return (
    <section id="copias-seguranca" className="painel base-config">
      <h2>Cópias de segurança</h2>
      <p>
        Última cópia ·{" "}
        {data
          ? dataBr(local(data)) +
            " às " +
            hora(data.getHours() * 60 + data.getMinutes())
          : "Nenhuma"}
      </p>
      <p>
        {dados?.pasta ??
          "Escolha uma pasta local ou sincronizada para as cópias."}
      </p>
      <p>
        Cada conta mantém as 30 cópias mais recentes em uma subpasta própria
        dentro da pasta escolhida. Uma cópia é feita ao encerrar e diariamente
        durante o uso.
      </p>
      <Aviso texto={erro || (dados ? atraso(dados) : "")} />
      <div className="flex flex-wrap gap-3">
        <Button
          disabled={ocupado}
          className="primario"
          onClick={() => guardar(!dados?.pasta)}
        >
          {ocupado ? "Guardando…" : "Guardar cópia agora"}
        </Button>
        <Button
          id="escolher-pasta-backup"
          disabled={ocupado}
          className="contorno"
          onClick={() => guardar(true)}
        >
          Escolher pasta
        </Button>
        {!restaurar && (
          <Button disabled={ocupado} onClick={() => mudar(true)}>
            Restaurar cópia
          </Button>
        )}
      </div>
      {restaurar && (
        <Restaurar
          ajustes
          cancelar={() => mudar(false)}
          pronto={() => window.location.reload()}
        />
      )}
    </section>
  );
}

function AlertaCopia() {
  const [texto, avisar] = useState("");
  useEffect(() => {
    const atualizar = () => {
      void lerDestino()
        .then((d) => avisar(atraso(d)))
        .catch(() => {});
    };
    atualizar();
    window.addEventListener(atualizado, atualizar);
    const timer = window.setInterval(atualizar, 60_000);
    return () => {
      window.removeEventListener(atualizado, atualizar);
      window.clearInterval(timer);
    };
  }, []);
  return texto ? (
    <Button
      type="button"
      className="base-alerta"
      onClick={() => window.dispatchEvent(new Event("sencia-abrir-backup"))}
    >
      <CircleAlert />
      <span>{texto}</span>
    </Button>
  ) : null;
}

export function Base({
  children,
}: {
  children: (bloquear: () => void, contaNova: boolean) => ReactNode;
}) {
  const [tela, ir] = useState<Tela>("carregando"),
    [contas, definirContas] = useState<Conta[]>([]),
    [conta, escolher] = useState(""),
    [codigo, setCodigo] = useState(""),
    [contaNova, definirNova] = useState(false),
    [erro, avisar] = useState(""),
    [ocupado, aguarde] = useState(false),
    [copiado, definirCopiado] = useState(false),
    [minutosBloqueio, definirMinutos] = useState(10);
  const nativo = isTauri();

  const carregarContas = useCallback(async () => {
    const lista = listaContas.parse(await invoke("situacao"));
    definirContas(lista);
    escolher((atual) =>
      lista.some((c) => c.id === atual) ? atual : (lista[0]?.id ?? ""),
    );
    ir(lista.length ? "entrar" : "criar");
  }, []);

  const bloquear = useCallback(() => {
    if (!nativo) return;
    ir("entrar");
    definirNova(false);
    aguarde(true);
    setCodigo("");
    avisar("");
    void invoke("bloquear")
      .then(() => invoke<Conta[]>("contas"))
      .then((lista) => {
        definirContas(lista);
        escolher((atual) =>
          lista.some((c) => c.id === atual) ? atual : (lista[0]?.id ?? ""),
        );
      })
      .catch(() => window.location.reload())
      .finally(() => aguarde(false));
  }, [nativo]);

  useEffect(() => {
    if (!nativo) return;
    let ativo = true;
    void Promise.all([
      invoke("situacao"),
      invoke<Conta | null>("sessao_ativa"),
    ]).then(
      ([valor, ativa]) => {
        if (!ativo) return;
        const lista = listaContas.parse(valor);
        definirContas(lista);
        if (ativa && lista.some((c) => c.id === ativa.id)) {
          escolher(ativa.id);
          ir("aberto");
        } else {
          escolher(lista[0]?.id ?? "");
          ir(lista.length ? "entrar" : "criar");
        }
      },
      (e) => {
        if (ativo) avisar(mensagem(e));
      },
    );
    return () => {
      ativo = false;
    };
  }, [nativo]);

  useEffect(() => {
    if (!nativo || tela !== "aberto") return;
    let ativo = true;
    const atualizar = () => {
      void invoke<number>("tempo_bloqueio").then(
        (valor) => {
          if (ativo && valor >= 1 && valor <= 120) definirMinutos(valor);
        },
        () => {},
      );
    };
    atualizar();
    window.addEventListener("sencia-config", atualizar);
    return () => {
      ativo = false;
      window.removeEventListener("sencia-config", atualizar);
    };
  }, [nativo, tela]);

  useEffect(() => {
    if (!nativo || tela !== "codigo") return;
    const ping = () => void invoke("atividade").catch(() => {});
    ping();
    const timer = window.setInterval(ping, 30_000);
    return () => window.clearInterval(timer);
  }, [nativo, tela]);

  useEffect(() => {
    if (!nativo || tela !== "aberto") return;
    let ultimo = Date.now(),
      enviado = 0;
    function verificar() {
      if (Math.abs(Date.now() - ultimo) >= minutosBloqueio * 60_000) {
        bloquear();
        return false;
      }
      return true;
    }
    function atividade(e?: Event) {
      if (!verificar()) return;
      if (
        e instanceof KeyboardEvent &&
        (e.metaKey || e.ctrlKey) &&
        e.key.toLowerCase() === "l"
      ) {
        e.preventDefault();
        e.stopPropagation();
        bloquear();
        return;
      }
      ultimo = Date.now();
      if (ultimo - enviado >= 2000) {
        enviado = ultimo;
        void invoke("atividade").catch(bloquear);
      }
    }
    const eventos = ["keydown", "pointerdown", "pointermove", "wheel"];
    atividade();
    eventos.forEach((k) => window.addEventListener(k, atividade, true));
    window.addEventListener("focus", verificar);
    const timer = window.setInterval(verificar, 1000);
    return () => {
      eventos.forEach((k) => window.removeEventListener(k, atividade, true));
      window.removeEventListener("focus", verificar);
      window.clearInterval(timer);
    };
  }, [nativo, tela, bloquear, minutosBloqueio]);

  if (!nativo && import.meta.env.DEV) return children(bloquear, contaNova);
  if (tela === "aberto")
    return (
      <>
        {children(bloquear, contaNova)}
        <div className="base-avisos">
          <AvisoAtualizacao />
          <AlertaCopia />
        </div>
      </>
    );

  const criar = tela === "criar",
    recuperar = tela === "recuperar";
  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (ocupado) return;
    const form = e.currentTarget;
    limparErrosFormulario(form);
    aguarde(true);
    avisar("");
    try {
      const campo = new FormData(form);
      if (criar) {
        const dados = novaConta.parse(Object.fromEntries(campo));
        const c = await invoke<string>("criar", {
          nome: dados.nome,
          usuario: dados.usuario,
          senha: dados.nova,
        });
        setCodigo(c);
        definirNova(true);
        const lista = listaContas.parse(await invoke("contas"));
        definirContas(lista);
        const nova = lista.find((item) => item.usuario === dados.usuario);
        if (nova) escolher(nova.id);
        ir("codigo");
      } else if (recuperar) {
        const dados = recuperarAcesso.parse(Object.fromEntries(campo));
        if (!conta) throw Error("Escolha uma conta.");
        await invoke("abrir", {
          conta,
          segredo: dados.segredo,
          nova: dados.nova,
        });
        ir("aberto");
      } else {
        const dados = segredo.parse(campo.get("segredo"));
        if (!conta) throw Error("Escolha uma conta.");
        await invoke("abrir", { conta, segredo: dados, nova: null });
        ir("aberto");
      }
    } catch (e) {
      if (marcarErroZod(form, e, criar ? undefined : "segredo")) avisar("");
      else avisar(mensagem(e));
    } finally {
      aguarde(false);
    }
  }

  return (
    <div className="base">
      <div className="base-conteudo">
        <span className="base-logo" role="img" aria-label="Sencia Clínica" />
        {tela === "carregando" ? (
          erro ? (
            <div className="base-form">
              <Aviso texto={erro} />
              <Button
                className="primario"
                onClick={() => {
                  avisar("");
                  void carregarContas().catch((e) => avisar(mensagem(e)));
                }}
              >
                Tentar novamente
              </Button>
              <Button
                type="button"
                onClick={() => {
                  avisar("");
                  ir("restaurar");
                }}
              >
                Restaurar uma cópia
              </Button>
            </div>
          ) : (
            <p>Abrindo…</p>
          )
        ) : tela === "restaurar" ? (
          <Restaurar
            pronto={() => void carregarContas()}
            cancelar={() => ir(contas.length ? "entrar" : "criar")}
          />
        ) : tela === "codigo" ? (
          <div className="base-form">
            <h2>Código de recuperação</h2>
            <p>
              Imprima e guarde este código em local seguro, separado do
              computador. Ele só aparece uma vez. Se perder a senha e o código,
              você perderá o acesso aos dados desta conta.
            </p>
            <code>{codigo}</code>
            <div className="flex flex-wrap gap-3">
              <Button className="contorno" onClick={() => window.print()}>
                <Printer />
                Imprimir código
              </Button>
              <Button
                className="contorno"
                onClick={() => {
                  void navigator.clipboard
                    .writeText(codigo)
                    .then(() => definirCopiado(true))
                    .catch(() =>
                      avisar("Não foi possível copiar. Anote o código."),
                    );
                }}
              >
                {copiado ? "Código copiado" : "Copiar código"}
              </Button>
            </div>
            <Button
              className="primario"
              onClick={async () => {
                if (
                  await confirmar(
                    "Você já guardou o código de recuperação? Sem ele, não será possível recuperar esta conta se esquecer a senha.",
                  )
                ) {
                  definirCopiado(false);
                  setCodigo("");
                  ir("aberto");
                }
              }}
            >
              Guardei o código
            </Button>
          </div>
        ) : (
          <form
            className="base-form"
            key={tela}
            onSubmit={enviar}
            onChange={(e) => {
              if (
                e.target instanceof HTMLInputElement &&
                (e.target.name === "nova" || e.target.name === "confirmacao")
              )
                limparErroCampo(
                  e.currentTarget.querySelector('[name="confirmacao"]'),
                );
            }}
          >
            <h2>
              {criar
                ? contas.length
                  ? "Criar outra conta"
                  : "Crie sua primeira conta"
                : recuperar
                  ? "Recuperar acesso"
                  : "Entrar"}
            </h2>
            {criar && (
              <p>
                Cada conta tem o próprio banco de dados criptografado. Se perder
                a senha e o código de recuperação, os dados dessa conta serão
                perdidos. Ative o FileVault no Mac ou o BitLocker no Windows.
              </p>
            )}
            {!criar && contas.length > 0 && (
              <label>
                Conta
                <Select
                  valor={conta}
                  aoMudar={escolher}
                  obrigatorio
                  opcoes={contas.map((c) => ({
                    valor: c.id,
                    rotulo: `${c.nome} (@${c.usuario})`,
                  }))}
                  rotuloAcessivel="Conta"
                />
              </label>
            )}
            {criar && (
              <>
                <label>
                  Nome da conta
                  <Input
                    name="nome"
                    required
                    maxLength={120}
                    autoFocus
                    autoComplete="off"
                  />
                </label>
                <label>
                  Usuário
                  <Input
                    name="usuario"
                    required
                    maxLength={60}
                    autoComplete="off"
                  />
                </label>
                <label>
                  Nova senha
                  <CampoSenha
                    name="nova"
                    required
                    autoComplete="new-password"
                  />
                </label>
                <label>
                  Confirme a senha
                  <CampoSenha
                    name="confirmacao"
                    required
                    autoComplete="new-password"
                  />
                </label>
              </>
            )}
            {!criar && (
              <label>
                {recuperar ? "Código de recuperação" : "Senha"}
                <CampoSenha
                  name="segredo"
                  required
                  autoFocus
                  autoComplete="off"
                />
              </label>
            )}
            {recuperar && (
              <>
                <label>
                  Nova senha
                  <CampoSenha
                    name="nova"
                    required
                    autoComplete="new-password"
                  />
                </label>
                <label>
                  Confirme a senha
                  <CampoSenha
                    name="confirmacao"
                    required
                    autoComplete="new-password"
                  />
                </label>
              </>
            )}
            <Aviso texto={erro} />
            <Button className="primario" disabled={ocupado}>
              <LockKeyhole />
              {ocupado
                ? "Aguarde…"
                : criar
                  ? "Criar conta"
                  : recuperar
                    ? "Salvar nova senha"
                    : "Entrar"}
            </Button>
            {criar && contas.length > 0 && (
              <Button
                type="button"
                disabled={ocupado}
                onClick={() => {
                  avisar("");
                  ir("entrar");
                }}
              >
                Já tenho uma conta
              </Button>
            )}
            {!criar && (
              <Button
                type="button"
                disabled={ocupado}
                onClick={() => {
                  avisar("");
                  ir(recuperar ? "entrar" : "recuperar");
                }}
              >
                {recuperar ? "Voltar" : "Esqueci minha senha"}
              </Button>
            )}
            {!criar && !recuperar && (
              <Button
                type="button"
                disabled={ocupado}
                onClick={() => {
                  avisar("");
                  ir("criar");
                }}
              >
                Criar outra conta
              </Button>
            )}
            {!recuperar && (
              <Button
                type="button"
                disabled={ocupado}
                onClick={() => {
                  avisar("");
                  ir("restaurar");
                }}
              >
                Restaurar uma cópia
              </Button>
            )}
          </form>
        )}
      </div>
    </div>
  );
}
